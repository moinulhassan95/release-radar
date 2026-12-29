import { behaviorSignals, codeOnly } from "./behavior";

// Match braces in masked code so strings and comments cannot close a scope.
function endOfBlock(code: string, start: number) {
  let depth = 0;
  for (let i = start; i < code.length; i++) {
    if (code[i] === "{") depth++;
    if (code[i] === "}" && --depth === 0) return i + 1;
  }
  return -1;
}

export function nativeMethod(source: string, type: string, method: string) {
  // Preserve offsets to inspect URL literals without treating prose as code.
  const masked = source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g,
    value => value.replace(/[^\n]/g, " "));
  const owner = new RegExp("\\b(?:class|struct|object|enum|interface)\\s+" + type + "\\b[^{}]*\\{").exec(masked);
  if (!owner) return;
  const start = owner.index + owner[0].length - 1;
  const end = endOfBlock(masked, start);
  if (end < 0) return;
  const scope = masked.slice(start, end);
  const signature = new RegExp("\\b(?:fun|func|[\\w<>?]+)\\s+" + method + "\\s*\\(", "g");
  // A nested type can define its own method with the same name.
  let depth = 0;
  let cursor = 0;
  const matches = [...scope.matchAll(signature)].filter(match => {
    while (cursor < match.index!) {
      const char = scope[cursor++];
      if (char === "{") depth++;
      if (char === "}") depth--;
    }
    return depth === 1 && !/^return\b/.test(match[0]);
  });
  if (matches.length !== 1) return;
  const offset = start + matches[0].index!;
  const header = masked.slice(offset, end).match(/^[^(]*\([^)]*\)[^{=;\n]*(?:\s*\{|[ \t]*=)/);
  if (!header) return;
  let boundary = offset + header[0].length;
  if (header[0].endsWith("=")) {
    const whitespace = source.slice(boundary, end).match(/^\s*/)?.[0] ?? "";
    boundary += whitespace.length;
    const expression = masked.slice(boundary, end - 1).split("\n")[0];
    const brace = expression.indexOf("{");
    boundary = brace < 0 ? boundary + expression.length : endOfBlock(masked, boundary + brace);
  } else {
    boundary = endOfBlock(masked, boundary - 1);
  }
  if (boundary <= offset || boundary > end) return;
  const raw = source.slice(offset, Math.min(boundary, offset + 3000));
  const code = codeOnly(raw);
  const signals = behaviorSignals(code);
  const lines = code.split("\n");
  if (raw.split("\n").some((line, index) => /\breturn\b/.test(lines[index] ?? "") &&
      /\breturn\s+"[a-z][\w+.-]*:\/\//i.test(line))) {
    signals.set("Deep links and navigation", "Returned destination URL");
  }
  return { code, signals };
}
