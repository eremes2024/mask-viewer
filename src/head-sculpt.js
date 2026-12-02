import * as THREE from 'three';
import { clamp, createMonotoneSpline, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';

export const HEAD_MORPH_INDEX = {
  maskForm: 0, blinkL: 1, blinkR: 2, smile: 3, smirk: 4, shy: 5, angry: 6, openMouth: 7
};

export const HEAD_MORPH_ORDER = [
  'maskForm', 'blinkL', 'blinkR', 'smile', 'smirk', 'shy', 'angry', 'openMouth'
];

export const HEAD_LANDMARKS = {
  crownY: 0.1270,
  eyeX: 0.0304,
  eyeInnerX: 0.0164,
  eyeOuterX: 0.0446,
  eyeY: 0.0146,
  eyeZ: 0.0765,
  corneaApexZ: 0.0898,
  browY: 0.0342,
  browZ: 0.1035,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1048,
  noseTipZ: 0.1165,
  noseTipY: -0.0155,
  noseTipZNorm: 0.1165,
  noseTipZMask: 0.1162,
  lipCenterY: -0.0488,
  mouthY: -0.0488,
  mouthZNorm: 0.1055,
  mouthZMask: 0.1105,
  chinY: -0.0895,
  earX: 0.0712,
  earY: -0.0025,
  earZ: -0.0155,
  neckBindSeamY: 1.334
};

const gauss = (d, w) => Math.exp(-(d * d) / (w * w));
const gauss2 = (dx, wx, dy, wy) => Math.exp(-(dx * dx) / (wx * wx) - (dy * dy) / (wy * wy));
export const hermite01 = (t) => {
  const x = clamp(t, 0.0, 1.0);
  return x * x * x * (x * (x * 6.0 - 15.0) + 10.0);
};

// แนวโค้งกลางคิ้วผู้หญิงเอเชียอ่อนหวานโค้งเรียวละมุน (รับกับดวงตาอัลมอนด์โตสดใส)
export function evalBrowCenterY(ax) {
  const u = clamp((ax - 0.0138) / (0.0486 - 0.0138), 0.0, 1.0);
  return HEAD_LANDMARKS.browY - 0.0012
    + 0.0038 * Math.sin(Math.pow(u, 0.76) * Math.PI)
    - 0.0015 * Math.pow(Math.max(0.0, u - 0.64) / 0.36, 1.45);
}

// เส้นขอบริมฝีปาก C2 Pillow Lips (ร่างปกติอ่อนหวานธรรมชาติ | ร่างหน้ากากกระจับ Cupid's Bow อิ่มละมุนเรียวสวย ไม่บวมยื่นแข็ง ซิงก์ 100% กับ Per-Pixel Lip SDF ใน src/head-hair.js)
export function evalLipContour(ax, m = 0.0) {
  const mouthHalfW = THREE.MathUtils.lerp(0.0208, 0.0234, m);
  const uLip = clamp(ax / mouthHalfW, 0.0, 1.35);
  const cornerLift = THREE.MathUtils.lerp(0.0005, 0.0010, m)
    * hermite01((uLip - 0.42) / 0.58)
    * gauss(uLip - 0.90, 0.36);
  const yPart = HEAD_LANDMARKS.lipCenterY + cornerLift;

  const bowDip = THREE.MathUtils.lerp(0.12, 0.19, m);
  const bowLobe = THREE.MathUtils.lerp(0.11, 0.16, m);
  const lobeW = THREE.MathUtils.lerp(0.0060, 0.0068, m);
  const upperExp = THREE.MathUtils.lerp(2.05, 2.24, m);
  const lowerExp = THREE.MathUtils.lerp(2.15, 2.34, m);
  const upperPow = THREE.MathUtils.lerp(0.60, 0.54, m);
  const lowerPow = THREE.MathUtils.lerp(0.58, 0.52, m);
  const uClamped = Math.min(1.0, uLip);
  const upperArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, upperExp)), upperPow);
  const lowerArch = Math.pow(Math.max(0.0, 1.0 - Math.pow(uClamped, lowerExp)), lowerPow);
  const upperShape = (1.0 - bowDip * gauss(ax, 0.0040) + bowLobe * gauss(ax - 0.0064, lobeW)) * upperArch;
  const lowerShape = (1.0 + THREE.MathUtils.lerp(0.05, 0.08, m) * gauss(ax - 0.0062, 0.0078)) * lowerArch;

  const cupidPeak = THREE.MathUtils.lerp(0.0052, 0.0072, m) * upperShape;
  const lowerThick = THREE.MathUtils.lerp(0.0065, 0.0088, m) * lowerShape;
  return { mouthHalfW, uLip, yPart, cupidPeak, lowerThick };
}

