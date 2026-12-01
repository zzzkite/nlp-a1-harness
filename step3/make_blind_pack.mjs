// 正式实验 — 重建盲评包：按 prompt 类别分子文件夹，artifact 与截图均用顺序编号命名。
// 目的：让评分者在评分时明确知道每个样本属于哪个任务类别（main/animal/vehicle），
//       因为 H1/H2 的含义随类别变化（滑板无踏板、独轮车只有一个轮）。
// 盲评仍然隐藏 model 和 condition；这两者只写入 SECRET_mapping.json。
// 用法：node make_blind_pack.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const trialsDir = path.join(root, 'trials');
const packDir = path.join(root, 'out', 'blind_pack');

// 保护：已填分的评分表一旦重建就会丢失人工评分，拒绝执行。
const sheetsPath = path.join(packDir, 'rubric_sheets.csv');
if (fs.existsSync(sheetsPath)) {
  const lines = fs.readFileSync(sheetsPath, 'utf8').split(/\r?\n/).slice(1).filter(Boolean);
  const hasScores = lines.some(line => {
    const cols = line.split(',');
    // header: global_order,category,category_label,folder,screenshots,blind_id,H1,H2,H3,notes
    return (cols[6] && cols[6].trim()) || (cols[7] && cols[7].trim()) || (cols[8] && cols[8].trim());
  });
  if (hasScores) {
    console.error('[experiment] 拒绝重建盲评包：rubric_sheets.csv 已填入人工评分，重建会覆盖评分。');
    console.error('[experiment] 如需重建，请先手动备份评分表（当前评分已完成并合并）。');
    process.exit(1);
  }
}

fs.mkdirSync(packDir, { recursive: true });

// 类别显示名：评分者可见（这是任务本身，不是盲评要隐藏的内容）
const CATEGORY = {
  main: { dir: '01_main_pelican_bicycle', label: 'main — 鹈鹕骑自行车（题目冻结 prompt）', focus: 'H1: 鹈鹕与自行车都可辨；H2: 腿随踏板、车轮转动、身体协调' },
  animal: { dir: '02_animal_flamingo_unicycle', label: 'animal — 火烈鸟骑独轮车（held-out 换动物）', focus: 'H1: 火烈鸟与独轮车都可辨；H2: 腿随踏板、单轮转动、身体协调' },
  vehicle: { dir: '03_vehicle_pelican_skateboard', label: 'vehicle — 鹈鹕滑板（held-out 换载具）', focus: 'H1: 鹈鹕与滑板都可辨；H2: 本类别无踏板/蹬踏，改看腿 drives 板、轮子转动、身体协调' }
};
const CAT_ORDER = ['main', 'animal', 'vehicle'];

function seededShuffle(arr, seed) {
  const a = [...arr];
  let s = seed >>> 0;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const blindId = () => 'C' + crypto.randomBytes(3).toString('hex').toUpperCase();

// 1. 收集所有 trial 的选中 artifact
const items = [];
for (const dir of fs.readdirSync(trialsDir).sort()) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const label = summary.selected?.label;
  const artifactDir = path.join(trialsDir, dir, label || '');
  const shotRoot = path.join(artifactDir, 'harness', 'shots');
  let shots = [];
  if (fs.existsSync(shotRoot)) {
    shots = fs.readdirSync(shotRoot)
      .filter(f => f.endsWith('.png'))
      // 顺序命名：相位帧 0..N，然后 camera_replay 放最后
      .sort((a, b) => {
        const rank = f => f === 'camera_replay.png' ? 999 : parseInt((f.match(/\d+/) || [999])[0], 10);
        return rank(a) - rank(b);
      });
  }
  items.push({
    trial: dir,
    prompt: meta.prompt,
    model: `${meta.provider}/${meta.model}`,
    condition: meta.condition,
    artifact: label || '',
    shots,
    shotRoot: fs.existsSync(shotRoot) ? shotRoot : null
  });
}

// 2. 固定伪随机种子，保证重跑时顺序稳定（便于用户核对）
const SEED = 424242;
const manifest = [];
const mapping = {};
let globalOrder = 0;

