// Step 4 Feedback Lab — 大实验主脚本
// 固定 main prompt + DeepSeek + 每 cell 3 calls；自变量 = feedback 策略（6 arms）；每 arm N 个独立重复。
// 复用 step3 的 harness/LLM 库与 step4 pilot 的视觉诊断卡。
// 用法：node scripts/run_lab.mjs --reps=8 [--arms=oneshot,error,diag,visual_card,manifest,hybrid] [--force]
import fs from 'node:fs';
import path from 'node:path';
import {
  root as step3Root,
  providerConfig,
  readPrompt,
  sha,
  localize,
  extractHtml,
  copyVendorTo,
  runHarness,
  gateSummary,
  CALLS_PER_CONDITION
} from '../../../step3/lib/common.mjs';
import { completeHtml, feedbackMessages, estimateCost } from '../../../step3/lib/llm.mjs';
import { visualMetrics, visualDiagnosticCard, visualFeedbackMessages } from '../../pilot/scripts/visual.mjs';

const projectRoot = path.resolve(step3Root, '..');
const root = path.join(projectRoot, 'step4', 'lab');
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
const promptName = 'main';
const ALL_ARMS = ['oneshot', 'error', 'diag', 'visual_card', 'manifest', 'hybrid'];
const arms = (argv.arms || ALL_ARMS.join(',')).split(',').filter(a => ALL_ARMS.includes(a));
const force = argv.force === true;
const cfg = providerConfig(provider);
if (provider !== 'deepseek') {
  console.warn('[lab] 本实验设计为 DeepSeek fixed；非 deepseek provider 仅用于调试，不作为结果。');
}

const promptText = readPrompt(promptName);
const promptSha = sha(promptText);
const templates = {
  visual_card: fs.readFileSync(path.join(promptsRoot, 'visual_card.txt'), 'utf8'),
  manifest: fs.readFileSync(path.join(promptsRoot, 'manifest.txt'), 'utf8')
};
const templateHashes = Object.fromEntries(Object.entries(templates).map(([k, v]) => [k, sha(v)]));

const protocol = {
  createdAt: new Date().toISOString(),
  experiment: 'feedback-lab',
  provider, model: cfg.model, apiBase: cfg.base,
  prompt: promptName, prompt_sha256: promptSha,
  arms, reps: REPS, cells: arms.length * REPS,
  callsPerCell: CALLS_PER_CONDITION, totalCallsPlanned: arms.length * REPS * CALLS_PER_CONDITION,
  budgetRule: 'oneshot=3 samples+best; error/diag/visual_card/manifest=1 generation+2 repairs; hybrid=2 samples+best+1 repair',
  armDesign: {
    oneshot: '3 independent samples (T=0.8), best by gate count then visualScore then drawCalls then sample_1',
    error: '1 generation + 2 repairs with browser error text only',
    diag: '1 generation + 2 repairs with structured JSON diagnostics',
    visual_card: '1 generation + 2 repairs with prioritized visual diagnostic card',
    manifest: '1 generation + 2 repairs with visual card + forced SCENE_MANIFEST self-check',
    hybrid: '2 independent samples (T=0.8), best by visualScore, then 1 visual-card repair'
  },
  template_sha256: templateHashes,
  fixed: 'prompt + model + budget + harness + rubric; only feedback strategy varies',
  note: 'Exploratory large-scale pilot. Does not modify the main experiment (step3) results.'
};
fs.writeFileSync(path.join(outRoot, 'protocol.json'), JSON.stringify(protocol, null, 2), 'utf8');

const progressFile = path.join(outRoot, 'lab_progress.jsonl');
const log = entry => fs.appendFileSync(progressFile, JSON.stringify(entry) + '\n', 'utf8');
log({ event: 'lab_start', ...protocol });

function designFor(arm) { return protocol.armDesign[arm]; }

async function makeCall(messages, temperature, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= 8; attempt++) {
    try {
      const r = await completeHtml(cfg, messages, { temperature, maxContinuations: 6 });
      return { r, cost: estimateCost(provider, r.usage), label, temperature };
    } catch (e) {
      lastError = e;
      const retryable = e.status === 429 || e.status >= 500;
      console.log(`    [${label}] API error ${e.status || ''} attempt ${attempt}/8${retryable ? ' retry' : ''}`);
      if (!retryable) break;
      const wait = Math.min(60000, 5000 * attempt) + Math.floor(Math.random() * 3000);
      await new Promise(res => setTimeout(res, wait));
    }
  }
  throw lastError || new Error('API failed');
}

function evaluate(html, callDir, rec) {
  fs.writeFileSync(path.join(callDir, 'candidate.html'), html, 'utf8');
  copyVendorTo(callDir);
  const harnessDir = path.join(callDir, 'harness');
  const run = runHarness(path.join(callDir, 'candidate.html'), harnessDir);
  const gates = gateSummary(run.report);
  const visual = visualMetrics(run.report, gates);
  rec.gates = gates;
  rec.visual = visual;
  rec.harnessStatus = run.status;
  return { report: run.report, gates, visual };
}

