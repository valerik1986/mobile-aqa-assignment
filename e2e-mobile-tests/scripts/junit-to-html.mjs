import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const junitDir = path.join(root, 'reports', 'junit');
const target = path.join(root, 'reports', 'index.html');

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function casesFrom(xml) {
  const cases = [];
  const pattern = /<testcase\b([^>]*)>([\s\S]*?)<\/testcase>|<testcase\b([^>]*)\/>/g;
  for (const match of xml.matchAll(pattern)) {
    const attrs = match[1] || match[3] || '';
    const body = match[2] || '';
    const name = /name="([^"]*)"/.exec(attrs)?.[1] ?? 'test';
    const classname = /classname="([^"]*)"/.exec(attrs)?.[1] ?? '';
    const failed = body.includes('<failure') || body.includes('<error');
    const message = /message="([^"]*)"/.exec(body)?.[1] ?? '';
    cases.push({ name, classname, failed, message });
  }
  return cases;
}

let xml = '';
try {
  const files = (await readdir(junitDir)).filter((file) => file.endsWith('.xml'));
  for (const file of files) {
    xml += await readFile(path.join(junitDir, file), 'utf8');
  }
} catch {
  xml = '';
}

const cases = casesFrom(xml);
const failed = cases.filter((item) => item.failed).length;
const rows = cases.length
  ? cases
      .map((item) => {
        const status = item.failed ? 'failed' : 'passed';
        return `<tr><td>${status}</td><td>${escapeHtml(item.classname)}</td><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.message)}</td></tr>`;
      })
      .join('\n')
  : '<tr><td colspan="4">No JUnit results yet.</td></tr>';

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Android E2E report</title>
  <style>
    body { font-family: Georgia, serif; margin: 2rem; color: #1c1917; }
    table { border-collapse: collapse; width: 100%; }
    td, th { border-bottom: 1px solid #d6d3d1; text-align: left; padding: 0.4rem; vertical-align: top; }
    td:first-child { font-family: ui-monospace, monospace; }
  </style>
</head>
<body>
  <h1>Android E2E</h1>
  <p>${cases.length} tests, ${failed} failed. Screenshots and logcat are under artifacts/ when a test fails.</p>
  <table>
    <thead><tr><th>Status</th><th>Suite</th><th>Test</th><th>Message</th></tr></thead>
    <tbody>
      ${rows}
    </tbody>
  </table>
</body>
</html>
`;

await mkdir(path.dirname(target), { recursive: true });
await writeFile(target, html);
console.log(`Wrote ${target}`);
