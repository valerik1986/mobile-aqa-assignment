import { mobile } from '../helpers/mobile';
import BasePage from './base.page';

export class SplashPage extends BasePage {
  protected selectors = {};

  async assertSplashDoesNotStick(): Promise<void> {
    await browser.waitUntil(
      async () => {
        const activity = await mobile().getCurrentActivity().catch(() => '');
        if (!activity) return false;
        return !activity.toLowerCase().includes('splash');
      },
      {
        timeout: 20000,
        interval: 250,
        timeoutMsg: 'SplashActivity was still in front after 20s',
      },
    );
  }
}

export default SplashPage;