for (const cat of CAT_ORDER) {
  const catItems = items.filter(i => i.prompt === cat);
  const ordered = seededShuffle(catItems, SEED + CAT_ORDER.indexOf(cat));
  const catDir = CATEGORY[cat].dir;
  fs.mkdirSync(path.join(packDir, catDir), { recursive: true });

  ordered.forEach((it, idx) => {
    globalOrder += 1;
    const id = blindId();
    const seq = String(idx + 1).padStart(2, '0');
    const artifactFolder = `${seq}_${id}`;
    const destDir = path.join(packDir, catDir, artifactFolder);
    fs.mkdirSync(destDir, { recursive: true });

    // 复制截图，按顺序重命名：01_frame_0.png / 02_frame_1.png ...
    const renamed = [];
    it.shots.forEach((f, si) => {
      const sseq = String(si + 1).padStart(2, '0');
      const name = `${sseq}_${f}`;
      if (it.shotRoot) fs.copyFileSync(path.join(it.shotRoot, f), path.join(destDir, name));
      renamed.push(name);
    });

    if (!it.shots.length) {
      fs.writeFileSync(path.join(destDir, 'NO_SCREENSHOTS.txt'),
        '此样本启动失败，未产生截图。无需评分，在评分表中该行留空即可。\n', 'utf8');
    }

    manifest.push({
      global_order: globalOrder,
      category: cat,
      category_label: CATEGORY[cat].label,
      category_order: idx + 1,
      blind_id: id,
      folder: `${catDir}/${artifactFolder}`,
      screenshots: renamed,
      note: it.shots.length ? '' : 'NO_SCREENSHOTS — artifact failed to launch'
    });
    mapping[id] = {
      trial: it.trial, prompt: it.prompt, model: it.model,
      condition: it.condition, artifact: it.artifact,
      folder: `${catDir}/${artifactFolder}`
    };
  });
}

fs.writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'SECRET_mapping.json'), JSON.stringify(mapping, null, 2), 'utf8');

const readme = [
  'A1 正式实验盲评包（按 prompt 类别分类）',
  '',
  '重要：本轮重新评分。原因：上一轮评分时未说明样本包含题目要求的 held-out 变体，',
  '评分者误以为全部是“鹈鹕骑自行车”。本版按类别分文件夹，评分时请先看类别。',
  '',
  '目录结构：',
  '  01_main_pelican_bicycle/     — 鹈鹕骑自行车（题目冻结 prompt，6 个样本）',
  '  02_animal_flamingo_unicycle/ — 火烈鸟骑独轮车（held-out 换动物，6 个样本）',
  '  03_vehicle_pelican_skateboard/ — 鹈鹕滑板（held-out 换载具，6 个样本）',
  '每个类别内按 01/02/... 顺序编号；每个样本文件夹内截图按 01_frame_0 / 02_frame_1 / ... 顺序命名。',
  '',
  '评分步骤：',
  '1. 打开 rubric_sheets.csv（Excel/WPS 均可）。每行对应一个样本，folder 列给出图片目录。',
  '2. 按 global_order 顺序，进入 folder 指定目录查看截图。',
  '3. 只填 H1_reviewer1 / H2_reviewer1（1–5 分）；H3 留空（静态图不足以评交互）。',
  '4. 不要打开 SECRET_mapping.json —— 它会暴露 model 和 condition，破坏盲评。',
  '   类别（main/animal/vehicle）是任务本身，评分者应当知道，不算破盲。',
  '',
  '各类别评分要点：',
  ...CAT_ORDER.map(c => `  ${CATEGORY[c].label}：${CATEGORY[c].focus}`),
  '',
  '无截图样本：animal 类别中有一个文件夹只有 NO_SCREENSHOTS.txt，该行评分留空。',
  ''
].join('\n');
fs.writeFileSync(path.join(packDir, 'README.txt'), readme, 'utf8');

// CSV：评分者直接对照 folder 与截图
const header = 'global_order,category,category_label,folder,screenshots,blind_id,H1_reviewer1,H2_reviewer1,H3_reviewer1,notes\n';
const csvLines = manifest.map(m => [
  m.global_order, m.category, `"${m.category_label}"`, `"${m.folder}"`,
  `"${m.screenshots.join(' | ')}"`, m.blind_id, '', '', '',
  `"${m.note}"`
].join(','));
fs.writeFileSync(path.join(packDir, 'rubric_sheets.csv'), '\uFEFF' + header + csvLines.join('\n') + '\n', 'utf8');

console.log(`[experiment] 盲评包重建完成：${manifest.length} 个样本，按 3 类别分目录 -> ${path.relative(root, packDir)}`);
console.log('[experiment] 类别计数：', CAT_ORDER.map(c => `${c}=${manifest.filter(m => m.category === c).length}`).join(', '));
