# Release Radar roadmap

[Open Release Radar](https://moinulhassan95.github.io/release-radar/) · [Project overview](README.md)

Help QA teams turn a GitHub comparison into a focused regression test plan.

## Day 1 — Public comparisons · Complete

- [x] Deploy a static app to GitHub Pages with a nine-file sample.
- [x] Load up to 100 tags, accept manual references and link changed files to GitHub.
- [x] Show additions, deletions and a warning at GitHub’s 300-file limit.
- [x] Verify the production build and compare live API results locally and on Pages.

### Try it yourself

| Action | Expected result |
| --- | --- |
| Open the site | The sample lists nine files. |
| Load tags for Alamofire/Alamofire | From and To show tag menus. |
| Compare 5.9.0 to 5.9.1 | The report shows 300 files and a limit warning. |
| Filter by PODSPEC | Only Alamofire.podspec remains. Report totals stay unchanged. |
| Open the filename | GitHub opens the corresponding file. |
| Enter the same reference twice | The form asks for different versions. |
| Load tags for a nonexistent repository | A message asks you to check the repository. |
| Select View sample | The original nine files return. |

## Day 2 — Feature areas and regression tests · Complete

- [x] Make commit ID entry obvious and compare two real commits without loading tags.
- [x] Group files by likely feature area using file paths and added or removed code. Keep unmatched files visible.
- [x] Suggest concrete regression checks for each group and show which files informed them.
- [x] Verify grouping, filtering and suggestions against sample and live reports.
- [x] Include Android and iOS media and device features and display evidence for each match.
- [x] Check surrounding declarations, typed calls and direct dependencies. Show confidence and source coverage.
- [x] Verify [real Android and iOS comparisons](README.md#reproduce-the-mobile-checks).

### Try a commit comparison

Enter `android/nowinandroid`, choose **Load commits**, select an older From commit and a newer To commit, then compare. Open **All classification categories** to check the counts. Expand a matched area to review its test and files.

In Alamofire/Alamofire, choose **Enter manually** and paste these IDs directly.

- From `723fa5a6c65812aec4a0d7cc432ee198883b6e00`
- To `f455c2975872ccd2d9c81594c658af65716e9b9a`

Compare and check for the same 300-file limit as the tag example. Select View sample and expand Networking. The check covers headers, methods and timeouts, with HTTPHeaders.swift and HTTPMethod.swift as evidence.

## Day 2.5 — Coverage and evaluation · Complete

- [x] Replace the 20-file cutoff with progressive source analysis in batches.
- [x] Display analysis progress, completed downloads and unavailable files.
- [x] Publish the [React Native demo](https://github.com/moinulhassan95/release-radar-demo) with a descriptive About section.
- [x] Implement controlled TypeScript, Swift and Kotlin changes.
- [x] Create a baseline and seven tagged feature commits under the personal Git identity.
- [x] Document expected classifications for each adjacent release pair.
- [x] Add Try demo and verify it on GitHub Pages.
- [x] Record a [reproducible precision, recall and exact-match baseline](README.md#day-25-demo-and-baseline) before AI analysis.

## Day 3 — Local analysis and JSON export · Planned

- [ ] Add an optional local OpenAI CLI using the developer’s own key.
- [ ] Export a versioned JSON report with comparison references, feature areas and checks.
- [ ] Test missing credentials and API failures. Confirm no key appears in exports or the public build.

## Day 4 — Browser import and evaluation · Planned

- [ ] Validate imported reports and show useful errors for malformed or unsupported JSON.
- [ ] Compare imported suggestions with the path and code rules on known changes.
- [ ] Record missed areas, incorrect matches and duplicate checks. Verify an export round trip.

## Day 5 — Release review and launch · Planned

- [ ] Run automated tests and check desktop, mobile and keyboard flows.
- [ ] Document setup, examples, privacy and comparison limits.
- [ ] Verify the public deployment in a fresh browser and finalize the repository description.

## Daily release checklist

Run tests and build, verify Git identities, inspect the commit, then check the deployed site.
Update this checklist and the GitHub About description as features ship. Keep the website link current.

**Target launch description**

Compare GitHub releases and commits, identify affected features and generate regression test plans with optional local AI analysis.
