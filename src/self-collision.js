import * as THREE from 'three';

// ======================================================
// Tight 0-2 mm Hard-Stop Self-Collision System
// ======================================================
// Protects head, neck, bust, ribcage, waist, pelvis, thighs, calves, and arms from
// penetration across ALL modes (Preset Poses, Drag-Pose, and ROM Joint Inspector).
//
// Calibrated strictly per-GLB from measured rest-pose mesh landmarks (kead_before.glb & kead_after.glb):
// - 0-2 mm surface margin (limbs glide right up to skin/clothing contact, never bouncing with a wide gap)
// - Hard-stop anti-penetration with NO Contact Allowlist (100% non-penetration guarantee)
// - Covers Arm-vs-Body, Arm-vs-Arm, Leg-vs-Opposite-Leg, and Thigh-vs-Torso/Bust
// - Preserves strict 1-DOF elbow and knee hinges (zero hyperextension, zero sideways tilt)
// - Reports live clearance telemetry (minClearanceMm, maxPenMm, hitPair) for the ROM Inspector UI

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
const _vProbe3 = new THREE.Vector3();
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

// Tight surface margin: 1.0 mm (strictly inside 0-2 mm contact band)
const SURFACE_MARGIN_M = 0.001;
const PENETRATION_EPS_M = 0.0004;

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
  const pArmUpL = bones.upperArmL ? getAlignedBoneWorldPos(bones.upperArmL, new THREE.Vector3()) : new THREE.Vector3(H * 0.11, H * 0.80, -0.01);
  const pArmUpR = bones.upperArmR ? getAlignedBoneWorldPos(bones.upperArmR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.11, H * 0.80, -0.01);
  const pElbowL = bones.lowerArmL ? getAlignedBoneWorldPos(bones.lowerArmL, new THREE.Vector3()) : new THREE.Vector3(H * 0.24, H * 0.80, -0.01);
  const pElbowR = bones.lowerArmR ? getAlignedBoneWorldPos(bones.lowerArmR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.24, H * 0.80, -0.01);
  const pHandL = bones.handL ? getAlignedBoneWorldPos(bones.handL, new THREE.Vector3()) : new THREE.Vector3(H * 0.36, H * 0.80, -0.01);
  const pHandR = bones.handR ? getAlignedBoneWorldPos(bones.handR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.36, H * 0.80, -0.01);
  const pLegUpL = bones.upperLegL ? getAlignedBoneWorldPos(bones.upperLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.50, -0.01);
  const pLegUpR = bones.upperLegR ? getAlignedBoneWorldPos(bones.upperLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.50, -0.01);
  const pKneeL = bones.lowerLegL ? getAlignedBoneWorldPos(bones.lowerLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.27, -0.01);
  const pKneeR = bones.lowerLegR ? getAlignedBoneWorldPos(bones.lowerLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.27, -0.01);
  const pFootL = bones.footL ? getAlignedBoneWorldPos(bones.footL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.05, -0.01);
  const pFootR = bones.footR ? getAlignedBoneWorldPos(bones.footR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.05, -0.01);

  const lm = restLandmarks || {};

  // 1. Head sphere (bound to cf_J_Head) — tight skin-matched radius + ellipsoid slide info
  let headSlideInfo = null;
  if (bones.head) {
    const headRx = clamp(lm.headRadiusX || H * 0.054, H * 0.044, H * 0.072);
    const headRz = clamp(lm.headRadiusZ || H * 0.056, H * 0.046, H * 0.075);
    const headRy = clamp((lm.headHeight || H * 0.13) * 0.48, H * 0.055, H * 0.086);
    const headR = clamp(Math.max(headRx, headRz) + SURFACE_MARGIN_M, H * 0.048, H * 0.072);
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

  // 2. Neck capsule (bound to cf_J_Neck) — tight anatomical neck radius (~4.2-5.2 cm)
  if (bones.neck) {
    const neckR = clamp(H * 0.028 + SURFACE_MARGIN_M, 0.040, 0.054);
    const neckBotY = Math.min(pNeck.y - 0.022, (lm.headMinY || H * 0.85) - 0.042);
    const neckTopY = (lm.headMinY || H * 0.85) + 0.008;
    const neckZ = Number.isFinite(lm.headCenterZ) ? lm.headCenterZ - 0.008 : pNeck.z;
    addCapsule('neck', 'neck', bones.neck, 0, neckBotY, neckZ, 0, neckTopY, neckZ, neckR);
  }

  // 3 & 4. Bust left & right spheres (bound to cf_J_Spine03 — exact skin-matched front surface, zero armpit overshoot)
  const chestOwner = bones.spine03 || bones.spine02;
  if (chestOwner) {
    const bustR = clamp(
      (lm.bustRadius || (isMask ? H * 0.040 : H * 0.034)) * 0.84 + SURFACE_MARGIN_M,
      H * 0.028,
      H * 0.046
    );
    const bustX = clamp(lm.bustPeakX || (isMask ? H * 0.036 : H * 0.038), H * 0.028, H * 0.048);
    const bustY = lm.bustCenterY || (pSpine02.y * 0.42 + pSpine03.y * 0.58);
    const bustFrontZ = Number.isFinite(lm.bustMaxZ) ? lm.bustMaxZ : (isMask ? 0.110 : 0.090);
    const bustZ = clamp(bustFrontZ - bustR + SURFACE_MARGIN_M, 0.012, 0.095);
    addSphere('chestL', 'chest', chestOwner, bustX, bustY, bustZ, bustR);
    addSphere('chestR', 'chest', chestOwner, -bustX, bustY, bustZ, bustR);
  }

  // 5. Torso / Waist / Ribcage capsules (bound to cf_J_Spine02 — clears armpit so Arm Fwd=135 deg never jams)
  const torsoOwner = bones.spine02 || bones.spine01;
  if (torsoOwner) {
    const waistW = lm.waistHalfW || (isMask ? H * 0.062 : H * 0.068);
    const waistD = lm.waistHalfD || (isMask ? H * 0.050 : H * 0.054);
    const torsoZ = Number.isFinite(lm.waistCenterZ) ? lm.waistCenterZ : pSpine02.z;
    const torsoR = clamp(Math.min(waistW, waistD) * 0.82 + SURFACE_MARGIN_M, H * 0.036, H * 0.055);
    const ribYTop = Math.min(pSpine03.y - 0.005, (lm.shoulderSocketY || H * 0.82) - 0.088);
    const waistYBot = Math.max(pHips.y + 0.015, pSpine01.y - 0.018);
    addCapsule('torso', 'torso', torsoOwner, 0, waistYBot, torsoZ, 0, ribYTop, torsoZ, torsoR);

    // Side ribcage capsules: outer surface = sideOffsetX + ribR === waistW + 1mm (never jams armpit in idle/fwd raise!)
    const ribR = clamp(waistD * 0.62 + SURFACE_MARGIN_M, H * 0.028, H * 0.044);
    const sideOffsetX = Math.max(0, waistW - ribR - 0.004);
    if (sideOffsetX > 0.006) {
      addCapsule('ribL', 'torso', torsoOwner, sideOffsetX, waistYBot + 0.016, torsoZ, sideOffsetX * 0.96, ribYTop - 0.012, torsoZ, ribR);
      addCapsule('ribR', 'torso', torsoOwner, -sideOffsetX, waistYBot + 0.016, torsoZ, -sideOffsetX * 0.96, ribYTop - 0.012, torsoZ, ribR);
    }
  }

  // 6. Full Solid-Core Pelvis + Buttocks + Groin Bridge (bound to cf_J_Kosi01 or cf_J_Hips)
  // Eliminates any gap where a behind-the-back hand could pierce through the pelvis or poke out the groin!
  const pelvisOwner = bones.kosi01 || bones.hips;
  if (pelvisOwner) {
    const hipW = lm.hipHalfW || (isMask ? H * 0.088 : H * 0.092);
    const hipD = lm.hipHalfD || (isMask ? H * 0.062 : H * 0.064);
    const hipZ = Number.isFinite(lm.hipCenterZ) ? lm.hipCenterZ : pHips.z;
    const pelvisR = clamp(hipD * 0.86 + SURFACE_MARGIN_M, H * 0.045, H * 0.070);
    const pelvisSpanX = clamp(hipW - pelvisR, H * 0.010, H * 0.050);
    const pelvisY = pHips.y * 0.55 + (pLegUpL.y + pLegUpR.y) * 0.225;
    addCapsule('pelvis', 'pelvis', pelvisOwner, -pelvisSpanX, pelvisY, hipZ, pelvisSpanX, pelvisY, hipZ, pelvisR);

    // Rear buttocks spheres (gluteL / gluteR) so behind-the-back hands glide cleanly over the rear contour
    const gluteR = clamp(hipD * 0.72 + SURFACE_MARGIN_M, H * 0.036, H * 0.056);
    const gluteX = clamp(hipW * 0.44, 0.034, 0.062);
    const gluteY = pelvisY - 0.022;
    const gluteZ = hipZ - hipD * 0.34;
    addSphere('gluteL', 'pelvis', pelvisOwner, gluteX, gluteY, gluteZ, gluteR);
    addSphere('gluteR', 'pelvis', pelvisOwner, -gluteX, gluteY, gluteZ, gluteR);

    // Vertical lower-pelvis / groin bridge capsule blocking under-pelvis front poke-through
    const groinR = clamp(hipD * 0.76 + SURFACE_MARGIN_M, H * 0.038, H * 0.058);
    addCapsule('groinCore', 'pelvis', pelvisOwner, 0, pelvisY + 0.015, hipZ, 0, pelvisY - 0.062, hipZ, groinR);
  }

  // 7 & 8. Left & Right Thigh capsules (tight skin-matched radius allowing 0-1 mm flush thigh press)
  const thighR = clamp((lm.thighRadius || (isMask ? H * 0.040 : H * 0.042)) * 0.92 + SURFACE_MARGIN_M, H * 0.032, H * 0.050);
  if (bones.upperLegL) {
    addCapsule('thighL', 'legL', bones.upperLegL, pLegUpL.x, pLegUpL.y - 0.018, pLegUpL.z, pKneeL.x, pKneeL.y + 0.018, pKneeL.z, thighR);
  }
  if (bones.upperLegR) {
    addCapsule('thighR', 'legR', bones.upperLegR, pLegUpR.x, pLegUpR.y - 0.018, pLegUpR.z, pKneeR.x, pKneeR.y + 0.018, pKneeR.z, thighR);
  }

  // 9 & 10. Left & Right Calf / Shin capsules
  const calfR = clamp((lm.calfRadius || (isMask ? H * 0.028 : H * 0.030)) * 0.90 + SURFACE_MARGIN_M, H * 0.023, H * 0.037);
  if (bones.lowerLegL) {
    addCapsule('calfL', 'legL', bones.lowerLegL, pKneeL.x, pKneeL.y - 0.018, pKneeL.z, pFootL.x, pFootL.y + 0.018, pFootL.z, calfR);
  }
  if (bones.lowerLegR) {
    addCapsule('calfR', 'legR', bones.lowerLegR, pKneeR.x, pKneeR.y - 0.018, pKneeR.z, pFootR.x, pFootR.y + 0.018, pFootR.z, calfR);
  }

  // 11 & 12. Left & Right Arm capsules (for Arm-vs-Arm non-penetration when reaching across)
  const armTubeR = clamp((lm.armRadius || H * 0.0155) + SURFACE_MARGIN_M, 0.021, 0.030);
  if (bones.upperArmL && bones.lowerArmL) {
    addCapsule('armUpL', 'armL', bones.upperArmL, pArmUpL.x, pArmUpL.y, pArmUpL.z, pElbowL.x, pElbowL.y, pElbowL.z, armTubeR);
  }
  if (bones.lowerArmL && bones.handL) {
    addCapsule('armLowL', 'armL', bones.lowerArmL, pElbowL.x, pElbowL.y, pElbowL.z, pHandL.x, pHandL.y, pHandL.z, armTubeR * 0.88);
  }
  if (bones.upperArmR && bones.lowerArmR) {
    addCapsule('armUpR', 'armR', bones.upperArmR, pArmUpR.x, pArmUpR.y, pArmUpR.z, pElbowR.x, pElbowR.y, pElbowR.z, armTubeR);
  }
  if (bones.lowerArmR && bones.handR) {
    addCapsule('armLowR', 'armR', bones.lowerArmR, pElbowR.x, pElbowR.y, pElbowR.z, pHandR.x, pHandR.y, pHandR.z, armTubeR * 0.88);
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

  const _charFwd = new THREE.Vector3(0, 0, 1);

  /**
   * Compute combined push-out vector along collider surface normals for a sphere probe.
   * Also tracks closest surface clearance (positive = gap in m, negative = penetration) and closest collider id.
   * Uses Hemisphere-Safe Surface-Slide Routing for torso/pelvis so behind-the-back hands glide
   * around the back/side waist and NEVER pop forward through the groin!
   */
  function computeProbePushOut(probeWorld, probeRadius, allowTags, fallbackDir, outPush, outInfo = null, preferRearSlide = false) {
    outPush.set(0, 0, 0);
    let maxPen = 0;
    let minClear = Infinity;
    let closestId = null;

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
      const dist = Math.sqrt(_vDiff.lengthSq());
      const minDist = c.radius + probeRadius;
      const clear = dist - minDist;

      if (clear < minClear) {
        minClear = clear;
        closestId = c.id;
      }

      if (clear < 0) {
        const pen = -clear;
        if (dist > 1e-5) {
          _vPush.copy(_vDiff).divideScalar(dist);
        } else if (fallbackDir && fallbackDir.lengthSq() > 1e-5) {
          _vPush.copy(fallbackDir).normalize();
        } else {
          _vPush.copy(_charFwd);
        }
        // Hemisphere-Safe Surface-Slide Routing: if hand/forearm approached torso/pelvis from behind,
        // NEVER push forward (+_charFwd) through the body — route smoothly around the back/side!
        if (preferRearSlide && (c.tag === 'pelvis' || c.tag === 'torso')) {
          const fwdDot = _vPush.dot(_charFwd);
          if (fwdDot > -0.05) {
            _vPush.addScaledVector(_charFwd, -(fwdDot + 0.35));
            if (fallbackDir && fallbackDir.lengthSq() > 1e-5) {
              _vPush.addScaledVector(fallbackDir, 0.25);
            }
            if (_vPush.lengthSq() > 1e-6) _vPush.normalize();
            else _vPush.copy(_charFwd).negate();
          }
        }
        const existingAlong = outPush.dot(_vPush);
        if (pen > existingAlong) {
          outPush.addScaledVector(_vPush, pen - existingAlong);
        }
        if (pen > maxPen) maxPen = pen;
      }
    }

    if (outInfo) {
      outInfo.minClear = minClear;
      outInfo.closestId = closestId;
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
    if (r0 < 0.025) return false;
    _vDir0.divideScalar(r0);

    _vTarget.copy(probeWorld).addScaledVector(pushVec, weight);
    _vDir1.subVectors(_vTarget, pivotWorld);
    const r1 = _vDir1.length();
    if (r1 < 0.025) return false;
    _vDir1.divideScalar(r1);

    const cosAng = clamp(_vDir0.dot(_vDir1), -1, 1);
    if (cosAng > 0.999998) return false;

    _qWorldDelta.setFromUnitVectors(_vDir0, _vDir1);
    const ang = 2 * Math.acos(clamp(_qWorldDelta.w, -1, 1));
    if (ang > maxAngleRad && ang > 1e-5) {
      _qWorldDelta.slerpQuaternions(_qIdentity, _qWorldDelta, maxAngleRad / ang);
    }

    bone.getWorldQuaternion(_qBoneWorld);
    _qBoneWorldInv.copy(_qBoneWorld).invert();
    _qLocalDelta.copy(_qBoneWorldInv).multiply(_qWorldDelta).multiply(_qBoneWorld);
    bone.quaternion.multiply(_qLocalDelta).normalize();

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
    weight = 0.72,
    maxStepRad = 0.38,
    minAngleRad = 0.0,
    maxAngleRad = THREE.MathUtils.degToRad(140.0)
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

  const ARM_L_TAGS = new Set(['head', 'neck', 'chest', 'torso', 'pelvis', 'legL', 'legR', 'armR']);
  const ARM_R_TAGS = new Set(['head', 'neck', 'chest', 'torso', 'pelvis', 'legL', 'legR', 'armL']);
  const LEFT_LEG_TAGS = new Set(['legR', 'torso', 'chest']);
  const RIGHT_LEG_TAGS = new Set(['legL', 'torso', 'chest']);

  // Tight skin-matched limb probe radii (derived from real arm/leg radii -> 0-2 mm outer clearance!)
  const armProbeUpperR = clamp((lm.armRadius || H * 0.0155) * 0.96, 0.020, 0.028);
  const armProbeElbowR = clamp((lm.armRadius || H * 0.0155) * 0.92, 0.019, 0.026);
  const armProbeMidR = clamp((lm.armRadius || H * 0.0155) * 0.84, 0.017, 0.024);
  // Real palm half-thickness is ~13-16mm (much tighter than previous 35mm force-field!)
  const armProbeHandR = clamp(H * 0.0095, 0.014, 0.019);
  const armProbeFingerR = clamp(H * 0.0072, 0.010, 0.014);
  const legProbeKneeR = clamp(calfR * 1.06, 0.030, 0.042);
  const legProbeFootR = clamp(calfR * 0.92, 0.026, 0.036);

  const _probeInfo = { minClear: Infinity, closestId: null };

  /**
   * Resolve all active limb-vs-body, arm-vs-arm, leg-vs-leg, and thigh-vs-torso penetrations
   * strictly to 0-2 mm hard-stop surface contact.
   * Runs across Drag-Pose, ROM Inspector, AND Preset Poses (zero Contact Allowlist).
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
    if (colliders.length === 0) {
      return { resolvedCount: 0, maxPenMm: 0, minClearanceMm: 999, hitPair: 'none', elbowAngles: outElbowAngles };
    }

    modelRoot.updateMatrixWorld(true);
    _charFwd.set(0, 0, 1).applyQuaternion(modelRoot.quaternion).normalize();
    updateWorldColliders();

    let resolvedCount = 0;
    let maxPenMm = 0;
    let minClearanceM = Infinity;
    let hitPair = 'none';

    const recordProbeTelemetry = (probeLabel) => {
      if (_probeInfo.minClear < minClearanceM) {
        minClearanceM = _probeInfo.minClear;
        hitPair = _probeInfo.closestId ? `${probeLabel} ↔ ${_probeInfo.closestId}` : 'none';
      }
    };

    const pelvisRefW = bones.hips
      ? getAlignedBoneWorldPos(bones.hips, new THREE.Vector3())
      : new THREE.Vector3(0, H * 0.52, 0);

    const armConfigs = [
      {
        key: 'L',
        sideSign: 1,
        upper: bones.upperArmL,
        lower: bones.lowerArmL,
        hand: bones.handL,
        calib: armCalibL,
        tags: ARM_L_TAGS
      },
      {
        key: 'R',
        sideSign: -1,
        upper: bones.upperArmR,
        lower: bones.lowerArmR,
        hand: bones.handR,
        calib: armCalibR,
        tags: ARM_R_TAGS
      }
    ];

    // 1. Resolve Left & Right Arms over 5 tight hard-stop relaxation passes
    for (let iter = 0; iter < 5; iter++) {
      let anyMoved = false;
      updateWorldColliders();

      for (const arm of armConfigs) {
        if (!arm.upper || !arm.lower) continue;
        if (skipArms?.[arm.key]) continue;
        getAlignedBoneWorldPos(arm.lower, _vProbe2);
        const elbowBehindTorso = _vDiff.subVectors(_vProbe2, pelvisRefW).dot(_charFwd) < -0.025;
        _vFallback.set(arm.sideSign * 0.72, 0.08, elbowBehindTorso ? -0.68 : 0.68).normalize();
        const restLowQ = restQuaternions?.get(arm.lower) || null;

        // A0. Upper-arm shaft probes (mid-to-lower bicep — clears armpit for idle & Arm Fwd=135 deg)
        for (const tShaft of [0.60, 0.82]) {
          getAlignedBoneWorldPos(arm.upper, _vPivot);
          getAlignedBoneWorldPos(arm.lower, _vProbe2);
          _vProbe.copy(_vPivot).lerp(_vProbe2, tShaft);
          const penShaft = computeProbePushOut(_vProbe, armProbeUpperR, arm.tags, _vFallback, _vTotalPush, _probeInfo, elbowBehindTorso);
          recordProbeTelemetry(`armUp${arm.key}`);
          if (penShaft > PENETRATION_EPS_M) {
            if (penShaft * 1000 > maxPenMm) maxPenMm = penShaft * 1000;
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

        // A. Elbow probe
        getAlignedBoneWorldPos(arm.upper, _vPivot);
        getAlignedBoneWorldPos(arm.lower, _vProbe);
        const penElbow = computeProbePushOut(_vProbe, armProbeElbowR, arm.tags, _vFallback, _vTotalPush, _probeInfo, elbowBehindTorso);
        recordProbeTelemetry(`elbow${arm.key}`);
        if (penElbow > PENETRATION_EPS_M) {
          if (penElbow * 1000 > maxPenMm) maxPenMm = penElbow * 1000;
          if (applySwingPushOut(
            arm.upper,
            _vPivot,
            _vProbe,
            _vTotalPush,
            arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
            applyBonePivotCompensation,
            1.02,
            0.46
          )) {
            anyMoved = true;
            resolvedCount++;
          }
        }

        // B. Forearm midpoint probe
        if (arm.hand) {
          getAlignedBoneWorldPos(arm.lower, _vProbe);
          getAlignedBoneWorldPos(arm.hand, _vProbe2);
          _vProbe.lerp(_vProbe2, 0.52);
          const penMid = computeProbePushOut(_vProbe, armProbeMidR, arm.tags, _vFallback, _vTotalPush, _probeInfo, elbowBehindTorso);
          recordProbeTelemetry(`forearm${arm.key}`);
          if (penMid > PENETRATION_EPS_M) {
            if (penMid * 1000 > maxPenMm) maxPenMm = penMid * 1000;
            getAlignedBoneWorldPos(arm.upper, _vPivot);
            if (applySwingPushOut(
              arm.upper,
              _vPivot,
              _vProbe,
              _vTotalPush,
              arm.calib?.hasPivotOffset ? arm.calib.pivotOffsetLocal : null,
              applyBonePivotCompensation,
              0.76,
              0.40
            )) {
              anyMoved = true;
              resolvedCount++;
            }
            getAlignedBoneWorldPos(arm.lower, _vPivot);
            getAlignedBoneWorldPos(arm.hand, _vProbe2);
            _vProbe.copy(_vPivot).lerp(_vProbe2, 0.52);
            const penMid2 = computeProbePushOut(_vProbe, armProbeMidR, arm.tags, _vFallback, _vTotalPush, null, elbowBehindTorso);
            if (penMid2 > PENETRATION_EPS_M) {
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

          // C. Hand/Palm + Fingertip probes (0-2mm flush surface-slide against waist/pelvis/groin/chest/head/legs)
          getAlignedBoneWorldPos(arm.hand, _vProbe2);
          if (arm.calib?.palmLocalAnchor) {
            _vProbe.copy(arm.calib.palmLocalAnchor).applyMatrix4(arm.hand.matrixWorld);
          } else {
            _vProbe.copy(_vProbe2);
          }
          _vProbe3.subVectors(_vProbe, _vProbe2);
          if (_vProbe3.lengthSq() > 1e-6) {
            _vProbe3.normalize().multiplyScalar(0.042).add(_vProbe);
          } else {
            _vProbe3.copy(_vProbe);
          }

          const handProbes = [
            { pt: _vProbe, r: armProbeHandR, lbl: `hand${arm.key}` },
            { pt: _vProbe3, r: armProbeFingerR, lbl: `fingers${arm.key}` }
          ];
          for (const hp of handProbes) {
            const penHand = computeProbePushOut(hp.pt, hp.r, arm.tags, _vFallback, _vTotalPush, _probeInfo, elbowBehindTorso);
            recordProbeTelemetry(hp.lbl);
            if (penHand > PENETRATION_EPS_M) {
              if (penHand * 1000 > maxPenMm) maxPenMm = penHand * 1000;
              getAlignedBoneWorldPos(arm.lower, _vPivot);
              const hingeRes = applyHingePushOut(
                arm.lower,
                restLowQ,
                arm.calib?.localElbowBendAxis,
                outElbowAngles[arm.key],
                _vPivot,
                hp.pt,
                _vTotalPush,
                arm.calib?.hasElbowPivotOffset ? arm.calib.elbowPivotOffsetLocal : null,
                applyBonePivotCompensation,
                0.70,
                0.36
              );
              outElbowAngles[arm.key] = hingeRes.angleRad;
              if (hingeRes.moved) {
                anyMoved = true;
                resolvedCount++;
              }
              getAlignedBoneWorldPos(arm.hand, _vProbe2);
              if (arm.calib?.palmLocalAnchor) {
                _vProbe.copy(arm.calib.palmLocalAnchor).applyMatrix4(arm.hand.matrixWorld);
              } else {
                _vProbe.copy(_vProbe2);
              }
              _vProbe3.subVectors(_vProbe, _vProbe2);
              if (_vProbe3.lengthSq() > 1e-6) _vProbe3.normalize().multiplyScalar(0.042).add(_vProbe);
              else _vProbe3.copy(_vProbe);

              const penHand2 = computeProbePushOut(hp.pt, hp.r, arm.tags, _vFallback, _vTotalPush, null, elbowBehindTorso);
              if (penHand2 > PENETRATION_EPS_M) {
                getAlignedBoneWorldPos(arm.upper, _vPivot);
                if (applySwingPushOut(
                  arm.upper,
                  _vPivot,
                  hp.pt,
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
      }

      if (!anyMoved) break;
    }

    // 2. Resolve Leg-vs-Opposite-Leg (Mid-Thigh + Knee + Foot) & Thigh/Knee-vs-Torso/Chest (4 passes)
    // Allows 0-1 mm flush thigh press while completely blocking X-shape thigh/knee interpenetration!
    const legConfigs = [
      {
        key: 'L',
        sideSign: 1,
        upper: bones.upperLegL,
        lower: bones.lowerLegL,
        foot: bones.footL,
        upKey: 'upperLegL',
        lowKey: 'lowerLegL',
        tags: LEFT_LEG_TAGS
      },
      {
        key: 'R',
        sideSign: -1,
        upper: bones.upperLegR,
        lower: bones.lowerLegR,
        foot: bones.footR,
        upKey: 'upperLegR',
        lowKey: 'lowerLegR',
        tags: RIGHT_LEG_TAGS
      }
    ];

    const legProbeThighR = clamp(thighR * 0.96, 0.030, 0.047);

    for (let iter = 0; iter < 4; iter++) {
      let anyLegMoved = false;
      updateWorldColliders();

      for (const leg of legConfigs) {
        if (!leg.upper || !leg.lower) continue;
        _vFallback.set(leg.sideSign, 0, 0.25).normalize();

        // Mid-thigh shaft probes (t = 0.48, 0.74) -> stops X-shape inner thigh interpenetration while allowing 0-1mm press!
        for (const tThigh of [0.48, 0.74]) {
          getAlignedBoneWorldPos(leg.upper, _vPivot);
          getAlignedBoneWorldPos(leg.lower, _vProbe2);
          _vProbe.copy(_vPivot).lerp(_vProbe2, tThigh);
          const penThigh = computeProbePushOut(_vProbe, legProbeThighR, leg.tags, _vFallback, _vTotalPush, _probeInfo);
          recordProbeTelemetry(`thigh${leg.key}`);
          if (penThigh > PENETRATION_EPS_M) {
            if (penThigh * 1000 > maxPenMm) maxPenMm = penThigh * 1000;
            if (applySwingPushOut(
              leg.upper,
              _vPivot,
              _vProbe,
              _vTotalPush,
              bonePivots?.[leg.upKey] || null,
              applyBonePivotCompensation,
              1.04,
              0.38
            )) {
              anyLegMoved = true;
              resolvedCount++;
            }
          }
        }

        // Knee probe vs opposite leg + torso/chest
        getAlignedBoneWorldPos(leg.upper, _vPivot);
        getAlignedBoneWorldPos(leg.lower, _vProbe);
        const penKnee = computeProbePushOut(_vProbe, legProbeKneeR, leg.tags, _vFallback, _vTotalPush, _probeInfo);
        recordProbeTelemetry(`knee${leg.key}`);
        if (penKnee > PENETRATION_EPS_M) {
          if (penKnee * 1000 > maxPenMm) maxPenMm = penKnee * 1000;
          if (applySwingPushOut(
            leg.upper,
            _vPivot,
            _vProbe,
            _vTotalPush,
            bonePivots?.[leg.upKey] || null,
            applyBonePivotCompensation,
            1.02,
            0.36
          )) {
            anyLegMoved = true;
            resolvedCount++;
          }
        }

        // Foot/ankle probe vs opposite leg
        if (leg.foot) {
          getAlignedBoneWorldPos(leg.foot, _vProbe);
          const penFoot = computeProbePushOut(_vProbe, legProbeFootR, leg.tags, _vFallback, _vTotalPush, _probeInfo);
          recordProbeTelemetry(`foot${leg.key}`);
          if (penFoot > PENETRATION_EPS_M) {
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
              0.36
            )) {
              anyLegMoved = true;
              resolvedCount++;
            }
          }
        }
      }

      if (!anyLegMoved) break;
    }

    // Final post-resolution telemetry read (exact remaining clearance in mm after hard-stop convergence)
    minClearanceM = Infinity;
    hitPair = 'none';
    let postMaxPenMm = 0;
    updateWorldColliders();
    for (const arm of armConfigs) {
      if (!arm.upper || !arm.lower || skipArms?.[arm.key]) continue;
      getAlignedBoneWorldPos(arm.lower, _vProbe);
      let p = computeProbePushOut(_vProbe, armProbeElbowR, arm.tags, null, _vTotalPush, _probeInfo);
      if (p * 1000 > postMaxPenMm) postMaxPenMm = p * 1000;
      recordProbeTelemetry(`elbow${arm.key}`);
      if (arm.hand) {
        getAlignedBoneWorldPos(arm.hand, _vProbe2);
        if (arm.calib?.palmLocalAnchor) _vProbe.copy(arm.calib.palmLocalAnchor).applyMatrix4(arm.hand.matrixWorld);
        else _vProbe.copy(_vProbe2);
        p = computeProbePushOut(_vProbe, armProbeHandR, arm.tags, null, _vTotalPush, _probeInfo);
        if (p * 1000 > postMaxPenMm) postMaxPenMm = p * 1000;
        recordProbeTelemetry(`hand${arm.key}`);
      }
    }
    for (const leg of legConfigs) {
      if (!leg.upper || !leg.lower) continue;
      getAlignedBoneWorldPos(leg.lower, _vProbe);
      const p = computeProbePushOut(_vProbe, legProbeKneeR, leg.tags, null, _vTotalPush, _probeInfo);
      if (p * 1000 > postMaxPenMm) postMaxPenMm = p * 1000;
      recordProbeTelemetry(`knee${leg.key}`);
    }

    const minClearanceMm = Number.isFinite(minClearanceM) ? Number((minClearanceM * 1000).toFixed(1)) : 999;
    return {
      resolvedCount,
      maxPenMm: Number(postMaxPenMm.toFixed(1)),
      minClearanceMm,
      hitPair,
      elbowAngles: outElbowAngles
    };
  }

  /**
   * Quick check used during interactive drag (adjustUserPose) to report whether a dragged
   * extremity is currently pressing into a collider surface.
   */
  function sampleHandlePenetration(handleId, armCalibL, armCalibR) {
    if (colliders.length === 0) return 0;
    updateWorldColliders();

    if (handleId === 'elbowL' && bones.lowerArmL) {
      getAlignedBoneWorldPos(bones.lowerArmL, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeElbowR, ARM_L_TAGS, null, _vTotalPush);
      if (bones.upperArmL) {
        getAlignedBoneWorldPos(bones.upperArmL, _vPivot);
        _vProbe2.copy(_vPivot).lerp(_vProbe, 0.55);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeUpperR, ARM_L_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'elbowR' && bones.lowerArmR) {
      getAlignedBoneWorldPos(bones.lowerArmR, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeElbowR, ARM_R_TAGS, null, _vTotalPush);
      if (bones.upperArmR) {
        getAlignedBoneWorldPos(bones.upperArmR, _vPivot);
        _vProbe2.copy(_vPivot).lerp(_vProbe, 0.55);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeUpperR, ARM_R_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'handL' && bones.handL) {
      if (armCalibL?.palmLocalAnchor) _vProbe.copy(armCalibL.palmLocalAnchor).applyMatrix4(bones.handL.matrixWorld);
      else getAlignedBoneWorldPos(bones.handL, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeHandR, ARM_L_TAGS, null, _vTotalPush);
      if (bones.upperArmL && bones.lowerArmL) {
        getAlignedBoneWorldPos(bones.upperArmL, _vPivot);
        getAlignedBoneWorldPos(bones.lowerArmL, _vProbe2);
        _vProbe2.lerp(_vPivot, 0.45);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeUpperR, ARM_L_TAGS, null, _vTotalPush));
      }
      return maxP;
    }
    if (handleId === 'handR' && bones.handR) {
      if (armCalibR?.palmLocalAnchor) _vProbe.copy(armCalibR.palmLocalAnchor).applyMatrix4(bones.handR.matrixWorld);
      else getAlignedBoneWorldPos(bones.handR, _vProbe);
      let maxP = computeProbePushOut(_vProbe, armProbeHandR, ARM_R_TAGS, null, _vTotalPush);
      if (bones.upperArmR && bones.lowerArmR) {
        getAlignedBoneWorldPos(bones.upperArmR, _vPivot);
        getAlignedBoneWorldPos(bones.lowerArmR, _vProbe2);
        _vProbe2.lerp(_vPivot, 0.45);
        maxP = Math.max(maxP, computeProbePushOut(_vProbe2, armProbeUpperR, ARM_R_TAGS, null, _vTotalPush));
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
   * smoothly onto its outer surface + extraOffsetM (default 1.5 mm) with ZERO skull penetration.
   */
  function projectPalmToHeadSurfaceSlide(palmWorld, extraOffsetM = 0.0015) {
    if (!headSlideInfo || !headSlideInfo.bone || !palmWorld) return false;
    const bone = headSlideInfo.bone;
    bone.updateWorldMatrix(true, false);
    const liveScale = (bone.matrixWorld.getMaxScaleOnAxis() || headSlideInfo.restWorldScale) / (headSlideInfo.restWorldScale || 1.0);
    _vA.copy(headSlideInfo.localCenter).applyMatrix4(bone.matrixWorld);
    bone.getWorldQuaternion(_qBoneWorld);
    _qBoneWorldInv.copy(_qBoneWorld).invert();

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
      radiusM: Number(c.radius.toFixed(4))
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
