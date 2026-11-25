/**
 * Local failure analysis: pure functions, no device and no network, covered by scripts/framework.check.ts.
 * These rules always run. The model note in summarize-failure.ts is an optional comment on top of them.
 */

export type FailureClass = 'crash' | 'anr' | 'element-missing' | 'assertion' | 'app-state' | 'offline' | 'unknown';

export interface FailureInput {
  title: string;
  errorMessage: string;
  logcat: string;
  pageSource: string;
  packageName: string;
}

export interface LocatorCandidate {
  strategy: 'resource-id' | 'content-desc' | 'text';
  value: string;
  score: number;
  className: string;
}

export const FAILURE_SYSTEM_PROMPT = [
  'You help a mobile QA engineer read one failed Android UI test.',
  'You receive a local classification, the assertion error, a redacted logcat excerpt, and a slice of the UI hierarchy.',
  'Reply in under 120 words, as plain text.',
  'First line: "Agree" or "Disagree" with the local class, and why in one sentence.',
  'Then the single most likely cause and the one file the engineer should open first.',
  'Do not invent UI steps, screens, or log lines that are not in the input.',
  'Do not repeat emails, tokens, or account ids.',
  'If the local class is crash or anr, it is a product problem: do not call it a test problem or a flake.',
].join('\n');

const OWNER: Record<FailureClass, string> = {
  crash: 'product (the app crashed)',
  anr: 'product (the app stopped responding)',
  'element-missing': 'open: either the screen is in another state (product) or the locator changed (test); screen.png tells which',
  assertion: 'product if the screenshot shows the same wrong value, otherwise test data (test/data)',
  'app-state': 'product if the app left the screen on its own, otherwise the test flow',
  offline: 'environment first: check that airplane mode was applied',
  unknown: 'open',
};

const NEXT_STEP: Record<FailureClass, string> = {
  crash: 'Read the stack trace under FATAL EXCEPTION in logcat.txt.',
  anr: 'Read the "ANR in" block in logcat.txt; the screenshot may show the system "isn\'t responding" dialog.',
  'element-missing':
    'Look at screen.png and "On screen" below. If the expected screen is there under another id, update test/locators (suggested-locators.json lists candidates). If another screen is there, it is an app bug. Do not add a sleep.',
  assertion: 'Compare Expected and Actual in the error with screen.png. If the app is right, fix test/data.',
  'app-state': 'Check the package and activity in meta.txt and the screenshot: which app or screen is in front?',
  offline: 'Check that airplane mode was on (logcat: "airplane") and whether the app or the network setup failed.',
  unknown: 'Start from the screenshot and the error text.',
};

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function redact(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(bearer|token|api[_-]?key)(\s*[:=]?\s*)[A-Za-z0-9._-]{8,}/gi, '$1$2[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]{10,}\b/g, '[key]');
}

/** The part of logcat after the last `marker` line (the whole text when the marker is not there). */
export function afterMarker(logcat: string, marker: string): string {
  if (!marker) return logcat;
  const at = logcat.lastIndexOf(marker);
  return at === -1 ? logcat : logcat.slice(at);
}

/**
 * First line that shows a crash or an ANR of `packageName`, or null. Signals:
 * - Java crash: "FATAL EXCEPTION" followed by "Process: <package>" within a few lines;
 * - native crash: "Fatal signal" with ">>> <package> <<<" nearby;
 * - ANR: "ANR in <package>" (ActivityManager) or "ANR in Window{… <package>/…}" (WindowManager);
 * - event log: am_crash / am_anr with the package.
 * A process that died because the test stopped it is not a crash, so "has died" lines are ignored.
 */
export function findCrash(logcat: string, packageName: string): string | null {
  const lines = logcat.split('\n');
  const pkg = escapeRegExp(packageName);
  const anr = new RegExp(`ANR in .*${pkg}`, 'i');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/am_(anr|crash)/.test(line) && line.includes(packageName)) return line.trim();
    if (anr.test(line)) return line.trim();
    if (/FATAL EXCEPTION/.test(line) || /Fatal signal \d+/.test(line)) {
      const window = lines.slice(index, index + 12).join('\n');
      if (window.includes(`Process: ${packageName}`) || window.includes(`>>> ${packageName} <<<`)) return line.trim();
    }
  }
  return null;
}

export function classify(input: Pick<FailureInput, 'errorMessage' | 'logcat' | 'packageName'>): FailureClass {
  const crashLine = findCrash(input.logcat, input.packageName);
  if (crashLine) return /ANR|am_anr/.test(crashLine) ? 'anr' : 'crash';
  const error = input.errorMessage;
  if (/airplane|offline/i.test(error)) return 'offline';
  if (/must leave the foreground|came back to the foreground|is not in front|opened in front/i.test(error)) return 'app-state';
  if (/Selector not found|no such element|is not displayed after|still not displayed|Should be displayed/i.test(error)) {
    return 'element-missing';
  }
  if (/mismatch|Expected|expected/.test(error)) return 'assertion';
  return 'unknown';
}

