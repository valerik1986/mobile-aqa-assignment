# Interview app — Android E2E

Automated tests for `com.zipo.interviewproject` (splash → main list with DOWNLOAD → paywall), on WebdriverIO + Appium (UiAutomator2), with crash / ANR detection, failure artifacts, an HTML report and a GitHub Actions emulator run.

| Read | For |
| --- | --- |
| [docs/test-plan.md](docs/test-plan.md) | Risks, priorities, what is automated and why. Committed before the tests, revised after exploring the app (both versions are in git history). |
| [docs/bugs.md](docs/bugs.md) | Six bugs with steps, expected / actual, severity. |
| [docs/ai-prompts.md](docs/ai-prompts.md) | The prompts used to build the suite, and the prompt inside it. |

## Run it

Boot an Android emulator with Google Play (or plug in a device), then from this folder:

```bash
npm run test:android
```

That one command installs dependencies on the first run, checks that `adb` sees the device and that port 4723 is free, starts Appium, runs the suite, and writes the HTML report. Needs Node.js 22+ and Android platform-tools (`adb`) on `PATH`. The APK is in `apps/android/` and is installed only if the app is missing.

Open `reports/index.html` in a browser. `reports/` is gitignored, so the file exists only after a local run. On CI the same HTML is uploaded with the job artifacts. A failed row links to that test's screenshot, logcat and summary under `artifacts/`.

Defaults match the local Pixel 9 Pro (`emulator-5554`, Android 16). Another device: copy `.env.example` to `.env`.

| Command | Runs | Time (local) |
| --- | --- | --- |
| `npm run test:android` | splash, main, paywall, offline: 17 tests | ~3.5 min |
| `npm run test:android:<splash\|main\|paywall\|offline>` | one module | |
| `npm run test:android:bugs` | reproductions of BUG-001, BUG-002: **fail until fixed** | ~40 s |
| `npm run test:android:selfcheck` | crashes and freezes the app on purpose, expects the framework to catch it | ~1 min |
| `npm run test:unit` | framework rules, no device: crash / ANR parsing, failure classes, AI guards, report, conventions | 1 s |
| `npm run typecheck` | TypeScript | |

**Last local results (2026-11-25, Pixel 9 Pro emulator, Android 16):** default suite 17/17 in 3 of 4 runs; the one failure was the old stopwatch version of TC-SPL-002 (11.4 s against a 10 s budget, see "Time is measured by the device" below). Splash re-run the same day with the system-log timing: 5/5 in 36 s. TC-SPL-002 measured launch → Main at 4449 ms against the 8 s budget (splash on screen 3051 ms; the test clock on that run was 6188 ms). Self-check 4/4; known bugs 0/2 (as expected); unit 25/25.

## Why WebdriverIO + Appium

- **Black box.** There is only an APK, no source. Espresso and Compose tests live inside the app's test APK; they need the source and cannot see system UI (toasts, the "isn't responding" dialog, the launcher after Back).
- **The same stack as the team's other mobile suite**: the same layout (specs → page objects → locators → data), the same base page, the same test titles. An engineer who knows one suite can extend the other.
- **Gestures and device control the tests need:** a 40 ms double tap in one W3C action (BUG-002), rotation, app state (`queryAppState` for "the app left the foreground"), toasts as `android.widget.Toast`.
- **Not Maestro.** Maestro would make the happy path shorter, but it has no typed page objects to share with the other suite, and the crash guard and artifact rules below would be shell scripts around it.

Cost: Appium is slower than Espresso (a cold start per test, ~3.5 min for 17 tests) and needs a server. For 3 screens that is fine; at scale see the last section.

## Structure, and how to extend it

```text
test/
  data/app-data.ts           texts and numbers of the app (from the APK's string resources), time budgets
  locators/*-locators.ts     one file per screen; resource ids taken from page source
  pageobjects/
    base.page.ts             waits, exact-text checks, gestures, readable errors (shared with the team's other mobile suite)
    splash|main|paywall.page.ts  expectOpened(), verify…(), actions
  helpers/
    page-factory.ts          Pages.splashPage / mainPage / paywallPage
    app-helper.ts            cold start, app state, orientation, airplane mode
    crash-guard.ts           the `it` every spec uses: fails the test on a crash / ANR
    crash-watcher.ts         reads this test's logcat for crash / ANR lines
    failure-artifacts.ts     screenshot, logcat, page source, meta, summary per failed test
  ai/                        failure classification (local) and the optional model note
  specs/                     splash, main, paywall, offline, known-bugs, selfcheck
scripts/                     one-command runner, CI script, JUnit → HTML report, framework unit checks
```

