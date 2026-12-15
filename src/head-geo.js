import * as THREE from 'three';
import { clamp, smoothstep01, HEAD_SCALE_NORM, HEAD_SCALE_MASK } from './config.js';
import {
  HEAD_MORPH_INDEX, HEAD_MORPH_ORDER, HEAD_LANDMARKS, HEAD_BIND_WORLD_Y,
  NORMAL_EYE_X_SHIFT, NORMAL_EYE_Z_RECESS, HEAD_ANCHOR_Z_COMP_NORM,
  evalHeadAnchorOffsetY, hermite01,
  solveNeckRadiusAtAngle, measureBodyNeckCalibration, neckWorldBindToHeadLocal,
  jawLineCurveFn, evalEyeballSurfaceZ, evalEyeRimContour, evalBrowCenterY,
  evalAnalyticalHeadPoint, applyAnalyticalExpressionDelta
} from './head-sculpt.js';

export { HEAD_MORPH_INDEX, HEAD_MORPH_ORDER, HEAD_LANDMARKS, evalEyeballSurfaceZ };

const NU = 180, NV = 144, STRIDE = NU + 1;

// ช่องเปิดตา (inSpanX && dNorm < 0.90): เฉพาะร่างหน้ากาก (m >= 0.5) ส่วนร่างปกติใช้ Per-Pixel Cutout และคงผิวเปลือกตาเต็มไร้หลุม
function isEyeAperture(ax, y, m = 0.0) {
  if (m < 0.5) return false;
  if (ax <= HEAD_LANDMARKS.eyeInnerX || ax >= HEAD_LANDMARKS.eyeOuterX) return false;
  const rim = evalEyeRimContour(ax, m);
  const mid = 0.5 * (rim.yUpper + rim.yLower);
  const half = Math.max(0.0010, 0.5 * (rim.yUpper - rim.yLower));
  return Math.abs(y - mid) / half < 0.90;
}

// Selective volume-preserving Taubin smoothing (lambda > 0, mu < -lambda) strictly on cheek & jawline
function applySelectiveTaubinSmoothing(verts, zones, passes = 10, isMaskSurface = false) {
  const nV = verts.length / 3, tmp = new Float32Array(verts.length), wMask = new Float32Array(nV);
  for (let iv = 0; iv <= NV; iv++) {
    for (let iu = 0; iu <= NU; iu++) {
      const idx = iv * STRIDE + iu, i3 = idx * 3;
      if (iv <= 2 || iv >= NV - 4) { wMask[idx] = 0.0; continue; }
      const ax = Math.abs(verts[i3]), y = verts[i3 + 1], z = verts[i3 + 2];
      if (z > 0.055 && isEyeAperture(ax, y, isMaskSurface ? 1.0 : 0.0)) { wMask[idx] = 0.0; continue; }
      const seamFade = 1.0 - hermite01((iv - (NV - 10)) / 6.0);
      const frontRegion = hermite01((z + (isMaskSurface ? 0.035 : 0.055)) / 0.055);
      const cheekBand = hermite01((ax - 0.0155) / 0.0075) * (1.0 - hermite01((y - 0.014) / 0.014)) * (1.0 - hermite01((-0.098 - y) / 0.014));
      // ขยายโซนเกลี่ยพื้นใต้คางและแนวเปลี่ยนผ่านใต้กราม-คอทั้งหมดให้ผิวโค้งมนเนียน 100% ไร้สันพับสามเหลี่ยม
      const submentalBand = (1.0 - hermite01((y + (isMaskSurface ? 0.068 : 0.056)) / (isMaskSurface ? 0.020 : 0.022))) * seamFade;
      const eyeKeepX = isMaskSurface ? HEAD_LANDMARKS.eyeX : (HEAD_LANDMARKS.eyeX + NORMAL_EYE_X_SHIFT);
      const eyeKeep = Math.exp(-Math.pow((ax - eyeKeepX) / (isMaskSurface ? 0.020 : 0.0175), 2) - Math.pow((y - HEAD_LANDMARKS.eyeY) / (isMaskSurface ? 0.0085 : 0.0068), 2));
      const orbitalKeep = isMaskSurface
        ? 0.0
        : 0.72 * Math.exp(-Math.pow((ax - eyeKeepX) / 0.0215, 2) - Math.pow((y - 0.0190) / 0.0125, 2));
      const noseKeep = Math.exp(-Math.pow(ax / (isMaskSurface ? 0.0165 : 0.0142), 2) - Math.pow((y + 0.005) / 0.026, 2));
      const lipKeep = clamp(
        zones[i3 + 1] * (isMaskSurface ? 0.97 : 0.80)
          + (isMaskSurface ? 0.85 : 0.56) * Math.exp(-Math.pow(ax / (isMaskSurface ? 0.034 : 0.028), 2) - Math.pow((y - (isMaskSurface ? HEAD_LANDMARKS.mouthY : -0.0382)) / (isMaskSurface ? 0.022 : 0.014), 2)),
        0.0,
        isMaskSurface ? 0.97 : 0.84
      );
      const baseSmooth = isMaskSurface ? 0.30 : 0.34;
      const featureKeep = Math.max((isMaskSurface ? 0.98 : 0.78) * eyeKeep, orbitalKeep, 0.95 * noseKeep, (isMaskSurface ? 0.97 : 0.88) * lipKeep);
      const faceW = frontRegion * (baseSmooth + (isMaskSurface ? 0.48 : 0.44) * cheekBand) * (1.0 - featureKeep);
      const subW = (isMaskSurface ? 0.82 : 0.92) * submentalBand * (1.0 - 0.95 * lipKeep);
      const backW = isMaskSurface ? 0.0 : (0.36 * (1.0 - frontRegion) * seamFade);
      wMask[idx] = clamp(Math.max(faceW, subW, backW) * seamFade, 0.0, isMaskSurface ? 0.90 : 0.92);
    }
  }
  const stepPass = (src, dst, factor) => {
    dst.set(src);
    for (let iv = 1; iv < NV; iv++) {
      for (let iu = 0; iu <= NU; iu++) {
        const idx = iv * STRIDE + iu, w = wMask[idx];
        if (w <= 1e-4) continue;
        const n0 = (iv - 1) * STRIDE + iu, n1 = (iv + 1) * STRIDE + iu;
        const n2 = iv * STRIDE + (iu === 0 ? NU - 1 : iu - 1), n3 = iv * STRIDE + (iu === NU ? 1 : iu + 1);
        const i3 = idx * 3, k = factor * w;
        for (let c = 0; c < 3; c++) {
          dst[i3 + c] = src[i3 + c] + k * (0.25 * (src[n0 * 3 + c] + src[n1 * 3 + c] + src[n2 * 3 + c] + src[n3 * 3 + c]) - src[i3 + c]);
        }
        if (iu === 0 || iu === NU || iu === NU / 2) dst[i3] = 0.0;
      }
    }
    for (let iv = 1; iv < NV; iv++) {
      const a = (iv * STRIDE) * 3, b = (iv * STRIDE + NU) * 3;
      dst[a] = dst[b] = 0.0;
      dst[a + 1] = dst[b + 1] = 0.5 * (dst[a + 1] + dst[b + 1]);
      dst[a + 2] = dst[b + 2] = 0.5 * (dst[a + 2] + dst[b + 2]);
    }
  };
  const mu = isMaskSurface ? -0.472 : -0.468;
  for (let p = 0; p < passes; p++) {
    stepPass(verts, tmp, 0.45);
    stepPass(tmp, verts, mu);
  }
}

// เกลี่ยขอบเปลือกตาอย่างนุ่มนวลเพื่อขจัดคลื่นฟันปลาจากตารางเมช โดยยังคงความโค้งแนบเหนือลูกตาจริง
// เกลี่ยผิวเฉพาะโซนแนวกราม-ใต้คาง (ฝั่งปกติใช้ Volume-Preserving Taubin ไร้รอยหักขอบ, ฝั่งหน้ากากคง Laplacian เดิม 100%)
function applyJawZoneSmoothing(verts, passes = 5, isMask = false) {
  const nTot = verts.length / 3;
  const wJ = new Float32Array(nTot);
  if (isMask) {
    for (let iv = 2; iv < NV - 2; iv++) {
      for (let iu = 0; iu < NU; iu++) {
        const idx = iv * STRIDE + iu, i3 = idx * 3;
        const x = Math.abs(verts[i3]), y = verts[i3 + 1], z = verts[i3 + 2];
        const zFall = hermite01((z + 0.065) / 0.045);
        const lower = hermite01((-0.072 - y) / 0.018) * (1.0 - hermite01((-0.114 - y) / 0.018))
          * (0.35 + 0.65 * hermite01((x - 0.018) / 0.022));
        const side = hermite01((x - 0.038) / 0.012) * hermite01((-0.008 - y) / 0.022) * (1.0 - hermite01((-0.116 - y) / 0.020));
        wJ[idx] = Math.max(lower, side) * zFall;
      }
      wJ[iv * STRIDE + NU] = wJ[iv * STRIDE];
    }
    const tmp = new Float32Array(verts.length);
    for (let p = 0; p < passes; p++) {
      tmp.set(verts);
      for (let iv = 2; iv < NV - 2; iv++) {
        for (let iu = 0; iu < NU; iu++) {
          const idx = iv * STRIDE + iu, w = wJ[idx];
          if (w <= 1e-4) continue;
          const n0 = (iv - 1) * STRIDE + iu, n1 = (iv + 1) * STRIDE + iu;
          const iuPrev = iu === 0 ? NU - 1 : iu - 1;
          const iuNext = iu === NU - 1 ? 0 : iu + 1;
          const n2 = iv * STRIDE + iuPrev, n3 = iv * STRIDE + iuNext;
          const i3 = idx * 3, k = 0.42 * w;
          for (let c = 0; c < 3; c++) {
            const avg = 0.25 * (verts[n0 * 3 + c] + verts[n1 * 3 + c] + verts[n2 * 3 + c] + verts[n3 * 3 + c]);
            tmp[i3 + c] = verts[i3 + c] + k * (avg - verts[i3 + c]);
          }
          if (iu === 0 || iu === NU / 2) tmp[i3] = 0.0;
        }
        const a0 = (iv * STRIDE) * 3, aN = (iv * STRIDE + NU) * 3;
        tmp[a0] = 0.0;
        tmp[aN] = 0.0;
        tmp[aN + 1] = tmp[a0 + 1];
        tmp[aN + 2] = tmp[a0 + 2];
      }
      verts.set(tmp);
    }
    return;
  }

  for (let iv = 2; iv < NV - 2; iv++) {
    const seamFade = 1.0 - hermite01((iv - (NV - 8)) / 5.0);
    for (let iu = 0; iu < NU; iu++) {
      const idx = iv * STRIDE + iu, i3 = idx * 3;
      const x = Math.abs(verts[i3]), y = verts[i3 + 1], z = verts[i3 + 2];
      const zFall = hermite01((z + 0.065) / 0.045);
      const lower = hermite01((-0.052 - y) / 0.022) * (1.0 - hermite01((-0.098 - y) / 0.014));
      const sideUnder = hermite01((x - 0.032) / 0.016) * hermite01((-0.036 - y) / 0.024) * (1.0 - hermite01((-0.102 - y) / 0.016)) * 0.65;
      const rearNapeW = 0.72 * hermite01((-0.012 - y) / 0.026) * (1.0 - hermite01((-0.080 - y) / 0.014)) * hermite01((0.012 - z) / 0.028);
      wJ[idx] = Math.max(Math.max(lower, sideUnder) * zFall, rearNapeW) * seamFade;
    }
    wJ[iv * STRIDE + NU] = wJ[iv * STRIDE];
  }
  const tmp = new Float32Array(verts.length);
  const stepJaw = (src, dst, factor) => {
    dst.set(src);
    for (let iv = 2; iv < NV - 2; iv++) {
      for (let iu = 0; iu < NU; iu++) {
        const idx = iv * STRIDE + iu, w = wJ[idx];
        if (w <= 1e-4) continue;
        const n0 = (iv - 1) * STRIDE + iu, n1 = (iv + 1) * STRIDE + iu;
        const iuPrev = iu === 0 ? NU - 1 : iu - 1;
        const iuNext = iu === NU - 1 ? 0 : iu + 1;
        const n2 = iv * STRIDE + iuPrev, n3 = iv * STRIDE + iuNext;
        const i3 = idx * 3, k = factor * w;
        for (let c = 0; c < 3; c++) {
          const avg = 0.25 * (src[n0 * 3 + c] + src[n1 * 3 + c] + src[n2 * 3 + c] + src[n3 * 3 + c]);
          dst[i3 + c] = src[i3 + c] + k * (avg - src[i3 + c]);
        }
        if (iu === 0 || iu === NU / 2) dst[i3] = 0.0;
      }
      const a0 = (iv * STRIDE) * 3, aN = (iv * STRIDE + NU) * 3;
      dst[a0] = 0.0;
      dst[aN] = 0.0;
      dst[aN + 1] = dst[a0 + 1];
      dst[aN + 2] = dst[a0 + 2];
    }
  };
  for (let p = 0; p < passes; p++) {
    stepJaw(verts, tmp, 0.44);
    stepJaw(tmp, verts, -0.452);
  }
}

