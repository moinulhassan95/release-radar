// Keep executable tokens separate from comments and display text.
export function codeOnly(source: string) {
  return source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\x60(?:\\.|[^\x60\\])*\x60/g,
    token => " " + "\n".repeat(token.split("\n").length - 1));
}

export function changedCode(patch: string) {
  const lines = patch.split("\n");
  const changes: { action: string; text: string; raw: string }[] = [];
  for (const sign of ["+", "-"]) {
    const side = lines.filter(line => line[0] === sign || line[0] === " ");
    const code = codeOnly(side.map(line => line.slice(1)).join("\n")).split("\n");
    side.forEach((line, i) => {
      if (line[0] !== sign) return;
      const text = code[i].trim();
      if (!text || /^(?:\* |# |<!--)/.test(text)) return;
      changes.push({ action: sign === "+" ? "Added" : "Removed", text, raw: line.slice(1) });
    });
  }
  return changes;
}

// Only suppress narrow, mechanically comparable edits. Keep ambiguous edits for review.
export function behaviorNote(patch: string) {
  const changes = changedCode(patch);
  if (!changes.length) return "No executable lines detected";
  if (changes.every(({raw}) => /^\s*(?:export\s+)?(?:const|let|val)\s+\w+\s*=\s*(?:"[^"\\]*"|'[^'\\]*')\s*;?\s*$/.test(raw)))
    return "Only text constants changed. Check their consumers.";
  const side = (action: string) => changes.filter(c => c.action === action)
    .map(c => c.raw.trim()).join("\n");
  const before = side("Removed");
  const after = side("Added");
  if (before && before === after) return "Only formatting changed";
  const local = after.match(/^const (\w+) = (\d+);\nreturn (.+)$/);
  if (local && before === "return " + local[3].replace(new RegExp("\\b" + local[1] + "\\b", "g"), local[2]))
    return "A numeric constant was extracted without changing the return expression";
  return "";
}

const signals: [string, RegExp][] = [
  ["Home screen widgets", /\b(?:\w*Widget\w*\.(?:enqueue\w*|update\w*|reload\w*)|updateAppWidget|reloadAllTimelines)\s*\(/],
  ["Background tasks and sync", /\b(?:enqueueWork|enqueueUniqueWork|enqueuePeriodicWork|registerBGTask)\s*\(/],
  ["App lifecycle and state restoration", /\b(?:activationState|sceneDidBecomeActive|sceneWillResignActive|sceneDidEnterBackground|onResume|onPause)\b|\bfunc\s+windowScene\s*\(/],
  ["Settings and appearance", /\b(?:userInterfaceStyle|overrideUserInterfaceStyle|applyTheme\w*|setNightMode)\b/],
  ["Analytics and crash reporting", /\b(?:record|send|track|log)\w*(?:Telemetry|Analytics|Event)\s*\(/],
  ["Deep links and navigation", /\b(?:startActivity(?:ForResult)?|navigateTo\w*|\w*ActivityStarter)\s*\(/],
  ["User interface", /\b(?:getItemId|findItem|setVisible)\s*\(|\bR\.id\./],
  ["Media playback and controls", /\b(?:PlayerStatus|PlaybackState|PlayerState)\.(?:STOPPED|PAUSED|PLAYING|STATE_\w+)\b/],
  ["Authentication", /\b(?:signedIn|sessionEnds|sessionExpired|requireLogin|unlock|authenticate)\b/i],
  ["Biometrics and secure storage", /fingerprint|biometric|faceId/i],
  ["Payments and checkout", /\b(?:refund\w*|chargeCard|charged|checkout|charge|payNow)\b/i],
  ["Subscriptions and purchases", /subscription|renewal|membership|restorePurchases|restorePlans|\brenew\b/i],
  ["Camera and video capture", /cameraAccess|capturePhoto|takePicture|captureImage/i],
  ["Permissions and privacy", /(?:camera|location|microphone)Access|requestPermission|permissionStatus/i],
  ["Audio playback", /(?:play|resume|pause)(?:Music|Audio)|audioFocus/i],
  ["Video playback", /(?:play|resume|pause|restore)(?:Movie|Video)|videoPosition/i],
  ["Streaming and buffering", /buffered(?:Seconds|Duration|Millis)|rebuffer|bufferThreshold/i],
  ["Maps and location", /\blatitude\b|\blongitude\b|geoPosition/i],
  ["Push and local notifications", /openAlert|notificationId|pushPayload|notificationTapped/i],
  ["Data storage", /readSaved|writeCache|localRevision|cachedRecord|saveOffline/i],
  ["Background tasks and sync", /flushUpdates|syncPending|serverRevision|syncQueue/i],
  ["Networking", /\b(?:online|offline)\b.*\bsend\b|retryRequest|httpStatus/i],
];

export function behaviorSignals(code: string) {
  const matches = new Map<string, string>();
  for (const [category, pattern] of signals) {
    const token = code.match(pattern)?.[0];
    if (token) matches.set(category, token);
  }
  if (/\b(?:buy|purchase)\b/i.test(code) && /cents|amount|price/i.test(code))
    matches.set("Payments and checkout", "Purchase amount");
  if (matches.has("Maps and location") && /\b(?:access|allowed|precise|approximate)\b/i.test(code))
    matches.set("Permissions and privacy", "Location access");
  if (/\bwatched\b/i.test(code) && /\bduration\b/i.test(code))
    matches.set("Video playback", "Watched duration");
  return matches;
}
