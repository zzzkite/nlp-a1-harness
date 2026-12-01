// Step 4 Feedback Lab — 自动结果汇总（含失败恢复率、视觉启发式原始信号）
// 用法：node scripts/collect_lab.mjs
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
  const base = {
    trial: dir, arm: meta.arm, rep: meta.rep ?? '',
    prompt: meta.prompt, model: `${meta.provider}/${meta.model}`,
    calls: summary.callsUsed ?? '',
    costCNY: summary.totalCost?.estimatedCNY ?? '',
    timeSec: summary.elapsedMs ? +(summary.elapsedMs / 1000).toFixed(1) : ''
  };
  if (summary.error) { rows.push({ ...base, error: summary.error }); continue; }

  // 逐轮/逐样本信号：首轮失败恢复、视觉代理提升
  const resultsPath = path.join(trialsDir, dir, 'results.json');
  const full = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));
  const seq = full.results || [];
  const first = seq[0];
  const final = summary.finalVisual || {};
  const firstGates = first?.gates?.passed ?? '';
  const finalGatesNum = summary.finalGates?.passed ?? '';
  const firstVisual = first?.visual?.visualScore ?? '';
  const recoveredGates = (firstGates !== '' && Number(firstGates) < 5 && Number(finalGatesNum) === 5);
  const improvedVisual = (firstVisual !== '' && Number(final.visualScore ?? 0) > Number(firstVisual));

  rows.push({
    ...base,
    selected: summary.selected?.label || '',
    firstGates, finalGates: finalGatesNum,
    allGates: summary.finalGates?.allPass ?? false,
    firstVisual, finalVisual: final.visualScore ?? '',
    distinctFrames: final.distinctFrames ?? '',
    frameDiffMean: final.frameDiffMean ?? '',
    cameraMoved: final.cameraMoved ?? false,
    recoveredGates, improvedVisual,
    error: ''
  });
}

const columns = ['trial', 'arm', 'rep', 'prompt', 'model', 'selected', 'firstGates', 'finalGates', 'allGates', 'firstVisual', 'finalVisual', 'distinctFrames', 'frameDiffMean', 'cameraMoved', 'recoveredGates', 'improvedVisual', 'calls', 'costCNY', 'timeSec', 'error'];
const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = [columns.join(','), ...rows.map(r => columns.map(c => esc(r[c])).join(','))].join('\n') + '\n';
fs.writeFileSync(path.join(outDir, 'lab_results.csv'), csv, 'utf8');

const ok = rows.filter(r => !r.error);
const failed = rows.filter(r => r.error);
const mean = arr => arr.length ? arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length : 0;
const pct = arr => arr.length ? (100 * arr.filter(Boolean).length / arr.length).toFixed(1) : '0.0';
const byArm = new Map();
for (const r of ok) { if (!byArm.has(r.arm)) byArm.set(r.arm, []); byArm.get(r.arm).push(r); }

const lines = [
  '# Step 4 Feedback Lab — 自动汇总',
  '',
  `共 ${ok.length} 个有效 cell，${failed.length} 个失败。每 cell 3 次调用、固定 main + DeepSeek。`,
  '',
  '> 注意：`visualScore` 是 harness 自动视觉代理分数，只测"能跑+有动画+有交互"，不测"画得像不像"，不能替代人工 H1/H2。',
  '> `recoveredGates` = 首轮门禁<5 且最终门禁=5；`improvedVisual` = 最终 visualScore 高于首轮。这两项是不受"全绿天花板"限制的恢复信号。',
  '',
  '## 按 arm 汇总',
  '',
  '| arm | n | 门禁全过 | 首轮失败恢复率 | visualScore 提升率 | finalVisual 均值 | distinct 均值 | calls | 成本CNY | 时间秒 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
];
for (const [arm, g] of [...byArm.entries()].sort()) {
  lines.push(`| ${arm} | ${g.length} | ${g.filter(r => r.allGates).length}/${g.length} | ${pct(g.map(r => r.recoveredGates))}% | ${pct(g.map(r => r.improvedVisual))}% | ${mean(g.map(r => r.finalVisual)).toFixed(2)} | ${mean(g.map(r => r.distinctFrames)).toFixed(2)} | ${g.reduce((a, r) => a + Number(r.calls || 0), 0)} | ${g.reduce((a, r) => a + Number(r.costCNY || 0), 0).toFixed(4)} | ${g.reduce((a, r) => a + Number(r.timeSec || 0), 0).toFixed(1)} |`);
}
lines.push('', '## 逐 cell 结果', '', '| trial | arm | rep | selected | firstGates | finalGates | firstVis | finalVis | distinct | frameDiff | recovered | improvedVis | cost | time |', '|---|---|---:|---|---:|---:|---:|---:|---:|---:|---|---|---:|---:|');
for (const r of ok.sort((a, b) => a.trial.localeCompare(b.trial))) {
  lines.push(`| ${r.trial} | ${r.arm} | ${r.rep} | ${r.selected} | ${r.firstGates} | ${r.finalGates} | ${r.firstVisual} | ${r.finalVisual} | ${r.distinctFrames} | ${r.frameDiffMean} | ${r.recoveredGates ? 'Y' : '-'} | ${r.improvedVisual ? 'Y' : '-'} | ${r.costCNY} | ${r.timeSec} |`);
}
if (failed.length) lines.push('', '## 失败 cell', '', ...failed.map(r => `- ${r.trial}: ${r.error}`));
fs.writeFileSync(path.join(outDir, 'lab_results.md'), lines.join('\n') + '\n', 'utf8');
console.log(`[collect] wrote lab_results.csv/.md (${ok.length} ok, ${failed.length} failed)`);