// Single-Row Continuous Eyelid Warp: ใช้แถวคงที่เพียงคู่เดียว (ivUpperFixed, ivLowerFixed) ตลอดความกว้างตาเพื่อลบฟันปลา 100%
function conformEyelidRimToContour(verts, m = 0.0) {
  // 1) หาคอลัมน์กลางตาขวา (ax ≈ eyeX, z > 0.055) เพื่อล็อกดัชนีแถวคงที่คู่เดียว
  let iuMid = -1, bestX = 1e9;
  for (let iu = 1; iu < NU; iu++) {
    for (let iv = 2; iv < NV - 2; iv++) {
      const i3 = (iv * STRIDE + iu) * 3;
      if (verts[i3 + 2] <= 0.055) continue;
      if (Math.abs(verts[i3 + 1] - HEAD_LANDMARKS.eyeY) > 0.003) continue;
      const d = Math.abs(Math.abs(verts[i3]) - HEAD_LANDMARKS.eyeX);
      if (d < bestX) { bestX = d; iuMid = iu; }
    }
  }
  if (iuMid < 0) return null;

  let ivUpperFixed = -1, bestUp = 1e9;
  let ivLowerFixed = -1, bestLo = 1e9;
  const yUpRef = HEAD_LANDMARKS.eyeY + 0.0050;
  const yLoRef = HEAD_LANDMARKS.eyeY - 0.0028;
  for (let iv = 4; iv < NV - 4; iv++) {
    const i3 = (iv * STRIDE + iuMid) * 3;
    if (verts[i3 + 2] <= 0.055) continue;
    const y = verts[i3 + 1];
    const du = Math.abs(y - yUpRef);
    const dl = Math.abs(y - yLoRef);
    if (du < bestUp) { bestUp = du; ivUpperFixed = iv; }
    if (dl < bestLo) { bestLo = dl; ivLowerFixed = iv; }
  }
  if (ivUpperFixed < 5 || ivLowerFixed < 5) return null;
  if (ivLowerFixed - ivUpperFixed < 3) ivLowerFixed = ivUpperFixed + 3;

  const xPadMin = HEAD_LANDMARKS.eyeInnerX - 0.004;
  const xPadMax = HEAD_LANDMARKS.eyeOuterX + 0.004;
  const padRows = 4;

  for (let iu = 1; iu < NU; iu++) {
    const iUp0 = (ivUpperFixed * STRIDE + iu) * 3;
    const iLo0 = (ivLowerFixed * STRIDE + iu) * 3;
    if (verts[iUp0 + 2] <= 0.055 || verts[iLo0 + 2] <= 0.055) continue;
    const axUp0 = Math.abs(verts[iUp0]);
    const axLo0 = Math.abs(verts[iLo0]);
    const ax = 0.5 * (axUp0 + axLo0);
    if (ax < xPadMin || ax > xPadMax) continue;

    const wX = hermite01((ax - xPadMin) / 0.0045) * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX + 0.0005) / 0.0045));
    const rimUp = evalEyeRimContour(axUp0, m);
    const rimLo = evalEyeRimContour(axLo0, m);
    const yOrigUp = verts[iUp0 + 1];
    const yOrigLo = verts[iLo0 + 1];
    const yTopAnchor = verts[((ivUpperFixed - padRows - 1) * STRIDE + iu) * 3 + 1];
    const yBotAnchor = verts[((ivLowerFixed + padRows + 1) * STRIDE + iu) * 3 + 1];

    const yUpperNew = THREE.MathUtils.lerp(yOrigUp, rimUp.yUpper, wX);
    const yLowerNew = THREE.MathUtils.lerp(yOrigLo, rimLo.yLower, wX);
    const inEyeX = ax >= HEAD_LANDMARKS.eyeInnerX && ax <= HEAD_LANDMARKS.eyeOuterX;
    const yUpperFinal = inEyeX ? rimUp.yUpper : yUpperNew;
    const yLowerFinal = inEyeX ? rimLo.yLower : yLowerNew;

    // 2) ดัดแกน Y อย่างต่อเนื่องและรักษาความเป็นฟังก์ชันลดทางเดียว (Monotone: y[iv-1] > y[iv])
    const minStep = 0.00025;
    const minInnerStep = 0.00004;
    const innerSpan = ivLowerFixed - ivUpperFixed;
    const yUpClamped = Math.min(yTopAnchor - (padRows + 1) * minStep, Math.max(yBotAnchor + (padRows + 1) * minStep + innerSpan * minInnerStep, yUpperFinal));
    const yLoClamped = Math.max(yBotAnchor + (padRows + 1) * minStep, Math.min(yUpClamped - innerSpan * minInnerStep, yLowerFinal));

    verts[iUp0 + 1] = yUpClamped;
    verts[iLo0 + 1] = yLoClamped;

    // เกลี่ยแถวบน (ivUpperFixed - padRows .. ivUpperFixed - 1)
    for (let k = 1; k <= padRows; k++) {
      const iv = ivUpperFixed - k;
      const t = k / (padRows + 1);
      const yOrig = verts[(iv * STRIDE + iu) * 3 + 1];
      const yLin = THREE.MathUtils.lerp(yUpClamped, yTopAnchor, t);
      verts[(iv * STRIDE + iu) * 3 + 1] = THREE.MathUtils.lerp(yOrig, yLin, wX);
    }
    // เกลี่ยแถวล่าง (ivLowerFixed + 1 .. ivLowerFixed + padRows)
    for (let k = 1; k <= padRows; k++) {
      const iv = ivLowerFixed + k;
      const t = k / (padRows + 1);
      const yOrig = verts[(iv * STRIDE + iu) * 3 + 1];
      const yLin = THREE.MathUtils.lerp(yLoClamped, yBotAnchor, t);
      verts[(iv * STRIDE + iu) * 3 + 1] = THREE.MathUtils.lerp(yOrig, yLin, wX);
    }
    // กระจายแถวด้านในช่องตา (ivUpperFixed + 1 .. ivLowerFixed - 1) สม่ำเสมอระหว่างขอบบน-ล่าง
    for (let iv = ivUpperFixed + 1; iv < ivLowerFixed; iv++) {
      const t = (iv - ivUpperFixed) / innerSpan;
      verts[(iv * STRIDE + iu) * 3 + 1] = THREE.MathUtils.lerp(yUpClamped, yLoClamped, t);
    }
    // บังคับ strictly decreasing ตลอดช่วง padRows+1
    for (let iv = ivUpperFixed - padRows; iv <= ivLowerFixed + padRows; iv++) {
      const yPrev = verts[((iv - 1) * STRIDE + iu) * 3 + 1];
      const iCur = (iv * STRIDE + iu) * 3 + 1;
      const stepReq = (iv > ivUpperFixed && iv <= ivLowerFixed) ? minInnerStep : minStep;
      if (verts[iCur] > yPrev - stepReq) verts[iCur] = yPrev - stepReq;
    }

    // 3) ตั้งค่า Z บนแถวขอบบน-ล่างและแถวด้านในช่องตาให้เรียบคมไร้ฟันปลา
    const axUp = Math.abs(verts[iUp0]), yUpS = verts[iUp0 + 1];
    const axLo = Math.abs(verts[iLo0]), yLoS = verts[iLo0 + 1];
    const zUpTarget = evalEyeballSurfaceZ(axUp, yUpS, m) + 0.00075;
    const zLoTarget = evalEyeballSurfaceZ(axLo, yLoS, m) + 0.00060;
    const wRimZ = inEyeX ? 1.0 : wX;
    verts[iUp0 + 2] = THREE.MathUtils.lerp(verts[iUp0 + 2], zUpTarget, wRimZ);
    verts[iLo0 + 2] = THREE.MathUtils.lerp(verts[iLo0 + 2], zLoTarget, wRimZ);

    const inInnerAp = ax >= HEAD_LANDMARKS.eyeInnerX + 0.0008 && ax <= HEAD_LANDMARKS.eyeOuterX - 0.0008;
    if (inInnerAp) {
      for (let iv = ivUpperFixed + 1; iv < ivLowerFixed; iv++) {
        const i3 = (iv * STRIDE + iu) * 3;
        const axIn = Math.abs(verts[i3]), yIn = verts[i3 + 1];
        verts[i3 + 2] = evalEyeballSurfaceZ(axIn, yIn, m) - 0.0038;
      }
    }
  }
  return { ivUpperFixed, ivLowerFixed };
}

