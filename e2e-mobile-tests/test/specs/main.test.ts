import 'mocha';
import { it } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { mainData, splashData } from '../data/app-data';

describe('Main', function () {
  this.timeout(180000);

  const { mainPage, paywallPage } = Pages;

  beforeEach(async () => {
    await AppHelper.coldStart();
    await mainPage.expectOpened(splashData.budgetMs);
  });

  it(`[UC-MAIN][TC-MAIN-001] Main shows the title and ${mainData.rows.length} rows in order, each with an enabled DOWNLOAD`, async () => {
    await mainPage.verifyTitle();
    await mainPage.verifyRows();
  });

  it('[UC-MAIN][TC-MAIN-002] DOWNLOAD of every row opens the paywall', async () => {
    for (const row of mainData.rows) {
      await mainPage.tapDownload(row);
      await paywallPage.expectOpened(`DOWNLOAD of "${row}"`);
      await paywallPage.tapNotNow();
      await paywallPage.expectClosed(`NOT NOW after "${row}"`);
    }
  });

  it('[UC-MAIN][TC-MAIN-003] System Back on Main closes the app', async () => {
    await mainPage.pressBack();
    await AppHelper.expectLeftForeground('Back on Main');
  });
});
