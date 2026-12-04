import * as THREE from 'three';
import { clamp, createMonotoneSpline, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';

export const HEAD_MORPH_INDEX = {
  maskForm: 0, blinkL: 1, blinkR: 2, smile: 3, smirk: 4, shy: 5, angry: 6, openMouth: 7
};

export const HEAD_MORPH_ORDER = [
  'maskForm', 'blinkL', 'blinkR', 'smile', 'smirk', 'shy', 'angry', 'openMouth'
];

export const HEAD_BONE_LOCAL_Y = 0.118;
export const HEAD_BIND_WORLD_Y = 1.3965;
export function evalHeadAnchorOffsetY(scale) {
  return 0.006 + (scale - 1.0) * 0.125;
}

export const HEAD_LANDMARKS = {
  crownY: 0.1120,
  eyeX: 0.0303,
  eyeInnerX: 0.0156,
  eyeOuterX: 0.0450,
  eyeY: 0.0146,
  eyeZ: 0.0765,
  corneaApexZ: 0.0898,
  browY: 0.0338,
  browZ: 0.1030,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1038,
  noseTipZ: 0.1155,
  noseTipY: -0.0142,
  noseTipZNorm: 0.1155,
  noseTipZMask: 0.1152,
  lipCenterY: -0.0462,
  mouthY: -0.0462,
  mouthZNorm: 0.1036,
  mouthZMask: 0.1044,
  chinY: -0.0900,
  earX: 0.0656,
  earY: 0.0005,
  earZ: -0.0055,
  neckBindSeamY: 1.298
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// แนวโค้งกลางคิ้วผู้หญิงเอเชียอ่อนหวานโค้งเรียวละมุน (รับกับดวงตาอัลมอนด์เอเชีย)
export function evalBrowCenterY(ax) {
  const u = clamp((ax - 0.0138) / (0.0486 - 0.0138), 0.0, 1.0);
  return HEAD_LANDMARKS.browY - 0.0012
    + 0.0038 * Math.sin(Math.pow(u, 0.76) * Math.PI)
    - 0.0015 * Math.pow(Math.max(0.0, u - 0.64) / 0.36, 1.45);
}

// เส้นขอบริมฝีปาก C2 Cupid's Bow: ร่างปกติธรรมชาติ, ร่างหน้ากากอวบอิ่มพองใหญ่น่าจูบ (ซิงก์ 100% กับ Per-Pixel Lip SDF ใน src/head-hair.js)
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0205, 0.0258, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.0007, 0.0010, m)
    * hermite01((uLip - 0.44) / 0.56)
    * gauss(uLip - 0.90, 0.34);
  const yPart = HEAD_LANDMARKS.lipCenterY + cornerLift;

  const bowDip = THREE.MathUtils.lerp(0.26, 0.22, m);
  const bowLobe = THREE.MathUtils.lerp(0.18, 0.24, m);
  const lobeW = THREE.MathUtils.lerp(0.0045, 0.0056, m);
  const upperExp = THREE.MathUtils.lerp(1.74, 2.25, m);
  const lowerExp = THREE.MathUtils.lerp(1.84, 2.38, m);
  const upperPow = THREE.MathUtils.lerp(0.76, 0.56, m);
  const lowerPow = THREE.MathUtils.lerp(0.72, 0.52, m);
  const uClamped = Math.min(1.0, uLip);
  const upperArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, upperExp)), upperPow);
  const lowerArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, lowerExp)), lowerPow);
  const upperShape = (1.0 - bowDip * gauss(ax, 0.0036) + bowLobe * gauss(ax - THREE.MathUtils.lerp(0.0056, 0.0068, m), lobeW)) * upperArch;
  const lowerShape = (1.0 + THREE.MathUtils.lerp(0.09, 0.14, m) * gauss(ax - THREE.MathUtils.lerp(0.0052, 0.0064, m), 0.0072)) * lowerArch;

  const cupidPeak = THREE.MathUtils.lerp(0.0055, 0.0092, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0066, 0.0114, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ฐานใบหน้าด้านข้าง (สัดส่วนจริงผู้หญิงเอเชีย: หน้าผากตั้งมน แก้มเรียวละมุน ใต้คางเว้ากระชับเข้าลำคอทันทีหลังปลายคาง)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.112, -0.102, -0.095, -0.089, -0.077, -0.061, -0.046, -0.019, 0.014, 0.036, 0.064, 0.1120],
  [ 0.0325, 0.0365,  0.0520, 0.0795, 0.0928, 0.0968, 0.0998, 0.1022, 0.1014, 0.1020, 0.1012, 0.0980]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.112, -0.102, -0.095, -0.089, -0.077, -0.061, -0.046, -0.019, 0.014, 0.036, 0.064, 0.1112],
  [ 0.0330, 0.0370,  0.0525, 0.0800, 0.0933, 0.0972, 0.1000, 0.1024, 0.1014, 0.1018, 0.1010, 0.0976]
);

