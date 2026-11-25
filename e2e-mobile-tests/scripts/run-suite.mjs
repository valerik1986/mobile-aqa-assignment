// One command for a local run: installs dependencies on the first run, checks that the device is online,
// runs WDIO (which starts Appium), and writes reports/index.html even when tests fail.
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const extra = process.argv.slice(2);
const serial = process.env.ANDROID_UDID || 'emulator-5554';

function run(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: root, stdio: 'inherit', env: process.env, shell: process.platform === 'win32' && command === 'npm' });
    child.on('error', () => resolve(1));
    child.on('close', (code) => resolve(code ?? 1));
  });
}

if (!fs.existsSync(path.join(root, 'node_modules', '@wdio', 'cli'))) {
  console.log('First run: installing dependencies (npm install)…');
  // npm install, not npm ci: npm 11 rejects a lock file made on another OS because of the optional
  // platform packages of sharp (an Appium dependency); the lock file still pins every version
  const code = await run('npm', ['install', '--no-audit', '--no-fund']);
  if (code !== 0) process.exit(code);
}

const devices = await new Promise((resolve) => {
  execFile('adb', ['devices'], { timeout: 15000, windowsHide: true }, (error, stdout) => {
    if (error && !stdout) {
      console.error('adb is not available. Install Android platform-tools and put adb on PATH.');
      process.exit(1);
    }
    resolve(String(stdout));
  });
});

const online = devices
  .split('\n')
  .map((line) => line.trim())
  .some((line) => line.startsWith(serial) && line.endsWith('device'));

if (!online) {
  console.error(`No online device "${serial}". Boot the emulator, or set ANDROID_UDID.\n${devices.trim()}`);
  process.exit(1);
}

// WDIO starts its own Appium on 4723; a leftover server there takes the sessions and fails them obscurely
const portBusy = await new Promise((resolve) => {
  const socket = net.connect({ host: '127.0.0.1', port: 4723 }, () => {
    socket.destroy();
    resolve(true);
  });
  socket.on('error', () => resolve(false));
});
if (portBusy) {
  console.error('Port 4723 is in use (a running Appium?). Stop it: WDIO starts its own Appium for the run.');
  process.exit(1);
}

const wdio = path.join(root, 'node_modules', '@wdio', 'cli', 'bin', 'wdio.js');
const code = await run(process.execPath, [wdio, 'run', './wdio.conf.ts', ...extra]);
await run(process.execPath, [path.join(root, 'scripts', 'junit-to-html.mjs')]);
process.exit(code);
