import { useMemo, useState } from "react";
import { compareReport } from "./compareReport";
import type { Report } from "./importReport";

const views = ["Deterministic", "AI-assisted", "Compare"] as const;

export function ImportedReport({ report }: { report: Report }) {
  const { analysis, comparison, coverage, files, suggestions } = report;
  const reviewed = new Set(analysis.reviewed);
  const selected = new Set(analysis.selected);
  const pending = new Set(report.needsReview);
  const standard = analysis.mode === "standard";
  const [view, setView] = useState<typeof views[number]>(standard ? "Deterministic" : "Compare");
  const rows = useMemo(() => compareReport(report), [report]);
  const compare = view === "Compare";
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
        <div role="group" aria-label="Report view" className="sources report-views">
          {views.map(name => (
            <button key={name} aria-pressed={name === view} onClick={() => setView(name)}
              disabled={standard && name !== "Deterministic"}>{name}</button>
          ))}
        </div>
        {compare && <div className="mb-5" aria-live="polite">
          <div className="flex flex-wrap gap-2 font-semibold">
            <b className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">AI added · {rows.flatMap(row => row.added).length}</b>
            <b className="rounded-lg bg-amber-50 px-3 py-2 text-amber-900">Possible AI misses · {rows.flatMap(row => row.missed).length}</b>
            <b className="rounded-lg bg-slate-100 px-3 py-2">Agreed · {rows.flatMap(row => row.agreed).length}</b>
          </div>
          <p className="mt-2 text-sm">Counts are per file and category. A possible miss is a rule match AI didn’t identify in a reviewed file. Either result can be wrong.</p>
          {files.length > reviewed.size && <p className="text-sm">{files.length - reviewed.size} files without AI review excluded from misses.</p>}
        </div>}
        {!files.length && <p>No files changed.</p>}
        {rows.map(({ filename, additions, deletions, rules, findings, missed, added, agreed }, index) => {
          return (
            <details key={filename} open={index === 0 || findings.length > 0 || missed.length > 0}>
              <summary>{filename} · +{additions} −{deletions}
                {view !== "AI-assisted" && (compare ? pending.has(filename) : rules.some(rule => rule.category === "Needs review")) && " · Needs review"}
                {compare && added.length > 0 && <span className="block text-emerald-800">AI added · {added.join(", ")}</span>}
                {compare && missed.length > 0 && <span className="block text-amber-900">Possible AI miss · {missed.join(", ")}</span>}
                {compare && agreed.length > 0 && <span className="block text-slate-700">Agreed · {agreed.join(", ")}</span>}
                {compare && findings.some(item => item.source === "conflicting") && " · Conflict"}
              </summary>
              <div className={compare ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}>
                {view !== "AI-assisted" && (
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
                )}
                {view !== "Deterministic" && (
                <div className="rounded-xl bg-blue-50 p-4">
                  <h3 className="font-bold text-blue-800">AI-assisted</h3>
                  {!findings.length && <p>{reviewed.has(filename)
                    ? "Reviewed without a suggestion." : selected.has(filename)
                    ? "Review incomplete." : "Not selected for AI review."}</p>}
                  {findings.map((item, i) => <div key={i} className="mt-3">
                    <strong>{item.category} · {item.subFeature}</strong>
                    <p>{item.confidence} confidence{item.proposed && " · Proposed category"}</p>
                    <p>{item.impact}</p>
                    <code className="block whitespace-pre-wrap text-xs">{item.evidence}</code>
                    {item.tests.map((test, j) => <div key={j} className="mt-3">
                      <b>{test.scenario}</b>
                      <p>Expected · {test.expectedResult}</p>
                    </div>)}
                  </div>)}
                </div>
                )}
              </div>
            </details>
          );
        })}
      </section>
    </article>
  );
}
