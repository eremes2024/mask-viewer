import * as THREE from 'three';

// ======================================================
// Persistent Compliant Push System (Limbs & Head)
// ======================================================
// When the user drags a limb (arm/hand/leg) into another movable limb or the head,
// the contacted body part yields naturally along the contact normal within its
// anatomical ROM and PERSISTS in its new position (like posing a real human/figure).
//
// Rules enforced:
// - Torso & Pelvis remain Solid Core (never pushed away, so hands rest flush on hips/waist).
// - Thigh-to-thigh allows tight 0-1 mm pressing first; pushing deeper gently nudges the opposite leg.
// - All pushed angles pass through setUserPoseValue() so ANATOMICAL_JOINT_LIMITS are never violated.

const _vP = new THREE.Vector3();
const _vP2 = new THREE.Vector3();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vAB = new THREE.Vector3();
const _vAP = new THREE.Vector3();
const _vClosest = new THREE.Vector3();
const _vPush = new THREE.Vector3();
const _vLocalPush = new THREE.Vector3();
const _qRootInv = new THREE.Quaternion();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function closestPointOnSegment(p, a, b, out) {
  _vAB.subVectors(b, a);
  const lenSq = _vAB.lengthSq();
  if (lenSq > 1e-8) {
    _vAP.subVectors(p, a);
    const t = clamp(_vAP.dot(_vAB) / lenSq, 0, 1);
    out.copy(a).addScaledVector(_vAB, t);
  } else {
    out.copy(a);
  }
  return out;
}

