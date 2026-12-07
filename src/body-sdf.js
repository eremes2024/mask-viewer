import * as THREE from "three";
import {
  clamp,
  smoothstep01,
  REST_ARM_Z,
  BIND_LEG_Z,
  REST_LEG_Z,
  HIPS_BASE_Y,
  BASE_SPINE_Y,
  BASE_CHEST_Y,
  BASE_THIGH_LEN,
  BASE_CALF_LEN,
  MORPH_GROWTH,
  LEG_HEIGHT_GROWTH,
  TORSO_HEIGHT_GROWTH,
  TOTAL_HEIGHT_GROWTH,
  FOOT_SOLE_DROP,
  SNEAKER_SOLE_H,
  PUMP_INSTEP_DROP,
  ANKLE_STUB_DROP,
  KEY_LIGHT_DIR_NORM
} from "./config.js";
import {
  createTileableLeopardTexture,
  skinMicroTex,
  backAcneTex,
  feminineLegHairTex,
  feminineArmHairTex,
  feminineUnderarmHairTex,
  pubicHairTex
} from "./textures.js";

export function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return (a < b ? a : b) - h * h * h * k * (1.0 / 6.0);
}

export function smax(a, b, k) {
  return -smin(-a, -b, k);
}

// ทรงกรวยปลายมนแบบต่อเนื่องแม่นยำ (Exact C1 Continuous Round Cone / Tapered Capsule ของ Inigo Quilez)
export function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  if (l2 < 1e-10) {
    const dx = px - ax, dy = py - ay, dz = pz - az;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - Math.max(r1, r2);
  }
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  if (a2 <= 1e-10) {
    if (r1 >= r2) {
      const dx = px - ax, dy = py - ay, dz = pz - az;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - r1;
    }
    const dx = px - bx, dy = py - by, dz = pz - bz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r2;
  }
  const il2 = 1.0 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xox = pax * l2 - bax * y;
  const xoy = pay * l2 - bay * y;
  const xoz = paz * l2 - baz * y;
  const x2 = xox * xox + xoy * xoy + xoz * xoz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

export function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  const kx = dx / rx, ky = dy / ry, kz = dz / rz;
  const k0 = Math.sqrt(kx * kx + ky * ky + kz * kz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1x = dx / (rx * rx), k1y = dy / (ry * ry), k1z = dz / (rz * rz);
  return (k0 * (k0 - 1.0)) / Math.sqrt(k1x * k1x + k1y * k1y + k1z * k1z);
}

export function distToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const len2 = bax * bax + bay * bay + baz * baz;
  const h = len2 > 1e-8 ? clamp((pax * bax + pay * bay + paz * baz) / len2, 0.0, 1.0) : 0.0;
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

