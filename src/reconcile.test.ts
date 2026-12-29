import { expect, test } from "vitest";
import { reconcile } from "./reconcile";
import { reviewPlan } from "./reviewPlan";
import { analysisInfo, buildReport } from "./report";
import { reportSchema } from "./schema";

const filename = "Example.kt";
function sample() {
  const data = buildReport({ repo: "a/b", base: "a", head: "b", baseSha: null, headSha: null,
    files: [{ filename, status: "modified", additions: 1, deletions: 0, blob_url: "" }],
  }, new Map(), { ...analysisInfo("full"), reviewed: [filename], selected: [filename] });
  return reportSchema.parse({ ...data,
    features: ["Path hint", "Direct call"].map((category, index) => ({
      category, check: "Test action", files: [{ filename, confidence: index ? "High" : "Low",
        reason: index ? "Changed call" : "File path" }],
    })),
    suggestions: ["New", "Uncertain", "Proposed"].map((category, i) => ({
      category, filename, proposed: i === 2, confidence: i === 1 ? "Low" : "High",
      subFeature: "Check", evidence: "open()", source: "conflicting", impact: "Open screen",
      tests: [{ scenario: "Open", expectedResult: "Screen opens" }],
    })),
  });
}

test("keeps direct and supported evidence in Compare and preserves both raw views", () => {
  const report = sample();
  expect(reconcile(report, filename)).toEqual({
    accepted: ["Direct call", "New"], held: ["Path hint", "Uncertain", "Proposed"],
  });
  expect(reviewPlan(report, "Compare").map(group => group.category)).toEqual(["Direct call", "New"]);
  expect(reviewPlan(report, "AI-assisted")).toHaveLength(3);
  expect(reviewPlan(report, "Deterministic")).toHaveLength(2);
});

test("an unreviewed file retains its rules and agreement preserves a weak hint", () => {
  const report = sample();
  report.suggestions[1].category = "Path hint";
  expect(reconcile(report, filename).accepted).toContain("Path hint");
  report.analysis.reviewed = [];
  report.suggestions = [];
  expect(reconcile(report, filename).accepted).toEqual(["Direct call", "Path hint"]);
});
