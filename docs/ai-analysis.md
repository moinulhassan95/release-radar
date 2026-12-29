# Local classification and report export

Use **Export JSON** after the browser finishes checking source files. The download includes the entire comparison even when the file list is filtered. Browser exports use the standard rules. The browser never asks for a provider key or sends code to an AI provider.

## CLI

Use Node 24, `npm ci` and an authenticated GitHub CLI. The CLI reads public repositories through `gh api`. Run commands from the project root.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo \
  --from v1.8.0 --to v1.9.0
```

Follow [provider setup](../README.md#configure-ai-review-locally). Select `--provider openai|claude|gemini|ollama` with Smart or Full. Pass `--model` for a compatible override. Standard ignores AI credentials and makes no inference requests.

```sh
npm run analyze -- --repo moinulhassan95/release-radar-demo \
  --from v1.8.0 --to v1.9.0 --ai smart
```

| Mode | Selection |
| --- | --- |
| standard (default) | Rules and source context only. No AI request. |
| smart | Prioritize unresolved files, then weaker or multiple matches. Skip single high-confidence matches. |
| full | Consider every supported source patch, starting with uncertain files. |

Full reviews all eligible files returned by GitHub by default. Smart defaults to ten candidates. To control costs in either mode, set `--max-files` from 1 to 300. GitHub comparisons can stop at 300 files. Missing patches, unsupported files and sensitive paths are excluded from AI review. Check the coverage and errors before relying on a large run.

Set `--max-chars` from 1 to 16000 (default 6000, per file, excluding instructions and rule metadata). The report lists candidates beyond the cap under `analysis.skipped`. By default, the CLI prints and saves a path such as `reports/team_mobile_v1_to_v2_full_2026-12-29T08-23-31.443Z.json`. The timestamp is UTC. Filename components use up to 48 safe characters each. The report preserves the original references. Use `--output reports/custom.json` to override the path. Existing files are never overwritten. A missing key or a failed AI request preserves deterministic results and returns exit code 2. Invalid input, GitHub failures or output errors return 1. Inspect `analysis.status` for partial coverage even on successful runs.

The CLI checks for distinct user actions and their dependencies in each patch. A single line can support several findings. Text-only constant edits, comments and narrow equivalent edits are held for manual review when there is no executable evidence. Missing findings do not prove a change is harmless. Model output can use up to 4,800 tokens per file. Cost and latency depend on the size of the response.

## What leaves the computer

Smart and Full send a file path, limited diff, selected nearby code, declarations, dependency clues, short caller excerpts and current rule evidence to the selected provider. The CLI uses [OpenAI Responses](https://developers.openai.com/api/docs/guides/structured-outputs) with storage disabled, [Claude Messages](https://platform.claude.com/docs/en/build-with-claude/structured-outputs), [Gemini generateContent](https://ai.google.dev/api/generate-content) or [Ollama chat](https://docs.ollama.com/capabilities/structured-outputs). Hosted provider data policies vary. Each selected file may incur a paid request. Ollama checks the model locally before sending a patch. Pattern-based redaction is best effort. Use only public code you are authorized to share. Exported evidence may include short excerpts. Review before sharing.

The CLI validates the response structure, accepts up to 12 findings per file and requires a quote from a changed line. These checks cannot establish that a proposed impact is correct. A model may infer incorrect business requirements. Keep a human reviewer in the loop.

## Report format

Open [Release Radar](https://moinulhassan95.github.io/release-radar/) and choose **Import JSON** to inspect the CLI output. Choose a single comparison file, not the aggregate benchmark metrics. The imported view shows recorded token counts and estimated cost. Check the generation time and model when comparing with dashboard activity. A shell variable takes precedence over the local key file.

Standard reports contain rules only. Smart may skip files with a strong match. A reviewed file with no suggestion differs from a skipped or failed review. Expand **Report details and coverage** to check missing evidence. **Export JSON** saves the imported report again.

See the [version 1.0 JSON Schema](report-v1.schema.json). Regenerate it with `npm run schema`.

- `comparison` holds references and resolved commit IDs when available. `coverage` records missing patches, unavailable sources, additional dependencies and the file limit.
- `features` preserves rule evidence and suggested checks. `suggestions` contains separately attributed AI findings, sub-features, quoted evidence, impacts and tests with expected results.
- A matching category on the same file is combined. A different category on an already classified file is flagged as conflicting for review. An unmatched category name is proposed and does not change the built-in rules.
- `needsReview` retains rule abstentions unless a recognized medium- or high-confidence suggestion covers them. `conflicts` is separate. An empty model response never deletes a rule match.
- `analysis` records selected and reviewed paths, errors, model, elapsed analysis time, token usage and estimated USD. The v1 model field uses a provider prefix for Claude, Gemini and Ollama. Unprefixed model IDs identify OpenAI for compatibility. Resume preserves this identifier. Cost is null for other hosted models and zero for local Ollama. Default OpenAI estimates use [GPT-4.1 mini pricing](https://developers.openai.com/api/docs/models/gpt-4.1-mini) of $0.40 per million uncached input tokens, $0.10 cached and $1.60 output at implementation time. Prices can change. Missing usage and failed requests may lead to undercounts.

## Reproduce the evaluation

```sh
npm run benchmark
npm run benchmark -- --ai smart
npm run benchmark -- --ai full
```

The benchmark accepts the same provider and model flags. Give each run its own output directory, for example `npm run benchmark -- --ai full --provider claude --output reports/claude-run`. Benchmark runs do not change the expected classifications.

Each command reads the same six [public demo comparisons](https://github.com/moinulhassan95/release-radar-demo#additional-evaluation-cases). The last two commands use paid requests. Results go in `reports/benchmark/<mode>/`. Use `--output reports/another-run` for a new set. Each case changes one file. The [expected labels](../cli/cases.ts) stay outside the prompt. Count each known category once per file, including original rule matches. Needs review is an abstention. Proposed categories are excluded. Exact matches include the two negative cases.

| Mode | Exact sets | Correct / extra / missed labels | Precision | Recall | F1 | Time | Estimated USD |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | 2/6 | 1 / 1 / 5 | 50% | 16.7% | 25% | <0.01 s | 0 |
| Smart | 4/6 | 4 / 1 / 2 | 80% | 66.7% | 72.7% | 19.2 s | 0.002100 |
| Full | 4/6 | 4 / 1 / 2 | 80% | 66.7% | 72.7% | 13.1 s | 0.003006 |

These are single-run results from a deliberately small challenge set. Time excludes GitHub retrieval. Smart reviewed four files and Full reviewed six. Both recovered payment retries and recognized authentication in the shared handler, but missed networking and checkout there. Both retained a false payment match from an inert string. The Full run suggested checks for success on attempts four or five and failure after five. Testing simulated HTTP errors requires calling the handler directly because the demo screen passes a fixed success status. No exact duplicate scenarios were found within a file. Similar wording and business relevance still require manual review.

### Score saved reports offline

Run from the project root. No provider key, GitHub connection or new inference is needed. Pass individual report files or shell globs. Choose a new output filename each time or omit the output option for terminal results.

```sh
npm run benchmark:score -- reports/*v2.0.0_full*.json --output reports/demo-scores.json
npm run benchmark:score -- --expect benchmarks/single.json reports/benchmark/*/v*.json
npm run benchmark:score -- --expect benchmarks/independent.json reports/replay/case-*.json
```

The default suite freezes the demo v2.0.0 evaluation. The single-file suite covers the six original demo comparisons. The independent suite contains provisional labels for six public mobile changes. To reproduce one, run `npm run analyze -- --repo OWNER/REPO --from BASE_SHA --to HEAD_SHA --ai standard --output reports/replay/case-1.json` using the corresponding case values. For your own suite, copy the fixture structure and label every changed path before looking at predictions. Use empty arrays for negative controls. Repository, commit IDs and path sets must match.

Exact means the entire category set matched. Multi counts exact matches among files with multiple expected categories. Precision, recall and F1 pool individual labels. Undefined ratios display as a dash. Proposed categories and Needs review are abstentions. AI and rules are compared on the same reviewed paths. Combined takes their union and falls back to rules for unreviewed paths in all-file results.

JSON includes each file’s labels, unreviewed paths, costs and changes since the previous complete report for the same repository, commits, mode and model. Regressions include both lost correct labels and new false positives. Standard uses all paths. AI history uses shared reviewed paths. Totals use only the latest complete run per case and model within each mode. Partial runs remain visible. Resumed costs already include earlier requests. Unknown prices stay null.

### Linked changes and the Compare checklist

Smart and Full include short, redacted excerpts from up to four other eligible changes sharing code identifiers or resource IDs. The related excerpts use at most 14% of the file input character budget. They are hints, not proof of a call. Only changed lines in the file under review can support a finding. Typed receivers can connect callers across two hops in loaded sources. Ambiguous bindings and duplicate type names remain unresolved.

Compare builds a checklist at import time. For AI-reviewed files it sets aside unconfirmed low-confidence rules and enclosing-declaration hints. An AI-only category needs supporting evidence, at least medium confidence and an existing category. Agreed categories and stronger rule evidence remain. Unreviewed files retain their rules. Inspect held categories under Needs review. Original rules, AI suggestions and their sources remain visible.

The offline scorer reports both the raw union (combined) and the current checklist policy (reconciled), including for historical reports. Compare the old union to the new checklist when assessing a change in policy. Scores measure category sets, not the quality of individual test steps.

### Experimental Full review with release context

Use `--ai full --release-context` to evaluate the alternative review strategy. It shares a bounded overview of selected patches and up to four redacted commit subjects with each file review. Large changes are sampled, prioritizing both sides of the diff and failure branches. Context includes surrounding code from up to four hunks. Each finding must still cite a changed line from its own file. The provider receives the category vocabulary without the rule predictions. The default Full strategy remains rule-guided.

The overview uses up to 22% of the character budget and may omit files or branches. It does not resolve contradictions between individual responses. Use a separate output directory for experiments and repeat the flag on resume. Version 1 reports do not record this experimental switch.
