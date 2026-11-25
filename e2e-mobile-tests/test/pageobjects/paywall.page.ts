import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { isBillingSurface, looksLikeCompletedPurchase } from '../ai/analysis';
import { appData } from '../data/app-data';
import { mobile } from '../helpers/mobile';
import { visibleTexts } from '../helpers/screen-text';
import BasePage from './base.page';
import MainPage from './main.page';

export interface PaywallSnapshot {
  texts: string[];
  packageName: string;
  activity: string;
}

export class PaywallPage extends BasePage {
  protected selectors = {};

  async openFromDownload(): Promise<PaywallSnapshot> {
    const previousTexts = await visibleTexts();
    await new MainPage().tapDownload();
    let snapshot: PaywallSnapshot = { texts: [], packageName: '', activity: '' };
    await browser.waitUntil(
      async () => {
        snapshot = {
          texts: await visibleTexts(),
          packageName: await mobile().getCurrentPackage().catch(() => ''),
          activity: await mobile().getCurrentActivity().catch(() => ''),
        };
        return isBillingSurface({
          packageName: snapshot.packageName,
          texts: snapshot.texts,
          previousTexts,
          billingPattern: appData.billingPattern,
        });
      },
      {
        timeout: 25000,
        interval: 400,
        timeoutMsg: 'Tapping Download did not open a paywall or Play billing surface',
      },
    );
    await this.remember(snapshot);
    return snapshot;
  }

  async remember(snapshot: PaywallSnapshot): Promise<void> {
    const directory = path.resolve(process.cwd(), 'artifacts');
    await fs.mkdir(directory, { recursive: true });
    await fs.writeFile(path.join(directory, 'paywall-last.json'), JSON.stringify(snapshot, null, 2));
  }

  assertReadableAndUnpaid(snapshot: PaywallSnapshot): void {
    if (snapshot.texts.length === 0) {
      throw new Error('Billing surface has no readable text');
    }
    if (looksLikeCompletedPurchase(snapshot.texts, appData.purchaseSuccessPattern)) {
      throw new Error(`Purchase completed during a read-only check: ${snapshot.texts.join(' | ')}`);
    }
  }

  async backToDownload(): Promise<void> {
    const main = new MainPage();
    await mobile().back();
    if (!(await main.downloadIsVisible())) {
      await mobile().back();
    }
    await main.findDownload(10000);
  }
}

export default PaywallPage;
