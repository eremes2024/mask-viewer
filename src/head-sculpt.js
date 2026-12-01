import * as THREE from 'three';
import { clamp, createMonotoneSpline, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';

export const HEAD_MORPH_INDEX = {
  maskForm: 0, blinkL: 1, blinkR: 2, smile: 3, smirk: 4, shy: 5, angry: 6, openMouth: 7
};

export const HEAD_MORPH_ORDER = [
  'maskForm', 'blinkL', 'blinkR', 'smile', 'smirk', 'shy', 'angry', 'openMouth'
];

export const HEAD_LANDMARKS = {
  crownY: 0.1240,
  eyeX: 0.0300,
  eyeInnerX: 0.0172,
  eyeOuterX: 0.0428,
  eyeY: 0.0142,
  eyeZ: 0.0765,
  corneaApexZ: 0.0890,
  browY: 0.0320,
  browZ: 0.1035,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1095,
  noseTipZ: 0.1235,
  noseTipY: -0.0168,
  noseTipZNorm: 0.1235,
  noseTipZMask: 0.1230,
  lipCenterY: -0.0488,
  mouthY: -0.0488,
  mouthZNorm: 0.1065,
  mouthZMask: 0.1105,
  chinY: -0.0935,
  earX: 0.0715,
  earY: -0.0030,
  earZ: -0.0160,
  neckBindSeamY: 1.3565
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// แนวโค้งกลางคิ้วธรรมชาติ
export function evalBrowCenterY(ax) {
  const u = clamp((ax - 0.0142) / (0.0472 - 0.0142), 0.0, 1.0);
  return HEAD_LANDMARKS.browY - 0.0014
    + 0.0035 * Math.sin(Math.pow(u, 0.78) * Math.PI)
    - 0.0014 * Math.pow(Math.max(0.0, u - 0.64) / 0.36, 1.5);
}

// เส้นขอบริมฝีปากโค้งมนสมจริง (ซิงก์ตรงกับ Per-Pixel Lip Shader ใน src/head-hair.js)
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0205, 0.0242, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.0004, 0.0009, m)
    * hermite01((uLip - 0.45) / 0.55)
    * gauss(uLip - 0.92, 0.38);
  const yPart = HEAD_LANDMARKS.lipCenterY + cornerLift;

  const bowDip = THREE.MathUtils.lerp(0.12, 0.14, m);
  const bowLobe = THREE.MathUtils.lerp(0.11, 0.14, m);
  const upperArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, uLip), 1.95)), 0.58);
  const lowerArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, uLip), 2.15)), 0.55);
  const upperShape = (1.0 - bowDip * gauss(ax, 0.0042) + bowLobe * gauss(ax - 0.0064, 0.0062)) * upperArch;
  const lowerShape = (1.0 + 0.06 * gauss(ax - 0.0052, 0.0080)) * lowerArch;

  const cupidPeak = THREE.MathUtils.lerp(0.0052, 0.0088, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0066, 0.0108, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ฐานใบหน้าด้านข้าง (คงความเรียบเนียนช่วงหน้าผากและเว้ากระชับใต้คางรับลำคอเรียวแบบผู้หญิง)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.108, -0.100, -0.092, -0.082, -0.066, -0.048, -0.020, 0.014, 0.036, 0.062, 0.1240],
  [ 0.0390, 0.0470, 0.0740, 0.0925, 0.0980, 0.1016, 0.1032, 0.1025, 0.1032, 0.1028, 0.1025]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.108, -0.100, -0.091, -0.081, -0.065, -0.048, -0.020, 0.014, 0.036, 0.062, 0.1220],
  [ 0.0390, 0.0475, 0.0745, 0.0930, 0.0985, 0.1020, 0.1035, 0.1025, 0.1028, 0.1022, 0.1018]
);

