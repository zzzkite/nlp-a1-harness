import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { root } from './lib/common.mjs';

const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));

const providers = (argv.providers || 'deepseek,glm,qwen').split(',');
const prompts = (argv.prompts || 'main,animal,vehicle').split(',');
const conditions = (argv.conditions || 'oneshot,repair').split(',');
const force = argv.force === true;

const jobs = [];
for (const p of providers) for (const pr of prompts) for (const c of conditions) jobs.push({ provider: p, prompt: pr, condition: c });

const progressFile = path.join(root, 'out', `progress_${providers.join('_')}.jsonl`);
const log = entry => fs.appendFileSync(progressFile, JSON.stringify(entry) + '\n');

console.log(`[batch] ${jobs.length} jobs: providers=${providers} prompts=${prompts} conditions=${conditions}`);
log({ event: 'batch_start', jobs: jobs.length, providers, prompts, conditions, time: new Date().toISOString() });

for (const [i, j] of jobs.entries()) {
  const dir = path.join(root, 'trials', `${j.prompt}_${j.provider}_${j.condition}`);
  if (!force && fs.existsSync(path.join(dir, 'summary.json'))) {
    console.log(`[batch ${i + 1}/${jobs.length}] SKIP ${j.prompt}_${j.provider}_${j.condition} (done)`);
    log({ event: 'skip', job: j, time: new Date().toISOString() });
    continue;
  }
  console.log(`[batch ${i + 1}/${jobs.length}] RUN ${j.prompt}_${j.provider}_${j.condition}`);
  log({ event: 'start', job: j, time: new Date().toISOString() });
  const started = Date.now();
  const r = spawnSync(process.execPath, [path.join(root, 'run_trial.mjs'), `--provider=${j.provider}`, `--prompt=${j.prompt}`, `--condition=${j.condition}`], {
    cwd: root, encoding: 'utf8', timeout: 900000
  });
  process.stdout.write(r.stdout || '');
  process.stderr.write(r.stderr || '');
  const summaryPath = path.join(dir, 'summary.json');
  const ok = fs.existsSync(summaryPath);
  log({ event: ok ? 'done' : 'fail', job: j, status: r.status, elapsedMs: Date.now() - started, time: new Date().toISOString() });
  if (!ok) console.log(`[batch] FAILED ${j.prompt}_${j.provider}_${j.condition} status=${r.status}`);
  // Polite gap between cells to reduce free-tier rate-limit pressure.
  const gap = argv.gap ? Number(argv.gap) : (j.provider === 'glm' ? 15000 : 3000);
  if (gap > 0) await new Promise(res => setTimeout(res, gap));
}

log({ event: 'batch_end', time: new Date().toISOString() });
console.log('[batch] ALL DONE');
