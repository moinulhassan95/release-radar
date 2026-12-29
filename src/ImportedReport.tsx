import type { Report } from "./importReport";

const labels = { combined: "Agrees with rules", conflicting: "Differs from rules", "ai-assisted": "AI suggestion" };

export function ImportedReport({ report }: { report: Report }) {
  const { analysis, comparison, coverage, files, suggestions } = report;
  const reviewed = new Set(analysis.reviewed);
  const selected = new Set(analysis.selected);
  const pending = new Set(report.needsReview);
  const standard = analysis.mode === "standard";
  return (
    <article className="[overflow-wrap:anywhere]">
      <h1>Imported report</h1>
      <strong>{report.repository} · {comparison.base} → {comparison.head}</strong>
      <p>Read locally in your browser. Importing uses no API calls.</p>
      <section>
        <h2 className="capitalize">{analysis.mode} · {analysis.status}</h2>
        <p>{files.length} changed files · {suggestions.length} AI suggestions · {report.conflicts.length} conflicts · {pending.size} need review</p>
        {standard ? <p>Rules only. Import a Smart or Full CLI report to see AI results.</p> : <>
          <p>{analysis.model} · {reviewed.size} of {selected.size} selected files reviewed · {analysis.skipped.length} skipped</p>
          <p>{analysis.inputTokens} input tokens · {analysis.outputTokens} output tokens
            {analysis.estimatedUsd !== null && " · Estimated $" + analysis.estimatedUsd.toFixed(7)}</p>
        </>}
        {analysis.errors.map((message, i) => <p className="text-rose-800" key={i}>{message}</p>)}
        <details>
          <summary>Report details and coverage</summary>
          <p>Generated {report.generatedAt}</p>
          <p>{comparison.baseSha} → {comparison.headSha}</p>
          {coverage.atFileLimit && <p>GitHub file limit reached. More files may have changed.</p>}
          <p>Missing diffs · {coverage.missingPatches.join(", ") || "None"}</p>
          <p>Unavailable source · {coverage.unavailable.join(", ") || "None"}</p>
          <p>Direct dependencies · {coverage.dependencies.join(", ") || "None recorded"}</p>
        </details>
      </section>
      <section>
        <h2>Feature classification and regression tests</h2>
        <p>Check AI suggestions against the evidence before relying on them.</p>
        {!files.length && <p>No files changed.</p>}
        {files.map(({ filename, additions, deletions }, index) => {
          const rules = report.features.flatMap(group => {
            const match = group.files.find(file => file.filename === filename);
            return match ? [{ ...match, category: group.category, check: group.check }] : [];
          });
          const findings = suggestions.filter(item => item.filename === filename);
          return (
            <details key={filename} open={index === 0 || findings.length > 0}>
              <summary>{filename} · +{additions} −{deletions}
                {pending.has(filename) && " · Needs review"}
                {findings.some(item => item.source === "conflicting") && " · Conflict"}
              </summary>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <h3 className="font-bold text-slate-700">Deterministic rules</h3>
                  {!rules.length && <p>No rule matched.</p>}
                  {rules.map((rule, i) => <div key={i} className="mt-3">
                    <strong>{rule.category}</strong>
                    {rule.confidence !== "Needs review" && <p>{rule.confidence} confidence</p>}
                    <p>{rule.reason}</p>
                    <p><b>Test</b> · {rule.check}</p>
                  </div>)}
                </div>
                <div className="rounded-xl bg-blue-50 p-4">
                  <h3 className="font-bold text-blue-800">AI-assisted</h3>
                  {!findings.length && <p>{standard ? "AI was off." : reviewed.has(filename)
                    ? "Reviewed without a suggestion." : selected.has(filename)
                    ? "Review incomplete." : "Not selected for AI review."}</p>}
                  {findings.map((item, i) => <div key={i} className="mt-3">
                    <strong>{item.category} · {item.subFeature}</strong>
                    <p>{labels[item.source]} · {item.confidence} confidence{item.proposed && " · Proposed category"}</p>
                    <p>{item.impact}</p>
                    <code className="block whitespace-pre-wrap text-xs">{item.evidence}</code>
                    {item.tests.map((test, j) => <div key={j} className="mt-3">
                      <b>{test.scenario}</b>
                      <p>Expected · {test.expectedResult}</p>
                    </div>)}
                  </div>)}
                </div>
              </div>
            </details>
          );
        })}
      </section>
    </article>
  );
}
