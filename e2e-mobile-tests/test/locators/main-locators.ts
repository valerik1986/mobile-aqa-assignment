import type { Locators } from '../pageobjects/base.page';

const mainLocators: Locators = {
  downloadByText: {
    android: 'android=new UiSelector().text("Download")',
    ios: '',
  },
  downloadByContains: {
    android: 'android=new UiSelector().textContains("Download")',
    ios: '',
  },
  downloadByDescription: {
    android: 'android=new UiSelector().descriptionContains("Download")',
    ios: '',
  },
  downloadById: {
    android: 'android=new UiSelector().resourceIdMatches(".*[Dd]ownload.*")',
    ios: '',
  },
};

export default mainLocators;

export const downloadCandidates = [
  'downloadByText',
  'downloadByContains',
  'downloadByDescription',
  'downloadById',
] as const;
