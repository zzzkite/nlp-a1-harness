// Step 6 — G10 相机/构图静态代理断言。
// G6–G9 直接复用 step5/geo_assert.mjs（源码级几何代理）；G10 检查相机契约是否落地。
// 同样是代理指标：测"代码里有没有写相机/构图约束"，不是渲染真值。最终裁判仍是盲评 H1/H2。
import fs from 'node:fs';
import { assertGeometry as assertGeo5 } from '../step5/geo_assert.mjs';

export function assertComposition(html) {
  const checks = [];
  const has = (re, name, detail, pass) => checks.push({ id: name, pass: !!pass, detail });

  const camCtor = html.match(/new\s+THREE\.PerspectiveCamera\s*\(([^)]*)\)/i);
  const args = camCtor ? camCtor[1].split(',').map(s => s.trim()).filter(Boolean) : [];
  has(/x/, 'C1_camera_params', `PerspectiveCamera 显式四参数: ${args.length >= 4}`, args.length >= 4);

  const posSet = html.match(/camera\.position\.set\s*\(([^)]*)\)/i);
  has(/x/, 'C2_explicit_position', `显式 camera.position.set: ${!!posSet}`, !!posSet);

  has(/x/, 'C3_look_at', `存在 camera.lookAt(...): ${/camera\.lookAt\s*\(/i.test(html)}`, /camera\.lookAt\s*\(/i.test(html));

  const resizeOk = /addEventListener\s*\(\s*['"]resize['"]/i.test(html)
    && /updateProjectionMatrix\s*\(/i.test(html)
    && /setSize\s*\(/i.test(html);
  has(/x/, 'C4_resize_triple', `resize 三件套(setSize/updateProjectionMatrix/listener): ${resizeOk}`, resizeOk);

  // 非正视角：camera.position.set 的 X 参数非零，或注释里声明 3/4 视角。
  let offAxis = false;
  if (posSet) {
    const first = posSet[1].split(',')[0];
    const x = parseFloat(first);
    if (Number.isFinite(x) && Math.abs(x) > 0.2) offAxis = true;
  }
  if (!offAxis) offAxis = /three[- ]quarter|3\/4\s*view/i.test(html);
  has(/x/, 'C5_off_axis', `非正视角(3/4 或 X 偏移): ${offAxis}`, offAxis);

  const passed = checks.filter(c => c.pass).length;
  return {
    id: 'G10', name: 'camera_composed', passed, total: checks.length,
    pass: passed >= 4,
    detail: passed >= 4
      ? `相机契约落地 ${passed}/5（显式视角+lookAt+resize）。`
      : `相机契约仅 ${passed}/5，可能仍是默认正视角 / 无 lookAt / 无 resize。`,
    checks
  };
}

export function assertGeometry6(html) {
  const g5 = assertGeo5(html);
  const g10 = assertComposition(html);
  return {
    passed: g5.passed + g10.passed,
    total: g5.total + g10.total,
    allPass: g5.allPass && g10.pass,
    geo5: g5,
    g10,
    // 与 step5 兼容的扁平字段
    checks: [...g5.checks, { ...g10, pass: g10.pass }]
  };
}

export function failingAssertions6(geo6) {
  const g5fails = geo6.geo5.checks.filter(c => !c.pass);
  const out = [];
  const fix5 = {
    G6: '- [G6 喙形状] Replace the beak geometry with THREE.LatheGeometry or an elongated sphere. Never use ConeGeometry for the beak. Point the tip along X.',
    G7: '- [G7 轮轴一致] Rotate BOTH wheels on Z with ONE expression and the same sign, e.g. wheel.rotation.z = -distance / WHEEL_R. Remove any Y-axis wheel spin.',
    G8: '- [G8 运动学统一] Introduce ONE shared phase variable and use it to drive BOTH the wheels and the leg/pedal positions.',
    G9: '- [G9 穿模防护] Define named anchors (NECK_BASE, NECK_TIP, HEAD_CENTER, BEAK_ROOT) and rebuild the neck with THREE.TubeGeometry along a CatmullRomCurve3.'
  };
  for (const c of g5fails) out.push(fix5[c.id]);
  if (!geo6.g10.pass) {
    out.push('- [G10 相机/构图] Place the camera OUTSIDE the group at a front-side three-quarter view (nonzero X offset, elevated Y, positive Z), call camera.lookAt(the pelican+bicycle group), make the subject fill 40-70% of the frame, and add a complete resize handler (camera.aspect + updateProjectionMatrix + setSize).');
  }
  return out.length ? out.join('\n') : 'All geometry assertions passed. Do not change the geometry; only fix any remaining runtime errors.';
}

if (process.argv[1] && process.argv[1].endsWith('geo6_assert.mjs') && process.argv[2]) {
  const html = fs.readFileSync(process.argv[2], 'utf8');
  console.log(JSON.stringify(assertGeometry6(html), null, 2));
}
