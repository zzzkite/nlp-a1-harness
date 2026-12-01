// Step 6 补充分析 — 从盲评包首帧截图提取构图代理（coverage / centerMass / edgeDensity），
// 检验"构图与主体占比"是否比"知识注入"更能解释 H1/H2。
// 用法：node image_proxy_analysis.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const BROWSERS_DIR = 'F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo/.playwright-browsers';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= BROWSERS_DIR;
const requireFromDemo = createRequire('F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo/package.json');
const { chromium } = requireFromDemo('playwright');

const root = path.dirname(fileURLToPath(import.meta.url));
const packDir = path.join(root, 'out', 'blind_pack');
const mp = JSON.parse(fs.readFileSync(path.join(packDir, 'SECRET_mapping.json'), 'utf8'));

function readCsv(p) {
  const buf = fs.readFileSync(p);
  let txt = buf.toString('utf8').replace(/^\uFEFF/, '');
  const lines = txt.trim().split(/\r?\n/);
  const head = lines[0].split(',').map((h, i) => i === 4 ? 'H1' : i === 5 ? 'H2' : h.trim());
  return lines.slice(1).map(l => {
    const c = l.split(',');
    return Object.fromEntries(head.map((h, i) => [h, (c[i] ?? '').trim()]));
  });
}
const scores = readCsv(path.join(packDir, 'rubric_sheets.csv'));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const rows = [];
for (const s of scores) {
  const m = mp[s.blind_id];
  if (!m || m.isAnchor) continue;
  const shot = path.join(packDir, m.folder, '01_frame_0.png');
  if (!fs.existsSync(shot)) continue;
  const b64 = fs.readFileSync(shot).toString('base64');
  const met = await page.evaluate(async (dataUrl) => {
    const img = new Image(); img.src = dataUrl; await img.decode();
    const w = img.width, h = img.height;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, w, h).data;
    const at = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const corners = [];
    for (const [cx, cy] of [[0, 0], [w - 8, 0], [0, h - 8], [w - 8, h - 8]]) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = cy; y < cy + 8; y++) for (let x = cx; x < cx + 8; x++) { const p = at(x, y); r += p[0]; g += p[1]; b += p[2]; n++; }
      corners.push([r / n, g / n, b / n]);
    }
    const bg = [0, 1, 2].map(k => corners.reduce((a, cc) => a + cc[k], 0) / corners.length);
    const diff = (r, g, b) => Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
    const TH = 45;
    let fg = 0, fgCenter = 0, cxSum = 0, cySum = 0;
    const cx0 = Math.floor(w * 0.25), cx1 = Math.ceil(w * 0.75);
    const cy0 = Math.floor(h * 0.25), cy1 = Math.ceil(h * 0.75);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = at(x, y);
      if (diff(p[0], p[1], p[2]) > TH) {
        fg++; cxSum += x; cySum += y;
        if (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) fgCenter++;
      }
    }
    return {
      coverage: +(fg / (w * h)).toFixed(4),
      centerMass: fg ? +(fgCenter / fg).toFixed(4) : 0,
      centroidX: fg ? +(cxSum / fg / w).toFixed(3) : 0,
      centroidY: fg ? +(cySum / fg / h).toFixed(3) : 0
    };
  }, `data:image/png;base64,${b64}`);
  rows.push({ arm: m.arm, rep: m.rep, h1: +s.H1, h2: +s.H2, ...met });
}
await browser.close();

const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
function pearson(x, y) {
  const mx = mean(x), my = mean(y);
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < x.length; i++) { num += (x[i] - mx) * (y[i] - my); dx += (x[i] - mx) ** 2; dy += (y[i] - my) ** 2; }
  return dx && dy ? +(num / Math.sqrt(dx * dy)).toFixed(3) : NaN;
}
console.log(`样本数: ${rows.length}`);
console.log('=== 构图代理 vs 人工分相关（全部 96 样本）===');
for (const k of ['coverage', 'centerMass', 'centroidX', 'centroidY']) {
  console.log(`${k}: H1 r=${pearson(rows.map(r => r[k]), rows.map(r => r.h1))}  H2 r=${pearson(rows.map(r => r[k]), rows.map(r => r.h2))}`);
}
console.log('\n=== 高分组 (H1+H2>=6, n=' + rows.filter(r => r.h1 + r.h2 >= 6).length + ') vs 低分组 (H1+H2<=3, n=' + rows.filter(r => r.h1 + r.h2 <= 3).length + ') ===');
for (const [name, rs] of [['高分组', rows.filter(r => r.h1 + r.h2 >= 6)], ['低分组', rows.filter(r => r.h1 + r.h2 <= 3)]]) {
  console.log(`${name}: coverage=${mean(rs.map(r => r.coverage)).toFixed(3)} centerMass=${mean(rs.map(r => r.centerMass)).toFixed(3)} centroidX=${mean(rs.map(r => r.centroidX)).toFixed(3)} centroidY=${mean(rs.map(r => r.centroidY)).toFixed(3)}`);
}
console.log('\n=== 逐臂 coverage / centerMass 均值 ===');
for (const a of [...new Set(rows.map(r => r.arm))].sort()) {
  const rs = rows.filter(r => r.arm === a);
  console.log(`${a}: coverage=${mean(rs.map(r => r.coverage)).toFixed(3)} centerMass=${mean(rs.map(r => r.centerMass)).toFixed(3)} H1=${mean(rs.map(r => r.h1)).toFixed(2)} H2=${mean(rs.map(r => r.h2)).toFixed(2)}`);
}
fs.writeFileSync(path.join(root, 'out', 'image_proxy.csv'),
  ['arm,rep,h1,h2,coverage,centerMass,centroidX,centroidY', ...rows.map(r => [r.arm, r.rep, r.h1, r.h2, r.coverage, r.centerMass, r.centroidX, r.centroidY].join(','))].join('\n') + '\n', 'utf8');
console.log('\n写入 out/image_proxy.csv');