// Smooth Weighted-Harmonic Monotone Cubic Spline (เกลี่ยความชันต่อเนื่องไร้ขั้นพักแข็งและไม่เกิดคลื่น Overshoot)
export function createMonotoneSpline(xs, ys) {
  const n = xs.length;
  const d = new Float64Array(n - 1);
  const m = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) d[k] = (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) {
      m[k] = 0;
    } else {
      const h0 = xs[k] - xs[k - 1];
      const h1 = xs[k + 1] - xs[k];
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
    }
  }
  for (let k = 0; k < n - 1; k++) {
    if (d[k] === 0) {
      m[k] = 0;
      m[k + 1] = 0;
    } else {
      const a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[k] = tau * a * d[k];
        m[k + 1] = tau * b * d[k];
      }
    }
  }
  return function evalSpline(v) {
    if (v <= xs[0]) return ys[0];
    if (v >= xs[n - 1]) return ys[n - 1];
    let k = 0;
    while (k < n - 2 && v > xs[k + 1]) k++;
    const h = xs[k + 1] - xs[k];
    const t = (v - xs[k]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k]
      + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

// เกลี่ยตารางความโค้ง 1 มิติด้วย Binomial/Gaussian Kernel เพื่อให้ความโค้ง (Curvature) ต่อเนื่องระดับ C2 ไร้คลื่นเงาสะท้อน
export function smoothProfileTable1D(arr, passes = 6) {
  const n = arr.length;
  const tmp = new Float32Array(n);
  for (let p = 0; p < passes; p++) {
    tmp[0] = arr[0];
    tmp[n - 1] = arr[n - 1];
    for (let i = 1; i < n - 1; i++) {
      tmp[i] = 0.25 * arr[i - 1] + 0.50 * arr[i] + 0.25 * arr[i + 1];
    }
    arr.set(tmp);
  }
}

// พิกัดโครงกระดูกมาตรฐานสัดส่วนมนุษย์จริง:
// - ร่างปกติ (morphAmount = 0): สูง 155.0 ซม. สวมรองเท้าผ้าใบ (Casual Sneakers)
// - ร่างหน้ากาก (morphAmount = 1): สูง ~173.6 ซม. (+18.6 ซม.) สวมรองเท้าส้นสูงสีทองแบบเรียบ (Gold High-Heel Pumps)
// (Bone & foot dimension constants imported from ./config.js)


export function createBodyRigHierarchy(morphAmount = 0) {
  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, HIPS_BASE_Y + LEG_HEIGHT_GROWTH * morphAmount, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, BASE_SPINE_Y + MORPH_GROWTH.spineExtend * morphAmount, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, BASE_CHEST_Y + MORPH_GROWTH.chestExtend * morphAmount, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.set(0, 0.178, -0.004);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'head';
  // ปรับความยาวช่วงคอให้สมส่วนมนุษย์หญิงจริง (ลด 8 มม. ซิงก์ Bind Pose และ Runtime 0.000 มม.)
  head.position.set(0, 0.118, 0.001);
  neck.add(head);

  const breastL = new THREE.Bone();
  breastL.name = 'breastL';
  breastL.position.set(-0.058, 0.080, 0.12);
  chest.add(breastL);

  const breastR = new THREE.Bone();
  breastR.name = 'breastR';
  breastR.position.set(0.058, 0.080, 0.12);
  chest.add(breastR);

  function makeArmChain(side, tag) {
    const shoulder = new THREE.Bone();
    shoulder.name = `shoulder${tag}`;
    shoulder.rotation.order = 'YXZ';
    shoulder.position.set(side * (0.048 + MORPH_GROWTH.shoulderExtend * morphAmount), 0.148, -0.005);
    chest.add(shoulder);

    const upperArm = new THREE.Bone();
    upperArm.name = `upperArm${tag}`;
    upperArm.rotation.order = 'XZY';
    upperArm.position.set(side * 0.070, -0.034, 0);
    upperArm.rotation.z = side * REST_ARM_Z;
    shoulder.add(upperArm);

    const foreArm = new THREE.Bone();
    foreArm.name = `foreArm${tag}`;
    foreArm.position.set(0, -0.212, 0.005);
    upperArm.add(foreArm);

    const hand = new THREE.Bone();
    hand.name = `hand${tag}`;
    hand.position.set(0, -0.198, 0.005);
    foreArm.add(hand);

    return { shoulder, upperArm, foreArm, hand };
  }

  const thighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * morphAmount;
  const calfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * morphAmount;

  function makeLegChain(side, tag) {
    const thigh = new THREE.Bone();
    thigh.name = `thigh${tag}`;
    thigh.position.set(side * 0.095, -0.018, 0.004);
    thigh.rotation.z = side * BIND_LEG_Z;
    hips.add(thigh);

    const calf = new THREE.Bone();
    calf.name = `calf${tag}`;
    calf.position.set(0, -thighLen, -0.004);
    calf.rotation.z = 0;
    thigh.add(calf);

    const foot = new THREE.Bone();
    foot.name = `foot${tag}`;
    foot.position.set(0, -calfLen, -0.006);
    foot.rotation.z = -side * BIND_LEG_Z;
    calf.add(foot);

    return { thigh, calf, foot };
  }

  const armL = makeArmChain(-1, 'L');
  const armR = makeArmChain(1, 'R');
  const legL = makeLegChain(-1, 'L');
  const legR = makeLegChain(1, 'R');

  hips.updateWorldMatrix(true, true);

  const bones = [
    hips, spine, chest, neck, head,
    armL.shoulder, armL.upperArm, armL.foreArm, armL.hand,
    armR.shoulder, armR.upperArm, armR.foreArm, armR.hand,
    legL.thigh, legL.calf, legL.foot,
    legR.thigh, legR.calf, legR.foot,
    breastL, breastR
  ];

  // ดึงตำแหน่งข้อต่อจริงจากกระดูกฝั่งขวา (+X) เพื่อให้ SDF ตรงกับกระดูก 100%
  const v = new THREE.Vector3();
  const shPos = armR.upperArm.getWorldPosition(new THREE.Vector3());
  const elPos = armR.foreArm.getWorldPosition(new THREE.Vector3());
  const wrPos = armR.hand.getWorldPosition(new THREE.Vector3());
  const palmRadPos = v.set(0, -0.040, 0.013).applyMatrix4(armR.hand.matrixWorld).clone();
  const palmUlnPos = v.set(0, -0.038, -0.012).applyMatrix4(armR.hand.matrixWorld).clone();
  const tipPos = v.set(0, -0.088, 0.004).applyMatrix4(armR.hand.matrixWorld).clone();

  const hpPos = legR.thigh.getWorldPosition(new THREE.Vector3());
  const knPos = legR.calf.getWorldPosition(new THREE.Vector3());
  const akPos = legR.foot.getWorldPosition(new THREE.Vector3());

  return {
    bones,
    joints: { hips, spine, chest, neck, head, armL, armR, legL, legR, breastL, breastR },
    restPts: { shPos, elPos, wrPos, palmRadPos, palmUlnPos, tipPos, hpPos, knPos, akPos }
  };
}

// (Bone & foot dimension constants imported from ./config.js)

export function makeBodySDFEvaluator(p, restPts, opts = {}) {
  const yShift = opts.yShift || 0;
  const isMask = !!opts.isMask;
  const { shPos, elPos, wrPos, hpPos, knPos, akPos } = restPts;

  const lowHipX = p.lowerHipX || 0.158;
  const lowHipZ = p.lowerHipZ || 0.098;
  const pelvisBackZ = p.pelvisBackZ || 0.112;

  // 1. โครงลำตัวส่วนกลาง เอวทรงลูกแพร์เฟิร์ม (Soft Firm Pear) และสะโพกทรงหัวใจคว่ำ (Heart / A-shaped Glutes):
  // จบฐานลำตัวกลางอย่างสะอาดที่พื้นเชิงกราน Y_MIN = 0.668 ห้ามยื่นลงมาปิดช่องว่างระหว่างต้นขาซ้าย-ขวาที่ yt < 0.666
  const pelvCoreX = isMask ? lowHipX * 0.96 : lowHipX;
  const pelvCoreZf = isMask ? lowHipZ * 0.98 : lowHipZ;
  const ys = [
    0.668, 0.704, 0.766, 0.825, 0.888,
    0.955, 1.020, 1.078, 1.135, 1.188,
    1.236, 1.272, 1.302
  ];
  const hipWaistSpan = pelvCoreX - p.waistX;
  const rxs = [
    pelvCoreX * (isMask ? 0.80 : 0.82), // ฐานเชิงกรานจบสะอาดที่พื้นเชิงกราน Y_MIN = 0.668
    pelvCoreX * (isMask ? 0.95 : 0.96), // ช่วงเชื่อมต่อต้นขาด้านบน-ก้นล่าง ลาดต่อเนื่องเข้าเชิงกรานไร้สันขอบล่าง
    pelvCoreX,        // จุดที่กว้างที่สุดอยู่ที่สะโพกล่าง/ก้น (Inverted Heart)
    p.waistX + hipWaistSpan * 0.78,
    p.waistX + hipWaistSpan * (isMask ? 0.38 : 0.40), // เส้นโค้งยาวต่อเนื่องจากเอวคอดสู่สะโพกทรงลูกแพร์ไร้ขั้นหัก
    p.waistX,
    THREE.MathUtils.lerp(p.waistX, p.chestX, 0.20),
    THREE.MathUtils.lerp(p.waistX, p.chestX, 0.60),
    p.chestX,
    p.chestX * 0.99,
    isMask ? 0.105 : 0.090,
    isMask ? 0.050 : 0.045,
    0.036
  ];
  const zFronts = [
    pelvCoreZf * 0.78,
    pelvCoreZf * 0.90,
    pelvCoreZf,
    THREE.MathUtils.lerp(p.waistZ, lowHipZ, isMask ? 0.74 : 0.80) + (p.bellyDepth || 0.006) * 0.50,
    THREE.MathUtils.lerp(p.waistZ, lowHipZ, 0.42) + (p.bellyDepth || 0.006) * 0.85,
    p.waistZ,
    THREE.MathUtils.lerp(p.waistZ, p.chestZ, 0.18),
    THREE.MathUtils.lerp(p.waistZ, p.chestZ, 0.56),
    p.chestZ * 0.98,
    p.chestZ * 0.92,
    isMask ? 0.056 : 0.034,
    isMask ? 0.038 : 0.025,
    isMask ? 0.032 : 0.024
  ];

  const scapulaBackZ = -(p.chestBackZ || 0.086);
  const lumbarBackZ = -(p.waistBackZ || 0.064);
  const pelvisBack = -(isMask ? pelvisBackZ * 0.92 : pelvisBackZ * 0.96);
  const zBacks = [
    pelvisBack * 0.82,
    pelvisBack * 0.92, // ก้นล่างโค้งรับลงสู่ต้นขาด้านหลังอย่างนุ่มนวลไร้ขั้นตัด
    pelvisBack,        // โครงสะโพกหลังโค้งต่อเนื่องเส้นเดียวก่อนเสริมแก้มก้น
    THREE.MathUtils.lerp(lumbarBackZ, pelvisBack, isMask ? 0.70 : 0.76),
    THREE.MathUtils.lerp(lumbarBackZ, pelvisBack, isMask ? 0.28 : 0.34),
    lumbarBackZ,       // เว้าเอวหลัง (Lumbar Lordosis) ชัดเจนในมุมข้างทั้ง 2 ร่าง
    THREE.MathUtils.lerp(lumbarBackZ, scapulaBackZ, isMask ? 0.22 : 0.18),
    THREE.MathUtils.lerp(lumbarBackZ, scapulaBackZ, 0.66),
    scapulaBackZ,
    isMask ? scapulaBackZ * 0.93 : scapulaBackZ * 0.90,
    isMask ? -0.058 : -0.053,
    -0.039,
    -0.036
  ];

  const spRx = createMonotoneSpline(ys, rxs);
  const spZf = createMonotoneSpline(ys, zFronts);
  const spZb = createMonotoneSpline(ys, zBacks);

  const TAB_N = 900;
  const Y_MIN = 0.668, Y_MAX = 1.302, INV_DY = TAB_N / (Y_MAX - Y_MIN);
  const Y_MID = 0.5 * (Y_MIN + Y_MAX), Y_HALF = 0.5 * (Y_MAX - Y_MIN);
  const tabRx = new Float32Array(TAB_N + 1);
  const tabRz = new Float32Array(TAB_N + 1);
  const tabZc = new Float32Array(TAB_N + 1);
  const tabSlopeScale = new Float32Array(TAB_N + 1);
  for (let i = 0; i <= TAB_N; i++) {
    const yy = Y_MIN + (Y_MAX - Y_MIN) * (i / TAB_N);
    const zf = spZf(yy);
    const zb = spZb(yy);
    tabRx[i] = spRx(yy);
    tabRz[i] = 0.5 * (zf - zb);
    tabZc[i] = 0.5 * (zf + zb);
  }
  smoothProfileTable1D(tabRx, 18);
  smoothProfileTable1D(tabRz, 18);
  smoothProfileTable1D(tabZc, 18);

  const dyTorsoStep = (Y_MAX - Y_MIN) / TAB_N;
  for (let i = 0; i <= TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(TAB_N, i + 1);
    const span = (iNext - iPrev) * dyTorsoStep || dyTorsoStep;
    const drx = (tabRx[iNext] - tabRx[iPrev]) / span;
    const drz = (tabRz[iNext] - tabRz[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drx), Math.abs(drz));
    tabSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }
  smoothProfileTable1D(tabSlopeScale, 24);

  const armS = p.armScale;
  const legS = p.legScale;

  // แนวแขนไร้รอยคลื่นแบบ Single Unbroken Monotonic C2 Spline (หัวไหล่ -> ต้นแขน -> ข้อศอก -> ท่อนแขน -> ข้อมือ)
  // ขยายปลายท่อนแขนเลยจุดหมุนข้อมือลงไป +14 มม. แบบทรงกระบอกเรียบ (ตัดคมใน Shader ด้วย aWristH < -0.002) เพื่อเชื่อมฝ่ามือ 0.00 มม.
  const sinArm = Math.sin(REST_ARM_Z);
  const cosArm = Math.cos(REST_ARM_Z);
  const upperArmLen = Math.hypot(elPos.x - shPos.x, elPos.y - shPos.y);
  const foreArmPlanarLen = Math.hypot(wrPos.x - elPos.x, wrPos.y - elPos.y);
  const armTotalLen = upperArmLen + foreArmPlanarLen;
  const ARM_S_MIN = -0.028;
  const ARM_S_MAX = armTotalLen + 0.020;
  const ARM_TAB_N = 600;
  const ARM_INV_DS = ARM_TAB_N / (ARM_S_MAX - ARM_S_MIN);
  const ARM_S_MID = 0.5 * (ARM_S_MIN + ARM_S_MAX);
  const ARM_S_HALF = 0.5 * (ARM_S_MAX - ARM_S_MIN);

  const rWristScale = Math.min(armS, 1.04);
  const armSKnots = [
    ARM_S_MIN,
    0.000,
    upperArmLen * 0.36,
    upperArmLen * 0.78,
    upperArmLen,
    upperArmLen + foreArmPlanarLen * 0.24,
    upperArmLen + foreArmPlanarLen * 0.64,
    armTotalLen,
    ARM_S_MAX
  ];
  // เส้นโค้งรัศมีทรงแขนผู้หญิงมีมิติกล้ามเนื้อธรรมชาติ: หัวไหล่มนเรียว -> โค้งต้นแขนอ่อนๆ -> คอดรับข้อศอก -> นูนกล้ามเนื้อท่อนแขนบน -> เรียวสู่ข้อมือ 0.00 มม.
  const upperArmPlush = isMask ? 1.07 : 1.0;
  const spArmRPerp = createMonotoneSpline(armSKnots, [
    0.0414 * armS * upperArmPlush,
    0.0402 * armS * upperArmPlush,
    0.0392 * armS * upperArmPlush,
    0.0338 * armS * upperArmPlush,
    0.0306 * armS,
    0.0326 * armS,
    0.0238 * armS,
    0.0156 * rWristScale,
    0.0156 * rWristScale
  ]);
  const spArmRZ = createMonotoneSpline(armSKnots, [
    0.0422 * armS * upperArmPlush,
    0.0410 * armS * upperArmPlush,
    0.0406 * armS * upperArmPlush,
    0.0352 * armS * upperArmPlush,
    0.0318 * armS,
    0.0338 * armS,
    0.0252 * armS,
    0.0190 * rWristScale,
    0.0190 * rWristScale
  ]);
  const spArmZc = createMonotoneSpline(
    [ARM_S_MIN, 0.0, upperArmLen, armTotalLen, ARM_S_MAX],
    [shPos.z, shPos.z, elPos.z, wrPos.z, wrPos.z]
  );

  const armRPerp = new Float32Array(ARM_TAB_N + 1);
  const armRZ = new Float32Array(ARM_TAB_N + 1);
  const armZc = new Float32Array(ARM_TAB_N + 1);
  const armSlopeScale = new Float32Array(ARM_TAB_N + 1);
  for (let i = 0; i <= ARM_TAB_N; i++) {
    const ss = ARM_S_MIN + (ARM_S_MAX - ARM_S_MIN) * (i / ARM_TAB_N);
    armRPerp[i] = spArmRPerp(ss);
    armRZ[i] = spArmRZ(ss);
    armZc[i] = spArmZc(ss);
  }
  smoothProfileTable1D(armRPerp, 16);
  smoothProfileTable1D(armRZ, 16);
  smoothProfileTable1D(armZc, 12);

  const dsArmStep = (ARM_S_MAX - ARM_S_MIN) / ARM_TAB_N;
  for (let i = 0; i <= ARM_TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(ARM_TAB_N, i + 1);
    const span = (iNext - iPrev) * dsArmStep || dsArmStep;
    const drp = (armRPerp[iNext] - armRPerp[iPrev]) / span;
    const drz = (armRZ[iNext] - armRZ[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drp), Math.abs(drz));
    armSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }

  // 2. โครงสะโพก-ต้นขา-เข่า-น่อง-ข้อเท้าแบบ Single Unbroken C2 Spline (LEG_TAB_N = 900)
  // เพิ่มเส้นโค้งกายวิภาค S-Curve แนวหน้า-หลัง (Z-axis): ต้นขาหน้าโค้งนุ่ม (Quad) -> เข่าและข้อพับเข่า -> น่องนูนด้านหลังชัด (Gastrocnemius) -> เอ็นร้อยหวายและข้อเท้าเพรียว
  const legSpanY = Math.max(0.20, hpPos.y - akPos.y);
  const LEG_Y_MIN = akPos.y - ANKLE_STUB_DROP;
  const LEG_Y_MAX = hpPos.y + (isMask ? 0.124 : 0.068);
  const LEG_TAB_N = 900;
  const LEG_INV_DY = LEG_TAB_N / (LEG_Y_MAX - LEG_Y_MIN);
  const LEG_Y_MID = 0.5 * (LEG_Y_MIN + LEG_Y_MAX);
  const LEG_Y_HALF = 0.5 * (LEG_Y_MAX - LEG_Y_MIN);

  const axisYKnots = [LEG_Y_MIN, akPos.y, knPos.y, hpPos.y, LEG_Y_MAX];
  const spLegCx = createMonotoneSpline(axisYKnots, [
    akPos.x,
    akPos.x,
    knPos.x,
    hpPos.x,
    isMask ? hpPos.x * 0.68 : hpPos.x * 0.78
  ]);
  const legZKnotsY = [
    LEG_Y_MIN,
    akPos.y,
    akPos.y + legSpanY * 0.14,
    akPos.y + legSpanY * 0.33,
    knPos.y,
    akPos.y + legSpanY * 0.74,
    hpPos.y,
    LEG_Y_MAX
  ];
  const spLegCz = createMonotoneSpline(legZKnotsY, [
    akPos.z,
    akPos.z,
    akPos.z - 0.001,
    THREE.MathUtils.lerp(akPos.z, knPos.z, 0.66) - (isMask ? 0.0065 : 0.0045), // น่องโค้งอ่อนละมุนด้านหลังไม่ปูดเป็นก้อน
    knPos.z + (isMask ? 0.003 : 0.002),                                        // แนวหัวเข่าและสะบ้าเข่า
    THREE.MathUtils.lerp(knPos.z, hpPos.z, 0.48) + (isMask ? 0.005 : 0.0035),  // ต้นขาหน้าโค้งนุ่ม (Quadriceps)
    hpPos.z - 0.008,
    hpPos.z - 0.012
  ]);

  const thOut = p.thighOuter || 0.092;
  const thIn = p.thighInner || 0.076;
  const thFr = p.thighFront || 0.085;
  const thBk = p.thighBack || 0.094;

  // ร่างหน้ากากคงข้อเท้ามั่นคงรับส้นสูงและช่วงล่างอวบอิ่ม (1.06) ส่วนร่างปกติเรียวเพรียว (0.92) เกลี่ยเอ็นร้อยหวายต่อเนื่องไม่คอดวูบหักมุม
  const ankleS = isMask ? 1.06 : 0.92;
  const sKnots = [-0.04, 0.00, 0.05, 0.12, 0.22, 0.33, 0.42, 0.50, 0.65, 0.80, 0.93, 1.03, 1.18];
  const spROut = createMonotoneSpline(sKnots, [
    0.0234 * ankleS,
    0.0236 * ankleS,
    0.0248 * ankleS,
    0.0290 * ankleS,
    0.0385 * legS,
    (isMask ? 0.0510 : 0.0470) * legS, // น่องนอกเรียวกระชับรับต้นขาสมส่วน (ไม่ปูดออกข้าง)
    0.0465 * legS,
    0.0485 * legS, // มวลรอบหัวเข่าสมดุล
    THREE.MathUtils.lerp(0.0485 * legS, isMask ? thOut : thOut * 0.90, 0.56),
    isMask ? thOut * 0.94 : thOut * 0.90,
    isMask ? thOut * 0.95 : thOut * 0.88,
    isMask ? thOut * 0.80 : thOut * 0.72,
    isMask ? thOut * 0.40 : thOut * 0.36
  ]);
  const spRIn = createMonotoneSpline(sKnots, [
    0.0230 * ankleS,
    0.0232 * ankleS,
    0.0244 * ankleS,
    0.0282 * ankleS,
    0.0365 * legS, // น่องในเรียวโค้งละมุน
    (isMask ? 0.0475 : 0.0445) * legS,
    0.0445 * legS,
    0.0465 * legS,
    THREE.MathUtils.lerp(0.0465 * legS, thIn, 0.58),
    thIn * 0.96,
    thIn * 0.98,
    thIn * 0.76,
    thIn * 0.38
  ]);
  const spRFront = createMonotoneSpline(sKnots, [
    0.0250 * ankleS,
    0.0252 * ankleS,
    0.0262 * ankleS,
    0.0290 * ankleS,
    0.0365 * legS,
    0.0405 * legS, // หน้าแข้งเรียวสะอาดรับโค้งน่องอ่อนละมุน
    0.0440 * legS,
    0.0480 * legS, // โหนกเข่าและสะบ้าเข่า
    THREE.MathUtils.lerp(0.0480 * legS, thFr, 0.58),
    thFr * 0.98,   // โค้งต้นขาด้านหน้า (Quadriceps)
    thFr * 0.99,
    isMask ? thFr * 0.80 : thFr * 0.72,
    thFr * 0.38
  ]);
  const spRBack = createMonotoneSpline(sKnots, [
    0.0235 * ankleS,
    0.0238 * ankleS,
    0.0250 * ankleS,
    0.0290 * ankleS, // เอ็นร้อยหวายเรียวสอบต่อเนื่องไม่หักมุม
    0.0380 * legS,
    (isMask ? 0.0545 : 0.0505) * legS,   // กล้ามเนื้อน่องด้านหลังโค้งนุ่มเรียวสมส่วนไม่ปูดเป็นก้อน
    0.0470 * legS,
    0.0445 * legS,   // ข้อพับหลังเข่าเว้าละมุน
    THREE.MathUtils.lerp(0.0445 * legS, thBk, 0.58),
    thBk * 0.97,
    thBk * 0.99,
    isMask ? thBk * 0.84 : thBk * 0.72,
    thBk * 0.38
  ]);

  const legXMid = new Float32Array(LEG_TAB_N + 1);
  const legRx = new Float32Array(LEG_TAB_N + 1);
  const legZMid = new Float32Array(LEG_TAB_N + 1);
  const legRz = new Float32Array(LEG_TAB_N + 1);
  const legSlopeScale = new Float32Array(LEG_TAB_N + 1);

  for (let i = 0; i <= LEG_TAB_N; i++) {
    const yy = LEG_Y_MIN + (LEG_Y_MAX - LEG_Y_MIN) * (i / LEG_TAB_N);
    const s = clamp((yy - akPos.y) / legSpanY, sKnots[0], sKnots[sKnots.length - 1]);
    const cx = spLegCx(yy);
    const cz = spLegCz(yy);
    const rOut = spROut(s);
    let rIn = spRIn(s);
    const yTorsoRef = yy - yShift;
    if (yTorsoRef < 0.665) {
      const maxMedial = Math.max(0.024, cx - 0.0085);
      const clampT = smoothstep01((0.665 - yTorsoRef) / 0.036);
      rIn = THREE.MathUtils.lerp(rIn, Math.min(rIn, maxMedial), clampT);
    }
    const rFr = spRFront(s);
    const rBk = spRBack(s);

    legXMid[i] = cx + 0.5 * (rOut - rIn);
    legRx[i] = 0.5 * (rOut + rIn);
    legZMid[i] = cz + 0.5 * (rFr - rBk);
    legRz[i] = 0.5 * (rFr + rBk);
  }
  smoothProfileTable1D(legXMid, 10);
  smoothProfileTable1D(legRx, 10);
  smoothProfileTable1D(legZMid, 10);
  smoothProfileTable1D(legRz, 10);

  const dyLegStep = (LEG_Y_MAX - LEG_Y_MIN) / LEG_TAB_N;
  for (let i = 0; i <= LEG_TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(LEG_TAB_N, i + 1);
    const span = (iNext - iPrev) * dyLegStep || dyLegStep;
    const drx = (legRx[iNext] - legRx[iPrev]) / span;
    const drz = (legRz[iNext] - legRz[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drx), Math.abs(drz));
    legSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }
  smoothProfileTable1D(legSlopeScale, 20);

  const hipsMaskY = HIPS_BASE_Y + LEG_HEIGHT_GROWTH;
  const chestMaskY = hipsMaskY + BASE_SPINE_Y + MORPH_GROWTH.spineExtend + BASE_CHEST_Y + MORPH_GROWTH.chestExtend;
  const torsoStretchSpan = Math.max(0.01, chestMaskY - hipsMaskY);

  return function evalSDF(px, y, z) {
    const ax = px < 0 ? -px : px;
    const torsoShift = isMask
      ? (LEG_HEIGHT_GROWTH + TORSO_HEIGHT_GROWTH * smoothstep01((y - hipsMaskY) / torsoStretchSpan))
      : yShift;
    const yt = y - torsoShift;

    // 1. ลำตัว เอว และเชิงกรานแบบ Pure Elliptical Spline ต่อเนื่องชิ้นเดียว
    const yc = clamp(yt, Y_MIN, Y_MAX);
    const fi = (yc - Y_MIN) * INV_DY;
    const i0 = Math.min(TAB_N - 1, fi | 0);
    const ft = fi - i0;
    let rx = tabRx[i0] + (tabRx[i0 + 1] - tabRx[i0]) * ft;
    let rz = tabRz[i0] + (tabRz[i0 + 1] - tabRz[i0]) * ft;
    let zc = tabZc[i0] + (tabZc[i0 + 1] - tabZc[i0]) * ft;
    const tSlope = tabSlopeScale[i0] + (tabSlopeScale[i0 + 1] - tabSlopeScale[i0]) * ft;

    if (p.bellyDepth > 0.001 && yt > 0.72 && yt < 1.16) {
      const tb = (yt - p.bellyY) / 0.135;
      const bg = Math.exp(-tb * tb);
      const bAdd = 0.5 * p.bellyDepth * bg;
      rz += bAdd;
      zc += bAdd;
      rx += p.bellyWidth * bg;
    }

    const dz = z - zc;
    const qx = ax / rx, qz = dz / rz;
    const k0 = Math.sqrt(qx * qx + qz * qz);
    const r1x = ax / (rx * rx), r1z = dz / (rz * rz);
    const k1 = Math.sqrt(r1x * r1x + r1z * r1z);
    const d2d = (k0 < 1e-6 ? -Math.min(rx, rz) : (k0 * (k0 - 1.0)) / k1) * tSlope;
    const dySigned = Math.abs(yt - Y_MID) - Y_HALF;
    const ox = Math.max(d2d, 0.0), oy = Math.max(dySigned, 0.0);
    let d = Math.min(Math.max(d2d, dySigned), 0.0) + Math.sqrt(ox * ox + oy * oy);

    // 1B. โครงสร้างสะพานพื้นเชิงกรานและฐานเนินหัวหน่าวชิ้นเดียว (Unified Pelvic Floor Bridge — ยกเลิกการปั้นกลีบ/ร่องซ้ำซ้อนและไปรวมในสมการ C2 ชุดเดียวที่ส่วน 7B)
    if (yt > 0.630 && yt < 0.870) {
      const monsCy = isMask ? 0.754 : 0.746;
      const monsCz = isMask ? 0.069 : 0.050;
      const monsRx = isMask ? 0.056 : 0.042;
      const monsRy = isMask ? 0.054 : 0.046;
      const monsRz = isMask ? 0.049 : 0.034;
      const dMons = sdEllipsoid(ax, yt, z, 0.0, monsCy, monsCz, monsRx, monsRy, monsRz);

      // พื้นเชิงกรานและฝีเย็บด้านหลังเรียวกระชับ ไม่ป่องคั่นช่วงล่างของร่องก้น
      const dPerineum = sdRoundCone(
        ax, yt, z,
        0.0, isMask ? 0.718 : 0.706, isMask ? 0.048 : 0.034,
        0.0, 0.676, -0.022,
        isMask ? 0.028 : 0.022, 0.016
      );
      const dPelvicFloor = smin(dMons, dPerineum, 0.028);
      d = smin(d, dPelvicFloor, isMask ? 0.038 : 0.030);
    }

    // 2. ลำคอมนุษย์หญิงสมส่วนธรรมชาติ (ฐานคอผายรับไหปลาร้า-บ่า r1 = 0.0420 -> ช่วงบนเพรียว r2 = 0.0348, smin = 0.030 ซิงก์ evalBodyNeckSDF 100%)
    if (yt > 1.19) {
      if (isMask) {
        const dNeck = sdRoundCone(ax * 0.98, yt, z, 0.0, 1.248, -0.0075, 0.0, 1.446, 0.0095, 0.0400, 0.0372);
        d = smin(d, dNeck, 0.026);
      } else {
        const ay0 = 1.248, az0 = -0.0095, by0 = 1.446, bz0 = 0.0235, r1 = 0.0398, r2 = 0.0362;
        const xScale = 1.04;
        const tAxis = clamp((yt - ay0) / (by0 - ay0), 0.0, 1.0);
        const zAxis = az0 + (bz0 - az0) * tAxis;
        const tThroat = smoothstep01((yt - 1.268) / 0.072);
        const throatFront = smoothstep01((z - (zAxis - 0.008)) / 0.034) * Math.exp(-Math.pow(ax / 0.056, 2));
        const throatFlareZ = 0.0068 * tThroat * tThroat * throatFront;
        const tNape = smoothstep01((yt - 1.298) / 0.088);
        const napeBackGate = smoothstep01((zAxis + 0.006 - z) / 0.032) * Math.exp(-Math.pow(ax / 0.058, 2));
        const napeFlareZ = 0.0145 * Math.pow(tNape, 1.35) * napeBackGate;
        const napeSideGate = smoothstep01((zAxis + 0.012 - z) / 0.036);
        const napeSideRelax = 0.10 * Math.pow(tNape, 1.25) * napeSideGate;
        const xScaleEff = xScale - napeSideRelax;
        const zEff = z - throatFlareZ + napeFlareZ;
        const dNeck = sdRoundCone(ax * xScaleEff, yt, zEff, 0.0, ay0, az0, 0.0, by0, bz0, r1, r2);
        d = smin(d, dNeck, 0.020);
      }
    }

    // 3. หน้าอกทรงหยดน้ำธรรมชาติทั้ง 2 ร่าง (Natural Unpinched Teardrop Bust):
    // - ร่างปกติ (bustSize = 0.034): คัพ B+ หยดน้ำโค้งมนธรรมชาติ ยกตำแหน่งพอดี สโลปนุ่มจากไหปลาร้าไม่บีบชิด
    // - ร่างหน้ากาก (bustSize = 0.053): คัพ C/D+ อิ่มสวยกระชับ ไร้ช่องว่างกว้างเกิน เชื่อมซี่โครงเนียนคงรูปสวยแม้ยกแขน
    if (yt > 0.92 && yt < 1.31 && z > -0.08) {
      const bT = smoothstep01((p.bustSize - 0.034) / 0.034);
      const bustMag = Math.max(0.044, p.bustSize);
      const bCx = THREE.MathUtils.lerp(0.051, 0.059, bT);
      const bCy = p.bustY - p.bustSize * (p.bustDroop ?? THREE.MathUtils.lerp(0.16, 0.22, bT));
      const bCzBase = THREE.MathUtils.lerp(p.chestZ * 0.56 + 0.010, p.chestZ * 0.42 + bustMag * 0.66, bT);

      const bRxIn = THREE.MathUtils.lerp(0.045, 0.052 + bustMag * 0.30, bT);
      const bRxOut = THREE.MathUtils.lerp(0.049, 0.056 + bustMag * 0.40, bT);
      const bRyUp = THREE.MathUtils.lerp(0.056, 0.066 + bustMag * 0.48, bT); // เคิร์ฟบนลาดสโลปต่อเนื่องจากไหปลาร้า
      const bRyDown = THREE.MathUtils.lerp(0.042, 0.052 + bustMag * 0.44, bT); // กระชับไม่ห้อยเป็นชั้นใต้ราวนม
      const bRz = THREE.MathUtils.lerp(0.0405, 0.039 + bustMag * 0.52, bT);

      const bdy = yt - bCy;
      const normTeardropShiftZ = 0.0036 * Math.exp(-Math.pow((bdy + 0.011) / 0.034, 2))
        - 0.0060 * Math.pow(clamp(bdy / bRyUp, 0.0, 1.0), 1.25);
      const maskTeardropShiftZ = p.bustSize * 0.28 * Math.exp(-Math.pow((bdy + 0.022) / 0.044, 2))
        - p.bustSize * 0.52 * Math.pow(clamp(bdy / bRyUp, 0.0, 1.0), 1.08);
      const lowerFullShiftZ = THREE.MathUtils.lerp(normTeardropShiftZ, maskTeardropShiftZ, bT);
      const bdx = ax - bCx;
      const bdz = z - (bCzBase + lowerFullShiftZ);

      const bRx = bdx < 0 ? bRxIn : bRxOut;
      const bRy = bdy >= 0 ? bRyUp : bRyDown;
      const bqx = bdx / bRx, bqy = bdy / bRy, bqz = bdz / bRz;
      const bk0 = Math.sqrt(bqx * bqx + bqy * bqy + bqz * bqz);
      const br1x = bdx / (bRx * bRx), br1y = bdy / (bRy * bRy), br1z = bdz / (bRz * bRz);
      let dBust = bk0 < 1e-6
        ? -Math.min(bRx, Math.min(bRy, bRz))
        : (bk0 * (bk0 - 1.0)) / Math.sqrt(br1x * br1x + br1y * br1y + br1z * br1z);

      // เนินอกส่วนบนลาดนุ่มต่อเนื่องจากไหปลาร้าลงสู่ครึ่งล่างอวบอิ่ม
      if (bT > 0.08) {
        const dUpperPole = sdRoundCone(
          ax, yt, z,
          0.048, 1.242, p.chestZ * 0.14,
          bCx * 0.94, bCy + 0.014, bCzBase * 0.44,
          THREE.MathUtils.lerp(0.010, 0.014, bT),
          bRxIn * 0.52
        );
        dBust = smin(dBust, dUpperPole, THREE.MathUtils.lerp(0.028, 0.046, bT));
      }

      // แอ่งกลางอกนุ่มนวล (Soft Natural Sternum Valley — คลายแรงตัด smax ไม่บีบเต้านมชนกันเป็นผนังตั้งฉาก)
      if (bT > 0.12) {
        const cleavGap = 0.0016 + 0.0052 * smoothstep01((z - (p.chestZ + 0.016)) / 0.060);
        dBust = smax(dBust, cleavGap - ax, THREE.MathUtils.lerp(0.022, 0.015, bT));
      }

      const medialCleavMask = bT * (1.0 - smoothstep01((ax - 0.010) / 0.030))
        * smoothstep01((z - (p.chestZ - 0.004)) / 0.034);
      const upperBlendExtra = smoothstep01(bdy / 0.052) * THREE.MathUtils.lerp(0.016, 0.024, bT);
      // ร่องใต้ราวนม (Inframammary Fold) โค้งรับฐานอกนุ่มสมจริง เชื่อมซี่โครงเป็นเนื้อเดียวกันไม่บิดเบี้ยวเมื่อยกแขน
      const infraFoldT = smoothstep01((-bdy - 0.018) / 0.038) * smoothstep01((z - (p.chestZ - 0.012)) / 0.034);
      const baseRibBlend = THREE.MathUtils.lerp(0.048, 0.052, bT) + upperBlendExtra;
      const foldedRibBlend = THREE.MathUtils.lerp(baseRibBlend, THREE.MathUtils.lerp(0.034, 0.018, bT), infraFoldT);
      const kRibBlend = THREE.MathUtils.lerp(foldedRibBlend, 0.024, medialCleavMask);
      d = smin(d, dBust, kRibBlend);
    }

    // 4B. รายละเอียดกายวิภาคใต้ผิว (Anatomical Landmarks):
    // ไหปลาร้า (Clavicle — ชัดขึ้นเล็กน้อยในร่างปกติแบบสาวผอม)
    const clavMaxX = isMask ? 0.145 : 0.132;
    if (ax > 0.012 && ax < clavMaxX && yt > 1.240 && yt < 1.295 && z > 0.020) {
      const tClav = (ax - 0.015) / ((isMask ? 0.135 : 0.122) - 0.015);
      const yClav = THREE.MathUtils.lerp(1.255, 1.280, tClav);
      const zClav = THREE.MathUtils.lerp(isMask ? 0.050 : 0.046, 0.020, tClav);
      const distClav = Math.hypot(yt - yClav, z - zClav);
      if (distClav < 0.014) {
        d -= (isMask ? 0.0024 : 0.0034) * (1.0 - distClav / 0.014) * Math.sin(clamp(tClav, 0, 1) * Math.PI);
      }
    }

    // สะดือ 3 มิติ (3D Navel Fossa & Umbilicus)
    if (ax < 0.022 && yt > 0.932 && yt < 0.972 && z > 0.040) {
      const dyNavel = (yt - 0.952) / 0.012;
      const dxNavel = ax / 0.0065;
      const rNavel = Math.sqrt(dxNavel * dxNavel + dyNavel * dyNavel);
      if (rNavel < 1.0) {
        d += 0.0038 * Math.pow(1.0 - rNavel, 1.5);
      }
    }

    // ร่องสันหลังกว้างตื้นละมุนและสะบัก (Soft Wide Spine Furrow & Scapula — สะบักชัดขึ้นเล็กน้อยในร่างปกติแบบคนผอม)
    if (ax < 0.056 && yt > 0.90 && yt < 1.25 && z < -0.032) {
      const spineYEnv = smoothstep01((yt - 0.91) / 0.07) * (1.0 - smoothstep01((yt - 1.19) / 0.05));
      const spineZEnv = smoothstep01((-z - 0.034) / 0.024);
      d += 0.0014 * Math.exp(-Math.pow(ax / 0.0185, 2)) * spineYEnv * spineZEnv;
    }
    if (ax > 0.044 && ax < 0.115 && yt > 1.10 && yt < 1.25 && z < -0.040) {
      const dScap = Math.hypot(ax - (isMask ? 0.078 : 0.068), (yt - 1.18) * 0.75);
      if (dScap < 0.038) {
        d -= (isMask ? 0.0018 : 0.0028) * Math.cos((dScap / 0.038) * Math.PI * 0.5);
      }
    }

    // ลักยิ้มเอวหลัง (Venus Dimples over PSIS)
    if (ax > 0.020 && ax < 0.052 && yt > 0.865 && yt < 0.905 && z < -0.050) {
      const dDimple = Math.hypot(ax - 0.034, yt - 0.885);
      if (dDimple < 0.012) {
        d += 0.0026 * (1.0 - dDimple / 0.012);
      }
    }

    // โหนกลูกสะบ้าเข่า (Patella)
    const dPatellaY = Math.abs(y - knPos.y);
    const dPatellaX = Math.abs(ax - knPos.x);
    if (dPatellaY < 0.035 && dPatellaX < 0.026 && (z - knPos.z) > 0.020) {
      const rPatella = Math.hypot(dPatellaX / 0.024, dPatellaY / 0.032);
      if (rPatella < 1.0) {
        d -= 0.0032 * Math.cos(rPatella * Math.PI * 0.5);
      }
    }

    // ตาตุ่มข้อเท้าอ่อนๆ (Medial & Lateral Malleolus)
    const dyAnkleM = Math.abs(y - (akPos.y + 0.014));
    if (dyAnkleM < 0.028) {
      const dLatM = Math.hypot((ax - (akPos.x + 0.026)) / 0.016, (y - (akPos.y + 0.010)) / 0.018);
      if (dLatM < 1.0) d -= 0.0022 * Math.cos(dLatM * Math.PI * 0.5);
      const dMedM = Math.hypot((ax - (akPos.x - 0.022)) / 0.016, (y - (akPos.y + 0.018)) / 0.018);
      if (dMedM < 1.0) d -= 0.0022 * Math.cos(dMedM * Math.PI * 0.5);
    }

    // 5. หัวไหล่โค้งมนแบบผู้หญิงไร้สันเหลี่ยม (Seamless Feminine Deltoid & Trapezius) + แนวแขนเรียบเนียนไร้คลื่น
    if (yt > 0.70 && yt < 1.44) {
      // แนวบ่า-ไหปลาร้า-กล้ามเนื้อคอลาดเอียงนุ่มนวล ~19–22° เชื่อมกลืนเข้าหัวไหล่มนไร้รอยบากหรือมุมเหลี่ยม
      const dTrap = sdRoundCone(
        ax, y, z,
        0.030, shPos.y + 0.044, -0.008,
        shPos.x - 0.008, shPos.y - 0.006, shPos.z - 0.002,
        0.019, 0.0235 * armS
      );
      d = smin(d, dTrap, 0.036);

      // โดมหัวไหล่ผู้หญิงโค้งมนเรียวละมุน (Soft Feminine Deltoid Dome) ลาดต่อเนื่องลงต้นแขนไร้สันเหลี่ยม 90°
      const dDeltoid = sdEllipsoid(
        ax, y, z,
        shPos.x - 0.004, shPos.y - 0.014, shPos.z,
        0.0295 * armS, 0.0320 * armS, 0.0305 * armS
      );
      d = smin(d, dDeltoid, 0.038);

      // เชื่อมรอยพับรักแร้แนบลำตัวเป็นธรรมชาติ ไม่สร้างพังผืดส่วนเกินใต้รักแร้
      const dAxillaWeb = sdRoundCone(
        ax, y, z,
        isMask ? 0.106 : 0.090, shPos.y - 0.016, 0.002,
        shPos.x - 0.006, shPos.y - 0.006, shPos.z,
        0.010, 0.012
      );
      d = smin(d, dAxillaWeb, 0.010);

      // แขนทั้งท่อนจากตาราง C2 Monotonic Spline พร้อมปิดปลายบนด้วยโดมทรงรีโค้งมนลาดรับแนวบ่า (ไม่ป่องสูงเป็นมุมเหลี่ยมที่หัวไหล่)
      const relAx = ax - shPos.x;
      const relDy = shPos.y - y;
      const sArm = relAx * sinArm + relDy * cosArm;
      const qPerp = relAx * cosArm - relDy * sinArm;

      const sc = clamp(sArm, 0.0, ARM_S_MAX);
      const afi = (sc - ARM_S_MIN) * ARM_INV_DS;
      const ai0 = Math.min(ARM_TAB_N - 1, Math.max(0, afi | 0));
      const aft = afi - ai0;

      const rP = armRPerp[ai0] + (armRPerp[ai0 + 1] - armRPerp[ai0]) * aft;
      const rZ = armRZ[ai0] + (armRZ[ai0 + 1] - armRZ[ai0]) * aft;
      const zcA = armZc[ai0] + (armZc[ai0 + 1] - armZc[ai0]) * aft;
      const aSlope = armSlopeScale[ai0] + (armSlopeScale[ai0 + 1] - armSlopeScale[ai0]) * aft;
      const dzArm = z - zcA;

      let dArm;
      if (sArm < 0.0) {
        // โดมหัวไหล่ครึ่งทรงรีเรียบเนียน C1 ต่อเนื่องจากท่อนต้นแขนและลาดรับแนวบ่า ไร้สันตัดหรือมุมเหลี่ยมด้านบน
        const rTop = 0.68 * 0.5 * (rP + rZ);
        const aqx = qPerp / rP, aqz = dzArm / rZ, aqs = sArm / rTop;
        const ak0 = Math.sqrt(aqx * aqx + aqz * aqz + aqs * aqs);
        const ar1x = qPerp / (rP * rP), ar1z = dzArm / (rZ * rZ), ar1s = sArm / (rTop * rTop);
        const ak1 = Math.sqrt(ar1x * ar1x + ar1z * ar1z + ar1s * ar1s) || 1.0;
        dArm = ak0 < 1e-6 ? -Math.min(rP, rZ) : (ak0 * (ak0 - 1.0)) / ak1;
      } else {
        const aqx = qPerp / rP, aqz = dzArm / rZ;
        const ak0 = Math.sqrt(aqx * aqx + aqz * aqz);
        const ar1x = qPerp / (rP * rP), ar1z = dzArm / (rZ * rZ);
        const ak1 = Math.sqrt(ar1x * ar1x + ar1z * ar1z);
        const d2dArm = (ak0 < 1e-6 ? -Math.min(rP, rZ) : (ak0 * (ak0 - 1.0)) / ak1) * aSlope;
        const dsBot = sArm - ARM_S_MAX;
        const aox = Math.max(d2dArm, 0.0), aoy = Math.max(dsBot, 0.0);
        dArm = Math.min(Math.max(d2dArm, dsBot), 0.0) + Math.sqrt(aox * aox + aoy * aoy);
      }

      d = smin(d, dArm, 0.036);
    }

    // 6. ขาทั้งแท่งไร้รอยต่อ + หลังเท้าโค้งรับรองเท้าส้นสูงทรงเพรียว/เท้าเปล่าอย่างสมส่วนไม่ทะลุปลายรองเท้า
    if (y < LEG_Y_MAX + 0.095) {
      const lyc = clamp(y, LEG_Y_MIN, LEG_Y_MAX);
      const lfi = (lyc - LEG_Y_MIN) * LEG_INV_DY;
      const li0 = Math.min(LEG_TAB_N - 1, lfi | 0);
      const lft = lfi - li0;

      const lxMid = legXMid[li0] + (legXMid[li0 + 1] - legXMid[li0]) * lft;
      const lrx = legRx[li0] + (legRx[li0 + 1] - legRx[li0]) * lft;
      const lzMid = legZMid[li0] + (legZMid[li0 + 1] - legZMid[li0]) * lft;
      const lrz = legRz[li0] + (legRz[li0 + 1] - legRz[li0]) * lft;
      const lSlope = legSlopeScale[li0] + (legSlopeScale[li0 + 1] - legSlopeScale[li0]) * lft;

      const ldx = ax - lxMid;
      const ldz = z - lzMid;
      const lqx = ldx / lrx, lqz = ldz / lrz;
      const lk0 = Math.sqrt(lqx * lqx + lqz * lqz);
      const lr1x = ldx / (lrx * lrx), lr1z = ldz / (lrz * lrz);
      const lk1 = Math.sqrt(lr1x * lr1x + lr1z * lr1z);
      const d2dLeg = (lk0 < 1e-6 ? -Math.min(lrx, lrz) : (lk0 * (lk0 - 1.0)) / lk1) * lSlope;
      const dyLeg = Math.abs(y - LEG_Y_MID) - LEG_Y_HALF;
      const lox = Math.max(d2dLeg, 0.0), loy = Math.max(dyLeg, 0.0);
      let dLeg = Math.min(Math.max(d2dLeg, dyLeg), 0.0) + Math.sqrt(lox * lox + loy * loy);

      // คงความต่อเนื่องทรงกระบอกของข้อเท้าลงมาจนถึงระดับ ANKLE_STUB_DROP (ไม่บีบหดเข้าเป็นขั้นเงา เพื่อเชื่อมกลมกลืนกับโมเดลเท้า 3 มิติ)
      dLeg = smax(dLeg, (akPos.y - ANKLE_STUB_DROP) - y, 0.0025);

      // เชื่อมสะโพก-แก้มก้น-ต้นขาบนด้วย smin รัศมีกว้าง (C2 Unified Hip-Thigh Blend) ให้แนวเชื่อมสะโพกสู่ต้นขาไร้สันขอบตาราง
      // (ใน A-Pose Bind Pose ต้นขาซ้าย-ขวาแยกห่างกันอยู่แล้ว ลดเฉพาะรัศมี smin ตรงกึ่งกลางใต้ฝีเย็บไม่ให้ดึงผิวต้นขาข้าม x = 0)
      const medialDrop = (1.0 - smoothstep01(ax / 0.042)) * (1.0 - smoothstep01((yt - 0.625) / 0.045));
      const kHipThigh = (isMask ? 0.092 : 0.074) * (1.0 - 0.78 * medialDrop);
      d = smin(d, dLeg, kHipThigh);
    }

    // 6B. แก้มก้นทรงหัวใจคว่ำสมส่วนไหลลื่น + แนวโค้งใต้ก้น (Subgluteal Fold) นุ่มสมจริงไม่ตัดเป็นขั้นแบน
    if (yt > 0.44 && yt < 1.06 && z < 0.12) {
      const gCx = isMask ? 0.075 : 0.056;
      const gCy = isMask ? 0.750 : 0.755;
      const gCz = isMask ? -0.064 : -0.047;
      const gRx = isMask ? 0.106 : 0.073;
      const gRy = isMask ? 0.124 : 0.102;
      const gRz = isMask ? 0.116 : 0.084;
      const dGlute = sdEllipsoid(ax, yt, z, gCx, gCy, gCz, gRx, gRy, gRz);
      const gluteMedDrop = (1.0 - smoothstep01(ax / 0.038)) * (1.0 - smoothstep01((yt - 0.625) / 0.045));
      // ลดรัศมี smin เฉพาะใต้ก้นด้านหลังอย่างนุ่มนวล (0.036) ให้ฐานแก้มก้นโค้งช้อนลงรับแนวใต้ก้นไม่ตัดเป็นขั้นแบน
      const subGluteTighten = (1.0 - smoothstep01((yt - 0.648) / 0.058))
        * smoothstep01((-z - 0.028) / 0.045)
        * smoothstep01((ax - 0.016) / 0.030)
        * (1.0 - smoothstep01((ax - (isMask ? 0.135 : 0.090)) / 0.045));
      const baseKGlute = THREE.MathUtils.lerp(isMask ? 0.084 : 0.064, isMask ? 0.036 : 0.032, subGluteTighten);
      const kGlute = baseKGlute * (1.0 - 0.75 * gluteMedDrop);
      d = smin(d, dGlute, kGlute);

      // ร่องโค้งใต้ก้นแบบกายวิภาค (Soft Curved Subgluteal Fold): โค้งเชิดเล็กน้อยออกด้านข้าง นุ่มละมุนไร้ขั้นหัก
      if (z < -0.026 && yt > 0.600 && yt < 0.720 && ax > 0.014 && ax < (isMask ? 0.170 : 0.116)) {
        const foldLatSpan = isMask ? 0.126 : 0.088;
        const foldU = clamp((ax - 0.022) / foldLatSpan, 0.0, 1.0);
        const yFoldCenter = (isMask ? 0.648 : 0.658) + (isMask ? 0.022 : 0.020) * foldU * foldU;
        const foldYEnv = Math.exp(-Math.pow((yt - yFoldCenter) / 0.019, 2));
        const foldXEnv = smoothstep01((ax - 0.016) / 0.022) * (1.0 - smoothstep01((ax - (isMask ? 0.122 : 0.082)) / 0.042));
        const foldZEnv = smoothstep01((-z - 0.028) / 0.042);
        d += (isMask ? 0.0054 : 0.0032) * foldYEnv * foldXEnv * foldZEnv;
      }
    }

    // 7. ร่องก้นตามจริงของมนุษย์ (Closed Anatomical Gluteal Cleft — ร่องแนบชิดแนวตั้งเรียบเนียน ไม่ขุดลึกจนเจาะทะลุกริด)
    if (z < -0.014 && yt > 0.625 && yt < 0.795) {
      const rearEnv = smoothstep01((-z - 0.020) / 0.034);
      const cleftYEnv = smoothstep01((yt - 0.628) / 0.045) * (1.0 - smoothstep01((yt - 0.736) / 0.042));
      const cleftCoreW = 0.0096;
      const cleftCoreD = isMask ? 0.0052 : 0.0044;
      const cleftRollD = isMask ? 0.0018 : 0.0014;
      d += (cleftCoreD * Math.exp(-Math.pow(ax / cleftCoreW, 2))
        + cleftRollD * Math.exp(-Math.pow(ax / 0.0175, 2))) * cleftYEnv * rearEnv;
    }

    // 7B. เนินหัวหน่าวและกลีบร่องรักปิดแนบสนิท (Unified C2 Mons Pubis & Closed Outer Labia Majora — อูมโค้งแนบชิดกันที่ x = 0 ไร้รูโหว่)
    const labYMin = 0.672;
    const labYMax = isMask ? 0.758 : 0.740;
    const zLabiaMax = isMask ? 0.108 : 0.082;
    if (z > -0.018 && z < zLabiaMax && yt > labYMin - 0.008 && yt < labYMax + 0.012 && ax < 0.060) {
      const zLabiaFade = isMask ? 0.086 : 0.062;
      const antEnv = smoothstep01((yt - labYMin) / 0.018)
        * (1.0 - smoothstep01((yt - (labYMax - 0.026)) / 0.028))
        * smoothstep01((z + 0.018) / 0.016)
        * (1.0 - smoothstep01((z - zLabiaFade) / 0.022));
      if (antEnv > 0.002) {
        const tTear = clamp((yt - (labYMin + 0.010)) / (labYMax - labYMin - 0.024), 0.0, 1.0);
        const moundCx = (isMask ? 0.0154 : 0.0140) * THREE.MathUtils.lerp(0.76, 1.05, Math.sin(tTear * Math.PI * 0.75));
        const moundW = isMask ? 0.0124 : 0.0108;
        const moundLift = (isMask ? 0.0086 : 0.0044) * Math.exp(-Math.pow((ax - moundCx) / moundW, 2));
        const slitW = 0.0072;
        const slitDepth = (isMask ? 0.0040 : 0.0034) * Math.exp(-Math.pow(ax / slitW, 2));
        const ingCx = isMask ? 0.038 : 0.033;
        const ingSoft = (isMask ? 0.0010 : 0.0008) * Math.exp(-Math.pow((ax - ingCx) / 0.0078, 2));
        d += (slitDepth + ingSoft - moundLift) * antEnv;
      }
    }

    // 7C. แกนเชิงกรานและฝีเย็บทึบด้านใน (dSolidCore): รับประกันเชิงคณิตศาสตร์ 100% ว่าร่องรักและร่องก้นจะไม่มีรูทะลุ (ความหนาทึบด้านใน >= 36 มม.)
    if (yt > 0.650 && yt < 0.840 && ax < 0.070) {
      const coreZFront = isMask ? 0.044 : 0.034;
      const coreZBack = isMask ? -0.044 : -0.036;
      const coreZc = 0.5 * (coreZFront + coreZBack);
      const coreRz = 0.5 * (coreZFront - coreZBack);
      const dSolidPelvis = sdEllipsoid(
        ax, yt, z,
        0.0, 0.744, coreZc,
        isMask ? 0.042 : 0.034,
        0.068,
        coreRz
      );
      const dSolidPerineum = sdRoundCone(
        ax, yt, z,
        0.0, 0.718, isMask ? 0.032 : 0.024,
        0.0, 0.684, isMask ? -0.026 : -0.020,
        isMask ? 0.024 : 0.020,
        isMask ? 0.022 : 0.019
      );
      const dSolidCore = smin(dSolidPelvis, dSolidPerineum, 0.016);
      d = smin(d, dSolidCore, 0.006);
    }

    return d;
  };
}

// คำนวณ Vertex Normals จาก Analytical SDF Gradient (Central Difference บนสมการ SDF ต่อเนื่อง)
export function computeAnalyticalSDFNormals(posArr, sdfFn) {
  const normals = new Float32Array(posArr.length);
  const eps = 0.0025;
  for (let i = 0; i < posArr.length; i += 3) {
    const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
    let gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
    const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
    const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
    if (Math.abs(x) < 1e-5) gx = 0;
    const len = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    normals[i] = gx / len;
    normals[i + 1] = gy / len;
    normals[i + 2] = gz / len;
  }
  return normals;
}

// แคช Geometry ของแต่ละตัวละครเพื่อให้สลับตัวละครได้ทันทีใน 0 ms หลังสร้างครั้งแรก
const cachedBodyData = {};

export function getOrBuildSeamlessBodyData(def) {
  if (cachedBodyData[def.id]) return cachedBodyData[def.id];

  const rigNorm = createBodyRigHierarchy(0);
  const rigMask = createBodyRigHierarchy(1);

  const evalMask = makeBodySDFEvaluator(def.maskBody, rigMask.restPts, {
    yShift: LEG_HEIGHT_GROWTH,
    isMask: true
  });
  const evalNorm = makeBodySDFEvaluator(def.normalBody, rigNorm.restPts, {
    yShift: 0,
    isMask: false
  });

  // ฟังก์ชันแปลงพิกัดแกน Y แบบต่อเนื่อง C1 ระหว่างร่างหน้ากาก (~173.6 ซม.) <-> ร่างปกติ (155.0 ซม.)
  const hpY0 = rigNorm.restPts.hpPos.y, knY0 = rigNorm.restPts.knPos.y, akY0 = rigNorm.restPts.akPos.y;
  const hpY1 = rigMask.restPts.hpPos.y, knY1 = rigMask.restPts.knPos.y, akY1 = rigMask.restPts.akPos.y;
  const hipsMaskY = HIPS_BASE_Y + LEG_HEIGHT_GROWTH;
  const chestMaskY = hipsMaskY + BASE_SPINE_Y + MORPH_GROWTH.spineExtend + BASE_CHEST_Y + MORPH_GROWTH.chestExtend;
  const maskTorsoSpan = Math.max(0.01, chestMaskY - hipsMaskY);
  const normTorsoSpan = BASE_SPINE_Y + BASE_CHEST_Y;
  const normFootMinY = akY0 - ANKLE_STUB_DROP;
  const maskFootMinY = akY1 - ANKLE_STUB_DROP;

  function mapMaskYToNormY(y1, absX = 0) {
    let yTorso;
    if (y1 >= hpY1) {
      const tShift = LEG_HEIGHT_GROWTH + TORSO_HEIGHT_GROWTH * smoothstep01((y1 - hipsMaskY) / maskTorsoSpan);
      yTorso = y1 - tShift;
    } else if (y1 >= knY1) {
      yTorso = knY0 + ((y1 - knY1) / (hpY1 - knY1)) * (hpY0 - knY0);
    } else if (y1 >= akY1) {
      yTorso = akY0 + ((y1 - akY1) / (knY1 - akY1)) * (knY0 - akY0);
    } else if (y1 > maskFootMinY) {
      yTorso = normFootMinY + ((y1 - maskFootMinY) / Math.max(0.01, akY1 - maskFootMinY)) * (akY0 - normFootMinY);
    } else {
      yTorso = normFootMinY;
    }
    if (absX > 0.145 && y1 > 0.85) {
      const armW = smoothstep01((absX - 0.145) / 0.045) * smoothstep01((y1 - 0.85) / 0.10);
      return THREE.MathUtils.lerp(yTorso, y1 - TOTAL_HEIGHT_GROWTH, armW);
    }
    return yTorso;
  }

  function mapNormYToMaskY(y0, absX = 0) {
    let yTorso;
    if (y0 >= hpY0) {
      let y1 = y0 + LEG_HEIGHT_GROWTH + TORSO_HEIGHT_GROWTH * smoothstep01((y0 - HIPS_BASE_Y) / normTorsoSpan);
      for (let it = 0; it < 3; it++) {
        y1 = y0 + LEG_HEIGHT_GROWTH + TORSO_HEIGHT_GROWTH * smoothstep01((y1 - hipsMaskY) / maskTorsoSpan);
      }
      yTorso = y1;
    } else if (y0 >= knY0) {
      yTorso = knY1 + ((y0 - knY0) / (hpY0 - knY0)) * (hpY1 - knY1);
    } else if (y0 >= akY0) {
      yTorso = akY1 + ((y0 - akY0) / (knY0 - akY0)) * (knY1 - akY1);
    } else if (y0 > normFootMinY) {
      yTorso = maskFootMinY + ((y0 - normFootMinY) / Math.max(0.01, akY0 - normFootMinY)) * (akY1 - maskFootMinY);
    } else {
      yTorso = maskFootMinY;
    }
    if (absX > 0.145 && y0 > 0.68) {
      const armW = smoothstep01((absX - 0.145) / 0.045) * smoothstep01((y0 - 0.68) / 0.10);
      return THREE.MathUtils.lerp(yTorso, y0 + TOTAL_HEIGHT_GROWTH, armW);
    }
    return yTorso;
  }

  // 1. สกัดพื้นผิวไร้รอยต่อด้วย Surface Nets ความละเอียดสูง (h = 0.0072, yMax = 1.80 รองรับความสูง ~174 ซม.)
  const h = 0.0072;
  const halfNx = Math.ceil(0.45 / h); // X range ~ -0.45 to +0.45 (รองรับปลายแขนและสะโพกที่กว้างขึ้น)
  const nx = halfNx * 2;
  const yMin = 0.00, yMax = 1.80;
  const ny = Math.ceil((yMax - yMin) / h);
  const zMin = -0.26, zMax = 0.25;
  const nz = Math.ceil((zMax - zMin) / h);

  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const field = new Float32Array(sx * sy * sz).fill(1.0);
  const idx3 = (i, j, k) => (k * sy + j) * sx + i;

  for (let k = 0; k < sz; k++) {
    const z = zMin + k * h;
    for (let j = 0; j < sy; j++) {
      const y = yMin + j * h;
      const maxX = (y > 0.84 && y < 1.72) ? 0.62 : 0.32;
      const maxI = Math.min(nx, halfNx + Math.ceil(maxX / h));
      for (let i = halfNx; i <= maxI; i++) {
        const val = evalMask((i - halfNx) * h, y, z);
        field[idx3(i, j, k)] = val;
        field[idx3(nx - i, j, k)] = val;
      }
    }
  }

  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const cellIdx = (i, j, k) => (k * ny + j) * nx + i;
  const verts = [];
  const cubeEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ];

  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const c = [
          field[idx3(i, j, k)],
          field[idx3(i + 1, j, k)],
          field[idx3(i, j + 1, k)],
          field[idx3(i + 1, j + 1, k)],
          field[idx3(i, j, k + 1)],
          field[idx3(i + 1, j, k + 1)],
          field[idx3(i, j + 1, k + 1)],
          field[idx3(i + 1, j + 1, k + 1)]
        ];
        let mask = 0;
        for (let b = 0; b < 8; b++) if (c[b] < 0) mask |= (1 << b);
        if (mask === 0 || mask === 255) continue;

        let sxSum = 0, sySum = 0, szSum = 0, cnt = 0;
        for (const [a, b] of cubeEdges) {
          if (((mask >> a) & 1) !== ((mask >> b) & 1)) {
            const t = c[a] / (c[a] - c[b]);
            sxSum += (a & 1) + ((b & 1) - (a & 1)) * t;
            sySum += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            szSum += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
            cnt++;
          }
        }
        cellVert[cellIdx(i, j, k)] = verts.length / 3;
        verts.push(
          (i + sxSum / cnt - halfNx) * h,
          yMin + (j + sySum / cnt) * h,
          zMin + (k + szSum / cnt) * h
        );
      }
    }
  }

  const indices = [];
  function addQuad(a, b, c, d, flip) {
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  }

  for (let k = 1; k < nz; k++) {
    for (let j = 1; j < ny; j++) {
      for (let i = 1; i < nx; i++) {
        const s0 = field[idx3(i, j, k)];
        const sx1 = field[idx3(i + 1, j, k)];
        if ((s0 < 0) !== (sx1 < 0)) {
          addQuad(cellVert[cellIdx(i, j - 1, k - 1)], cellVert[cellIdx(i, j, k - 1)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i, j - 1, k)], s0 >= 0);
        }
        const sy1 = field[idx3(i, j + 1, k)];
        if ((s0 < 0) !== (sy1 < 0)) {
          addQuad(cellVert[cellIdx(i - 1, j, k - 1)], cellVert[cellIdx(i - 1, j, k)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i, j, k - 1)], s0 >= 0);
        }
        const sz1 = field[idx3(i, j, k + 1)];
        if ((s0 < 0) !== (sz1 < 0)) {
          addQuad(cellVert[cellIdx(i - 1, j - 1, k)], cellVert[cellIdx(i, j - 1, k)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i - 1, j, k)], s0 >= 0);
        }
      }
    }
  }

  // 2. สร้างกราฟเพื่อนบ้าน CSR สำหรับ Taubin Smoothing, Tangential Iso-surface Projection และการเกลี่ย Skin Weights
  const nV = verts.length / 3;
  const deg = new Uint16Array(nV);
  for (let t = 0; t < indices.length; t += 3) {
    deg[indices[t]] += 2;
    deg[indices[t + 1]] += 2;
    deg[indices[t + 2]] += 2;
  }
  const adjOff = new Int32Array(nV + 1);
  for (let i = 0; i < nV; i++) adjOff[i + 1] = adjOff[i] + deg[i];
  const adj = new Int32Array(adjOff[nV]);
  const cur = new Int32Array(adjOff);
  function link(u, v) {
    adj[cur[u]++] = v;
    adj[cur[v]++] = u;
  }
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    link(a, b);
    link(b, c);
    link(c, a);
  }

  const posMaskWorld = new Float32Array(verts);
  const tmp = new Float32Array(posMaskWorld.length);
  function laplacianPass(arr, weight) {
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const s = adjOff[i], e = adjOff[i + 1];
      if (e <= s) {
        tmp[i3] = arr[i3];
        tmp[i3 + 1] = arr[i3 + 1];
        tmp[i3 + 2] = arr[i3 + 2];
        continue;
      }
      const inv = 1 / (e - s);
      let mx = 0, my = 0, mz = 0;
      for (let p = s; p < e; p++) {
        const nb = adj[p] * 3;
        mx += arr[nb];
        my += arr[nb + 1];
        mz += arr[nb + 2];
      }
      tmp[i3] = arr[i3] + weight * (mx * inv - arr[i3]);
      tmp[i3 + 1] = arr[i3 + 1] + weight * (my * inv - arr[i3 + 1]);
      tmp[i3 + 2] = arr[i3 + 2] + weight * (mz * inv - arr[i3 + 2]);
    }
    arr.set(tmp);
  }

  const nrmBuf = new Float32Array(nV * 3);
  function projectToIsoSurface(arr, sdfFn, iters, relax) {
    const eps = 0.0020;
    for (let step = 0; step < iters; step++) {
      for (let i = 0; i < nV; i++) {
        const i3 = i * 3;
        const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
        const d = sdfFn(x, y, z);
        let gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
        const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
        const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
        if (Math.abs(x) < 1e-5) gx = 0;
        const invG = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
        const nx0 = gx * invG, ny0 = gy * invG, nz0 = gz * invG;
        nrmBuf[i3] = nx0;
        nrmBuf[i3 + 1] = ny0;
        nrmBuf[i3 + 2] = nz0;
        const sd = clamp(0.92 * d, -0.020, 0.020);
        arr[i3] = x - sd * nx0;
        arr[i3 + 1] = y - sd * ny0;
        arr[i3 + 2] = z - sd * nz0;
      }
      if (relax > 0) {
        for (let i = 0; i < nV; i++) {
          const i3 = i * 3;
          const s = adjOff[i], e = adjOff[i + 1];
          if (e <= s) {
            tmp[i3] = arr[i3];
            tmp[i3 + 1] = arr[i3 + 1];
            tmp[i3 + 2] = arr[i3 + 2];
            continue;
          }
          const inv = 1 / (e - s);
          let mx = 0, my = 0, mz = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            mx += arr[nb];
            my += arr[nb + 1];
            mz += arr[nb + 2];
          }
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const dx = mx * inv - x, dy = my * inv - y, dz = mz * inv - z;
          const nx0 = nrmBuf[i3], ny0 = nrmBuf[i3 + 1], nz0 = nrmBuf[i3 + 2];
          const dn = dx * nx0 + dy * ny0 + dz * nz0;
          tmp[i3] = x + relax * (dx - dn * nx0);
          tmp[i3 + 1] = y + relax * (dy - dn * ny0);
          tmp[i3 + 2] = z + relax * (dz - dn * nz0);
        }
        arr.set(tmp);
      }
    }
  }

  // Taubin Smoothing 18 รอบ + Tangential Relaxation เพื่อให้ทรง Pear-Hourglass เนียนลื่นไหลไร้รอยพับ
  for (let it = 0; it < 18; it++) {
    laplacianPass(posMaskWorld, 0.52);
    laplacianPass(posMaskWorld, -0.55);
  }
  projectToIsoSurface(posMaskWorld, evalMask, 3, 0.42);
  projectToIsoSurface(posMaskWorld, evalMask, 1, 0.18);
  for (let it = 0; it < 2; it++) {
    laplacianPass(posMaskWorld, 0.24);
    laplacianPass(posMaskWorld, -0.25);
  }

  // เกลี่ยผิวบริเวณบ่า-หัวไหล่-แขนต่อเนื่องไร้รอยต่อ (Seamless Shoulder-Deltoid-Arm Vertex Smoothing)
  const shMaskX = rigMask.restPts.shPos.x;
  const shMaskY = rigMask.restPts.shPos.y;
  function smoothArmRegionPasses(arr, sdfFn, shXRef, shYRef, passes) {
    const sinA = Math.sin(REST_ARM_Z), cosA = Math.cos(REST_ARM_Z);
    const evalMaskW = (x, y) => {
      const absX = Math.abs(x);
      const sA = (absX - shXRef) * sinA + (shYRef - y) * cosA;
      const armW = smoothstep01((sA + 0.042) / 0.065) * smoothstep01((absX - (shXRef - 0.048)) / 0.045);
      // ครอบคลุมช่วงบ่า ไหปลาร้า และหัวไหล่ด้านหน้า-หลังให้โค้งมนเนียนเป็นเนื้อเดียวกับลำตัวและคอ
      const shDomeW = smoothstep01((absX - 0.036) / 0.042)
        * smoothstep01((y - (shYRef - 0.095)) / 0.055)
        * (1.0 - smoothstep01((y - (shYRef + 0.075)) / 0.045));
      return Math.max(armW, shDomeW * 0.88);
    };

    for (let it = 0; it < passes; it++) {
      for (const w of [0.46, -0.48]) {
        for (let i = 0; i < nV; i++) {
          const i3 = i * 3;
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const smMask = evalMaskW(x, y);
          const s = adjOff[i], e = adjOff[i + 1];
          if (smMask <= 0.001 || e <= s) {
            tmp[i3] = x; tmp[i3 + 1] = y; tmp[i3 + 2] = z;
            continue;
          }
          const inv = 1 / (e - s);
          let mx = 0, my = 0, mz = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            mx += arr[nb]; my += arr[nb + 1]; mz += arr[nb + 2];
          }
          const effW = w * smMask;
          tmp[i3] = x + effW * (mx * inv - x);
          tmp[i3 + 1] = y + effW * (my * inv - y);
          tmp[i3 + 2] = z + effW * (mz * inv - z);
        }
        arr.set(tmp);
      }
    }
    // ดึงเฉพาะแนวตั้งฉากเข้าหาพื้นผิว SDF เบาๆ โดยรักษาความโค้งมนของหัวไหล่และแขนที่เรียบสนิท
    const eps = 0.0022;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
      const smMask = evalMaskW(x, y);
      if (smMask <= 0.001) continue;
      const d = sdfFn(x, y, z);
      const gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
      const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
      const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
      const invG = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
      const sd = clamp(0.60 * d * smMask, -0.008, 0.008);
      arr[i3] = x - sd * gx * invG;
      arr[i3 + 1] = y - sd * gy * invG;
      arr[i3 + 2] = z - sd * gz * invG;
    }
  }
  smoothArmRegionPasses(posMaskWorld, evalMask, shMaskX, shMaskY, 11);

  // เกลี่ยผิวรอบ 360° ช่วงเอวล่าง -> สะโพก -> แก้มก้น -> ต้นขาด้านข้างและด้านหลังด้วย Volume-Preserving Selective Taubin Smoothing (lambda=0.45, mu=-0.472)
  // ปิดกั้นโซนร่องก้นแนวตั้ง, โซนเนินหัวหน่าว/กลีบรักด้านหน้า และห้ามเกลี่ยข้าม x = 0 ในช่วง yt < 0.672 เพื่อคงการแยกต้นขาซ้าย-ขวาและร่องรักชัดเจน
  function smoothGluteRegionPasses(arr, yTorsoOff, passes = 18) {
    const evalGluteW = (x, y, z) => {
      const absX = Math.abs(x);
      const yt = y - yTorsoOff;
      // เว้นเฉพาะร่องก้นแนวตั้งด้านหลัง (z < -0.008, yt < 0.79)
      const cleftKeep = z < -0.008
        ? THREE.MathUtils.lerp(smoothstep01((absX - 0.015) / 0.022), 1.0, smoothstep01((yt - 0.76) / 0.045))
        : 1.0;
      // ปิดกั้นโซนเนินหัวหน่าวและกลีบรักด้านหน้าไม่ให้โดนเกลี่ยแบน (z > -0.028, yt = 0.655..0.840, |x| < 0.055)
      const monsProtect = smoothstep01((z + 0.032) / 0.014)
        * smoothstep01((yt - 0.650) / 0.014) * (1.0 - smoothstep01((yt - 0.835) / 0.020))
        * (1.0 - smoothstep01((absX - 0.050) / 0.014));
      // เว้นผนังต้นขาด้านในใกล้ x = 0 ช่วง yt < 0.672 ไม่ให้เกลี่ยดึงขาซ้าย-ขวาเข้าหากัน
      const innerThighProtect = (1.0 - smoothstep01((yt - 0.664) / 0.012))
        * (1.0 - smoothstep01((absX - 0.014) / 0.014));
      const featureKeep = cleftKeep * (1.0 - monsProtect) * (1.0 - innerThighProtect);
      return featureKeep
        * smoothstep01((yt - 0.48) / 0.06) * (1.0 - smoothstep01((yt - 0.94) / 0.07));
    };
    for (let it = 0; it < passes; it++) {
      for (const w of [0.45, -0.472]) {
        for (let i = 0; i < nV; i++) {
          const i3 = i * 3;
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const gw = evalGluteW(x, y, z);
          const s = adjOff[i], e = adjOff[i + 1];
          if (gw <= 0.002 || e <= s) {
            tmp[i3] = x; tmp[i3 + 1] = y; tmp[i3 + 2] = z;
            continue;
          }
          const ytCur = y - yTorsoOff;
          const blockCrossX = ytCur < 0.672;
          let mx = 0, my = 0, mz = 0, cnt = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            const nbx = arr[nb];
            if (blockCrossX && x * nbx < 0) continue;
            mx += nbx; my += arr[nb + 1]; mz += arr[nb + 2];
            cnt++;
          }
          if (cnt === 0) {
            tmp[i3] = x; tmp[i3 + 1] = y; tmp[i3 + 2] = z;
            continue;
          }
          const inv = 1 / cnt;
          const ew = w * gw;
          tmp[i3] = x + ew * (mx * inv - x);
          tmp[i3 + 1] = y + ew * (my * inv - y);
          tmp[i3 + 2] = z + ew * (mz * inv - z);
        }
        arr.set(tmp);
      }
    }
  }
  smoothGluteRegionPasses(posMaskWorld, LEG_HEIGHT_GROWTH, 40);

  // คงความอูมนูน 3 มิติของเนินหัวหน่าว กลีบรัก และความลึกร่องกลางร่างหน้ากากให้ตรงตาม SDF 100% หลังการเกลี่ยทั้งตัว
  {
    const epsL = 0.0020;
    for (let step = 0; step < 3; step++) {
      for (let i = 0; i < nV; i++) {
        const i3 = i * 3;
        const x = posMaskWorld[i3], y = posMaskWorld[i3 + 1], z = posMaskWorld[i3 + 2];
        const yt = y - LEG_HEIGHT_GROWTH;
        const absX = Math.abs(x);
        if (z < -0.028 || yt < 0.642 || yt > 0.825 || absX > 0.058) continue;
        const wLab = smoothstep01((z + 0.028) / 0.014)
          * smoothstep01((yt - 0.642) / 0.014) * (1.0 - smoothstep01((yt - 0.805) / 0.020))
          * (1.0 - smoothstep01((absX - 0.044) / 0.014));
        if (wLab <= 0.002) continue;
        const d = evalMask(x, y, z);
        const gx = evalMask(x + epsL, y, z) - evalMask(x - epsL, y, z);
        const gy = evalMask(x, y + epsL, z) - evalMask(x, y - epsL, z);
        const gz = evalMask(x, y, z + epsL) - evalMask(x, y, z - epsL);
        const invG = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
        const sd = clamp(0.85 * d * wLab, -0.008, 0.008);
        posMaskWorld[i3] = x - sd * gx * invG;
        posMaskWorld[i3 + 1] = y - sd * gy * invG;
        posMaskWorld[i3 + 2] = z - sd * gz * invG;
      }
    }
  }

  // สร้างพิกัดอ้างอิงชุด (restPosAttr) และเมล็ดเริ่มต้นของร่างปกติ (posNorm) ด้วยการย่อแกน Y กลับสู่สัดส่วน 155 ซม.
  const restPosAttr = new Float32Array(nV * 3);
  const posNorm = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x = posMaskWorld[i3];
    const yRestSeed = mapMaskYToNormY(posMaskWorld[i3 + 1]);
    const yNormSeed = mapMaskYToNormY(posMaskWorld[i3 + 1], Math.abs(x));
    const z = posMaskWorld[i3 + 2];
    restPosAttr[i3] = x;
    restPosAttr[i3 + 1] = yRestSeed;
    restPosAttr[i3 + 2] = z;
    posNorm[i3] = x;
    posNorm[i3 + 1] = yNormSeed;
    posNorm[i3 + 2] = z;
  }

  // 3. Level-Set Homotopy Advection จากร่างหน้ากาก -> ร่างปกติ พร้อมเกลี่ยกระจายจุดในแนวสัมผัสผิวให้สม่ำเสมอ
  const evalMaskWarpedToNorm = (x, y, z) => evalMask(x, mapNormYToMaskY(y, Math.abs(x)), z);
  for (const alpha of [0.68, 0.34, 0.0]) {
    const blendFn = alpha === 0
      ? evalNorm
      : (x, y, z) => (1 - alpha) * evalNorm(x, y, z) + alpha * evalMaskWarpedToNorm(x, y, z);
    projectToIsoSurface(posNorm, blendFn, 3, 0.45);
  }

  // Taubin Smoothing 12 รอบบนร่างปกติ + Tangential Iso-surface Projection + Shoulder/Arm Smoothing
  for (let it = 0; it < 12; it++) {
    laplacianPass(posNorm, 0.50);
    laplacianPass(posNorm, -0.53);
  }
  projectToIsoSurface(posNorm, evalNorm, 3, 0.42);
  projectToIsoSurface(posNorm, evalNorm, 1, 0.18);
  for (let it = 0; it < 2; it++) {
    laplacianPass(posNorm, 0.24);
    laplacianPass(posNorm, -0.25);
  }
  smoothArmRegionPasses(posNorm, evalNorm, rigNorm.restPts.shPos.x, rigNorm.restPts.shPos.y, 7);
  smoothGluteRegionPasses(posNorm, 0.0, 18);

  // จัดระดับฐานข้อเท้าด้านในให้ตรงกับระดับข้อเท้าจริงของทั้งสองร่าง
  let minYNorm = Infinity, minYMask = Infinity;
  for (let i = 1; i < posNorm.length; i += 3) {
    if (posNorm[i] < minYNorm) minYNorm = posNorm[i];
    if (posMaskWorld[i] < minYMask) minYMask = posMaskWorld[i];
  }
  const shiftNormY = minYNorm - normFootMinY;
  const shiftMaskY = minYMask - maskFootMinY;
  for (let i = 1; i < posNorm.length; i += 3) {
    posNorm[i] -= shiftNormY;
    posMaskWorld[i] -= shiftMaskY;
  }

  // วัดขนาดหน้าตัดข้อเท้าจริง ณ ระนาบตัดจริง (akPt.y - 0.002) พร้อมค่าเยื้องศูนย์จริง (dx, dz) ให้ตรงขอบตัด ankleH < -0.002 0.00 มม.
  function measureAnkleProfile(posArr, akPt) {
    const targetY = akPt.y - 0.002;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
      if (x > 0.02 && Math.abs(y - targetY) < 0.005) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const cx = 0.5 * (minX + maxX);
    const cz = 0.5 * (minZ + maxZ);
    return {
      cx, cz,
      dx: cx - akPt.x,
      dz: cz - akPt.z,
      rx: 0.5 * (maxX - minX),
      rz: 0.5 * (maxZ - minZ)
    };
  }
  const normAnkleProfile = measureAnkleProfile(posNorm, rigNorm.restPts.akPos);
  const maskAnkleProfile = measureAnkleProfile(posMaskWorld, rigMask.restPts.akPos);

  // วัดขนาดหน้าตัดปลายท่อนแขนจริงใน Local Space ของกระดูก hand (hand.matrixWorld.clone().invert()) ณ ระนาบตัดข้อมือ yLocal ≈ -0.001 ม.
  // เพื่อให้ได้ rx, rz, dx, dz ที่แม่นยำ 0.00 มม. ตามแนวเอียงจริงของแขน (REST_ARM_Z) ทั้งร่างปกติและร่างหน้ากาก
  function measureWristProfile(posArr, handBone) {
    handBone.updateWorldMatrix(true, false);
    const invHandMat = handBone.matrixWorld.clone().invert();
    const vLoc = new THREE.Vector3();
    let minLX = Infinity, maxLX = -Infinity, minLZ = Infinity, maxLZ = -Infinity;
    let count = 0;
    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
      if (x <= 0.16) continue;
      vLoc.set(x, y, z).applyMatrix4(invHandMat);
      if (Math.abs(vLoc.y + 0.001) < 0.0048 && Math.hypot(vLoc.x, vLoc.z) < 0.045) {
        if (vLoc.x < minLX) minLX = vLoc.x;
        if (vLoc.x > maxLX) maxLX = vLoc.x;
        if (vLoc.z < minLZ) minLZ = vLoc.z;
        if (vLoc.z > maxLZ) maxLZ = vLoc.z;
        count++;
      }
    }
    if (count < 4 || !isFinite(minLX) || !isFinite(minLZ)) {
      return { dx: 0.0, dz: 0.0, rx: 0.0156, rz: 0.0188 };
    }
    return {
      dx: 0.5 * (minLX + maxLX),
      dz: 0.5 * (minLZ + maxLZ),
      rx: 0.5 * (maxLX - minLX),
      rz: 0.5 * (maxLZ - minLZ)
    };
  }
  const normWristProfile = measureWristProfile(posNorm, rigNorm.joints.armR.hand);
  const maskWristProfile = measureWristProfile(posMaskWorld, rigMask.joints.armR.hand);

  // เก็บความสูงเหนือข้อเท้าจริงของทั้ง 2 ร่าง (aAnkleH.x = ร่างปกติ, aAnkleH.y = ร่างหน้ากาก) เพื่อให้ระนาบตัดข้อเท้าและถุงน่องตรงเป๊ะ 0.00 มม. ทุกสถานะ
  const ankleHAttr = new Float32Array(nV * 2);
  for (let i = 0; i < nV; i++) {
    ankleHAttr[i * 2] = posNorm[i * 3 + 1] - akY0;
    ankleHAttr[i * 2 + 1] = posMaskWorld[i * 3 + 1] - akY1;
  }

  // เก็บระยะตามแกนท่อนแขนเหนือจุดหมุนข้อมือจริง (wrPos) ใน Local Space ของกระดูก hand (aWristH.x = ร่างปกติ, aWristH.y = ร่างหน้ากาก, ส่วนอื่น = +1.0)
  // เพื่อตัดปลายท่อนแขน SDF ใน Shader อย่างคมสะอาดที่ wristH < -0.002 (หลักการเดียวกับ ankleH)
  rigNorm.joints.armL.hand.updateWorldMatrix(true, false);
  rigNorm.joints.armR.hand.updateWorldMatrix(true, false);
  rigMask.joints.armL.hand.updateWorldMatrix(true, false);
  rigMask.joints.armR.hand.updateWorldMatrix(true, false);
  const invHandNormL = rigNorm.joints.armL.hand.matrixWorld.clone().invert();
  const invHandNormR = rigNorm.joints.armR.hand.matrixWorld.clone().invert();
  const invHandMaskL = rigMask.joints.armL.hand.matrixWorld.clone().invert();
  const invHandMaskR = rigMask.joints.armR.hand.matrixWorld.clone().invert();
  const wristHAttr = new Float32Array(nV * 2);
  const vW0 = new THREE.Vector3();
  const vW1 = new THREE.Vector3();
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x0 = posNorm[i3], y0 = posNorm[i3 + 1], z0 = posNorm[i3 + 2];
    const x1 = posMaskWorld[i3], y1 = posMaskWorld[i3 + 1], z1 = posMaskWorld[i3 + 2];
    if (Math.abs(x0) > 0.16 || Math.abs(x1) > 0.16) {
      vW0.set(x0, y0, z0).applyMatrix4(x0 < 0 ? invHandNormL : invHandNormR);
      vW1.set(x1, y1, z1).applyMatrix4(x1 < 0 ? invHandMaskL : invHandMaskR);
      const nearNorm = Math.hypot(vW0.x, vW0.z) < 0.065 && vW0.y < 0.12;
      const nearMask = Math.hypot(vW1.x, vW1.z) < 0.065 && vW1.y < 0.12;
      if (nearNorm || nearMask) {
        wristHAttr[i * 2] = vW0.y;
        wristHAttr[i * 2 + 1] = vW1.y;
        continue;
      }
    }
    wristHAttr[i * 2] = 1.0;
    wristHAttr[i * 2 + 1] = 1.0;
  }

  // คำนวณ Normals แบบ Hybrid:
  // - โซนสะโพก-แก้มก้น-ข้างต้นขา (yt = 0.50..0.92, |x| > 0.025): ใช้ Mesh-Smoothed Normals 100% ไร้รอยเส้นขอบ smin แนวนอน
  // - โซนเนินหัวหน่าวและกลีบรักด้านหน้า (z > -0.028, yt = 0.635..0.845, |x| < 0.060): ใช้ Analytical SDF Normals 100% คมชัด
  function computeBlendedSmoothNormals(posArr, sdfFn, yShiftSdf, shXRef, shYRef, wrPtRef, isMaskHeight = false) {
    const ana = computeAnalyticalSDFNormals(posArr, (x, y, z) => sdfFn(x, y + yShiftSdf, z));
    const tmpGeo = new THREE.BufferGeometry();
    tmpGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    tmpGeo.setIndex(indices);
    tmpGeo.computeVertexNormals();
    const vNrm = tmpGeo.attributes.normal.array;

    const sinA = Math.sin(REST_ARM_Z), cosA = Math.cos(REST_ARM_Z);
    const yTorsoOffN = isMaskHeight ? LEG_HEIGHT_GROWTH : 0.0;

    const evalNormalZones = (x, y, z = 0) => {
      const absX = Math.abs(x);
      const ytN = y - yTorsoOffN;
      const sA = (absX - shXRef) * sinA + (shYRef - y) * cosA;
      const armW = smoothstep01((sA + 0.048) / 0.068);
      const shW = smoothstep01((absX - 0.035) / 0.045)
        * smoothstep01((y - (shYRef - 0.105)) / 0.060)
        * (1.0 - smoothstep01((y - (shYRef + 0.080)) / 0.045));
      const cleftKeepN = z < -0.008
        ? THREE.MathUtils.lerp(smoothstep01((absX - 0.016) / 0.020), 1.0, smoothstep01((ytN - 0.76) / 0.045))
        : 1.0;
      const monsKeepN = 1.0 - smoothstep01((z + 0.032) / 0.014)
        * smoothstep01((ytN - 0.632) / 0.016) * (1.0 - smoothstep01((ytN - 0.835) / 0.020))
        * (1.0 - smoothstep01((absX - 0.052) / 0.014));
      const gluteFullMeshW = cleftKeepN * monsKeepN
        * smoothstep01((absX - 0.018) / 0.016)
        * smoothstep01((ytN - 0.48) / 0.05) * (1.0 - smoothstep01((ytN - 0.92) / 0.06));
      const backMidlineW = (1.0 - smoothstep01(absX / 0.044))
        * smoothstep01((ytN - 0.78) / 0.05) * (1.0 - smoothstep01((ytN - 1.28) / 0.05))
        * smoothstep01((-z - 0.024) / 0.028);
      const armShBackW = Math.max(armW, shW, backMidlineW * 0.75) * monsKeepN;
      return { armShBackW, gluteFullMeshW };
    };

    for (let pass = 0; pass < 5; pass++) {
      for (let i = 0; i < nV; i++) {
        const i3 = i * 3;
        const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
        const { armShBackW, gluteFullMeshW } = evalNormalZones(x, y, z);
        const wZone = pass < 3 ? Math.max(armShBackW, gluteFullMeshW) : gluteFullMeshW;
        if (wZone <= 0.002) {
          tmp[i3] = vNrm[i3]; tmp[i3 + 1] = vNrm[i3 + 1]; tmp[i3 + 2] = vNrm[i3 + 2];
          continue;
        }
        const s = adjOff[i], e = adjOff[i + 1];
        let nxS = vNrm[i3] * 1.4, nyS = vNrm[i3 + 1] * 1.4, nzS = vNrm[i3 + 2] * 1.4;
        for (let p = s; p < e; p++) {
          const nb = adj[p] * 3;
          nxS += vNrm[nb]; nyS += vNrm[nb + 1]; nzS += vNrm[nb + 2];
        }
        const len = Math.hypot(nxS, nyS, nzS) || 1;
        tmp[i3] = THREE.MathUtils.lerp(vNrm[i3], nxS / len, wZone);
        tmp[i3 + 1] = THREE.MathUtils.lerp(vNrm[i3 + 1], nyS / len, wZone);
        tmp[i3 + 2] = THREE.MathUtils.lerp(vNrm[i3 + 2], nzS / len, wZone);
        const nLen = Math.hypot(tmp[i3], tmp[i3 + 1], tmp[i3 + 2]) || 1;
        tmp[i3] /= nLen; tmp[i3 + 1] /= nLen; tmp[i3 + 2] /= nLen;
      }
      vNrm.set(tmp);
    }

    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
      const { armShBackW, gluteFullMeshW } = evalNormalZones(x, y, z);
      const blendW = Math.max(0.68 * armShBackW, gluteFullMeshW);
      if (blendW > 0.001) {
        let bx = THREE.MathUtils.lerp(ana[i3], vNrm[i3], blendW);
        let by = THREE.MathUtils.lerp(ana[i3 + 1], vNrm[i3 + 1], blendW);
        let bz = THREE.MathUtils.lerp(ana[i3 + 2], vNrm[i3 + 2], blendW);
        const ytN = y - yTorsoOffN;
        if (z < -0.025 && ytN > 0.79 && Math.abs(x) < 0.006) {
          bx *= smoothstep01(Math.abs(x) / 0.006);
        }
        // ปรับ Normal ปลายแขนใกล้ข้อมือให้ตั้งฉากแนวท่อนแขน 100% เพื่อเชื่อมฝ่ามือแบบไร้เส้นเงาตัดตรงข้อมือ
        const absX = Math.abs(x);
        if (absX > 0.16 && wrPtRef) {
          const sxSign = x < 0 ? -1 : 1;
          const relX = absX - wrPtRef.x;
          const relY = y - wrPtRef.y;
          const localY = -relX * sinA + relY * cosA;
          if (localY < 0.020 && localY > -0.022 && Math.hypot(relX * cosA + relY * sinA, z - wrPtRef.z) < 0.044) {
            const wrTipW = 1.0 - smoothstep01((localY - 0.001) / 0.019);
            const axX = sxSign * sinA, axY = -cosA;
            const axialDot = bx * axX + by * axY;
            bx -= axialDot * axX * wrTipW;
            by -= axialDot * axY * wrTipW;
          }
        }
        const len = Math.hypot(bx, by, bz) || 1;
        ana[i3] = bx / len; ana[i3 + 1] = by / len; ana[i3 + 2] = bz / len;
      }
    }
    return ana;
  }

  const normNormals = computeBlendedSmoothNormals(posNorm, evalNorm, shiftNormY, rigNorm.restPts.shPos.x, rigNorm.restPts.shPos.y, rigNorm.restPts.wrPos, false);
  const maskNormals = computeBlendedSmoothNormals(posMaskWorld, evalMask, shiftMaskY, shMaskX, shMaskY, rigMask.restPts.wrPos, true);

  // 4. คำนวณ Smooth Geodesic-Diffused Skin Weights จากตำแหน่งกระดูกจริงของ rigMask ทั้ง 19 ชิ้น
  // ปรับ Gate แขน-ลำตัวแบบ C1 ต่อเนื่องไร้ขั้นกระโดด ป้องกันกระดูกอกดึงรั้งต้นแขนเป็นวงคอดเมื่อหุบแขนลง
  const { shPos, elPos, wrPos, tipPos, hpPos, knPos, akPos } = rigMask.restPts;
  const hipsW = rigMask.joints.hips.getWorldPosition(new THREE.Vector3());
  const spineW = rigMask.joints.spine.getWorldPosition(new THREE.Vector3());
  const chestW = rigMask.joints.chest.getWorldPosition(new THREE.Vector3());
  const neckW = rigMask.joints.neck.getWorldPosition(new THREE.Vector3());
  const headW = rigMask.joints.head.getWorldPosition(new THREE.Vector3());
  const shCollarL = rigMask.joints.armL.shoulder.getWorldPosition(new THREE.Vector3());
  const shCollarR = rigMask.joints.armR.shoulder.getWorldPosition(new THREE.Vector3());

  // ขยายปลายแกนวัดระยะ upperArm / foreArm ซ้อนผ่านจุดหมุนข้อศอก elPos (±5.8 ซม.) เพื่อให้การเกลี่ยน้ำหนัก ±0.060 ม. โค้งเรียบจริงไม่ถูกตัดหดด้วย distToSegment
  const uArmDir = new THREE.Vector3().subVectors(elPos, shPos).normalize();
  const fArmDir = new THREE.Vector3().subVectors(wrPos, elPos).normalize();
  const elExtUpper = elPos.clone().addScaledVector(uArmDir, 0.058);
  const elExtFore = elPos.clone().addScaledVector(fArmDir, -0.058);

  const boneSegs = [
    { ax: 0, ay: hipsW.y - 0.06, az: 0, bx: 0, by: spineW.y - 0.01, bz: 0, r: 0.14, side: 0, torso: true },
    { ax: 0, ay: spineW.y, az: 0, bx: 0, by: chestW.y - 0.01, bz: 0, r: 0.14, side: 0, torso: true },
    { ax: 0, ay: chestW.y, az: 0, bx: 0, by: neckW.y - 0.02, bz: 0, r: 0.15, side: 0, torso: true },
    { ax: 0, ay: neckW.y - 0.01, az: neckW.z, bx: 0, by: headW.y - 0.01, bz: headW.z, r: 0.060, side: 0 },
    { ax: 0, ay: headW.y, az: 0, bx: 0, by: headW.y + 0.10, bz: 0, r: 0.060, side: 0 },

    { ax: shCollarL.x, ay: shCollarL.y, az: shCollarL.z, bx: -(shPos.x - 0.004), by: shPos.y + 0.005, bz: shPos.z, r: 0.058, side: -1, arm: true, collar: true },
    { ax: -shPos.x, ay: shPos.y, az: shPos.z, bx: -elExtUpper.x, by: elExtUpper.y, bz: elExtUpper.z, r: 0.064, side: -1, arm: true, upperArm: true },
    { ax: -elExtFore.x, ay: elExtFore.y, az: elExtFore.z, bx: -wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.054, side: -1, arm: true, foreArm: true },
    { ax: -wrPos.x, ay: wrPos.y, az: wrPos.z, bx: -tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.040, side: -1, arm: true, hand: true },

    { ax: shCollarR.x, ay: shCollarR.y, az: shCollarR.z, bx: shPos.x - 0.004, by: shPos.y + 0.005, bz: shPos.z, r: 0.058, side: 1, arm: true, collar: true },
    { ax: shPos.x, ay: shPos.y, az: shPos.z, bx: elExtUpper.x, by: elExtUpper.y, bz: elExtUpper.z, r: 0.064, side: 1, arm: true, upperArm: true },
    { ax: elExtFore.x, ay: elExtFore.y, az: elExtFore.z, bx: wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.054, side: 1, arm: true, foreArm: true },
    { ax: wrPos.x, ay: wrPos.y, az: wrPos.z, bx: tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.040, side: 1, arm: true, hand: true },

    { ax: -hpPos.x, ay: hpPos.y, az: hpPos.z, bx: -knPos.x, by: knPos.y, bz: knPos.z, r: 0.106, side: -1, thigh: true },
    { ax: -knPos.x, ay: knPos.y, az: knPos.z, bx: -akPos.x, by: akPos.y, bz: akPos.z, r: 0.056, side: -1, calf: true },
    { ax: -akPos.x, ay: akPos.y, az: akPos.z, bx: -akPos.x, by: akPos.y - 0.086, bz: akPos.z + 0.080, r: 0.044, side: -1, foot: true },

    { ax: hpPos.x, ay: hpPos.y, az: hpPos.z, bx: knPos.x, by: knPos.y, bz: knPos.z, r: 0.106, side: 1, thigh: true },
    { ax: knPos.x, ay: knPos.y, az: knPos.z, bx: akPos.x, by: akPos.y, bz: akPos.z, r: 0.056, side: 1, calf: true },
    { ax: akPos.x, ay: akPos.y, az: akPos.z, bx: akPos.x, by: akPos.y - 0.086, bz: akPos.z + 0.080, r: 0.044, side: 1, foot: true },

    { ax: -0.058, ay: chestW.y + 0.080, az: chestW.z + 0.03, bx: -0.058, by: chestW.y + 0.080, bz: chestW.z + 0.12, r: 0.075, side: -1, breast: true },
    { ax: 0.058, ay: chestW.y + 0.080, az: chestW.z + 0.03, bx: 0.058, by: chestW.y + 0.080, bz: chestW.z + 0.12, r: 0.075, side: 1, breast: true }
  ];

  const sinArmW = Math.sin(REST_ARM_Z), cosArmW = Math.cos(REST_ARM_Z);
  const upperArmLenW = Math.hypot(elPos.x - shPos.x, elPos.y - shPos.y);
  const foreArmLenW = Math.hypot(wrPos.x - elPos.x, wrPos.y - elPos.y);
  const B = boneSegs.length;
  let weights = new Float32Array(nV * B);
  let weightsNext = new Float32Array(nV * B);

  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
    const absX = Math.abs(px);
    const sArm = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
    const qPerp = (absX - shPos.x) * cosArmW - (shPos.y - py) * sinArmW;
    const dPerpArm = Math.hypot(qPerp, pz - shPos.z);
    // วางจุดเปลี่ยนผ่านไหล่-ต้นแขนตรงกึ่งกลางข้อไหล่ (sArm ≈ 0) เพื่อขจัดรอยหักบนท่อนแขนบนเมื่อยกแขนสูง
    const freeArmFactor = smoothstep01((sArm + 0.008) / 0.058) * (1.0 - smoothstep01((dPerpArm - 0.056) / 0.026));
    const belowShoulderT = smoothstep01((shPos.y - 0.005 - py) / 0.045);
    const outFromRibT = smoothstep01((absX - 0.136) / 0.026);
    // คงรัศมีอิทธิพล upperArm ที่ข้อศอกให้สมดุลกับ foreArm (0.054) เพื่อไม่ให้น้ำหนัก foreArm ล้ำขึ้นไปดึงเนื้อเหนือข้อศอกยุบ
    const upperArmTaperR = THREE.MathUtils.lerp(0.064, 0.054, smoothstep01((sArm - 0.06) / 0.15));
    const dsElbow = sArm - upperArmLenW;
    const dsWrist = sArm - (upperArmLenW + foreArmLenW);

    // แนวรอยพับขาหนีบกายวิภาค (Inguinal Crease ด้านหน้า + Gluteal Fold ด้านหลัง)
    const tFront = smoothstep01((pz + 0.02) / 0.04);
    const yFrontInguinal = hpPos.y - 0.032 + (absX - 0.035) * 0.48;
    const yBackGluteal = hpPos.y - 0.145 - absX * 0.12;
    const yCrease = THREE.MathUtils.lerp(yBackGluteal, yFrontInguinal, tFront);

    const base = i * B;
    for (let b = 0; b < B; b++) {
      const seg = boneSegs[b];
      if (seg.side === -1 && px > 0.015) continue;
      if (seg.side === 1 && px < -0.015) continue;
      // แยกน้ำหนักกระดูก thighL และ thighR ขาดจากกันอย่างเคร่งครัดห้ามรั่วข้ามกึ่งกลาง 0 มม.
      if (seg.thigh && seg.side === -1 && px > 0.0) continue;
      if (seg.thigh && seg.side === 1 && px < 0.0) continue;
      let gate = 1.0;
      if (seg.side === -1) gate *= smoothstep01((0.015 - px) / 0.030);
      if (seg.side === 1) gate *= smoothstep01((px + 0.015) / 0.030);
      if (seg.torso) gate *= (1.0 - freeArmFactor);
      if (seg.arm) {
        gate *= THREE.MathUtils.lerp(1.0, outFromRibT, belowShoulderT);
        if (seg.collar) gate *= (1.0 - smoothstep01((sArm - 0.016) / 0.058));
        // แยกกระดูก upperArm ออกจากผนังซี่โครงและขอบบนชุดบอดี้สูท + เกลี่ยโซนข้อศอกกว้างนุ่มนวล ±0.060 ม.
        if (seg.upperArm) {
          if (absX < shPos.x * 0.94 && py < shPos.y - 0.008) {
            gate *= smoothstep01((absX - (shPos.x * 0.74)) / (shPos.x * 0.20));
          }
          gate *= (1.0 - smoothstep01((dsElbow + 0.060) / 0.120));
        }
        if (seg.foreArm) {
          gate *= smoothstep01((dsElbow + 0.060) / 0.120);
          gate *= (1.0 - smoothstep01((dsWrist + 0.022) / 0.044));
        }
        if (seg.hand) {
          gate *= smoothstep01((dsWrist + 0.022) / 0.044);
        }
      }
      // กั้นขอบเขตสะโพก-ต้นขา-ข้อเข่า-น่องตามกายวิภาคจริง:
      // 1) สะโพก (hips): ถือครองเฉพาะพื้นเชิงกรานกลางจริง (absX < 0.024) เพื่อไม่ให้ดึงผนังต้นขาด้านในเป็นปลายแหลมในท่านั่งยอง pose_sit
      // โซนสะโพกด้านนอก (absX > hpPos.x * 0.65) ขยายระยะเปลี่ยนผ่านให้กว้างและนุ่มนวลเพื่อกันรอยหักพับเวลาหุบขา
      const latHipW = smoothstep01((absX - hpPos.x * 0.65) / 0.045);
      if (b === 0) {
        const hipsDropSpan = THREE.MathUtils.lerp(0.075, 0.115, latHipW);
        const hipsDropStart = THREE.MathUtils.lerp(yCrease - 0.045, yCrease - 0.068, latHipW);
        gate *= smoothstep01((py - hipsDropStart) / hipsDropSpan);
        if (absX < 0.026 && py > hpPos.y - 0.168) {
          const medialPelvis = 1.0 - smoothstep01((absX - 0.008) / 0.018);
          const yPelvisFloor = smoothstep01((py - (hpPos.y - 0.168)) / 0.036);
          gate = Math.max(gate, 0.96 * medialPelvis * yPelvisFloor);
        }
      }
      // กระดูกสันหลัง (spine): ไม่ดึงเนื้อก้นกบหรือแก้มก้นด้านหลัง
      if (b === 1) {
        if (pz < -0.015 && py < hipsW.y + 0.04) {
          gate *= smoothstep01((py - (hipsW.y - 0.01)) / 0.05);
        }
      }
      // 2) ต้นขา (thigh): เปลี่ยนผ่านน้ำหนักผนังต้นขาด้านในสู่ thighL/thighR อย่างนุ่มนวล (คงการแยกซ้าย-ขวาขาดจากกันที่ x=0)
      if (seg.thigh) {
        const thighRiseSpan = THREE.MathUtils.lerp(0.056, 0.105, latHipW);
        const thighRiseStart = THREE.MathUtils.lerp(yCrease + 0.018, yCrease + 0.004, latHipW);
        gate *= (1.0 - smoothstep01((py - thighRiseStart) / thighRiseSpan));
        gate *= smoothstep01((py - (knPos.y - 0.032)) / 0.064);
        if (absX < 0.026 && py > hpPos.y - 0.210) {
          const groinHeightT = smoothstep01((py - (hpPos.y - 0.210)) / 0.055);
          const medialThighAllow = smoothstep01((absX - 0.004) / 0.022);
          gate *= THREE.MathUtils.lerp(1.0, medialThighAllow, groinHeightT);
        }
      }
      if (seg.calf) {
        gate *= (1.0 - smoothstep01((py - (knPos.y - 0.030)) / 0.064));
        gate *= smoothstep01((py - (akPos.y - 0.018)) / 0.046);
      }
      if (seg.foot) {
        gate *= (1.0 - smoothstep01((py - (akPos.y - 0.010)) / 0.040));
      }
      if (seg.breast) {
        gate *= smoothstep01((pz - 0.055) / 0.035);
        gate *= smoothstep01((absX - 0.02) / 0.03); // แยกขวาซ้าย
      }
      if (gate <= 0.0001) continue;

      const dist = distToSegment(px, py, pz, seg.ax, seg.ay, seg.az, seg.bx, seg.by, seg.bz);
      const effR = seg.upperArm ? upperArmTaperR : seg.r;
      const u = dist / effR;
      weights[base + b] = gate * Math.exp(-u * u * 2.4);
    }
  }

  // เกลี่ยน้ำหนักกระดูกตามเส้นเชื่อมพื้นผิว (Geodesic Diffusion): เนียนลื่นช่วงหัวไหล่-ต้นแขน-ข้อศอก (±0.060 ม.) และกั้นซ้าย-ขวาช่วงขาหนีบเด็ดขาด
  for (let pass = 0; pass < 10; pass++) {
    for (let i = 0; i < nV; i++) {
      const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
      const absX = Math.abs(px);
      const sArmV = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
      const dElbow = Math.hypot(absX - elPos.x, py - elPos.y, pz - elPos.z);
      const isElbowZone = Math.abs(sArmV - upperArmLenW) <= 0.068 && dElbow < 0.095;
      const isLowerForeArm = (absX > shPos.x + 0.020 && sArmV > upperArmLenW + 0.074);
      const isKneeAnkle = (py < knPos.y + 0.10);
      const dShoulderDome = Math.hypot(absX - shPos.x, py - shPos.y, pz - shPos.z);
      const isShoulderDome = dShoulderDome < 0.065;
      const isLatHipZone = absX > hpPos.x * 0.65 && Math.abs(py - hpPos.y) < 0.095;

      let diffW = 0.52;
      if (isShoulderDome) {
        diffW = 0.58; // เกลี่ยน้ำหนักโดมหัวไหล่-ไหปลาร้า-ต้นแขนให้เนียนต่อเนื่อง ไม่บุ๋มเป็นร่องลึกเวลายกแขน
      } else if (isLatHipZone) {
        diffW = 0.60; // เกลี่ยน้ำหนักสะโพกด้านนอก hips -> thigh ให้นุ่มนวลกว้างไร้รอยปูดพับเมื่อหุบขา
      } else if (isElbowZone) {
        diffW = 0.60; // ขยายโซนเกลี่ยข้อศอกให้กว้างและนุ่มนวล (±0.060 ม.) ไม่พับยุบเป็นหลุมเว้าเมื่อพับ 80–120 องศา
      } else if (isLowerForeArm) {
        diffW = 0.30; // ท่อนแขนล่างใกล้ข้อมือให้กระชับ
      } else if (isKneeAnkle) {
        diffW = 0.34;
      }

      const keepW = 1.0 - diffW;
      const s = adjOff[i], e = adjOff[i + 1];
      const base = i * B;
      if (e <= s) {
        for (let b = 0; b < B; b++) weightsNext[base + b] = weights[base + b];
        continue;
      }
      const inv = 1 / (e - s);
      for (let b = 0; b < B; b++) {
        const seg = boneSegs[b];
        const isLegBone = !!(seg.thigh || seg.calf || seg.foot);
        if (isLegBone && seg.side === -1 && px >= -0.0015) {
          weightsNext[base + b] = 0.0;
          continue;
        }
        if (isLegBone && seg.side === 1 && px <= 0.0015) {
          weightsNext[base + b] = 0.0;
          continue;
        }
        let sum = 0;
        for (let p = s; p < e; p++) sum += weights[adj[p] * B + b];
        let val = keepW * weights[base + b] + diffW * (sum * inv);
        if (isLegBone && py > hpPos.y - 0.210 && absX < 0.014) {
          val *= smoothstep01((absX - 0.002) / 0.012);
        }
        weightsNext[base + b] = val;
      }
    }
    const swap = weights;
    weights = weightsNext;
    weightsNext = swap;
  }

  // คำนวณระยะเลื่อนของกระดูกแต่ละชิ้นระหว่างร่างปกติ (m=0) กับร่างหน้ากาก (m=1) เพื่อชดเชยใน Bind-Space Morph Target แบบแม่นยำ 100%
  const boneDelta = new Float32Array(B * 3);
  const tmpV0 = new THREE.Vector3();
  const tmpV1 = new THREE.Vector3();
  for (let b = 0; b < B; b++) {
    rigNorm.bones[b].getWorldPosition(tmpV0);
    rigMask.bones[b].getWorldPosition(tmpV1);
    boneDelta[b * 3] = tmpV1.x - tmpV0.x;
    boneDelta[b * 3 + 1] = tmpV1.y - tmpV0.y;
    boneDelta[b * 3 + 2] = tmpV1.z - tmpV0.z;
  }

  const skinIndices = new Uint16Array(nV * 4);
  const skinWeights = new Float32Array(nV * 4);
  const partMask = new Float32Array(nV * 2); // x = arm/neck exclusion, y = leg weight
  const posMaskBind = new Float32Array(nV * 3);

  // เกลี่ย Skin Weights บริเวณปลายน่อง-ข้อเท้า (~2.5 ซม. ล่างสุดของขา) ให้รับน้ำหนักผสมจาก footL / footR อย่างนุ่มนวล
  // ล็อก Skin Weights ปลายข้อเท้า (ankleH <= 0.010, เฟดจาก 0.028) ให้เป็น 100% footL / footR (หลักการเดียวกับข้อมือ handL/handR = 1.0)
  // เพื่อให้ท่อข้อเท้าไม่บิดแยกจากเมชเท้าตอนใส่ส้นสูงหรือขยับท่าโพส
  const FOOT_BONE_L = 15, FOOT_BONE_R = 18;
  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3];
    if (Math.abs(px) < 0.02) continue;
    const ankleH = ankleHAttr[i * 2];
    if (ankleH > 0.028) continue;
    const lockT = 1.0 - smoothstep01((ankleH - 0.010) / 0.018);
    if (lockT <= 0.0001) continue;
    const base = i * B;
    let tot = 0;
    for (let b = 0; b < B; b++) tot += weights[base + b];
    if (tot <= 0) continue;
    const footB = px < 0 ? FOOT_BONE_L : FOOT_BONE_R;
    for (let b = 0; b < B; b++) weights[base + b] *= (1.0 - lockT);
    weights[base + footB] += lockT * tot;
  }

  // เกลี่ย Skin Weights ปลายท่อนแขน (~2.6 ซม. สุดท้ายก่อนข้อมือ) สู่ handL / handR = 100% ณ ระนาบตัดข้อมือ (distToWrist <= 0) เพื่อล็อกตรงกับฝ่ามือทุกท่าโพสไร้ช่องว่าง
  const HAND_BONE_L = 8, HAND_BONE_R = 12;
  const totalArmLenW = upperArmLenW + foreArmLenW;
  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
    const absX = Math.abs(px);
    if (absX < shPos.x + 0.05) continue;
    const sArmV = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
    const distToWrist = totalArmLenW - sArmV;
    if (distToWrist > 0.026 || distToWrist < -0.024) continue;
    const qPerpV = (absX - shPos.x) * cosArmW - (shPos.y - py) * sinArmW;
    if (Math.hypot(qPerpV, pz - wrPos.z) > 0.048) continue;
    const wrLockT = 1.0 - smoothstep01(distToWrist / 0.026);
    if (wrLockT <= 0.0001) continue;
    const base = i * B;
    let tot = 0;
    for (let b = 0; b < B; b++) tot += weights[base + b];
    if (tot <= 0) continue;
    const handB = px < 0 ? HAND_BONE_L : HAND_BONE_R;
    for (let b = 0; b < B; b++) weights[base + b] *= (1.0 - wrLockT);
    weights[base + handB] += wrLockT * tot;
  }

  // ปรับน้ำหนักกระดูกคอของ bodyGeo ช่วง y = 1.255..1.318 ให้ถ่ายน้ำหนักจาก chest(2) -> neck(3) อย่างนุ่มนวล
  // (ณ y = 1.318 ให้ neck(3) ≈ 0.62, chest(2) ≈ 0.34, head(4) ≈ 0.04) และใช้เฉพาะกระดูก chest(2), neck(3), head(4) เหนือแนวรอยต่อ
  for (let i = 0; i < nV; i++) {
    const yN = posNorm[i * 3 + 1];
    const axN = Math.abs(posNorm[i * 3]);
    if (yN < 1.255 || axN > 0.078) continue;
    const base = i * B;
    let tot = 0;
    for (let b = 0; b < B; b++) tot += weights[base + b];
    if (tot <= 1e-6) continue;
    const rNeckGate = 1.0 - smoothstep01((axN - 0.056) / 0.022);
    const tNeckBlend = smoothstep01((yN - 1.255) / (1.318 - 1.255));
    const blendW = tNeckBlend * rNeckGate;
    if (blendW > 0.001) {
      const targetNeck = 0.62 * tNeckBlend;
      const targetHead = 0.04 * smoothstep01((yN - 1.292) / 0.026);
      const targetChest = Math.max(0.0, 1.0 - targetNeck - targetHead);
      for (let b = 0; b < B; b++) weights[base + b] *= (1.0 - blendW);
      weights[base + 2] += blendW * targetChest * tot;
      weights[base + 3] += blendW * targetNeck * tot;
      weights[base + 4] += blendW * targetHead * tot;
    }
    if (yN >= 1.300) {
      const seamPureT = smoothstep01((yN - 1.300) / 0.014);
      for (let b = 0; b < B; b++) {
        if (b !== 2 && b !== 3 && b !== 4) {
          weights[base + b] *= (1.0 - seamPureT);
        }
      }
    }
  }

  for (let i = 0; i < nV; i++) {
    const base = i * B;
    let totalW = 0, armNeckW = 0, legW = 0;
    for (let b = 0; b < B; b++) {
      const w = weights[base + b];
      totalW += w;
      if (b >= 3 && b <= 12) armNeckW += w;
      if (b >= 13) legW += w;
    }
    partMask[i * 2] = totalW > 0 ? armNeckW / totalW : 0;
    partMask[i * 2 + 1] = totalW > 0 ? legW / totalW : 0;

    let i0 = 0, i1 = 0, i2 = 0, i3 = 0;
    let w0 = -1, w1 = -1, w2 = -1, w3 = -1;
    for (let b = 0; b < B; b++) {
      const w = weights[base + b];
      if (w > w0) {
        w3 = w2; i3 = i2; w2 = w1; i2 = i1; w1 = w0; i1 = i0; w0 = w; i0 = b;
      } else if (w > w1) {
        w3 = w2; i3 = i2; w2 = w1; i2 = i1; w1 = w; i1 = b;
      } else if (w > w2) {
        w3 = w2; i3 = i2; w2 = w; i2 = b;
      } else if (w > w3) {
        w3 = w; i3 = b;
      }
    }
    w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); w3 = Math.max(0, w3);
    const wSum = (w0 + w1 + w2 + w3) || 1;
    const nw0 = w0 / wSum, nw1 = w1 / wSum, nw2 = w2 / wSum, nw3 = w3 / wSum;

    const o = i * 4;
    skinIndices[o] = i0; skinIndices[o + 1] = i1; skinIndices[o + 2] = i2; skinIndices[o + 3] = i3;
    skinWeights[o] = nw0; skinWeights[o + 1] = nw1; skinWeights[o + 2] = nw2; skinWeights[o + 3] = nw3;

    const i3c = i * 3;
    const dx = nw0 * boneDelta[i0 * 3] + nw1 * boneDelta[i1 * 3] + nw2 * boneDelta[i2 * 3] + nw3 * boneDelta[i3 * 3];
    const dy = nw0 * boneDelta[i0 * 3 + 1] + nw1 * boneDelta[i1 * 3 + 1] + nw2 * boneDelta[i2 * 3 + 1] + nw3 * boneDelta[i3 * 3 + 1];
    const dz = nw0 * boneDelta[i0 * 3 + 2] + nw1 * boneDelta[i1 * 3 + 2] + nw2 * boneDelta[i2 * 3 + 2] + nw3 * boneDelta[i3 * 3 + 2];
    posMaskBind[i3c] = posMaskWorld[i3c] - dx;
    posMaskBind[i3c + 1] = posMaskWorld[i3c + 1] - dy;
    posMaskBind[i3c + 2] = posMaskWorld[i3c + 2] - dz;
  }

  // หดรัศมีเฉพาะส่วนปลายสามเหลี่ยมที่เลย neckBindSeamY (1.3182) เล็กน้อย 0.5 มม. เพื่อป้องกัน Z-fighting โดยไม่ขยับจุดบนเส้นรอยต่อ 1.318
  {
    let sumZN = 0.0, cntZN = 0;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      if (Math.abs(posNorm[i3 + 1] - 1.318) < 0.009 && Math.hypot(posNorm[i3], posNorm[i3 + 2] + 0.0061) < 0.068) {
        sumZN += posNorm[i3 + 2];
        cntZN++;
      }
    }
    const zNeckC = cntZN >= 6 ? sumZN / cntZN : -0.0061;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const yN = posNorm[i3 + 1];
      if (yN <= 1.3182) continue;
      const dx0 = posNorm[i3];
      const dz0 = posNorm[i3 + 2] - zNeckC;
      const r0 = Math.hypot(dx0, dz0);
      if (r0 > 0.072 || r0 < 1e-4) continue;
      const tuck = 0.0005 * smoothstep01((yN - 1.3182) / 0.0018);
      if (tuck <= 1e-6) continue;
      const invR0 = 1.0 / r0;
      posNorm[i3] -= dx0 * invR0 * tuck;
      posNorm[i3 + 2] -= dz0 * invR0 * tuck;
      const dx1 = posMaskBind[i3];
      const dz1 = posMaskBind[i3 + 2] - zNeckC;
      const r1 = Math.hypot(dx1, dz1);
      if (r1 > 1e-4) {
        const invR1 = 1.0 / r1;
        posMaskBind[i3] -= dx1 * invR1 * tuck;
        posMaskBind[i3 + 2] -= dz1 * invR1 * tuck;
      }
    }
  }

  // ใช้แนวตัดคอนทัวร์เดียวกับขอบล่าง headMesh (posNorm.y = 1.318) ทั้งสองร่างเพื่อปิดช่องว่าง 0.00 มม. ไร้รอยร้าวสีดำในร่างหน้ากาก
  const neckSeamHAttr = new Float32Array(nV * 2);
  for (let i = 0; i < nV; i++) {
    const seamH = posNorm[i * 3 + 1] - 1.318;
    neckSeamHAttr[i * 2] = seamH;
    neckSeamHAttr[i * 2 + 1] = seamH;
  }

  // สัดส่วน Hybrid DQS (aDqsWeight) แยกตามข้อต่อ:
  // - ลดเหลือ 0.26–0.28 ที่หัวไหล่/รักแร้ และรอยพับขาหนีบด้านใน (กำจัดรักแร้บวมและรอยพับปูดล้น)
  // - คงค่า 0.52–0.56 ที่ข้างสะโพกและแก้มก้น เพื่อรักษาความโค้งมนไม่ให้เนื้อด้านข้างยุบเป็นรอยบีบ
  // - ตั้งค่า 0.86–0.92 ตลอดโซนข้อศอก และลดเป็น 0.0 ณ ปลายข้อเท้า (ankleH <= 0.014) และรอยต่อคอ (yNorm >= 1.284)
  const dqsWeights = new Float32Array(nV);
  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
    const absX = Math.abs(px);
    const sArmDqs = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
    const dAxilla = Math.hypot(absX - shPos.x, py - (shPos.y - 0.025), pz - shPos.z);
    const isInnerGroin = (pz > -0.015 && absX < hpPos.x * 0.85);
    const dInnerGroin = Math.hypot(absX - hpPos.x * 0.55, py - hpPos.y, pz * 0.8);
    const latHipXEnv = smoothstep01((absX - hpPos.x * 0.65) / 0.045);
    const latHipYEnv = 1.0 - smoothstep01((Math.abs(py - hpPos.y) - 0.045) / 0.065);
    const latHipFactor = latHipXEnv * latHipYEnv;
    const isRearGluteHip = pz < -0.02 && Math.hypot(absX - hpPos.x, py - hpPos.y, pz - hpPos.z) < 0.16;
    const dElbow = Math.hypot(absX - elPos.x, py - elPos.y, pz - elPos.z);
    const dWrist = Math.hypot(absX - wrPos.x, py - wrPos.y, pz - wrPos.z);
    const dKnee = Math.hypot(absX - knPos.x, py - knPos.y, pz - knPos.z);
    const dAnkle = Math.hypot(absX - akPos.x, py - akPos.y, pz - akPos.z);

    let w = 0.68;
    const axFactor = 1.0 - smoothstep01(dAxilla / 0.125);
    if (axFactor > 0.0) w = THREE.MathUtils.lerp(w, 0.26, axFactor);

    if (isInnerGroin) {
      const grFactor = 1.0 - smoothstep01(dInnerGroin / 0.135);
      if (grFactor > 0.0) w = THREE.MathUtils.lerp(w, 0.24, grFactor);
    } else if (latHipFactor > 0.001) {
      w = THREE.MathUtils.lerp(w, 0.38, latHipFactor);
    } else if (isRearGluteHip) {
      w = 0.50;
    }

    const elbAxialFactor = (absX > shPos.x + 0.03)
      ? (1.0 - smoothstep01((Math.abs(sArmDqs - upperArmLenW) - 0.046) / 0.036))
      : 0.0;
    const elbRadialFactor = 1.0 - smoothstep01((dElbow - 0.044) / 0.056);
    const elbFactor = Math.max(elbAxialFactor * elbRadialFactor, 1.0 - smoothstep01(dElbow / 0.088));
    if (elbFactor > 0.0) {
      const innerElbT = smoothstep01((pz - (elPos.z - 0.012)) / 0.028);
      const targetElbDqs = THREE.MathUtils.lerp(0.86, 0.92, innerElbT);
      w = THREE.MathUtils.lerp(w, targetElbDqs, elbFactor);
    }
    const wristFactor = 1.0 - smoothstep01(dWrist / 0.056);
    if (wristFactor > 0.0) w = THREE.MathUtils.lerp(w, 0.88, wristFactor);
    const kneeFactor = 1.0 - smoothstep01(dKnee / 0.088);
    if (kneeFactor > 0.0) w = THREE.MathUtils.lerp(w, 0.78, kneeFactor);
    const ankleFactor = 1.0 - smoothstep01(dAnkle / 0.068);
    if (ankleFactor > 0.0) w = THREE.MathUtils.lerp(w, 0.88, ankleFactor);

    // ลด aDqsWeight โซนปลายข้อเท้า (ankleH <= 0.014) ลงเป็น 0.0 เพื่อให้ท่อข้อเท้าซิงก์ LBS กับเมชเท้า 0.00 มม.
    const ankleH = ankleHAttr[i * 2];
    if (ankleH <= 0.026 && absX >= 0.02) {
      w *= smoothstep01((ankleH - 0.014) / 0.012);
    }

    // ลด aDqsWeight โซนรอยต่อคอ (yNorm >= neckBindSeamY - 0.034 = 1.284) ลงเป็น 0.0 (Standard LBS) ณ เส้นรอยต่อคอ
    const yNormDqs = posNorm[i * 3 + 1];
    if (yNormDqs >= 1.284) {
      w *= (1.0 - smoothstep01((yNormDqs - 1.284) / 0.024));
    }

    dqsWeights[i] = w;
  }

  // 5A. ค้นหาพิกัดยอดหน้าอกจริงทั้ง 2 ร่าง และสร้างเรขาคณิตหัวนม 3 มิติ (Skinned + Morphing Nipples) แนบสนิทไร้รอยต่อ
  function findBreastApexVertex(posArr, nrmArr, xMin, xMax, yMinB, yMaxB) {
    let bestIdx = 0;
    let bestZ = -Infinity;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
      if (x >= xMin && x <= xMax && y >= yMinB && y <= yMaxB && z > bestZ) {
        bestZ = z;
        bestIdx = i;
      }
    }
    const b3 = bestIdx * 3;
    return {
      vIdx: bestIdx,
      pos: new THREE.Vector3(posArr[b3], posArr[b3 + 1], posArr[b3 + 2]),
      nrm: new THREE.Vector3(nrmArr[b3], nrmArr[b3 + 1], nrmArr[b3 + 2]).normalize()
    };
  }

  const apexNormR = findBreastApexVertex(posNorm, normNormals, 0.034, 0.084, 1.060, 1.195);
  const apexMaskR = findBreastApexVertex(
    posMaskWorld, maskNormals, 0.036, 0.105,
    1.000 + TOTAL_HEIGHT_GROWTH, 1.185 + TOTAL_HEIGHT_GROWTH
  );
  const areolaNormCenter = apexNormR.pos.clone();
  const areolaMaskRestCenter = new THREE.Vector3(
    apexMaskR.pos.x,
    restPosAttr[apexMaskR.vIdx * 3 + 1],
    apexMaskR.pos.z
  );

  function snapPointToShiftedSDF(pt, sdfFn, yShiftSdf) {
    const eps = 0.0018;
    for (let it = 0; it < 5; it++) {
      const d = sdfFn(pt.x, pt.y + yShiftSdf, pt.z);
      const gx = sdfFn(pt.x + eps, pt.y + yShiftSdf, pt.z) - sdfFn(pt.x - eps, pt.y + yShiftSdf, pt.z);
      const gy = sdfFn(pt.x, pt.y + yShiftSdf + eps, pt.z) - sdfFn(pt.x, pt.y + yShiftSdf - eps, pt.z);
      const gz = sdfFn(pt.x, pt.y + yShiftSdf, pt.z + eps) - sdfFn(pt.x, pt.y + yShiftSdf, pt.z - eps);
      const invG = 1 / (Math.hypot(gx, gy, gz) || 1);
      pt.x -= d * gx * invG;
      pt.y -= d * gy * invG;
      pt.z -= d * gz * invG;
    }
    return pt;
  }

  const nipRings = 16;
  const nipSegs = 28;
  const nipVertsPerSide = (nipRings + 1) * (nipSegs + 1);
  const nipTotalV = nipVertsPerSide * 2;
  const nipPosNorm = new Float32Array(nipTotalV * 3);
  const nipPosMaskBind = new Float32Array(nipTotalV * 3);
  const nipPosMaskWorld = new Float32Array(nipTotalV * 3);
  const nipSkinIdx = new Uint16Array(nipTotalV * 4);
  const nipSkinWgt = new Float32Array(nipTotalV * 4);
  const nipRadFrac = new Float32Array(nipTotalV);
  const nipIndices = [];

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const baseVOffset = sIdx * nipVertsPerSide;

    const c0 = new THREE.Vector3(side * apexNormR.pos.x, apexNormR.pos.y, apexNormR.pos.z);
    const n0 = new THREE.Vector3(side * apexNormR.nrm.x, apexNormR.nrm.y, apexNormR.nrm.z).normalize();
    snapPointToShiftedSDF(c0, evalNorm, shiftNormY);

    const c1 = new THREE.Vector3(side * apexMaskR.pos.x, apexMaskR.pos.y, apexMaskR.pos.z);
    const n1 = new THREE.Vector3(side * apexMaskR.nrm.x, apexMaskR.nrm.y, apexMaskR.nrm.z).normalize();
    snapPointToShiftedSDF(c1, evalMask, shiftMaskY);

    const upRef = new THREE.Vector3(0, 1, 0);
    const t0X = new THREE.Vector3().crossVectors(upRef, n0).normalize();
    const t0Y = new THREE.Vector3().crossVectors(n0, t0X).normalize();
    const t1X = new THREE.Vector3().crossVectors(upRef, n1).normalize();
    const t1Y = new THREE.Vector3().crossVectors(n1, t1X).normalize();

    // ค้นหาจุดยอดเมชหน้าอกฝั่งเดียวกันเพื่อดึงค่าน้ำหนักกระดูกที่ตรงกัน 100%
    let nearestBodyV = apexMaskR.vIdx;
    let bestDist2 = Infinity;
    for (let i = 0; i < nV; i++) {
      const dx = posMaskWorld[i * 3] - c1.x;
      const dy = posMaskWorld[i * 3 + 1] - c1.y;
      const dz = posMaskWorld[i * 3 + 2] - c1.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        nearestBodyV = i;
      }
    }
    const skOff = nearestBodyV * 4;
    const bi0 = skinIndices[skOff], bi1 = skinIndices[skOff + 1], bi2 = skinIndices[skOff + 2], bi3 = skinIndices[skOff + 3];
    const bw0 = skinWeights[skOff], bw1 = skinWeights[skOff + 1], bw2 = skinWeights[skOff + 2], bw3 = skinWeights[skOff + 3];
    const bDx = bw0 * boneDelta[bi0 * 3] + bw1 * boneDelta[bi1 * 3] + bw2 * boneDelta[bi2 * 3] + bw3 * boneDelta[bi3 * 3];
    const bDy = bw0 * boneDelta[bi0 * 3 + 1] + bw1 * boneDelta[bi1 * 3 + 1] + bw2 * boneDelta[bi2 * 3 + 1] + bw3 * boneDelta[bi3 * 3 + 1];
    const bDz = bw0 * boneDelta[bi0 * 3 + 2] + bw1 * boneDelta[bi1 * 3 + 2] + bw2 * boneDelta[bi2 * 3 + 2] + bw3 * boneDelta[bi3 * 3 + 2];

    const p0Tmp = new THREE.Vector3();
    const p1Tmp = new THREE.Vector3();
    // ร่างปกติ (morph=0): ฐานหัวนมกว้างแบนนุ่มธรรมชาติ
    // ร่างหน้ากาก (morph=1): ฐานลานนมอิ่มหนาสมส่วน (r = 14.8 มม.) พร้อมหัวนมทรงโดมมนอวบพอดี ไม่แหลมเป็นกรวย
    const rSkirt0 = 0.0092;
    const rSkirt1 = 0.0148;

    for (let ir = 0; ir <= nipRings; ir++) {
      const rf = ir / nipRings;
      const r0 = rf * rSkirt0;
      const r1 = rf * rSkirt1;

      const u0 = clamp(rf / 0.72, 0.0, 1.0);
      const h0 = 0.0024 * Math.pow(1.0 - u0 * u0, 1.45);

      // ฐานลานนมนูนอิ่มนุ่มนวล (baseMound) + หัวนมทรงโดมมนโค้งรับ (papillaDome, dh/dr = 0 ที่ปลายไม่แหลม)
      const baseMound1 = 0.0024 * Math.pow(Math.cos(rf * Math.PI * 0.5), 1.35);
      const pFrac = clamp(rf / 0.42, 0.0, 1.0);
      const papillaDome1 = 0.0031 * Math.pow(Math.cos(pFrac * Math.PI * 0.5), 0.72);
      const h1 = baseMound1 + papillaDome1;

      for (let is = 0; is <= nipSegs; is++) {
        const a = (is / nipSegs) * Math.PI * 2.0;
        const ca = Math.cos(a), sa = Math.sin(a);

        p0Tmp.copy(c0).addScaledVector(t0X, ca * r0).addScaledVector(t0Y, sa * r0);
        snapPointToShiftedSDF(p0Tmp, evalNorm, shiftNormY);
        p0Tmp.addScaledVector(n0, h0 - 0.00015 * smoothstep01((rf - 0.80) / 0.20));

        p1Tmp.copy(c1).addScaledVector(t1X, ca * r1).addScaledVector(t1Y, sa * r1);
        snapPointToShiftedSDF(p1Tmp, evalMask, shiftMaskY);
        p1Tmp.addScaledVector(n1, h1 - 0.00015 * smoothstep01((rf - 0.80) / 0.20));
        // เชิดปลายหัวนมร่างหน้ากากขึ้นเพียงเล็กน้อยอย่างเป็นธรรมชาติ
        p1Tmp.y += 0.00045 * (papillaDome1 / 0.0031);

        const vi = baseVOffset + ir * (nipSegs + 1) + is;
        const vi3 = vi * 3;
        const vi4 = vi * 4;
        nipPosNorm[vi3] = p0Tmp.x;
        nipPosNorm[vi3 + 1] = p0Tmp.y;
        nipPosNorm[vi3 + 2] = p0Tmp.z;

        nipPosMaskWorld[vi3] = p1Tmp.x;
        nipPosMaskWorld[vi3 + 1] = p1Tmp.y;
        nipPosMaskWorld[vi3 + 2] = p1Tmp.z;

        nipPosMaskBind[vi3] = p1Tmp.x - bDx;
        nipPosMaskBind[vi3 + 1] = p1Tmp.y - bDy;
        nipPosMaskBind[vi3 + 2] = p1Tmp.z - bDz;

        nipSkinIdx[vi4] = bi0; nipSkinIdx[vi4 + 1] = bi1; nipSkinIdx[vi4 + 2] = bi2; nipSkinIdx[vi4 + 3] = bi3;
        nipSkinWgt[vi4] = bw0; nipSkinWgt[vi4 + 1] = bw1; nipSkinWgt[vi4 + 2] = bw2; nipSkinWgt[vi4 + 3] = bw3;
        nipRadFrac[vi] = rf;
      }
    }

    const stN = nipSegs + 1;
    for (let ir = 0; ir < nipRings; ir++) {
      for (let is = 0; is < nipSegs; is++) {
        const a = baseVOffset + ir * stN + is;
        const b = a + 1;
        const c = a + stN;
        const d = c + 1;
        nipIndices.push(a, c, b, b, c, d);
      }
    }
  }

  const nippleGeo = new THREE.BufferGeometry();
  nippleGeo.setAttribute('position', new THREE.BufferAttribute(nipPosNorm, 3));
  nippleGeo.setAttribute('aNippleRadFrac', new THREE.BufferAttribute(nipRadFrac, 1));
  nippleGeo.setAttribute('skinIndex', new THREE.BufferAttribute(nipSkinIdx, 4));
  nippleGeo.setAttribute('skinWeight', new THREE.BufferAttribute(nipSkinWgt, 4));
  nippleGeo.setIndex(nipIndices);
  nippleGeo.computeVertexNormals();

  const nipMaskNormGeo = new THREE.BufferGeometry();
  nipMaskNormGeo.setAttribute('position', new THREE.BufferAttribute(nipPosMaskWorld, 3));
  nipMaskNormGeo.setIndex(nipIndices);
  nipMaskNormGeo.computeVertexNormals();

  nippleGeo.morphAttributes.position = [new THREE.BufferAttribute(nipPosMaskBind, 3)];
  nippleGeo.morphAttributes.normal = [nipMaskNormGeo.getAttribute('normal')];
  nippleGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.15, 0), 1.5);

  // 5B. สร้าง Shell เส้นขนลับ 3 ชั้นคลุมต่อเนื่องตั้งแต่เนินหัวหน่าวลงมาคลุมกลีบด้านนอกจนถึงแนวร่องรักสำหรับร่างปกติ (y ≈ 0.642..0.848, z > -0.022)
  const pubTriVerts = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const axA = Math.abs(posNorm[a * 3]), ayA = posNorm[a * 3 + 1], azA = posNorm[a * 3 + 2];
    const axB = Math.abs(posNorm[b * 3]), ayB = posNorm[b * 3 + 1], azB = posNorm[b * 3 + 2];
    const axC = Math.abs(posNorm[c * 3]), ayC = posNorm[c * 3 + 1], azC = posNorm[c * 3 + 2];
    if (
      Math.max(axA, axB, axC) < 0.082 &&
      Math.min(ayA, ayB, ayC) > 0.642 &&
      Math.max(ayA, ayB, ayC) < 0.848 &&
      Math.min(azA, azB, azC) > -0.022
    ) {
      pubTriVerts.push(a, b, c);
    }
  }

  const pubUsedMap = new Int32Array(nV).fill(-1);
  const pubSrcList = [];
  const pubBaseTris = [];
  for (let k = 0; k < pubTriVerts.length; k++) {
    const orig = pubTriVerts[k];
    if (pubUsedMap[orig] === -1) {
      pubUsedMap[orig] = pubSrcList.length;
      pubSrcList.push(orig);
    }
    pubBaseTris.push(pubUsedMap[orig]);
  }

  const shellOffsets = [0.0014, 0.0028, 0.0042];
  const shellLayers = [0.26, 0.56, 0.84];
  const pubPerShell = pubSrcList.length;
  const pubTotalV = pubPerShell * shellOffsets.length;
  const pubPosNorm = new Float32Array(pubTotalV * 3);
  const pubPosMaskBind = new Float32Array(pubTotalV * 3);
  const pubNormArr = new Float32Array(pubTotalV * 3);
  const pubRestArr = new Float32Array(pubTotalV * 3);
  const pubLayerAttr = new Float32Array(pubTotalV);
  const pubDqsAttr = new Float32Array(pubTotalV);
  const pubSkinIdx = new Uint16Array(pubTotalV * 4);
  const pubSkinWgt = new Float32Array(pubTotalV * 4);
  const pubIndices = [];

  for (let sl = 0; sl < shellOffsets.length; sl++) {
    const off = shellOffsets[sl];
    const lVal = shellLayers[sl];
    const vBase = sl * pubPerShell;
    for (let j = 0; j < pubPerShell; j++) {
      const src = pubSrcList[j];
      const s3 = src * 3, s4 = src * 4;
      const dIdx = vBase + j;
      const d3 = dIdx * 3, d4 = dIdx * 4;

      pubPosNorm[d3] = posNorm[s3] + normNormals[s3] * off;
      pubPosNorm[d3 + 1] = posNorm[s3 + 1] + normNormals[s3 + 1] * off;
      pubPosNorm[d3 + 2] = posNorm[s3 + 2] + normNormals[s3 + 2] * off;

      pubPosMaskBind[d3] = posMaskBind[s3] + maskNormals[s3] * (off * 0.25);
      pubPosMaskBind[d3 + 1] = posMaskBind[s3 + 1] + maskNormals[s3 + 1] * (off * 0.25);
      pubPosMaskBind[d3 + 2] = posMaskBind[s3 + 2] + maskNormals[s3 + 2] * (off * 0.25);

      pubNormArr[d3] = normNormals[s3];
      pubNormArr[d3 + 1] = normNormals[s3 + 1];
      pubNormArr[d3 + 2] = normNormals[s3 + 2];

      // เก็บพิกัดผิวหน้าจริงของร่างปกติ (posNorm) ใน aRestPos ของ Shell เพื่อแมป UV ขนรักตรงตำแหน่งเนินหัวหน่าวร่างปกติ 100%
      pubRestArr[d3] = posNorm[s3];
      pubRestArr[d3 + 1] = posNorm[s3 + 1];
      pubRestArr[d3 + 2] = posNorm[s3 + 2];
      pubLayerAttr[dIdx] = lVal;
      pubDqsAttr[dIdx] = dqsWeights[src];

      pubSkinIdx[d4] = skinIndices[s4]; pubSkinIdx[d4 + 1] = skinIndices[s4 + 1];
      pubSkinIdx[d4 + 2] = skinIndices[s4 + 2]; pubSkinIdx[d4 + 3] = skinIndices[s4 + 3];
      pubSkinWgt[d4] = skinWeights[s4]; pubSkinWgt[d4 + 1] = skinWeights[s4 + 1];
      pubSkinWgt[d4 + 2] = skinWeights[s4 + 2]; pubSkinWgt[d4 + 3] = skinWeights[s4 + 3];
    }
    for (let k = 0; k < pubBaseTris.length; k += 3) {
      pubIndices.push(vBase + pubBaseTris[k], vBase + pubBaseTris[k + 1], vBase + pubBaseTris[k + 2]);
    }
  }

  const pubicHairShellGeo = new THREE.BufferGeometry();
  pubicHairShellGeo.setAttribute('position', new THREE.BufferAttribute(pubPosNorm, 3));
  pubicHairShellGeo.setAttribute('normal', new THREE.BufferAttribute(pubNormArr, 3));
  pubicHairShellGeo.setAttribute('aRestPos', new THREE.BufferAttribute(pubRestArr, 3));
  pubicHairShellGeo.setAttribute('aShellLayer', new THREE.BufferAttribute(pubLayerAttr, 1));
  pubicHairShellGeo.setAttribute('aDqsWeight', new THREE.BufferAttribute(pubDqsAttr, 1));
  pubicHairShellGeo.setAttribute('skinIndex', new THREE.BufferAttribute(pubSkinIdx, 4));
  pubicHairShellGeo.setAttribute('skinWeight', new THREE.BufferAttribute(pubSkinWgt, 4));
  pubicHairShellGeo.morphAttributes.position = [new THREE.BufferAttribute(pubPosMaskBind, 3)];
  pubicHairShellGeo.setIndex(pubIndices);
  pubicHairShellGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.78, 0), 1.0);

  // 5C. สร้างเลเยอร์ถุงน่องเต็มตัวถึงเอวแบบเงาวาว (Outer Shiny Full Pantyhose to Waist + 3D Elastic Waistband Rim)
  // ครอบคลุมตั้งแต่ข้อเท้า เรียวขา สะโพก แก้มก้น ถึงเอว (y <= 0.964) ทั้ง 2 ร่าง โดยขนหน้าแข้งร่างปกติอยู่ใต้ถุงน่องและไร้ Mesh Clipping
  const hoseTriVerts = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const minY = Math.min(restPosAttr[a * 3 + 1], restPosAttr[b * 3 + 1], restPosAttr[c * 3 + 1]);
    const maxArm = Math.max(partMask[a * 2], partMask[b * 2], partMask[c * 2]);
    if (minY < 0.990 && maxArm < 0.45) {
      hoseTriVerts.push(a, b, c);
    }
  }

  const hoseUsedMap = new Int32Array(nV).fill(-1);
  const hoseSrcList = [];
  const hoseIndices = [];
  for (let k = 0; k < hoseTriVerts.length; k++) {
    const orig = hoseTriVerts[k];
    if (hoseUsedMap[orig] === -1) {
      hoseUsedMap[orig] = hoseSrcList.length;
      hoseSrcList.push(orig);
    }
    hoseIndices.push(hoseUsedMap[orig]);
  }

  const HOSE_OFFSET = 0.00045; // ถุงน่องแนบผิว 0.35..0.52 มม. (เอว ≤ 0.65 มม.)
  const WAIST_RIM_EXTRA = 0.00020; // ขอบยางยืดรัดเอว (รวม ≤ 0.65 มม.) บริเวณเอว y = 0.936..0.964
  const hNV = hoseSrcList.length;
  const hoseNormPos = new Float32Array(hNV * 3);
  const hosePosNorm = new Float32Array(hNV * 3);
  const hosePosMaskBind = new Float32Array(hNV * 3);
  const hoseNormNorm = new Float32Array(hNV * 3);
  const hoseMaskNorm = new Float32Array(hNV * 3);
  const hoseRestPos = new Float32Array(hNV * 3);
  const hosePartMask = new Float32Array(hNV * 2);
  const hoseAnkleH = new Float32Array(hNV * 2);
  const hoseSkinIdx = new Uint16Array(hNV * 4);
  const hoseSkinWgt = new Float32Array(hNV * 4);

  for (let j = 0; j < hNV; j++) {
    const src = hoseSrcList[j];
    const s2 = src * 2, s3 = src * 3, s4 = src * 4;
    const j2 = j * 2, j3 = j * 3, j4 = j * 4;

    const axR = Math.abs(restPosAttr[s3]);
    const ry = restPosAttr[s3 + 1];
    const rz = restPosAttr[s3 + 2];
    const axN = Math.abs(posNorm[s3]);
    const ny = posNorm[s3 + 1];
    const nz = posNorm[s3 + 2];
    const torsoOnlyW = 1.0 - smoothstep01((partMask[s2] - 0.30) / 0.25);
    const waistCuffNorm = smoothstep01((ny - 0.932) / 0.006) * (1.0 - smoothstep01((ny - 0.966) / 0.006)) * torsoOnlyW;
    const waistCuffRest = smoothstep01((ry - 0.932) / 0.006) * (1.0 - smoothstep01((ry - 0.966) / 0.006)) * torsoOnlyW;
    // เพิ่มระยะห่างชั้นถุงน่องเล็กน้อย (~1.15 มม.) โซนต้นขาหลัง/ใต้ก้น/ข้อพับเข่า แต่ลดลงแนบสนิท (0.55 มม.) บริเวณรอยพับขาหนีบด้านในเพื่อไม่ให้ดีดเป็นครีบแหลมตอนนั่งยอง
    const postFlexNorm = smoothstep01((ny - 0.34) / 0.08) * (1.0 - smoothstep01((ny - 0.80) / 0.08)) * smoothstep01((0.025 - nz) / 0.055);
    const postFlexRest = smoothstep01((ry - 0.34) / 0.08) * (1.0 - smoothstep01((ry - 0.80) / 0.08)) * smoothstep01((0.025 - rz) / 0.055);
    const groinTightNorm = (1.0 - smoothstep01((axN - 0.068) / 0.028))
      * smoothstep01((ny - 0.61) / 0.025) * (1.0 - smoothstep01((ny - 0.75) / 0.025));
    const groinTightRest = (1.0 - smoothstep01((axR - 0.068) / 0.028))
      * smoothstep01((ry - 0.61) / 0.025) * (1.0 - smoothstep01((ry - 0.75) / 0.025));
    const baseOffNorm = THREE.MathUtils.lerp(HOSE_OFFSET + 0.00007 * postFlexNorm, 0.00035, groinTightNorm);
    const baseOffMask = THREE.MathUtils.lerp(HOSE_OFFSET + 0.00007 * postFlexRest, 0.00035, groinTightRest);
    const offNorm = baseOffNorm + WAIST_RIM_EXTRA * waistCuffNorm;
    const offMask = baseOffMask + WAIST_RIM_EXTRA * waistCuffRest;

    hoseNormPos[j3] = posNorm[s3];
    hoseNormPos[j3 + 1] = posNorm[s3 + 1];
    hoseNormPos[j3 + 2] = posNorm[s3 + 2];

    hosePosNorm[j3] = posNorm[s3] + normNormals[s3] * offNorm;
    hosePosNorm[j3 + 1] = posNorm[s3 + 1] + normNormals[s3 + 1] * offNorm;
    hosePosNorm[j3 + 2] = posNorm[s3 + 2] + normNormals[s3 + 2] * offNorm;

    hosePosMaskBind[j3] = posMaskBind[s3] + maskNormals[s3] * offMask;
    hosePosMaskBind[j3 + 1] = posMaskBind[s3 + 1] + maskNormals[s3 + 1] * offMask;
    hosePosMaskBind[j3 + 2] = posMaskBind[s3 + 2] + maskNormals[s3 + 2] * offMask;

    hoseNormNorm[j3] = normNormals[s3];
    hoseNormNorm[j3 + 1] = normNormals[s3 + 1];
    hoseNormNorm[j3 + 2] = normNormals[s3 + 2];

    hoseMaskNorm[j3] = maskNormals[s3];
    hoseMaskNorm[j3 + 1] = maskNormals[s3 + 1];
    hoseMaskNorm[j3 + 2] = maskNormals[s3 + 2];

    hoseRestPos[j3] = restPosAttr[s3];
    hoseRestPos[j3 + 1] = restPosAttr[s3 + 1];
    hoseRestPos[j3 + 2] = restPosAttr[s3 + 2];

    hosePartMask[j2] = partMask[s2];
    hosePartMask[j2 + 1] = partMask[s2 + 1];
    hoseAnkleH[j2] = ankleHAttr[s2];
    hoseAnkleH[j2 + 1] = ankleHAttr[s2 + 1];

    hoseSkinIdx[j4] = skinIndices[s4]; hoseSkinIdx[j4 + 1] = skinIndices[s4 + 1];
    hoseSkinIdx[j4 + 2] = skinIndices[s4 + 2]; hoseSkinIdx[j4 + 3] = skinIndices[s4 + 3];
    hoseSkinWgt[j4] = skinWeights[s4]; hoseSkinWgt[j4 + 1] = skinWeights[s4 + 1];
    hoseSkinWgt[j4 + 2] = skinWeights[s4 + 2]; hoseSkinWgt[j4 + 3] = skinWeights[s4 + 3];
  }

  const hoseDqsWeight = new Float32Array(hNV);
  for (let j = 0; j < hNV; j++) {
    hoseDqsWeight[j] = dqsWeights[hoseSrcList[j]];
  }

  const stockingOverlayGeo = new THREE.BufferGeometry();
  stockingOverlayGeo.setAttribute('position', new THREE.BufferAttribute(hosePosNorm, 3));
  stockingOverlayGeo.setAttribute('normal', new THREE.BufferAttribute(hoseNormNorm, 3));
  stockingOverlayGeo.setAttribute('aNormPos', new THREE.BufferAttribute(hoseNormPos, 3));
  stockingOverlayGeo.setAttribute('aRestPos', new THREE.BufferAttribute(hoseRestPos, 3));
  stockingOverlayGeo.setAttribute('aPartMask', new THREE.BufferAttribute(hosePartMask, 2));
  stockingOverlayGeo.setAttribute('aAnkleH', new THREE.BufferAttribute(hoseAnkleH, 2));
  stockingOverlayGeo.setAttribute('aDqsWeight', new THREE.BufferAttribute(hoseDqsWeight, 1));
  stockingOverlayGeo.setAttribute('skinIndex', new THREE.BufferAttribute(hoseSkinIdx, 4));
  stockingOverlayGeo.setAttribute('skinWeight', new THREE.BufferAttribute(hoseSkinWgt, 4));
  stockingOverlayGeo.morphAttributes.position = [new THREE.BufferAttribute(hosePosMaskBind, 3)];
  stockingOverlayGeo.morphAttributes.normal = [new THREE.BufferAttribute(hoseMaskNorm, 3)];
  stockingOverlayGeo.setIndex(hoseIndices);
  stockingOverlayGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 2.0);

  // 5D. สร้างแผ่นแปะจุก 3 มิติ (Skinned + Morphing Pasties) ดูดแนบผิวหน้าอกทั้ง 2 ร่าง คลุมปิดลานนมมิดชิด (r ≈ 21.5 มม. / 25.5 มม.)
  const pasRings = 18;
  const pasSegs = 40;
  const pasVertsPerSide = (pasRings + 1) * (pasSegs + 1);
  const pasTotalV = pasVertsPerSide * 2;
  const pasPosNorm = new Float32Array(pasTotalV * 3);
  const pasPosMaskBind = new Float32Array(pasTotalV * 3);
  const pasPosMaskWorld = new Float32Array(pasTotalV * 3);
  const pasSkinIdx = new Uint16Array(pasTotalV * 4);
  const pasSkinWgt = new Float32Array(pasTotalV * 4);
  const pasRadFrac = new Float32Array(pasTotalV);
  const pasUV = new Float32Array(pasTotalV * 2);
  const pasIndices = [];

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const baseVOffset = sIdx * pasVertsPerSide;

    const c0 = new THREE.Vector3(side * apexNormR.pos.x, apexNormR.pos.y, apexNormR.pos.z);
    const n0 = new THREE.Vector3(side * apexNormR.nrm.x, apexNormR.nrm.y, apexNormR.nrm.z).normalize();
    snapPointToShiftedSDF(c0, evalNorm, shiftNormY);

    const c1 = new THREE.Vector3(side * apexMaskR.pos.x, apexMaskR.pos.y, apexMaskR.pos.z);
    const n1 = new THREE.Vector3(side * apexMaskR.nrm.x, apexMaskR.nrm.y, apexMaskR.nrm.z).normalize();
    snapPointToShiftedSDF(c1, evalMask, shiftMaskY);

    const upRef = new THREE.Vector3(0, 1, 0);
    const t0X = new THREE.Vector3().crossVectors(upRef, n0).normalize();
    const t0Y = new THREE.Vector3().crossVectors(n0, t0X).normalize();
    const t1X = new THREE.Vector3().crossVectors(upRef, n1).normalize();
    const t1Y = new THREE.Vector3().crossVectors(n1, t1X).normalize();

    let nearestBodyV = apexMaskR.vIdx;
    let bestDist2 = Infinity;
    for (let i = 0; i < nV; i++) {
      const dx = posMaskWorld[i * 3] - c1.x;
      const dy = posMaskWorld[i * 3 + 1] - c1.y;
      const dz = posMaskWorld[i * 3 + 2] - c1.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        nearestBodyV = i;
      }
    }
    const skOff = nearestBodyV * 4;
    const bi0 = skinIndices[skOff], bi1 = skinIndices[skOff + 1], bi2 = skinIndices[skOff + 2], bi3 = skinIndices[skOff + 3];
    const bw0 = skinWeights[skOff], bw1 = skinWeights[skOff + 1], bw2 = skinWeights[skOff + 2], bw3 = skinWeights[skOff + 3];
    const bDx = bw0 * boneDelta[bi0 * 3] + bw1 * boneDelta[bi1 * 3] + bw2 * boneDelta[bi2 * 3] + bw3 * boneDelta[bi3 * 3];
    const bDy = bw0 * boneDelta[bi0 * 3 + 1] + bw1 * boneDelta[bi1 * 3 + 1] + bw2 * boneDelta[bi2 * 3 + 1] + bw3 * boneDelta[bi3 * 3 + 1];
    const bDz = bw0 * boneDelta[bi0 * 3 + 2] + bw1 * boneDelta[bi1 * 3 + 2] + bw2 * boneDelta[bi2 * 3 + 2] + bw3 * boneDelta[bi3 * 3 + 2];

    const p0Tmp = new THREE.Vector3();
    const p1Tmp = new THREE.Vector3();
    const rPastie0 = 0.0215;
    const rPastie1 = 0.0255;

    for (let ir = 0; ir <= pasRings; ir++) {
      const rf = ir / pasRings;
      // ความหนานูนนุ่มตรงกลาง ~1.40 มม. แล้วเรียวลาดแนบสนิทเป็น 0.15 มม. ที่ขอบนอก
      const hThick = 0.00015 + 0.00125 * Math.pow(Math.cos(rf * Math.PI * 0.5), 0.72);
      const petalRimW = smoothstep01((rf - 0.55) / 0.45);

      for (let is = 0; is <= pasSegs; is++) {
        const a = (is / pasSegs) * Math.PI * 2.0;
        const ca = Math.cos(a), sa = Math.sin(a);
        // ขอบหยักกลีบดอกไม้ 8 กลีบละเอียดละมุน
        const petalScale = 1.0 - 0.055 * (0.5 - 0.5 * Math.cos(a * 8.0)) * petalRimW;
        const r0 = rf * rPastie0 * petalScale;
        const r1 = rf * rPastie1 * petalScale;

        p0Tmp.copy(c0).addScaledVector(t0X, ca * r0).addScaledVector(t0Y, sa * r0);
        snapPointToShiftedSDF(p0Tmp, evalNorm, shiftNormY);
        p0Tmp.addScaledVector(n0, hThick);

        p1Tmp.copy(c1).addScaledVector(t1X, ca * r1).addScaledVector(t1Y, sa * r1);
        snapPointToShiftedSDF(p1Tmp, evalMask, shiftMaskY);
        p1Tmp.addScaledVector(n1, hThick);

        const vi = baseVOffset + ir * (pasSegs + 1) + is;
        const vi2 = vi * 2, vi3 = vi * 3, vi4 = vi * 4;
        pasPosNorm[vi3] = p0Tmp.x;
        pasPosNorm[vi3 + 1] = p0Tmp.y;
        pasPosNorm[vi3 + 2] = p0Tmp.z;

        pasPosMaskWorld[vi3] = p1Tmp.x;
        pasPosMaskWorld[vi3 + 1] = p1Tmp.y;
        pasPosMaskWorld[vi3 + 2] = p1Tmp.z;

        pasPosMaskBind[vi3] = p1Tmp.x - bDx;
        pasPosMaskBind[vi3 + 1] = p1Tmp.y - bDy;
        pasPosMaskBind[vi3 + 2] = p1Tmp.z - bDz;

        pasSkinIdx[vi4] = bi0; pasSkinIdx[vi4 + 1] = bi1; pasSkinIdx[vi4 + 2] = bi2; pasSkinIdx[vi4 + 3] = bi3;
        pasSkinWgt[vi4] = bw0; pasSkinWgt[vi4 + 1] = bw1; pasSkinWgt[vi4 + 2] = bw2; pasSkinWgt[vi4 + 3] = bw3;
        pasRadFrac[vi] = rf;
        pasUV[vi2] = rf * ca;
        pasUV[vi2 + 1] = rf * sa;
      }
    }

    const stP = pasSegs + 1;
    for (let ir = 0; ir < pasRings; ir++) {
      for (let is = 0; is < pasSegs; is++) {
        const a = baseVOffset + ir * stP + is;
        const b = a + 1;
        const c = a + stP;
        const d = c + 1;
        pasIndices.push(a, c, b, b, c, d);
      }
    }
  }

  const pastiesGeo = new THREE.BufferGeometry();
  pastiesGeo.setAttribute('position', new THREE.BufferAttribute(pasPosNorm, 3));
  pastiesGeo.setAttribute('aRestPos', new THREE.BufferAttribute(pasPosMaskWorld, 3));
  pastiesGeo.setAttribute('aPastieRadFrac', new THREE.BufferAttribute(pasRadFrac, 1));
  pastiesGeo.setAttribute('aPastieUV', new THREE.BufferAttribute(pasUV, 2));
  pastiesGeo.setAttribute('skinIndex', new THREE.BufferAttribute(pasSkinIdx, 4));
  pastiesGeo.setAttribute('skinWeight', new THREE.BufferAttribute(pasSkinWgt, 4));
  pastiesGeo.setIndex(pasIndices);
  pastiesGeo.computeVertexNormals();

  const pasMaskNormGeo = new THREE.BufferGeometry();
  pasMaskNormGeo.setAttribute('position', new THREE.BufferAttribute(pasPosMaskWorld, 3));
  pasMaskNormGeo.setIndex(pasIndices);
  pasMaskNormGeo.computeVertexNormals();

  pastiesGeo.morphAttributes.position = [new THREE.BufferAttribute(pasPosMaskBind, 3)];
  pastiesGeo.morphAttributes.normal = [pasMaskNormGeo.getAttribute('normal')];
  pastiesGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.15, 0), 1.5);

  // 5E. สร้างเลเยอร์กางเกงในโปร่งใส (Skinned Layered Sheer Panties Overlay) สกัดจากโซนเชิงกราน-สะโพก-ก้นของ bodyGeo
  const pantyTriVerts = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const minY = Math.min(restPosAttr[a * 3 + 1], restPosAttr[b * 3 + 1], restPosAttr[c * 3 + 1]);
    const maxY = Math.max(restPosAttr[a * 3 + 1], restPosAttr[b * 3 + 1], restPosAttr[c * 3 + 1]);
    const maxArm = Math.max(partMask[a * 2], partMask[b * 2], partMask[c * 2]);
    if (minY > 0.56 && maxY < 0.92 && maxArm < 0.45) {
      pantyTriVerts.push(a, b, c);
    }
  }

  const pantyUsedMap = new Int32Array(nV).fill(-1);
  const pantySrcList = [];
  const pantyIndices = [];
  for (let k = 0; k < pantyTriVerts.length; k++) {
    const orig = pantyTriVerts[k];
    if (pantyUsedMap[orig] === -1) {
      pantyUsedMap[orig] = pantySrcList.length;
      pantySrcList.push(orig);
    }
    pantyIndices.push(pantyUsedMap[orig]);
  }

  const PANTY_OFFSET = 0.0014;
  const PANTY_RIM_EXTRA = 0.0006;
  const pNV = pantySrcList.length;
  const pantyNormPos = new Float32Array(pNV * 3);
  const pantyPosNorm = new Float32Array(pNV * 3);
  const pantyPosMaskBind = new Float32Array(pNV * 3);
  const pantyNormNorm = new Float32Array(pNV * 3);
  const pantyMaskNorm = new Float32Array(pNV * 3);
  const pantyRestPos = new Float32Array(pNV * 3);
  const pantyPartMask = new Float32Array(pNV * 2);
  const pantyDqsWeight = new Float32Array(pNV);
  const pantySkinIdx = new Uint16Array(pNV * 4);
  const pantySkinWgt = new Float32Array(pNV * 4);

  for (let j = 0; j < pNV; j++) {
    const src = pantySrcList[j];
    const s2 = src * 2, s3 = src * 3, s4 = src * 4;
    const j2 = j * 2, j3 = j * 3, j4 = j * 4;

    const ry = restPosAttr[s3 + 1];
    const ny = posNorm[s3 + 1];
    const waistRimNorm = Math.exp(-Math.pow((ny - 0.818) / 0.014, 2));
    const waistRimRest = Math.exp(-Math.pow((ry - 0.818) / 0.014, 2));
    const offN = PANTY_OFFSET + PANTY_RIM_EXTRA * waistRimNorm;
    const offM = PANTY_OFFSET + PANTY_RIM_EXTRA * waistRimRest;

    pantyNormPos[j3] = posNorm[s3];
    pantyNormPos[j3 + 1] = posNorm[s3 + 1];
    pantyNormPos[j3 + 2] = posNorm[s3 + 2];

    pantyPosNorm[j3] = posNorm[s3] + normNormals[s3] * offN;
    pantyPosNorm[j3 + 1] = posNorm[s3 + 1] + normNormals[s3 + 1] * offN;
    pantyPosNorm[j3 + 2] = posNorm[s3 + 2] + normNormals[s3 + 2] * offN;

    pantyPosMaskBind[j3] = posMaskBind[s3] + maskNormals[s3] * offM;
    pantyPosMaskBind[j3 + 1] = posMaskBind[s3 + 1] + maskNormals[s3 + 1] * offM;
    pantyPosMaskBind[j3 + 2] = posMaskBind[s3 + 2] + maskNormals[s3 + 2] * offM;

    pantyNormNorm[j3] = normNormals[s3];
    pantyNormNorm[j3 + 1] = normNormals[s3 + 1];
    pantyNormNorm[j3 + 2] = normNormals[s3 + 2];

    pantyMaskNorm[j3] = maskNormals[s3];
    pantyMaskNorm[j3 + 1] = maskNormals[s3 + 1];
    pantyMaskNorm[j3 + 2] = maskNormals[s3 + 2];

    pantyRestPos[j3] = restPosAttr[s3];
    pantyRestPos[j3 + 1] = restPosAttr[s3 + 1];
    pantyRestPos[j3 + 2] = restPosAttr[s3 + 2];

    pantyPartMask[j2] = partMask[s2];
    pantyPartMask[j2 + 1] = partMask[s2 + 1];
    pantyDqsWeight[j] = dqsWeights[src];

    pantySkinIdx[j4] = skinIndices[s4]; pantySkinIdx[j4 + 1] = skinIndices[s4 + 1];
    pantySkinIdx[j4 + 2] = skinIndices[s4 + 2]; pantySkinIdx[j4 + 3] = skinIndices[s4 + 3];
    pantySkinWgt[j4] = skinWeights[s4]; pantySkinWgt[j4 + 1] = skinWeights[s4 + 1];
    pantySkinWgt[j4 + 2] = skinWeights[s4 + 2]; pantySkinWgt[j4 + 3] = skinWeights[s4 + 3];
  }

  const pantiesOverlayGeo = new THREE.BufferGeometry();
  pantiesOverlayGeo.setAttribute('position', new THREE.BufferAttribute(pantyPosNorm, 3));
  pantiesOverlayGeo.setAttribute('normal', new THREE.BufferAttribute(pantyNormNorm, 3));
  pantiesOverlayGeo.setAttribute('aNormPos', new THREE.BufferAttribute(pantyNormPos, 3));
  pantiesOverlayGeo.setAttribute('aRestPos', new THREE.BufferAttribute(pantyRestPos, 3));
  pantiesOverlayGeo.setAttribute('aPartMask', new THREE.BufferAttribute(pantyPartMask, 2));
  pantiesOverlayGeo.setAttribute('aDqsWeight', new THREE.BufferAttribute(pantyDqsWeight, 1));
  pantiesOverlayGeo.setAttribute('skinIndex', new THREE.BufferAttribute(pantySkinIdx, 4));
  pantiesOverlayGeo.setAttribute('skinWeight', new THREE.BufferAttribute(pantySkinWgt, 4));
  pantiesOverlayGeo.morphAttributes.position = [new THREE.BufferAttribute(pantyPosMaskBind, 3)];
  pantiesOverlayGeo.morphAttributes.normal = [new THREE.BufferAttribute(pantyMaskNorm, 3)];
  pantiesOverlayGeo.setIndex(pantyIndices);
  pantiesOverlayGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.78, 0), 1.2);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(posNorm, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normNormals, 3));
  geom.setAttribute('aRestPos', new THREE.BufferAttribute(restPosAttr, 3));
  geom.setAttribute('aPartMask', new THREE.BufferAttribute(partMask, 2));
  geom.setAttribute('aAnkleH', new THREE.BufferAttribute(ankleHAttr, 2));
  geom.setAttribute('aWristH', new THREE.BufferAttribute(wristHAttr, 2));
  geom.setAttribute('aNeckSeamH', new THREE.BufferAttribute(neckSeamHAttr, 2));
  geom.setAttribute('aDqsWeight', new THREE.BufferAttribute(dqsWeights, 1));
  geom.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geom.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geom.morphAttributes.position = [new THREE.BufferAttribute(posMaskBind, 3)];
  geom.morphAttributes.normal = [new THREE.BufferAttribute(maskNormals, 3)];
  // ตัดสามเหลี่ยมตอคอส่วนบนที่ลอยอยู่เหนือเส้นรอยต่อคอ (y > 1.3205) ออกจาก bodyGeo โดยคงสามเหลี่ยมที่คร่อมระนาบ 1.318 ไว้ครบ 100%
  // เพื่อป้องกันตอคอซ้อนทอดเงาใส่ลำคอของ headMesh ใน Shadow Map และให้คอเชื่อมต่อเป็นเนื้อเดียวกันสนิท
  const trimmedBodyIndices = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    if (posNorm[a * 3 + 1] > 1.3205 && posNorm[b * 3 + 1] > 1.3205 && posNorm[c * 3 + 1] > 1.3205) continue;
    trimmedBodyIndices.push(a, b, c);
  }
  geom.setIndex(trimmedBodyIndices);
  geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 2.5);

  const built = {
    geom,
    nippleGeo,
    pastiesGeo,
    pantiesOverlayGeo,
    pubicHairShellGeo,
    stockingOverlayGeo,
    areolaNormCenter,
    areolaMaskRestCenter,
    normAnkleY: akY0,
    maskAnkleY: akY1,
    normAnkleProfile,
    maskAnkleProfile,
    normWristProfile,
    maskWristProfile
  };
  cachedBodyData[def.id] = built;
  return built;
}

