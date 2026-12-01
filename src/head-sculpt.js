import * as THREE from 'three';
import { clamp, createMonotoneSpline, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';

export const HEAD_MORPH_INDEX = {
  maskForm: 0, blinkL: 1, blinkR: 2, smile: 3, smirk: 4, shy: 5, angry: 6, openMouth: 7
};

export const HEAD_MORPH_ORDER = [
  'maskForm', 'blinkL', 'blinkR', 'smile', 'smirk', 'shy', 'angry', 'openMouth'
];

export const HEAD_LANDMARKS = {
  crownY: 0.1250,
  eyeX: 0.0312,
  eyeInnerX: 0.0156,
  eyeOuterX: 0.0468,
  eyeY: 0.0142,
  eyeZ: 0.0855,
  corneaApexZ: 0.0967,
  browY: 0.0320,
  browZ: 0.1065,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1125,
  noseTipZ: 0.1272,
  noseTipY: -0.0168,
  noseTipZNorm: 0.1272,
  noseTipZMask: 0.1268,
  lipCenterY: -0.0494,
  mouthY: -0.0494,
  mouthZNorm: 0.1145,
  mouthZMask: 0.1185,
  chinY: -0.0955,
  earX: 0.0705,
  earY: -0.0045,
  earZ: 0.0035,
  neckBindSeamY: 1.3565
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// แนวโค้งกลางคิ้วธรรมชาติ (ใช้ร่วมกันทั้งคิ้วร่างปกติและเนินฟิล์มยางบางๆ บนร่างหน้ากาก)
export function evalBrowCenterY(ax) {
  const u = clamp((ax - 0.0142) / (0.0472 - 0.0142), 0.0, 1.0);
  return HEAD_LANDMARKS.browY - 0.0014
    + 0.0036 * Math.sin(Math.pow(u, 0.78) * Math.PI)
    - 0.0014 * Math.pow(Math.max(0.0, u - 0.64) / 0.36, 1.5);
}

// เส้นขอบริมฝีปากคณิตศาสตร์ที่ใช้ร่วมกันทั้ง Sculpt 3D และ Per-Pixel Lip Shader
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0225, 0.0268, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.0014, 0.0026, m)
    * hermite01((uLip - 0.35) / 0.65)
    * gauss(uLip - 0.95, 0.38);
  const yPart = HEAD_LANDMARKS.lipCenterY + cornerLift;

  const upperShape = (1.0 - 0.24 * gauss(ax, 0.0038) + 0.22 * gauss(ax - 0.0068, 0.0046))
    * Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, uLip), 1.80));
  const lowerShape = (0.98 + 0.14 * gauss(ax - 0.0062, 0.0072))
    * Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, uLip), 1.92));

  const cupidPeak = THREE.MathUtils.lerp(0.0060, 0.0096, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0076, 0.0118, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ด้านข้างใบหน้าผู้หญิงที่โค้งมนสมจริง (คางมนละมุนไม่เป็นกล่องเหลี่ยม)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.108, -0.100, -0.094, -0.084, -0.068, -0.050, -0.020, 0.014, 0.036, 0.062, 0.096, 0.1250],
  [ 0.0420, 0.0620, 0.0840, 0.1005, 0.1010, 0.1050, 0.1055, 0.1025, 0.1048, 0.1045, 0.0920, 0.0000]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.108, -0.099, -0.093, -0.083, -0.067, -0.050, -0.020, 0.014, 0.036, 0.062, 0.094, 0.1220],
  [ 0.0420, 0.0620, 0.0845, 0.1010, 0.1015, 0.1055, 0.1058, 0.1028, 0.1046, 0.1032, 0.0905, 0.0000]
);

