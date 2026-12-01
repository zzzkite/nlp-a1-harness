// Step 7 — 解盲合并：盲评 H1/H2 × 三臂 × 自动代理 → 视觉契约净效应 / 对照 / 裁定。
// 判据在 README 中已冻结；此脚本只做计算与报告，不改判据。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const packDir = path.join(root, 'out', 'blind_pack');
const outRoot = path.join(root, 'out');
const ARMS = ['E0', 'V', 'K3'];

function readCsv(p) {
  const buf = fs.readFileSync(p);
  let txt = buf.toString('utf8').replace(/^\uFEFF/, '');
  if (txt.includes('\uFFFD')) txt = new TextDecoder('gbk').decode(buf).replace(/^\uFEFF/, '');
  const lines = txt.trim().split(/\r?\n/);
  let head = lines[0].split(',').map(h => h.trim());
  head = head.map((h, i) => i === 4 ? 'H1_reviewer1' : i === 5 ? 'H2_reviewer1' : h);
  return lines.slice(1).map(l => {
    const c = l.split(',');
    return Object.fromEntries(head.map((h, i) => [h, (c[i] ?? '').replace(/^"|"$/g, '').trim()]));
  });
}
const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
const sd = a => a.length < 2 ? 0 : Math.sqrt(a.reduce((s, v) => s + (v - mean(a)) ** 2, 0) / (a.length - 1));
function pearson(x, y) {
  if (x.length !== y.length || x.length < 2) return NaN;
  const mx = mean(x), my = mean(y);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? num / Math.sqrt(dx * dy) : NaN;
}
function choose(n, k) {
  if (k > n - k) k = n - k;
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - i + 1) / i;
  return r;
}
// 双侧置换检验：10 vs 10 → C(20,10)=184756，精确枚举可承受。
function permutation(a, b) {
  if (!a.length || !b.length) return { obs: NaN, p: NaN };
  const obs = mean(a) - mean(b);
  const pool = [...a, ...b], n = a.length, N = pool.length;
  const combos = choose(N, n);
  let count = 0, total = 0;
  if (combos <= 200000) {
    function go(start, chosen) {
      if (chosen.length === n) {
        const chosenSet = new Set(chosen);
        const rest = pool.filter((_, i) => !chosenSet.has(i));
        const d = mean(chosen.map(i => pool[i])) - mean(rest);
        total++; if (Math.abs(d) >= Math.abs(obs) - 1e-9) count++;
        return;
      }
      for (let i = start; i < pool.length; i++) { chosen.push(i); go(i + 1, chosen); chosen.pop(); }
    }
    go(0, []);
  } else {
    const draws = 20000;
    let seed = 20261202 >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 0x100000000; };
    for (let d = 0; d < draws; d++) {
      const idx = [...Array(N).keys()];
      for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
      const chosenSet = new Set(idx.slice(0, n));
      const g1 = pool.filter((_, i) => chosenSet.has(i));
      const g2 = pool.filter((_, i) => !chosenSet.has(i));
      const diff = mean(g1) - mean(g2);
      total++; if (Math.abs(diff) >= Math.abs(obs) - 1e-9) count++;
    }
  }
  return { obs: +obs.toFixed(3), p: +(count / total).toFixed(4), total, exact: combos <= 200000 };
}

const scores = readCsv(path.join(packDir, 'rubric_sheets.csv'));
const mapping = JSON.parse(fs.readFileSync(path.join(packDir, 'SECRET_mapping.json'), 'utf8'));
const rows = [];
let unscored = 0;
for (const s of scores) {
  const m = mapping[s.blind_id];
  if (!m) continue;
  const h1 = parseFloat(s.H1_reviewer1), h2 = parseFloat(s.H2_reviewer1);
  if (!Number.isFinite(h1) || !Number.isFinite(h2)) { unscored++; continue; }
  const sumPath = path.join(root, 'trials', m.trial, 'summary.json');
  if (!fs.existsSync(sumPath)) continue;
  const sum = JSON.parse(fs.readFileSync(sumPath, 'utf8'));
  const g5 = sum.finalGeo?.checks || [];
  rows.push({
    blindId: s.blind_id, arm: m.arm, rep: m.rep, trial: m.trial,
    isAnchor: !!m.isAnchor, anchorOf: m.anchorOf,
    h1, h2,
    high: h1 + h2 >= 7,
    autoSuccess: sum.success === true,
    success: sum.success === true && h1 >= 3 && h2 >= 3,
    geo5: sum.geoPass ?? sum.finalGeo?.passed ?? null,
    g10: sum.finalG10?.pass === true,
    gates: sum.finalGates?.passed ?? null,
    g6: g5.find(c => c.id === 'G6')?.pass,
    g7: g5.find(c => c.id === 'G7')?.pass,
    g8: g5.find(c => c.id === 'G8')?.pass,
    g9: g5.find(c => c.id === 'G9')?.pass
  });
}

