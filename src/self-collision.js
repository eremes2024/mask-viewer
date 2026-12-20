import * as THREE from 'three';

// ======================================================
// Invisible Bone-Bound Capsule & Sphere Self-Collision
// ======================================================
// Protects body, head, bust, waist, pelvis, thighs, and calves from limb penetration
// during interactive Pose Dragging on both kead_before.glb (normal) and kead_after.glb (mask).
// Every collider is stored in its owner bone's local space so it tracks live breathing,
// spine/hip twists, and leg poses automatically with zero per-frame allocations.

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vAB = new THREE.Vector3();
const _vAP = new THREE.Vector3();
const _vClosest = new THREE.Vector3();
const _vDiff = new THREE.Vector3();
const _vPush = new THREE.Vector3();
const _vTotalPush = new THREE.Vector3();
const _vPivot = new THREE.Vector3();
const _vProbe = new THREE.Vector3();
const _vProbe2 = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _vDir0 = new THREE.Vector3();
const _vDir1 = new THREE.Vector3();
const _vFallback = new THREE.Vector3();
const _vWorldAxis = new THREE.Vector3();
const _vTangent = new THREE.Vector3();
const _qWorldDelta = new THREE.Quaternion();
const _qBoneWorld = new THREE.Quaternion();
const _qBoneWorldInv = new THREE.Quaternion();
const _qLocalDelta = new THREE.Quaternion();
const _qHinge = new THREE.Quaternion();
const _qIdentity = new THREE.Quaternion();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/**
 * Create an isolated, per-GLB invisible self-collision system calibrated to real rest-pose
 * mesh proportions (measured directly from bodyMesh & headMesh of each GLB).
 */
