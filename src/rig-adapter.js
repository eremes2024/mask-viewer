import * as THREE from 'three';

// ======================================================
// Isolated Per-GLB Skeleton & Safe Pose Adapter
// ======================================================
// Rules enforced by design:
// 1. Each loaded GLB has its own completely isolated boneMap, restQuaternion, restPosition.
// 2. Supports Honey Select 2 (cf_J_*) by default + Blender/VRM/Mixamo bone name mapping.
// 3. NEVER touches or rotates any finger bones (locked strictly to restQuaternion).
// 4. Locks ALL shoulder bones (cf_J_Shoulder_L/R, cf_J_ShoulderIK_*, cf_J_Shoulder02_*,
//    cf_s_Shoulder*, cf_d_Shoulder*) 100% to restQuaternion (0 deg in Idle) to prevent shoulder collapse.
// 5. Lowers cf_J_ArmUp00_L/R by 58 deg (55-62 deg range) with zero twist, and counter-rotates
//    deltoid damping bone cf_J_ArmUp01_dam_L/R by ~46% to eliminate deltoid pinch/bumps.
// 6. Bends elbow cf_J_ArmLow01_L/R forward gently by 8 deg (6-10 deg range).
// 7. For unskinned static T-Pose GLBs (e.g. student_01.glb), precomputes a smooth anatomical
//    58-deg relaxed-arm Idle state (with sleeves & wrist accessories) and toggles cleanly with Rest Pose.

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
  upperArmDamL: ['cf_J_ArmUp01_dam_L', 'cf_J_ArmUp01_L', 'cf_s_ArmUp00_L'],
  upperArmDamR: ['cf_J_ArmUp01_dam_R', 'cf_J_ArmUp01_R', 'cf_s_ArmUp00_R'],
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
const STATIC_ARM_SKIP_REGEX = /(head|hair|eye|lash|glasses|megane|tooth|tang|skirt|bot_|shorts|panst|shoes|sneak|pump)/i;

// Safe anatomical Idle arm angles (within 55-62 deg drop, 6-10 deg forward elbow bend)
const IDLE_ARM_DROP_RAD = THREE.MathUtils.degToRad(58.0);
const IDLE_DELTOID_COUNTER_RATIO = 0.46; // Counter-rotate cf_J_ArmUp01_dam_L/R to keep shoulder cap smooth
const IDLE_ELBOW_BEND_RAD = THREE.MathUtils.degToRad(8.0);

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();
const _tmpBox = new THREE.Box3();
const _tmpCenter = new THREE.Vector3();
const _tmpV = new THREE.Vector3();
const _tmpAxisZ = new THREE.Vector3();
const _tmpBonePosA = new THREE.Vector3();
const _tmpBonePosB = new THREE.Vector3();
const _tmpInvMat = new THREE.Matrix4();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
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
 * For unskinned static T-Pose GLB models (e.g. student_01.glb), precompute smooth anatomical
 * 58-deg relaxed-arm Idle vertex buffers (plus exact Rest T-Pose buffers) so both forms load
 * into matching relaxed standing Idle and can toggle Rest Pose (T-Pose) cleanly.
 */
