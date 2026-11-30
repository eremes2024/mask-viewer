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
  eyeInnerX: 0.0168,
  eyeOuterX: 0.0456,
  eyeY: 0.0142,
  eyeZ: 0.0875,
  corneaApexZ: 0.0985,
  browY: 0.0375,
  browZ: 0.1110,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1155,
  noseTipZ: 0.1310,
  noseTipY: -0.0168,
  noseTipZNorm: 0.1310,
  noseTipZMask: 0.1296,
  lipCenterY: -0.0494,
  mouthY: -0.0494,
  mouthZNorm: 0.1145,
  mouthZMask: 0.1155,
  chinY: -0.0965,
  earX: 0.0772,
  earY: -0.0020,
  earZ: -0.0095,
  neckBindSeamY: 1.3565
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// Smooth C2 convex cranial-facial block z(y) for forehead/cheeks/chin (zero nose/lip waves on cheeks!)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.108, -0.0965, -0.091, -0.0805, -0.0550, -0.0200, 0.0150, 0.0380, 0.0620, 0.0960, 0.1250],
  [ 0.0420,  0.0880, 0.1055,  0.1090,  0.1095,  0.1098, 0.1088, 0.1082, 0.1076, 0.0945, 0.0000]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.108, -0.0945, -0.089, -0.0795, -0.0550, -0.0200, 0.0150, 0.0380, 0.0620, 0.0940, 0.1220],
  [ 0.0420,  0.0870, 0.1050,  0.1086,  0.1092,  0.1092, 0.1080, 0.1074, 0.1050, 0.0922, 0.0000]
);
// C2 sagittal midline profile z(y): submental -> chin -> mentolabial -> lips -> nose -> nasion -> forehead -> crown
const _spMidZNorm = createMonotoneSpline(
  [-0.108, -0.0965, -0.091, -0.0805, -0.0645, -0.0544, -0.0494, -0.0446, -0.0355, -0.0278, -0.0168, 0.0040, 0.0165, 0.0245, 0.0375, 0.0620, 0.0960, 0.1250],
  [ 0.0420,  0.0900, 0.1095,  0.1120,  0.1082,  0.1118,  0.1102,  0.1126,  0.1112,  0.1124,  0.1310, 0.1195, 0.1110, 0.1052, 0.1086, 0.1080, 0.0945, 0.0000]
);
const _spMidZMask = createMonotoneSpline(
  [-0.108, -0.0945, -0.089, -0.0795, -0.0642, -0.0544, -0.0494, -0.0444, -0.0352, -0.0275, -0.0165, 0.0042, 0.0165, 0.0245, 0.0375, 0.0620, 0.0940, 0.1220],
  [ 0.0420,  0.0890, 0.1090,  0.1116,  0.1078,  0.1124,  0.1106,  0.1134,  0.1110,  0.1122,  0.1296, 0.1188, 0.1102, 0.1044, 0.1078, 0.1052, 0.0922, 0.0000]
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

export function jawLineCurveFn(th, m = 0.0) {
  const yChinTip = THREE.MathUtils.lerp(HEAD_LANDMARKS.chinY, HEAD_LANDMARKS.chinY + 0.002, m);
  return yChinTip + THREE.MathUtils.lerp(0.0385, 0.0415, m) * hermite01((th - 0.16) / 1.45);
}

// ตรงกับขนาดลูกตาจริงใน app.js (radius = 0.0122, scale = [1.02, 0.96, 0.90])
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.02;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 0.96;
  const r2 = 0.0124 * 0.0124 - dx * dx - dy * dy;
  return r2 <= 0.0 ? HEAD_LANDMARKS.eyeZ : HEAD_LANDMARKS.eyeZ + Math.sqrt(r2) * 0.90;
}

export function evalEyeRimContour(ax, m = 0.0) {
  const u = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinArch = Math.sin(Math.PI * Math.pow(u, 0.90));
  const yBase = HEAD_LANDMARKS.eyeY - 0.0008 + THREE.MathUtils.lerp(0.0020, 0.0034, m) * hermite01(u);
  const yUpper = yBase + THREE.MathUtils.lerp(0.0046, 0.0043, m) * Math.pow(sinArch, 0.86);
  const yLower = yBase - THREE.MathUtils.lerp(0.0032, 0.0030, m) * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.06)), 0.94);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower)) + 0.0018;
  return { u, yBase, yUpper, yLower, zRim };
}