// โปรไฟล์ฐานใบหน้าด้านข้าง (พื้นใต้คางกระชับลาดเอียงเข้าลำคอมุม ~115° แก้มอิ่มละมุน คางมนเรียว)
const _spCheekBaseZNorm = createMonotoneSpline(
  [-0.108, -0.098, -0.0895, -0.079, -0.064, -0.048, -0.020, 0.014, 0.036, 0.058, 0.1270],
  [ 0.0405, 0.0555,  0.0785, 0.0930, 0.0972, 0.1012, 0.1032, 0.1026, 0.1038, 0.1050, 0.1030]
);
const _spCheekBaseZMask = createMonotoneSpline(
  [-0.108, -0.098, -0.0885, -0.078, -0.063, -0.048, -0.020, 0.014, 0.036, 0.058, 0.1260],
  [ 0.0410, 0.0560,  0.0792, 0.0936, 0.0976, 0.1015, 0.1035, 0.1026, 0.1036, 0.1046, 0.1024]
);

// โปรไฟล์กึ่งกลางใบหน้า (สันจมูกโค้งเว้าอ่อนหวานแบบผู้หญิงเอเชีย ปลายจมูกเชิดมนละมุน และพื้นใต้คางกระชับ)
const _spMidZNorm = createMonotoneSpline(
  [-0.108, -0.098, -0.0895, -0.079, -0.065, -0.0540, -0.0488, -0.0436, -0.0345, -0.0252, -0.0155, 0.0025, 0.0145, 0.0240, 0.0350, 0.0580, 0.1270],
  [ 0.0410, 0.0570,  0.0830, 0.0975, 0.1016, 0.1042,  0.1048,  0.1050,  0.1045,  0.1056,  0.1165, 0.1072, 0.1032, 0.1026, 0.1038, 0.1052, 0.1030]
);
const _spMidZMask = createMonotoneSpline(
  [-0.108, -0.098, -0.0885, -0.078, -0.064, -0.0542, -0.0488, -0.0434, -0.0342, -0.0250, -0.0152, 0.0028, 0.0145, 0.0240, 0.0350, 0.0580, 0.1260],
  [ 0.0415, 0.0575,  0.0836, 0.0980, 0.1020, 0.1045,  0.1050,  0.1052,  0.1048,  0.1058,  0.1162, 0.1070, 0.1032, 0.1025, 0.1036, 0.1048, 0.1024]
);

