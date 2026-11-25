import 'mocha';
import { it } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { splashData } from '../data/app-data';

describe('Offline', function () {
  this.timeout(120000);

  const { splashPage, mainPage, paywallPage } = Pages;

  afterEach(async () => {
    // AppHelper.offline() already restores the network; this covers a failure inside its own setup
    await AppHelper.setAirplaneMode(false).catch(() => undefined);
  });

  it('[UC-OFFLINE][TC-OFF-001] In airplane mode the app starts, reaches Main and opens the paywall', async () => {
    await AppHelper.offline(async () => {
      await AppHelper.coldStart();
      await splashPage.expectShown('offline cold start');
      await mainPage.expectOpened(splashData.budgetMs, 'offline');
      await mainPage.tapDownload();
      await paywallPage.expectOpened('offline');
      await paywallPage.verifyContent();
    });
  });
});
