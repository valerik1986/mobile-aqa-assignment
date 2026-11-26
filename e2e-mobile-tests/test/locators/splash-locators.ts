import type { Locators } from '../pageobjects/base.page';

const splashLocators: Locators = {
  appName: {
    android: 'id=com.zipo.interviewproject:id/splash_app_name',
    ios: '',
  },
  progress: {
    android: 'id=com.zipo.interviewproject:id/splash_progress',
    ios: '',
  },
};

export default splashLocators;
