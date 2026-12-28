import { useState } from "react";
import { createRoot } from "react-dom/client";
import { comparison, github, repository } from "./github";
import { groupFiles } from "./areas";
import files from "./sample.json";
import "./style.css";

const sample = {
  repo: "Alamofire/Alamofire",
  base: "5.9.0",
  head: "5.9.1",
  files,
};

function App() {
  const [input, setInput] = useState(sample.repo);
  const [base, setBase] = useState(sample.base);
  const [head, setHead] = useState(sample.head);
  const [tags, setTags] = useState<string[]>([]);
  const [report, setReport] = useState(sample);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [filter, setFilter] = useState("");

  async function run(loadTags: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const repo = repository(input);
      if (loadTags) {
        const data = await github<{ name: string }[]>(
          repo,
          "tags?per_page=100",
        );
        setTags(data.map((tag) => tag.name));
        setMessage(
          data.length
            ? "Choose a tag in either version field or type a commit ID."
            : "No tags found. Enter commit IDs.",
        );
      } else {
        const data = await github<{ files?: typeof files }>(
          repo,
          "compare/" + comparison(base, head),
        );
        if (!data.files) throw Error("GitHub did not return a file list.");
        setReport({ repo, base: base.trim(), head: head.trim(), files: data.files });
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

  const groups = groupFiles(report.files);
  const visible = report.files.filter((f) =>
    f.filename.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <main>
      <header className="flex justify-between items-center">
        <strong className="flex items-center gap-3">
          <i />
          Release Radar
        </strong>
        <button
          disabled={busy}
          onClick={() => {
            setReport(sample);
            setFilter("");
            setMessage("");
          }}
        >
          View sample ↗
        </button>
      </header>
      <h1>Compare releases</h1>
      <p>
        Enter two tags, two commit IDs, or one of each. You can skip Load tags.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(false);
        }}
      >
        <fieldset
          disabled={busy}
          className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_auto] items-end"
        >
          <label>
            GitHub repository
            <div className="flex">
              <input
                required
                placeholder="owner/repository"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setTags([]);
                  setBase("");
                  setHead("");
                }}
              />
              <button type="button" onClick={() => run(true)}>
                Load tags
              </button>
            </div>
          </label>
          <label>
            From
            <input
              required
              placeholder="Tag or commit ID"
              list="tags"
              value={base}
              onChange={(e) => setBase(e.target.value)}
            />
          </label>
          <label>
            To
            <input
              required
              placeholder="Tag or commit ID"
              list="tags"
              value={head}
              onChange={(e) => setHead(e.target.value)}
            />
          </label>
          <datalist id="tags">
            {tags.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <button className="primary">{busy ? "Loading…" : "Compare →"}</button>
        </fieldset>
        <p role="status">{message}</p>
      </form>
      <section>
        <small>
          {report === sample ? "SAMPLE · FIRST 9 FILES" : "GITHUB COMPARISON"}
        </small>
        <h2>
          {report.repo}{" "}
          <span>
            {report.base} → {report.head}
          </span>
        </h2>
        {report.files.length >= 300 && (
          <p className="text-amber-800">
            GitHub returned its 300-file limit. Totals may be incomplete.
          </p>
        )}
        {groups.size > 0 && (
          <div className="checks">
            <h3>Suggested regression tests</h3>
            <p>Areas are inferred from file paths. Expand an area to see its files.</p>
            {[...groups].map(([name, group]) => (
              <details key={name}>
                <summary>
                  {name} · {group.paths.length} {group.paths.length === 1 ? "file" : "files"}
                </summary>
                <p>{group.check}</p>
                <ul>
                  {group.paths.map((path) => <li key={path}>{path}</li>)}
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
      </section>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
