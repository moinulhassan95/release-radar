import { expect, test } from "vitest";
import { areaNames, classify, groupFiles } from "./areas";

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
  expect(classify({ filename: path }).map(({ rule }) => rule.name)).toContain(area);
});

test("all changed paths remain visible", () => {
  const files = ["Api.kt", "HTTPClient.swift", "Unknown.ts", "README.md"]
    .map((filename) => ({ filename }));
  const groups = groupFiles(files);
  expect(groups.get("Networking")?.files).toHaveLength(2);
  const entries = [...groups.values()];
  expect(entries.every((entry) => entry.check.length > 0)).toBe(true);
  expect([...new Set(entries.flatMap((entry) => entry.files.map((file) => file.filename)))].sort()).toEqual(
    files.map((file) => file.filename).sort(),
  );
  expect(groupFiles([]).size).toBe(0);
});

test("category names are unique", () => {
  expect(new Set(areaNames).size).toBe(areaNames.length);
});

test("a neutral Swift filename still reveals payment changes", () => {
  const filename = "Sources/Person.swift";
  const groups = groupFiles([{ filename, patch: "+func processPayment() {\n+  paymentGateway.charge(amount)\n+}" }]);
  expect(groups.get("Payments and checkout")?.files).toEqual([
    { filename, reason: "Added · processPayment", confidence: "High" },
  ]);
  expect(groups.has("Needs review")).toBe(false);
});

test("a path match does not hide other affected features or removed code", () => {
  const groups = groupFiles([{
    filename: "Authentication/Person.kt",
    patch: "@@ -1 +1 @@\n-launchBillingFlow(activity)\n+val db = Room.databaseBuilder()",
  }]);
  expect(groups.has("Authentication")).toBe(true);
  expect(groups.get("Payments and checkout")?.files[0].reason).toBe("Removed · launchBillingFlow");
  expect(groups.has("Data storage")).toBe(true);
});

test.each([
  ["Person.swift", undefined],
  ["Person.kt", "@@ -1 +1 @@\n processPayment()\n+// processPayment()\n+return true"],
  ["README.md", "+processPayment()"],
])("ignore missing patches, unchanged context and prose in %s", (filename, patch) => {
  const groups = groupFiles([{ filename, patch }]);
  expect(groups.has("Payments and checkout")).toBe(false);
  expect(groups.size).toBeGreaterThan(0);
});

test.each([
  ["Person.swift", "AVPlayerLayer", "Video playback"],
  ["Person.kt", "setVideoSurface", "Video playback"],
  ["Person.swift", "AVAudioPlayer", "Audio playback"],
  ["Person.java", "AudioFocusRequest", "Audio playback"],
  ["Person.kt", "HlsMediaSource", "Streaming and buffering"],
  ["Person.swift", "AVPictureInPictureController", "Casting and picture in picture"],
  ["Person.kt", "WorkManager", "Background tasks and sync"],
])("detect %s using %s", (filename, token, category) => {
  const groups = groupFiles([{ filename, patch: "+" + token + "()" }]);
  expect(groups.get(category)?.files[0].reason).toBe("Added · " + token);
});

test.each(["AVPlayer", "ExoPlayer"])("avoid guessing the media type for %s", (token) => {
  const groups = groupFiles([{ filename: "Core.kt", patch: "+" + token + "()" }]);
  expect([...groups.keys()]).toEqual(["Media playback and controls"]);
});

test.each(["MediaSession.kt", "URLSession.swift"])("avoid false login checks for %s", (filename) => {
  expect(groupFiles([{ filename }]).has("Authentication")).toBe(false);
});

test("generated API reference pages do not imply feature changes", () => {
  const groups = groupFiles([{ filename: "docs/Networking/VideoPlayer.html" }]);
  expect([...groups.keys()]).toEqual(["Documentation"]);
});

test.each([
  ["SubtitleView", "Captions and media tracks"],
  ["AVCapturePhotoOutput", "Camera and video capture"],
  ["AudioRecord", "Microphone and recording"],
  ["PHPhotoLibrary", "Photo library and galleries"],
  ["CXProvider", "Calls and conferencing"],
  ["NotificationChannel", "Push and local notifications"],
  ["NavController", "Deep links and navigation"],
  ["CLLocationManager", "Maps and location"],
  ["requestPermissions", "Permissions and privacy"],
  ["SecItemCopyMatching", "Biometrics and secure storage"],
  ["currentEntitlements", "Subscriptions and purchases"],
  ["ChatRoom", "Messaging and chat"],
  ["ShareLink", "Sharing and file exchange"],
  ["DownloadManager", "Downloads and uploads"],
  ["SavedStateHandle", "App lifecycle and state restoration"],
  ["UISearchController", "Search and filtering"],
  ["updateProfile", "Onboarding and profiles"],
  ["MaterialTheme", "Settings and appearance"],
  ["UIAccessibility", "Accessibility"],
  ["stringResource", "Localization"],
  ["WKWebView", "Embedded web content"],
  ["BluetoothGatt", "Bluetooth and connected devices"],
  ["NfcAdapter", "NFC and contactless tags"],
  ["BarcodeScanner", "QR and barcode scanning"],
  ["CNContactStore", "Contacts and calendar"],
  ["HealthConnectClient", "Health and fitness"],
  ["WidgetCenter", "Home screen widgets"],
  ["FirebaseAnalytics", "Analytics and crash reporting"],
  ["fetchAndActivate", "Feature flags and remote configuration"],
  ["RewardedAd", "Advertising"],
])("recognize %s in a neutrally named source file", (token, category) => {
  const groups = groupFiles([{ filename: "Main.kt", patch: "+" + token }]);
  expect(groups.has(category)).toBe(true);
});
