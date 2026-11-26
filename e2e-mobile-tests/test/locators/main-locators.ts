import type { Locators } from '../pageobjects/base.page';

const ROW_TITLE_ID = 'com.zipo.interviewproject:id/my_adapter_item_tv';
const ROW_BUTTON_ID = 'com.zipo.interviewproject:id/my_adapter_item_btn';

const mainLocators: Locators = {
  title: {
    android: '//*[@resource-id="com.zipo.interviewproject:id/action_bar"]/android.widget.TextView',
    ios: '',
  },
  background: {
    android: 'id=com.zipo.interviewproject:id/main_activity_iv',
    ios: '',
  },
  list: {
    android: 'id=com.zipo.interviewproject:id/list_rv',
    ios: '',
  },
  anyRowTitle: {
    android: `id=${ROW_TITLE_ID}`,
    ios: '',
  },
  anyDownloadButton: {
    android: `id=${ROW_BUTTON_ID}`,
    ios: '',
  },
};

export const rowTitleLocator = (title: string): string =>
  `//android.widget.TextView[@resource-id="${ROW_TITLE_ID}" and @text="${title}"]`;

export const rowDownloadLocator = (title: string): string =>
  `${rowTitleLocator(title)}/following-sibling::android.widget.Button[@resource-id="${ROW_BUTTON_ID}"]`;

export const ROW_IDS = { title: ROW_TITLE_ID, button: ROW_BUTTON_ID } as const;

export default mainLocators;