To add a screen: put its ids in `locators/<screen>-locators.ts` (take them from page source), its texts in `data/`, a page object with `expectOpened()` and `verify…()`, a getter in `page-factory.ts`, and a spec that imports `it` from `helpers/crash-guard`. `npm run test:unit` fails if a spec uses the plain Mocha `it`, has a title without `[UC-…][TC-…]`, or calls `pause()`.

Rules the code follows:

- **No fixed sleeps.** Every wait is on a state: an element shown or gone, the app state, the orientation, the airplane-mode setting. "Must not appear" checks wait a stated window (`expectStaysHidden`, `expectStaysInBackground`) and say so.
- **Exact texts**, not "contains": a changed offer text is a finding.
- **One error lists every mismatch** (e.g. all 11 rows), so one run shows everything that is wrong.
- **Each test starts from a cold start**, so one failure does not cascade.
- **Time is measured by the device, not by the test.** The launch budget uses Android's own `Displayed …SplashActivity: +2s666ms` / `…MainActivity` log lines (`helpers/launch-timing.ts`). The first version used a stopwatch around Appium's `terminateApp` + `activateApp`; it measured 6–11 s for a 5.5 s launch and failed one run in three. UI waits stay long (they are timeouts); the performance check has its own, tighter budget.

## What the tests check

| Module | Tests | Covers |
| --- | --- | --- |
| Splash | TC-SPL-001…005 | content; launch → Main within 8 s, measured by the system (prints launch → splash, splash on screen, launch → Main); Back closes the app and Main does not pop up later; Home then return shows Main; warm resume skips the splash |
| Main | TC-MAIN-001…003 | title; 11 rows in order with enabled DOWNLOAD (scrolls on small screens); every row opens the paywall; Back closes the app |
| Paywall | TC-PAY-001…008 | exact copy and buttons; SUBSCRIBE / PURCHASE / RESTORE each show their "(no-op)" toast, close the paywall and open nothing else (no Play billing, no download UI); NOT NOW without a toast; Back; tap outside; reopen from another row |
| Offline | TC-OFF-001 | airplane mode: start, Main, paywall |
| Known bugs | TC-BUG-001, 002 | rotation, double tap. Not in the default run, so a red build means a *new* problem |
| Self-check | TC-SELF-001…004 | a real crash (`am crash`) and a real ANR (main thread frozen with `run-as kill -STOP`) are caught; a passing test fails on a crash; the error leads with the crash |

**The paywall on CI.** This build has billing switched off: the paywall is an in-app dialog and never calls Google Play. It looks the same with or without a Play account, so the "error or limited state" mentioned in the assignment does not appear, and the CI emulator (not signed in) runs the same checks as the local one.

**What to check on a signed-in device with a build that has billing on** (manual, or a nightly job with a license-tester account):

- the Play purchase sheet opens for SUBSCRIBE / PURCHASE with the right product, price, currency and trial text;
- cancelling the sheet returns to the paywall, and nothing is charged;
- a test purchase unlocks the download and survives a restart; RESTORE PURCHASES restores it on a reinstall;
- a pending purchase (slow card) and a declined card show a clear state;
- an expired subscription locks the download again;
- the not-signed-in state shows a readable message, not a blank or a crash.

## Failure diagnostics

For every failed test, `artifacts/<test title>/` holds:

| File | What |
| --- | --- |
| `screen.png` | screenshot at the moment of failure |
| `logcat.txt` | device log of **this test only** (cleared at its start) |
| `page-source.xml` | UI hierarchy |
| `meta.txt` | error, failure class, package, activity, orientation, device |
| `summary.md` | class, likely owner, the app's ids on screen, notable log lines (e.g. `WindowLeaked`), next step; plus the model note if enabled |
| `suggested-locators.json` | locator candidates ranked from the hierarchy |

`reports/index.html` lists every test; a failed row shows the error, the summary lines, the screenshot and links to the files.

**Crash and ANR.** Every spec imports `it` from `helpers/crash-guard.ts`. After the test body, it reads the test's logcat for `FATAL EXCEPTION` of the app, a native `Fatal signal`, `ANR in <package>` (WindowManager or ActivityManager) or `am_crash` / `am_anr`. If found, the test fails even if every check passed; if a step failed too, the error starts with "The app crashed during this test", not "element not displayed". A missing process is not used as a signal: the tests stop the app themselves. Why a wrapper and not a hook: a failing Mocha `afterEach` skips the rest of the suite, and a WDIO `afterTest` cannot change the result.

