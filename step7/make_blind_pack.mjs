// Step 7 — 盲评包：隐藏 arm / rep / 注入内容，评分者只看截图。
// 30 个真实样本 + 3 个暗插重复锚点（量化评分一致性）。
// 用法：node make_blind_pack.mjs [--force]
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const trialsDir = path.join(root, 'trials');
const packDir = path.join(root, 'out', 'blind_pack');
const argv = Object.fromEntries(process.argv.slice(2).map(a => {
  const [k, ...v] = a.replace(/^--/, '').split('=');
  return [k, v.length ? v.join('=') : true];
}));
const force = argv.force === true;

const sheetPath = path.join(packDir, 'rubric_sheets.csv');
if (fs.existsSync(sheetPath) && !force) {
  const txt = fs.readFileSync(sheetPath, 'utf8').replace(/^\uFEFF/, '');
  const filled = txt.split(/\r?\n/).slice(1).filter(l => {
    const c = l.split(',');
    return c.length > 4 && (c[4] || '').trim() !== '';
  }).length;
  if (filled > 0) {
    console.error(`[blind] 拒绝重建：评分表已填 ${filled} 行。如需强制重建请先备份并加 --force。`);
    process.exit(1);
  }
}
fs.mkdirSync(packDir, { recursive: true });

function seededShuffle(arr, seed) {
  const a = [...arr];
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const blindId = () => 'D' + crypto.randomBytes(3).toString('hex').toUpperCase();

const items = [];
for (const dir of fs.readdirSync(trialsDir).sort()) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (summary.error || !summary.selected?.label) continue;
  const trialDir = path.join(trialsDir, dir);
  const shotRoot = path.join(trialDir, summary.selected.label, 'harness', 'shots');
  if (!fs.existsSync(shotRoot)) continue;
  const shots = fs.readdirSync(shotRoot).filter(f => f.endsWith('.png')).sort((a, b) => {
    const rank = f => f === 'camera_replay.png' ? 999 : parseInt((f.match(/\d+/) || [999])[0], 10);
    return rank(a) - rank(b);
  });
  if (shots.length < 4) continue;
  items.push({ trial: dir, arm: meta.arm, rep: meta.rep ?? '', injection: meta.injection ?? null, artifact: summary.selected.label, shots, shotRoot });
}

const ordered = seededShuffle(items, 20261201);
// 暗插 3 个重复锚点：等距挑 3 个。
const anchorSources = [2, 15, 27].map(i => ordered[i]).filter(Boolean);
const allItems = [...ordered, ...anchorSources.map((src, i) => ({ ...src, isAnchor: true, anchorOf: i, sourceTrial: src.trial }))];
const finalOrder = seededShuffle(allItems, 20261202);

const manifest = [];
const mapping = {};
finalOrder.forEach((it, idx) => {
  const id = blindId();
  const seq = String(idx + 1).padStart(3, '0');
  const folder = `${seq}_${id}`;
  const destDir = path.join(packDir, folder);
  fs.mkdirSync(destDir, { recursive: true });
  const renamed = [];
  it.shots.forEach((f, si) => {
    const name = `${String(si + 1).padStart(2, '0')}_${f}`;
    fs.copyFileSync(path.join(it.shotRoot, f), path.join(destDir, name));
    renamed.push(name);
  });
  manifest.push({ global_order: idx + 1, blind_id: id, folder, screenshots: renamed, is_anchor: !!it.isAnchor });
  mapping[id] = {
    trial: it.trial, arm: it.arm, rep: it.rep, injection: it.injection,
    artifact: it.artifact, folder,
    isAnchor: !!it.isAnchor, anchorOf: it.isAnchor ? it.anchorOf : null
  };
});

fs.writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'SECRET_mapping.json'), JSON.stringify(mapping, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'README.txt'), [
  'Step 7 高分模板视觉契约实验 — 人工盲评包',
  '',
  '本包固定任务：鹈鹕骑自行车（题目冻结 prompt，SHA 5716dd82…）。',
  `共 ${manifest.length} 个样本（其中 3 个为故意重复的锚点，用于估计评分一致性；不要试图找出它们）。`,
  'arm、重复编号、注入了哪种契约均已被隐藏；每个样本 5 张截图，顺序已打乱。',
  '',
  '评分方法：打开 rubric_sheets.csv，按 global_order 顺序进入 folder 查看截图，',
  '  填 H1_reviewer1（视觉可辨识度：鹈鹕和自行车是否可辨、构图是否干净，1–5）、',
  '  H2_reviewer1（协调性：腿随踏板、车轮转动、身体协调，1–5）。',
  '  H3 留空（静态截图无法评交互，按 N/A 处理）。',
  '  不要打开 SECRET_mapping.json（会暴露 arm，破坏盲评）。',
  '  若遇到看起来重复的样本，请当作独立样本正常评分——这是故意设置的评分一致性检查。',
  '',
  '参考标准：1=完全不符合/看不出主体；3=基本可辨但有明显问题；5=清晰可辨且协调自然。',
  '特别注意：喙是否像鹈鹕（长喙+喉囊，而非圆锥或鸭嘴）、视角能否看到喙、腿是否踩在踏板上。',
  '',
  '注意：G6–G10 只是源码级代理且已饱和，本实验最终裁判是这里的 H1/H2 与 success。'
].join('\n'), 'utf8');

const header = 'global_order,blind_id,folder,screenshots,H1_reviewer1,H2_reviewer1,H3_reviewer1,notes\n';
const csvLines = manifest.map(m => [
  m.global_order, m.blind_id, `"${m.folder}"`, `"${m.screenshots.join(' | ')}"`, '', '', '', ''
].join(','));
fs.writeFileSync(sheetPath, '\uFEFF' + header + csvLines.join('\n') + '\n', 'utf8');
console.log(`[blind] ${manifest.length} 样本（含 3 锚点）-> ${path.relative(root, packDir)}`);
