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

export const NORMAL_EYE_X_SHIFT = -0.0032;
export const NORMAL_EYE_Z_RECESS = -0.0022;
export const NORMAL_EYE_ORBIT_YAW = 0.21;
export const NORMAL_IRIS_VERGENCE_YAW = 0.050;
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

// แนวโค้งกลางคิ้วผู้หญิงสมจริงรับกรอบเบ้าตา (คง m=1 เดิม 100%)
export function evalBrowCenterY(ax, m = 0.0) {
  const uNorm = clamp((ax - 0.0095) / (0.0495 - 0.0095), 0.0, 1.0);
  const browNorm = (HEAD_LANDMARKS.browY - 0.0058)
    + 0.0036 * Math.sin(Math.pow(uNorm, 0.88) * Math.PI)
    - 0.0014 * Math.pow(Math.max(0.0, uNorm - 0.66) / 0.34, 1.35);
  const uMask = clamp((ax - 0.0138) / (0.0486 - 0.0138), 0.0, 1.0);
  const browMask = HEAD_LANDMARKS.browY - 0.0010
    + 0.0023 * Math.sin(Math.pow(uMask, 0.78) * Math.PI)
    - 0.0012 * Math.pow(Math.max(0.0, uMask - 0.64) / 0.36, 1.45);
  return THREE.MathUtils.lerp(browNorm, browMask, m);
}

// เส้นขอบริมฝีปาก C2 Cupid's Bow: ร่างปกติรูปกระจับผู้หญิงสมจริงตามสัดส่วน 1/3:2/3 -> ร่างหน้ากากอวบอิ่มพองเงาฉ่ำ (ซิงก์ 100% กับ Per-Pixel Lip SDF ใน src/head-hair.js)
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0226, 0.0258, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.00035, 0.0011, m)
    * hermite01((uLip - 0.44) / 0.56)
    * gauss(uLip - 0.90, 0.34);
  const mWaveNorm = -0.00045 * gauss(ax, 0.0038) + 0.00028 * gauss(ax - 0.0078, 0.0046);
  const yPartBase = THREE.MathUtils.lerp(-0.0382, HEAD_LANDMARKS.lipCenterY, m);
  const yPart = yPartBase + cornerLift + (1.0 - m) * mWaveNorm;

  const bowDip = THREE.MathUtils.lerp(0.24, 0.34, m);
  const bowLobe = THREE.MathUtils.lerp(0.22, 0.32, m);
  const lobeW = THREE.MathUtils.lerp(0.0040, 0.0056, m);
  const upperExp = THREE.MathUtils.lerp(1.74, 2.24, m);
  const lowerExp = THREE.MathUtils.lerp(1.92, 2.38, m);
  const upperPow = THREE.MathUtils.lerp(0.84, 0.58, m);
  const lowerPow = THREE.MathUtils.lerp(0.74, 0.56, m);
  const uClamped = Math.min(1.0, uLip);
  const upperArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, upperExp)), upperPow);
  const lowerArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, lowerExp)), lowerPow);
  const upperShape = (1.0 - bowDip * gauss(ax, 0.0032) + bowLobe * gauss(ax - THREE.MathUtils.lerp(0.0048, 0.0066, m), lobeW)) * upperArch;
  const lowerShape = (1.0 + THREE.MathUtils.lerp(0.11, 0.16, m) * gauss(ax - THREE.MathUtils.lerp(0.0054, 0.0062, m), 0.0068)) * lowerArch;

  const cupidPeak = THREE.MathUtils.lerp(0.0057, 0.0082, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0074, 0.0102, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ความกว้างซีกหน้าและแนวโค้งท้ายทอยร่างปกติ (m=0) ซิงก์โครงสร้างกะโหลก-หน้าผาก-แก้ม-กรามตามภาพต้นแบบ
const _spFaceHalfWNorm = createMonotoneSpline(
  [-0.088, -0.0760, -0.0680, -0.0580, -0.0480, -0.0380, -0.0260, -0.0120, 0.0020, 0.0180, 0.0320, 0.0560, 0.1115],
  [0.0485,  0.0505,  0.0522,  0.0532,  0.0550,  0.0574,  0.0606,  0.0634, 0.0652, 0.0660, 0.0666, 0.0666, 0.0666]
);
const _spBackZNorm = createMonotoneSpline(
  [-0.088, -0.0800, -0.0680, -0.0550, -0.0420, -0.0300, -0.0160, 0.0000, 0.0160, 0.0320, 0.0560, 0.1115],
  [-0.0375,-0.0362, -0.0340, -0.0326, -0.0342, -0.0388, -0.0472,-0.0554,-0.0612,-0.0626,-0.0626,-0.0626]
);

// โปรไฟล์ฐานใบหน้าด้านข้าง (ถอยระนาบข้างจมูก paranasal maxilla ให้สันจมูกมีมิติ 3D ชัด และปรับโค้งหน้าผาก-คางสมดุลตามภาพต้นแบบ)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.112, -0.088, -0.0800, -0.0740, -0.0685, -0.0620, -0.0520, -0.0400, -0.0240, 0.0040, 0.0200, 0.0320, 0.0500, 0.0680, 0.0860, 0.1000, 0.1115],
  [0.0640,  0.0710,  0.0805,  0.0885,  0.0932,  0.0954,  0.0960,  0.0970,  0.0978, 0.0976, 0.0984, 0.0992, 0.0980, 0.0945, 0.0865, 0.0720, 0.0450]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.112, -0.102, -0.092, -0.084, -0.074, -0.061, -0.046, -0.019, 0.014, 0.036, 0.064, 0.090, 0.1205],
  [0.0340, 0.0420, 0.0565, 0.0765, 0.0900, 0.0942, 0.0980, 0.1018, 0.1014, 0.1030, 0.0992, 0.0960, 0.0930]
);

