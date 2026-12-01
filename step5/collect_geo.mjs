// Step 5 — 三臂汇总：几何断言通过率（主指标）+ 门禁 + 失败恢复 + 成本。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const trialsRoot = path.join(root, 'trials');
const outRoot = path.join(root, 'out');
const arms = ['A', 'B', 'C'];
const REPS = 8;

function loadSummary(arm, rep) {
  const p = path.join(trialsRoot, `main_deepseek_${arm}_r${rep}`, 'summary.json');
  if (!fs.existsSync(p)) return null;
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return null; }
}

const rows = [];
for (const arm of arms) {
  for (let r = 1; r <= REPS; r++) {
    const s = loadSummary(arm, r);
    if (!s) { rows.push({ arm, rep: r, missing: true }); continue; }
    const geo = s.finalGeo || (s.finalGates ? null : null);
    const checks = geo?.checks || [];
    rows.push({
      arm, rep: r,
      error: s.error || '',
      calls: s.callsUsed ?? 0,
      newApiCalls: s.newApiCalls ?? 0,
      gates: s.finalGates?.passed ?? null,
      success: s.success === true,
      geoPass: s.geoPass ?? geo?.passed ?? null,
      g6_beak: checks.find(c => c.id === 'G6')?.pass,
      g7_axis: checks.find(c => c.id === 'G7')?.pass,
      g8_kin: checks.find(c => c.id === 'G8')?.pass,
      g9_neck: checks.find(c => c.id === 'G9')?.pass,
      cost: s.totalCost?.estimatedCNY ?? 0
    });
  }
}

function agg(arm) {
  const rs = rows.filter(r => r.arm === arm && !r.missing && !r.error);
  const n = rs.length;
  const ok = f => rs.filter(f).length;
  return {
    arm, n,
    geoMean: n ? +(rs.reduce((a, r) => a + (r.geoPass || 0), 0) / n).toFixed(2) : null,
    gatesPass: ok(r => r.gates === 5),
    success: ok(r => r.success),
    g6: ok(r => r.g6_beak === true),
    g7: ok(r => r.g7_axis === true),
    g8: ok(r => r.g8_kin === true),
    g9: ok(r => r.g9_neck === true),
    allGeo4: ok(r => r.geoPass === 4),
    calls: rs.reduce((a, r) => a + r.calls, 0),
    newApiCalls: rs.reduce((a, r) => a + r.newApiCalls, 0),
    costCNY: rs.reduce((a, r) => a + r.cost, 0).toFixed(2)
  };
}

const summary = arms.map(agg);
const lines = [
  '# Step 5 约束式几何实验 — 自动汇总',
  '',
  '> 固定 main prompt（SHA 5716dd82…）+ DeepSeek + 每 cell 3 calls + 8 重复。',
  '> 主指标 G6–G9 是**源码级静态代理断言**，测的是约束式几何写法是否落地，不是渲染真值；视觉相似度仍需盲评。',
  '',
  '## 三臂对比',
  '',
  '| arm | n | geo 均值/4 | G6 喙 | G7 轮轴 | G8 运动学 | G9 脖颈 | 4/4 全过 | 门禁5/5 | calls | 成本¥ |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...summary.map(s => `| ${s.arm} | ${s.n} | ${s.geoMean} | ${s.g6}/${s.n} | ${s.g7}/${s.n} | ${s.g8}/${s.n} | ${s.g9}/${s.n} | ${s.allGeo4}/${s.n} | ${s.gatesPass}/${s.n} | ${s.calls} | ${s.costCNY} |`),
  '',
  '## 读法',
  '',
  '- **A（对照）** = Step 4 manifest 臂复用，代表"事后语义反馈 + 自检清单"能做到的几何水平。',
  '- **B（生成约束）** vs A：约束在生成第一轮注入，看是否能从源头减少锥喙/穿模/轮轴错乱。',
  '- **C（几何反馈）** vs A：生成不变，修复轮换精确几何指令，看"说清楚哪个坐标错"是否优于语义自检。',
  '- 每臂 8 样本、静态代理断言，差异只作方向性证据，不作统计推广。',
  '',
  '## 逐 cell 明细',
  '',
  '| arm | rep | geo/4 | G6 | G7 | G8 | G9 | 门禁 | 新调用 |',
  '|---|---:|---:|:--:|:--:|:--:|:--:|---:|---:|',
  ...rows.map(r => `| ${r.arm} | ${r.rep} | ${r.geoPass ?? 'ERR'} | ${r.g6_beak ? '✓' : '✗'} | ${r.g7_axis ? '✓' : '✗'} | ${r.g8_kin ? '✓' : '✗'} | ${r.g9_neck ? '✓' : '✗'} | ${r.gates ?? 'ERR'} | ${r.newApiCalls} |`)
];

fs.writeFileSync(path.join(outRoot, 'geo_results.csv'),
  ['arm,rep,geoPass,g6_beak,g7_axis,g8_kin,g9_neck,gates,success,newApiCalls,costCNY',
    ...rows.map(r => [r.arm, r.rep, r.geoPass, r.g6_beak, r.g7_axis, r.g8_kin, r.g9_neck, r.gates, r.success, r.newApiCalls, r.cost].join(','))].join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(outRoot, 'geo_results.md'), lines.join('\n') + '\n', 'utf8');
console.log(lines.slice(0, 16).join('\n'));
console.log(`\n[collect] 写入 out/geo_results.md 与 .csv（${rows.length} 行）`);
