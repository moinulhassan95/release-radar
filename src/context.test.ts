import { expect, test, vi } from "vitest";
import { groupFiles } from "./areas";
import { loadSources } from "./context";

const filename = "App/Human.swift";
const playback = "Media playback and controls";
const payments = "Payments and checkout";
const file = { filename, patch: "+engine.play()" };

test.each([
  ["Human.swift", "private var engine: AVPlayer"],
  ["Human.kt", "private val engine: ExoPlayer"],
  ["Human.java", "private ExoPlayer engine;"],
])("resolve a receiver outside the diff in %s", (name, source) => {
  const groups = groupFiles([{ ...file, filename: name }], new Map([[name, source]]));
  expect(groups.get(playback)?.files[0]).toMatchObject({ confidence: "High", reason: expect.stringContaining("engine.play") });
});

test("use local diff declarations without a separate download", () => {
  const groups = groupFiles([{ filename, patch: " let engine = AVPlayer()\n+engine.play()" }]);
  expect(groups.get(playback)?.files[0].confidence).toBe("High");
});

test("imports support calls but do not classify unrelated lines", () => {
  const sources = new Map([[filename, "import AVFoundation"]]);
  expect(groupFiles([file], sources).get(playback)?.files[0].confidence).toBe("Medium");
  expect(groupFiles([{ filename, patch: "+x += 1" }], sources).has("Needs review")).toBe(true);
});

test("follow a custom dependency only into the method called", () => {
  const sources = new Map([
    [filename, "private let helper: CheckoutService"],
    ["App/CheckoutService.swift", "class CheckoutService {\n func run() {\n processPayment()\n }\n func stop() { AVPlayer() }\n}"],
  ]);
  const groups = groupFiles([{ filename, patch: "+helper.run()" }], sources);
  expect(groups.get(payments)?.files[0]).toMatchObject({ confidence: "Medium", reason: expect.stringContaining("CheckoutService.run") });
  expect(groups.has(playback)).toBe(false);
});

test("distinguish weak suggestions from missing evidence", () => {
  expect(groupFiles([{filename, patch: "+player.play()"}]).get(playback)?.files[0].confidence).toBe("Low");
  expect(groupFiles([file]).get("Needs review")?.files[0].confidence).toBe("Needs review");
  expect(groupFiles([{filename, patch: "+try await product.purchase()"}]).has(payments)).toBe(true);
});

test("source fetch uses immutable revisions and tolerates failure", async () => {
  const revision = "a".repeat(40);
  const fetcher = vi.fn().mockResolvedValueOnce(new Response("let engine: PlayerService"))
    .mockResolvedValueOnce(new Response("", {status: 404}));
  vi.stubGlobal("fetch", fetcher);
  try {
    const sources = await loadSources("a/b", [{ ...file, blob_url: "https://github.com/a/b/blob/" + revision + "/App/Human.swift" }], new AbortController().signal);
    expect(sources.size).toBe(1);
    expect(fetcher.mock.calls[1][0]).toBe("https://raw.githubusercontent.com/a/b/" + revision + "/App/PlayerService.swift");
  } finally {
    vi.unstubAllGlobals();
  }
});

test("only use the enclosing function at the changed line", () => {
  const sources = new Map([[filename, "func old() { AVPlayer() }\nfunc processPayment() {\n  retry()\n}"]]);
  const groups = groupFiles([{ filename, patch: "@@ -3 +3 @@\n-oldCall()\n+retry()" }], sources);
  expect(groups.get(payments)?.files[0].confidence).toBe("Medium");
  expect(groups.has(playback)).toBe(false);
});

test("a linked type in a feature directory is a low confidence clue", () => {
  const sources = new Map([["Payments/Helper.swift", "struct Helper {}"]]);
  const groups = groupFiles([{filename, patch: "+let helper = Helper()"}], sources);
  expect(groups.get(payments)?.files[0].confidence).toBe("Low");
  sources.set("Other/Helper.swift", "class Helper {}");
  expect(groupFiles([{filename, patch: "+let helper = Helper()"}], sources).has(payments)).toBe(false);
});

test("batch analysis reaches file 25 and counts a failed download", async () => {
  const files = Array.from({ length: 25 }, (_, i) => ({
    filename: "Example" + i + ".tsx",
    patch: "+engine.play()",
    blob_url: "https://github.com/a/b/blob/" + "a".repeat(40) + "/Example.tsx",
  }));
  const fetcher = vi.fn(async () => new Response("let engine: AVPlayer"));
  fetcher.mockResolvedValueOnce(new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetcher);
  try {
    const updates: number[] = [];
    const sources = await loadSources("a/b", files, new AbortController().signal, (value) => {
      if (!value.complete) updates.push(value.checked);
    });
    expect(updates).toEqual([4, 8, 12, 16, 20, 24, 25]);
    expect(sources.size).toBe(24);
    expect(sources.has("Example24.tsx")).toBe(true);
  } finally {
    vi.unstubAllGlobals();
  }
});

test("cancellation stops subsequent batches and stale progress", async () => {
  const controller = new AbortController();
  const files = Array.from({ length: 10 }, () => ({...file, blob_url: "/blob/" + "b".repeat(40) + "/file"}));
  vi.stubGlobal("fetch", vi.fn(async () => new Response("")));
  try {
    const updates: number[] = [];
    await loadSources("a/b", files, controller.signal, (value) => {
      updates.push(value.checked);
      controller.abort();
    });
    expect(updates).toEqual([4]);
  } finally {
    vi.unstubAllGlobals();
  }
});
