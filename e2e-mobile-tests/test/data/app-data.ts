/**
 * Texts and numbers of com.zipo.interviewproject 1.0 (versionCode 1). Texts come from the string resources of
 * app-debug.apk (`aapt2 dump resources`) and were checked on the emulator on 2026-11-25 (Pixel 9 Pro, Android 16).
 * Buttons render their label in capitals (textAllCaps), so the screen texts are upper case.
 */
export const appData = {
  package: 'com.zipo.interviewproject',
  splashActivity: '.SplashActivity',
  mainActivity: '.MainActivity',
};

export const splashData = {
  appName: 'Interview Project',
  /**
   * How long a test waits for Main after a cold start. Generous: it includes Appium round trips and a slow CI
   * emulator; it is a timeout, not the performance check (that is launchToMainBudgetMs).
   */
  budgetMs: Number(process.env.E2E_SPLASH_BUDGET_MS || '20000'),
  /**
   * Performance budget, measured by the system (helpers/launch-timing.ts): launch intent → first frame of Main.
   * Measured on 2026-11-25: splash on screen ~2.8–3.3 s, launch → Main ~5.5 s on the local emulator.
   */
  launchToMainBudgetMs: Number(process.env.E2E_LAUNCH_BUDGET_MS || '8000'),
  /**
   * How long Main must stay away after Back on the splash: longer than the splash, so a delayed
   * startActivity would have fired by then.
   */
  noLateMainWindowMs: 6000,
};

export const mainData = {
  title: 'Interview Project',
  rows: Array.from({ length: 11 }, (_, index) => `Earth ${index + 1}`),
  download: 'DOWNLOAD',
};

export type PaywallAction = 'subscribe' | 'purchase' | 'restore';

export const paywallData = {
  title: 'Premium',
  message:
    'Test paywall only. Billing is disabled; buttons show a short message and do not start a download.',
  buttons: {
    subscribe: 'SUBSCRIBE',
    purchase: 'PURCHASE',
    restore: 'RESTORE PURCHASES',
    notNow: 'NOT NOW',
  },
  /** Toast of each no-op action (string/paywall_test_toast_*). NOT NOW has no toast. */
  toasts: {
    subscribe: 'Test paywall: subscribe (no-op)',
    purchase: 'Test paywall: purchase (no-op)',
    restore: 'Test paywall: restore (no-op)',
  } as Record<PaywallAction, string>,
  /** Packages that must not come to the front after a paywall action: a purchase sheet or a download. */
  forbiddenPackages: ['com.android.vending', 'com.google.android.gms', 'com.android.providers.downloads.ui'],
  /** Two taps on DOWNLOAD this far apart open two dialogs (BUG-002); at 150 ms the second tap hits the scrim. */
  doubleTapGapMs: 40,
};
