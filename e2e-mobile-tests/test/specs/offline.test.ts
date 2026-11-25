import { appData } from '../data/app-data';
import { AppHelper, setAirplane } from '../helpers/app-helper';
import { CrashWatcher, watchProcess } from '../helpers/crash-watcher';
import { Pages } from '../helpers/page-factory';
import { visibleTexts } from '../helpers/screen-text';

describe('Offline launch', () => {
  beforeEach(async () => {
    await CrashWatcher.mark();
  });

  afterEach(async () => {
    await setAirplane(false).catch(() => undefined);
  });

  watchProcess();

  it('[UC-OFFLINE][TC-01] Launch with the network off does not crash', async () => {
    await setAirplane(true);
    try {
      await AppHelper.coldStart();
      const downloadVisible = await Pages.main().downloadIsVisible();
      const texts = await visibleTexts();
      const offlineCopy = appData.offlinePattern.test(texts.join('\n'));
      if (!downloadVisible && !offlineCopy) {
        throw new Error(
          `Offline launch showed neither Download nor an offline message. Texts: ${texts.slice(0, 12).join(' | ')}`,
        );
      }
    } finally {
      await setAirplane(false);
    }
  });
});