function applyEyelidRimSmoothing(verts, m = 0.0, passes = 4, fixedRows = null) {
  const tmp = new Float32Array(verts.length);
  const wEye = new Float32Array(verts.length / 3);
  const rimFlag = new Uint8Array(verts.length / 3); // 1 = ivUpperFixed, 2 = ivLowerFixed (เฉพาะ m < 0.5)
  const xMinRim = HEAD_LANDMARKS.eyeInnerX - 0.002;
  const xMaxRim = HEAD_LANDMARKS.eyeOuterX + 0.002;
  const eyeXRef = HEAD_LANDMARKS.eyeX + THREE.MathUtils.lerp(NORMAL_EYE_X_SHIFT, 0.0, m);
  for (let iv = 2; iv < NV - 2; iv++) {
    for (let iu = 1; iu < NU; iu++) {
      const idx = iv * STRIDE + iu, i3 = idx * 3;
      const z = verts[i3 + 2];
      if (z < 0.055) continue;
      const ax = Math.abs(verts[i3]), y = verts[i3 + 1];
      if (m < 0.5 && y > 0.0335) continue;
      const dx = (ax - eyeXRef) / THREE.MathUtils.lerp(0.0215, 0.0190, m);
      const dy = (y - THREE.MathUtils.lerp(0.0165, HEAD_LANDMARKS.eyeY, m)) / THREE.MathUtils.lerp(0.0155, 0.0130, m);
      const r2 = dx * dx + dy * dy;
      if (m < 0.5 && fixedRows && ax >= xMinRim && ax <= xMaxRim) {
        if (iv === fixedRows.ivUpperFixed) { wEye[idx] = 1.0; rimFlag[idx] = 1; continue; }
        if (iv === fixedRows.ivLowerFixed) { wEye[idx] = 1.0; rimFlag[idx] = 2; continue; }
        if (iv > fixedRows.ivUpperFixed && iv < fixedRows.ivLowerFixed && ax >= HEAD_LANDMARKS.eyeInnerX + 0.0008 && ax <= HEAD_LANDMARKS.eyeOuterX - 0.0008) {
          continue; // ห้ามเกลี่ยแถวด้านในช่องเปิดตา
        }
      }
      if (r2 < 2.15 && !isEyeAperture(ax, y, m)) {
        const roofFade = m < 0.5 ? (1.0 - hermite01((y - 0.0265) / 0.0065)) : 1.0;
        const bridgeProt = m < 0.5 ? hermite01((ax - 0.0065) / 0.0055) : 1.0;
        wEye[idx] = Math.exp(-r2 * 0.72) * hermite01((2.15 - r2) / 0.85) * roofFade * bridgeProt;
      }
    }
  }
  for (let p = 0; p < passes; p++) {
    tmp.set(verts);
    for (let iv = 2; iv < NV - 2; iv++) {
      for (let iu = 1; iu < NU; iu++) {
        const idx = iv * STRIDE + iu, w = wEye[idx];
        if (w <= 1e-4) continue;
        const n0 = (iv - 1) * STRIDE + iu, n1 = (iv + 1) * STRIDE + iu;
        const n2 = iv * STRIDE + (iu - 1), n3 = iv * STRIDE + (iu + 1);
        const i3 = idx * 3;
        const k = (m < 0.5 ? 0.38 : 0.34) * w;
        if (m < 0.5 && rimFlag[idx] > 0) {
          const avgZHoriz = 0.5 * (verts[n2 * 3 + 2] + verts[n3 * 3 + 2]);
          const ax = Math.abs(verts[i3]);
          const yCur = verts[i3 + 1];
          let newZ = verts[i3 + 2] + 0.32 * (avgZHoriz - verts[i3 + 2]);
          const minZ = evalEyeballSurfaceZ(ax, yCur, m) + (rimFlag[idx] === 1 ? 0.00085 : 0.00068);
          if (newZ < minZ) newZ = minZ;
          tmp[i3 + 2] = newZ;
          continue;
        }
        const avgX = 0.25 * (verts[n0 * 3] + verts[n1 * 3] + verts[n2 * 3] + verts[n3 * 3]);
        const avgY = 0.25 * (verts[n0 * 3 + 1] + verts[n1 * 3 + 1] + verts[n2 * 3 + 1] + verts[n3 * 3 + 1]);
        const avgZ = 0.25 * (verts[n0 * 3 + 2] + verts[n1 * 3 + 2] + verts[n2 * 3 + 2] + verts[n3 * 3 + 2]);
        const newX = m < 0.5 ? (verts[i3] + k * 0.22 * (avgX - verts[i3])) : verts[i3];
        const newY = verts[i3 + 1] + k * 0.28 * (avgY - verts[i3 + 1]);
        let newZ = verts[i3 + 2] + k * (avgZ - verts[i3 + 2]);
        const ax = Math.abs(newX);
        const rim = evalEyeRimContour(ax, m);
        const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
        const halfOpen = Math.max(0.0012, 0.5 * (rim.yUpper - rim.yLower));
        const inSpanX = ax > HEAD_LANDMARKS.eyeInnerX && ax < HEAD_LANDMARKS.eyeOuterX;
        const dNorm = Math.abs(newY - eyeOpenMid) / halfOpen;
        const eyeXCur = HEAD_LANDMARKS.eyeX + THREE.MathUtils.lerp(NORMAL_EYE_X_SHIFT, 0.0, m);
        if (m >= 0.5) {
          const overEyeball = Math.hypot((ax - eyeXCur) / 1.02, (newY - HEAD_LANDMARKS.eyeY) / 0.98) < 0.0135;
          if (overEyeball && (!inSpanX || dNorm > 1.10)) {
            const minZ = evalEyeballSurfaceZ(ax, newY, m) + 0.0017;
            if (newZ < minZ) newZ = minZ;
          }
        }
        tmp[i3] = newX;
        tmp[i3 + 1] = newY;
        tmp[i3 + 2] = newZ;
      }
    }
    verts.set(tmp);
  }
  if (m < 0.5 && fixedRows) {
    const ivStart = Math.max(2, fixedRows.ivUpperFixed - 4);
    const ivEnd = Math.min(NV - 2, fixedRows.ivLowerFixed + 4);
    for (let iu = 1; iu < NU; iu++) {
      const iRef = (fixedRows.ivUpperFixed * STRIDE + iu) * 3;
      if (verts[iRef + 2] <= 0.055) continue;
      const ax = Math.abs(verts[iRef]);
      if (ax < xMinRim - 0.004 || ax > xMaxRim + 0.004) continue;
      for (let iv = fixedRows.ivUpperFixed - 1; iv >= ivStart; iv--) {
        const yBelow = verts[((iv + 1) * STRIDE + iu) * 3 + 1];
        const iCur = (iv * STRIDE + iu) * 3 + 1;
        if (verts[iCur] < yBelow + 0.00012) verts[iCur] = yBelow + 0.00012;
      }
      const yUpF = verts[(fixedRows.ivUpperFixed * STRIDE + iu) * 3 + 1];
      const yLoF = verts[(fixedRows.ivLowerFixed * STRIDE + iu) * 3 + 1];
      const innerSpanF = fixedRows.ivLowerFixed - fixedRows.ivUpperFixed;
      for (let iv = fixedRows.ivUpperFixed + 1; iv < fixedRows.ivLowerFixed; iv++) {
        const t = (iv - fixedRows.ivUpperFixed) / innerSpanF;
        verts[(iv * STRIDE + iu) * 3 + 1] = THREE.MathUtils.lerp(yUpF, yLoF, t);
      }
      for (let iv = fixedRows.ivLowerFixed + 1; iv <= ivEnd; iv++) {
        const yAbove = verts[((iv - 1) * STRIDE + iu) * 3 + 1];
        const iCur = (iv * STRIDE + iu) * 3 + 1;
        if (verts[iCur] > yAbove - 0.00012) verts[iCur] = yAbove - 0.00012;
      }
    }
  }
}

// บังคับระยะปลอดภัยเหนือผิวลูกตาและกระจกตา 100% หลัง Smoothing และในทุก Morph Target (ฝั่ง m < 0.5 ใช้ C2 soft-blend ไร้สันขอบแข็ง 100%)
export function enforceEyeballClearance(verts, m = 0.0, isBlink = false, blinkSide = 0) {
  const nV = verts.length / 3;
  const eyeXCur = HEAD_LANDMARKS.eyeX + THREE.MathUtils.lerp(NORMAL_EYE_X_SHIFT, 0.0, m);
  const eyeZCur = HEAD_LANDMARKS.eyeZ + THREE.MathUtils.lerp(NORMAL_EYE_Z_RECESS, 0.0, m);
  const clearance = isBlink ? 0.00135 : THREE.MathUtils.lerp(0.00075, 0.0017, m);
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x = verts[i3], y = verts[i3 + 1], z = verts[i3 + 2];
    if (z <= eyeZCur) continue;
    if (m < 0.5 && y > 0.0265) continue;
    const ax = Math.abs(x);
    const dx = (ax - eyeXCur) / THREE.MathUtils.lerp(0.0148, 0.0156, m);
    const dy = (y - HEAD_LANDMARKS.eyeY) / THREE.MathUtils.lerp(0.0125, 0.0150, m);
    const r2 = dx * dx + dy * dy;
    if (r2 >= 1.25) continue;

    if (!isBlink && isEyeAperture(ax, y, m)) continue;
    const activeBlinkHere = isBlink && (blinkSide === 0 || (x * blinkSide > 0.0));
    if (!activeBlinkHere && m >= 0.5) {
      const rim = evalEyeRimContour(ax, m);
      const eyeOpenMid = 0.5 * (rim.yUpper + rim.yLower);
      const halfOpen = Math.max(0.0010, 0.5 * (rim.yUpper - rim.yLower));
      const dNormEye = Math.abs(y - eyeOpenMid) / halfOpen;
      const xAperture = hermite01((ax - HEAD_LANDMARKS.eyeInnerX) / 0.0024)
        * (1.0 - hermite01((ax - HEAD_LANDMARKS.eyeOuterX) / 0.0024));
      const yAperture = 1.0 - hermite01((dNormEye - 0.82) / 0.22);
      const apertureMask = xAperture * yAperture;
      if (apertureMask > 0.15) continue;
    }

    const roofSoft = m < 0.5 ? (1.0 - hermite01((y - 0.0205) / 0.0058)) : 1.0;
    const edgeSoft = hermite01((1.25 - r2) / 0.50) * roofSoft;
    if (edgeSoft <= 0.001) continue;
    const minZ = evalEyeballSurfaceZ(ax, y, m) + clearance;
    if (m < 0.5) {
      // C1/C2 soft-max blend เพื่อไม่ให้เกิดสันหักตรงรอยต่อผิวลูกตากับเบ้าตา
      const diff = minZ - z;
      const softLift = 0.5 * (diff + Math.hypot(diff, 0.00045));
      verts[i3 + 2] = z + softLift * edgeSoft;
    } else if (z < minZ) {
      verts[i3 + 2] = THREE.MathUtils.lerp(z, minZ, edgeSoft);
    }
  }
}

// สกัด Normal จริงของ bodyGeo ณ ระนาบ neckBindSeamY ตามมุมรอบคอ 360° เพื่อให้ Vertex Normal ของ headMesh ตรงกับ bodySkinnedMesh เป๊ะ
function buildBodyNeckNormalSampler(bodyGeo, zCenter) {
  if (!bodyGeo?.attributes?.position || !bodyGeo?.attributes?.normal || !bodyGeo?.index) return null;
  const posN = bodyGeo.attributes.position.array;
  const nrmN = bodyGeo.attributes.normal.array;
  const nrmM = bodyGeo.morphAttributes?.normal?.[0]?.array || nrmN;
  const idxArr = bodyGeo.index.array;
  const targetY = HEAD_LANDMARKS.neckBindSeamY;
  const pts = [];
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
        const r0 = Math.hypot(x0, z0 - zCenter);
        if (r0 > 0.064 || r0 < 0.015) continue;
        const nx0 = nrmN[a * 3] + f * (nrmN[b * 3] - nrmN[a * 3]);
        const ny0 = nrmN[a * 3 + 1] + f * (nrmN[b * 3 + 1] - nrmN[a * 3 + 1]);
        const nz0 = nrmN[a * 3 + 2] + f * (nrmN[b * 3 + 2] - nrmN[a * 3 + 2]);
        const l0 = Math.hypot(nx0, ny0, nz0) || 1.0;
        const nx1 = nrmM[a * 3] + f * (nrmM[b * 3] - nrmM[a * 3]);
        const ny1 = nrmM[a * 3 + 1] + f * (nrmM[b * 3 + 1] - nrmM[a * 3 + 1]);
        const nz1 = nrmM[a * 3 + 2] + f * (nrmM[b * 3 + 2] - nrmM[a * 3 + 2]);
        const l1 = Math.hypot(nx1, ny1, nz1) || 1.0;
        pts.push({
          az: Math.atan2(x0, z0 - zCenter),
          nx0: nx0 / l0, ny0: ny0 / l0, nz0: nz0 / l0,
          nx1: nx1 / l1, ny1: ny1 / l1, nz1: nz1 / l1
        });
      }
    }
  }
  if (pts.length < 16) return null;
  pts.sort((p, q) => p.az - q.az);
  const M = pts.length;
  return (azRaw, isMask) => {
    let az = azRaw;
    while (az > Math.PI) az -= Math.PI * 2.0;
    while (az < -Math.PI) az += Math.PI * 2.0;
    let hi = 0;
    while (hi < M && pts[hi].az < az) hi++;
    const i1 = hi % M;
    const i0 = (i1 - 1 + M) % M;
    const p0 = pts[i0], p1 = pts[i1];
    let span = p1.az - p0.az;
    if (span <= 0) span += Math.PI * 2.0;
    let da = az - p0.az;
    if (da < 0) da += Math.PI * 2.0;
    const t = span > 1e-6 ? clamp(da / span, 0.0, 1.0) : 0.0;
    const nx = isMask ? THREE.MathUtils.lerp(p0.nx1, p1.nx1, t) : THREE.MathUtils.lerp(p0.nx0, p1.nx0, t);
    const ny = isMask ? THREE.MathUtils.lerp(p0.ny1, p1.ny1, t) : THREE.MathUtils.lerp(p0.ny0, p1.ny0, t);
    const nz = isMask ? THREE.MathUtils.lerp(p0.nz1, p1.nz1, t) : THREE.MathUtils.lerp(p0.nz0, p1.nz0, t);
    const l = Math.hypot(nx, ny, nz) || 1.0;
    return [nx / l, ny / l, nz / l];
  };
}

