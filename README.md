# Release Radar

[Live website](https://moinulhassan95.github.io/release-radar/) · [Five-day roadmap and test cases](ROADMAP.md)

Compare public GitHub tags or commit IDs. Load up to 100 tags or type references manually. Filter changed files and open them on GitHub. The bundled sample shows the first nine files from https://github.com/Alamofire/Alamofire/compare/5.9.0...5.9.1. GitHub caps comparisons at 300 files. Counts cover displayed report data before filtering.

## Choose what to test

Paste a tag or commit ID into each field and select Compare. Loading tags is optional. See the [commit example](ROADMAP.md#try-a-commit-comparison).

Expand a suggested regression test to see the matching paths. The browser assigns each file to the first matching [path rule](src/areas.ts). Unmatched files appear under Needs review. These suggestions can miss changes because they use filenames only. Filtering narrows the file list while checks and totals cover the whole returned report.

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## Verification and deployment

Run `npm test` and `npm run build`. Pushes to main run the tests and build before publishing to GitHub Pages. Follow the [manual checks](ROADMAP.md#try-it-yourself) after deployment.
