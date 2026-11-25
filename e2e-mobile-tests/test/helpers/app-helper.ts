import { browser, driver } from '@wdio/globals';
import { appData } from '../data/app-data';
import { adb } from './adb';
import { CrashWatcher } from './crash-watcher';
import { launchTiming, type LaunchTiming } from './launch-timing';

/** Appium app states (`mobile: queryAppState`). */
export const APP_STATE = { notInstalled: 0, notRunning: 1, background: 3, foreground: 4 } as const;

export type Orientation = 'PORTRAIT' | 'LANDSCAPE';

export class AppHelper {
  static get appId(): string {
    return process.env.APP_PACKAGE || appData.package;
  }

  /** Stops the app and starts it from the launcher. Callers wait for the screen they expect (splash or Main). */
  static async coldStart(): Promise<void> {
    await driver.terminateApp(this.appId);
    await driver.activateApp(this.appId);
  }

  /** Brings the app back to the front without stopping it (warm resume). */
  static async resume(): Promise<void> {
    await driver.activateApp(this.appId);
  }

  static async appState(): Promise<number> {
    return Number(await driver.queryAppState(this.appId));
  }

  static async currentPackage(): Promise<string> {
    return String(await driver.getCurrentPackage().catch(() => ''));
  }

  static async currentActivity(): Promise<string> {
    return String(await driver.getCurrentActivity().catch(() => ''));
  }

  /**
   * Timing of the last cold start in this test, from the system "Displayed" lines (helpers/launch-timing.ts).
   * Waits briefly for the Main line: the system may log it a moment after the frame is on screen.
   */
  static async lastLaunchTiming(): Promise<LaunchTiming> {
    let timing: LaunchTiming | null = null;
    await browser
      .waitUntil(
        async () => {
          timing = launchTiming(await CrashWatcher.logSinceMark(), this.appId, appData.splashActivity, appData.mainActivity);
          return timing !== null;
        },
        { timeout: 5000, interval: 250 }
      )
      .catch(() => undefined);
    if (!timing) throw new Error('No "Displayed …SplashActivity / …MainActivity" lines in logcat for this cold start');
    return timing;
  }

  /** System Home; waits until the app is no longer in the foreground. */
  static async sendToBackground(): Promise<void> {
    await driver.pressKeyCode(3);
    await this.expectLeftForeground('after Home');
  }

  /** The app leaves the foreground (closed or in the background) within `timeout`. */
  static async expectLeftForeground(context: string, timeout = 5000): Promise<void> {
    let state: number = APP_STATE.foreground;
    await browser
      .waitUntil(
        async () => {
          state = await this.appState();
          return state !== APP_STATE.foreground;
        },
        { timeout, interval: 200 }
      )
      .catch(() => undefined);
    if (state === APP_STATE.foreground) {
      throw new Error(`${context}: the app must leave the foreground, but it is still in front after ${timeout} ms`);
    }
  }

  /**
   * The app does not come back to the foreground on its own for `windowMs` (e.g. a delayed start of Main
   * after the user left the splash). Costs the whole window on success.
   */
  static async expectStaysInBackground(context: string, windowMs: number): Promise<void> {
    const cameBack = await browser
      .waitUntil(async () => (await this.appState()) === APP_STATE.foreground, { timeout: windowMs, interval: 250 })
      .then(() => true, () => false);
    if (cameBack) {
      throw new Error(`${context}: the app came back to the foreground on its own within ${windowMs} ms`);
    }
  }

  /** None of `packages` is in front (e.g. Play billing or a download UI after a paywall action). */
  static async expectNoForeignApp(packages: string[], context: string): Promise<void> {
    const current = await this.currentPackage();
    if (packages.includes(current)) {
      throw new Error(`${context}: "${current}" opened in front of the app`);
    }
    if (current && current !== this.appId) {
      throw new Error(`${context}: the app is not in front, the current package is "${current}"`);
    }
  }

  /* ---------------- orientation ---------------- */

  static async orientation(): Promise<Orientation> {
    return (await driver.getOrientation()) as Orientation;
  }

  /** Rotates the screen and waits until the device reports the new orientation. */
  static async setOrientation(orientation: Orientation): Promise<void> {
    if ((await this.orientation()) === orientation) return;
    await driver.setOrientation(orientation);
    await browser.waitUntil(async () => (await this.orientation()) === orientation, {
      timeout: 5000,
      interval: 200,
      timeoutMsg: `The screen did not rotate to ${orientation}`,
    });
  }

  /* ---------------- network ---------------- */

  /**
   * Airplane mode through `cmd connectivity` (Android 11+, no root). Waits until the setting is applied, so the
   * next step really runs with the network off or on.
   */
  static async setAirplaneMode(enabled: boolean): Promise<void> {
    const result = await adb(['shell', 'cmd', 'connectivity', 'airplane-mode', enabled ? 'enable' : 'disable']);
    if (result.code !== 0) {
      throw new Error(`Could not ${enabled ? 'enable' : 'disable'} airplane mode: ${result.stderr.trim()}`);
    }
    const wanted = enabled ? '1' : '0';
    await browser.waitUntil(
      async () => (await adb(['shell', 'settings', 'get', 'global', 'airplane_mode_on'])).stdout.trim() === wanted,
      { timeout: 10000, interval: 250, timeoutMsg: `Airplane mode did not turn ${enabled ? 'on' : 'off'}` }
    );
  }

  /** Runs `steps` in airplane mode; the network is back on afterwards, also when a step fails. */
  static async offline<T>(steps: () => Promise<T>): Promise<T> {
    await this.setAirplaneMode(true);
    try {
      return await steps();
    } finally {
      await this.setAirplaneMode(false);
    }
  }
}

export default AppHelper;
