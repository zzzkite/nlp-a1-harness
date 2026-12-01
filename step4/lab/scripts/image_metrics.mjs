// Step 4 Feedback Lab — 路径 C：从截图提取自动视觉启发式，用于与人工 H1/H2 对齐。
// 用 playwright 的浏览器 canvas 解码 PNG（无需额外图像库），对每个选中 artifact 的 frame_0 计算：
//   - coverage: 非背景像素占比（与四角背景色差异大的像素）
//   - centerMass: 主体像素在画面中心的集中度
//   - edgeDensity: Sobel 简化边缘密度（几何复杂度代理）
//   - colorDiversity: 量化后不同颜色数（场景丰富度代理）
//   - brightnessVar: 亮度方差
// 输出 out/image_metrics.csv，列含 trial/arm 供 merge 与盲评相关性分析。
// 用法：node scripts/image_metrics.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createRequire } from 'node:module';
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const harnessRoot = path.resolve(scriptDir, '..', '..', '..', 'a1-mini-demo');
const BROWSERS_DIR = path.join(harnessRoot, '.playwright-browsers');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= BROWSERS_DIR;
// playwright 只装在 a1-mini-demo，从那里显式加载，避免从 big/ 向上解析失败。
const requireFromDemo = createRequire(path.join(harnessRoot, 'package.json'));
const { chromium } = requireFromDemo('playwright');

const root = path.resolve(scriptDir, '..');
const trialsDir = path.join(root, 'trials');
const outDir = path.join(root, 'out');
fs.mkdirSync(outDir, { recursive: true });

const items = [];
for (const dir of fs.readdirSync(trialsDir)) {
  const summaryPath = path.join(trialsDir, dir, 'summary.json');
  const metaPath = path.join(trialsDir, dir, 'meta.json');
  if (!fs.existsSync(summaryPath) || !fs.existsSync(metaPath)) continue;
  const summary = JSON.parse(fs.readFileSync(summaryPath, 'utf8'));
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  if (summary.error || !summary.selected?.label) continue;
  const shot = path.join(trialsDir, dir, summary.selected.label, 'harness', 'shots', 'frame_0.png');
  if (!fs.existsSync(shot)) continue;
  items.push({ trial: dir, arm: meta.arm, rep: meta.rep ?? '', shot });
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
const rows = [];
for (const it of items) {
  const b64 = fs.readFileSync(it.shot).toString('base64');
  const metrics = await page.evaluate(async (dataUrl) => {
    const img = new Image();
    img.src = dataUrl;
    await img.decode();
    const w = img.width, h = img.height;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, w, h).data;
    const at = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    // 四角背景参考色（取 8x8 角块均值）
    const corners = [];
    for (const [cx, cy] of [[0, 0], [w - 8, 0], [0, h - 8], [w - 8, h - 8]]) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = cy; y < cy + 8; y++) for (let x = cx; x < cx + 8; x++) { const [pr, pg, pb] = at(x, y); r += pr; g += pg; b += pb; n++; }
      corners.push([r / n, g / n, b / n]);
    }
    const bg = [0, 1, 2].map(k => corners.reduce((a, c) => a + c[k], 0) / corners.length);
    const diffBg = (r, g, b) => Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]);
    const TH = 45;
    let fg = 0, fgCenter = 0, centerPixels = 0, edgeSum = 0, edgeN = 0;
    let lumSum = 0, lumSq = 0;
    const colorSet = new Set();
    const cx0 = Math.floor(w * 0.25), cx1 = Math.ceil(w * 0.75);
    const cy0 = Math.floor(h * 0.25), cy1 = Math.ceil(h * 0.75);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const [r, g, b] = at(x, y);
        const isFg = diffBg(r, g, b) > TH;
        if (isFg) {
          fg++;
          if (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) fgCenter++;
        }
        if (x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1) centerPixels++;
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        lumSum += lum; lumSq += lum * lum;
        colorSet.add(`${r >> 5},${g >> 5},${b >> 5}`);
        if (x > 0 && y > 0) {
          const [rl, gl, bl] = at(x - 1, y);
          const [ru, gu, bu] = at(x, y - 1);
          edgeSum += Math.abs(r - rl) + Math.abs(g - gl) + Math.abs(b - bl) + Math.abs(r - ru) + Math.abs(g - gu) + Math.abs(b - bu);
          edgeN++;
        }
      }
    }
    const N = w * h;
    const meanLum = lumSum / N;
    const varLum = lumSq / N - meanLum * meanLum;
    return {
      width: w, height: h,
      coverage: +(fg / N).toFixed(4),
      centerConcentration: +(centerPixels > 0 ? fgCenter / Math.max(1, fg) / (centerPixels / N) : 0).toFixed(4),
      edgeDensity: +(edgeSum / Math.max(1, edgeN) / 765).toFixed(4),
      colorDiversity: colorSet.size,
      brightnessVar: +varLum.toFixed(2)
    };
  }, `data:image/png;base64,${b64}`);
  rows.push({ trial: it.trial, arm: it.arm, rep: it.rep, ...metrics });
  console.log(`[image] ${it.trial} cov=${metrics.coverage} center=${metrics.centerConcentration} edge=${metrics.edgeDensity} colors=${metrics.colorDiversity}`);
}

await browser.close();
const columns = ['trial', 'arm', 'rep', 'width', 'height', 'coverage', 'centerConcentration', 'edgeDensity', 'colorDiversity', 'brightnessVar'];
const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = [columns.join(','), ...rows.map(r => columns.map(c => esc(r[c])).join(','))].join('\n') + '\n';
fs.writeFileSync(path.join(outDir, 'image_metrics.csv'), csv, 'utf8');
console.log(`[image] wrote image_metrics.csv (${rows.length} artifacts)`);
