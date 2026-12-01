// Step 6 — 自动汇总：12 臂 × 8 重复的门禁、G6–G9、G10、成本。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const trialsRoot = path.join(root, 'trials');
const outRoot = path.join(root, 'out');
const arms = ['E0', 'S1', 'S2', 'S3', 'S4', 'S5', 'F', 'F1', 'F2', 'F3', 'F4', 'F5'];
const REPS = 8;

function load(arm, rep) {
  const p = path.join(trialsRoot, `main_deepseek_${arm}_r${rep}`, 'summary.json');
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

const rows = [];
for (const arm of arms) for (let r = 1; r <= REPS; r++) {
  const s = load(arm, r);
  if (!s) { rows.push({ arm, rep: r, missing: true }); continue; }
  const g5 = s.finalGeo?.checks || [];
  const g10 = s.finalG10;
  rows.push({
    arm, rep: r, error: s.error || '',
    calls: s.callsUsed ?? 0, newApiCalls: s.newApiCalls ?? 0,
    gates: s.finalGates?.passed ?? null,
    autoSuccess: s.success === true,
    geo5: s.geoPass ?? s.finalGeo?.passed ?? null,
    g10: g10?.pass === true,   // pass 是布尔判定；passed 是通过项数(0-5)，勿混用
    g6: g5.find(c => c.id === 'G6')?.pass,
    g7: g5.find(c => c.id === 'G7')?.pass,
    g8: g5.find(c => c.id === 'G8')?.pass,
    g9: g5.find(c => c.id === 'G9')?.pass,
    cost: s.totalCost?.estimatedCNY ?? 0
  });
}

function agg(arm) {
  const rs = rows.filter(r => r.arm === arm && !r.missing && !r.error);
  const n = rs.length, ok = f => rs.filter(f).length;
  return {
    arm, n,
    geo5: n ? +(rs.reduce((a, r) => a + (r.geo5 || 0), 0) / n).toFixed(2) : null,
    g10Rate: n ? +(rs.filter(r => r.g10 === true).length / n).toFixed(2) : null,
    gates5: ok(r => r.gates === 5),
    autoSuccess: ok(r => r.autoSuccess),
    g6: ok(r => r.g6 === true), g7: ok(r => r.g7 === true),
    g8: ok(r => r.g8 === true), g9: ok(r => r.g9 === true),
    all4: ok(r => r.geo5 === 4),
    calls: rs.reduce((a, r) => a + r.calls, 0),
    cost: rs.reduce((a, r) => a + r.cost, 0).toFixed(2)
  };
}
const stats = arms.map(agg);
const lines = [
  '# Step 6 专家知识注入 — 自动汇总',
  '',
  '> 固定 main（SHA 5716dd82…）+ DeepSeek + 每 cell 3 calls + 8 新鲜重复。',
  '> 修复轮统一为 Step5 C 精确几何反馈；生成轮只变注入的知识包。',
  '> G6–G10 均为**源码级代理断言**，仅用于筛选/反馈；最终裁判是盲评 H1/H2 与 success。',
  '',
  '## 12 臂对比',
  '',
  '| arm | 注入 | n | geo5/4 | G10率 | G6 | G7 | G8 | G9 | 门禁5/5 | calls | ¥ |',
  '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...stats.map(s => {
    const mods = { E0: '无', S1: 'K1', S2: 'K2', S3: 'K3', S4: 'K4', S5: 'K5', F: 'K1–K5', F1: '−K1', F2: '−K2', F3: '−K3', F4: '−K4', F5: '−K5' }[s.arm];
    return `| ${s.arm} | ${mods} | ${s.n} | ${s.geo5} | ${s.g10Rate} | ${s.g6}/${s.n} | ${s.g7}/${s.n} | ${s.g8}/${s.n} | ${s.g9}/${s.n} | ${s.gates5}/${s.n} | ${s.calls} | ${s.cost} |`;
  }),
  '',
  '## 读法',
  '',
  '- `Si − E0`：单模块净效应；`F − E0`：全量总效应；`F − Fi`：模块 i 在组合中的边际贡献。',
  '- 若某 `Fi > F`，该模块在组合里可能是负贡献；若 `Si` 无效但 `F − Fi` 大，则该模块只在组合中互补。',
  '- G10 是相机/构图静态代理（5 项中过 4 项算通过），对应 Step5 暴露的"geo 全过但画面不成立"瓶颈。',
  '',
  '## 逐 cell 明细',
  '',
  '| arm | rep | geo5/4 | G6 | G7 | G8 | G9 | G10 | 门禁 | 新调用 |',
  '|---|---:|---:|:--:|:--:|:--:|:--:|:--:|---:|---:|',
  ...rows.map(r => `| ${r.arm} | ${r.rep} | ${r.geo5 ?? 'ERR'} | ${r.g6 ? '✓' : '✗'} | ${r.g7 ? '✓' : '✗'} | ${r.g8 ? '✓' : '✗'} | ${r.g9 ? '✓' : '✗'} | ${r.g10 ? '✓' : '✗'} | ${r.gates ?? 'ERR'} | ${r.newApiCalls} |`)
];

fs.writeFileSync(path.join(outRoot, 'step6_results.csv'),
  ['arm,rep,geo5,g6,g7,g8,g9,g10,gates,autoSuccess,newApiCalls,costCNY',
    ...rows.map(r => [r.arm, r.rep, r.geo5, r.g6, r.g7, r.g8, r.g9, r.g10, r.gates, r.autoSuccess, r.newApiCalls, r.cost].join(','))].join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(outRoot, 'step6_results.md'), lines.join('\n') + '\n', 'utf8');
console.log(lines.slice(0, 22).join('\n'));
console.log(`\n[collect] 写入 out/step6_results.md / .csv（${rows.length} 行）`);
