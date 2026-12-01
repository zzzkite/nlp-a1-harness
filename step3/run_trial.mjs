import fs from 'node:fs';
import path from 'node:path';
import {
  root, CALLS_PER_CONDITION, providerConfig, readPrompt, sha,
  localize, extractHtml, copyVendorTo, runHarness, gateSummary
} from './lib/common.mjs';
import { completeHtml, feedbackMessages, estimateCost } from './lib/llm.mjs';

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));

const provider = argv.provider || 'deepseek';
const promptName = argv.prompt || 'main';
const condition = argv.condition || 'oneshot'; // oneshot | repair
if (!['oneshot', 'repair'].includes(condition)) { console.error('bad condition'); process.exit(1); }

const cfg = providerConfig(provider);
const prompt = readPrompt(promptName);
const promptHash = sha(prompt);
const trialId = `${promptName}_${provider}_${condition}`;
const trialDir = path.join(root, 'trials', trialId);
fs.mkdirSync(trialDir, { recursive: true });

const meta = {
  trialId, provider, model: cfg.model, apiBase: cfg.base,
  prompt: promptName, prompt_sha256: promptHash, condition,
  callsBudget: CALLS_PER_CONDITION,
  startTime: new Date().toISOString(),
  design: condition === 'oneshot'
    ? '3 independent samples at temperature=0.8, best selected by gate pass count'
    : '1 generation (temp=0.8) + 2 repairs with rendered diagnostics (temp=0), final version used'
};

const results = [];
let callNo = 0;
const t0 = Date.now();

function persist() {
  fs.writeFileSync(path.join(trialDir, 'meta.json'), JSON.stringify(meta, null, 2), 'utf8');
  fs.writeFileSync(path.join(trialDir, 'results.json'), JSON.stringify({
    meta,
    elapsedMs: Date.now() - t0,
    callsUsed: callNo,
    artifacts: results
  }, null, 2), 'utf8');
}

async function makeCall(messages, temperature, label) {
  callNo++;
  let r;
  let apiError = null;
  const maxAttempts = 8;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      r = await completeHtml(cfg, messages, { temperature });
      break;
    } catch (e) {
      apiError = e;
      const retryable = e.status === 429 || (e.status >= 500);
      console.log(`  [${label}] API error ${e.status || ''} attempt ${attempt}/${maxAttempts}${retryable ? ' (retry)' : ''}`);
      if (!retryable) break;
      const wait = Math.min(60000, 5000 * attempt) + Math.floor(Math.random() * 3000);
      await new Promise(res => setTimeout(res, wait));
    }
  }
  if (!r) throw apiError || new Error('API failed');
  const cost = estimateCost(provider, r.usage);
  return { r, cost, label, temperature };
}

function evaluate(html, callDir, callRecord) {
  fs.writeFileSync(path.join(callDir, 'candidate.html'), html, 'utf8');
  copyVendorTo(callDir);
  const harnessDir = path.join(callDir, 'harness');
  const run = runHarness(path.join(callDir, 'candidate.html'), harnessDir);
  const summary = gateSummary(run.report);
  callRecord.gates = summary;
  callRecord.harnessStatus = run.status;
  return { summary, report: run.report };
}

console.log(`[trial] ${trialId} | model=${cfg.model} | condition=${condition}`);

