import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, extname } from "node:path";
import { reportSchema } from "./validate";
import { type buildReport, serializeReport } from "../src/report";
import { openAI } from "./openai";
import { redact } from "./prompt";

export function getClient(enabled: boolean) {
  if (!enabled) return;
  if (!process.env.OPENAI_API_KEY && existsSync(".env.ai.local"))
    process.loadEnvFile(".env.ai.local");
  const key = process.env.OPENAI_API_KEY?.trim();
  if (key) return openAI(key);
}

export function saveReport(
  path: string,
  report: ReturnType<typeof buildReport>,
) {
  if (extname(path) !== ".json") throw Error("Choose a .json output path.");
  const key = process.env.OPENAI_API_KEY?.trim();
  const text = serializeReport(report);
  const safe = key ? text.replaceAll(key, "[REDACTED]") : text;
  const sanitized = JSON.parse(safe, (_, value) =>
    typeof value === "string" ? redact(value) : value,
  );
  reportSchema.parse(sanitized);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, serializeReport(sanitized), { flag: "wx", mode: 0o600 });
}