function buildStaticTPoseRelaxer(modelRoot, totalHeight) {
  modelRoot.updateMatrixWorld(true);

  // Measure arm-band horizontal span to verify this static model is in T-Pose
  const bandYMin = totalHeight * 0.725;
  const bandYMax = totalHeight * 0.885;
  let maxArmAbsX = 0;
  let armYSum = 0;
  let armZSum = 0;
  let armSampleCount = 0;

  const candidateMeshes = [];
  modelRoot.traverse((obj) => {
    if (!obj.isMesh || obj.isSkinnedMesh) return;
    if (STATIC_ARM_SKIP_REGEX.test(obj.name || '')) return;
    if (!obj.geometry?.attributes?.position) return;
    candidateMeshes.push(obj);

    const posAttr = obj.geometry.attributes.position;
    const step = posAttr.count > 12000 ? 4 : 1;
    for (let i = 0; i < posAttr.count; i += step) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      if (_tmpV.y >= bandYMin && _tmpV.y <= bandYMax) {
        const ax = Math.abs(_tmpV.x);
        if (ax > maxArmAbsX) maxArmAbsX = ax;
        if (ax > totalHeight * 0.16 && ax < totalHeight * 0.34) {
          armYSum += _tmpV.y;
          armZSum += _tmpV.z;
          armSampleCount++;
        }
      }
    }
  });

  // Not a T-Pose static model if arm span is already narrow
  if (maxArmAbsX < totalHeight * 0.30 || candidateMeshes.length === 0) {
    return null;
  }

  const pivotY = armSampleCount > 0 ? (armYSum / armSampleCount) : (totalHeight * 0.818);
  const pivotZ = armSampleCount > 0 ? (armZSum / armSampleCount) : -0.015;
  const shoulderPivotX = totalHeight * 0.080;  // ~0.132m (matches cf_J_ArmUp00_L/R)
  const blendStartX = totalHeight * 0.068;     // ~0.112m (outer collarbone/shoulder cap stays intact)
  const blendFullX = totalHeight * 0.140;      // ~0.231m (12cm smooth deltoid transition zone — zero pinch)
  const elbowStartX = totalHeight * 0.220;     // ~0.363m
  const elbowFullX = totalHeight * 0.265;      // ~0.437m

  const entries = [];

  for (const mesh of candidateMeshes) {
    const posAttr = mesh.geometry.attributes.position;
    const count = posAttr.count;
    const restArray = new Float32Array(posAttr.array.length);
    restArray.set(posAttr.array);
    const idleArray = new Float32Array(posAttr.array.length);
    idleArray.set(posAttr.array);

    _tmpInvMat.copy(mesh.matrixWorld).invert();
    let modified = false;

    for (let i = 0; i < count; i++) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      if (_tmpV.y < bandYMin || _tmpV.y > bandYMax) continue;

      const ax = Math.abs(_tmpV.x);
      if (ax <= blendStartX) continue;

      const side = _tmpV.x >= 0 ? 1 : -1;
      // Smooth vertical falloff near lower sleeve/armpit boundary so torso/ribcage never tears
      const vyWeight = smoothstep(bandYMin, bandYMin + totalHeight * 0.035, _tmpV.y);
      const wShoulder = smoothstep(blendStartX, blendFullX, ax) * vyWeight;
      if (wShoulder <= 1e-4) continue;

      const px = side * shoulderPivotX;
      let rx = _tmpV.x - px;
      let ry = _tmpV.y - pivotY;
      let rz = _tmpV.z - pivotZ;

      // 1. Subtle forward elbow bend (8 deg) on forearm/wrist before lowering arm
      const wElbow = smoothstep(elbowStartX, elbowFullX, ax) * vyWeight;
      if (wElbow > 1e-4) {
        const elbowPivotRelX = side * (elbowStartX - shoulderPivotX);
        const ex = rx - elbowPivotRelX;
        const ez = rz;
        const angY = -side * IDLE_ELBOW_BEND_RAD * wElbow;
        const cy = Math.cos(angY);
        const sy = Math.sin(angY);
        rx = elbowPivotRelX + (ex * cy + ez * sy);
        rz = -ex * sy + ez * cy;
      }

      // 2. Lower arm smoothly by 58 deg around Z axis (zero twist, smooth deltoid blend)
      const angZ = -side * IDLE_ARM_DROP_RAD * wShoulder;
      const cz = Math.cos(angZ);
      const sz = Math.sin(angZ);
      const nx = rx * cz - ry * sz;
      const ny = rx * sz + ry * cz;

      _tmpV.set(px + nx, pivotY + ny, pivotZ + rz).applyMatrix4(_tmpInvMat);
      const base = i * 3;
      idleArray[base] = _tmpV.x;
      idleArray[base + 1] = _tmpV.y;
      idleArray[base + 2] = _tmpV.z;
      modified = true;
    }

    if (modified) {
      // Precompute normals for both states so lighting on sleeves/arms stays crisp
      const restNormals = mesh.geometry.attributes.normal
        ? new Float32Array(mesh.geometry.attributes.normal.array)
        : null;

      posAttr.array.set(idleArray);
      posAttr.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      const idleNormals = mesh.geometry.attributes.normal
        ? new Float32Array(mesh.geometry.attributes.normal.array)
        : null;

      // Restore rest initially until update() applies active mode
      posAttr.array.set(restArray);
      posAttr.needsUpdate = true;
      if (restNormals && mesh.geometry.attributes.normal) {
        mesh.geometry.attributes.normal.array.set(restNormals);
        mesh.geometry.attributes.normal.needsUpdate = true;
      }

      entries.push({ mesh, restArray, idleArray, restNormals, idleNormals });
    }
  }

  if (entries.length === 0) return null;

  let currentMode = 'rest';
  return {
    apply(mode) {
      const target = mode === 'rest' ? 'rest' : 'idle';
      if (target === currentMode) return;
      currentMode = target;
      for (const e of entries) {
        const posAttr = e.mesh.geometry.attributes.position;
        posAttr.array.set(target === 'idle' ? e.idleArray : e.restArray);
        posAttr.needsUpdate = true;
        const nrmAttr = e.mesh.geometry.attributes.normal;
        const srcNrm = target === 'idle' ? e.idleNormals : e.restNormals;
        if (nrmAttr && srcNrm) {
          nrmAttr.array.set(srcNrm);
          nrmAttr.needsUpdate = true;
        }
      }
    }
  };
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

  // For unskinned static T-Pose models (like student_01.glb), build smooth anatomical arm relaxer
  const staticTPoseRelaxer = !hasRig ? buildStaticTPoseRelaxer(modelRoot, totalHeight) : null;

  // Detect whether rigged upper arms are in horizontal T-Pose at rest
  let armsAreTPose = false;
  let leftArmDownSignZ = -1;
  let rightArmDownSignZ = 1;
  if (bones.upperArmL && bones.lowerArmL && bones.upperArmR && bones.lowerArmR) {
    bones.upperArmL.getWorldPosition(_tmpBonePosA);
    bones.lowerArmL.getWorldPosition(_tmpBonePosB);
    const dxL = _tmpBonePosB.x - _tmpBonePosA.x;
    const dyL = _tmpBonePosB.y - _tmpBonePosA.y;
    armsAreTPose = Math.abs(dxL) > Math.abs(dyL) * 2.0;

    // Verify local Z axis direction in world space so arm lowers toward -Y
    _tmpAxisZ.set(0, 0, 1).transformDirection(bones.upperArmL.matrixWorld);
    leftArmDownSignZ = (_tmpAxisZ.z >= 0 ? -1 : 1) * (dxL >= 0 ? 1 : -1);
    _tmpAxisZ.set(0, 0, 1).transformDirection(bones.upperArmR.matrixWorld);
    rightArmDownSignZ = (_tmpAxisZ.z >= 0 ? 1 : -1) * (dxL >= 0 ? 1 : -1);
  }

  // Snapshot accurate face/head center offset relative to cf_J_Head so Inspect frames chin + face
  const restHeadWorldPos = new THREE.Vector3(0, totalHeight * 0.88, 0);
  let headBoneToFaceOffsetY = -0.075;
  if (headMesh) {
    computeAccurateMeshWorldBox(headMesh, _tmpBox);
    if (!_tmpBox.isEmpty()) {
      _tmpBox.getCenter(restHeadWorldPos);
      restHeadWorldPos.y -= (_tmpBox.max.y - _tmpBox.min.y) * 0.06;
    }
  }
  if (bones.head) {
    bones.head.getWorldPosition(_tmpBonePosA);
    if (_tmpBonePosA.y > totalHeight * 0.55 && _tmpBonePosA.y < totalHeight * 1.15) {
      headBoneToFaceOffsetY = clamp(restHeadWorldPos.y - _tmpBonePosA.y, -0.14, 0.06);
    }
  }

  // Safely apply a local delta rotation relative to the bone's own restQuaternion
  // Strictly refuses to rotate ANY finger bone or ANY shoulder bone
  function applySafeDeltaEuler(bone, rx, ry, rz) {
    if (!bone || fingerBones.has(bone) || shoulderBones.has(bone)) return;
    const restQ = restQuaternions.get(bone);
    if (!restQ) return;

    _tmpEuler.set(rx, ry, rz, 'XYZ');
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
    if (staticTPoseRelaxer) {
      staticTPoseRelaxer.apply('rest');
    }
    modelRoot.rotation.set(0, 0, 0);
  }

  function lockProtectedBones() {
    // Strictly lock ALL finger bones & ALL shoulder bones (including cf_J_Shoulder02_s, cf_s_Shoulder*, cf_d_Shoulder*)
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
      if (staticTPoseRelaxer) {
        staticTPoseRelaxer.apply(poseMode === 'rest' ? 'rest' : 'idle');
      }
      if (poseMode === 'rest') {
        modelRoot.rotation.set(0, 0, 0);
      } else {
        modelRoot.rotation.set(0, Math.sin(elapsed * 0.95) * 0.012, 0);
      }
      return;
    }

    if (poseMode === 'rest') {
      resetToRestPose();
      return;
    }

    // Start from exact restQuaternion every frame to prevent cumulative drift
    resetToRestPose();

    const breath = Math.sin(elapsed * 1.7);
    const swaySlow = Math.sin(elapsed * 0.72);
    const swayCos = Math.cos(elapsed * 0.58);

    // 1. Subtle torso & chest breathing
    if (bones.spine01) {
      applySafeDeltaEuler(bones.spine01, breath * 0.008, swaySlow * 0.010, swayCos * 0.006);
    }
    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.024, swaySlow * 0.012, 0);
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.028, 0, swayCos * 0.008);
    }

    // 2. Relaxed Idle Arms (58 deg drop from T-Pose, zero twist, smooth deltoid damping, 8 deg elbow bend)
    //    All shoulder bones stay 100% locked at restQuaternion!
    if (armsAreTPose) {
      const dropRad = IDLE_ARM_DROP_RAD - breath * 0.016;

      if (bones.upperArmL) {
        applySafeDeltaEuler(bones.upperArmL, 0, -0.035, leftArmDownSignZ * dropRad);
      }
      if (bones.upperArmR) {
        applySafeDeltaEuler(bones.upperArmR, 0, 0.035, rightArmDownSignZ * dropRad);
      }

      // Counter-rotate deltoid damping bones (cf_J_ArmUp01_dam_L/R) ~46% back toward shoulder cap
      // so the deltoid stays rounded and smooth with zero shoulder collapse or pinch bump
      if (bones.upperArmDamL) {
        applySafeDeltaEuler(bones.upperArmDamL, 0, 0, -leftArmDownSignZ * dropRad * IDLE_DELTOID_COUNTER_RATIO);
      }
      if (bones.upperArmDamR) {
        applySafeDeltaEuler(bones.upperArmDamR, 0, 0, -rightArmDownSignZ * dropRad * IDLE_DELTOID_COUNTER_RATIO);
      }

      // Gentle forward elbow bend (8 deg) — no twist, no inward fold
      if (bones.lowerArmL) {
        applySafeDeltaEuler(bones.lowerArmL, 0, -IDLE_ELBOW_BEND_RAD, 0);
      }
      if (bones.lowerArmR) {
        applySafeDeltaEuler(bones.lowerArmR, 0, IDLE_ELBOW_BEND_RAD, 0);
      }
    }

    // 3. Natural neck & head micro-motion + gentle pointer look-at
    const lookYaw = mouseNDC ? clamp(mouseNDC.x * 0.13, -0.13, 0.13) : 0;
    const lookPitch = mouseNDC ? clamp(-mouseNDC.y * 0.07, -0.07, 0.07) : 0;

    if (bones.neck) {
      applySafeDeltaEuler(
        bones.neck,
        breath * 0.012 + lookPitch * 0.35,
        Math.sin(elapsed * 0.55) * 0.028 + lookYaw * 0.35,
        Math.sin(elapsed * 0.44) * 0.016
      );
    }
    if (bones.head) {
      applySafeDeltaEuler(
        bones.head,
        -breath * 0.010 + Math.sin(elapsed * 0.85) * 0.016 + lookPitch * 0.65,
        Math.sin(elapsed * 0.62) * 0.042 + lookYaw * 0.65,
        Math.cos(elapsed * 0.48) * 0.020
      );
    }

    // 4. Enforce ironclad lock on ALL shoulder & finger bones
    lockProtectedBones();
  }

  /**
   * Returns world-space face/head center for Inspect camera & wooden mask attachment.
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
    hasStaticArmRelaxer: !!staticTPoseRelaxer,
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
