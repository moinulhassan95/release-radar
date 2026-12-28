import { expect, test } from "vitest";
import { classify, groupFiles } from "./areas";
import sample from "./sample.json";

test.each([
  ["app/build.gradle.kts", "Build and dependencies"],
  ["app/src/androidTest/java/LoginFlow.kt", "Automated tests"],
  ["app/src/main/res/layout/activity_main.xml", "User interface"],
  ["app/MainActivity.kt", "User interface"],
  ["app/FeedScreen.kt", "User interface"],
  ["app/LoginActivity.java", "Authentication"],
  ["data/ArticleDao.kt", "Data storage"],
  ["networking/RetrofitClient.kt", "Networking"],
  ["src/LoginForm.tsx", "Authentication"],
  ["checkout/cart.ts", "Payments and checkout"],
  ["src/HTTPHeaders.swift", "Networking"],
  ["database/migrations/v2.sql", "Data storage"],
  ["components/Header.vue", "User interface"],
  ["docs/auth.md", "Documentation"],
  ["tests/checkout.ts", "Automated tests"],
  [".github/workflows/test.yml", "Build and dependencies"],
  ["src/Author.ts", "Needs review"],
  ["src/latest.ts", "Needs review"],
  ["src/SignInScreen.tsx", "Authentication"],
  ["src/core.ts", "Needs review"],
])("%s maps to %s", (path, area) => {
  expect(classify(path).name).toBe(area);
});

test("each sample file supports exactly one suggested check", () => {
  const groups = groupFiles(sample);
  expect(groups.get("Networking")?.paths).toHaveLength(2);
  const entries = [...groups.values()];
  expect(entries.every((entry) => entry.check.length > 0)).toBe(true);
  expect(entries.flatMap((entry) => entry.paths).sort()).toEqual(
    sample.map((file) => file.filename).sort(),
  );
  expect(groupFiles([]).size).toBe(0);
});
