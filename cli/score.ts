import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { readReport } from "../src/importReport";
import { changes, classify, suiteSchema, summarize } from "./scoring";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { expect: { type: "string", default: "benchmarks/demo.json" }, output: { type: "string" } },
});
if (!positionals.length) throw Error("Pass one or more report JSON paths after --.");
const suite = suiteSchema.parse(JSON.parse(readFileSync(values.expect, "utf8")));
const runs = [];
for (const file of positionals) {
  const report = await readReport(new Blob([readFileSync(file, "utf8")]));
  const matches = suite.cases.filter(item => item.repository === report.repository &&
    item.base === report.comparison.baseSha && item.head === report.comparison.headSha);
  if (matches.length !== 1) throw Error("Expected one matching pinned case for " + file);
  const { repository, base, head } = matches[0];
  const rows = classify(report, matches[0]);
  const { mode, model, status, estimatedUsd, elapsedMs, inputTokens, outputTokens } = report.analysis;
  runs.push({ file, repository, base, head, generatedAt: report.generatedAt,
    mode, model, status, estimatedUsd, elapsedMs, inputTokens, outputTokens,
    rows, ...summarize(rows), unreviewedPaths: rows.filter(row => !row.ai).map(row => row.path) });
}

type Run = typeof runs[number];
const latest = new Map<string, Run>();
const history = [];

function display(title: string, scores: ReturnType<typeof summarize>) {
  console.log(title);
  const table: Record<string, string | number>[] = [];
  const group = scores.reviewed
    ? { ...scores.reviewed, "combined (all)": scores.all.combined, "reconciled (all)": scores.all.reconciled }
    : { rules: scores.all.rules };
  for (const [view, m] of Object.entries(group)) {

    const pct = (n: number | null) => n === null ? "—" : (100 * n).toFixed(1) + "%";
    table.push({ view, exact: m.exact + "/" + m.files,
      precision: pct(m.precision), recall: pct(m.recall), F1: pct(m.f1),
      multi: m.multiExact + "/" + m.multi, unreviewed: scores.unreviewed });
  }
  console.table(table);
}
runs.sort((a, b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
for (const run of runs) {
  const key = JSON.stringify([run.repository, run.base, run.head, run.mode, run.model]);
  const prior = latest.get(key);
  if (prior) {
    const delta = changes(prior.rows, run.rows, run.mode === "standard");
    history.push({ before: prior.file, after: run.file, ...delta });
    console.log(run.file, delta.matched, "matched files,", delta.differences.filter(
      item => item.result === "regression").length, "label regressions across views");
  }
  if (run.status === "complete") latest.set(key, run);
  display([run.repository, run.head.slice(0, 7), run.mode, run.model, run.generatedAt,
    run.status, run.estimatedUsd === null ? "cost unknown" : "$" + run.estimatedUsd].join(" "), run);
}

const groups = new Map<string, Run[]>();
for (const run of latest.values()) {
  const key = [run.mode, run.model].filter(Boolean).join(" ");
  const group = groups.get(key) ?? [];
  group.push(run);
  groups.set(key, group);
}
const totals = Array.from(groups, ([group, items]) => {
  const scores = summarize(items.flatMap(item => item.rows));
  const estimatedUsd = items.some(item => item.estimatedUsd === null) ? null :
    items.reduce((sum, item) => sum + item.estimatedUsd!, 0);
  const coverage = items.length + "/" + suite.cases.length;
  display(group + " latest complete cases " + coverage, scores);
  return { group, coverage, estimatedUsd, ...scores };
});
if (values.output) writeFileSync(values.output, JSON.stringify({ expectations: values.expect,
  runs, history, totals }, null, 2) + "\n", { flag: "wx" });
