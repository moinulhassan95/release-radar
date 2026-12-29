import { useMemo, useState } from "react";
import { compareReport } from "./compareReport";
import type { Report } from "./importReport";
import { reviewPlan, views, type View } from "./reviewPlan";

const filters = ["All files", "AI added", "Rules only", "Agreed", "Needs review", "Not reviewed by AI"] as const;
type Filter = typeof filters[number];

export function ImportedReport({ report }: { report: Report }) {
  const { analysis, comparison, coverage, files } = report;
  const reviewed = new Set(analysis.reviewed);
  const selected = new Set(analysis.selected);
  const pending = new Set(report.needsReview);
  const standard = analysis.mode === "standard";
  const [view, setView] = useState<View>(standard ? "Deterministic" : "Compare");
  const [filter, setFilter] = useState<Filter>("All files");
  const [query, setQuery] = useState("");
  const [done, setDone] = useState(new Set<string>());
  const rows = useMemo(() => compareReport(report), [report]);
  const plan = useMemo(() => reviewPlan(report, view), [report, view]);
  const compare = view === "Compare";
  const tests = plan.flatMap(group => group.checks);
  const completed = tests.filter(test => done.has(JSON.stringify(test))).length;
  const matches = {
    "All files": rows,
    "AI added": rows.filter(row => row.added.length),
    "Rules only": rows.filter(row => row.missed.length),
    "Agreed": rows.filter(row => row.agreed.length),
    "Needs review": rows.filter(row => view === "Deterministic"
      ? row.rules.some(rule => rule.category === "Needs review") : pending.has(row.filename)),
    "Not reviewed by AI": rows.filter(row => !reviewed.has(row.filename)),
  };
  if (compare) matches["Needs review"] = rows.filter(row => pending.has(row.filename) || row.held.length);
  function showFiles(name: Filter, search = "") {
    setFilter(name);
    setQuery(search);
    document.getElementById("file-review")?.focus();
    document.getElementById("file-review")?.scrollIntoView();
  }
  const visible = matches[filter].filter(row => [row.filename,
    ...(view === "AI-assisted" ? [] : row.rules.map(rule => rule.category)),
    ...(view === "Deterministic" ? [] : row.findings.map(item => item.category)),
  ].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));

  return (
    <article className="review">
      <h1>Release review</h1>
      <strong>{report.repository} · {comparison.base} → {comparison.head}</strong>
      <p>Imported locally · {files.length} changed files · {analysis.mode} · {analysis.status}</p>
      {!standard && <p>{reviewed.size} of {selected.size} selected files reviewed by AI · {analysis.skipped.length} skipped by limit</p>}
      {!standard && <p>{files.length - reviewed.size} of {files.length} changed files without AI review. Verify critical journeys and any conflicting test outcomes manually.</p>}
      {standard && <p>Rules only. Import a Smart or Full report to compare with AI.</p>}
      {analysis.errors.map((error, i) => <p className="text-rose-800" key={i}>{error}</p>)}
      {coverage.atFileLimit && <p>GitHub file limit reached. More files may have changed.</p>}
      <details className="mt-3">
        <summary>Report details and coverage</summary>
        <p>Generated {report.generatedAt}</p>
        {!standard && <p>{analysis.model} · {analysis.inputTokens} input tokens · {analysis.outputTokens} output tokens
          {analysis.estimatedUsd !== null && " · Estimated $" + analysis.estimatedUsd.toFixed(7)}</p>}
        <p>{comparison.baseSha} → {comparison.headSha}</p>
        <p>Missing diffs · {coverage.missingPatches.join(", ") || "None"}</p>
        <p>Unavailable source · {coverage.unavailable.join(", ") || "None"}</p>
        <p>Additional dependencies · {coverage.dependencies.join(", ") || "None recorded"}</p>
      </details>
      <div role="group" aria-label="Report view" className="sources report-views">
        {views.map(name => <button key={name} aria-pressed={name === view}
          disabled={standard && name !== "Deterministic"}
          onClick={() => { setView(name); setFilter("All files"); setQuery(""); }}>{name}</button>)}
      </div>
      {compare && <div className="review-stats" aria-label="Comparison by file">
        {(["AI added", "Rules only", "Agreed", "Needs review"] as const).map(name =>
          <button key={name} onClick={() => showFiles(name)}
            aria-label={"Show " + name + " files"}>
            <strong>{matches[name].length}</strong>{name}
          </button>)}
      </div>}
      {compare && <p className="text-sm">Select a count to inspect those files. A file can appear in multiple groups.</p>}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="test-plan">What to test</h2>
          <b aria-live="polite">{completed} of {tests.length} checked</b>
        </div>
        <p>{plan.length} feature areas · Check off tests as you run them. Progress lasts until you leave this report.</p>
        {compare && <p>Compare keeps agreed findings and stronger evidence. Check disputed hints under Needs review before adding tests.</p>}
        <a className="review-link" href="#file-review">Review files and evidence ↓</a>
        {!tests.length && <p>No specific tests suggested. Inspect the changed files before sign-off.</p>}
        {plan.map(({ category, checks }, index) => (
          <details className="test-group" key={category} open={index === 0}>
            <summary>{category} · {checks.length} {checks.length === 1 ? "check" : "checks"}</summary>
            {checks.map(test => {
              const key = JSON.stringify(test);
              return <div className="task-row" key={key}>
              <label className="review-task">
                <input type="checkbox" checked={done.has(key)} onChange={() => {
                  const next = new Set(done);
                  if (next.has(key)) next.delete(key);
                  else next.add(key);
                  setDone(next);
                }} />
                <span>
                  <b>{test.action}</b>
                  {test.expected && <span className="block mt-1"><strong>Expected</strong> · {test.expected}</span>}
                  <span className="block text-xs mt-2">{test.source} · {[...test.paths].join(", ")}</span>
                </span>
              </label>
              <button className="task-evidence" onClick={() => showFiles("All files", test.category)}>Review evidence for {test.category} →</button>
              </div>;
            })}
          </details>
        ))}
      </section>
      <section id="file-review" tabIndex={-1}>
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h2>File review</h2>
          <a className="review-link" href="#test-plan">Back to tests ↑</a>
        </div>
        {compare && <p>AI added a category the rules didn’t find. Rules only means AI reviewed the file but didn’t confirm that category. Files can appear in several filters.</p>}
        <div className="sources" role="group" aria-label="Filter files">
          {filters.filter(name => compare || name === "All files" || name === "Needs review" ||
            (!standard && name === "Not reviewed by AI")).map(name =>
            <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
              {name} · {matches[name].length}
            </button>)}
        </div>
        <input type="search" aria-label="Search files or features" placeholder="Search files or features"
          value={query} onChange={event => setQuery(event.target.value)} />
        <p className="my-3" role="status">{visible.length} of {files.length} files shown</p>
        {visible.map(({ filename, additions, deletions, rules, findings, missed, added, agreed, held }, index) =>
          <details className="review-file" key={filename} open={index === 0}>
            <summary>
              {filename} <span className="font-normal">+{additions} −{deletions}</span>
              {matches["Needs review"].some(row => row.filename === filename) && <span className="block text-amber-900">Needs review · Trace this change manually</span>}
              {compare && held.length > 0 && <span className="block text-amber-900">Outside the checklist · Verify {held.join(", ")}</span>}
              {compare && added.length > 0 && <span className="block text-emerald-800">AI added · {added.join(", ")}</span>}
              {compare && missed.length > 0 && <span className="block text-amber-900">Rules only · {missed.join(", ")}</span>}
              {compare && agreed.length > 0 && <span className="block text-slate-700">Agreed · {agreed.join(", ")}</span>}
              {compare && report.conflicts.includes(filename) && <span className="block text-rose-800">Different classifications · Verify both</span>}
            </summary>
            <div className={compare ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}>
              {view !== "AI-assisted" && <div className="review-panel bg-slate-50">
                <h3>Deterministic rules</h3>
                {!rules.length && <p>No rule matched.</p>}
                {rules.map((rule, i) => <div key={i}>
                  <strong>{rule.category}</strong>
                  <p>{rule.check}</p>
                  <p className="text-sm">{rule.confidence} · {rule.reason}</p>
                </div>)}
              </div>}
              {view !== "Deterministic" && <div className="review-panel bg-blue-50">
                <h3>AI-assisted</h3>
                {!findings.length && <p>{reviewed.has(filename) ? "Reviewed without a suggestion."
                  : selected.has(filename) ? "Review incomplete." : "Not selected for AI review."}</p>}
                {findings.map((item, i) => <div key={i}>
                  <strong>{item.category} · {item.subFeature}</strong>
                  <p>{item.impact}</p>
                  {item.tests.map((test, j) => <div key={j} className="mt-3">
                    <b>Test · {test.scenario}</b>
                    <p>Expected · {test.expectedResult}</p>
                  </div>)}
                  <details><summary>Evidence · {item.confidence} confidence{item.proposed && " · Proposed category"}</summary>
                    <code>{item.evidence}</code>
                  </details>
                </div>)}
              </div>}
            </div>
          </details>)}
      </section>
    </article>
  );
}
