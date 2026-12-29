import { expect, test } from "vitest";
import { readReport } from "./importReport";
import { buildReport, serializeReport } from "./report";

const report = buildReport({
  repo: "example/mobile", base: "a", head: "b", baseSha: null, headSha: null,
  files: [{ filename: "Human.swift", status: "modified", additions: 1, deletions: 0, blob_url: "" }],
}, new Map());

test("a browser export can be imported without losing evidence", async () => {
  expect(await readReport(new Blob([serializeReport(report)]))).toEqual(report);
});

test.each([
  ["{", "Invalid JSON"],
  ["{}", "Invalid Release Radar report"],
  ['{"schemaVersion":"2.0"}', "Unsupported report version"],
  [JSON.stringify({ ...report, conflicts: ["unknown"] }), "inconsistent"],
  [JSON.stringify({ ...report, files: [] }), "inconsistent"],
])("reject bad input %#", async (input, message) => {
  await expect(readReport(new Blob([input]))).rejects.toThrow(message);
});

test("limit file size before reading", async () => {
  await expect(readReport({ size: 11 * 1024 * 1024, text: async () => "" })).rejects.toThrow("10 MB");
});
