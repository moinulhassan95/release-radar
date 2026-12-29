import { expect, test } from "vitest";
import { groupFiles } from "./areas";
import { excerpt } from "../cli/prompt";
import { nativeMethod } from "./native";

const file = { filename: "Page.swift", status: "modified", additions: 1, deletions: 0, blob_url: "" };

test("Swift constructor calls resolve only the selected method and owner", () => {
  const sources = new Map([["Tools.swift", [
    "struct Printer { func start() { processPayment() } }",
    "struct Recorder {",
    "  func start() {",
    '    let note = "} processPayment()"',
    "    let engine = AVAudioPlayer()",
    "  }",
    "  func cleanup() { processPayment() }",
    "}",
  ].join("\n")]]);
  const change = { ...file, patch: "+Recorder(mode: 1).start()" };
  const groups = groupFiles([change], sources);
  expect([...groups.keys()]).toEqual(["Audio playback"]);
  expect(excerpt(change, sources, 6000).context).toContain("Recorder.start");
  expect(excerpt(change, sources, 6000).context).not.toContain("processPayment");
});

test("Kotlin expression bodies expose multiple effects to both paths", () => {
  const sources = new Map([["Bridge.kt", [
    "object Bridge {",
    " fun go(enabled: Boolean) = when {",
    "   enabled -> capturePhoto()",
    "   else -> requestPermission()",
    " }",
    " fun unrelated() = processPayment()",
    "}",
  ].join("\n")]]);
  const change = { ...file, filename: "Screen.kt", patch: "+Bridge.go(enabled)" };
  expect([...groupFiles([change], sources).keys()].sort()).toEqual(["Camera and video capture", "Permissions and privacy"]);
  expect(excerpt(change, sources, 6000).context).toContain("requestPermission");
});

test("returned custom links inform navigation without reporting unrelated string constants", () => {
  const source = 'object Links { fun page() { return "reader://page/5" } }';
  const method = nativeMethod(source, "Links", "page");
  expect(method?.signals.has("Deep links and navigation")).toBe(true);
  expect(method?.code).not.toContain("reader://");
});

test("unresolved, overloaded and duplicate methods do not leak labels", () => {
  const source = "class Atlas { func check() { processPayment() } func check(x: Int) { AVPlayer() } }";
  expect(nativeMethod(source, "Atlas", "check")).toBeUndefined();
  expect(nativeMethod(source, "Atlas", "missing")).toBeUndefined();
  const sources = new Map([["A.swift", source], ["B.swift", "struct Atlas { func check() { AVPlayer() } }"]]);
  expect([...groupFiles([{ ...file, patch: "+Atlas().check()" }], sources).keys()]).toEqual(["Needs review"]);
});

test("a nested owner's method cannot supply evidence for its parent", () => {
  const source = "struct Parent { struct Child { func printPage() { processPayment() } } }";
  expect(nativeMethod(source, "Parent", "printPage")).toBeUndefined();
});

test("Kotlin expression bodies may begin on the next line", () => {
  const source = "object Device { fun start() =\n  capturePhoto()\n fun other() = processPayment() }";
  const body = nativeMethod(source, "Device", "start");
  expect(body?.code).toContain("capturePhoto");
  expect(body?.code).not.toContain("processPayment");
});