// ======================================================
// 5. Procedural Skin + Bodysuit Shader & Layered Sheer Stocking / Nipple / Pubic Hair Materials
// ======================================================
export const SUIT_NECKLINE_GLSL = `
  // ขอบบนชุดวันพีซและบอดี้สูทเกาะอก (ยกตาม bustY ใหม่ +0.008 ในร่างปกติ เพื่อให้ขอบผ้าคลุมยอดอกและโอบเนินอกพอดี)
  float sweetNorm = exp(-pow((dF - 0.068) / 0.058, 2.0)) * 0.011
                  - exp(-pow(dF / 0.044, 2.0)) * 0.008;
  float yTopNorm = 1.162 + sweetNorm - 0.042 * pow(dF * 2.0, 2.0);

  // ขอบบนชุดบอดี้สูทลายเสือเกาะอกรับทรงหน้าอกนางแบบร่างหน้ากาก (ยกตาม bustY ใหม่ +0.016)
  float plunge = exp(-pow(dF / 0.034, 1.75)) * 0.074;
  float cupLift = exp(-pow((dF - 0.076) / 0.062, 2.0)) * 0.034;
  float sideBackT = smoothstep(0.108, 0.50, dF);
  float backDrop = pow(sideBackT, 1.12) * 0.120;
  float yTopMask = 1.128 + cupLift - plunge - backDrop;
  float yTop = mix(yTopNorm, yTopMask, uSuitMorph);

  // ขอบล่างชุด Leotard แบบสมการเดียวต่อเนื่องระดับ C2/C∞ ตลอด 360° รอบสะโพก (Cosine + Smooth Hyperbolic-Polynomial ไร้ if / clamp / fractional pow)
  float xSuit2 = vSuitPos.x * vSuitPos.x;
  float dzHipSuit = vSuitPos.z + 0.012;
  float cosHipSuit = dzHipSuit * inversesqrt(xSuit2 + dzHipSuit * dzHipSuit + 0.0025);

  // ร่างปกติ (uSuitMorph = 0): วันพีซเว้าโค้งมนต่อเนื่องเส้นเดียวจากกึ่งกลางเป้า -> ขอบสะโพกข้าง -> กึ่งกลางแก้มก้นหลัง
  float sHipNorm = sqrt(xSuit2 + 0.000900) - 0.030;
  float yBotNorm = 0.644 + (0.94 * sHipNorm + 1.18 * xSuit2) * (1.0 + 0.09 * cosHipSuit);

  // ร่างหน้ากาก (uSuitMorph = 1): High-Cut V-Leotard เว้าสูงตัว V คมสวยพุ่งเฉียงขึ้นเหนือข้างสะโพกและโค้งลงรับแก้มก้นเป็นเส้นโค้ง C2 เส้นเดียวไร้รอยหัก
  float sHipMask = sqrt(xSuit2 + 0.000676) - 0.026;
  float yBotMask = 0.648 + (1.22 * sHipMask + 0.88 * xSuit2) * (1.0 + 0.08 * cosHipSuit);

  float yBot = mix(yBotNorm, yBotMask, uSuitMorph);

  // กรองขอบเขตขาด้านล่างและคำนวณ suitBaseMask ร่วมกันจากจุดเดียวด้วย Sub-pixel AA คมเนียน ซิงก์ 100% ระหว่างผิวกายและถุงน่อง
  float isBelowLeotard = smoothstep(yBot + 0.004, yBot - 0.004, vSuitPos.y);
  float legOnlyExcl = 1.0 - isBelowLeotard * smoothstep(0.40, 0.75, vPartMask.y);
  float torsoAllow = armNeckExcl * legOnlyExcl;
  float aaTop = clamp(fwidth(vSuitPos.y - yTop) * 0.85, 0.0008, 0.0028);
  float aaBot = clamp(fwidth(vSuitPos.y - yBot) * 0.85, 0.0008, 0.0028);
  float inTop = smoothstep(yTop + aaTop, yTop - aaTop, vSuitPos.y);
  float inBot = smoothstep(yBot - aaBot, yBot + aaBot, vSuitPos.y);
  float suitBaseMask = inTop * inBot * torsoAllow * uSuitOn;
`;

