import * as THREE from 'three';
import { clamp, smoothstep01, createMonotoneSpline, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';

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

export const NORMAL_EYE_X_SHIFT = -0.0017;
export const NORMAL_EYE_Z_RECESS = -0.0005;
export const NORMAL_EYE_ORBIT_YAW = 0.24;
export const HEAD_ANCHOR_Z_COMP_NORM = 0.003 / HEAD_SCALE_NORM;

export const HEAD_LANDMARKS = {
  crownY: 0.1215,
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
  noseTipZ: 0.1152,
  noseTipY: -0.0142,
  noseTipZNorm: 0.1152,
  noseTipZMask: 0.1148,
  lipCenterY: -0.0462,
  mouthY: -0.0462,
  mouthZNorm: 0.1036,
  mouthZMask: 0.1044,
  chinY: -0.0900,
  earX: 0.0645,
  earY: -0.0025,
  earZ: 0.0075,
  neckBindSeamY: 1.318
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// แนวโค้งกลางคิ้วผู้หญิงเอเชียอ่อนหวานโค้งเรียวละมุน (รับกับดวงตาอัลมอนด์เอเชีย; คง m=1 เดิม 100%)
export function evalBrowCenterY(ax, m = 0.0) {
  const uNorm = clamp((ax - 0.0108) / (0.0530 - 0.0108), 0.0, 1.0);
  const browNorm = (HEAD_LANDMARKS.browY - 0.0040)
    + 0.0038 * Math.sin(Math.pow(uNorm, 0.82) * Math.PI)
    - 0.0020 * Math.pow(Math.max(0.0, uNorm - 0.62) / 0.38, 1.35);
  const uMask = clamp((ax - 0.0138) / (0.0486 - 0.0138), 0.0, 1.0);
  const browMask = HEAD_LANDMARKS.browY - 0.0010
    + 0.0023 * Math.sin(Math.pow(uMask, 0.78) * Math.PI)
    - 0.0012 * Math.pow(Math.max(0.0, uMask - 0.64) / 0.36, 1.45);
  return THREE.MathUtils.lerp(browNorm, browMask, m);
}

// เส้นขอบริมฝีปาก C2 Cupid's Bow: ร่างปกติกระชับอิ่มละมุน -> ร่างหน้ากากอวบอิ่มพองเงาฉ่ำ (ซิงก์ 100% กับ Per-Pixel Lip SDF ใน src/head-hair.js)
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0194, 0.0258, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.00055, 0.0011, m)
    * hermite01((uLip - 0.44) / 0.56)
    * gauss(uLip - 0.90, 0.34);
  const yPartBase = THREE.MathUtils.lerp(-0.0420, HEAD_LANDMARKS.lipCenterY, m);
  const yPart = yPartBase + cornerLift;

  const bowDip = THREE.MathUtils.lerp(0.22, 0.34, m);
  const bowLobe = THREE.MathUtils.lerp(0.18, 0.32, m);
  const lobeW = THREE.MathUtils.lerp(0.0045, 0.0056, m);
  const upperExp = THREE.MathUtils.lerp(1.74, 2.24, m);
  const lowerExp = THREE.MathUtils.lerp(1.84, 2.38, m);
  const upperPow = THREE.MathUtils.lerp(0.72, 0.58, m);
  const lowerPow = THREE.MathUtils.lerp(0.70, 0.56, m);
  const uClamped = Math.min(1.0, uLip);
  const upperArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, upperExp)), upperPow);
  const lowerArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, lowerExp)), lowerPow);
  const upperShape = (1.0 - bowDip * gauss(ax, 0.0036) + bowLobe * gauss(ax - THREE.MathUtils.lerp(0.0056, 0.0066, m), lobeW)) * upperArch;
  const lowerShape = (1.0 + THREE.MathUtils.lerp(0.09, 0.16, m) * gauss(ax - THREE.MathUtils.lerp(0.0052, 0.0062, m), 0.0072)) * lowerArch;

  const cupidPeak = THREE.MathUtils.lerp(0.0055, 0.0082, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0074, 0.0102, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ฐานใบหน้าด้านข้าง (ดึงหน้าผากบนตั้งมน +2.5..3.5 มม. ถอยฐานปากล่าง-คาง 3..4 มม. ให้สมดุลแบบคนจริง)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.112, -0.088, -0.0795, -0.0745, -0.0705, -0.0655, -0.056, -0.042, -0.019, 0.014, 0.036, 0.056, 0.074, 0.090, 0.1085],
  [0.0640, 0.0710,  0.0760,  0.0835,  0.0888,  0.0924, 0.0934,  0.0976, 0.1014, 0.1008, 0.1010, 0.0982, 0.0938, 0.0882, 0.0805]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.112, -0.102, -0.092, -0.084, -0.074, -0.061, -0.046, -0.019, 0.014, 0.036, 0.064, 0.090, 0.1205],
  [0.0340, 0.0420, 0.0565, 0.0765, 0.0900, 0.0942, 0.0980, 0.1018, 0.1014, 0.1030, 0.0992, 0.0960, 0.0930]
);

// โปรไฟล์กึ่งกลางใบหน้า (หน้าผากตั้งมน ดั้งจมูกเรียว ริมฝีปาก-คางสมดุลไม่ยื่นอูม ใต้คางตึงเรียบ)
const _spMidZNorm = createMonotoneSpline(
  [-0.112, -0.088, -0.0795, -0.0745, -0.0705, -0.0655, -0.056, -0.0475, -0.0420, -0.0370, -0.0315, -0.0250, -0.0225, -0.0200, -0.0175, -0.0152, -0.0128, -0.0090, -0.0010, 0.0075, 0.0150, 0.0240, 0.0350, 0.0560, 0.0740, 0.090, 0.1085],
  [0.0670, 0.0740,  0.0785,  0.0865,  0.0928,  0.0968, 0.0942,  0.1012,  0.1000,  0.1024,  0.1000,  0.1004,  0.1036,  0.1082,  0.1114,  0.1118,  0.1108,  0.1084,  0.1050, 0.1020, 0.1002, 0.1014, 0.1016, 0.0986, 0.0942, 0.0882, 0.0805]
);
const _spMidZMask = createMonotoneSpline(
  [-0.112, -0.102, -0.092, -0.084, -0.074, -0.062, -0.0520, -0.0462, -0.0406, -0.0322, -0.0235, -0.0140, 0.0022, 0.0145, 0.0240, 0.0350, 0.0640, 0.090, 0.1205],
  [0.0345, 0.0425, 0.0575, 0.0780, 0.0930, 0.0962, 0.0990, 0.1014, 0.1024, 0.1016, 0.1030, 0.1144, 0.1062, 0.1010, 0.1022, 0.1030, 0.0992, 0.0960, 0.0930]
);

