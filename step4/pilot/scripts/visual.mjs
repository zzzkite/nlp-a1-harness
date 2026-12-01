import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

const round = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n;

function avg(arr) {
  if (!Array.isArray(arr) || !arr.length) return 0;
  return arr.reduce((a, b) => a + Number(b || 0), 0) / arr.length;
}

export function visualMetrics(report, gates) {
  const d = report?.diagnostics || {};
  const shots = Array.isArray(report?.shots) ? report.shots : [];
  const shotBytes = Array.isArray(d.screenshotBytes) ? d.screenshotBytes : [];
  const emptyShots = shotBytes.filter(b => !b || b < 1000).length;
  const frameDiffs = Array.isArray(d.adjacentFrameDiffRatios) ? d.adjacentFrameDiffRatios.map(Number).filter(Number.isFinite) : [];
  const distinct = Number(d.distinctFrames ?? 0);
  const pageErrors = (report?.pageErrors || []).length;
  const consoleErrors = (report?.consoleErrors || []).length;

  let score = 0;
  score += gates?.launch ? 15 : 0;
  score += gates?.console ? 10 : 0;
  score += gates?.render ? 15 : 0;
  score += gates?.compliant ? 10 : 0;
  score += gates?.controls ? 10 : 0;
  score += Math.min(4, distinct) * 5;
  score += Math.min(15, avg(frameDiffs) * 30);
  score += report?.checks?.cameraMoved ? 5 : 0;
  score += shots.length >= 4 && emptyShots === 0 ? 5 : 0;
  score -= pageErrors * 10;
  score -= consoleErrors * 5;
  score = Math.max(0, Math.min(100, round(score, 2)));

  return {
    visualScore: score,
    distinctFrames: distinct,
    frameDiffMean: round(avg(frameDiffs), 3),
    frameDiffs,
    cameraMoved: !!(report?.checks?.cameraMoved),
    cameraDragDiffRatio: round(Number(d.cameraDragDiffRatio ?? 0), 3),
    shotCount: shots.length,
    emptyShots,
    screenshotBytes: shotBytes,
    pageErrors,
    consoleErrors,
    drawCalls: Number(d.webglDrawCalls ?? report?.checks?.drawCalls ?? 0),
    triangles: Number(d.webglTriangles ?? report?.checks?.triangles ?? 0)
  };
}

export function visualDiagnosticCard(report, gates, html = '') {
  const m = visualMetrics(report, gates);
  const lines = [];
  const push = (p, text) => lines.push(`- ${p}: ${text}`);

  if (!gates?.launch || m.pageErrors > 0) {
    push('P0 runtime', `launch=${!!gates?.launch}, pageErrors=${m.pageErrors}. Fix page errors before visual polish.`);
  } else {
    push('P0 runtime', 'launch passed, no page errors.');
  }

  if (!gates?.render || m.drawCalls <= 0 || m.triangles <= 0) {
    push('P0 render', `drawCalls=${m.drawCalls}, triangles=${m.triangles}. Ensure procedural WebGL geometry is actually drawn.`);
  } else {
    push('P0 render', `drawCalls=${m.drawCalls}, triangles=${m.triangles}. WebGL render is active.`);
  }

  if (m.emptyShots > 0 || m.shotCount < 4) {
    push('P1 visibility', `${m.emptyShots} empty screenshots among ${m.shotCount} shots. Ensure the canvas fills the viewport and screenshots are not blank.`);
  } else if (m.distinctFrames <= 1) {
    push('P1 visibility/animation', `distinctFrames=${m.distinctFrames}; frames are visually static. Update transforms every animation frame.`);
  } else {
    push('P1 visibility', `frameCount=${m.shotCount}, distinctFrames=${m.distinctFrames}. Frames are non-empty and changing.`);
  }

  if (m.distinctFrames <= 1 || m.frameDiffMean < 0.01) {
    push('P2 animation', `mean adjacent frame diff=${m.frameDiffMean}; animation evidence is weak. Wheel rotation, body bob and leg motion must be frame-dependent.`);
  } else {
    push('P2 animation', `mean adjacent frame diff=${m.frameDiffMean}; animation evidence present.`);
  }

  if (!gates?.controls || !m.cameraMoved || m.cameraDragDiffRatio < 0.01) {
    push('P2 controls', `cameraMoved=${m.cameraMoved}, dragDiff=${m.cameraDragDiffRatio}. Check OrbitControls, renderer canvas events and controls.update().`);
  } else {
    push('P2 controls', `cameraMoved=${m.cameraMoved}, dragDiff=${m.cameraDragDiffRatio}. Drag response detected.`);
  }

  if (!gates?.compliant) {
    push('P3 compliance', 'Source compliance failed. Remove SVG, 2D canvas, external 3D models and video.');
  } else {
    push('P3 compliance', 'Source compliance passed.');
  }

  const hasManifest = /SCENE_MANIFEST/i.test(html || '');
  push('P3 scene manifest', hasManifest ? 'SCENE_MANIFEST found.' : 'SCENE_MANIFEST missing; add a short comment describing camera, pelican, bicycle, pedal-leg mapping and wheel rotation.');

  lines.push('', `Visual proxy score: ${m.visualScore}/100. Higher is better, but this is not a substitute for human H1/H2.`);
  return lines.join('\n');
}

export function visualFeedbackMessages(systemPrompt, currentHtml, report, gates) {
  const templatePath = path.join(here, '..', 'prompts', 'visual_feedback.txt');
  const template = fs.readFileSync(templatePath, 'utf8');
  const content = template
    .replace('{{TASK}}', systemPrompt)
    .replace('{{VISUAL_DIAGNOSIS}}', visualDiagnosticCard(report, gates, currentHtml))
    .replace('{{HTML}}', currentHtml);
  return [{ role: 'user', content }];
}
