import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { suggestLocators } from '../ai/analysis';
import { summarizeFailure } from '../ai/summarize-failure';
import { appData } from '../data/app-data';
import { adb } from './adb';

function safeName(title: string): string {
  const cleaned = title.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return cleaned.slice(0, 80) || 'test';
}

export class Diagnostics {
  static async capture(title: string, errorMessage: string): Promise<string> {
    const directory = path.resolve(process.cwd(), 'artifacts', safeName(title));
    await fs.mkdir(directory, { recursive: true });

    try {
      await browser.saveScreenshot(path.join(directory, 'screenshot.png'));
    } catch (error) {
      await fs.writeFile(path.join(directory, 'screenshot-error.txt'), String(error));
    }

    let logcat = '';
    try {
      const result = await adb(['logcat', '-d', '-t', '800']);
      logcat = `${result.stdout}\n${result.stderr}`;
    } catch (error) {
      logcat = `adb logcat failed: ${String(error)}`;
    }

    let pageSource = '';
    try {
      pageSource = await browser.getPageSource();
    } catch (error) {
      pageSource = `page source failed: ${String(error)}`;
    }

    await fs.writeFile(path.join(directory, 'logcat.txt'), logcat);
    await fs.writeFile(path.join(directory, 'page-source.xml'), pageSource);

    const summary = await summarizeFailure({
      title,
      errorMessage,
      logcat,
      pageSource,
      packageName: process.env.APP_PACKAGE || appData.package,
    });
    await fs.writeFile(path.join(directory, 'summary.md'), summary);
    await fs.writeFile(
      path.join(directory, 'suggested-locators.json'),
      JSON.stringify(suggestLocators(pageSource), null, 2),
    );
    return directory;
  }
}