// โปรไฟล์กึ่งกลางใบหน้า (หน้าผากโค้งมนตั้งตรงตามธรรมชาติ ดั้งจมูกเรียวคม ปลายจมูกมน ริมฝีปากรับ E-Line ใต้คางเว้ากระชับไม่ย้อย)
const _spMidZNorm = createMonotoneSpline(
  [-0.112, -0.102, -0.095, -0.089, -0.077, -0.062, -0.0520, -0.0462, -0.0406, -0.0325, -0.0235, -0.0142, 0.0020, 0.0145, 0.0240, 0.0350, 0.0640, 0.1120],
  [ 0.0330, 0.0375,  0.0545, 0.0850, 0.0978, 0.0990, 0.1018,  0.1032,  0.1040,  0.1026,  0.1036,  0.1155, 0.1072, 0.1022, 0.1016, 0.1024, 0.1018, 0.0980]
);
const _spMidZMask = createMonotoneSpline(
  [-0.112, -0.102, -0.095, -0.089, -0.077, -0.062, -0.0520, -0.0462, -0.0406, -0.0322, -0.0235, -0.0140, 0.0022, 0.0145, 0.0240, 0.0350, 0.0640, 0.1112],
  [ 0.0335, 0.0380,  0.0550, 0.0855, 0.0983, 0.0994, 0.1020,  0.1034,  0.1042,  0.1028,  0.1038,  0.1152, 0.1070, 0.1022, 0.1016, 0.1022, 0.1014, 0.0976]
);

