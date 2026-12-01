import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// ---------------------------------------------------------------------------
// Step 2: repair-loop validation with configurable feedback types.
//   --feedback=error  browser errors only
//   --feedback=diag   errors + structured rendered diagnostics (default)
//   --feedback=image  errors + diagnostics + screenshot (vision models only)
// ---------------------------------------------------------------------------

const root = path.dirname(fileURLToPath(import.meta.url));
const step1 = path.join(root, '..', 'step1');
const harnessRoot = path.join(step1, '..', 'a1-mini-demo');
const prompt = fs.readFileSync(path.join(step1, 'prompt.txt'), 'utf8');

const args = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));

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

const PROVIDER_ENV = { deepseek: '.env', glm: '.env.glm', qwen: '.env.qwen' };
const provider = args.provider || 'deepseek';
const cfg = loadEnv(PROVIDER_ENV[provider] || PROVIDER_ENV.deepseek);
const key = cfg.A1_API_KEY;
const base = cfg.A1_API_BASE || 'https://api.openai.com/v1';
const model = cfg.A1_MODEL || 'gpt-4o-mini';
if (!key) { console.error(`[repair] no key for provider ${provider}`); process.exit(1); }

let feedback = ['error', 'diag', 'image'].includes(args.feedback) ? args.feedback : 'diag';
const visionSupported = provider === 'deepseek';
if (feedback === 'image' && !visionSupported) {
  console.warn(`[repair] ${provider}/${model} cannot view images; downgrading feedback=image -> diag`);
  feedback = 'diag';
}

const v1Trial = args.v1 || path.join(step1, 'trials', '2026-11-26T03-26-46-470Z_api_glm-4-flash');
const v1HtmlPath = path.join(v1Trial, 'candidate.html');
// step1 trials 把 report 放在 trial 根；step2 的 repair trial 放在 round_N/harness/。
// 按存在性依次回退，使 --v1 可指向任一步骤的 artifact。
const reportCandidates = [
  path.join(v1Trial, 'report.json'),
  path.join(v1Trial, 'harness', 'report.json')
];
let v1ReportPath = reportCandidates.find(p => fs.existsSync(p)) || reportCandidates[0];
if (!fs.existsSync(v1HtmlPath)) { console.error(`[repair] v1 not found: ${v1HtmlPath}`); process.exit(1); }

// Old trials predate the diagnostics upgrade. Re-run the enhanced harness on
// the v1 artifact so before/after evidence uses the same measurement protocol.
if (!fs.existsSync(v1ReportPath) || !JSON.parse(fs.readFileSync(v1ReportPath, 'utf8')).diagnostics) {
  console.log('[repair] v1 report lacks diagnostics; re-running enhanced harness on v1...');
  const rerunDir = path.join(v1Trial, 'harness_rerun');
  const run = spawnSync(process.execPath, [path.join(harnessRoot, 'runner.mjs'), v1HtmlPath], {
    cwd: harnessRoot, env: { ...process.env, A1_OUT_DIR: rerunDir }, encoding: 'utf8'
  });
  if (run.status !== 0) console.warn(`[repair] v1 rerun nonzero: ${run.stderr?.slice(0, 200) || ''}`);
  v1ReportPath = path.join(rerunDir, 'report.json');
}

const v1Html = fs.readFileSync(v1HtmlPath, 'utf8');
const v1Report = JSON.parse(fs.readFileSync(v1ReportPath, 'utf8'));

const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const trialDir = path.join(root, 'trials', `${timestamp}_repair_${provider}_${feedback}_${model.replace(/[^a-zA-Z0-9._-]/g, '_')}`);
const rounds = Number(args.rounds || 1);
fs.mkdirSync(trialDir, { recursive: true });

function localize(html) {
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

function extractHtml(content) {
  const fenced = content.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced) return fenced[1];
  const whole = content.match(/<!DOCTYPE[\s\S]*?<\/html>/i);
  if (whole) return whole[0];
  const start = content.search(/<!DOCTYPE|<html/i);
  return start >= 0 ? content.slice(start) : content;
}

