import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Options } from '@wdio/types';
import { CrashWatcher } from './test/helpers/crash-watcher';
import { Diagnostics } from './test/helpers/diagnostics';

function androidCaps(): WebdriverIO.Capabilities {
  const caps: WebdriverIO.Capabilities = {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.EMULATOR_NAME || 'Pixel 9 Pro',
    'appium:udid': process.env.ANDROID_UDID || 'emulator-5554',
    'appium:platformVersion': process.env.EMULATOR_VERSION || '16',
    'appium:appPackage': process.env.APP_PACKAGE || 'com.zipo.interviewproject',
    'appium:appActivity': process.env.APP_ACTIVITY || 'com.zipo.interviewproject.SplashActivity',
    'appium:appWaitActivity': process.env.APP_WAIT_ACTIVITY || 'com.zipo.interviewproject.*',
    'appium:appWaitDuration': 30000,
    'appium:noReset': process.env.NO_RESET !== 'false',
    'appium:autoGrantPermissions': process.env.AUTO_GRANT_PERMISSIONS !== 'false',
    'appium:newCommandTimeout': 300,
    'appium:adbExecTimeout': 120000,
    'appium:disableWindowAnimation': true,
  };

  if (process.env.ANDROID_APP) {
    const appPath = path.resolve(process.cwd(), process.env.ANDROID_APP);
    if (fs.existsSync(appPath)) {
      caps['appium:app'] = appPath;
    } else {
      console.warn(`ANDROID_APP is set but missing, using the installed package: ${appPath}`);
    }
  }

  return caps;
}

export const config: Options.Testrunner & { capabilities: WebdriverIO.Capabilities[] } = {
  runner: 'local',
  tsConfigPath: './tsconfig.json',
  port: 4723,
  specs: [
    './test/specs/splash.test.ts',
    './test/specs/main-screen.test.ts',
    './test/specs/paywall.test.ts',
  ],
  suites: {
    splash: ['./test/specs/splash.test.ts'],
    mainScreen: ['./test/specs/main-screen.test.ts'],
    paywall: ['./test/specs/paywall.test.ts'],
    offline: ['./test/specs/offline.test.ts'],
  },
  maxInstances: 1,
  capabilities: [androidCaps()],
  logLevel: 'info',
  bail: 0,
  waitforTimeout: 20000,
  connectionRetryTimeout: 180000,
  connectionRetryCount: 2,
  services: [
    [
      'appium',
      {
        args: {
          address: '127.0.0.1',
          port: 4723,
        },
      },
    ],
  ],
  framework: 'mocha',
  reporters: [
    'spec',
    [
      'junit',
      {
        outputDir: './reports/junit',
        outputFileFormat: () => 'results.xml',
      },
    ],
  ],
  mochaOpts: {
    ui: 'bdd',
    timeout: 120000,
  },

  async afterTest(test, context, result) {
    void context;
    const crash = await CrashWatcher.inspect().catch(() => null);
    if (!result.passed || crash) {
      await Diagnostics.capture(test.title, result.error?.message ?? crash?.message ?? 'failed');
    }
    if (crash && result.passed) {
      throw new Error(crash.message);
    }
  },
};