// Compute welded outward vertex normals + verify 100% outward face normals
function computeWeldedHeadNormals(verts, indices, neckCal, isMask, sampleBodyNrm = null) {
  const nrm = new Float32Array(verts.length);
  let outwardTris = 0, totalTris = indices.length / 3, signedVol6 = 0.0;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ax = verts[a], ay = verts[a + 1], az = verts[a + 2];
    const bx = verts[b], by = verts[b + 1], bz = verts[b + 2];
    const cx = verts[c], cy = verts[c + 1], cz = verts[c + 2];
    const e1x = bx - ax, e1y = by - ay, e1z = bz - az, e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz;
    nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz;
    nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
    const mx = (ax + bx + cx) / 3.0, my = (ay + by + cy) / 3.0, mz = (az + bz + cz) / 3.0;
    const refY = my > 0.085 ? 0.085 : my;
    if (nx * mx + ny * (my - refY) + nz * (mz + 0.005) > 0.0) outwardTris++;
    signedVol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);
  }
  let cy = 0, cz = 0;
  for (let iu = 0; iu <= NU; iu++) { cy += nrm[iu * 3 + 1]; cz += nrm[iu * 3 + 2]; }
  for (let iu = 0; iu <= NU; iu++) { nrm[iu * 3] = 0.0; nrm[iu * 3 + 1] = cy; nrm[iu * 3 + 2] = cz; }
  for (let iv = 1; iv <= NV; iv++) {
    const i0 = (iv * STRIDE) * 3, iN = (iv * STRIDE + NU) * 3, iM = (iv * STRIDE + NU / 2) * 3;
    const sy = nrm[i0 + 1] + nrm[iN + 1], sz = nrm[i0 + 2] + nrm[iN + 2];
    nrm[i0] = nrm[iN] = nrm[iM] = 0.0; nrm[i0 + 1] = nrm[iN + 1] = sy; nrm[i0 + 2] = nrm[iN + 2] = sz;
  }
  const scale = isMask ? HEAD_SCALE_MASK : HEAD_SCALE_NORM;
  for (let iv = 0; iv <= NV; iv++) {
    const seamBlend = hermite01((iv / NV - 0.85) / 0.15);
    for (let iu = 0; iu <= NU; iu++) {
      const i3 = (iv * STRIDE + iu) * 3;
      let len = Math.hypot(nrm[i3], nrm[i3 + 1], nrm[i3 + 2]) || 1.0;
      let vx = nrm[i3] / len, vy = nrm[i3 + 1] / len, vz = nrm[i3 + 2] / len;
      if (seamBlend > 0.001) {
        const isMid = iu === 0 || iu === NU || iu === NU / 2;
        const wx = verts[i3] * scale, wz = verts[i3 + 2] * scale - neckCal.zCenter;
        let tnx, tny, tnz;
        if (sampleBodyNrm) {
          const az = Math.atan2(wx, wz);
          const bn = sampleBodyNrm(az, isMask);
          tnx = isMid ? 0.0 : bn[0]; tny = bn[1]; tnz = bn[2];
          const tl = Math.hypot(tnx, tny, tnz) || 1.0;
          tnx /= tl; tny /= tl; tnz /= tl;
        } else {
          const rl = Math.hypot(wx, wz) || 1.0;
          const tx = isMid ? 0.0 : wx / rl, tz = wz / rl, ty = 0.0327, tl = Math.hypot(tx, ty, tz) || 1.0;
          tnx = tx / tl; tny = ty / tl; tnz = tz / tl;
        }
        vx = THREE.MathUtils.lerp(vx, tnx, seamBlend); vy = THREE.MathUtils.lerp(vy, tny, seamBlend); vz = THREE.MathUtils.lerp(vz, tnz, seamBlend);
        len = Math.hypot(vx, vy, vz) || 1.0; vx /= len; vy /= len; vz /= len;
      }
      nrm[i3] = vx; nrm[i3 + 1] = vy; nrm[i3 + 2] = vz;
    }
  }
  return { normals: nrm, outwardRatio: outwardTris / totalTris, signedVolume: signedVol6 / 6.0 };
}

function buildCraniumLookupGrid(verts) {
  const NAZ = 144, NEL = 96, cy = 0.016, gridR = new Float32Array(NAZ * NEL);
  const sumR = new Float32Array(NAZ * NEL), cntR = new Float32Array(NAZ * NEL);
  for (let i = 0; i < verts.length; i += 3) {
    const x = verts[i], y = verts[i + 1], z = verts[i + 2];
    if (y < -0.104) continue;
    const dy = y - cy, r = Math.hypot(x, dy, z);
    if (r < 0.030) continue;
    const iu0 = Math.round(((Math.atan2(x, z) + Math.PI) / (Math.PI * 2.0)) * NAZ) % NAZ;
    const iv0 = Math.round(clamp((dy / r + 1.0) * 0.5, 0.0, 0.9999) * (NEL - 1));
    const idx = iv0 * NAZ + iu0;
    sumR[idx] += r;
    cntR[idx] += 1.0;
    if (r > gridR[idx]) gridR[idx] = r;
  }
  const filled = new Float32Array(NAZ * NEL);
  for (let i = 0; i < filled.length; i++) {
    filled[i] = cntR[i] > 0 ? Math.max(gridR[i], sumR[i] / cntR[i]) : 0.0;
  }
  const tmp = new Float32Array(filled.length);
  for (let pass = 0; pass < 16; pass++) {
    for (let iv = 0; iv < NEL; iv++) {
      for (let iu = 0; iu < NAZ; iu++) {
        const idx = iv * NAZ + iu;
        const pU = iv * NAZ + ((iu - 1 + NAZ) % NAZ), nU = iv * NAZ + ((iu + 1) % NAZ);
        const pV = Math.max(0, iv - 1) * NAZ + iu, nV = Math.min(NEL - 1, iv + 1) * NAZ + iu;
        if (filled[idx] < 0.025) {
          let s = 0, c = 0;
          for (const nb of [pU, nU, pV, nV]) if (filled[nb] > 0.025) { s += filled[nb]; c++; }
          tmp[idx] = c > 0 ? s / c : (pass > 4 ? 0.104 : 0.0);
        } else {
          const avg = 0.25 * (filled[pU] + filled[nU] + filled[pV] + filled[nV]);
          const blended = 0.50 * filled[idx] + 0.50 * avg;
          // คงขอบนอกไม่ให้ยุบต่ำกว่าผิวกะโหลกจริง ป้องกันผิวหนังทะลุผมและหน้ากากไม้ 100%
          tmp[idx] = cntR[idx] > 0 ? Math.max(gridR[idx] + 0.0004, blended) : blended;
        }
      }
    }
    filled.set(tmp);
  }
  return { grid: filled, NAZ, NEL, cy };
}

let _cachedHeadData = null;

