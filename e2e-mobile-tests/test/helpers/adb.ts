import { execFile } from 'node:child_process';

export interface AdbResult {
  code: number;
  stdout: string;
  stderr: string;
}

/** Serial of the device under test: the same udid the WDIO session uses. */
export function deviceSerial(): string {
  return process.env.ANDROID_UDID || 'emulator-5554';
}

/**
 * Runs `adb -s <serial> …`. Resolves with the exit code instead of throwing, so callers decide what a non-zero
 * code means; rejects only when adb itself cannot be started. Used where Appium has no command: logcat with a
 * clear, airplane mode, and the crash / ANR self-check.
 */
export function adb(args: string[], timeout = 20000): Promise<AdbResult> {
  return new Promise((resolve, reject) => {
    execFile(
      'adb',
      ['-s', deviceSerial(), ...args],
      { timeout, maxBuffer: 16 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        const out = stdout?.toString() ?? '';
        const err = stderr?.toString() ?? '';
        if (!error) {
          resolve({ code: 0, stdout: out, stderr: err });
          return;
        }
        if (typeof error.code === 'number') {
          resolve({ code: error.code, stdout: out, stderr: err || error.message });
          return;
        }
        reject(error);
      }
    );
  });
}
