import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { answerSchema } from "./validate";
import { instructions } from "./prompt";

export const model = "gpt-4.1-mini";
export type Completion = {
  answer: unknown;
  input: number;
  cached: number;
  output: number;
};
export type Ask = (input: string) => Promise<Completion>;

export function openAI(key: string): Ask {
  const client = new OpenAI({
    apiKey: key,
    baseURL: "https://api.openai.com/v1",
    maxRetries: 0,
    timeout: 45000,
    logLevel: "off",
  });
  return async (input) => {
    const response = await client.responses.create({
      model,
      instructions,
      input,
      store: false,
      max_output_tokens: 1600,
      text: { format: zodTextFormat(answerSchema, "classification") },
    });
    const usage = response.usage;
    return {
      answer: response.status === "completed" ? response.output_text : "",
      input: usage?.input_tokens ?? 0,
      cached: usage?.input_tokens_details.cached_tokens ?? 0,
      output: usage?.output_tokens ?? 0,
    };
  };
}
