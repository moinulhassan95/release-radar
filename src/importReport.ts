import { reportSchema } from "./schema";

export type Report = ReturnType<typeof reportSchema.parse>;

export async function readReport(file: Pick<File, "size" | "text">): Promise<Report> {
  if (file.size > 10 * 1024 * 1024) throw Error("Choose a JSON report up to 10 MB.");
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error("Invalid JSON. Choose a complete Release Radar report.");
  }
  if (data?.schemaVersion && data.schemaVersion !== "1.0") {
    throw Error("Unsupported report version. Choose a version 1.0 report.");
  }
  const result = reportSchema.safeParse(data);
  if (!result.success) throw Error("Invalid Release Radar report. Choose a version 1.0 export.");
  const report = result.data;
  const names = new Set(report.files.map(file => file.filename));
  const references = [
    ...report.needsReview, ...report.conflicts,
    ...report.analysis.selected, ...report.analysis.reviewed, ...report.analysis.skipped,
    ...report.suggestions.map(item => item.filename),
    ...report.features.flatMap(group => group.files.map(file => file.filename)),
  ];
  if (names.size !== report.files.length || names.size !== report.summary.totalFiles ||
      references.some(name => !names.has(name))) {
    throw Error("The report has an inconsistent changed file list.");
  }
  return report;
}
