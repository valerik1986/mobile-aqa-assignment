# Test plan — `com.zipo.interviewproject`

The first version of this plan was written and committed before the app could be opened, and before any test code. This version is based on a hands-on session on the Pixel 9 Pro emulator (Android 16, Google Play image) on 2026-11-25, and was committed before the tests were rewritten against what that session found. The changes are listed at the end. Git history shows that order.

## What the app is

| Screen | What it shows | How it is identified |
| --- | --- | --- |
| Splash | `SplashActivity`: "Interview Project" and a spinner, about 3 s | `splash_app_name`, `splash_progress` |
| Main | `MainActivity`: action bar "Interview Project", a list of 11 rows "Earth 1" … "Earth 11", each with a DOWNLOAD button | `list_rv`, `my_adapter_item_tv`, `my_adapter_item_btn` |
| Paywall | A dialog over Main: "Premium", a note that billing is disabled, SUBSCRIBE, PURCHASE, RESTORE PURCHASES, NOT NOW | `paywall_*` ids |

Billing is switched off in this build. SUBSCRIBE, PURCHASE and RESTORE show a toast "Test paywall: … (no-op)" and close the dialog. The paywall never calls Google Play, so it looks the same with or without a Play account. That is why the "error or limited state" from the assignment does not appear here.

## What the app must get right

1. A cold start passes the splash and reaches Main within a few seconds. The splash must not get stuck.
2. Main lists all items, and every DOWNLOAD opens the paywall.
3. The paywall shows its title, its message and four actions. Each action does what it says, and the user can always leave it (NOT NOW, Back, a tap outside).
4. No action charges the user or starts a download without a purchase.
5. Nothing on these paths crashes the app or makes it stop responding (ANR).

## What could break, and the impact

| Risk | Impact | Priority |
| --- | --- | --- |
| Splash never ends or ends in a crash | App unusable | P0 |
| A row has no DOWNLOAD, or DOWNLOAD does nothing | Paywall (revenue path) unreachable | P0 |
| Paywall crashes, ANRs, or is empty | No way to buy, session lost | P0 |
| An action starts a purchase or a download in a build that says billing is off | Money or content without payment | P0 |
| The user cannot leave the paywall | User stuck, will kill the app | P1 |
| Paywall copy or buttons change | Wrong offer shown, store review risk | P1 |
| Paywall state lost on rotation, or two paywalls on a double tap | Confusing, looks broken | P2 |
| The user presses Back during the splash, and Main opens anyway a moment later | Annoying, looks like a bug | P2 |
| Launch with no network crashes | App unusable on a plane | P1 |

## What is automated

Each line is one or more tests in `test/specs`.

- Splash: content, hand-over to Main within a time budget, Back during the splash closes the app and Main does not pop up later, a warm resume goes straight to Main.
- Main: title, all 11 rows in order with an enabled DOWNLOAD, every row opens the paywall, Back leaves the app.
- Paywall: exact copy and buttons, each no-op action shows its toast and closes the paywall without leaving the app, NOT NOW, system Back and a tap outside close it, it opens again after closing.
- Offline: with airplane mode on, the app starts and the paywall opens.
- Every test fails on a crash or ANR of the app, even if its own checks passed.
- Known bugs have their own suite. It reproduces each bug and fails until the bug is fixed. It is not part of the default run, so a red build means a new problem.
- A self-check suite makes the app crash and freeze on purpose and checks that the watcher catches both.

## What stays manual or exploratory, and why

- A real purchase, a subscription and a restore. Billing is off in this build. A build with billing on needs a license-tester account on a device. The checklist is in the README.
- Visual layout, theming, font scale and TalkBack. These were checked by hand once. A screenshot diff would be noisy for one emulator and needs a baseline per device.
- Process death while the paywall is open, and "Don't keep activities". These are rare, and the rotation bug already covers state loss.
- Rotation and double tap. These are bugs today, so they are in the known-bugs suite and not in the main run.

## When coverage is enough

- Every row of the risk table with priority P0 or P1 has at least one automated check that fails when the risk happens.
- Every element and every action on the three screens is touched by at least one test.
- Each known bug has a test that reproduces it.
- The default suite passes on the local emulator three runs in a row and in CI, with no fixed sleeps.

Adding more tests to this app after that point would mostly repeat existing checks.

## What changed after the first version

- The paywall is an in-app dialog with billing switched off. It is not the Google Play billing sheet. The checks now compare exact texts and ids instead of guessing from words like "price".
- Download is a list of 11 buttons, not one. Every row is checked.
- Ids are stable `com.zipo.interviewproject:id/*` resource ids, so the locators use them instead of text fallbacks.
- Bugs found by hand (rotation, double tap) are now in a known-bugs suite.