export function createSelfCollisionSystem({
  formKey,
  totalHeight,
  bones,
  restLandmarks,
  getAlignedBoneWorldPos
}) {
  const H = totalHeight || 1.65;
  const isMask = formKey === 'mask';
  const colliders = [];
  let headColliderEnabled = true;

  function setHeadColliderEnabled(enabled) {
    headColliderEnabled = Boolean(enabled);
  }

  // Helper to convert a rest-pose world point into an owner bone's local space
  const toBoneLocal = (bone, wx, wy, wz) => {
    const v = new THREE.Vector3(wx, wy, wz);
    return bone.worldToLocal(v);
  };

  const addSphere = (id, tag, bone, wx, wy, wz, radius) => {
    if (!bone || !Number.isFinite(radius) || radius <= 0.005) return;
    colliders.push({
      id,
      tag,
      type: 'sphere',
      bone,
      localA: toBoneLocal(bone, wx, wy, wz),
      localB: null,
      radius,
      worldA: new THREE.Vector3(wx, wy, wz),
      worldB: new THREE.Vector3(wx, wy, wz)
    });
  };

  const addCapsule = (id, tag, bone, ax, ay, az, bx, by, bz, radius) => {
    if (!bone || !Number.isFinite(radius) || radius <= 0.005) return;
    colliders.push({
      id,
      tag,
      type: 'capsule',
      bone,
      localA: toBoneLocal(bone, ax, ay, az),
      localB: toBoneLocal(bone, bx, by, bz),
      radius,
      worldA: new THREE.Vector3(ax, ay, az),
      worldB: new THREE.Vector3(bx, by, bz)
    });
  };

  // Read aligned rest-pose joint centers as anchors
  const pHips = bones.hips ? getAlignedBoneWorldPos(bones.hips, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.52, 0);
  const pSpine01 = bones.spine01 ? getAlignedBoneWorldPos(bones.spine01, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.60, 0);
  const pSpine02 = bones.spine02 ? getAlignedBoneWorldPos(bones.spine02, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.69, 0);
  const pSpine03 = bones.spine03 ? getAlignedBoneWorldPos(bones.spine03, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.77, -0.01);
  const pNeck = bones.neck ? getAlignedBoneWorldPos(bones.neck, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.835, -0.01);
  const pLegUpL = bones.upperLegL ? getAlignedBoneWorldPos(bones.upperLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.50, -0.01);
  const pLegUpR = bones.upperLegR ? getAlignedBoneWorldPos(bones.upperLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.50, -0.01);
  const pKneeL = bones.lowerLegL ? getAlignedBoneWorldPos(bones.lowerLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.27, -0.01);
  const pKneeR = bones.lowerLegR ? getAlignedBoneWorldPos(bones.lowerLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.27, -0.01);
  const pFootL = bones.footL ? getAlignedBoneWorldPos(bones.footL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.05, -0.01);
  const pFootR = bones.footR ? getAlignedBoneWorldPos(bones.footR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.05, -0.01);

  const lm = restLandmarks || {};

  // 1. Head sphere (bound to cf_J_Head) + oriented ellipsoid parameters for zero-jitter Surface-Slide during mask transformation
  let headSlideInfo = null;
  if (bones.head) {
    const headRx = clamp(lm.headRadiusX || H * 0.056, H * 0.045, H * 0.075);
    const headRz = clamp(lm.headRadiusZ || H * 0.058, H * 0.048, H * 0.078);
    const headRy = clamp((lm.headHeight || H * 0.13) * 0.48, H * 0.055, H * 0.088);
    const headR = clamp(
      Math.max(headRx, headRz) * 1.02,
      H * 0.052,
      H * 0.072
    );
    const headY = lm.headCenterY || H * 0.915;
    const headZ = Number.isFinite(lm.headCenterZ) ? lm.headCenterZ : 0.0;
    addSphere('head', 'head', bones.head, 0, headY, headZ, headR);
    headSlideInfo = {
      bone: bones.head,
      localCenter: toBoneLocal(bones.head, 0, headY, headZ),
      rx: headRx,
      ry: headRy,
      rz: headRz,
      restWorldScale: bones.head.matrixWorld.getMaxScaleOnAxis() || 1.0
    };
  }

  // 2. Neck capsule (bound to cf_J_Neck)
  if (bones.neck) {
    const neckR = clamp(H * 0.032, 0.045, 0.062);
    const neckBotY = Math.min(pNeck.y - 0.025, (lm.headMinY || H * 0.85) - 0.045);
    const neckTopY = (lm.headMinY || H * 0.85) + 0.01;
    const neckZ = Number.isFinite(lm.headCenterZ) ? lm.headCenterZ - 0.008 : pNeck.z;
    addCapsule('neck', 'neck', bones.neck, 0, neckBotY, neckZ, 0, neckTopY, neckZ, neckR);
  }

  // 3 & 4. Bust left & right spheres (bound to cf_J_Spine03 — follows chest breathing/twists cleanly)
  const chestOwner = bones.spine03 || bones.spine02;
  if (chestOwner) {
    const bustR = clamp(
      lm.bustRadius || (isMask ? H * 0.046 : H * 0.042),
      H * 0.036,
      H * 0.056
    );
    const bustX = clamp(lm.bustPeakX || (isMask ? H * 0.038 : H * 0.040), H * 0.030, H * 0.052);
    const bustY = lm.bustCenterY || (pSpine02.y * 0.42 + pSpine03.y * 0.58);
    // Place sphere center inside chest so its front surface aligns with measured bustMaxZ
    const bustFrontZ = Number.isFinite(lm.bustMaxZ) ? lm.bustMaxZ : (isMask ? 0.115 : 0.095);
    const bustZ = clamp(bustFrontZ - bustR * 0.82, 0.015, 0.095);
    addSphere('chestL', 'chest', chestOwner, bustX, bustY, bustZ, bustR);
    addSphere('chestR', 'chest', chestOwner, -bustX, bustY, bustZ, bustR);
  }

  // 5. Upper torso / ribcage capsule (horizontal-elliptical fit via twin vertical/core capsule on cf_J_Spine02)
  const torsoOwner = bones.spine02 || bones.spine01;
  if (torsoOwner) {
    const waistW = lm.waistHalfW || (isMask ? H * 0.064 : H * 0.070);
    const waistD = lm.waistHalfD || (isMask ? H * 0.054 : H * 0.058);
    const torsoZ = Number.isFinite(lm.waistCenterZ) ? lm.waistCenterZ : pSpine02.z;
    // Use depth-matched radius so hands can pass smoothly in front of waist without huge empty buffer
    const torsoR = clamp((waistW * 0.45 + waistD * 0.55) * 0.96, H * 0.052, H * 0.078);
    const ribYTop = Math.min(pSpine03.y + 0.015, (lm.shoulderSocketY || H * 0.82) - 0.055);
    const waistYBot = Math.max(pHips.y + 0.02, pSpine01.y - 0.015);
    addCapsule('torso', 'torso', torsoOwner, 0, waistYBot, torsoZ, 0, ribYTop, torsoZ, torsoR);

    // Side ribcage padding capsules (left/right of spine02) so torso matches oval cross-section
    const sideOffsetX = Math.max(0, waistW - torsoR * 0.92);
    if (sideOffsetX > 0.008) {
      const ribR = clamp(waistD * 0.88, H * 0.044, H * 0.068);
      addCapsule('ribL', 'torso', torsoOwner, sideOffsetX, waistYBot + 0.02, torsoZ, sideOffsetX * 1.12, ribYTop, torsoZ, ribR);
      addCapsule('ribR', 'torso', torsoOwner, -sideOffsetX, waistYBot + 0.02, torsoZ, -sideOffsetX * 1.12, ribYTop, torsoZ, ribR);
    }
  }

  // 6. Pelvis / Hips lateral capsule (bound to cf_J_Kosi01 or cf_J_Hips — oval fit across left/right hips)
  const pelvisOwner = bones.kosi01 || bones.hips;
  if (pelvisOwner) {
    const hipW = lm.hipHalfW || (isMask ? H * 0.090 : H * 0.095);
    const hipD = lm.hipHalfD || (isMask ? H * 0.066 : H * 0.068);
    const hipZ = Number.isFinite(lm.hipCenterZ) ? lm.hipCenterZ : pHips.z;
    const pelvisR = clamp(hipD * 0.94, H * 0.054, H * 0.082);
    const pelvisSpanX = clamp(hipW - pelvisR * 0.85, H * 0.018, H * 0.055);
    const pelvisY = pHips.y * 0.55 + (pLegUpL.y + pLegUpR.y) * 0.225;
    addCapsule('pelvis', 'pelvis', pelvisOwner, -pelvisSpanX, pelvisY, hipZ, pelvisSpanX, pelvisY, hipZ, pelvisR);
  }

  // 7 & 8. Left & Right Thigh capsules (bound to cf_J_LegUp00_L/R)
  const thighR = clamp(lm.thighRadius || (isMask ? H * 0.042 : H * 0.045), H * 0.036, H * 0.056);
  if (bones.upperLegL) {
    const topY = pLegUpL.y - 0.02;
    const botY = pKneeL.y + 0.02;
    addCapsule('thighL', 'legL', bones.upperLegL, pLegUpL.x, topY, pLegUpL.z, pKneeL.x, botY, pKneeL.z, thighR);
  }
  if (bones.upperLegR) {
    const topY = pLegUpR.y - 0.02;
    const botY = pKneeR.y + 0.02;
    addCapsule('thighR', 'legR', bones.upperLegR, pLegUpR.x, topY, pLegUpR.z, pKneeR.x, botY, pKneeR.z, thighR);
  }

  // 9 & 10. Left & Right Calf / Shin capsules (bound to cf_J_LegLow01_L/R)
  const calfR = clamp(lm.calfRadius || (isMask ? H * 0.030 : H * 0.033), H * 0.025, H * 0.042);
  if (bones.lowerLegL) {
    addCapsule('calfL', 'legL', bones.lowerLegL, pKneeL.x, pKneeL.y - 0.02, pKneeL.z, pFootL.x, pFootL.y + 0.02, pFootL.z, calfR);
  }
  if (bones.lowerLegR) {
    addCapsule('calfR', 'legR', bones.lowerLegR, pKneeR.x, pKneeR.y - 0.02, pKneeR.z, pFootR.x, pFootR.y + 0.02, pFootR.z, calfR);
  }

  function updateWorldColliders() {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      c.worldA.copy(c.localA).applyMatrix4(c.bone.matrixWorld);
      if (c.type === 'capsule') {
        c.worldB.copy(c.localB).applyMatrix4(c.bone.matrixWorld);
      }
    }
  }

  /**
   * Compute combined push-out vector along collider surface normals for a sphere probe.
   * Returns max single-collider penetration depth (meters).
   */
  function computeProbePushOut(probeWorld, probeRadius, allowTags, fallbackDir, outPush) {
    outPush.set(0, 0, 0);
    let maxPen = 0;

    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (!headColliderEnabled && c.id === 'head') continue;
      if (allowTags && !allowTags.has(c.tag)) continue;

      if (c.type === 'sphere') {
        _vClosest.copy(c.worldA);
      } else {
        _vAB.subVectors(c.worldB, c.worldA);
        const lenSq = _vAB.lengthSq();
        if (lenSq > 1e-8) {
          _vAP.subVectors(probeWorld, c.worldA);
          const t = clamp(_vAP.dot(_vAB) / lenSq, 0, 1);
          _vClosest.copy(c.worldA).addScaledVector(_vAB, t);
        } else {
          _vClosest.copy(c.worldA);
        }
      }

      _vDiff.subVectors(probeWorld, _vClosest);
      const distSq = _vDiff.lengthSq();
      const minDist = c.radius + probeRadius;

      if (distSq < minDist * minDist) {
        const dist = Math.sqrt(distSq);
        const pen = minDist - dist;
        if (dist > 1e-5) {
          _vPush.copy(_vDiff).divideScalar(dist);
        } else if (fallbackDir && fallbackDir.lengthSq() > 1e-5) {
          _vPush.copy(fallbackDir).normalize();
        } else {
          _vPush.set(0, 0, 1);
        }
        // Keep strongest penetration contribution smoothly without double-exploding overlapping capsules
        const existingAlong = outPush.dot(_vPush);
        if (pen > existingAlong) {
          outPush.addScaledVector(_vPush, pen - existingAlong);
        }
        if (pen > maxPen) maxPen = pen;
      }
    }

    return maxPen;
  }

  /**
   * Rotate one bone smoothly around its 3D anatomical pivot to push a child probe point
   * out along a collider surface normal.
   */
  function applySwingPushOut(bone, pivotWorld, probeWorld, pushVec, pivotOffsetLocal, applyBonePivotCompensation, weight = 1.0, maxAngleRad = 0.55) {
    if (!bone || !bone.parent) return false;
    _vDir0.subVectors(probeWorld, pivotWorld);
    const r0 = _vDir0.length();
    if (r0 < 0.03) return false;
    _vDir0.divideScalar(r0);

    _vTarget.copy(probeWorld).addScaledVector(pushVec, weight);
    _vDir1.subVectors(_vTarget, pivotWorld);
    const r1 = _vDir1.length();
    if (r1 < 0.03) return false;
    _vDir1.divideScalar(r1);

    const cosAng = clamp(_vDir0.dot(_vDir1), -1, 1);
    if (cosAng > 0.999995) return false;

    _qWorldDelta.setFromUnitVectors(_vDir0, _vDir1);
    const ang = 2 * Math.acos(clamp(_qWorldDelta.w, -1, 1));
    if (ang > maxAngleRad && ang > 1e-5) {
      _qWorldDelta.slerpQuaternions(_qIdentity, _qWorldDelta, maxAngleRad / ang);
    }

    bone.getWorldQuaternion(_qBoneWorld);
    _qBoneWorldInv.copy(_qBoneWorld).invert();
    _qLocalDelta.copy(_qBoneWorldInv).multiply(_qWorldDelta).multiply(_qBoneWorld);
    bone.quaternion.multiply(_qLocalDelta);

    if (pivotOffsetLocal) {
      applyBonePivotCompensation(bone, pivotOffsetLocal);
    }
    bone.updateMatrixWorld(true);
    return true;
  }

  /**
   * Strict 1-axis anatomical hinge push-out for elbows (cf_J_ArmLow01_L/R):
   * projects pushVec onto the hinge tangent only so the elbow NEVER twists or tilts sideways,
   * and clamps the total bend angle inside [minAngleRad, maxAngleRad].
   */
  function applyHingePushOut(
    bone,
    restQ,
    localHingeAxis,
    curAngleRad,
    pivotWorld,
    probeWorld,
    pushVec,
    pivotOffsetLocal,
    applyBonePivotCompensation,
    weight = 0.65,
    maxStepRad = 0.35,
    minAngleRad = 0.0,
    maxAngleRad = THREE.MathUtils.degToRad(138.0)
  ) {
    if (!bone || !restQ || !localHingeAxis) return { moved: false, angleRad: curAngleRad };
    _vDir0.subVectors(probeWorld, pivotWorld);
    if (_vDir0.lengthSq() < 0.0009) return { moved: false, angleRad: curAngleRad };

    bone.getWorldQuaternion(_qBoneWorld);
    _vWorldAxis.copy(localHingeAxis).applyQuaternion(_qBoneWorld).normalize();
    _vTangent.crossVectors(_vWorldAxis, _vDir0);
    const denom = _vTangent.lengthSq();
    if (denom < 1e-6) return { moved: false, angleRad: curAngleRad };

    const rawDelta = (_vTangent.dot(pushVec) * weight) / denom;
    const dTheta = clamp(rawDelta, -maxStepRad, maxStepRad);
    const nextAngle = clamp(curAngleRad + dTheta, minAngleRad, maxAngleRad);
    if (Math.abs(nextAngle - curAngleRad) < 1e-4) {
      return { moved: false, angleRad: curAngleRad };
    }

    _qHinge.setFromAxisAngle(localHingeAxis, nextAngle);
    bone.quaternion.copy(restQ).multiply(_qHinge);
    if (pivotOffsetLocal) {
      applyBonePivotCompensation(bone, pivotOffsetLocal);
    }
    bone.updateMatrixWorld(true);
    return { moved: true, angleRad: nextAngle };
  }

  const ARM_COLLIDER_TAGS = new Set(['head', 'neck', 'chest', 'torso', 'pelvis', 'legL', 'legR']);
  const LEFT_LEG_TAGS = new Set(['legR']);
  const RIGHT_LEG_TAGS = new Set(['legL']);

  const armProbeElbowR = clamp(H * 0.019, 0.028, 0.038);
  const armProbeMidR = clamp(H * 0.017, 0.024, 0.034);
  const armProbeHandR = clamp(H * 0.021, 0.030, 0.042);
  const legProbeKneeR = clamp(H * 0.028, 0.042, 0.056);
  const legProbeFootR = clamp(H * 0.026, 0.038, 0.052);

  /**
   * Resolve all active limb-vs-body / leg-vs-leg penetrations smoothly in-place.
   * Called ONLY when custom user pose is active. Preserves strict 1-axis elbow/knee hinges.
   */
  function resolveLimbCollisions({
    modelRoot,
    armCalibL,
    armCalibR,
    restQuaternions,
    elbowAngles,
    bonePivots,
    applyBonePivotCompensation,
    skipArms = null
  }) {
    const outElbowAngles = {
      L: elbowAngles?.L ?? 0,
      R: elbowAngles?.R ?? 0
    };
    if (colliders.length === 0) return { resolvedCount: 0, maxPenMm: 0, elbowAngles: outElbowAngles };

    modelRoot.updateMatrixWorld(true);
    updateWorldColliders();

    let resolvedCount = 0;
    let maxPenMm = 0;

    // 1. Resolve Left & Right Arms (elbow -> forearmMid -> hand) over 3 quick relaxation passes
    const armConfigs = [
      {
        key: 'L',
        sideSign: 1,
        upper: bones.upperArmL,
        lower: bones.lowerArmL,
        hand: bones.handL,
        calib: armCalibL
      },
      {
        key: 'R',
        sideSign: -1,
        upper: bones.upperArmR,
        lower: bones.lowerArmR,
        hand: bones.handR,
        calib: armCalibR
      }
    ];

    for (let iter = 0; iter < 3; iter++) {
      let anyMoved = false;

      for (const arm of armConfigs) {
        if (!arm.upper || !arm.lower) continue;
        if (skipArms?.[arm.key]) continue;
        _vFallback.set(arm.sideSign * 0.7, 0.1, 0.7).normalize();
        const restLowQ = restQuaternions?.get(arm.lower) || null;

        // A0. Upper-arm shaft probes (mid-bicep & lower-bicep -> prevents upper arm from clipping through bust/chest!)
        for (const tShaft of [0.46, 0.72]) {
          getAlignedBoneWorldPos(arm.upper, _vPivot);
          getAlignedBoneWorldPos(arm.lower, _vProbe2);
          _vProbe.copy(_vPivot).lerp(_vProbe2, tShaft);
          const penShaft = computeProbePushOut(_vProbe, armProbeElbowR * 1.08, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
          if (penShaft > 0.0008) {
            if (penShaft * 1000 > maxPenMm) maxPenMm = penShaft * 1000;
            if (applySwingPushOut(
              arm.upper,
              _vPivot,
              _vProbe,
              _vTotalPush,
              arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
              applyBonePivotCompensation,
              1.06,
              0.46
            )) {
              anyMoved = true;
              resolvedCount++;
            }
          }
        }

        // A. Elbow probe (pushed out by 3-DOF upperArm ball joint around shoulder socket)
        getAlignedBoneWorldPos(arm.upper, _vPivot);
        getAlignedBoneWorldPos(arm.lower, _vProbe);
        const penElbow = computeProbePushOut(_vProbe, armProbeElbowR, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
        if (penElbow > 0.0008) {
          if (penElbow * 1000 > maxPenMm) maxPenMm = penElbow * 1000;
          if (applySwingPushOut(
            arm.upper,
            _vPivot,
            _vProbe,
            _vTotalPush,
            arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
            applyBonePivotCompensation,
            1.02,
            0.48
          )) {
            anyMoved = true;
            resolvedCount++;
          }
        }

        // B. Forearm midpoint probe (3-DOF shoulder push-out + strict 1-axis elbow hinge adjustment)
        if (arm.hand) {
          getAlignedBoneWorldPos(arm.lower, _vProbe);
          getAlignedBoneWorldPos(arm.hand, _vProbe2);
          _vProbe.lerp(_vProbe2, 0.52);
          const penMid = computeProbePushOut(_vProbe, armProbeMidR, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
          if (penMid > 0.0008) {
            if (penMid * 1000 > maxPenMm) maxPenMm = penMid * 1000;
            getAlignedBoneWorldPos(arm.upper, _vPivot);
            if (applySwingPushOut(
              arm.upper,
              _vPivot,
              _vProbe,
              _vTotalPush,
              arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
              applyBonePivotCompensation,
              0.78,
              0.42
            )) {
              anyMoved = true;
              resolvedCount++;
            }
            getAlignedBoneWorldPos(arm.lower, _vPivot);
            getAlignedBoneWorldPos(arm.hand, _vProbe2);
            _vProbe.copy(_vPivot).lerp(_vProbe2, 0.52);
            const penMid2 = computeProbePushOut(_vProbe, armProbeMidR, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
            if (penMid2 > 0.0008) {
              const hingeRes = applyHingePushOut(
                arm.lower,
                restLowQ,
                arm.calib?.localElbowBendAxis,
                outElbowAngles[arm.key],
                _vPivot,
                _vProbe,
                _vTotalPush,
                arm.calib?.hasElbowPivotOffset ? arm.calib.elbowPivotOffsetLocal : null,
                applyBonePivotCompensation,
                0.85,
                0.32
              );
              outElbowAngles[arm.key] = hingeRes.angleRad;
              if (hingeRes.moved) {
                anyMoved = true;
                resolvedCount++;
              }
            }
          }

          // C. Hand/Palm probe (strict 1-axis elbow hinge + 3-DOF shoulder ball joint so palm rests flush on skin)
          if (arm.calib?.palmLocalAnchor) {
            _vProbe.copy(arm.calib.palmLocalAnchor).applyMatrix4(arm.hand.matrixWorld);
          } else {
            getAlignedBoneWorldPos(arm.hand, _vProbe);
          }
          const penHand = computeProbePushOut(_vProbe, armProbeHandR, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
          if (penHand > 0.0008) {
            if (penHand * 1000 > maxPenMm) maxPenMm = penHand * 1000;
            getAlignedBoneWorldPos(arm.lower, _vPivot);
            const hingeRes = applyHingePushOut(
              arm.lower,
              restLowQ,
              arm.calib?.localElbowBendAxis,
              outElbowAngles[arm.key],
              _vPivot,
              _vProbe,
              _vTotalPush,
              arm.calib?.hasElbowPivotOffset ? arm.calib.elbowPivotOffsetLocal : null,
              applyBonePivotCompensation,
              0.68,
              0.38
            );
            outElbowAngles[arm.key] = hingeRes.angleRad;
            if (hingeRes.moved) {
              anyMoved = true;
              resolvedCount++;
            }
            // Re-check hand probe and finish any remaining penetration via 3-DOF upperArm
            if (arm.calib?.palmLocalAnchor) {
              _vProbe.copy(arm.calib.palmLocalAnchor).applyMatrix4(arm.hand.matrixWorld);
            } else {
              getAlignedBoneWorldPos(arm.hand, _vProbe);
            }
            const penHand2 = computeProbePushOut(_vProbe, armProbeHandR, ARM_COLLIDER_TAGS, _vFallback, _vTotalPush);
            if (penHand2 > 0.0008) {
              getAlignedBoneWorldPos(arm.upper, _vPivot);
              if (applySwingPushOut(
                arm.upper,
                _vPivot,
                _vProbe,
                _vTotalPush,
                arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
                applyBonePivotCompensation,
                1.04,
                0.44
              )) {
                anyMoved = true;
                resolvedCount++;
              }
            }
          }
        }
      }

      if (!anyMoved) break;
    }

    // 2. Resolve Leg-vs-Opposite-Leg penetrations (knee & foot/ankle never cross through opposite thigh/calf)
    const legConfigs = [
      {
        sideSign: 1,
        upper: bones.upperLegL,
        lower: bones.lowerLegL,
        foot: bones.footL,
        upKey: 'upperLegL',
        lowKey: 'lowerLegL',
        tags: LEFT_LEG_TAGS
      },
      {
        sideSign: -1,
        upper: bones.upperLegR,
        lower: bones.lowerLegR,
        foot: bones.footR,
        upKey: 'upperLegR',
        lowKey: 'lowerLegR',
        tags: RIGHT_LEG_TAGS
      }
    ];

    for (let iter = 0; iter < 2; iter++) {
      let anyLegMoved = false;
      updateWorldColliders();

      for (const leg of legConfigs) {
        if (!leg.upper || !leg.lower) continue;
        _vFallback.set(leg.sideSign, 0, 0.2).normalize();

        // Knee probe vs opposite leg
        getAlignedBoneWorldPos(leg.upper, _vPivot);
        getAlignedBoneWorldPos(leg.lower, _vProbe);
        const penKnee = computeProbePushOut(_vProbe, legProbeKneeR, leg.tags, _vFallback, _vTotalPush);
        if (penKnee > 0.0008) {
          if (penKnee * 1000 > maxPenMm) maxPenMm = penKnee * 1000;
          if (applySwingPushOut(
            leg.upper,
            _vPivot,
            _vProbe,
            _vTotalPush,
            bonePivots?.[leg.upKey] || null,
            applyBonePivotCompensation,
            1.02,
            0.35
          )) {
            anyLegMoved = true;
            resolvedCount++;
          }
        }

        // Foot/ankle probe vs opposite leg
        if (leg.foot) {
          getAlignedBoneWorldPos(leg.foot, _vProbe);
          const penFoot = computeProbePushOut(_vProbe, legProbeFootR, leg.tags, _vFallback, _vTotalPush);
          if (penFoot > 0.0008) {
            if (penFoot * 1000 > maxPenMm) maxPenMm = penFoot * 1000;
            getAlignedBoneWorldPos(leg.upper, _vPivot);
            if (applySwingPushOut(
              leg.upper,
              _vPivot,
              _vProbe,
              _vTotalPush,
              bonePivots?.[leg.upKey] || null,
              applyBonePivotCompensation,
              1.02,
              0.35
            )) {
              anyLegMoved = true;
              resolvedCount++;
            }
          }
        }
      }

      if (!anyLegMoved) break;
    }

    return { resolvedCount, maxPenMm, elbowAngles: outElbowAngles };
  }

  /**
   * Quick check used during interactive drag (adjustUserPose) to report whether a dragged
   * extremity is currently pressing into a collider surface (prevents winding userPose deeper inside).
   */
  function sampleHandlePenetration(handleId, armCalibL, armCalibR) {
    if (colliders.length === 0) return 0;
    updateWorldColliders();

    if (handleId === 'elbowL' && bones.lowerArmL) {
      getAlignedBoneWorldPos(bones.lowerArmL, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeElbowR, ARM_COLLIDER_TAGS, null, _vTotalPush);
      if (bones.upperArmL) {
        getAlignedBoneWorldPos(bones.upperArmL, _vPivot);
        _vProbe2.copy(_vPivot).lerp(_vProbe, 0.55);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeElbowR * 1.08, ARM_COLLIDER_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'elbowR' && bones.lowerArmR) {
      getAlignedBoneWorldPos(bones.lowerArmR, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeElbowR, ARM_COLLIDER_TAGS, null, _vTotalPush);
      if (bones.upperArmR) {
        getAlignedBoneWorldPos(bones.upperArmR, _vPivot);
        _vProbe2.copy(_vPivot).lerp(_vProbe, 0.55);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeElbowR * 1.08, ARM_COLLIDER_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'handL' && bones.handL) {
      if (armCalibL?.palmLocalAnchor) _vProbe.copy(armCalibL.palmLocalAnchor).applyMatrix4(bones.handL.matrixWorld);
      else getAlignedBoneWorldPos(bones.handL, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeHandR, ARM_COLLIDER_TAGS, null, _vTotalPush);
      if (bones.upperArmL && bones.lowerArmL) {
        getAlignedBoneWorldPos(bones.upperArmL, _vPivot);
        getAlignedBoneWorldPos(bones.lowerArmL, _vProbe2);
        _vProbe2.lerp(_vPivot, 0.45);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeElbowR * 1.08, ARM_COLLIDER_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'handR' && bones.handR) {
      if (armCalibR?.palmLocalAnchor) _vProbe.copy(armCalibR.palmLocalAnchor).applyMatrix4(bones.handR.matrixWorld);
      else getAlignedBoneWorldPos(bones.handR, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeHandR, ARM_COLLIDER_TAGS, null, _vTotalPush);
      if (bones.upperArmR && bones.lowerArmR) {
        getAlignedBoneWorldPos(bones.upperArmR, _vPivot);
        getAlignedBoneWorldPos(bones.lowerArmR, _vProbe2);
        _vProbe2.lerp(_vPivot, 0.45);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeElbowR * 1.08, ARM_COLLIDER_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'kneeL' && bones.lowerLegL) {
      getAlignedBoneWorldPos(bones.lowerLegL, _vProbe);
      return computeProbePushOut(_vProbe, legProbeKneeR, LEFT_LEG_TAGS, null, _vTotalPush);
    }
    if (handleId === 'kneeR' && bones.lowerLegR) {
      getAlignedBoneWorldPos(bones.lowerLegR, _vProbe);
      return computeProbePushOut(_vProbe, legProbeKneeR, RIGHT_LEG_TAGS, null, _vTotalPush);
    }
    if (handleId === 'footL' && bones.footL) {
      getAlignedBoneWorldPos(bones.footL, _vProbe);
      return computeProbePushOut(_vProbe, legProbeFootR, LEFT_LEG_TAGS, null, _vTotalPush);
    }
    if (handleId === 'footR' && bones.footR) {
      getAlignedBoneWorldPos(bones.footR, _vProbe);
      return computeProbePushOut(_vProbe, legProbeFootR, RIGHT_LEG_TAGS, null, _vTotalPush);
    }
    return 0;
  }

  /**
   * Surface-Slide Head Collider (used exclusively during mask transformation IK):
   * Analytically projects any palm target that dips inside the live oriented head/mask ellipsoid
   * smoothly onto its outer surface + extraOffsetM so hands glide flush across cheeks/temples/ears
   * with ZERO skull penetration and ZERO bounce/jitter!
   */
  function projectPalmToHeadSurfaceSlide(palmWorld, extraOffsetM = 0.002) {
    if (!headSlideInfo || !headSlideInfo.bone || !palmWorld) return false;
    const bone = headSlideInfo.bone;
    bone.updateWorldMatrix(true, false);
    const liveScale = (bone.matrixWorld.getMaxScaleOnAxis() || headSlideInfo.restWorldScale) / (headSlideInfo.restWorldScale || 1.0);
    _vA.copy(headSlideInfo.localCenter).applyMatrix4(bone.matrixWorld);
    bone.getWorldQuaternion(_qBoneWorld);
    _qBoneWorldInv.copy(_qBoneWorld).invert();

    // Express palm offset in live head-local meter axes
    _vDiff.subVectors(palmWorld, _vA).applyQuaternion(_qBoneWorldInv);
    const rx = Math.max(0.04, headSlideInfo.rx * liveScale + extraOffsetM);
    const ry = Math.max(0.05, headSlideInfo.ry * liveScale + extraOffsetM);
    const rz = Math.max(0.04, headSlideInfo.rz * liveScale + extraOffsetM);

    const nx = _vDiff.x / rx;
    const ny = _vDiff.y / ry;
    const nz = _vDiff.z / rz;
    const normR = Math.hypot(nx, ny, nz);

    if (normR < 1.0) {
      if (normR > 1e-5) {
        const pushScale = 1.0 / normR;
        _vDiff.multiplyScalar(pushScale);
      } else {
        _vDiff.set(0, 0, rz);
      }
      _vDiff.applyQuaternion(_qBoneWorld);
      palmWorld.copy(_vA).add(_vDiff);
      return true;
    }
    return false;
  }

  function getColliderDebugSummary() {
    return colliders.map((c) => ({
      id: c.id,
      type: c.type,
      bone: c.bone?.name || '',
      radiusM: Number(c.radius.toFixed(3))
    }));
  }

  return {
    colliders,
    setHeadColliderEnabled,
    projectPalmToHeadSurfaceSlide,
    resolveLimbCollisions,
    sampleHandlePenetration,
    getColliderDebugSummary
  };
}
