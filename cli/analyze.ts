import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { analyze } from "./analysis";
import { getComparison } from "./github";
import { getClient, saveReport } from "./io";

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
      ai: { type: "string", default: "standard" },
      output: { type: "string", default: "reports/report.json" },
      "max-files": { type: "string", default: "10" },
      "max-chars": { type: "string", default: "6000" },
      help: { type: "boolean" },
    },
  });
  const { repo, from, to, ai: mode, output } = values;
  if (
    values.help ||
    !repo ||
    !from ||
    !to ||
    (mode !== "standard" && mode !== "smart" && mode !== "full")
  ) {
    console.log(
      "npm run analyze -- --repo owner/name --from v1 --to v2 [--ai standard|smart|full] [--max-files 10] [--max-chars 6000] [--output reports/report.json]",
    );
    if (!values.help) process.exitCode = 1;
    return;
  }
  if (existsSync(output) || !output.endsWith(".json")) {
    console.error("Choose a new .json output path before running analysis.");
    process.exitCode = 1;
    return;
  }
  const maxFiles = limit(values["max-files"], 300);
  const maxChars = limit(values["max-chars"], 16000);
  console.log("Reading public comparison with gh…");
  const { data, sources } = await getComparison(repo, from, to);
  console.log(data.files.length, "files changed.");
  const result = await analyze(
    data,
    sources,
    { mode, maxFiles, maxChars },
    getClient(mode !== "standard"),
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
    analysis.estimatedUsd,
  );
  if (analysis.skipped.length)
    console.log(analysis.skipped.length, "files beyond --max-files.");
  if (analysis.errors.length) {
    console.error(
      "AI review incomplete. Inspect analysis.errors in the report.",
    );
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(
    error?.code === "EEXIST"
      ? "Output already exists. Choose a new filename."
      : "Analysis failed. Check gh authentication, public repository, references, limits and output path.",
  );
  process.exitCode = 1;
});
