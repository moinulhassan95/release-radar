export type Change = { filename: string; patch?: string; blob_url?: string };
export type Sources = Map<string, string>;
export type Confidence = "High" | "Medium" | "Low" | "Needs review";
type Clue = { text: string; reason: string; confidence: Confidence; dependencyPath?: string };

const mobile = /\.(swift|kt|java|m|mm|h|ts|tsx|js|jsx)$/i;
const declaration = /\b(?:class|struct|interface|object|enum|protocol)\s+(\w+)/g;
const call = /\b(\w+)\s*[?!]?\.\s*(\w+)\s*\(/g;

// Swift/Kotlin annotations and constructors, plus Java fields and parameters.
function bindings(source: string) {
  const result = new Map<string, string>();
  const patterns = [
    /\b(\w+)\s*:\s*(?:any\s+)?([A-Z]\w*)/g,
    /\b(?:val|var|let)\s+(\w+)\s*=\s*([A-Z]\w*)[.(]/g,
    /\b([A-Z]\w*)\s+(\w+)\s*(?=[=;,)])/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const [, key, value] = match;
      const [name, type] = pattern === patterns[2] ? [value, key] : [key, value];
      // Conflicting declarations cannot be resolved without lexical scope.
      result.set(name, result.has(name) && result.get(name) !== type ? "" : type);
    }
  }
  return result;
}

function clean(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"/g, (token) => " " + "\n".repeat(token.split("\n").length - 1));
}

// Keep line numbers aligned with the new revision when removing block comments.
function declarationsAtChanges(source: string, patch: string) {
  const targets = new Set<number>();
  let line = 0;
  for (const entry of patch.split("\n")) {
    const header = entry.match(/^@@ -[\d,]+ \+(\d+)/);
    if (header) line = Number(header[1]);
    else if (entry.startsWith(" ")) line++;
    else if (entry.startsWith("+")) {
      if (line && clean(entry.slice(1)).trim()) targets.add(line);
      line++;
    }
  }
  const result = new Set<string>();
  const stack: string[] = [];
  if (!targets.size) return result;
  const lines = source.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const text = lines[i].trim();
    if (targets.has(i + 1)) {
      for (const signature of stack) if (signature) result.add(signature);
    }
    for (const brace of text.match(/[{}]/g) ?? []) {
      if (brace === "}") stack.pop();
      else {
        const declaration = /\b(class|struct|func|fun|enum|object|interface)\s+\w+|\b(?:public|private|protected|static|void)\s+[^=]*\(/;
        stack.push(declaration.test(text) ? text.split("{")[0] : "");
      }
    }
  }
  return result;
}

function localSource(file: Change, sources: Sources) {
  const context = (file.patch ?? "").split("\n")
    .filter((line) => line.startsWith(" ") || line.startsWith("+"))
    .map((line) => line.slice(1)).join("\n");
  return clean(sources.get(file.filename) ?? context);
}

// Index only unique type names. A duplicate may belong to a different package.
export function dependencyIndex(sources: Sources) {
  const types = new Map<string, string>();
  for (const [path, source] of sources) {
    for (const [, type] of clean(source).matchAll(declaration)) {
      types.set(type, types.has(type) ? "" : path);
    }
  }
  return types;
}

function methodBody(source: string, method: string) {
  const lines = clean(source).split("\n");
  const signature = new RegExp("\\b(?:fun|func|[\\w<>?]+)\\s+" + method + "\\s*\\(");
  const start = lines.findIndex((line) => signature.test(line) && !/\breturn\s/.test(line));
  if (start < 0) return "";
  let depth = 0;
  const body = [];
  for (const line of lines.slice(start, start + 60)) {
    body.push(line);
    depth += (line.match(/{/g)?.length ?? 0) - (line.match(/}/g)?.length ?? 0);
    if (depth <= 0 && /[{}=;]/.test(line)) break;
  }
  return body.join("\n");
}

