import { AppHelper } from '../helpers/app-helper';
import { CrashWatcher, watchProcess } from '../helpers/crash-watcher';
import { Pages } from '../helpers/page-factory';

describe('Paywall', () => {
  beforeEach(async () => {
    await CrashWatcher.mark();
    await AppHelper.coldStart();
    await Pages.splash().assertSplashDoesNotStick();
  });

  watchProcess();

  it('[UC-PAYWALL][TC-01] Download opens a billing surface without completing a purchase', async () => {
    const snapshot = await Pages.paywall().openFromDownload();
    Pages.paywall().assertReadableAndUnpaid(snapshot);
  });

  it('[UC-PAYWALL][TC-02] Back from the billing surface returns to Download', async () => {
    await Pages.paywall().openFromDownload();
    await Pages.paywall().backToDownload();
    const hit = await Pages.main().findDownload();
    await expect(hit.element).toBeDisplayed();
  });
});
