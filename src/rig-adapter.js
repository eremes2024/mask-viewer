import * as THREE from 'three';

// ======================================================
// Isolated Per-GLB Skeleton & Safe Pose Adapter
// ======================================================
// Rules enforced by design:
// 1. Each loaded GLB has its own isolated boneMap, restQuaternion, restPosition, restScale.
// 2. Separate arm-tuning profiles for 'normal' (student_01.glb) and 'mask' (student_01_mask.glb)
//    so approved mask-form shoulders & arms are preserved 100%.
// 3. Locks ALL finger bones and ALL shoulder/deltoid-helper bones on mask form strictly to rest pose.
// 4. Computes arm-lowering & elbow-bend axes from REAL bone vectors in local space (no axis guessing).
// 5. Compensates vertical Armature shoulder-bone offset (e.g. student_01_mask.glb) around true shoulder.
// 6. Fixes Deltoid Pinch / bulge on static normal form (student_01.glb) using non-negative arm pivot
//    offset, C2 quintic deltoid blend, 64-deg relaxed drop (6 deg gentler), and 13-deg forward elbow bend.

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
const LOCKED_SHOULDER_REGEX = /(shoulder|clavicle|armup01_dam|armup01_s)/i;
const STATIC_ARM_SKIP_REGEX = /(head|hair|eye|lash|glasses|megane|tooth|tang|skirt|bot_|shorts|panst|shoes|sneak|pump)/i;

// Separate per-form Idle arm profiles (mask form keeps approved shoulder & upper-arm angles 100%)
const FORM_ARM_PROFILES = {
  mask: {
    targetAngleFromDownDeg: 20.0,  // Preserved approved mask-form upper arm clearance (~70 deg drop)
    shoulderShareDeg: 0.0,         // Mask shoulders locked 100% at restQuaternion
    elbowForwardBendDeg: 13.0,     // Previous 8 deg + 5 deg gentle forward relaxation
    staticDropDeg: 70.0
  },
  normal: {
    targetAngleFromDownDeg: 26.0,  // 6 deg gentler drop (64 deg from T-pose) to eliminate deltoid pinch
    shoulderShareDeg: 3.0,         // Gentle 3 deg shoulder-cap slope only if rigged normal GLB is loaded
    elbowForwardBendDeg: 13.0,     // Previous 8 deg + 5 deg gentle forward relaxation
    staticDropDeg: 64.0            // 6 deg gentler than 70 deg -> smooth rounded deltoid, zero pinch
  }
};

const _tmpEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new THREE.Quaternion();
const _tmpQuatB = new THREE.Quaternion();
const _tmpBox = new THREE.Box3();
const _tmpCenter = new THREE.Vector3();
const _tmpV = new THREE.Vector3();
const _tmpBonePosA = new THREE.Vector3();
const _tmpBonePosB = new THREE.Vector3();
const _tmpVecA = new THREE.Vector3();
const _tmpVecB = new THREE.Vector3();
const _tmpVecC = new THREE.Vector3();
const _tmpInvMat = new THREE.Matrix4();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// C2 Quintic smoothstep (zero 1st & 2nd derivative at endpoints -> eliminates deltoid crease/pinch)
function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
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
 * Compute the exact local-space rotation axes to lower an upper arm from its real rest vector
 * (shoulder -> elbow) toward world -Y and bend the elbow forward (+Z), plus any anatomical pivot
 * offset if the GLB's Armature shoulder bone is vertically displaced from the skinned shoulder mesh.
 */
