import { keys } from "./providers";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { comparison, repository } from "../src/github";
import { comparisonData, type CompareResponse } from "../src/report";
import { loadSources } from "../src/context";

const exec = promisify(execFile);
async function api(path: string, raw = false, signal?: AbortSignal) {
  const env: NodeJS.ProcessEnv = { ...process.env, GH_PROMPT_DISABLED: "1" };
  for (const name of Object.values(keys)) if (name) delete env[name];
  delete env.GOOGLE_API_KEY;
  const args = ["api", "--hostname", "github.com", path];
  if (raw) args.push("-H", "Accept: application/vnd.github.raw+json");
  const { stdout } = await exec("gh", args, {
    env,
    signal,
    timeout: 25000,
    maxBuffer: 24 * 1024 * 1024,
  });
  return stdout;
}

export async function getComparison(input: string, base: string, head: string) {
  const repo = repository(input);
  const range = comparison(base, head);
  const root = "repos/" + repo;
  const metadata = JSON.parse(await api(root));
  if (metadata.visibility !== "public")
    throw Error("Only public repositories are supported.");
  const result: CompareResponse = JSON.parse(
    await api(root + "/compare/" + range),
  );
  const data = comparisonData(repo, base, head, result);
  const commits = result.commits as { commit?: { message?: string } }[] | undefined;
  data.subjects = (commits ?? []).map(item => item.commit?.message?.split("\n")[0] ?? "").filter(Boolean);
  if (!data.headSha) {
    const commit = JSON.parse(
      await api(root + "/commits/" + encodeURIComponent(head.trim())),
    );
    data.headSha = commit.sha;
  }
  const sources = await loadSources(
    repo,
    data.files,
    new AbortController().signal,
    undefined,
    async (_, file, signal) => {
      const revision = file.blob_url?.match(/\/blob\/([a-f0-9]{40})\//)?.[1];
      if (!revision) return;
      const path = file.filename.split("/").map(encodeURIComponent).join("/");
      try {
        const source = await api(
          root + "/contents/" + path + "?ref=" + revision,
          true,
          signal,
        );
        if (source.length <= 350000) return source;
      } catch {
        // Unavailable source falls back to GitHub's patch.
      }
    },
  );
  return { data, sources };
}
