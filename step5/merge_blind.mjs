// Step 5 — 解盲合并：盲评 H1/H2 × arm 映射 × 几何断言 → 最终三臂对比。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const packDir = path.join(root, 'out', 'blind_pack');
const outRoot = path.join(root, 'out');

function readCsv(p) {
  const buf = fs.readFileSync(p);
  let txt = buf.toString('utf8').replace(/^\uFEFF/, '');
  if (txt.includes('\uFFFD')) txt = new TextDecoder('gbk').decode(buf).replace(/^\uFEFF/, '');
  const lines = txt.trim().split(/\r?\n/);
  const head = lines[0].split(',').map(h => h.trim().replace(/^\d+$/, h => h === '1' ? 'H1_reviewer1' : h));
  // 兼容 Excel 把 H1_reviewer1 显示成 "1" 的情况。
  head[4] = 'H1_reviewer1';
  return lines.slice(1).map(l => {
    const c = l.split(',');
    return Object.fromEntries(head.map((h, i) => [h, (c[i] ?? '').replace(/^"|"$/g, '').trim()]));
  });
}

const scores = readCsv(path.join(packDir, 'rubric_sheets.csv'));
const mapping = JSON.parse(fs.readFileSync(path.join(packDir, 'SECRET_mapping.json'), 'utf8'));

const byArm = { A: [], B: [], C: [] };
let unscored = 0;
for (const s of scores) {
  const id = s.blind_id;
  const m = mapping[id];
  if (!m) continue;
  const h1 = parseFloat(s.H1_reviewer1), h2 = parseFloat(s.H2_reviewer1);
  if (!Number.isFinite(h1) || !Number.isFinite(h2)) { unscored++; continue; }
  const sumPath = path.join(root, 'trials', m.trial, 'summary.json');
  const sum = JSON.parse(fs.readFileSync(sumPath, 'utf8'));
  byArm[m.arm].push({ trial: m.trial, h1, h2, geo: sum.geoPass ?? sum.finalGeo?.passed ?? null, success: sum.success === true });
}

function stats(rows) {
  const n = rows.length;
  if (!n) return { n: 0 };
  const avg = k => +(rows.reduce((a, r) => a + r[k], 0) / n).toFixed(2);
  return {
    n, h1: avg('h1'), h2: avg('h2'),
    success: rows.filter(r => r.success && r.h1 >= 3 && r.h2 >= 3).length,
    geoMean: +(rows.filter(r => r.geo !== null).reduce((a, r) => a + r.geo, 0) / rows.filter(r => r.geo !== null).length).toFixed(2)
  };
}

const labels = { A: 'A 对照（复用 Step4 manifest）', B: 'B 生成约束（scaffold 前置）', C: 'C 几何反馈（精确断言指令）' };
const lines = [
  '# Step 5 约束式几何实验 — 盲评解盲结果',
  '',
  '> 固定 main + DeepSeek，arm 隐藏、单人盲评，H3=N/A。',
  `> 已评分 ${scores.length - unscored}/${scores.length} 个样本${unscored ? `（${unscored} 个未填分）` : ''}。`,
  '',
  '## 三臂对比',
  '',
  '| arm | n | H1 | H2 | 几何断言/4 | 最终 success |',
  '|---|---:|---:|---:|---:|---:|',
  ...Object.keys(byArm).map(a => {
    const s = stats(byArm[a]);
    return `| ${labels[a]} | ${s.n} | ${s.h1 ?? '—'} | ${s.h2 ?? '—'} | ${s.geoMean ?? '—'} | ${s.success ?? 0}/${s.n} |`;
  }),
  '',
  '## 读法',
  '',
  '- B−A：把约束从"事后反馈"前置到"生成时"的净效应（几何断言 + 盲评）。',
  '- C−A：把语义自检清单换成精确几何指令的净效应。',
  '- 主指标是几何断言（源码代理），盲评 H1/H2 验证几何改善是否转化为视觉质量。',
  '- 每臂 8 样本、单人评分，差异只作方向性证据，不作统计推广。',
  '- 完整解读、显著性检验与代理指标边界见 `../CONCLUSION.md`。',
  ''
];

fs.writeFileSync(path.join(outRoot, 'blind_results.md'), lines.join('\n') + '\n', 'utf8');
console.log(lines.slice(0, 14).join('\n'));