function computeArmLocalCalibration(upperArmBone, lowerArmBone, shoulderBone, workShoulderNode, profile) {
  if (!upperArmBone || !lowerArmBone) return null;

  upperArmBone.getWorldPosition(_tmpBonePosA);
  lowerArmBone.getWorldPosition(_tmpBonePosB);

  const worldArmDir = _tmpVecA.subVectors(_tmpBonePosB, _tmpBonePosA);
  const armLen = worldArmDir.length();
  if (armLen < 1e-4) return null;
  worldArmDir.divideScalar(armLen);

  const worldDown = _tmpVecB.set(0, -1, 0);
  const currentAngleFromDown = Math.acos(clamp(worldArmDir.dot(worldDown), -1, 1));
  const targetAngleFromDown = THREE.MathUtils.degToRad(profile.targetAngleFromDownDeg);
  const shoulderShareRad = THREE.MathUtils.degToRad(profile.shoulderShareDeg || 0);
  const totalDropRad = Math.max(0, currentAngleFromDown - targetAngleFromDown);
  const upperArmDropRad = Math.max(0, totalDropRad - shoulderShareRad);

  const worldDropAxis = _tmpVecC.crossVectors(worldArmDir, worldDown);
  if (worldDropAxis.lengthSq() < 1e-6) return null;
  worldDropAxis.normalize();

  upperArmBone.getWorldQuaternion(_tmpQuat);
  const localDropAxis = worldDropAxis.clone().applyQuaternion(_tmpQuat.clone().invert()).normalize();

  let localShoulderDropAxis = null;
  if (shoulderBone && shoulderShareRad > 1e-4) {
    shoulderBone.getWorldQuaternion(_tmpQuatB);
    localShoulderDropAxis = worldDropAxis.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }

  // Exact local forward-bend axis for elbow: cross(worldArmDir, worldForward(+Z))
  const worldForward = new THREE.Vector3(0, 0, 1);
  const worldForwardAxis = new THREE.Vector3().crossVectors(worldArmDir, worldForward);
  if (worldForwardAxis.lengthSq() > 1e-6) {
    worldForwardAxis.normalize();
  } else {
    worldForwardAxis.set(0, 1, 0);
  }
  lowerArmBone.getWorldQuaternion(_tmpQuatB);
  const localElbowBendAxis = worldForwardAxis.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();

  // Detect vertical shoulder bone offset relative to skinned mesh shoulder (e.g. student_01_mask.glb)
  const pivotOffsetLocal = new THREE.Vector3(0, 0, 0);
  if (workShoulderNode && upperArmBone.parent) {
    workShoulderNode.getWorldPosition(_tmpVecB);
    const dyWorld = _tmpVecB.y - _tmpBonePosA.y;
    if (Math.abs(dyWorld) > 0.03 && Math.abs(dyWorld) < 0.35) {
      const targetWorldPivot = new THREE.Vector3(_tmpBonePosA.x, _tmpVecB.y, _tmpBonePosA.z);
      _tmpInvMat.copy(upperArmBone.parent.matrixWorld).invert();
      const boneInParent = _tmpBonePosA.clone().applyMatrix4(_tmpInvMat);
      const trueInParent = targetWorldPivot.clone().applyMatrix4(_tmpInvMat);
      pivotOffsetLocal.subVectors(trueInParent, boneInParent);
    }
  }

  return {
    neededDropRad: upperArmDropRad,
    shoulderShareRad,
    elbowBendRad: THREE.MathUtils.degToRad(profile.elbowForwardBendDeg),
    localDropAxis,
    localShoulderDropAxis,
    localElbowBendAxis,
    pivotOffsetLocal,
    hasPivotOffset: pivotOffsetLocal.lengthSq() > 1e-6
  };
}

/**
 * For unskinned static T-Pose GLB models (e.g. student_01.glb), precompute smooth anatomical
 * relaxed-arm Idle vertex buffers with zero deltoid bulge/pinch:
 * - Pivot sits at shoulderPivotX = 0.0715 * H and blend starts at blendStartX = 0.0720 * H
 *   so every rotated vertex has outward rx >= 0 (never pushed upward into a shoulder bump).
 * - Uses C2 quintic smootherstep over a wide 16cm deltoid transition zone + gentler 64-deg drop
 *   + gentle 3-deg outer shoulder slope + 13-deg forward elbow bend.
 */
