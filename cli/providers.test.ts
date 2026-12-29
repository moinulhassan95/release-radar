import { afterEach, expect, test, vi } from "vitest";
import { analyze } from "./analysis";
import { createClient, selectProvider } from "./providers";
import { reportSchema } from "./validate";

const comparison = {
  repo: "team/app", base: "a", head: "b", baseSha: "a".repeat(40), headSha: "b".repeat(40),
  files: [{ filename: "View.swift", status: "modified", additions: 1, deletions: 0,
    patch: "+startCheckout()", blob_url: "" }],
};
const answer = JSON.stringify({ findings: [{
  category: "Payments and checkout", subFeature: "Submit", confidence: "Medium",
  evidence: "#1", impact: "Opens checkout",
  tests: [{ scenario: "Submit", expectedResult: "Checkout opens" }],
}] });

afterEach(() => vi.unstubAllGlobals());

test.each(["openai", "claude", "gemini", "ollama"])("Full report for %s", async provider => {
  const selection = selectProvider(provider);
  const mock = vi.fn(async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const headers = new Headers(init.headers);
    expect(String(url)).not.toContain("fake-key");
    expect(init.body).not.toContain("fake-key");
    if (provider === "openai") {
      expect(String(url)).toBe("https://api.openai.com/v1/responses");
      expect(headers.get("authorization")).toBe("Bearer fake-key");
      return Response.json({ object: "response", status: "completed",
        output: [{ type: "message", content: [{ type: "output_text", text: answer }] }],
        usage: { input_tokens: 15, output_tokens: 5 } });
    }
    expect(init.redirect).toBe("error");
    expect(headers.get("authorization")).toBeNull();
    if (provider === "claude") {
      expect(url).toBe("https://api.anthropic.com/v1/messages");
      expect(headers.get("x-api-key")).toBe("fake-key");
      expect(headers.get("x-goog-api-key")).toBeNull();
      const schema = body.output_config.format.schema;
      expect(schema.properties.findings.items.properties.evidence.enum).toEqual(["#1"]);
      expect(JSON.stringify(schema)).not.toMatch(/minLength|maxLength|maxItems/);
      return Response.json({ stop_reason: "end_turn", content: [{ type: "text", text: answer }],
        usage: { input_tokens: 12, cache_read_input_tokens: 3, output_tokens: 5 } });
    }
    if (provider === "gemini") {
      expect(url).toBe("https://generativelanguage.googleapis.com/v1beta/models/" + selection.model + ":generateContent");
      expect(headers.get("x-goog-api-key")).toBe("fake-key");
      expect(headers.get("x-api-key")).toBeNull();
      expect(body.generationConfig.responseJsonSchema.type).toBe("object");
      return Response.json({ candidates: [{ finishReason: "STOP", content: { parts: [{ text: answer }] } }],
        usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 4, thoughtsTokenCount: 1 } });
    }
    expect(headers.get("x-api-key")).toBeNull();
    expect(headers.get("x-goog-api-key")).toBeNull();
    if (url.endsWith("/show")) return Response.json({ details: { family: "local" } });
    expect(url).toBe("http://127.0.0.1:11434/api/chat");
    expect(body.stream).toBe(false);
    expect(body.format.type).toBe("object");
    return Response.json({ done: true, message: { content: answer }, prompt_eval_count: 15, eval_count: 5 });
  });
  vi.stubGlobal("fetch", mock);
  const report = reportSchema.parse(await analyze(comparison, new Map(),
    { mode: "full", selection, maxChars: 6000 }, createClient(selection, "fake-key")));
  expect(report.analysis.errors).toEqual([]);
  expect(report.analysis.model).toBe(selection.label);
  expect(report.analysis.inputTokens).toBe(15);
  expect(report.analysis.outputTokens).toBe(5);
  expect(report.suggestions[0].evidence).toBe("startCheckout()");
  expect(selectProvider(undefined, undefined, report.analysis.model)).toEqual(selection);
  expect(report.analysis.estimatedUsd).toBe(provider === "openai" ? 0.000014 : provider === "ollama" ? 0 : null);
  expect(mock).toHaveBeenCalledTimes(provider === "ollama" ? 2 : 1);
});

test("no silent fallback, key reuse or provider switching on resume", () => {
  expect(selectProvider("anthropic")).toEqual(selectProvider("claude"));
  expect(selectProvider().provider).toBe("openai");
  expect(createClient(selectProvider("gemini"))).toBeUndefined();
  expect(() => selectProvider("other")).toThrow();
  expect(() => selectProvider("ollama", "test:cloud")).toThrow();
  expect(() => selectProvider("gemini", "https://example.com")).toThrow();
  expect(() => selectProvider("openai", undefined, "claude/haiku")).toThrow(/Resume/);
  expect(() => selectProvider("gemini", "changed", "gemini/previous")).toThrow(/Resume/);
});

test("a remote Ollama model never receives source", async () => {
  const mock = vi.fn(async () => Response.json({ remote_model: "remote" }));
  vi.stubGlobal("fetch", mock);
  await expect(createClient(selectProvider("ollama"))!("private input")).rejects.toThrow(/locally installed/);
  expect(mock).toHaveBeenCalledOnce();
  expect(JSON.stringify(mock.mock.calls)).not.toContain("private input");
});

test("an HTTP failure preserves the rules without returning server text", async () => {
  vi.stubGlobal("fetch", async () => new Response("sensitive data", { status: 401 }));
  const selection = selectProvider("claude");
  const report = await analyze(comparison, new Map(), { mode: "full", selection, maxChars: 6000 },
    createClient(selection, "dummy"));
  expect(report.analysis.errors).toEqual(["View.swift · API error 401"]);
  expect(report.features.length).toBeGreaterThan(0);
  expect(JSON.stringify(report)).not.toContain("sensitive data");
});
