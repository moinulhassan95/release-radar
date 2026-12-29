# How classification works

The browser checks file paths and the added and removed lines in GitHub’s comparison. Each matching area shows one example per file. A file can affect several areas, so category counts can add up to more than the file total.

- [Core rules and matching logic](../src/areas.ts) cover authentication, payments, storage, networking, UI and supporting files.
- [Context checks](../src/context.ts) inspect surrounding declarations, imports, receiver types and calls into related source files.
- [Mobile rules](../src/mobile.ts) cover iOS and Android features including audio, video, streaming, captions, notifications and device permissions.
- [Examples and tests](../src/areas.test.ts) include a payment change in `Person.swift` and shared playback engines.

For example, adding `processPayment()` to `Person.swift` triggers Payments and checkout. A removed call to `requestAudioFocus()` triggers Audio playback. A shared player such as ExoPlayer alone cannot establish whether a change affects audio or video.

## Confidence and source coverage

| Label | Evidence |
| --- | --- |
| High | A changed line matches a feature rule, or the call uses a recognized type such as AVPlayer. |
| Medium | A related import, enclosing declaration or referenced method supports the match. |
| Low | A path, linked type’s path or naming convention suggests a feature. |
| Needs review | No rule matched the available evidence. |

Confidence describes the evidence for a feature match. It does not estimate regression severity or the probability of a bug.

The initial report uses diffs and paths. The browser then checks every eligible Swift, Kotlin, Java, Objective-C, JavaScript and TypeScript file with a diff and a revision link, including JSX and TSX. Non-test files go first. A progress bar tracks attempts separately from successful reads. Selecting another report cancels pending work.

Source requests run four at a time with a 12-second timeout per request. The browser skips files over 350 KB when the size is known, or over 350,000 characters. It indexes unique type declarations and follows one level of calls, trying up to six additional files in the same directory. The progress panel reports these lookups separately. GitHub’s 300-file comparison limit still applies.

This is pattern matching. Overloads, unrecognized wrappers, duplicate class names, older deleted code and incomplete patches can cause missed or incorrect matches. It does not resolve the full build graph. Files without downloaded source still use available diffs and paths.

## Caller evidence and behavior checks

The [caller index](../src/callers.ts) follows relative imports and unique native type references among available files. It records up to 12 caller paths through two levels and stops at cycles. A path like A ← B means B calls A. The CLI uses a bounded excerpt. Missing files, aliases, dynamic dispatch, duplicate names and indirect callbacks can leave gaps. This is a file-level approximation. A shared file can contain unrelated functions.

[Behavior checks](../src/behavior.ts) supplement direct API matches with multiple possible effects. A signal from a caller is low confidence. Text inside quoted literals and comments cannot establish an API call. A narrow set of formatting and constant extractions is recognized. Review unresolved changes manually, especially configuration strings, interpolated code and refactors. Tests and labeled action lists are classified separately from production logic.

## Action lists and native calls

The CLI parses JavaScript and TypeScript modules to recognize labeled lists that bind imported handlers. It gives AI a narrower review focused on labels, selection and the target of each action. Calls with inline decisions, additional statements or missing source retain general review. This is a hint to the model. The browser uses lighter checks on changed lines.

For Swift and Kotlin calls, the resolver looks for a unique type and method in available source, including direct construction and object calls. It scans the selected method for behavioral signals and sends a bounded summary with the call site. It skips ambiguous overloads. The resolver uses syntax heuristics and cannot guarantee runtime dispatch, complete source coverage or recognition of every language construct.
