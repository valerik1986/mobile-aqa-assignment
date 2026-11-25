import type { Locators } from '../pageobjects/base.page';

/* SplashActivity (layout/activity_splash). Checked in page source 2026-11-25 (Pixel 9 Pro, Android 16). */
const splashLocators: Locators = {
  // "Interview Project", large, in the middle of the screen
  appName: {
    android: 'id=com.zipo.interviewproject:id/splash_app_name',
    ios: '',
  },
  // Indeterminate spinner under the name
  progress: {
    android: 'id=com.zipo.interviewproject:id/splash_progress',
    ios: '',
  },
};

export default splashLocators;