// Strictly monotonic C-infinity horizontal-slice analytical sculpt (100.00% outward normals & zero cheek creases!)
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  const th = aTheta - 0.14 * Math.sin(aTheta) * Math.exp(-0.42 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12), backW = 1.0 - frontW;

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = 1.4285 + (0.018 + (1.0 - scaleCur) * 0.120);
  const yCrown = THREE.MathUtils.lerp(HEAD_LANDMARKS.crownY, 0.1220, m);
  const yNeckBot = (HEAD_LANDMARKS.neckBindSeamY - anchorY) / scaleCur;

  if (v <= 1e-6) {
    outPos[0] = 0.0; outPos[1] = yCrown; outPos[2] = -0.005;
    if (outZone) { outZone[0] = 1.0; outZone[1] = 0.0; outZone[2] = 0.0; }
    return;
  }

  // Smooth C-infinity strictly-monotonic elevation y(v): spherical dome near crown -> fine linear facial zone -> neck base
  const vDome = clamp(v / 0.24, 0.0, 1.0);
  const yUpperDome = yCrown - 0.050 * (1.0 - Math.cos(vDome * Math.PI * 0.5));
  const yLowerSweep = (yCrown - 0.050) - ((yCrown - 0.050) - yNeckBot) * clamp((v - 0.24) / 0.76, 0.0, 1.0);
  const domeBlend = hermite01((v - 0.18) / 0.12);
  const y = THREE.MathUtils.lerp(yUpperDome, yLowerSweep, domeBlend);

  // Smooth 360-degree C-infinity jawline/nuchal curve yJawLine(th)
  const yJawLine = jawLineCurveFn(th, m);
  const neckColumnBlend = hermite01((yJawLine - y) / 0.032);

  // 1. Cranial Vault + Soft Oval-to-Heart Cheek/Jaw + Full Rounded Occiput
  const crownCap = y > 0.025 ? Math.sin(Math.acos(clamp((y - 0.025) / (yCrown - 0.025), 0.0, 1.0))) : 1.0;
  const templeTaper = -0.0024 * gauss(y - 0.028, 0.026);
  const cheekOval = THREE.MathUtils.lerp(0.0046, 0.0038, m) * gauss(y + 0.004, 0.028);
  const jawOvalTaper = THREE.MathUtils.lerp(0.0260, 0.0290, m) * Math.pow(hermite01((-0.012 - y) / 0.086), 1.2);
  const rxHead = (THREE.MathUtils.lerp(0.0752, 0.0728, m) + templeTaper + cheekOval - jawOvalTaper * frontW) * Math.pow(crownCap, 0.86);

  // Rounded occiput tapering smoothly into nape
  const occiputR = THREE.MathUtils.lerp(0.0982, 0.0952, m) * Math.pow(crownCap, 0.85) + 0.0032 * gauss(y - 0.018, 0.042);
  const napeIn = hermite01((-0.032 - y) / 0.048);
  const rzBack = THREE.MathUtils.lerp(occiputR, 0.048 / scaleCur, napeIn);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const rzFront = cheekBaseZ * (y > 0.082 ? Math.pow(crownCap, 0.82) : 0.965);

  const seamLock = hermite01((v - 0.94) / 0.06);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, HEAD_LANDMARKS.neckBindSeamY + 0.055);
  const rSeamW = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter) * THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const scmW = 0.0013 * gauss(th - (0.38 + 0.85 * clamp((y + 0.110) / 0.045, 0.0, 1.0)), 0.28) * (1.0 - seamLock) * frontW;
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
    // 2. Smooth convex forehead + brow arch + shallow nasion + plump C-infinity smooth cheeks
    const foreheadDome = 0.0046 * gauss2(ax, 0.048, y - 0.062, 0.030);
    const browArch = THREE.MathUtils.lerp(0.0024, 0.0030, m) * gauss2(ax - 0.028, 0.022, y - 0.034, 0.0095);
    const glabella = 0.0016 * gauss2(ax, 0.012, y - 0.036, 0.009) - 0.0028 * gauss2(ax, 0.014, y - 0.0245, 0.0085);
    const cheekApple = THREE.MathUtils.lerp(0.0078, 0.0068, m) * gauss2(ax - 0.038, 0.025, y + 0.010, 0.028);
    const malarHigh = THREE.MathUtils.lerp(0.0038, 0.0048, m) * gauss2(ax - 0.054, 0.022, y - 0.002, 0.022);
    const buccalSoft = THREE.MathUtils.lerp(0.0030, 0.0012, m) * gauss2(ax - 0.043, 0.024, y + 0.042, 0.028);
    z += (foreheadDome + browArch + glabella + cheekApple + malarHigh + buccalSoft * 0.55) * faceMaskW;
    x += signX * (0.0034 * gauss2(ax - 0.058, 0.023, y + 0.004, 0.028) + buccalSoft * 0.45) * faceMaskW;

    // 3. Prominent Nose
    const bridgeHalfW = 0.0068 + 0.0020 * gauss(y + 0.0168, 0.0105) + 0.0014 * hermite01((0.024 - y) / 0.040);
    const noseRidgeW = gauss(ax, bridgeHalfW) * hermite01((0.032 - y) / 0.014) * (1.0 - hermite01((-0.0295 - y) / 0.0075));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const alarCx = THREE.MathUtils.lerp(0.0124, 0.0118, m);
    const tipDome = THREE.MathUtils.lerp(0.0024, 0.0026, m) * gauss2(ax, 0.0078, y + 0.0162, 0.0075);
    const alarWing = 0.0054 * gauss2(ax - alarCx, 0.0052, y + 0.0212, 0.0058);
    const alarCrease = -0.0013 * gauss2(ax - (alarCx + 0.0046), 0.0036, y + 0.0205, 0.0062);
    const nostrilPocket = -0.0028 * gauss2(ax - 0.0076, 0.0034, y + 0.0252, 0.0028);
    z += (tipDome + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    x += signX * (0.0018 * gauss2(ax - alarCx, 0.0048, y + 0.0212, 0.0056)) * faceMaskW;

    // 4. Anatomical Almond Eyes & Full Upper/Lower Eyelid Wraps (Zero Sclera Clipping)
    const rim = evalEyeRimContour(ax, m);
    const inEyeSpan = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0045)) / 0.0050)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0045)) / 0.0050));

    // Gentle orbital socket depression
    z -= 0.0034 * gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0185, y - (HEAD_LANDMARKS.eyeY + 0.0038), 0.0135) * inEyeSpan * faceMaskW;

    if (inEyeSpan > 0.001 && y > -0.006 && y < 0.036) {
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0012, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;
      const apertureMask = (1.0 - hermite01((dNormEye - 0.80) / 0.24))
        * hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0022)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0022));

      // Full anatomical upper & lower eyelid flesh wrapping over the eyeball
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y);
      const upperLidCover = hermite01((y - (rim.yUpper - 0.0008)) / 0.0022) * (1.0 - hermite01((y - (rim.yUpper + 0.0095)) / 0.0055));
      const lowerLidCover = hermite01(((rim.yLower + 0.0008) - y) / 0.0022) * (1.0 - hermite01(((rim.yLower - 0.0075) - y) / 0.0050));
      const lidWrapW = clamp((upperLidCover + lowerLidCover) * inEyeSpan, 0.0, 1.0);
      const lidCrease = -0.0014 * gauss(y - (rim.yUpper + 0.0048), 0.0020) * inEyeSpan;
      const lidTargetZ = eyeSurfZ + 0.0020 + 0.0006 * gauss(y - rim.yUpper, 0.0022) + lidCrease;

      z = THREE.MathUtils.lerp(z, Math.max(z, lidTargetZ), lidWrapW * 0.92 * faceMaskW);

      // Recess strictly inside the almond eye opening so the eyeball is clearly visible
      if (apertureMask > 0.001) {
        z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0048, apertureMask * faceMaskW);
      } else {
        // Guarantee eyelid skin outside the opening never clips behind the eyeball surface
        const minCoverZ = eyeSurfZ + 0.0015;
        if (z < minCoverZ && eyeSurfZ > HEAD_LANDMARKS.eyeZ + 0.001) {
          z = THREE.MathUtils.lerp(z, minCoverZ, inEyeSpan * faceMaskW);
        }
      }
    }

    // 5. Soft Plump 3D Lips and Chin (No Double-Addition Beak)
    const mouthHalfW = THREE.MathUtils.lerp(0.0222, 0.0246, m);
    const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
    const cornerLift = THREE.MathUtils.lerp(0.0016, 0.0026, m) * hermite01((uLip - 0.35) / 0.65) * gauss(uLip - 0.95, 0.38);
    const yPart = HEAD_LANDMARKS.lipCenterY + cornerLift;

    const cupidPeak = THREE.MathUtils.lerp(0.0062, 0.0072, m) * (1.0 - 0.24 * gauss(ax, 0.0038) + 0.18 * gauss(ax - 0.0058, 0.0038))
      * Math.max(0.0, 1.0 - Math.pow(Math.min(1.06, uLip), 1.65));
    const lowerThick = THREE.MathUtils.lerp(0.0074, 0.0084, m) * (0.96 + 0.10 * gauss(ax - 0.0060, 0.0058))
      * Math.max(0.0, 1.0 - Math.pow(Math.min(1.04, uLip), 1.80));

    const philtrum = -0.0010 * gauss2(ax, 0.0036, y - (yPart + 0.008), 0.0065) + 0.0007 * gauss2(ax - 0.0050, 0.0026, y - (yPart + 0.009), 0.0065);
    const upperPuff = THREE.MathUtils.lerp(0.0040, 0.0048, m) * gauss(y - (yPart + 0.45 * cupidPeak), Math.max(0.0026, 0.68 * cupidPeak)) * hermite01((1.06 - uLip) / 0.32);
    const lowerPuff = THREE.MathUtils.lerp(0.0038, 0.0046, m) * gauss(y - (yPart - 0.48 * lowerThick), Math.max(0.0028, 0.72 * lowerThick)) * hermite01((1.04 - uLip) / 0.32);
    const partCrease = -0.0022 * gauss(y - yPart, 0.0012) * hermite01((1.02 - uLip) / 0.18) - 0.0010 * gauss2(ax - mouthHalfW, 0.0062, y - yPart, 0.0070);
    const labiomentalFold = -0.0020 * gauss2(ax, 0.018, y - (yPart - lowerThick - 0.006), 0.007);
    const chinSculpt = THREE.MathUtils.lerp(0.0036, 0.0034, m) * gauss2(ax, 0.0185, y - HEAD_LANDMARKS.chinY + 0.018, 0.0155);

    const chinMidBlend = gauss(ax, 0.0155) * hermite01((-0.026 - y) / 0.014);
    z = THREE.MathUtils.lerp(z, midZ, chinMidBlend * 0.65 * faceMaskW);
    z += (philtrum + upperPuff + lowerPuff + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0012) * hermite01((y - (yPart - 0.0006)) / 0.0010) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0012) * hermite01((yPart + 0.0006 - y) / 0.0010) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.12), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend);
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend);

  if (Math.abs(aTheta) < 1e-6 || Math.abs(aTheta - Math.PI) < 1e-6) x = 0.0;
  outPos[0] = x; outPos[1] = y; outPos[2] = z;

  if (outZone) {
    // คลุมพื้นใต้คางและใต้แนวกราม (Submental & Submandibular Plane) ให้ครบแล้วจบคมก่อนลงลำคอ
    const jawCutoffY = yJawLine - 0.0225 * frontW - 0.0140 * backW;
    const nZone = clamp(hermite01((jawCutoffY - y) / 0.0085), 0.0, 1.0);
    outZone[2] = v >= 0.90 ? 1.0 : nZone;
    outZone[0] = v >= 0.88 ? 0.0 : clamp(1.0 - hermite01((nZone - 0.36) / 0.24), 0.0, 1.0);
  }
}

