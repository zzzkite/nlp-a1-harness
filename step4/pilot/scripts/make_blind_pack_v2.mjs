// Step 4 — 重建盲评包：按 prompt 类别分子文件夹，artifact 与截图均用顺序编号命名。
// 与 v1 区别：评分者可见类别（main/animal/vehicle），因为题目 held-out 变体要求；
//            仍隐藏 model 与 arm（pilot 的盲评核心）。
// 用法：node scripts/make_blind_pack_v2.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const trialsDir = path.join(root, 'trials');
const packDir = path.join(root, 'out', 'blind_pack_v2');
fs.mkdirSync(packDir, { recursive: true });

const CATEGORY = {
  main: { dir: '01_main_pelican_bicycle', label: 'main — 鹈鹕骑自行车（题目冻结 prompt）', focus: 'H1: 鹈鹕与自行车都可辨；H2: 腿随踏板、车轮转动、身体协调' },
  animal: { dir: '02_animal_flamingo_unicycle', label: 'animal — 火烈鸟骑独轮车（held-out 换动物）', focus: 'H1: 火烈鸟与独轮车都可辨；H2: 腿随踏板、单轮转动、身体协调' },
  vehicle: { dir: '03_vehicle_pelican_skateboard', label: 'vehicle — 鹈鹕滑板（held-out 换载具）', focus: 'H1: 鹈鹕与滑板都可辨；H2: 无踏板/蹬踏，改看腿 drives 板、轮子转动、身体协调' }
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
const blindId = () => 'D' + crypto.randomBytes(3).toString('hex').toUpperCase();

const items = [];
for (const dir of fs.readdirSync(trialsDir).sort()) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (summary.error || !summary.selected?.label) continue;
  const artifactDir = path.join(trialsDir, dir, summary.selected.label);
  const shotRoot = path.join(artifactDir, 'harness', 'shots');
  if (!fs.existsSync(shotRoot)) continue;
  const shots = fs.readdirSync(shotRoot).filter(f => f.endsWith('.png')).sort((a, b) => {
    const rank = f => f === 'camera_replay.png' ? 999 : parseInt((f.match(/\d+/) || [999])[0], 10);
    return rank(a) - rank(b);
  });
  if (!shots.length) continue;
  items.push({
    trial: dir, prompt: meta.prompt, model: `${meta.provider}/${meta.model}`,
    arm: meta.arm, artifact: summary.selected.label, shots, shotRoot
  });
}

const SEED = 555777;
const manifest = [];
const mapping = {};
let globalOrder = 0;

for (const cat of CAT_ORDER) {
  const ordered = seededShuffle(items.filter(i => i.prompt === cat), SEED + CAT_ORDER.indexOf(cat));
  const catDir = CATEGORY[cat].dir;
  fs.mkdirSync(path.join(packDir, catDir), { recursive: true });

  ordered.forEach((it, idx) => {
    globalOrder += 1;
    const id = blindId();
    const seq = String(idx + 1).padStart(2, '0');
    const artifactFolder = `${seq}_${id}`;
    const destDir = path.join(packDir, catDir, artifactFolder);
    fs.mkdirSync(destDir, { recursive: true });

    const renamed = [];
    it.shots.forEach((f, si) => {
      const name = `${String(si + 1).padStart(2, '0')}_${f}`;
      fs.copyFileSync(path.join(it.shotRoot, f), path.join(destDir, name));
      renamed.push(name);
    });

    manifest.push({
      global_order: globalOrder,
      category: cat,
      category_label: CATEGORY[cat].label,
      category_order: idx + 1,
      blind_id: id,
      folder: `${catDir}/${artifactFolder}`,
      screenshots: renamed
    });
    mapping[id] = {
      trial: it.trial, prompt: it.prompt, model: it.model, arm: it.arm,
      artifact: it.artifact, folder: `${catDir}/${artifactFolder}`
    };
  });
}

fs.writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
fs.writeFileSync(path.join(packDir, 'SECRET_mapping.json'), JSON.stringify(mapping, null, 2), 'utf8');

fs.writeFileSync(path.join(packDir, 'README.txt'), [
  'Step 4 盲评包 v2（按 prompt 类别分类）',
  '',
  '重要：本轮重新评分。上一轮评分时未说明样本包含题目要求的 held-out 变体，',
  '评分者误以为全部是“鹈鹕骑自行车”。本版按类别分文件夹，评分时请先看类别。',
  '',
  '目录：',
  '  01_main_pelican_bicycle/       — 鹈鹕骑自行车（3 个样本）',
  '  02_animal_flamingo_unicycle/   — 火烈鸟骑独轮车（3 个样本）',
  '  03_vehicle_pelican_skateboard/ — 鹈鹕滑板（3 个样本）',
  '',
  '评分：打开 rubric_sheets.csv，按 global_order 顺序进入 folder 查看截图，',
  '      填 H1_reviewer1 / H2_reviewer1（1–5），H3 留空。',
  '      不要打开 SECRET_mapping.json（暴露 model 与 arm）。',
  ...CAT_ORDER.map(c => `  ${CATEGORY[c].label}：${CATEGORY[c].focus}`),
  ''
].join('\n'), 'utf8');

const header = 'global_order,category,category_label,folder,screenshots,blind_id,H1_reviewer1,H2_reviewer1,H3_reviewer1,notes\n';
const csvLines = manifest.map(m => [
  m.global_order, m.category, `"${m.category_label}"`, `"${m.folder}"`,
  `"${m.screenshots.join(' | ')}"`, m.blind_id, '', '', '', ''
].join(','));
fs.writeFileSync(path.join(packDir, 'rubric_sheets.csv'), '\uFEFF' + header + csvLines.join('\n') + '\n', 'utf8');

console.log(`[step4 pilot] 盲评包 v2 重建完成：${manifest.length} 个样本 -> ${path.relative(root, packDir)}`);
console.log('[step4 pilot] 类别计数：', CAT_ORDER.map(c => `${c}=${manifest.filter(m => m.category === c).length}`).join(', '));