async function complete(messages) {
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, temperature: 0, max_tokens: 8192, messages })
  });
  const text = await resp.text();
  if (!resp.ok) throw new Error(`API ${resp.status}: ${text.slice(0, 400)}`);
  return JSON.parse(text);
}

async function callWithContinuation(messages) {
  let data = await complete(messages);
  let content = data.choices?.[0]?.message?.content || '';
  let finish = data.choices?.[0]?.finish_reason || null;
  let roundsUsed = 0;
  while ((finish === 'length' || !/<\/html>/i.test(content)) && roundsUsed < 6 && base.includes('deepseek.com')) {
    roundsUsed++;
    const next = await complete([...messages, { role: 'assistant', content, prefix: true }]);
    content += next.choices?.[0]?.message?.content || '';
    finish = next.choices?.[0]?.finish_reason || null;
  }
  return { content, finish, roundsUsed };
}

function runHarness(htmlPath, outDir) {
  fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });
  const runner = spawnSync(process.execPath, [path.join(harnessRoot, 'runner.mjs'), htmlPath], {
    cwd: harnessRoot, env: { ...process.env, A1_OUT_DIR: outDir }, encoding: 'utf8'
  });
  return { stdout: runner.stdout || '', stderr: runner.stderr || '', status: runner.status };
}

function copyVendorTo(dir) {
  const vendorDir = path.join(dir, 'vendor', 'addons', 'controls');
  fs.mkdirSync(vendorDir, { recursive: true });
  fs.copyFileSync(path.join(harnessRoot, 'node_modules', 'three', 'build', 'three.module.js'), path.join(dir, 'vendor', 'three.module.js'));
  fs.copyFileSync(path.join(harnessRoot, 'node_modules', 'three', 'examples', 'jsm', 'controls', 'OrbitControls.js'), path.join(vendorDir, 'OrbitControls.js'));
}

function gateSummary(reportPath) {
  if (!fs.existsSync(reportPath)) return null;
  const r = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  return {
    launchSuccess: r.launchSuccess,
    pageErrors: (r.pageErrors || []).length,
    consoleErrors: (r.consoleErrors || []).length,
    cameraMoved: r.checks?.cameraMoved ?? false,
    drawCalls: r.diagnostics?.webglDrawCalls ?? r.checks?.drawCalls ?? null,
    triangles: r.diagnostics?.webglTriangles ?? r.checks?.triangles ?? null,
    distinctFrames: r.diagnostics?.distinctFrames ?? null,
    gates: r.gates || null,
    shots: (r.shots || []).length,
    pageErrorTexts: r.pageErrors || []
  };
}

function evidenceText(reportPath, mode) {
  const r = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const parts = [];
  parts.push('Browser errors:');
  const errs = [...(r.pageErrors || []), ...(r.consoleErrors || [])];
  parts.push(errs.length ? errs.map(e => `- ${e}`).join('\n') : '- (none)');
  if (mode !== 'error') {
    parts.push('Rendered diagnostics (measured by the harness in an isolated browser):');
    parts.push(JSON.stringify({
      gates: r.gates,
      webglDrawCalls: r.diagnostics?.webglDrawCalls,
      webglTriangles: r.diagnostics?.webglTriangles,
      animationFrames: r.diagnostics?.animationFrames,
      distinctFrames: r.diagnostics?.distinctFrames,
      adjacentFrameDiffRatios: r.diagnostics?.adjacentFrameDiffRatios,
      cameraDragDiffRatio: r.diagnostics?.cameraDragDiffRatio,
      sourceViolations: r.diagnostics?.sourceViolations
    }, null, 2));
  }
  return parts.join('\n');
}