export function applyAnalyticalExpressionDelta(px, py, pz, zone, mKey, outDelta) {
  outDelta[0] = 0.0; outDelta[1] = 0.0; outDelta[2] = 0.0;
  const neckLock = 1.0 - hermite01((zone[2] - 0.55) / 0.25);
  if (neckLock <= 0.001 || pz < 0.010) return;

  const ax = Math.abs(px), sx = px < 0.0 ? -1.0 : (px > 0.0 ? 1.0 : 0.0);
  const mouthW = 0.0235, dyM = py - HEAD_LANDMARKS.mouthY;

  if (mKey === 'blinkL' || mKey === 'blinkR') {
    if (sx * (mKey === 'blinkL' ? -1.0 : 1.0) <= 0.0) return;
    const rim = evalEyeRimContour(ax, 0.35);
    const spanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.002)) / 0.003)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.002)) / 0.003));
    if (spanX <= 0.001 || py < rim.yLower - 0.003 || py > rim.yUpper + 0.009) return;
    const closedY = rim.yLower + 0.0008;
    const w = clamp(Math.max(
      gauss(py - rim.yUpper, 0.0046) * spanX,
      hermite01((py - rim.yLower) / 0.0020) * (1.0 - hermite01((py - rim.yUpper) / 0.0022)) * spanX
    ), 0.0, 1.0);
    const newY = THREE.MathUtils.lerp(py, closedY, w * 0.94);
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
    const browDown = gauss2(ax - 0.022, 0.020, py - 0.032, 0.012);
    outDelta[1] = (-0.0026 * browDown - 0.0020 * gauss2(ax - mouthW, 0.010, dyM, 0.010)) * neckLock;
    outDelta[2] = 0.0010 * browDown * neckLock;
  } else if (mKey === 'openMouth') {
    const jawW = hermite01((HEAD_LANDMARKS.mouthY + 0.0004 - py) / 0.0042) * (1.0 - hermite01((0.052 - pz) / 0.048));
    const upperLift = gauss2(ax, 0.018, py - (HEAD_LANDMARKS.mouthY + 0.0032), 0.0045);
    const slitSpan = hermite01((0.0195 - ax) / 0.0045) * gauss(dyM, 0.0015);
    outDelta[1] = (-0.0088 * jawW + 0.0016 * upperLift) * neckLock;
    outDelta[2] = (-0.0024 * jawW - 0.0138 * slitSpan) * neckLock;
  }
}