function buildStaticTPoseRelaxer(modelRoot, totalHeight, profile) {
  modelRoot.updateMatrixWorld(true);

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
    const posAttr = obj.geometry?.attributes?.position;
    if (!posAttr || !(posAttr.array instanceof Float32Array)) return;
    candidateMeshes.push(obj);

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

  if (maxArmAbsX < totalHeight * 0.30 || candidateMeshes.length === 0) {
    return null;
  }

  const dropRad = THREE.MathUtils.degToRad(profile.staticDropDeg);
  const elbowBendRad = THREE.MathUtils.degToRad(profile.elbowForwardBendDeg);
  const shoulderSlopeRad = THREE.MathUtils.degToRad(3.0);

  const pivotY = armSampleCount > 0 ? (armYSum / armSampleCount) : (totalHeight * 0.818);
  const pivotZ = armSampleCount > 0 ? (armZSum / armSampleCount) : -0.015;

  // Place pivot slightly inside blendStartX so rx = |x| - shoulderPivotX is ALWAYS >= 0 (no upward bulge!)
  const collarPivotX = totalHeight * 0.052;    // ~0.086m
  const shoulderPivotX = totalHeight * 0.0715; // ~0.118m
  const blendStartX = totalHeight * 0.0720;    // ~0.119m
  const blendFullX = totalHeight * 0.168;      // ~0.277m (wide 15.8cm C2 deltoid transition -> zero pinch)
  const elbowStartX = totalHeight * 0.218;     // ~0.360m
  const elbowFullX = totalHeight * 0.268;      // ~0.442m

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
      if (ax <= collarPivotX) continue;

      const side = _tmpV.x >= 0 ? 1 : -1;
      const vyWeight = smoothstep(bandYMin, bandYMin + totalHeight * 0.038, _tmpV.y);
      if (vyWeight <= 1e-4) continue;

      let wx = _tmpV.x;
      let wy = _tmpV.y;
      let wz = _tmpV.z;

      // 1. Subtle 3-deg outer shoulder-cap slope so collarbone flows smoothly into deltoid
      const wSlope = smootherstep(collarPivotX, totalHeight * 0.095, ax) * vyWeight;
      if (wSlope > 1e-4) {
        const cx = side * collarPivotX;
        const srx = wx - cx;
        const sry = wy - pivotY;
        const sAng = -side * shoulderSlopeRad * wSlope;
        const cs = Math.cos(sAng);
        const ss = Math.sin(sAng);
        wx = cx + (srx * cs - sry * ss);
        wy = pivotY + (srx * ss + sry * cs);
      }

      // 2. Main C2 quintic deltoid-to-arm drop (64 deg) + 13 deg forward elbow bend
      const wShoulder = smootherstep(blendStartX, blendFullX, ax) * vyWeight;
      if (wShoulder > 1e-4) {
        const px = side * shoulderPivotX;
        let rx = wx - px;
        let ry = wy - pivotY;
        let rz = wz - pivotZ;

        const wElbow = smootherstep(elbowStartX, elbowFullX, ax) * vyWeight;
        if (wElbow > 1e-4) {
          const elbowPivotRelX = side * (elbowStartX - shoulderPivotX);
          const ex = rx - elbowPivotRelX;
          const ez = rz;
          const angY = -side * elbowBendRad * wElbow;
          const cy = Math.cos(angY);
          const sy = Math.sin(angY);
          rx = elbowPivotRelX + (ex * cy + ez * sy);
          rz = -ex * sy + ez * cy;
        }

        const angZ = -side * dropRad * wShoulder;
        const cz = Math.cos(angZ);
        const sz = Math.sin(angZ);
        const nx = rx * cz - ry * sz;
        const ny = rx * sz + ry * cz;

        wx = px + nx;
        wy = pivotY + ny;
        wz = pivotZ + rz;
      }

      _tmpV.set(wx, wy, wz).applyMatrix4(_tmpInvMat);
      const base = i * 3;
      idleArray[base] = _tmpV.x;
      idleArray[base + 1] = _tmpV.y;
      idleArray[base + 2] = _tmpV.z;
      modified = true;
    }

    if (modified) {
      const restNormals = mesh.geometry.attributes.normal
        ? new Float32Array(mesh.geometry.attributes.normal.array)
        : null;

      posAttr.array.set(idleArray);
      posAttr.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      const idleNormals = mesh.geometry.attributes.normal
        ? new Float32Array(mesh.geometry.attributes.normal.array)
        : null;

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
  const formKey = meta.formKey === 'mask' ? 'mask' : 'normal';
  const armProfile = FORM_ARM_PROFILES[formKey] || FORM_ARM_PROFILES.normal;

  const rawBoneMap = new Map();
  const restQuaternions = new Map();
  const restPositions = new Map();
  const restScales = new Map();
  const fingerBones = new Set();
  const lockedShoulderBones = new Set();
  let headMesh = null;
  let bodyMesh = null;
  let workShoulderL = null;
  let workShoulderR = null;

  modelRoot.updateMatrixWorld(true);

  modelRoot.traverse((obj) => {
    const nm = obj.name || '';
    if (nm === 'f_t_shoulder_L(work)') workShoulderL = obj;
    if (nm === 'f_t_shoulder_R(work)') workShoulderR = obj;

    if (obj.isBone || obj.type === 'Bone') {
      if (nm && !rawBoneMap.has(nm)) {
        rawBoneMap.set(nm, obj);
      }
      restQuaternions.set(obj, obj.quaternion.clone());
      restPositions.set(obj, obj.position.clone());
      restScales.set(obj, obj.scale.clone());

      if (FINGER_REGEX.test(nm)) fingerBones.add(obj);
      if (LOCKED_SHOULDER_REGEX.test(nm)) lockedShoulderBones.add(obj);
    }
    if (obj.isMesh) {
      const lower = nm.toLowerCase();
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
        const nm = bone.name || '';
        if (nm && !rawBoneMap.has(nm)) {
          rawBoneMap.set(nm, bone);
        }
        if (!restQuaternions.has(bone)) {
          restQuaternions.set(bone, bone.quaternion.clone());
          restPositions.set(bone, bone.position.clone());
          restScales.set(bone, bone.scale.clone());
        }
        if (FINGER_REGEX.test(nm)) fingerBones.add(bone);
        if (LOCKED_SHOULDER_REGEX.test(nm)) lockedShoulderBones.add(bone);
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
  const staticTPoseRelaxer = !hasRig ? buildStaticTPoseRelaxer(modelRoot, totalHeight, armProfile) : null;

  // Compute exact real-vector arm calibrations in local space of cf_J_ArmUp00_L/R
  const armCalibL = hasRig
    ? computeArmLocalCalibration(bones.upperArmL, bones.lowerArmL, bones.shoulderL, workShoulderL, armProfile)
    : null;
  const armCalibR = hasRig
    ? computeArmLocalCalibration(bones.upperArmR, bones.lowerArmR, bones.shoulderR, workShoulderR, armProfile)
    : null;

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

  function applySafeDeltaEuler(bone, rx, ry, rz) {
    if (!bone || fingerBones.has(bone) || lockedShoulderBones.has(bone)) return;
    const restQ = restQuaternions.get(bone);
    if (!restQ) return;

    _tmpEuler.set(rx, ry, rz, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    bone.quaternion.copy(restQ).multiply(_tmpQuat);
  }

  function applyCalibratedArmDrop(shoulderBone, upperArmBone, lowerArmBone, calib, breathWave) {
    if (!upperArmBone || !calib || calib.neededDropRad < 0.05) return;
    const restQ = restQuaternions.get(upperArmBone);
    const restP = restPositions.get(upperArmBone);
    if (!restQ || !restP) return;

    // Only apply gentle 2-4 deg shoulder-cap share on normal form if rigged (mask form stays 0 deg locked!)
    if (formKey === 'normal' && shoulderBone && calib.localShoulderDropAxis && calib.shoulderShareRad > 1e-4) {
      const restShQ = restQuaternions.get(shoulderBone);
      if (restShQ) {
        _tmpQuat.setFromAxisAngle(calib.localShoulderDropAxis, calib.shoulderShareRad);
        shoulderBone.quaternion.copy(restShQ).multiply(_tmpQuat);
      }
    }

    const dropAngle = Math.max(0, calib.neededDropRad - breathWave * 0.014);
    _tmpQuat.setFromAxisAngle(calib.localDropAxis, dropAngle);
    upperArmBone.quaternion.copy(restQ).multiply(_tmpQuat);

    if (calib.hasPivotOffset) {
      const rotatedDelta = _tmpVecA.copy(calib.pivotOffsetLocal).applyQuaternion(_tmpQuat);
      upperArmBone.position.copy(restP).add(calib.pivotOffsetLocal).sub(rotatedDelta);
    }

    if (lowerArmBone) {
      const restLowQ = restQuaternions.get(lowerArmBone);
      if (restLowQ) {
        _tmpQuatB.setFromAxisAngle(calib.localElbowBendAxis, calib.elbowBendRad);
        lowerArmBone.quaternion.copy(restLowQ).multiply(_tmpQuatB);
      }
    }
  }

  function resetToRestPose() {
    for (const [bone, q] of restQuaternions.entries()) {
      bone.quaternion.copy(q);
    }
    for (const [bone, p] of restPositions.entries()) {
      bone.position.copy(p);
    }
    for (const [bone, s] of restScales.entries()) {
      bone.scale.copy(s);
    }
    if (staticTPoseRelaxer) {
      staticTPoseRelaxer.apply('rest');
    }
    modelRoot.rotation.set(0, 0, 0);
  }

  function lockProtectedBones() {
    for (const fb of fingerBones) {
      const rq = restQuaternions.get(fb);
      const rp = restPositions.get(fb);
      const rs = restScales.get(fb);
      if (rq) fb.quaternion.copy(rq);
      if (rp) fb.position.copy(rp);
      if (rs) fb.scale.copy(rs);
    }
    for (const sb of lockedShoulderBones) {
      // Allow only the subtle 3-deg normal-form shoulder share on cf_J_Shoulder_L/R when rigged
      if (formKey === 'normal' && (sb === bones.shoulderL || sb === bones.shoulderR)) continue;
      const rq = restQuaternions.get(sb);
      const rp = restPositions.get(sb);
      const rs = restScales.get(sb);
      if (rq) sb.quaternion.copy(rq);
      if (rp) sb.position.copy(rp);
      if (rs) sb.scale.copy(rs);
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

    resetToRestPose();

    const breath = Math.sin(elapsed * 1.7);
    const swaySlow = Math.sin(elapsed * 0.72);
    const swayCos = Math.cos(elapsed * 0.58);

    // 1. Subtle torso & chest breathing
    if (bones.spine01) {
      applySafeDeltaEuler(bones.spine01, breath * 0.008, swaySlow * 0.010, swayCos * 0.006);
    }
    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.022, swaySlow * 0.012, 0);
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.026, 0, swayCos * 0.008);
    }

    // 2. Natural relaxed Idle arms (separate normal/mask profiles + real local axes + 13 deg forward elbow)
    applyCalibratedArmDrop(bones.shoulderL, bones.upperArmL, bones.lowerArmL, armCalibL, breath);
    applyCalibratedArmDrop(bones.shoulderR, bones.upperArmR, bones.lowerArmR, armCalibR, breath);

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

    // 4. Enforce lock on all fingers & protected shoulder bones
    lockProtectedBones();
  }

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
    formKey,
    hasRig,
    hasStaticArmRelaxer: !!staticTPoseRelaxer,
    hasShoulderPivotComp: !!(armCalibL?.hasPivotOffset || armCalibR?.hasPivotOffset),
    boneCount: rawBoneMap.size,
    rawBoneMap,
    bones,
    restQuaternions,
    restPositions,
    restScales,
    fingerBones,
    shoulderBones: lockedShoulderBones,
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
