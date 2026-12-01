// Step 4 Feedback Lab — 盲评合并 + arm 对比 + 视觉启发式对齐分析（路径 C）
// 解盲后运行：node merge_blind.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const packDir = path.join(root, 'out', 'blind_pack');
const outDir = path.join(root, 'out');

function parseCsv(text) {
  const rows = []; let cur = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else cell += c;
    } else {
      if (c === '"') quoted = true;
      else if (c === ',') { cur.push(cell); cell = ''; }
      else if (c === '\n') { cur.push(cell); rows.push(cur); cur = []; cell = ''; }
      else if (c !== '\r') cell += c;
    }
  }
  if (cell || cur.length) { cur.push(cell); rows.push(cur); }
  return rows;
}
function readTextAuto(p) {
  const buf = fs.readFileSync(p);
  const s = buf.toString('utf8');
  if (!s.includes('\uFFFD')) return s.replace(/^\uFEFF/, '');
  try { return new TextDecoder('gbk').decode(buf).replace(/^\uFEFF/, ''); }
  catch { return s.replace(/^\uFEFF/, ''); }
}
function csvMap(p) {
  const rows = parseCsv(readTextAuto(p));
  const head = rows.shift();
  return rows.map(r => { const o = {}; head.forEach((k, i) => o[k] = r[i]); return o; });
}

// Excel 会把 H1_reviewer1 表头改写成 "1"，做列名兼容（不改动用户填写的数据）
const scores = csvMap(path.join(packDir, 'rubric_sheets.csv')).map(r => {
  if ((r.H1_reviewer1 || '').trim() === '' && (r['1'] || '').trim() !== '') {
    r.H1_reviewer1 = r['1'];
  }
  return r;
});
const mapping = JSON.parse(fs.readFileSync(path.join(packDir, 'SECRET_mapping.json'), 'utf8'));
const autoRows = csvMap(path.join(outDir, 'lab_results.csv'));
const autoByTrial = new Map(autoRows.map(r => [r.trial, r]));
const imageRows = fs.existsSync(path.join(outDir, 'image_metrics.csv')) ? csvMap(path.join(outDir, 'image_metrics.csv')) : [];
const imageByTrial = new Map(imageRows.map(r => [r.trial, r]));

const records = scores.filter(r => (r.H1_reviewer1 || '').trim() !== '').map(r => {
  const m = mapping[r.blind_id] || {};
  const h1 = Number(r.H1_reviewer1), h2 = Number(r.H2_reviewer1);
  const auto = autoByTrial.get(m.trial) || {};
  const img = imageByTrial.get(m.trial) || {};
  const success = auto.allGates === 'true' && h1 >= 3 && h2 >= 3;
  return {
    blind_id: r.blind_id, order: Number(r.global_order), trial: m.trial || '', arm: m.arm || '', rep: m.rep || '',
    H1: h1, H2: h2, success,
    visualScore: auto.finalVisual ?? '',
    recoveredGates: auto.recoveredGates === 'true',
    coverage: img.coverage ?? '', centerConcentration: img.centerConcentration ?? '',
    edgeDensity: img.edgeDensity ?? '', colorDiversity: img.colorDiversity ?? '', brightnessVar: img.brightnessVar ?? '',
    notes: r.notes || ''
  };
});

