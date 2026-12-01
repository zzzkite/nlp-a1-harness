// Step 5 约束式几何实验 — 三臂 runner。
// 固定 main prompt + DeepSeek + 每 cell 3 calls + 8 重复。
// A = 复用 Step4 的 manifest 产物（0 API calls）；B = 生成轮注入 scaffold；C = 修复轮用几何断言精确反馈。
// 用法：node run_geo.mjs [--reps=8] [--arms=A,B,C] [--force]
import fs from 'node:fs';
import path from 'node:path';
import {
  root as step3Root, providerConfig, readPrompt, sha, localize, extractHtml, copyVendorTo, runHarness, gateSummary, CALLS_PER_CONDITION
} from '../step3/lib/common.mjs';
import { completeHtml, estimateCost } from '../step3/lib/llm.mjs';
import { visualMetrics, visualDiagnosticCard } from '../step4/pilot/scripts/visual.mjs';
import { assertGeometry, failingAssertionsText } from './geo_assert.mjs';

const projectRoot = path.resolve(step3Root, '..');
const root = path.join(projectRoot, 'step5');
const outRoot = path.join(root, 'out');
const trialsRoot = path.join(root, 'trials');
const promptsRoot = path.join(root, 'prompts');
const labRoot = path.join(projectRoot, 'step4', 'lab');
fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(trialsRoot, { recursive: true });

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));
const REPS = Math.max(1, parseInt(argv.reps || '8', 10));
const provider = argv.provider || 'deepseek';
const ALL_ARMS = ['A', 'B', 'C'];
const arms = (argv.arms || ALL_ARMS.join(',')).split(',').filter(a => ALL_ARMS.includes(a));
const force = argv.force === true;
const cfg = providerConfig(provider);

const promptText = readPrompt('main');
const promptSha = sha(promptText);
const scaffold = fs.readFileSync(path.join(promptsRoot, 'scaffold.txt'), 'utf8');
const manifestTpl = fs.readFileSync(path.join(labRoot, 'prompts', 'manifest.txt'), 'utf8');
const geoFbTpl = fs.readFileSync(path.join(promptsRoot, 'geo_feedback.txt'), 'utf8');
const templateHashes = { scaffold: sha(scaffold), manifest: sha(manifestTpl), geo_feedback: sha(geoFbTpl) };

const protocol = {
  createdAt: new Date().toISOString(),
  experiment: 'constraint-geometry-lab', step: 5,
  provider, model: cfg.model, apiBase: cfg.base,
  prompt: 'main', prompt_sha256: promptSha,
  arms, reps: REPS, cells: arms.length * REPS,
  callsPerCell: CALLS_PER_CONDITION,
  newCallsPlanned: arms.filter(a => a !== 'A').length * REPS * CALLS_PER_CONDITION,
  armDesign: {
    A: 'CONTROL — reuse Step4 manifest artifacts (round_3), no scaffold, manifest semantic feedback',
    B: 'GENERATION CONSTRAINT — scaffold injected as system message at generation round 1; rounds 2-3 use SAME manifest feedback as A',
    C: 'GEOMETRY FEEDBACK — generation identical to A (no scaffold); rounds 2-3 use static geometry assertion findings as precise code-level feedback'
  },
  fixed: 'prompt + model + budget + harness + rubric; only constraint injection point/form varies',
  template_sha256: templateHashes,
  geometryAssertions: ['G6 beak_not_cone', 'G7 wheel_axis_consistent', 'G8 shared_kinematics', 'G9 neck_anchored'],
  proxyWarning: 'G6-G9 are static source-code proxies of the geometry paradigm, not rendered truth.',
  note: 'Does not modify step3 (main experiment) or step4 (feedback lab) delivered data.'
};
fs.writeFileSync(path.join(outRoot, 'protocol.json'), JSON.stringify(protocol, null, 2), 'utf8');
const log = e => fs.appendFileSync(path.join(outRoot, 'geo_progress.jsonl'), JSON.stringify(e) + '\n', 'utf8');
log({ event: 'start', ...protocol });

