import { $, $$, browser } from '@wdio/globals';
import BasePage, { throwIfMismatches } from './base.page';
import mainLocators, { rowDownloadLocator, rowTitleLocator } from '../locators/main-locators';
import { mainData } from '../data/app-data';

/**
 * Main (MainActivity): action bar title and a list of rows "Earth N", each with a DOWNLOAD button that opens
 * the paywall. Cases: TC-MAIN-*. The list fits a Pixel 9 Pro in portrait; on smaller screens and in landscape
 * it scrolls, so row lookups scroll to the row first.
 */
export class MainPage extends BasePage {
  protected selectors = mainLocators;

  /** Main is in front: the list and at least one DOWNLOAD are shown. */
  async expectOpened(timeout = 15000, context = 'Main'): Promise<this> {
    await this.waitForDisplayed('list', timeout, context);
    await this.waitForDisplayed('anyDownloadButton', 5000, context);
    return this;
  }

  async isOpened(): Promise<boolean> {
    return this.isDisplayed('anyDownloadButton');
  }

  /** The list is not on screen for the whole `windowMs` (e.g. after Back on the splash). */
  async expectNotOpenedWithin(windowMs: number, context: string): Promise<this> {
    await this.expectStaysHidden('list', windowMs, `${context}: Main must not open`);
    return this;
  }

  /** TC-MAIN-001: the action bar title. */
  async verifyTitle(): Promise<this> {
    await this.expectExactText('title', mainData.title, 'Main action bar title');
    return this;
  }

  /**
   * Row titles in screen order over the whole list: reads what is on screen, scrolls, and stops when a scroll
   * brings no new row. Ends at the top of the list.
   */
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

  /**
   * TC-MAIN-001: rows in order equal `expected`, and every row has an enabled DOWNLOAD button with its label.
   * All mismatches in one error.
   */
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

  /** Taps DOWNLOAD of the row `row` (scrolls to it first). */
  async tapDownload(row = mainData.rows[0]!): Promise<this> {
    const button = await this.scrollUntilDisplayed(rowDownloadLocator(row));
    await button.click();
    return this;
  }

  /** Two taps on DOWNLOAD of `row`, `gapMs` apart, in one gesture (BUG-002). */
  async doubleTapDownload(gapMs: number, row = mainData.rows[0]!): Promise<this> {
    await this.scrollUntilDisplayed(rowDownloadLocator(row));
    const { x, y } = await this.centerOf(rowDownloadLocator(row));
    await this.doubleTapAt(x, y, gapMs);
    return this;
  }

  /** Scrolls back until the first row is on screen (no-op when the list does not scroll). */
  async scrollToTop(): Promise<this> {
    const first = $(rowTitleLocator(mainData.rows[0]!));
    for (let swipe = 0; swipe < 6; swipe++) {
      if (await first.isDisplayed().catch(() => false)) return this;
      await this.scrollContent('down');
    }
    return this;
  }

  /** Screen size, for gestures relative to the window. */
  async windowSize(): Promise<{ width: number; height: number }> {
    return (await browser.getWindowSize()) as { width: number; height: number };
  }
}

export default MainPage;