export function buildHeadSubdivisionData(opts = {}) {
  const hasBodyGeo = !!(opts && opts.bodyGeo);
  if (!hasBodyGeo && _cachedHeadData && !opts.forceRebuild) return _cachedHeadData;

  const neckCal = measureBodyNeckCalibration(opts.bodyGeo);
  const vertexCount = (NV + 1) * STRIDE;
  const baseVerts = new Float32Array(vertexCount * 3), maskVerts = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2), zones = new Float32Array(vertexCount * 3), maskZones = new Float32Array(vertexCount * 3);
  const pN = [0, 0, 0], pM = [0, 0, 0], zN = [1, 0, 0], zM = [1, 0, 0], neckTmp = [0, 0, 0];

  for (let iv = 0; iv <= NV; iv++) {
    const v = iv / NV;
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU, theta = (u - 0.5) * Math.PI * 2.0, idx = iv * STRIDE + iu, i3 = idx * 3;
      evalAnalyticalHeadPoint(theta, v, 0.0, neckCal, pN, zN);
      evalAnalyticalHeadPoint(theta, v, 1.0, neckCal, pM, zM);
      baseVerts[i3] = pN[0]; baseVerts[i3 + 1] = pN[1]; baseVerts[i3 + 2] = pN[2];
      maskVerts[i3] = pM[0]; maskVerts[i3 + 1] = pM[1]; maskVerts[i3 + 2] = pM[2];
      zones[i3] = zN[0]; zones[i3 + 1] = zN[1]; zones[i3 + 2] = zN[2];
      maskZones[i3] = zM[0]; maskZones[i3 + 1] = zM[1]; maskZones[i3 + 2] = zM[2];
      uvs[idx * 2] = u; uvs[idx * 2 + 1] = 1.0 - v;
    }
  }

  for (const arr of [baseVerts, maskVerts]) {
    for (let iu = 0; iu <= NU; iu++) {
      for (let iv = 1; iv <= NV; iv++) {
        const prevY = arr[((iv - 1) * STRIDE + iu) * 3 + 1], curIdx = (iv * STRIDE + iu) * 3 + 1;
        if (arr[curIdx] > prevY - 0.00022) arr[curIdx] = prevY - 0.00022;
      }
    }
  }

  applySelectiveTaubinSmoothing(baseVerts, zones, 16, false);
  applySelectiveTaubinSmoothing(maskVerts, maskZones, 18, true);
  applyJawZoneSmoothing(baseVerts, 8, false);
  applyJawZoneSmoothing(maskVerts, 5, true);
  applyEyelidRimSmoothing(baseVerts, 0.0, 5);
  applyEyelidRimSmoothing(maskVerts, 1.0, 4);
  enforceEyeballClearance(baseVerts, 0.0, false);
  enforceEyeballClearance(maskVerts, 1.0, false);

  const lockNeckRing = (verts, scale, radScale, isMask, zArr) => {
    const refY = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(scale);
    const seamTargetY = isMask ? (neckCal.seamMaskBindY ?? HEAD_LANDMARKS.neckBindSeamY) : HEAD_LANDMARKS.neckBindSeamY;
    const ivStart = Math.round(NV * 0.66);
    const mForm = isMask ? 1.0 : 0.0;
    for (let iv = ivStart; iv <= NV; iv++) {
      const vFrac = iv / NV;
      const rearBlend = hermite01((vFrac - 0.66) / 0.22);
      for (let iu = 0; iu <= NU; iu++) {
        const i3 = (iv * STRIDE + iu) * 3, isMid = iu === 0 || iu === NU || iu === NU / 2;
        const az = Math.atan2(verts[i3] * scale, verts[i3 + 2] * scale - neckCal.zCenter);
        const bottomLock = isMask
          ? hermite01((iv - (NV - 14)) / 14.0)
          : THREE.MathUtils.lerp(
              hermite01((iv - (NV - 7)) / 7.0),
              hermite01((iv - (NV - 3)) / 3.0),
              hermite01((Math.cos(az) + 0.15) / 0.45)
            );
        const frontGuard = isMask ? 1.0 : (1.0 - hermite01((Math.cos(az) + 0.15) / 0.40) * hermite01((verts[i3 + 1] + 0.0835) / 0.006));
        const rearSideGate = isMask
          ? hermite01((Math.abs(az) - 1.10) / 0.55) * hermite01((zArr[i3 + 2] - 0.50) / 0.35) * frontGuard
          : 0.0;
        const lockW = Math.max(bottomLock, rearBlend * rearSideGate);
        if (lockW <= 1e-4) continue;
        const yB = iv === NV
          ? seamTargetY
          : clamp(refY + verts[i3 + 1] * scale, seamTargetY, 1.448);
        let wxT, wyT = yB, wzT;
        if (neckCal.sampleSeamAtAngle && bottomLock > 0.001) {
          const sm = neckCal.sampleSeamAtAngle(az);
          const rAnaAtY = solveNeckRadiusAtAngle(az, yB, neckCal.zCenter, mForm) * radScale;
          const sx = isMid ? 0.0 : (isMask ? sm.x1 : sm.x0);
          const sy = isMask ? sm.y1 : sm.y0;
          const sz = isMask ? sm.z1 : sm.z0;
          const axX = isMid ? 0.0 : Math.sin(az) * rAnaAtY;
          const axZ = neckCal.zCenter + Math.cos(az) * rAnaAtY;
          wxT = THREE.MathUtils.lerp(axX, sx, bottomLock);
          wyT = THREE.MathUtils.lerp(yB, sy, bottomLock);
          wzT = THREE.MathUtils.lerp(axZ, sz, bottomLock);
        } else {
          const r = solveNeckRadiusAtAngle(az, yB, neckCal.zCenter, mForm) * radScale;
          wxT = isMid ? 0.0 : Math.sin(az) * r;
          wzT = neckCal.zCenter + Math.cos(az) * r;
        }
        neckWorldBindToHeadLocal(wxT, wyT, wzT, isMask, neckTmp);
        verts[i3] = THREE.MathUtils.lerp(verts[i3], neckTmp[0], lockW);
        verts[i3 + 1] = THREE.MathUtils.lerp(verts[i3 + 1], neckTmp[1], lockW);
        verts[i3 + 2] = THREE.MathUtils.lerp(verts[i3 + 2], neckTmp[2], lockW);
        if (!isMask && bottomLock > 0.35) { zones[i3] = 0.0; zones[i3 + 2] = 1.0; }
      }
    }
  };
  lockNeckRing(baseVerts, HEAD_SCALE_NORM, neckCal.radScaleNorm, false, zones);
  lockNeckRing(maskVerts, HEAD_SCALE_MASK, neckCal.radScaleMask, true, maskZones);

  const triCount = NU + (NV - 1) * NU * 2, indices = new Uint32Array(triCount * 3);
  let ptr = 0;
  for (let iu = 0; iu < NU; iu++) { indices[ptr++] = iu; indices[ptr++] = STRIDE + iu; indices[ptr++] = STRIDE + iu + 1; }
  for (let iv = 1; iv < NV; iv++) {
    const r0 = iv * STRIDE, r1 = (iv + 1) * STRIDE;
    for (let iu = 0; iu < NU; iu++) {
      const a = r0 + iu, b = a + 1, c = r1 + iu, d = c + 1;
      if (iu < NU / 2) { indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = d; indices[ptr++] = a; indices[ptr++] = d; indices[ptr++] = b; }
      else { indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b; indices[ptr++] = b; indices[ptr++] = c; indices[ptr++] = d; }
    }
  }
  const sampleBodyNrm = buildBodyNeckNormalSampler(opts.bodyGeo, neckCal.zCenter);
  const baseNrmInfo = computeWeldedHeadNormals(baseVerts, indices, neckCal, false, sampleBodyNrm);
  const maskNrmInfo = computeWeldedHeadNormals(maskVerts, indices, neckCal, true, sampleBodyNrm);
  const morphTargets = { maskForm: maskVerts }, morphNormals = { maskForm: maskNrmInfo.normals }, dTmp = [0, 0, 0], zTmp = [0, 0, 0];
  for (const mKey of HEAD_MORPH_ORDER) {
    if (mKey === 'maskForm') continue;
    const mArr = new Float32Array(baseVerts);
    for (let i = 0; i < vertexCount; i++) {
      const i3 = i * 3; zTmp[0] = zones[i3]; zTmp[1] = zones[i3 + 1]; zTmp[2] = zones[i3 + 2];
      applyAnalyticalExpressionDelta(baseVerts[i3], baseVerts[i3 + 1], baseVerts[i3 + 2], zTmp, mKey, dTmp);
      mArr[i3] += dTmp[0]; mArr[i3 + 1] += dTmp[1]; mArr[i3 + 2] += dTmp[2];
    }
    const isBlinkKey = mKey === 'blinkL' || mKey === 'blinkR';
    const blinkSide = mKey === 'blinkL' ? -1 : (mKey === 'blinkR' ? 1 : 0);
    if (isBlinkKey) {
      // Laplacian smoothing 3 passes เฉพาะโซนเปลือกตาบนที่ถูกปิด (ผิวโค้งเรียบไร้หยัก) ก่อน enforceEyeballClearance
      const lidSet = new Set();
      for (let i = 0; i < vertexCount; i++) {
        const i3 = i * 3;
        if (Math.abs(mArr[i3 + 2] - baseVerts[i3 + 2]) > 1e-6 || Math.abs(mArr[i3 + 1] - baseVerts[i3 + 1]) > 1e-6) lidSet.add(i);
      }
      const nbr = new Map();
      for (let t = 0; t < indices.length; t += 3) {
        for (let e = 0; e < 3; e++) {
          const a = indices[t + e], b = indices[t + (e + 1) % 3];
          if (!lidSet.has(a) || !lidSet.has(b)) continue;
          if (!nbr.has(a)) nbr.set(a, new Set());
          if (!nbr.has(b)) nbr.set(b, new Set());
          nbr.get(a).add(b); nbr.get(b).add(a);
        }
      }
      for (let pass = 0; pass < 5; pass++) {
        const newZ = new Map();
        for (const [v, ns] of nbr) {
          let sum = 0.0; for (const n of ns) sum += mArr[n * 3 + 2];
          newZ.set(v, 0.5 * mArr[v * 3 + 2] + 0.5 * (sum / ns.size));
        }
        for (const [v, z] of newZ) mArr[v * 3 + 2] = z;
      }
    }
    enforceEyeballClearance(mArr, 0.0, isBlinkKey, blinkSide);
    morphTargets[mKey] = mArr;
    morphNormals[mKey] = computeWeldedHeadNormals(mArr, indices, neckCal, false, sampleBodyNrm).normals;
  }
  const built = {
    vertices: baseVerts, normals: baseNrmInfo.normals, uvs, indices, attributes: { aZone: { array: zones, itemSize: 3 } },
    morphTargets, morphNormals, vertexCount, triCount, quadCount: (NV - 1) * NU, signedVolume: baseNrmInfo.signedVolume,
    outwardRatio: Math.min(baseNrmInfo.outwardRatio, maskNrmInfo.outwardRatio),
    craniumNorm: buildCraniumLookupGrid(baseVerts), craniumMask: buildCraniumLookupGrid(maskVerts),
    neckCal
  };
  if (!hasBodyGeo) _cachedHeadData = built;
  return built;
}

export function evalSubdivCraniumSurface(nx, ny, nz, radius, outVec, isMask = false, includeNose = false) {
  const data = buildHeadSubdivisionData(), lut = isMask ? data.craniumMask : data.craniumNorm;
  const len = Math.hypot(nx, ny, nz) || 1.0, dx = nx / len, dy = ny / len, dz = nz / len;
  const u = ((Math.atan2(dx, dz) + Math.PI) / (Math.PI * 2.0)) * lut.NAZ;
  const v = clamp((dy + 1.0) * 0.5, 0.0, 1.0) * (lut.NEL - 1);
  const iu0 = Math.floor(u) % lut.NAZ, iu1 = (iu0 + 1) % lut.NAZ, fu = u - Math.floor(u);
  const iv0 = clamp(Math.floor(v), 0, lut.NEL - 1), iv1 = Math.min(lut.NEL - 1, iv0 + 1), fv = v - Math.floor(v);
  let rSurf = (lut.grid[iv0 * lut.NAZ + iu0] * (1 - fu) + lut.grid[iv0 * lut.NAZ + iu1] * fu) * (1 - fv)
    + (lut.grid[iv1 * lut.NAZ + iu0] * (1 - fu) + lut.grid[iv1 * lut.NAZ + iu1] * fu) * fv;
  if (!includeNose && dz > 0.55 && dy < 0.25 && dy > -0.45 && Math.abs(dx) < 0.28) rSurf = Math.min(rSurf, 0.114);
  const rFinal = Math.max(0.030, rSurf + (radius - 0.128));
  return outVec ? outVec.set(dx * rFinal, lut.cy + dy * rFinal, dz * rFinal)
    : new THREE.Vector3(dx * rFinal, lut.cy + dy * rFinal, dz * rFinal);
}

export function evalSubdivCraniumMaxSurface(nx, ny, nz, radius, outVec, includeNose = true) {
  const data = buildHeadSubdivisionData();
  const lutN = data.craniumNorm, lutM = data.craniumMask;
  const len = Math.hypot(nx, ny, nz) || 1.0, dx = nx / len, dy = ny / len, dz = nz / len;
  const u = ((Math.atan2(dx, dz) + Math.PI) / (Math.PI * 2.0)) * lutN.NAZ;
  const v = clamp((dy + 1.0) * 0.5, 0.0, 1.0) * (lutN.NEL - 1);
  const iu0 = Math.floor(u) % lutN.NAZ, iu1 = (iu0 + 1) % lutN.NAZ, fu = u - Math.floor(u);
  const iv0 = clamp(Math.floor(v), 0, lutN.NEL - 1), iv1 = Math.min(lutN.NEL - 1, iv0 + 1), fv = v - Math.floor(v);
  const rN = (lutN.grid[iv0 * lutN.NAZ + iu0] * (1 - fu) + lutN.grid[iv0 * lutN.NAZ + iu1] * fu) * (1 - fv)
    + (lutN.grid[iv1 * lutN.NAZ + iu0] * (1 - fu) + lutN.grid[iv1 * lutN.NAZ + iu1] * fu) * fv;
  const rM = (lutM.grid[iv0 * lutM.NAZ + iu0] * (1 - fu) + lutM.grid[iv0 * lutM.NAZ + iu1] * fu) * (1 - fv)
    + (lutM.grid[iv1 * lutM.NAZ + iu0] * (1 - fu) + lutM.grid[iv1 * lutM.NAZ + iu1] * fu) * fv;
  let rSurf = Math.max(rN, rM);
  if (!includeNose && dz > 0.55 && dy < 0.25 && dy > -0.45 && Math.abs(dx) < 0.28) rSurf = Math.min(rSurf, 0.114);
  const rFinal = Math.max(0.030, rSurf + (radius - 0.128));
  return outVec ? outVec.set(dx * rFinal, lutN.cy + dy * rFinal, dz * rFinal)
    : new THREE.Vector3(dx * rFinal, lutN.cy + dy * rFinal, dz * rFinal);
}

export function evalSubdivFaceZ(x, y, morph = 0.0) {
  const vN = new THREE.Vector3(), vM = new THREE.Vector3();
  const dz = Math.sqrt(Math.max(0.01, 0.13 * 0.13 - x * x - (y - 0.010) * (y - 0.010)));
  evalSubdivCraniumSurface(x, y - 0.010, dz, 0.128, vN, false, true);
  evalSubdivCraniumSurface(x, y - 0.010, dz, 0.128, vM, true, true);
  return THREE.MathUtils.lerp(vN.z, vM.z, morph);
}