export const LATEX_PANTIES_MASK_GLSL = `
  // กางเกงในลาเท็กซ์รัดแน่น (Second-Skin Vacuum-Molded Latex Panties — ซิงก์ 100% ระหว่างผิวกายและถุงน่อง)
  float x2LP = vSuitPos.x * vSuitPos.x;
  float dzLP = vSuitPos.z + 0.012;
  float cosLP = dzLP * inversesqrt(x2LP + dzLP * dzLP + 0.0025);
  float frontWLP = smoothstep(-0.15, 0.45, cosLP);
  float sideWLP = max(0.0, 1.0 - cosLP * cosLP);
  float yLatexWaist = 0.818 - 0.018 * frontWLP * exp(-x2LP / 0.012) + 0.018 * sideWLP;
  float sLegLP = sqrt(x2LP + 0.000784) - 0.028;
  float frontLegYLP = 0.642 + 0.98 * sLegLP + 1.18 * x2LP;
  float backLegYLP = 0.642 + 0.74 * sLegLP + 0.98 * x2LP;
  float yLatexLeg = mix(backLegYLP, frontLegYLP, smoothstep(-0.35, 0.35, cosLP));
  float isBelowLP = smoothstep(yLatexLeg + 0.004, yLatexLeg - 0.004, vSuitPos.y);
  float legExclLP = 1.0 - isBelowLP * smoothstep(0.40, 0.75, vPartMask.y);
  float aaLatexWaist = clamp(fwidth(vSuitPos.y - yLatexWaist) * 0.85, 0.0008, 0.0028);
  float aaLatexLeg = clamp(fwidth(vSuitPos.y - yLatexLeg) * 0.85, 0.0008, 0.0028);
  float inLatexWaist = smoothstep(yLatexWaist + aaLatexWaist, yLatexWaist - aaLatexWaist, vSuitPos.y);
  float inLatexLeg = smoothstep(yLatexLeg - aaLatexLeg, yLatexLeg + aaLatexLeg, vSuitPos.y);
  float latexPantiesRaw = inLatexWaist * inLatexLeg * armNeckExcl * legExclLP;
`;