function evaluate(html, callDir, rec) {
  fs.writeFileSync(path.join(callDir, 'candidate.html'), html, 'utf8');
  copyVendorTo(callDir);
  const harnessDir = path.join(callDir, 'harness');
  const run = runHarness(path.join(callDir, 'candidate.html'), harnessDir);
  const gates = gateSummary(run.report);
  const visual = visualMetrics(run.report, gates);
  const geo = assertGeometry(html);
  rec.gates = gates; rec.visual = visual; rec.geo = geo; rec.harnessStatus = run.status;
  return { report: run.report, gates, visual, geo };
}

function manifestFeedback(html, report, gates) {
  return manifestTpl
    .replace('{{TASK}}', promptText)
    .replace('{{VISUAL_DIAGNOSIS}}', visualDiagnosticCard(report, gates, html))
    .replace('{{HTML}}', html);
}
function geometryFeedback(html, geo) {
  return geoFbTpl
    .replace('{{TASK}}', promptText)
    .replace('{{GEO_ASSERTIONS}}', failingAssertionsText(geo))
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

function copyDirSync(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name), d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirSync(s, d);
    else fs.copyFileSync(s, d);
  }
}

function reuseArmA(rep) {
  const trialId = `main_deepseek_A_r${rep}`;
  const trialDir = path.join(trialsRoot, trialId);
  const summaryPath = path.join(trialDir, 'summary.json');
  if (fs.existsSync(summaryPath) && !force) { console.log(`[geo A] SKIP ${trialId}`); return; }
  const src = path.join(labRoot, 'trials', `main_deepseek_manifest_r${rep}`, 'round_3');
  if (!fs.existsSync(path.join(src, 'candidate.html'))) throw new Error(`A source missing: ${src}`);
  fs.rmSync(trialDir, { recursive: true, force: true });
  copyDirSync(src, trialDir);
  const html = fs.readFileSync(path.join(trialDir, 'candidate.html'), 'utf8');
  const report = JSON.parse(fs.readFileSync(path.join(trialDir, 'harness', 'report.json'), 'utf8'));
  const gates = gateSummary(report);
  const visual = visualMetrics(report, gates);
  const geo = assertGeometry(html);
  const meta = {
    trialId, arm: 'A', rep, provider, model: cfg.model, prompt_sha256: promptSha,
    design: protocol.armDesign.A, reusedFrom: `step4/lab/trials/main_deepseek_manifest_r${rep}/round_3`,
    callsUsed: 0, newApiCalls: 0
  };
  fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  const summary = {
    arm: 'A', selected: { label: 'reused_round_3', by: 'step4_manifest_final' },
    finalGates: gates, finalVisual: visual, finalGeo: geo,
    callsUsed: 0, newApiCalls: 0,
    success: gates?.allPass === true,
    geoPass: geo.passed
  };
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
  console.log(`[geo A ${rep}] reused, geo=${geo.passed}/4 gates=${gates?.passed}/5`);
}

