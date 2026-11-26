# AI prompts

Two kinds of AI use: AI that **wrote code** (a coding agent, prompts in part 1), and AI that **runs inside the framework** (the failure note, prompt in part 2).

## 1. Prompts to the coding agent

The suite was built with coding agents in two sessions. Their output was reviewed and run on the emulator before each commit; nothing below was committed unrun.

### Session 1 — first version (Cursor agent)

The emulator was not reachable from that session, so the agent wrote the plan and the suite without seeing the app. The plan was committed before the tests. Its guesses (a Google Play billing sheet, a single Download button found by text) turned out wrong; session 2 replaced them.

```text
Build a WDIO and Appium UiAutomator2 suite for a three-screen Android app
(splash, main with Download, paywall) in the layout of the team's other mobile suite:
specs, page objects, locators, helpers, data.
Session: Pixel 9 Pro, emulator-5554, Android 16,
package com.zipo.interviewproject, activity SplashActivity,
noReset true, autoGrantPermissions true.
Do not complete a purchase. An unsigned Play emulator may show an error
or limited prices; assert that a billing surface appears and that Back
returns to Download. Fail the test on a crash or ANR, and save a screenshot
and logcat. Do not use fixed sleeps. Commit the test plan before the tests.
```

### Session 2 — exploration and rewrite (Claude Code)

The task prompt, translated from Russian; the assignment text was attached as screenshots:

```text
Here is the take-home assignment (see the screenshots). Do it and cover every point.
The project for it is C:\Projects\TestProject.
Use the team's other mobile suite (a local project) as the model for structure, code style and the style of the autotests.
You can run the app on the emulator if you need to. Session:
{ platformName: Android, automationName: UiAutomator2, deviceName: Pixel 9 Pro,
  udid: emulator-5554, platformVersion: 16, appPackage: com.zipo.interviewproject,
  appActivity: com.zipo.interviewproject.SplashActivity, noReset: true, autoGrantPermissions: true }
```

What the agent did with it, in order, so the result can be checked against the prompt:

1. Read the existing suite and the reference suite (base page, locators with "checked in page source" notes, data files, `Pages` getters, `[UC-…][TC-…]` titles).
2. Explored the app on the emulator with `adb` and `uiautomator dump`, then with a throw-away WebdriverIO script: toasts, every row, a 40 ms double tap, rotation, Back and Home on the splash, airplane mode, font scale 2.0. Read string resources and layouts from the APK with `aapt2`.
3. Revised the test plan and committed it before any test code changed.
4. Rewrote locators, page objects and specs against the real hierarchy; added the crash guard, the self-check suite and the report.
5. Ran the default suite four times, the known-bugs suite and the self-check on the emulator. One run failed on the stopwatch launch check; the agent replaced the stopwatch with the system's own launch timing.

Where the agent's output was **not** trusted without a check: every locator was taken from a page-source dump, not guessed; every bug was reproduced on the device and has a screenshot, a log line or a test; crash and ANR detection is proven by causing a real crash and a real ANR (`TC-SELF-*`), not only by unit tests on sample lines.

## 2. Prompt inside the framework: the failure note

When a test fails, `test/helpers/failure-artifacts.ts` writes `summary.md` with local rules (`test/ai/analysis.ts`): failure class, likely owner, the app ids on screen, notable log lines, next step. If `AI_API_KEY` is set, `test/ai/summarize-failure.ts` adds a short model note. Any OpenAI-compatible chat completions endpoint works (`AI_BASE_URL`, `AI_MODEL`).

System message (`FAILURE_SYSTEM_PROMPT` in `test/ai/analysis.ts`):

```text
You help a mobile QA engineer read one failed Android UI test.
You receive a local classification, the assertion error, a redacted logcat excerpt, and a slice of the UI hierarchy.
Reply in under 120 words, as plain text.
First line: "Agree" or "Disagree" with the local class, and why in one sentence.
Then the single most likely cause and the one file the engineer should open first.
Do not invent UI steps, screens, or log lines that are not in the input.
Do not repeat emails, tokens, or account ids.
If the local class is crash or anr, it is a product problem: do not call it a test problem or a flake.
```

User message, built per failure (each part redacted, then cut to size):

```text
Local summary:
<summary.md written by the local rules>

Error:
<assertion message, first 2000 characters>

Logcat excerpt:
<last 8000 characters of this test's logcat>

Hierarchy text sample:
<first 6000 characters of page-source.xml>

Locator candidates:
<top 8 candidates ranked locally from the hierarchy>
```

Guards, all covered by `npm run test:unit`: nothing is sent without `AI_API_KEY`; emails and keys are redacted before sending; a note that calls a crash or ANR a "flaky test" is kept but marked rejected; an HTTP error keeps the local summary; the screenshot is never sent.
