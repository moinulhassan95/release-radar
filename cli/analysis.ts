import { ConfigurationError, keys, selectProvider, type Selection } from "./providers";
import type { Report } from "../src/importReport";
import { ZodError } from "zod";
import { releaseOverview } from "./release";
import { relatedChanges } from "./related";
import { callerIndex } from "../src/callers";
import {
  analysisInfo,
  buildReport,
  type Comparison,
  type Suggestion,
} from "../src/report";
import { dependencyIndex, type Sources } from "../src/context";
import { eligible, excerpt, redact, releaseInstructions } from "./prompt";
import { model, type Ask } from "./openai";
import { evidenceLines, FindingError, validateAnswer } from "./validate";

export type Options = {
  mode: "standard" | "smart" | "full";
  maxFiles?: number;
  maxChars: number;
  releaseContext?: boolean;
  previous?: Report;
  selection?: Selection;
};

export async function analyze(
  data: Comparison,
  sources: Sources,
  options: Options,
  ask?: Ask,
  onProgress?: (count: number, total: number) => void,
) {
  const start = Date.now();
  const info = analysisInfo(options.mode);
  const baseline = buildReport(data, sources, info);
  if (options.mode === "standard") {
    info.elapsedMs = Date.now() - start;
    return baseline;
  }
  const selection = options.selection ?? selectProvider();
  info.model = selection.label;
  const types = dependencyIndex(sources);
  const graph = callerIndex(sources);

  const candidates = data.files
    .filter(eligible)
    .map((file) => {
      const rules = baseline.features.flatMap((group) =>
        group.files
          .filter((item) => item.filename === file.filename)
          .map((item) => ({
            category: group.category,
            confidence: item.confidence,
            reason: item.reason,
          })),
      );
      const priority = rules.some((r) => r.category === "Needs review")
        ? 0
        : rules.some((r) => r.confidence !== "High") || rules.length > 1
          ? 1
          : 2;
      return { file, rules, priority };
    })
    .filter((item) => options.mode === "full" || item.priority < 2)
    .sort((a, b) => a.priority - b.priority);
  const limit = options.maxFiles ?? (options.mode === "smart" ? 10 : candidates.length);
  const selected = candidates.slice(0, limit);
  const files = selected.map(item => item.file);
  const flow = options.mode === "full" && !!options.releaseContext;
  const related = relatedChanges(flow ? files : data.files);
  const overview = flow
    ? releaseOverview(files.map(file => ({ ...file, filename: redact(file.filename), patch: redact(file.patch!) })),
        (data.subjects ?? []).map(redact), Math.floor(options.maxChars * 0.22))
    : "";
  info.selected = selected.map((item) => item.file.filename);
  info.skipped = candidates
    .slice(limit)
    .map((item) => item.file.filename);
  const suggestions: Suggestion[] = [];
  const previous = options.previous;
  if (previous) {
    const prior = previous.analysis;
    const reviewed = new Set(prior.reviewed);
    if (!data.baseSha || !data.headSha || previous.repository !== data.repo ||
        previous.comparison.baseSha !== data.baseSha || previous.comparison.headSha !== data.headSha ||
        prior.model !== selection.label || prior.mode !== options.mode ||
        reviewed.size !== prior.reviewed.length ||
        prior.reviewed.some(path => !info.selected.includes(path)) ||
        previous.suggestions.some(item => !reviewed.has(item.filename))) {
      throw Error("Resume mismatch");
    }
    info.reviewed = [...prior.reviewed];
    info.inputTokens = prior.inputTokens;
    info.outputTokens = prior.outputTokens;
    info.cachedTokens = prior.cachedTokens;
    suggestions.push(...previous.suggestions);
  }
  const remaining = selected.filter(({ file }) => !info.reviewed.includes(file.filename));
  if (!ask && remaining.length)
    info.errors.push("Missing " + keys[selection.provider] + ". Deterministic results retained.");
  if (ask) {
    let consecutiveFailures = 0;
    for (const [index, { file, rules }] of remaining.entries()) {
      const input = excerpt(file, sources, options.maxChars - overview.length, types, graph, related(file.filename), flow);
      try {
        const ids = [...evidenceLines(input.patch).keys()].slice(0, 250);
        const result = await ask(
          JSON.stringify({
            ...input,
            patch: input.patch.split("\n").map((line, i) => ids.includes("#" + (i + 1)) ? "#" + (i + 1) + " " + line : line).join("\n"),
            ...(flow ? { release: overview || undefined, selectedFiles: files.length }
              : { rules: rules.map(rule => ({ ...rule, reason: redact(rule.reason) })) }),
          }),
          ids,
          flow ? releaseInstructions : undefined,
        );
        info.inputTokens += result.input;
        info.cachedTokens += result.cached;
        info.outputTokens += result.output;
        if (result.incomplete) throw Error("Incomplete response");
        const answer =
          typeof result.answer === "string"
            ? JSON.parse(result.answer)
            : result.answer;
        suggestions.push(...validateAnswer(answer, file.filename, input.patch));
        info.reviewed.push(file.filename);
        consecutiveFailures = 0;
      } catch (error) {
        const status =
          error instanceof Error &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : 0;
        if (error instanceof ConfigurationError) {
          info.errors.push(error.message);
          break;
        }
        if (selection.provider === "ollama" && (status === 404 || error instanceof TypeError)) {
          info.errors.push("Check that Ollama is running and the local model is installed.");
          break;
        }
        const reason = status ? "API error " + status
          : error instanceof ZodError ? "Invalid response structure"
          : error instanceof SyntaxError ? "Invalid response JSON"
          : error instanceof Error && error.message === "Incomplete response" ? "Incomplete model response"
          : error instanceof FindingError ? error.message
          : "Request failed before a usable response";
        info.errors.push(file.filename + " · " + reason);
        // Invalid findings are local to this file. Stop only on service failures.
        consecutiveFailures = reason.startsWith("Request failed") || status ? consecutiveFailures + 1 : 0;
        if ([400, 401, 403, 404, 429].includes(status) || consecutiveFailures >= 3) break;
      }
      onProgress?.(index + 1, remaining.length);
    }
  }
  if (info.errors.length)
    info.status = info.reviewed.length ? "partial" : "failed";
  else if (info.skipped.length) info.status = "partial";
  // Standard GPT-4.1 mini rates per million tokens. See docs/ai-analysis.md.
  info.estimatedUsd = selection.provider === "ollama" ? 0
    : selection.label !== model ? null
    : ((info.inputTokens - info.cachedTokens) * 0.4 +
      info.cachedTokens * 0.1 +
      info.outputTokens * 1.6) /
    1e6;
  info.elapsedMs = (previous?.analysis.elapsedMs ?? 0) + Date.now() - start;
  return buildReport(data, sources, info, suggestions);
}
