import { ConfigurationError, selectProvider } from "./providers";
import { reportSchema } from "./validate";
import { existsSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { analyze } from "./analysis";
import { getComparison } from "./github";
import { getClient, reportPath, saveReport } from "./io";

function limit(input: string, maximum: number) {
  const n = Number(input);
  if (!Number.isInteger(n) || n < 1 || n > maximum)
    throw Error("Invalid limit");
  return n;
}

async function main() {
  const { values } = parseArgs({
    options: {
      repo: { type: "string" },
      from: { type: "string" },
      to: { type: "string" },
      provider: { type: "string" },
      model: { type: "string" },
      ai: { type: "string" },
      output: { type: "string" },
      resume: { type: "string" },
      "max-files": { type: "string" },
      "max-chars": { type: "string", default: "6000" },
      help: { type: "boolean" },
      "release-context": { type: "boolean" },
    },
  });
  const previous = values.resume
    ? reportSchema.parse(JSON.parse(readFileSync(values.resume, "utf8")))
    : undefined;
  const repo = values.repo ?? previous?.repository;
  const from = values.from ?? previous?.comparison.base;
  const to = values.to ?? previous?.comparison.head;
  const mode = values.ai ?? previous?.analysis.mode ?? "standard";
  if (previous && (mode === "standard" || previous.analysis.status === "complete")) {
    console.error("Resume requires a partial or failed AI report.");
    process.exitCode = 1;
    return;
  }
  if (
    values.help ||
    !repo ||
    !from ||
    !to ||
    (mode !== "standard" && mode !== "smart" && mode !== "full")
  ) {
    console.log(
      "npm run analyze -- --repo owner/name --from v1 --to v2 [--ai standard|smart|full] [--provider openai|claude|gemini|ollama] [--model ID] [--max-files N] [--max-chars 6000] [--output reports/report.json]",
    );
    console.log("npm run analyze -- --resume reports/partial.json");
    console.log("Experimental --release-context uses release-wide evidence without rule predictions in Full mode.");
    console.log("Smart defaults to 10 files. Full reviews all eligible files. Use --max-files 1–300 to limit paid requests.");
    console.log("Omit --output to save a timestamped JSON file under reports/ with the repository, references and mode.");
    if (!values.help) process.exitCode = 1;
    return;
  }
  if (mode === "standard" && (values.provider || values.model))
    throw new ConfigurationError("Choose --ai smart or --ai full when selecting a provider or model.");
  if (values["release-context"] && mode !== "full") throw new ConfigurationError("--release-context requires --ai full.");
  const selection = selectProvider(values.provider, values.model, previous?.analysis.model);
  if (mode !== "standard") console.log("Using", selection.provider, "·", selection.model);
  const output = values.output ?? reportPath(repo, from, to, mode);
  if (existsSync(output) || !output.endsWith(".json")) {
    console.error("Choose a new .json output path before running analysis.");
    process.exitCode = 1;
    return;
  }
  const maxFiles = values["max-files"] === undefined
    ? undefined
    : limit(values["max-files"], 300);
  const maxChars = limit(values["max-chars"], 16000);
  console.log("Reading public comparison with gh…");
  const { data, sources } = await getComparison(repo, from, to);
  console.log(data.files.length, "files changed.");
  if (previous) console.log("Resuming with", previous.analysis.reviewed.length, "saved reviews. Usage totals include prior requests.");
  const result = await analyze(
    data,
    sources,
    { mode, maxFiles, maxChars, previous, selection, releaseContext: values["release-context"] },
    mode === "standard" ? undefined : getClient(selection),
    (done, total) => console.log("AI review", done, "of", total),
  );
  saveReport(output, result);
  const { analysis } = result;
  console.log(
    "Saved",
    output,
    "·",
    analysis.status,
    "·",
    analysis.reviewed.length,
    "AI reviews · estimated USD",
    analysis.estimatedUsd?.toFixed(7) ?? "unavailable",
  );
  if (analysis.skipped.length)
    console.log(analysis.skipped.length, "files beyond --max-files.");
  if (analysis.errors.length) {
    for (const message of analysis.errors) console.error(message);
    console.error("Remaining files:", analysis.selected.length - analysis.reviewed.length);
    console.error("Resume with npm run analyze -- --resume", JSON.stringify(output));
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(
    error instanceof ConfigurationError ? error.message : error?.message === "Resume mismatch"
      ? "Cannot resume. Check the repository, revision IDs, model, mode and selected files."
      : error?.code === "EEXIST"
      ? "Output already exists. Choose a new filename."
      : "Analysis failed. Check gh authentication, public repository, references, limits and output path.",
  );
  process.exitCode = 1;
});
