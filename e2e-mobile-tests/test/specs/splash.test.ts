import 'mocha';
import { it } from '../helpers/crash-guard';
import { Pages } from '../helpers/page-factory';
import { AppHelper } from '../helpers/app-helper';
import { splashData } from '../data/app-data';

describe('Splash', function () {
  this.timeout(120000);

  const { splashPage, mainPage } = Pages;
  let startedAt = 0;

  beforeEach(async () => {
    startedAt = Date.now();
    await AppHelper.coldStart();
  });

  it('[UC-LAUNCH][TC-SPL-001] A cold start shows the splash with "Interview Project" and a spinner', async () => {
    await splashPage.expectShown();
    await splashPage.verifyContent();
  });

  it(`[UC-LAUNCH][TC-SPL-002] The splash hands over to Main within ${splashData.launchToMainBudgetMs / 1000} s of launch`, async () => {
    await splashPage.expectShown();
    await mainPage.expectOpened(splashData.budgetMs, 'after the splash');
    await splashPage.expectGone('on Main', 1000);
    // Timing from the system log ("Displayed …"), not from the test clock: Appium round trips are not app time
    const timing = await AppHelper.lastLaunchTiming();
    console.log(
      `   launch → splash ${timing.splashLaunchMs} ms, splash on screen ${timing.splashOnScreenMs} ms, ` +
        `launch → Main ${timing.launchToMainMs} ms (test clock: ${Date.now() - startedAt} ms)`
    );
    if (timing.launchToMainMs > splashData.launchToMainBudgetMs) {
      throw new Error(`Launch → Main took ${timing.launchToMainMs} ms, budget ${splashData.launchToMainBudgetMs} ms`);
    }
  });

  it('[UC-LAUNCH][TC-SPL-003] Back on the splash closes the app, and Main does not open later', async () => {
    await splashPage.expectShown();
    await splashPage.pressBack();
    await AppHelper.expectLeftForeground('Back on the splash');
    await AppHelper.expectStaysInBackground('after Back on the splash', splashData.noLateMainWindowMs);
  });

  it('[UC-LAUNCH][TC-SPL-004] Home on the splash, then reopening the app shows Main', async () => {
    await splashPage.expectShown();
    await AppHelper.sendToBackground();
    await AppHelper.resume();
    await mainPage.expectOpened(splashData.budgetMs, 'reopened after Home on the splash');
  });

  it('[UC-LAUNCH][TC-SPL-005] A warm resume from the background goes straight to Main, without the splash', async () => {
    await mainPage.expectOpened(splashData.budgetMs);
    await AppHelper.sendToBackground();
    await AppHelper.resume();
    await mainPage.expectOpened(5000, 'after a warm resume');
    await splashPage.expectNotShownWithin(1500, 'after a warm resume');
  });
});
