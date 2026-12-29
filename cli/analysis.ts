import {
  analysisInfo,
  buildReport,
  type Comparison,
  type Suggestion,
} from "../src/report";
import { dependencyIndex, type Sources } from "../src/context";
import { eligible, excerpt, redact } from "./prompt";
import { model, type Ask } from "./openai";
import { validateAnswer } from "./validate";

export type Options = {
  mode: "standard" | "smart" | "full";
  maxFiles: number;
  maxChars: number;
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
  info.model = model;
  const types = dependencyIndex(sources);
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
  const selected = candidates.slice(0, options.maxFiles);
  info.selected = selected.map((item) => item.file.filename);
  info.skipped = candidates
    .slice(options.maxFiles)
    .map((item) => item.file.filename);
  const suggestions: Suggestion[] = [];
  if (!ask)
    info.errors.push("Missing OPENAI_API_KEY. Deterministic results retained.");
  if (ask) {
    for (const [index, { file, rules }] of selected.entries()) {
      const input = excerpt(file, sources, options.maxChars, types);
      try {
        const result = await ask(
          JSON.stringify({
            ...input,
            rules: rules.map((r) => ({ ...r, reason: redact(r.reason) })),
          }),
        );
        info.inputTokens += result.input;
        info.cachedTokens += result.cached;
        info.outputTokens += result.output;
        const answer =
          typeof result.answer === "string"
            ? JSON.parse(result.answer)
            : result.answer;
        suggestions.push(...validateAnswer(answer, file.filename, input.patch));
        info.reviewed.push(file.filename);
      } catch (error) {
        const status =
          error instanceof Error &&
          "status" in error &&
          typeof error.status === "number"
            ? error.status
            : 0;
        info.errors.push(
          file.filename +
            (status
              ? " · API error " + status
              : " · Request failed or invalid output"),
        );
        if ([401, 403, 429].includes(status) || info.errors.length >= 3) break;
      }
      onProgress?.(index + 1, selected.length);
    }
  }
  if (info.errors.length)
    info.status = info.reviewed.length ? "partial" : "failed";
  else if (info.skipped.length) info.status = "partial";
  // Standard GPT-4.1 mini rates per million tokens. See docs/ai-analysis.md.
  info.estimatedUsd =
    ((info.inputTokens - info.cachedTokens) * 0.4 +
      info.cachedTokens * 0.1 +
      info.outputTokens * 1.6) /
    1e6;
  info.elapsedMs = Date.now() - start;
  return buildReport(data, sources, info, suggestions);
}
