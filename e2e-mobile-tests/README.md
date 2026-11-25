# Interview app — Android E2E

WDIO + Appium + UiAutomator2 for `com.zipo.interviewproject` (splash, main, paywall). The layout matches the team's other mobile suite: `test/specs`, `test/pageobjects`, `test/locators`, `test/helpers`, `test/data`.

The test plan was committed before this code. Read `docs/test-plan.md` first.

## Why this stack

The Play billing window is another app. Espresso stays inside the app under test, so it cannot see that window, and we do not have the source to instrument. Maestro would be a shorter script and a second framework next to the page objects this team already extends. Appium with UiAutomator2 sees both the app and the billing surface, and the specs stay free of locators.

## Run locally

One command, from this directory, with the emulator already booted:

```bash
npm ci
npm run test:android
```

The command checks that `adb` sees `emulator-5554`, starts Appium, runs splash, main, and paywall, and writes `reports/index.html`. A failure also writes `artifacts/<test>/screenshot.png`, `logcat.txt`, `page-source.xml`, `summary.md`, and `suggested-locators.json`.

| Command | What it runs |
| --- | --- |
| `npm run test:android` | splash, main, paywall |
| `npm run test:android:offline` | launch with airplane mode |
| `npm run test:unit` | crash, redaction, locator, and billing rules, no device |
| `npm run typecheck` | TypeScript |

Defaults match the session you already have: Pixel 9 Pro, `emulator-5554`, Android 16, package `com.zipo.interviewproject`, activity `SplashActivity`, `noReset` true, permissions granted. Override them with a `.env` copied from `.env.example`. If `apps/android/app-debug.apk` is missing, Appium uses the installed package. If the file is there, Appium installs it.

The suite expects an English Download label and a Google Play system image. It does not complete a purchase. On an emulator that is not signed in, an error or a limited price list is a pass, as long as the surface has text and the process stays up. What to re-check on a signed-in device is in `docs/bugs.md`.

## Failure diagnostics

After a failed test, and after a crash or ANR on a test that otherwise passed, the hook saves the screenshot and logcat for that test. `CrashWatcher` clears logcat at the start of the test, then looks for `FATAL EXCEPTION` in this package, `ANR in <package>`, `am_anr` / `am_crash`, or a dead process. A fixed sleep is not part of the wait. Screens wait on activity, package, or a visible element.

## Where AI is used, and where it is not

`summary.md` is always written by local rules: crash, ANR, locator, billing, offline, or unknown. Those rules are unit-tested.

If `AI_API_KEY` is set, the same artifact gets a short model note. The prompt is in `docs/ai-prompts.md`. The note is an extra comment. A crash or ANR class is kept even if the model calls it a test problem. The screenshot is not uploaded. Logcat and the hierarchy sample are redacted and truncated. Locator candidates in `suggested-locators.json` are ranked locally from the hierarchy (resource id, then content description, then text). The model does not edit `test/locators`, so a bad suggestion cannot change what the next run taps.

Trade-off: the model sees a redacted excerpt, not the device, so it is useful for a first read and useless as an oracle. Leaving it off does not weaken the assertions.

## Scaling to 20 apps and several devices

Keep one suite folder per app, with capabilities and the APK path in the environment rather than in the specs. The shared part worth extracting later is the diagnostics bundle and the health check, not a second page-object framework.

A matrix file should list device, API level, and locale. Pull requests run the smoke row (this suite) on one Play emulator. A nightly job can add API levels and screen sizes. A signed-in purchase belongs on a device that has a license tester, not on the pull-request emulator. Twenty apps stay reviewable if each app keeps a small smoke suite and the same artifact contract: screenshot, logcat, `summary.md`.

## CI

`.github/workflows/android-e2e.yml` runs the unit checks on every push, then boots an API 35 `google_apis_playstore` emulator and runs the suite. The local device is Android 16. API 35 is the Play image the runner can boot in this timebox. Re-run the workflow manually with `api-level` 36 and another `profile` (for example `Nexus 6`) when you want a second API or a smaller screen. That second run is dispatch-only so a pull request does not pay for two Play images.

The emulator job needs `e2e-mobile-tests/apps/android/app-debug.apk` in the checkout, or a repository secret `ANDROID_APP_URL` pointing at that APK. Until one of those exists, the unit job can pass and the emulator job stops before install. That is the remaining step for a green device run, together with confirming the Download hierarchy on the first real execution and tightening `test/locators` from `page-source.xml` if a candidate misses.