// Hybrid Dual-Quaternion + Linear Blend Skinning (mix 0.78):
// ป้องกันข้อศอกและไหล่พับแบนเหมือนกระดาษ (LBS collapse) พร้อมคุมปริมาตรไม่ให้เนื้อข้อพับปูดล้น (anti-bulge)
const HYBRID_DQS_COMMON_GLSL = `
  #ifdef USE_SKINNING
    vec4 dqsR, dqsD;
    vec4 dqsMat3ToQuat(mat3 m) {
      float m00 = m[0][0], m10 = m[0][1], m20 = m[0][2];
      float m01 = m[1][0], m11 = m[1][1], m21 = m[1][2];
      float m02 = m[2][0], m12 = m[2][1], m22 = m[2][2];
      float tr = m00 + m11 + m22;
      vec4 q;
      if (tr > 0.0) {
        float s = 2.0 * sqrt(max(1e-8, tr + 1.0));
        q = vec4((m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s);
      } else if (m00 > m11 && m00 > m22) {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m00 - m11 - m22));
        q = vec4(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s);
      } else if (m11 > m22) {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m11 - m00 - m22));
        q = vec4((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s);
      } else {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m22 - m00 - m11));
        q = vec4((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s);
      }
      return normalize(q);
    }
    vec4 dqsQuatMul(vec4 a, vec4 b) {
      return vec4(
        a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz),
        a.w * b.w - dot(a.xyz, b.xyz)
      );
    }
    void dqsFromMat4(mat4 m, out vec4 qr, out vec4 qd) {
      qr = dqsMat3ToQuat(mat3(m));
      vec3 t = m[3].xyz;
      qd = 0.5 * dqsQuatMul(vec4(t, 0.0), qr);
    }
    void dqsBlend4(mat4 m0, mat4 m1, mat4 m2, mat4 m3, vec4 w, out vec4 bR, out vec4 bD) {
      vec4 r0, d0, r1, d1, r2, d2, r3, d3;
      dqsFromMat4(m0, r0, d0);
      dqsFromMat4(m1, r1, d1);
      dqsFromMat4(m2, r2, d2);
      dqsFromMat4(m3, r3, d3);
      if (dot(r1, r0) < 0.0) { r1 = -r1; d1 = -d1; }
      if (dot(r2, r0) < 0.0) { r2 = -r2; d2 = -d2; }
      if (dot(r3, r0) < 0.0) { r3 = -r3; d3 = -d3; }
      bR = r0 * w.x + r1 * w.y + r2 * w.z + r3 * w.w;
      bD = d0 * w.x + d1 * w.y + d2 * w.z + d3 * w.w;
      float invL = inversesqrt(max(dot(bR, bR), 1e-8));
      bR *= invL;
      bD = (bD - bR * dot(bR, bD)) * invL;
    }
  #endif
`;