export function createSubdividedHeadGeometry(radius = 0.128, opts = {}) {
  const data = buildHeadSubdivisionData(opts), s = radius / 0.128;
  const nV = data.vertexCount;
  const baseLocal = data.vertices;
  const maskLocal = data.morphTargets.maskForm;
  const zones = data.attributes.aZone.array;

  const scale0 = HEAD_SCALE_NORM * s;
  const scale1 = HEAD_SCALE_MASK * s;
  const anchorY0 = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(HEAD_SCALE_NORM);
  const anchorY1 = HEAD_BIND_WORLD_Y + evalHeadAnchorOffsetY(HEAD_SCALE_MASK);

  // เก็บพิกัดท้องถิ่นดั้งเดิมใน aHeadLocalPos สำหรับ Face Shader (Lip SDF, Face Anatomy, Acne Map, Green Mask)
  const headLocalPos = Float32Array.from(baseLocal, (v) => v * s);

  // แปลงจุดยอดเข้า Bind Space ของ root และคำนวณน้ำหนักกระดูก (chest=2, neck=3, head=4)
  // - โซนใบหน้าและกะโหลกเหนือแนวกรามกายวิภาค: ล็อก head = 1.0 เพื่อล็อกตรงกับ headAnchor (ตา ผม แว่น หู ปาก) 0.000 มม.
  // - โซนลำคอลงถึง iv = NV (neckBindSeamY = 1.318): ถ่ายน้ำหนักต่อเนื่องผ่าน head -> neck สูงสุดกลางคอ -> seamWeights เกลี่ยข้ามแนว yJawLocal ช่วง 18 มม. ไร้รอยหักปล้อง
  const posBind0 = new Float32Array(nV * 3);
  const posBind1 = new Float32Array(nV * 3);
  const skinIndices = new Uint16Array(nV * 4);
  const skinWeights = new Float32Array(nV * 4);
  const neckCal = data.neckCal;
  const [wCDef, wNDef] = neckCal?.seamWeights || [0.34, 0.62, 0.04];
  const zNeckC = neckCal?.zCenter ?? -0.0061;

  for (let iv = 0; iv <= NV; iv++) {
    for (let iu = 0; iu <= NU; iu++) {
      const idx = iv * STRIDE + iu;
      const i3 = idx * 3;
      const i4 = idx * 4;

      const lx0 = baseLocal[i3];
      const ly0 = baseLocal[i3 + 1];
      const lz0 = baseLocal[i3 + 2];
      const bx0 = lx0 * scale0;
      const by0 = anchorY0 + ly0 * scale0;
      const bz0 = lz0 * scale0;
      posBind0[i3] = bx0;
      posBind0[i3 + 1] = by0;
      posBind0[i3 + 2] = bz0;

      // กระดูก chest (2), neck (3), head (4) มี boneDelta = (0, TOTAL_HEIGHT_GROWTH, 0) เท่ากันทุกชิ้น
      posBind1[i3] = maskLocal[i3] * scale1;
      posBind1[i3 + 1] = anchorY1 + maskLocal[i3 + 1] * scale1;
      posBind1[i3 + 2] = maskLocal[i3 + 2] * scale1;

      const u = iu / NU;
      const aTheta = Math.abs((u - 0.5) * Math.PI * 2.0);
      const th = aTheta - 0.24 * Math.sin(aTheta) * Math.exp(-0.55 * aTheta * aTheta);
      const yJawLocal = jawLineCurveFn(th, 0.0) - 0.004;
      const yNeckTopLocal = yJawLocal + 0.008;
      const yNeckTopWorld = Math.max(HEAD_LANDMARKS.neckBindSeamY + 0.018, anchorY0 + yNeckTopLocal * scale0);

      let wHead = 1.0, wNeck = 0.0, wChest = 0.0;
      if (iv === NV) {
        let wCSeam = wCDef, wNSeam = wNDef;
        if (neckCal?.sampleSeamAtAngle) {
          const sm = neckCal.sampleSeamAtAngle(Math.atan2(bx0, bz0 - zNeckC));
          wCSeam = sm.wC;
          wNSeam = sm.wN;
        }
        wChest = wCSeam;
        wNeck = wNSeam;
        wHead = clamp(1.0 - wChest - wNeck, 0.0, 1.0);
      } else if (by0 < yNeckTopWorld) {
        const span = Math.max(0.018, Math.min(0.072, yNeckTopWorld - HEAD_LANDMARKS.neckBindSeamY));
        const tNeck = clamp((yNeckTopWorld - by0) / span, 0.0, 1.0);
        const sNeck = hermite01(tNeck);
        const jawBlend = hermite01((yNeckTopWorld - by0) / Math.min(0.018, span));
        let wCSeam = wCDef, wNSeam = wNDef;
        if (neckCal?.sampleSeamAtAngle) {
          const sm = neckCal.sampleSeamAtAngle(Math.atan2(bx0, bz0 - zNeckC));
          wCSeam = sm.wC;
          wNSeam = sm.wN;
        }
        // ไล่น้ำหนักต่อเนื่องจาก head(4)=1.0 เหนือ yJawLocal+0.008 ผ่าน neck(3) สูงสุดกลางคอ -> seamWeights ณ 1.318
        const midNeckPeak = Math.sin(sNeck * Math.PI) * 0.52 * jawBlend;
        const seamPull = sNeck * sNeck;
        wChest = wCSeam * seamPull;
        wNeck = clamp(wNSeam * sNeck + midNeckPeak * (1.0 - 0.60 * seamPull), 0.0, 1.0 - wChest);
        wHead = clamp(1.0 - wChest - wNeck, 0.0, 1.0);
      }

      skinIndices[i4] = 4;     // head
      skinIndices[i4 + 1] = 3; // neck
      skinIndices[i4 + 2] = 2; // chest
      skinIndices[i4 + 3] = 0;
      skinWeights[i4] = wHead;
      skinWeights[i4 + 1] = wNeck;
      skinWeights[i4 + 2] = wChest;
      skinWeights[i4 + 3] = 0.0;
    }
  }

  const makeDelta = (tgt, base, k) => {
    const out = new Float32Array(base.length);
    for (let i = 0; i < base.length; i++) out[i] = (tgt[i] - base[i]) * k;
    return out;
  };
  const geo = new THREE.BufferGeometry();
  geo.morphTargetsRelative = true;
  geo.setAttribute('position', new THREE.BufferAttribute(posBind0, 3));
  geo.setAttribute('aHeadLocalPos', new THREE.BufferAttribute(headLocalPos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(data.normals), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(data.uvs), 2));
  geo.setAttribute('aZone', new THREE.BufferAttribute(new Float32Array(zones), 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geo.setIndex(new THREE.BufferAttribute(data.indices, 1));
  geo.morphAttributes.position = HEAD_MORPH_ORDER.map((k) => {
    if (k === 'maskForm') {
      return new THREE.BufferAttribute(makeDelta(posBind1, posBind0, 1.0), 3);
    }
    return new THREE.BufferAttribute(makeDelta(data.morphTargets[k], baseLocal, scale0), 3);
  });
  geo.morphAttributes.normal = HEAD_MORPH_ORDER.map((k) => new THREE.BufferAttribute(makeDelta(data.morphNormals[k] || data.normals, data.normals, 1.0), 3));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.45, 0), 0.65);
  geo.userData = {
    morphIndex: HEAD_MORPH_INDEX, quadCount: data.quadCount, vertexCount: data.vertexCount,
    signedVolume: data.signedVolume, outwardRatio: data.outwardRatio,
    neckCal: data.neckCal
  };
  return geo;
}

let _sharedMaskEyelinerTex = null;
function getMaskEyelinerTexture() {
  if (_sharedMaskEyelinerTex) return _sharedMaskEyelinerTex;
  if (typeof document === 'undefined') return null;
  const w = 256, h = 64;
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // เส้นอายไลเนอร์เรียวคมและปลายวิงหางตาไล่บางเนียนไร้ขอบเหลี่ยม
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0.00, 'rgba(10, 8, 12, 0.00)');
  grad.addColorStop(0.10, 'rgba(10, 8, 12, 0.88)');
  grad.addColorStop(0.78, 'rgba(8, 6, 10, 1.00)');
  grad.addColorStop(0.95, 'rgba(8, 6, 10, 0.72)');
  grad.addColorStop(1.00, 'rgba(10, 8, 12, 0.00)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.92);
  ctx.quadraticCurveTo(w * 0.48, h * 0.16, w * 0.82, h * 0.10);
  ctx.quadraticCurveTo(w * 0.96, h * 0.24, w, h * 0.50);
  ctx.quadraticCurveTo(w * 0.86, h * 0.82, w * 0.72, h * 0.92);
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedMaskEyelinerTex = tex;
  return tex;
}

export function createEyelashMaterial() {
  const tex = getMaskEyelinerTexture();
  return new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    roughness: 0.34,
    metalness: 0.02,
    side: THREE.DoubleSide
  });
}

export function create3DEyelashStripMesh(side, lashMat) {
  const uSegs = 28, vSegs = 3, stride = uSegs + 1;
  const posBase = [], posMask = [], posBlink = [], uvs = [], indices = [];
  const xStart = HEAD_LANDMARKS.eyeInnerX + 0.0010;
  const xOuter = HEAD_LANDMARKS.eyeOuterX;
  const wingLen = 0.0044;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = ชิดขอบขนตา, 1 = ขอบบนเส้นอายไลเนอร์
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const isWing = u > 0.82;
      const uLid = Math.min(1.0, u / 0.82);
      const uWing = isWing ? (u - 0.82) / 0.18 : 0.0;

      const axLid = THREE.MathUtils.lerp(xStart, xOuter, uLid);
      const ax = axLid + uWing * wingLen;
      const rN = evalEyeRimContour(axLid, 0.0);
      const rM = evalEyeRimContour(axLid, 1.0);

      // แนววิงหางตาเชิดขึ้นนุ่มนวลและโค้งลู่แนบแก้มด้านข้าง ไม่ยื่นลอยออกนอกผิวหน้า
      const wingLiftY = uWing * 0.0032;
      const wingBackZ = -uWing * 0.0020;
      const bandH = (0.0010 + 0.0022 * Math.pow(uLid, 1.15)) * (1.0 - 0.80 * uWing);

      const xPos = side * ax;
      const yPosN = rN.yUpper - 0.0001 + wingLiftY + bandH * v;
      const zPosN = evalEyeballSurfaceZ(axLid, rN.yUpper, 0.0) + 0.0018 + wingBackZ - 0.0002 * v;
      const yPosM = rM.yUpper - 0.0001 + wingLiftY + bandH * v;
      const zPosM = rM.zRim + 0.00050 + wingBackZ - 0.0002 * v;

      posBase.push(xPos, yPosN, zPosN);
      posMask.push(xPos, yPosM, zPosM);

      const yClosed = rM.yLower + 0.0006 + wingLiftY * 0.35 + bandH * 0.45 * v;
      const zClosed = evalEyeballSurfaceZ(axLid, rM.yLower + 0.0006, 1.0) + 0.0028 + wingBackZ;
      posBlink.push(xPos, yClosed, zClosed);
      uvs.push(u, v);
    }
  }
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      if (side > 0) indices.push(a, b, c, b, d, c);
      else indices.push(a, c, b, b, c, d);
    }
  }
  const makeDelta = (tgt, base) => Float32Array.from(base, (b, i) => tgt[i] - b);
  const geo = new THREE.BufferGeometry();
  geo.morphTargetsRelative = true;
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posBase, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(makeDelta(posMask, posBase), 3),
    new THREE.BufferAttribute(makeDelta(posBlink, posBase), 3)
  ];
  const mesh = new THREE.Mesh(geo, lashMat);
  mesh.visible = false;
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  return mesh;
}

let _sharedNaturalBrowTex = null;
function getNaturalBrowTexture() {
  if (_sharedNaturalBrowTex) return _sharedNaturalBrowTex;
  if (typeof document === 'undefined') return null;
  const w = 512, h = 192;
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // พื้นเงาขนคิ้วนุ่มฟุ้งชัดธรรมชาติ (Soft Defined Powder Base)
  const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
  baseGrad.addColorStop(0.00, 'rgba(215,195,182,0.00)');
  baseGrad.addColorStop(0.15, 'rgba(215,195,182,0.30)');
  baseGrad.addColorStop(0.44, 'rgba(215,195,182,0.52)');
  baseGrad.addColorStop(0.68, 'rgba(215,195,182,0.42)');
  baseGrad.addColorStop(0.86, 'rgba(215,195,182,0.14)');
  baseGrad.addColorStop(1.00, 'rgba(215,195,182,0.00)');
  ctx.fillStyle = baseGrad;
  ctx.beginPath();
  ctx.ellipse(w * 0.48, h * 0.52, w * 0.44, h * 0.25, 0, 0, Math.PI * 2);
  ctx.fill();

  // วาดเส้นขนคิ้วละเอียด ~520 เส้น เรียงทิศทางตามธรรมชาติ (หัวคิ้วฟุ้งโปร่ง -> กลางคิ้วคมเรียว -> หางคิ้วเรียวสวย)
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const u = Math.pow(rand(), 0.92);
    const px = (0.04 + u * 0.92) * w;
    // ความหนาแถวคิ้ว: หัวคิ้วฟุ้งโปร่ง กลางคิ้วคมเรียว หางคิ้วเรียวบาง
    const halfBand = h * (u < 0.64 ? (0.28 - 0.04 * u) : Math.max(0.04, 0.25 * (1.0 - (u - 0.64) / 0.38)));
    const py = h * 0.52 + (rand() * 2.0 - 1.0) * halfBand * 0.84;
    const ang = THREE.MathUtils.lerp(-1.05, -0.18, Math.pow(u, 0.65)) + (rand() - 0.5) * 0.22;
    const len = (24 + rand() * 22) * (1.0 - 0.36 * u);
    const edgeFade = Math.sin(clamp(u, 0.02, 0.98) * Math.PI);
    const headSoft = u < 0.22 ? (0.22 + 0.78 * (u / 0.22)) : 1.0;
    const tailSoft = u > 0.72 ? clamp(1.0 - (u - 0.72) / 0.30, 0.30, 1.0) : 1.0;
    const alpha = clamp((0.58 + rand() * 0.36) * Math.pow(edgeFade, 0.45) * headSoft * tailSoft, 0.16, 0.94);
    const rC = Math.round(200 + rand() * 45);
    const gC = Math.round(185 + rand() * 45);
    const bC = Math.round(175 + rand() * 45);

    ctx.strokeStyle = `rgba(${rC},${gC},${bC},${alpha.toFixed(3)})`;
    ctx.lineWidth = 1.4 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(px - Math.cos(ang) * len * 0.45, py - Math.sin(ang) * len * 0.45);
    ctx.quadraticCurveTo(px, py - 2.2 * (1.0 - u), px + Math.cos(ang) * len * 0.55, py + Math.sin(ang) * len * 0.55);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedNaturalBrowTex = tex;
  return tex;
}

