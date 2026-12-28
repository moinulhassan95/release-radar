// Run from the Release Radar root with a local clone of the tagged demo.
import { execFileSync } from "node:child_process";
import { createServer } from "vite";

const demo = process.argv[2] || "../release-radar-demo";
function git(...args) {
  return execFileSync("git", ["-C", demo, ...args], { encoding: "utf8" });
}

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
});

try {
  const { groupFiles, areaNames } = await vite.ssrLoadModule("/src/areas.ts");
  const { loadSources } = await vite.ssrLoadModule("/src/context.ts");
  const rows = git("show", "v1.0.0:README.md").split("\n").filter(row => row.startsWith("| v1."));
  if (rows.length !== 7) throw Error("Expected seven demo comparisons.");
  let hits = 0, extra = 0, missed = 0, exact = 0, abstentions = 0, fileCount = 0;
  for (const row of rows) {
    const [, base, head, , labels] = row.split("|").map(cell => cell.trim());
    const expected = labels.split(", ");
    if (expected.some(name => !areaNames.includes(name))) throw Error("Unknown label in " + head);
    const changed = git("diff", "--name-only", "-M", base, head).trim().split("\n");
    const tree = new Set(git("ls-tree", "-r", "--name-only", head).trim().split("\n"));
    const files = changed.map(filename => {
      const diff = git("diff", base, head, "--", filename);
      const start = diff.indexOf("@@ ");
      return { filename, patch: start < 0 ? "" : diff.slice(start), blob_url: "local" };
    });
    const sources = await loadSources("local", files, new AbortController().signal, undefined,
      async (_, file) => tree.has(file.filename) ? git("show", head + ":" + file.filename) : undefined);
    const groups = groupFiles(files, sources);
    abstentions += groups.get("Needs review")?.files.length ?? 0;
    fileCount += files.length;
    const predicted = [...groups.keys()].filter(name => name !== "Needs review");
    const wrong = predicted.filter(name => !expected.includes(name));
    const missing = expected.filter(name => !predicted.includes(name));
    hits += expected.length - missing.length;
    missed += missing.length;
    extra += wrong.length;
    if (!wrong.length && !missing.length) exact++;
    console.log(head, { predicted, wrong, missing });
  }
  console.log({ hits, extra, missed, exact, total: rows.length, abstentions, fileCount,
    precision: hits / (hits + extra), recall: hits / (hits + missed),
    f1: 2 * hits / (2 * hits + missed + extra) });
} finally {
  await vite.close();
}
