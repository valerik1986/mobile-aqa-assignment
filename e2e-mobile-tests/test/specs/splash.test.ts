import { AppHelper } from '../helpers/app-helper';
import { CrashWatcher, watchProcess } from '../helpers/crash-watcher';
import { Pages } from '../helpers/page-factory';

describe('Splash', () => {
  beforeEach(async () => {
    await CrashWatcher.mark();
    await AppHelper.coldStart();
  });

  watchProcess();

  it('[UC-SPLASH][TC-01] Cold start leaves the splash and shows Download', async () => {
    await Pages.splash().assertSplashDoesNotStick();
    const hit = await Pages.main().findDownload();
    await expect(hit.element).toBeDisplayed();
  });

  it('[UC-SPLASH][TC-02] A second cold start still reaches Download', async () => {
    await Pages.splash().assertSplashDoesNotStick();
    await CrashWatcher.mark();
    await AppHelper.coldStart();
    await Pages.splash().assertSplashDoesNotStick();
    await Pages.main().findDownload();
  });
});