function sampleFrontHeadSurfaceZ(verts, targetX, targetY) {
  let bestZ = null;
  let bestDist2 = Infinity;
  let fallbackZ = 0.095;
  const iuMin = Math.floor(NU * 0.25), iuMax = Math.ceil(NU * 0.75);
  const tryTri = (i0, i1, i2) => {
    const x0 = verts[i0], y0 = verts[i0 + 1], z0 = verts[i0 + 2];
    const x1 = verts[i1], y1 = verts[i1 + 1], z1 = verts[i1 + 2];
    const x2 = verts[i2], y2 = verts[i2 + 1], z2 = verts[i2 + 2];
    if (z0 < 0.04 || z1 < 0.04 || z2 < 0.04) return null;
    const denom = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    if (Math.abs(denom) < 1e-12) return null;
    const w0 = ((y1 - y2) * (targetX - x2) + (x2 - x1) * (targetY - y2)) / denom;
    const w1 = ((y2 - y0) * (targetX - x2) + (x0 - x2) * (targetY - y2)) / denom;
    const w2 = 1.0 - w0 - w1;
    if (w0 >= -1e-4 && w1 >= -1e-4 && w2 >= -1e-4) {
      return w0 * z0 + w1 * z1 + w2 * z2;
    }
    return null;
  };
  for (let iv = 4; iv < NV - 8; iv++) {
    for (let iu = iuMin; iu < iuMax; iu++) {
      const a = (iv * STRIDE + iu) * 3;
      const b = a + 3;
      const c = ((iv + 1) * STRIDE + iu) * 3;
      const d = c + 3;
      const zA = verts[a + 2];
      if (zA < 0.04) continue;
      const dx = verts[a] - targetX, dy = verts[a + 1] - targetY;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDist2) { bestDist2 = d2; fallbackZ = zA; }
      if (d2 > 0.008 * 0.008) continue;
      const zHit = tryTri(a, c, d) ?? tryTri(a, d, b);
      if (zHit !== null && (bestZ === null || zHit > bestZ)) bestZ = zHit;
    }
  }
  return bestZ !== null ? bestZ : fallbackZ;
}