const HYBRID_DQS_NORMAL_GLSL = `
  #ifdef USE_SKINNING
    float dqsW = clamp(aDqsWeight, 0.0, 1.0);
    dqsBlend4(boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight, dqsR, dqsD);
    mat4 skinMatrix = mat4(0.0);
    skinMatrix += skinWeight.x * boneMatX;
    skinMatrix += skinWeight.y * boneMatY;
    skinMatrix += skinWeight.z * boneMatZ;
    skinMatrix += skinWeight.w * boneMatW;
    skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
    vec3 nrmLBS = normalize(vec4(skinMatrix * vec4(objectNormal, 0.0)).xyz);
    vec3 nBind = normalize(mat3(bindMatrix) * objectNormal);
    vec3 nRotDQS = nBind + 2.0 * cross(dqsR.xyz, cross(dqsR.xyz, nBind) + dqsR.w * nBind);
    vec3 nrmDQS = normalize(mat3(bindMatrixInverse) * nRotDQS);
    objectNormal = normalize(mix(nrmLBS, nrmDQS, dqsW));
  #endif
`;

const HYBRID_DQS_VERTEX_GLSL = `
  #ifdef USE_SKINNING
    float dqsW_v = clamp(aDqsWeight, 0.0, 1.0);
    vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
    vec4 skinnedLBS = vec4(0.0);
    skinnedLBS += boneMatX * skinVertex * skinWeight.x;
    skinnedLBS += boneMatY * skinVertex * skinWeight.y;
    skinnedLBS += boneMatZ * skinVertex * skinWeight.z;
    skinnedLBS += boneMatW * skinVertex * skinWeight.w;
    vec3 pBind = skinVertex.xyz;
    vec3 pRotDQS = pBind + 2.0 * cross(dqsR.xyz, cross(dqsR.xyz, pBind) + dqsR.w * pBind);
    vec3 pTrnDQS = 2.0 * (dqsR.w * dqsD.xyz - dqsD.w * dqsR.xyz + cross(dqsR.xyz, dqsD.xyz));
    vec3 posHybrid = mix(skinnedLBS.xyz, pRotDQS + pTrnDQS, dqsW_v);
    transformed = (bindMatrixInverse * vec4(posHybrid, 1.0)).xyz;
    // Pose-Space Elbow Crease Support: พยุงเนื้อข้อพับศอกออกตามทิศทาง Bisector ด้านหน้าจริง (หมุน vec3(0,0,1) ด้วย dqsR)
    // อ้างอิงแกนท่อนแขนจริง (sElb, qElb) รอบจุดหมุน foreArm (0.2562, 1.0520, 0.000) ไม่ดันยุบเข้าด้านในเวลาพับ 80–120 องศา
    float sElb = (abs(position.x) - 0.2562) * 0.581035 + (1.0520 - position.y) * 0.813878;
    float qElb = (abs(position.x) - 0.2562) * 0.813878 - (1.0520 - position.y) * 0.581035;
    if (abs(sElb) < 0.068 && abs(qElb) < 0.048 && position.z > -0.006) {
      float elbCreaseMask = exp(-pow(sElb / 0.040, 2.0))
                          * exp(-pow(qElb / 0.036, 2.0))
                          * smoothstep(-0.004, 0.018, position.z);
      float jointPairW = clamp(4.0 * skinWeight.x * skinWeight.y, 0.0, 1.0);
      vec4 qB0 = dqsMat3ToQuat(mat3(boneMatX));
      vec4 qB1 = dqsMat3ToQuat(mat3(boneMatY));
      float flexAmt = smoothstep(0.04, 0.34, 1.0 - clamp(abs(dot(qB0, qB1)), 0.0, 1.0));
      vec3 antBindDir = vec3(0.0, 0.0, 1.0);
      vec3 antPoseDir = antBindDir + 2.0 * cross(dqsR.xyz, cross(dqsR.xyz, antBindDir) + dqsR.w * antBindDir);
      vec3 elbSupportDir = normalize(mat3(bindMatrixInverse) * antPoseDir);
      transformed += elbSupportDir * (0.0068 * elbCreaseMask * jointPairW * flexAmt);
    }
  #endif
`;

