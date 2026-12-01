// One-command environment setup for the A1 harness.
// Installs Node dependencies and a project-local Chromium, and guards against
// drive-letter absolute paths sneaking back into the runners.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const harnessRoot = path.join(root, 'a1-mini-demo');
const browsersDir = path.join(harnessRoot, '.playwright-browsers');
const env = { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browsersDir };
const checkOnly = process.argv.includes('--check-only');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '.playwright-browsers', '_obsolete_archive'].includes(entry.name)) continue;
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function checkPaths() {
  const bad = [];
  for (const file of walk(root).filter((f) => f.endsWith('.mjs'))) {
    const text = fs.readFileSync(file, 'utf8');
    // Ignore URL schemes such as https:// by requiring a non-word char before the drive letter.
    if (/(?<![A-Za-z0-9])[A-Za-z]:[\\/]/.test(text)) bad.push(path.relative(root, file).replace(/\\/g, '/'));
  }
  if (bad.length) {
    console.error('Drive-letter absolute paths found in:');
    for (const f of bad) console.error('  - ' + f);
    process.exit(1);
  }
  console.log('OK: no drive-letter absolute paths in .mjs runners.');
}

function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

checkPaths();
if (checkOnly) process.exit(0);

console.log('Installing dependencies in a1-mini-demo/ ...');
run('npm', ['install'], harnessRoot);
console.log('Installing project-local Chromium ...');
run('npm', ['exec', '--', 'playwright', 'install', 'chromium'], harnessRoot);
console.log('Setup complete. Next: npm run smoke');
