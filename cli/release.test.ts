import { expect, test } from "vitest";
import { analyze } from "./analysis";
import { flowContext, focusPatch, releaseOverview } from "./release";
import { evidenceLines } from "./validate";

function change(filename: string, patch: string) {
  return { filename, patch, status: "modified", additions: 1, deletions: 1, blob_url: "" };
}

test("Full reasons over unrelated filenames without classifier predictions or sensitive paths", async () => {
  const files = [change("A.ts", "+processPayment()"), change("B.kt", "-releaseReservation()"),
    change("credentials.kt", "+privateOperation()")];
  const requests: string[] = [];
  const result = await analyze({ files, repo: "org/app", base: "a", head: "b",
    baseSha: null, headSha: null, subjects: ["Cancel order on failure", "Bearer abcde123456"] },
    new Map(), { mode: "full", maxChars: 2000, releaseContext: true }, async input => {
      requests.push(input);
      return { answer: { findings: [] }, input: 1, cached: 0, output: 0 };
    });
  expect(result.analysis.reviewed).toHaveLength(2);
  expect(requests).toHaveLength(2);
  for (const raw of requests) {
    const input = JSON.parse(raw);
    expect(input.release).toContain("Cancel order");
    expect(input.release).toContain("-releaseReservation()");
    expect(input.release).toContain("+processPayment()");
    expect(raw).not.toMatch(/abcde123456|privateOperation|Payments and checkout|"rules"/);
    expect(input.patch.length + input.context.length + input.release.length).toBeLessThanOrEqual(2000);
  }
});

test("large patch preserves removed behavior and late failure evidence as complete lines", () => {
  const patch = "-allowAccess()\n" + "+setValue(0)\n".repeat(200) + "+if (error) return retry()";
  const compact = focusPatch(patch, 240);
  expect(compact.length).toBeLessThanOrEqual(240);
  expect([...evidenceLines(compact).values()]).toEqual(expect.arrayContaining(["allowAccess()", "if (error) return retry()"]));
  expect(compact.split("\n").every(line => patch.split("\n").includes(line))).toBe(true);
});

test("uses multiple hunk locations and keeps tiny overview budgets empty", () => {
  const source = ["function enter() {", "save()", ...Array(20).fill(""), "function leave() {", "cancel()"].join("\n");
  const context = flowContext("@@ -2 +2 @@\n+save()\n@@ -24 +24 @@\n+cancel()", source, 400);
  expect(context).toContain("enter()");
  expect(context).toContain("leave()");
  expect(releaseOverview([change("X.kt", "+start()")], ["one"], 12)).toBe("");
});

test("default Full retains the rule-guided review and omits commit subjects", async () => {
  const files = [change("Order.ts", "+processPayment()")];
  const requests: string[] = [];
  await analyze({ files, repo: "org/app", base: "a", head: "b",
    baseSha: null, headSha: null, subjects: ["Internal summary"] },
    new Map(), { mode: "full", maxChars: 2000 }, async input => {
      requests.push(input);
      return { answer: { findings: [] }, input: 1, cached: 0, output: 0 };
    });
  expect(JSON.parse(requests[0]).rules[0].category).toBe("Payments and checkout");
  expect(requests[0]).not.toContain("Internal summary");
});
