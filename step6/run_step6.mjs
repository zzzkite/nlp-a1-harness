// Step 6 — 最佳 harness 搜索：12 臂专家知识注入 runner。
// 固定 main + DeepSeek + 每 cell 3 calls + 8 重复。
// 生成轮注入 K1–K5 的不同组合；修复轮统一用 Step 5 C 的精确几何断言（G6–G9）。
// 用法：node run_step6.mjs [--arms=E0,S1,...] [--reps=8] [--provider=deepseek] [--force]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  root as step3Root, providerConfig, readPrompt, sha, localize, extractHtml,
  copyVendorTo, runHarness, gateSummary, CALLS_PER_CONDITION
} from '../step3/lib/common.mjs';
import { completeHtml, estimateCost } from '../step3/lib/llm.mjs';
import { visualMetrics, visualDiagnosticCard } from '../step4/pilot/scripts/visual.mjs';
import { assertGeometry, failingAssertionsText } from '../step5/geo_assert.mjs';
import { assertGeometry6 } from './geo6_assert.mjs';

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
const REPS = Math.max(1, parseInt(argv.reps || '8', 10));
const provider = argv.provider || 'deepseek';
const force = argv.force === true;
const cfg = providerConfig(provider);

const MODULES = ['K1', 'K2', 'K3', 'K4', 'K5'];
const MODULE_FILE = {
  K1: 'K1_skeleton.txt', K2: 'K2_coordinates.txt', K3: 'K3_geometry.txt',
  K4: 'K4_kinematics.txt', K5: 'K5_camera.txt'
};
// 12 臂：E0 基线；S1–S5 单模块；F 全量；F1–F5 留一（去掉对应模块）。
const ARM_MODULES = {
  E0: [],
  S1: ['K1'], S2: ['K2'], S3: ['K3'], S4: ['K4'], S5: ['K5'],
  F: [...MODULES],
  F1: MODULES.filter(m => m !== 'K1'), F2: MODULES.filter(m => m !== 'K2'),
  F3: MODULES.filter(m => m !== 'K3'), F4: MODULES.filter(m => m !== 'K4'),
  F5: MODULES.filter(m => m !== 'K5')
};
const ALL_ARMS = Object.keys(ARM_MODULES);
const arms = (argv.arms || ALL_ARMS.join(',')).split(',').filter(a => ALL_ARMS.includes(a));

const promptText = readPrompt('main');
const promptSha = sha(promptText);
const moduleTexts = Object.fromEntries(MODULES.map(m => [m, fs.readFileSync(path.join(promptsRoot, MODULE_FILE[m]), 'utf8')]));
const geoFbTpl = fs.readFileSync(path.join(projectRoot, 'step5', 'prompts', 'geo_feedback.txt'), 'utf8');
const templateHashes = {
  ...Object.fromEntries(MODULES.map(m => [m, sha(moduleTexts[m])])),
  geo_feedback: sha(geoFbTpl)
};

function injectedSystem(arm) {
  const mods = ARM_MODULES[arm];
  if (!mods.length) return null;
  return mods.map(m => moduleTexts[m].trim()).join('\n\n');
}

const protocol = {
  createdAt: new Date().toISOString(),
  experiment: 'best-harness-knowledge-injection', step: 6,
  provider, model: cfg.model, apiBase: cfg.base,
  prompt: 'main', prompt_sha256: promptSha,
  arms, reps: REPS, cells: arms.length * REPS,
  callsPerCell: CALLS_PER_CONDITION,
  newCallsPlanned: arms.length * REPS * CALLS_PER_CONDITION,
  armDesign: Object.fromEntries(arms.map(a => [a, {
    type: a === 'E0' ? 'baseline' : a.startsWith('S') ? 'single_module' : a === 'F' ? 'full' : 'leave_one_out',
    modules: ARM_MODULES[a]
  }])),
  fixed: 'main prompt + model + 3-call budget + harness/rubric; generation-round knowledge injection is the ONLY independent variable; repair rounds always use Step5 C precise geometry feedback (G6-G9).',
  template_sha256: templateHashes,
  measurements: ['G1-G5 gates', 'G6-G9 static geometry proxy', 'G10 static camera-composition proxy', 'blind H1/H2'],
  decisiveMetric: 'blind H1/H2 + success (gates 5/5 && H1>=3 && H2>=3); proxies are screening-only',
  proxyWarning: 'G6-G10 are source-code proxies, not rendered truth.',
  note: 'Fresh batch; no reuse of step4/step5 artifacts. Does not modify delivered data.'
};
fs.writeFileSync(path.join(outRoot, 'protocol.json'), JSON.stringify(protocol, null, 2), 'utf8');
const log = e => fs.appendFileSync(path.join(outRoot, 'step6_progress.jsonl'), JSON.stringify(e) + '\n', 'utf8');
log({ event: 'start', ...protocol });

