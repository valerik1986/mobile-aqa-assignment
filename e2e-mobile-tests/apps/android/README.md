# App binary

Put the assignment build here as `app-debug.apk`.

The local Pixel 9 Pro session can run without this file when `com.zipo.interviewproject` is already installed and `ANDROID_APP` is unset. GitHub Actions installs this file onto a Play emulator. A secret `ANDROID_APP_URL` is the other way to supply the same APK in CI.
