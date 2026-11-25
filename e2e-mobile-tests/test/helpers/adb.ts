import { execFile } from 'node:child_process';

export interface AdbResult {
  code: number;
  stdout: string;
  stderr: string;
}

export function deviceSerial(): string {
  return process.env.ANDROID_UDID || 'emulator-5554';
}

export function adb(args: string[], timeout = 20000): Promise<AdbResult> {
  const serial = deviceSerial();
  return new Promise((resolve, reject) => {
    execFile(
      'adb',
      ['-s', serial, ...args],
      { timeout, maxBuffer: 12 * 1024 * 1024, windowsHide: true },
      (error, stdout, stderr) => {
        const out = stdout?.toString() ?? '';
        const err = stderr?.toString() ?? '';
        if (!error) {
          resolve({ code: 0, stdout: out, stderr: err });
          return;
        }
        const code = typeof error.code === 'number' ? error.code : undefined;
        if (code !== undefined) {
          resolve({ code, stdout: out, stderr: err || error.message });
          return;
        }
        reject(error);
      },
    );
  });
}