export function evalBodyNeckSDF(ax, yt, z, m = 0.0) {
  const ay0 = 1.248, by0 = 1.446;
  const az0 = THREE.MathUtils.lerp(-0.0095, -0.0075, m);
  const bz0 = THREE.MathUtils.lerp(0.0235, 0.0095, m);
  const r1 = THREE.MathUtils.lerp(0.0398, 0.0400, m);
  const r2 = THREE.MathUtils.lerp(0.0362, 0.0372, m);
  const xScale = THREE.MathUtils.lerp(1.04, 0.98, m);
  const tAxis = clamp((yt - ay0) / (by0 - ay0), 0.0, 1.0);
  const zAxis = az0 + (bz0 - az0) * tAxis;
  const tThroat = smoothstep01((yt - 1.268) / 0.072);
  const throatFront = smoothstep01((z - (zAxis - 0.008)) / 0.034) * Math.exp(-Math.pow(ax / 0.056, 2));
  const throatFlareZ = (1.0 - m) * 0.0068 * tThroat * tThroat * throatFront;
  const tNape = smoothstep01((yt - 1.298) / 0.088);
  const napeBackGate = smoothstep01((zAxis + 0.006 - z) / 0.032) * Math.exp(-Math.pow(ax / 0.058, 2));
  const napeFlareZ = (1.0 - m) * 0.0145 * Math.pow(tNape, 1.35) * napeBackGate;
  const napeSideGate = smoothstep01((zAxis + 0.012 - z) / 0.036);
  const napeSideRelax = (1.0 - m) * 0.10 * Math.pow(tNape, 1.25) * napeSideGate;
  const xScaleEff = xScale - napeSideRelax;
  const zEff = z - throatFlareZ + napeFlareZ;
  const bay = by0 - ay0, baz = bz0 - az0, l2 = bay * bay + baz * baz;
  const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1.0 / l2;
  const pax = ax * xScaleEff, pay = yt - ay0, paz = zEff - az0;
  const y = pay * bay + paz * baz, zc = y - l2;
  const xox = pax * l2, xoy = pay * l2 - bay * y, xoz = paz * l2 - baz * y;
  const x2 = xox * xox + xoy * xoy + xoz * xoz, y2 = y * y * l2, z2 = zc * zc * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zc) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

