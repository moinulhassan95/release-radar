import { z } from "zod";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { answerSchema } from "./validate";
import { instructions } from "./prompt";

export const model = "gpt-4.1-mini";
export type Completion = {
  answer: unknown;
  incomplete?: boolean;
  input: number;
  cached: number;
  output: number;
};
export type Ask = (input: string, evidenceIds?: string[], system?: string) => Promise<Completion>;

export function responseSchema(evidenceIds?: string[]) {
  // Only offer IDs that resolve to executable lines in this patch.
  return evidenceIds?.length
    ? z.strictObject({
        findings: z.array(answerSchema.shape.findings.element.extend({
          evidence: z.enum(evidenceIds),
        })).max(12),
      })
    : answerSchema;
}

export function openAI(key: string, selectedModel = model): Ask {
  const client = new OpenAI({
    apiKey: key,
    baseURL: "https://api.openai.com/v1",
    maxRetries: 0,
    fetchOptions: { redirect: "error" },
    timeout: 45000,
    logLevel: "off",
  });
  return async (input, evidenceIds, system = instructions) => {
    const response = await client.responses.create({
      model: selectedModel,
      instructions: system,
      input,
      store: false,
      max_output_tokens: 4800,
      text: { format: zodTextFormat(responseSchema(evidenceIds), "classification") },
    });
    const usage = response.usage;
    return {
      incomplete: response.status !== "completed",
      answer: response.status === "completed" ? response.output_text : "",
      input: usage?.input_tokens ?? 0,
      cached: usage?.input_tokens_details?.cached_tokens ?? 0,
      output: usage?.output_tokens ?? 0,
    };
  };
}
