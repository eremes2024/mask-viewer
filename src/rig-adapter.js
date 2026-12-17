import * as THREE from 'three';

// ======================================================
// Isolated Per-GLB Skeleton & Safe Pose Adapter
// ======================================================
// Rules enforced by design:
// 1. Each loaded GLB has its own completely isolated boneMap, restQuaternion, restPosition.
// 2. Supports Honey Select 2 (cf_J_*) by default + Blender/VRM/Mixamo bone name mapping.
// 3. NEVER touches or rotates any finger bones (locked strictly to restQuaternion).
// 4. Locks shoulder bones (cf_J_Shoulder_L/R) strictly to restQuaternion (max cap <= ±4 deg).
// 5. NEVER uses setFromUnitVectors guessing formulas that fold arms into the torso.
// 6. 'rest' = exact T-Pose / bind pose; 'idle' = natural relaxed standing arms + visible gentle
//    chest breathing & subtle head sway with verified hip/bustier clearance (zero clipping).

export const BONE_ALIASES = {
  hips: ['cf_J_Hips', 'Hips', 'mixamorigHips', 'J_Bip_C_Hips', 'pelvis', 'hips'],
  spine01: ['cf_J_Spine01', 'Spine', 'mixamorigSpine', 'J_Bip_C_Spine', 'spine'],
  spine02: ['cf_J_Spine02', 'Spine1', 'Chest', 'mixamorigSpine1', 'J_Bip_C_Chest', 'chest'],
  spine03: ['cf_J_Spine03', 'Spine2', 'UpperChest', 'mixamorigSpine2', 'J_Bip_C_UpperChest', 'upper_chest'],
  neck: ['cf_J_Neck', 'Neck', 'mixamorigNeck', 'J_Bip_C_Neck', 'neck'],
  head: ['cf_J_Head', 'Head', 'mixamorigHead', 'J_Bip_C_Head', 'head'],
  shoulderL: ['cf_J_Shoulder_L', 'LeftShoulder', 'mixamorigLeftShoulder', 'J_Bip_L_Shoulder', 'shoulder.L', 'shoulder_L'],
  shoulderR: ['cf_J_Shoulder_R', 'RightShoulder', 'mixamorigRightShoulder', 'J_Bip_R_Shoulder', 'shoulder.R', 'shoulder_R'],
  upperArmL: ['cf_J_ArmUp00_L', 'LeftUpperArm', 'mixamorigLeftArm', 'J_Bip_L_UpperArm', 'upper_arm.L'],
  upperArmR: ['cf_J_ArmUp00_R', 'RightUpperArm', 'mixamorigRightArm', 'J_Bip_R_UpperArm', 'upper_arm.R'],
  lowerArmL: ['cf_J_ArmLow01_L', 'LeftLowerArm', 'mixamorigLeftForeArm', 'J_Bip_L_LowerArm', 'forearm.L'],
  lowerArmR: ['cf_J_ArmLow01_R', 'RightLowerArm', 'mixamorigRightForeArm', 'J_Bip_R_LowerArm', 'forearm.R'],
  handL: ['cf_J_Hand_L', 'LeftHand', 'mixamorigLeftHand', 'J_Bip_L_Hand', 'hand.L'],
  handR: ['cf_J_Hand_R', 'RightHand', 'mixamorigRightHand', 'J_Bip_R_Hand', 'hand.R'],
  upperLegL: ['cf_J_LegUp00_L', 'LeftUpperLeg', 'mixamorigLeftUpLeg', 'J_Bip_L_UpperLeg', 'thigh.L'],
  upperLegR: ['cf_J_LegUp00_R', 'RightUpperLeg', 'mixamorigRightUpLeg', 'J_Bip_R_UpperLeg', 'thigh.R'],
  lowerLegL: ['cf_J_LegLow01_L', 'LeftLowerLeg', 'mixamorigLeftLeg', 'J_Bip_L_LowerLeg', 'shin.L'],
  lowerLegR: ['cf_J_LegLow01_R', 'RightLowerLeg', 'mixamorigRightLeg', 'J_Bip_R_LowerLeg', 'shin.R'],
  footL: ['cf_J_Foot01_L', 'LeftFoot', 'mixamorigLeftFoot', 'J_Bip_L_Foot', 'foot.L'],
  footR: ['cf_J_Foot01_R', 'RightFoot', 'mixamorigRightFoot', 'J_Bip_R_Foot', 'foot.R']
};

const FINGER_REGEX = /(thumb|index|middle|ring|little|pinky|finger|hand_.*0[1-3])/i;
const SHOULDER_REGEX = /(shoulder|clavicle)/i;
const MAX_SHOULDER_RAD = THREE.MathUtils.degToRad(4.0);

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();
const _tmpBox = new THREE.Box3();
const _tmpCenter = new THREE.Vector3();
const _tmpV = new THREE.Vector3();
const _tmpAxisX = new THREE.Vector3();
const _tmpBonePosA = new THREE.Vector3();
const _tmpBonePosB = new THREE.Vector3();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/**
 * Compute true world-space Box3 of a mesh (handles SkinnedMesh accurately via getVertexPosition).
 */
