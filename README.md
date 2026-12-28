# Release Radar

[Live website](https://moinulhassan95.github.io/release-radar/) · [Roadmap and test cases](ROADMAP.md)

Compare public GitHub tags or commit IDs. Choose from up to 100 tags or 50 recent commits, or enter references manually. Filter changed files and open them on GitHub. The bundled sample shows the first nine files from https://github.com/Alamofire/Alamofire/compare/5.9.0...5.9.1. GitHub caps comparisons at 300 files. Counts cover displayed report data before filtering.

## Choose what to test

Choose **Load tags** or **Load commits**, select From and To, then click **Compare**. Commits come from the default branch and show a short ID and message. Use **Enter manually** to mix a tag with a commit or paste an older ID. See the [commit example](ROADMAP.md#try-a-commit-comparison).

Open **Feature classification & regression tests** and select **All classification categories** for counts, including zero matches. Select a category with matches to jump to its suggested test and expand the matching paths. Filtering narrows the file list while checks and totals cover the whole returned report.

## How classification works

The browser checks file paths and the added and removed lines in GitHub’s comparison. Each matching area shows one example per file. A file can affect several areas, so category counts can add up to more than the file total.

- [Core rules and matching logic](src/areas.ts) cover authentication, payments, storage, networking, UI and supporting files.
- [Context checks](src/context.ts) inspect surrounding declarations, imports, receiver types and calls into related source files.
- [Mobile rules](src/mobile.ts) cover iOS and Android features including audio, video, streaming, captions, notifications and device permissions.
- [Examples and tests](src/areas.test.ts) include a payment change in `Person.swift` and shared playback engines.

For example, adding `processPayment()` to `Person.swift` triggers Payments and checkout. A removed call to `requestAudioFocus()` triggers Audio playback. A shared player such as ExoPlayer alone cannot establish whether a change affects audio or video.

### Confidence and source coverage

| Label | Evidence |
| --- | --- |
| High | A changed line matches a feature rule, or the call uses a recognized type such as AVPlayer. |
| Medium | A related import, enclosing declaration or referenced method supports the match. |
| Low | A path, linked type’s path or naming convention suggests a feature. |
| Needs review | No rule matched the available evidence. |

Confidence describes the evidence for a feature match. It does not estimate regression severity or the probability of a bug.

The initial report uses diffs and paths. The browser then checks every eligible Swift, Kotlin, Java, Objective-C, JavaScript and TypeScript file with a diff and a revision link, including JSX and TSX. Non-test files go first. A progress bar tracks attempts separately from successful reads. Selecting another report cancels pending work.

Source requests run four at a time with a 12-second timeout per request. The browser skips files over 350 KB when the size is known, or over 350,000 characters. It indexes unique type declarations and follows one level of calls, trying up to six additional files in the same directory. The progress panel reports these lookups separately. GitHub’s 300-file comparison limit still applies.

This is pattern matching. Overloads, unrecognized wrappers, duplicate class names, older deleted code and incomplete patches can cause missed or incorrect matches. It does not resolve the full build graph. Files without downloaded source still use available diffs and paths. The bundled sample uses paths only.

### Reproduce the mobile checks

Choose **Enter manually**, compare and wait for the source count. Expand a category to inspect evidence next to each path.

| Repository | From | To | Example evidence |
| --- | --- | --- | --- |
| androidx/media | `94e92a0d9f` | `c2ad13e8f3` | References between media classes and enclosing MediaSession declarations |
| onevcat/Kingfisher | `f482e065c9` | `4f9de01bf1` | Enclosing DiskStorage declaration |

## Day 2.5 demo and baseline

Choose **Try demo** to compare v1.0.0 with v1.7.0 of [Release Radar Demo](https://github.com/moinulhassan95/release-radar-demo). The app uses offline TypeScript, Kotlin and Swift scenarios. Choose adjacent tags to isolate a single change. Try v1.5.0 to v1.6.0 for a payment inside Human.swift, or v1.6.0 to v1.7.0 for a renamed helper and an offline lookup.

The [expected labels](https://github.com/moinulhassan95/release-radar-demo/blob/v1.0.0/README.md#expected-results) are frozen in the first tag. The [evaluation script](scripts/evaluate.mjs) reads a local clone of the demo and scores each adjacent tag pair using the same rules as the browser. Run it after installing dependencies.

```sh
gh repo clone moinulhassan95/release-radar-demo ../release-radar-demo
node scripts/evaluate.mjs ../release-radar-demo
```

Each feature counts once per comparison, even if several files match. Needs review counts as an abstention and cannot satisfy an expected label.

**Baseline** · All seven comparisons matched their expected sets. Across ten expected feature labels there were ten true positives, zero false positives and zero missed labels. Precision, recall and F1 were each 100% on this small controlled suite. This measures release-level coverage only. Across the seven pairs, 13 of 27 file changes were marked Needs review. It does not estimate accuracy on new projects.

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## Verification and deployment

Run `npm test` and `npm run build`. Pushes to main run the tests and build before publishing to GitHub Pages. Follow the [manual checks](ROADMAP.md#try-it-yourself) after deployment.
