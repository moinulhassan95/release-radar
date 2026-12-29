import { changedCode } from "../src/behavior";
import type { ChangedFile } from "../src/report";

// Sample both ends and the middle so large deletions cannot hide later edits.
function sample<T>(lines: T[], count: number) {
  if (lines.length <= count) return lines;
  return Array.from({ length: count }, (_, i) =>
    lines[Math.round(i * (lines.length - 1) / Math.max(1, count - 1))]);
}

export function releaseOverview(files: ChangedFile[], subjects: string[], budget: number) {
  if (!files.length || budget < 80) return "";
  const intro = sample(subjects, 4).join(" | ").slice(0, Math.floor(budget / 4));
  const available = budget - intro.length - 1;
  const chosen = sample(files.map(file => file.filename), Math.floor(available / 64));
  const width = Math.floor(available / Math.max(1, chosen.length));
  const paths = new Set(chosen);
  const rows = files.filter(file => paths.has(file.filename)).map(file => {
    const edits = changedCode(file.patch ?? "").filter(line => !/^import\b/.test(line.text));
    const name = file.filename.split("/").pop()!.slice(-Math.floor(width / 3));
    const changes = ["Removed", "Added"].flatMap(action => {
      const lines = edits.filter(edit => edit.action === action).map(edit => edit.text)
        .filter(text => /[a-z]/i.test(text));
      return sample(lines, 3).map(line => (action === "Added" ? "+" : "-") + line);
    });
    const size = Math.floor((width - name.length - 4) / Math.max(1, changes.length));
    return name + " " + changes.map(line => line.slice(0, Math.max(1, size - 1))).join(" ");
  });
  return [intro, ...rows].join("\n").slice(0, budget);
}

export function flowContext(patch: string, source: string, budget: number) {
  const lines = source.split("\n");
  const sections = patch.split(/^@@ -[\d,]+ \+/m).slice(1);
  const windows = sample(sections, 4).map(section => {
    const start = Number(section.match(/^\d+/)?.[0]);
    if (!start) return "";
    const body = section.split("\n").slice(1);
    const offset = body.findIndex(line => /^[+-]/.test(line));
    const at = start - 1 + Math.max(0, offset);
    const signature = lines.slice(Math.max(0, at - 70), at).reverse()
      .find(line => /\b(?:func|fun|function|private|public|protected|async|override)\b.*\(/.test(line));
    return [signature, ...lines.slice(Math.max(0, at - 3), at + 6)]
      .filter(Boolean).map(line => line!.trim()).join(" ");
  });
  const width = Math.floor(budget / Math.max(1, windows.length));
  return windows.map(window => window.slice(0, width)).join("\n").slice(0, budget);
}

// Keep original signs and full lines for local evidence validation.
export function focusPatch(patch: string, budget: number) {
  if (patch.length <= budget) return patch;
  const lines = patch.split("\n");
  const selected = new Set<number>();
  let left = budget;
  const changed = lines.map((line, i) => ({ line, i }))
    .filter(({ line }) => /^[+-]/.test(line) && /\w/.test(line) && !/^[+-]\s*import\b/.test(line));
  const important = changed.filter(({ line }) =>
    /\b(?:if|else|guard|throw|catch|except|return|reject|finally|error|failure|try|await)\b/i.test(line));
  function include(i: number) {
    if (i < 0 || i >= lines.length || selected.has(i) || lines[i].length + 1 > left) return;
    selected.add(i);
    left -= lines[i].length + 1;
  }
  for (const sign of ["-", "+"]) {
    const side = changed.filter(({ line }) => line.startsWith(sign));
    for (const index of sample(side.map(({ i }) => i), 6)) include(index);
  }
  for (const { i } of [...important, ...changed]) include(i);
  for (const { i } of changed) { include(i - 1); include(i + 1); }
  return [...selected].sort((a, b) => a - b).map(i => lines[i]).join("\n");
}
