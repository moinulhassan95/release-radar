import { z } from "zod";


const text = z.string().trim().min(1).max(600);
const paths = z.array(z.string());
const confidence = z.enum(["High", "Medium", "Low"]);
const count = z.number().int().nonnegative();
const sha = z
  .string()
  .regex(/^[a-f0-9]{40}$/)
  .nullable();
const testCase = z.strictObject({ scenario: text, expectedResult: text });

export const answerSchema = z.strictObject({
  findings: z
    .array(
      z.strictObject({
        category: text,
        subFeature: text,
        confidence,
        evidence: text,
        impact: text,
        tests: z.array(testCase).min(1).max(4),
      }),
    )
    .max(12),
});

export const reportSchema = z.strictObject({
  schemaVersion: z.literal("1.0"),
  generatedAt: z.iso.datetime(),
  repository: text,
  comparison: z.strictObject({
    base: text,
    head: text,
    baseSha: sha,
    headSha: sha,
  }),
  analysis: z.strictObject({
    mode: z.enum(["standard", "smart", "full"]),
    model: text.nullable(),
    status: z.enum(["complete", "partial", "failed"]),
    selected: paths,
    reviewed: paths,
    skipped: paths,
    errors: paths,
    inputTokens: count,
    cachedTokens: count,
    outputTokens: count,
    elapsedMs: count,
    estimatedUsd: z.number().nonnegative().nullable(),
  }),
  summary: z.strictObject({
    totalFiles: count,
    ruleUnclassified: count,
    needsReview: count,
  }),
  coverage: z.strictObject({
    atFileLimit: z.boolean(),
    missingPatches: paths,
    eligible: count,
    unavailable: paths,
    dependencies: paths,
  }),
  files: z.array(
    z.strictObject({
      filename: z.string(),
      status: text,
      additions: count,
      deletions: count,
      url: z.string(),
    }),
  ),
  features: z.array(
    z.strictObject({
      category: text,
      check: text,
      files: z.array(
        z.strictObject({
          filename: z.string(),
          reason: z.string(),
          confidence: z.enum(["High", "Medium", "Low", "Needs review"]),
        }),
      ),
    }),
  ),
  suggestions: z.array(
    answerSchema.shape.findings.element.extend({
      filename: z.string(),
      proposed: z.boolean(),
      source: z.enum(["combined", "conflicting", "ai-assisted"]),
    }),
  ),
  needsReview: paths,
  conflicts: paths,
});
