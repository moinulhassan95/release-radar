import { expect, it } from "vitest";
import type { Report } from "../src/importReport";
import { changes, classify, summarize } from "./scoring";

const fixture = {
  repository: "org/project", base: "a".repeat(40), head: "b".repeat(40),
  expected: { first: ["A", "B"], second: [] },
};
const report = {
  repository: fixture.repository,
  comparison: { baseSha: fixture.base, headSha: fixture.head },
  files: [{ filename: "first" }, { filename: "second" }],
  features: [
    { category: "A", files: [{ filename: "first" }] },
    { category: "Needs review", files: [{ filename: "second" }] },
  ],
  analysis: { reviewed: ["first"] },
  suggestions: ["B", "B", "C"].map(category => ({
    filename: "first", category, proposed: category === "C",
  })),
} as unknown as Report;

it("scores identical reviewed paths and keeps negative controls in all-file results", () => {
  const scores = summarize(classify(report, fixture));
  expect(scores.reviewed?.ai).toMatchObject({ tp: 1, fp: 0, fn: 1, recall: 0.5 });
  expect(scores.reviewed?.combined).toMatchObject({ multiExact: 1, exact: 1, files: 1 });
  expect(scores.all.combined.exact).toBe(2);
  expect(scores.unreviewed).toBe(1);
});

it("leaves AI metrics absent when no files were reviewed", () => {
  const rows = classify(report, fixture).slice(1);
  expect(summarize(rows).reviewed).toBeNull();
  expect(summarize(rows).all.rules.f1).toBeNull();
});

it("rejects mismatched revisions and changed paths", () => {
  expect(() => classify(report, { ...fixture, head: fixture.base })).toThrow(/commit/);
  expect(() => classify(report, { ...fixture, expected: { first: [] } })).toThrow(/paths/);
});

it("tracks both errors and fixes on common reviewed paths", () => {
  const rows = classify(report, fixture);
  const next = rows.map(row => ({ ...row, ai: ["A", "C"] }));
  const delta = changes(rows, next, false);
  expect(delta.matched).toBe(1);
  expect(delta.differences.map(item => [item.label, item.result])).toEqual([
    ["B", "regression"], ["A", "fixed"], ["C", "regression"],
  ]);
});
