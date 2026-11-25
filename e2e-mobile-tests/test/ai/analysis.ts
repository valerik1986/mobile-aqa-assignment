export type FailureClass = 'crash' | 'anr' | 'locator' | 'billing' | 'offline' | 'unknown';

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
  'You help a mobile QA engineer read one failed Android test.',
  'You receive a local classification, the error, a redacted logcat excerpt, and visible text from the hierarchy.',
  'Reply in under 120 words.',
  'Say whether you agree with the local class.',
  'Do not invent UI steps that are not in the input.',
  'Do not repeat emails, tokens, or account ids.',
  'If the local class is crash or anr, do not reclassify it as a test problem.',
].join('\n');

const FAILURE_OWNER: Record<FailureClass, string> = {
  crash: 'product',
  anr: 'product',
  locator: 'open — confirm the hierarchy before calling it a product bug',
  billing: 'open — an unsigned Play emulator is expected to show an error or limited prices',
  offline: 'product if the process died, otherwise the network setup',
  unknown: 'open',
};

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function redact(text: string): string {
  return text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]')
    .replace(/\b(bearer|token|api[_-]?key)\s+[A-Za-z0-9._-]{8,}/gi, '$1 [redacted]')
    .replace(/\bsk-[A-Za-z0-9]{10,}\b/g, '[key]');
}

export function afterMarker(logcat: string, marker: string): string {
  if (!marker) return logcat;
  const at = logcat.lastIndexOf(marker);
  return at === -1 ? logcat : logcat.slice(at);
}

export function findCrash(logcat: string, packageName: string): string | null {
  const lines = logcat.split('\n');
  const anr = new RegExp(`ANR in .*${escapeRegExp(packageName)}`, 'i');
  const died = new RegExp(`Process .*${escapeRegExp(packageName)}.* has died`, 'i');
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/am_anr|am_crash/i.test(line) && line.includes(packageName)) return line.trim();
    if (anr.test(line) || died.test(line)) return line.trim();
    if (/FATAL EXCEPTION/i.test(line)) {
      const window = lines.slice(index, index + 8).join('\n');
      if (window.includes(packageName)) return line.trim();
    }
  }
  return null;
}

export function classify(input: Pick<FailureInput, 'errorMessage' | 'logcat' | 'packageName'>): FailureClass {
  const crashLine = findCrash(input.logcat, input.packageName);
  if (crashLine && /ANR|am_anr/i.test(crashLine)) return 'anr';
  if (crashLine) return 'crash';
  if (/not displayed|was not shown|did not open|did not give way|Download control/i.test(input.errorMessage)) {
    return 'locator';
  }
  if (/billing|paywall|purchase/i.test(input.errorMessage)) return 'billing';
  if (/offline|airplane|network/i.test(input.errorMessage)) return 'offline';
  return 'unknown';
}

export function summarizeLocally(input: FailureInput): string {
  const failureClass = classify(input);
  const crashLine = findCrash(input.logcat, input.packageName);
  const next: Record<FailureClass, string> = {
    crash: 'Read the stack under FATAL EXCEPTION in logcat.txt. This is a product crash, not a wait problem.',
    anr: 'Read the ANR trace in logcat.txt and the screenshot. The app stopped responding.',
    locator: 'Open page-source.xml and replace the Download candidates in test/locators. Do not add a sleep.',
    billing: 'Compare the screenshot with an unsigned Play account. File a bug only if the surface is blank, crashed, or claims a successful purchase.',
    offline: 'Confirm airplane mode was applied, then whether main or an offline message was visible.',
    unknown: 'Start from the screenshot and the assertion text. The logcat excerpt is attached.',
  };
  const lines = [
    '# Failure summary',
    '',
    `- Test: ${input.title}`,
    `- Class: ${failureClass}`,
    `- Likely owner: ${FAILURE_OWNER[failureClass]}`,
    `- Signal: ${crashLine ? crashLine : input.errorMessage.split('\n')[0] || 'no assertion text'}`,
    `- Next check: ${next[failureClass]}`,
    '',
    'Local rules wrote this note. A model may append a comment when AI_API_KEY is set. It does not change a crash or ANR class.',
  ];
  return lines.join('\n');
}

export function mergeModelNote(local: string, modelNote: string, failureClass: FailureClass): string {
  const note = redact(modelNote).trim();
  if ((failureClass === 'crash' || failureClass === 'anr') && /test (problem|flake|issue)/i.test(note)) {
    return `${local}\n\n---\nModel note rejected as a reclassification of ${failureClass}:\n${note}`;
  }
  return `${local}\n\n---\nModel note:\n${note}`;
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

export function suggestLocators(xml: string): LocatorCandidate[] {
  const found = new Map<string, LocatorCandidate>();
  for (const node of xml.matchAll(/<node\b([^>]*)\/?>/g)) {
    const attrs = readAttrs(node[1] ?? '');
    const className = attrs.class ?? '';
    const clickable = attrs.clickable === 'true' || /Button|ImageButton/i.test(className);
    const options: Array<[LocatorCandidate['strategy'], string, number]> = [];
    const resourceId = attrs['resource-id'] ?? '';
    const description = attrs['content-desc'] ?? '';
    const text = attrs.text ?? '';
    if (resourceId && !resourceId.endsWith(':id/content')) {
      options.push(['resource-id', resourceId, clickable ? 100 : 70]);
    }
    if (description.trim()) options.push(['content-desc', description.trim(), clickable ? 80 : 50]);
    if (text.trim() && text.trim().length <= 80) options.push(['text', text.trim(), clickable ? 60 : 40]);
    for (const [strategy, value, score] of options) {
      const boosted = /download/i.test(value) ? score + 25 : score;
      const key = `${strategy}:${value}`;
      const current = found.get(key);
      if (!current || current.score < boosted) {
        found.set(key, { strategy, value, score: boosted, className });
      }
    }
  }
  return [...found.values()].sort((left, right) => right.score - left.score).slice(0, 15);
}

export function isBillingSurface(input: {
  packageName: string;
  texts: string[];
  previousTexts: string[];
  billingPattern: RegExp;
}): boolean {
  if (input.packageName === 'com.android.vending') return input.texts.length > 0;
  const added = input.texts.filter((text) => !input.previousTexts.includes(text));
  if (added.length === 0) return false;
  return input.billingPattern.test(added.join('\n'));
}

export function looksLikeCompletedPurchase(texts: string[], pattern: RegExp): boolean {
  return pattern.test(texts.join('\n'));
}
