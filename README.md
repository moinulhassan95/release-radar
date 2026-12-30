# Release Radar

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Release Radar helps release captains and QA teams turn a public GitHub comparison into a regression checklist. Compare tags or commits, inspect the code behind a feature match and track the checks you complete. The free browser review works without an account or an AI key.

[Open Release Radar](https://moinulhassan95.github.io/release-radar/)

## Try the demo

Open the site and scroll to **What to test**. Expand **Audio playback** to see a suggested interruption check and the files that triggered it. Select **Needs review** to inspect changes the rules could not classify. Checkmarks stay in the current browser view and are excluded from exports.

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

Treat the checklist as a starting point. Check release notes and critical journeys separately, especially if code moved between files, a diff is missing or two suggestions disagree. Release Radar does not execute tests or certify a release.

Analysis runs in the browser using public GitHub data. GitHub may limit unauthenticated requests. If that happens, retry later or import a saved report. Missing source files, partial diffs, and indirect calls can limit coverage.

## Export a report

Choose **Export JSON** after analysis finishes to download the complete comparison. Live comparisons use deterministic rules. For optional AI review, [configure the CLI](#configure-ai-review-locally) with OpenAI, Claude, Gemini or Ollama.

## Review a saved report

Choose **Import JSON** and select a version 1.0 report up to 10 MB. Smart and Full reports open in **Compare**. Switch to **Deterministic** or **AI-assisted** to focus on one result. Standard reports open in **Deterministic**. Expand a file to see evidence and tests.

Start with **What to test**. Expand a feature and check off each scenario as you verify it. Progress stays in memory for this report only. It is excluded from JSON exports. Follow the evidence link to see the affected files, confidence and code behind a check.

**AI added** shows files with categories unique to AI. **Rules only** shows files with a rule match AI did not confirm after review. **Agreed** shows files with matching categories. A file can appear in multiple groups. **Needs review** identifies unresolved files. Use **Not reviewed by AI** to inspect gaps in coverage. Neither method can establish that every affected feature was found.

Compare keeps agreed categories and stronger evidence in the checklist. Disputed weak hints appear under **Needs review**. The individual views retain the original suggestions.

The imported file stays in your browser. Reports can include filenames, commit IDs and short code excerpts. Inspect them before sharing. Importing an existing report makes no AI request and incurs no API charge. The website loads its public demo independently.

## Run locally

Use Node.js 24 and npm. Standard analysis requires no AI key.

```sh
npm ci
npm run dev
```

Run `npm test` for the automated tests and `npm run build` to type-check and build the static site in `dist/`. The [GitHub Actions workflow](.github/workflows/pages.yml) tests and builds pushes to `main` before deploying to GitHub Pages.

## Configure AI review locally

Use Node.js 24 and the [GitHub CLI](https://cli.github.com/). From a terminal, clone the repository once. If you already have a checkout, start in its root and run `npm ci`.

```sh
gh auth login
gh repo clone moinulhassan95/release-radar
cd release-radar
npm ci
gh auth status
```

To generate a rules-only report locally, run the following command after setup. The CLI prints the saved JSON path. Import that file on the website to inspect it.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo --from v1.0.0 --to v1.7.0 --ai standard
```

**Choose one provider.** Standard mode runs without AI. Smart sends up to ten uncertain files by default. Full reviews every eligible changed file unless you set `--max-files`. The examples below use a single-file comparison. Hosted providers receive selected public code excerpts and may charge for each request. Only analyze code you are authorized to share.

### Hosted provider keys

For OpenAI, Claude or Gemini, set the matching environment variable in your shell or add it to `.env.ai.local` in the repository root. The shell takes precedence. To protect an existing file or create a new one on macOS or Linux, run these commands and then edit the file in a text editor.

```sh
touch .env.ai.local
chmod 600 .env.ai.local
```

Copy **only the line for your chosen provider**, replacing the placeholder. The file is ignored by Git. Never put keys in a command, a `VITE_` variable, a report or the website.

```dotenv
OPENAI_API_KEY=replace_with_your_openai_key
ANTHROPIC_API_KEY=replace_with_your_anthropic_key
GEMINI_API_KEY=replace_with_your_gemini_key
```

### OpenAI

Create an [OpenAI API key](https://platform.openai.com/api-keys) and set `OPENAI_API_KEY`. The default model is `gpt-4.1-mini`. Existing AI commands that omit `--provider` continue to use OpenAI.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo --from v1.8.0 --to v1.9.0 --ai full --provider openai
```

### Claude

Create an [Anthropic API key](https://platform.claude.com/settings/keys) and set `ANTHROPIC_API_KEY`. The default is `claude-haiku-5-5`. The CLI also accepts `--provider anthropic`.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo --from v1.8.0 --to v1.9.0 --ai full --provider claude
```

### Gemini

Create a [Gemini API key in Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY`. The default is `gemini-3.5-flash-lite`.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo --from v1.8.0 --to v1.9.0 --ai full --provider gemini
```

### Ollama

[Install Ollama](https://ollama.com/download). No AI key is needed. Start the desktop app or run the following in a separate terminal if the service is not already running. For [local-only operation](https://docs.ollama.com/faq), disable cloud features on the server.

```sh
OLLAMA_NO_CLOUD=1 ollama serve
```

In the project terminal, install a local model and run the review. The CLI uses the loopback service at `http://127.0.0.1:11434` and rejects remote models. GitHub access is still required for the public comparison.

```sh
ollama pull qwen3:8b
ollama list
npm run analyze -- --repo moinulhassan95/release-radar-demo --from v1.8.0 --to v1.9.0 --ai full --provider ollama --model qwen3:8b
```

### Review the results

The CLI prints a timestamped JSON path under `reports/`. Open [Release Radar](https://moinulhassan95.github.io/release-radar/), choose **Import JSON** and select the file. Compare the rules and suggestions, then expand **Report details and coverage** to see the model and token counts.

- Override a default with `--model MODEL_ID`. Choose a model that supports structured JSON output and is available to your account or local installation.
- Resume an incomplete run with `npm run analyze -- --resume reports/partial.json`, substituting the actual saved path. A resume keeps the same provider and model. For a different provider, start a fresh run.
- A missing key leaves the rules available. There is no fallback to another provider. For an API error, verify the selected key, model access and quota. For Ollama, check that the service is running and the model appears in `ollama list`.
- The CLI estimates cost for the default OpenAI model only. Ollama has no hosted API fee. Other models show unavailable cost. See [analysis limits and benchmarking](docs/ai-analysis.md).

## Technical documentation

- [Classification rules, confidence levels, and source limits](docs/classification.md)
- [Testing and evaluation](docs/testing.md)

## Contributing

See the [contribution guide](CONTRIBUTING.md) to report a missed feature, suggest a regression check or submit a pull request.

## License

Released under the [MIT License](LICENSE). Copyright © 2026 Muhammad Moin Ul Hassan.
