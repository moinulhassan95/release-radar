import type { Report } from "./importReport";

// Keep both engines intact. Only the shared checklist uses these decisions.
export function reconcile(report: Report, path: string) {
  const reviewed = report.analysis.reviewed.includes(path);
  const rules = report.features.flatMap(group => {
    const match = group.files.find(file => file.filename === path);
    return match && group.category !== "Needs review" ? [{ ...match, category: group.category }] : [];
  });
  const findings = report.suggestions.filter(item => item.filename === path);
  const accepted = new Set<string>();
  const held = new Set<string>();
  for (const rule of rules) {
    const weak = rule.confidence === "Low" || rule.reason?.startsWith("Enclosing declaration");
    if (reviewed && weak && !findings.some(item => !item.proposed && item.category === rule.category))
      held.add(rule.category);
    else accepted.add(rule.category);
  }
  for (const item of findings) {
    if (!reviewed || item.proposed || item.confidence === "Low" || !item.evidence?.trim())
      held.add(item.category);
    else accepted.add(item.category);
  }
  return { accepted: [...accepted].sort(), held: [...held].filter(name => !accepted.has(name)) };
}
