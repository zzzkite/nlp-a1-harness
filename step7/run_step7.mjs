// Step 7 — 高分模板视觉契约实验 runner。
// 固定 main + DeepSeek + 每 cell 3 calls + 10 重复。
// 三臂：E0 无注入 / V 视觉契约 / K3 几何拓扑契约（复用 step6）。
// 生成轮注入对应 system；修复轮统一用 Step5 C 精确几何反馈（G6–G9）。
// 用法：node run_step7.mjs [--arms=E0,V,K3] [--reps=10] [--provider=deepseek] [--force]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  root as step3Root, providerConfig, readPrompt, sha, localize, extractHtml,
  copyVendorTo, runHarness, gateSummary, CALLS_PER_CONDITION
} from '../step3/lib/common.mjs';
import { completeHtml, estimateCost } from '../step3/lib/llm.mjs';
import { visualMetrics } from '../step4/pilot/scripts/visual.mjs';
import { assertGeometry, failingAssertionsText } from '../step5/geo_assert.mjs';
import { assertGeometry6 } from '../step6/geo6_assert.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(step3Root, '..');
const outRoot = path.join(root, 'out');
const trialsRoot = path.join(root, 'trials');
const promptsRoot = path.join(root, 'prompts');
fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(trialsRoot, { recursive: true });

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));
const REPS = Math.max(1, parseInt(argv.reps || '10', 10));
const ONLY = argv.only ? String(argv.only).split(',').map(r => parseInt(r, 10)).filter(n => n >= 1) : null;
const provider = argv.provider || 'deepseek';
const force = argv.force === true;
const cfg = providerConfig(provider);

// 三臂定义：生成轮注入来源。
const INJECT_FILE = {
  V: path.join(promptsRoot, 'V_visual.txt'),
  K3: path.join(projectRoot, 'step6', 'prompts', 'K3_geometry.txt')
};
const ALL_ARMS = ['E0', 'V', 'K3'];
const arms = (argv.arms || ALL_ARMS.join(',')).split(',').filter(a => ALL_ARMS.includes(a));

const promptText = readPrompt('main');
const promptSha = sha(promptText);
const injectTexts = Object.fromEntries(Object.entries(INJECT_FILE).map(([a, f]) => [a, fs.readFileSync(f, 'utf8')]));
const geoFbTpl = fs.readFileSync(path.join(projectRoot, 'step5', 'prompts', 'geo_feedback.txt'), 'utf8');
const templateSha = {
  V_visual: sha(injectTexts.V),
  K3_geometry_step6: sha(injectTexts.K3),
  geo_feedback: sha(geoFbTpl)
};

function injectedSystem(arm) {
  return INJECT_FILE[arm] ? injectTexts[arm].trim() : null;
}

const protocol = {
  createdAt: new Date().toISOString(),
  experiment: 'high-score-visual-contract', step: 7,
  provider, model: cfg.model, apiBase: cfg.base,
  prompt: 'main', prompt_sha256: promptSha,
  arms, reps: REPS, cells: arms.length * REPS,
  callsPerCell: CALLS_PER_CONDITION,
  newCallsPlanned: arms.length * REPS * CALLS_PER_CONDITION,
  armDesign: Object.fromEntries(arms.map(a => [a, {
    type: a === 'E0' ? 'baseline' : a === 'V' ? 'visual_contract' : 'abstract_module_control',
    injection: INJECT_FILE[a] ? path.basename(INJECT_FILE[a]) : null
  }])),
  fixed: 'main prompt + model + 3-call budget + harness/rubric; generation-round injection is the ONLY independent variable; repair rounds always use Step5 C precise geometry feedback (G6-G9).',
  template_sha256: templateSha,
  measurements: ['G1-G5 gates', 'G6-G9 static geometry proxy', 'G10 static camera-composition proxy', 'blind H1/H2'],
  decisiveMetric: 'blind H1/H2 + success (gates 5/5 && H1>=3 && H2>=3); proxies are diagnostic-only, NOT decisive',
  secondaryMetric: 'H2 mean + high-score share (H1+H2>=7)',
  winnerRule: 'V must beat best control (max E0,K3) by >=2 success AND H2>=+0.5; otherwise declare no clear winner',
  proxyWarning: 'G6-G10 are source-code proxies, not rendered truth; saturated in step6.',
  note: 'Fresh batch; no reuse of step6 trial artifacts. K3 contract file is reused verbatim (SHA above), not its outputs.'
};
// 补跑（--only）不覆盖全量 protocol.json，保留原始冻结参数。
if (!ONLY) fs.writeFileSync(path.join(outRoot, 'protocol.json'), JSON.stringify(protocol, null, 2), 'utf8');
const log = e => fs.appendFileSync(path.join(outRoot, 'step7_progress.jsonl'), JSON.stringify(e) + '\n', 'utf8');
if (!ONLY) log({ event: 'start', ...protocol });