export function evalBodyNeckSDF(ax, yt, z) {
  const ay0 = 1.262, az0 = -0.0055, by0 = 1.466, bz0 = -0.0042, r1 = 0.0365, r2 = 0.0335;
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
  const targetY = HEAD_LANDMARKS.neckBindSeamY;
  const cal = {
    zCenter: -0.00486,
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
    if (Math.abs(posN[i + 1] - targetY) < 0.009 && Math.hypot(posN[i], posN[i + 2] + 0.0049) < 0.060) {
      sumZN += posN[i + 2]; cntZ++;
    }
  }
  if (cntZ >= 6) cal.zCenter = sumZN / cntZ;
  const rAna = solveNeckRadiusAtAngle(0.0, targetY, cal.zCenter);
  let sumRN = 0.0, sumRM = 0.0, sumYM = 0.0, sumWgt = 0.0, nS = 0;
  let sumWC = 0.0, sumWN = 0.0, sumWH = 0.0;
  for (let i = 0; i < posN.length; i += 3) {
    const dy = Math.abs(posN[i + 1] - targetY);
    if (dy < 0.0065 && Math.hypot(posN[i], posN[i + 2] - cal.zCenter) < 0.058) {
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
          if (r0 > 0.058 || r0 < 0.015) continue;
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
  const anchorBindRefY = 1.4125 + (0.018 + (1.0 - scale) * 0.120);
  outVec[0] = wx / scale;
  outVec[1] = (yBind - anchorBindRefY) / scale;
  outVec[2] = wz / scale;
}

// ฟังก์ชันเส้นขอบหน้ากากยางสีเขียวเส้นเดียวต่อเนื่องระดับ C2 (ใช้ร่วมกัน 100% บน headMesh, cranialShell และ woodenMask):
// > 0 = อยู่ในพื้นที่หน้ากากสีเขียว (คลุมถึงครึ่งพื้นใต้คาง z ≈ 0.058 เฉียงขึ้นตามแนวใต้กรามล่างเชื่อมเข้าฐานและหลังใบหูสีเขียวเป็นเส้นเดียว)
// < 0 = ผิวลำคอด้านล่าง (ห้ามสีเขียวล้นถึงคอหอยหรือลำคอ 100%)
export function evalMaskBorderDist(ax, y, z) {
  // ระนาบเฉียง C2 ผ่านจุดกึ่งกลางใต้คาง (z = 0.058, y = -0.091) ลาดขึ้นมุม ~35° เข้าฐานติ่งหู (z = -0.014, y = -0.041)
  const zClamped = Math.max(z, -0.014);
  const rearFlat = Math.min(0.0, z + 0.014);
  const basePlane = (y - (-0.091)) * 0.819 + (zClamped - 0.058) * 0.574;
  // ด้านหลังติ่งหู (z < -0.014) ยกเส้นขอบขึ้นแนบหลังใบหูเข้าสู่ไรผมทันที ไร้ติ่งสีเขียวห้อยหลังหู
  const rearLift = rearFlat * 1.15;
  return basePlane + rearLift;
}

// แนวสันกรามผู้หญิง: ยกมุมกรามใต้ติ่งหูสูงกระชับและลาดเฉียงต่อเนื่อง (~27–29°) สู่ปลายคางมนเรียว ไร้ขั้นตัดราบแนวนอนหลังใบหู
export function jawLineCurveFn(th, m = 0.0) {
  const yChinTip = THREE.MathUtils.lerp(HEAD_LANDMARKS.chinY, HEAD_LANDMARKS.chinY + 0.0010, m);
  const uFront = clamp(th / 1.46, 0.0, 1.0);
  const curveFront = Math.pow(uFront, 1.16);
  const curveRamus = hermite01((th - 1.20) / 0.56);
  return yChinTip
    + THREE.MathUtils.lerp(0.0535, 0.0545, m) * curveFront
    + THREE.MathUtils.lerp(0.0225, 0.0235, m) * curveRamus;
}

// ความกว้างโซนเกลี่ยใต้คางกระชับ (~15.5 มม. ให้มุมคอ-คาง ~115°) และเกลี่ยละมุนช่วงท้ายทอย-หลังหู (~36 มม. ไร้สันขั้น)
export function evalNeckFoldSpan(th) {
  return THREE.MathUtils.lerp(0.0155, 0.0360, hermite01((th - 0.55) / 1.05));
}

// พิกัดผิวลูกตาจริง (ตรงกับ radius = 0.0141, scale = [1.04, 1.00, 0.94] ใน app.js)
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.04;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 1.00;
  const r2 = 0.0142 * 0.0142 - dx * dx - dy * dy;
  return r2 <= 0.0 ? HEAD_LANDMARKS.eyeZ : HEAD_LANDMARKS.eyeZ + Math.sqrt(r2) * 0.94;
}

// เส้นขอบดวงตาอัลมอนด์ผู้หญิงโตสดใส (+16% ความสูงและขยายความกว้างพร้อมหางตาเชิดอ่อนๆ หุ้มลูกตาสนิทไร้ช่องโป๋)
export function evalEyeRimContour(ax, m = 0.0) {
  const u = clamp((ax - HEAD_LANDMARKS.eyeInnerX) / (HEAD_LANDMARKS.eyeOuterX - HEAD_LANDMARKS.eyeInnerX), 0.0, 1.0);
  const sinUpper = Math.sin(Math.PI * Math.pow(u, 0.76));
  const sinLower = Math.sin(Math.PI * Math.pow(u, 1.05));
  const yBase = HEAD_LANDMARKS.eyeY - 0.0004 + THREE.MathUtils.lerp(0.0020, 0.0028, m) * hermite01(u);
  const yUpper = yBase + THREE.MathUtils.lerp(0.0103, 0.0108, m) * Math.pow(sinUpper, 0.76);
  const yLower = yBase - THREE.MathUtils.lerp(0.0069, 0.0072, m) * Math.pow(sinLower, 0.85);
  const zRim = evalEyeballSurfaceZ(ax, 0.5 * (yUpper + yLower)) + 0.0017;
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
  const anchorY = 1.4125 + (0.018 + (1.0 - scaleCur) * 0.120);
  const yCrown = THREE.MathUtils.lerp(HEAD_LANDMARKS.crownY, 0.1250, m);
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
  const neckFoldSpan = evalNeckFoldSpan(th);
  const neckColumnBlend = hermite01((yJawLine - y) / neckFoldSpan);

  // 1. ทรงรีกะโหลกมนุษย์ผู้หญิงกระชับ (ลดท้ายทอยที่ยื่นเกิน + เรียวกรอบหน้าล่างเป็นรูปไข่-V อ่อนหวานไร้แก้มล่างป่อง)
  const ellipU = clamp((y - yC) / ryCranium, 0.0, 1.0);
  const domeSin = Math.sqrt(Math.max(0.0, 1.0 - ellipU * ellipU));
  const cranBlend = hermite01((y - 0.028) / 0.044);

  const rxBase = THREE.MathUtils.lerp(0.0716, 0.0708, m);
  const templeTaper = -0.0016 * gauss(y - 0.030, 0.024);
  const cheekOval = THREE.MathUtils.lerp(0.0024, 0.0020, m) * gauss(y + 0.004, 0.026);
  const lowerT = hermite01((-0.006 - y) / 0.088);
  const jawOvalTaper = THREE.MathUtils.lerp(0.0275, 0.0285, m) * Math.pow(lowerT, 1.32);
  const jawSideWeight = 0.88 + 0.12 * frontW;
  const rxFace = Math.max(0.029, rxBase + templeTaper + cheekOval - jawOvalTaper * jawSideWeight);
  const rxCran = rxBase * domeSin;
  const rxHead = THREE.MathUtils.lerp(rxFace, rxCran, cranBlend);

  // ลดท้ายทอยให้กระชับโค้งรับลำคอตามสัดส่วนกะโหลกมนุษย์จริง (เริ่มโค้งเก็บเข้าลำคอตั้งแต่เหนือท้ายทอย ไร้สันขั้นหลังใบหู)
  const occiputBase = THREE.MathUtils.lerp(0.0890, 0.0880, m) + 0.0020 * gauss(y - 0.018, 0.042);
  const napeIn = hermite01((0.010 - y) / 0.066);
  const rzBackLower = THREE.MathUtils.lerp(occiputBase, 0.0365 / scaleCur, napeIn);
  const rzCranBack = occiputBase * domeSin;
  const rzBack = THREE.MathUtils.lerp(rzBackLower, rzCranBack, cranBlend);

  const cheekBaseZ = m < 0.001 ? _spCheekBaseZNorm(y) : (m > 0.999 ? _spCheekBaseZMask(y) : THREE.MathUtils.lerp(_spCheekBaseZNorm(y), _spCheekBaseZMask(y), m));
  const midZ = m < 0.001 ? _spMidZNorm(y) : (m > 0.999 ? _spMidZMask(y) : THREE.MathUtils.lerp(_spMidZNorm(y), _spMidZMask(y), m));
  const sideJawRecess = 0.0165 * Math.pow(hermite01((-0.028 - y) / 0.054), 1.08) * Math.pow(sinA, 1.15);
  const rzFrontFace = Math.max(0.032, (cheekBaseZ - zC) * 0.992 - sideJawRecess);
  const rzCranFront = THREE.MathUtils.lerp(0.1108, 0.1098, m) * domeSin;
  const rzFront = THREE.MathUtils.lerp(rzFrontFace, rzCranFront, cranBlend);

  // ท่อลำคอบนหัวคำนวณรัศมีจาก solveNeckRadiusAtAngle ตามความสูงจริงตลอดลำคอ ให้โค้งรับ dNeck ลำตัวเป็นท่อเดียวกันสนิทไร้สันบวมและไร้ขั้นหลังคอ
  const seamLock = hermite01((v - 0.84) / 0.16);
  const yBindCur = clamp(anchorY + y * scaleCur, HEAD_LANDMARKS.neckBindSeamY, 1.462);
  const radScaleCur = THREE.MathUtils.lerp(neckCal.radScaleNorm, neckCal.radScaleMask, m);
  const rBodyNeck = solveNeckRadiusAtAngle(th, yBindCur, neckCal.zCenter) * radScaleCur;
  const scmW = 0.00045 * gauss(th - (0.42 + 0.78 * clamp((y + 0.105) / 0.042, 0.0, 1.0)), 0.30) * (1.0 - seamLock) * frontW;
  const rNeckW = rBodyNeck + scmW;
  const lxNeck = (signX * sinA * rNeckW) / scaleCur;
  const lzNeck = (neckCal.zCenter + cosA * rNeckW) / scaleCur;

  let x = signX * sinA * rxHead;
  let z = zC + cosA * (cosA >= 0.0 ? rzFront : rzBack);

  const ax = Math.abs(x);
  const faceMaskW = frontW * (1.0 - hermite01((y - 0.058) / 0.026)) * (1.0 - neckColumnBlend);

  if (faceMaskW > 0.0005) {
    // 2. หน้าผาก โหนกแก้มรูปไข่-V อ่อนหวาน และเนินคิ้วตามกายวิภาคผู้หญิง (ลบแก้มล่างป่องด้านข้าง)
    const foreheadDome = 0.0028 * gauss2(ax, 0.048, y - 0.056, 0.025);
    const browYAtX = evalBrowCenterY(ax);
    const browSpan = hermite01((ax - 0.0125) / 0.0045) * (1.0 - hermite01((ax - 0.0475) / 0.0055));
    const browBone = THREE.MathUtils.lerp(0.0012, 0.0010, m) * gauss2(ax - 0.030, 0.024, y - 0.034, 0.011);
    const maskBrowFilm = m * 0.0009 * gauss(y - browYAtX, 0.0036) * browSpan;
    const glabella = 0.0006 * gauss2(ax, 0.013, y - 0.034, 0.010) - 0.0013 * gauss2(ax, 0.014, y - 0.020, 0.009);
    const cheekApple = THREE.MathUtils.lerp(0.0062, 0.0056, m) * gauss2(ax - 0.033, 0.025, y + 0.010, 0.026);
    const malarHigh = THREE.MathUtils.lerp(0.0028, 0.0030, m) * gauss2(ax - 0.047, 0.020, y - 0.003, 0.020);
    z += (foreheadDome + browBone + maskBrowFilm + glabella + cheekApple + malarHigh) * faceMaskW;
    x += signX * (0.0014 * gauss2(ax - 0.050, 0.020, y + 0.002, 0.024)) * faceMaskW;

    // 3. สันจมูกโค้งเว้าอ่อนหวานแบบผู้หญิงเอเชีย ปลายจมูกเชิดมนละมุน และปีกจมูกเรียวได้รูป
    const bridgeHalfW = 0.0060 + 0.0024 * gauss(y + 0.0155, 0.0110) + 0.0014 * hermite01((0.022 - y) / 0.038);
    const noseRidgeW = gauss(ax, bridgeHalfW) * hermite01((0.028 - y) / 0.016) * (1.0 - hermite01((-0.0265 - y) / 0.0085));
    z = THREE.MathUtils.lerp(z, Math.max(z, midZ), noseRidgeW * faceMaskW);
    const alarCx = THREE.MathUtils.lerp(0.0098, 0.0096, m);
    const tipDome = THREE.MathUtils.lerp(0.0026, 0.0025, m) * gauss2(ax, 0.0078, y + 0.0150, 0.0076);
    const alarWing = THREE.MathUtils.lerp(0.0026, 0.0025, m) * gauss2(ax - alarCx, 0.0046, y + 0.0196, 0.0050);
    const alarCrease = THREE.MathUtils.lerp(-0.0007, -0.0005, m) * gauss2(ax - (alarCx + 0.0042), 0.0038, y + 0.0192, 0.0060);
    const nostrilPocket = THREE.MathUtils.lerp(-0.0014, -0.0012, m) * gauss2(ax - 0.0058, 0.0032, y + 0.0236, 0.0026);
    z += (tipDome + alarWing + alarCrease + nostrilPocket) * faceMaskW;
    x += signX * (0.0008 * gauss2(ax - alarCx, 0.0044, y + 0.0196, 0.0050)) * faceMaskW;

    // 4. เบ้าตาและเปลือกตาอัลมอนด์โตสดใส (หุ้มลูกตาขนาดใหม่สนิทไร้ช่องโป๋)
    const rim = evalEyeRimContour(ax, m);
    const eyeSocketSoft = gauss2(ax - HEAD_LANDMARKS.eyeX, 0.0195, y - (HEAD_LANDMARKS.eyeY + 0.0015), 0.0142);
    z -= 0.0046 * eyeSocketSoft * faceMaskW;

    const dxEye = (ax - HEAD_LANDMARKS.eyeX) / 0.0158;
    const dyEye = (y - HEAD_LANDMARKS.eyeY) / 0.0132;
    const rEye2 = dxEye * dxEye + dyEye * dyEye;

    if (rEye2 < 2.25) {
      const rEye = Math.sqrt(rEye2);
      const lidWrapW = Math.exp(-rEye2 * 1.15) * hermite01((2.25 - rEye2) / 0.95);
      const insideBallW = hermite01((1.05 - rEye) / 0.35);
      const eyeSurfZ = evalEyeballSurfaceZ(ax, y);
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0012, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;

      const desiredLidZ = eyeSurfZ + (y >= eyeOpenMid ? 0.0020 : 0.0016);
      z = THREE.MathUtils.lerp(z, desiredLidZ, lidWrapW * insideBallW * 0.80 * faceMaskW);

      const lidSpanX = hermite01((ax - (HEAD_LANDMARKS.eyeInnerX - 0.0020)) / 0.0045)
        * (1.0 - hermite01((ax - (HEAD_LANDMARKS.eyeOuterX + 0.0020)) / 0.0045));
      const upperLidFold = 0.00090 * gauss(y - (rim.yUpper + 0.0018), 0.0032) * lidSpanX;
      const upperCrease = THREE.MathUtils.lerp(-0.00085, -0.00055, m) * gauss(y - (rim.yUpper + 0.0046), 0.0028) * lidSpanX;
      const lowerLidFold = 0.00065 * gauss(y - (rim.yLower - 0.0018), 0.0030) * lidSpanX;
      z += (upperLidFold + upperCrease + lowerLidFold) * faceMaskW;

      const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0028)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0028));
      const yAperture = 1.0 - hermite01((dNormEye - 0.78) / 0.26);
      const apertureMask = xAperture * yAperture;

      if (apertureMask > 0.001) {
        z = THREE.MathUtils.lerp(z, eyeSurfZ - 0.0030, apertureMask * faceMaskW);
      }
    }

    // 5. เนินโค้งรอบปาก + ริมฝีปาก C2 Pillow Lips กระจับ Cupid's Bow อิ่มละมุนเรียวสวย + ร่องใต้ปากและปลายคางมนได้สัดส่วน
    const { mouthHalfW, uLip, yPart, cupidPeak, lowerThick } = evalLipContour(ax, m);
    const perioralMuzzle = THREE.MathUtils.lerp(0.0026, 0.0030, m)
      * gauss2(ax, 0.036, y - (HEAD_LANDMARKS.lipCenterY + 0.0015), 0.025)
      * hermite01((y - (HEAD_LANDMARKS.chinY + 0.004)) / 0.022);
    const lipBaseApron = THREE.MathUtils.lerp(0.0013, 0.0016, m)
      * gauss2(ax, mouthHalfW * 1.24, y - (yPart - 0.0005), 0.0135);
    const philtrum = THREE.MathUtils.lerp(-0.0009, -0.0008, m) * gauss2(ax, 0.0038, y - (yPart + 0.0110), 0.0060)
      + 0.00055 * gauss2(ax - 0.0050, 0.0032, y - (yPart + 0.0112), 0.0060);

    const upperSpan = cupidPeak * 1.14;
    const lowerSpan = lowerThick * 1.14;
    const tUpper = upperSpan > 0.0005 ? (((y - yPart) / upperSpan) * 2.0 - 1.0) : 2.0;
    const tLower = lowerSpan > 0.0005 ? (((yPart - y) / lowerSpan) * 2.0 - 1.0) : 2.0;
    const upperPillow = Math.abs(tUpper) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tUpper * tUpper), 1.12) : 0.0;
    const lowerPillow = Math.abs(tLower) < 1.0 ? Math.pow(Math.max(0.0, 1.0 - tLower * tLower), 1.12) : 0.0;

    const uClampedLip = Math.min(1.0, uLip);
    const lipRoundFalloff = Math.pow(
      Math.max(0.0, 1.0 - Math.pow(uClampedLip, THREE.MathUtils.lerp(2.05, 2.26, m))),
      THREE.MathUtils.lerp(0.58, 0.50, m)
    );
    const upperTubercle = 1.0 + THREE.MathUtils.lerp(0.07, 0.12, m) * gauss(ax, 0.0042);
    const lowerPillows = 1.0 + THREE.MathUtils.lerp(0.04, 0.09, m) * gauss(ax - 0.0060, 0.0072);

    const upperPuff = THREE.MathUtils.lerp(0.0025, 0.0038, m) * upperPillow * upperTubercle * lipRoundFalloff;
    const lowerPuff = THREE.MathUtils.lerp(0.0029, 0.0044, m) * lowerPillow * lowerPillows * lipRoundFalloff;

    const partCrease = THREE.MathUtils.lerp(-0.0010, -0.0014, m) * gauss(y - yPart, 0.0018) * hermite01((0.96 - uLip) / 0.24)
      - 0.00035 * gauss2(ax - mouthHalfW, 0.0060, y - yPart, 0.0058);
    const labiomentalFold = THREE.MathUtils.lerp(-0.0019, -0.0022, m) * gauss2(ax, 0.020, y - (yPart - lowerThick - 0.0070), 0.0075);
    const chinSculpt = THREE.MathUtils.lerp(0.0042, 0.0044, m) * gauss2(ax, 0.0165, y - (HEAD_LANDMARKS.chinY + 0.0125), 0.0135);

    const dentalArchBlend = gauss(ax, 0.026) * hermite01((-0.026 - y) / 0.018);
    z = THREE.MathUtils.lerp(z, midZ, dentalArchBlend * 0.48 * faceMaskW);
    z += (perioralMuzzle + lipBaseApron + philtrum + upperPuff + lowerPuff + partCrease + labiomentalFold + chinSculpt) * faceMaskW;

    if (outZone) {
      const inUpper = cupidPeak > 0.0006 ? hermite01((yPart + cupidPeak - y) / 0.0014) * hermite01((y - (yPart - 0.0008)) / 0.0012) : 0.0;
      const inLower = lowerThick > 0.0006 ? hermite01((y - (yPart - lowerThick)) / 0.0014) * hermite01((yPart + 0.0008 - y) / 0.0012) : 0.0;
      outZone[1] = clamp(Math.max(inUpper, inLower) * hermite01((1.02 - uLip) / 0.14), 0.0, 1.0);
    }
  } else if (outZone) {
    outZone[1] = 0.0;
  }

  // พื้นใต้คาง (Submental Plane) กระชับลาดเว้าเข้าลำคอด้วยมุมคอ-คางธรรมชาติ (~112–118°) ไร้ขอบกล่องและไร้ขั้นใต้กราม
  const submentalTight = 4.0 * neckColumnBlend * (1.0 - neckColumnBlend) * hermite01((cosA - 0.20) / 0.65) * (1.0 - seamLock);
  x = THREE.MathUtils.lerp(x, lxNeck, neckColumnBlend);
  z = THREE.MathUtils.lerp(z, lzNeck, neckColumnBlend) - 0.0034 * submentalTight;

  if (Math.abs(aTheta) < 1e-6 || Math.abs(aTheta - Math.PI) < 1e-6) x = 0.0;
  outPos[0] = x; outPos[1] = y; outPos[2] = z;

  if (outZone) {
    // ใช้ฟังก์ชันเส้นขอบหน้ากาก C2 เส้นเดียว (evalMaskBorderDist) ให้ตรงกับ Shader และ cranialShell 100%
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
