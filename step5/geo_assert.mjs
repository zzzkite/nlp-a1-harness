// Step 5 — 静态几何断言 G6–G9。
// 直接从生成的 HTML 源码做模式检测，不需要运行时 scene 对象。
// 注意：这些是"代理指标"(proxy)——检测源码里的写法是否符合约束式几何范式，
// 不是渲染后的真值。局限见 README.md。
import fs from 'node:fs';

function readLines(html) {
  return html.split(/\r?\n/);
}

// G6 喙形状：找 beak/bill 相关声明，检查是否落在 ConeGeometry 上。
function assertBeak(lines) {
  const coneLines = [];
  const latheLines = [];
  const beakCone = [];
  lines.forEach((line, i) => {
    if (/ConeGeometry/i.test(line)) {
      coneLines.push(i + 1);
      if (/beak|bill|pouch/i.test(line)) beakCone.push(i + 1);
    }
    if (/LatheGeometry/i.test(line)) latheLines.push(i + 1);
  });
  // 喙变量与 ConeGeometry 在同一行或紧邻 3 行内视为"锥形喙"。
  let nearBeakCone = [];
  lines.forEach((line, i) => {
    if (!/beak|bill/i.test(line)) return;
    for (let j = Math.max(0, i - 3); j <= Math.min(lines.length - 1, i + 3); j++) {
      if (/ConeGeometry/i.test(lines[j])) { nearBeakCone.push(j + 1); break; }
    }
  });
  const pass = nearBeakCone.length === 0 && beakCone.length === 0;
  return {
    id: 'G6', name: 'beak_not_cone', pass,
    evidence: {
      coneLines, latheLines, coneNearBeakLines: [...new Set(nearBeakCone)], coneOnBeakLine: beakCone
    },
    detail: pass
      ? '喙未使用 ConeGeometry（或不存在喙的锥形写法）。'
      : `喙疑似使用 ConeGeometry（相关行 ${[...new Set(nearBeakCone), ...beakCone].join(',')}），正面视角会呈"头上插锥"。`
  };
}

// G7 轮轴一致：抓取所有 *.rotation.[xyz] 中作用在 wheel/tire 上的轴，检查是否同轴同向。
function assertWheelAxis(lines) {
  const hits = [];
  lines.forEach((line, i) => {
    if (!/wheel|tire/i.test(line)) return;
    const m = line.match(/([\w.]+)\.rotation\.([xyz])\s*([+\-*/]?=)/gi) || [];
    for (const h of m) {
      const axis = h.match(/\.rotation\.([xyz])/i)?.[1]?.toLowerCase();
      const op = h.match(/([+\-*/]?=)/)?.[1];
      hits.push({ line: i + 1, expr: h.trim(), axis, op, raw: line.trim().slice(0, 160) });
    }
  });
  const axes = [...new Set(hits.map(h => h.axis).filter(Boolean))];
  const pass = hits.length > 0 && axes.length === 1 && axes[0] !== 'y';
  return {
    id: 'G7', name: 'wheel_axis_consistent', pass,
    evidence: { hits, axes },
    detail: pass
      ? `所有轮子旋转都作用在 ${axes[0].toUpperCase()} 轴，方向一致。`
      : hits.length === 0
        ? '未检测到轮子旋转语句（无法判定，判失败）。'
        : `轮子旋转轴不统一或用了 Y 轴：${axes.map(a => a.toUpperCase()).join('/')}（共 ${hits.length} 处）。`
  };
}

