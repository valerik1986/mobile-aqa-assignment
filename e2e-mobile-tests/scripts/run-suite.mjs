import { execFile } from 'node:child_process';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extra = process.argv.slice(2);
const serial = process.env.ANDROID_UDID || 'emulator-5554';

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
      windowsHide: true,
    });
    child.on('error', () => resolve(1));
    child.on('close', (code) => resolve(code ?? 1));
  });
}

function adbDevices() {
  return new Promise((resolve, reject) => {
    execFile('adb', ['devices'], { timeout: 15000, windowsHide: true }, (error, stdout) => {
      if (error && !stdout) {
        reject(error);
        return;
      }
      resolve(stdout?.toString() ?? '');
    });
  });
}

const listed = await adbDevices().catch((error) => {
  console.error('adb is not available. Install platform-tools and boot the Pixel 9 Pro emulator.');
  console.error(String(error.message || error));
  process.exit(1);
});

const online = listed
  .split('\n')
  .map((line) => line.trim())
  .some((line) => line.startsWith(serial) && line.endsWith('device'));

if (!online) {
  console.error(`No online adb device "${serial}".`);
  console.error(listed.trim());
  process.exit(1);
}

const wdioEntry = path.join(root, 'node_modules', '@wdio', 'cli', 'bin', 'wdio.js');
const code = await run(process.execPath, [wdioEntry, 'run', './wdio.conf.ts', ...extra]);
await run(process.execPath, [path.join(root, 'scripts', 'junit-to-html.mjs')]);
process.exit(code);
