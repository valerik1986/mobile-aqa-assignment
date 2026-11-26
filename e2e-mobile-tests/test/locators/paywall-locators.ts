import type { Locators } from '../pageobjects/base.page';

const paywallLocators: Locators = {
  dialog: {
    android: 'id=com.zipo.interviewproject:id/parentPanel',
    ios: '',
  },
  title: {
    android: 'id=com.zipo.interviewproject:id/paywall_title',
    ios: '',
  },
  message: {
    android: 'id=com.zipo.interviewproject:id/paywall_message',
    ios: '',
  },
  subscribeButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_subscribe',
    ios: '',
  },
  purchaseButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_purchase',
    ios: '',
  },
  restoreButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_restore',
    ios: '',
  },
  notNowButton: {
    android: 'id=com.zipo.interviewproject:id/paywall_btn_not_now',
    ios: '',
  },
  toast: {
    android: '//android.widget.Toast',
    ios: '',
  },
};

export default paywallLocators;
