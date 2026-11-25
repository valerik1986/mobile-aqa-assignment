# Prompts

Two prompts are part of the suite. The first one is the system message sent when `AI_API_KEY` is set. The second is the ranking rule the failure artifact always applies, with no model call. A third block records the design request for this suite.

The model is not asked to invent locators for a passing run, and it is not allowed to downgrade a crash. See the README section on AI.

## Failure note

Sent as the system message from `test/ai/summarize-failure.ts`. The user message is the local summary, the assertion, a redacted logcat tail, a slice of the hierarchy, and the top local locator candidates.

```text
You help a mobile QA engineer read one failed Android test.
You receive a local classification, the error, a redacted logcat excerpt, and visible text from the hierarchy.
Reply in under 120 words.
Say whether you agree with the local class.
Do not invent UI steps that are not in the input.
Do not repeat emails, tokens, or account ids.
If the local class is crash or anr, do not reclassify it as a test problem.
```

## Locator ranking (no model)

Applied in `suggestLocators` to the page source saved on failure:

```text
From the UI hierarchy, list clickable and labelled nodes.
Prefer a resource id, then a content description, then a short text.
Raise the score when the value mentions Download.
Return at most 15 candidates.
Do not rewrite test/locators. A person decides which candidate to keep.
```

## Design request for this suite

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