function evaluate(html, callDir, rec) {
  fs.writeFileSync(path.join(callDir, 'candidate.html'), html, 'utf8');
  copyVendorTo(callDir);
  const harnessDir = path.join(callDir, 'harness');
  const run = runHarness(path.join(callDir, 'candidate.html'), harnessDir);
  const gates = gateSummary(run.report);
  const visual = visualMetrics(run.report, gates);
  const geo5 = assertGeometry(html);            // 严格复刻 Step5 C 反馈所用断言
  const geo6 = assertGeometry6(html);           // Step6 新增 G10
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
  if (fs.existsSync(summaryPath) && !force) { console.log(`[s6 ${arm}] SKIP ${trialId}`); return; }
  fs.mkdirSync(trialDir, { recursive: true });
  const started = Date.now();
  const meta = {
    trialId, arm, rep, provider, model: cfg.model, apiBase: cfg.base,
    prompt: 'main', prompt_sha256: promptSha,
    modules: ARM_MODULES[arm], design: protocol.armDesign[arm],
    callsBudget: CALLS_PER_CONDITION, startTime: new Date().toISOString()
  };
  fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  const results = [];
  let callNo = 0, currentHtml = null, currentReport = null, currentGates = null, currentGeo5 = null;
  try {
    for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
      const callDir = path.join(trialDir, `round_${n}`);
      fs.mkdirSync(callDir, { recursive: true });
      const rec = { round: n, temperature: n === 1 ? 0.8 : 0 };
      let messages, label;
      if (n === 1) {
        const system = injectedSystem(arm);
        label = system ? `generation+${ARM_MODULES[arm].join('+')}` : 'generation';
        messages = system
          ? [{ role: 'system', content: system }, { role: 'user', content: promptText }]
          : [{ role: 'user', content: promptText }];
        if (system) fs.writeFileSync(path.join(callDir, 'system_prompt.txt'), system, 'utf8');
        console.log(`[s6 ${arm} r${rep}] ${label}`);
      } else {
        label = 'geometry_feedback_step5C';
        const content = geometryFeedback(currentHtml, currentGeo5);
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), content, 'utf8');
        messages = [{ role: 'user', content }];
        console.log(`[s6 ${arm} r${rep}] round ${n} ${label}`);
      }
      const { r, cost } = await makeCall(messages, rec.temperature, label);
      callNo++;
      fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
      rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
      rec.responseBytes = Buffer.byteLength(r.content);
      currentHtml = localize(extractHtml(r.content));
      rec.htmlBytes = Buffer.byteLength(currentHtml);
      const out = evaluate(currentHtml, callDir, rec);
      currentReport = out.report; currentGates = out.gates; currentGeo5 = out.geo5;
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
      finalGeo: last.geo.geo5,   // step5 兼容字段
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
    console.log(`[s6 ${arm} r${rep}] DONE geo5=${summary.geoPass}/4 g10=${summary.g10Pass}/5`);
  } catch (e) {
    const failure = { error: String(e?.message || e), status: e?.status || null, callsUsed: callNo, newApiCalls: callNo, elapsedMs: Date.now() - started };
    fs.writeFileSync(summaryPath, JSON.stringify(failure, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    log({ event: 'fail', trialId, error: failure.error, time: new Date().toISOString() });
    console.log(`[s6 ${arm} r${rep}] FAILED: ${failure.error}`);
  }
}

const jobs = [];
for (const arm of arms) for (let r = 1; r <= REPS; r++) jobs.push({ arm, rep: r });
// 交错臂顺序：避免同一臂连续跑造成的时间/策略漂移。
jobs.sort((a, b) => a.rep - b.rep || ALL_ARMS.indexOf(a.arm) - ALL_ARMS.indexOf(b.arm));
console.log(`[s6] ${jobs.length} cells: arms=${arms.join(',')}, reps=${REPS}, newCalls=${protocol.newCallsPlanned}`);
for (const [i, job] of jobs.entries()) {
  console.log(`[s6 ${i + 1}/${jobs.length}] ${job.arm} r${job.rep}`);
  await runArm(job.arm, job.rep);
  if (i < jobs.length - 1) await new Promise(res => setTimeout(res, 2000));
}
log({ event: 'end', time: new Date().toISOString() });
console.log('[s6] ALL DONE');