if (condition === 'oneshot') {
  for (let i = 1; i <= CALLS_PER_CONDITION; i++) {
    const callDir = path.join(trialDir, `sample_${i}`);
    fs.mkdirSync(callDir, { recursive: true });
    const rec = { sample: i, temperature: 0.8 };
    console.log(`  [oneshot] sample ${i}/${CALLS_PER_CONDITION}...`);
    const { r, cost } = await makeCall([{ role: 'user', content: prompt }], 0.8, `sample_${i}`);
    fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
    rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish;
    rec.continuations = r.continuations; rec.elapsedMs = r.elapsedMs;
    rec.responseBytes = Buffer.byteLength(r.content);
    const html = localize(extractHtml(r.content));
    rec.htmlBytes = Buffer.byteLength(html);
    evaluate(html, callDir, rec);
    console.log(`    gates=${rec.gates?.passed}/5 allPass=${rec.gates?.allPass} drawCalls=${rec.gates?.drawCalls} err=${rec.gates?.pageErrors}`);
    results.push(rec);
    persist();
  }
} else {
  let currentHtml = null;
  let currentReport = null;
  for (let i = 1; i <= CALLS_PER_CONDITION; i++) {
    const callDir = path.join(trialDir, `round_${i}`);
    fs.mkdirSync(callDir, { recursive: true });
    const rec = { round: i, temperature: i === 1 ? 0.8 : 0 };
    if (i === 1) {
      console.log(`  [repair] generation...`);
      const { r, cost } = await makeCall([{ role: 'user', content: prompt }], 0.8, 'gen');
      fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
      rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish;
      rec.continuations = r.continuations; rec.elapsedMs = r.elapsedMs;
      rec.responseBytes = Buffer.byteLength(r.content);
      currentHtml = localize(extractHtml(r.content));
    } else {
      console.log(`  [repair] round ${i} (diagnostic feedback)...`);
      const messages = feedbackMessages(prompt, currentHtml, currentReport, 'diag');
      fs.writeFileSync(path.join(callDir, 'feedback_prompt.txt'), messages[0].content, 'utf8');
      const { r, cost } = await makeCall(messages, 0, `repair_${i}`);
      fs.writeFileSync(path.join(callDir, 'response.txt'), r.content, 'utf8');
      rec.usage = r.usage; rec.cost = cost; rec.finish = r.finish;
      rec.continuations = r.continuations; rec.elapsedMs = r.elapsedMs;
      rec.responseBytes = Buffer.byteLength(r.content);
      currentHtml = localize(extractHtml(r.content));
    }
    rec.htmlBytes = Buffer.byteLength(currentHtml);
    const { report } = evaluate(currentHtml, callDir, rec);
    currentReport = report;
    console.log(`    gates=${rec.gates?.passed}/5 allPass=${rec.gates?.allPass} drawCalls=${rec.gates?.drawCalls} err=${rec.gates?.pageErrors}`);
    results.push(rec);
    persist();
  }
}

// Selection: oneshot = best by (passed, drawCalls, distinctFrames); repair = final.
let selected;
if (condition === 'oneshot') {
  const rank = r => [r.gates?.passed || 0, r.gates?.drawCalls || 0, r.gates?.distinctFrames || 0];
  let bestIdx = 0;
  for (let i = 1; i < results.length; i++) {
    const a = rank(results[i]), b = rank(results[bestIdx]);
    if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]) || (a[0] === b[0] && a[1] === b[1] && a[2] > b[2])) bestIdx = i;
  }
  selected = { index: bestIdx + 1, label: `sample_${bestIdx + 1}` };
} else {
  selected = { index: results.length, label: `round_${results.length}` };
}

const totalUsage = results.reduce((acc, r) => {
  for (const k of Object.keys(r.usage || {})) acc[k] = (acc[k] || 0) + r.usage[k];
  return acc;
}, {});
const totalCost = estimateCost(provider, totalUsage);
const finalGates = results[selected.index - 1].gates;

const summary = {
  selected, finalGates,
  totalUsage, totalCost,
  callsUsed: callNo,
  elapsedMs: Date.now() - t0,
  success: finalGates?.allPass === true
};
fs.writeFileSync(path.join(trialDir, 'summary.json'), JSON.stringify(summary, null, 2), 'utf8');
persist();
console.log(`[trial] DONE ${trialId}: selected=${selected.label} success=${summary.success} gates=${finalGates?.passed}/5 calls=${callNo} cost≈${totalCost.estimatedCNY}CNY time=${(summary.elapsedMs / 1000).toFixed(1)}s`);
