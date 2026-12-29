import { z } from "zod";
import { instructions } from "./prompt";
import { model as defaultOpenAI, openAI, responseSchema, type Ask } from "./openai";

const defaults = {
  openai: defaultOpenAI,
  claude: "claude-haiku-5-5",
  gemini: "gemini-3.5-flash-lite",
  ollama: "qwen3:8b",
};
export const keys = {
  openai: "OPENAI_API_KEY",
  claude: "ANTHROPIC_API_KEY",
  gemini: "GEMINI_API_KEY",
  ollama: null,
};
export type Provider = keyof typeof defaults;
export type Selection = { provider: Provider; model: string; label: string };
export class ConfigurationError extends Error {}

export function selectProvider(name?: string, model?: string, previous?: string | null): Selection {
  // Keep v1 reports compatible. Older reports contain an unprefixed OpenAI model.
  const prefix = previous?.match(/^(claude|gemini|ollama)\/(.+)$/);
  const provider = name === "anthropic" ? "claude" : name ?? prefix?.[1] ?? "openai";
  if (provider !== "openai" && provider !== "claude" && provider !== "gemini" && provider !== "ollama")
    throw new ConfigurationError("Choose openai, claude, gemini or ollama.");
  const id = model ?? prefix?.[2] ?? previous ?? defaults[provider];
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,159}$/.test(id) || /^(sk-|AIza)/i.test(id) ||
      (provider === "ollama" && /cloud$/i.test(id)))
    throw new ConfigurationError("Use a model ID, not a key, URL or cloud Ollama tag.");
  const label = provider === "openai" ? id : provider + "/" + id;
  if (previous && label !== previous)
    throw new ConfigurationError("Resume requires the original provider and model.");
  return { provider, model: id, label };
}

// Use the common subset accepted by the three JSON Schema APIs. The full
// validation and evidence checks still run locally on every response.
function portableSchema(ids?: string[]) {
  const schema = z.toJSONSchema(responseSchema(ids), {
    override({ jsonSchema }) {
      delete jsonSchema.minLength;
      delete jsonSchema.maxLength;
      delete jsonSchema.minItems;
      delete jsonSchema.maxItems;
    },
  });
  delete schema.$schema;
  return schema;
}

async function post(url: string, body: object, headers: Record<string, string>, timeout = 60000) {
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body), signal: AbortSignal.timeout(timeout), redirect: "error",
  });
  if (!response.ok) throw Object.assign(new Error("Provider request failed"), { status: response.status });
  return response.json();
}

const ollama = "http://127.0.0.1:11434/api";

export function createClient({ provider, model }: Selection, key?: string): Ask | undefined {
  if (provider === "ollama") {
    let local = false;
    return async (input, ids, system = instructions) => {
      if (!local) {
        const info = await post(ollama + "/show", { model }, {});
        if (info.remote_model || info.remote_host)
          throw new ConfigurationError("Ollama requires a locally installed model.");
        local = true;
      }
      const data = await post(ollama + "/chat", {
        model, stream: false, format: portableSchema(ids),
        messages: [{ role: "system", content: system }, { role: "user", content: input }],
        options: { temperature: 0, num_predict: 4800, num_ctx: 16384 },
      }, {}, 300000);
      return {
        answer: data.message?.content, incomplete: !data.done || data.done_reason === "length",
        input: data.prompt_eval_count ?? 0, cached: 0, output: data.eval_count ?? 0,
      };
    };
  }
  if (!key) return;
  if (provider === "openai") return openAI(key, model);
  if (provider === "claude") return async (input, ids, system = instructions) => {
    const data = await post("https://api.anthropic.com/v1/messages", {
      model, system, messages: [{ role: "user", content: input }],
      max_tokens: 4800, output_config: { format: { type: "json_schema", schema: portableSchema(ids) } },
    }, { "x-api-key": key, "anthropic-version": "2023-06-01" });
    const usage = data.usage;
    const cached = usage?.cache_read_input_tokens ?? 0;
    return {
      answer: data.content?.find((block: { type: string }) => block.type === "text")?.text,
      incomplete: data.stop_reason !== "end_turn",
      input: (usage?.input_tokens ?? 0) + cached + (usage?.cache_creation_input_tokens ?? 0),
      cached, output: usage?.output_tokens ?? 0,
    };
  };
  return async (input, ids, system = instructions) => {
    const data = await post("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: input }] }],
      generationConfig: {
        responseMimeType: "application/json", responseJsonSchema: portableSchema(ids), maxOutputTokens: 4800,
      },
    }, { "x-goog-api-key": key });
    const candidate = data.candidates?.[0];
    const usage = data.usageMetadata;
    return {
      answer: candidate?.content?.parts?.filter((part: { thought?: boolean }) => !part.thought)
        .map((part: { text: string }) => part.text).join(""),
      incomplete: candidate?.finishReason !== "STOP",
      input: usage?.promptTokenCount ?? 0, cached: usage?.cachedContentTokenCount ?? 0,
      output: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
    };
  };
}
