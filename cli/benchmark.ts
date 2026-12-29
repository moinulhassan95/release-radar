import { ConfigurationError, selectProvider } from "./providers";
import { parseArgs } from "node:util";
import { existsSync, writeFileSync } from "node:fs";
import { analyze } from "./analysis";
import { getClient, saveReport } from "./io";
import { getComparison } from "./github";
import { cases } from "./cases";

const { values } = parseArgs({
  options: {
    provider: { type: "string" },
    model: { type: "string" },
    ai: { type: "string", default: "standard" },
    output: { type: "string", default: "reports/benchmark" },
  },
});
const mode = values.ai;
if (!["standard", "smart", "full"].includes(mode))
  throw Error("Choose standard, smart or full.");
if (mode === "standard" && (values.provider || values.model))
  throw new ConfigurationError("Select smart or full for AI benchmarks.");
const selection = selectProvider(values.provider, values.model);
const ask = mode === "standard" ? undefined : getClient(selection);
if (mode !== "standard" && !ask)
  throw Error("Configure the selected provider key before benchmarking AI.");
const folder = values.output + "/" + mode;
if (existsSync(folder))
  throw Error("Choose a new --output directory for this run.");

const rows = [];
let knownCost = true;
let tp = 0,
  fp = 0,
  fn = 0,
  exact = 0,
  unresolved = 0,
  duplicates = 0;
let inputTokens = 0,
  outputTokens = 0,
  estimatedUsd = 0,
  elapsedMs = 0;
for (const item of cases) {
  const { data, sources } = await getComparison(
    "moinulhassan95/release-radar-demo",
    item.from,
    item.to,
  );
  if (data.files.length !== 1) throw Error("Unexpected benchmark file count");
  const report = await analyze(
    data,
    sources,
    {
      mode: mode as "standard" | "full" | "smart",
      maxChars: 6000,
      selection,
    },
    ask,
  );
  saveReport(folder + "/" + item.to + ".json", report);
  if (report.analysis.status !== "complete")
    throw Error("Run incomplete. Inspect the saved report before retrying.");
  const rules = report.features
    .map((f) => f.category)
    .filter((name) => name !== "Needs review");
  const ai = report.suggestions
    .filter((s) => !s.proposed)
    .map((s) => s.category);
  const predicted = [...new Set([...rules, ...ai])];
  const extra = predicted.filter((name) => !item.expected.includes(name));
  const missed = item.expected.filter((name) => !predicted.includes(name));
  tp += item.expected.length - missed.length;
  fp += extra.length;
  fn += missed.length;
  if (!extra.length && !missed.length) exact++;
  unresolved += report.needsReview.length;
  const tests = report.suggestions.flatMap((s) =>
    s.tests.map((t) => t.scenario.toLowerCase().trim()),
  );
  duplicates += tests.length - new Set(tests).size;
  inputTokens += report.analysis.inputTokens;
  outputTokens += report.analysis.outputTokens;
  if (report.analysis.estimatedUsd === null) knownCost = false;
  estimatedUsd += report.analysis.estimatedUsd ?? 0;
  elapsedMs += report.analysis.elapsedMs;
  rows.push({
    ...item,
    rules,
    ai,
    extra,
    missed,
    reviewed: report.analysis.reviewed.length,
    tests: tests.length,
  });
  console.log(item.to, { rules, ai, extra, missed });
}
const metrics = {
  mode,
  rows,
  tp,
  fp,
  fn,
  exact,
  unresolved,
  duplicates,
  inputTokens,
  outputTokens,
  model: mode === "standard" ? null : selection.label,
  estimatedUsd: mode !== "standard" && !knownCost ? null : estimatedUsd,
  elapsedMs,
  precision: tp + fp ? tp / (tp + fp) : null,
  recall: tp / (tp + fn),
  f1: (2 * tp) / (2 * tp + fp + fn),
};
console.log(JSON.stringify({ ...metrics, rows: undefined }, null, 2));
writeFileSync(
  folder + "/metrics.json",
  JSON.stringify(metrics, null, 2) + "\n",
  { mode: 0o600, flag: "wx" },
);
