import type { ChainablePromiseElement } from 'webdriverio';

export interface PlatformLocator {
  android: string;
  ios: string;
}

export type Locator = string | PlatformLocator;
export type Locators = Record<string, Locator>;

const WAIT_INTERVAL = 300;

export default abstract class BasePage {
  protected abstract selectors: Locators;

  protected readonly isAndroid: boolean;

  private readonly selectorCache = new Map<string, string>();

  constructor() {
    const platform = (process.env.PLATFORM || 'Android').toLowerCase();
    if (platform !== 'android' && platform !== 'ios') {
      throw new Error('PLATFORM must be Android or iOS');
    }
    this.isAndroid = platform === 'android';
    this.cacheSelectors();
  }

  private cacheSelectors(): void {
    for (const key of Object.keys(this.selectors)) {
      const resolved = this.resolvePlatformLocator(this.selectors[key] as Locator);
      if (resolved) this.selectorCache.set(key, resolved);
    }
  }

  private resolvePlatformLocator(locator: Locator): string {
    const raw = typeof locator === 'string' ? locator : this.isAndroid ? locator.android : locator.ios;
    if (!raw) return raw;
    if (
      raw.startsWith('android=') ||
      raw.startsWith('~') ||
      raw.startsWith('//') ||
      raw.startsWith('id=')
    ) {
      return raw;
    }
    if (this.isAndroid && /^[\w.]+:id\//.test(raw)) {
      return `android=new UiSelector().resourceId("${raw}")`;
    }
    return raw;
  }

  protected raw(name: string): ChainablePromiseElement {
    const selector = this.selectorCache.get(name);
    if (!selector) {
      throw new Error(`Selector "${name}" is not defined for this platform`);
    }
    return $(selector);
  }

  async waitForDisplayed(name: string, timeout = 20000): Promise<this> {
    await this.raw(name).waitForDisplayed({
      timeout,
      interval: WAIT_INTERVAL,
      timeoutMsg: `Element "${name}" was not shown after ${timeout}ms`,
    });
    return this;
  }
}
