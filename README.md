# Release Radar

Release Radar compares two versions of a public GitHub repository and suggests regression tests for the features that changed. Each suggestion includes the matching files, the evidence behind the match, and a confidence level.

[Open Release Radar](https://moinulhassan95.github.io/release-radar/)

## Compare releases

1. Enter a GitHub repository URL or `owner/repository`.
2. Select **Load tags** or **Load commits** and choose the earlier and later versions. Use **Enter manually** to mix a tag and a commit ID.
3. Select **Compare**, then expand a feature area to inspect the suggested test and supporting code. Select a filename to open it on GitHub.

The site opens with a live comparison of v1.0.0 and v1.7.0 of the [React Native demo](https://github.com/moinulhassan95/release-radar-demo) with TypeScript, Swift, and Kotlin changes.

## Read the report

The browser first checks file paths and changed lines. It then loads eligible source files in batches to inspect declarations and direct dependencies. The progress indicator shows how many files were checked and how many were successfully read.

- **Confidence** reflects the evidence for a feature match. It does not predict the severity of a regression.
- **Needs review** identifies files the rules could not classify.
- **File totals** cover the full comparison returned by GitHub, up to 300 files. Filtering changes the visible list only. A file can match multiple features.

Analysis runs in the browser using public GitHub data. Missing source files, partial diffs, and indirect calls can limit coverage.

## Export a report

Choose **Export JSON** after analysis finishes to download the complete comparison. For optional AI classification, use the [local CLI](docs/ai-analysis.md) with your own OpenAI API key. AI review sends selected public code excerpts to OpenAI and can incur charges. Live comparisons run deterministic rules.

## Review a saved report

Choose **Import JSON** and select a version 1.0 report up to 10 MB. Smart and Full reports open in **Compare**. Switch to **Deterministic** or **AI-assisted** to focus on one result. Standard reports open in **Deterministic**. Expand a file to see evidence and tests.

Start with **What to test**. Expand a feature and check off each scenario as you verify it. Progress stays in memory for this report only. It is excluded from JSON exports. Follow the evidence link to see the affected files, confidence and code behind a check.

**AI added** shows files with categories unique to AI. **Rules only** shows files with a rule match AI did not confirm after review. **Agreed** shows files with matching categories. A file can appear in multiple groups. **Needs review** identifies unresolved files. Use **Not reviewed by AI** to inspect gaps in coverage. Neither method can establish that every affected feature was found.

The file stays in your browser. Importing an existing report makes no AI request and incurs no API charge. The website loads its public demo independently.

## Run locally

Use Node.js 24 and npm. Standard analysis requires no OpenAI key.

```sh
npm ci
npm run dev
```

Run `npm test` for the automated tests and `npm run build` to type-check and build the static site in `dist/`. The [GitHub Actions workflow](.github/workflows/pages.yml) tests and builds pushes to `main` before deploying to GitHub Pages.

## Technical documentation

- [Classification rules, confidence levels, and source limits](docs/classification.md)
- [Testing and evaluation](docs/testing.md)
