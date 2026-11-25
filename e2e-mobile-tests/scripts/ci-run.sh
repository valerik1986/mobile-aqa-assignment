#!/usr/bin/env bash
# Runs inside reactivecircus/android-emulator-runner (one call: the action runs each `script:` line as a
# separate shell, so variables and `cd` would not carry over between lines).
set -euo pipefail
cd "$(dirname "$0")/.."

serial=$(adb devices | awk '/^emulator-/{print $1; exit}')
echo "Device: ${serial}, Android $(adb -s "$serial" shell getprop ro.build.version.release | tr -d '\r')"

export ANDROID_UDID="$serial"
export EMULATOR_DEVICE_NAME="$serial"
# Empty = do not pin platformVersion: the matrix decides the API level
export EMULATOR_VERSION=""
export ANDROID_APP="./apps/android/app-debug.apk"
# A software-rendered CI emulator is several times slower than a local one
export E2E_SPLASH_BUDGET_MS="${E2E_SPLASH_BUDGET_MS:-40000}"
export E2E_LAUNCH_BUDGET_MS="${E2E_LAUNCH_BUDGET_MS:-15000}"
export E2E_DEFAULT_TIMEOUT_MS="${E2E_DEFAULT_TIMEOUT_MS:-10000}"

# The default suites plus the self-check (proves crash / ANR detection on this image). Known bugs are not
# run here: they fail by design until fixed.
npm run test:android -- --suite splash --suite main --suite paywall --suite offline --suite selfcheck
