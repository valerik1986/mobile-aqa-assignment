# Test plan — `com.zipo.interviewproject`

Written before the suite. The app has three screens: splash, main (Download), paywall. The run target is the already installed build on a Google Play emulator: Pixel 9 Pro, `emulator-5554`, Android 16, activity `com.zipo.interviewproject.SplashActivity`. A real purchase is out of scope.

## What the app must get right

1. Cold start reaches a usable main screen. The splash may be too short to observe; it must not stay on screen.
2. The main screen shows a Download action the user can tap.
3. Download opens a paywall or the Play billing surface and the process stays alive.
4. With no Play account, the screen shows an error or a limited price state, and the user can return to main. That state is expected on CI and on an unsigned emulator.
5. None of these paths crash the app or leave it not responding (ANR).

## What can break, and the impact

| Risk | Impact |
| --- | --- |
| Splash never dismisses | The app is unusable. Blocker. |
| Download is missing, disabled, or does nothing | The only path to the paywall is gone. Blocker. |
| Paywall crashes, ANRs, or is blank | The user cannot buy, and the session is dead. Blocker. |
| Back from the paywall does not return to main | The user is stuck in billing UI. Major. |
| Offline launch crashes | A bad network takes the app down. Major. |
| Unsigned emulator shows an empty or cryptic billing state | We cannot tell a product bug from the expected Play limitation. Major for diagnosis. |

## What is automated, and what stays manual

Automated, because another engineer can re-run it on the emulator and in GitHub Actions:

- cold start leaves the splash and shows Download;
- Download is displayed and enabled;
- Download opens a billing surface that has text and is not a completed purchase;
- Back returns to main;
- a crash or ANR fails the test, with a screenshot and logcat;
- launch with the network off still reaches main or an explicit offline message, without a crash.

Manual or exploratory, because the signal is not stable in this timebox:

- a completed purchase, including a license-tester account;
- the signed-in price, trial, and restore behaviour;
- font scale, TalkBack, rotation, and a second locale;
- whether the splash animation itself looks right (the automated check only cares that it does not block).

Espresso is a poor fit: the Play billing window belongs to another app, and we do not have the app source to instrument. Maestro would be a short script, but this suite follows the layout of the team's other mobile suite (specs, page objects, locators, data, helpers) so the same engineer can extend it. WDIO + Appium + UiAutomator2 can see both the app and the billing window.

## When coverage is enough

Enough for this exercise when each of the three screens has one outcome check, the unsigned paywall is asserted as "a billing surface with text and no successful purchase", and a failure saves a screenshot, logcat, and a short summary. A signed-in device, a second API level, and a second screen size are the next runs, after this set is green on Pixel 9 Pro. They are not required to call the core suite done.

## Locator note

The hierarchy was not available when this plan was written (`emulator-5554` is not attached to the environment that added the suite). Download is found by text, content description, or a resource id that contains "download". The first red run should be used to tighten `test/locators`, not to add sleeps.
