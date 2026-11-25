import { $, browser } from '@wdio/globals';
import type { ChainablePromiseElement } from 'webdriverio';

type DeviceType = 'Android' | 'iOS';

export interface PlatformLocator {
  android: string;
  ios: string;
}

export type Locator = string | PlatformLocator;
export type Locators = Record<string, Locator>;

/** Throws one error listing every mismatch (checks that report all differences at once). */
export function throwIfMismatches(what: string, mismatches: string[]): void {
  if (mismatches.length) throw new Error(`${what}:\n  ${mismatches.join('\n  ')}`);
}

const DEFAULT_TIMEOUT_MS = Number(process.env.E2E_DEFAULT_TIMEOUT_MS || '5000');
const WAIT_INTERVAL_MS = 100;

/**
 * Shared page-object base (same shape as the team's other mobile suite): named locators per platform,
 * waits with readable errors, exact-text checks, gestures. Screenshots and logcat of a failed test are
 * saved by the afterTest hook (helpers/failure-artifacts.ts), not here.
 */
export default abstract class BasePage {
  protected abstract selectors: Locators;

  protected readonly DEFAULT_TIMEOUT = DEFAULT_TIMEOUT_MS;

  private readonly selectorCache: Map<string, string> = new Map();

  /* ==================== PLATFORM ==================== */
  /** Platform of the running session, read lazily: page objects are created before the session exists. */
  protected get platform(): DeviceType {
    if (browser.isIOS) return 'iOS';
    if (browser.isAndroid) return 'Android';
    const caps = browser.capabilities as Record<string, unknown>;
    throw new Error(`Unsupported session platform: "${String(caps.platformName ?? 'unknown')}"`);
  }

  protected get isAndroid(): boolean {
    return this.platform === 'Android';
  }

  /** Device name from session capabilities; diagnostics only. */
  protected get deviceName(): string {
    const caps = browser.capabilities as Record<string, unknown>;
    return String(caps['appium:deviceName'] ?? caps.deviceName ?? 'unknown');
  }

  /* ==================== SELECTORS ==================== */
  protected $(name: string): ChainablePromiseElement {
    return $(this.resolveSelector(name));
  }

  protected resolveSelector(name: string): string {
    const cached = this.selectorCache.get(name);
    if (cached) return cached;

    const locator = this.selectors[name];
    if (!locator) {
      throw new Error(
        `Selector not found!\n` +
          `  Key: "${name}"\n` +
          `  Page: ${this.constructor.name}\n` +
          `  Available keys: ${Object.keys(this.selectors).join(', ') || 'none'}`
      );
    }
    const resolved = typeof locator === 'string' ? locator : this.isAndroid ? locator.android : locator.ios;
    if (!resolved) {
      throw new Error(`Locator "${name}" has no ${this.platform} selector yet (empty string in the locators file)`);
    }
    this.selectorCache.set(name, resolved);
    return resolved;
  }

  protected raw(name: string): ChainablePromiseElement {
    return this.$(name);
  }

  /* ==================== WAITING ==================== */
  async waitForDisplayed(name: string, timeout = this.DEFAULT_TIMEOUT, context = ''): Promise<this> {
    await this.$(name).waitForDisplayed({
      timeout,
      interval: WAIT_INTERVAL_MS,
      timeoutMsg: `${context ? `${context}: ` : ''}element "${name}" is not displayed after ${timeout} ms\n  Selector: ${this.resolveSelector(name)}`,
    });
    return this;
  }

  async isDisplayed(name: string): Promise<boolean> {
    return this.$(name).isDisplayed().catch(() => false);
  }

  async getElement(name: string, timeout = this.DEFAULT_TIMEOUT): Promise<ChainablePromiseElement> {
    await this.waitForDisplayed(name, timeout);
    return this.$(name);
  }

  /* ==================== CHECKS ==================== */
  async getExactText(name: string): Promise<string> {
    const el = await this.getElement(name);
    return (await el.getAttribute(this.isAndroid ? 'text' : 'label')) ?? '';
  }

  async expectExactText(name: string, expected: string, context = ''): Promise<this> {
    const actual = await this.getExactText(name);
    if (actual !== expected) {
      throw new Error(
        `${context || `Text mismatch for "${name}"`}\n  Expected: "${expected}"\n  Actual:   "${actual}"\n  Selector: ${this.resolveSelector(name)}`
      );
    }
    return this;
  }

  /** Exact texts of several elements; all mismatches in one error (`what` heads it). */
  protected async expectTexts(what: string, expected: Array<[name: string, text: string]>): Promise<this> {
    const mismatches: string[] = [];
    for (const [name, text] of expected) {
      const actual = await this.getExactText(name).catch((error: Error) => `<${error.message.split('\n')[0]}>`);
      if (actual !== text) mismatches.push(`${name}: expected "${text}", actual "${actual}"`);
    }
    throwIfMismatches(what, mismatches);
    return this;
  }

