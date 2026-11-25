# Bugs found

Build: `com.zipo.interviewproject` 1.0 (versionCode 1), `app-debug.apk`. Device: Pixel 9 Pro emulator, Android 16, Google Play image, 2026-11-25.

Severity scale: **Critical** (crash, data or money loss, blocks a main path), **Major** (main path works but is wrong or confusing), **Minor** (works, looks or reads wrong), **Trivial** (cosmetic).

| ID | Title | Severity | Reproduced by |
| --- | --- | --- | --- |
| BUG-001 | The paywall closes when the screen rotates | Major | `TC-BUG-001` |
| BUG-002 | A fast double tap on DOWNLOAD opens two paywalls | Minor | `TC-BUG-002` |
| BUG-003 | Target SDK 32 is below the Google Play requirement | Major (release) | `aapt2 dump badging` |
| BUG-004 | All DOWNLOAD buttons read the same to TalkBack | Minor | page source |
| BUG-005 | DOWNLOAD buttons of rows 10 and 11 are shifted right | Trivial | screenshot |
| BUG-006 | The splash waits about 3 s on every cold start, also offline | Minor (UX) | `TC-SPL-002` log |

`npm run test:android:bugs` runs the reproductions of BUG-001 and BUG-002. They state the expected behaviour, so they fail now and pass once the bug is fixed.

---

## BUG-001 — The paywall closes when the screen rotates

**Severity:** Major. The user loses the offer they opened, and the app leaks a window. It happens with auto-rotate, on foldables, and on every configuration change (dark mode, language, font size).

**Steps**

1. Launch the app and wait for Main.
2. Tap DOWNLOAD on any row. The paywall opens.
3. Rotate the device to landscape.

**Expected:** The paywall is still open after the rotation.

**Actual:** Main is shown without the paywall. Logcat at the same moment:

```text
E WindowManager: android.view.WindowLeaked: Activity com.zipo.interviewproject.MainActivity has leaked window com.android.internal.policy.DecorView{…}[MainActivity] that was originally added here
```

**Likely cause:** The paywall is a plain `AlertDialog` shown by the activity. The activity is recreated on rotation and the dialog is not restored. A `DialogFragment`, or state kept in a `ViewModel`, would survive it.

**Evidence:** `artifacts/UC-PAYWALL_TC-BUG-001_…/` after `npm run test:android:bugs`: `screen.png` (Main in landscape, no dialog), `logcat.txt` (the WindowLeaked line), `summary.md` (lists the line under "Notable log lines").

---

## BUG-002 — A fast double tap on DOWNLOAD opens two paywalls

**Severity:** Minor. NOT NOW looks broken: the user taps it and the paywall is still there. In a build with billing on, two purchase flows could start.

**Steps**

1. Launch the app and wait for Main.
2. Tap DOWNLOAD twice, quickly (about 40 ms apart; `TC-BUG-002` uses one W3C gesture with two taps).
3. Tap NOT NOW once.

**Expected:** One paywall opens; one NOT NOW closes it.

**Actual:** Two dialogs are stacked. After one NOT NOW the second paywall is still on screen; a second NOT NOW closes it. With 150 ms between taps the second tap lands on the dimmed area and closes the first dialog, so the window is short but real.

**Likely cause:** The click handler shows a new dialog on every tap and does not check whether one is already shown. Debouncing the button, or showing the dialog only when none is showing, fixes it.

---

## BUG-003 — Target SDK 32 is below the Google Play requirement

**Severity:** Major for release (not visible to the user today). Google Play does not accept new apps or updates that target an API level this old, so this build cannot ship.

**Steps:** `aapt2 dump badging app-debug.apk`

**Expected:** `targetSdkVersion` at or above the level Google Play currently requires.

**Actual:** `targetSdkVersion:'32'`, `compileSdkVersion='32'` (Android 12L). Side effects already visible: on Android 13+ the app relies on compatibility behaviour, for example for `POST_NOTIFICATIONS`, which the manifest declares but the app never requests.

---

## BUG-004 — All DOWNLOAD buttons read the same to TalkBack

**Severity:** Minor (accessibility).

**Steps:** Turn on TalkBack, launch the app, swipe through the list. Or read the page source of Main.

**Expected:** Each button says what it downloads, for example "Download Earth 3".

**Actual:** All 11 buttons are `text="DOWNLOAD"` with an empty `content-desc`. TalkBack reads "Download, button" eleven times, and a user who moves straight to the buttons cannot tell the rows apart.

---

## BUG-005 — DOWNLOAD buttons of rows 10 and 11 are shifted right

**Severity:** Trivial (visual).

**Steps:** Launch the app and look at the button column on Main.

**Expected:** All DOWNLOAD buttons line up in one column.

**Actual:** Rows "Earth 10" and "Earth 11" have their button 24 px further right than rows 1–9 (left edge at x=386 vs x=362 on a 1280 px wide screen). The button starts right after the title, so a longer title pushes it. A fixed-width title or a `ConstraintLayout` guideline would align them.

---

## BUG-006 — The splash waits about 3 s on every cold start, also offline

**Severity:** Minor (UX). Not wrong, but slow for an app that loads nothing.

**Steps:** Force-stop the app and launch it. Repeat in airplane mode.

**Expected:** The splash stays only while something loads (and Android 12+ already shows a system splash).

**Actual:** The custom splash with a spinner stays about 3.3 s (logcat: SplashActivity drawn at 18:24:31.8, MainActivity at 18:24:35.1), and it waits the same in airplane mode, where nothing could load. The spinner suggests loading that does not happen. `TC-SPL-002` prints the time from launch to Main on each run.

---

## Questions for the product owner (not filed as bugs)

- SUBSCRIBE, PURCHASE and RESTORE close the paywall after their toast. The copy says buttons "show a short message"; it does not say the paywall closes. Is closing intended? The tests treat it as intended (`TC-PAY-002`–`004`).
- The paywall does not say which item ("Earth N") it is for. With billing on, should the offer depend on the row?

## Checked and found working

Back on the splash closes the app and Main does not open later; Home on the splash and coming back shows Main; rotation during the splash starts Main once; the paywall opens from all 11 rows; NOT NOW, Back and a tap outside close it; airplane mode does not change anything; font scale 2.0 keeps every text readable (RESTORE PURCHASES wraps to two lines).
