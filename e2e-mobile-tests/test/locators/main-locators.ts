import type { Locators } from '../pageobjects/base.page';

const ROW_TITLE_ID = 'com.zipo.interviewproject:id/my_adapter_item_tv';
const ROW_BUTTON_ID = 'com.zipo.interviewproject:id/my_adapter_item_btn';

/*
 * MainActivity (layout/activity_main + layout/my_adapter_item). Checked in page source 2026-11-25
 * (Pixel 9 Pro, Android 16). Rows have no ids of their own: a row is a LinearLayout with the title
 * TextView and the DOWNLOAD Button as siblings, so a row is found by its title text.
 */
const mainLocators: Locators = {
  // Action bar title "Interview Project" (TextView without an id inside the action bar)
  title: {
    android: '//*[@resource-id="com.zipo.interviewproject:id/action_bar"]/android.widget.TextView',
    ios: '',
  },
  // Full-screen background image behind the list
  background: {
    android: 'id=com.zipo.interviewproject:id/main_activity_iv',
    ios: '',
  },
  // RecyclerView with the rows; scrollable only when the rows do not fit (landscape, small screens)
  list: {
    android: 'id=com.zipo.interviewproject:id/list_rv',
    ios: '',
  },
  // Any row title ("Earth N") and any DOWNLOAD button: the first one on screen
  anyRowTitle: {
    android: `id=${ROW_TITLE_ID}`,
    ios: '',
  },
  anyDownloadButton: {
    android: `id=${ROW_BUTTON_ID}`,
    ios: '',
  },
};

/** Title TextView of the row `title`, e.g. "Earth 3". */
export const rowTitleLocator = (title: string): string =>
  `//android.widget.TextView[@resource-id="${ROW_TITLE_ID}" and @text="${title}"]`;

/** DOWNLOAD button of the row `title`: the Button sibling of that title. */
export const rowDownloadLocator = (title: string): string =>
  `${rowTitleLocator(title)}/following-sibling::android.widget.Button[@resource-id="${ROW_BUTTON_ID}"]`;

export const ROW_IDS = { title: ROW_TITLE_ID, button: ROW_BUTTON_ID } as const;

export default mainLocators;
