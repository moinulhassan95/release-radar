import type { Report } from "./importReport";

import { reconcile } from "./reconcile";

export function compareReport(report: Report) {
  const reviewed = new Set(report.analysis.reviewed);
  return report.files.map(file => {
    const rules = report.features.flatMap(group => {
      const match = group.files.find(item => item.filename === file.filename);
      return match ? [{ ...match, category: group.category, check: group.check }] : [];
    });
    const findings = report.suggestions.filter(item => item.filename === file.filename);
    const categories = new Set(rules.map(rule => rule.category));
    categories.delete("Needs review");
    const suggested = new Set(findings.map(item => item.category));
    const missed = reviewed.has(file.filename)
      ? [...categories].filter(category => !suggested.has(category))
      : [];
    const added = [...suggested].filter(category => !categories.has(category));
    const agreed = [...suggested].filter(category => categories.has(category));
    return { ...file, ...reconcile(report, file.filename), rules, findings, missed, added, agreed };
  });
}
