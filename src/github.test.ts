import { expect, test } from "vitest";
import { repository, comparison } from "./github";
test("accepts clone URLs", () =>
  expect(repository("https://github.com/a/b.git")).toBe("a/b"));
test.each(["a/..", "a", "https://example.com/a/b", "a/b?c", "a/b/tree/main"])(
  "reject %s",
  (input) => expect(() => repository(input)).toThrow(),
);
test("encode references", () =>
  expect(comparison("v1", "release/2")).toBe("v1...release%2F2"));
test("reject duplicate tags", () =>
  expect(() => comparison("v1", "v1")).toThrow());