function persist(trialDir, meta, results, extra = {}) {
  fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({ meta, results, ...extra }, null, 2), 'utf8');
}

function sumUsage(results) {
  const usage = {};
  for (const r of results) {
    for (const [k, v] of Object.entries(r.usage || {})) {
      if (typeof v === 'number') usage[k] = (usage[k] || 0) + v;
    }
  }
  return usage;
}

// 反馈消息构造：按 arm 选择信息内容
function feedbackFor(arm, html, report, gates) {
  if (arm === 'error') {
    const messages = feedbackMessages(promptText, html, report, 'error');
    return messages[0].content;
  }
  if (arm === 'diag') {
    const messages = feedbackMessages(promptText, html, report, 'diag');
    return messages[0].content;
  }
  if (arm === 'visual_card') {
    const messages = visualFeedbackMessages(promptText, html, report, gates);
    return messages[0].content;
  }
  if (arm === 'manifest') {
    return templates.manifest
      .replace('{{TASK}}', promptText)
      .replace('{{VISUAL_DIAGNOSIS}}', visualDiagnosticCard(report, gates, html))
      .replace('{{HTML}}', html);
  }
  if (arm === 'hybrid') {
    const messages = visualFeedbackMessages(promptText, html, report, gates);
    return messages[0].content;
  }
  throw new Error(`no feedback for arm ${arm}`);
}

// 候选排序：门禁数 → visualScore → drawCalls → sample_1（与 step1 rubric 冻结规则一致）
function rankCandidates(results) {
  let bestIdx = 0;
  for (let i = 1; i < results.length; i++) {
    const a = results[i], b = results[bestIdx];
    const pa = a.gates?.passed ?? 0, pb = b.gates?.passed ?? 0;
    const va = a.visual?.visualScore ?? 0, vb = b.visual?.visualScore ?? 0;
    const da = a.visual?.drawCalls ?? 0, db = b.visual?.drawCalls ?? 0;
    if (pa > pb) { bestIdx = i; continue; }
    if (pa === pb && va > vb) { bestIdx = i; continue; }
    if (pa === pb && va === vb && da > db) { bestIdx = i; continue; }
  }
  return bestIdx;
}

const jobs = [];
for (const arm of arms) for (let r = 1; r <= REPS; r++) jobs.push({ arm, rep: r });
console.log(`[lab] ${jobs.length} cells: provider=${provider}, arms=${arms.join(',')}, reps=${REPS}`);

