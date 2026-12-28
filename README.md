# Release Radar

[Live website](https://moinulhassan95.github.io/release-radar/) · [Five-day roadmap and test cases](ROADMAP.md)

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

The report appears from diffs and paths first. The browser then reads public source at GitHub’s linked revision for up to 20 changed Swift, Kotlin, Java or Objective-C source and header files with patches, prioritizing non-test files. It indexes unique type declarations and checks one level of method calls. It also tries up to six likely same-directory dependency files based on receiver types such as Service or Manager. Requests run four at a time with a shared 12-second timeout. Large sources (over 350 KB when the size is known, or over 350,000 characters) are skipped.

This is pattern matching. Overloads, unrecognized wrappers, duplicate class names, older deleted code and incomplete patches can cause missed or incorrect matches. It does not resolve the full build graph. Files without downloaded source still use available diffs and paths. The bundled sample uses paths only.

### Reproduce the mobile checks

Choose **Enter manually**, compare and wait for the source count. Expand a category to inspect evidence next to each path.

| Repository | From | To | Example evidence |
| --- | --- | --- | --- |
| androidx/media | `94e92a0d9f` | `c2ad13e8f3` | References between media classes and enclosing MediaSession declarations |
| onevcat/Kingfisher | `f482e065c9` | `4f9de01bf1` | Enclosing DiskStorage declaration |

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## Verification and deployment

Run `npm test` and `npm run build`. Pushes to main run the tests and build before publishing to GitHub Pages. Follow the [manual checks](ROADMAP.md#try-it-yourself) after deployment.
