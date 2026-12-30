# Contributing to Release Radar

You can help by sharing a missed regression check, reporting a false positive or improving the code and documentation.

## Report an issue

[Open an issue](https://github.com/moinulhassan95/release-radar/issues/new) with a short description and steps to reproduce it. For a classification problem, include the following when available.

- A public repository and the two tags or commit IDs, or a minimal example you can share.
- The affected file, the feature you expected and what Release Radar suggested.
- A user action and the result someone should verify.
- The review mode and, for AI review, the provider and model.

Remove credentials, private code and personal information. Reports may include code excerpts. Check them before attaching anything.

## Run locally

Fork the repository, clone your fork and create a branch for your change. Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

The demo and automated tests work without AI credentials. For optional provider setup, see the [CLI instructions](README.md#configure-ai-review-locally).

## Improve a classification rule

Start with [how classification works](docs/classification.md). Add a small test in [the classification suite](src/areas.test.ts) or the relevant module’s test file. Include a change that should match and a similar change that should stay unclassified or match a different feature. Use general code patterns and avoid repository-specific exceptions.

For example, a payment call in a generically named file should be detected. Mentioning the same call in a comment should not trigger a payment check. Keep benchmark expectations independent of predictions.

## Submit a pull request

Run both checks from the repository root.

```sh
npm test
npm run build
```

Describe the problem, what you changed and how you verified it. For interface changes, check a narrow screen and keyboard navigation. Include screenshots when they help explain the change.

Contributions are accepted under the project's [MIT License](LICENSE).