for (const [i, job] of jobs.entries()) {
  const trialId = `main_${provider}_${job.arm}_r${job.rep}`;
  const trialDir = path.join(trialsRoot, trialId);
  fs.mkdirSync(trialDir, { recursive: true });
  const summaryPath = path.join(trialDir, 'summary.json');
  if (!force && fs.existsSync(summaryPath)) {
    console.log(`[lab ${i + 1}/${jobs.length}] SKIP ${trialId}`);
    log({ event: 'skip', trialId, time: new Date().toISOString() });
    continue;
  }
  console.log(`[lab ${i + 1}/${jobs.length}] RUN ${trialId}`);
  log({ event: 'start', trialId, time: new Date().toISOString() });
  const started = Date.now();
  const meta = {
    trialId, provider, model: cfg.model, apiBase: cfg.base,
    prompt: promptName, prompt_sha256: promptSha,
    arm: job.arm, rep: job.rep, design: designFor(job.arm),
    callsBudget: CALLS_PER_CONDITION,
    startTime: new Date().toISOString()
  };
  const results = [];
  let callNo = 0;

  try {
    if (job.arm === 'oneshot' || job.arm === 'hybrid') {
      const nSamples = job.arm === 'oneshot' ? 3 : 2;
      for (let n = 1; n <= nSamples; n++) {
        const callDir = path.join(trialDir, `sample_${n}`);
        fs.mkdirSync(callDir, { recursive: true });
        const rec = { sample: n, temperature: 0.8 };
        console.log(`  [${job.arm}] sample ${n}/${nSamples}`);
        const { r, cost } = await makeCall([{ role: 'user', content: promptText }], 0.8, `sample_${n}`);
        callNo++;
        fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
        rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
        rec.responseBytes = Buffer.byteLength(r.content);
        const html = localize(extractHtml(r.content));
        rec.htmlBytes = Buffer.byteLength(html);
        evaluate(html, callDir, rec);
        console.log(`    gates=${rec.gates?.passed}/5 visual=${rec.visual.visualScore}`);
        results.push(rec);
        persist(trialDir, meta, results, { callsUsed: callNo });
      }
      if (job.arm === 'hybrid') {
        // 第 3 次调用：对选中的最好样本做一次视觉诊断卡修复
        const bestIdx = rankCandidates(results);
        const bestRec = results[bestIdx];
        const bestHtml = fs.readFileSync(path.join(trialDir, `sample_${bestIdx + 1}`, 'candidate.html'), 'utf8');
        const reportPath = path.join(trialDir, `sample_${bestIdx + 1}`, 'harness', 'report.json');
        const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
        const callDir = path.join(trialDir, 'repair');
        fs.mkdirSync(callDir, { recursive: true });
        const rec = { round: 3, temperature: 0, kind: 'hybrid_repair', fromSample: bestIdx + 1 };
        const content = feedbackFor('visual_card', bestHtml, report, bestRec.gates);
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), content, 'utf8');
        console.log(`  [hybrid] repair from sample_${bestIdx + 1}`);
        const { r, cost } = await makeCall([{ role: 'user', content }], 0, 'repair');
        callNo++;
        fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
        rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
        rec.responseBytes = Buffer.byteLength(r.content);
        const html = localize(extractHtml(r.content));
        rec.htmlBytes = Buffer.byteLength(html);
        evaluate(html, callDir, rec);
        console.log(`    gates=${rec.gates?.passed}/5 visual=${rec.visual.visualScore}`);
        results.push(rec);
        persist(trialDir, meta, results, { callsUsed: callNo });
        const last = results.at(-1);
        const usage = sumUsage(results);
        const summary = {
          selected: { index: results.length, label: 'repair', by: 'hybrid_final_repair' },
          finalGates: last.gates, finalVisual: last.visual,
          totalUsage: usage, totalCost: estimateCost(provider, usage),
          callsUsed: callNo, elapsedMs: Date.now() - started,
          success: last.gates?.allPass === true,
          baselineSample: bestIdx + 1
        };
        fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
        persist(trialDir, meta, results, summary);
      } else {
        const bestIdx = rankCandidates(results);
        const usage = sumUsage(results);
        const summary = {
          selected: { index: bestIdx + 1, label: `sample_${bestIdx + 1}`, by: 'gate_then_visual_then_calls' },
          finalGates: results[bestIdx].gates, finalVisual: results[bestIdx].visual,
          totalUsage: usage, totalCost: estimateCost(provider, usage),
          callsUsed: callNo, elapsedMs: Date.now() - started,
          success: results[bestIdx].gates?.allPass === true
        };
        fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
        persist(trialDir, meta, results, summary);
      }
    } else {
      // error / diag / visual_card / manifest：1 生成 + 2 修复，最终轮选中
      let currentHtml = null, currentReport = null, currentGates = null;
      for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
        const callDir = path.join(trialDir, `round_${n}`);
        fs.mkdirSync(callDir, { recursive: true });
        const rec = { round: n, temperature: n === 1 ? 0.8 : 0 };
        let content;
        if (n === 1) {
          console.log(`  [${job.arm}] generation`);
          content = promptText;
        } else {
          console.log(`  [${job.arm}] round ${n} feedback`);
          content = feedbackFor(job.arm, currentHtml, currentReport, currentGates);
        }
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), content, 'utf8');
        const { r, cost } = await makeCall([{ role: 'user', content }], rec.temperature, `round_${n}`);
        callNo++;
        fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
        rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
        rec.responseBytes = Buffer.byteLength(r.content);
        currentHtml = localize(extractHtml(r.content));
        rec.htmlBytes = Buffer.byteLength(currentHtml);
        const out = evaluate(currentHtml, callDir, rec);
        currentReport = out.report; currentGates = out.gates;
        console.log(`    gates=${rec.gates?.passed}/5 visual=${rec.visual.visualScore}`);
        results.push(rec);
        persist(trialDir, meta, results, { callsUsed: callNo });
      }
      const last = results.at(-1);
      const usage = sumUsage(results);
      const summary = {
        selected: { index: results.length, label: `round_${results.length}`, by: 'final_round' },
        finalGates: last.gates, finalVisual: last.visual,
        totalUsage: usage, totalCost: estimateCost(provider, usage),
        callsUsed: callNo, elapsedMs: Date.now() - started,
        success: last.gates?.allPass === true
      };
      fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
      persist(trialDir, meta, results, summary);
    }
    log({ event: 'done', trialId, elapsedMs: Date.now() - started, time: new Date().toISOString() });
    console.log(`[lab] DONE ${trialId}`);
  } catch (e) {
    const failure = {
      error: String(e?.message || e), status: e?.status || null,
      callsUsed: callNo, elapsedMs: Date.now() - started
    };
    fs.writeFileSync(summaryPath, JSON.stringify(failure, null, 2), 'utf8');
    persist(trialDir, meta, results, failure);
    log({ event: 'fail', trialId, error: failure.error, time: new Date().toISOString() });
    console.log(`[lab] FAILED ${trialId}: ${failure.error}`);
  }
  if (i < jobs.length - 1) await new Promise(res => setTimeout(res, 2000));
}

log({ event: 'lab_end', time: new Date().toISOString() });
console.log('[lab] LAB DONE');