const real = rows.filter(r => !r.isAnchor);
const byArm = Object.fromEntries(ARMS.map(a => [a, real.filter(r => r.arm === a)]));
function stats(rs) {
  const n = rs.length;
  return {
    n,
    h1: n ? +mean(rs.map(r => r.h1)).toFixed(2) : NaN,
    h2: n ? +mean(rs.map(r => r.h2)).toFixed(2) : NaN,
    h1sd: +sd(rs.map(r => r.h1)).toFixed(2),
    h2sd: +sd(rs.map(r => r.h2)).toFixed(2),
    success: rs.filter(r => r.success).length,
    high: rs.filter(r => r.high).length,
    perfect: rs.filter(r => r.h1 >= 4 && r.h2 >= 5).length,
    geo: n ? +mean(rs.filter(r => r.geo5 !== null).map(r => r.geo5)).toFixed(2) : NaN,
    g10: n ? +mean(rs.map(r => r.g10 ? 1 : 0)).toFixed(2) : NaN
  };
}
const st = Object.fromEntries(ARMS.map(a => [a, stats(byArm[a])]));

// 锚点一致性
const anchors = rows.filter(r => r.isAnchor);
const anchorPairs = anchors.map(a => {
  const orig = real.find(r => r.trial === a.trial && !r.isAnchor);
  return orig ? { a, orig } : null;
}).filter(Boolean);
const anchorStats = anchorPairs.length ? {
  n: anchorPairs.length,
  h1r: +pearson(anchorPairs.map(p => p.a.h1), anchorPairs.map(p => p.orig.h1)).toFixed(2),
  h2r: +pearson(anchorPairs.map(p => p.a.h2), anchorPairs.map(p => p.orig.h2)).toFixed(2),
  h1mad: +mean(anchorPairs.map(p => Math.abs(p.a.h1 - p.orig.h1))).toFixed(2),
  h2mad: +mean(anchorPairs.map(p => Math.abs(p.a.h2 - p.orig.h2))).toFixed(2),
  identical: anchorPairs.filter(p => p.a.h1 === p.orig.h1 && p.a.h2 === p.orig.h2).length
} : null;

// 效应：V−E0（视觉契约净效应）、K3−E0（抽象模块对照）、V−K3（少而准 vs 教知识）
const effects = [
  { cmp: 'V−E0', h1: st.V.h1 - st.E0.h1, h2: st.V.h2 - st.E0.h2, success: st.V.success - st.E0.success, high: st.V.high - st.E0.high },
  { cmp: 'K3−E0', h1: st.K3.h1 - st.E0.h1, h2: st.K3.h2 - st.E0.h2, success: st.K3.success - st.E0.success, high: st.K3.high - st.E0.high },
  { cmp: 'V−K3', h1: st.V.h1 - st.K3.h1, h2: st.V.h2 - st.K3.h2, success: st.V.success - st.K3.success, high: st.V.high - st.K3.high }
];

const pairs = [
  { cmp: 'V−E0', h1: permutation(byArm.V.map(r => r.h1), byArm.E0.map(r => r.h1)), h2: permutation(byArm.V.map(r => r.h2), byArm.E0.map(r => r.h2)) },
  { cmp: 'V−K3', h1: permutation(byArm.V.map(r => r.h1), byArm.K3.map(r => r.h1)), h2: permutation(byArm.V.map(r => r.h2), byArm.K3.map(r => r.h2)) },
  { cmp: 'K3−E0', h1: permutation(byArm.K3.map(r => r.h1), byArm.E0.map(r => r.h1)), h2: permutation(byArm.K3.map(r => r.h2), byArm.E0.map(r => r.h2)) }
];

const corr = {
  geoH1: +pearson(real.map(r => r.geo5), real.map(r => r.h1)).toFixed(3),
  geoH2: +pearson(real.map(r => r.geo5), real.map(r => r.h2)).toFixed(3),
  g10H1: +pearson(real.map(r => r.g10 ? 1 : 0), real.map(r => r.h1)).toFixed(3),
  g10H2: +pearson(real.map(r => r.g10 ? 1 : 0), real.map(r => r.h2)).toFixed(3)
};

// 冻结判据：V 必须比最好对照（E0/K3 中 success 高者，并列取 H2 高者）多 ≥2 success 且 H2 ≥ +0.5
const controls = ['E0', 'K3'];
const bestControl = controls.slice().sort((a, b) => st[b].success - st[a].success || st[b].h2 - st[a].h2)[0];
const dSuccess = st.V.success - st[bestControl].success;
const dH2 = +(st.V.h2 - st[bestControl].h2).toFixed(2);
const qualified = dSuccess >= 2 && dH2 >= 0.5;

