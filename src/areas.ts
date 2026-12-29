import { behaviorNote, behaviorSignals, changedCode } from "./behavior";
import { callerIndex, callersOf } from "./callers";
import { contextClues, dependencyIndex, type Change, type Confidence, type Sources } from "./context";
import { mobileRules } from "./mobile";

type Area = { name: string; check: string };
type Rule = Area & { path: RegExp; code?: RegExp };

const documentation = {
  name: "Documentation",
  path: /\.(mdx?|rst)$|(^|\/)docs?\/.*\.(html?|js|css|json|txt|svg|png)$/,
  check: "Follow the changed instructions in a fresh project. Check that commands work and linked examples open.",
};

const rules: Rule[] = [
  {
    name: "Build and dependencies",
    path: /\.github\/workflows\/|\.xcodeproj\/|\.podspec$|\.lock$|(^|\/)(package(-lock)?\.json|dockerfile|pom\.xml|(build|settings)\.gradle(\.kts)?|gradle\.properties|libs\.versions\.toml|go\.mod|pnpm-lock\.yaml)$/,
    check: "Install from a clean checkout and build the release. Verify the built app or example starts.",
  },
  {
    name: "Automated tests",
    path: /(^|\/)(android-test|__tests__|specs?|tests?)\/|[.](test|spec)[.]|(^|[\/._-])tests?\.[a-z]+$|(^|\/)test_/,
    check: "Run the affected suite alone and with the full suite. Check that results agree across both runs.",
  },
  {
    name: "Authentication",
    code: /\b(signInWith\w*|signIn|signOut|logIn|logOut|authenticateUser|refreshToken|ASAuthorizationController|FirebaseAuth|OAuthProvider|BiometricPrompt|LAContext)\b/,
    path: /(^|[\/._-])(auth|sign-in|log-in|log-out|login|logout|user-session|signin|oauth|authentication)s?(?=[\/._-]|$)/,
    check: "Sign in, expire the session and retry a protected action. Verify access requires signing in again.",
  },
  {
    name: "Payments and checkout",
    code: /\b(paymentGateway\.charge|\w*Payment(?:s|Intent|Request|Gateway|Sheet|Method|Queue|Result|Response|Token)?|BillingClient|launchBillingFlow|SKProduct|StoreKit|purchaseProduct|confirmPurchase|startCheckout|checkoutSession|Stripe)\b/i,
    path: /(^|[\/._-])(payment|checkout|billing|invoice|cart)s?(?=[\/._-]|$)/,
    check: "In a sandbox, retry a declined payment. Verify the total and confirm only one successful charge.",
  },
  {
    name: "Networking",
    code: /\b(URLSessionDataTask|URLSessionDownloadTask|URLSession|URLRequest|HTTPURLResponse|OkHttpClient|Retrofit|HttpClient|HttpURLConnection|WebSocket|Alamofire\.request|fetch)\b/,
    path: /(^|[\/._-])(retrofit|ok-http|http|network|request|response|endpoint|api\b|url-session|urlsession)s?(?=[\/._-]|$)/,
    check: "Send a request with custom headers. Verify the method and headers, then simulate a timeout and check error handling.",
  },
  {
    name: "Data storage",
    code: /\b(FileManager|DiskStorage|NSCache|RoomDatabase|Room\.databaseBuilder|SharedPreferences|DataStore|SQLiteDatabase|UserDefaults|NSManagedObjectContext|NSPersistentContainer|ModelContainer|CoreData)\b/,
    path: /(^|[\/._-])(dao|data-store|database|migration|storage|sqlite|persistence|cache)s?(?=[\/._-]|$)/,
    check: "Upgrade with existing data, save a change and restart. Verify old records and the new value survive.",
  },
  ...mobileRules,
  {
    name: "User interface",
    code: /\b(UIImageView|NSImageView|UIViewController|SwiftUI|UIHostingController|setContentView|Composable|ComponentActivity|AppCompatActivity|RecyclerView|LazyColumn)\b/,
    path: /(^|\/)(components|views|screens|pages|res\/layout[^/]*)\/|-(activity|fragment|screen)\.(kt|java)$|\.(css|scss|tsx|jsx|vue|html)$/,
    check: "Use the changed screen with a keyboard and at phone width. Check focus order and look for clipped controls.",
  },
];

const other = {
  name: "Needs review",
  check: "Trace these files to a caller. Compare its output on both versions with valid and invalid input.",
};

export const areaNames = [...rules.map((rule) => rule.name), documentation.name].sort().concat(other.name);


type Evidence = { filename: string; reason: string; confidence: Confidence };
type Group = { check: string; files: Evidence[] };

