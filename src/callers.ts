import { codeOnly } from "./behavior";
import { bindings, dependencyIndex, type Sources } from "./context";

type Link = { path: string; code: string };
type Graph = Map<string, Link[]>;

function resolveImport(from: string, relative: string, sources: Sources) {
  const parts = from.split("/").slice(0, -1);
  for (const part of relative.split("/")) {
    if (part === "..") parts.pop();
    else if (part !== ".") parts.push(part);
  }
  const path = parts.join("/");
  return ["", ".ts", ".tsx", ".js", ".jsx", "/index.ts"].map(ext => path + ext).find(p => sources.has(p));
}

// Build reverse edges only from loaded source. Do not infer links from test fixtures.
export function callerIndex(sources: Sources) {
  const graph: Graph = new Map();
  const types = dependencyIndex(sources);
  for (const [path, source] of [...sources].sort(([a], [b]) => a.localeCompare(b))) {
    if (/(^|\/)(?:tests?|secrets?|credentials?|__tests__)(\/|\.)|\.(?:test|spec)\./i.test(path)) continue;
    const code = codeOnly(source);
    const imports = new Map<string, string>();
    const receivers = bindings(code);
    for (const [, names, relative] of source.matchAll(/^\s*import\s+([^;'"{}]+|\{[^}]+\})\s+from\s+["'](\.[^"']+)["']/gm)) {
      const target = resolveImport(path, relative, sources);
      if (!target) continue;
      for (const name of names.replace(/[{}]/g, "").split(",")) {
        imports.set(name.trim().split(/\s+as\s+/).pop()!, target);
      }
    }
    let signature = "";
    for (const line of code.split("\n")) {
      if (/^\s*(?:export\s+)?(?:async\s+)?(?:function|fun|func|const)\s+\w+/.test(line)) signature = line.trim();
      if (/^\s*}/.test(line)) signature = "";
      for (const [, name] of line.matchAll(/\b(\w+)\s*(?:\(|[?!]?\.\s*\w+\s*\()/g)) {
        const target = imports.get(name) ?? types.get(receivers.get(name) ?? name);
        if (!target || target === path) continue;
        const links = graph.get(target) ?? [];
        if (links.some(link => link.path === path)) continue;
        links.push({ path, code: [...new Set([signature, line.trim()])].join(" ").trim().slice(0, 320) });
        graph.set(target, links);
      }
    }
  }
  return graph;
}

export function callersOf(graph: Graph, filename: string) {
  const seen = new Set([filename]);
  const queue = [{ path: filename, chain: [] as string[] }];
  const result: { chain: string[]; code: string }[] = [];
  for (const current of queue) {
    for (const link of graph.get(current.path) ?? []) {
      if (seen.has(link.path)) continue;
      seen.add(link.path);
      const chain = [...current.chain, link.path];
      result.push({ chain, code: link.code });
      if (chain.length < 2) queue.push({ path: link.path, chain });
      if (result.length === 12) return result;
    }
  }
  return result;
}
