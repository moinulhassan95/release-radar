import { test, expect, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReport } from "../src/report";
import { saveReport } from "./io";
import { reportSchema } from "./validate";

test("export redacts a canary, validates the document and never overwrites a file", () => {
  const directory = mkdtempSync(join(tmpdir(), "release-radar-"));
  try {
    const path = join(directory, "test.json");
    vi.stubEnv("OPENAI_API_KEY", "fake-test-key-1983");
    const report = buildReport(
      {
        repo: "a/b",
        base: "a",
        head: "b",
        baseSha: null,
        headSha: null,
        files: [],
      },
      new Map(),
    );
    report.analysis.errors.push("fake-test-key-1983");
    saveReport(path, report);
    const saved = readFileSync(path, "utf8");
    expect(saved).not.toContain("fake-test-key-1983");
    expect(reportSchema.parse(JSON.parse(saved)).schemaVersion).toBe("1.0");
    expect(() => saveReport(path, report)).toThrow(/EEXIST/);
    expect(() =>
      reportSchema.parse({ ...report, schemaVersion: "2" }),
    ).toThrow();
  } finally {
    vi.unstubAllEnvs();
    rmSync(directory, { recursive: true, force: true });
  }
});
