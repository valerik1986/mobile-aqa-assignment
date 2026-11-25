import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Options } from '@wdio/types';

/* ===============================================
   ENVIRONMENT SETTINGS
================================================= */
// Defaults = the local Pixel 9 Pro emulator session; CI overrides them through env (see .env.example).
const APP_PACKAGE = process.env.APP_PACKAGE || 'com.zipo.interviewproject';

/**
 * Absolute APK path (ANDROID_APP, else the committed apps/android/app-debug.apk), or '' to use the build already
 * on the device. With noReset Appium installs the APK only when the package is missing or older, so a local
 * run keeps the installed app and a clean emulator (CI) gets it installed.
 */
function androidAppPath(): string {
  const appPath = path.resolve(process.cwd(), process.env.ANDROID_APP || './apps/android/app-debug.apk');
  if (fs.existsSync(appPath)) return appPath;
  console.warn(`⚠️ ANDROID_APP is set but missing (${appPath}); using the installed package`);
  return '';
}

function androidCapabilities(): WebdriverIO.Capabilities {
  const caps: WebdriverIO.Capabilities = {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.EMULATOR_DEVICE_NAME || 'Pixel 9 Pro',
    'appium:udid': process.env.ANDROID_UDID || 'emulator-5554',
    'appium:appPackage': APP_PACKAGE,
    'appium:appActivity': process.env.APP_ACTIVITY || `${APP_PACKAGE}.SplashActivity`,
    // The splash hands over to MainActivity; either is a started app
    'appium:appWaitActivity': `${APP_PACKAGE}.*`,
    'appium:noReset': true,
    'appium:autoGrantPermissions': true,
    'appium:newCommandTimeout': 600,
    'appium:adbExecTimeout': 120000,
    'appium:uiautomator2ServerInstallTimeout': 120000,
    // Animations off: waits are on elements, and a transition must not be half-way when a check reads the screen
    'appium:disableWindowAnimation': true,
  };
  // Empty EMULATOR_VERSION (CI) = do not pin; Appium then accepts any Android version of the udid
  const version = process.env.EMULATOR_VERSION ?? '16';
  if (version) caps['appium:platformVersion'] = version;
  const app = androidAppPath();
  if (app) caps['appium:app'] = app;
  return caps;
}

/* ===============================================
   SPECS
================================================= */
const SPLASH_SPECS = ['./test/specs/splash.test.ts'];
const MAIN_SPECS = ['./test/specs/main.test.ts'];
const PAYWALL_SPECS = ['./test/specs/paywall.test.ts'];
const OFFLINE_SPECS = ['./test/specs/offline.test.ts'];
// Left out of the default run on purpose: known bugs fail until fixed (a red build must mean a NEW problem),
// and the self-check crashes the app on purpose. Run them with --suite knownBugs / selfcheck.
const KNOWN_BUGS_SPECS = ['./test/specs/known-bugs.test.ts'];
const SELFCHECK_SPECS = ['./test/specs/selfcheck.test.ts'];

/* ===============================================
   WDIO CONFIG
================================================= */
export const config: Options.Testrunner & { capabilities: WebdriverIO.Capabilities[] } = {
  runner: 'local',
  tsConfigPath: './tsconfig.json',
  hostname: '127.0.0.1',
  port: 4723,
  path: '/',

  // Full run (npm run test:android): the three screens in user order, then offline; one module: --suite <name>
  specs: [...SPLASH_SPECS, ...MAIN_SPECS, ...PAYWALL_SPECS, ...OFFLINE_SPECS],

  suites: {
    splash: SPLASH_SPECS,
    main: MAIN_SPECS,
    paywall: PAYWALL_SPECS,
    offline: OFFLINE_SPECS,
    knownBugs: KNOWN_BUGS_SPECS,
    selfcheck: SELFCHECK_SPECS,
  },

  maxInstances: 1,
  capabilities: [androidCapabilities()],

  /* ---------------- Settings ---------------- */
  logLevel: 'warn',
  bail: 0,
  waitforTimeout: 15000,
  connectionRetryTimeout: 180000,
  connectionRetryCount: 2,

  // WDIO starts Appium from local node_modules (appium + uiautomator2 driver).
  // Stop any manual `appium` on :4723 before the run, or the service will fail to bind.
  services: [
    [
      'appium',
      {
        args: { address: '127.0.0.1', port: 4723, relaxedSecurity: true },
        // appium.log for CI uploads; outside reports/ so the cleanup in onPrepare cannot race with it
        logPath: './logs',
      },
    ],
  ],

  framework: 'mocha',
  reporters: [
    'spec',
    ['junit', { outputDir: './reports/junit', outputFileFormat: (options) => `results-${options.cid}.xml` }],
  ],
  mochaOpts: {
    ui: 'bdd',
    timeout: 180000,
  },

  /* ---------------- Hooks ---------------- */
  onPrepare() {
    // Artifacts and the report belong to one run: stale folders would be linked from the new report
    for (const dir of ['artifacts', 'reports']) fs.rmSync(path.resolve(dir), { recursive: true, force: true });
    console.log(`\n🚀 ${APP_PACKAGE} on ${process.env.ANDROID_UDID || 'emulator-5554'}`);
  },

  /** Once per worker, after the session is ready: start from portrait and with the network on. */
  async before() {
    const { AppHelper } = await import('./test/helpers/app-helper');
    await AppHelper.setOrientation('PORTRAIT').catch(() => undefined);
    await AppHelper.setAirplaneMode(false).catch(() => undefined);
  },

  /** A new crash / ANR watch window per test: logcat is cleared, so the saved logcat belongs to this test. */
  async beforeTest(test) {
    const { CrashWatcher } = await import('./test/helpers/crash-watcher');
    await CrashWatcher.mark(test.title);
    console.log(`🔍 ${test.title}`);
  },

  async afterTest(test, _context, result) {
    if (result.passed) return;
    try {
      const { captureFailureArtifacts } = await import('./test/helpers/failure-artifacts');
      await captureFailureArtifacts(test.title, result.error?.message);
    } catch (error) {
      console.warn(`⚠️ Failed to capture failure artifacts: ${error instanceof Error ? error.message : error}`);
    }
  },

  onComplete(exitCode) {
    console.log(`\n🏁 E2E completed, exit code ${exitCode}. Report: reports/index.html`);
  },
};
