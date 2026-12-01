import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const trialsDir = path.join(root, 'trials');
const packDir = path.join(root, 'out', 'blind_pack');
const shotsDir = path.join(packDir, 'shots');
fs.mkdirSync(shotsDir, { recursive: true });

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const items = [];
for (const dir of fs.readdirSync(trialsDir)) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (summary.error || !summary.selected?.label) continue;
  const artifactDir = path.join(trialsDir, dir, summary.selected.label);
  const shotRoot = path.join(artifactDir, 'harness', 'shots');
  if (!fs.existsSync(shotRoot)) continue;
  const files = fs.readdirSync(shotRoot).filter(f => f.endsWith('.png'));
  if (!files.length) continue;
  const blindId = 'B' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const dest = path.join(shotsDir, blindId);
  fs.mkdirSync(dest, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(shotRoot, f), path.join(dest, f));
  items.push({
    blindId,
    shotFiles: shuffle(files),
    source: {
      trial: dir,
      prompt: meta.prompt,
      model: `${meta.provider}/${meta.model}`,
      arm: meta.arm,
      artifact: summary.selected.label
    }
  });
}

const shuffled = shuffle(items);
const manifest = shuffled.map((it, i) => ({ order: i + 1, blindId: it.blindId, screenshots: it.shotFiles }));
fs.writeFileSync(path.join(packDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');
const mapping = Object.fromEntries(shuffled.map(it => [it.blindId, it.source]));
fs.writeFileSync(path.join(packDir, 'SECRET_mapping.json'), JSON.stringify(mapping, null, 2), 'utf8');

fs.writeFileSync(path.join(packDir, 'README.txt'), [
  'Blind review pack for Step 4 harness pilot.',
  '',
  'Instructions:',
  '1. Open manifest.json for the random order.',
  '2. View screenshots in shots/<blindId>/.',
  '3. Fill H1 and H2 in rubric_sheets.csv (1-5). H3 may be left blank if interaction evidence is insufficient.',
  '4. Do NOT open SECRET_mapping.json before scoring.',
  '5. Single reviewer is acceptable for this exploratory pilot; state this limitation.',
  '',
  'H1: visual recognizability of pelican and bicycle.',
  'H2: pedal-leg-wheel coordination (primary).',
  'H3: controls; static screenshots are insufficient, so N/A is acceptable.',
  '',
  'This is a pilot pack. Do not merge it into the main experiment results.'
].join('\n'), 'utf8');

const header = 'blind_id,order,H1_reviewer1,H2_reviewer1,H3_reviewer1,notes\n';
const lines = shuffled.map((it, i) => `${it.blindId},${i + 1},,,,H3 optional / N/A\n`);
fs.writeFileSync(path.join(packDir, 'rubric_sheets.csv'), header + lines.join(''), 'utf8');
console.log(`[blind] Step 4 pilot pack built: ${shuffled.length} artifacts -> out/blind_pack/`);
