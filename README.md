# Mobile QA automation — home assignment

Automated tests for a three-screen Android app (`com.zipo.interviewproject`: splash → list with DOWNLOAD → paywall).

Everything is in [`e2e-mobile-tests/`](e2e-mobile-tests/README.md); the CI workflow is [`.github/workflows/android-e2e.yml`](.github/workflows/android-e2e.yml).

| | |
| --- | --- |
| Decisions, how to run, scaling | [e2e-mobile-tests/README.md](e2e-mobile-tests/README.md) |
| Test plan (committed before the tests) | [e2e-mobile-tests/docs/test-plan.md](e2e-mobile-tests/docs/test-plan.md) |
| Bugs found | [e2e-mobile-tests/docs/bugs.md](e2e-mobile-tests/docs/bugs.md) |
| AI prompts | [e2e-mobile-tests/docs/ai-prompts.md](e2e-mobile-tests/docs/ai-prompts.md) |

Run locally, with an Android emulator booted:

```bash
cd e2e-mobile-tests
npm run test:android
```

The HTML report is `e2e-mobile-tests/reports/index.html` after that run. The folder is gitignored; CI uploads the same file as a job artifact.