// G8 运动学统一：是否存在一个共享相位变量同时驱动轮子与腿/曲柄。
function assertKinematics(lines) {
  const src = lines.join('\n');
  const phaseNames = [...new Set(
    [...src.matchAll(/\b(pedalPhase|crankPhase|wheelAngle|wheelRotation|phase|t)\b/g)].map(m => m[1])
  )];
  const shared = [];
  for (const name of phaseNames) {
    const re = new RegExp(`\\b${name}\\b`, 'g');
    const wheelUse = lines.some(l => re.test(l) && /wheel|tire/i.test(l));
    re.lastIndex = 0;
    const legUse = lines.some(l => re.test(l) && /leg|pedal|crank|foot|thigh|shin/i.test(l));
    if (wheelUse && legUse) shared.push(name);
  }
  const pass = shared.length > 0;
  return {
    id: 'G8', name: 'shared_kinematics', pass,
    evidence: { phaseNames, shared },
    detail: pass
      ? `检测到共享相位变量 ${shared.join(', ')} 同时驱动轮子与腿/曲柄。`
      : '没有发现同时驱动轮子与腿/曲柄的共享相位变量（动画可能各自为政）。'
  };
}

// G9 穿模防护：脖子是否用曲线/锚点派生，而非硬编码 Cylinder + 散落坐标。
function assertNeckTopology(lines) {
  const src = lines.join('\n');
  const tubeNeck = /TubeGeometry/i.test(src) && /neck/i.test(src);
  const latheNeck = /LatheGeometry/i.test(src) && /neck/i.test(src);
  const anchorNames = [...new Set(
    [...src.matchAll(/\b(NECK_BASE|NECK_TIP|HEAD_CENTER|BEAK_ROOT|WHEEL_AXIS_Z|CRANK_PHASE)\b/g)].map(m => m[1])
  )];
  const cylinderNeck = lines.some(l => /CylinderGeometry/i.test(l) && /neck/i.test(l));
  const pass = (tubeNeck || latheNeck) && anchorNames.length >= 2;
  return {
    id: 'G9', name: 'neck_anchored', pass,
    evidence: { tubeNeck, latheNeck, cylinderNeck, anchorNames },
    detail: pass
      ? `脖子用曲线/旋转体且定义了 ${anchorNames.length} 个命名锚点。`
      : `脖子仍为硬堆叠或缺少锚点（Tube=${tubeNeck}, Lathe=${latheNeck}, 锚点数=${anchorNames.length}）。`
  };
}

export function assertGeometry(html) {
  const lines = readLines(html);
  const checks = [assertBeak(lines), assertWheelAxis(lines), assertKinematics(lines), assertNeckTopology(lines)];
  return {
    passed: checks.filter(c => c.pass).length,
    total: checks.length,
    allPass: checks.every(c => c.pass),
    checks
  };
}

// 供反馈模板渲染：只输出失败断言的可执行指令。
export function failingAssertionsText(geo) {
  const fails = geo.checks.filter(c => !c.pass);
  if (!fails.length) return 'All geometry assertions passed. Do not change the geometry; only fix any remaining runtime errors.';
  const fix = {
    G6: '- [G6 喙形状] Replace the beak geometry with THREE.LatheGeometry (a revolved profile) or an elongated sphere. Do NOT use ConeGeometry for the beak. Rotate the beak so its tip points along the bicycle travel direction (-X or +X), not +Y.',
    G7: '- [G7 轮轴一致] Make every wheel rotate on the SAME axis. If the bicycle travels along X, wheels are discs in the XY plane and must rotate on Z: use one expression like wheel.rotation.z = -distance / WHEEL_R for BOTH wheels with the same sign. Remove any wheel rotation on Y.',
    G8: '- [G8 运动学统一] Introduce ONE shared phase variable (e.g. const pedalPhase) and use it to drive BOTH the wheel rotation and the leg/pedal positions. Remove independent hardcoded leg animations.',
    G9: '- [G9 穿模防护] Define named anchors (NECK_BASE, NECK_TIP, HEAD_CENTER, BEAK_ROOT). Rebuild the neck as THREE.TubeGeometry along a CatmullRomCurve3 from NECK_BASE to NECK_TIP so it joins body and head continuously. Derive head and beak positions from the anchors instead of standalone numeric coordinates.'
  };
  return fails.map(c => fix[c.id]).join('\n');
}

if (process.argv[1] && process.argv[1].endsWith('geo_assert.mjs') && process.argv[2]) {
  const html = fs.readFileSync(process.argv[2], 'utf8');
  console.log(JSON.stringify(assertGeometry(html), null, 2));
}