const label = { E0: 'E0 基线', V: 'V 视觉契约', K3: 'K3 几何拓扑(对照)' };
const lines = [
  '# Step 7 高分模板视觉契约 — 盲评解盲结果',
  '',
  '> 固定 main + DeepSeek，arm / rep / 注入内容隐藏，单人盲评，H3=N/A。',
  `> 已评分 ${scores.length - unscored}/${scores.length} 份（其中 ${real.length} 个有效样本 + ${anchorPairs.length} 个锚点对）${unscored ? `，${unscored} 份未填分` : ''}。`,
  '',
  '## 三臂盲评对比（最终裁判）',
  '',
  '| arm | n | H1 | H2 | H1 SD | H2 SD | 高分(H1+H2≥7) | 满分(4&5) | geo5/4 | G10率 | success |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...ARMS.map(a => `| ${label[a]} | ${st[a].n} | ${st[a].h1} | ${st[a].h2} | ${st[a].h1sd} | ${st[a].h2sd} | ${st[a].high}/${st[a].n} | ${st[a].perfect}/${st[a].n} | ${st[a].geo} | ${st[a].g10} | ${st[a].success}/${st[a].n} |`),
  '',
  '## 效应分解',
  '',
  '| 对比 | ΔH1 | ΔH2 | Δsuccess | Δ高分 |',
  '|---|---:|---:|---:|---:|',
  ...effects.map(e => `| ${e.cmp} | ${e.h1 >= 0 ? '+' : ''}${e.h1.toFixed(2)} | ${e.h2 >= 0 ? '+' : ''}${e.h2.toFixed(2)} | ${e.success >= 0 ? '+' : ''}${e.success} | ${e.high >= 0 ? '+' : ''}${e.high} |`),
  '',
  '## 置换检验（双侧；10 vs 10 精确枚举 C(20,10)=184756）',
  '',
  '| 对比 | ΔH1 | p(H1) | ΔH2 | p(H2) | 方法 |',
  '|---|---:|---:|---:|---:|---|',
  ...pairs.map(p => `| ${p.cmp} | ${p.h1.obs} | ${p.h1.p} | ${p.h2.obs} | ${p.h2.p} | ${p.h1.exact ? '精确' : '抽样'} |`),
  '',
  '## 代理指标与人工分的相关（诊断）',
  '',
  `geo5–H1 r=${corr.geoH1}，geo5–H2 r=${corr.geoH2}，G10–H1 r=${corr.g10H1}，G10–H2 r=${corr.g10H2}。`,
  '',
  '## 评分一致性（暗插锚点）',
  '',
  anchorStats
    ? `${anchorStats.n} 对重复：H1 r=${anchorStats.h1r}、H2 r=${anchorStats.h2r}；逐字一致 ${anchorStats.identical}/${anchorStats.n}；平均绝对差 H1=${anchorStats.h1mad}、H2=${anchorStats.h2mad}。`
    : '锚点数据不足。',
  '',
  '## 判据裁定（开跑前冻结）',
  '',
  `最好对照：${label[bestControl]}（success=${st[bestControl].success}，H2=${st[bestControl].h2}）。`,
  `V 相对最好对照：Δsuccess=${dSuccess >= 0 ? '+' : ''}${dSuccess}，ΔH2=${dH2 >= 0 ? '+' : ''}${dH2}。`,
  qualified
    ? `**V 达到明确收益**：满足 "比最好对照多 ≥2 success 且 H2 ≥ +0.5"。按"少而准的视觉契约"原则，建议用全新样本再确认一次后进入下一步。`
    : '**V 未达到明确收益**：未同时满足 "比最好对照多 ≥2 success 且 H2 ≥ +0.5"，不硬选；"少而准"假设本轮未获支持，需诚实报告。',
  '',
  '## 边界',
  '',
  '- 每臂 10 样本、单人评分，差异只作方向性证据；3 臂多重比较放大假阳性，不把 p<0.05 当唯一判据。',
  '- V 是从 Step 6 同批高分样本事后反推的契约，存在过拟合风险；必须 fresh 运行 + 隐藏 arm 盲评，胜出也需再确认。',
  '- G6–G10 是源码级代理且已饱和，只作诊断；结论只看 H1/H2 与 success。',
  '- 单模型（DeepSeek）单 prompt（main），不推广到跨模型/跨 prompt。',
  ''
];
fs.writeFileSync(path.join(outRoot, 'blind_results.md'), lines.join('\n') + '\n', 'utf8');
fs.writeFileSync(path.join(outRoot, 'blind_rows.csv'),
  ['blind_id,arm,rep,trial,h1,h2,high,success,autoSuccess,geo5,g10,gates,g6,g7,g8,g9,isAnchor',
    ...rows.map(r => [r.blindId, r.arm, r.rep, r.trial, r.h1, r.h2, r.high, r.success, r.autoSuccess, r.geo5, r.g10, r.gates, r.g6, r.g7, r.g8, r.g9, r.isAnchor].join(','))].join('\n') + '\n', 'utf8');
console.log(lines.join('\n'));
