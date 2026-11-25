// Framework checks without a device: crash / ANR rules, failure classes, the model note guard, report helpers,
// and spec conventions. `npm run test:unit` (runs in CI before the emulator job).
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  afterMarker,
  classify,
  findCrash,
  mergeModelNote,
  redact,
  suggestLocators,
  summarizeLocally,
} from '../test/ai/analysis';
import { summarizeFailure } from '../test/ai/summarize-failure';
import { safeName } from '../test/helpers/artifact-names';
import { launchTiming, parseDisplayedDuration } from '../test/helpers/launch-timing';

const pkg = 'com.zipo.interviewproject';
const root = path.resolve(__dirname, '..');

// Lines copied from the emulator log on 2026-11-25 (am crash / a frozen main thread).
const JAVA_CRASH = [
  '11-25 18:38:36.306 15525 15525 E AndroidRuntime: FATAL EXCEPTION: main',
  `11-25 18:38:36.306 15525 15525 E AndroidRuntime: Process: ${pkg}, PID: 15525`,
  '11-25 18:38:36.306 15525 15525 E AndroidRuntime: android.app.RemoteServiceException$CrashedByAdbException: shell-induced crash',
].join('\n');
const ANR_WINDOW = `11-25 18:38:53.154 778 911 I WindowManager: ANR in Window{989f464 u0 ${pkg}/${pkg}.MainActivity}. Reason:Input dispatching timed out`;
const ANR_AM = `11-25 18:39:08.102 778 15688 E ActivityManager: ANR in ${pkg} (${pkg}/.MainActivity)`;

describe('crash and ANR detection', () => {
  it('finds a Java crash of the app', () => {
    assert.match(findCrash(JAVA_CRASH, pkg) ?? '', /FATAL EXCEPTION/);
    assert.equal(classify({ errorMessage: 'x', logcat: JAVA_CRASH, packageName: pkg }), 'crash');
  });

  it('finds an ANR from WindowManager and from ActivityManager', () => {
    for (const line of [ANR_WINDOW, ANR_AM]) {
      assert.equal(classify({ errorMessage: '', logcat: line, packageName: pkg }), 'anr');
    }
  });

  it('finds a native crash by its tombstone header', () => {
    const log = `F libc: Fatal signal 11 (SIGSEGV), code 1\nF DEBUG: pid: 1, tid: 1, name: main  >>> ${pkg} <<<`;
    assert.match(findCrash(log, pkg) ?? '', /Fatal signal/);
  });

  it('ignores crashes of other apps and a process the test stopped itself', () => {
    const other = 'E AndroidRuntime: FATAL EXCEPTION: main\nE AndroidRuntime: Process: com.android.systemui, PID: 3';
    const stopped = `I ActivityManager: Force stopping ${pkg} appid=10232 user=0: from pid 1\nI ActivityManager: Process ${pkg} (pid 12) has died: fg TOP`;
    assert.equal(findCrash(other, pkg), null);
    assert.equal(findCrash(stopped, pkg), null);
  });

  it('reads only the log after the latest marker', () => {
    const log = `${JAVA_CRASH}\nZipoE2E start 2\nordinary line`;
    assert.equal(findCrash(afterMarker(log, 'ZipoE2E start 2'), pkg), null);
  });
});

describe('failure classes from page-object errors', () => {
  const cases: Array<[string, ReturnType<typeof classify>]> = [
    ['after DOWNLOAD: element "title" is not displayed after 5000 ms', 'element-missing'],
    ['Selector not found!\n  Key: "foo"', 'element-missing'],
    ['Paywall texts mismatch:\n  title: expected "Premium", actual "Pro"', 'assertion'],
    ['Back on Main: the app must leave the foreground, but it is still in front after 5000 ms', 'app-state'],
    ['Could not enable airplane mode: denied', 'offline'],
    ['something else', 'unknown'],
  ];
  for (const [error, expected] of cases) {
    it(`${expected}: ${error.split('\n')[0]}`, () => {
      assert.equal(classify({ errorMessage: error, logcat: '', packageName: pkg }), expected);
    });
  }
});

