import { expect, test } from "vitest";
import { relatedChanges } from "./related";
import { excerpt } from "./prompt";
import { callerIndex, callersOf } from "../src/callers";
import { behaviorSignals } from "../src/behavior";

function file(filename: string, patch: string) {
  return { filename, patch, status: "modified", additions: 1, deletions: 1, blob_url: "" };
}

test("connects removed resources to handlers without copying strings or test fixtures", () => {
  const ui = file("menu.xml", '-<item android:id="@+id/show_map" android:title="Private"/>');
  const links = relatedChanges([ui, file("Screen.java", "-select(R.id.show_map);"),
    file("tests/Mock.java", "-select(R.id.show_map);"), file("Other.java", "+select(R.id.show_cart);")]);
  expect(links(ui.filename)).toEqual(["Shared id/show_map in Screen.java · Removed select(R.id.show_map);"]);
  expect(links("Screen.java").join()).not.toContain("Private");
});

test("includes related executable calls and excludes unrelated or sensitive files", () => {
  const first = file("Core.kt", "+refreshCatalog()");
  const links = relatedChanges([first, file("Store.kt", '+fun refreshCatalog() { load("hidden") }'),
    file("secrets/config.kt", "+refreshCatalog()"), file("Ignored.kt", "+// refreshCatalog()")]);
  const result = excerpt(first, new Map(), 1200, undefined, undefined, links(first.filename));
  expect(result.context).toContain("Store.kt");
  expect(result.context).not.toMatch(/hidden|Ignored|secrets/);
  expect(result.context.length).toBeLessThanOrEqual(480);
});

test("follows typed receivers through two levels and skips ambiguous bindings", () => {
  const graph = callerIndex(new Map([
    ["Domain.swift", "struct PricingEngine {}"],
    ["Router.swift", "class Router { let engine: PricingEngine\n func update() { engine?.quote() } }"],
    ["View.swift", "let router: Router\nrouter.update()"],
    ["Other.swift", "let service: PricingEngine\nlet service: OtherType\nservice.quote()"],
  ]));
  expect(callersOf(graph, "Domain.swift").map(link => link.chain)).toEqual([
    ["Router.swift"], ["Router.swift", "View.swift"],
  ]);
});

test("keeps feature effects separate from scheduling and state gates", () => {
  expect([...behaviorSignals("WeatherWidget.enqueueWork(ctx)").keys()]).toEqual(
    expect.arrayContaining(["Home screen widgets", "Background tasks and sync"]));
  expect(behaviorSignals("if (scene.activationState) trackOpenEvent()").size).toBe(2);
});
