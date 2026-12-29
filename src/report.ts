import { groupFiles } from "./areas";
import { contextFiles, type Sources } from "./context";

export type ChangedFile = {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  blob_url: string;
  patch?: string;
};
export type Comparison = {
  repo: string;
  subjects?: string[];
  base: string;
  head: string;
  baseSha: string | null;
  headSha: string | null;
  files: ChangedFile[];
};
export type CompareResponse = {
  files?: ChangedFile[];
  base_commit?: { sha: string };
  commits?: { sha: string }[];
  total_commits?: number;
};

export function comparisonData(
  repo: string,
  base: string,
  head: string,
  data: CompareResponse,
): Comparison {
  if (!Array.isArray(data.files))
    throw Error("GitHub did not return a file list.");
  const commits = data.commits ?? [];
  const last =
    commits.length === data.total_commits ? commits.at(-1)?.sha : undefined;
  const blob = data.files.find((file) => file.status !== "removed")?.blob_url;
  return {
    repo,
    base: base.trim(),
    head: head.trim(),
    files: data.files,
    baseSha: data.base_commit?.sha ?? null,
    headSha: last ?? blob?.match(/\/blob\/([a-f0-9]{40})\//)?.[1] ?? null,
  };
}

export type Suggestion = {
  filename: string;
  category: string;
  subFeature: string;
  confidence: "High" | "Medium" | "Low";
  evidence: string;
  impact: string;
  tests: { scenario: string; expectedResult: string }[];
  proposed: boolean;
};

export function analysisInfo(mode: "standard" | "smart" | "full" = "standard") {
  return {
    mode,
    model: null as string | null,
    status: "complete" as "complete" | "partial" | "failed",
    selected: [] as string[],
    reviewed: [] as string[],
    skipped: [] as string[],
    errors: [] as string[],
    inputTokens: 0,
    cachedTokens: 0,
    outputTokens: 0,
    estimatedUsd: 0 as number | null,
    elapsedMs: 0,
  };
}

export function buildReport(
  data: Comparison,
  sources: Sources,
  analysis = analysisInfo(),
  suggestions: Suggestion[] = [],
) {
  const { repo, base, head, baseSha, headSha, files } = data;
  const groups = groupFiles(files, sources);
  const features = [...groups].map(([category, group]) => ({
    category,
    ...group,
  }));
  const eligible = contextFiles(files).map((file) => file.filename);
  const paths = new Set(files.map((file) => file.filename));
  const unresolved =
    groups.get("Needs review")?.files.map((f) => f.filename) ?? [];
  const enriched = suggestions.map((item) => {
    const matches = features.filter(
      (f) =>
        f.category !== "Needs review" &&
        f.files.some((file) => file.filename === item.filename),
    );
    const combined = matches.some((f) => f.category === item.category);
    const source = combined
      ? "combined"
      : matches.length
        ? "conflicting"
        : "ai-assisted";
    return { ...item, source };
  });
  const needsReview = unresolved.filter(
    (path) =>
      !suggestions.some(
        (item) =>
          item.filename === path && !item.proposed && item.confidence !== "Low",
      ),
  );
  return {
    schemaVersion: "1.0",
    generatedAt: new Date().toISOString(),
    repository: repo,
    comparison: { base, head, baseSha, headSha },
    analysis,
    summary: {
      totalFiles: files.length,
      ruleUnclassified: unresolved.length,
      needsReview: needsReview.length,
    },
    coverage: {
      atFileLimit: files.length >= 300,
      missingPatches: files
        .filter((file) => !file.patch)
        .map((file) => file.filename),
      eligible: eligible.length,
      unavailable: eligible.filter((name) => !sources.has(name)),
      dependencies: [...sources.keys()]
        .filter((name) => !paths.has(name))
        .sort(),
    },
    files: files.map(
      ({ filename, status, additions, deletions, blob_url }) => ({
        filename,
        status,
        additions,
        deletions,
        url: blob_url,
      }),
    ),
    features,
    suggestions: enriched,
    needsReview,
    conflicts: [
      ...new Set(
        enriched
          .filter((item) => item.source === "conflicting")
          .map((item) => item.filename),
      ),
    ],
  };
}

// Only export explicit fields. Never serialize the GitHub response or source map.
export function serializeReport(report: ReturnType<typeof buildReport>) {
  return JSON.stringify(report, null, 2) + "\n";
}
