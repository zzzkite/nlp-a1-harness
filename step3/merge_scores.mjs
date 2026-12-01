// 正式实验 — 最终并表：把人工盲评与自动门禁结果合并为最终交付表。
// 用法：node merge_scores.mjs
//
// 规则：
//   - 读本目录 out/blind_pack 的分类盲评包（首轮隐藏类别的作废包已归档，不再回退）。
//   - 允许 H3 全空并标记为 N/A；H1/H2 仍必须填全。
//   - success 规则：G1–G5 全过 且 H1>=3 且 H2>=3；H3 不进入 success。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const packDir = path.join(root, 'out', 'blind_pack');
const sheetsPath = path.join(packDir, 'rubric_sheets.csv');
const mappingPath = path.join(packDir, 'SECRET_mapping.json');
const manifestPath = path.join(packDir, 'manifest.json');
const resultsPath = path.join(root, 'out', 'results_table.csv');
console.log(`[experiment] 盲评包来源：${packDir}/`);
const outDir = path.join(root, 'out');
const outMd = path.join(outDir, 'final_results.md');
const outCsv = path.join(outDir, 'final_results.csv');
const snapshotPath = path.join(outDir, 'rubric_sheet_snapshot.csv');

const H3_NA_REASON = 'N/A: static screenshots insufficient for interaction scoring';

function readTextAuto(p) {
  const buf = fs.readFileSync(p);
  // 优先 UTF-8；Excel 另存常写成 GBK，失败时回退
  const s = buf.toString('utf8');
  if (!s.includes('\uFFFD')) return s.replace(/^\uFEFF/, '');
  try { return new TextDecoder('gbk').decode(buf).replace(/^\uFEFF/, ''); }
  catch { return s.replace(/^\uFEFF/, ''); }
}

function parseCsv(p) {
  const text = readTextAuto(p);
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') { quoted = true; continue; }
    if (c === ',') { row.push(field); field = ''; continue; }
    if (c === '\n') {
      row.push(field.replace(/\r$/, ''));
      rows.push(row);
      row = [];
      field = '';
      continue;
    }
    field += c;
  }
  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ''));
    rows.push(row);
  }

  const head = rows.shift().map(x => x.trim());
  return rows
    .filter(r => r.some(c => c.trim() !== ''))
    .map(cells => {
      const o = {};
      head.forEach((h, i) => { o[h] = (cells[i] ?? '').trim(); });
      return o;
    });
}

const num = v => (v === '' || v == null || Number.isNaN(Number(v))) ? null : Number(v);
const mean = arr => {
  const xs = arr.filter(v => v != null);
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
};
const fmt = v => v == null ? '-' : (Number.isInteger(v) ? String(v) : v.toFixed(2));
const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const countFilled = (rows, key) => rows.filter(r => num(r[key]) !== null).length;

const R1_CORE = ['H1_reviewer1', 'H2_reviewer1'];
const R2_CORE = ['H1_reviewer2', 'H2_reviewer2'];
const R1_H3 = 'H3_reviewer1';
const R2_H3 = 'H3_reviewer2';

fs.mkdirSync(outDir, { recursive: true });

