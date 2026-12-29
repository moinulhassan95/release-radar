import { test, expect, vi } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildReport } from "../src/report";
import { reportPath, saveReport } from "./io";
import { reportSchema } from "./validate";

test.each(["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY"])("export redacts %s, validates the document and never overwrites a file", name => {
  const directory = mkdtempSync(join(tmpdir(), "release-radar-"));
  try {
    const path = join(directory, "test.json");
    vi.stubEnv(name, "fake-test-key-1983");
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

test("automatic paths include normalized repository, refs, mode and UTC milliseconds", () => {
  const time = new Date("2026-12-29T08:23:31.443Z");
  const sha = "1234567890abcdef".repeat(2) + "12345678";
  expect(reportPath("https://github.com/team/mobile.git", "release/v1", sha, "full", time))
    .toBe(`reports/team_mobile_release-v1_to_${sha}_full_2026-12-29T08-23-31.443Z.json`);
  expect(reportPath("team/mobile", "v1", "v2", "smart", time))
    .toBe("reports/team_mobile_v1_to_v2_smart_2026-12-29T08-23-31.443Z.json");
});

test("long refs stay in one portable filename", () => {
  const path = reportPath("team/" + "a".repeat(100), "a/b".repeat(100), "c/d".repeat(100), "standard");
  expect(path.split("/")).toHaveLength(2);
  expect(path.split("/")[1].length).toBeLessThan(256);
});
