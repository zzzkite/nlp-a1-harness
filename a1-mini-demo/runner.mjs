import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Keep browser binaries together with the project on the F drive.
const BROWSERS_DIR = 'F:/University/Postgraduate2/NLP/Final Project/a1-mini-demo/.playwright-browsers';
process.env.PLAYWRIGHT_BROWSERS_PATH ||= BROWSERS_DIR;
const { chromium } = await import('playwright');

const root = path.dirname(fileURLToPath(import.meta.url));
const artifact = process.argv[2] || path.join(root, 'artifacts', 'candidate.html');
const outDir = process.env.A1_OUT_DIR ? path.resolve(process.env.A1_OUT_DIR) : path.join(root, 'out');
fs.mkdirSync(path.join(outDir, 'shots'), { recursive: true });

const html = fs.readFileSync(artifact, 'utf8');
const artifactDir = path.dirname(artifact);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const name = decodeURIComponent(url.pathname);
  if (name === '/' || name === '/candidate.html') {
    res.writeHead(200, { 'Content-Type': types['.html'] });
    res.end(html);
    return;
  }
  const file = path.join(artifactDir, name);
  if (!file.startsWith(artifactDir)) { res.writeHead(403).end('forbidden'); return; }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  });
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });

// Model-agnostic rendering instrumentation: intercept WebGL draw calls before
// any page script runs. Works even when the artifact does not expose __A1__.
await ctx.addInitScript(() => {
  window.__A1_DIAG__ = { drawCalls: 0, triangles: 0, contexts: 0, frames: 0 };
  const origGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const gl = origGetContext.call(this, type, ...rest);
    if (gl && /webgl/i.test(String(type)) && !gl.__a1Wrapped) {
      gl.__a1Wrapped = true;
      window.__A1_DIAG__.contexts++;
      for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
        const orig = gl[name];
        if (typeof orig !== 'function') continue;
        gl[name] = function (...args) {
          window.__A1_DIAG__.drawCalls++;
          try {
            const mode = args[0];
            const indexed = name.startsWith('drawElements');
            const count = indexed ? args[1] : args[2];
            const instanced = name.endsWith('Instanced');
            const instances = instanced ? (indexed ? args[4] : args[3]) : 1;
            if (mode === gl.TRIANGLES) {
              window.__A1_DIAG__.triangles += Math.floor(count / 3) * (instances || 1);
            }
          } catch { /* ignore instrumentation errors */ }
          return orig.apply(this, args);
        };
      }
    }
    return gl;
  };
  const origRaf = window.requestAnimationFrame;
  if (typeof origRaf === 'function') {
    window.requestAnimationFrame = function (cb) {
      return origRaf.call(this, function (t) {
        window.__A1_DIAG__.frames++;
        return cb(t);
      });
    };
  }
});

const page = await ctx.newPage();
const consoleErrors = [];
const pageErrors = [];
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => pageErrors.push(e.message));

let launchSuccess = false;
let hookUsed = false;
try {
  await page.goto(`http://127.0.0.1:${port}/candidate.html`, { waitUntil: 'load', timeout: 30000 });
  await page.waitForSelector('canvas', { timeout: 30000 });
  await page.waitForTimeout(600);
  hookUsed = await page.evaluate(() => window.__A1__?.ready === true);
  launchSuccess = true;
} catch (e) {
  consoleErrors.push(`launch: ${e.message}`);
}

const shots = [];
let state = null;
let cameraDelta = null;
let cameraMoved = false;
let webgl = { drawCalls: 0, triangles: 0, contexts: 0, frames: 0 };
const frameBuffers = [];
let beforeBuf = null;
let afterBuf = null;

