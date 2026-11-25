# Bugs

No product bug is confirmed.

`emulator-5554` is not attached to the environment that added this suite, and platform-tools are not installed there, so the app was not opened. The unsigned Play state in the assignment (an error, or prices that are missing or limited) is expected on that emulator. It is not listed below.

## How to file the next one

Use this shape. Keep it short.

### Title

What is wrong, in one line.

### Severity

Blocker (cannot use the app, crash, ANR), major (paywall or back navigation is wrong), minor (copy or layout).

### Steps

1. Cold start `com.zipo.interviewproject` on the Pixel 9 Pro Play emulator, not signed in to Play.
2. …

### Expected

What the screen should show.

### Actual

What it showed. Attach `artifacts/<test>/screenshot.png` and `logcat.txt`.

## Check these on a signed-in device

These were not run. They are the gap, not bugs.

- Download shows a real price or trial, not only the unsigned error.
- Cancelling the Play sheet returns to the main screen with Download still enabled.
- A license-tester purchase unlocks whatever Download promised, and a second launch keeps that state.

After the first local run, `artifacts/paywall-last.json` has the texts the paywall actually showed. File a bug from that file only when the text is blank, the process died, or the app claims a purchase that nobody confirmed.