function evaluate(html, callDir, rec) {
  fs.writeFileSync(path.join(callDir, 'candidate.html'), html, 'utf8');
  copyVendorTo(callDir);
  const harnessDir = path.join(callDir, 'harness');
  const run = runHarness(path.join(callDir, 'candidate.html'), harnessDir);
  const gates = gateSummary(run.report);
  const visual = visualMetrics(run.report, gates);
  const geo5 = assertGeometry(html);
  const geo6 = assertGeometry6(html);
  rec.gates = gates; rec.visual = visual;
  rec.geo = { ...geo6, geo5, g10: geo6.g10 };
  rec.harnessStatus = run.status;
  return { report: run.report, gates, visual, geo5, geo6 };
}

function geometryFeedback(html, geo5) {
  return geoFbTpl
    .replace('{{TASK}}', promptText)
    .replace('{{GEO_ASSERTIONS}}', failingAssertionsText(geo5))
    .replace('{{HTML}}', html);
}

async function makeCall(messages, temperature, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= 8; attempt++) {
    try {
      const r = await completeHtml(cfg, messages, { temperature, maxContinuations: 6 });
      return { r, cost: estimateCost(provider, r.usage), label, temperature };
    } catch (e) {
      lastError = e;
      const retryable = e.status === 429 || e.status >= 500;
      console.log(`    [${label}] API ${e.status || ''} attempt ${attempt}/8${retryable ? ' retry' : ''}`);
      if (!retryable) break;
      const wait = Math.min(60000, 5000 * attempt) + Math.floor(Math.random() * 3000);
      await new Promise(res => setTimeout(res, wait));
    }
  }
  throw lastError || new Error('API failed');
}

