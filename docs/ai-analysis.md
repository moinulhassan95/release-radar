# Local classification and report export

Use **Export JSON** after the browser finishes checking source files. The download includes the entire comparison even when the file list is filtered. Browser exports use the standard rules. The browser never asks for an OpenAI key or sends code to OpenAI.

## CLI

Use Node 24, `npm ci` and an authenticated GitHub CLI. The CLI reads public repositories through `gh api`. Run commands from the project root.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo \
  --from v1.8.0 --to v1.9.0
```

For optional AI review, set `OPENAI_API_KEY` in your local environment or a local `.env.ai.local` file with owner-only permissions. Keep that file out of Git. Avoid shell history, command-line key arguments and variables prefixed with VITE_. Never share keys in a report.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo \
  --from v1.8.0 --to v1.9.0 --ai smart
```

| Mode | Selection |
| --- | --- |
| standard (default) | Rules and source context only. No OpenAI request. |
| smart | Prioritize unresolved files, then weaker or multiple matches. Skip single high-confidence matches. |
| full | Consider every supported source patch, starting with uncertain files. |

Full reviews all eligible files returned by GitHub by default. Smart defaults to ten candidates. To control costs in either mode, set `--max-files` from 1 to 300. GitHub comparisons can stop at 300 files. Missing patches, unsupported files and sensitive paths are excluded from AI review. Check the coverage and errors before relying on a large run.

Set `--max-chars` from 1 to 16000 (default 6000, per file, excluding instructions and rule metadata). The report lists candidates beyond the cap under `analysis.skipped`. By default, the CLI prints and saves a path such as `reports/team_mobile_v1_to_v2_full_2026-12-29T08-23-31.443Z.json`. The timestamp is UTC. Filename components use up to 48 safe characters each. The report preserves the original references. Use `--output reports/custom.json` to override the path. Existing files are never overwritten. A missing key or a failed AI request preserves deterministic results and returns exit code 2. Invalid input, GitHub failures or output errors return 1. Inspect `analysis.status` for partial coverage even on successful runs.

The CLI checks for distinct user actions and their dependencies in each patch. A single line can support several findings. Text-only constant edits, comments and narrow equivalent edits are held for manual review when there is no executable evidence. Missing findings do not prove a change is harmless. Model output can use up to 4,800 tokens per file. Cost and latency depend on the size of the response.

## What leaves the computer

Smart and Full send a file path, limited diff, selected nearby code, declarations, dependency clues, short caller excerpts and current rule evidence to the [OpenAI Responses API](https://developers.openai.com/api/docs/guides/structured-outputs). The CLI requests structured output with storage disabled. Each selected file can incur one paid request. Pattern-based redaction is best effort. Use only public code you are authorized to share. Exported evidence may include short excerpts. Review before sharing.

The CLI validates the response structure, accepts up to 12 findings per file and requires a quote from a changed line. These checks cannot establish that a proposed impact is correct. A model may infer incorrect business requirements. Keep a human reviewer in the loop.

## Report format

Open [Release Radar](https://moinulhassan95.github.io/release-radar/) and choose **Import JSON** to inspect the CLI output. Choose a single comparison file, not the aggregate benchmark metrics. The imported view shows recorded token counts and estimated cost. Check the generation time and model when comparing with dashboard activity. A shell variable takes precedence over the local key file.

Standard reports contain rules only. Smart may skip files with a strong match. A reviewed file with no suggestion differs from a skipped or failed review. Expand **Report details and coverage** to check missing evidence. **Export JSON** saves the imported report again.

See the [version 1.0 JSON Schema](report-v1.schema.json). Regenerate it with `npm run schema`.

- `comparison` holds references and resolved commit IDs when available. `coverage` records missing patches, unavailable sources, additional dependencies and the file limit.
- `features` preserves rule evidence and suggested checks. `suggestions` contains separately attributed AI findings, sub-features, quoted evidence, impacts and tests with expected results.
- A matching category on the same file is combined. A different category on an already classified file is flagged as conflicting for review. An unmatched category name is proposed and does not change the built-in rules.
- `needsReview` retains rule abstentions unless a recognized medium- or high-confidence suggestion covers them. `conflicts` is separate. An empty model response never deletes a rule match.
- `analysis` records selected and reviewed paths, errors, model, elapsed analysis time, token usage and estimated USD. Estimates use [GPT-4.1 mini pricing](https://developers.openai.com/api/docs/models/gpt-4.1-mini) of $0.40 per million uncached input tokens, $0.10 cached and $1.60 output at implementation time. Prices can change. Missing usage and failed requests may lead to undercounts.

## Reproduce the evaluation

```sh
npm run benchmark
npm run benchmark -- --ai smart
npm run benchmark -- --ai full
```

Each command reads the same six [public demo comparisons](https://github.com/moinulhassan95/release-radar-demo#additional-evaluation-cases). The last two commands use paid requests. Results go in `reports/benchmark/<mode>/`. Use `--output reports/another-run` for a new set. Each case changes one file. The [expected labels](../cli/cases.ts) stay outside the prompt. Count each known category once per file, including original rule matches. Needs review is an abstention. Proposed categories are excluded. Exact matches include the two negative cases.

| Mode | Exact sets | Correct / extra / missed labels | Precision | Recall | F1 | Time | Estimated USD |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | 2/6 | 1 / 1 / 5 | 50% | 16.7% | 25% | <0.01 s | 0 |
| Smart | 4/6 | 4 / 1 / 2 | 80% | 66.7% | 72.7% | 19.2 s | 0.002100 |
| Full | 4/6 | 4 / 1 / 2 | 80% | 66.7% | 72.7% | 13.1 s | 0.003006 |

These are single-run results from a deliberately small challenge set. Time excludes GitHub retrieval. Smart reviewed four files and Full reviewed six. Both recovered payment retries and recognized authentication in the shared handler, but missed networking and checkout there. Both retained a false payment match from an inert string. The Full run suggested checks for success on attempts four or five and failure after five. Testing simulated HTTP errors requires calling the handler directly because the demo screen passes a fixed success status. No exact duplicate scenarios were found within a file. Similar wording and business relevance still require manual review.