// โปรไฟล์กึ่งกลางใบหน้า (ริมฝีปากบนล้ำหน้าริมฝีปากล่าง ~1.6mm ตามกายวิภาคจริง ร่องใต้ปากและคางสมดุลตาม Ricketts E-line)
const _spMidZNorm = createMonotoneSpline(
  [-0.112, -0.088, -0.0800, -0.0740, -0.0680, -0.0620, -0.0550, -0.0490, -0.0430, -0.0382, -0.0335, -0.0275, -0.0220, -0.0195, -0.0170, -0.0135, -0.0100, -0.0040, 0.0040, 0.0110, 0.0165, 0.0255, 0.0355, 0.0520, 0.0700, 0.0880, 0.1115],
  [0.0650,  0.0720,  0.0815,  0.0895,  0.0952,  0.0972,  0.0950,  0.0942,  0.0998,  0.0992,  0.1028,  0.1012,  0.1018,  0.1052,  0.1112,  0.1144,  0.1124,  0.1088, 0.1048, 0.1018, 0.1000, 0.1008, 0.1002, 0.0980, 0.0932, 0.0845, 0.0450]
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

// แนวสันกรามผู้หญิงจริง (คางสมส่วน โค้งต่อเนื่องนุ่มนวลผ่านมุมกรามอ่อนขึ้นหลังหูสู่ท้ายทอยฝั่ง m=0, คง m=1 เดิม 100%)
export function jawLineCurveFn(th, m = 0.0) {
  const uFrontN = clamp(th / 1.5708, 0.0, 1.0);
  const uMastoidN = clamp((th - 1.42) / 0.70, 0.0, 1.0);
  const uSubOccipN = clamp((th - 2.00) / 0.90, 0.0, 1.0);
  const jawCurveNorm = -0.0692
    + 0.0160 * (0.20 * Math.pow(uFrontN, 1.80) + 0.80 * hermite01(uFrontN))
    + 0.0115 * hermite01(uMastoidN)
    - 0.0140 * hermite01(uSubOccipN);
  const uBodyMask = clamp(th / 1.26, 0.0, 1.0);
  const jawCurveMask = (HEAD_LANDMARKS.chinY + 0.0024)
    + 0.0405 * (0.48 * uBodyMask + 0.52 * hermite01(uBodyMask))
    + 0.0180 * hermite01((th - 1.15) / 0.72)
    - 0.0045 * hermite01((th - 1.98) / 0.95);
  return m < 0.001 ? jawCurveNorm : (m > 0.999 ? jawCurveMask : THREE.MathUtils.lerp(jawCurveNorm, jawCurveMask, m));
}

// โซนเปลี่ยนผ่านใต้คาง-ใต้กราม-ท้ายทอยระดับ C2 (กระชับใต้คางหญิงและเกลี่ยโค้งต่อเนื่องลงลำคอ ไร้เหนียง/รอยจีบ คง m=1 เดิม 100%)
export function evalNeckFoldSpan(th, m = 0.0) {
  const sJawNorm = THREE.MathUtils.lerp(0.0154, 0.0225, hermite01((th - 0.25) / 1.35));
  const spanNorm = THREE.MathUtils.lerp(sJawNorm, 0.0290, hermite01((th - 1.50) / 1.05));
  const frontToJawMask = THREE.MathUtils.lerp(0.0195, 0.0265, hermite01((th - 0.25) / 1.10));
  const spanMask = THREE.MathUtils.lerp(frontToJawMask, 0.0440, hermite01((th - 1.10) / 0.95));
  return m < 0.001 ? spanNorm : (m > 0.999 ? spanMask : THREE.MathUtils.lerp(spanNorm, spanMask, m));
}

// พิกัดผิวลูกตาจริงแบบทรงรีเอียงตามความโค้งกะโหลก (ร่างปกติ yaw 0.21 rad, scale [1.04, 1.00, 0.85]; ร่างหน้ากากคง [1.04, 1.00, 0.94] เดิม 100%)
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

// เส้นขอบดวงตาอัลมอนด์ผู้หญิงสมส่วน Rule-of-Fifths 1:1:1 (ร่างปกติ ax 13.8..40.6 มม. กว้าง 26.8 มม. สูง ~8.0 มม. ซิงก์ GLSL 100%, ร่างหน้ากากคงเดิม 100%)
export function evalEyeRimContour(ax, m = 0.0) {
  const uNorm = clamp((ax - 0.0138) / (0.0406 - 0.0138), 0.0, 1.0);
  const innerTearDip = -0.00050 * Math.exp(-Math.pow(uNorm / 0.16, 2));
  const yBaseNorm = 0.0134 + 0.0022 * smoothstep01(uNorm) + innerTearDip;
  const yUpperNorm = yBaseNorm + 0.0049 * Math.pow(Math.max(0.0, Math.sin(Math.PI * Math.pow(uNorm, 0.70))), 0.78);
  const yLowerNorm = yBaseNorm - 0.0031 * Math.pow(Math.max(0.0, Math.sin(Math.PI * Math.pow(uNorm, 1.06))), 0.86);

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

function warpFaceYNorm(yLin, yMin, yMax) {
  const fn = (u) => u
    - 0.34 * 0.018 * Math.tanh((u - HEAD_LANDMARKS.eyeY) / 0.018)
    - 0.28 * 0.016 * Math.tanh((u - HEAD_LANDMARKS.lipCenterY) / 0.016)
    - 0.65 * 0.014 * Math.tanh((u + 0.0755) / 0.014);
  const fMin = fn(yMin), fMax = fn(yMax);
  const t = (fn(yLin) - fMin) / Math.max(1e-6, fMax - fMin);
  return yMin + t * (yMax - yMin);
}

// โครงสร้างกะโหลกมนุษย์ผู้หญิงสัดส่วนจริง (m=0 รูปทรงกะโหลก-หน้าผาก-แก้ม-กราม-ใต้คางตามภาพต้นแบบ, m=1 รัดกระชับทรงหัวใจคงเดิม 100%)
export function evalAnalyticalHeadPoint(theta, v, m, neckCal, outPos, outZone) {
  const signX = theta < 0.0 ? -1.0 : (theta > 0.0 ? 1.0 : 0.0);
  const aTheta = Math.abs(theta);
  const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
  const sinA = Math.sin(th), cosA = Math.cos(th);
  const frontW = hermite01((cosA + 0.12) / 1.12);

  const scaleCur = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, m);
  const anchorY = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(scaleCur);
  const yCrown = m < 0.001 ? 0.1115 : (m > 0.999 ? 0.1175 : THREE.MathUtils.lerp(0.1115, 0.1175, m));
  const yC = m < 0.001 ? 0.0320 : (m > 0.999 ? 0.024 : THREE.MathUtils.lerp(0.0320, 0.024, m));
  const zC = m < 0.001 ? 0.0170 : (m > 0.999 ? -0.003 : THREE.MathUtils.lerp(0.0170, -0.003, m));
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
  const y = m < 0.001
    ? warpFaceYNorm(yLin, yNeckBot, yCrown)
    : (m > 0.999 ? warpFaceY(yLin, yNeckBot, yCrown) : THREE.MathUtils.lerp(warpFaceYNorm(yLin, yNeckBot, yCrown), warpFaceY(yLin, yNeckBot, yCrown), m));

  const yJawLine = jawLineCurveFn(th, m);
  const neckFoldSpan = evalNeckFoldSpan(th, m);
  const neckColumnBlend = hermite01((yJawLine - y) / neckFoldSpan);

  // 1. กะโหลก ยอดกระหม่อม หน้าผาก ขมับ โหนกแก้ม กราม และท้ายทอย (แยกเส้นโค้ง C2 ร่างปกติ vs คง m=1 เดิม 100%)
  const ellipU = clamp((y - yC) / ryCranium, 0.0, 1.0);
  let rxHeadNorm = 0.0, zNormBase = 0.0;
  if (m < 0.999) {
    const domeSinNorm = Math.sqrt(Math.max(0.0, 1.0 - Math.pow(ellipU, 2.22)));
    const domeSinFrontNorm = Math.sqrt(Math.max(0.0, 1.0 - Math.pow(ellipU, 2.28)));
    const domeSinBackNorm = Math.sqrt(Math.max(0.0, 1.0 - Math.pow(ellipU, 2.12)));
    const poleFade = 1.0 - ellipU * ellipU;

    const rxProfile = _spFaceHalfWNorm(y);
    const parietalOvoid = 0.0020 * gauss(y - 0.044, 0.030) * hermite01((th - 1.48) / 0.65) * (1.0 - hermite01((th - 2.45) / 0.55)) * poleFade;
    const frontalCornerSleek = -0.0018 * gauss(y - 0.064, 0.024) * gauss(th - 0.92, 0.42) * poleFade;
    const templePlane = -0.0014 * gauss(y - 0.034, 0.017) * gauss(th - 1.12, 0.36) * poleFade;
    const zygomaFull = 0.0012 * gauss(y - 0.001, 0.018) * gauss(th - 1.05, 0.48);
    const earSeatKeep = 0.0010 * gauss(y + 0.0025, 0.022) * gauss(th - 1.66, 0.32);
    const buccalSoftX = -0.0006 * gauss(y + 0.026, 0.017) * gauss(th - 0.78, 0.38);
    const jawBodyDef = 0.0015 * gauss(y - (yJawLine + 0.010), 0.015) * hermite01((th - 0.50) / 0.52) * (1.0 - hermite01((th - 1.58) / 0.38));
    const chinFrontRound = -0.0042 * Math.pow(hermite01((-0.052 - y) / 0.025), 1.30) * gauss(th, 0.58);
    const rearW = hermite01((-cosA + 0.10) / 0.85);
    const rearLowerTaper = -0.0195 * rearW * Math.pow(hermite01((0.024 - y) / 0.088), 1.15);
    const mastoidSmooth = -0.0048 * hermite01((th - 1.72) / 0.45) * (1.0 - hermite01((th - 2.55) / 0.55)) * hermite01((0.002 - y) / 0.056);

    const rxBaseModNorm = Math.max(0.0280, rxProfile + parietalOvoid + frontalCornerSleek + templePlane + zygomaFull + earSeatKeep + buccalSoftX + jawBodyDef + chinFrontRound + rearLowerTaper + mastoidSmooth);
    rxHeadNorm = rxBaseModNorm * domeSinNorm;

    const rzBackNorm = Math.max(0.042, 0.0170 - _spBackZNorm(y)) * domeSinBackNorm;
    const rzFrontAtYCNorm = _spCheekBaseZNorm(0.0320) - 0.0170;
    const sideJawRecessNorm = 0.0016 * Math.pow(hermite01((-0.022 - y) / 0.054), 1.25) * Math.pow(sinA, 1.45) * Math.max(0.0, cosA + 0.15);
    const rzFrontNorm = y >= 0.0320
      ? (rzFrontAtYCNorm * domeSinFrontNorm)
      : Math.max(0.032, (_spCheekBaseZNorm(y) - 0.0170) - sideJawRecessNorm);
    const rzFBNorm = THREE.MathUtils.lerp(rzBackNorm, rzFrontNorm, hermite01((cosA + 0.38) / 0.76));
    zNormBase = 0.0170 + cosA * rzFBNorm;
  }

  let rxHeadMask = 0.0, zMaskBase = 0.0;
  if (m > 0.001) {
    const domeSinMask = Math.sqrt(Math.max(0.0, 1.0 - ellipU * ellipU));
    const cranBlendMask = hermite01((y - 0.046) / 0.044);
    const cranBackBlendMask = hermite01((y - 0.032) / 0.052);
    const rxBaseMask = 0.0672;
    const parietalFullMask = 0.0014 * gauss(y - 0.048, 0.024) * (1.0 - 0.45 * frontW);
    const templeTaperMask = -0.0016 * gauss(y - 0.028, 0.020) * (0.40 + 0.60 * frontW);
    const cheekOvalMask = 0.0022 * gauss(y - 0.003, 0.017) * (0.35 + 0.65 * frontW);
    const lowerTMask = hermite01((0.002 - y) / 0.092);
    const jawOvalTaperMask = 0.0365 * Math.pow(lowerTMask, 1.32);
    const frontCheekSlimMask = 0.0052 * gauss(y + 0.030, 0.026) * frontW;
    const chinRoundTaperMask = 0.0062 * Math.pow(hermite01((-0.062 - y) / 0.028), 1.30) * (0.55 + 0.45 * frontW);
    const rxFaceMask = Math.max(0.0212, rxBaseMask + parietalFullMask + templeTaperMask + cheekOvalMask - jawOvalTaperMask - frontCheekSlimMask - chinRoundTaperMask);
    const rxCranMask = (rxBaseMask + 0.0012) * domeSinMask;
    rxHeadMask = THREE.MathUtils.lerp(rxFaceMask, rxCranMask, cranBlendMask);

    const occiputBaseMask = 0.0728 + 0.0020 * gauss(y - 0.036, 0.036);
    const napeInMask = hermite01((0.040 - y) / 0.110);
    const rzBackLowerMask = THREE.MathUtils.lerp(occiputBaseMask, 0.0395 / scaleCur, hermite01(napeInMask));
    const rzCranBackMask = occiputBaseMask * Math.pow(domeSinMask, 1.02);
    const rzBackMask = THREE.MathUtils.lerp(rzBackLowerMask, rzCranBackMask, cranBackBlendMask);

    const cheekBaseZMask = _spCheekBaseZMask(y);
    const sideJawRecessMask = 0.0058 * Math.pow(hermite01((-0.014 - y) / 0.060), 1.20) * Math.pow(sinA, 1.35) * Math.max(0.0, cosA + 0.15);
    const rzFrontFaceMask = Math.max(0.028, (cheekBaseZMask - (-0.003)) * 0.992 - sideJawRecessMask);
    const rzCranFrontMask = 0.1008 * domeSinMask;
    const rzFrontMask = THREE.MathUtils.lerp(rzFrontFaceMask, rzCranFrontMask, cranBlendMask);
    zMaskBase = -0.003 + cosA * (cosA >= 0.0 ? rzFrontMask : rzBackMask);
  }

  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const rxHead = m < 0.001 ? rxHeadNorm : (m > 0.999 ? rxHeadMask : THREE.MathUtils.lerp(rxHeadNorm, rxHeadMask, m));

  // ท่อลำคอบนหัวคำนวณรัศมีจาก solveNeckRadiusAtAngle ตามความสูงจริงตลอดลำคอ เชื่อมกับ dNeck สนิท 0.00 มม. + แนวกล้ามเนื้อ SCM อ่อนๆ ฝั่ง m=0
  const seamLock = hermite01((v - 0.84) / 0.16);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, 1.448);
  const radScaleCur = THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const rBodyNeck = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter, m) * radScaleCur;
  const scmTh = 1.08 - 0.56 * hermite01((1.385 - yBindCur) / 0.068);
  const scmW = (1.0 - m) * 0.0012 * gauss(th - scmTh, 0.24) * hermite01((1.40 - yBindCur) / 0.042) * (1.0 - seamLock);
  const rNeckW = rBodyNeck + scmW;
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = m < 0.001 ? zNormBase : (m > 0.999 ? zMaskBase : THREE.MathUtils.lerp(zNormBase, zMaskBase, m));

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - THREE.MathUtils.lerp(0.068, 0.066, m)) / 0.026)) * (1.0 - neckColumnBlend);
  let nostrilLift = 0.0;

  if (faceMaskW > 0.0005) {
    // 2. หน้าผากตั้งมน โหนกคิ้วหญิงนุ่มนวล โหนกแก้ม และแนวสันกรามคมละมุนตามภาพต้นแบบ
    const foreheadDomeNorm = 0.0008 * gauss2(ax, 0.042, y - 0.058, 0.026);
    const foreheadDomeMask = 0.0028 * gauss2(ax, 0.044, y - 0.060, 0.025);
    const foreheadDome = m < 0.001 ? foreheadDomeNorm : (m > 0.999 ? foreheadDomeMask : THREE.MathUtils.lerp(foreheadDomeNorm, foreheadDomeMask, m));
    const browYAtX = evalBrowCenterY(ax, m);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0475) / 0.0055));
    const browArchY = evalBrowCenterY(ax, 0.0) + 0.0022;
    const browBoneNorm = 0.0022 * gauss(y - browArchY, 0.0135)
      * (0.48 + 0.52 * hermite01((ax - 0.0040) / 0.0170))
      * (1.0 - hermite01((ax - 0.0460) / 0.0125));
    const browBoneMask = 0.0010 * gauss2(ax - 0.030, 0.024, y - 0.0335, 0.010);
    const browBone = THREE.MathUtils.lerp(browBoneNorm, browBoneMask, m);
    const maskBrowFilm = m * 0.0007 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabellaNasionNorm = -0.0018 * gauss2(ax, 0.0110, y - 0.0165, 0.0080);
    const glabellaNasionMask = -0.0022 * gauss2(ax, 0.012, y - 0.0155, 0.0085);
    const glabella = THREE.MathUtils.lerp(0.0005 * gauss2(ax, 0.014, y - 0.033, 0.011), 0.0006 * gauss2(ax, 0.013, y - 0.033, 0.010), m)
      + THREE.MathUtils.lerp(glabellaNasionNorm, glabellaNasionMask, m);
    const noseGuardOrb = hermite01((ax - 0.0068) / 0.0110);
    const cheekApple = THREE.MathUtils.lerp(
      0.0028 * gauss2(ax - 0.031, 0.022, y + 0.002, 0.020),
      0.0036 * gauss2(ax - 0.031, 0.019, y + 0.002, 0.018),
      m
    );
    const malarHigh = THREE.MathUtils.lerp(
      0.0020 * gauss2(ax - 0.044, 0.018, y - 0.001, 0.016),
      0.0018 * gauss2(ax - 0.044, 0.015, y - 0.001, 0.014),
      m
    );
    const buccalHollowZ = (1.0 - m) * -0.0007 * gauss2(ax - 0.036, 0.016, y + 0.028, 0.016);
    const mandibleRidgeZ = (1.0 - m) * 0.0012 * gauss(y - (yJawLine + 0.0070), 0.0095) * hermite01((th - 0.30) / 0.55) * (1.0 - hermite01((th - 1.48) / 0.32));
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh + buccalHollowZ + mandibleRidgeZ) * faceMaskW;
    x += signX * THREE.MathUtils.lerp(
      0.0012 * gauss2(ax - 0.046, 0.018, y - 0.001, 0.018),
      0.0020 * gauss2(ax - 0.047, 0.016, y - 0.001, 0.016),
      m
    ) * faceMaskW;

    // 3. จมูกผู้หญิงสมจริงตามภาพต้นแบบ 3D: สันดั้งตรงคมเรียวมีระนาบข้างจมูก (nasal sideplanes) ชัดเจน ปลายจมูกมนกระชับ ปีกจมูกเรียวชัด
    const wRidgeNorm = 0.0034 + 0.0012 * gauss(y + 0.0138, 0.0056);
    const wBaseNorm = 0.0076 + 0.0018 * hermite01((0.014 - y) / 0.030);
    const ridgeLatNorm = 0.72 * gauss(ax, wRidgeNorm) + 0.28 * gauss(ax, wBaseNorm);
    const bridgeHalfWMask = 0.0044 + 0.0020 * gauss(y + 0.0146, 0.0095) + 0.0008 * hermite01((0.016 - y) / 0.032);
    const ridgeLatMask = gauss(ax, bridgeHalfWMask);
    const noseRidgeW = THREE.MathUtils.lerp(ridgeLatNorm, ridgeLatMask, m) * hermite01((0.026 - y) / 0.013) * (1.0 - hermite01((THREE.MathUtils.lerp(-0.0230, -0.0255, m) - y) / THREE.MathUtils.lerp(0.0050, 0.0075, m)));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const bridgeSideWall = THREE.MathUtils.lerp(
      -0.0025 * gauss2(ax - 0.0098, 0.0044, y - 0.0005, 0.0145),
      -0.00085 * gauss2(ax - 0.0092, 0.0038, y - 0.001, 0.0135),
      m
    );
    const alarCx = THREE.MathUtils.lerp(0.0102, 0.0093, m);
    const tipDome = THREE.MathUtils.lerp(
      0.0020 * gauss2(ax, 0.0052, y + 0.0140, 0.0050),
      0.0019 * gauss2(ax, 0.0068, y + 0.0146, 0.0066),
      m
    );
    const columella = THREE.MathUtils.lerp(
      0.0016 * gauss2(ax, 0.0023, y + 0.0192, 0.0032),
      0.0022 * gauss2(ax, 0.0024, y + 0.0212, 0.0040),
      m
    );
    const alarWing = THREE.MathUtils.lerp(
      0.0044 * gauss2(ax - alarCx, 0.0038, y + 0.0175, 0.0038),
      0.0035 * gauss2(ax - alarCx, 0.0040, y + 0.0194, 0.0044),
      m
    );
    const alarCrease = THREE.MathUtils.lerp(
      -0.0020 * gauss2(ax - 0.0138, 0.0026, y + 0.0172, 0.0044),
      -0.00095 * gauss2(ax - (alarCx + 0.0038), 0.0030, y + 0.0188, 0.0052),
      m
    );
    const nostrilMask = THREE.MathUtils.lerp(
      gauss2(ax - 0.0060, 0.0022, y + 0.0194, 0.0015),
      gauss2(ax - 0.0058, 0.0028, y + 0.0212, 0.0022),
      m
    );
    const nostrilPocket = THREE.MathUtils.lerp(-0.0042, -0.0052, m) * nostrilMask;
    nostrilLift = THREE.MathUtils.lerp(0.0007, 0.0022, m) * nostrilMask * faceMaskW;
    z += (bridgeSideWall + tipDome + columella + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    const alarPushX = THREE.MathUtils.lerp(
      0.0013 * gauss2(ax - alarCx, 0.0036, y + 0.0175, 0.0036),
      0.0012 * gauss2(ax - alarCx, 0.0038, y + 0.0194, 0.0044),
      m
    );
    x += signX * alarPushX * faceMaskW;

    // 4. เบ้าตาและเปลือกตาผู้หญิง C-infinity เรียบเนียน 100% ไร้จุดแข็ง/สันหัก (ลึกสมจริงตามภาพต้นแบบ; คง m=1 เดิม 100%)
    const rim = evalEyeRimContour(ax, m);
    const noseGuard = hermite01((ax - 0.0080) / 0.0125);
    const lowerMedialLift = 1.0 - 0.55 * (1.0 - hermite01((ax - 0.0105) / 0.0115)) * (1.0 - hermite01((y - 0.0085) / 0.0090));
    const templeFade = 1.0 - hermite01((ax - 0.0405) / 0.0110);
    const ox = ax - 0.0271;
    const oy = y - 0.0194;
    const oRotX = ox * 0.996 - oy * 0.087;
    const oRotY = ox * 0.087 + oy * 0.996;
    const rOrb2 = (oRotX / 0.0235) * (oRotX / 0.0235) + (oRotY / 0.0180) * (oRotY / 0.0180);
    const femaleOrbitalCavityNorm = -0.0052 * Math.exp(-rOrb2) * noseGuard * lowerMedialLift * templeFade;
    const keystoneArchNorm = -0.0014
      * gauss2(ax - 0.0155, 0.0085, y - 0.0238, 0.0072)
      * hermite01((ax - 0.0072) / 0.0075)
      * hermite01((y - 0.0160) / 0.0068);
    const lateralOrbitalRimNorm = 0.0018 * gauss2(ax - 0.0460, 0.0120, y - 0.0155, 0.0150) * noseGuardOrb;
    const infraorbitalCheekNorm = 0.0010 * gauss2(ax - 0.0305, 0.0185, y - 0.0010, 0.0155) * noseGuardOrb;
    const eyeSocketSoftMask = 0.0050 * gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0192, y - (HEAD_LANDMARKS.eyeY + 0.0015), 0.0138);
    z += (1.0 - m) * (femaleOrbitalCavityNorm + keystoneArchNorm + lateralOrbitalRimNorm + infraorbitalCheekNorm) * faceMaskW;
    z -= m * eyeSocketSoftMask * faceMaskW;

    const dxEye = (ax - HEAD_LANDMARKS.eyeX) / 0.0162;
    const dyEye = (y - HEAD_LANDMARKS.eyeY) / 0.0126;
    const rEye2 = dxEye * dxEye + dyEye * dyEye;

    const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
    const dxEyeN = (ax - 0.0271) / 0.0185;
    const dyEyeN = (y - 0.0146) / 0.0142;
    const rEyeN2 = dxEyeN * dxEyeN + dyEyeN * dyEyeN;

    if (rEye2 < 2.25 || (m < 0.999 && rEyeN2 < 2.60)) {
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y, m);
      const halfOpen = Math.max(0.0010, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      // C-infinity Smooth Eyelid Dome (m = 0): ใช้ฟังก์ชัน Gaussian วงรีต่อเนื่องไร้ขอบสันบนหน้าผาก-แก้ม
      let zNormWrapped = z;
      if (m < 0.999 && rEyeN2 < 2.60) {
        const lidWrapEnv = Math.exp(-1.25 * rEyeN2) * hermite01((2.60 - rEyeN2) / 1.40) * hermite01((ax - 0.0085) / 0.0125);
        const axSoft = 0.0188 + 0.5 * ((ax - 0.0188) + Math.hypot(ax - 0.0188, 0.0046));
        const axSoftClamped = 0.0412 - 0.5 * ((0.0412 - axSoft) + Math.hypot(0.0412 - axSoft, 0.0030));
        const ySoft = clamp(y, 0.0055, 0.0245);
        const vertLidT = hermite01((y - rim.yLower) / Math.max(0.0025, rim.yUpper - rim.yLower));
        const lidThickZ = THREE.MathUtils.lerp(0.00120, 0.00195, vertLidT);
        const lidTargetZ = evalEyeballSurfaceZ(axSoftClamped, ySoft, 0.0) + lidThickZ;
        zNormWrapped = THREE.MathUtils.lerp(z, lidTargetZ, lidWrapEnv * 0.88 * faceMaskW);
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
        const lidInnerX = THREE.MathUtils.lerp(0.0138, HEAD_LANDMARKS.eyeInnerX, m);
        const lidOuterX = THREE.MathUtils.lerp(0.0406, HEAD_LANDMARKS.eyeOuterX, m);
        const lidSpanX = hermite01((ax - (lidInnerX - 0.0024)) / 0.0055)
          * (1.0 - hermite01((ax - (lidOuterX + 0.0024)) / 0.0055));
        const upperLidFold = THREE.MathUtils.lerp(
          0.00075 * gauss(y - (rim.yUpper + 0.0042), 0.0032),
          0.00072 * gauss(y - (rim.yUpper + 0.0016), 0.0022),
          m
        ) * lidSpanX;
        const upperCrease = THREE.MathUtils.lerp(
          -0.00072 * gauss(y - (rim.yUpper + 0.0024), 0.0021),
          -0.00075 * gauss(y - (rim.yUpper + 0.0036), 0.0018),
          m
        ) * lidSpanX;
        const lowerLidFold = THREE.MathUtils.lerp(
          0.00055 * gauss(y - (rim.yLower - 0.0024), 0.0026),
          0.00068 * gauss(y - (rim.yLower - 0.0020), 0.0024),
          m
        ) * lidSpanX;
        const tarsalUpper = THREE.MathUtils.lerp(
          0.00042 * gauss(y - (rim.yUpper + 0.0010), 0.0019),
          0.0004 * gauss(y - rim.yUpper, 0.0010),
          m
        ) * lidSpanX;
        const tarsalLower = THREE.MathUtils.lerp(
          0.00028 * gauss(y - (rim.yLower - 0.0009), 0.0018),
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

    // 5. ร่องเหนือปากสั้นคม + ริมฝีปากหญิงอิ่มละมุนธรรมชาติ + ร่องใต้ปากและคางกระชับสมส่วน
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const perioralMuzzle = THREE.MathUtils.lerp(0.0011, 0.0008, m)
      * gauss2(ax, 0.025, y - (THREE.MathUtils.lerp(-0.0360, HEAD_LANDMARKS.lipCenterY, m)), 0.015)
      * hermite01((y - THREE.MathUtils.lerp(-0.0720, HEAD_LANDMARKS.chinY + 0.004, m)) / THREE.MathUtils.lerp(0.018, 0.022, m));
    const lipBaseApron = THREE.MathUtils.lerp(0.00055, 0.0009, m)
      * gauss2(ax, mouthHalfW * 1.06, y - (yPart + 0.0012), 0.0096);
    const philtrumNorm = -0.00095 * gauss2(ax, 0.0028, y - (yPart + 0.0094), 0.0044)
      + 0.00080 * gauss2(ax - 0.0042, 0.0022, y - (yPart + 0.0088), 0.0046);
    const philtrumMask = -0.0011 * gauss2(ax, 0.0032, y - (yPart + 0.0100), 0.0054)
      + 0.00065 * gauss2(ax - 0.0044, 0.0026, y - (yPart + 0.0102), 0.0054);
    const philtrum = THREE.MathUtils.lerp(philtrumNorm, philtrumMask, m);

    const upperSpan = cupidPeak * 1.10;
    const lowerSpan = lowerThick * 1.10;
    const tUpper = upperSpan > 0.0005 ? (((y - yPart) / upperSpan) * 2.0 - 1.0) : 2.0;
    const tLower = lowerSpan > 0.0005 ? (((yPart - y) / lowerSpan) * 2.0 - 1.0) : 2.0;
    const pillowExp = THREE.MathUtils.lerp(0.76, 0.56, m);
    const upperPillow = Math.abs(tUpper) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tUpper * tUpper), pillowExp) : 0.0;
    const lowerPillow = Math.abs(tLower) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tLower * tLower), pillowExp) : 0.0;

    const uClampedLip = Math.min(1.0, uLip);
    const lipRoundFalloff = Math.pow(
      Math.max(0.0, 1.0 - Math.pow(uClampedLip, THREE.MathUtils.lerp(1.74, 2.24, m))),
      THREE.MathUtils.lerp(0.80, 0.52, m)
    );
    const upperTubercle = 1.0 + THREE.MathUtils.lerp(0.20, 0.18, m) * gauss(ax, 0.0038);
    const lowerPillows = 1.0 + THREE.MathUtils.lerp(0.11, 0.15, m) * gauss(ax - THREE.MathUtils.lerp(0.0054, 0.0062, m), 0.0068);

    const upperPuff = THREE.MathUtils.lerp(0.0032, 0.0040, m) * upperPillow * upperTubercle * lipRoundFalloff;
    const lowerPuff = THREE.MathUtils.lerp(0.0026, 0.0048, m) * lowerPillow * lowerPillows * lipRoundFalloff;
    const vermilionRoll = THREE.MathUtils.lerp(0.00060, 0.0010, m) * (
      (cupidPeak > 0.0006 ? gauss(y - (yPart + cupidPeak), 0.0017) : 0.0)
      + (lowerThick > 0.0006 ? 0.55 * gauss(y - (yPart - lowerThick), 0.0019) : 0.0)
    ) * lipRoundFalloff;

    const partCrease = THREE.MathUtils.lerp(-0.00145, -0.0018, m) * gauss(y - yPart, 0.0016) * hermite01((0.97 - uLip) / 0.20)
      - THREE.MathUtils.lerp(
          0.00155 * gauss2(ax - mouthHalfW, 0.0038, y - yPart, 0.0038),
          0.00050 * gauss2(ax - mouthHalfW, 0.0048, y - yPart, 0.0046),
          m
        );
    const labiomentalFold = THREE.MathUtils.lerp(
      -0.0020 * gauss2(ax, 0.016, y - (yPart - lowerThick - 0.0058), 0.0062),
      -0.0026 * gauss2(ax, 0.016, y - (yPart - lowerThick - 0.0064), 0.0064),
      m
    );
    const chinSculpt = THREE.MathUtils.lerp(
      0.0015 * gauss2(ax, 0.0155, y + 0.0645, 0.0095),
      0.0028 * gauss2(ax, 0.0120, y - (HEAD_LANDMARKS.chinY + 0.0115), 0.0105),
      m
    );

    const dentalArchBlend = gauss(ax, 0.025) * hermite01((-0.020 - y) / 0.014);
    const archW = THREE.MathUtils.lerp(0.72, 0.48, m);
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

  // เปลี่ยนผ่าน C2 ล้วนด้วย neckColumnBlend เชื่อมเข้าโค้งผายลำคอหน้าอย่างเนียนกระชับใต้คาง-ใต้ขากรรไกร (คง m = 1 เดิม 100%)
  const tuckBellNorm = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * (1.0 - seamLock);
  const submentalTuckZNorm = 0.0018 * tuckBellNorm * hermite01((cosA - 0.28) / 0.52);
  const submandibTuckXNorm = 0.0009 * tuckBellNorm * hermite01((th - 0.55) / 0.55) * (1.0 - hermite01((th - 1.65) / 0.45));
  const submentalConcaveMask = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * hermite01((cosA - 0.38) / 0.52) * (1.0 - seamLock);
  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend) - (1.0 - m) * signX * submandibTuckXNorm;
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend) - THREE.MathUtils.lerp(submentalTuckZNorm, 0.0022 * submentalConcaveMask, m);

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