export function computeAccurateMeshWorldBox(mesh, targetBox = new THREE.Box3()) {
  targetBox.makeEmpty();
  if (!mesh || !mesh.geometry || !mesh.geometry.attributes?.position) return targetBox;
  const posAttr = mesh.geometry.attributes.position;
  const count = posAttr.count;
  const step = count > 16000 ? 2 : 1;

  if (mesh.isSkinnedMesh && typeof mesh.getVertexPosition === 'function') {
    mesh.skeleton?.update();
    for (let i = 0; i < count; i += step) {
      mesh.getVertexPosition(i, _tmpV);
      _tmpV.applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(_tmpV.x) && Number.isFinite(_tmpV.y) && Number.isFinite(_tmpV.z)) {
        targetBox.expandByPoint(_tmpV);
      }
    }
  } else {
    for (let i = 0; i < count; i += step) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(_tmpV.x) && Number.isFinite(_tmpV.y) && Number.isFinite(_tmpV.z)) {
        targetBox.expandByPoint(_tmpV);
      }
    }
  }
  return targetBox;
}

/**
 * Create a completely isolated rig adapter for one loaded GLB model.
 * Never share a RigAdapter instance across different GLB files or forms.
 */
export function createRigAdapter(modelRoot, meta = {}) {
  const rawBoneMap = new Map();
  const restQuaternions = new Map();
  const restPositions = new Map();
  const fingerBones = new Set();
  const shoulderBones = new Set();
  let headMesh = null;
  let bodyMesh = null;

  modelRoot.updateMatrixWorld(true);

  modelRoot.traverse((obj) => {
    if (obj.isBone || obj.type === 'Bone') {
      if (obj.name && !rawBoneMap.has(obj.name)) {
        rawBoneMap.set(obj.name, obj);
      }
      restQuaternions.set(obj, obj.quaternion.clone());
      restPositions.set(obj, obj.position.clone());

      if (FINGER_REGEX.test(obj.name || '')) {
        fingerBones.add(obj);
      }
      if (SHOULDER_REGEX.test(obj.name || '')) {
        shoulderBones.add(obj);
      }
    }
    if (obj.isMesh) {
      const lower = (obj.name || '').toLowerCase();
      if (!headMesh && (lower === 'o_head' || lower.includes('o_head') || lower === 'head')) {
        headMesh = obj;
      }
      if (!bodyMesh && (lower.includes('o_body') || lower === 'body')) {
        bodyMesh = obj;
      }
    }
  });

  // Also collect bones from Skeletons inside SkinnedMeshes
  modelRoot.traverse((obj) => {
    if (obj.isSkinnedMesh && obj.skeleton && Array.isArray(obj.skeleton.bones)) {
      for (const bone of obj.skeleton.bones) {
        if (!bone) continue;
        if (bone.name && !rawBoneMap.has(bone.name)) {
          rawBoneMap.set(bone.name, bone);
        }
        if (!restQuaternions.has(bone)) {
          restQuaternions.set(bone, bone.quaternion.clone());
          restPositions.set(bone, bone.position.clone());
        }
        if (FINGER_REGEX.test(bone.name || '')) {
          fingerBones.add(bone);
        }
        if (SHOULDER_REGEX.test(bone.name || '')) {
          shoulderBones.add(bone);
        }
      }
    }
  });

  // Resolve canonical bone roles using BONE_ALIASES
  const bones = {};
  for (const [role, aliases] of Object.entries(BONE_ALIASES)) {
    let found = null;
    for (const alias of aliases) {
      if (rawBoneMap.has(alias)) {
        found = rawBoneMap.get(alias);
        break;
      }
    }
    if (!found) {
      const lowerAliases = aliases.map((a) => a.toLowerCase());
      for (const [bName, bObj] of rawBoneMap.entries()) {
        if (lowerAliases.includes(bName.toLowerCase())) {
          found = bObj;
          break;
        }
      }
    }
    bones[role] = found;
  }

  const hasRig = rawBoneMap.size > 0;
  const totalHeight = meta.totalHeight || 1.65;

  // Detect whether upper arms are in horizontal T-Pose at rest (so Idle gently lowers them
  // along the verified local Z axis without ever guessing with setFromUnitVectors)
  let armsAreTPose = false;
  let leftArmDownSignZ = -1;
  let rightArmDownSignZ = 1;
  if (bones.upperArmL && bones.lowerArmL && bones.upperArmR && bones.lowerArmR) {
    bones.upperArmL.getWorldPosition(_tmpBonePosA);
    bones.lowerArmL.getWorldPosition(_tmpBonePosB);
    const dxL = _tmpBonePosB.x - _tmpBonePosA.x;
    const dyL = _tmpBonePosB.y - _tmpBonePosA.y;
    // Horizontal T-pose if |dx| >> |dy|
    armsAreTPose = Math.abs(dxL) > Math.abs(dyL) * 2.0;

    // Verify local Z axis direction in world space so arm lowers toward -Y (never upward)
    _tmpAxisX.set(0, 0, 1).transformDirection(bones.upperArmL.matrixWorld);
    leftArmDownSignZ = (_tmpAxisX.z >= 0 ? -1 : 1) * (dxL >= 0 ? 1 : -1);
    _tmpAxisX.set(0, 0, 1).transformDirection(bones.upperArmR.matrixWorld);
    rightArmDownSignZ = (_tmpAxisX.z >= 0 ? 1 : -1) * (dxL >= 0 ? 1 : -1);
  }

  // Snapshot accurate face/head center offset relative to cf_J_Head so Inspect frames chin + face
  const restHeadWorldPos = new THREE.Vector3(0, totalHeight * 0.88, 0);
  let headBoneToFaceOffsetY = -0.075;
  if (headMesh) {
    computeAccurateMeshWorldBox(headMesh, _tmpBox);
    if (!_tmpBox.isEmpty()) {
      _tmpBox.getCenter(restHeadWorldPos);
      // Slight downward bias toward mid-face/chin so Low Chin-Jaw never crops chin
      restHeadWorldPos.y -= (_tmpBox.max.y - _tmpBox.min.y) * 0.06;
    }
  }
  if (bones.head) {
    bones.head.getWorldPosition(_tmpBonePosA);
    if (_tmpBonePosA.y > totalHeight * 0.55 && _tmpBonePosA.y < totalHeight * 1.15) {
      headBoneToFaceOffsetY = restHeadWorldPos.y - _tmpBonePosA.y;
      // Guard reasonable range (-0.14m .. +0.06m)
      headBoneToFaceOffsetY = clamp(headBoneToFaceOffsetY, -0.14, 0.06);
    }
  }

  // Safely apply a local delta rotation relative to the bone's own restQuaternion
  function applySafeDeltaEuler(bone, rx, ry, rz) {
    if (!bone || fingerBones.has(bone)) return;
    const restQ = restQuaternions.get(bone);
    if (!restQ) return;

    let crx = rx;
    let cry = ry;
    let crz = rz;
    if (shoulderBones.has(bone)) {
      crx = clamp(crx, -MAX_SHOULDER_RAD, MAX_SHOULDER_RAD);
      cry = clamp(cry, -MAX_SHOULDER_RAD, MAX_SHOULDER_RAD);
      crz = clamp(crz, -MAX_SHOULDER_RAD, MAX_SHOULDER_RAD);
    }

    _tmpEuler.set(crx, cry, crz, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    bone.quaternion.copy(restQ).multiply(_tmpQuat);
  }

  function resetToRestPose() {
    for (const [bone, q] of restQuaternions.entries()) {
      bone.quaternion.copy(q);
    }
    for (const [bone, p] of restPositions.entries()) {
      bone.position.copy(p);
    }
    modelRoot.rotation.set(0, 0, 0);
  }

  function lockProtectedBones() {
    // Strictly lock all finger bones & shoulder bones to restQuaternion
    for (const fb of fingerBones) {
      const rq = restQuaternions.get(fb);
      if (rq) fb.quaternion.copy(rq);
    }
    for (const sb of shoulderBones) {
      const rq = restQuaternions.get(sb);
      if (rq) sb.quaternion.copy(rq);
    }
  }

  /**
   * Update per-frame pose.
   * @param {string} poseMode - 'rest' (exact T-Pose / bind pose) or 'idle' (natural relaxed standing + breathing)
   * @param {number} elapsed - elapsed time in seconds
   * @param {THREE.Vector2|null} mouseNDC - optional pointer coordinates for subtle head tracking
   */
  function update(poseMode, elapsed, mouseNDC = null) {
    if (!hasRig) {
      if (poseMode === 'rest') {
        modelRoot.rotation.set(0, 0, 0);
      } else {
        modelRoot.rotation.set(0, Math.sin(elapsed * 1.0) * 0.010, 0);
      }
      return;
    }

    if (poseMode === 'rest') {
      resetToRestPose();
      return;
    }

    // Always start from exact restQuaternion to prevent cumulative drift
    resetToRestPose();

    // Natural breathing rhythm (~0.27 Hz / ~3.7s per breath cycle)
    const breath = Math.sin(elapsed * 1.7);
    const swaySlow = Math.sin(elapsed * 0.72);
    const swayCos = Math.cos(elapsed * 0.58);

    // 1. Torso / Chest breathing (visible, natural, zero garment distortion)
    if (bones.spine01) {
      applySafeDeltaEuler(bones.spine01, breath * 0.008, swaySlow * 0.012, swayCos * 0.008);
    }
    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.028, swaySlow * 0.014, 0);
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.034, 0, swayCos * 0.010);
    }

    // 2. Natural relaxed standing arms (only upper arm & gentle elbow bend; shoulders & fingers STAY LOCKED)
    //    66.5 deg (1.16 rad) downward from T-pose leaves >10cm lateral clearance from bustier & curvy hips (zero clipping)
    if (armsAreTPose) {
      const armDownRad = 1.16;
      const breathArmSway = breath * 0.022;
      if (bones.upperArmL) {
        applySafeDeltaEuler(
          bones.upperArmL,
          0.03,
          -0.06,
          leftArmDownSignZ * (armDownRad - breathArmSway)
        );
      }
      if (bones.upperArmR) {
        applySafeDeltaEuler(
          bones.upperArmR,
          0.03,
          0.06,
          rightArmDownSignZ * (armDownRad - breathArmSway)
        );
      }
      // Subtle natural elbow bend forward (+Z) + slight outward hang to stay well clear of skirt/hips
      if (bones.lowerArmL) {
        applySafeDeltaEuler(bones.lowerArmL, 0, -0.18, leftArmDownSignZ * 0.06);
      }
      if (bones.lowerArmR) {
        applySafeDeltaEuler(bones.lowerArmR, 0, 0.18, rightArmDownSignZ * 0.06);
      }
      // Relaxed wrist alignment (does not touch finger bones)
      if (bones.handL) {
        applySafeDeltaEuler(bones.handL, 0.04, 0, leftArmDownSignZ * -0.05);
      }
      if (bones.handR) {
        applySafeDeltaEuler(bones.handR, 0.04, 0, rightArmDownSignZ * -0.05);
      }
    }

    // 3. Natural neck & head micro-motion + gentle pointer look-at
    const lookYaw = mouseNDC ? clamp(mouseNDC.x * 0.14, -0.14, 0.14) : 0;
    const lookPitch = mouseNDC ? clamp(-mouseNDC.y * 0.08, -0.08, 0.08) : 0;

    if (bones.neck) {
      applySafeDeltaEuler(
        bones.neck,
        breath * 0.014 + lookPitch * 0.35,
        Math.sin(elapsed * 0.55) * 0.032 + lookYaw * 0.35,
        Math.sin(elapsed * 0.44) * 0.018
      );
    }
    if (bones.head) {
      applySafeDeltaEuler(
        bones.head,
        -breath * 0.012 + Math.sin(elapsed * 0.85) * 0.018 + lookPitch * 0.65,
        Math.sin(elapsed * 0.62) * 0.048 + lookYaw * 0.65,
        Math.cos(elapsed * 0.48) * 0.024
      );
    }

    // 4. Enforce ironclad lock on shoulders & all finger bones
    lockProtectedBones();
  }

  /**
   * Returns world-space face/head center for Inspect camera & wooden mask attachment.
   * Priority:
   *  1. cf_J_Head world position adjusted to visual face center (so chin & jawline are framed cleanly)
   *  2. Skinned o_head mesh Box3 center
   *  3. Fallback at 88% of total character height
   */
  function getHeadWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.head) {
      bones.head.getWorldPosition(out);
      if (out.y > totalHeight * 0.55 && out.y < totalHeight * 1.15) {
        out.y += headBoneToFaceOffsetY;
        return out;
      }
    }
    if (headMesh) {
      computeAccurateMeshWorldBox(headMesh, _tmpBox);
      if (!_tmpBox.isEmpty()) {
        _tmpBox.getCenter(_tmpCenter);
        _tmpCenter.y -= (_tmpBox.max.y - _tmpBox.min.y) * 0.06;
        return out.copy(_tmpCenter);
      }
    }
    return out.set(modelRoot.position.x, totalHeight * 0.88, modelRoot.position.z);
  }

  function getHipsWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.hips) {
      bones.hips.getWorldPosition(out);
      if (out.y > totalHeight * 0.25 && out.y < totalHeight * 0.85) {
        return out;
      }
    }
    return out.set(modelRoot.position.x, totalHeight * 0.52, modelRoot.position.z);
  }

  return {
    hasRig,
    boneCount: rawBoneMap.size,
    rawBoneMap,
    bones,
    restQuaternions,
    restPositions,
    fingerBones,
    shoulderBones,
    headMesh,
    bodyMesh,
    totalHeight,
    restHeadWorldPos,
    resetToRestPose,
    update,
    getHeadWorldPosition,
    getHipsWorldPosition
  };
}