export function contextClues(file: Change, sources: Sources, types: Map<string, string>) {
  const clues: Clue[] = [];
  if (!mobile.test(file.filename) || !file.patch) return clues;
  const source = localSource(file, sources);
  const fields = bindings(source);
  if (sources.has(file.filename)) {
    for (const signature of declarationsAtChanges(source, file.patch)) {
      clues.push({ text: signature, reason: "Enclosing declaration", confidence: "Medium" });
    }
  }
  const imports = source.match(/^\s*import\s+[\w.]+/gm)?.join(" ") ?? "";
  const seen = new Set<string>();
  for (const line of file.patch.split("\n")) {
    if (line.startsWith("@@")) {
      const signature = line.split("@@")[2]?.trim();
      if (signature) clues.push({ text: signature, reason: "Enclosing declaration", confidence: "Medium" });
      continue;
    }
    if (!/^[+-]/.test(line)) continue;
    const changed = clean(line.slice(1));
    for (const name of changed.match(/\b[A-Z]\w+\b/g) ?? []) {
      const dependencyPath = types.get(name);
      if (!dependencyPath || dependencyPath === file.filename || seen.has(name)) continue;
      seen.add(name);
      clues.push({ text: name, dependencyPath, reason: "References " + name + " in " + dependencyPath, confidence: "Low" });
    }
    for (const [, receiver, method] of changed.matchAll(call)) {
      const usage = receiver + "." + method;
      if (seen.has(usage)) continue;
      seen.add(usage);
      const type = fields.get(receiver) ?? receiver;
      if (fields.get(receiver)) {
        clues.push({ text: type, reason: usage + " uses", confidence: "High" });
      }
      if (/^(play|pause|seek|seekTo|playImmediately)$/.test(method)) {
        const supported = /AVFoundation|AVKit|media3|exoplayer|android\.media/.test(imports);
        if (supported || /^(player|mediaPlayer|videoPlayer|audioPlayer)$/i.test(receiver)) {
          clues.push({ text: "Media playback and controls", reason: usage, confidence: supported ? "Medium" : "Low" });
        }
      }
      if (method === "purchase" || /^checkout\.finish$/i.test(usage)) {
        clues.push({ text: "Payments and checkout", reason: usage, confidence: /StoreKit|billingclient/.test(imports) ? "Medium" : "Low" });
      }
      const path = types.get(type);
      if (!path || path === file.filename) continue;
      const body = methodBody(sources.get(path)!, method);
      const reason = type + "." + method + " in " + path;
      if (body) clues.push({ text: body, reason, confidence: "Medium" });
      clues.push({ text: type, dependencyPath: path, reason, confidence: "Low" });
    }
  }
  return clues;
}

// Use the revision in GitHub's file link, including the old link for removed files.
async function readSource(repo: string, file: Change, signal: AbortSignal) {
  const sha = file.blob_url?.match(/\/blob\/([a-f0-9]{40})\//)?.[1];
  if (!sha) return;
  const path = file.filename.split("/").map(encodeURIComponent).join("/");
  try {
    const response = await fetch("https://raw.githubusercontent.com/" + repo + "/" + sha + "/" + path, {
      signal, credentials: "omit", referrerPolicy: "no-referrer",
    });
    if (!response.ok || Number(response.headers.get("content-length")) > 350000) return;
    const text = await response.text();
    if (text.length <= 350000) return text;
  } catch {
    // A missing file or timeout should leave the diff report usable.
  }
}

export function contextFiles(files: Change[]) {
  return files.filter((file) => mobile.test(file.filename) && file.patch && file.blob_url)
    .sort((a, b) => Number(/test/i.test(a.filename)) - Number(/test/i.test(b.filename)));
}

export type Progress = {
  checked: number;
  total: number;
  sources: Sources;
  complete: boolean;
};

export async function loadSources(
  repo: string,
  files: Change[],
  signal: AbortSignal,
  report?: (progress: Progress) => void,
  read = readSource,
) {
  const sources: Sources = new Map();
  const selected = contextFiles(files);
  let checked = 0;
  async function collect(batch: Change[], total: number) {
    for (let i = 0; i < batch.length && !signal.aborted; i += 4) {
      const chunk = batch.slice(i, i + 4);
      await Promise.all(chunk.map(async (file) => {
        const timeout = AbortSignal.any([signal, AbortSignal.timeout(12000)]);
        const source = await read(repo, file, timeout);
        if (source !== undefined) sources.set(file.filename, source);
      }));
      if (signal.aborted) return;
      checked += chunk.length;
      report?.({ checked, total, sources: new Map(sources), complete: false });
    }
  }
  await collect(selected, selected.length);
  if (signal.aborted) return sources;
  const types = dependencyIndex(sources);
  const siblings = new Map<string, Change>();
  for (const file of selected) {
    const fields = bindings(localSource(file, sources));
    for (const [, receiver] of (file.patch ?? "").matchAll(call)) {
      const type = fields.get(receiver);
      if (!type || types.has(type) || !/(Service|Manager|Client|Repository|Controller|Engine|Gateway|Provider|Helper|Store|Handler|Coordinator|Wrapper)$/.test(type)) continue;
      const filename = file.filename.replace(/[^/]+(\.\w+)$/, type + "$1");
      if (!files.some((item) => item.filename === filename)) siblings.set(filename, { filename, blob_url: file.blob_url });
    }
  }
  const dependencies = [...siblings.values()].slice(0, 6);
  if (dependencies.length) {
    const total = checked + dependencies.length;
    report?.({ checked, total, sources: new Map(sources), complete: false });
    await collect(dependencies, total);
  }
  if (!signal.aborted) report?.({ checked, total: checked, sources, complete: true });
  return sources;
}