export function evalBodyNeckSDF(ax, yt, z) {
  const ay0 = 1.248, az0 = -0.0090, by0 = 1.445, bz0 = -0.0032, r1 = 0.0420, r2 = 0.0348;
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

export function solveNeckRadiusAtAngle(azAngle, yt, zCenter = -0.0061) {
  const sinA = Math.abs(Math.sin(azAngle)), cosA = Math.cos(azAngle);
  let lo = 0.025, hi = 0.070;
  for (let it = 0; it < 20; it++) {
    const mid = 0.5 * (lo + hi);
    if (evalBodyNeckSDF(sinA * mid, yt, zCenter + cosA * mid) < 0.0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

export function measureBodyNeckCalibration(bodyGeo) {
  const targetY = HEAD_LANDMARKS.neckBindSeamY;
  const cal = {
    zCenter: -0.0061,
    radScaleNorm: 1.0,
    radScaleMask: 1.0,
    seamMaskBindY: targetY,
    seamWeights: [0.59, 0.40, 0.01], // [chest(2), neck(3), head(4)]
    sampleSeamAtAngle: null
  };
  if (!bodyGeo?.attributes?.position) return cal;
  const posN = bodyGeo.attributes.position.array;
  const posM = bodyGeo.morphAttributes?.position?.[0]?.array || posN;
  const skinIdx = bodyGeo.attributes?.skinIndex?.array || null;
  const skinWgt = bodyGeo.attributes?.skinWeight?.array || null;

  let sumZN = 0.0, cntZ = 0;
  for (let i = 0; i < posN.length; i += 3) {
    if (Math.abs(posN[i + 1] - targetY) < 0.009 && Math.hypot(posN[i], posN[i + 2] + 0.0061) < 0.066) {
      sumZN += posN[i + 2]; cntZ++;
    }
  }
  if (cntZ >= 6) cal.zCenter = sumZN / cntZ;
  const rAna = solveNeckRadiusAtAngle(0.0, targetY, cal.zCenter);
  let sumRN = 0.0, sumRM = 0.0, sumYM = 0.0, sumWgt = 0.0, nS = 0;
  let sumWC = 0.0, sumWN = 0.0, sumWH = 0.0;
  for (let i = 0; i < posN.length; i += 3) {
    const dy = Math.abs(posN[i + 1] - targetY);
    if (dy < 0.0065 && Math.hypot(posN[i], posN[i + 2] - cal.zCenter) < 0.064) {
      const proxW = Math.max(0.08, 1.0 - dy / 0.0065);
      sumRN += Math.hypot(posN[i], posN[i + 2] - cal.zCenter) * proxW;
      sumRM += Math.hypot(posM[i], posM[i + 2] - cal.zCenter) * proxW;
      sumYM += posM[i + 1] * proxW;
      sumWgt += proxW;
      nS++;
      if (skinIdx && skinWgt) {
        const vi4 = (i / 3) * 4;
        for (let k = 0; k < 4; k++) {
          const b = skinIdx[vi4 + k];
          const w = skinWgt[vi4 + k] * proxW;
          if (b === 2) sumWC += w;
          else if (b === 3) sumWN += w;
          else if (b === 4) sumWH += w;
        }
      }
    }
  }
  if (nS >= 6 && sumWgt > 0.0 && rAna > 0.02) {
    cal.radScaleNorm = (sumRN / sumWgt) / rAna;
    cal.radScaleMask = (sumRM / sumWgt) / rAna;
    cal.seamMaskBindY = sumYM / sumWgt;
    const wTot = sumWC + sumWN + sumWH;
    if (wTot > 1e-4) {
      cal.seamWeights = [sumWC / wTot, sumWN / wTot, sumWH / wTot];
    }
  }

  // สกัดหน้าตัดวงรอยต่อคอจริงของ bodyGeo ที่ y = neckBindSeamY ตามมุมรอบคอ 360° (72 bins)
  // เพื่อให้วงขอบล่างสุด (iv = NV) ของ headMesh ตรงทั้งพิกัด (x,y,z) และน้ำหนักกระดูก (chest/neck/head) กับ bodySkinnedMesh <= 0.15 มม. ทุกองศา
  const idxArr = bodyGeo.index?.array;
  if (idxArr) {
    const slicePts = [];
    const seen = new Set();
    for (let t = 0; t < idxArr.length; t += 3) {
      const tri0 = idxArr[t], tri1 = idxArr[t + 1], tri2 = idxArr[t + 2];
      const edges = [[tri0, tri1], [tri1, tri2], [tri2, tri0]];
      for (let e = 0; e < 3; e++) {
        const a = edges[e][0], b = edges[e][1];
        const key = a < b ? a * 1000003 + b : b * 1000003 + a;
        if (seen.has(key)) continue;
        seen.add(key);
        const ya = posN[a * 3 + 1], yb = posN[b * 3 + 1];
        if ((ya <= targetY && yb >= targetY) || (yb <= targetY && ya >= targetY)) {
          const dy = yb - ya;
          if (Math.abs(dy) < 1e-7) continue;
          const f = (targetY - ya) / dy;
          const x0 = posN[a * 3] + f * (posN[b * 3] - posN[a * 3]);
          const z0 = posN[a * 3 + 2] + f * (posN[b * 3 + 2] - posN[a * 3 + 2]);
          const r0 = Math.hypot(x0, z0 - cal.zCenter);
          if (r0 > 0.064 || r0 < 0.015) continue;
          const x1 = posM[a * 3] + f * (posM[b * 3] - posM[a * 3]);
          const y1 = posM[a * 3 + 1] + f * (posM[b * 3 + 1] - posM[a * 3 + 1]);
          const z1 = posM[a * 3 + 2] + f * (posM[b * 3 + 2] - posM[a * 3 + 2]);
          let wC = 0, wN = 0, wH = 0;
          if (skinIdx && skinWgt) {
            for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
              const vId = sideIdx === 0 ? a : b;
              const wt = sideIdx === 0 ? (1.0 - f) : f;
              const o4 = vId * 4;
              for (let k = 0; k < 4; k++) {
                const bi = skinIdx[o4 + k], bw = skinWgt[o4 + k] * wt;
                if (bi === 2) wC += bw;
                else if (bi === 3) wN += bw;
                else if (bi === 4) wH += bw;
              }
            }
          }
          const wS = wC + wN + wH;
          if (wS > 1e-4) { wC /= wS; wN /= wS; wH /= wS; }
          else { [wC, wN, wH] = cal.seamWeights; }
          slicePts.push({ az: Math.atan2(x0, z0 - cal.zCenter), x0, z0, x1, y1, z1, wC, wN, wH });
        }
      }
    }
    if (slicePts.length >= 16) {
      slicePts.sort((p, q) => p.az - q.az);
      const M = slicePts.length;
      cal.sampleSeamAtAngle = (azRaw) => {
        let az = azRaw;
        while (az > Math.PI) az -= Math.PI * 2.0;
        while (az < -Math.PI) az += Math.PI * 2.0;
        let hi = 0;
        while (hi < M && slicePts[hi].az < az) hi++;
        const i1 = hi % M;
        const i0 = (i1 - 1 + M) % M;
        const p0 = slicePts[i0], p1 = slicePts[i1];
        let span = p1.az - p0.az;
        if (span <= 0) span += Math.PI * 2.0;
        let da = az - p0.az;
        if (da < 0) da += Math.PI * 2.0;
        const t = span > 1e-6 ? clamp(da / span, 0.0, 1.0) : 0.0;
        const wC = THREE.MathUtils.lerp(p0.wC, p1.wC, t);
        const wN = THREE.MathUtils.lerp(p0.wN, p1.wN, t);
        const wH = THREE.MathUtils.lerp(p0.wH, p1.wH, t);
        const wS = (wC + wN + wH) || 1.0;
        return {
          x0: THREE.MathUtils.lerp(p0.x0, p1.x0, t),
          y0: targetY,
          z0: THREE.MathUtils.lerp(p0.z0, p1.z0, t),
          x1: THREE.MathUtils.lerp(p0.x1, p1.x1, t),
          y1: THREE.MathUtils.lerp(p0.y1, p1.y1, t),
          z1: THREE.MathUtils.lerp(p0.z1, p1.z1, t),
          wC: wC / wS,
          wN: wN / wS,
          wH: wH / wS
        };
      };
    }
  }
  return cal;
}

export function neckWorldBindToHeadLocal(wx, yBind, wz, isMask, outVec) {
  const scale = isMask ? HEAD_SCALE_MASK : HEAD_SCALE_NORM;
  const anchorBindRefY = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(scale);
  outVec[0] = wx / scale;
  outVec[1] = (yBind - anchorBindRefY) / scale;
  outVec[2] = wz / scale;
}

// ฟังก์ชันเส้นขอบหน้ากากยางสีเขียว Per-Pixel C2 ลาดเอียงขึ้นด้านเดียว (Strictly Monotonic Upward):
// โอบใต้คางและแนวกรามเรียบเนียนไร้ติ่งสีเขียวลงคอและไร้เนื้อสีผิวโผล่ใต้แก้ม -> ใต้ติ่งหูสีเขียว -> โคนมวยผมท้ายทอย (คอด้านหลังสีเนื้อ 100%)
export function evalMaskLineY(z) {
  const tBack = clamp((0.082 - z) / 0.130, 0.0, 1.0);
  const sLine = tBack * (1.45 - 0.30 * tBack - 0.15 * tBack * tBack);
  return -0.0925 + 0.0725 * sLine;
}

export function evalMaskBorderDist(ax, y, z) {
  return y - evalMaskLineY(z);
}

// แนวสันกรามผู้หญิงจริง (อ้างอิงภาพคนจริง: คางมนเรียว -> แนวกรามล่าง ~23° -> มุมกราม Gonion ละมุนใต้หู -> โค้งเนียนสู่ท้ายทอย)
export function jawLineCurveFn(th, m = 0.0) {
  const yChinTip = THREE.MathUtils.lerp(HEAD_LANDMARKS.chinY + 0.0012, HEAD_LANDMARKS.chinY + 0.0018, m);
  const uBody = clamp(th / 1.28, 0.0, 1.0);
  const bodyRise = THREE.MathUtils.lerp(0.0345, 0.0355, m) * Math.pow(uBody, 1.32);
  const behindEarRise = THREE.MathUtils.lerp(0.0195, 0.0200, m) * hermite01((th - 1.20) / 0.62);
  const napeSettle = -0.0045 * hermite01((th - 1.95) / 0.90);
  return yChinTip + bodyRise + behindEarRise + napeSettle;
}

// โซนเปลี่ยนผ่านใต้คาง-ใต้กราม-ท้ายทอยระดับ C2 (กระชับคมขึ้นใต้คางและแนวกราม ไร้เหนียงและไร้รอยพับจีบซอกคอ)
export function evalNeckFoldSpan(th) {
  const frontToJaw = THREE.MathUtils.lerp(0.0135, 0.0185, hermite01((th - 0.25) / 0.95));
  return THREE.MathUtils.lerp(frontToJaw, 0.0285, hermite01((th - 1.20) / 0.65));
}

// พิกัดผิวลูกตาจริง (ตรงกับ radius = 0.0141, scale = [1.04, 1.00, 0.94] ใน app.js)
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.04;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 1.00;
  const r2 = 0.0142 * 0.0142 - dx * dx - dy * dy;
  return r2 <= 0.0 ? HEAD_LANDMARKS.eyeZ : HEAD_LANDMARKS.eyeZ + Math.sqrt(r2) * 0.94;
}

// เส้นขอบดวงตาอัลมอนด์สาวเอเชียสดใสคมเย้ายวน (เพิ่มระยะเผื่อเหนือผิวลูกตาป้องกันลูกตาทะลุเปลือกตา 100%)
export function evalEyeRimContour(ax, m = 0.0) {
  const u = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinUpper = Math.sin(Math.PI * Math.pow(u, 0.78));
  const sinLower = Math.sin(Math.PI * Math.pow(u, 1.08));
  const yBase = HEAD_LANDMARKS.eyeY - 0.0008 + THREE.MathUtils.lerp(0.0022, 0.0028, m) * hermite01(u);
  const yUpper = yBase + THREE.MathUtils.lerp(0.0072, 0.0073, m) * Math.pow(sinUpper, 0.84);
  const yLower = yBase - THREE.MathUtils.lerp(0.0042, 0.0043, m) * Math.pow(sinLower, 0.94);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower)) + 0.0024;
  return { u, yBase, yUpper, yLower, zRim };
}

