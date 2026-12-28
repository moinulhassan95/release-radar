# Release Radar

[Live website](https://moinulhassan95.github.io/release-radar/) · [Five-day roadmap and test cases](ROADMAP.md)

Compare public GitHub tags or commit IDs. Load up to 100 tags or type references manually. Filter changed files and open them on GitHub. The bundled sample shows the first nine files from https://github.com/Alamofire/Alamofire/compare/5.9.0...5.9.1. GitHub caps comparisons at 300 files. Counts cover displayed report data before filtering.

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## Verification and deployment

Run `npm test` and `npm run build`. Pushes to main run the tests and build before publishing to GitHub Pages. Follow the [manual checks](ROADMAP.md#try-it-yourself) after deployment.