  /**
   * `shouldBe = false` waits for the element to GO (it was shown and must disappear); it passes at once
   * when the element is not there. For "must not appear after an action" use expectStaysHidden.
   */
  async expectDisplayed(name: string, shouldBe = true, context = '', timeout = this.DEFAULT_TIMEOUT): Promise<this> {
    const ok = await this.$(name)
      .waitForDisplayed({ timeout, interval: WAIT_INTERVAL_MS, reverse: !shouldBe })
      .then(() => true, () => false);
    if (ok) return this;
    throw new Error(
      [
        'VISIBILITY CHECK FAILED',
        `Element: "${name}"`,
        `Should ${shouldBe ? 'be displayed' : 'NOT be displayed'} within ${timeout} ms`,
        `Selector: ${this.resolveSelector(name)}`,
        context && `Context: ${context}`,
      ]
        .filter(Boolean)
        .join('\n   ')
    );
  }

  /**
   * The element does not appear within `windowMs`: for "must not appear after an action". A reverse wait
   * would pass at once, before the result could show up. Costs the whole window on success.
   */
  protected async expectStaysHidden(name: string, windowMs: number, message: string): Promise<this> {
    const appeared = await this.$(name)
      .waitForDisplayed({ timeout: windowMs, interval: WAIT_INTERVAL_MS })
      .then(() => true, () => false);
    if (appeared) throw new Error(`${message}\n  Element "${name}" appeared within ${windowMs} ms`);
    return this;
  }

  async expectEnabled(name: string, shouldBe = true): Promise<this> {
    const isEnabled = await (await this.getElement(name)).isEnabled();
    if (isEnabled !== shouldBe) {
      throw new Error(`ENABLED CHECK FAILED\n   Element: "${name}"\n   Expected enabled: ${shouldBe}\n   Actual: ${isEnabled}`);
    }
    return this;
  }

  /* ==================== ACTIONS ==================== */
  async tap(name: string): Promise<this> {
    await (await this.getElement(name)).click();
    return this;
  }

  async tapAt(x: number, y: number): Promise<this> {
    await browser.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, x: Math.round(x), y: Math.round(y) },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 50 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await browser.releaseActions();
    return this;
  }

  /**
   * A real double tap: both taps in one W3C action chain, `gapMs` apart. Two click() calls are two Appium
   * round trips, 300+ ms apart, and would be two separate taps.
   */
  async doubleTapAt(x: number, y: number, gapMs: number): Promise<this> {
    const point = { x: Math.round(x), y: Math.round(y) };
    await browser.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, ...point },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 30 },
          { type: 'pointerUp', button: 0 },
          { type: 'pause', duration: gapMs },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 30 },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await browser.releaseActions();
    return this;
  }

  /** Centre of the element `selector` (any WDIO selector). */
  protected async centerOf(selector: string): Promise<{ x: number; y: number }> {
    const el = $(selector);
    const { x, y } = await el.getLocation();
    const { width, height } = await el.getSize();
    return { x: x + width / 2, y: y + height / 2 };
  }

  /* ==================== SCROLLING ==================== */
  /** One vertical swipe in the middle of the screen; `up` moves the content up (shows what is below). */
  async scrollContent(direction: 'up' | 'down' = 'up'): Promise<this> {
    const { width, height } = (await browser.getWindowSize()) as { width: number; height: number };
    const x = Math.round(width / 2);
    const [fromY, toY] =
      direction === 'up'
        ? [Math.round(height * 0.7), Math.round(height * 0.3)]
        : [Math.round(height * 0.3), Math.round(height * 0.7)];
    await browser.performActions([
      {
        type: 'pointer',
        id: 'finger1',
        parameters: { pointerType: 'touch' },
        actions: [
          { type: 'pointerMove', duration: 0, x, y: fromY },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 100 },
          { type: 'pointerMove', duration: 500, x, y: toY },
          { type: 'pointerUp', button: 0 },
        ],
      },
    ]);
    await browser.releaseActions();
    return this;
  }

  /**
   * Scrolls until the element (`selector`, any WDIO selector) is displayed: first down (it may be below),
   * then back up. Fails after `maxSwipes` in each direction.
   */
  async scrollUntilDisplayed(selector: string, maxSwipes = 5): Promise<ChainablePromiseElement> {
    const el = $(selector);
    for (const direction of ['up', 'down'] as const) {
      for (let swipe = 0; swipe <= maxSwipes; swipe++) {
        if (await el.isDisplayed().catch(() => false)) return el;
        if (swipe < maxSwipes) await this.scrollContent(direction);
      }
    }
    throw new Error(`"${selector}" is not displayed after ${maxSwipes} swipes down and up`);
  }

  /* ==================== NAVIGATION ==================== */
  /** System Back. Callers wait for the screen they expect next; there is no fixed pause here. */
  async pressBack(): Promise<this> {
    if (this.isAndroid) {
      await (browser as unknown as { pressKeyCode(code: number): Promise<void> }).pressKeyCode(4);
    } else {
      await browser.back();
    }
    return this;
  }
}
