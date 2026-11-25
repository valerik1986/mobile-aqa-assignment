import { $, browser } from '@wdio/globals';
import BasePage from './base.page';
import paywallLocators from '../locators/paywall-locators';
import { paywallData, type PaywallAction } from '../data/app-data';

const ACTION_BUTTON: Record<PaywallAction, string> = {
  subscribe: 'subscribeButton',
  purchase: 'purchaseButton',
  restore: 'restoreButton',
};

/** A toast stays about 2 s (Toast.LENGTH_SHORT); it is looked for right after the tap. */
const TOAST_TIMEOUT_MS = 3000;

/**
 * Paywall: a dialog over Main ("Premium"), opened by any DOWNLOAD. Billing is off in this build: SUBSCRIBE,
 * PURCHASE and RESTORE show a "(no-op)" toast and close the dialog; NOT NOW closes it without a toast.
 * Cases: TC-PAY-*.
 */
export class PaywallPage extends BasePage {
  protected selectors = paywallLocators;

  async expectOpened(context = 'after DOWNLOAD', timeout = this.DEFAULT_TIMEOUT): Promise<this> {
    await this.waitForDisplayed('title', timeout, `${context}: the paywall must open`);
    return this;
  }

  async isOpened(): Promise<boolean> {
    return this.isDisplayed('title');
  }

  /** The paywall has gone (waits for it to close). */
  async expectClosed(context: string): Promise<this> {
    await this.expectDisplayed('title', false, `${context}: the paywall must close`);
    return this;
  }

  /** TC-PAY-001: title, message, four buttons with their labels, all enabled. */
  async verifyContent(): Promise<this> {
    const { buttons } = paywallData;
    await this.expectTexts('Paywall texts mismatch', [
      ['title', paywallData.title],
      ['message', paywallData.message],
      ['subscribeButton', buttons.subscribe],
      ['purchaseButton', buttons.purchase],
      ['restoreButton', buttons.restore],
      ['notNowButton', buttons.notNow],
    ]);
    for (const name of ['subscribeButton', 'purchaseButton', 'restoreButton', 'notNowButton']) {
      await this.expectEnabled(name);
    }
    return this;
  }

  async tapAction(action: PaywallAction): Promise<this> {
    return this.tap(ACTION_BUTTON[action]);
  }

  async tapNotNow(): Promise<this> {
    return this.tap('notNowButton');
  }

  /** Taps the dimmed area below the dialog, on the row titles (not on a button of the list). */
  async tapOutside(): Promise<this> {
    const dialog = await this.getElement('dialog');
    const { y } = await dialog.getLocation();
    const { height: dialogHeight } = await dialog.getSize();
    const { width, height } = (await browser.getWindowSize()) as { width: number; height: number };
    const bottom = y + dialogHeight;
    await this.tapAt(width * 0.05, bottom + (height - bottom) / 2);
    return this;
  }

  /** The toast `expected` is shown right after an action. */
  async expectToast(expected: string, context: string): Promise<this> {
    const toast = $(this.resolveSelector('toast'));
    const shown = await toast.waitForExist({ timeout: TOAST_TIMEOUT_MS, interval: 100 }).then(() => true, () => false);
    if (!shown) throw new Error(`${context}: no toast within ${TOAST_TIMEOUT_MS} ms, expected "${expected}"`);
    const actual = await toast.getText();
    if (actual !== expected) {
      throw new Error(`${context}: toast text mismatch\n  Expected: "${expected}"\n  Actual:   "${actual}"`);
    }
    return this;
  }

  /** No toast appears for `windowMs` (NOT NOW must close silently). Costs the whole window. */
  async expectNoToast(context: string, windowMs = 1500): Promise<this> {
    const toast = $(this.resolveSelector('toast'));
    const shown = await toast.waitForExist({ timeout: windowMs, interval: 100 }).then(() => true, () => false);
    if (shown) throw new Error(`${context}: unexpected toast "${await toast.getText().catch(() => '?')}"`);
    return this;
  }

  /** Waits until the toast of the previous action has gone, so the next check reads a fresh one. */
  async waitForToastGone(): Promise<this> {
    await $(this.resolveSelector('toast'))
      .waitForExist({ timeout: 5000, interval: 200, reverse: true })
      .catch(() => undefined);
    return this;
  }
}

export default PaywallPage;