// โปรไฟล์กึ่งกลางใบหน้า (คาง -> ร่องใต้ปาก -> ริมฝีปาก -> จมูกมนละมุน -> ดั้ง -> หน้าผาก)
const _spMidZNorm = createMonotoneSpline(
  [-0.108, -0.100, -0.094, -0.084, -0.066, -0.0544, -0.0494, -0.0446, -0.0355, -0.0272, -0.0168, 0.0035, 0.0155, 0.0240, 0.0350, 0.0620, 0.0960, 0.1250],
  [ 0.0420, 0.0620, 0.0860, 0.1035, 0.1012, 0.1088, 0.1066, 0.1094, 0.1072, 0.1092, 0.1272, 0.1168, 0.1082, 0.1032, 0.1055, 0.1048, 0.0920, 0.0000]
);
const _spMidZMask = createMonotoneSpline(
  [-0.108, -0.099, -0.093, -0.083, -0.065, -0.0548, -0.0494, -0.0442, -0.0352, -0.0268, -0.0165, 0.0038, 0.0155, 0.0240, 0.0350, 0.0620, 0.0940, 0.1220],
  [ 0.0420, 0.0620, 0.0865, 0.1040, 0.1016, 0.1112, 0.1074, 0.1118, 0.1076, 0.1096, 0.1268, 0.1165, 0.1080, 0.1030, 0.1052, 0.1035, 0.0905, 0.0000]
);

export function evalBodyNeckSDF(ax, yt, z) {
  const ay0 = 1.252, az0 = -0.006, by0 = 1.484, bz0 = -0.004, r1 = 0.044, r2 = 0.037;
  const bay = by0 - ay0, baz = bz0 - az0, l2 = bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1.0 / l2;
  const pax = ax, pay = yt - ay0, paz = z - az0;
  const y = pay * bay + paz * baz, zc = y - l2;
  const xox = pax * l2, xoy = pay * l2 - bay * y, xoz = paz * l2 - baz * y;
  const x2 = xox * xox + xoy * xoy + xoz * xoz, y2 = y * y * l2, z2 = zc * zc * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zc) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

export function solveNeckRadiusAtAngle(azAngle, yt, zCenter = -0.00486) {
  const sinA = Math.abs(Math.sin(azAngle)), cosA = Math.cos(azAngle);
  let lo = 0.025, hi = 0.065;
  for (let it = 0; it < 20; it++) {
    const mid = 0.5 * (lo + hi);
    if (evalBodyNeckSDF(sinA * mid, yt, zCenter + cosA * mid) < 0.0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function measureBodyNeckCalibration(bodyGeo) {
  const cal = { zCenter: -0.00486, radScaleNorm: 1.0, radScaleMask: 1.0 };
  if (!bodyGeo?.attributes?.position) return cal;
  const posN = bodyGeo.attributes.position.array;
  const posM = bodyGeo.morphAttributes?.position?.[0]?.array || posN;
  const targetY = HEAD_LANDMARKS.neckBindSeamY;
  let sumZN = 0.0, cntZ = 0;
  for (let i = 0; i < posN.length; i += 3) {
    if (Math.abs(posN[i + 1] - targetY) < 0.009 && Math.hypot(posN[i], posN[i + 2] + 0.0049) < 0.060) {
      sumZN += posN[i + 2]; cntZ++;
    }
  }
  if (cntZ >= 6) cal.zCenter = sumZN / cntZ;
  const rAna = solveNeckRadiusAtAngle(0.0, targetY, cal.zCenter);
  let sumRN = 0.0, sumRM = 0.0, nS = 0;
  for (let i = 0; i < posN.length; i += 3) {
    if (Math.abs(posN[i + 1] - targetY) < 0.0065 && Math.hypot(posN[i], posN[i + 2] - cal.zCenter) < 0.058) {
      sumRN += Math.hypot(posN[i], posN[i + 2] - cal.zCenter);
      sumRM += Math.hypot(posM[i], posM[i + 2] - cal.zCenter);
      nS++;
    }
  }
  if (nS >= 6 && rAna > 0.02) {
    cal.radScaleNorm = (sumRN / nS) / rAna;
    cal.radScaleMask = (sumRM / nS) / rAna;
  }
  return cal;
}

export function neckWorldBindToHeadLocal(wx, yBind, wz, isMask, outVec) {
  const scale = isMask ? HEAD_SCALE_MASK : HEAD_SCALE_NORM;
  const anchorBindRefY = 1.4285 + (0.018 + (1.0 - scale) * 0.120);
  outVec[0] = wx / scale;
  outVec[1] = (yBind - anchorBindRefY) / scale;
  outVec[2] = wz / scale;
}

// แนวสันกรามมนุษย์ผู้หญิง: เฉียงโค้งขึ้นจากปลายคางมนไปหามุมกรามใต้ใบหูอย่างนุ่มนวล (ไม่เป็นกล่องพื้นแบน)
export function jawLineCurveFn(th, m = 0.0) {
  const yChinTip = THREE.MathUtils.lerp(HEAD_LANDMARKS.chinY, HEAD_LANDMARKS.chinY + 0.0015, m);
  const curveFront = Math.pow(hermite01(th / 1.32), 1.35);
  const curveRear = hermite01((th - 1.15) / 0.75);
  return yChinTip + THREE.MathUtils.lerp(0.0365, 0.0385, m) * curveFront + 0.0185 * curveRear;
}

// พิกัดผิวลูกตาจริง (ตรงกับ radius = 0.0122, scale = [1.02, 0.96, 0.90])
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.02;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 0.96;
  const r2 = 0.0124 * 0.0124 - dx * dx - dy * dy;
  return r2 <= 0.0 ? HEAD_LANDMARKS.eyeZ : HEAD_LANDMARKS.eyeZ + Math.sqrt(r2) * 0.90;
}

// ผิวโดมรองรับเบ้าตาแบบต่อเนื่อง (ใช้หุ้มเปลือกตาและหัวตาให้แนบสนิท ไม่ยุบเป็นหลุมโป๋และไม่ทะลุลูกตา)
function evalEyeOrbitEnvelopeZ(ax, y) {
  const dx = (ax - HEAD_LANDMARKS.eyeX) / 1.02;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 0.96;
  const d2 = dx * dx + dy * dy;
  const rBall = 0.0124;
  if (d2 < rBall * rBall * 0.92) {
    return HEAD_LANDMARKS.eyeZ + Math.sqrt(rBall * rBall - d2) * 0.90;
  }
  const edgeZ = HEAD_LANDMARKS.eyeZ + Math.sqrt(rBall * rBall * 0.08) * 0.90;
  const over = Math.max(0.0, Math.sqrt(d2) - rBall * Math.sqrt(0.92));
  return edgeZ * Math.exp(-over * 4.5) + (HEAD_LANDMARKS.eyeZ - 0.0015) * (1.0 - Math.exp(-over * 4.5));
}

// เส้นขอบดวงตาอัลมอนด์ผู้หญิงสมส่วน (เปิดสูง ~10.6 มม. กว้าง ~31.2 มม.)
export function evalEyeRimContour(ax, m = 0.0) {
  const u = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinUpper = Math.sin(Math.PI * Math.pow(u, 0.84));
  const sinLower = Math.sin(Math.PI * Math.pow(u, 1.08));
  const yBase = HEAD_LANDMARKS.eyeY - 0.0006 + THREE.MathUtils.lerp(0.0018, 0.0028, m) * hermite01(u);
  const yUpper = yBase + THREE.MathUtils.lerp(0.0059, 0.0062, m) * Math.pow(sinUpper, 0.80);
  const yLower = yBase - THREE.MathUtils.lerp(0.0045, 0.0044, m) * Math.pow(sinLower, 0.90);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower)) + 0.0018;
  return { u, yBase, yUpper, yLower, zRim };
}

