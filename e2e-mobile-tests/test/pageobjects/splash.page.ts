import BasePage from './base.page';
import splashLocators from '../locators/splash-locators';
import { splashData } from '../data/app-data';

export class SplashPage extends BasePage {
  protected selectors = splashLocators;

  /** A slow wait here already sees Main: the splash is only on screen right after a cold start. */
  async expectShown(context = 'right after a cold start'): Promise<this> {
    await this.waitForDisplayed('appName', 5000, `${context}: the splash must be shown`);
    return this;
  }

  async verifyContent(): Promise<this> {
    await this.expectExactText('appName', splashData.appName, 'Splash app name');
    await this.expectDisplayed('progress', true, 'the splash spinner');
    return this;
  }

  async expectGone(context: string, timeout = splashData.budgetMs): Promise<this> {
    await this.expectDisplayed('appName', false, `${context}: the splash must go away`, timeout);
    return this;
  }

  async isShown(): Promise<boolean> {
    return this.isDisplayed('appName');
  }

  async expectNotShownWithin(windowMs: number, context: string): Promise<this> {
    await this.expectStaysHidden('appName', windowMs, `${context}: the splash must not be shown`);
    return this;
  }
}

export default SplashPage;
