import { behaviorNote, changedCode, codeOnly } from "../src/behavior";
import { areaNames } from "../src/areas";
import { answerSchema } from "../src/schema";
export { answerSchema, reportSchema } from "../src/schema";

export class FindingError extends Error {}

export function evidenceLines(patch: string) {
  const executable = new Set(changedCode(patch).map(change => change.raw));
  const lines = new Map<string, string>();
  patch.split("\n").forEach((line, index) => {
    if (!/^[+-]/.test(line) || !executable.has(line.slice(1))) return;
    const text = line.slice(1).trim().slice(0, 600).trimEnd();
    if (text.length < 3 || !/\w/.test(codeOnly(text)) || /^import\b/.test(text)) return;
    lines.set("#" + (index + 1), text);
  });
  return lines;
}

export function validateAnswer(answer: unknown, filename: string, patch: string) {
  const { findings } = answerSchema.parse(answer);
  const seen = new Set<string>();
  const lines = evidenceLines(patch);
  const executable = changedCode(patch);
  const note = behaviorNote(patch);
  return findings.flatMap(finding => {
    const { category } = finding;
    if (category === "Needs review") throw new FindingError("Reserved category returned");
    const id = /^#\d+$/.test(finding.evidence);
    const evidence = id ? lines.get(finding.evidence) : finding.evidence;
    if (!evidence) throw new FindingError("Evidence ID is not an eligible changed line");
    if (evidence.length < 3) throw new FindingError("Evidence is too short");
    if (!id && !patch.split("\n").some(line => /^[+-]/.test(line) && line.slice(1).includes(evidence)))
      throw new FindingError("Evidence does not match the patch");
    const token = codeOnly(evidence).trim();
    if (note || !token || !executable.some(line =>
      line.raw.includes(evidence) && line.text.includes(token))) return [];

    // Different scenarios can share a category. Only drop identical findings.
    const item = { ...finding, evidence, filename, proposed: !areaNames.includes(category) };
    const key = JSON.stringify(item);
    if (seen.has(key)) return [];
    seen.add(key);
    return [item];
  });
}