// ฟังก์ชันรวมความหนาแน่นวงกริดบริเวณดวงตาและริมฝีปาก (Strictly Monotonic C-infinity -> ความละเอียดเพิ่ม ~2 เท่าโดยไม่เพิ่ม Vertex)
function warpFaceY(yLin, yMin, yMax) {
  const fn = (u) => u
    - 0.40 * 0.018 * Math.tanh((u - HEAD_LANDMARKS.eyeY) / 0.018)
    - 0.48 * 0.015 * Math.tanh((u - HEAD_LANDMARKS.lipCenterY) / 0.015);
  const fMin = fn(yMin), fMax = fn(yMax);
  const t = (fn(yLin) - fMin) / Math.max(1e-6, fMax - fMin);
  return yMin + t * (yMax - yMin);
}

// Strictly monotonic C-infinity horizontal-slice analytical sculpt
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  // รวมความหนาแน่นแนวนอนเข้าหาตา จมูก และปากมากขึ้นอย่างนุ่มนวล (derivative >= 0.76 > 0 เสมอ)
  const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12);

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = 1.4285 + (0.018 + (1.0 - scaleCur) * 0.120);
  const yCrown = THREE.MathUtils.lerp(HEAD_LANDMARKS.crownY, 0.1220, m);
  const yNeckBot = (HEAD_LANDMARKS.neckBindSeamY - anchorY) / scaleCur;

  if (v <= 1e-6) {
    outPos[0] = 0.0; outPos[1] = yCrown; outPos[2] = -0.005;
    if (outZone) { outZone[0] = 1.0; outZone[1] = 0.0; outZone[2] = 0.0; }
    return;
  }

  const vDome = clamp(v / 0.22, 0.0, 1.0);
  const yUpperDome = yCrown - 0.048 * (1.0 - Math.cos(vDome * Math.PI * 0.5));
  const yLowerLin = (yCrown - 0.048) - ((yCrown - 0.048) - yNeckBot) * clamp((v - 0.22) / 0.78, 0.0, 1.0);
  const domeBlend = hermite01((v - 0.16) / 0.12);
  const yLin = THREE.MathUtils.lerp(yUpperDome, yLowerLin, domeBlend);
  const y = warpFaceY(yLin, yNeckBot, yCrown);

  const yJawLine = jawLineCurveFn(th, m);
  const neckColumnBlend = hermite01((yJawLine - y) / 0.026);

  // 1. กะโหลกและโครงหน้ารูปไข่อ่อนหวาน + แนวกรามผู้หญิงโค้งเรียวตามกายวิภาค
  const crownCap = y > 0.025 ? Math.sin(Math.acos(clamp((y - 0.025) / (yCrown - 0.025), 0.0, 1.0))) : 1.0;
  const templeTaper = -0.0022 * gauss(y - 0.028, 0.026);
  const cheekOval = THREE.MathUtils.lerp(0.0044, 0.0038, m) * gauss(y + 0.002, 0.028);
  const lowerT = hermite01((-0.008 - y) / 0.088);
  const jawOvalTaper = THREE.MathUtils.lerp(0.0295, 0.0315, m) * Math.pow(lowerT, 1.22);
  const jawSideWeight = 0.78 + 0.22 * frontW;
  const rxHead = (THREE.MathUtils.lerp(0.0742, 0.0724, m) + templeTaper + cheekOval - jawOvalTaper * jawSideWeight) * Math.pow(crownCap, 0.86);

  const occiputR = THREE.MathUtils.lerp(0.0975, 0.0950, m) * Math.pow(crownCap, 0.85) + 0.0030 * gauss(y - 0.018, 0.042);
  const napeIn = hermite01((-0.032 - y) / 0.048);
  const rzBack = THREE.MathUtils.lerp(occiputR, 0.048 / scaleCur, napeIn);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  // ปาดมุมกรามด้านข้างตอนล่างให้ลาดโค้งเข้าหาคาง ไม่เป็นทรงกระบอกเหลี่ยม
  const sideJawRecess = 0.0075 * Math.pow(hermite01((-0.056 - y) / 0.040), 1.2) * Math.pow(sinA, 1.4);
  const rzFront = Math.max(0.040, cheekBaseZ * (y > 0.082 ? Math.pow(crownCap, 0.82) : 0.968) - sideJawRecess);

  const seamLock = hermite01((v - 0.94) / 0.06);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, HEAD_LANDMARKS.neckBindSeamY + 0.055);
  const rSeamW = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter) * THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const scmW = 0.0012 * gauss(th - (0.38 + 0.85 * clamp((y + 0.110) / 0.045, 0.0, 1.0)), 0.28) * (1.0 - seamLock) * frontW;
  const rxNeckW = THREE.MathUtils.lerp(0.0475, 0.0468, m) + scmW;
  const rzNeckW = THREE.MathUtils.lerp(0.0448, 0.0442, m) + scmW;
  const rNeckW = THREE.MathUtils.lerp(1.0 / Math.hypot(sinA / rxNeckW, cosA / rzNeckW), rSeamW, seamLock);
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = cosA >= 0.0 ? -0.005 + cosA * (rzFront + 0.005) : -0.005 + cosA * rzBack;

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - 0.092) / 0.030)) * (1.0 - neckColumnBlend);

  if (faceMaskW > 0.0005) {
    // 2. หน้าผาก แก้ม และเนินคิ้วเคลือบฟิล์มบางๆ ในร่างหน้ากาก
    const foreheadDome = 0.0042 * gauss2(ax, 0.048, y - 0.062, 0.030);
    const browYAtX = evalBrowCenterY(ax);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0465) / 0.0055));
    // ร่างปกติ: สันกระดูกคิ้วนุ่มมาก | ร่างหน้ากาก: เนินฟิล์มยางเคลือบทับแนวคิ้วบางๆ ~1.1 มม. (ไม่เด่นแข็ง ไม่มีเหลี่ยม)
    const browBone = THREE.MathUtils.lerp(0.0012, 0.0010, m) * gauss2(ax - 0.029, 0.025, y - 0.032, 0.012);
    const maskBrowFilm = m * 0.0011 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabella = 0.0010 * gauss2(ax, 0.013, y - 0.033, 0.010) - 0.0018 * gauss2(ax, 0.014, y - 0.022, 0.009);
    const cheekApple = THREE.MathUtils.lerp(0.0068, 0.0062, m) * gauss2(ax - 0.038, 0.027, y + 0.009, 0.028);
    const malarHigh = THREE.MathUtils.lerp(0.0030, 0.0034, m) * gauss2(ax - 0.052, 0.024, y - 0.001, 0.024);
    const buccalSoft = THREE.MathUtils.lerp(0.0018, 0.0016, m) * gauss2(ax - 0.040, 0.025, y + 0.040, 0.028);
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh + buccalSoft * 0.50) * faceMaskW;
    x += signX * (0.0024 * gauss2(ax - 0.056, 0.024, y + 0.003, 0.028) + buccalSoft * 0.30) * faceMaskW;

    // 3. สันจมูกและปลายจมูกโค้งมนละมุน (ลดความแหลมแข็งให้ดูเรียบเนียนทั้ง 2 ร่าง)
    const bridgeHalfW = 0.0072 + 0.0024 * gauss(y + 0.0168, 0.0110) + 0.0016 * hermite01((0.022 - y) / 0.038);
    const noseRidgeW = gauss(ax, bridgeHalfW) * hermite01((0.030 - y) / 0.015) * (1.0 - hermite01((-0.0290 - y) / 0.0080));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const alarCx = THREE.MathUtils.lerp(0.0124, 0.0120, m);
    const tipDome = THREE.MathUtils.lerp(0.0022, 0.0026, m) * gauss2(ax, 0.0086, y + 0.0162, 0.0082);
    const alarWing = THREE.MathUtils.lerp(0.0046, 0.0042, m) * gauss2(ax - alarCx, 0.0058, y + 0.0210, 0.0062);
    const alarCrease = THREE.MathUtils.lerp(-0.0010, -0.0006, m) * gauss2(ax - (alarCx + 0.0048), 0.0042, y + 0.0205, 0.0066);
    const nostrilPocket = THREE.MathUtils.lerp(-0.0024, -0.0020, m) * gauss2(ax - 0.0074, 0.0036, y + 0.0252, 0.0030);
    z += (tipDome + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    x += signX * (0.0016 * gauss2(ax - alarCx, 0.0052, y + 0.0210, 0.0060)) * faceMaskW;

    // 4. ดวงตาอัลมอนด์ผู้หญิงสมส่วน + หุ้มเปลือกตาแนบผิวลูกตา (แก้มุมหัวตาโป๋และลูกตาโผล่ด้านข้าง)
    const rim = evalEyeRimContour(ax, m);
    const eyeSocketSoft = gauss2(ax - HEAD_LANDMARKS.eyeX, 0.022, y - (HEAD_LANDMARKS.eyeY + 0.002), 0.015);
    z -= 0.0020 * eyeSocketSoft * faceMaskW;

    const inEyeHalo = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0055)) / 0.0065)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0065)) / 0.0075))
      * hermite01((y - (HEAD_LANDMARKS.eyeY - 0.0145)) / 0.0065)
      * (1.0 - hermite01((y - (HEAD_LANDMARKS.eyeY + 0.0165)) / 0.0065));

    if (inEyeHalo > 0.001) {
      const eyeEnvZ = evalEyeOrbitEnvelopeZ(ax, y);
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0014, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      // โอบผิวเปลือกตารอบเบ้าตาให้คลุมลูกตาสนิททุกด้าน (ป้องกันลูกตาโผล่หางตา และป้องกันมุมหัวตาเป็นหลุมโป๋)
      const rimBand = gauss(y - eyeOpenMid, halfOpen + 0.0058) * inEyeHalo;
      const desiredLidZ = eyeEnvZ + (y >= eyeOpenMid ? 0.0022 : 0.0018);
      // หางตา/กลางตา: ดันเปลือกตาหุ้มลูกตาให้สนิท | หัวตา: เกลี่ยเชื่อมสันจมูกนุ่มๆ ไม่ยุบเป็นแอ่งลึก
      const innerBlend = 1.0 - hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0055);
      const targetRimZ = THREE.MathUtils.lerp(Math.max(z, desiredLidZ), Math.min(z, desiredLidZ + 0.0024), innerBlend * 0.55);
      z = THREE.MathUtils.lerp(z, targetRimZ, rimBand * 0.82 * faceMaskW);

      const upperLidFold = 0.0011 * gauss(y - (rim.yUpper + 0.0018), 0.0030) * inEyeHalo;
      const upperCrease = THREE.MathUtils.lerp(-0.0009, -0.0005, m) * gauss(y - (rim.yUpper + 0.0046), 0.0024) * inEyeHalo;
      const lowerLidFold = 0.0009 * gauss(y - (rim.yLower - 0.0016), 0.0028) * inEyeHalo;
      z += (upperLidFold + upperCrease + lowerLidFold) * faceMaskW;

      const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0024)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0024));
      const yAperture = 1.0 - hermite01((dNormEye - 0.86) / 0.16);
      const apertureMask = xAperture * yAperture;

      if (apertureMask > 0.001) {
        const eyeSurfZ = evalEyeballSurfaceZ(ax, y);
        // ยุบเฉพาะภายในช่องเปิดดวงตาอย่างพอดี (-2.6 มม. หลังผิวลูกตา) ให้มุมหัวตาและหางตาชิดสนิทไม่โป๋
        z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0026, apertureMask * faceMaskW);
      }
    }

    // 5. ริมฝีปาก 3 มิติอวบอิ่มโค้งกระจับชัด (ร่างหน้ากากอิ่มเด่นสไตล์ reference, ร่างปกตินุ่มละมุนไร้ฟันปลา)
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const lipSpanBroad = hermite01((1.06 - uLip) / 0.34);
    const philtrum = THREE.MathUtils.lerp(-0.0011, -0.0009, m) * gauss2(ax, 0.0036, y - (yPart + 0.0105), 0.0065)
      + 0.0007 * gauss2(ax - 0.0052, 0.0030, y - (yPart + 0.0110), 0.0065);

    const upperPuff = THREE.MathUtils.lerp(0.0048, 0.0088, m)
      * gauss(y - (yPart + 0.48 * cupidPeak), Math.max(0.0032, 0.62 * cupidPeak)) * lipSpanBroad;
    const lowerPuff = THREE.MathUtils.lerp(0.0054, 0.0098, m)
      * gauss(y - (yPart - 0.48 * lowerThick), Math.max(0.0036, 0.64 * lowerThick)) * lipSpanBroad;
    // ร่องกลางริมฝีปากกว้างพอดีกับวงกริด (0.0022 ม.) ไม่เกิดคลื่นยับ/ฟันปลา
    const partCrease = THREE.MathUtils.lerp(-0.0020, -0.0026, m) * gauss(y - yPart, 0.0022) * hermite01((1.00 - uLip) / 0.22)
      - 0.0009 * gauss2(ax - mouthHalfW, 0.0065, y - yPart, 0.0072);
    const labiomentalFold = THREE.MathUtils.lerp(-0.0020, -0.0018, m) * gauss2(ax, 0.020, y - (yPart - lowerThick - 0.0065), 0.0075);
    const chinSculpt = THREE.MathUtils.lerp(0.0034, 0.0034, m) * gauss2(ax, 0.0175, y - (HEAD_LANDMARKS.chinY + 0.013), 0.0140);

    const chinMidBlend = gauss(ax, 0.0165) * hermite01((-0.026 - y) / 0.014);
    z = THREE.MathUtils.lerp(z, midZ, chinMidBlend * 0.60 * faceMaskW);
    z += (philtrum + upperPuff + lowerPuff + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0014) * hermite01((y - (yPart - 0.0008)) / 0.0012) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0014) * hermite01((yPart + 0.0008 - y) / 0.0012) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.14), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend);
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend);

  if (Math.abs(aTheta) < 1e-6 || Math.abs(aTheta - Math.PI) < 1e-6) x = 0.0;
  outPos[0] = x; outPos[1] = y; outPos[2] = z;

  if (outZone) {
    const nZone = clamp(hermite01((neckColumnBlend - 0.72) / 0.18), 0.0, 1.0);
    outZone[2] = v >= 0.965 ? 1.0 : nZone;
    outZone[0] = v >= 0.955 ? 0.0 : clamp(1.0 - hermite01((nZone - 0.36) / 0.24), 0.0, 1.0);
  }
}

