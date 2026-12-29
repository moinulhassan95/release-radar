import { reconcile } from "../src/reconcile";
import { z } from "zod";
import type { Report } from "../src/importReport";

const sha = z.string().regex(/^[a-f0-9]{40}$/);
const name = z.string().min(1);
export const suiteSchema = z.object({
  cases: z.array(z.object({
    repository: name,
    base: sha,
    head: sha,
    expected: z.record(name, z.array(name)),
  })).min(1),
});
type Fixture = z.infer<typeof suiteSchema>["cases"][number];

function unique(labels: string[]) {
  return [...new Set(labels.filter(label => label !== "Needs review"))].sort();
}

export function classify(report: Report, fixture: Fixture) {
  const { baseSha, headSha } = report.comparison;
  if (report.repository !== fixture.repository || baseSha !== fixture.base || headSha !== fixture.head)
    throw Error("Repository or commit pair differs from expectations.");
  const paths = Object.keys(fixture.expected);
  const files = new Set(report.files.map(file => file.filename));
  if (!paths.length || files.size !== paths.length || paths.some(path => !files.has(path)))
    throw Error("Changed paths differ from expectations.");

  const reviewed = new Set(report.analysis.reviewed);
  return paths.map(path => {
    const rules = unique(report.features.filter(group =>
      group.files.some(file => file.filename === path)).map(group => group.category));
    const ai = reviewed.has(path) ? unique(report.suggestions.filter(item =>
      item.filename === path && !item.proposed).map(item => item.category)) : null;
    return { path, reconciled: reconcile(report, path).accepted, expected: unique(fixture.expected[path]), rules, ai,
      combined: unique([...rules, ...(ai ?? [])]) };
  });
}

type Row = ReturnType<typeof classify>[number];
const views = ["rules", "ai", "combined", "reconciled"] as const;
type View = typeof views[number];

export function metrics(rows: Row[], view: View) {
  let tp = 0, fp = 0, fn = 0, exact = 0, multi = 0, multiExact = 0;
  for (const row of rows) {
    const labels = row[view];
    if (!labels) throw Error("Missing prediction for " + row.path);
    const hits = labels.filter(label => row.expected.includes(label)).length;
    tp += hits;
    fp += labels.length - hits;
    fn += row.expected.length - hits;
    const match = hits === labels.length && hits === row.expected.length;
    if (match) exact++;
    if (row.expected.length > 1) {
      multi++;
      if (match) multiExact++;
    }
  }
  return { files: rows.length, exact, tp, fp, fn, multi, multiExact,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
    f1: 2 * tp + fp + fn ? 2 * tp / (2 * tp + fp + fn) : null };
}

export function summarize(rows: Row[]) {
  const reviewed = rows.filter(row => row.ai !== null);
  return {
    all: { rules: metrics(rows, "rules"), combined: metrics(rows, "combined"), reconciled: metrics(rows, "reconciled") },
    reviewed: reviewed.length ? {
      rules: metrics(reviewed, "rules"), ai: metrics(reviewed, "ai"),
      combined: metrics(reviewed, "combined"), reconciled: metrics(reviewed, "reconciled"),
    } : null,
    unreviewed: rows.length - reviewed.length,
  };
}

// Compare label errors even when both versions got the file partly wrong.
export function changes(before: Row[], after: Row[], standard: boolean) {
  const previous = new Map(before.map(row => [row.path, row]));
  const common = after.filter(row => standard ||
    (row.ai !== null && previous.get(row.path)?.ai != null));
  const differences = [];
  for (const row of common) {
    const old = previous.get(row.path)!;
    for (const view of views) {
      if (standard && view !== "rules") continue;
      for (const label of new Set([...old[view]!, ...row[view]!])) {
        const was = old[view]!.includes(label);
        const now = row[view]!.includes(label);
        if (was === now) continue;
        differences.push({ path: row.path, view, label,
          result: row.expected.includes(label) === now ? "fixed" : "regression" });
      }
    }
  }
  return { matched: common.length, differences };
}