async function dragCamera() {
  await page.mouse.move(640, 360);
  await page.mouse.down();
  await page.mouse.move(770, 300, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
}

function byteDiffRatio(a, b) {
  if (!a || !b || a.length !== b.length) return 1;
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  return diff / a.length;
}

if (launchSuccess) {
  webgl = await page.evaluate(() => ({ ...window.__A1_DIAG__ }));
  if (hookUsed) {
    for (const view of ['side', 'front', 'threequarter']) {
      for (const p of [0, 0.25, 0.5, 0.75]) {
        await page.evaluate(({ view, p }) => {
          window.__A1__.setView(view);
          window.__A1__.setPedalPhase(p * Math.PI * 2);
        }, { view, p });
        await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
        const file = path.join(outDir, 'shots', `${view}_${String(p).replace('.', '_')}.png`);
        const buf = await page.screenshot({ path: file });
        frameBuffers.push(buf);
        shots.push(path.relative(root, file).replaceAll('\\', '/'));
      }
    }
    const beforeState = await page.evaluate(() => window.__A1__.getState());
    await dragCamera();
    const afterState = await page.evaluate(() => window.__A1__.getState());
    state = afterState;
    cameraDelta = Math.hypot(...afterState.camera.map((v, i) => v - beforeState.camera[i]));
    cameraMoved = cameraDelta > 0.01;
    const file = path.join(outDir, 'shots', 'camera_replay.png');
    afterBuf = await page.screenshot({ path: file });
    shots.push(path.relative(root, file).replaceAll('\\', '/'));
  } else {
    for (let i = 0; i < 4; i++) {
      await page.waitForTimeout(500);
      const file = path.join(outDir, 'shots', `frame_${i}.png`);
      const buf = await page.screenshot({ path: file });
      frameBuffers.push(buf);
      shots.push(path.relative(root, file).replaceAll('\\', '/'));
    }
    beforeBuf = frameBuffers.at(-1);
    await dragCamera();
    const file = path.join(outDir, 'shots', 'camera_replay.png');
    afterBuf = await page.screenshot({ path: file });
    shots.push(path.relative(root, file).replaceAll('\\', '/'));
    cameraMoved = !beforeBuf.equals(afterBuf);
  }
}

const hasCanvas = launchSuccess ? (await page.locator('canvas').count()) > 0 : false;

// G5: source compliance, model-agnostic and cheap.
const forbidden = [
  [/<svg[\s>]/i, 'svg element'],
  [/getContext\(\s*['"]2d['"]\s*\)/i, '2D canvas context'],
  [/GLTFLoader|\.gltf|\.glb/i, 'external 3D model'],
  [/<video[\s>]/i, 'video element']
];
const violations = forbidden.filter(([re]) => re.test(html)).map(([, label]) => label);

const distinctFrames = new Set(frameBuffers.map(b => b.toString('base64'))).size;
const adjacentDiffs = frameBuffers.slice(1).map((b, i) => +byteDiffRatio(frameBuffers[i], b).toFixed(4));

const diagnostics = {
  webglContexts: webgl.contexts,
  webglDrawCalls: webgl.drawCalls,
  webglTriangles: webgl.triangles,
  animationFrames: webgl.frames,
  frameCount: frameBuffers.length,
  distinctFrames,
  adjacentFrameDiffRatios: adjacentDiffs,
  cameraDragDiffRatio: beforeBuf && afterBuf ? +byteDiffRatio(beforeBuf, afterBuf).toFixed(4) : null,
  screenshotBytes: frameBuffers.map(b => b.length),
  sourceBytes: Buffer.byteLength(html),
  sourceViolations: violations
};

const gates = {
  G1_launch: launchSuccess && pageErrors.length === 0,
  G2_console: consoleErrors.length === 0,
  G3_render: (webgl.drawCalls > 0) || (state?.drawCalls ?? 0) > 0,
  G4_controls: cameraMoved,
  G5_compliant: violations.length === 0
};

const report = {
  timestamp: new Date().toISOString(),
  artifact: path.relative(root, artifact).replaceAll('\\', '/'),
  launchSuccess,
  hookUsed,
  checks: {
    hasCanvas,
    drawCalls: state?.drawCalls ?? webgl.drawCalls,
    triangles: state?.triangles ?? webgl.triangles,
    cameraMoved,
    cameraDelta
  },
  gates,
  diagnostics,
  consoleErrors,
  pageErrors,
  state,
  shots
};
fs.writeFileSync(path.join(outDir, 'report.json'), JSON.stringify(report, null, 2), 'utf8');

console.log(JSON.stringify({
  launchSuccess,
  hookUsed,
  consoleErrors: consoleErrors.length,
  pageErrors: pageErrors.length,
  drawCalls: diagnostics.webglDrawCalls,
  triangles: diagnostics.webglTriangles,
  distinctFrames: diagnostics.distinctFrames,
  cameraMoved,
  gates,
  shots: shots.length,
  report: path.relative(root, path.join(outDir, 'report.json')).replaceAll('\\', '/')
}, null, 2));

await browser.close();
server.close();
if (!launchSuccess || consoleErrors.length || pageErrors.length) process.exitCode = 1;