function normalize(filename: string) {
  return filename
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .toLowerCase();
}

const sourceFile = /\.(swift|m|mm|h|kt|kts|java|xml|js|jsx|ts|tsx|dart|cs|cpp|c|py|rb|go|rs|php|scala|vue)$/i;

export function classify(file: Change, sources: Sources = new Map(), types = dependencyIndex(sources), graph = callerIndex(sources)) {
  const path = normalize(file.filename);
  // Generated documentation often uses API names as page titles.
  if (documentation.path.test(path)) return [{ rule: documentation, reason: "File path", confidence: "Low" as const }];
  const testRule = rules.find(rule => rule.name === "Automated tests")!;
  if (sourceFile.test(path) && testRule.path.test(path)) return [{ rule: testRule, reason: "Test file", confidence: "High" as const }];
  const inspect = file.patch && sourceFile.test(file.filename);
  const note = inspect ? behaviorNote(file.patch!) : "";
  if (note)
    return [{ rule: other, reason: note, confidence: "Needs review" as const }];
  const changes = inspect ? changedCode(file.patch!) : [];
  const code = changes.map(change => change.text).join("\n");
  const signals = behaviorSignals(code);
  if (/\.xml$/i.test(file.filename) && /<item\b/.test(code) && /\bandroid:(?:title|icon|visible|showAsAction)=/.test(code))
    signals.set("User interface", "Menu item attributes");
  if (changes.some(({raw, text}) => /\b(?:return|openURL|navigate)\b/.test(text) && /[a-z][\w+.-]*:\/\/(?!\s)/i.test(raw)) ||
      (/\b(?:url|uri)\b/i.test(code) && /\b(?:destination|navigate|route)\b/i.test(code))) {
    signals.set("Deep links and navigation", "Destination URL");
  }
  const actions = code.match(/\b(?:onPress|onClick|action|run)\s*:\s*\(\)\s*=>/g) ?? [];
  if (actions.length >= 2 && /\b(?:title|label)\s*:/.test(code) &&
      !/\b(?:function|class|if|switch|throw|return|await)\b|=>\s*\{|&&|\|\||\?|\+\+|--/.test(code)) {
    const ui = rules.find(rule => rule.name === "User interface")!;
    return [{ rule: ui, reason: "Changed a list of labeled actions", confidence: "Medium" as const }];
  }
  const callers = changes.length ? callersOf(graph, file.filename).map(caller => ({
    ...caller, signals: behaviorSignals(caller.code),
  })) : [];
  const clues = contextClues(file, sources, types);
  const matches: { rule: Area; reason: string; confidence: Confidence }[] = [];
  for (const rule of rules) {
    let reason = rule.path.test(path) ? "File path" : "";
    let confidence: Confidence = "Low";
    if (rule.code) {
      for (const { action, text } of changes) {
        const match = text.match(rule.code);
        if (match) {
          confidence = /^import\b/.test(text) ? "Medium" : "High";
          reason = action + " · " + match[0];
          break;
        }
      }
    }
    for (const clue of clues) {
      if (confidence === "High") break;
      if (confidence === "Medium" && clue.confidence !== "High") continue;
      const token = rule.code && clue.text.match(rule.code)?.[0];
      const linkedPath = clue.dependencyPath && rule.path.test(normalize(clue.dependencyPath));
      if (clue.text !== rule.name && !token && !linkedPath) continue;
      confidence = clue.confidence;
      reason = token ? clue.reason + " · " + token : clue.reason;
    }
    const signal = signals.get(rule.name);
    if (signal && confidence === "Low") {
      confidence = "Medium";
      reason = "Changed logic · " + signal;
    }
    if (!reason) {
      for (const caller of callers) {
        const token = (rule.code && caller.code.match(rule.code)?.[0]) || caller.signals.get(rule.name);
        if (!token) continue;
        reason = "Called by " + caller.chain.join(" ← ") + " · " + token;
        break;
      }
    }
    if (reason) matches.push({ rule, reason, confidence });
  }
  if (!matches.length) {
    const reason = changes.length ? "No rule matched" : "No source changes available";
    matches.push({ rule: other, reason, confidence: "Needs review" });
  }
  return matches;
}

export function groupFiles(files: Change[], sources: Sources = new Map()) {
  const types = dependencyIndex(sources);
  const graph = callerIndex(sources);
  const groups = new Map<string, Group>();
  for (const file of files) {
    for (const { rule, reason, confidence } of classify(file, sources, types, graph)) {
      const group = groups.get(rule.name) ?? { check: rule.check, files: [] };
      group.files.push({ filename: file.filename, reason, confidence });
      groups.set(rule.name, group);
    }
  }
  return groups;
}
