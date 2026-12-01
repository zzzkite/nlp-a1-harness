import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const src = path.join(root, 'fixtures', 'candidate.html');
const dstDir = path.join(root, 'artifacts');
const dst = path.join(dstDir, 'candidate.html');
const vendorDir = path.join(dstDir, 'vendor');
const CDN = 'https://unpkg.com/three@0.160.0/build/three.module.js';

fs.mkdirSync(vendorDir, { recursive: true });

// Keep the smoke test deterministic/offline: rewrite the CDN import to a local
// copy of three.js. The benchmark prompt itself still asks for one HTML file.
const threeSrc = path.join(root, 'node_modules', 'three', 'build', 'three.module.js');
if (fs.existsSync(threeSrc)) {
  fs.copyFileSync(threeSrc, path.join(vendorDir, 'three.module.js'));
} else {
  console.warn('[generate] three.js not found; run npm install first.');
}

if (process.env.A1_MODE === 'api') {
  const key = process.env.A1_API_KEY;
  if (!key) {
    console.error('[generate] A1_MODE=api needs A1_API_KEY.');
    process.exit(1);
  }
  const base = process.env.A1_API_BASE || 'https://api.openai.com/v1';
  const model = process.env.A1_MODEL || 'gpt-4o-mini';
  const prompt = fs.readFileSync(path.join(root, 'prompt.txt'), 'utf8');
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature: 0, messages: [{ role: 'user', content: prompt }] })
  });
  if (!resp.ok) {
    console.error(`[generate] API ${resp.status}: ${await resp.text()}`);
    process.exit(1);
  }
  const data = await resp.json();
  const content = data.choices?.[0]?.message?.content || '';
  const match = content.match(/```(?:html)?\s*([\s\S]*?)```/);
  let html = match ? match[1] : content;
  html = html.replaceAll(CDN, './vendor/three.module.js');
  fs.writeFileSync(dst, html, 'utf8');
  console.log(`[generate] API artifact written: ${path.relative(root, dst)} (model=${model})`);
} else {
  const html = fs.readFileSync(src, 'utf8').replaceAll(CDN, './vendor/three.module.js');
  fs.writeFileSync(dst, html, 'utf8');
  console.log(`[generate] mock artifact written: ${path.relative(root, dst)}`);
  console.log('[generate] next: set A1_MODE=api + A1_API_KEY to use a real model.');
}
