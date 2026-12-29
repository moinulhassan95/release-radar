import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, extname } from "node:path";
import { repository } from "../src/github";
import { reportSchema } from "./validate";
import { type buildReport, serializeReport } from "../src/report";
import { createClient, keys, type Selection } from "./providers";
import { redact } from "./prompt";

export function reportPath(repo: string, from: string, to: string, mode: string, now = new Date()) {
  // Keep the filename portable and below common filesystem length limits.
  const safe = (part: string) => part.trim().replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 48);
  const [owner, name] = repository(repo).split("/");
  const timestamp = now.toISOString().replace(/:/g, "-");
  return `reports/${safe(owner)}_${safe(name)}_${safe(from)}_to_${safe(to)}_${mode}_${timestamp}.json`;
}

export function getClient(selection: Selection) {
  const name = keys[selection.provider];
  if (!name) return createClient(selection);
  if (!process.env[name] && existsSync(".env.ai.local")) process.loadEnvFile(".env.ai.local");
  return createClient(selection, process.env[name]?.trim());
}

export function saveReport(
  path: string,
  report: ReturnType<typeof buildReport>,
) {
  if (extname(path) !== ".json") throw Error("Choose a .json output path.");
  let safe = serializeReport(report);
  for (const name of Object.values(keys)) {
    const key = name && process.env[name]?.trim();
    if (key) safe = safe.replaceAll(key, "[REDACTED]");
  }
  const sanitized = JSON.parse(safe, (_, value) =>
    typeof value === "string" ? redact(value) : value,
  );
  reportSchema.parse(sanitized);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, serializeReport(sanitized), { flag: "wx", mode: 0o600 });
}