export function applyAnalyticalExpressionDelta(px, py, pz, zone, mKey, outDelta) {
  outDelta[0] = 0.0; outDelta[1] = 0.0; outDelta[2] = 0.0;
  const neckLock = 1.0 - hermite01((zone[2] - 0.55) / 0.25);
  if (neckLock <= 0.001 || pz < 0.010) return;

  const ax = Math.abs(px), sx = px < 0.0 ? -1.0 : (px > 0.0 ? 1.0 : 0.0);
  const mouthW = 0.0250, dyM = py - HEAD_LANDMARKS.mouthY;

  if (mKey === 'blinkL' || mKey === 'blinkR') {
    if (sx * (mKey === 'blinkL' ? -1.0 : 1.0) <= 0.0) return;
    const rim = evalEyeRimContour(ax, 0.35);
    const spanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.002)) / 0.003)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.002)) / 0.003));
    if (spanX <= 0.001 || py < rim.yLower - 0.003 || py > rim.yUpper + 0.010) return;
    const closedY = rim.yLower + 0.0008;
    const w = clamp(Math.max(
      gauss(py - rim.yUpper, 0.0052) * spanX,
      hermite01((py - rim.yLower) / 0.0022) * (1.0 - hermite01((py - rim.yUpper) / 0.0024)) * spanX
    ), 0.0, 1.0);
    const newY = THREE.MathUtils.lerp(py, closedY, w * 0.95);
    outDelta[1] = (newY - py) * neckLock;
    outDelta[2] = Math.max(0.0, evalEyeballSurfaceZ(ax, newY) + 0.0018 - pz) * w * neckLock;
  } else if (mKey === 'smile') {
    const cornerW = gauss2(ax - mouthW, 0.011, dyM, 0.012);
    const cheekLift = gauss2(ax - 0.038, 0.020, py + 0.012, 0.020);
    outDelta[0] = sx * 0.0024 * cornerW * neckLock;
    outDelta[1] = (0.0042 * cornerW + 0.0018 * cheekLift) * neckLock;
    outDelta[2] = (-0.0012 * cornerW + 0.0016 * cheekLift) * neckLock;
  } else if (mKey === 'smirk') {
    const asym = px >= 0.0 ? 1.0 : 0.22;
    const cornerW = gauss2(ax - mouthW, 0.011, dyM, 0.012) * asym;
    const cheekW = gauss2(ax - 0.038, 0.018, py + 0.010, 0.018) * asym;
    outDelta[0] = sx * 0.0026 * cornerW * neckLock;
    outDelta[1] = (0.0046 * cornerW + 0.0016 * cheekW) * neckLock;
    outDelta[2] = (0.0012 * cheekW - 0.0010 * cornerW) * neckLock;
  } else if (mKey === 'shy') {
    const cornerW = gauss2(ax - mouthW, 0.010, dyM, 0.010);
    outDelta[0] = -sx * 0.0012 * cornerW * neckLock;
    outDelta[1] = -0.0016 * cornerW * neckLock;
    outDelta[2] = 0.0018 * gauss2(ax, 0.012, dyM, 0.008) * neckLock;
  } else if (mKey === 'angry') {
    const browDown = gauss2(ax - 0.022, 0.020, py - 0.030, 0.012);
    outDelta[1] = (-0.0024 * browDown - 0.0020 * gauss2(ax - mouthW, 0.010, dyM, 0.010)) * neckLock;
    outDelta[2] = 0.0010 * browDown * neckLock;
  } else if (mKey === 'openMouth') {
    const jawW = hermite01((HEAD_LANDMARKS.mouthY + 0.0004 - py) / 0.0042) * (1.0 - hermite01((0.052 - pz) / 0.048));
    const upperLift = gauss2(ax, 0.018, py - (HEAD_LANDMARKS.mouthY + 0.0032), 0.0045);
    const slitSpan = hermite01((0.0210 - ax) / 0.0045) * gauss(dyM, 0.0018);
    outDelta[1] = (-0.0088 * jawW + 0.0016 * upperLift) * neckLock;
    outDelta[2] = (-0.0024 * jawW - 0.0138 * slitSpan) * neckLock;
  }
}