async function runArm(arm, rep) {
  const trialId = `main_${provider}_${arm}_r${rep}`;
  const trialDir = path.join(trialsRoot, trialId);
  const summaryPath = path.join(trialDir, 'summary.json');
  if (fs.existsSync(summaryPath) && !force) { console.log(`[s7 ${arm}] SKIP ${trialId}`); return; }
  fs.mkdirSync(trialDir, { recursive: true });
  const started = Date.now();
  const meta = {
    trialId, arm, rep, provider, model: cfg.model, apiBase: cfg.base,
    prompt: 'main', prompt_sha256: promptSha,
    injection: INJECT_FILE[arm] ? path.basename(INJECT_FILE[arm]) : null,
    design: protocol.armDesign[arm],
    callsBudget: CALLS_PER_CONDITION, startTime: new Date().toISOString()
  };
  fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  const results = [];
  let callNo = 0, currentHtml = null, currentGeo5 = null;
  try {
    for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
      const callDir = path.join(trialDir, `round_${n}`);
      fs.mkdirSync(callDir, { recursive: true });
      const rec = { round: n, temperature: n === 1 ? 0.8 : 0 };
      let messages, label;
      if (n === 1) {
        const system = injectedSystem(arm);
        label = system ? `generation+${arm}` : 'generation';
        messages = system
          ? [{ role: 'system', content: system }, { role: 'user', content: promptText }]
          : [{ role: 'user', content: promptText }];
        if (system) fs.writeFileSync(path.join(callDir, 'system_prompt.txt'), system, 'utf8');
        console.log(`[s7 ${arm} r${rep}] ${label}`);
      } else {
        label = 'geometry_feedback_step5C';
        const content = geometryFeedback(currentHtml, currentGeo5);
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), content, 'utf8');
        messages = [{ role: 'user', content }];
        console.log(`[s7 ${arm} r${rep}] round ${n} ${label}`);
      }
      const { r, cost } = await makeCall(messages, rec.temperature, label);
      callNo++;
      fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
      rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
      rec.responseBytes = Buffer.byteLength(r.content);
      currentHtml = localize(extractHtml(r.content));
      rec.htmlBytes = Buffer.byteLength(currentHtml);
      const out = evaluate(currentHtml, callDir, rec);
      currentGeo5 = out.geo5;
      console.log(`    gates=${rec.gates?.passed}/5 geo5=${out.geo5.passed}/4 g10=${out.geo6.g10.passed}/5 visual=${rec.visual.visualScore}`);
      results.push(rec);
      fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({ meta, results, callsUsed: callNo }, null, 2), 'utf8');
    }
    const last = results.at(-1);
    const usage = {};
    for (const r of results) for (const [k, v] of Object.entries(r.usage || {})) if (typeof v === 'number') usage[k] = (usage[k] || 0) + v;
    const summary = {
      arm, selected: { label: `round_${results.length}`, by: 'final_round' },
      finalGates: last.gates, finalVisual: last.visual,
      finalGeo: last.geo.geo5,
      finalGeo6: last.geo,
      finalG10: last.geo.g10,
      totalUsage: usage, totalCost: estimateCost(provider, usage),
      callsUsed: callNo, newApiCalls: callNo, elapsedMs: Date.now() - started,
      success: last.gates?.allPass === true,
      geoPass: last.geo.geo5.passed,
      geo6Pass: last.geo.passed,
      g10Pass: last.geo.g10.pass
    };
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({ meta, results, ...summary }, null, 2), 'utf8');
    log({ event: 'done', trialId, arm, geo5: summary.geoPass, g10: summary.g10Pass, gates: last.gates?.passed, elapsedMs: Date.now() - started, time: new Date().toISOString() });
    console.log(`[s7 ${arm} r${rep}] DONE geo5=${summary.geoPass}/4 g10=${summary.g10Pass}/5`);
  } catch (e) {
    const failure = { error: String(e?.message || e), status: e?.status || null, callsUsed: callNo, newApiCalls: callNo, elapsedMs: Date.now() - started };
    fs.writeFileSync(summaryPath, JSON.stringify(failure, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    log({ event: 'fail', trialId, error: failure.error, time: new Date().toISOString() });
    console.log(`[s7 ${arm} r${rep}] FAILED: ${failure.error}`);
  }
}

const jobs = [];
for (const arm of arms) for (let r = 1; r <= REPS; r++) {
  if (ONLY && !ONLY.includes(r)) continue;
  jobs.push({ arm, rep: r });
}
jobs.sort((a, b) => a.rep - b.rep || ALL_ARMS.indexOf(a.arm) - ALL_ARMS.indexOf(b.arm));
console.log(`[s7] ${jobs.length} cells: arms=${arms.join(',')}, reps=${REPS}, newCalls=${protocol.newCallsPlanned}`);
for (const [i, job] of jobs.entries()) {
  console.log(`[s7 ${i + 1}/${jobs.length}] ${job.arm} r${job.rep}`);
  await runArm(job.arm, job.rep);
  if (i < jobs.length - 1) await new Promise(res => setTimeout(res, 2000));
}
log({ event: 'end', time: new Date().toISOString() });
console.log('[s7] ALL DONE');
