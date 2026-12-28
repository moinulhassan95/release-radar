# Release Radar

[Live website](https://moinulhassan95.github.io/release-radar/) · [Five-day roadmap and test cases](ROADMAP.md)

Compare public GitHub tags or commit IDs. Choose from up to 100 tags or 50 recent commits, or enter references manually. Filter changed files and open them on GitHub. The bundled sample shows the first nine files from https://github.com/Alamofire/Alamofire/compare/5.9.0...5.9.1. GitHub caps comparisons at 300 files. Counts cover displayed report data before filtering.

## Choose what to test

Choose **Load tags** or **Load commits**, select From and To, then click **Compare**. Commits come from the default branch and show a short ID and message. Use **Enter manually** to mix a tag with a commit or paste an older ID. See the [commit example](ROADMAP.md#try-a-commit-comparison).

Open **Feature classification & regression tests** and select **All classification categories** for counts, including zero matches. Select a category with matches to jump to its suggested test and expand the matching paths. The browser assigns each file to the first matching [path rule](src/areas.ts). Unmatched files appear under Needs review. These suggestions can miss changes because they use filenames only. Filtering narrows the file list while checks and totals cover the whole returned report.

The same rules apply to public Android, iOS and other repositories. For an Android example, try `android/nowinandroid` with **Load commits**. Rules recognize common paths such as Gradle scripts, Android layouts and instrumented tests. They cannot determine every feature from its name.

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## Verification and deployment

Run `npm test` and `npm run build`. Pushes to main run the tests and build before publishing to GitHub Pages. Follow the [manual checks](ROADMAP.md#try-it-yourself) after deployment.
