import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

const envFile = path.join(root, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

const harnessRoot = path.join(root, '..', 'a1-mini-demo');
const prompt = fs.readFileSync(path.join(root, 'prompt.txt'), 'utf8');

function extractHtml(content) {
  const fenced = content.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1];
  const whole = content.match(/<!DOCTYPE[\s\S]*?<\/html>/i);
  if (whole) return whole[0];
  const start = content.search(/<!DOCTYPE|<html/i);
  return start >= 0 ? content.slice(start) : content;
}

function localize(html) {
  let out = html
    .replace(/https:\/\/unpkg\.com\/three@[\d.]+\/build\/three\.module\.js/g, './vendor/three.module.js')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\/three\.module\.js/g, './vendor/three.module.js')
    .replace(/https:\/\/unpkg\.com\/three@[\d.]+\/examples\/jsm\//g, './vendor/addons/')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/examples\/jsm\//g, './vendor/addons/');
  if (!out.includes('importmap')) {
    out = out.replace('<script type="module">', '<script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/addons/"}}</script>\n    <script type="module">');
  }
  return out;
}

const mode = process.env.A1_MODE === 'api' ? 'api' : 'mock';
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const modelTag = mode === 'api'
  ? String(process.env.A1_MODEL || 'model').replace(/[^a-zA-Z0-9._-]/g, '_')
  : 'mock';
const trialId = `${timestamp}_${mode}_${modelTag}`;
const trialDir = path.join(root, 'trials', trialId);
const vendorDir = path.join(trialDir, 'vendor', 'addons', 'controls');
fs.mkdirSync(vendorDir, { recursive: true });

const meta = {
  mode,
  trialId,
  timestamp: new Date().toISOString(),
  prompt_sha256: crypto.createHash('sha256').update(prompt).digest('hex'),
  model: null
};

let html;
if (mode === 'api') {
  const key = process.env.A1_API_KEY;
  if (!key) {
    console.error('[smoke] A1_MODE=api requires A1_API_KEY.');
    process.exit(1);
  }
  const base = process.env.A1_API_BASE || 'https://api.openai.com/v1';
  const model = process.env.A1_MODEL || 'gpt-4o-mini';
  meta.model = model;
  async function complete(messages, stop) {
    const resp = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        max_tokens: 8192,
        ...(stop ? { stop } : {}),
        messages
      })
    });
    if (!resp.ok) throw new Error(`API ${resp.status}: ${await resp.text()}`);
    return resp.json();
  }

  let data;
  try {
    data = await complete([{ role: 'user', content: prompt }]);
  } catch (e) {
    console.error(`[smoke] ${e.message}`);
    process.exit(1);
  }
  let content = data.choices?.[0]?.message?.content || '';
  meta.finish_reason = data.choices?.[0]?.finish_reason || null;

  let rounds = 0;
  while ((meta.finish_reason === 'length' || !/<\/html>/i.test(content)) && rounds < 3 && base.includes('deepseek.com/beta')) {
    rounds++;
    const next = await complete([
      { role: 'user', content: prompt },
      { role: 'assistant', content, prefix: true }
    ], ['```']);
    content += next.choices?.[0]?.message?.content || '';
    meta.finish_reason = next.choices?.[0]?.finish_reason || null;
    meta.continuations = rounds;
  }

  fs.writeFileSync(path.join(trialDir, 'response.txt'), content, 'utf8');
  html = localize(extractHtml(content));
} else {
  html = localize(fs.readFileSync(path.join(harnessRoot, 'fixtures', 'candidate.html'), 'utf8'));
  console.warn('[smoke] MOCK mode: artifact is a hand-written baseline, not a model result.');
}

fs.copyFileSync(
  path.join(harnessRoot, 'node_modules', 'three', 'build', 'three.module.js'),
  path.join(trialDir, 'vendor', 'three.module.js')
);
fs.copyFileSync(
  path.join(harnessRoot, 'node_modules', 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'),
  path.join(vendorDir, 'OrbitControls.js')
);

fs.writeFileSync(path.join(trialDir, 'candidate.html'), html, 'utf8');
fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');

const env = { ...process.env, A1_OUT_DIR: trialDir };
const runner = spawnSync(process.execPath, [path.join(harnessRoot, 'runner.mjs'), path.join(trialDir, 'candidate.html')], {
  cwd: harnessRoot,
  env,
  encoding: 'utf8'
});
process.stdout.write(runner.stdout || '');
process.stderr.write(runner.stderr || '');

console.log(`[smoke] trial written to: ${path.relative(root, trialDir).replaceAll('\\', '/')}`);
if (runner.status !== 0) process.exitCode = 1;