// ปลอกขอบเปลือกตา 3 มิติพร้อมปีกกันรั่ว 1.4 มม. (6 วงลึก) + ชดเชย HEAD_ANCHOR_Z_COMP_NORM + Quadratic Bezier 2-Morph ปิดช่องกลวง World Space 100%
export function createNormalEyelidMarginWallMesh(side) {
  const headVerts = buildHeadSubdivisionData().vertices;
  const N_HALF = 48;
  const N_RING = N_HALF * 2; // 96 รอบปิดสนิท
  const N_DEPTH = 6;         // iv = 0 (flange 1.4mm), 1 (rim), 2..4 (waterline), 5 (deep inner seal)
  const vCount = (N_RING + 1) * N_DEPTH;

  const basePos = new Float32Array(vCount * 3);
  const ctrlPos = new Float32Array(vCount * 3);
  const blinkPos = new Float32Array(vCount * 3);
  const colors = new Float32Array(vCount * 3);
  const indices = [];

  const cUp0 = new THREE.Color(0xdfb1a1);
  const cUp1 = new THREE.Color(0xd49e90);
  const cLo0 = new THREE.Color(0xedc4b2);
  const cLo1 = new THREE.Color(0xe0aa9e);
  const cInnerPink = new THREE.Color(0xe8b5aa);
  const cTmpA = new THREE.Color();
  const cTmpB = new THREE.Color();

  const eyeCx = side * (HEAD_LANDMARKS.eyeX + NORMAL_EYE_X_SHIFT);
  const eyeCy = HEAD_LANDMARKS.eyeY;
  const zComp = HEAD_ANCHOR_Z_COMP_NORM;

  for (let i = 0; i <= N_RING; i++) {
    const idxRing = i % N_RING;
    const isUpper = idxRing < N_HALF;
    const u = isUpper ? (idxRing / N_HALF) : (1.0 - (idxRing - N_HALF) / N_HALF);
    const ax = THREE.MathUtils.lerp(0.0138, 0.0406, u);
    const rim = evalEyeRimContour(ax, 0.0);
    const xOpen = side * ax;
    const yOpen = isUpper ? rim.yUpper : rim.yLower;
    const yClosed = isUpper ? (rim.yLower - 0.00035) : rim.yLower;
    const yMid = isUpper
      ? (THREE.MathUtils.lerp(yOpen, yClosed, 0.5434) - 0.00075 * Math.pow(Math.sin(Math.PI * u), 0.85))
      : yOpen;

    const zFaceOpen = sampleFrontHeadSurfaceZ(headVerts, xOpen, yOpen);
    const zEyeOpen = evalEyeballSurfaceZ(ax, yOpen, 0.0);
    const zFaceMid = sampleFrontHeadSurfaceZ(headVerts, xOpen, yMid);
    const zEyeMid = evalEyeballSurfaceZ(ax, yMid, 0.0);
    const zFaceClosed = sampleFrontHeadSurfaceZ(headVerts, xOpen, yClosed);
    const zEyeClosed = evalEyeballSurfaceZ(ax, yClosed, 0.0);

    const dxC = eyeCx - xOpen;
    const dyC = eyeCy - yOpen;
    const dC = Math.hypot(dxC, dyC) || 1.0;
    const nxIn = dxC / dC;
    const nyIn = dyC / dC;

    const isCorner = (u < 0.08 || u > 0.92);
    const innerSealDepth = isCorner ? 0.0028 : 0.0024;
    const cornerBlend = Math.min(hermite01(u / 0.08), hermite01((1.0 - u) / 0.08));
    const innerCornerTint = 1.0 - hermite01(u / 0.18);
    const upperColW = isUpper ? (0.5 + 0.5 * cornerBlend) : (0.5 - 0.5 * cornerBlend);

    const xFlange = xOpen - nxIn * 0.0014;
    const yFlange = yOpen - nyIn * 0.0014;
    const zFaceFlange = sampleFrontHeadSurfaceZ(headVerts, xFlange, yFlange);

    const yFlangeM = yMid - nyIn * 0.0014;
    const zFaceFlangeM = sampleFrontHeadSurfaceZ(headVerts, xFlange, yFlangeM);

    const yFlangeC = yClosed - nyIn * 0.0014;
    const zFaceFlangeC = sampleFrontHeadSurfaceZ(headVerts, xFlange, yFlangeC);

    for (let iv = 0; iv < N_DEPTH; iv++) {
      const vIdx = (i * N_DEPTH + iv) * 3;
      let vx, vy, vz;
      let vxM, vyM, vzM;
      let vxC, vyC, vzC;
      let colT;

      if (iv === 0) {
        // ปีกกันรั่วขอบนอก 1.4 มม. ซ่อนแนบหลังผิวหน้า headMesh พอดี -0.16 มม. ใน World Space
        vx = xFlange;
        vy = yFlange;
        vz = zFaceFlange + zComp - 0.00016;
        vxM = xFlange;
        vyM = isUpper ? yFlangeM : yFlange;
        vzM = (isUpper ? zFaceFlangeM : zFaceFlange) + zComp - 0.00016;
        vxC = xFlange;
        vyC = isUpper ? yFlangeC : yFlange;
        vzC = (isUpper ? zFaceFlangeC : zFaceFlange) + zComp - 0.00018;
        colT = 0.0;
      } else if (iv === 1) {
        // ขอบรอยตัดรูตาชิด headMesh -0.08 มม. ใน World Space ไร้ช่องกลวงบน-ล่าง
        vx = xOpen;
        vy = yOpen;
        vz = zFaceOpen + zComp - 0.00008;
        vxM = xOpen;
        vyM = isUpper ? yMid : yOpen;
        vzM = (isUpper ? zFaceMid : zFaceOpen) + zComp - 0.00010;
        vxC = xOpen;
        vyC = isUpper ? yClosed : yOpen;
        vzC = (isUpper ? zFaceClosed : zFaceOpen) + zComp - 0.00022;
        colT = 0.15;
      } else if (iv <= 4) {
        // ช่วงความหนาขอบเปลือกตา (waterline) โค้งมนเข้าหาลูกตา ลดการห้อยของขอบบน
        const tInner = (iv - 1) / 3.0;
        const inward = (isUpper ? 0.00008 : 0.00018) * Math.sin(tInner * Math.PI);
        vx = xOpen + nxIn * inward;
        vy = yOpen + nyIn * inward;
        vz = THREE.MathUtils.lerp(zFaceOpen + zComp - 0.00008, zEyeOpen + zComp - 0.00035, tInner);

        vxM = xOpen + nxIn * inward * 0.75;
        vyM = isUpper ? (yMid + nyIn * inward * 0.75) : vy;
        vzM = isUpper
          ? Math.min(THREE.MathUtils.lerp(zFaceMid + zComp - 0.00010, zEyeMid + zComp - 0.00035, tInner), zFaceMid + zComp - 0.00010)
          : vz;

        vxC = xOpen + nxIn * inward * 0.5;
        vyC = isUpper ? (yClosed + nyIn * inward * 0.5) : vy;
        const zCBase = isUpper
          ? THREE.MathUtils.lerp(zFaceClosed + zComp - 0.00014, zEyeClosed + zComp - 0.00035, tInner)
          : THREE.MathUtils.lerp(zFaceOpen + zComp - 0.00014, zEyeOpen + zComp - 0.00035, tInner);
        vzC = Math.min(zCBase, (isUpper ? zFaceClosed : zFaceOpen) + zComp - 0.00014);
        colT = THREE.MathUtils.lerp(0.25, 0.90, tInner);
      } else {
        // iv === 5: ขอบในสุดฝังลึกหลังผิวลูกตาจริงปิดช่องกลวง 100%
        vx = xOpen;
        vy = yOpen;
        vz = zEyeOpen + zComp - innerSealDepth;

        vxM = xOpen;
        vyM = isUpper ? yMid : yOpen;
        vzM = isUpper ? Math.min(zEyeMid + zComp - innerSealDepth, zFaceMid + zComp - 0.00010) : vz;

        vxC = xOpen;
        vyC = isUpper ? yClosed : yOpen;
        vzC = Math.min((isUpper ? zEyeClosed : zEyeOpen) + zComp - innerSealDepth, (isUpper ? zFaceClosed : zFaceOpen) + zComp - 0.00014);
        colT = 1.0;
      }

      basePos[vIdx] = vx;
      basePos[vIdx + 1] = vy;
      basePos[vIdx + 2] = vz;

      // จุดควบคุม Quadratic Bezier: ctrl = 2 * mid - 0.5 * (base + blink)
      ctrlPos[vIdx] = isUpper ? (2.0 * vxM - 0.5 * (vx + vxC)) : vx;
      ctrlPos[vIdx + 1] = isUpper ? (2.0 * vyM - 0.5 * (vy + vyC)) : vy;
      ctrlPos[vIdx + 2] = isUpper ? (2.0 * vzM - 0.5 * (vz + vzC)) : vz;

      blinkPos[vIdx] = vxC;
      blinkPos[vIdx + 1] = vyC;
      blinkPos[vIdx + 2] = vzC;

      cTmpA.copy(cUp0).lerp(cUp1, colT);
      cTmpB.copy(cLo0).lerp(cLo1, colT);
      cTmpB.lerp(cTmpA, upperColW);
      if (innerCornerTint > 0.001) cTmpB.lerp(cInnerPink, innerCornerTint * 0.72);
      colors[vIdx] = cTmpB.r;
      colors[vIdx + 1] = cTmpB.g;
      colors[vIdx + 2] = cTmpB.b;
    }
  }

  for (let i = 0; i < N_RING; i++) {
    for (let iv = 0; iv < N_DEPTH - 1; iv++) {
      const a = i * N_DEPTH + iv;
      const b = (i + 1) * N_DEPTH + iv;
      const c = (i + 1) * N_DEPTH + (iv + 1);
      const d = i * N_DEPTH + (iv + 1);
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(ctrlPos, 3),
    new THREE.BufferAttribute(blinkPos, 3)
  ];

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.0,
    emissive: new THREE.Color(0x623f35),
    emissiveIntensity: 0.28,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.updateMorphTargets();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.name = side < 0 ? 'NormalEyelidWallL' : 'NormalEyelidWallR';
  return mesh;
}

let _sharedNormalLashTex = null;
function getNormalNaturalLashTexture() {
  if (_sharedNormalLashTex) return _sharedNormalLashTex;
  if (typeof document === 'undefined') return null;
  const w = 512, h = 128;
  const cvs = document.createElement('canvas');
  cvs.width = w; cvs.height = h;
  const ctx = cvs.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // ขนตาบนผู้หญิงธรรมชาติ ~175 เส้น โคนเข้มเรียงตัวละมุน ปลายเรียวโปร่งโค้งงอนสวยทุกมุมมอง
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  ctx.lineCap = 'round';
  const lashCount = 175;
  for (let i = 0; i < lashCount; i++) {
    const uBase = (i + 0.5) / lashCount;
    const u = clamp(uBase + (rand() - 0.5) * (0.60 / lashCount), 0.015, 0.985);
    const x0 = u * w;
    const y0 = h - 1;
    const innerShort = u < 0.22 ? (0.34 + 0.66 * (u / 0.22)) : 1.0;
    const outerSweep = u > 0.58 ? (1.0 + 0.14 * Math.sin(((u - 0.58) / 0.42) * Math.PI)) : 1.0;
    const outerSoft = u > 0.88 ? (1.0 - 0.26 * ((u - 0.88) / 0.12)) : 1.0;
    const archLen = (0.56 + 0.40 * Math.sin(u * Math.PI)) * innerShort * outerSweep * outerSoft;
    const lenPx = clamp(archLen * (0.84 + rand() * 0.22) * (h - 8), 22, h - 6);
    const tilt = ((u - 0.34) * 24.0) + (rand() - 0.5) * 7.0;
    const x1 = x0 + tilt;
    const y1 = y0 - lenPx;
    const cx = x0 + tilt * 0.42;
    const cy = y0 - lenPx * 0.56;

    const rootAlpha = clamp((0.80 + rand() * 0.18) * (0.62 + 0.38 * innerShort) * (0.78 + 0.22 * outerSoft), 0.34, 0.96);
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    grad.addColorStop(0.00, `rgba(24, 16, 13, ${rootAlpha.toFixed(3)})`);
    grad.addColorStop(0.50, `rgba(28, 19, 15, ${(rootAlpha * 0.72).toFixed(3)})`);
    grad.addColorStop(0.84, `rgba(34, 23, 18, ${(rootAlpha * 0.28).toFixed(3)})`);
    grad.addColorStop(1.00, 'rgba(34, 23, 18, 0.00)');

    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.35 + rand() * 0.85;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedNormalLashTex = tex;
  return tex;
}

// ขนตาบน 3 มิติผู้หญิงธรรมชาติ (ยาว 2.4..4.3 มม. โค้งงอน J/C-curl ชัดเจน) + Quadratic Bezier 2-Morph ซิงก์การกะพริบตา
export function createNormalNaturalLashMesh(side) {
  const headVerts = buildHeadSubdivisionData().vertices;
  const uSegs = 40, vSegs = 4, stride = vSegs + 1;
  const vCount = (uSegs + 1) * stride;
  const basePos = new Float32Array(vCount * 3);
  const ctrlPos = new Float32Array(vCount * 3);
  const blinkPos = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = [];
  const zComp = HEAD_ANCHOR_Z_COMP_NORM;

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const ax = THREE.MathUtils.lerp(0.0148, 0.0405, u);
    const rim = evalEyeRimContour(ax, 0.0);
    const xRoot = side * ax;
    const yRootOpen = rim.yUpper + 0.00018;
    const yRootClosed = rim.yLower - 0.00015;
    const yRootMid = THREE.MathUtils.lerp(yRootOpen, yRootClosed, 0.5434) - 0.00075 * Math.pow(Math.sin(Math.PI * rim.u), 0.85);

    const zFaceOpen = sampleFrontHeadSurfaceZ(headVerts, xRoot, yRootOpen);
    const zFaceMid = sampleFrontHeadSurfaceZ(headVerts, xRoot, yRootMid);
    const zFaceClosed = sampleFrontHeadSurfaceZ(headVerts, xRoot, yRootClosed);

    const lashLen = (0.0028 + 0.0022 * Math.pow(Math.sin(u * Math.PI), 0.70))
      * (0.56 + 0.44 * smoothstep01(u / 0.28));

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs; // 0 = โคนฝังชิดขอบตาบน, 1 = ปลายขนตา
      const idx = iu * stride + iv;
      const i3 = idx * 3;
      const i2 = idx * 2;

      const vx = xRoot + side * lashLen * 0.24 * (u - 0.30) * v;
      const vy = yRootOpen + lashLen * (0.24 * v + 0.48 * v * v);
      const vz = zFaceOpen + zComp - 0.00004 + lashLen * (0.74 * v - 0.16 * v * v);

      const vxC = xRoot + side * lashLen * 0.18 * (u - 0.30) * v;
      const vyC = yRootClosed - lashLen * (0.28 * v + 0.16 * v * v);
      const vzC = zFaceClosed + zComp - 0.00004 + lashLen * (0.80 * v - 0.10 * v * v);

      const vxM = 0.5 * (vx + vxC);
      const vyM = yRootMid + lashLen * 0.04 * Math.pow(v, 1.22);
      const vzM = zFaceMid + zComp - 0.00004 + lashLen * (0.77 * v - 0.13 * v * v);

      basePos[i3] = vx;
      basePos[i3 + 1] = vy;
      basePos[i3 + 2] = vz;

      ctrlPos[i3] = 2.0 * vxM - 0.5 * (vx + vxC);
      ctrlPos[i3 + 1] = 2.0 * vyM - 0.5 * (vy + vyC);
      ctrlPos[i3 + 2] = 2.0 * vzM - 0.5 * (vz + vzC);

      blinkPos[i3] = vxC;
      blinkPos[i3 + 1] = vyC;
      blinkPos[i3 + 2] = vzC;

      uvs[i2] = u;
      uvs[i2 + 1] = v;
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv, b = a + 1, c = a + stride, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(basePos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(ctrlPos, 3),
    new THREE.BufferAttribute(blinkPos, 3)
  ];

  const mat = new THREE.MeshStandardMaterial({
    map: getNormalNaturalLashTexture(),
    transparent: true,
    alphaTest: 0.08,
    depthWrite: false,
    roughness: 0.62,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.updateMorphTargets();
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4;
  mesh.name = side < 0 ? 'NormalNaturalLashL' : 'NormalNaturalLashR';
  return mesh;
}

// ขนตาล่าง 3 มิติบางละมุนธรรมชาติ (1.0..1.65 มม.) เติมเต็มชุดตาผู้หญิงให้สมจริงโดยไม่หนักตา
export function createNormalLowerLashMesh(side) {
  const headVerts = buildHeadSubdivisionData().vertices;
  const uSegs = 28, vSegs = 2, stride = vSegs + 1;
  const vCount = (uSegs + 1) * stride;
  const pos = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = [];
  const zComp = HEAD_ANCHOR_Z_COMP_NORM;

  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const ax = THREE.MathUtils.lerp(0.0182, 0.0398, u);
    const rim = evalEyeRimContour(ax, 0.0);
    const xRoot = side * ax;
    const yRoot = rim.yLower - 0.00022;
    const zFace = sampleFrontHeadSurfaceZ(headVerts, xRoot, yRoot);
    const lashLen = (0.00095 + 0.00060 * Math.pow(Math.sin(u * Math.PI), 0.78))
      * (0.55 + 0.45 * smoothstep01(u / 0.35));

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      const idx = iu * stride + iv;
      const i3 = idx * 3;
      const i2 = idx * 2;
      pos[i3] = xRoot + side * lashLen * 0.22 * (u - 0.25) * v;
      pos[i3 + 1] = yRoot - lashLen * (0.42 * v + 0.20 * v * v);
      pos[i3 + 2] = zFace + zComp - 0.00004 + lashLen * 0.72 * v;
      uvs[i2] = u;
      uvs[i2 + 1] = v;
    }
  }

  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv, b = a + 1, c = a + stride, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    map: getNormalNaturalLashTexture(),
    transparent: true,
    opacity: 0.50,
    alphaTest: 0.12,
    depthWrite: false,
    roughness: 0.68,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4;
  mesh.name = side < 0 ? 'NormalLowerLashL' : 'NormalLowerLashR';
  return mesh;
}

export function createMorphingEyebrowGroup(side, browMat) {
  const headVerts = buildHeadSubdivisionData().vertices;
  const group = new THREE.Group();
  const pivotX = side * HEAD_LANDMARKS.eyeX;
  const pivotY = HEAD_LANDMARKS.browY;
  const pivotZ = sampleFrontHeadSurfaceZ(headVerts, pivotX, pivotY);
  group.position.set(pivotX, pivotY, pivotZ + HEAD_ANCHOR_Z_COMP_NORM);

  const browTex = getNaturalBrowTexture();
  if (browMat && browTex) {
    browMat.map = browTex;
    browMat.transparent = true;
    browMat.depthWrite = false;
    browMat.alphaTest = 0.02;
    browMat.roughness = 0.88;
    browMat.metalness = 0.0;
    browMat.side = THREE.DoubleSide;
    browMat.needsUpdate = true;
  }

  const uSegs = 28, vSegs = 6, stride = vSegs + 1;
  const pos = [], uvs = [], indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const ax = THREE.MathUtils.lerp(0.0095, 0.0495, u);
    const xW = side * ax;
    const yMid = evalBrowCenterY(ax, 0.0);
    const headTaper = 0.86 + 0.14 * smoothstep01(u / 0.22);
    const tailTaper = u < 0.62 ? 1.0 : Math.max(0.22, Math.pow(1.0 - (u - 0.62) / 0.38, 1.15));
    const halfH = 0.0049 * headTaper * tailTaper;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs; // 0 = ล่าง, 1 = บน
      const yW = yMid + (v * 2.0 - 1.0) * halfH;
      const zSurf = sampleFrontHeadSurfaceZ(headVerts, xW, yW);
      const archLift = 0.00048 + 0.00018 * Math.sin(v * Math.PI);
      pos.push(xW - pivotX, yW - pivotY, (zSurf + archLift) - pivotZ);
      uvs.push(u, v);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv, b = a + 1, c = a + stride, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [new THREE.BufferAttribute(new Float32Array(pos.length), 3)];

  const mesh = new THREE.Mesh(geo, browMat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 3;
  group.add(mesh);
  group.userData = { browMesh: mesh, restY: pivotY, restZ: pivotZ + HEAD_ANCHOR_Z_COMP_NORM };
  return group;
}