function pickShot(reportPath) {
  const r = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  const names = (r.shots || []).filter(s => /camera_replay|frame_0/.test(s));
  // report.json 的 shots 是相对 step1 的路径（如 ../step1/trials/.../frame_0.png）。
  // 先按 step1 解析；若 --v1 指向其它目录，再按 report 所在目录解析，保证通用。
  const bases = [step1, path.dirname(path.dirname(reportPath))];
  for (const s of [...names, ...(r.shots || [])]) {
    for (const base of bases) {
      const p = path.resolve(base, s);
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

console.log('[repair] config:', JSON.stringify({ provider, model, feedback, rounds, v1: path.basename(v1Trial) }));

const promptHash = crypto.createHash('sha256').update(prompt).digest('hex');
const trace = {
  provider, model, feedback, rounds,
  prompt_sha256: promptHash,
  v1: { path: path.relative(step1, v1HtmlPath), gates: gateSummary(v1ReportPath) },
  iterations: []
};

let currentReportPath = v1ReportPath;

for (let i = 1; i <= rounds; i++) {
  const iterDir = path.join(trialDir, `round_${i}`);
  fs.mkdirSync(iterDir, { recursive: true });

  const parts = [
    'You are fixing a broken single-file three.js HTML scene.',
    'TASK (must still be satisfied exactly):', prompt,
    '',
    evidenceText(currentReportPath, feedback),
    '',
    'Broken HTML (current version):',
    fs.readFileSync(i === 1 ? v1HtmlPath : path.join(trialDir, `round_${i - 1}`, 'candidate.html'), 'utf8'),
    '',
    'Return ONE complete, runnable HTML file that fixes the problems and satisfies the task.',
    'Keep all geometry procedural. No SVG, no 2D canvas, no external models.',
    'Return only the HTML inside a single ```html code block.'
  ];

  if (feedback === 'image') {
    parts.push('The attached screenshot is the rendered evidence from the isolated browser. Use it to judge visual problems.');
  }

  const shot = feedback === 'image' ? pickShot(currentReportPath) : null;
  const userContent = shot
    ? [{ type: 'text', text: parts.join('\n') }, { type: 'image_url', image_url: { url: 'data:image/png;base64,' + fs.readFileSync(shot).toString('base64') } }]
    : parts.join('\n');

  let result;
  try {
    result = await callWithContinuation([{ role: 'user', content: userContent }]);
  } catch (e) {
    console.error(`[repair] round ${i} API error: ${e.message}`);
    process.exit(1);
  }

  fs.writeFileSync(path.join(iterDir, 'response.txt'), result.content, 'utf8');
  const fixedHtml = localize(extractHtml(result.content));
  fs.writeFileSync(path.join(iterDir, 'candidate.html'), fixedHtml, 'utf8');
  copyVendorTo(iterDir);

  const harnessOutDir = path.join(iterDir, 'harness');
  const run = runHarness(path.join(iterDir, 'candidate.html'), harnessOutDir);
  process.stdout.write(run.stdout);
  if (run.stderr) process.stderr.write(run.stderr);

  fs.writeFileSync(path.join(iterDir, 'meta.json'), JSON.stringify({
    round: i, model, provider, feedback,
    finish_reason: result.finish, continuations: result.roundsUsed,
    prompt_sha256: promptHash,
    screenshot_used: shot ? path.basename(shot) : null
  }, null, 2), 'utf8');

  const gates = gateSummary(path.join(harnessOutDir, 'report.json'));
  trace.iterations.push({ round: i, gates, finish: result.finish, continuations: result.roundsUsed });
  console.log(`[repair] round ${i} gates:`, JSON.stringify(gates));

  currentReportPath = path.join(harnessOutDir, 'report.json');
}

const before = trace.v1.gates || {};
const after = trace.iterations.at(-1)?.gates || {};
const beforeErrs = (before.pageErrors || 0) + (before.consoleErrors || 0);
const afterErrs = (after.pageErrors || 0) + (after.consoleErrors || 0);
const allGates = g => !!(g?.gates && Object.values(g.gates).every(Boolean));
trace.summary = {
  before,
  after,
  errorCount: { before: beforeErrs, after: afterErrs },
  controls: { before: before.cameraMoved, after: after.cameraMoved },
  allGates: { before: allGates(before), after: allGates(after) },
  improved: !!(
    after.launchSuccess &&
    afterErrs <= beforeErrs &&
    (afterErrs < beforeErrs || after.cameraMoved === true || (after.drawCalls || 0) > (before.drawCalls || 0))
  )
};
fs.writeFileSync(path.join(trialDir, 'trace.json'), JSON.stringify(trace, null, 2), 'utf8');
console.log('[repair] trial:', path.relative(root, trialDir).replaceAll('\\', '/'));
console.log('[repair] summary:', JSON.stringify(trace.summary, null, 2));
