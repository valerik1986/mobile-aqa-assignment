import BasePage from './base.page';
import splashLocators from '../locators/splash-locators';
import { splashData } from '../data/app-data';

/**
 * Splash (SplashActivity): app name and a spinner for about 3 s, then MainActivity. Cases: TC-SPL-*.
 * The splash is caught right after a cold start, so its waits are short: a slow wait here would see Main.
 */
export class SplashPage extends BasePage {
  protected selectors = splashLocators;

  async expectShown(context = 'right after a cold start'): Promise<this> {
    await this.waitForDisplayed('appName', 5000, `${context}: the splash must be shown`);
    return this;
  }

  /** TC-SPL-001: "Interview Project" and the spinner. */
  async verifyContent(): Promise<this> {
    await this.expectExactText('appName', splashData.appName, 'Splash app name');
    await this.expectDisplayed('progress', true, 'the splash spinner');
    return this;
  }

  /** The splash has gone (waits for it to disappear). */
  async expectGone(context: string, timeout = splashData.budgetMs): Promise<this> {
    await this.expectDisplayed('appName', false, `${context}: the splash must go away`, timeout);
    return this;
  }

  async isShown(): Promise<boolean> {
    return this.isDisplayed('appName');
  }

  /** The splash does not appear for `windowMs` (a warm resume must go straight to Main). */
  async expectNotShownWithin(windowMs: number, context: string): Promise<this> {
    await this.expectStaysHidden('appName', windowMs, `${context}: the splash must not be shown`);
    return this;
  }
}

export default SplashPage;
