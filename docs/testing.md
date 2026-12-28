# Testing Release Radar

## Mobile comparisons

Choose **Enter manually**, compare and wait for the source count. Expand a category to inspect evidence next to each path.

| Repository | From | To | Example evidence |
| --- | --- | --- | --- |
| androidx/media | `94e92a0d9f` | `c2ad13e8f3` | References between media classes and enclosing MediaSession declarations |
| onevcat/Kingfisher | `f482e065c9` | `4f9de01bf1` | Enclosing DiskStorage declaration |

## Classification benchmark

Choose **Try demo** to compare v1.0.0 with v1.7.0 of [Release Radar Demo](https://github.com/moinulhassan95/release-radar-demo). The app uses offline TypeScript, Kotlin and Swift scenarios. Choose adjacent tags to isolate a single change. Try v1.5.0 to v1.6.0 for a payment inside Human.swift, or v1.6.0 to v1.7.0 for a renamed helper and an offline lookup.

The [expected labels](https://github.com/moinulhassan95/release-radar-demo/blob/v1.0.0/README.md#expected-results) are frozen in the first tag. The [evaluation script](../scripts/evaluate.mjs) reads a local clone of the demo and scores each adjacent tag pair using the same rules as the browser. Run these commands from the Release Radar root after installing dependencies. Skip the clone if the demo already exists alongside this repository.

```sh
gh repo clone moinulhassan95/release-radar-demo ../release-radar-demo
node scripts/evaluate.mjs ../release-radar-demo
```

Each feature counts once per comparison, even if several files match. Needs review counts as an abstention and cannot satisfy an expected label.

**Baseline** · All seven comparisons matched their expected sets. Across ten expected feature labels there were ten true positives, zero false positives and zero missed labels. Precision, recall and F1 were each 100% on this small controlled suite. This measures release-level coverage only. Across the seven pairs, 13 of 27 file changes were marked Needs review. It does not estimate accuracy on new projects.

## Browser checks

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

### Try a commit comparison

Enter `android/nowinandroid`, choose **Load commits**, select an older From commit and a newer To commit, then compare. Open **All classification categories** to check the counts. Expand a matched area to review its test and files.

In Alamofire/Alamofire, choose **Enter manually** and paste these IDs directly.

- From `723fa5a6c65812aec4a0d7cc432ee198883b6e00`
- To `f455c2975872ccd2d9c81594c658af65716e9b9a`

Compare and check for the same 300-file limit as the tag example. Select View sample and expand Networking. The check covers headers, methods and timeouts, with HTTPHeaders.swift and HTTPMethod.swift as evidence.