export function createCompliantPushSystem({
  bones,
  getAlignedBoneWorldPos,
  restLandmarks,
  totalHeight
}) {
  const H = totalHeight || 1.65;
  const lm = restLandmarks || {};

  const armR = clamp(lm.armRadius || H * 0.0155, 0.020, 0.029);
  const handR = clamp(H * 0.0105, 0.015, 0.021);
  const thighR = clamp((lm.thighRadius || H * 0.041) * 0.90, 0.032, 0.049);
  const calfR = clamp((lm.calfRadius || H * 0.029) * 0.90, 0.024, 0.037);
  const headR = clamp(Math.max(lm.headRadiusX || H * 0.055, lm.headRadiusZ || H * 0.057), 0.075, 0.118);

  // Store head center in cf_J_Head local space
  const headLocalCenter = bones.head
    ? bones.head.worldToLocal(new THREE.Vector3(0, lm.headCenterY || H * 0.915, Number.isFinite(lm.headCenterZ) ? lm.headCenterZ : 0))
    : new THREE.Vector3(0, 0.08, 0);

  function getHandProbes(side, armCalib) {
    const handB = side === 'L' ? bones.handL : bones.handR;
    const lowB = side === 'L' ? bones.lowerArmL : bones.lowerArmR;
    if (!handB || !lowB) return [];
    const pLow = getAlignedBoneWorldPos(lowB, new THREE.Vector3());
    const pWrist = getAlignedBoneWorldPos(handB, new THREE.Vector3());
    const pPalm = armCalib?.palmLocalAnchor
      ? armCalib.palmLocalAnchor.clone().applyMatrix4(handB.matrixWorld)
      : pWrist.clone();
    const pTip = pPalm.clone().sub(pWrist);
    if (pTip.lengthSq() > 1e-6) pTip.normalize().multiplyScalar(0.042).add(pPalm);
    else pTip.copy(pPalm);
    const pMid = pLow.clone().lerp(pWrist, 0.52);
    return [
      { pt: pTip, r: handR * 0.85 },
      { pt: pPalm, r: handR },
      { pt: pMid, r: armR * 0.92 }
    ];
  }

  /**
   * Apply persistent compliant push from the currently dragged limb to contacted movable
   * body parts (opposite arm, head, or opposite leg). Returns number of pushed targets.
   */
  function applyCompliantPush({
    activeHandleId,
    userPose,
    setUserPoseValue,
    modelRoot,
    armCalibL,
    armCalibR
  }) {
    if (!activeHandleId || !userPose || !setUserPoseValue || !modelRoot) return 0;

    modelRoot.updateMatrixWorld(true);
    modelRoot.getWorldQuaternion(_qRootInv).invert();

    let pushed = 0;

    const isArmLPusher = activeHandleId === 'handL' || activeHandleId === 'elbowL' || activeHandleId === 'upperArmL';
    const isArmRPusher = activeHandleId === 'handR' || activeHandleId === 'elbowR' || activeHandleId === 'upperArmR';
    const isLegLPusher = activeHandleId === 'kneeL' || activeHandleId === 'footL' || activeHandleId === 'thighL';
    const isLegRPusher = activeHandleId === 'kneeR' || activeHandleId === 'footR' || activeHandleId === 'thighR';

    // 1. Arm-pushes-Opposite-Arm & Arm-pushes-Head
    if (isArmLPusher || isArmRPusher) {
      const pushSide = isArmLPusher ? 'L' : 'R';
      const recvSide = isArmLPusher ? 'R' : 'L';
      const recvSign = recvSide === 'L' ? 1 : -1;
      const probes = getHandProbes(pushSide, pushSide === 'L' ? armCalibL : armCalibR);

      // 1A. Push Opposite Arm
      const rUp = recvSide === 'L' ? bones.upperArmL : bones.upperArmR;
      const rLow = recvSide === 'L' ? bones.lowerArmL : bones.lowerArmR;
      const rHand = recvSide === 'L' ? bones.handL : bones.handR;
      if (rUp && rLow && rHand) {
        const segs = [
          { a: getAlignedBoneWorldPos(rUp, new THREE.Vector3()), b: getAlignedBoneWorldPos(rLow, new THREE.Vector3()), r: armR },
          { a: getAlignedBoneWorldPos(rLow, new THREE.Vector3()), b: getAlignedBoneWorldPos(rHand, new THREE.Vector3()), r: armR * 0.90 }
        ];
        let bestPen = 0;
        _vPush.set(0, 0, 0);
        for (const pr of probes) {
          for (const seg of segs) {
            closestPointOnSegment(pr.pt, seg.a, seg.b, _vClosest);
            const diff = _vClosest.clone().sub(pr.pt); // points FROM pusher TO receiver
            const dist = diff.length();
            const minD = pr.r + seg.r + 0.001;
            if (dist < minD) {
              const pen = minD - dist;
              if (pen > bestPen) {
                bestPen = pen;
                if (dist > 1e-5) _vPush.copy(diff).divideScalar(dist);
                else _vPush.set(recvSign, 0.2, 0.4).normalize();
              }
            }
          }
        }
        if (bestPen > 0.0006) {
          _vLocalPush.copy(_vPush).applyQuaternion(_qRootInv);
          const gainDeg = clamp(bestPen * 420.0, 0.8, 16.0);
          // Push receiver outward (negative armDrop lifts/abducts), forward/back, and slightly flex/extend elbow
          const dDrop = (-_vLocalPush.y * 0.70 - _vLocalPush.x * recvSign * 0.65) * gainDeg;
          const dFwd = (_vLocalPush.z * 0.95 - _vLocalPush.x * recvSign * 0.25) * gainDeg;
          setUserPoseValue(`armDrop${recvSide}`, (userPose[`armDrop${recvSide}`] || 0) + dDrop);
          setUserPoseValue(`armFwd${recvSide}`, (userPose[`armFwd${recvSide}`] || 0) + dFwd);
          pushed++;
        }
      }

      // 1B. Push Head (hand nudges head -> head turns/tilts naturally & persists)
      if (bones.head) {
        const headW = headLocalCenter.clone().applyMatrix4(bones.head.matrixWorld);
        let bestPen = 0;
        _vPush.set(0, 0, 0);
        for (const pr of probes) {
          const diff = headW.clone().sub(pr.pt); // FROM pusher TO head center
          const dist = diff.length();
          const minD = pr.r + headR + 0.001;
          if (dist < minD) {
            const pen = minD - dist;
            if (pen > bestPen) {
              bestPen = pen;
              if (dist > 1e-5) _vPush.copy(diff).divideScalar(dist);
              else _vPush.set(- (pushSide === 'L' ? 1 : -1), 0.2, -0.3).normalize();
            }
          }
        }
        if (bestPen > 0.0008) {
          _vLocalPush.copy(_vPush).applyQuaternion(_qRootInv);
          const gainDeg = clamp(bestPen * 360.0, 0.6, 12.0);
          const dYaw = _vLocalPush.x * gainDeg * 0.85;
          const dPitch = (-_vLocalPush.y * 0.55 - _vLocalPush.z * 0.55) * gainDeg;
          const dRoll = -_vLocalPush.x * gainDeg * 0.40;
          setUserPoseValue('headYaw', (userPose.headYaw || 0) + dYaw * 0.72);
          setUserPoseValue('headPitch', (userPose.headPitch || 0) + dPitch * 0.72);
          setUserPoseValue('headRoll', (userPose.headRoll || 0) + dRoll * 0.72);
          setUserPoseValue('neckYaw', (userPose.neckYaw || 0) + dYaw * 0.28);
          setUserPoseValue('neckPitch', (userPose.neckPitch || 0) + dPitch * 0.28);
          pushed++;
        }
      }
    }

    // 2. Leg-pushes-Opposite-Leg (allows tight 0-1 mm thigh press first, then smoothly nudges opposite thigh aside)
    if (isLegLPusher || isLegRPusher) {
      const pushSide = isLegLPusher ? 'L' : 'R';
      const recvSide = isLegLPusher ? 'R' : 'L';
      const recvSign = recvSide === 'L' ? 1 : -1;

      const pUpB = pushSide === 'L' ? bones.upperLegL : bones.upperLegR;
      const pLowB = pushSide === 'L' ? bones.lowerLegL : bones.lowerLegR;
      const pFootB = pushSide === 'L' ? bones.footL : bones.footR;
      const rUpB = recvSide === 'L' ? bones.upperLegL : bones.upperLegR;
      const rLowB = recvSide === 'L' ? bones.lowerLegL : bones.lowerLegR;
      const rFootB = recvSide === 'L' ? bones.footL : bones.footR;

      if (pUpB && pLowB && rUpB && rLowB) {
        const pUp = getAlignedBoneWorldPos(pUpB, new THREE.Vector3());
        const pLow = getAlignedBoneWorldPos(pLowB, new THREE.Vector3());
        const pFoot = pFootB ? getAlignedBoneWorldPos(pFootB, new THREE.Vector3()) : pLow.clone();

        const rUp = getAlignedBoneWorldPos(rUpB, new THREE.Vector3());
        const rLow = getAlignedBoneWorldPos(rLowB, new THREE.Vector3());
        const rFoot = rFootB ? getAlignedBoneWorldPos(rFootB, new THREE.Vector3()) : rLow.clone();

        const legProbes = [
          { pt: pUp.clone().lerp(pLow, 0.50), r: thighR * 0.96 },
          { pt: pUp.clone().lerp(pLow, 0.78), r: thighR * 0.90 },
          { pt: pLow, r: calfR * 1.05 },
          { pt: pFoot, r: calfR * 0.92 }
        ];
        const recvSegs = [
          { a: rUp, b: rLow, r: thighR },
          { a: rLow, b: rFoot, r: calfR }
        ];

        let bestPen = 0;
        _vPush.set(0, 0, 0);
        for (const pr of legProbes) {
          for (const seg of recvSegs) {
            closestPointOnSegment(pr.pt, seg.a, seg.b, _vClosest);
            const diff = _vClosest.clone().sub(pr.pt); // FROM pusher leg TO receiver leg
            const dist = diff.length();
            const minD = pr.r + seg.r; // 0 mm margin -> allows 0-1 mm flush thigh press!
            if (dist < minD) {
              const pen = minD - dist;
              if (pen > bestPen) {
                bestPen = pen;
                if (dist > 1e-5) _vPush.copy(diff).divideScalar(dist);
                else _vPush.set(recvSign, 0, 0.1).normalize();
              }
            }
          }
        }

        // Only push opposite leg once pressed past 1.0 mm flush contact
        if (bestPen > 0.001) {
          _vLocalPush.copy(_vPush).applyQuaternion(_qRootInv);
          const excess = bestPen - 0.001;
          const gainDeg = clamp(excess * 380.0, 0.5, 14.0);
          // Positive legRoll abducts leg outward
          const dRoll = (_vLocalPush.x * recvSign) * gainDeg * 1.15;
          const dPitch = _vLocalPush.z * gainDeg * 0.45;
          setUserPoseValue(`legRoll${recvSide}`, (userPose[`legRoll${recvSide}`] || 0) + Math.max(0, dRoll));
          if (Math.abs(dPitch) > 0.15) {
            setUserPoseValue(`legPitch${recvSide}`, (userPose[`legPitch${recvSide}`] || 0) + dPitch);
          }
          pushed++;
        }
      }
    }

    return pushed;
  }

  return { applyCompliantPush };
}
