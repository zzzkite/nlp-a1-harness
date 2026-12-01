import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const step1 = path.join(root, '..', 'step1');

function loadEnv(file) {
  const env = {};
  const p = path.join(step1, file);
  if (!fs.existsSync(p)) return env;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

const sample = path.join(step1, 'trials', '2026-11-26T03-28-02-013Z_api_glm-4.7-flash', 'shots', 'frame_0.png');
const dataUrl = 'data:image/png;base64,' + fs.readFileSync(sample).toString('base64');
const userContent = [
  { type: 'text', text: 'What object is mainly visible in this image? Answer with one noun only.' },
  { type: 'image_url', image_url: { url: dataUrl } }
];

const providers = [
  { name: 'deepseek', env: loadEnv('.env'), vision: null },
  { name: 'glm', env: loadEnv('.env.glm'), vision: null },
  { name: 'qwen', env: loadEnv('.env.qwen'), vision: null }
];

for (const p of providers) {
  const { A1_API_KEY: key, A1_API_BASE: base, A1_MODEL: model } = p.env;
  if (!key || !base || !model) { console.log(`${p.name}: no config`); continue; }
  console.log(`\n=== ${p.name} (${model}) ===`);
  try {
    const resp = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model, temperature: 0, max_tokens: 64,
        messages: [{ role: 'user', content: userContent }]
      })
    });
    const text = await resp.text();
    if (!resp.ok) { console.log(`HTTP ${resp.status}: ${text.slice(0, 300)}`); continue; }
    const data = JSON.parse(text);
    const msg = data.choices?.[0]?.message || {};
    console.log(`content: ${JSON.stringify(msg.content)?.slice(0, 200)}`);
    if (msg.reasoning_content) console.log(`reasoning_len: ${msg.reasoning_content.length}`);
    console.log(`usage: ${JSON.stringify(data.usage)}`);
  } catch (e) {
    console.log(`ERROR: ${e.message}`);
  }
}
