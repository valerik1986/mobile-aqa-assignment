import { $, $$, browser } from '@wdio/globals';
import BasePage, { throwIfMismatches } from './base.page';
import mainLocators, { rowDownloadLocator, rowTitleLocator } from '../locators/main-locators';
import { mainData } from '../data/app-data';

export class MainPage extends BasePage {
  protected selectors = mainLocators;

  async expectOpened(timeout = 15000, context = 'Main'): Promise<this> {
    await this.waitForDisplayed('list', timeout, context);
    await this.waitForDisplayed('anyDownloadButton', 5000, context);
    return this;
  }

  async isOpened(): Promise<boolean> {
    return this.isDisplayed('anyDownloadButton');
  }

  async expectNotOpenedWithin(windowMs: number, context: string): Promise<this> {
    await this.expectStaysHidden('list', windowMs, `${context}: Main must not open`);
    return this;
  }

  async verifyTitle(): Promise<this> {
    await this.expectExactText('title', mainData.title, 'Main action bar title');
    return this;
  }

  async rowTitles(maxSwipes = 6): Promise<string[]> {
    const seen: string[] = [];
    for (let swipe = 0; swipe <= maxSwipes; swipe++) {
      const before = seen.length;
      for (const el of await $$(this.resolveSelector('anyRowTitle'))) {
        const text = await el.getText().catch(() => '');
        if (text && !seen.includes(text)) seen.push(text);
      }
      if (swipe > 0 && seen.length === before) break;
      if (swipe < maxSwipes) await this.scrollContent('up');
    }
    await this.scrollToTop();
    return seen;
  }

  async verifyRows(expected: string[] = mainData.rows): Promise<this> {
    const titles = await this.rowTitles();
    const mismatches: string[] = [];
    if (titles.join('|') !== expected.join('|')) {
      mismatches.push(`rows: expected ${expected.length} [${expected.join(', ')}], actual ${titles.length} [${titles.join(', ')}]`);
    }
    for (const row of expected) {
      const button = await this.scrollUntilDisplayed(rowDownloadLocator(row)).catch(() => null);
      if (!button) {
        mismatches.push(`${row}: no DOWNLOAD button`);
        continue;
      }
      const label = await button.getText();
      if (label !== mainData.download) mismatches.push(`${row}: button label "${label}", expected "${mainData.download}"`);
      if (!(await button.isEnabled())) mismatches.push(`${row}: DOWNLOAD is disabled`);
    }
    await this.scrollToTop();
    throwIfMismatches('Main list mismatch', mismatches);
    return this;
  }

  async tapDownload(row = mainData.rows[0]!): Promise<this> {
    const button = await this.scrollUntilDisplayed(rowDownloadLocator(row));
    await button.click();
    return this;
  }

  async doubleTapDownload(gapMs: number, row = mainData.rows[0]!): Promise<this> {
    await this.scrollUntilDisplayed(rowDownloadLocator(row));
    const { x, y } = await this.centerOf(rowDownloadLocator(row));
    await this.doubleTapAt(x, y, gapMs);
    return this;
  }

  async scrollToTop(): Promise<this> {
    const first = $(rowTitleLocator(mainData.rows[0]!));
    for (let swipe = 0; swipe < 6; swipe++) {
      if (await first.isDisplayed().catch(() => false)) return this;
      await this.scrollContent('down');
    }
    return this;
  }

  async windowSize(): Promise<{ width: number; height: number }> {
    return (await browser.getWindowSize()) as { width: number; height: number };
  }
}

export default MainPage;
