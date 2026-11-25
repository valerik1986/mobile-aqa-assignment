import 'mocha';
import { it } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { mainData, paywallData, splashData, type PaywallAction } from '../data/app-data';

describe('Paywall', function () {
  this.timeout(120000);

  const { mainPage, paywallPage } = Pages;

  beforeEach(async () => {
    await AppHelper.coldStart();
    await mainPage.expectOpened(splashData.budgetMs);
    await mainPage.tapDownload();
    await paywallPage.expectOpened();
  });

  it('[UC-PAYWALL][TC-PAY-001] The paywall shows "Premium", the billing note and four enabled actions', async () => {
    await paywallPage.verifyContent();
  });

  const actions: Array<[PaywallAction, string]> = [
    ['subscribe', 'TC-PAY-002'],
    ['purchase', 'TC-PAY-003'],
    ['restore', 'TC-PAY-004'],
  ];
  for (const [action, id] of actions) {
    const label = paywallData.buttons[action];
    const toast = paywallData.toasts[action];
    it(`[UC-PAYWALL][${id}] ${label} shows "${toast}" and closes the paywall without a purchase`, async () => {
      await paywallPage.tapAction(action);
      await paywallPage.expectToast(toast, `after ${label}`);
      await paywallPage.expectClosed(`after ${label}`);
      await mainPage.expectOpened(5000, `after ${label}`);
      await AppHelper.expectNoForeignApp(paywallData.forbiddenPackages, `after ${label}`);
    });
  }

  it('[UC-PAYWALL][TC-PAY-005] NOT NOW closes the paywall without a toast', async () => {
    await paywallPage.tapNotNow();
    await paywallPage.expectClosed('after NOT NOW');
    await paywallPage.expectNoToast('after NOT NOW');
    await mainPage.expectOpened(5000, 'after NOT NOW');
  });

  it('[UC-PAYWALL][TC-PAY-006] System Back closes the paywall and keeps Main open', async () => {
    await paywallPage.pressBack();
    await paywallPage.expectClosed('after system Back');
    await mainPage.expectOpened(5000, 'after system Back on the paywall');
  });

  it('[UC-PAYWALL][TC-PAY-007] A tap outside the dialog closes the paywall', async () => {
    await paywallPage.tapOutside();
    await paywallPage.expectClosed('after a tap outside');
    await mainPage.expectOpened(5000, 'after a tap outside');
  });

  it('[UC-PAYWALL][TC-PAY-008] After an action the paywall opens again, from another row, with the same content', async () => {
    const lastRow = mainData.rows[mainData.rows.length - 1]!;
    await paywallPage.tapAction('restore');
    await paywallPage.expectClosed('after RESTORE PURCHASES');
    await paywallPage.waitForToastGone();
    await mainPage.tapDownload(lastRow);
    await paywallPage.expectOpened(`DOWNLOAD of "${lastRow}" after RESTORE PURCHASES`);
    await paywallPage.verifyContent();
  });
});
