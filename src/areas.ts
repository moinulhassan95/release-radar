// First match wins. Check supporting files before product features.
const rules = [
  {
    name: "Build and dependencies",
    pattern: /\.github\/workflows\/|\.xcodeproj\/|\.podspec$|\.lock$|(^|\/)(package(-lock)?\.json|dockerfile|pom\.xml|(build|settings)\.gradle(\.kts)?|gradle\.properties|libs\.versions\.toml|go\.mod|pnpm-lock\.yaml)$/,
    check: "Install from a clean checkout and build the release. Verify the built app or example starts.",
  },
  {
    name: "Documentation",
    pattern: /(^|\/)docs?\/|\.(mdx?|rst)$/,
    check: "Follow the changed instructions in a fresh project. Check that commands work and linked examples open.",
  },
  {
    name: "Automated tests",
    pattern: /(^|\/)(android-test|__tests__|specs?|tests?)\/|[.](test|spec)[.]|(^|[\/._-])tests?\.[a-z]+$|(^|\/)test_/,
    check: "Run the affected suite alone and with the full suite. Check that results agree across both runs.",
  },
  {
    name: "Authentication",
    pattern: /(^|[\/._-])(auth|sign-in|log-in|log-out|login|logout|session|signin|oauth|authentication)s?(?=[\/._-]|$)/,
    check: "Sign in, expire the session and retry a protected action. Verify access requires signing in again.",
  },
  {
    name: "Payments and checkout",
    pattern: /(^|[\/._-])(payment|checkout|billing|invoice|cart)s?(?=[\/._-]|$)/,
    check: "In a sandbox, retry a declined payment. Verify the total and confirm only one successful charge.",
  },
  {
    name: "Networking",
    pattern: /(^|[\/._-])(retrofit|ok-http|http|network|request|response|endpoint|api\b|url-session|urlsession)s?(?=[\/._-]|$)/,
    check: "Send a request with custom headers. Verify the method and headers, then simulate a timeout and check error handling.",
  },
  {
    name: "Data storage",
    pattern: /(^|[\/._-])(dao|data-store|database|migration|storage|sqlite|persistence|cache)s?(?=[\/._-]|$)/,
    check: "Upgrade with existing data, save a change and restart. Verify old records and the new value survive.",
  },
  {
    name: "User interface",
    pattern: /(^|\/)(components|views|screens|pages|res\/layout[^/]*)\/|-(activity|fragment|screen)\.(kt|java)$|\.(css|scss|tsx|jsx|vue|html)$/,
    check: "Use the changed screen with a keyboard and at phone width. Check focus order and look for clipped controls.",
  },
];

const other = {
  name: "Needs review",
  check: "Trace these files to a caller. Compare its output on both versions with valid and invalid input.",
};

export const areaNames = [...rules.map((rule) => rule.name), other.name];

export function classify(filename: string) {
  const path = filename
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
  return rules.find((rule) => rule.pattern.test(path)) ?? other;
}

export function groupFiles(files: { filename: string }[]) {
  const groups = new Map<string, { check: string; paths: string[] }>();
  for (const { filename } of files) {
    const { name, check } = classify(filename);
    const group = groups.get(name) ?? { check, paths: [] };
    group.paths.push(filename);
    groups.set(name, group);
  }
  return groups;
}
