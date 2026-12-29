import { changedCode } from "../src/behavior";
import type { ChangedFile } from "../src/report";
import { eligible, redact } from "./prompt";

// Index executable identifiers and Android resource references on both sides of the diff.
export function relatedChanges(files: ChangedFile[]) {
  const index = new Map<string, Map<string, string>>();
  const symbols = new Map<string, Set<string>>();
  for (const file of files.filter(eligible)) {
    if (/(?:^|\/)(?:tests?|__tests__)(?:\/|\.)|(?:Tests?|\.spec|\.test)\.\w+$/i.test(file.filename)) continue;
    const keys = new Set<string>();
    symbols.set(file.filename, keys);
    for (const { text, action, raw } of changedCode(redact(file.patch!))) {
      if (/^import\b/.test(text)) continue;
      const names: string[] = text.match(/\b(?:[A-Z]\w{5,}|[a-z]\w{5,}(?=\s*\())\b/g) ?? [];
      const resource = raw.match(/(?:R\.id\.|@\+?id\/)(\w+)/)?.[1];
      if (resource) names.push("id/" + resource);
      for (const name of names) {
        if (/^(String|Boolean|Integer|Object|require|equals|toString|println)$/.test(name)) continue;
        const paths = index.get(name) ?? new Map<string, string>();
        if (!paths.has(file.filename)) paths.set(file.filename, action + " " + text.slice(0, 180));
        index.set(name, paths);
        keys.add(name);
      }
    }
  }
  return (path: string) => {
    const links = new Map<string, string>();
    for (const key of symbols.get(path) ?? []) {
      const peers = index.get(key)!;
      if (peers.size > 8) continue;
      for (const [other, line] of peers) {
        if (other === path || links.has(other)) continue;
        links.set(other, "Shared " + key + " in " + other + " · " + line);
        if (links.size === 4) return [...links.values()];
      }
    }
    return [...links.values()];
  };
}
