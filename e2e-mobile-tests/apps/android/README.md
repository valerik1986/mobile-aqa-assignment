# App binary

`app-debug.apk` is the assignment build (`com.zipo.interviewproject` 1.0, versionCode 1), committed so that CI and a clean emulator can install it. sha256 starts with `6f252a828e0e7b12`.

Appium installs it only when the package is missing or older on the device (`noReset: true`), so a local run uses the app that is already installed. Another build: set `ANDROID_APP` in `.env`.

The self-check suite needs a debuggable build (`run-as` freezes the app to cause an ANR). `app-debug.apk` is one.
