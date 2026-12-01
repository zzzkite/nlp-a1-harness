import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const trialsDir = path.join(root, 'trials');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });

const rows = [];
for (const dir of fs.readdirSync(trialsDir)) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (summary.error) {
    rows.push({ trial: dir, prompt: meta.prompt, arm: meta.arm, error: summary.error });
    continue;
  }
  rows.push({
    trial: dir,
    prompt: meta.prompt,
    arm: meta.arm,
    model: `${meta.provider}/${meta.model}`,
    selected: summary.selected?.label || '',
    gates: summary.finalGates?.passed ?? '',
    allGates: summary.finalGates?.allPass ?? false,
    visualScore: summary.finalVisual?.visualScore ?? '',
    distinctFrames: summary.finalVisual?.distinctFrames ?? '',
    frameDiffMean: summary.finalVisual?.frameDiffMean ?? '',
    cameraMoved: summary.finalVisual?.cameraMoved ?? false,
    calls: summary.callsUsed ?? '',
    costCNY: summary.totalCost?.estimatedCNY ?? '',
    timeSec: summary.elapsedMs ? +(summary.elapsedMs / 1000).toFixed(1) : '',
    error: ''
  });
}

const columns = ['trial', 'prompt', 'arm', 'model', 'selected', 'gates', 'allGates', 'visualScore', 'distinctFrames', 'frameDiffMean', 'cameraMoved', 'calls', 'costCNY', 'timeSec', 'error'];
const csv = [columns.join(','), ...rows.map(r => columns.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','))].join('\n') + '\n';
fs.writeFileSync(path.join(outDir, 'results.csv'), csv, 'utf8');

const ok = rows.filter(r => !r.error);
const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0;
const byArm = new Map();
for (const r of ok) {
  if (!byArm.has(r.arm)) byArm.set(r.arm, []);
  byArm.get(r.arm).push(r);
}

const lines = [
  '# Step 4 pilot 自动汇总',
  '',
  '注意：`visualScore` 是 harness 自动视觉代理分数，不是人工 H1/H2，也不能替代盲评。',
  '',
  '| arm | cells | 自动门禁全过 | visualScore均值 | distinctFrames均值 | calls | 成本CNY | 时间秒 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|'
];
for (const [arm, group] of [...byArm.entries()].sort()) {
  lines.push(`| ${arm} | ${group.length} | ${group.filter(r => r.allGates).length}/${group.length} | ${mean(group.map(r => Number(r.visualScore || 0))).toFixed(2)} | ${mean(group.map(r => Number(r.distinctFrames || 0))).toFixed(2)} | ${group.reduce((a, r) => a + Number(r.calls || 0), 0)} | ${group.reduce((a, r) => a + Number(r.costCNY || 0), 0).toFixed(4)} | ${group.reduce((a, r) => a + Number(r.timeSec || 0), 0).toFixed(1)} |`);
}
lines.push('', '## 逐 cell 结果', '', '| trial | prompt | arm | selected | gates | visualScore | distinct | frameDiff | cameraMoved | cost | time |', '|---|---|---|---|---:|---:|---:|---:|---|---:|---:|');
for (const r of ok.sort((a, b) => a.trial.localeCompare(b.trial))) {
  lines.push(`| ${r.trial} | ${r.prompt} | ${r.arm} | ${r.selected} | ${r.gates}/5 | ${Number(r.visualScore).toFixed(2)} | ${r.distinctFrames} | ${r.frameDiffMean} | ${r.cameraMoved} | ${r.costCNY} | ${r.timeSec} |`);
}
const failed = rows.filter(r => r.error);
if (failed.length) {
  lines.push('', '## 失败 cell', '', ...failed.map(r => `- ${r.trial}: ${r.error}`));
}
fs.writeFileSync(path.join(outDir, 'results.md'), lines.join('\n') + '\n', 'utf8');
console.log(`[collect] wrote ${path.relative(root, path.join(outDir, 'results.csv'))} and results.md (${ok.length} ok, ${failed.length} failed)`);
