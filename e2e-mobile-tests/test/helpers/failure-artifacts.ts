import * as fs from 'node:fs';
import * as path from 'node:path';
import { browser, driver } from '@wdio/globals';
import { suggestLocators, classify } from '../ai/analysis';
import { summarizeFailure } from '../ai/summarize-failure';
import { CrashWatcher } from './crash-watcher';
import { safeName } from './artifact-names';

export const ARTIFACTS_DIR = path.resolve(process.cwd(), 'artifacts');

function writeError(folder: string, name: string, error: unknown): void {
  fs.writeFileSync(path.join(folder, name), error instanceof Error ? error.message : String(error), 'utf8');
}

async function optional<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch {
    return fallback;
  }
}

/**
 * Failed test (or a crash / ANR): everything needed to read the failure without re-running it, in
 * artifacts/<test title>/:
 * - screen.png        what was on screen;
 * - logcat.txt        the device log of this test only (cleared at its start);
 * - page-source.xml   the UI hierarchy;
 * - meta.txt          error, package, activity, orientation, device;
 * - summary.md        failure class, likely owner, next step (local rules; plus a model note with AI_API_KEY);
 * - suggested-locators.json  ranked candidates from the hierarchy, for locator failures.
 * Each part is saved on its own: a missing screenshot does not lose the logcat.
 */
export async function captureFailureArtifacts(testTitle: string, errorMessage = ''): Promise<string> {
  const folder = path.join(ARTIFACTS_DIR, safeName(testTitle));
  fs.mkdirSync(folder, { recursive: true });

  try {
    await browser.saveScreenshot(path.join(folder, 'screen.png'));
  } catch (error) {
    writeError(folder, 'screenshot-error.txt', error);
  }

  const logcat = await optional(() => CrashWatcher.logSinceMark(), '');
  fs.writeFileSync(path.join(folder, 'logcat.txt'), logcat || '(logcat unavailable: is adb on PATH?)', 'utf8');

  const pageSource = await optional(() => browser.getPageSource(), '');
  fs.writeFileSync(path.join(folder, 'page-source.xml'), pageSource || '(page source unavailable)', 'utf8');

  const packageName = CrashWatcher.packageName;
  const caps = browser.capabilities as Record<string, unknown>;
  const meta = [
    `title: ${testTitle}`,
    `time: ${new Date().toISOString()}`,
    `class: ${classify({ errorMessage, logcat, packageName })}`,
    `error: ${errorMessage || '(none)'}`,
    `package: ${await optional(() => driver.getCurrentPackage(), '?')}`,
    `activity: ${await optional(() => driver.getCurrentActivity(), '?')}`,
    `orientation: ${await optional(() => driver.getOrientation(), '?')}`,
    // The session returns capabilities without the appium: prefix
    `device: ${String(caps.deviceName ?? caps['appium:deviceName'] ?? '?')}, Android ${String(caps.platformVersion ?? caps['appium:platformVersion'] ?? '?')}`,
  ].join('\n');
  fs.writeFileSync(path.join(folder, 'meta.txt'), meta, 'utf8');

  const summary = await summarizeFailure({ title: testTitle, errorMessage, logcat, pageSource, packageName });
  fs.writeFileSync(path.join(folder, 'summary.md'), summary, 'utf8');
  fs.writeFileSync(path.join(folder, 'suggested-locators.json'), JSON.stringify(suggestLocators(pageSource), null, 2));

  console.log(`\n📸 Failure artifacts → ${folder}`);
  console.log('   screen.png | logcat.txt | page-source.xml | meta.txt | summary.md\n');
  return folder;
}