// โปรไฟล์กึ่งกลางใบหน้า (ใต้คางเว้ากระชับเข้าคอ -> คางมน -> ร่องใต้ปาก -> ปาก -> จมูกเชิดมนละมุน -> ดั้งเว้าอ่อน -> หน้าผาก)
const _spMidZNorm = createMonotoneSpline(
  [-0.108, -0.100, -0.092, -0.082, -0.064, -0.0540, -0.0488, -0.0436, -0.0350, -0.0268, -0.0168, 0.0035, 0.0155, 0.0240, 0.0350, 0.0620, 0.1240],
  [ 0.0390, 0.0475, 0.0775, 0.0950, 0.0975, 0.1026, 0.1020, 0.1030, 0.1028, 0.1055, 0.1225, 0.1112, 0.1052, 0.1022, 0.1035, 0.1028, 0.1025]
);
const _spMidZMask = createMonotoneSpline(
  [-0.108, -0.100, -0.091, -0.081, -0.063, -0.0542, -0.0488, -0.0434, -0.0348, -0.0265, -0.0165, 0.0038, 0.0155, 0.0240, 0.0350, 0.0620, 0.1220],
  [ 0.0390, 0.0480, 0.0780, 0.0955, 0.0980, 0.1032, 0.1024, 0.1036, 0.1032, 0.1058, 0.1222, 0.1110, 0.1050, 0.1020, 0.1030, 0.1022, 0.1018]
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

// แนวสันกรามมนุษย์ผู้หญิงโค้งเรียวรับคางมนสู่ใต้ใบหู
export function jawLineCurveFn(th, m = 0.0) {
  const yChinTip = THREE.MathUtils.lerp(HEAD_LANDMARKS.chinY, HEAD_LANDMARKS.chinY + 0.0010, m);
  const curveFront = Math.pow(hermite01(th / 1.38), 1.35);
  const curveRear = hermite01((th - 1.18) / 0.72);
  return yChinTip + THREE.MathUtils.lerp(0.0320, 0.0335, m) * curveFront + 0.0175 * curveRear;
}

// พิกัดผิวลูกตาจริง (ตรงกับ radius = 0.0132, scale = [1.02, 0.98, 0.94] ใน app.js)
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.02;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 0.98;
  const r2 = 0.0133 * 0.0133 - dx * dx - dy * dy;
  return r2 <= 0.0 ? HEAD_LANDMARKS.eyeZ : HEAD_LANDMARKS.eyeZ + Math.sqrt(r2) * 0.94;
}

// เส้นขอบดวงตาอัลมอนด์ผู้หญิงธรรมชาติ (กว้าง ~25.6 มม. สูง ~9.7 มม. สอดคล้องกับลูกตาจริงและภาพต้นแบบ)
export function evalEyeRimContour(ax, m = 0.0) {
  const u = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinUpper = Math.sin(Math.PI * Math.pow(u, 0.80));
  const sinLower = Math.sin(Math.PI * Math.pow(u, 1.10));
  const yBase = HEAD_LANDMARKS.eyeY - 0.0007 + THREE.MathUtils.lerp(0.0017, 0.0024, m) * hermite01(u);
  const yUpper = yBase + THREE.MathUtils.lerp(0.0056, 0.0058, m) * Math.pow(sinUpper, 0.85);
  const yLower = yBase - THREE.MathUtils.lerp(0.0041, 0.0042, m) * Math.pow(sinLower, 0.92);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower)) + 0.0016;
  return { u, yBase, yUpper, yLower, zRim };
}

function warpFaceY(yLin, yMin, yMax) {
  const fn = (u) => u
    - 0.40 * 0.018 * Math.tanh((u - HEAD_LANDMARKS.eyeY) / 0.018)
    - 0.48 * 0.015 * Math.tanh((u - HEAD_LANDMARKS.lipCenterY) / 0.015);
  const fMin = fn(yMin), fMax = fn(yMax);
  const t = (fn(yLin) - fMin) / Math.max(1e-6, fMax - fMin);
  return yMin + t * (yMax - yMin);
}

