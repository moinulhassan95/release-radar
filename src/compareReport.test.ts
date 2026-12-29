import { expect, test } from "vitest";
import { compareReport } from "./compareReport";
import { analysisInfo, buildReport } from "./report";
import { reportSchema } from "./schema";

const filename = "Human.swift";
function comparison(categories: string[], suggestions: string[], reviewed = true) {
  const report = buildReport({
    repo: "example/mobile", base: "a", head: "b", baseSha: null, headSha: null,
    files: [{ filename, status: "modified", additions: 1, deletions: 0, blob_url: "" }],
  }, new Map(), {
    ...analysisInfo("full"), selected: [filename], reviewed: reviewed ? [filename] : [],
  }, suggestions.map(category => ({
    filename, category, subFeature: "Retry", confidence: "High", proposed: false,
    evidence: "retry()", impact: "Retry the action", tests: [{ scenario: "Retry", expectedResult: "Success" }],
  })));
  return compareReport(reportSchema.parse({
    ...report,
    features: categories.map(category => ({
      category, check: "Test retry", files: [{ filename, reason: "retry()", confidence: "High" }],
    })),
  }))[0];
}

test("one file can have agreement, additions and possible misses", () => {
  expect(comparison(["Playback", "Audio"], ["Playback", "Payments"])).toMatchObject({
    agreed: ["Playback"], added: ["Payments"], missed: ["Audio"],
  });
});

test("a placeholder is never a missed category", () => {
  expect(comparison(["Needs review"], ["Payments", "Payments"])).toMatchObject({
    added: ["Payments"], missed: [],
  });
});

test("an empty review differs from a skipped or incomplete review", () => {
  expect(comparison(["Audio"], []).missed).toEqual(["Audio"]);
  expect(comparison(["Audio"], [], false).missed).toEqual([]);
});
