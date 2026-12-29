import { expect, test } from "vitest";
import { excerpt } from "./prompt";
import { isActionRegistry } from "./registration";
import { groupFiles } from "../src/areas";

const menu = [
  'import { printPage as print, exportDocument } from "./documents";',
  'export const tools = [',
  '  { label: "Print", onSelect: print },',
  '  { label: "Export", onSelect: () => exportDocument(["pdf"].map(format => ({ format }))) },',
  '];',
].join("\n");

const file = {
  filename: "ui/Tools.ts", patch: '+{ label: "Print", onSelect: print },',
  additions: 1, deletions: 0, status: "modified", blob_url: "",
};

test("the same action list gets registration scope regardless of path", () => {
  for (const filename of ["commands.js", "components/Toolbar.tsx", "unrelated.ts"]) {
    const input = excerpt({ ...file, filename }, new Map([[filename, menu]]), 6000);
    expect(input.scope).toBe("action registration");
    expect(input.context).toBe("");
  }
});

test.each([
  "if (enabled) print();",
  "function save() { exportDocument([]); }",
  "const dirty = writeRecord();",
])("a mixed module retains its implementation %s", extra => {
  expect(isActionRegistry(file.filename, menu + "\n" + extra)).toBe(false);
});

test.each(["() => { print(); exportDocument([]); }", "() => print(save())", "() => enabled && print()"])(
  "a callback with logic is not mere registration: %s", body => {
    expect(isActionRegistry(file.filename, menu.replace("onSelect: print", "onSelect: " + body))).toBe(false);
  },
);

test("preserve removed business logic even when only a registry remains", () => {
  const input = excerpt({ ...file, patch: "-function resize() { return 3; }\n" + file.patch },
    new Map([[file.filename, menu]]), 6000);
  expect(input.scope).toBe("implementation or mixed change");
});

test("inline logic is not masked by repeated action labels in the browser", () => {
  const patch = '+{ title: "A", onPress: () => { if (enabled) processPayment(); } },\n+{ title: "B", onPress: () => cancel() }';
  expect(groupFiles([{ ...file, patch }]).has("Payments and checkout")).toBe(true);
});

test("side-effect imports require an implementation review", () => {
  expect(isActionRegistry("commands.ts", 'import "./initialize";\n' + menu)).toBe(false);
});