// โครงสร้างกะโหลกมนุษย์ผู้หญิงทรงรีสมบูรณ์ + ใบหน้า/ตา/ปากกายวิภาคไร้รอยขั้นและไร้จุดแหลม
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12);

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = 1.4285 + (0.018 + (1.0 - scaleCur) * 0.120);
  const yCrown = THREE.MathUtils.lerp(HEAD_LANDMARKS.crownY, 0.1220, m);
  const yC = 0.024;
  const zC = -0.008;
  const ryCranium = yCrown - yC;
  const yNeckBot = (HEAD_LANDMARKS.neckBindSeamY - anchorY) / scaleCur;

  if (v <= 1e-6) {
    outPos[0] = 0.0; outPos[1] = yCrown; outPos[2] = zC;
    if (outZone) { outZone[0] = 1.0; outZone[1] = 0.0; outZone[2] = 0.0; }
    return;
  }

  const vDome = clamp(v / 0.22, 0.0, 1.0);
  const ySplit = yCrown - 0.046;
  const yUpperDome = yCrown - 0.046 * (1.0 - Math.cos(vDome * Math.PI * 0.5));
  const yLowerLin = ySplit - (ySplit - yNeckBot) * clamp((v - 0.22) / 0.78, 0.0, 1.0);
  const domeBlend = hermite01((v - 0.16) / 0.12);
  const yLin = THREE.MathUtils.lerp(yUpperDome, yLowerLin, domeBlend);
  const y = warpFaceY(yLin, yNeckBot, yCrown);

  const yJawLine = jawLineCurveFn(th, m);
  const neckColumnBlend = hermite01((yJawLine - y) / 0.0175);

  // 1. ทรงรีกะโหลกมนุษย์แท้ (Pure Smooth Cranial Ellipsoid) เชื่อมต่อโครงหน้ารูปไข่อ่อนหวานไร้ขั้นและไร้ยอดแหลม
  const ellipU = clamp((y - yC) / ryCranium, 0.0, 1.0);
  const domeSin = Math.sqrt(Math.max(0.0, 1.0 - ellipU * ellipU));
  const cranBlend = hermite01((y - 0.028) / 0.044);

  const rxBase = THREE.MathUtils.lerp(0.0734, 0.0718, m);
  const templeTaper = -0.0018 * gauss(y - 0.028, 0.024);
  const cheekOval = THREE.MathUtils.lerp(0.0036, 0.0032, m) * gauss(y + 0.003, 0.026);
  const lowerT = hermite01((-0.008 - y) / 0.084);
  const jawOvalTaper = THREE.MathUtils.lerp(0.0438, 0.0450, m) * Math.pow(lowerT, 1.26);
  const jawSideWeight = 0.84 + 0.16 * frontW;
  const rxFace = rxBase + templeTaper + cheekOval - jawOvalTaper * jawSideWeight;
  const rxCran = rxBase * domeSin;
  const rxHead = THREE.MathUtils.lerp(rxFace, rxCran, cranBlend);

  const occiputBase = THREE.MathUtils.lerp(0.0975, 0.0955, m) + 0.0028 * gauss(y - 0.015, 0.042);
  const napeIn = hermite01((-0.032 - y) / 0.048);
  const rzBackLower = THREE.MathUtils.lerp(occiputBase, 0.047 / scaleCur, napeIn);
  const rzCranBack = occiputBase * domeSin;
  const rzBack = THREE.MathUtils.lerp(rzBackLower, rzCranBack, cranBlend);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const sideJawRecess = 0.0118 * Math.pow(hermite01((-0.048 - y) / 0.044), 1.15) * Math.pow(sinA, 1.25);
  const rzFrontFace = Math.max(0.034, (cheekBaseZ - zC) * 0.992 - sideJawRecess);
  const rzCranFront = THREE.MathUtils.lerp(0.1105, 0.1095, m) * domeSin;
  const rzFront = THREE.MathUtils.lerp(rzFrontFace, rzCranFront, cranBlend);

  const seamLock = hermite01((v - 0.94) / 0.06);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, HEAD_LANDMARKS.neckBindSeamY + 0.055);
  const rSeamW = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter) * THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const scmW = 0.0012 * gauss(th - (0.38 + 0.85 * clamp((y + 0.110) / 0.045, 0.0, 1.0)), 0.28) * (1.0 - seamLock) * frontW;
  const rxNeckW = THREE.MathUtils.lerp(0.0462, 0.0456, m) + scmW;
  const rzNeckW = THREE.MathUtils.lerp(0.0434, 0.0428, m) + scmW;
  const rNeckW = THREE.MathUtils.lerp(1.0 / Math.hypot(sinA / rxNeckW, cosA / rzNeckW), rSeamW, seamLock);
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = zC + cosA * (cosA >= 0.0 ? rzFront : rzBack);

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - 0.056) / 0.026)) * (1.0 - neckColumnBlend);

  if (faceMaskW > 0.0005) {
    // 2. หน้าผาก แก้ม และเนินคิ้วนุ่มนวล
    const foreheadDome = 0.0022 * gauss2(ax, 0.046, y - 0.052, 0.024);
    const browYAtX = evalBrowCenterY(ax);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0465) / 0.0055));
    const browBone = THREE.MathUtils.lerp(0.0014, 0.0011, m) * gauss2(ax - 0.029, 0.024, y - 0.032, 0.011);
    const maskBrowFilm = m * 0.0009 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabella = 0.0008 * gauss2(ax, 0.013, y - 0.033, 0.010) - 0.0015 * gauss2(ax, 0.014, y - 0.022, 0.009);
    const cheekApple = THREE.MathUtils.lerp(0.0054, 0.0050, m) * gauss2(ax - 0.036, 0.025, y + 0.010, 0.026);
    const malarHigh = THREE.MathUtils.lerp(0.0024, 0.0028, m) * gauss2(ax - 0.050, 0.022, y - 0.001, 0.022);
    const buccalSoft = THREE.MathUtils.lerp(0.0012, 0.0010, m) * gauss2(ax - 0.038, 0.024, y + 0.040, 0.026);
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh + buccalSoft * 0.45) * faceMaskW;
    x += signX * (0.0016 * gauss2(ax - 0.054, 0.022, y + 0.003, 0.026) + buccalSoft * 0.20) * faceMaskW;

    // 3. สันจมูกและปลายจมูกโค้งมนละมุนตามสัดส่วนผู้หญิง
    const bridgeHalfW = 0.0062 + 0.0020 * gauss(y + 0.0168, 0.0105) + 0.0014 * hermite01((0.022 - y) / 0.038);
    const noseRidgeW = gauss(ax, bridgeHalfW) * hermite01((0.030 - y) / 0.015) * (1.0 - hermite01((-0.0285 - y) / 0.0080));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const alarCx = THREE.MathUtils.lerp(0.0108, 0.0106, m);
    const tipDome = THREE.MathUtils.lerp(0.0018, 0.0020, m) * gauss2(ax, 0.0076, y + 0.0164, 0.0072);
    const alarWing = THREE.MathUtils.lerp(0.0036, 0.0034, m) * gauss2(ax - alarCx, 0.0050, y + 0.0208, 0.0054);
    const alarCrease = THREE.MathUtils.lerp(-0.0009, -0.0006, m) * gauss2(ax - (alarCx + 0.0042), 0.0038, y + 0.0204, 0.0060);
    const nostrilPocket = THREE.MathUtils.lerp(-0.0020, -0.0016, m) * gauss2(ax - 0.0065, 0.0032, y + 0.0250, 0.0028);
    z += (tipDome + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    x += signX * (0.0011 * gauss2(ax - alarCx, 0.0046, y + 0.0208, 0.0054)) * faceMaskW;

    // 4. เบ้าตาและเปลือกตาผู้หญิงสมจริง (หุ้มเฉพาะเหนือทรงกลมลูกตาจริง ไม่ดันผิวหางตา/ขมับปูดแหลม)
    const rim = evalEyeRimContour(ax, m);
    const eyeSocketSoft = gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0185, y - (HEAD_LANDMARKS.eyeY + 0.0015), 0.0125);
    z -= 0.0046 * eyeSocketSoft * faceMaskW;

    const dxEye = (ax - HEAD_LANDMARKS.eyeX) / 0.0142;
    const dyEye = (y - HEAD_LANDMARKS.eyeY) / 0.0112;
    const rEye2 = dxEye * dxEye + dyEye * dyEye;

    if (rEye2 < 2.25) {
      const rEye = Math.sqrt(rEye2);
      const lidWrapW = Math.exp(-rEye2 * 1.15) * hermite01((2.25 - rEye2) / 0.95);
      const insideBallW = hermite01((1.05 - rEye) / 0.35);
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y);
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0012, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      const desiredLidZ = eyeSurfZ + (y >= eyeOpenMid ? 0.0019 : 0.0015);
      z = THREE.MathUtils.lerp(z, desiredLidZ, lidWrapW * insideBallW * 0.78 * faceMaskW);

      const lidSpanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0020)) / 0.0045)
        * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0020)) / 0.0045));
      const upperLidFold = 0.00085 * gauss(y - (rim.yUpper + 0.0018), 0.0032) * lidSpanX;
      const upperCrease = THREE.MathUtils.lerp(-0.0008, -0.0005, m) * gauss(y - (rim.yUpper + 0.0044), 0.0028) * lidSpanX;
      const lowerLidFold = 0.0006 * gauss(y - (rim.yLower - 0.0018), 0.0030) * lidSpanX;
      z += (upperLidFold + upperCrease + lowerLidFold) * faceMaskW;

      const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0028)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0028));
      const yAperture = 1.0 - hermite01((dNormEye - 0.72) / 0.32);
      const apertureMask = xAperture * yAperture;

      if (apertureMask > 0.001) {
        z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0028, apertureMask * faceMaskW);
      }
    }

    // 5. ริมฝีปาก 3 มิติทรงโค้งมนละมุน (ร่างปกตินุ่มธรรมชาติไม่แหลม | ร่างหน้ากากพองอิ่มโค้งบวมธรรมชาติ)
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const lipSpanBroad = hermite01((1.05 - uLip) / 0.36);
    const philtrum = THREE.MathUtils.lerp(-0.0010, -0.0008, m) * gauss2(ax, 0.0038, y - (yPart + 0.0105), 0.0065)
      + 0.0006 * gauss2(ax - 0.0050, 0.0032, y - (yPart + 0.0110), 0.0065);

    const uUpperNorm = cupidPeak > 0.0005 ? (y - yPart) / (cupidPeak * 1.16) : -1.0;
    const uLowerNorm = lowerThick > 0.0005 ? (yPart - y) / (lowerThick * 1.16) : -1.0;
    const upperPillow = (uUpperNorm > 0.0 && uUpperNorm < 1.0)
      ? Math.pow(Math.sin(uUpperNorm * Math.PI), 0.70) : 0.0;
    const lowerPillow = (uLowerNorm > 0.0 && uLowerNorm < 1.0)
      ? Math.pow(Math.sin(uLowerNorm * Math.PI), 0.68) : 0.0;

    const lipRoundFalloff = Math.pow(Math.max(0.0, 1.0 - Math.pow(Math.min(1.0, uLip), 2.0)), 0.52);
    const upperPuff = THREE.MathUtils.lerp(0.0036, 0.0070, m) * upperPillow * lipRoundFalloff
      + THREE.MathUtils.lerp(0.0010, 0.0022, m) * gauss(y - (yPart + 0.50 * cupidPeak), Math.max(0.0042, 0.78 * cupidPeak)) * lipSpanBroad;
    const lowerPuff = THREE.MathUtils.lerp(0.0034, 0.0076, m) * lowerPillow * lipRoundFalloff
      + THREE.MathUtils.lerp(0.0010, 0.0026, m) * gauss(y - (yPart - 0.52 * lowerThick), Math.max(0.0046, 0.80 * lowerThick)) * lipSpanBroad;

    const partCrease = THREE.MathUtils.lerp(-0.0012, -0.0016, m) * gauss(y - yPart, 0.0020) * hermite01((0.94 - uLip) / 0.26)
      - 0.0006 * gauss2(ax - mouthHalfW, 0.0068, y - yPart, 0.0068);
    const labiomentalFold = THREE.MathUtils.lerp(-0.0026, -0.0022, m) * gauss2(ax, 0.020, y - (yPart - lowerThick - 0.0075), 0.0075);
    const chinSculpt = THREE.MathUtils.lerp(0.0032, 0.0032, m) * gauss2(ax, 0.0155, y - (HEAD_LANDMARKS.chinY + 0.012), 0.0135);

    const chinMidBlend = gauss(ax, 0.0155) * hermite01((-0.028 - y) / 0.016);
    z = THREE.MathUtils.lerp(z, midZ, chinMidBlend * 0.52 * faceMaskW);
    z += (philtrum + upperPuff + lowerPuff + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0014) * hermite01((y - (yPart - 0.0008)) / 0.0012) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0014) * hermite01((yPart + 0.0008 - y) / 0.0012) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.14), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  const submentalHollow = gauss(y - (yJawLine - 0.0065), 0.0085) * frontW * (1.0 - seamLock);
  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend) - signX * 0.0022 * submentalHollow * sinA;
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend) - 0.0048 * submentalHollow * Math.max(0.0, cosA);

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
    const jawX = gauss(ax, 0.044);
    const jawY = hermite01((HEAD_LANDMARKS.mouthY + 0.0020 - py) / 0.0155);
    const jawZ = 1.0 - hermite01((0.045 - pz) / 0.055);
    const jawW = jawX * jawY * jawZ;
    const upperLift = gauss2(ax, 0.020, py - (HEAD_LANDMARKS.mouthY + 0.0046), 0.0065);
    const slitSpan = hermite01((0.0205 - ax) / 0.0065) * gauss(dyM, 0.0034);
    outDelta[1] = (-0.0082 * jawW + 0.0018 * upperLift) * neckLock;
    outDelta[2] = (-0.0020 * jawW - 0.0052 * slitSpan) * neckLock;
  }
}
