import { appData } from '../data/app-data';
import { findCrash, afterMarker } from '../ai/analysis';
import { adb } from './adb';

export class CrashWatcher {
  private static marker = '';

  static async mark(): Promise<void> {
    this.marker = `MARK-${Date.now()}`;
    await adb(['logcat', '-c']).catch(() => undefined);
    await adb(['shell', 'log', '-t', 'ZipoQa', this.marker]).catch(() => undefined);
  }

  static async inspect(): Promise<{ message: string } | null> {
    const packageName = process.env.APP_PACKAGE || appData.package;
    const logcat = await this.readLogcat();
    const slice = afterMarker(logcat, this.marker);
    const crashLine = findCrash(slice, packageName);
    const dead = await this.processMissing(packageName);
    if (!crashLine && !dead) return null;
    const parts = ['App crash or ANR detected.'];
    if (crashLine) parts.push(crashLine);
    if (dead) parts.push('The app process is not running.');
    return { message: parts.join(' ') };
  }

  private static async readLogcat(): Promise<string> {
    try {
      const result = await adb(['logcat', '-d', '-t', '800']);
      if (result.stdout.trim()) return result.stdout;
    } catch {
      // Fall through to the driver log buffer.
    }
    try {
      const entries = (await driver.getLogs('logcat')) as Array<{ level?: string; message?: string }>;
      return entries.map((entry) => `${entry.level ?? ''} ${entry.message ?? ''}`).join('\n');
    } catch {
      return '';
    }
  }

  private static async processMissing(packageName: string): Promise<boolean> {
    try {
      const result = await adb(['shell', 'pidof', packageName]);
      if (result.code === 0) return result.stdout.trim().length === 0;
      if (result.code === 1 && result.stdout.trim().length === 0) return true;
      return false;
    } catch {
      return false;
    }
  }
}

export function watchProcess(): void {
  afterEach(async function watch() {
    const crash = await CrashWatcher.inspect();
    if (crash && this.currentTest?.state !== 'failed') {
      throw new Error(crash.message);
    }
  });
}
