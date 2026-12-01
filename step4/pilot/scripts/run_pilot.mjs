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
import { visualMetrics, visualDiagnosticCard, visualFeedbackMessages } from './visual.mjs';

const projectRoot = path.resolve(step3Root, '..');
const root = path.join(projectRoot, 'step4', 'pilot');
const outRoot = path.join(root, 'out');
const trialsRoot = path.join(root, 'trials');
const promptsRoot = path.join(root, 'prompts');
fs.mkdirSync(outRoot, { recursive: true });
fs.mkdirSync(trialsRoot, { recursive: true });

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));

const provider = argv.provider || 'deepseek';
const prompts = (argv.prompts || 'main,animal,vehicle').split(',');
const arms = (argv.arms || 'baseline_diag,visual_repair,visual_rank').split(',');
const force = argv.force === true;
const cfg = providerConfig(provider);

const visualTemplate = fs.readFileSync(path.join(promptsRoot, 'visual_feedback.txt'), 'utf8');
const promptHashes = Object.fromEntries(prompts.map(p => [p, sha(readPrompt(p))]));
const protocol = {
  createdAt: new Date().toISOString(),
  provider,
  model: cfg.model,
  apiBase: cfg.base,
  prompts,
  prompt_sha256: promptHashes,
  arms,
  callsPerArm: CALLS_PER_CONDITION,
  budgetRule: 'baseline_diag/visual_repair = 1 generation + 2 repairs; visual_rank = 3 samples + deterministic selection',
  visual_feedback_template_sha256: sha(visualTemplate),
  selection: 'visual_rank uses deterministic visualScore only; no LLM judge call',
  note: 'Exploratory pilot. Does not modify the main experiment results.'
};
fs.writeFileSync(path.join(outRoot, 'protocol.json'), JSON.stringify(protocol, null, 2), 'utf8');

const progressFile = path.join(outRoot, 'pilot_progress.jsonl');
const log = entry => fs.appendFileSync(progressFile, JSON.stringify(entry) + '\n', 'utf8');
log({ event: 'pilot_start', ...protocol });

