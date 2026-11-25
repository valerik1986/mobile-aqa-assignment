// JUnit XML (reports/junit) → reports/index.html: one row per test; a failed row links to its screenshot,
// logcat and summary in artifacts/<test>/ and shows the first lines of summary.md.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const junitDir = path.join(root, 'reports', 'junit');
const target = path.join(root, 'reports', 'index.html');

/** Same rule as safeName() in test/helpers/failure-artifacts.ts (checked by scripts/framework.check.ts). */
export function safeName(value) {
  return value.replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'test';
}

function decode(value) {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeHtml(value) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function casesFrom(xml) {
  const cases = [];
  const pattern = /<testcase\b([^>]*?)(?:\/>|>([\s\S]*?)<\/testcase>)/g;
  for (const match of xml.matchAll(pattern)) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    // (?:^|\s): "name" must not match inside "classname"
    const attr = (name) => decode(new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(attrs)?.[1] ?? '');
    const failed = /<(failure|error)\b/.test(body);
    const skipped = /<skipped\b/.test(body);
    const message = decode(/<(?:failure|error)\b[^>]*message="([^"]*)"/.exec(body)?.[1] ?? '');
    cases.push({
      name: attr('name'),
      suite: attr('classname'),
      time: Number(attr('time') || 0),
      status: failed ? 'failed' : skipped ? 'skipped' : 'passed',
      message,
    });
  }
  return cases;
}

async function artifactCell(name) {
  const dir = path.join(root, 'artifacts', safeName(name));
  if (!existsSync(dir)) return '';
  const rel = `../artifacts/${safeName(name)}`;
  const links = ['screen.png', 'logcat.txt', 'summary.md', 'page-source.xml', 'meta.txt']
    .filter((file) => existsSync(path.join(dir, file)))
    .map((file) => `<a href="${rel}/${file}">${file}</a>`)
    .join(' · ');
  let summary = '';
  try {
    summary = (await readFile(path.join(dir, 'summary.md'), 'utf8'))
      .split('\n')
      .filter((line) => /^- (Class|Likely owner|Next step):/.test(line))
      .join('\n');
  } catch {
    summary = '';
  }
  const shot = existsSync(path.join(dir, 'screen.png')) ? `<a href="${rel}/screen.png"><img src="${rel}/screen.png" alt="screenshot"></a>` : '';
  return `${links}<pre>${escapeHtml(summary)}</pre>${shot}`;
}

async function main() {
  let xml = '';
  try {
    for (const file of (await readdir(junitDir)).filter((f) => f.endsWith('.xml'))) {
      xml += await readFile(path.join(junitDir, file), 'utf8');
    }
  } catch {
    xml = '';
  }
  const cases = casesFrom(xml);
  const count = (status) => cases.filter((c) => c.status === status).length;
  const rows = [];
  for (const c of cases) {
    const details = c.status === 'failed' ? `<pre>${escapeHtml(c.message)}</pre>${await artifactCell(c.name)}` : '';
    rows.push(
      `<tr class="${c.status}"><td>${c.status}</td><td>${escapeHtml(c.suite)}</td><td>${escapeHtml(c.name)}</td><td>${c.time.toFixed(1)} s</td><td>${details}</td></tr>`
    );
  }
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Android E2E report</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 2rem; color: #1c1917; }
  table { border-collapse: collapse; width: 100%; }
  td, th { border-bottom: 1px solid #d6d3d1; text-align: left; padding: .4rem; vertical-align: top; }
  tr.failed td:first-child { color: #b91c1c; font-weight: 600; }
  tr.passed td:first-child { color: #15803d; }
  tr.skipped td:first-child { color: #78716c; }
  pre { white-space: pre-wrap; margin: .3rem 0; font-size: 12px; }
  img { max-height: 320px; border: 1px solid #d6d3d1; }
</style>
</head>
<body>
<h1>Android E2E</h1>
<p>${cases.length} tests: ${count('passed')} passed, ${count('failed')} failed, ${count('skipped')} skipped. Generated ${new Date().toISOString()}.</p>
<table>
<thead><tr><th>Status</th><th>Suite</th><th>Test</th><th>Time</th><th>Failure</th></tr></thead>
<tbody>
${rows.join('\n') || '<tr><td colspan="5">No JUnit results.</td></tr>'}
</tbody>
</table>
</body>
</html>
`;
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, html);
  console.log(`📄 Report → ${target}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
