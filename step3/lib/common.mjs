import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const BASE = path.join(root, '..');
export const step1 = path.join(BASE, 'step1');
export const harnessRoot = path.join(BASE, 'a1-mini-demo');

export const PROVIDER_ENV = { deepseek: '.env', glm: '.env.glm', qwen: '.env.qwen' };
export const CALLS_PER_CONDITION = 3;

export function loadEnv(file) {
  const env = {};
  const p = path.join(step1, file);
  if (!fs.existsSync(p)) return env;
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}

export function providerConfig(provider) {
  const cfg = loadEnv(PROVIDER_ENV[provider]);
  if (!cfg.A1_API_KEY) throw new Error(`no key for ${provider}`);
  return {
    key: cfg.A1_API_KEY,
    base: cfg.A1_API_BASE || 'https://api.openai.com/v1',
    model: cfg.A1_MODEL || 'gpt-4o-mini'
  };
}

const PROMPT_ALIAS = { main: 'main', animal: 'variant_animal', vehicle: 'variant_vehicle', variant_animal: 'variant_animal', variant_vehicle: 'variant_vehicle' };
export function readPrompt(name) {
  const file = PROMPT_ALIAS[name] || name;
  return fs.readFileSync(path.join(root, 'prompts', `${file}.txt`), 'utf8');
}

export function sha(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

export function localize(html) {
  let out = html
    .replace(/https:\/\/unpkg\.com\/three@[\d.]+\/build\/three\.module\.js/g, './vendor/three.module.js')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/build\/three\.module\.js/g, './vendor/three.module.js')
    .replace(/https:\/\/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js\/[\d.]+\/three\.min\.js/g, './vendor/three.module.js')
    .replace(/https:\/\/unpkg\.com\/three@[\d.]+\/examples\/jsm\//g, './vendor/addons/')
    .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\/examples\/jsm\//g, './vendor/addons/');
  if (!out.includes('importmap') && /<script type="module">/.test(out)) {
    out = out.replace('<script type="module">', '<script type="importmap">{"imports":{"three":"./vendor/three.module.js","three/addons/":"./vendor/addons/"}}</script>\n    <script type="module">');
  }
  return out;
}

export function extractHtml(content) {
  const fenced = content.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1];
  const whole = content.match(/<!DOCTYPE[\s\S]*?<\/html>/i);
  if (whole) return whole[0];
  const start = content.search(/<!DOCTYPE|<html/i);
  return start >= 0 ? content.slice(start) : content;
}

export function copyVendorTo(dir) {
  const vendorDir = path.join(dir, 'vendor', 'addons', 'controls');
  fs.mkdirSync(vendorDir, { recursive: true });
  fs.copyFileSync(path.join(harnessRoot, 'node_modules', 'three', 'build', 'three.module.js'), path.join(dir, 'vendor', 'three.module.js'));
  fs.copyFileSync(path.join(harnessRoot, 'node_modules', 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'), path.join(vendorDir, 'OrbitControls.js'));
}

export function runHarness(htmlPath, outDir) {
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  const runner = spawnSync(process.execPath, [path.join(harnessRoot, 'runner.mjs'), htmlPath], {
    cwd: harnessRoot, env: { ...process.env, A1_OUT_DIR: outDir }, encoding: 'utf8', timeout: 120000
  });
  const reportPath = path.join(outDir, 'report.json');
  const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : { error: 'harness failed', stderr: runner.stderr?.slice(0, 500) };
  return { report, status: runner.status, stdout: runner.stdout || '', stderr: runner.stderr || '' };
}

export function gateSummary(report) {
  if (!report || report.error) return null;
  const g = report.gates || {};
  return {
    launch: !!g.G1_launch,
    console: !!g.G2_console,
    render: !!g.G3_render,
    controls: !!g.G4_controls,
    compliant: !!g.G5_compliant,
    passed: Object.values(g).filter(Boolean).length,
    allPass: Object.keys(g).length === 5 && Object.values(g).every(Boolean),
    launchSuccess: report.launchSuccess,
    pageErrors: (report.pageErrors || []).length,
    consoleErrors: (report.consoleErrors || []).length,
    pageErrorTexts: report.pageErrors || [],
    drawCalls: report.diagnostics?.webglDrawCalls ?? report.checks?.drawCalls ?? 0,
    triangles: report.diagnostics?.webglTriangles ?? report.checks?.triangles ?? 0,
    distinctFrames: report.diagnostics?.distinctFrames ?? null,
    cameraMoved: report.checks?.cameraMoved ?? false
  };
}
