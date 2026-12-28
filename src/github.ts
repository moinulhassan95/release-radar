export function repository(input: string) {
  const name = input
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
  if (!/^[\w-]+\/[\w.-]+$/.test(name) || /\/\.{1,2}$/.test(name))
    throw Error("Enter a GitHub URL or owner/repository.");
  return name;
}

export function comparison(base: string, head: string) {
  const refs = [base.trim(), head.trim()];
  if (
    refs.some(
      (ref) => !ref || ref === "." || ref.includes("..") || /\s/.test(ref),
    )
  )
    throw Error("Enter two valid tags or commit IDs.");
  if (refs[0] === refs[1]) throw Error("Choose two different versions.");
  return refs.map((ref) => encodeURIComponent(ref)).join("...");
}

export async function github<T>(repo: string, path: string): Promise<T> {
  const response = await fetch(
    "https://api.github.com/repos/" + repo + "/" + path,
    { signal: AbortSignal.timeout(20000) },
  );
  if ([403, 429].includes(response.status))
    throw Error("GitHub limited access. Try the sample or retry later.");
  if (response.status === 404)
    throw Error("Check the public repository name and version references.");
  if (!response.ok)
    throw Error(
      "GitHub returned " + response.status + ". Try another comparison.",
    );
  return response.json();
}
