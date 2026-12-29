import { expect, test, vi } from "vitest";
import { analyze } from "./analysis";
import { redact } from "./prompt";
import { reportSchema } from "./validate";
import type { Comparison } from "../src/report";
import { openAI } from "./openai";

const options = { mode: "smart" as const, maxFiles: 10, maxChars: 2000 };
const file = {
  filename: "Human.swift",
  status: "modified",
  additions: 1,
  deletions: 1,
  blob_url: "https://github.com/a/b",
  patch: "-if attempts < 3\n+if attempts < 5",
};
const data: Comparison = {
  repo: "a/b",
  base: "v1",
  head: "v2",
  baseSha: null,
  headSha: null,
  files: [file],
};
const finding = {
  category: "Payments and checkout",
  subFeature: "Retry",
  confidence: "Medium",
  evidence: "attempts < 5",
  impact: "Longer waits",
  tests: [
    { scenario: "Retry four times", expectedResult: "Fourth attempt allowed" },
  ],
};
const result = {
  input: 100,
  cached: 0,
  output: 200,
  answer: { findings: [finding] },
};

test("standard never contacts AI and smart preserves unmatched baseline", async () => {
  const ask = vi.fn(async () => result);
  const basic = await analyze(
    data,
    new Map(),
    { ...options, mode: "standard" },
    ask,
  );
  expect(ask).not.toHaveBeenCalled();
  const report = await analyze(data, new Map(), options, ask);
  expect(reportSchema.parse(report)).toEqual(report);
  expect(report.features).toEqual(basic.features);
  expect(report.suggestions[0].source).toBe("ai-assisted");
  expect(report.summary.needsReview).toBe(0);
  expect(report.analysis.estimatedUsd).toBeCloseTo(0.00036, 6);
});

test("smart skips strong matches and full reviews them", async () => {
  const item = { ...data, files: [{ ...file, patch: "+processPayment()" }] };
  const ask = vi.fn(async () => ({ ...result, answer: { findings: [] } }));
  await analyze(item, new Map(), options, ask);
  expect(ask).not.toHaveBeenCalled();
  await analyze(item, new Map(), { ...options, mode: "full" }, ask);
  expect(ask).toHaveBeenCalledOnce();
});

test.each([
  "invalid",
  { findings: [{ ...finding, evidence: "not in patch" }] },
  { findings: [{ ...finding, extra: true }] },
])("reject invalid output", async (answer) => {
  const report = await analyze(data, new Map(), options, async () => ({
    ...result,
    answer,
  }));
  expect(report.analysis.status).toBe("failed");
  expect(report.suggestions).toEqual([]);
  expect(report.features).toHaveLength(1);
});

test("missing key and failed requests keep the report without leaking exceptions", async () => {
  const missing = await analyze(data, new Map(), options);
  expect(missing.analysis.status).toBe("failed");
  const failed = await analyze(data, new Map(), options, async () => {
    throw Object.assign(Error("secret-value"), { status: 429 });
  });
  expect(JSON.stringify(failed)).not.toContain("secret-value");
  expect(failed.analysis.errors[0]).toContain("429");
});

test("filter credentials, skip sensitive paths, and enforce file limit", async () => {
  expect(
    redact("token = abcdef\nBearer abcdef\nsk-proj-abcdef12345"),
  ).not.toContain("abcdef");
  const files = [
    file,
    { ...file, filename: "Other.swift" },
    { ...file, filename: "secrets.ts" },
  ];
  const report = await analyze(
    { ...data, files },
    new Map(),
    { ...options, maxFiles: 1 },
    async () => result,
  );
  expect(report.analysis.skipped).toEqual(["Other.swift"]);
  expect(report.analysis.status).toBe("partial");
});

test("OpenAI request uses strict schema without storage and parses output", async () => {
  const mock = vi.fn(async (request: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    expect(body.store).toBe(false);
    expect(body.text.format.strict).toBe(true);
    return Response.json({
      object: "response",
      status: "completed",
      output: [
        {
          type: "message",
          content: [
            { type: "output_text", text: JSON.stringify(result.answer) },
          ],
        },
      ],
    });
  });
  vi.stubGlobal("fetch", mock);
  try {
    const response = await openAI("dummy-key")("mock");
    expect(JSON.parse(String(response.answer))).toEqual(result.answer);
  } finally {
    vi.unstubAllGlobals();
  }
});

