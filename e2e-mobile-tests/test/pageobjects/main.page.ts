import type { ChainablePromiseElement } from 'webdriverio';
import { appData } from '../data/app-data';
import mainLocators, { downloadCandidates } from '../locators/main-locators';
import BasePage from './base.page';

export interface DownloadHit {
  selector: (typeof downloadCandidates)[number];
  element: ChainablePromiseElement;
  label: string;
}

export class MainPage extends BasePage {
  protected selectors = mainLocators;

  async downloadIsVisible(): Promise<boolean> {
    for (const name of downloadCandidates) {
      const shown = await this.raw(name).isDisplayed().catch(() => false);
      if (shown) return true;
    }
    return false;
  }

  async findDownload(timeout = 20000): Promise<DownloadHit> {
    let selector: DownloadHit['selector'] | '' = '';
    await browser.waitUntil(
      async () => {
        for (const name of downloadCandidates) {
          const shown = await this.raw(name).isDisplayed().catch(() => false);
          if (shown) {
            selector = name;
            return true;
          }
        }
        return false;
      },
      {
        timeout,
        interval: 300,
        timeoutMsg: 'Download control was not shown on the main screen',
      },
    );
    if (!selector) {
      throw new Error('Download control disappeared before it could be read');
    }
    const element = this.raw(selector);
    const text = (await element.getText().catch(() => '')) ?? '';
    const description = (await element.getAttribute('content-desc').catch(() => '')) ?? '';
    return { selector, element, label: `${text} ${description}`.trim() };
  }

  async tapDownload(): Promise<void> {
    const hit = await this.findDownload();
    if (!appData.downloadPattern.test(hit.label)) {
      throw new Error(`Refusing to tap a control whose text is not Download: "${hit.label}" (${hit.selector})`);
    }
    await hit.element.click();
  }
}

export default MainPage;