describe('summary and model note', () => {
  const input = { title: 'TC', errorMessage: 'x', logcat: JAVA_CRASH, pageSource: '<hierarchy/>', packageName: pkg };
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.AI_API_KEY;
  });

  it('redacts emails and keys', () => {
    const cleaned = redact('user qa@example.com bearer abcdefgh123 token=abcdefgh123 sk-abcdefghijklmnopqrst');
    assert.doesNotMatch(cleaned, /qa@example\.com|abcdefgh123|sk-abcdef/);
  });

  it('does not let a model note turn a crash into a test problem', () => {
    const merged = mergeModelNote(summarizeLocally(input), 'Disagree. This is a flaky test.', 'crash');
    assert.match(merged, /rejected/);
    assert.match(merged, /Class: crash/);
  });

  it('without AI_API_KEY writes the local summary and makes no request', async () => {
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      throw new Error('no network in this test');
    }) as typeof fetch;
    const summary = await summarizeFailure(input);
    assert.equal(called, false);
    assert.match(summary, /Class: crash/);
    assert.doesNotMatch(summary, /Model note/);
  });

  it('with AI_API_KEY sends a redacted excerpt and appends the note', async () => {
    process.env.AI_API_KEY = 'test-key';
    let body = '';
    globalThis.fetch = (async (_url: unknown, init?: RequestInit) => {
      body = String(init?.body ?? '');
      return new Response(JSON.stringify({ choices: [{ message: { content: 'Agree. Open logcat.txt.' } }] }), { status: 200 });
    }) as typeof fetch;
    const summary = await summarizeFailure({ ...input, errorMessage: 'failed for qa@example.com' });
    assert.doesNotMatch(body, /qa@example\.com/);
    assert.match(summary, /Model note \(advisory, not a verdict\):\nAgree/);
  });

  it('keeps the local summary when the model request fails', async () => {
    process.env.AI_API_KEY = 'test-key';
    globalThis.fetch = (async () => new Response('busy', { status: 503 })) as typeof fetch;
    const summary = await summarizeFailure(input);
    assert.match(summary, /Class: crash/);
    assert.match(summary, /Model note failed: HTTP 503/);
  });
});

describe('launch timing from the system log', () => {
  it('parses "Displayed" durations', () => {
    assert.equal(parseDisplayedDuration('+2s666ms'), 2666);
    assert.equal(parseDisplayedDuration('+357ms'), 357);
    assert.equal(parseDisplayedDuration('+1m2s3ms'), 62003);
    assert.equal(parseDisplayedDuration('+4s'), 4000);
    assert.equal(parseDisplayedDuration('soon'), null);
  });

  it('computes splash time and launch → Main from the last cold start', () => {
    // Lines from the emulator on 2026-11-25; an older launch first, which must be ignored
    const log = [
      `11-25 19:10:00.000 I/ActivityTaskManager(778): Displayed ${pkg}/.SplashActivity for user 0: +9s0ms`,
      `11-25 19:14:16.249 I/ActivityTaskManager(778): Displayed ${pkg}/.SplashActivity for user 0: +2s666ms`,
      `11-25 19:14:19.058 I/ActivityTaskManager(778): Displayed ${pkg}/.MainActivity for user 0: +357ms`,
    ].join('\n');
    assert.deepEqual(launchTiming(log, pkg, '.SplashActivity', '.MainActivity'), {
      splashLaunchMs: 2666,
      splashOnScreenMs: 2809,
      launchToMainMs: 5475,
    });
    assert.equal(launchTiming(log.split('\n').slice(0, 2).join('\n'), pkg, '.SplashActivity', '.MainActivity'), null);
  });
});