/**
 * Ids of the app on screen, short form with counts, e.g. "paywall_title, my_adapter_item_btn ×11". Tells at a
 * glance which screen was there when an element was missing.
 */
export function idsOnScreen(pageSource: string, packageName: string): string {
  const counts = new Map<string, number>();
  const prefix = `${packageName}:id/`;
  for (const match of pageSource.matchAll(/resource-id="([^"]+)"/g)) {
    const id = match[1] ?? '';
    if (!id.startsWith(prefix)) continue;
    const short = id.slice(prefix.length);
    counts.set(short, (counts.get(short) ?? 0) + 1);
  }
  return [...counts].map(([id, n]) => (n > 1 ? `${id} ×${n}` : id)).join(', ');
}

/** App log lines worth a look even without a crash: a leaked window (state lost), StrictMode, an app error. */
export function notableLogLines(logcat: string, packageName: string, max = 5): string[] {
  return logcat
    .split('\n')
    .filter((line) => line.includes(packageName) && /WindowLeaked|StrictMode|E AndroidRuntime/.test(line))
    .slice(0, max)
    .map((line) => line.trim().slice(0, 300));
}

export function summarizeLocally(input: FailureInput): string {
  const failureClass = classify(input);
  const signal = findCrash(input.logcat, input.packageName) ?? input.errorMessage.split('\n')[0] ?? 'no error text';
  const onScreen = idsOnScreen(input.pageSource, input.packageName);
  const notable = notableLogLines(input.logcat, input.packageName);
  return [
    '# Failure summary',
    '',
    `- Test: ${input.title}`,
    `- Class: ${failureClass}`,
    `- Likely owner: ${OWNER[failureClass]}`,
    `- Signal: ${redact(signal)}`,
    `- On screen: ${onScreen || 'no element of the app (another app, a system dialog, or the app is closed)'}`,
    ...(notable.length ? ['- Notable log lines:', ...notable.map((line) => `  - ${redact(line)}`)] : []),
    `- Next step: ${NEXT_STEP[failureClass]}`,
    '',
    'Written by local rules (test/ai/analysis.ts). A model note is appended below only when AI_API_KEY is set.',
  ].join('\n');
}

/**
 * Appends the model note. The model cannot change a crash or ANR into a test problem: such a note is kept
 * but marked as rejected, and the local class stays.
 */
export function mergeModelNote(local: string, modelNote: string, failureClass: FailureClass): string {
  const note = redact(modelNote).trim();
  if ((failureClass === 'crash' || failureClass === 'anr') && /test (problem|flake|issue)|flaky|not a product/i.test(note)) {
    return `${local}\n\n---\nModel note rejected (it reclassifies a ${failureClass} as a test problem):\n${note}`;
  }
  return `${local}\n\n---\nModel note (advisory, not a verdict):\n${note}`;
}

function decodeXml(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function readAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const match of raw.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    attrs[match[1] ?? ''] = decodeXml(match[2] ?? '');
  }
  return attrs;
}

/**
 * Locator candidates from the page source of a failed test: a resource id first, then a content description,
 * then a short text; clickable nodes rank higher. Local ranking, no model: a person picks one and edits
 * test/locators, so a bad suggestion never changes what the next run taps.
 */
export function suggestLocators(xml: string): LocatorCandidate[] {
  const found = new Map<string, LocatorCandidate>();
  for (const node of xml.matchAll(/<node\b([^>]*)\/?>/g)) {
    const attrs = readAttrs(node[1] ?? '');
    const className = attrs.class ?? '';
    const clickable = attrs.clickable === 'true';
    const options: Array<[LocatorCandidate['strategy'], string, number]> = [];
    const resourceId = attrs['resource-id'] ?? '';
    const description = (attrs['content-desc'] ?? '').trim();
    const text = (attrs.text ?? '').trim();
    if (resourceId && !/^android:id\/(content|statusBarBackground|navigationBarBackground)$/.test(resourceId)) {
      options.push(['resource-id', resourceId, clickable ? 100 : 70]);
    }
    if (description) options.push(['content-desc', description, clickable ? 80 : 50]);
    if (text && text.length <= 80) options.push(['text', text, clickable ? 60 : 40]);
    for (const [strategy, value, score] of options) {
      const key = `${strategy}:${value}`;
      const current = found.get(key);
      if (!current || current.score < score) found.set(key, { strategy, value, score, className });
    }
  }
  return [...found.values()].sort((left, right) => right.score - left.score).slice(0, 15);
}