export function solveNeckRadiusAtAngle(azAngle, yt, zCenter = -0.0061, m = 0.0) {
  const sinA = Math.abs(Math.sin(azAngle)), cosA = Math.cos(azAngle);
  let lo = 0.025, hi = 0.088;
  for (let it = 0; it < 20; it++) {
    const mid = 0.5 * (lo + hi);
    if (evalBodyNeckSDF(sinA * mid, yt, zCenter + cosA * mid, m) < 0.0) lo = mid;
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
    seamWeights: [0.34, 0.62, 0.04], // [chest(2), neck(3), head(4)]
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
  let sumRN = 0.0, sumRM = 0.0, sumAnaN = 0.0, sumAnaM = 0.0, sumYM = 0.0, sumWgt = 0.0, nS = 0;
  let sumWC = 0.0, sumWN = 0.0, sumWH = 0.0;
  for (let i = 0; i < posN.length; i += 3) {
    const dy = Math.abs(posN[i + 1] - targetY);
    if (dy < 0.0065 && Math.hypot(posN[i], posN[i + 2] - cal.zCenter) < 0.064) {
      const proxW = Math.max(0.08, 1.0 - dy / 0.0065);
      const az = Math.atan2(posN[i], posN[i + 2] - cal.zCenter);
      sumRN += Math.hypot(posN[i], posN[i + 2] - cal.zCenter) * proxW;
      sumRM += Math.hypot(posM[i], posM[i + 2] - cal.zCenter) * proxW;
      sumAnaN += solveNeckRadiusAtAngle(az, targetY, cal.zCenter, 0.0) * proxW;
      sumAnaM += solveNeckRadiusAtAngle(az, targetY, cal.zCenter, 1.0) * proxW;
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
  if (nS >= 6 && sumWgt > 0.0 && sumAnaN > 0.02 && sumAnaM > 0.02) {
    cal.radScaleNorm = clamp(sumRN / sumAnaN, 0.96, 1.03);
    cal.radScaleMask = clamp(sumRM / sumAnaM, 0.96, 1.04);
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

// ฟังก์ชันเส้นขอบหน้ากากยางสีเขียว Per-Pixel C2 เส้นเดียวลาดขึ้นต่อเนื่องตามแนวสันกรามจริง (ไร้หน้าผาตัดตรงหน้าหู ซิงก์ 3 จุด 100%)
export function evalMaskLineY(z, ax = 0.0) {
  const tSkull = clamp((0.082 - z) / 0.135, 0.0, 1.0);
  const sSkull = Math.pow(tSkull, 0.88);
  return -0.0910 + 0.0730 * sSkull;
}

export function evalMaskBorderDist(ax, y, z) {
  return y - evalMaskLineY(z, ax);
}

// แนวสันกรามผู้หญิงจริง (โค้งยกต่อเนื่องเส้นเดียวจากคางผ่านมุมกรามอ่อนขึ้นหลังหูสู่ท้ายทอยฝั่ง m=0, คง m=1 เดิม 100%)
export function jawLineCurveFn(th, m = 0.0) {
  const uJawN = clamp(th / 1.45, 0.0, 1.0);
  const uNapeN = clamp((th - 1.15) / 1.40, 0.0, 1.0);
  const jawCurveNorm = -0.0715
    + 0.0295 * (0.35 * Math.pow(uJawN, 1.55) + 0.65 * hermite01(uJawN))
    + 0.0280 * hermite01(uNapeN);
  const uBodyMask = clamp(th / 1.26, 0.0, 1.0);
  const jawCurveMask = (HEAD_LANDMARKS.chinY + 0.0024)
    + 0.0405 * (0.48 * uBodyMask + 0.52 * hermite01(uBodyMask))
    + 0.0180 * hermite01((th - 1.15) / 0.72)
    - 0.0045 * hermite01((th - 1.98) / 0.95);
  return THREE.MathUtils.lerp(jawCurveNorm, jawCurveMask, m);
}

// โซนเปลี่ยนผ่านใต้คาง-ใต้กราม-ท้ายทอยระดับ C2 (โค้งเว้ารัศมีใหญ่ใต้คางและท้ายทอยกลืนลงต้นคอไร้รอยจีบ)
export function evalNeckFoldSpan(th, m = 0.0) {
  const frontSpan = THREE.MathUtils.lerp(0.0155, 0.0195, m);
  const jawSpan = THREE.MathUtils.lerp(0.0320, 0.0265, m);
  const frontToJaw = THREE.MathUtils.lerp(frontSpan, jawSpan, hermite01((th - THREE.MathUtils.lerp(0.12, 0.25, m)) / THREE.MathUtils.lerp(0.98, 1.10, m)));
  return THREE.MathUtils.lerp(frontToJaw, THREE.MathUtils.lerp(0.0640, 0.0440, m), hermite01((th - THREE.MathUtils.lerp(1.15, 1.10, m)) / THREE.MathUtils.lerp(1.40, 0.95, m)));
}

// พิกัดผิวลูกตาจริงแบบทรงรีเอียงตามความโค้งกะโหลก (ร่างปกติ yaw 0.24 rad, scale [1.04, 1.00, 0.85]; ร่างหน้ากากคง [1.04, 1.00, 0.94] เดิม 100%)
export function evalEyeballSurfaceZ(x, y, m = 0.0) {
  const eyeXCur = HEAD_LANDMARKS.eyeX + THREE.MathUtils.lerp(NORMAL_EYE_X_SHIFT, 0.0, m);
  const eyeZCur = HEAD_LANDMARKS.eyeZ + THREE.MathUtils.lerp(NORMAL_EYE_Z_RECESS, 0.0, m);
  const sx = THREE.MathUtils.lerp(1.04, 1.04, m);
  const sy = THREE.MathUtils.lerp(1.00, 1.00, m);
  const sz = THREE.MathUtils.lerp(0.85, 0.94, m);
  const yaw = THREE.MathUtils.lerp(NORMAL_EYE_ORBIT_YAW, 0.0, m);
  const dx = Math.abs(x) - eyeXCur;
  const dy = y - HEAD_LANDMARKS.eyeY;
  const rx = 0.0142 * sx;
  const ry = 0.0142 * sy;
  const rz = 0.0142 * sz;
  const rhs = 1.0 - (dy * dy) / (ry * ry);
  if (rhs <= 0.0) return eyeZCur;
  if (yaw <= 1e-6) {
    const r2 = rhs - (dx * dx) / (rx * rx);
    return r2 <= 0.0 ? eyeZCur : eyeZCur + Math.sqrt(r2) * rz;
  }
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const invRx2 = 1.0 / (rx * rx);
  const invRz2 = 1.0 / (rz * rz);
  const A = s * s * invRx2 + c * c * invRz2;
  const B = 2.0 * dx * s * c * (invRz2 - invRx2);
  const C = dx * dx * (c * c * invRx2 + s * s * invRz2) - rhs;
  const disc = B * B - 4.0 * A * C;
  if (disc <= 0.0) return eyeZCur - B / (2.0 * A);
  return eyeZCur + (-B + Math.sqrt(disc)) / (2.0 * A);
}

// เส้นขอบดวงตาอัลมอนด์ผู้หญิงสมส่วน Rule-of-Fifths (ร่างปกติกว้าง 28.0 มม. ห่างหัวตา 29.2 มม. สูง 8.37 มม. ซิงก์ GLSL 100%, ร่างหน้ากากคงเดิม 100%)
export function evalEyeRimContour(ax, m = 0.0) {
  const uNorm = clamp((ax - 0.0146) / (0.0426 - 0.0146), 0.0, 1.0);
  const innerTearDip = -0.00065 * Math.exp(-Math.pow(uNorm / 0.15, 2));
  const yBaseNorm = 0.0134 + 0.0020 * smoothstep01(uNorm) + innerTearDip;
  const yUpperNorm = yBaseNorm + 0.0058 * Math.pow(Math.max(0.0, Math.sin(Math.PI * Math.pow(uNorm, 0.72))), 0.78);
  const yLowerNorm = yBaseNorm - 0.0036 * Math.pow(Math.max(0.0, Math.sin(Math.PI * Math.pow(uNorm, 1.06))), 0.86);

  const uMask = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinUpperMask = Math.sin(Math.PI * Math.pow(uMask, 0.78));
  const sinLowerMask = Math.sin(Math.PI * Math.pow(uMask, 1.08));
  const yBaseMask = HEAD_LANDMARKS.eyeY - 0.0006 + 0.0025 * hermite01(uMask);
  const yUpperMask = yBaseMask + 0.0080 * Math.pow(sinUpperMask, 0.84);
  const yLowerMask = yBaseMask - 0.0046 * Math.pow(sinLowerMask, 0.94);

  const u = THREE.MathUtils.lerp(uNorm, uMask, m);
  const yBase = THREE.MathUtils.lerp(yBaseNorm, yBaseMask, m);
  const yUpper = THREE.MathUtils.lerp(yUpperNorm, yUpperMask, m);
  const yLower = THREE.MathUtils.lerp(yLowerNorm, yLowerMask, m);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower), m) + 0.0024;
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

// โครงสร้างกะโหลกมนุษย์ผู้หญิงสัดส่วนจริง (m=0 หน้ารูปไข่ Oval + Soft Jawline, m=1 รัดกระชับทรงหัวใจชัดเจน Skin-Tight Heart)
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12);

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(scaleCur);
  const yCrown = THREE.MathUtils.lerp(0.1085, 0.1175, m);
  const yC = THREE.MathUtils.lerp(0.028, 0.024, m);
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
  const neckFoldSpan = evalNeckFoldSpan(th, m);
  const neckColumnBlend = hermite01((yJawLine - y) / neckFoldSpan);

  // 1. กะโหลกและกรอบหน้าสัดส่วนมนุษย์หญิงจริง (m=0 กะโหลก Superellipse หญิงเอเชียสมจริง 50/50, m=1 ทรงหัวใจชัดเจน)
  const ellipU = clamp((y - yC) / ryCranium, 0.0, 1.0);
  const domeSinNorm = Math.pow(Math.max(0.0, 1.0 - Math.pow(ellipU, 2.55)), 0.44);
  const domeSinMask = Math.sqrt(Math.max(0.0, 1.0 - ellipU * ellipU));
  const domeSin = THREE.MathUtils.lerp(domeSinNorm, domeSinMask, m);
  const cranBlend = hermite01((y - THREE.MathUtils.lerp(0.036, 0.046, m)) / THREE.MathUtils.lerp(0.048, 0.044, m));
  const cranBackBlend = hermite01((y - 0.032) / 0.050);

  const rxBase = THREE.MathUtils.lerp(0.0655, 0.0672, m);
  const parietalFullNorm = 0.0022 * gauss(y - 0.046, 0.026) * (1.0 - 0.55 * frontW);
  const parietalFullMask = 0.0014 * gauss(y - 0.048, 0.024) * (1.0 - 0.45 * frontW);
  const parietalFull = THREE.MathUtils.lerp(parietalFullNorm, parietalFullMask, m);
  const templeTaper = -0.0016 * gauss(y - 0.028, 0.020) * (0.40 + 0.60 * frontW);
  const cheekOval = THREE.MathUtils.lerp(0.0008, 0.0022, m) * gauss(y - 0.003, 0.020) * (0.35 + 0.65 * frontW);

  const lowerT = hermite01((0.002 - y) / THREE.MathUtils.lerp(0.086, 0.092, m));
  const jawOvalTaper = THREE.MathUtils.lerp(0.0275, 0.0365, m) * Math.pow(lowerT, THREE.MathUtils.lerp(1.52, 1.32, m));
  const frontCheekSlim = THREE.MathUtils.lerp(0.0018, 0.0052, m) * gauss(y + 0.042, 0.028) * frontW;
  const gonionAngle = THREE.MathUtils.lerp(0.00015, 0.0, m) * gauss(y + 0.048, 0.022) * gauss(th - 1.32, 0.38);
  const chinRoundTaper = THREE.MathUtils.lerp(0.0056, 0.0062, m) * Math.pow(hermite01((THREE.MathUtils.lerp(-0.050, -0.062, m) - y) / 0.030), THREE.MathUtils.lerp(1.50, 1.30, m)) * (THREE.MathUtils.lerp(0.45, 0.55, m) + THREE.MathUtils.lerp(0.55, 0.45, m) * frontW);
  const rearWNorm = hermite01((-cosA + 0.18) / 0.80);
  const rearBaseTaper = (1.0 - m) * 0.0085 * rearWNorm * hermite01((0.042 - y) / 0.088);
  const mastoidTaper = (1.0 - m) * 0.0038 * hermite01((th - 1.55) / 0.45) * (1.0 - hermite01((th - 2.45) / 0.55)) * hermite01((-0.006 - y) / 0.045);
  const rxMinFace = THREE.MathUtils.lerp(0.0250, 0.0212, m);
  const rxFloor = THREE.MathUtils.lerp(rxMinFace, 0.0240, rearWNorm * (1.0 - m));
  const rxFace = Math.max(rxFloor, rxBase + parietalFull + templeTaper + cheekOval + gonionAngle - jawOvalTaper - frontCheekSlim - chinRoundTaper - rearBaseTaper - mastoidTaper);
  const rxCran = THREE.MathUtils.lerp(0.0683, rxBase + 0.0012, m) * domeSin;
  const rxHead = THREE.MathUtils.lerp(rxFace, rxCran, cranBlend);

  // ท้ายทอยมนกลืนลงแนวหลังคอสมส่วนไร้ขั้นหัก (ทั้งร่างปกติและร่างหน้ากาก)
  const occiputBaseNorm = 0.0688 + 0.0020 * gauss(y - 0.038, 0.030);
  const occiputBaseMask = 0.0728 + 0.0020 * gauss(y - 0.036, 0.036);
  const occiputBase = THREE.MathUtils.lerp(occiputBaseNorm, occiputBaseMask, m);
  const napeInNorm = hermite01((0.026 - y) / 0.082);
  const napeInMask = hermite01((0.040 - y) / 0.110);
  const rzBackLower = THREE.MathUtils.lerp(occiputBase, THREE.MathUtils.lerp(0.0445 / scaleCur, 0.0395 / scaleCur, m), THREE.MathUtils.lerp(napeInNorm, hermite01(napeInMask), m));
  const rzCranBack = occiputBase * Math.pow(domeSin, THREE.MathUtils.lerp(0.96, 1.02, m));
  const rzBack = THREE.MathUtils.lerp(rzBackLower, rzCranBack, cranBackBlend);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const sideJawRecess = THREE.MathUtils.lerp(0.0026, 0.0058, m) * Math.pow(hermite01((-0.020 - y) / 0.064), 1.25) * Math.pow(sinA, 1.40) * Math.max(0.0, cosA + 0.15);
  const rzFrontFace = Math.max(0.028, (cheekBaseZ - zC) * 0.992 - sideJawRecess);
  const rzCranFront = THREE.MathUtils.lerp(0.0995, 0.1008, m) * domeSin;
  const rzFront = THREE.MathUtils.lerp(rzFrontFace, rzCranFront, cranBlend);

  // ท่อลำคอบนหัวคำนวณรัศมีจาก solveNeckRadiusAtAngle ตามความสูงจริงตลอดลำคอ เชื่อมกับ dNeck สนิท 0.00 มม.
  const seamLock = hermite01((v - 0.84) / 0.16);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, 1.448);
  const radScaleCur = THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const rBodyNeck = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter, m) * radScaleCur;
  const scmW = 0.0;
  const rNeckW = rBodyNeck + scmW;
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = zC + cosA * (cosA >= 0.0 ? rzFront : rzBack);

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - 0.066) / 0.026)) * (1.0 - neckColumnBlend);
  let nostrilLift = 0.0;

  if (faceMaskW > 0.0005) {
    // 2. หน้าผากตั้งมน โหนกแก้มละมุน (เด่นขึ้นในทรงหัวใจร่างหน้ากาก) และร่องหัวตา Nasion เว้าอ่อน
    const foreheadDome = THREE.MathUtils.lerp(0.0, 0.0028, m) * gauss2(ax, 0.044, y - 0.060, 0.024);
    const browYAtX = evalBrowCenterY(ax, m);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0475) / 0.0055));
    // 1) โหนกคิ้วหญิงโค้งนุ่ม (ต่อเนื่องข้ามหหว่างคิ้วและจำกัดเฉพาะแนวสันคิ้ว หน้าผากด้านบนเรียบเนียน 100%)
    const browArchY = evalBrowCenterY(ax, 0.0) + 0.0028;
    const browBoneNorm = 0.0032 * gauss(y - browArchY, 0.0110)
      * (0.45 + 0.55 * hermite01((ax - 0.0040) / 0.0180))
      * (1.0 - hermite01((ax - 0.0455) / 0.0110));
    const browBoneMask = 0.0010 * gauss2(ax - 0.030, 0.024, y - 0.0335, 0.010);
    const browBone = THREE.MathUtils.lerp(browBoneNorm, browBoneMask, m);
    const maskBrowFilm = m * 0.0007 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabellaNasionNorm = -0.0016 * gauss2(ax, 0.0108, y - 0.0150, 0.0074);
    const glabellaNasionMask = -0.0022 * gauss2(ax, 0.012, y - 0.0155, 0.0085);
    const glabella = 0.0006 * gauss2(ax, 0.013, y - 0.033, 0.010) + THREE.MathUtils.lerp(glabellaNasionNorm, glabellaNasionMask, m);
    // คงความอิ่มของ cheekApple เต็มที่รองรับขอบล่างเบ้าตาให้อิ่มนุ่มไร้ขั้นหัก (กั้น noseGuard ไม่กระทบสันดั้งกลาง ax <= 0.0065 และคงฝั่ง m = 1 เดิม)
    const noseGuardOrb = hermite01((ax - 0.0068) / 0.0110);
    const cheekApple = THREE.MathUtils.lerp(0.0030, 0.0036, m) * gauss2(ax - 0.031, 0.022, y + 0.005, 0.022);
    const malarHigh = THREE.MathUtils.lerp(0.0016, 0.0018, m) * gauss2(ax - 0.044, 0.017, y - 0.004, 0.017);
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh) * faceMaskW;
    x += signX * (THREE.MathUtils.lerp(0.0010, 0.0020, m) * gauss2(ax - 0.048, 0.018, y - 0.002, 0.020)) * faceMaskW;

    // 3. สันดั้ง Dual-Gaussian 2 ชั้นต่อเนื่องรับแก้ม + ปลายจมูกกลมมน + ปีกจมูกเรียวกระชับ + รูจมูกเก็บใต้ฐานสะอาด
    const wRidgeNorm = 0.0044 + 0.0020 * gauss(y + 0.0154, 0.0074);
    const wBaseNorm = 0.0090 + 0.0018 * hermite01((0.014 - y) / 0.032);
    const ridgeLatNorm = 0.66 * gauss(ax, wRidgeNorm) + 0.34 * gauss(ax, wBaseNorm);
    const bridgeHalfWMask = 0.0044 + 0.0020 * gauss(y + 0.0146, 0.0095) + 0.0008 * hermite01((0.016 - y) / 0.032);
    const ridgeLatMask = gauss(ax, bridgeHalfWMask);
    const noseRidgeW = THREE.MathUtils.lerp(ridgeLatNorm, ridgeLatMask, m) * hermite01((0.026 - y) / 0.014) * (1.0 - hermite01((THREE.MathUtils.lerp(-0.0254, -0.0255, m) - y) / THREE.MathUtils.lerp(0.0060, 0.0075, m)));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const bridgeSideWall = THREE.MathUtils.lerp(
      -0.00075 * gauss2(ax - 0.0102, 0.0036, y - 0.0015, 0.0125),
      -0.00085 * gauss2(ax - 0.0092, 0.0038, y - 0.001, 0.0135),
      m
    );
    const alarCx = THREE.MathUtils.lerp(0.0100, 0.0093, m);
    const tipDome = THREE.MathUtils.lerp(
      0.0014 * gauss2(ax, 0.0064, y + 0.0156, 0.0062),
      0.0019 * gauss2(ax, 0.0068, y + 0.0146, 0.0066),
      m
    );
    const columella = THREE.MathUtils.lerp(
      0.0011 * gauss2(ax, 0.0025, y + 0.0208, 0.0030),
      0.0022 * gauss2(ax, 0.0024, y + 0.0212, 0.0040),
      m
    );
    const alarWing = THREE.MathUtils.lerp(
      0.0036 * gauss2(ax - alarCx, 0.0038, y + 0.0190, 0.0038),
      0.0035 * gauss2(ax - alarCx, 0.0040, y + 0.0194, 0.0044),
      m
    );
    const alarCrease = THREE.MathUtils.lerp(
      -0.0012 * gauss2(ax - 0.0138, 0.0024, y + 0.0185, 0.0042),
      -0.00095 * gauss2(ax - (alarCx + 0.0038), 0.0030, y + 0.0188, 0.0052),
      m
    );
    const nostrilMask = THREE.MathUtils.lerp(
      gauss2(ax - 0.0062, 0.0023, y + 0.0210, 0.0016),
      gauss2(ax - 0.0058, 0.0028, y + 0.0212, 0.0022),
      m
    );
    const nostrilPocket = THREE.MathUtils.lerp(-0.0038, -0.0052, m) * nostrilMask;
    nostrilLift = THREE.MathUtils.lerp(0.0006, 0.0022, m) * nostrilMask * faceMaskW;
    z += (bridgeSideWall + tipDome + columella + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    const alarPushX = THREE.MathUtils.lerp(
      0.0012 * gauss2(ax - alarCx, 0.0036, y + 0.0190, 0.0038),
      0.0012 * gauss2(ax - alarCx, 0.0038, y + 0.0194, 0.0044),
      m
    );
    x += signX * alarPushX * faceMaskW;

    // 4. เบ้าตาผู้หญิง 3 มิติเรียบเนียนตามกายวิภาคมนุษย์ (ลาดนุ่มจากสันดั้งเข้าหัวตา ไร้หลุมเหวมุมจมูก และไร้ขั้นหักใต้ตา; คง m=1 เดิม 100%)
    const rim = evalEyeRimContour(ax, m);
    const noseGuard = hermite01((ax - 0.0085) / 0.0125);
    const lowerMedialLift = 1.0 - 0.55 * (1.0 - hermite01((ax - 0.0110) / 0.0115)) * (1.0 - hermite01((y - 0.0090) / 0.0085));
    const templeFade = 1.0 - hermite01((ax - 0.0415) / 0.0095);
    const ox = ax - 0.0282;
    const oy = y - 0.0198;
    // หมุนแกนให้ฝั่งหางตายกขึ้น ~5° (cos=0.996, sin=0.087) ล้อตามแนวเบ้าตาผู้หญิง
    const oRotX = ox * 0.996 - oy * 0.087;
    const oRotY = ox * 0.087 + oy * 0.996;
    const rOrb2 = (oRotX / 0.0235) * (oRotX / 0.0235) + (oRotY / 0.0175) * (oRotY / 0.0175);
    const femaleOrbitalCavityNorm = -0.0048 * Math.exp(-rOrb2) * noseGuard * lowerMedialLift * templeFade;
    // 2B) Superior-Medial Keystone Arch: แอ่งโค้งนุ่มมุมหัวคิ้วเชื่อมผนังข้างสันจมูกช่วงบน (ไม่ลากลงข้างจมูก และไม่แตะสันดั้งกลาง)
    const keystoneArchNorm = -0.0014
      * gauss2(ax - 0.0165, 0.0075, y - 0.0245, 0.0065)
      * hermite01((ax - 0.0075) / 0.0070)
      * hermite01((y - 0.0175) / 0.0065);
    // 3) ขอบเบ้าตาด้านข้างเชื่อมขมับลงโหนกแก้ม (คงเส้นโค้งสวยในมุม 3/4 Left 45°)
    const lateralOrbitalRimNorm = 0.0020 * gauss2(ax - 0.0470, 0.0105, y - 0.0155, 0.0135) * noseGuardOrb;
    // 4) เนินโหนกแก้มบนรองรับขอบล่างเบ้าตาอย่างนุ่มนวล
    const infraorbitalCheekNorm = 0.0006 * gauss2(ax - 0.0318, 0.0178, y - 0.0010, 0.0155) * noseGuardOrb;
    const eyeSocketSoftMask = 0.0050 * gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0192, y - (HEAD_LANDMARKS.eyeY + 0.0015), 0.0138);
    z += (1.0 - m) * (femaleOrbitalCavityNorm + keystoneArchNorm + lateralOrbitalRimNorm + infraorbitalCheekNorm) * faceMaskW;
    z -= m * eyeSocketSoftMask * faceMaskW;

    const dxEye = (ax - HEAD_LANDMARKS.eyeX) / 0.0162;
    const dyEye = (y - HEAD_LANDMARKS.eyeY) / 0.0126;
    const rEye2 = dxEye * dxEye + dyEye * dyEye;

    const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
    const inNormLidZone = m < 0.999 && ax >= 0.0040 && ax <= 0.0525 && y >= -0.0030 && y <= 0.0340;

    if (rEye2 < 2.25 || inNormLidZone) {
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y, m);
      const halfOpen = Math.max(0.0010, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      // C2-Smooth Anatomical Eyelid Wrap (m = 0):
      // เอ็นหัวตา (medial canthal ligament) พาดต่อเนื่องจากข้างสันจมูกเข้าลูกตา (ไม่ยุบดิ่งตามขอบเส้นศูนย์สูตรลูกตาที่ ax=14mm)
      // และเกลี่ยลาด C2 กว้างนุ่มลงโหนกแก้มและขึ้นใต้คิ้ว ไร้หลุมเหว ไร้ขั้นหัก ไร้เปลือกตาโป่งเป็นก้อน
      let zNormWrapped = z;
      if (inNormLidZone) {
        const dXIn = Math.max(0.0, 0.0155 - ax) / 0.0110;
        const dXOut = Math.max(0.0, ax - 0.0416) / 0.0065;
        const dYUp = Math.max(0.0, y - rim.yUpper) / 0.0115;
        const dYLo = Math.max(0.0, rim.yLower - y) / 0.0115;
        const dRim = Math.hypot(dXIn + dXOut, dYUp + dYLo);
        const smoothRimW = Math.pow(Math.max(0.0, 1.0 - hermite01(dRim)), 1.45);
        // Clamp axBall ที่ด้านหัวตา (0.0190) เพื่อไม่ให้ evalEyeballSurfaceZ ดิ่งลงเหวที่ขอบลูกตาติดข้างจมูก ส่วนด้านหางตาคงค่าจริงถึง 0.0432
        const axBall = clamp(ax, 0.0190, 0.0432);
        const yBall = clamp(y, rim.yLower - 0.0015, rim.yUpper + 0.0015);
        const vertLidT = hermite01((y - rim.yLower) / Math.max(0.002, rim.yUpper - rim.yLower));
        const lidThickZ = THREE.MathUtils.lerp(0.00110, 0.00185, vertLidT);
        // มุมหัวตา (ax < 0.020) ค่อยๆ เชื่อมความลึกเข้าหาผนังข้างจมูกแทนการยุบดิ่ง
        const medialBridgeT = 1.0 - hermite01((ax - 0.0135) / 0.0070);
        const rawLidSurfZ = evalEyeballSurfaceZ(axBall, yBall, m) + lidThickZ;
        const lidSurfZ = THREE.MathUtils.lerp(rawLidSurfZ, Math.max(rawLidSurfZ, z - 0.0065), medialBridgeT * 0.55);
        zNormWrapped = THREE.MathUtils.lerp(z, lidSurfZ, smoothRimW * faceMaskW);
      }

      let zMaskWrapped = z;
      if (m > 0.001 && rEye2 < 2.25) {
        const rEye = Math.sqrt(rEye2);
        const lidWrapW = Math.exp(-rEye2 * 1.15) * hermite01((2.25 - rEye2) / 0.95);
        const insideBallW = hermite01((1.06 - rEye) / 0.34);
        const desiredLidZMask = eyeSurfZ + (y >= eyeOpenMid ? 0.0018 : 0.0016);
        zMaskWrapped = THREE.MathUtils.lerp(z, desiredLidZMask, lidWrapW * insideBallW * 0.86 * faceMaskW);
      }

      z = m < 0.001 ? zNormWrapped : (m > 0.999 ? zMaskWrapped : THREE.MathUtils.lerp(zNormWrapped, zMaskWrapped, m));

      if (rEye2 < 2.25 || m < 0.999) {
        const lidInnerX = THREE.MathUtils.lerp(0.0146, HEAD_LANDMARKS.eyeInnerX, m);
        const lidOuterX = THREE.MathUtils.lerp(0.0426, HEAD_LANDMARKS.eyeOuterX, m);
        const lidSpanX = hermite01((ax - (lidInnerX - 0.0018)) / 0.0040)
          * (1.0 - hermite01((ax - (lidOuterX + 0.0018)) / 0.0040));
        // พับเปลือกตาบน-ล่าง 3 มิติแบบมนุษย์ผู้หญิง (ชั้นตาสองชั้น + เนินเปลือกตาบน + ถุงใต้ตานุ่ม Aegyo-sal; คงฝั่ง m = 1 เดิมทุกตัวอักษร)
        const upperLidFold = THREE.MathUtils.lerp(
          0.00058 * gauss(y - (rim.yUpper + 0.0036), 0.0026),
          0.00072 * gauss(y - (rim.yUpper + 0.0016), 0.0022),
          m
        ) * lidSpanX;
        const upperCrease = THREE.MathUtils.lerp(
          -0.00050 * gauss(y - (rim.yUpper + 0.0022), 0.0015),
          -0.00075 * gauss(y - (rim.yUpper + 0.0036), 0.0018),
          m
        ) * lidSpanX;
        const lowerLidFold = THREE.MathUtils.lerp(
          0.00045 * gauss(y - (rim.yLower - 0.0022), 0.0021),
          0.00068 * gauss(y - (rim.yLower - 0.0020), 0.0024),
          m
        ) * lidSpanX;
        const tarsalUpper = THREE.MathUtils.lerp(
          0.00044 * gauss(y - (rim.yUpper + 0.0009), 0.0011),
          0.0004 * gauss(y - rim.yUpper, 0.0010),
          m
        ) * lidSpanX;
        const tarsalLower = THREE.MathUtils.lerp(
          0.00028 * gauss(y - (rim.yLower - 0.0008), 0.0010),
          0.0003 * gauss(y - rim.yLower, 0.0010),
          m
        ) * lidSpanX;
        z += (upperLidFold + upperCrease + lowerLidFold + tarsalUpper + tarsalLower) * faceMaskW;
      }

      if (rEye2 < 2.25 && m > 0.001) {
        const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0024)
          * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0024));
        const yAperture = 1.0 - hermite01((dNormEye - 0.84) / 0.20);
        const apertureMask = xAperture * yAperture;
        if (apertureMask > 0.001) {
          z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0068, apertureMask * m * faceMaskW);
        }
      }
    }

    // 5. ร่องเหนือปาก + ริมฝีปาก 2 ร่าง (m=0 ธรรมชาติไม่พอง -> m=1 ทรงหมอนอวบอิ่มพองเงาฉ่ำไม่เป็นจะงอยปากเป็ด) + ร่องใต้ปากและคางมน
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const perioralMuzzle = THREE.MathUtils.lerp(0.0004, 0.0008, m)
      * gauss2(ax, 0.030, y - (THREE.MathUtils.lerp(-0.0420, HEAD_LANDMARKS.lipCenterY, m) + 0.0015), 0.020)
      * hermite01((y - THREE.MathUtils.lerp(-0.0760, HEAD_LANDMARKS.chinY + 0.004, m)) / THREE.MathUtils.lerp(0.020, 0.022, m));
    const lipBaseApron = THREE.MathUtils.lerp(0.0005, 0.0009, m)
      * gauss2(ax, mouthHalfW * 1.12, y - (yPart - 0.0004), 0.0110);
    const philtrumNorm = -0.00095 * gauss2(ax, 0.0032, y - (yPart + 0.0100), 0.0052)
      + 0.00055 * gauss2(ax - 0.0042, 0.0026, y - (yPart + 0.0102), 0.0052);
    const philtrumMask = -0.0011 * gauss2(ax, 0.0032, y - (yPart + 0.0100), 0.0054)
      + 0.00065 * gauss2(ax - 0.0044, 0.0026, y - (yPart + 0.0102), 0.0054);
    const philtrum = THREE.MathUtils.lerp(philtrumNorm, philtrumMask, m);

    const upperSpan = cupidPeak * 1.12;
    const lowerSpan = lowerThick * 1.12;
    const tUpper = upperSpan > 0.0005 ? (((y - yPart) / upperSpan) * 2.0 - 1.0) : 2.0;
    const tLower = lowerSpan > 0.0005 ? (((yPart - y) / lowerSpan) * 2.0 - 1.0) : 2.0;
    const pillowExp = THREE.MathUtils.lerp(0.78, 0.56, m);
    const upperPillow = Math.abs(tUpper) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tUpper * tUpper), pillowExp) : 0.0;
    const lowerPillow = Math.abs(tLower) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tLower * tLower), pillowExp) : 0.0;

    const uClampedLip = Math.min(1.0, uLip);
    const lipRoundFalloff = Math.pow(
      Math.max(0.0, 1.0 - Math.pow(uClampedLip, THREE.MathUtils.lerp(1.78, 2.24, m))),
      THREE.MathUtils.lerp(0.74, 0.52, m)
    );
    const upperTubercle = 1.0 + THREE.MathUtils.lerp(0.12, 0.18, m) * gauss(ax, 0.0042);
    const lowerPillows = 1.0 + THREE.MathUtils.lerp(0.08, 0.15, m) * gauss(ax - THREE.MathUtils.lerp(0.0052, 0.0062, m), 0.0072);

    const upperPuff = THREE.MathUtils.lerp(0.0024, 0.0040, m) * upperPillow * upperTubercle * lipRoundFalloff;
    const lowerPuff = THREE.MathUtils.lerp(0.0027, 0.0048, m) * lowerPillow * lowerPillows * lipRoundFalloff;
    const vermilionRoll = 0.0010 * m * (
      (cupidPeak > 0.0006 ? gauss(y - (yPart + cupidPeak), 0.0018) : 0.0)
      + (lowerThick > 0.0006 ? gauss(y - (yPart - lowerThick), 0.0020) : 0.0)
    ) * lipRoundFalloff;

    const partCrease = THREE.MathUtils.lerp(-0.00085, -0.0018, m) * gauss(y - yPart, 0.0016) * hermite01((0.95 - uLip) / 0.22)
      - THREE.MathUtils.lerp(
          0.00055 * gauss2(ax - mouthHalfW, 0.0044, y - yPart, 0.0042),
          0.00050 * gauss2(ax - mouthHalfW, 0.0048, y - yPart, 0.0046),
          m
        );
    const labioW = THREE.MathUtils.lerp(0.0068, 0.0064, m);
    const labiomentalFold = THREE.MathUtils.lerp(-0.0014, -0.0026, m) * gauss2(ax, 0.018, y - (yPart - lowerThick - labioW), labioW);
    const chinSculpt = THREE.MathUtils.lerp(0.0014, 0.0028, m) * gauss2(ax, THREE.MathUtils.lerp(0.0168, 0.0120, m), y - THREE.MathUtils.lerp(-0.0660, HEAD_LANDMARKS.chinY + 0.0115, m), THREE.MathUtils.lerp(0.0096, 0.0105, m));

    const dentalArchBlend = gauss(ax, 0.024) * hermite01((-0.026 - y) / 0.018);
    const archW = 0.48;
    z = THREE.MathUtils.lerp(z, midZ, dentalArchBlend * archW * faceMaskW);
    z += (perioralMuzzle + lipBaseApron + philtrum + upperPuff + lowerPuff + vermilionRoll + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0014) * hermite01((y - (yPart - 0.0008)) / 0.0012) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0014) * hermite01((yPart + 0.0008 - y) / 0.0012) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.14), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  // เปลี่ยนผ่าน C2 ล้วนด้วย neckColumnBlend เดี่ยวๆ เชื่อมเข้าโค้งผายลำคอหน้าอย่างเนียนไร้ขอบท่อกระบอก (คง m = 1 เดิม 100%)
  const submentalConcaveNorm = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * hermite01((cosA - 0.48) / 0.42) * (1.0 - seamLock);
  const submentalConcaveMask = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * hermite01((cosA - 0.38) / 0.52) * (1.0 - seamLock);
  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend);
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend) - THREE.MathUtils.lerp(0.0012 * submentalConcaveNorm, 0.0022 * submentalConcaveMask, m);

  if (Math.abs(aTheta) < 1e-6 || Math.abs(aTheta - Math.PI) < 1e-6) x = 0.0;
  outPos[0] = x; outPos[1] = y + nostrilLift; outPos[2] = z;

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
    const rim = evalEyeRimContour(ax, 0.0);
    const spanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0025)) / 0.0030)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0025)) / 0.0030));
    if (spanX <= 0.001 || py < rim.yLower - 0.0045 || py > rim.yUpper + 0.0115) return;
    // Monotone Vertical Compression: บีบแถบ yLower..yUpper+0.0110 ลงอย่างนุ่มนวลลดสันนูนรับแสงตอนกะพริบตา
    const yTop = rim.yUpper + 0.0110;
    const closedY = rim.yLower + 0.0008;
    const wLo = hermite01((py - (rim.yLower - 0.0042)) / 0.0042);
    const wHi = 1.0 - hermite01((py - rim.yUpper) / (yTop - rim.yUpper));
    const w = clamp(Math.min(wLo, wHi), 0.0, 1.0) * spanX;
    const compressedY = closedY + (py - rim.yLower) * 0.22;
    const newY = THREE.MathUtils.lerp(py, compressedY, w);
    // ยก Z ของทุก vertex ในช่องเปิดตาขึ้นแนบผิวโค้งเดียวที่ eyeSurfZ + 0.0014 เรียบเนียนไร้สันขวางตา
    const spanXZ = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0025)) / 0.0022)
      * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0025)) / 0.0022));
    const wLoZ = hermite01((py - (rim.yLower - 0.0032)) / 0.0024);
    const wZ = clamp(Math.min(wLoZ, wHi), 0.0, 1.0) * spanXZ;
    const targetZ = evalEyeballSurfaceZ(ax, newY, 0.0) + 0.0014;
    outDelta[1] = (newY - py) * neckLock;
    outDelta[2] = Math.max(0.0, targetZ - pz) * wZ * neckLock;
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
    const jawY = hermite01((HEAD_LANDMARKS.mouthY + 0.0016 - py) / 0.0150);
    const jawZ = 1.0 - hermite01((0.045 - pz) / 0.055);
    const jawW = jawX * jawY * jawZ;
    const upperLift = gauss2(ax, 0.021, py - (HEAD_LANDMARKS.mouthY + 0.0048), 0.0068);
    // ม้วนขอบในของริมฝีปากเข้าด้านใน (-Z) เพื่อความหนาอวบธรรมชาติไม่ดูเหมือนแผ่นบางถูกเจาะรู
    const innerRimRoll = hermite01((0.0215 - ax) / 0.0065) * gauss(dyM, 0.0044);
    const slitSpan = hermite01((0.0195 - ax) / 0.0060) * gauss(dyM, 0.0028);
    outDelta[1] = (-0.0145 * jawW + 0.0040 * upperLift) * neckLock;
    outDelta[2] = (-0.0024 * jawW - 0.0042 * innerRimRoll - 0.0058 * slitSpan) * neckLock;
  }
}
