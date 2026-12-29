import { expect, test } from "vitest";
import {
  analysisInfo,
  buildReport,
  comparisonData,
  serializeReport,
  type Suggestion,
} from "./report";

const file = {
  filename: "Human.swift",
  status: "modified",
  additions: 1,
  deletions: 0,
  blob_url: "https://github.com/a/b",
  patch: "+processPayment() // sensitive-text",
};
const data = comparisonData("a/b", "start", "end", {
  files: [file],
  base_commit: { sha: "a".repeat(40) },
  commits: [{ sha: "b".repeat(40) }],
  total_commits: 1,
});
const suggestion: Suggestion = {
  filename: file.filename,
  category: "Payments and checkout",
  subFeature: "Retry",
  evidence: "amount changed",
  impact: "Retry a charge",
  tests: [],
  confidence: "Medium",
  proposed: false,
};

test("export keeps references, evidence and coverage without source or patches", () => {
  const report = buildReport(data, new Map([["Other.swift", "private-text"]]));
  expect(report.comparison.headSha).toBe("b".repeat(40));
  expect(report.features[0].files[0].reason).toContain("processPayment");
  expect(report.coverage.unavailable).toEqual(["Human.swift"]);
  expect(serializeReport(report)).not.toMatch(
    /sensitive-text|private-text|patch":/,
  );
});

test("keep both interpretations when suggestions disagree", () => {
  const out = buildReport(data, new Map(), analysisInfo("full"), [
    suggestion,
    { ...suggestion, category: "Networking" },
  ]);
  expect(out.suggestions.map((s) => s.source)).toEqual([
    "combined",
    "conflicting",
  ]);
  expect(out.conflicts).toEqual(["Human.swift"]);
  expect(out.features).toHaveLength(1);
});

test("missing patches, empty reports and truncated histories", () => {
  const out = comparisonData("a/b", "v1", "v2", {
    files: [],
    commits: [{ sha: "wrong" }],
    total_commits: 300,
  });
  expect(out.headSha).toBeNull();
  expect(buildReport(out, new Map()).summary.totalFiles).toBe(0);
  expect(
    buildReport({ ...out, files: [{ ...file, patch: undefined }] }, new Map())
      .coverage.missingPatches,
  ).toEqual(["Human.swift"]);
});