async function runArm(arm, rep) {
  const trialId = `main_${provider}_${arm}_r${rep}`;
  const trialDir = path.join(trialsRoot, trialId);
  const summaryPath = path.join(trialDir, 'summary.json');
  if (fs.existsSync(summaryPath) && !force) { console.log(`[geo ${arm}] SKIP ${trialId}`); return; }
  fs.mkdirSync(trialDir, { recursive: true });
  const started = Date.now();
  const meta = {
    trialId, arm, rep, provider, model: cfg.model, apiBase: cfg.base,
    prompt: 'main', prompt_sha256: promptSha,
    design: protocol.armDesign[arm], callsBudget: CALLS_PER_CONDITION,
    startTime: new Date().toISOString()
  };
  const results = [];
  let callNo = 0, currentHtml = null, currentReport = null, currentGates = null, currentGeo = null;
  try {
    for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
      const callDir = path.join(trialDir, `round_${n}`);
      fs.mkdirSync(callDir, { recursive: true });
      const rec = { round: n, temperature: n === 1 ? 0.8 : 0 };
      let messages, label;
      if (n === 1) {
        label = arm === 'B' ? 'generation+scaffold' : 'generation';
        messages = arm === 'B'
          ? [{ role: 'system', content: scaffold }, { role: 'user', content: promptText }]
          : [{ role: 'user', content: promptText }];
        console.log(`[geo ${arm} r${rep}] ${label}`);
      } else {
        label = arm === 'B' ? 'manifest_feedback' : 'geometry_feedback';
        const content = arm === 'B'
          ? manifestFeedback(currentHtml, currentReport, currentGates)
          : geometryFeedback(currentHtml, currentGeo);
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), content, 'utf8');
        messages = [{ role: 'user', content }];
        console.log(`[geo ${arm} r${rep}] round ${n} ${label}`);
      }
      const { r, cost } = await makeCall(messages, rec.temperature, label);
      callNo++;
      fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
      rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
      rec.responseBytes = Buffer.byteLength(r.content);
      currentHtml = localize(extractHtml(r.content));
      rec.htmlBytes = Buffer.byteLength(currentHtml);
      const out = evaluate(currentHtml, callDir, rec);
      currentReport = out.report; currentGates = out.gates; currentGeo = out.geo;
      console.log(`    gates=${rec.gates?.passed}/5 geo=${rec.geo.passed}/4 visual=${rec.visual.visualScore}`);
      results.push(rec);
      fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({ meta, results, callsUsed: callNo }, null, 2), 'utf8');
    }
    const last = results.at(-1);
    const usage = {};
    for (const r of results) for (const [k, v] of Object.entries(r.usage || {})) if (typeof v === 'number') usage[k] = (usage[k] || 0) + v;
    const summary = {
      arm, selected: { label: `round_${results.length}`, by: 'final_round' },
      finalGates: last.gates, finalVisual: last.visual, finalGeo: last.geo,
      totalUsage: usage, totalCost: estimateCost(provider, usage),
      callsUsed: callNo, newApiCalls: callNo, elapsedMs: Date.now() - started,
      success: last.gates?.allPass === true, geoPass: last.geo.passed
    };
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({ meta, results, ...summary }, null, 2), 'utf8');
    log({ event: 'done', trialId, geo: last.geo.passed, gates: last.gates?.passed, elapsedMs: Date.now() - started, time: new Date().toISOString() });
    console.log(`[geo ${arm} r${rep}] DONE geo=${last.geo.passed}/4`);
  } catch (e) {
    const failure = { error: String(e?.message || e), status: e?.status || null, callsUsed: callNo, newApiCalls: callNo, elapsedMs: Date.now() - started };
    fs.writeFileSync(summaryPath, JSON.stringify(failure, null, 2), 'utf8');
    fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
    log({ event: 'fail', trialId, error: failure.error, time: new Date().toISOString() });
    console.log(`[geo ${arm} r${rep}] FAILED: ${failure.error}`);
  }
}

const jobs = [];
for (const arm of arms) for (let r = 1; r <= REPS; r++) jobs.push({ arm, rep: r });
console.log(`[geo] ${jobs.length} cells: arms=${arms.join(',')}, reps=${REPS}, newCalls=${protocol.newCallsPlanned}`);
for (const [i, job] of jobs.entries()) {
  console.log(`[geo ${i + 1}/${jobs.length}] ${job.arm} r${job.rep}`);
  if (job.arm === 'A') reuseArmA(job.rep);
  else await runArm(job.arm, job.rep);
  if (i < jobs.length - 1 && job.arm !== 'A') await new Promise(res => setTimeout(res, 2000));
}
log({ event: 'end', time: new Date().toISOString() });
console.log('[geo] ALL DONE');