const mean = a => a.filter(v => v !== '' && !isNaN(v)).length ? (a.filter(v => v !== '' && !isNaN(v)).reduce((x, y) => x + Number(y), 0) / a.filter(v => v !== '' && !isNaN(v)).length).toFixed(2) : '-';
const groupBy = k => { const g = {}; for (const r of records) (g[r[k]] ||= []).push(r); return g; };
function pearson(xs, ys) {
  const pairs = xs.map((x, i) => [Number(x), Number(ys[i])]).filter(([x, y]) => isFinite(x) && isFinite(y));
  const n = pairs.length; if (n < 3) return null;
  const mx = pairs.reduce((a, p) => a + p[0], 0) / n, my = pairs.reduce((a, p) => a + p[1], 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (const [x, y] of pairs) { num += (x - mx) * (y - my); dx += (x - mx) ** 2; dy += (y - my) ** 2; }
  return (dx && dy) ? +(num / Math.sqrt(dx * dy)).toFixed(3) : null;
}

const lines = [];
lines.push('# Step 4 Feedback Lab — 盲评合并结果（解盲后）');
lines.push('');
lines.push(`共评分 ${records.length} 个 artifact。固定 main + DeepSeek，6 种 feedback arm，每 arm 8 重复。`);
lines.push('success 判定：G1–G5 全过 + H1≥3 + H2≥3；H3 空缺按 N/A。');
lines.push('');
lines.push('## 按 arm 汇总（核心结果）', '', '| arm | n | H1 均值 | H2 均值 | success | 自动 visualScore 均值 | 失败恢复 cell 数 |', '|---|---:|---:|---:|---:|---:|---:|');
const gArm = groupBy('arm');
for (const [arm, g] of Object.entries(gArm).sort()) {
  lines.push(`| ${arm} | ${g.length} | ${mean(g.map(r => r.H1))} | ${mean(g.map(r => r.H2))} | ${g.filter(r => r.success).length}/${g.length} | ${mean(g.map(r => r.visualScore))} | ${g.filter(r => r.recoveredGates).length} |`);
}
const all = records;
lines.push(`| **总体** | ${all.length} | **${mean(all.map(r => r.H1))}** | **${mean(all.map(r => r.H2))}** | **${all.filter(r => r.success).length}/${all.length}** | ${mean(all.map(r => r.visualScore))} | ${all.filter(r => r.recoveredGates).length} |`);
lines.push('');
lines.push('## 视觉启发式与人工分的相关性（路径 C：对齐视觉代理）', '');
lines.push('| 自动指标 | r(H1) | r(H2) | 说明 |', '|---|---:|---:|---|');
const metrics = [
  ['visualScore (旧)', 'visualScore', 'harness 现有自动视觉代理'],
  ['coverage', 'coverage', '非背景像素占比（主体+场景覆盖率）'],
  ['centerConcentration', 'centerConcentration', '主体在画面中心的集中度'],
  ['edgeDensity', 'edgeDensity', '边缘密度（几何复杂度代理）'],
  ['colorDiversity', 'colorDiversity', '量化颜色数（场景丰富度代理）'],
  ['brightnessVar', 'brightnessVar', '亮度方差']
];
const corrRows = [];
for (const [label, key, note] of metrics) {
  const r1 = pearson(all.map(r => r[key]), all.map(r => r.H1));
  const r2 = pearson(all.map(r => r[key]), all.map(r => r.H2));
  const f = v => v === null ? '-' : String(v);
  lines.push(`| ${label} | ${f(r1)} | ${f(r2)} | ${note} |`);
  corrRows.push({ metric: label, r_H1: r1, r_H2: r2, note });
}
lines.push('');
lines.push('> 判读：|r|>0.4 视为有实用相关的候选；visualScore 若接近 0 而某启发式显著更高，则该启发式是下一版 harness 自动视觉代理的候选。');
lines.push('');
lines.push('## 逐 artifact 结果', '', '| order | arm | rep | H1 | H2 | success | visualScore | coverage | center | edge | colors |', '|---:|---|---:|---:|---:|---|---:|---:|---:|---:|---:|');
for (const r of all.sort((a, b) => a.order - b.order)) {
  lines.push(`| ${r.order} | ${r.arm} | ${r.rep} | ${r.H1} | ${r.H2} | ${r.success ? '✅' : '❌'} | ${r.visualScore} | ${r.coverage} | ${r.centerConcentration} | ${r.edgeDensity} | ${r.colorDiversity} |`);
}
fs.writeFileSync(path.join(outDir, 'blind_results.md'), lines.join('\n') + '\n', 'utf8');
const outCsv = ['blind_id,order,arm,rep,H1,H2,success,visualScore,coverage,centerConcentration,edgeDensity,colorDiversity,brightnessVar',
  ...all.map(r => [r.blind_id, r.order, r.arm, r.rep, r.H1, r.H2, r.success, r.visualScore, r.coverage, r.centerConcentration, r.edgeDensity, r.colorDiversity, r.brightnessVar].join(','))].join('\n') + '\n';
fs.writeFileSync(path.join(outDir, 'blind_results.csv'), outCsv, 'utf8');
console.log(lines.join('\n'));
console.log(`\n[merge] wrote blind_results.md/.csv (${all.length} records)`);
