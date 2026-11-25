import { findCrash, afterMarker } from '../ai/analysis';
import { appData } from '../data/app-data';
import { adb } from './adb';

export interface CrashSignal {
  kind: 'crash' | 'anr';
  line: string;
  message: string;
}

const MARKER_TAG = 'ZipoE2E';

/**
 * Watches logcat for a crash or ANR of the app under test. mark() clears the device log at the start of each
 * test (wdio beforeTest), so the log read later belongs to that test only. A crash is detected by its log line,
 * not by a missing process: the tests stop the app themselves (cold start), and that is not a crash.
 */
export class CrashWatcher {
  private static marker = '';

  static get packageName(): string {
    return process.env.APP_PACKAGE || appData.package;
  }

  /** Starts a new watch window: clears logcat and writes a marker line. */
  static async mark(label = ''): Promise<void> {
    this.marker = `${MARKER_TAG} start ${Date.now()} ${label}`.trim();
    await adb(['logcat', '-c']).catch(() => undefined);
    await adb(['shell', 'log', '-t', MARKER_TAG, `"${this.marker}"`]).catch(() => undefined);
  }

  /** Logcat since the last mark() (the whole buffer is cleared then, so this is the log of the current test). */
  static async logSinceMark(maxLines = 4000): Promise<string> {
    const result = await adb(['logcat', '-d', '-v', 'threadtime', '-t', String(maxLines)]).catch(() => null);
    return afterMarker(result?.stdout ?? '', this.marker);
  }

  static async inspect(): Promise<CrashSignal | null> {
    const line = findCrash(await this.logSinceMark(), this.packageName);
    if (!line) return null;
    const kind = /ANR|am_anr/.test(line) ? 'anr' : 'crash';
    const what = kind === 'anr' ? 'stopped responding (ANR)' : 'crashed';
    return { kind, line, message: `The app ${what} during this test.\n  ${line}\n  See logcat.txt in the test artifacts.` };
  }

  /** Fails when the app crashed or hung since the last mark(). */
  static async assertNoCrash(): Promise<void> {
    const signal = await this.inspect();
    if (signal) throw new Error(signal.message);
  }

  /** Self-check only: accepts the crash that was caused on purpose and starts a clean window. */
  static async acknowledge(): Promise<void> {
    await this.mark('after an expected crash');
  }
}
