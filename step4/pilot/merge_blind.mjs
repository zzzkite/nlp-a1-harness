// Merge Step 4 blind scores with the unblinded mapping and produce comparison tables.
// Run: node merge_blind.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
// 优先读 v2 分类盲评包；兼容旧版 blind_pack
const newBlindDir = path.join(root, 'out', 'blind_pack_v2');
const oldBlindDir = path.join(root, 'out', 'blind_pack');
const blindDir = fs.existsSync(path.join(newBlindDir, 'rubric_sheets.csv')) ? newBlindDir : oldBlindDir;
const outDir = path.join(root, 'out');
console.log(`[step4 pilot] 盲评包来源：${blindDir === newBlindDir ? 'v2 分类版' : '旧版'}`);

function parseCsv(text) {
  const rows = [];
  let cur = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += c;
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

const scores = parseCsv(readTextAuto(path.join(blindDir, 'rubric_sheets.csv')));
const header = scores.shift();
const mapping = JSON.parse(fs.readFileSync(path.join(blindDir, 'SECRET_mapping.json'), 'utf8'));
const autoRows = parseCsv(fs.readFileSync(path.join(outDir, 'results.csv'), 'utf8'));
const autoHeader = autoRows.shift();
const autoByTrial = new Map(autoRows.map(r => {
  const o = {}; autoHeader.forEach((k, i) => o[k] = r[i]); return [o.trial, o];
}));

const idx = n => header.indexOf(n);
const records = scores.filter(r => r.length >= 4 && r[idx('H1_reviewer1')] !== '').map(r => {
  const blindId = r[idx('blind_id')];
  const m = mapping[blindId] || {};
  const h1 = Number(r[idx('H1_reviewer1')]);
  const h2 = Number(r[idx('H2_reviewer1')]);
  const h3raw = r[idx('H3_reviewer1')];
  const h3 = h3raw === undefined || h3raw === '' ? null : Number(h3raw);
  const gatesAll = autoByTrial.get(m.trial)?.allGates === 'true';
  const orderIdx = idx('global_order') >= 0 ? idx('global_order') : idx('order');
  return {
    blindId, order: Number(r[orderIdx]),
    category: idx('category') >= 0 ? r[idx('category')] : '',
    trial: m.trial || '', prompt: m.prompt || '', arm: m.arm || '', artifact: m.artifact || '',
    H1: h1, H2: h2, H3: h3,
    success: gatesAll && h1 >= 3 && h2 >= 3,
    notes: r[idx('notes')] || ''
  };
});

const mean = arr => arr.length ? (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : '-';
function groupBy(key) {
  const g = {};
  for (const r of records) (g[r[key]] ||= []).push(r);
  return g;
}
function summarize(rows) {
  return {
    n: rows.length,
    H1: mean(rows.map(r => r.H1)),
    H2: mean(rows.map(r => r.H2)),
    H3: mean(rows.filter(r => r.H3 !== null).map(r => r.H3)),
    succ: rows.filter(r => r.success).length
  };
}

const outCsv = [
  'blind_id,order,trial,prompt,arm,artifact,H1,H2,H3,success,notes',
  ...records.map(r => [r.blindId, r.order, r.trial, r.prompt, r.arm, r.artifact, r.H1, r.H2, r.H3 ?? '', r.success, `"${r.notes}"`].join(','))
];
fs.writeFileSync(path.join(outDir, 'blind_results.csv'), outCsv.join('\n') + '\n', 'utf8');

const lines = [];
lines.push('# Step 4 盲评合并结果（解盲后）');
lines.push('');
lines.push(`共 ${records.length} 个 artifact，全部为 DeepSeek 生成，自动门禁 9/9 通过。`);
lines.push('success 判定：G1–G5 全过 + H1 ≥ 3 + H2 ≥ 3；H3 空缺按 N/A 处理，不参与判定。');
lines.push('');
lines.push('## 逐 artifact 结果');
lines.push('');
lines.push('| blind_id | prompt | arm | H1 | H2 | H3 | success | trial |');
lines.push('|---|---|---|---:|---:|---|---|---|');
for (const r of records) {
  lines.push(`| ${r.blindId} | ${r.prompt} | ${r.arm} | ${r.H1} | ${r.H2} | ${r.H3 ?? 'N/A'} | ${r.success ? '✅' : '❌'} | ${r.trial} |`);
}
lines.push('');
for (const key of ['arm', 'prompt']) {
  lines.push(`## 按 ${key} 汇总`);
  lines.push('');
  lines.push(`| ${key} | n | H1 均值 | H2 均值 | success |`);
  lines.push('|---|---:|---:|---:|---:|');
  const g = groupBy(key);
  for (const [k, rows] of Object.entries(g)) {
    const s = summarize(rows);
    lines.push(`| ${k} | ${s.n} | ${s.H1} | ${s.H2} | ${s.succ}/${s.n} |`);
  }
  const s = summarize(records);
  lines.push(`| **总体** | ${s.n} | **${s.H1}** | **${s.H2}** | **${s.succ}/${s.n}** |`);
  lines.push('');
}
fs.writeFileSync(path.join(outDir, 'blind_results.md'), lines.join('\n') + '\n', 'utf8');

console.log(lines.join('\n'));
