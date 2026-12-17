import * as THREE from 'three';

// ======================================================
// Isolated Per-GLB Skeleton & Safe Pose Adapter
// ======================================================
// Rules enforced by design:
// 1. Each loaded GLB has its own completely isolated boneMap, restQuaternion, restPosition.
// 2. Supports Honey Select 2 (cf_J_*) by default + Blender/VRM/Mixamo bone name mapping.
// 3. NEVER touches or rotates any finger bones (locked strictly to restQuaternion).
// 4. Locks shoulder bones (cf_J_Shoulder_L/R) to restQuaternion (max allowed delta <= ±4 deg).
// 5. NEVER uses setFromUnitVectors guessing formulas that fold arms into the torso.
// 6. Supports explicit 'rest' (T-Pose / bind pose) vs 'idle' (gentle breathing + subtle head motion).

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

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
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
      if (!headMesh && (lower === 'o_head' || lower.includes('head'))) {
        headMesh = obj;
      }
      if (!bodyMesh && (lower.includes('o_body') || lower === 'body')) {
        bodyMesh = obj;
      }
    }
  });

  // Also check Skeletons inside SkinnedMeshes in case any joints were not tagged isBone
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
        const bn = bName.toLowerCase();
        if (lowerAliases.includes(bn)) {
          found = bObj;
          break;
        }
      }
    }
    bones[role] = found;
  }

  const hasRig = rawBoneMap.size > 0;
  const totalHeight = meta.totalHeight || 1.65;

  // Snapshot head rest world center for fallback & shader sync
  const restHeadWorldPos = new THREE.Vector3(0, totalHeight * 0.88, 0);
  if (headMesh) {
    _tmpBox.setFromObject(headMesh);
    if (!_tmpBox.isEmpty()) {
      _tmpBox.getCenter(restHeadWorldPos);
    }
  } else if (bones.head) {
    bones.head.getWorldPosition(restHeadWorldPos);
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
      // Ironclad cap: shoulders never exceed ±4 deg (and stay locked in idle/rest)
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
    // Enforce finger lock & shoulder lock every frame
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
   * @param {string} poseMode - 'rest' (exact T-Pose / bind pose) or 'idle' (gentle breathing + subtle head sway)
   * @param {number} elapsed - elapsed time in seconds
   * @param {THREE.Vector2|null} mouseNDC - optional pointer coordinates for subtle head tracking
   */
  function update(poseMode, elapsed, mouseNDC = null) {
    if (!hasRig) {
      // Static / unrigged GLB fallback: keep completely stable in rest, tiny breathing scale in idle
      if (poseMode === 'rest') {
        modelRoot.rotation.set(0, 0, 0);
      } else {
        const sway = Math.sin(elapsed * 1.1) * 0.008;
        modelRoot.rotation.set(0, sway, 0);
      }
      return;
    }

    if (poseMode === 'rest') {
      resetToRestPose();
      return;
    }

    // Start from exact rest pose to avoid any quaternion drift
    resetToRestPose();

    // Gentle chest breathing on Spine02 / Spine03
    const breath = Math.sin(elapsed * 1.65);
    const breathSub = Math.sin(elapsed * 0.82);

    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.018, breathSub * 0.010, 0);
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.022, 0, breathSub * 0.008);
    }

    // Subtle natural head & neck motion + gentle pointer look-at (strictly bounded)
    const lookYaw = mouseNDC ? clamp(mouseNDC.x * 0.10, -0.10, 0.10) : 0;
    const lookPitch = mouseNDC ? clamp(-mouseNDC.y * 0.06, -0.06, 0.06) : 0;

    if (bones.neck) {
      applySafeDeltaEuler(
        bones.neck,
        breath * 0.010 + lookPitch * 0.35,
        Math.sin(elapsed * 0.55) * 0.025 + lookYaw * 0.35,
        Math.sin(elapsed * 0.43) * 0.014
      );
    }
    if (bones.head) {
      applySafeDeltaEuler(
        bones.head,
        -breath * 0.008 + lookPitch * 0.65,
        Math.sin(elapsed * 0.62) * 0.032 + lookYaw * 0.65,
        Math.cos(elapsed * 0.48) * 0.018
      );
    }

    // Strictly lock shoulders & all fingers to restQuaternion
    lockProtectedBones();
  }

  /**
   * Returns world-space head center for Inspect camera & wooden mask attachment.
   * Priority:
   *  1. cf_J_Head bone world position (adjusted slightly toward visual face center if headMesh exists)
   *  2. o_head mesh Box3 center
   *  3. Fallback at 88% of total character height
   */
  function getHeadWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.head) {
      bones.head.getWorldPosition(out);
      // Verify bone world position is reasonable (within character height)
      if (out.y > totalHeight * 0.55 && out.y < totalHeight * 1.15) {
        return out;
      }
    }
    if (headMesh) {
      _tmpBox.setFromObject(headMesh);
      if (!_tmpBox.isEmpty()) {
        _tmpBox.getCenter(_tmpCenter);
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
