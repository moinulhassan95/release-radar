import { expect, test } from "vitest";
import { callerIndex, callersOf } from "./callers";
import { groupFiles } from "./areas";
import { excerpt } from "../cli/prompt";
import { validateAnswer } from "../cli/validate";
import { reviewPlan } from "./reviewPlan";
import { buildReport } from "./report";
import { reportSchema } from "./schema";

const file = { status: "modified", additions: 1, deletions: 0, blob_url: "", filename: "core.ts", patch: "+if (sessionExpired) return false;" };
const sources = new Map([
  ["core.ts", "import { screen } from './Page';\nexport function ready() { return screen(); }"],
  ["Bridge.ts", "import { ready as check } from './core';\nexport function refresh() { return check(); }"],
  ["Page.ts", "import { refresh } from './Bridge';\nexport function screen() { return refresh() && processPayment(); }"],
  ["Unused.ts", "import { ready } from './core';\nshowCamera();"],
  ["test/core.ts", "import { ready } from '../core';\nready();"],
]);

test("follow used imports up two hops without unrelated screens, tests or cycles", () => {
  const graph = callerIndex(sources);
  expect(callersOf(graph, file.filename).map(link => link.chain)).toEqual([
    ["Bridge.ts"], ["Bridge.ts", "Page.ts"],
  ]);
  expect(excerpt(file, sources, 6000).context).toContain("Bridge.ts ← Page.ts");
  const result = groupFiles([file], sources);
  expect(result.get("Payments and checkout")?.files[0].reason).toContain("Page.ts");
  expect(result.has("Authentication")).toBe(true);
});

test("native caller cycles stop and test fixtures do not affect production", () => {
  const graph = callerIndex(new Map([
    ["A.swift", "struct First { func start() { Second().call() } }"],
    ["B.swift", "struct Second { func call() { First().start() } }"],
  ]));
  expect(callersOf(graph, "A.swift").map(item => item.chain)).toEqual([["B.swift"]]);
});

test.each([
  '+const label = "AVPlayer processPayment";',
  "+/*\n+processPayment()\n+*/",
  "-return processPayment(10);\n+const amount = 10;\n+return processPayment(amount);",
  "-  processPayment()\n+    processPayment()",
])("non-behavioral edits are left for review %#", patch => {
  expect([...groupFiles([{filename: "Payment.ts", patch}]).keys()]).toEqual(["Needs review"]);
});

test("changed executable branches can require several regression checks", () => {
  const patch = "+if (cameraAccess && fingerprintMatched) unlock(); // processPayment()";
  expect([...groupFiles([{...file, patch}]).keys()].sort()).toEqual([
    "Authentication", "Biometrics and secure storage", "Camera and video capture", "Permissions and privacy",
  ]);
});

const finding = {
  category: "Authentication", subFeature: "Session expiry", confidence: "Medium",
  evidence: "sessionExpired", impact: "Protected actions stop",
  tests: [{scenario: "Expire session", expectedResult: "Request sign-in"}],
};

test("six supported effects survive and quoted keywords are discarded", () => {
  const findings = ["Authentication", "Networking", "Payments and checkout", "Data storage",
    "Subscriptions and purchases", "Background tasks and sync"].map(category => ({...finding, category}));
  const patch = file.patch + '\n+const example = "AVPlayer";';
  expect(validateAnswer({findings: [...findings, {...finding, category: "Video playback", evidence: "AVPlayer"}]},
    file.filename, patch)).toHaveLength(6);
});

test("checklist combines identical checks across files without merging different outcomes", () => {
  const report = reportSchema.parse(buildReport({
    repo: "a/b", base: "a", head: "b", baseSha: null, headSha: null, files: [],
  }, new Map()));
  const item = {...finding, filename: "a.ts", proposed: false, confidence: "Medium" as const, source: "combined" as const};
  report.suggestions = [item, {...item, filename: "b.ts"}, {...item, tests: [{scenario: "Expire session", expectedResult: "Close app"}]}];
  const [group] = reviewPlan(report, "Compare");
  expect(group.checks).toHaveLength(2);
  expect(group.checks[0].paths.size).toBe(2);
  expect(reviewPlan(report, "Deterministic")).toEqual([]);
});
