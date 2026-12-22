import * as THREE from 'three';

// ======================================================
// Anatomical S-Curve Joint SkinWeight Sharpening (Knee, Ankle, Wrist)
// ======================================================
// HS2 / HoneySelect2 GLBs export wide 10-12 cm linear blend zones across knees, ankles,
// and wrists, causing garden-hose kinking ("ท่อน้ำหัก") and dorsal wrist pinching during
// deep bends (kneeling, crouching, hands-on-hips, high kicks).
//
// This module mirrors the proven [LOCKED: ELBOW_STANDARD] S-curve hinge sharpening
// methodology for Knees, Ankles, and Wrists — applied 1:1 across o_body_cf.001 AND
// all SkinnedMesh clothing/stockings/gloves/shoes so garments deform in lockstep with skin.
// All vertex skinWeights remain strictly normalized (sum === 1.0).

const _vTmp = new THREE.Vector3();
const _vRel = new THREE.Vector3();
const _vAxisLat = new THREE.Vector3();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Sharpen a single hinge joint pair (proximal <-> distal, with optional corrective bone group)
 * along the true anatomical bone axis in bind/rest space.
 */
function sharpenHingeZoneOnMesh(mesh, {
  pivotBind,
  axisBind,
  radiusM,
  halfBandM,
  maxSM,
  maxRM,
  bindUnitsPerMeter,
  boneClass,
  cProx,
  cDist,
  cCorr,
  domProx,
  domDist,
  corrKeepMax = 0.22
}) {
  const geom = mesh.geometry;
  const posAttr = geom?.attributes?.position;
  const sIdx = geom?.attributes?.skinIndex;
  const sWgt = geom?.attributes?.skinWeight;
  if (!posAttr || !sIdx || !sWgt || domProx < 0 || domDist < 0) return 0;

  const invU = 1.0 / Math.max(bindUnitsPerMeter, 1e-5);
  // Build any orthonormal vector perpendicular to axisBind for radial distance check
  const ref = Math.abs(axisBind.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  _vAxisLat.crossVectors(axisBind, ref).normalize();
  const axisBinorm = new THREE.Vector3().crossVectors(axisBind, _vAxisLat).normalize();

  let modified = 0;
  for (let i = 0; i < posAttr.count; i++) {
    _vTmp.fromBufferAttribute(posAttr, i);
    _vRel.subVectors(_vTmp, pivotBind).multiplyScalar(invU);
    const s = _vRel.dot(axisBind); // negative = proximal, positive = distal
    if (Math.abs(s) > maxSM) continue;
    const r = Math.hypot(_vRel.dot(_vAxisLat), _vRel.dot(axisBinorm));
    if (r > maxRM) continue;

    const idx = [sIdx.getX(i), sIdx.getY(i), sIdx.getZ(i), sIdx.getW(i)];
    const wgt = [sWgt.getX(i), sWgt.getY(i), sWgt.getZ(i), sWgt.getW(i)];

    let wProx = 0;
    let wDist = 0;
    let wCorr = 0;
    for (let k = 0; k < 4; k++) {
      const w = wgt[k];
      if (w <= 0) continue;
      const cls = boneClass[idx[k]];
      if (cls === cProx) wProx += w;
      else if (cls === cDist) wDist += w;
      else if (cCorr !== 0 && cls === cCorr) wCorr += w;
    }

    const wJoint = wProx + wDist + wCorr;
    // Only sharpen vertices that actually blend across the hinge (avoid touching rigid shafts)
    if (wJoint < 0.25) continue;
    if ((wProx < 0.02 || wDist < 0.02) && wCorr < 0.02) continue;

    // Crisp S-curve transition centered at s = 0 (hinge plane)
    const tDist = smoothstep(-halfBandM, halfBandM, s);
    // Keep corrective bone contribution bell-shaped right at the hinge center (zero away from hinge)
    const corrBell = Math.exp(-Math.pow(s / Math.max(halfBandM * 0.72, 1e-4), 2));
    const wCorrNew = cCorr !== 0 ? Math.min(wCorr, wJoint * corrKeepMax * corrBell) : 0;
    const wRem = Math.max(0, wJoint - wCorrNew);
    const wDistNew = wRem * tDist;
    const wProxNew = wRem * (1.0 - tDist);

    const assignGroup = (targetCls, newSum, fallbackBoneIdx) => {
      let curSum = 0;
      let firstSlot = -1;
      for (let k = 0; k < 4; k++) {
        if (boneClass[idx[k]] === targetCls && wgt[k] > 0) {
          curSum += wgt[k];
          if (firstSlot < 0) firstSlot = k;
        }
      }
      if (curSum > 1e-6) {
        const scale = newSum / curSum;
        for (let k = 0; k < 4; k++) {
          if (boneClass[idx[k]] === targetCls && wgt[k] > 0) {
            wgt[k] *= scale;
          }
        }
      } else if (newSum > 1e-4 && fallbackBoneIdx >= 0) {
        // Place into smallest slot
        let minK = 0;
        for (let k = 1; k < 4; k++) {
          if (wgt[k] < wgt[minK]) minK = k;
        }
        idx[minK] = fallbackBoneIdx;
        wgt[minK] = newSum;
      }
    };

    if (cCorr !== 0) assignGroup(cCorr, wCorrNew, -1);
    assignGroup(cProx, wProxNew, domProx);
    assignGroup(cDist, wDistNew, domDist);

    const total = wgt[0] + wgt[1] + wgt[2] + wgt[3];
    if (total > 1e-6) {
      const invT = 1.0 / total;
      sIdx.setXYZW(i, idx[0], idx[1], idx[2], idx[3]);
      sWgt.setXYZW(i, wgt[0] * invT, wgt[1] * invT, wgt[2] * invT, wgt[3] * invT);
      modified++;
    }
  }

  return modified;
}

/**
 * Sharpen Knee, Ankle, and Wrist skinWeight blend bands across bodyMesh and all
 * non-head SkinnedMesh garments/stockings/shoes/gloves for a single GLB instance.
 */
export function sharpenBodyJointSkinWeights(modelRoot, {
  bones,
  bodyMesh,
  getAlignedBoneWorldPos,
  restLandmarks,
  totalHeight
}) {
  if (!modelRoot || !bones || !bodyMesh || !bodyMesh.isSkinnedMesh) return { knee: 0, ankle: 0, wrist: 0 };

  modelRoot.updateMatrixWorld(true);
  const H = totalHeight || 1.65;
  const lm = restLandmarks || {};

  // Compute bodyMesh bind-space conversion
  const invBodyWorld = bodyMesh.matrixWorld.clone().invert();
  const bindUnitsPerMeter = Math.max(1e-5, invBodyWorld.getMaxScaleOnAxis());

  const worldToBind = (wPos) => wPos.clone().applyMatrix4(invBodyWorld);
  const dirWorldToBind = (wFrom, wTo) => {
    const a = worldToBind(wFrom);
    const b = worldToBind(wTo);
    return b.sub(a).normalize();
  };

  // Build world-space anchors for L/R knees, ankles, and wrists
  const buildJointDef = (side, upperB, midB, lowerB, halfBandM, maxSM, maxRM) => {
    if (!upperB || !midB || !lowerB) return null;
    const pUp = getAlignedBoneWorldPos(upperB, new THREE.Vector3());
    const pMid = getAlignedBoneWorldPos(midB, new THREE.Vector3());
    const pLow = getAlignedBoneWorldPos(lowerB, new THREE.Vector3());
    if (pUp.distanceTo(pMid) < 0.02 || pMid.distanceTo(pLow) < 0.02) return null;
    // Joint longitudinal axis points from proximal toward distal
    const axisW = pLow.clone().sub(pUp).normalize();
    return {
      side,
      pivotWorld: pMid,
      axisWorld: axisW,
      halfBandM,
      maxSM,
      maxRM
    };
  };

  const kneeR = clamp(lm.calfRadius || H * 0.032, 0.026, 0.044);
  const ankleR = clamp(kneeR * 0.78, 0.020, 0.034);
  const wristR = clamp(lm.armRadius || H * 0.016, 0.018, 0.028);

  // Target crisp blend widths (matching [LOCKED: ELBOW_STANDARD] ~3.2cm quality):
  // - Knee:  halfBand ~2.0cm -> ~3.8-4.2cm hinge band (down from ~10.9cm!)
  // - Ankle: halfBand ~1.6cm -> ~3.0-3.4cm hinge band (down from ~11.5cm!)
  // - Wrist: halfBand ~1.3cm -> ~2.4-2.8cm hinge band (down from ~6.4-11.2cm!)
  const kneeDefs = [
    buildJointDef('L', bones.upperLegL, bones.lowerLegL, bones.footL, kneeR * 0.62, kneeR * 2.6, kneeR * 2.8),
    buildJointDef('R', bones.upperLegR, bones.lowerLegR, bones.footR, kneeR * 0.62, kneeR * 2.6, kneeR * 2.8)
  ].filter(Boolean);

  const buildAnkleDef = (side, kneeB, footB) => {
    if (!kneeB || !footB) return null;
    const pKnee = getAlignedBoneWorldPos(kneeB, new THREE.Vector3());
    const pFoot = getAlignedBoneWorldPos(footB, new THREE.Vector3());
    if (pKnee.distanceTo(pFoot) < 0.08) return null;
    const axisW = pFoot.clone().sub(pKnee).normalize();
    return {
      side,
      pivotWorld: pFoot,
      axisWorld: axisW,
      halfBandM: ankleR * 0.78,
      maxSM: ankleR * 3.8,
      maxRM: ankleR * 3.2
    };
  };

  const ankleDefs = [
    buildAnkleDef('L', bones.lowerLegL, bones.footL),
    buildAnkleDef('R', bones.lowerLegR, bones.footR)
  ].filter(Boolean);

  // For wrist, use forearm -> hand direction (proximal elbow -> distal hand)
  const buildWristDef = (side, elbowB, handB) => {
    if (!elbowB || !handB) return null;
    const pElb = getAlignedBoneWorldPos(elbowB, new THREE.Vector3());
    const pHnd = getAlignedBoneWorldPos(handB, new THREE.Vector3());
    if (pElb.distanceTo(pHnd) < 0.05) return null;
    const axisW = pHnd.clone().sub(pElb).normalize();
    return {
      side,
      pivotWorld: pHnd,
      axisWorld: axisW,
      halfBandM: wristR * 0.54,
      maxSM: wristR * 2.6,
      maxRM: wristR * 2.8
    };
  };

  const wristDefs = [
    buildWristDef('L', bones.lowerArmL, bones.handL),
    buildWristDef('R', bones.lowerArmR, bones.handR)
  ].filter(Boolean);

  const stats = { knee: 0, ankle: 0, wrist: 0 };

  modelRoot.traverse((mesh) => {
    if (!mesh.isSkinnedMesh || !mesh.skeleton) return;
    const n = (mesh.name || '').toLowerCase();
    if (/head|hair|eye|brow|lash|glass|tooth|tongue/i.test(n)) return;
    if (mesh.userData?.__bodyJointWeightsSharpened) return;

    const skelBones = mesh.skeleton.bones;
    const refBoneIdx = skelBones.findIndex((b) => b && /LegLow01|ArmLow01|Spine01|Hips/i.test(b.name || ''));
    const useRefIdx = refBoneIdx >= 0 ? refBoneIdx : 0;
    const refBone = skelBones[useRefIdx];
    const refInv = mesh.skeleton.boneInverses?.[useRefIdx];
    if (!refBone || !refInv) return;

    const restSkinToWorld = new THREE.Matrix4().multiplyMatrices(refBone.matrixWorld, refInv);
    const invMeshW = restSkinToWorld.clone().invert();
    const bindScale = Math.max(1e-5, new THREE.Vector3().setFromMatrixScale(restSkinToWorld).x);
    const meshBindUnitsPerM = 1.0 / bindScale;

    const toMeshBind = (wPos) => wPos.clone().applyMatrix4(invMeshW);
    const dirToMeshBind = (wPivot, wAxis) => {
      const a = toMeshBind(wPivot);
      const b = toMeshBind(wPivot.clone().addScaledVector(wAxis, 0.1));
      return b.sub(a).normalize();
    };

    // Classify skeleton bones for Knee, Ankle, Wrist
    const kneeCls = new Int8Array(skelBones.length);  // ±1=LegUp, ±2=LegLow, ±3=LegKnee
    const ankleCls = new Int8Array(skelBones.length); // ±1=LegLow, ±2=Foot/Toes
    const wristCls = new Int8Array(skelBones.length); // ±1=ArmLow, ±2=Hand/Fingers, ±3=Wrist_dam

    let domLegUpL = -1, domLegLowL = -1, domLegUpR = -1, domLegLowR = -1;
    let domFootL = -1, domFootR = -1;
    let domArmLowL = -1, domHandL = -1, domArmLowR = -1, domHandR = -1;

    for (let i = 0; i < skelBones.length; i++) {
      const bn = skelBones[i]?.name || '';
      const isL = /_L($|_)/i.test(bn);
      const isR = /_R($|_)/i.test(bn);
      if (!isL && !isR) continue;
      const sgn = isL ? 1 : -1;

      // Knee classes
      if (/LegKnee/i.test(bn)) {
        kneeCls[i] = 3 * sgn;
      } else if (/LegUp/i.test(bn)) {
        kneeCls[i] = 1 * sgn;
        if (/LegUp03_s|LegUp00/i.test(bn) || (isL ? domLegUpL < 0 : domLegUpR < 0)) {
          if (isL) domLegUpL = i; else domLegUpR = i;
        }
      } else if (/LegLow/i.test(bn)) {
        kneeCls[i] = 2 * sgn;
        ankleCls[i] = 1 * sgn;
        if (/LegLow01_s|LegLow01/i.test(bn) || (isL ? domLegLowL < 0 : domLegLowR < 0)) {
          if (isL) domLegLowL = i; else domLegLowR = i;
        }
      } else if (/Foot|Toes/i.test(bn)) {
        ankleCls[i] = 2 * sgn;
        if (/Foot01/i.test(bn) || (isL ? domFootL < 0 : domFootR < 0)) {
          if (isL) domFootL = i; else domFootR = i;
        }
      }

      // Wrist classes
      if (/Wrist_dam/i.test(bn)) {
        wristCls[i] = 3 * sgn;
      } else if (/ArmLow/i.test(bn)) {
        wristCls[i] = 1 * sgn;
        if (/ArmLow02|ArmLow01/i.test(bn) || (isL ? domArmLowL < 0 : domArmLowR < 0)) {
          if (isL) domArmLowL = i; else domArmLowR = i;
        }
      } else if (/Hand|Thumb|Index|Middle|Ring|Little|Pinky/i.test(bn)) {
        wristCls[i] = 2 * sgn;
        if (/cf_J_Hand_[LR]$/i.test(bn) || (isL ? domHandL < 0 : domHandR < 0)) {
          if (isL) domHandL = i; else domHandR = i;
        }
      }
    }

    let meshMod = 0;

    for (const kd of kneeDefs) {
      const sgn = kd.side === 'L' ? 1 : -1;
      const m = sharpenHingeZoneOnMesh(mesh, {
        pivotBind: toMeshBind(kd.pivotWorld),
        axisBind: dirToMeshBind(kd.pivotWorld, kd.axisWorld),
        radiusM: kneeR,
        halfBandM: kd.halfBandM,
        maxSM: kd.maxSM,
        maxRM: kd.maxRM,
        bindUnitsPerMeter: meshBindUnitsPerM,
        boneClass: kneeCls,
        cProx: 1 * sgn,
        cDist: 2 * sgn,
        cCorr: 3 * sgn,
        domProx: sgn > 0 ? domLegUpL : domLegUpR,
        domDist: sgn > 0 ? domLegLowL : domLegLowR,
        corrKeepMax: 0.24
      });
      stats.knee += m;
      meshMod += m;
    }

    for (const ad of ankleDefs) {
      const sgn = ad.side === 'L' ? 1 : -1;
      const m = sharpenHingeZoneOnMesh(mesh, {
        pivotBind: toMeshBind(ad.pivotWorld),
        axisBind: dirToMeshBind(ad.pivotWorld, ad.axisWorld),
        radiusM: ankleR,
        halfBandM: ad.halfBandM,
        maxSM: ad.maxSM,
        maxRM: ad.maxRM,
        bindUnitsPerMeter: meshBindUnitsPerM,
        boneClass: ankleCls,
        cProx: 1 * sgn,
        cDist: 2 * sgn,
        cCorr: 0,
        domProx: sgn > 0 ? domLegLowL : domLegLowR,
        domDist: sgn > 0 ? domFootL : domFootR
      });
      stats.ankle += m;
      meshMod += m;
    }

    for (const wd of wristDefs) {
      const sgn = wd.side === 'L' ? 1 : -1;
      const m = sharpenHingeZoneOnMesh(mesh, {
        pivotBind: toMeshBind(wd.pivotWorld),
        axisBind: dirToMeshBind(wd.pivotWorld, wd.axisWorld),
        radiusM: wristR,
        halfBandM: wd.halfBandM,
        maxSM: wd.maxSM,
        maxRM: wd.maxRM,
        bindUnitsPerMeter: meshBindUnitsPerM,
        boneClass: wristCls,
        cProx: 1 * sgn,
        cDist: 2 * sgn,
        cCorr: 3 * sgn,
        domProx: sgn > 0 ? domArmLowL : domArmLowR,
        domDist: sgn > 0 ? domHandL : domHandR,
        corrKeepMax: 0.28
      });
      stats.wrist += m;
      meshMod += m;
    }

    if (meshMod > 0) {
      mesh.geometry.attributes.skinIndex.needsUpdate = true;
      mesh.geometry.attributes.skinWeight.needsUpdate = true;
      mesh.userData = mesh.userData || {};
      mesh.userData.__bodyJointWeightsSharpened = true;
    }
  });

  return stats;
}