function designFor(arm) {
  if (arm === 'baseline_diag') return 'Step 3 style: 1 generation + 2 textual diagnostic repairs; final round selected.';
  if (arm === 'visual_repair') return '1 generation + 2 visual diagnostic card repairs; final round selected.';
  if (arm === 'visual_rank') return '3 independent generations; deterministic visualScore ranking; no repair.';
  throw new Error(`unknown arm ${arm}`);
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

const jobs = [];
for (const p of prompts) for (const arm of arms) jobs.push({ prompt: p, arm });
console.log(`[step4 pilot] ${jobs.length} jobs: provider=${provider}, prompts=${prompts.join(',')}, arms=${arms.join(',')}`);

for (const [i, job] of jobs.entries()) {
  const trialId = `${job.prompt}_${provider}_${job.arm}`;
  const trialDir = path.join(trialsRoot, trialId);
  fs.mkdirSync(trialDir, { recursive: true });
  const summaryPath = path.join(trialDir, 'summary.json');
  if (!force && fs.existsSync(summaryPath)) {
    console.log(`[step4 pilot${i + 1}/${jobs.length}] SKIP ${trialId}`);
    log({ event: 'skip', trialId, time: new Date().toISOString() });
    continue;
  }

  console.log(`[step4 pilot${i + 1}/${jobs.length}] RUN ${trialId}`);
  log({ event: 'start', trialId, time: new Date().toISOString() });
  const started = Date.now();
  const prompt = readPrompt(job.prompt);
  const meta = {
    trialId,
    provider,
    model: cfg.model,
    apiBase: cfg.base,
    prompt: job.prompt,
    prompt_sha256: promptHashes[job.prompt],
    arm: job.arm,
    design: designFor(job.arm),
    callsBudget: CALLS_PER_CONDITION,
    startTime: new Date().toISOString(),
    visual_feedback_template_sha256: sha(visualTemplate)
  };
  const results = [];
  let callNo = 0;

  try {
    if (job.arm === 'visual_rank') {
      for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
        const callDir = path.join(trialDir, `sample_${n}`);
        fs.mkdirSync(callDir, { recursive: true });
        const rec = { sample: n, temperature: 0.8 };
        console.log(`  [visual_rank] sample ${n}/${CALLS_PER_CONDITION}`);
        const { r, cost } = await makeCall([{ role: 'user', content: prompt }], 0.8, `sample_${n}`);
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
      let bestIdx = 0;
      for (let i = 1; i < results.length; i++) {
        if (results[i].visual.visualScore > results[bestIdx].visual.visualScore) bestIdx = i;
      }
      const selected = { index: bestIdx + 1, label: `sample_${bestIdx + 1}`, by: 'visualScore' };
      const usage = sumUsage(results);
      const summary = {
        selected,
        finalGates: results[bestIdx].gates,
        finalVisual: results[bestIdx].visual,
        totalUsage: usage,
        totalCost: estimateCost(provider, usage),
        callsUsed: callNo,
        elapsedMs: Date.now() - started,
        success: results[bestIdx].gates?.allPass === true
      };
      fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
      persist(trialDir, meta, results, summary);
    } else {
      let currentHtml = null;
      let currentReport = null;
      let currentGates = null;
      for (let n = 1; n <= CALLS_PER_CONDITION; n++) {
        const callDir = path.join(trialDir, `round_${n}`);
        fs.mkdirSync(callDir, { recursive: true });
        const rec = { round: n, temperature: n === 1 ? 0.8 : 0 };
        let messages;
        if (n === 1) {
          console.log(`  [${job.arm}] generation`);
          messages = [{ role: 'user', content: prompt }];
        } else if (job.arm === 'baseline_diag') {
          console.log(`  [${job.arm}] round ${n} diag feedback`);
          messages = feedbackMessages(prompt, currentHtml, currentReport, 'diag');
        } else {
          console.log(`  [${job.arm}] round ${n} visual feedback`);
          messages = visualFeedbackMessages(prompt, currentHtml, currentReport, currentGates);
        }
        fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), messages[0].content, 'utf8');
        const { r, cost } = await makeCall(messages, rec.temperature, `round_${n}`);
        callNo++;
        fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
        rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish; rec.continuations = r.continuations;
        rec.responseBytes = Buffer.byteLength(r.content);
        currentHtml = localize(extractHtml(r.content));
        rec.htmlBytes = Buffer.byteLength(currentHtml);
        const out = evaluate(currentHtml, callDir, rec);
        currentReport = out.report;
        currentGates = out.gates;
        console.log(`    gates=${rec.gates?.passed}/5 visual=${rec.visual.visualScore}`);
        results.push(rec);
        persist(trialDir, meta, results, { callsUsed: callNo });
      }
      const last = results.at(-1);
      const usage = sumUsage(results);
      const summary = {
        selected: { index: results.length, label: `round_${results.length}`, by: 'final_round' },
        finalGates: last.gates,
        finalVisual: last.visual,
        totalUsage: usage,
        totalCost: estimateCost(provider, usage),
        callsUsed: callNo,
        elapsedMs: Date.now() - started,
        success: last.gates?.allPass === true
      };
      fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
      persist(trialDir, meta, results, summary);
    }
    log({ event: 'done', trialId, elapsedMs: Date.now() - started, time: new Date().toISOString() });
    console.log(`[step4 pilot] DONE ${trialId}`);
  } catch (e) {
    const failure = {
      error: String(e?.message || e),
      status: e?.status || null,
      callsUsed: callNo,
      elapsedMs: Date.now() - started
    };
    fs.writeFileSync(summaryPath, JSON.stringify(failure, null, 2), 'utf8');
    persist(trialDir, meta, results, failure);
    log({ event: 'fail', trialId, error: failure.error, time: new Date().toISOString() });
    console.log(`[step4 pilot] FAILED ${trialId}: ${failure.error}`);
  }
  if (i < jobs.length - 1) await new Promise(res => setTimeout(res, 2500));
}

log({ event: 'pilot_end', time: new Date().toISOString() });
console.log('[step4 pilot] PILOT DONE');
