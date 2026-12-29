import { areaNames } from "../src/areas";
import { answerSchema } from "../src/schema";
export { answerSchema, reportSchema } from "../src/schema";

export function validateAnswer(
  answer: unknown,
  filename: string,
  patch: string,
) {
  const { findings } = answerSchema.parse(answer);
  const seen = new Set<string>();
  const changed = patch.split("\n").filter((line) => /^[+-]/.test(line));
  return findings.map((finding) => {
    if (
      seen.has(finding.category) ||
      finding.category === "Needs review" ||
      finding.evidence.length < 3 ||
      !changed.some((line) => line.includes(finding.evidence))
    ) {
      throw Error("Invalid category or evidence");
    }
    seen.add(finding.category);
    return {
      ...finding,
      filename,
      proposed: !areaNames.includes(finding.category),
    };
  });
}