function warpFaceY(yLin, yMin, yMax) {
  const fn = (u) => u
    - 0.36 * 0.018 * Math.tanh((u - HEAD_LANDMARKS.eyeY) / 0.018)
    - 0.34 * 0.016 * Math.tanh((u - HEAD_LANDMARKS.lipCenterY) / 0.016);
  const fMin = fn(yMin), fMax = fn(yMax);
  const t = (fn(yLin) - fMin) / Math.max(1e-6, fMax - fMin);
  return yMin + t * (yMax - yMin);
}

// โครงสร้างกะโหลกมนุษย์ผู้หญิงสัดส่วนจริง (กะโหลกเต็มมน หน้าผากตั้งสวย โหนกแก้มละมุน กรามเรียว V-Oval ไม่บวมไม่เหลี่ยม ใต้คางเว้ากระชับ)
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12);

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(scaleCur);
  const yCrown = THREE.MathUtils.lerp(HEAD_LANDMARKS.crownY, 0.1112, m);
  const yC = 0.022;
  const zC = -0.003;
  const ryCranium = yCrown - yC;
  const yNeckBot = (HEAD_LANDMARKS.neckBindSeamY - anchorY) / scaleCur;

  if (v <= 1e-6) {
    outPos[0] = 0.0; outPos[1] = yCrown; outPos[2] = zC;
    if (outZone) { outZone[0] = 1.0; outZone[1] = 0.0; outZone[2] = 0.0; }
    return;
  }

  const vDome = clamp(v / 0.22, 0.0, 1.0);
  const ySplit = yCrown - 0.038;
  const yUpperDome = yCrown - 0.038 * (1.0 - Math.cos(vDome * Math.PI * 0.5));
  const yLowerLin = ySplit - (ySplit - yNeckBot) * clamp((v - 0.22) / 0.78, 0.0, 1.0);
  const domeBlend = hermite01((v - 0.16) / 0.12);
  const yLin = THREE.MathUtils.lerp(yUpperDome, yLowerLin, domeBlend);
  const y = warpFaceY(yLin, yNeckBot, yCrown);

  const yJawLine = jawLineCurveFn(th, m);
  const neckFoldSpan = evalNeckFoldSpan(th);
  const neckColumnBlend = hermite01((yJawLine - y) / neckFoldSpan);

  // 1. กะโหลกและกรอบหน้าสัดส่วนมนุษย์หญิงจริง (ด้านหน้าเรียวรูปไข่อ่อนหวาน คางมนละมุนไม่แหลมเป็นกรวย, ด้านข้างหน้าผากและท้ายทอยเต็มมน)
  const ellipU = clamp((y - yC) / ryCranium, 0.0, 1.0);
  const domeSin = Math.pow(Math.max(0.0, 1.0 - Math.pow(ellipU, 2.16)), 0.48);
  const cranBlend = hermite01((y - 0.044) / 0.044);
  const cranBackBlend = hermite01((y - 0.028) / 0.048);

  const rxBase = THREE.MathUtils.lerp(0.0706, 0.0698, m);
  const parietalFull = 0.0014 * gauss(y - 0.044, 0.024) * (1.0 - 0.45 * frontW);
  const templeTaper = -0.0022 * gauss(y - 0.028, 0.020) * (0.40 + 0.60 * frontW);
  const cheekOval = THREE.MathUtils.lerp(0.0018, 0.0015, m) * gauss(y - 0.002, 0.020) * (0.35 + 0.65 * frontW);

  // กรอบหน้ารูปไข่เรียวละมุน คางด้านหน้ามนละมุนไม่แหลมเป็นกรวย
  const lowerT = hermite01((0.002 - y) / 0.092);
  const jawOvalTaper = THREE.MathUtils.lerp(0.0365, 0.0380, m) * Math.pow(lowerT, 1.38);
  const frontCheekSlim = THREE.MathUtils.lerp(0.0046, 0.0052, m) * gauss(y + 0.044, 0.026) * frontW;
  const gonionAngle = THREE.MathUtils.lerp(0.0030, 0.0026, m) * gauss(y + 0.052, 0.017) * Math.pow(sinA, 1.55) * (1.0 - 0.55 * frontW);
  const chinRoundTaper = THREE.MathUtils.lerp(0.0085, 0.0092, m) * Math.pow(hermite01((-0.058 - y) / 0.034), 1.25) * (0.55 + 0.45 * frontW);
  const rxFace = Math.max(0.0235, rxBase + parietalFull + templeTaper + cheekOval + gonionAngle - jawOvalTaper - frontCheekSlim - chinRoundTaper);
  const rxCran = (rxBase + 0.0010) * domeSin;
  const rxHead = THREE.MathUtils.lerp(rxFace, rxCran, cranBlend);

  // ท้ายทอยเต็มมนตามกายวิภาคกะโหลกมนุษย์จริง (ความลึกหน้า-หลัง ~18.5 ซม., โค้งเต็มลงถึงระดับติ่งหูแล้วค่อยเว้าเนียนเข้าโคนคอ)
  const occiputBase = THREE.MathUtils.lerp(0.0815, 0.0805, m) + 0.0024 * gauss(y - 0.012, 0.038);
  const napeIn = hermite01((-0.018 - y) / 0.058);
  const rzBackLower = THREE.MathUtils.lerp(occiputBase, 0.0372 / scaleCur, napeIn);
  const rzCranBack = occiputBase * Math.pow(domeSin, 1.02);
  const rzBack = THREE.MathUtils.lerp(rzBackLower, rzCranBack, cranBackBlend);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const sideJawRecess = 0.0120 * Math.pow(hermite01((-0.022 - y) / 0.062), 1.15) * Math.pow(sinA, 1.35) * Math.max(0.0, cosA);
  const rzFrontFace = Math.max(0.028, (cheekBaseZ - zC) * 0.992 - sideJawRecess);
  const rzCranFront = THREE.MathUtils.lerp(0.1008, 0.1002, m) * domeSin;
  const rzFront = THREE.MathUtils.lerp(rzFrontFace, rzCranFront, cranBlend);

  // ท่อลำคอบนหัวคำนวณรัศมีจาก solveNeckRadiusAtAngle ตามความสูงจริงตลอดลำคอ เชื่อมกับ dNeck สนิท 0.00 มม.
  const seamLock = hermite01((v - 0.84) / 0.16);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, 1.445);
  const radScaleCur = THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const rBodyNeck = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter) * radScaleCur;
  const scmW = 0.00018 * gauss(th - (0.42 + 0.78 * clamp((y + 0.105) / 0.042, 0.0, 1.0)), 0.42) * (1.0 - seamLock) * frontW;
  const rNeckW = rBodyNeck + scmW;
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = zC + cosA * (cosA >= 0.0 ? rzFront : rzBack);

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - 0.058) / 0.026)) * (1.0 - neckColumnBlend);

  if (faceMaskW > 0.0005) {
    // 2. หน้าผาก โหนกแก้มอิ่มนุ่มรับขมับ และเนินคิ้วตามกายวิภาคผู้หญิงเอเชีย
    const foreheadDome = 0.0022 * gauss2(ax, 0.044, y - 0.056, 0.024);
    const browYAtX = evalBrowCenterY(ax);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0475) / 0.0055));
    const browBone = THREE.MathUtils.lerp(0.0012, 0.0010, m) * gauss2(ax - 0.030, 0.024, y - 0.0335, 0.010);
    const maskBrowFilm = m * 0.0007 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabella = 0.0006 * gauss2(ax, 0.013, y - 0.033, 0.010) - 0.0015 * gauss2(ax, 0.013, y - 0.017, 0.0085);
    const cheekApple = THREE.MathUtils.lerp(0.0050, 0.0045, m) * gauss2(ax - 0.031, 0.022, y + 0.005, 0.022);
    const malarHigh = THREE.MathUtils.lerp(0.0022, 0.0022, m) * gauss2(ax - 0.044, 0.017, y - 0.002, 0.018);
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh) * faceMaskW;
    x += signX * (0.0012 * gauss2(ax - 0.049, 0.019, y + 0.001, 0.022)) * faceMaskW;

    // 3. สันดั้งจมูกโค้งเว้านุ่มๆ ปลายจมูกมนละมุนไม่แหลมพุ่งเป็นกรวย ปีกจมูกเรียว และรูจมูกตื้นธรรมชาติ
    const bridgeHalfW = 0.0044 + 0.0020 * gauss(y + 0.0146, 0.0095) + 0.0008 * hermite01((0.016 - y) / 0.032);
    const noseRidgeW = gauss(ax, bridgeHalfW) * hermite01((0.026 - y) / 0.014) * (1.0 - hermite01((-0.0255 - y) / 0.0075));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const bridgeSideWall = -0.00085 * gauss2(ax - 0.0092, 0.0038, y - 0.001, 0.0135);
    const alarCx = THREE.MathUtils.lerp(0.0095, 0.0093, m);
    const tipDome = THREE.MathUtils.lerp(0.0021, 0.0020, m) * gauss2(ax, 0.0068, y + 0.0146, 0.0066);
    const columella = 0.0014 * gauss2(ax, 0.0026, y + 0.0216, 0.0036);
    const alarWing = THREE.MathUtils.lerp(0.0030, 0.0029, m) * gauss2(ax - alarCx, 0.0040, y + 0.0194, 0.0044);
    const alarCrease = THREE.MathUtils.lerp(-0.0011, -0.00095, m) * gauss2(ax - (alarCx + 0.0038), 0.0030, y + 0.0188, 0.0052);
    const nostrilMask = gauss2(ax - 0.0056, 0.0026, y + 0.0226, 0.0022);
    const nostrilPocket = THREE.MathUtils.lerp(-0.0024, -0.0022, m) * nostrilMask;
    z += (bridgeSideWall + tipDome + columella + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    x += signX * (0.0012 * gauss2(ax - alarCx, 0.0038, y + 0.0194, 0.0044)) * faceMaskW;

    // 4. เบ้าตาและเปลือกตาอัลมอนด์สาวเอเชียสดใส
    const rim = evalEyeRimContour(ax, m);
    const eyeSocketSoft = gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0192, y - (HEAD_LANDMARKS.eyeY + 0.0015), 0.0138);
    z -= 0.0050 * eyeSocketSoft * faceMaskW;

    const dxEye = (ax - HEAD_LANDMARKS.eyeX) / 0.0162;
    const dyEye = (y - HEAD_LANDMARKS.eyeY) / 0.0126;
    const rEye2 = dxEye * dxEye + dyEye * dyEye;

    if (rEye2 < 2.25) {
      const rEye = Math.sqrt(rEye2);
      const lidWrapW = Math.exp(-rEye2 * 1.15) * hermite01((2.25 - rEye2) / 0.95);
      const insideBallW = hermite01((1.06 - rEye) / 0.34);
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y);
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0010, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      const desiredLidZ = eyeSurfZ + (y >= eyeOpenMid ? 0.0026 : 0.0022);
      z = THREE.MathUtils.lerp(z, desiredLidZ, lidWrapW * insideBallW * 0.86 * faceMaskW);

      const lidSpanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0018)) / 0.0040)
        * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0018)) / 0.0040));
      const upperLidFold = 0.00115 * gauss(y - (rim.yUpper + 0.0016), 0.0024) * lidSpanX;
      const upperCrease = THREE.MathUtils.lerp(-0.00110, -0.00085, m) * gauss(y - (rim.yUpper + 0.0036), 0.0018) * lidSpanX;
      const lowerLidFold = 0.00080 * gauss(y - (rim.yLower - 0.0020), 0.0026) * lidSpanX;
      z += (upperLidFold + upperCrease + lowerLidFold) * faceMaskW;

      const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0024)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0024));
      const yAperture = 1.0 - hermite01((dNormEye - 0.82) / 0.22);
      const apertureMask = xAperture * yAperture;

      if (apertureMask > 0.001) {
        z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0030, apertureMask * faceMaskW);
      }
    }

    // 5. ร่องเหนือปาก + ริมฝีปากกระจับ Cupid's Bow (ร่างปกติธรรมชาติ, ร่างหน้ากากพองอวบอิ่มเชื่อมผิวยางเป็นเนื้อเดียวกัน) + ร่องใต้ปากและคางมน
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const perioralMuzzle = THREE.MathUtils.lerp(0.0015, 0.0038, m)
      * gauss2(ax, 0.032, y - (HEAD_LANDMARKS.lipCenterY + 0.0015), 0.022)
      * hermite01((y - (HEAD_LANDMARKS.chinY + 0.004)) / 0.022);
    const lipBaseApron = THREE.MathUtils.lerp(0.0007, 0.0022, m)
      * gauss2(ax, mouthHalfW * 1.15, y - (yPart - 0.0004), 0.0115);
    const philtrum = THREE.MathUtils.lerp(-0.0011, -0.0010, m) * gauss2(ax, 0.0032, y - (yPart + 0.0100), 0.0054)
      + 0.00065 * gauss2(ax - 0.0044, 0.0026, y - (yPart + 0.0102), 0.0054);

    const upperSpan = cupidPeak * 1.12;
    const lowerSpan = lowerThick * 1.12;
    const tUpper = upperSpan > 0.0005 ? (((y - yPart) / upperSpan) * 2.0 - 1.0) : 2.0;
    const tLower = lowerSpan > 0.0005 ? (((yPart - y) / lowerSpan) * 2.0 - 1.0) : 2.0;
    const pillowExp = THREE.MathUtils.lerp(1.18, 0.82, m);
    const upperPillow = Math.abs(tUpper) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tUpper * tUpper), pillowExp) : 0.0;
    const lowerPillow = Math.abs(tLower) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tLower * tLower), pillowExp) : 0.0;

    const uClampedLip = Math.min(1.0, uLip);
    const lipRoundFalloff = Math.pow(
      Math.max(0.0, 1.0 - Math.pow(uClampedLip, THREE.MathUtils.lerp(1.78, 2.20, m))),
      THREE.MathUtils.lerp(0.74, 0.54, m)
    );
    const upperTubercle = 1.0 + THREE.MathUtils.lerp(0.12, 0.16, m) * gauss(ax, 0.0042);
    const lowerPillows = 1.0 + THREE.MathUtils.lerp(0.08, 0.13, m) * gauss(ax - THREE.MathUtils.lerp(0.0052, 0.0064, m), 0.0072);

    const upperPuff = THREE.MathUtils.lerp(0.0022, 0.0068, m) * upperPillow * upperTubercle * lipRoundFalloff;
    const lowerPuff = THREE.MathUtils.lerp(0.0020, 0.0076, m) * lowerPillow * lowerPillows * lipRoundFalloff;
    const vermilionRoll = 0.0007 * m * (
      (cupidPeak > 0.0006 ? gauss(y - (yPart + cupidPeak), 0.0018) : 0.0)
      + (lowerThick > 0.0006 ? gauss(y - (yPart - lowerThick), 0.0020) : 0.0)
    ) * lipRoundFalloff;

    const partCrease = THREE.MathUtils.lerp(-0.0011, -0.0016, m) * gauss(y - yPart, 0.0016) * hermite01((0.95 - uLip) / 0.22)
      - 0.00050 * gauss2(ax - mouthHalfW, 0.0048, y - yPart, 0.0046);
    const labiomentalFold = THREE.MathUtils.lerp(-0.0019, -0.0022, m) * gauss2(ax, 0.018, y - (yPart - lowerThick - 0.0068), 0.0068);
    const chinSculpt = THREE.MathUtils.lerp(0.0034, 0.0036, m) * gauss2(ax, 0.0125, y - (HEAD_LANDMARKS.chinY + 0.0115), 0.0110);

    const dentalArchBlend = gauss(ax, 0.024) * hermite01((-0.026 - y) / 0.018);
    z = THREE.MathUtils.lerp(z, midZ, dentalArchBlend * 0.48 * faceMaskW);
    z += (perioralMuzzle + lipBaseApron + philtrum + upperPuff + lowerPuff + vermilionRoll + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0014) * hermite01((y - (yPart - 0.0008)) / 0.0012) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0014) * hermite01((yPart + 0.0008 - y) / 0.0012) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.14), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  // พื้นใต้คางเว้ากระชับเข้าลำคออย่างเป็นธรรมชาติบนแกน Z เท่านั้น (ลบเหนียงย้อยและไร้รอยพับจีบใต้คาง 100%)
  const submentalConcave = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * hermite01((cosA - 0.18) / 0.65) * (1.0 - seamLock);
  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend);
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend) - 0.0052 * submentalConcave;

  if (Math.abs(aTheta) < 1e-6 || Math.abs(aTheta - Math.PI) < 1e-6) x = 0.0;
  outPos[0] = x; outPos[1] = y; outPos[2] = z;

  if (outZone) {
    // ใช้ฟังก์ชันเส้นขอบหน้ากาก C2 360° เส้นเดียว (evalMaskBorderDist) ให้ตรงกับ Shader และ cranialShell 100%
    const borderD = evalMaskBorderDist(Math.abs(x), y, z);
    const nZone = v >= 0.965 ? 1.0 : clamp(1.0 - hermite01((borderD + 0.008) / 0.016), 0.0, 1.0);
    outZone[2] = nZone;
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
