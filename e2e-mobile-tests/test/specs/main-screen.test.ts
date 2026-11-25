import { appData } from '../data/app-data';
import { AppHelper } from '../helpers/app-helper';
import { CrashWatcher, watchProcess } from '../helpers/crash-watcher';
import { Pages } from '../helpers/page-factory';

describe('Main screen', () => {
  beforeEach(async () => {
    await CrashWatcher.mark();
    await AppHelper.coldStart();
    await Pages.splash().assertSplashDoesNotStick();
  });

  watchProcess();

  it('[UC-MAIN][TC-01] Download is displayed and enabled', async () => {
    const hit = await Pages.main().findDownload();
    await expect(hit.element).toBeDisplayed();
    await expect(hit.element).toBeEnabled();
    if (!appData.downloadPattern.test(hit.label)) {
      throw new Error(`Main control text is not Download: "${hit.label}"`);
    }
  });
});
