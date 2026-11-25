import type { Locators } from '../pageobjects/base.page';

/*
 * Paywall: an AppCompat AlertDialog over MainActivity with a custom view (layout/dialog_test_paywall).
 * Checked in page source 2026-11-25 (Pixel 9 Pro, Android 16). The dialog lives in the same activity, so
 * the current activity stays .MainActivity while it is open.
 */
const paywallLocators: Locators = {
  // Dialog frame; its bounds are used to tap outside the dialog
  dialog: {
    android: 'id=com.zipo.interviewproject:id/parentPanel',
    ios: '',
  },
  // "Premium"
  title: {
    android: 'id=com.zipo.interviewproject:id/paywall_title',
    ios: '',
  },
  // "Test paywall only. Billing is disabled; …"
  message: {
    android: 'id=com.zipo.interviewproject:id/paywall_message',
    ios: '',
  },
  // Filled button
  subscribeButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_subscribe',
    ios: '',
  },
  // Outlined button
  purchaseButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_purchase',
    ios: '',
  },
  // Text button
  restoreButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_restore',
    ios: '',
  },
  // Text button; closes the dialog without a toast
  notNowButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_not_now',
    ios: '',
  },
  // System toast after SUBSCRIBE / PURCHASE / RESTORE. UiAutomator2 reports toasts as android.widget.Toast
  // for about 2 s; they are not in the page source.
  toast: {
    android: '//android.widget.Toast',
    ios: '',
  },
};

export default paywallLocators;