The self-check suite proves this on a real device rather than on sample log lines.

## Where AI is used, and where it is not

**Used:**

- **Writing the code** (coding agents, prompts in `docs/ai-prompts.md`). Every locator came from a page-source dump and every bug was reproduced on the device; nothing generated went in unrun.
- **The failure note.** With `AI_API_KEY` set, `summary.md` gets a short model comment on the local summary, the redacted error, logcat tail and hierarchy slice. It helps with the first read of an unfamiliar failure: "the paywall id is missing, Main is on screen, there is a WindowLeaked line: the dialog was lost, open logcat.txt".

**Not used, on purpose:**

- **Not as the oracle.** Pass / fail comes from exact checks and the logcat rules. The note is a comment under the local summary, marked "advisory".
- **Not to heal locators at run time.** A self-healing locator can tap the wrong button and turn a real bug green. The framework *suggests* candidates (`suggested-locators.json`, ranked locally, no model); a person edits `test/locators`.
- **Not to judge screens visually.** Screenshots are not sent anywhere. For three screens, exact text checks are cheaper and do not drift.
- **Not to downgrade a crash.** A note that calls a crash or ANR "flaky" is kept but marked rejected; the class stays.

Trade-offs: the model sees a redacted excerpt, not the device, so it can be confidently wrong; it costs a request per failure and needs a key in CI; it is off by default and the suite is complete without it. The guards (no key → no request, redaction, rejected reclassification, HTTP error → local summary kept) are unit-tested.

## CI

`.github/workflows/android-e2e.yml`:

1. **unit** (no device, ~1 min): `npm install`, typecheck, `npm run test:unit`.
2. **emulator**, a matrix of two Google Play emulators: API 35 / `pixel_6`, and API 31 / `Nexus 5` (a small screen where the 11 rows do not fit and the list must scroll). Each runs the default suite plus the self-check (`scripts/ci-run.sh`), with time budgets raised for a software-rendered emulator. Report, artifacts and the Appium log are uploaded for every run, also a green one.

`npm install` is used instead of `npm ci` on purpose: npm 11 rejects a lock file made on another OS because of the optional platform packages of `sharp` (an Appium dependency). The lock file still pins every version.

**Status:** the workflow was not run on GitHub from this environment (no GitHub remote or `gh` here); the suite it runs is green locally. Things that may need a fix on the first run: the time budgets on a slow runner (`E2E_SPLASH_BUDGET_MS`, `E2E_DEFAULT_TIMEOUT_MS` in `ci-run.sh`), and the Google Play system image for API 31 if the runner image changes.

## How this would scale to 20 apps and several devices

- **Split the framework from the app suites.** `base.page.ts`, the crash guard, the crash watcher, failure artifacts, the AI note and the report become one versioned package. Each app keeps only its locators, data, page objects and specs, as here. Most of this code is already app-agnostic (the package name comes from config).
- **One config per app** (package, activities, APK source, time budgets, suites), not per-app copies of `wdio.conf.ts`.
- **A device matrix as data.** Pull requests run a smoke subset on one emulator per app. Nightly runs the full suite on a matrix: two or three API levels (oldest supported, most common, newest), a small and a large screen, a tablet, one non-English locale. Emulators in CI for breadth; a device cloud (BrowserStack, Firebase Test Lab) for real devices and OEM skins.
- **Parallel by device, not by test.** With 20 apps, run apps and devices in parallel workers (WDIO `maxInstances` per device pool), and keep each test independent (a cold start, no shared state) as here.
- **The same artifact contract everywhere** (`screen.png`, `logcat.txt`, `summary.md`, one HTML report per run) so triage looks the same for every app. Flaky-test tracking: re-run a failed test once, report "passed on retry" separately instead of hiding it.
- **Locators as a contract with developers.** Stable resource ids (or test tags in Compose) agreed per screen; a unit check in each app repo that the ids exist, so a renamed id fails in the app's PR, not in the nightly run.

## What I would do next

1. Run the workflow on GitHub and tune the CI time budgets from the emulator timings.
2. With a build that has billing on: a signed-in device job with a license-tester account (the checklist above).
3. Process death with the paywall open ("Don't keep activities" plus `am kill`), and dark mode / large font as automated screenshots with a tolerance, once there is a baseline per device.
4. Accessibility checks from the page source (content descriptions, touch target size), which would have caught BUG-004 automatically.
5. Measure cold start with `am start -W` over several runs instead of the single per-test timing.