test.each([
  ["full", undefined, 25],
  ["smart", undefined, 10],
  ["full", 4, 4],
  ["smart", 15, 15],
] as const)("%s with limit %s reviews %i eligible files", async (mode, maxFiles, expected) => {
  const files = Array.from({ length: 25 }, (_, index) => ({
    ...file, filename: `Human${index}.swift`,
  }));
  const ask = vi.fn(async () => result);
  const { analysis } = await analyze(
    { ...data, files: [...files, { ...file, patch: undefined }] },
    new Map(),
    { mode, maxFiles, maxChars: 2000 },
    ask,
  );
  expect(ask).toHaveBeenCalledTimes(expected);
  expect(analysis.reviewed).toEqual(files.slice(0, expected).map(item => item.filename));
  expect(analysis.skipped).toHaveLength(files.length - expected);
  expect(analysis.status).toBe(expected === files.length ? "complete" : "partial");
});

test("resume reuses completed files and costs and rejects different revisions", async () => {
  const comparison = { ...data, baseSha: "a".repeat(40), headSha: "b".repeat(40),
    files: [file, { ...file, filename: "Other.swift" }] };
  const partial = await analyze(comparison, new Map(), options,
    vi.fn().mockResolvedValueOnce(result).mockResolvedValueOnce({ ...result, answer: "invalid" }));
  const previous = reportSchema.parse(partial);
  const ask = vi.fn(async () => result);
  await expect(analyze({ ...comparison, headSha: "d".repeat(40) }, new Map(),
    { ...options, previous }, ask)).rejects.toThrow("Resume mismatch");
  expect(ask).not.toHaveBeenCalled();
  const resumed = await analyze(comparison, new Map(), { ...options, previous }, ask);
  expect(ask).toHaveBeenCalledOnce();
  expect(resumed.analysis.status).toBe("complete");
  expect(resumed.analysis.inputTokens).toBe(300);
  expect(resumed.suggestions).toHaveLength(2);
  expect(resumed.suggestions[0]).toEqual(previous.suggestions[0]);
  expect(previous.analysis.reviewed).toHaveLength(1);
});

test("bad model output does not cancel later files and line IDs resolve to real evidence", async () => {
  const files = Array.from({length: 4}, (_, i) => ({ ...file, filename: i + ".swift" }));
  const ask = vi.fn()
    .mockResolvedValueOnce({ ...result, incomplete: true })
    .mockResolvedValueOnce({ ...result, answer: {} })
    .mockResolvedValueOnce({ ...result, answer: {findings: [{ ...finding, evidence: "#900" }]} })
    .mockResolvedValueOnce({ ...result, answer: {findings: [{ ...finding, evidence: "#2" }]} });
  const report = await analyze({ ...data, files }, new Map(), options, ask);
  expect(report.analysis.errors).toEqual(["0.swift · Incomplete model response",
    "1.swift · Invalid response structure", "2.swift · Evidence ID is not an eligible changed line"]);
  expect(report.analysis.reviewed).toEqual(["3.swift"]);
  expect(report.suggestions[0].evidence).toBe("if attempts < 5");
});

test("the outgoing structured schema permits only executable patch IDs", async () => {
  const patch = "@@ -0,0 +1,5 @@\n+import x from './x';\n+// note\n+if (ready) {\n+  refund();\n+}";
  const mock = vi.fn(async (_request: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    const evidence = body.text.format.schema.properties.findings.items.properties.evidence;
    expect(evidence.enum).toEqual(["#4", "#5"]);
    expect(JSON.parse(body.input).patch).toContain("#5 +  refund();");
    return Response.json({object:"response", status:"completed", output:[
      {type:"message",content:[{type:"output_text",text:JSON.stringify({findings:[
        {...finding, evidence:"#4"}, {...finding, evidence:"#5"}, {...finding, evidence:"#5"},
      ]})}]},
    ]});
  });
  vi.stubGlobal("fetch", mock);
  try {
    const report = await analyze({...data, files:[{...file, patch}]}, new Map(),
      {...options,mode:"full"},openAI("dummy-key"));
    expect(report.analysis.errors).toEqual([]);
    expect(report.suggestions.map(item => item.evidence)).toEqual(["if (ready) {", "refund();"]);
  } finally {
    vi.unstubAllGlobals();
  }
});