export function createSeamlessBodyMaterial(def, bodyData) {
  const leopardMap = createTileableLeopardTexture(def.suitBaseHex);
  const uniforms = {
    uLeopardMap: { value: leopardMap },
    uMicroGrainMap: { value: skinMicroTex.roughnessMap },
    uBackAcneMap: { value: backAcneTex },
    uLegHairMap: { value: feminineLegHairTex },
    uArmHairMap: { value: feminineArmHairTex },
    uUnderarmHairMap: { value: feminineUnderarmHairTex },
    uPubicBaseMap: { value: pubicHairTex.baseMap },
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uSuitMorph: { value: 0.0 },
    uSuitOn: { value: 1.0 },
    uCatsuitOn: { value: 0.0 },
    uLatexTopOn: { value: 0.0 },
    uLatexPantiesOn: { value: 0.0 },
    uPantiesOn: { value: 0.0 },
    uAnkleCutY: { value: bodyData.normAnkleY + 0.012 },
    uAreolaNorm: { value: bodyData.areolaNormCenter.clone() },
    uAreolaMask: { value: bodyData.areolaMaskRestCenter.clone() },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        attribute vec2 aAnkleH;
        attribute vec2 aWristH;
        attribute vec2 aNeckSeamH;
        attribute float aDqsWeight;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec3 vNormPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec2 vWristH;
        varying vec2 vNeckSeamH;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRestPos = aRestPos;
        vNormPos = position;
        vSuitPos = mix(position, aRestPos, uSuitMorph);
        vPartMask = aPartMask;
        vAnkleH = aAnkleH;
        vWristH = aWristH;
        vNeckSeamH = aNeckSeamH;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uLeopardMap;
        uniform sampler2D uMicroGrainMap;
        uniform sampler2D uBackAcneMap;
        uniform sampler2D uLegHairMap;
        uniform sampler2D uArmHairMap;
        uniform sampler2D uUnderarmHairMap;
        uniform sampler2D uPubicBaseMap;
        uniform vec3 uSkinColor;
        uniform float uSuitMorph;
        uniform float uSuitOn;
        uniform float uCatsuitOn;
        uniform float uLatexTopOn;
        uniform float uLatexPantiesOn;
        uniform float uPantiesOn;
        uniform float uAnkleCutY;
        uniform vec3 uAreolaNorm;
        uniform vec3 uAreolaMask;
        uniform vec3 uKeyDirWorld;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec3 vNormPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec2 vWristH;
        varying vec2 vNeckSeamH;
        float vSssSkinFactor;
        float vSuitFlag;
        float vCatsuitFlag;
        float vLatexFlag;
        float vCatsuitZip;
        float vCatsuitTrim;
        float vExtraSkinRough;
        float vBackAcneRelief;
        float vUnderRidge;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // ตัดปลายขาเมช SDF ณ ระดับจุดหมุนข้อเท้า (-2 มม.), ปลายแขน ณ ระดับข้อมือ (-2 มม.) และท่อคอส่วนบนด้วย aNeckSeamH (> 0.0014) สอดแนบในท่อคอไร้ช่องว่าง 0.00 มม. ทั้ง 2 ร่าง
        float ankleH = mix(vAnkleH.x, vAnkleH.y, uSuitMorph);
        if (ankleH < -0.002) discard;
        float wristH = mix(vWristH.x, vWristH.y, uSuitMorph);
        if (wristH < -0.002) discard;
        if (mix(vNeckSeamH.x, vNeckSeamH.y, uSuitMorph) > 0.0014) discard;

        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        vec2 grainUV1 = vRestPos.xy * 13.5;
        vec2 grainUV2 = vRestPos.zy * 13.5;
        float microGrain = 0.5 * (texture2D(uMicroGrainMap, grainUV1).r + texture2D(uMicroGrainMap, grainUV2).r) - 0.92;
        float neckGrainFade = 1.0 - smoothstep(1.288, 1.317, vNormPos.y);
        float grainMaskFade = (1.0 - 0.90 * uSuitMorph) * neckGrainFade;
        vec3 baseCol = uSkinColor * (1.0 + microGrain * 0.042 * grainMaskFade);
        vExtraSkinRough = 0.0;
        vBackAcneRelief = 0.0;
        vCatsuitFlag = 0.0;
        vLatexFlag = 0.0;
        vCatsuitZip = 0.0;
        vCatsuitTrim = 0.0;
        vUnderRidge = 0.0;

        ${SUIT_NECKLINE_GLSL}
        ${LATEX_PANTIES_MASK_GLSL}

        // หน้ากากชุด Full Catsuit รัดแนบทุกสัดส่วนเหมือนผิวชั้นที่สอง (คอเต่าจบคมที่กลางลำคอ vNormPos.y = 1.304 ไม่ล้นขึ้นคางหรือหน้ากาก)
        float yCollar = 1.304;
        float aaCollar = max(fwidth(vNormPos.y - yCollar), 0.0018);
        float catMask = smoothstep(yCollar + aaCollar, yCollar - aaCollar, vNormPos.y) * uCatsuitOn;

        float suitMask = suitBaseMask * (1.0 - uCatsuitOn);

        // เกาะอกลาเท็กซ์รัดแน่น (Second-Skin Vacuum-Molded Latex Bandeau/Sweetheart Top) — ซ้อนใต้ suit/catsuit ได้อิสระและแพลมส่วนที่พ้นขอบชุดลายเสือ
        float latexCupLift = exp(-pow((dF - mix(0.072, 0.080, uSuitMorph)) / 0.056, 2.0)) * mix(0.018, 0.028, uSuitMorph);
        float latexCenterDip = exp(-pow(dF / 0.038, 2.0)) * mix(0.016, 0.028, uSuitMorph);
        float latexBackDrop = smoothstep(0.14, 0.55, dF) * mix(0.042, 0.048, uSuitMorph);
        float yLatexTopHi = mix(1.168, 1.166, uSuitMorph) + latexCupLift - latexCenterDip - latexBackDrop;
        float latexUnderBust = -exp(-pow((dF - mix(0.075, 0.080, uSuitMorph)) / 0.065, 2.0)) * mix(0.010, 0.016, uSuitMorph);
        float yLatexTopLo = mix(1.032, 0.996, uSuitMorph) + latexUnderBust;
        float aaLatexTopHi = clamp(fwidth(vSuitPos.y - yLatexTopHi) * 0.85, 0.0008, 0.0028);
        float aaLatexTopLo = clamp(fwidth(vSuitPos.y - yLatexTopLo) * 0.85, 0.0008, 0.0028);
        float inLatexTopHi = smoothstep(yLatexTopHi + aaLatexTopHi, yLatexTopHi - aaLatexTopHi, vSuitPos.y);
        float inLatexTopLo = smoothstep(yLatexTopLo - aaLatexTopLo, yLatexTopLo + aaLatexTopLo, vSuitPos.y);
        float latexTopRaw = inLatexTopHi * inLatexTopLo * armNeckExcl;
        float latexAllow = (1.0 - catMask) * (1.0 - suitMask);
        float latexTopMask = latexTopRaw * uLatexTopOn * latexAllow;
        float latexPantiesMask = latexPantiesRaw * uLatexPantiesOn * latexAllow;
        float latexMask = clamp(max(latexTopMask, latexPantiesMask), 0.0, 1.0);

        // แนวขอบนูนของชั้นใน (Underlayer Ridge: เกาะอกลาเท็กซ์ / กกน. ใต้ชุดวันพีซหรือ Catsuit)
        float latexTopUnderEdge = exp(-pow(min(abs(vSuitPos.y - yLatexTopHi), abs(vSuitPos.y - yLatexTopLo)) / 0.0040, 2.0))
                                * armNeckExcl * uLatexTopOn;
        float pantyUnderEdge = exp(-pow(min(abs(vSuitPos.y - yLatexWaist), abs(vSuitPos.y - yLatexLeg)) / 0.0044, 2.0))
                             * armNeckExcl * legExclLP * max(uLatexPantiesOn, uPantiesOn);
        float underEdgeRaw = clamp(max(latexTopUnderEdge, pantyUnderEdge), 0.0, 1.0);

        float normalSkinTraitFade = 1.0 - smoothstep(0.0, 0.78, uSuitMorph);
        float nudeReveal = (1.0 - uSuitOn) * (1.0 - uCatsuitOn);

        // 1) รอยสิวและจุดแดง/น้ำตาลบนแผ่นหลังช่วงบนและกลางหลังเฉพาะร่างปกติ (ชัดเจนในมุมด้านหลัง และจางหายหมด 100% เมื่อแปลงร่างเป็นหน้ากากหรือสวมชุด)
        float backZone = smoothstep(-0.008, -0.038, vRestPos.z) * (1.0 - smoothstep(0.158, 0.180, abs(vRestPos.x)));
        float backFade = normalSkinTraitFade * backZone * (1.0 - suitMask) * (1.0 - catMask) * (1.0 - latexMask);
        if (backFade > 0.004 && vRestPos.y > 0.90 && vRestPos.y < 1.28) {
          vec2 backUV = vec2((vRestPos.x + 0.175) / 0.350, (vRestPos.y - 0.90) / 0.380);
          vec4 bScar = texture2D(uBackAcneMap, backUV);
          float bW = clamp(bScar.a * backFade * 1.28, 0.0, 0.92);
          vec3 scarTint = mix(uSkinColor * vec3(0.60, 0.36, 0.32), bScar.rgb, 0.58);
          baseCol = mix(baseCol, scarTint, bW);
          vExtraSkinRough += bW * 0.14;
          vBackAcneRelief = bW;
        }

        // 2A) ขนหน้าแข้งและขาอ่อนผู้หญิงเส้นละเอียดนุ่ม (ไล่ความหนาแน่นและเข้มจากหน้าแข้งค่อยๆ บางลงต่อเนื่องผ่านหัวเข่าขึ้นต้นขา เฟดหาย 100% ในร่างหน้ากาก)
        float shinCore = smoothstep(0.095, 0.155, vNormPos.y)
                       * (1.0 - smoothstep(0.385, 0.485, vNormPos.y));
        float thighFade = smoothstep(0.360, 0.440, vNormPos.y)
                        * (1.0 - smoothstep(0.490, 0.665, vNormPos.y)) * 0.34;
        float legHairBand = max(shinCore, thighFade)
                          * smoothstep(0.55, 0.85, vPartMask.y)
                          * normalSkinTraitFade * (1.0 - catMask);
        if (legHairBand > 0.004) {
          float legCenterX = vNormPos.x < 0.0 ? -0.095 : 0.095;
          float legAng = atan(vNormPos.x - legCenterX, vNormPos.z);
          vec2 legHairUV = vec2((legAng / 6.28318530718 + 0.5) * 3.2, vNormPos.y * 10.2);
          vec4 lHair = texture2D(uLegHairMap, legHairUV);
          float lhW = clamp(pow(max(lHair.a, 0.0001), 0.96) * legHairBand * 0.94, 0.0, 0.62);
          vec3 hairDark = mix(uSkinColor * vec3(0.32, 0.23, 0.20), vec3(0.11, 0.075, 0.068), 0.68);
          baseCol = mix(baseCol, hairDark, lhW);
          vExtraSkinRough += lhW * 0.10;
        }

        // 2B) ขนแขนอ่อนผู้หญิงเส้นเล็กนุ่มแนบผิวเฉพาะร่างปกติ พร้อมเกลี่ยขอบจางเนียนที่ข้อมือและข้อศอก (ไร้ขน 100% ในร่างหน้ากาก/Catsuit)
        float armAxN = abs(vNormPos.x);
        float armS = (armAxN - 0.133) * 0.5810 + (1.2245 - vNormPos.y) * 0.8139;
        float armQPerp = (armAxN - 0.133) * 0.8139 - (1.2245 - vNormPos.y) * 0.5810;
        float armHairZone = smoothstep(0.52, 0.80, vPartMask.x)
                          * smoothstep(0.155, 0.235, armS)
                          * (1.0 - smoothstep(0.355, 0.408, armS))
                          * normalSkinTraitFade * (1.0 - catMask);
        if (armHairZone > 0.004) {
          float armAng = atan(armQPerp, vNormPos.z);
          float dorsalForearmBias = 0.42 + 0.58 * smoothstep(-0.014, 0.014, -armQPerp * 0.65 - vNormPos.z * 0.75);
          vec2 armHairUV = vec2((armAng / 6.28318530718 + 0.5) * 2.8, armS * 11.0);
          vec4 aHair = texture2D(uArmHairMap, armHairUV);
          float ahW = clamp(pow(max(aHair.a, 0.0001), 0.96) * armHairZone * dorsalForearmBias * 0.88, 0.0, 0.54);
          vec3 armHairCol = mix(uSkinColor * vec3(0.35, 0.25, 0.21), vec3(0.125, 0.090, 0.078), 0.64);
          baseCol = mix(baseCol, armHairCol, ahW);
          vExtraSkinRough += ahW * 0.08;
        }

        // 2B-2) ขนรักแร้ผู้หญิงแบบกะทัดรัดตรงกึ่งกลางแอ่งรักแร้จริง (x≈0.142, y≈1.152, รัศมี Y = 0.014 ม. <= 0.019 ม. ไม่ลากลงข้างอกหรือขอบชุด)
        vec3 axRel = vec3((armAxN - 0.142) / 0.020, (vNormPos.y - 1.152) / 0.014, (vNormPos.z + 0.004) / 0.018);
        float axRad = length(axRel);
        float axZone = (1.0 - smoothstep(0.46, 1.0, axRad))
                     * smoothstep(1.141, 1.147, vNormPos.y)
                     * normalSkinTraitFade * (1.0 - suitMask) * (1.0 - catMask) * (1.0 - latexMask);
        if (axZone > 0.004) {
          vec2 axUV = clamp(vec2(axRel.z * 0.46 + 0.5, axRel.y * 0.46 + 0.5), 0.0, 1.0);
          vec4 axSample = texture2D(uUnderarmHairMap, axUV);
          float axW = clamp(pow(max(axSample.a, 0.0001), 0.94) * axZone * 1.05, 0.0, 0.66);
          vec3 axHairCol = mix(uSkinColor * vec3(0.30, 0.21, 0.19), vec3(0.11, 0.078, 0.070), 0.68);
          baseCol = mix(baseCol, axHairCol, axW);
          vExtraSkinRough += axW * 0.12;
        }

        // 2C) แรเงานุ่มนวล Ambient Occlusion ในร่องก้นแนวตั้งปิดสนิทตามจริงของมนุษย์ (ช่วยขับมิติความลึกโดยไร้รูโหว่)
        if (vRestPos.z < -0.014 && vRestPos.y > 0.620 && vRestPos.y < 0.800 && suitMask < 0.99 && catMask < 0.99 && latexMask < 0.99) {
          float rearVis = (1.0 - suitMask) * (1.0 - catMask) * (1.0 - latexMask) * smoothstep(-0.018, -0.056, vRestPos.z);
          float gCleftY = smoothstep(0.624, 0.666, vRestPos.y) * (1.0 - smoothstep(0.742, 0.786, vRestPos.y));
          float gCoreAO = exp(-pow(vRestPos.x / 0.0062, 2.0)) * gCleftY * rearVis;
          float gSoftAO = exp(-pow(vRestPos.x / 0.0135, 2.0)) * gCleftY * rearVis;

          float aoStrength = mix(0.34, 0.46, uSuitMorph);
          vec3 creviceWarmTint = uSkinColor * vec3(0.62, 0.44, 0.40);
          float totalGluteAO = clamp((gCoreAO * 0.74 + gSoftAO * 0.30) * aoStrength, 0.0, 0.56);
          baseCol = mix(baseCol, creviceWarmTint, totalGluteAO);
        }

        // 3) รายละเอียดเมื่อชุดบอดี้สูท/ชุดวันพีซถูกถอดออก (Zero Clipping 100%: ปิดสนิททันทีเมื่อใส่ชุด uSuitOn = 1 หรือ Catsuit)
        if (nudeReveal > 0.005) {
          // 3A. พื้นผิวลานนมแยกตามร่าง: ร่างปกติสีคล้ำอมน้ำตาล -> ร่างหน้ากากฐานอิ่มสมส่วนสีชมพูระเรื่อสุขภาพดี
          vec3 areolaC = mix(uAreolaNorm, uAreolaMask, uSuitMorph);
          vec3 symSuitP = vec3(abs(vSuitPos.x), vSuitPos.y, vSuitPos.z);
          float dAreola = length((symSuitP - areolaC) * vec3(1.0, 1.04, 0.72));
          float rAreola = mix(0.0172, 0.0196, uSuitMorph);
          if (dAreola < rAreola * 1.24 && vSuitPos.z > 0.05) {
            float edgeNoise = microGrain * 0.040;
            float aMask = (1.0 - smoothstep(rAreola * 0.58, rAreola * (1.08 + edgeNoise), dAreola)) * nudeReveal * (1.0 - latexTopMask);
            float centerRich = 1.0 - smoothstep(0.0, rAreola * 0.68, dAreola);
            vec3 normAreolaCol = uSkinColor * mix(vec3(0.54, 0.35, 0.29), vec3(0.45, 0.28, 0.23), centerRich);
            vec3 maskAreolaCol = mix(
              mix(uSkinColor, vec3(0.84, 0.39, 0.44), 0.78),
              mix(uSkinColor, vec3(0.76, 0.29, 0.36), 0.88),
              centerRich
            );
            vec3 targetAreola = mix(normAreolaCol, maskAreolaCol, uSuitMorph);
            baseCol = mix(baseCol, targetAreola, aMask * 0.92);
            vExtraSkinRough += aMask * 0.05;
          }

          // 3B. เฉดสีและเงาธรรมชาติของเนินหัวหน่าวและกลีบด้านนอก (ซิงก์ 100% กับสมการ C2 ชุดเดียวใน evalSDF ส่วน 7B)
          float labYMin = 0.668;
          float labYMax = mix(0.740, 0.758, uSuitMorph);
          float zLabiaFade0 = mix(0.062, 0.086, uSuitMorph);
          float zLabiaFade1 = mix(0.082, 0.108, uSuitMorph);
          if (vSuitPos.y > labYMin - 0.008 && vSuitPos.y < labYMax + 0.046 && vSuitPos.z > -0.020 && vSuitPos.z < zLabiaFade1 && abs(vSuitPos.x) < 0.064) {
            float cEnv = smoothstep(labYMin, labYMin + 0.018, vSuitPos.y)
              * (1.0 - smoothstep(labYMax - 0.026, labYMax + 0.002, vSuitPos.y))
              * smoothstep(-0.018, -0.002, vSuitPos.z)
              * (1.0 - smoothstep(zLabiaFade0, zLabiaFade1, vSuitPos.z))
              * nudeReveal * (1.0 - latexPantiesMask);

            float axLab = abs(vSuitPos.x);
            float tTear = clamp((vSuitPos.y - (labYMin + 0.010)) / (labYMax - labYMin - 0.024), 0.0, 1.0);
            float labCxCur = mix(0.0140, 0.0154, uSuitMorph) * mix(0.76, 1.05, sin(tTear * 2.35619));
            float wChafe = 0.032;
            float wOuter = mix(0.0108, 0.0124, uSuitMorph);
            float wCore = mix(0.0056, 0.0052, uSuitMorph);
            float ingCrestX = mix(0.033, 0.038, uSuitMorph);
            float chafeGlow = exp(-pow(axLab / wChafe, 2.0)) * cEnv * (1.0 - uSuitMorph);
            float outerPillowFlush = exp(-pow((axLab - labCxCur * 0.72) / wOuter, 2.0)) * cEnv;
            float innerSlit = exp(-pow(axLab / wCore, 2.0)) * cEnv;
            float ingFoldAO = exp(-pow((axLab - ingCrestX) / 0.0075, 2.0)) * cEnv;

            // เงานุ่มโค้งขอบเนินหัวหน่าวทรงหยดน้ำ/หัวใจคว่ำ (ซิงก์ตรง dMons)
            float monsCyCur = mix(0.746, 0.754, uSuitMorph);
            float monsRxCur = mix(0.046, 0.056, uSuitMorph);
            float monsRyCur = mix(0.048, 0.054, uSuitMorph);
            float monsRimR = length(vec2(axLab / monsRxCur, (vSuitPos.y - monsCyCur) / monsRyCur));
            float monsRimAO = exp(-pow((monsRimR - 0.96) / 0.18, 2.0))
                            * smoothstep(0.716, 0.742, vSuitPos.y)
                            * smoothstep(0.016, 0.045, vSuitPos.z)
                            * nudeReveal * (1.0 - latexPantiesMask);

            vec3 normChafeCol = uSkinColor * vec3(0.78, 0.59, 0.54);
            vec3 normOuterCol = uSkinColor * vec3(0.68, 0.48, 0.45);
            vec3 maskOuterCol = mix(uSkinColor, vec3(0.95, 0.73, 0.75), 0.48);
            vec3 normInnerCol = uSkinColor * vec3(0.42, 0.25, 0.24);
            vec3 maskInnerCol = mix(uSkinColor * vec3(0.76, 0.46, 0.51), vec3(0.78, 0.36, 0.45), 0.62);
            vec3 ingShadeCol = uSkinColor * vec3(0.80, 0.63, 0.59);

            baseCol = mix(baseCol, normChafeCol, chafeGlow * 0.36);
            baseCol = mix(baseCol, ingShadeCol, clamp(ingFoldAO * 0.16 + monsRimAO * 0.10, 0.0, 0.24));
            baseCol = mix(baseCol, mix(normOuterCol, maskOuterCol, uSuitMorph), outerPillowFlush * mix(0.58, 0.48, uSuitMorph));
            baseCol = mix(baseCol, mix(normInnerCol, maskInnerCol, uSuitMorph), innerSlit * mix(0.74, 0.78, uSuitMorph));
            vExtraSkinRough += (outerPillowFlush * 0.08 + chafeGlow * 0.05) * (1.0 - uSuitMorph);
          }

          if (vNormPos.y > 0.654 && vNormPos.y < 0.830) {
            // ขนลับผู้หญิงธรรมชาติฟุ้งนุ่มทรงสามเหลี่ยมคว่ำโค้งออร์แกนิก (กว้าง 168 มม. x สูง 164 มม.) เชื่อมกลืนลงสองข้างร่องรัก
            float pubFade = nudeReveal * normalSkinTraitFade * (1.0 - latexPantiesMask) * smoothstep(-0.016, 0.018, vNormPos.z);
            vec2 pubUV = vec2(vNormPos.x / 0.168 + 0.5, (vNormPos.y - 0.658) / 0.164);
            float pubEdgeFeather = smoothstep(0.02, 0.16, pubUV.x) * smoothstep(0.02, 0.16, 1.0 - pubUV.x)
                                 * smoothstep(0.01, 0.10, pubUV.y) * smoothstep(0.02, 0.16, 1.0 - pubUV.y);
            if (pubFade * pubEdgeFeather > 0.003) {
              vec4 pubSample = texture2D(uPubicBaseMap, clamp(pubUV, 0.0, 1.0));
              float innerSlitPart = 1.0 - 0.24 * exp(-pow(vNormPos.x / 0.0048, 2.0)) * (1.0 - smoothstep(0.716, 0.744, vNormPos.y));
              float pW = clamp(pubSample.a * 1.08, 0.0, 0.94) * pubFade * pubEdgeFeather * innerSlitPart;
              baseCol = mix(baseCol, pubSample.rgb, pW * 0.82);
              vExtraSkinRough += pW * 0.18;
            }
          }
        }

        // 4) ชุดว่ายน้ำวันพีซ/บอดี้สูทลายเสือเกาะอกเว้าสูง (Dual-Projection Seamless UV ไร้เส้นตัดกลางหลัง 100% ทั้ง 2 ร่าง)
        if (suitMask > 0.001) {
          float leoV = (vSuitPos.y - 0.68) * 1.85;
          vec2 leoUVFront = vec2(atan(vSuitPos.x, vSuitPos.z) / 6.28318530718 + 0.5, leoV);
          vec2 leoUVBack  = vec2(atan(-vSuitPos.x, -vSuitPos.z) / 6.28318530718 + 1.0, leoV);
          float backProjW = smoothstep(0.035, -0.035, vSuitPos.z);
          vec3 leoColFront = texture2D(uLeopardMap, leoUVFront).rgb;
          vec3 leoColBack  = texture2D(uLeopardMap, leoUVBack).rgb;
          vec3 leoCol = mix(leoColFront, leoColBack, backProjW) * mix(1.0, 1.05, uSuitMorph);

          float isOuterEdge = smoothstep(0.024, 0.048, abs(vSuitPos.x));
          float botEdgeDist = mix(1.0, abs(vSuitPos.y - yBot), isOuterEdge);
          float seamDist = min(abs(vSuitPos.y - yTop), botEdgeDist);
          float seamLine = (1.0 - smoothstep(0.0018, 0.0048, seamDist)) * suitMask;
          leoCol = mix(leoCol, vec3(0.05, 0.025, 0.012), seamLine * 0.78);
          // รอยขอบนูน + เงา AO 9% ของเกาะอกลาเท็กซ์หรือ กกน. ที่สวมซ้อนอยู่ใต้ชุดลายเสือ
          leoCol *= (1.0 - underEdgeRaw * 0.09);
          vUnderRidge = max(vUnderRidge, underEdgeRaw * suitMask * 0.45);
          baseCol = mix(baseCol, leoCol, suitMask);
        }

        // 5) ชุด Full Catsuit ขึ้นรูปรัดอวัยวะทุกสัดส่วนสีดำชาร์โคลซาตินหรู (Deep Charcoal-Obsidian Satin Second-Skin)
        if (catMask > 0.001) {
          vec3 catCol = vec3(0.024, 0.026, 0.032);

          // ผิวเดียวต่อเนื่องทั้งชุด: ไม่มีตะเข็บ ซิป ขอบคอเย็บ หรือลวดลายใดๆ (คอเต่าสูงถึงกลางลำคอ จบด้วยขอบเนียนเรียบ)
          vCatsuitTrim = 0.0;
          vCatsuitZip = 0.0;

          // เงาลึกตามร่องสรีระที่ชุดรัดแนบลงไป (ร่องอก, ร่องก้น, แนวร่องกลางขาหนีบ) เพื่อเน้นมิติขึ้นรูปเหมือนผิวชั้นที่สอง
          float catCrevice = 0.0;
          if (vRestPos.z < -0.014 && vRestPos.y > 0.630 && vRestPos.y < 0.795) {
            float gCY = smoothstep(0.636, 0.664, vRestPos.y) * (1.0 - smoothstep(0.742, 0.784, vRestPos.y));
            catCrevice = max(catCrevice, exp(-pow(vRestPos.x / 0.0068, 2.0)) * gCY * smoothstep(-0.018, -0.056, vRestPos.z) * 0.75);
          }
          float catLabYMin = mix(0.658, 0.662, uSuitMorph);
          float catLabYMax = mix(0.752, 0.766, uSuitMorph);
          float zCatFade1 = mix(0.096, 0.118, uSuitMorph);
          if (vSuitPos.y > catLabYMin - 0.004 && vSuitPos.y < catLabYMax + 0.006 && vSuitPos.z > -0.026 && vSuitPos.z < zCatFade1 && abs(vSuitPos.x) < 0.032) {
            float lEnv = smoothstep(catLabYMin, catLabYMin + 0.018, vSuitPos.y)
                       * (1.0 - smoothstep(catLabYMax - 0.026, catLabYMax + 0.002, vSuitPos.y))
                       * smoothstep(-0.022, -0.006, vSuitPos.z) * (1.0 - smoothstep(zCatFade1 - 0.022, zCatFade1, vSuitPos.z));
            catCrevice = max(catCrevice, exp(-pow(vSuitPos.x / 0.0046, 2.0)) * lEnv * 0.72);
          }
          if (vNormPos.y > 1.02 && vNormPos.y < 1.18 && vRestPos.z > 0.05 && abs(vRestPos.x) < 0.030) {
            float clY = smoothstep(1.025, 1.065, vNormPos.y) * (1.0 - smoothstep(1.135, 1.175, vNormPos.y));
            catCrevice = max(catCrevice, exp(-pow(vRestPos.x / 0.010, 2.0)) * clY * 0.58);
          }
          catCol *= (1.0 - catCrevice * 0.30);
          // Vacuum-Molded Underlayer Ridge (เงาขอบ 12% + สันนูนรับแสง Specular ของเกาะอก/กกน. ใต้ชุด Catsuit)
          catCol *= (1.0 - underEdgeRaw * 0.12);
          vUnderRidge = max(vUnderRidge, underEdgeRaw * catMask);

          baseCol = mix(baseCol, catCol, catMask);
          vCatsuitFlag = catMask;
        }

        // 5B) ชุดแยกชิ้น Second-Skin Vacuum-Molded Latex (เกาะอกลาเท็กซ์ + กางเกงในลาเท็กซ์สีดำออบซิเดียนเงาวาวรัดแน่น — รวมส่วนที่แพลมพ้นขอบชุดลายเสือ)
        if ((uLatexTopOn > 0.01 || uLatexPantiesOn > 0.01) && latexAllow > 0.01) {
          float skinGripAO = 0.0;
          float latexRim = 0.0;
          if (uLatexTopOn > 0.01) {
            float dTopEdge = max(vSuitPos.y - yLatexTopHi, yLatexTopLo - vSuitPos.y);
            float topRim = smoothstep(-0.0042, -0.0006, dTopEdge) * latexTopMask;
            float topGrip = smoothstep(0.0032, 0.0002, dTopEdge) * smoothstep(-0.0004, 0.0005, dTopEdge)
                          * armNeckExcl * uLatexTopOn * latexAllow;
            latexRim = max(latexRim, topRim);
            skinGripAO = max(skinGripAO, topGrip);
          }
          if (uLatexPantiesOn > 0.01) {
            float dPantEdge = max(vSuitPos.y - yLatexWaist, yLatexLeg - vSuitPos.y);
            float pantRim = smoothstep(-0.0042, -0.0006, dPantEdge) * latexPantiesMask;
            float pantGrip = smoothstep(0.0032, 0.0002, dPantEdge) * smoothstep(-0.0004, 0.0005, dPantEdge)
                           * armNeckExcl * legExclLP * uLatexPantiesOn * latexAllow;
            latexRim = max(latexRim, pantRim);
            skinGripAO = max(skinGripAO, pantGrip);
          }
          // เงาเนื้อรัดแน่นรอบขอบยางด้านนอก (ลดความสว่างผิว 13% ในระยะ 2-3 มม.)
          baseCol *= (1.0 - skinGripAO * (1.0 - latexMask) * 0.13);

          if (latexMask > 0.001) {
            vec3 latexCol = vec3(0.014, 0.016, 0.021);
            float latexCrevice = 0.0;
            if (vRestPos.z < -0.014 && vRestPos.y > 0.630 && vRestPos.y < 0.795) {
              float gCY = smoothstep(0.636, 0.664, vRestPos.y) * (1.0 - smoothstep(0.742, 0.784, vRestPos.y));
              latexCrevice = max(latexCrevice, exp(-pow(vRestPos.x / 0.0066, 2.0)) * gCY * smoothstep(-0.018, -0.056, vRestPos.z) * 0.80);
            }
            float lLabYMin = mix(0.658, 0.662, uSuitMorph);
            float lLabYMax = mix(0.752, 0.766, uSuitMorph);
            float zLFade1 = mix(0.096, 0.118, uSuitMorph);
            if (vSuitPos.y > lLabYMin - 0.004 && vSuitPos.y < lLabYMax + 0.006 && vSuitPos.z > -0.026 && vSuitPos.z < zLFade1 && abs(vSuitPos.x) < 0.032) {
              float lEnv = smoothstep(lLabYMin, lLabYMin + 0.018, vSuitPos.y)
                         * (1.0 - smoothstep(lLabYMax - 0.026, lLabYMax + 0.002, vSuitPos.y))
                         * smoothstep(-0.022, -0.006, vSuitPos.z) * (1.0 - smoothstep(zLFade1 - 0.022, zLFade1, vSuitPos.z));
              latexCrevice = max(latexCrevice, exp(-pow(vSuitPos.x / 0.0045, 2.0)) * lEnv * 0.78);
            }
            if (vNormPos.y > 1.02 && vNormPos.y < 1.18 && vRestPos.z > 0.05 && abs(vRestPos.x) < 0.030) {
              float clY = smoothstep(1.025, 1.065, vNormPos.y) * (1.0 - smoothstep(1.135, 1.175, vNormPos.y));
              latexCrevice = max(latexCrevice, exp(-pow(vRestPos.x / 0.0095, 2.0)) * clY * 0.64);
            }
            latexCol *= (1.0 - latexCrevice * 0.34);
            // ม้วนขอบยางตึงบางๆ (~4 มม.) เพิ่มมิติขอบชิ้นลาเท็กซ์
            latexCol = mix(latexCol, vec3(0.026, 0.030, 0.038), latexRim * 0.45);
            baseCol = mix(baseCol, latexCol, latexMask);
            vLatexFlag = latexMask;
          }
        }

        vSuitFlag = suitMask;
        vSssSkinFactor = (1.0 - suitMask) * (1.0 - catMask) * (1.0 - vLatexFlag);
        diffuseColor.rgb = baseCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float grainR = 0.5 * (texture2D(uMicroGrainMap, vRestPos.xy * 13.5).r + texture2D(uMicroGrainMap, vRestPos.zy * 13.5).r) - 0.92;
        float neckGrainRoughFade = 1.0 - smoothstep(1.288, 1.317, vNormPos.y);
        float grainRoughFade = (1.0 - 0.90 * uSuitMorph) * neckGrainRoughFade;
        float skinRough = clamp(mix(0.56, 0.52, uSuitMorph) + grainR * 0.34 * grainRoughFade + vExtraSkinRough, 0.48, 0.84);
        float suitRough = mix(0.46, 0.25, uSuitMorph);
        float baseRough = mix(skinRough, suitRough, vSuitFlag);
        float catRough = mix(0.240, 0.340, vCatsuitTrim);
        catRough = mix(catRough, 0.250, vCatsuitZip);
        float catOrSkinRough = mix(baseRough, catRough, vCatsuitFlag);
        roughnessFactor = mix(catOrSkinRough, 0.135, vLatexFlag);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float catMetal = mix(0.06, 0.50, vCatsuitZip) * (1.0 - vCatsuitTrim * 0.6);
        float baseMetal = mix(metalnessFactor, catMetal, vCatsuitFlag);
        metalnessFactor = mix(baseMetal, 0.08, vLatexFlag);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float suitCoat = 0.44 * uSuitMorph * vSuitFlag;
        float catCoat = 0.60 * (1.0 - vCatsuitTrim * 0.65) * vCatsuitFlag;
        material.clearcoat = max(max(suitCoat, catCoat), vLatexFlag);
        float baseCoatRough = mix(0.10, 0.22, vCatsuitFlag);
        material.clearcoatRoughness = mix(baseCoatRough, 0.055, vLatexFlag);
        #ifdef USE_SHEEN
        vec3 baseSheenCol = mix(material.sheenColor, vec3(0.26, 0.29, 0.36), vCatsuitFlag);
        material.sheenColor = mix(baseSheenCol, vec3(0.32, 0.36, 0.44), vLatexFlag);
        float baseSheenR = mix(material.sheenRoughness, 0.42, vCatsuitFlag);
        material.sheenRoughness = mix(baseSheenR, 0.26, vLatexFlag);
        #endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 bodyKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float bodyNdl = dot(normal, bodyKeyDir);
        float bodyWrap = clamp((bodyNdl + 0.44) / 1.44, 0.0, 1.0) - max(bodyNdl, 0.0);
        float bodyTerm = exp(-(bodyNdl + 0.06) * (bodyNdl + 0.06) * 10.5);
        vec3 bodyWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += bodyWarmTint * (0.34 * bodyWrap + 0.24 * bodyTerm) * vSssSkinFactor;

        // แสงสะท้อนซาตินดำชาร์โคลเนียนละเอียด + ขอบ Fresnel Contour Rim บนชุด Catsuit (ขับเส้นโค้งสรีระคมหรูไร้เงาพลาสติกแข็ง)
        if (vCatsuitFlag > 0.01) {
          vec3 catViewDir = normalize(vViewPosition);
          vec3 catHalfKey = normalize(bodyKeyDir + catViewDir);
          float catNdl = max(bodyNdl, 0.0);
          float catNh = max(dot(normal, catHalfKey), 0.0);
          float catSatinSpec = pow(catNh, 22.0) * catNdl;
          float catBroadSpec = pow(catNh, 8.0) * catNdl;
          vec3 catFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float catFillNh = max(dot(normal, normalize(catFillDir + catViewDir)), 0.0);
          float catFillSpec = pow(catFillNh, 14.0) * max(dot(normal, catFillDir), 0.0);
          float catRim = pow(1.0 - clamp(dot(normal, catViewDir), 0.0, 1.0), 2.40);
          vec3 catSatinTint = vec3(0.84, 0.88, 0.96);
          reflectedLight.directSpecular += (
            catSatinTint * (0.22 * catSatinSpec + 0.11 * catBroadSpec + 0.15 * catFillSpec)
            + vec3(0.76, 0.81, 0.90) * (0.26 * catRim * (0.35 + 0.65 * catNdl))
          ) * vCatsuitFlag * (1.0 - vCatsuitTrim * 0.72);
        }

        // สันขอบนูนรับแสง Specular ของชั้นใน (เกาะอกลาเท็กซ์ / กกน.) ที่รัดนูนขึ้นใต้ Catsuit หรือชุดวันพีซ
        if (vUnderRidge > 0.02) {
          vec3 urViewDir = normalize(vViewPosition);
          float urNdl = max(bodyNdl, 0.0);
          float urRim = 0.25 + 0.75 * urNdl;
          float urGrad = clamp(dFdy(vUnderRidge) * 18.0, -0.35, 0.35);
          reflectedLight.directSpecular += vec3(0.78, 0.82, 0.90) * (0.14 * vUnderRidge * urRim + max(0.0, urGrad) * 0.12 * vCatsuitFlag);
        }

        // Dual-Lobe Wet Latex Specular + Fresnel Contour Rim บนเกาะอกลาเท็กซ์และกางเกงในลาเท็กซ์
        if (vLatexFlag > 0.01) {
          vec3 lxViewDir = normalize(vViewPosition);
          vec3 lxHalfKey = normalize(bodyKeyDir + lxViewDir);
          float lxNdl = max(bodyNdl, 0.0);
          float lxNh = max(dot(normal, lxHalfKey), 0.0);
          float lxSharpSpec = pow(lxNh, 68.0) * lxNdl;
          float lxBroadSpec = pow(lxNh, 16.0) * lxNdl;
          vec3 lxFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float lxFillNh = max(dot(normal, normalize(lxFillDir + lxViewDir)), 0.0);
          float lxFillSpec = pow(lxFillNh, 28.0) * max(dot(normal, lxFillDir), 0.0);
          float lxNdv = clamp(dot(normal, lxViewDir), 0.0, 1.0);
          float lxRim = pow(1.0 - lxNdv, 2.5);
          vec3 lxSpecTint = vec3(0.92, 0.95, 1.00);
          reflectedLight.directSpecular += (
            lxSpecTint * (0.72 * lxSharpSpec + 0.22 * lxBroadSpec + 0.26 * lxFillSpec)
            + vec3(0.80, 0.86, 0.96) * (0.36 * lxRim * (0.40 + 0.60 * lxNdl))
          ) * vLatexFlag;
        }

        // เพิ่มมิติผิวนูนตื้นระดับไมโครบริเวณรอยสิวแผ่นหลังร่างปกติให้รับแสงเงาสมจริง
        if (vBackAcneRelief > 0.02) {
          float reliefGrad = clamp((dFdx(vBackAcneRelief) - dFdy(vBackAcneRelief)) * 2.2, -0.25, 0.25);
          reflectedLight.directDiffuse *= (1.0 + reliefGrad * 0.55 - vBackAcneRelief * 0.08);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'seamless-skin-bodysuit-v25';
  return { mat, uniforms };
}

// เลเยอร์ถุงน่องเต็มตัวถึงเอวแบบเงาวาว (Shiny Full Pantyhose to Waist + 3D Elastic Waistband + Control-Top, renderOrder = 2):
// รองรับทั้งร่างปกติ (Shiny Suntan/Caramel Sheer Pantyhose) และร่างหน้ากาก (Shiny Smoky Black Nylon Pantyhose) เต็มตัวถึงเอว y = 0.964
export function createSheerStockingOverlayMaterial(
  def,
  suitMorphUniform,
  suitOnUniform,
  ankleCutY = 0.0687,
  latexPantiesOnUniform = { value: 0.0 }
) {
  const uniforms = {
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uSuitMorph: suitMorphUniform,
    uSuitOn: suitOnUniform,
    uLatexPantiesOn: latexPantiesOnUniform,
    uAnkleCutY: { value: ankleCutY },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aNormPos;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        attribute vec2 aAnkleH;
        attribute float aDqsWeight;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec3 vHoseNormal;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vHoseNormal = normalize(transformedNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRestPos = aRestPos;
        vSuitPos = mix(aNormPos, aRestPos, uSuitMorph);
        vPartMask = aPartMask;
        vAnkleH = aAnkleH;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStockingColor;
        uniform float uSuitMorph;
        uniform float uSuitOn;
        uniform float uLatexPantiesOn;
        uniform float uAnkleCutY;
        uniform vec3 uKeyDirWorld;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec3 vHoseNormal;
        float vHoseGlow;
        float vBandMatte;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // ตัดปลายถุงน่องขาคมสะอาด ณ ระนาบตัดข้อเท้า (ankleH < -0.002) ชน Edge-to-Edge กับถุงน่องเท้าไร้ Double-Alpha 100%
        float ankleH = mix(vAnkleH.x, vAnkleH.y, uSuitMorph);
        if (ankleH < -0.002) discard;

        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        ${SUIT_NECKLINE_GLSL}
        ${LATEX_PANTIES_MASK_GLSL}

        // ขยายขอบตัดถุงน่องทับชุดลายเสือลงล่างอีก ~2.2 มม. กันเมชถุงน่องยื่นเหลื่อมขอบชุด/แก้มก้นในมุมเฉียง
        float yBotStocking = yBot - 0.0022;
        float inBotStocking = smoothstep(yBotStocking - aaBot, yBotStocking + aaBot, vSuitPos.y);
        float suitMask = max(suitBaseMask, inTop * inBotStocking * torsoAllow * uSuitOn);
        if (uSuitOn > 0.5 && suitMask > 0.06) discard;
        float latexPantiesCover = latexPantiesRaw * uLatexPantiesOn * (1.0 - suitMask);

        // ขอบเอวถุงน่องเต็มตัวถึงเอว (Full Pantyhose Elastic Waistband: y = 0.936..0.964) ทั้งสองร่าง
        float yWaistTop = 0.964;
        float yWaistBot = 0.936;
        float aaWaist = max(fwidth(vSuitPos.y - yWaistTop), 0.0018);
        float belowWaistTop = smoothstep(yWaistTop + aaWaist, yWaistTop - aaWaist, vSuitPos.y);
        float exposedHose = belowWaistTop * armNeckExcl * (1.0 - suitMask) * (1.0 - latexPantiesCover);
        if (exposedHose < (uSuitOn > 0.5 ? 0.01 : 0.004)) discard;

        vec3 hNorm = normalize(vHoseNormal);
        vec3 viewDirH = normalize(vViewPosition);
        float ndvH = clamp(dot(hNorm, viewDirH), 0.0, 1.0);
        float denierEdge = pow(1.0 - ndvH, 1.24);

        // แถบยางยืดขอบเอว (Woven Elastic Waistband) พร้อมลายทอละเอียดและตะเข็บขอบบน-ล่าง
        float waistBandZone = smoothstep(yWaistBot - 0.003, yWaistBot + 0.003, vSuitPos.y) * belowWaistTop;
        float waistTopTrim = exp(-pow((vSuitPos.y - (yWaistTop - 0.0038)) / 0.0020, 2.0));
        float waistBotTrim = exp(-pow((vSuitPos.y - (yWaistBot + 0.0038)) / 0.0020, 2.0));
        float waistRib = 0.5 + 0.5 * sin(ang * 60.0);
        float bandWeight = clamp(waistBandZone * (0.86 + 0.14 * waistRib) + (waistTopTrim + waistBotTrim) * 0.25, 0.0, 1.0);

        // ช่วงกางเกง Control-Top Panty Brief ด้านบนของถุงน่องเต็มตัว (y ~ 0.65..0.936 เฉียงโค้งรับต้นขาแบบ Monotonic)
        float legCreaseRise = ((sqrt(vSuitPos.x * vSuitPos.x + 0.00025) - 0.0158) / 0.185) * 0.050;
        float controlTopY = 0.654 + legCreaseRise;
        float controlTopZone = smoothstep(controlTopY - 0.012, controlTopY + 0.014, vSuitPos.y) * (1.0 - waistBandZone);

        // เนื้อถุงน่องเต็มตัว Shiny Sheer Nylon ทั้ง 2 ร่าง (สว่างเงาวาวและแยกจากผิวเปลือยชัดเจนทันที)
        float centerAlpha = mix(0.34, 0.48, uSuitMorph);
        float edgeAlpha = mix(0.72, 0.90, uSuitMorph);
        float hoseAlpha = mix(centerAlpha, edgeAlpha, denierEdge);
        hoseAlpha = clamp(hoseAlpha + controlTopZone * 0.15, 0.0, 0.92);
        hoseAlpha = clamp(mix(hoseAlpha, mix(0.88, 0.96, uSuitMorph), waistBandZone), 0.0, 0.96) * exposedHose;

        vec3 normSheerCol = mix(uStockingColor * vec3(0.95, 0.80, 0.68), uStockingColor * vec3(0.52, 0.40, 0.32), 0.62 * denierEdge);
        vec3 maskSheerCol = mix(vec3(0.22, 0.15, 0.14), vec3(0.05, 0.035, 0.042), 0.78 * denierEdge);
        vec3 finalHoseCol = mix(normSheerCol, maskSheerCol, uSuitMorph);
        finalHoseCol = mix(finalHoseCol, finalHoseCol * 0.80, controlTopZone * 0.45);

        vec3 normBandCol = uStockingColor * vec3(0.42, 0.31, 0.25) * (0.92 + 0.10 * waistRib);
        vec3 maskBandCol = vec3(0.045, 0.032, 0.038) * (0.90 + 0.16 * waistRib);
        vec3 bandCol = mix(normBandCol, maskBandCol, uSuitMorph);
        bandCol = mix(bandCol, bandCol * 0.66, clamp(waistTopTrim + waistBotTrim, 0.0, 1.0) * 0.55);
        finalHoseCol = mix(finalHoseCol, bandCol, waistBandZone);

        diffuseColor.rgb = finalHoseCol;
        diffuseColor.a = hoseAlpha;
        // คงความสว่างเงาเต็ม 100% (ไม่คูณ legAnkleFade ซ้ำ เพราะ alpha = 1-(1-a)^t เกลี่ยความทึบแบบคู่สมมาตรสมบูรณ์อยู่แล้ว)
        vHoseGlow = exposedHose * mix(0.92, 1.0, uSuitMorph);
        vBandMatte = bandWeight;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.145, 0.110, uSuitMorph), 0.44, vBandMatte);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.15, 0.22, uSuitMorph) * (1.0 - vBandMatte);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = mix(0.90, 1.0, uSuitMorph) * vHoseGlow * (1.0 - vBandMatte * 0.65);
        material.clearcoatRoughness = mix(0.075, 0.050, uSuitMorph);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        if (vHoseGlow > 0.01) {
          vec3 hKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
          vec3 vDirN = normalize(vViewPosition);
          vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 fiberT = normalize(upView - normal * dot(upView, normal) + vec3(0.0, 0.0001, 0.0));
          vec3 fiberB = normalize(cross(normal, fiberT));

          vec3 hKey = normalize(hKeyDir + vDirN);
          float ndlKey = max(dot(normal, hKeyDir), 0.0);
          float nhKey = max(dot(normal, hKey), 0.001);
          float thKey = dot(fiberT, hKey);
          float bhKey = dot(fiberB, hKey);
          float satinKey = exp(-((thKey * thKey) / 0.170 + (bhKey * bhKey) / 0.0085) / max(nhKey * nhKey, 0.045)) * ndlKey;
          float metalKey = exp(-((thKey * thKey) / 0.075 + (bhKey * bhKey) / 0.0020) / max(nhKey * nhKey, 0.045)) * ndlKey;

          vec3 fillDirV = normalize(vec3(-0.38, 0.34, 0.86));
          vec3 hFill = normalize(fillDirV + vDirN);
          float ndlFill = max(dot(normal, fillDirV), 0.0);
          float nhFill = max(dot(normal, hFill), 0.001);
          float thFill = dot(fiberT, hFill);
          float bhFill = dot(fiberB, hFill);
          float satinFill = exp(-((thFill * thFill) / 0.185 + (bhFill * bhFill) / 0.0100) / max(nhFill * nhFill, 0.045)) * ndlFill;

          // แสงสะท้อนเงาวาว Shiny Full Pantyhose (Anisotropic Specular + Fresnel Glossy Sheen) ชัดเจนทั้งสองร่าง
          float fresnelSheen = pow(1.0 - clamp(dot(normal, vDirN), 0.0, 1.0), 2.0) * (0.42 + 0.58 * ndlKey);
          vec3 satinTint = mix(vec3(1.00, 0.90, 0.80), vec3(0.95, 0.86, 0.82), uSuitMorph);
          vec3 metallicTint = vec3(1.00, 0.97, 0.94);
          reflectedLight.directSpecular += (
            satinTint * (0.70 * satinKey + 0.42 * satinFill + 0.38 * fresnelSheen)
            + metallicTint * (0.76 * metalKey)
          ) * vHoseGlow * (1.0 - vBandMatte * 0.78);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'shiny-full-pantyhose-v13';
  return mat;
}

// วัสดุถุงน่อง Shiny Full Pantyhose ส่วนเท้าและนิ้วเท้าทั้ง 5 (Complementary Cross-Fade ต่อเนื่องจากถุงน่องขาไร้เส้นช่องว่างและไร้แถบซ้อนทับ 100%)
export function createFootStockingMaterial(def, suitMorphUniform, usePolygonOffset = true) {
  const uniforms = {
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uSuitMorph: suitMorphUniform,
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: usePolygonOffset,
    polygonOffsetFactor: usePolygonOffset ? -1 : 0,
    polygonOffsetUnits: usePolygonOffset ? -2 : 0
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aReinforce;
        attribute float aFootCutY;
        varying float vReinforce;
        varying float vFootStockLocalY;
        varying vec3 vFootHoseNormal;`
      )
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vFootHoseNormal = normalize(transformedNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vReinforce = aReinforce;
        vFootStockLocalY = aFootCutY;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStockingColor;
        uniform float uSuitMorph;
        uniform vec3 uKeyDirWorld;
        varying float vReinforce;
        varying float vFootStockLocalY;
        varying vec3 vFootHoseNormal;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // ตัดขอบบนถุงน่องเท้าคมสะอาด ณ vFootStockLocalY > -0.0020 ชน Edge-to-Edge กับถุงน่องขา (ankleH < -0.002) ไร้การทับซ้อน Double-Alpha 100%
        if (vFootStockLocalY > -0.0020) discard;

        vec3 fNorm = normalize(vFootHoseNormal);
        vec3 fView = normalize(vViewPosition);
        float ndvF = clamp(dot(fNorm, fView), 0.0, 1.0);
        float denierF = pow(max(0.001, 1.0 - ndvF), 1.24);

        float centerA = mix(0.34, 0.48, uSuitMorph);
        float edgeA = mix(0.72, 0.90, uSuitMorph);
        float reinfBoost = vReinforce * mix(0.14, 0.18, uSuitMorph);
        float alphaF = clamp(mix(centerA, edgeA, denierF) + reinfBoost, 0.0, 0.94);

        vec3 normCol = mix(uStockingColor * vec3(0.95, 0.80, 0.68), uStockingColor * vec3(0.52, 0.40, 0.32), 0.62 * denierF);
        vec3 maskCol = mix(vec3(0.22, 0.15, 0.14), vec3(0.05, 0.035, 0.042), 0.78 * denierF);
        vec3 finalCol = mix(normCol, maskCol, uSuitMorph);
        // เพิ่มโทนทึบอ่อนๆ ช่วงปลายนิ้วเท้าและส้นเท้า (Reinforced Toe & Heel Denier)
        finalCol = mix(finalCol, finalCol * 0.78, vReinforce * 0.40);

        diffuseColor.rgb = finalCol;
        diffuseColor.a = alphaF;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.145, 0.110, uSuitMorph), 0.34, vReinforce * 0.45);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.15, 0.22, uSuitMorph) * (1.0 - vReinforce * 0.35);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = mix(0.90, 1.0, uSuitMorph);
        material.clearcoatRoughness = mix(0.075, 0.050, uSuitMorph);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 fkDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        vec3 fvDir = normalize(vViewPosition);
        vec3 fUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 fFibT = normalize(fUp - normal * dot(fUp, normal) + vec3(0.0, 0.0001, 0.0));
        vec3 fFibB = normalize(cross(normal, fFibT));
        vec3 fkHalf = normalize(fkDir + fvDir);
        float fNdl = max(dot(normal, fkDir), 0.0);
        float fNh = max(dot(normal, fkHalf), 0.001);
        float fTh = dot(fFibT, fkHalf), fBh = dot(fFibB, fkHalf);
        float fSatin = exp(-((fTh * fTh) / 0.170 + (fBh * fBh) / 0.0085) / max(fNh * fNh, 0.045)) * fNdl;
        float fMetal = exp(-((fTh * fTh) / 0.075 + (fBh * fBh) / 0.0020) / max(fNh * fNh, 0.045)) * fNdl;
        vec3 fFillDir = normalize(vec3(-0.38, 0.34, 0.86));
        vec3 fHFill = normalize(fFillDir + fvDir);
        float fNdlFill = max(dot(normal, fFillDir), 0.0);
        float fNhFill = max(dot(normal, fHFill), 0.001);
        float fThFill = dot(fFibT, fHFill), fBhFill = dot(fFibB, fHFill);
        float fSatinFill = exp(-((fThFill * fThFill) / 0.185 + (fBhFill * fBhFill) / 0.0100) / max(fNhFill * fNhFill, 0.045)) * fNdlFill;
        float fFresnel = pow(max(0.001, 1.0 - clamp(dot(normal, fvDir), 0.0, 1.0)), 2.0) * (0.42 + 0.58 * fNdl);
        vec3 fTint = mix(vec3(1.00, 0.90, 0.80), vec3(0.95, 0.86, 0.82), uSuitMorph);
        vec3 fMetalTint = vec3(1.00, 0.97, 0.94);
        reflectedLight.directSpecular += (
          fTint * (0.70 * fSatin + 0.42 * fSatinFill + 0.38 * fFresnel)
          + fMetalTint * (0.76 * fMetal)
        ) * mix(0.92, 1.0, uSuitMorph) * (1.0 - vReinforce * 0.35);`
      );
  };

  mat.customProgramCacheKey = () => 'shiny-foot-pantyhose-v10';
  return mat;
}

// วัสดุผิวเท้าและมือที่กลมกลืนเป็นเนื้อเดียวกับผิวลำตัว/ขา (Body-Matched Skin Shader + Second-Skin Full Catsuit Mode ไร้รอยต่อข้อมือและข้อเท้า 100%)
export function createBodyMatchedFootMaterial(def, suitMorphUniform, catsuitOnUniform) {
  const uniforms = {
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uMicroGrainMap: { value: skinMicroTex.roughnessMap },
    uSuitMorph: suitMorphUniform,
    uCatsuitOn: catsuitOnUniform,
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.065,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLimbLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLimbLocalPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSkinColor;
        uniform sampler2D uMicroGrainMap;
        uniform float uSuitMorph;
        uniform float uCatsuitOn;
        uniform vec3 uKeyDirWorld;
        varying vec3 vLimbLocalPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gUV1 = vLimbLocalPos.xy * 13.5;
        vec2 gUV2 = vLimbLocalPos.zy * 13.5;
        float mGrain = 0.5 * (texture2D(uMicroGrainMap, gUV1).r + texture2D(uMicroGrainMap, gUV2).r) - 0.92;
        float gFade = 1.0 - 0.90 * uSuitMorph;
        vec3 skinCol = uSkinColor * (1.0 + mGrain * 0.042 * gFade);
        vec3 catCol = vec3(0.024, 0.026, 0.032);
        diffuseColor.rgb = mix(skinCol, catCol, uCatsuitOn);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float gR = 0.5 * (texture2D(uMicroGrainMap, vLimbLocalPos.xy * 13.5).r + texture2D(uMicroGrainMap, vLimbLocalPos.zy * 13.5).r) - 0.92;
        float gRFade = 1.0 - 0.90 * uSuitMorph;
        float sRough = clamp(mix(0.56, 0.52, uSuitMorph) + gR * 0.34 * gRFade, 0.48, 0.84);
        roughnessFactor = mix(sRough, 0.240, uCatsuitOn);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.06, uCatsuitOn);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = 0.60 * uCatsuitOn;
        material.clearcoatRoughness = 0.22;
        #ifdef USE_SHEEN
        material.sheenColor = mix(material.sheenColor, vec3(0.26, 0.29, 0.36), uCatsuitOn);
        material.sheenRoughness = mix(material.sheenRoughness, 0.42, uCatsuitOn);
        #endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 fKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float fNdl = dot(normal, fKeyDir);
        float fWrap = clamp((fNdl + 0.44) / 1.44, 0.0, 1.0) - max(fNdl, 0.0);
        float fTerm = exp(-(fNdl + 0.06) * (fNdl + 0.06) * 10.5);
        vec3 fWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += fWarmTint * (0.34 * fWrap + 0.24 * fTerm) * (1.0 - uCatsuitOn);

        if (uCatsuitOn > 0.01) {
          vec3 lcViewDir = normalize(vViewPosition);
          vec3 lcHalfKey = normalize(fKeyDir + lcViewDir);
          float lcNdl = max(fNdl, 0.0);
          float lcNh = max(dot(normal, lcHalfKey), 0.0);
          float lcSatinSpec = pow(lcNh, 22.0) * lcNdl;
          float lcBroadSpec = pow(lcNh, 8.0) * lcNdl;
          vec3 lcFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float lcFillNh = max(dot(normal, normalize(lcFillDir + lcViewDir)), 0.0);
          float lcFillSpec = pow(lcFillNh, 14.0) * max(dot(normal, lcFillDir), 0.0);
          float lcRim = pow(1.0 - clamp(dot(normal, lcViewDir), 0.0, 1.0), 2.40);
          vec3 lcSatinTint = vec3(0.84, 0.88, 0.96);
          reflectedLight.directSpecular += (
            lcSatinTint * (0.22 * lcSatinSpec + 0.11 * lcBroadSpec + 0.15 * lcFillSpec)
            + vec3(0.76, 0.81, 0.90) * (0.26 * lcRim * (0.35 + 0.65 * lcNdl))
          ) * uCatsuitOn;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'body-matched-limb-skin-v3';
  return mat;
}

// วัสดุเรขาคณิตหัวนม 3 มิติ: Morph สีต่อเนื่อง (ปกติ -> หน้ากาก) และเปลี่ยนเป็นผิวซาตินดำชาร์โคลเมื่อสวม Full Catsuit หรือลาเท็กซ์ดำเงาวาวเมื่อสวมเกาะอกลาเท็กซ์
export function createMorphingNippleMaterial(def, suitMorphUniform, catsuitOnUniform, latexTopOnUniform = { value: 0.0 }) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.22,
    sheen: 0.30,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xff9c9c),
    transparent: true
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinColor = { value: new THREE.Color(def.skinHex) };
    shader.uniforms.uSuitMorph = suitMorphUniform;
    shader.uniforms.uCatsuitOn = catsuitOnUniform;
    shader.uniforms.uLatexTopOn = latexTopOnUniform;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aNippleRadFrac;
        varying float vNippleRadFrac;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vNippleRadFrac = aNippleRadFrac;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSkinColor;
        uniform float uSuitMorph;
        uniform float uCatsuitOn;
        uniform float uLatexTopOn;
        uniform vec3 uKeyDirWorld;
        varying float vNippleRadFrac;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float tipFocus = 1.0 - smoothstep(0.0, 0.70, vNippleRadFrac);
        vec3 normNipCol = uSkinColor * mix(vec3(0.47, 0.29, 0.24), vec3(0.40, 0.23, 0.19), tipFocus);
        vec3 maskNipCol = mix(
          mix(uSkinColor, vec3(0.76, 0.29, 0.36), 0.88),
          mix(uSkinColor, vec3(0.71, 0.24, 0.32), 0.93),
          tipFocus
        );
        vec3 nipSkinCol = mix(normNipCol, maskNipCol, uSuitMorph);
        vec3 nipCatCol = vec3(0.024, 0.026, 0.032);
        vec3 nipLatexCol = vec3(0.014, 0.016, 0.021);
        float nipLatexW = uLatexTopOn * (1.0 - uCatsuitOn);
        vec3 nipBaseCol = mix(nipSkinCol, nipCatCol, uCatsuitOn);
        diffuseColor.rgb = mix(nipBaseCol, nipLatexCol, nipLatexW);
        diffuseColor.a = 1.0 - smoothstep(0.72, 0.99, vNippleRadFrac);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float nSkinRough = mix(0.52, 0.40, uSuitMorph);
        float nCatOrSkin = mix(nSkinRough, 0.240, uCatsuitOn);
        roughnessFactor = mix(nCatOrSkin, 0.135, uLatexTopOn * (1.0 - uCatsuitOn));`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float nBaseMetal = mix(metalnessFactor, 0.06, uCatsuitOn);
        metalnessFactor = mix(nBaseMetal, 0.08, uLatexTopOn * (1.0 - uCatsuitOn));`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float nLatexW = uLatexTopOn * (1.0 - uCatsuitOn);
        float nBaseCoat = mix(0.06, 0.60, uCatsuitOn);
        material.clearcoat = mix(nBaseCoat, 1.0, nLatexW);
        float nBaseCoatR = mix(0.28, 0.22, uCatsuitOn);
        material.clearcoatRoughness = mix(nBaseCoatR, 0.055, nLatexW);
        #ifdef USE_SHEEN
        vec3 nBaseSheenCol = mix(material.sheenColor, vec3(0.26, 0.29, 0.36), uCatsuitOn);
        material.sheenColor = mix(nBaseSheenCol, vec3(0.32, 0.36, 0.44), nLatexW);
        float nBaseSheenR = mix(material.sheenRoughness, 0.42, uCatsuitOn);
        material.sheenRoughness = mix(nBaseSheenR, 0.26, nLatexW);
        #endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 nipKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float nipNdl = dot(normal, nipKeyDir);
        float nipWrap = clamp((nipNdl + 0.44) / 1.44, 0.0, 1.0) - max(nipNdl, 0.0);
        float nipCover = clamp(max(uCatsuitOn, uLatexTopOn), 0.0, 1.0);
        reflectedLight.directDiffuse += vec3(1.0, 0.34, 0.30) * diffuseColor.rgb * 0.36 * nipWrap * (1.0 - nipCover);

        if (uCatsuitOn > 0.01) {
          vec3 ncViewDir = normalize(vViewPosition);
          vec3 ncHalfKey = normalize(nipKeyDir + ncViewDir);
          float ncNdl = max(nipNdl, 0.0);
          float ncNh = max(dot(normal, ncHalfKey), 0.0);
          float ncSatinSpec = pow(ncNh, 22.0) * ncNdl;
          float ncBroadSpec = pow(ncNh, 8.0) * ncNdl;
          vec3 ncFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float ncFillNh = max(dot(normal, normalize(ncFillDir + ncViewDir)), 0.0);
          float ncFillSpec = pow(ncFillNh, 14.0) * max(dot(normal, ncFillDir), 0.0);
          float ncRim = pow(1.0 - clamp(dot(normal, ncViewDir), 0.0, 1.0), 2.40);
          vec3 ncSatinTint = vec3(0.84, 0.88, 0.96);
          reflectedLight.directSpecular += (
            ncSatinTint * (0.22 * ncSatinSpec + 0.11 * ncBroadSpec + 0.15 * ncFillSpec)
            + vec3(0.76, 0.81, 0.90) * (0.26 * ncRim * (0.35 + 0.65 * ncNdl))
          ) * uCatsuitOn;
        } else if (uLatexTopOn > 0.01) {
          vec3 nlViewDir = normalize(vViewPosition);
          vec3 nlHalfKey = normalize(nipKeyDir + nlViewDir);
          float nlNdl = max(nipNdl, 0.0);
          float nlNh = max(dot(normal, nlHalfKey), 0.0);
          float nlSharpSpec = pow(nlNh, 68.0) * nlNdl;
          float nlBroadSpec = pow(nlNh, 16.0) * nlNdl;
          vec3 nlFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float nlFillNh = max(dot(normal, normalize(nlFillDir + nlViewDir)), 0.0);
          float nlFillSpec = pow(nlFillNh, 28.0) * max(dot(normal, nlFillDir), 0.0);
          float nlRim = pow(1.0 - clamp(dot(normal, nlViewDir), 0.0, 1.0), 2.5);
          vec3 nlSpecTint = vec3(0.92, 0.95, 1.00);
          reflectedLight.directSpecular += (
            nlSpecTint * (0.72 * nlSharpSpec + 0.22 * nlBroadSpec + 0.26 * nlFillSpec)
            + vec3(0.80, 0.86, 0.96) * (0.36 * nlRim * (0.40 + 0.60 * nlNdl))
          ) * uLatexTopOn;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'morphing-nipple-sss-v5';
  return mat;
}

// วัสดุ Shell ขนลับฟูมีมิติ 3 ชั้นเฉพาะร่างปกติ (Feathered Alpha 0% รอบนอก + ตัด Specular บนพื้นที่โปร่งใส ไร้กรอบสี่เหลี่ยม 100%)
export function createPubicHairShellMaterial(suitMorphUniform) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.05,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPubicShellMap = { value: pubicHairTex.shellMap };
    shader.uniforms.uSuitMorph = suitMorphUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aRestPos;
        attribute float aShellLayer;
        attribute float aDqsWeight;
        varying vec3 vPubRestPos;
        varying float vShellLayer;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPubRestPos = aRestPos;
        vShellLayer = aShellLayer;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uPubicShellMap;
        uniform float uSuitMorph;
        varying vec3 vPubRestPos;
        varying float vShellLayer;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float morphFade = 1.0 - smoothstep(0.0, 0.74, uSuitMorph);
        float zFade = smoothstep(-0.016, 0.018, vPubRestPos.z);
        vec2 pubUV = vec2(vPubRestPos.x / 0.168 + 0.5, (vPubRestPos.y - 0.658) / 0.164);
        float edgeFeather = smoothstep(0.02, 0.16, pubUV.x) * smoothstep(0.02, 0.16, 1.0 - pubUV.x)
                          * smoothstep(0.01, 0.10, pubUV.y) * smoothstep(0.02, 0.16, 1.0 - pubUV.y);
        float innerSlitPart = 1.0 - 0.24 * exp(-pow(vPubRestPos.x / 0.0048, 2.0)) * (1.0 - smoothstep(0.716, 0.744, vPubRestPos.y));
        float totalMask = morphFade * zFade * edgeFeather * innerSlitPart;
        if (totalMask < 0.01) discard;

        vec4 strand = texture2D(uPubicShellMap, clamp(pubUV, 0.0, 1.0));
        float layerAlpha = smoothstep(vShellLayer - 0.20, vShellLayer + 0.20, strand.a * 1.12) * totalMask;
        if (layerAlpha < 0.03) discard;

        // ปลายขนชั้นนอกสว่างขึ้นเล็กน้อยให้ดูฟูมีมิติธรรมชาติโดยไม่เกิดขอบสี่เหลี่ยม
        diffuseColor.rgb = strand.rgb * (0.86 + 0.26 * vShellLayer);
        diffuseColor.a = layerAlpha * (0.76 - 0.18 * vShellLayer);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // ตัดแสงสะท้อน Specular/Environment บนบริเวณที่ Alpha ต่ำเพื่อป้องกันเงากรอบสี่เหลี่ยมในทุกมุมแสง
        float specKeep = diffuseColor.a * diffuseColor.a;
        reflectedLight.directSpecular *= specKeep * 0.25;
        reflectedLight.indirectSpecular *= specKeep * 0.15;`
      );
  };

  mat.customProgramCacheKey = () => 'pubic-hair-shell-v6';
  return mat;
}

// วัสดุแผ่นแปะจุก 3 มิติ (Silicone-Satin Matte Black Floral Pasties) รองรับการซ้อนชั้นใต้เกาะอกลาเท็กซ์, ชุดลายเสือดาว และ Catsuit ตามจริง
export function createPastiesMaterial(suitMorphUniform, layerUniforms = null) {
  const fallbackSuitOn = { value: 0.0 };
  const fallbackCatsuitOn = { value: 0.0 };
  const fallbackLatexTopOn = { value: 0.0 };
  const fallbackLeopardMap = { value: null };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.14,
    clearcoatRoughness: 0.28,
    sheen: 0.36,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0x3a3644),
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSuitMorph = suitMorphUniform;
    shader.uniforms.uSuitOn = layerUniforms?.uSuitOn || fallbackSuitOn;
    shader.uniforms.uCatsuitOn = layerUniforms?.uCatsuitOn || fallbackCatsuitOn;
    shader.uniforms.uLatexTopOn = layerUniforms?.uLatexTopOn || fallbackLatexTopOn;
    shader.uniforms.uLeopardMap = layerUniforms?.uLeopardMap || fallbackLeopardMap;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aRestPos;
        attribute float aPastieRadFrac;
        attribute vec2 aPastieUV;
        varying vec3 vSuitPos;
        varying float vPastieRadFrac;
        varying vec2 vPastieUV;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSuitPos = mix(position, aRestPos, uSuitMorph);
        vPastieRadFrac = aPastieRadFrac;
        vPastieUV = aPastieUV;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        uniform float uSuitOn;
        uniform float uCatsuitOn;
        uniform float uLatexTopOn;
        uniform sampler2D uLeopardMap;
        varying vec3 vSuitPos;
        varying float vPastieRadFrac;
        varying vec2 vPastieUV;
        float vPastieTrim;
        float vPastieCat;
        float vPastieLatex;
        float vPastieSuit;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float angP = atan(vPastieUV.y, vPastieUV.x);
        float petalWave = 0.5 + 0.5 * cos(angP * 8.0);
        // ลายทอซาตินละเอียด + ขอบดอกไม้ 8 กลีบ (เมื่อเปลือยอก)
        float weave = 0.5 + 0.5 * sin(vPastieUV.x * 58.0) * sin(vPastieUV.y * 58.0);
        float rimRing = exp(-pow((vPastieRadFrac - 0.86) / 0.065, 2.0));
        float innerRing = exp(-pow((vPastieRadFrac - 0.44) / 0.055, 2.0)) * 0.45;
        float edgeShade = 1.0 - 0.28 * smoothstep(0.84, 1.0, vPastieRadFrac);
        vec3 basePastie = vec3(0.055, 0.052, 0.062) * (0.94 + 0.12 * weave);
        vec3 trimTint = vec3(0.032, 0.030, 0.038);
        basePastie = mix(basePastie, trimTint, clamp(rimRing * (0.55 + 0.35 * petalWave) + innerRing * 0.4, 0.0, 0.85)) * edgeShade;

        // ประเมินขอบเขตชุดชั้นนอก (suit / latexTop / catsuit) บนพิกัด vSuitPos เดียวกับ bodyMat
        float armNeckExcl = 1.0;
        vec2 vPartMask = vec2(0.0);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;
        ${SUIT_NECKLINE_GLSL}

        float pCatMask = uCatsuitOn;
        float pSuitMask = suitBaseMask * (1.0 - pCatMask);
        float pLatexMask = uLatexTopOn * (1.0 - pCatMask) * (1.0 - pSuitMask);
        float ridgeShadow = 1.0 - 0.14 * smoothstep(0.76, 1.0, vPastieRadFrac);

        vec3 finalCol = basePastie;
        if (pLatexMask > 0.01) {
          vec3 lxCol = vec3(0.014, 0.016, 0.021) * ridgeShadow;
          finalCol = mix(finalCol, lxCol, pLatexMask);
        }
        if (pSuitMask > 0.01) {
          float leoV = (vSuitPos.y - 0.68) * 1.85;
          vec2 leoUVFront = vec2(atan(vSuitPos.x, vSuitPos.z) / 6.28318530718 + 0.5, leoV);
          vec2 leoUVBack  = vec2(atan(-vSuitPos.x, -vSuitPos.z) / 6.28318530718 + 1.0, leoV);
          float backProjW = smoothstep(0.035, -0.035, vSuitPos.z);
          vec3 leoCol = mix(texture2D(uLeopardMap, leoUVFront).rgb, texture2D(uLeopardMap, leoUVBack).rgb, backProjW)
                      * mix(1.0, 1.05, uSuitMorph) * ridgeShadow;
          finalCol = mix(finalCol, leoCol, pSuitMask);
        }
        if (pCatMask > 0.01) {
          vec3 catCol = vec3(0.024, 0.026, 0.032) * ridgeShadow;
          finalCol = mix(finalCol, catCol, pCatMask);
        }

        diffuseColor.rgb = finalCol;
        vPastieTrim = clamp(rimRing, 0.0, 1.0) * (1.0 - pCatMask) * (1.0 - pLatexMask) * (1.0 - pSuitMask);
        vPastieCat = pCatMask;
        vPastieLatex = pLatexMask;
        vPastieSuit = pSuitMask;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float rPastie = mix(0.38, 0.48, vPastieTrim);
        rPastie = mix(rPastie, mix(0.46, 0.25, uSuitMorph), vPastieSuit);
        rPastie = mix(rPastie, 0.240, vPastieCat);
        roughnessFactor = mix(rPastie, 0.135, vPastieLatex);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float coatP = 0.14;
        coatP = mix(coatP, 0.44 * uSuitMorph, vPastieSuit);
        coatP = mix(coatP, 0.60, vPastieCat);
        material.clearcoat = mix(coatP, 1.0, vPastieLatex);
        material.clearcoatRoughness = mix(mix(0.28, 0.22, vPastieCat), 0.055, vPastieLatex);`
      );
  };

  mat.customProgramCacheKey = () => 'silicone-satin-pasties-v2';
  return mat;
}

