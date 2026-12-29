import { ImportedReport } from "./ImportedReport";
import { readReport, type Report } from "./importReport";
import { useRef, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { comparison, github, repository } from "./github";
import { areaNames, groupFiles } from "./areas";
import { contextFiles, loadSources, type Progress } from "./context";
import { buildReport, comparisonData, serializeReport, type Comparison, type CompareResponse } from "./report";
import "./style.css";

const demo = { repo: "moinulhassan95/release-radar-demo", base: "v1.0.0", head: "v1.7.0" };

type Choice = { value: string; label: string };
type Mode = "tags" | "commits" | "manual";

async function loadChoices(repo: string, mode: "tags" | "commits") {
  if (mode === "tags") {
    const tags = await github<{ name: string }[]>(repo, "tags?per_page=100");
    return tags.map(({ name }) => ({ value: name, label: name }));
  }
  type Commit = { sha: string; commit: { message: string } };
  const commits = await github<Commit[]>(repo, "commits?per_page=50");
  return commits.map(({ sha, commit }) => ({
    value: sha,
    label: sha.slice(0, 8) + " · " + commit.message.split("\n")[0].slice(0, 90),
  }));
}

function areaId(name: string) {
  return "area-" + name.toLowerCase().replaceAll(" ", "-");
}

function openArea(name: string) {
  const area = document.getElementById(areaId(name));
  if (!(area instanceof HTMLDetailsElement)) return;
  area.open = true;
  area.querySelector("summary")?.focus({ preventScroll: true });
  area.scrollIntoView({ block: "start" });
}

function download(json: string, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function App() {
  const picker = useRef<HTMLInputElement>(null);
  const [importId, setImportId] = useState(0);
  const [imported, setImported] = useState<Report>();
  const [importError, setImportError] = useState("");

  async function loadFile(file: File) {
    setImportError("");
    try {
      setImported(await readReport(file));
      setImportId(id => id + 1);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Unable to read report.");
    }
  }

  const [input, setInput] = useState(demo.repo);
  const [base, setBase] = useState(demo.base);
  const [head, setHead] = useState(demo.head);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [mode, setMode] = useState<Mode>("manual");
  const [report, setReport] = useState<Comparison>();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const [filter, setFilter] = useState("");

  function useManualEntry() {
    setMode("manual");
    setChoices([]);
    setMessage("");
  }

  async function run(source?: "tags" | "commits" | "demo") {
    setBusy(true);
    setMessage("");
    try {
      const selection = source === "demo" ? demo : { repo: input, base, head };
      const repo = repository(selection.repo);
      if (source === "tags" || source === "commits") {
        const options = await loadChoices(repo, source);
        if (options.length < 2) {
          useManualEntry();
          setMessage("Fewer than two " + source + " found. Try another source or enter references.");
          return;
        }
        setReport(undefined);
        setChoices(options);
        setMode(source);
        setBase(options[1].value);
        setHead(options[0].value);
        setMessage(source === "commits"
          ? "Recent commits on the default branch, newest first."
          : "Choose two tags from the repository.");
      } else {
        const { base, head } = selection;
        if (source === "demo") {
          useManualEntry();
          setInput(repo);
          setBase(base);
          setHead(head);
        }
        const data = await github<CompareResponse>(
          repo,
          "compare/" + comparison(base, head),
        );
        setDone([]);
        setReport(comparisonData(repo, base, head, data));
        setFilter("");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not reach GitHub.",
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    void run("demo");
  }, []);

  const [context, setContext] = useState<Progress & { report: Comparison }>();
  const candidates = useMemo(() => report ? contextFiles(report.files) : [], [report]);
  useEffect(() => {
    if (!report || !candidates.length) return;
    const controller = new AbortController();
    loadSources(report.repo, report.files, controller.signal, (progress) => {
      if (!controller.signal.aborted) setContext({ report, ...progress });
    });
    return () => controller.abort();
  }, [report, candidates]);
  const progress = context?.report === report ? context : undefined;
  const sources = progress?.sources;
  const loaded = candidates.filter((file) => sources?.has(file.filename)).length;
  const checked = Math.min(progress?.checked ?? 0, candidates.length);
  const dependencies = (progress?.total ?? candidates.length) - candidates.length;
  const groups = useMemo(() => groupFiles(report?.files ?? [], sources), [report, sources]);
  function exportReport() {
    if (!report) return;
    const json = serializeReport(buildReport(report, sources ?? new Map()));
    download(json, report.repo.replace("/", "-") + "-report.json");
  }

  const ready = !candidates.length || !!progress?.complete;
  const unmatched = groups.get("Needs review")?.files.length ?? 0;
  const patchCount = (report?.files ?? []).filter((file) => file.patch).length;
  const visible = (report?.files ?? []).filter((f) =>
    f.filename.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <main>
      <header className="flex justify-between items-center">
        <strong className="flex items-center gap-3">
          <i />
          Release Radar
        </strong>
        <input type="file" style={{ display: "none" }} ref={picker} accept=".json,application/json"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void loadFile(file);
          }} />
        <button onClick={() => picker.current?.click()}>Import JSON</button>
        {!imported && (input !== demo.repo || base !== demo.base || head !== demo.head) && (
          <button disabled={busy} onClick={() => run("demo")}>Reset demo</button>
        )}
      </header>
      {importError && <p role="alert" className="mt-4 text-rose-800">{importError}</p>}
      {imported ? <>
        <div className="mt-5 flex flex-wrap justify-between gap-2">
          <button onClick={() => { setImported(undefined); setImportError(""); }}>← Back to comparison</button>
          <button onClick={() => download(JSON.stringify(imported, null, 2) + "\n", "release-radar-report.json")}>Export JSON</button>
        </div>
        <ImportedReport key={importId} report={imported} />
      </> : <>
      <h1>Compare releases</h1>
      <p>
        {input === demo.repo
          ? "Try the demo or enter a public GitHub repository. Compare tags or commits to plan regression tests."
          : "Choose two tags or commits to see what changed and what to test."}
      </p>
      <p className="guide">Free browser review · No API key required · <a href="https://github.com/moinulhassan95/release-radar#configure-ai-review-locally">Set up optional AI review ↗</a></p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run();
        }}
      >
        <fieldset disabled={busy}>
          <label>
            GitHub repository
            <input
              required
              placeholder="owner/repository"
              value={input}
              onChange={(e) => {
                setReport(undefined);
                setInput(e.target.value);
                useManualEntry();
                setBase("");
                setHead("");
              }}
            />
          </label>
          <div className="sources" role="group" aria-label="Compare by">
            <button type="button" aria-pressed={mode === "tags"} onClick={() => run("tags")}>
              Load tags
            </button>
            <button type="button" aria-pressed={mode === "commits"} onClick={() => run("commits")}>
              Load commits
            </button>
            <button type="button" aria-pressed={mode === "manual"} onClick={useManualEntry}>
              Enter manually
            </button>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto] items-end">
            {["From", "To"].map((label, index) => {
              const value = index === 0 ? base : head;
              const update = index === 0 ? setBase : setHead;
              return (
                <label key={label} className="min-w-0">
                  {label}
                  {mode === "manual" ? (
                    <input
                      required
                      placeholder="Tag or commit ID"
                      value={value}
                      onChange={(e) => { setReport(undefined); update(e.target.value); }}
                    />
                  ) : (
                    <select value={value} onChange={(e) => { setReport(undefined); update(e.target.value); }}>
                      {choices.map((choice) => (
                        <option key={choice.value} value={choice.value}>
                          {choice.label}
                        </option>
                      ))}
                    </select>
                  )}
                </label>
              );
            })}
            <button className="primary">{busy ? "Loading…" : "Compare →"}</button>
          </div>
        </fieldset>
        <p role="status">{busy && !report ? "Loading comparison…" : message}</p>
      </form>
      {report && <section aria-label="Comparison results">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <small>{report.repo === demo.repo ? "DEMO COMPARISON" : "GITHUB COMPARISON"}</small>
          <button type="button" disabled={busy || !ready}
            onClick={exportReport}>Export JSON</button>
        </div>
        <h2>
          {report.repo}{" "}
          <span>
            {report.base} → {report.head}
          </span>
        </h2>
        {report.repo === demo.repo && (
          <p>Compare adjacent tags to isolate a feature.{" "}
            <a className="underline" href="https://github.com/moinulhassan95/release-radar-demo#expected-results" target="_blank" rel="noreferrer">Expected results ↗</a>
          </p>
        )}
        {report.files.length >= 300 && (
          <p className="text-amber-800">
            GitHub returned its 300-file limit. Totals may be incomplete.
          </p>
        )}
        {groups.size > 0 && (
          <div className="checks">
            <div className="summary-strip">
              <div><strong>{report.files.length}</strong> Changed files</div>
              <div><strong>{groups.size - Number(unmatched > 0)}</strong> Feature areas</div>
              <button type="button" disabled={!unmatched} onClick={() => openArea("Needs review")}>
                <strong>{unmatched}</strong> Needs review
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3>What to test</h3>
              {ready && <b role="status">{done.length} of {groups.size} checks done</b>}
            </div>
            <p>GitHub supplied diffs for {patchCount} of {report.files.length} files.{" "}
              Expand a feature to see the check and its evidence. Verify critical journeys separately. Checkmarks last only in this view.</p>
            {candidates.length > 0 && (
              <div className="analysis" role="status">
                <strong>{progress?.complete ? "Analysis complete" : "Checking source and dependencies"}</strong>
                <progress aria-label="Source files checked" value={checked} max={candidates.length} />
                <p>{checked} of {candidates.length} source files checked · {loaded} read</p>
                {dependencies > 0 && (
                  <p>Dependency lookups · {(progress?.checked ?? 0) - checked} of {dependencies} checked · {(sources?.size ?? 0) - loaded} read</p>
                )}
                {checked > loaded && (
                  <p>Using available changes and paths for {checked - loaded} unavailable {checked - loaded === 1 ? "file" : "files"}.</p>
                )}
              </div>
            )}
            <p className="confidence-key">
              <strong>High</strong> · changed code or a typed reference{" · "}
              <strong>Medium</strong> · context or dependency{" · "}
              <strong>Low</strong> · path or naming clue
            </p>
            <details className="catalog">
              <summary>All classification categories ({areaNames.length})</summary>
              <p>
                Rules check paths, diffs, declarations and referenced methods. Matches are suggestions.{" "}
                <a href="https://github.com/moinulhassan95/release-radar/blob/main/src/areas.ts"
                  target="_blank" rel="noreferrer">View classification rules ↗</a>{" · "}
                <a href="https://github.com/moinulhassan95/release-radar/blob/main/src/mobile.ts"
                  target="_blank" rel="noreferrer">Mobile rules ↗</a>{" · "}
                <a href="https://github.com/moinulhassan95/release-radar/blob/main/src/context.ts"
                  target="_blank" rel="noreferrer">Context checks ↗</a>
              </p>
              <ol>
                {areaNames.map((name) => {
                  const count = groups.get(name)?.files.length ?? 0;
                  return (
                    <li key={name}>
                      <button
                        type="button"
                        aria-controls={count ? areaId(name) : undefined}
                        disabled={!count}
                        onClick={() => openArea(name)}
                      >
                        {name}
                        <span>{count}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </details>
            {[...groups].map(([name, group]) => (
              <details key={name} id={areaId(name)}>
                <summary>
                  {name} · {group.files.length} {group.files.length === 1 ? "file" : "files"}
                </summary>
                <label className="review-task">
                  <input type="checkbox" disabled={!ready} checked={done.includes(name)}
                    onChange={() => setDone(current => current.includes(name)
                      ? current.filter(item => item !== name) : [...current, name])} />
                  <span><b>{name === "Needs review" ? "Investigate" : "Test"}</b> · {group.check}</span>
                </label>
                <ul>
                  {group.files.map(({ filename, reason, confidence }) => (
                    <li key={filename} className="evidence">
                      {filename}
                      <span>{reason}</span>
                      <b data-confidence={confidence}>{confidence}</b>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 my-5">
          <b>{report.files.length} files</b>
          <code className="text-emerald-700">
            +{report.files.reduce((n, f) => n + f.additions, 0)}
          </code>
          <code className="text-rose-700">
            −{report.files.reduce((n, f) => n + f.deletions, 0)}
          </code>
          <input
            className="md:ml-auto md:max-w-56"
            aria-label="Filter files"
            placeholder="Filter file list…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
        </div>
        {!visible.length && (
          <p>
            {report.files.length ? "No matching files." : "No files changed."}
          </p>
        )}
        {visible.map((f) => (
          <div className="row" key={f.filename}>
            <a href={f.blob_url} target="_blank" rel="noreferrer">
              {f.filename}
            </a>
            <span>{f.status}</span>
            <code className="text-emerald-700">+{f.additions}</code>
            <code className="text-rose-700">−{f.deletions}</code>
          </div>
        ))}
      </section>}
      </>}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
