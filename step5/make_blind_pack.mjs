// Step 5 约束式几何实验 — 盲评包：隐藏 arm 与 rep，评分者只看截图。
// 固定 main prompt（唯一类别），关键是隐藏 arm。A 臂复用截图在 trial 根，B/C 在 round_3 下。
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
  // A 臂复用时截图在 trial 根/harness；B/C 新跑时在 round_3/harness。
  const candidates = meta.arm === 'A'
    ? [path.join(trialDir, 'harness', 'shots'), path.join(trialDir, summary.selected.label, 'harness', 'shots')]
    : [path.join(trialDir, summary.selected.label, 'harness', 'shots'), path.join(trialDir, 'harness', 'shots')];
  const shotRoot = candidates.find(p => fs.existsSync(p));
  if (!shotRoot) continue;
  const shots = fs.readdirSync(shotRoot).filter(f => f.endsWith('.png')).sort((a, b) => {
    const rank = f => f === 'camera_replay.png' ? 999 : parseInt((f.match(/\d+/) || [999])[0], 10);
    return rank(a) - rank(b);
  });
  if (!shots.length) continue;
  items.push({ trial: dir, arm: meta.arm, rep: meta.rep ?? '', artifact: summary.selected.label, shots, shotRoot });
}

const ordered = seededShuffle(items, 20261127);
const manifest = [];
const mapping = {};
ordered.forEach((it, idx) => {
  const id = blindId();
  const seq = String(idx + 1).padStart(2, '0');
  const folder = `${seq}_${id}`;
  const destDir = path.join(packDir, folder);
  fs.mkdirSync(destDir, { recursive: true });
  const renamed = [];
  it.shots.forEach((f, si) => {
    const name = `${String(si + 1).padStart(2, '0')}_${f}`;
    fs.copyFileSync(path.join(it.shotRoot, f), path.join(destDir, name));
    renamed.push(name);
  });
  manifest.push({ global_order: idx + 1, blind_id: id, folder, screenshots: renamed });
  mapping[id] = { trial: it.trial, arm: it.arm, rep: it.rep, artifact: it.artifact, folder };
});

fs.writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'SECRET_mapping.json'), JSON.stringify(mapping, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'README.txt'), [
  'Step 5 约束式几何实验 — 人工盲评包',
  '',
  '本包固定任务：鹈鹕骑自行车（题目冻结 prompt，SHA 5716dd82…）。',
  `共 ${manifest.length} 个样本，来自 3 种处理（A 对照 / B 生成约束 / C 几何反馈），arm 与重复编号均已隐藏。`,
  '',
  '评分方法：打开 rubric_sheets.csv，按 global_order 顺序进入 folder 查看截图，',
  '  填 H1_reviewer1（视觉可辨识度：鹈鹕和自行车是否可辨、构图是否干净，1–5）、',
  '  H2_reviewer1（协调性：腿随踏板、车轮转动、身体协调，1–5）。',
  '  H3 留空（静态截图无法评交互，按 N/A 处理）。',
  '  不要打开 SECRET_mapping.json（会暴露 arm，破坏盲评）。',
  '',
  '参考标准：1=完全不符合/看不出主体；3=基本可辨但有明显问题；5=清晰可辨且协调自然。',
  '',
  '注意：本实验的主指标是源码级几何断言（out/geo_results.md），盲评用于验证几何改善是否转化为视觉质量。'
].join('\n'), 'utf8');

const header = 'global_order,blind_id,folder,screenshots,H1_reviewer1,H2_reviewer1,H3_reviewer1,notes\n';
const csvLines = manifest.map(m => [
  m.global_order, m.blind_id, `"${m.folder}"`, `"${m.screenshots.join(' | ')}"`, '', '', '', ''
].join(','));
fs.writeFileSync(sheetPath, '\uFEFF' + header + csvLines.join('\n') + '\n', 'utf8');
console.log(`[blind] 盲评包生成：${manifest.length} 样本 -> ${path.relative(root, packDir)}`);