// วัสดุกางเกงในลูกไม้ตาข่ายโปร่งใสแบบ Skinned Layered Overlay (Hybrid DQS ตรงกับ bodyMat 100%, renderOrder = 4 เหนือขนลับและถุงน่อง, แพลมเฉพาะส่วนที่พ้นขอบชุดวันพีซ)
export function createSheerPantiesMaterial(suitMorphUniform, suitOnUniform = null) {
  const fallbackSuitOn = { value: 0.0 };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.46,
    metalness: 0.02,
    clearcoat: 0.08,
    clearcoatRoughness: 0.36,
    sheen: 0.42,
    sheenRoughness: 0.52,
    sheenColor: new THREE.Color(0x3a3644),
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -6
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSuitMorph = suitMorphUniform;
    shader.uniforms.uSuitOn = suitOnUniform || fallbackSuitOn;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aNormPos;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        attribute float aDqsWeight;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec3 vPantyNormal;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vPantyNormal = normalize(transformedNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSuitPos = mix(aNormPos, aRestPos, uSuitMorph);
        vPartMask = aPartMask;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        uniform float uSuitOn;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec3 vPantyNormal;
        float vPantyTrim;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float armExcl = armNeckExcl;
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;
        ${SUIT_NECKLINE_GLSL}

        float x2 = vSuitPos.x * vSuitPos.x;
        float dzP = vSuitPos.z + 0.012;
        float cosP = dzP * inversesqrt(x2 + dzP * dzP + 0.0025);
        float frontW = clamp(0.5 + 0.5 * cosP, 0.0, 1.0);
        float sideW = clamp(1.0 - abs(cosP), 0.0, 1.0);

        // ขอบเอวเอวต่ำโค้งเว้าหน้าเล็กน้อย + ขอบเว้าขาทรงบิกินี/บราซิเลียน (หน้าคลุมเนินหัวหน่าว หลังโอบแก้มก้นสวย)
        float angP = atan(vSuitPos.x, dzP);
        float laceScallop = 0.0014 * (0.5 + 0.5 * sin(angP * 42.0));
        float yWaist = 0.818 - 0.016 * frontW * exp(-x2 / 0.012) + 0.014 * sideW + laceScallop;

        float sLeg = sqrt(x2 + 0.000784) - 0.028;
        float frontLegY = 0.644 + 0.96 * sLeg + 1.15 * x2;
        float backLegY  = 0.644 + 0.72 * sLeg + 0.95 * x2;
        float yLeg = mix(backLegY, frontLegY, smoothstep(-0.35, 0.35, cosP));

        float isBelowLeg = smoothstep(yLeg + 0.004, yLeg - 0.004, vSuitPos.y);
        float legExcl = 1.0 - isBelowLeg * smoothstep(0.40, 0.75, vPartMask.y);
        float aaW = clamp(fwidth(vSuitPos.y - yWaist) * 0.90, 0.0008, 0.0028);
        float aaL = clamp(fwidth(vSuitPos.y - yLeg) * 0.90, 0.0008, 0.0028);
        float inWaist = smoothstep(yWaist + aaW, yWaist - aaW, vSuitPos.y);
        float inLeg = smoothstep(yLeg - aaL, yLeg + aaL, vSuitPos.y);
        float pantyMask = inWaist * inLeg * armExcl * legExcl * (1.0 - suitBaseMask);
        if (pantyMask < 0.006) discard;

        // แถบยางยืด/ลูกไม้ขอบเอว (กว้าง ~8.5 มม.) และขอบกุ๊นช่องขา (~6.5 มม.)
        float waistTrim = smoothstep(yWaist - 0.0095, yWaist - 0.0072, vSuitPos.y) * inWaist;
        float legTrim = smoothstep(yLeg + 0.0072, yLeg + 0.0052, vSuitPos.y) * inLeg;
        float trimMask = clamp(max(waistTrim, legTrim), 0.0, 1.0);

        // แผ่นซับเป้าด้านล่างกึ่งโปร่งใสเข้มขึ้นเล็กน้อย
        float gussetMask = (1.0 - smoothstep(0.024, 0.036, abs(vSuitPos.x)))
                         * (1.0 - smoothstep(0.692, 0.714, vSuitPos.y))
                         * smoothstep(-0.048, -0.010, vSuitPos.z)
                         * (1.0 - smoothstep(0.052, 0.082, vSuitPos.z));

        // ลายตาข่ายไมโครลูกไม้ละเอียด (Procedural Micro-Mesh / Lace Pattern)
        vec2 meshUV = vec2(angP * 28.0, vSuitPos.y * 175.0);
        float diagA = abs(sin((meshUV.x + meshUV.y) * 3.14159));
        float diagB = abs(sin((meshUV.x - meshUV.y) * 3.14159));
        float microMesh = smoothstep(0.76, 0.96, max(diagA, diagB));
        float laceFlower = smoothstep(0.62, 0.92, sin(angP * 18.0) * sin(vSuitPos.y * 85.0)) * 0.35;

        vec3 pNorm = normalize(vPantyNormal);
        vec3 pView = normalize(vViewPosition);
        float ndvP = clamp(dot(pNorm, pView), 0.0, 1.0);
        float fresnelEdge = pow(max(0.0, 1.0 - ndvP), 1.35);

        // โปร่งใสกำลังดีตรงกลาง (0.28..0.36) -> เข้มขึ้นตามขอบ Fresnel (ถึง 0.78) และแถบขอบ/เป้า
        float sheerAlpha = mix(0.28, 0.78, fresnelEdge) + microMesh * 0.08 + laceFlower * 0.06;
        sheerAlpha = mix(sheerAlpha, max(sheerAlpha, 0.50), gussetMask);
        sheerAlpha = mix(sheerAlpha, 0.82, waistTrim);
        sheerAlpha = mix(sheerAlpha, 0.80, legTrim * (1.0 - waistTrim));
        float finalAlpha = clamp(sheerAlpha, 0.0, 0.92) * pantyMask;

        vec3 sheerCol = mix(vec3(0.045, 0.042, 0.052), vec3(0.018, 0.016, 0.024), fresnelEdge * 0.7 + trimMask * 0.5);
        sheerCol += vec3(0.020, 0.018, 0.026) * (microMesh * 0.45 + laceFlower * 0.55);
        diffuseColor.rgb = sheerCol;
        diffuseColor.a = finalAlpha;
        vPantyTrim = trimMask;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.42, 0.56, vPantyTrim);`
      );
  };

  mat.customProgramCacheKey = () => 'sheer-lace-panties-overlay-v1';
  return mat;
}

