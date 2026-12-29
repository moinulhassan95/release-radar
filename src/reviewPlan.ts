import type { Report } from "./importReport";

import { reconcile } from "./reconcile";

export const views = ["Deterministic", "AI-assisted", "Compare"] as const;
export type View = typeof views[number];

export type Check = {
  category: string;
  action: string;
  expected: string;
  source: string;
  paths: Set<string>;
};

export function reviewPlan(report: Report, view: View) {
  const decisions = new Map<string, string[]>();
  if (view === "Compare") {
    for (const file of report.files)
      decisions.set(file.filename, reconcile(report, file.filename).accepted);
  }
  const groups = new Map<string, Map<string, Check>>();
  function add(category: string, action: string, expected: string, source: string, path: string) {
    if (decisions.has(path) && !decisions.get(path)!.includes(category)) return;
    const checks = groups.get(category) ?? new Map<string, Check>();
    const key = JSON.stringify([action, expected, source]);
    const check = checks.get(key) ?? { category, action, expected, source, paths: new Set<string>() };
    check.paths.add(path);
    checks.set(key, check);
    groups.set(category, checks);
  }
  if (view !== "Deterministic") {
    for (const item of report.suggestions) {
      for (const test of item.tests) {
        add(item.category, test.scenario, test.expectedResult, "AI", item.filename);
      }
    }
  }
  if (view !== "AI-assisted") {
    for (const group of report.features) {
      if (group.category === "Needs review") continue;
      for (const file of group.files) add(group.category, group.check, "", "Rule", file.filename);
    }
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b))
    .map(([category, checks]) => ({ category, checks: [...checks.values()] }));
}
