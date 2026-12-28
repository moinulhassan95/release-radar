# Release Radar
Compare public GitHub tags or commit IDs. Load up to 100 tags or type references manually. Filter changed files and open them on GitHub. The bundled sample shows the first nine files from https://github.com/Alamofire/Alamofire/compare/5.9.0...5.9.1. GitHub caps comparisons at 300 files. Counts cover displayed report data before filtering.

## Local development
Use Node 24, npm, Git and GitHub CLI. Run npm ci and npm run dev. No secrets needed.

## First publication from Moin's Mac
Run gh auth login if needed. Run bash setup.sh to configure the local GitHub noreply identity and test the project. Check both identities. Then run the following from the extracted project root.

```sh
git add .
git diff --cached --stat
git commit -m "Build public GitHub release comparison and sample report"
git log -1 --format=fuller
```

After verifying the author, committer and message, publish with the personal CLI.

```sh
gh repo create moinulhassan95/release-radar --public --source=. --remote=origin
git push -u origin main
gh api -X POST repos/moinulhassan95/release-radar/pages -f build_type=workflow
gh workflow run pages.yml
gh run list
```

If Pages is already enabled, select GitHub Actions in Settings > Pages. Check the latest deployment, open the public URL and test Load tags, Compare and filtering in a private window.

## Next
Day 2 adds feature classification and regression suggestions. Day 3 adds local OpenAI CLI and JSON export. Day 4 adds browser report import and evaluation. Day 5 covers final checks and launch.