const mapping = JSON.parse(fs.readFileSync(mappingPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const sheets = parseCsv(sheetsPath);
const autoRows = parseCsv(resultsPath);
const autoByTrial = new Map(autoRows.map(r => [`${r.prompt}_${r.model.split('/')[0]}_${r.condition}`, r]));
// 兼容新旧 manifest：新格式用 blind_id，旧格式用 blindId
const noShotIds = new Set(manifest
  .filter(m => !m.screenshots || m.screenshots.length === 0)
  .map(m => m.blind_id || m.blindId));
const scorable = sheets.filter(r => !noShotIds.has(r.blind_id));

console.log(`[experiment] 无截图样本：${[...noShotIds].join(', ') || '无'}`);

// 1. H1/H2 必填校验
const incomplete1 = scorable.filter(r => R1_CORE.some(k => num(r[k]) === null));
if (incomplete1.length) {
  console.error(`[experiment] reviewer1 的 H1/H2 未填全：${incomplete1.length}/${scorable.length}`);
  incomplete1.slice(0, 8).forEach(r => console.error(`  - ${r.blind_id}`));
  console.error('未做任何改动。');
  process.exit(1);
}

const r2Any = scorable.filter(r => R2_CORE.some(k => num(r[k]) !== null));
let mode;
if (r2Any.length === 0) {
  mode = 'single';
} else if (r2Any.length === scorable.length && scorable.every(r => R2_CORE.every(k => num(r[k]) !== null))) {
  mode = 'dual';
} else {
  console.error(`[experiment] reviewer2 的 H1/H2 只填了 ${r2Any.length}/${scorable.length} 行；要么全填，要么全留空。`);
  console.error('未做任何改动。');
  process.exit(1);
}

// 2. H3 可选：允许全空并标 N/A；若填，则要求同一 reviewer 全部填全。
const h3R1Filled = countFilled(scorable, R1_H3);
const h3R2Filled = countFilled(scorable, R2_H3);
if (h3R1Filled > 0 && h3R1Filled < scorable.length) {
  console.error(`[experiment] H3_reviewer1 只填了 ${h3R1Filled}/${scorable.length} 行；请全填或全留空。`);
  console.error('未做任何改动。');
  process.exit(1);
}
if (mode === 'dual' && h3R2Filled > 0 && h3R2Filled < scorable.length) {
  console.error(`[experiment] H3_reviewer2 只填了 ${h3R2Filled}/${scorable.length} 行；请全填或全留空。`);
  console.error('未做任何改动。');
  process.exit(1);
}
const h3Scored = h3R1Filled === scorable.length;
if (mode === 'dual' && h3Scored && h3R2Filled !== scorable.length) {
  console.error('[experiment] 双人模式下 H3_reviewer1 已填全，但 H3_reviewer2 未填全。');
  console.error('未做任何改动。');
  process.exit(1);
}

// 3. 分数范围校验
const checkedKeys = mode === 'dual' ? [...R1_CORE, ...R2_CORE] : R1_CORE;
const badRange = sheets.filter(r => checkedKeys.some(k => {
  const v = num(r[k]);
  return v !== null && (v < 1 || v > 5);
}));
if (badRange.length) {
  console.error(`[experiment] H1/H2 分数超出 1–5：${badRange.length} 行。`);
  process.exit(1);
}
if (h3Scored) {
  const h3Keys = mode === 'dual' ? [R1_H3, R2_H3] : [R1_H3];
  const badH3 = sheets.filter(r => h3Keys.some(k => {
    const v = num(r[k]);
    return v !== null && (v < 1 || v > 5);
  }));
  if (badH3.length) {
    console.error(`[experiment] H3 分数超出 1–5：${badH3.length} 行。`);
    process.exit(1);
  }
}

console.log(`[experiment] 评分模式：${mode === 'dual' ? '双人盲评' : '单人盲评'}`);
console.log(`[experiment] H3：${h3Scored ? '已评分' : 'N/A（静态截图不足以评交互）'}`);

// 4. 并表与最终判定
const verdicts = [];
for (const s of sheets) {
  const map = mapping[s.blind_id];
  if (!map) {
    console.error(`[experiment] 未知 blind_id: ${s.blind_id}`);
    process.exit(1);
  }
  const auto = autoByTrial.get(map.trial);
  const noShot = noShotIds.has(s.blind_id);

  const h1 = noShot ? [null] : (mode === 'dual' ? [num(s.H1_reviewer1), num(s.H1_reviewer2)] : [num(s.H1_reviewer1)]);
  const h2 = noShot ? [null] : (mode === 'dual' ? [num(s.H2_reviewer1), num(s.H2_reviewer2)] : [num(s.H2_reviewer1)]);
  const h3 = noShot || !h3Scored
    ? [null]
    : (mode === 'dual' ? [num(s.H3_reviewer1), num(s.H3_reviewer2)] : [num(s.H3_reviewer1)]);

  const disputes = (!noShot && mode === 'dual')
    ? [['H1', Math.abs(h1[0] - h1[1])], ['H2', Math.abs(h2[0] - h2[1])]]
      .filter(([, d]) => d >= 2).map(([k]) => k)
    : [];

  const allGates = auto?.allGates === 'true' || auto?.gatesPassed === '5';
  const success = !noShot && allGates && h1.every(v => v >= 3) && h2.every(v => v >= 3);

  verdicts.push({
    blindId: s.blind_id,
    prompt: map.prompt,
    model: map.model,
    condition: map.condition,
    trial: map.trial,
    gates: auto?.gatesPassed ?? '?',
    allGates,
    noShot,
    h1, h2, h3,
    h1mean: mean(h1),
    h2mean: mean(h2),
    h3mean: mean(h3),
    disputes,
    success,
    notes: s.notes || ''
  });
}

// 5. 输出 CSV
const csvHead = [
  'blind_id', 'prompt', 'model', 'condition', 'trial', 'gates', 'allGates', 'noScreenshots',
  'H1_1', 'H1_2', 'H2_1', 'H2_2', 'H3_1', 'H3_2',
  'H1_mean', 'H2_mean', 'H3_mean', 'H3_status', 'disputes', 'success', 'notes'
].join(',');
const pad2 = arr => mode === 'dual' ? arr : [arr[0] ?? '', ''];
const csvLines = verdicts.map(v => [
  v.blindId, v.prompt, v.model, v.condition, v.trial, v.gates, v.allGates, v.noShot,
  ...pad2(v.h1), ...pad2(v.h2), ...pad2(v.h3),
  fmt(v.h1mean), fmt(v.h2mean), fmt(v.h3mean),
  h3Scored ? 'scored' : H3_NA_REASON,
  v.disputes.join('|'), v.success, v.notes
].map(esc).join(','));
fs.writeFileSync(outCsv, csvHead + '\n' + csvLines.join('\n') + '\n', 'utf8');
fs.copyFileSync(sheetsPath, snapshotPath);

// 6. 输出 Markdown 汇总
const ruleText = mode === 'dual'
  ? 'success = G1–G5 全过 且 两名评分者 H1≥3、H2≥3；分差 ≥2 标仲裁。H3 不参与 success。'
  : 'success = G1–G5 全过 且 评分者 H1≥3、H2≥3（单人盲评，无跨评分者一致性证据）。H3 不参与 success。';

const lines = [
  '# A1 最终结果表',
  '',
  `评分模式：${mode === 'dual' ? '双人盲评' : '单人盲评'}。判定规则：${ruleText}`,
  `主指标：H2（踩踏—腿部—车轮协调性）评分均值。H3：${h3Scored ? '已评分，作为辅助指标。' : H3_NA_REASON + '，作为辅助指标缺失。'}`,
  '',
  '| prompt | model | condition | gates | H1均 | H2均(主) | H3均 | 分歧 | success |',
  '|---|---|---|---|---|---|---|---|---|'
];
for (const v of [...verdicts].sort((a, b) => `${a.prompt}${a.model}${a.condition}`.localeCompare(`${b.prompt}${b.model}${b.condition}`))) {
  lines.push(`| ${v.prompt} | ${v.model} | ${v.condition} | ${v.gates}/5 | ${fmt(v.h1mean)} | ${fmt(v.h2mean)} | ${fmt(v.h3mean)} | ${v.disputes.join(',') || '-'} | ${v.success ? '**true**' : 'false'} |`);
}

lines.push('', '## 按模型与条件汇总');
const groups = new Map();
for (const v of verdicts) {
  const k = `${v.model} | ${v.condition}`;
  if (!groups.has(k)) groups.set(k, []);
  groups.get(k).push(v);
}
lines.push('| 模型 | 条件 | success | H2均(主) | H1均 | H3均 |', '|---|---|---|---|---|---|');
for (const [k, group] of [...groups.entries()].sort()) {
  const ok = group.filter(v => v.success).length;
  lines.push(`| ${k} | ${ok}/${group.length} | ${fmt(mean(group.map(v => v.h2mean)))} | ${fmt(mean(group.map(v => v.h1mean)))} | ${fmt(mean(group.map(v => v.h3mean)))} |`);
}

lines.push('', '## 按条件汇总');
const byCondition = new Map();
for (const v of verdicts) {
  if (!byCondition.has(v.condition)) byCondition.set(v.condition, []);
  byCondition.get(v.condition).push(v);
}
lines.push('| 条件 | success | H2均(主) | H1均 | H3均 |', '|---|---|---|---|---|');
for (const [condition, group] of [...byCondition.entries()].sort()) {
  const ok = group.filter(v => v.success).length;
  lines.push(`| ${condition} | ${ok}/${group.length} | ${fmt(mean(group.map(v => v.h2mean)))} | ${fmt(mean(group.map(v => v.h1mean)))} | ${fmt(mean(group.map(v => v.h3mean)))} |`);
}

lines.push('', '## 按模型汇总');
const byModel = new Map();
for (const v of verdicts) {
  if (!byModel.has(v.model)) byModel.set(v.model, []);
  byModel.get(v.model).push(v);
}
lines.push('| 模型 | success | H2均(主) | H1均 | H3均 |', '|---|---|---|---|---|');
for (const [model, group] of [...byModel.entries()].sort()) {
  const ok = group.filter(v => v.success).length;
  lines.push(`| ${model} | ${ok}/${group.length} | ${fmt(mean(group.map(v => v.h2mean)))} | ${fmt(mean(group.map(v => v.h1mean)))} | ${fmt(mean(group.map(v => v.h3mean)))} |`);
}

const disputes = verdicts.filter(v => v.disputes.length);
lines.push('', `**需仲裁 artifact**：${mode === 'single' ? '不适用（单人评分）' : (disputes.length ? disputes.map(v => `${v.trial}(${v.disputes.join('/')})`).join(', ') : '无')}`);
const nOk = verdicts.filter(v => v.success).length;
lines.push(`**总体**：${nOk}/${verdicts.length} success；H2 主指标均值 ${fmt(mean(verdicts.map(v => v.h2mean)))}；H1 均值 ${fmt(mean(verdicts.map(v => v.h1mean)))}。`);

lines.push('', '## 无截图样本');
for (const id of noShotIds) {
  const v = verdicts.find(x => x.blindId === id);
  lines.push(`- ${id}（${v?.trial ?? '?'}）：artifact 启动失败、无截图，无法视觉评分；按 rubric 判 success=false，不计入 H1/H2/H3 均值。`);
}

lines.push('', '## 局限声明', '');
lines.push('- 单人盲评：满足题目 “short blinded rubric for visual criteria” 的最低要求，但缺少跨评分者一致性证据，不能声称双人互证。');
lines.push('- H3=N/A：静态截图不足以可靠判断拖拽、旋转、缩放的流畅度；本结果不把 H3 纳入 success，也不对交互质量作强结论。');
lines.push('- 自动门禁偏工程检查：G1–G5 主要验证启动、console、WebGL 活动、控件响应和源码合规，不检测语义可见性、遮挡或主体是否真的可辨。');
lines.push('- G4 只依赖相机/画面变化；静止画面（distinctFrames=1）仍可能通过，因此 H2 人工评分是必要补充。');
lines.push('- 样本量小（18 cells，3 prompts × 3 models × 2 conditions），结论应理解为方向性观察，不作强统计推广。');

fs.writeFileSync(outMd, lines.join('\n') + '\n', 'utf8');

console.log(`[experiment] 已写入 ${path.relative(root, outCsv)}、${path.relative(root, outMd)}、评分表快照`);
console.log(`[experiment] success ${nOk}/${verdicts.length}; H2均值 ${fmt(mean(verdicts.map(v => v.h2mean)))}; 需仲裁 ${mode === 'single' ? 'N/A' : disputes.length}`);
