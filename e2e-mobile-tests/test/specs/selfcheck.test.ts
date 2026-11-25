import 'mocha';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { browser } from '@wdio/globals';
import { it, runGuarded } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { adb } from '../helpers/adb';
import { CrashWatcher, type CrashSignal } from '../helpers/crash-watcher';
import { captureFailureArtifacts } from '../helpers/failure-artifacts';
import { splashData } from '../data/app-data';

/**
 * Checks the framework, not the app: makes the app crash and hang on purpose and expects the watcher to report
 * both, with artifacts. Needs a debuggable build (app-debug.apk) for `run-as`. `npm run test:android:selfcheck`.
 */
describe('Framework self-check: crash and ANR detection', function () {
  this.timeout(120000);

  const { mainPage } = Pages;
  const pkg = AppHelper.appId;

  beforeEach(async () => {
    await AppHelper.coldStart();
    await mainPage.expectOpened(splashData.budgetMs);
  });

  async function waitForSignal(kind: CrashSignal['kind'], timeout: number): Promise<CrashSignal> {
    let signal: CrashSignal | null = null;
    await browser.waitUntil(
      async () => {
        signal = await CrashWatcher.inspect();
        return signal?.kind === kind;
      },
      { timeout, interval: 500, timeoutMsg: `CrashWatcher did not report a ${kind} within ${timeout} ms` }
    );
    return signal!;
  }

  function expectArtifacts(folder: string, failureClass: string): void {
    const missing = ['screen.png', 'logcat.txt', 'page-source.xml', 'meta.txt', 'summary.md'].filter(
      (file) => !fs.existsSync(path.join(folder, file))
    );
    if (missing.length) throw new Error(`Artifacts missing in ${folder}: ${missing.join(', ')}`);
    const summary = fs.readFileSync(path.join(folder, 'summary.md'), 'utf8');
    if (!summary.includes(`Class: ${failureClass}`)) throw new Error(`summary.md does not say "Class: ${failureClass}":\n${summary}`);
  }

  it('[UC-FRAMEWORK][TC-SELF-001] A crash of the app is detected and saved with screenshot and logcat', async () => {
    await adb(['shell', 'am', 'crash', pkg]);
    const signal = await waitForSignal('crash', 15000);
    const folder = await captureFailureArtifacts('selfcheck crash', signal.message);
    expectArtifacts(folder, 'crash');
    await CrashWatcher.acknowledge();
  });

  /** The error runGuarded() throws for `body`, or null when it passes. */
  async function guardedError(context: Mocha.Context, body: () => Promise<void>): Promise<string | null> {
    return runGuarded(context, body).then(
      () => null,
      (error: Error) => error.message
    );
  }

  it('[UC-FRAMEWORK][TC-SELF-002] A test whose checks pass still fails when the app crashed during it', async function () {
    await adb(['shell', 'am', 'crash', pkg]);
    await waitForSignal('crash', 15000);
    const error = await guardedError(this, async () => {
      // every check of this body passes
    });
    await CrashWatcher.acknowledge();
    if (!error?.startsWith('The app crashed during this test.')) {
      throw new Error(`A crash must fail the test, got: ${error ?? 'the test passed'}`);
    }
  });

  it('[UC-FRAMEWORK][TC-SELF-003] When a step fails after a crash, the error leads with the crash', async function () {
    await adb(['shell', 'am', 'crash', pkg]);
    await waitForSignal('crash', 15000);
    const error = await guardedError(this, async () => {
      await mainPage.expectOpened(2000, 'after the crash');
    });
    await CrashWatcher.acknowledge();
    if (!error || !/^The app crashed during this test\.[\s\S]*The step that failed after it:[\s\S]*after the crash/.test(error)) {
      throw new Error(`The crash must lead the error, got: ${error ?? 'the test passed'}`);
    }
  });

  it('[UC-FRAMEWORK][TC-SELF-004] An ANR of the app is detected and saved with screenshot and logcat', async () => {
    const pid = (await adb(['shell', 'pidof', pkg])).stdout.trim();
    if (!pid) throw new Error(`${pkg} is not running`);
    const { width, height } = await mainPage.windowSize();
    // Freeze the main thread, then send a tap: the input is not handled for 5 s, and Android reports an ANR
    await adb(['shell', 'run-as', pkg, 'kill', '-STOP', pid]);
    try {
      // Not awaited: the injection itself blocks until the frozen app's input times out; the wait is on the ANR line
      void adb(['shell', 'input', 'tap', String(Math.round(width / 2)), String(Math.round(height / 2))], 60000).catch(() => undefined);
      const signal = await waitForSignal('anr', 40000);
      await adb(['shell', 'run-as', pkg, 'kill', '-CONT', pid]);
      const folder = await captureFailureArtifacts('selfcheck ANR', signal.message);
      expectArtifacts(folder, 'anr');
    } finally {
      await adb(['shell', 'run-as', pkg, 'kill', '-CONT', pid]).catch(() => undefined);
      await adb(['shell', 'am', 'force-stop', pkg]).catch(() => undefined);
      await CrashWatcher.acknowledge();
    }
  });
});