describe('what was on screen', () => {
  it('lists the app ids on screen with counts, and the leaked-window line of the rotation bug', () => {
    const xml = `<node resource-id="${pkg}:id/list_rv"/><node resource-id="${pkg}:id/my_adapter_item_btn"/><node resource-id="${pkg}:id/my_adapter_item_btn"/><node resource-id="android:id/content"/>`;
    const leak = `11-25 18:57:47.606 18705 18705 E WindowManager: android.view.WindowLeaked: Activity ${pkg}.MainActivity has leaked window`;
    const summary = summarizeLocally({ title: 'TC-BUG-001', errorMessage: 'element "title" is not displayed after 3000 ms', logcat: leak, pageSource: xml, packageName: pkg });
    assert.match(summary, /On screen: list_rv, my_adapter_item_btn ×2/);
    assert.match(summary, /Class: element-missing/);
    assert.match(summary, /WindowLeaked/);
  });
});

describe('locator suggestions', () => {
  it('ranks a clickable resource id first', () => {
    const xml = `<hierarchy>
      <node class="android.widget.TextView" text="Earth 1" resource-id="${pkg}:id/my_adapter_item_tv" content-desc="" clickable="false" />
      <node class="android.widget.Button" text="DOWNLOAD" resource-id="${pkg}:id/my_adapter_item_btn" content-desc="" clickable="true" />
    </hierarchy>`;
    const [first] = suggestLocators(xml);
    assert.equal(first?.strategy, 'resource-id');
    assert.equal(first?.value, `${pkg}:id/my_adapter_item_btn`);
  });
});

describe('report and spec conventions', () => {
  it('the report links to the same artifact folder the hook writes', async () => {
    const report = await import('./junit-to-html.mjs');
    for (const title of ['[UC-PAYWALL][TC-PAY-002] SUBSCRIBE shows "Test paywall: subscribe (no-op)"', 'selfcheck ANR', '']) {
      assert.equal(report.safeName(title), safeName(title));
    }
  });

  it('parses JUnit test cases', async () => {
    const report = await import('./junit-to-html.mjs');
    const xml = `<testsuite><testcase classname="Paywall" name="a &quot;b&quot;" time="1.5"><failure message="boom &amp; more"/></testcase><testcase classname="Main" name="c" time="2"/></testsuite>`;
    const cases = report.casesFrom(xml);
    assert.deepEqual(
      cases.map((c) => [c.name, c.status, c.message]),
      [['a "b"', 'failed', 'boom & more'], ['c', 'passed', '']]
    );
  });

  const specsDir = path.join(root, 'test', 'specs');
  const specs = fs.readdirSync(specsDir).filter((file) => file.endsWith('.test.ts'));

  it('every spec uses the crash-guarded it()', () => {
    const unguarded = specs.filter(
      (file) => !/import \{[^}]*\bit\b[^}]*\} from '\.\.\/helpers\/crash-guard';/.test(fs.readFileSync(path.join(specsDir, file), 'utf8'))
    );
    assert.deepEqual(unguarded, [], 'these specs must import { it } from ../helpers/crash-guard');
  });

  it('every test title has the [UC-…][TC-…] prefix', () => {
    const bad: string[] = [];
    for (const file of specs) {
      const source = fs.readFileSync(path.join(specsDir, file), 'utf8');
      for (const match of source.matchAll(/\bit\(\s*[`'"]([^`'"]*)/g)) {
        // `[${id}]` is a title built in a loop; its ids are literals in the same file
        if (!/^\[UC-[^\]]+\]\[(TC-[^\]]+|\$\{\w+\})\] /.test(match[1] ?? '')) bad.push(`${file}: ${match[1]}`);
      }
    }
    assert.deepEqual(bad, []);
  });

  it('specs contain no fixed sleeps', () => {
    const sleeps = specs.filter((file) => /\b(browser|driver)\.pause\(|setTimeout\(/.test(fs.readFileSync(path.join(specsDir, file), 'utf8')));
    assert.deepEqual(sleeps, []);
  });
});
