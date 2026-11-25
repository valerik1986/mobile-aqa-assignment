import 'mocha';
import { it } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { paywallData, splashData } from '../data/app-data';

/**
 * Reproductions of docs/bugs.md. Each test states the EXPECTED behaviour, so it fails while the bug is there
 * and turns green when it is fixed. Not part of the default run: `npm run test:android:bugs`.
 */
describe('Known bugs (fail until fixed)', function () {
  this.timeout(120000);

  const { mainPage, paywallPage } = Pages;

  beforeEach(async () => {
    await AppHelper.setOrientation('PORTRAIT');
    await AppHelper.coldStart();
    await mainPage.expectOpened(splashData.budgetMs);
  });

  afterEach(async () => {
    await AppHelper.setOrientation('PORTRAIT').catch(() => undefined);
  });

  it('[UC-PAYWALL][TC-BUG-001] The paywall stays open when the screen rotates', async () => {
    await mainPage.tapDownload();
    await paywallPage.expectOpened();
    await AppHelper.setOrientation('LANDSCAPE');
    await mainPage.expectOpened(5000, 'after rotation to landscape');
    await paywallPage.expectOpened('after rotation to landscape', 3000);
  });

  it(`[UC-PAYWALL][TC-BUG-002] A double tap on DOWNLOAD (${paywallData.doubleTapGapMs} ms) opens one paywall: one NOT NOW closes it`, async () => {
    await mainPage.doubleTapDownload(paywallData.doubleTapGapMs);
    await paywallPage.expectOpened('after a double tap');
    await paywallPage.tapNotNow();
    await paywallPage.expectClosed('after one NOT NOW (a second dialog was under the first)');
  });
});
