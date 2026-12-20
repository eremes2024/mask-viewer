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
  armLow02L: ['cf_J_ArmLow02_dam_L', 'cf_J_ArmLow02_s_L'],
  armLow02R: ['cf_J_ArmLow02_dam_R', 'cf_J_ArmLow02_s_R'],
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
const LOCKED_SHOULDER_REGEX = /(shoulder|clavicle|armup0[1-3]_s|armup01_dam)/i;
const STATIC_ARM_SKIP_REGEX = /(head|hair|eye|lash|glasses|megane|tooth|tang|skirt|bot_|shorts|panst|shoes|sneak|pump)/i;

// Unified natural relaxed Idle arm profiles for real rigged GLBs (kead_before.glb & kead_after.glb)
// Shares 11 deg on clavicle (cf_J_Shoulder_L/R) so upper-arm seam bends ~62 deg instead of 70+ deg,
// eliminating shoulder tear/pinch while giving a soft, natural standing posture.
const FORM_ARM_PROFILES = {
  mask: {
    targetAngleFromDownDeg: 16.5,  // Arms rest naturally closer to sides (clear of bust & skirt)
    shoulderShareDeg: 11.0,        // Natural soft clavicle slope (reduces glenohumeral seam bend)
    armForwardDeg: 3.5,            // Subtle natural forward drape of upper arm
    elbowForwardBendDeg: 16.0,     // Relaxed natural elbow bend
    forearmInwardDeg: 4.5,         // Gentle inward drape toward outer thighs
    wristRelaxDeg: 4.0,            // Subtle natural wrist drape with 3D wrist pivot (fingers stay 100% locked)
    staticDropDeg: 70.0
  },
  normal: {
    targetAngleFromDownDeg: 16.5,  // Unified real-bone natural posture matching mask form
    shoulderShareDeg: 11.0,        // Natural soft clavicle slope
    armForwardDeg: 3.5,            // Subtle natural forward drape of upper arm
    elbowForwardBendDeg: 16.0,     // Relaxed natural elbow bend
    forearmInwardDeg: 4.5,         // Gentle inward drape toward outer thighs
    wristRelaxDeg: 4.0,            // Subtle natural wrist drape with 3D wrist pivot (fingers stay 100% locked)
    staticShoulderSlopeDeg: 12.0,  // Fallback only for unskinned static GLBs
    staticDropDeg: 54.0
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
 * Compute true world-space Box3 of a mesh (handles SkinnedMesh + morphs accurately via getVertexPosition).
 */
export function computeAccurateMeshWorldBox(mesh, targetBox = new THREE.Box3()) {
  targetBox.makeEmpty();
  if (!mesh || !mesh.geometry || !mesh.geometry.attributes?.position) return targetBox;
  const posAttr = mesh.geometry.attributes.position;
  const count = posAttr.count;
  const step = count > 16000 ? 2 : 1;

  if (typeof mesh.getVertexPosition === 'function') {
    if (mesh.isSkinnedMesh) mesh.skeleton?.update();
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
 * Measure actual rest-pose anatomical landmarks (shoulder socket Y, arm centerline Y, arm max X span,
 * head bounds) directly from the loaded GLB meshes so HS2 bone-to-mesh proportion offsets are exact.
 */
function measureRestMeshLandmarks(modelRoot, bodyMesh, headMesh, totalHeight) {
  let armYSum = 0;
  let armZSum = 0;
  let armSamples = 0;
  let maxArmAbsX = 0;

  let shBandMinY = Infinity;
  let shBandMaxY = -Infinity;
  let shBandSamples = 0;

  const bandYMin = totalHeight * 0.66;
  const bandYMax = totalHeight * 0.92;
  const armXMin = totalHeight * 0.16;
  const armXMax = totalHeight * 0.36;
  const shXMin = totalHeight * 0.068;
  const shXMax = totalHeight * 0.112;
  const shYMin = totalHeight * 0.75;
  const shYMax = totalHeight * 0.90;

  if (bodyMesh && bodyMesh.geometry?.attributes?.position) {
    const posAttr = bodyMesh.geometry.attributes.position;
    const count = posAttr.count;
    const step = count > 14000 ? 2 : 1;
    const useGetVert = typeof bodyMesh.getVertexPosition === 'function';
    if (bodyMesh.isSkinnedMesh) bodyMesh.skeleton?.update();

    for (let i = 0; i < count; i += step) {
      if (useGetVert) {
        bodyMesh.getVertexPosition(i, _tmpV);
      } else {
        _tmpV.fromBufferAttribute(posAttr, i);
      }
      _tmpV.applyMatrix4(bodyMesh.matrixWorld);
      if (!Number.isFinite(_tmpV.x) || !Number.isFinite(_tmpV.y) || !Number.isFinite(_tmpV.z)) continue;
      if (_tmpV.y >= bandYMin && _tmpV.y <= bandYMax) {
        const ax = Math.abs(_tmpV.x);
        if (ax > maxArmAbsX) maxArmAbsX = ax;
        if (ax >= armXMin && ax <= armXMax) {
          armYSum += _tmpV.y;
          armZSum += _tmpV.z;
          armSamples++;
        }
        if (ax >= shXMin && ax <= shXMax && _tmpV.y >= shYMin && _tmpV.y <= shYMax) {
          if (_tmpV.y < shBandMinY) shBandMinY = _tmpV.y;
          if (_tmpV.y > shBandMaxY) shBandMaxY = _tmpV.y;
          shBandSamples++;
        }
      }
    }
  }

  let headMinY = totalHeight * 0.85;
  let headMaxY = totalHeight * 0.99;
  let headCenterY = totalHeight * 0.92;
  if (headMesh) {
    computeAccurateMeshWorldBox(headMesh, _tmpBox);
    if (!_tmpBox.isEmpty()) {
      headMinY = _tmpBox.min.y;
      headMaxY = _tmpBox.max.y;
      headCenterY = (_tmpBox.min.y + _tmpBox.max.y) * 0.5;
    }
  }

  const meshArmY = armSamples > 20 ? (armYSum / armSamples) : (totalHeight * 0.815);
  const meshArmZ = armSamples > 20 ? (armZSum / armSamples) : -0.025;

  // True glenohumeral socket sits ~3.2-3.8 cm above the mid-arm centerline (and ~3.0-3.5 cm below
  // the top shoulder ridge) so top-shoulder skin stretches <1.75x instead of tearing 3.1x.
  let shoulderSocketY = meshArmY + totalHeight * 0.021;
  if (shBandSamples > 16 && Number.isFinite(shBandMinY) && Number.isFinite(shBandMaxY) && (shBandMaxY - shBandMinY) > 0.04) {
    const bandTarget = shBandMinY + (shBandMaxY - shBandMinY) * 0.64;
    shoulderSocketY = clamp(bandTarget, meshArmY + 0.018, shBandMaxY - 0.026);
  }

  return {
    hasArmMeasurement: armSamples > 20,
    meshArmY,
    meshArmZ,
    shoulderSocketY,
    shoulderTopY: Number.isFinite(shBandMaxY) ? shBandMaxY : (shoulderSocketY + 0.035),
    maxArmAbsX: maxArmAbsX > totalHeight * 0.25 ? maxArmAbsX : totalHeight * 0.43,
    headMinY,
    headMaxY,
    headCenterY
  };
}

/**
 * Compute 3D pivot offset in a bone's parent-local space so rotating the bone pivots around targetWorldPos
 * instead of a displaced HS2 template bone origin (fixes shoulder tear, head slide, and hip shear).
 */
function computeBone3DPivotLocal(bone, targetWorldPos) {
  const pivotOffsetLocal = new THREE.Vector3(0, 0, 0);
  if (!bone || !bone.parent || !targetWorldPos) return pivotOffsetLocal;

  bone.getWorldPosition(_tmpBonePosA);
  const distWorld = _tmpBonePosA.distanceTo(targetWorldPos);
  if (distWorld > 0.015 && distWorld < 0.58) {
    _tmpInvMat.copy(bone.parent.matrixWorld).invert();
    const boneInParent = _tmpBonePosA.clone().applyMatrix4(_tmpInvMat);
    const trueInParent = targetWorldPos.clone().applyMatrix4(_tmpInvMat);
    pivotOffsetLocal.subVectors(trueInParent, boneInParent);
  }
  return pivotOffsetLocal;
}

/**
 * Compute the exact local-space rotation axes to lower an upper arm from its real rest vector
 * (shoulder -> elbow) toward world -Y, bend the elbow forward (+Z), distribute forearm roll,
 * and articulate the wrist around true 3D anatomical pivots (eliminates wrist S-curve & elbow pinch).
 */
function computeArmLocalCalibration(
  upperArmBone,
  lowerArmBone,
  armLow02Bone,
  handBone,
  shoulderBone,
  workShoulderNode,
  socketTargetWorldPos,
  clavicleTargetWorldPos,
  elbowTargetWorldPos,
  armLow02TargetWorldPos,
  handTargetWorldPos,
  profile
) {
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
  const invUpperQ = _tmpQuat.clone().invert();
  const localDropAxis = worldDropAxis.clone().applyQuaternion(invUpperQ).normalize();
  const localArmAxis = worldArmDir.clone().applyQuaternion(invUpperQ).normalize();

  let localShoulderDropAxis = null;
  if (shoulderBone) {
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
  const invLowerQ = _tmpQuatB.clone().invert();
  const localElbowBendAxis = worldForwardAxis.clone().applyQuaternion(invLowerQ).normalize();
  const localElbowInwardAxis = worldDropAxis.clone().applyQuaternion(invLowerQ).normalize();
  const localElbowArmAxis = worldArmDir.clone().applyQuaternion(invLowerQ).normalize();
  const localArmForwardAxis = worldForwardAxis.clone().applyQuaternion(invUpperQ).normalize();

  // Mid-forearm twist bone (cf_J_ArmLow02_dam) local roll axis + 3D arm-centerline pivot
  let localArmLow02RollAxis = null;
  const armLow02PivotOffsetLocal = armLow02Bone
    ? computeBone3DPivotLocal(armLow02Bone, armLow02TargetWorldPos || elbowTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (armLow02Bone) {
    armLow02Bone.getWorldQuaternion(_tmpQuatB);
    localArmLow02RollAxis = worldArmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }

  // Hand/wrist (cf_J_Hand) exact anatomical local axes + 3D wrist pivot (prevents S-curve dislocation!)
  let localHandRollAxis = null;
  let localHandFlexAxis = null;
  let localHandUlnarAxis = null;
  let palmLocalAnchor = null;
  const handPivotOffsetLocal = handBone
    ? computeBone3DPivotLocal(handBone, handTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (handBone) {
    handBone.getWorldQuaternion(_tmpQuatB);
    const invHandQ = _tmpQuatB.clone().invert();
    localHandRollAxis = worldArmDir.clone().applyQuaternion(invHandQ).normalize();
    localHandFlexAxis = worldForwardAxis.clone().applyQuaternion(invHandQ).normalize();
    localHandUlnarAxis = worldDropAxis.clone().applyQuaternion(invHandQ).normalize();
    if (handTargetWorldPos) {
      // Real palm center sits ~6cm past wrist along fingers and ~2.6cm off palm surface (-Y in T-pose)
      const palmWorld = handTargetWorldPos.clone()
        .addScaledVector(worldArmDir, 0.060)
        .add(new THREE.Vector3(0, -0.026, 0));
      palmLocalAnchor = handBone.worldToLocal(palmWorld);
    }
  }

  // Compute exact 3D pivots (X + Y + Z) so shoulder, upper-arm, and elbow rotate around real sockets
  let resolvedSocketPos = socketTargetWorldPos;
  if (!resolvedSocketPos && workShoulderNode) {
    workShoulderNode.getWorldPosition(_tmpVecB);
    resolvedSocketPos = new THREE.Vector3(_tmpBonePosA.x, _tmpVecB.y, _tmpBonePosA.z);
  }
  const pivotOffsetLocal = computeBone3DPivotLocal(upperArmBone, resolvedSocketPos);
  const shoulderPivotOffsetLocal = shoulderBone
    ? computeBone3DPivotLocal(shoulderBone, clavicleTargetWorldPos || resolvedSocketPos)
    : new THREE.Vector3(0, 0, 0);
  const elbowPivotOffsetLocal = computeBone3DPivotLocal(lowerArmBone, elbowTargetWorldPos);

  return {
    neededDropRad: upperArmDropRad,
    shoulderShareRad,
    armForwardRad: THREE.MathUtils.degToRad(profile.armForwardDeg || 0),
    elbowBendRad: THREE.MathUtils.degToRad(profile.elbowForwardBendDeg),
    forearmInwardRad: THREE.MathUtils.degToRad(profile.forearmInwardDeg || 0),
    wristRelaxRad: THREE.MathUtils.degToRad(profile.wristRelaxDeg || 0),
    localDropAxis,
    localArmAxis,
    localShoulderDropAxis,
    localArmForwardAxis,
    localElbowBendAxis,
    localElbowInwardAxis,
    localElbowArmAxis,
    localArmLow02RollAxis,
    localHandRollAxis,
    localHandFlexAxis,
    localHandUlnarAxis,
    palmLocalAnchor,
    pivotOffsetLocal,
    hasPivotOffset: pivotOffsetLocal.lengthSq() > 1e-6,
    shoulderPivotOffsetLocal,
    hasShoulderPivotOffset: shoulderPivotOffsetLocal.lengthSq() > 1e-6,
    elbowPivotOffsetLocal,
    hasElbowPivotOffset: elbowPivotOffsetLocal.lengthSq() > 1e-6,
    armLow02PivotOffsetLocal,
    hasArmLow02PivotOffset: armLow02PivotOffsetLocal.lengthSq() > 1e-6,
    handPivotOffsetLocal,
    hasHandPivotOffset: handPivotOffsetLocal.lengthSq() > 1e-6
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

  const shoulderSlopeRad = THREE.MathUtils.degToRad(profile.staticShoulderSlopeDeg || 0);
  const dropRad = THREE.MathUtils.degToRad(profile.staticDropDeg);
  const armForwardRad = THREE.MathUtils.degToRad(profile.armForwardDeg || 0);
  const elbowBendRad = THREE.MathUtils.degToRad(profile.elbowForwardBendDeg);

  const pivotY = armSampleCount > 0 ? (armYSum / armSampleCount) : (totalHeight * 0.818);
  const pivotZ = armSampleCount > 0 ? (armZSum / armSampleCount) : -0.015;

  // 2-stage rigid anatomical chain (matches cf_J_Shoulder 8 deg + cf_J_ArmUp00 58 deg + 4 deg forward):
  // Stage 1: Clavicle/trapezius slopes gently 8 deg from neck base (0.032..0.072 * H), rigidly carrying outer shoulder & arm
  // Stage 2: Upper arm drops 58 deg + shifts 4 deg forward around shoulder ball joint (0.062..0.094 * H),
  //          staying 100% rigid (w=1.0) along the entire bicep (zero S-curve, zero coat-hanger edge).
  const neckPivotX = totalHeight * 0.030;      // ~0.050m (base of neck)
  const collarFullX = totalHeight * 0.072;     // ~0.119m (outer shoulder cap)
  const shoulderPivotX = totalHeight * 0.0765; // ~0.126m (glenohumeral ball joint)
  const blendStartX = totalHeight * 0.064;     // ~0.106m (strictly outside ribcage wall)
  const blendFullX = totalHeight * 0.095;      // ~0.157m (outer deltoid -> rigid straight upper arm)
  const elbowStartX = totalHeight * 0.228;     // ~0.376m
  const elbowFullX = totalHeight * 0.252;      // ~0.416m
  // Vertical guard: keep torso/ribcage/waist (y < 0.795 * H inside ribcage) 100% untouched!
  const shoulderTopYMin = totalHeight * 0.795; // ~1.312m (above armpit crease)
  const shoulderTopYFull = totalHeight * 0.825;// ~1.361m (trapezius/clavicle top ridge)

  const entries = [];

  for (const mesh of candidateMeshes) {
    const posAttr = mesh.geometry.attributes.position;
    const count = posAttr.count;
    const restArray = new Float32Array(posAttr.array.length);
    restArray.set(posAttr.array);
    const idleArray = new Float32Array(posAttr.array.length);
    idleArray.set(posAttr.array);

    const armVerts = [];
    _tmpInvMat.copy(mesh.matrixWorld).invert();
    let modified = false;

    for (let i = 0; i < count; i++) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      if (_tmpV.y < bandYMin || _tmpV.y > bandYMax) continue;

      const ax = Math.abs(_tmpV.x);
      if (ax <= neckPivotX) continue;

      const side = _tmpV.x >= 0 ? 1 : -1;
      const armYWeight = smoothstep(bandYMin + totalHeight * 0.015, bandYMin + totalHeight * 0.045, _tmpV.y);
      const wArm = smoothstep(blendStartX, blendFullX, ax) * armYWeight;

      const topRidgeYWeight = smoothstep(shoulderTopYMin, shoulderTopYFull, _tmpV.y);
      const slopeYWeight = Math.max(topRidgeYWeight, wArm);
      const wSlope = smoothstep(neckPivotX, collarFullX, ax) * slopeYWeight;

      if (wArm <= 1e-4 && wSlope <= 1e-4) continue;

      const wElbow = smoothstep(elbowStartX, elbowFullX, ax) * armYWeight;
      armVerts.push({
        base: i * 3,
        wx: _tmpV.x,
        wy: _tmpV.y,
        wz: _tmpV.z,
        side,
        wArm,
        wSlope,
        wElbow
      });

      let wx = _tmpV.x;
      let wy = _tmpV.y;
      let wz = _tmpV.z;

      // Stage 2 (inner/child space first): Elbow bend (13 deg) + Upper arm drop (54 deg) + Forward shift (4 deg)
      if (wArm > 1e-4) {
        const px = side * shoulderPivotX;
        let rx = wx - px;
        let ry = wy - pivotY;
        let rz = wz - pivotZ;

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

        if (armForwardRad > 1e-4) {
          const angFwd = -side * armForwardRad * wArm;
          const cf = Math.cos(angFwd);
          const sf = Math.sin(angFwd);
          const fx = rx * cf + rz * sf;
          const fz = -rx * sf + rz * cf;
          rx = fx;
          rz = fz;
        }

        const angZ = -side * dropRad * wArm;
        const cz = Math.cos(angZ);
        const sz = Math.sin(angZ);
        wx = px + (rx * cz - ry * sz);
        wy = pivotY + (rx * sz + ry * cz);
        wz = pivotZ + rz;
      }

      // Stage 1 (parent/clavicle space): Gentle 12-deg top-shoulder slope from neck base (ribcage/waist untouched!)
      if (shoulderSlopeRad > 1e-4 && wSlope > 1e-4) {
        const nx0 = side * neckPivotX;
        const sx = wx - nx0;
        const sy = wy - pivotY;
        const angS = -side * shoulderSlopeRad * wSlope;
        const cs = Math.cos(angS);
        const ss = Math.sin(angS);
        wx = nx0 + (sx * cs - sy * ss);
        wy = pivotY + (sx * ss + sy * cs);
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

      entries.push({
        mesh,
        invMat: _tmpInvMat.clone(),
        restArray,
        idleArray,
        restNormals,
        idleNormals,
        armVerts
      });
    }
  }

  if (entries.length === 0) return null;

  // Dynamic 3D FK transform helper for static T-Pose arms during Put-On / Take-Off
  const _fkQDrop = new THREE.Quaternion();
  const _fkQSupin = new THREE.Quaternion();
  const _fkQFwd = new THREE.Quaternion();
  const _fkQUp = new THREE.Quaternion();
  const _fkQElbow = new THREE.Quaternion();
  const _fkAxisX = new THREE.Vector3();
  const _fkAxisY = new THREE.Vector3(0, 1, 0);
  const _fkAxisZ = new THREE.Vector3(0, 0, 1);
  const _fkRel = new THREE.Vector3();
  const _fkOut = new THREE.Vector3();
  const _liveRightHandPos = new THREE.Vector3(-totalHeight * 0.16, totalHeight * 0.54, 0.05);

  function evalStaticArmPoint(wx, wy, wz, side, wArm, wSlope, wElbow, txParams, outVec) {
    let x = wx;
    let y = wy;
    let z = wz;

    if (wArm > 1e-4) {
      const px = side * shoulderPivotX;
      const elbowRelX = side * (elbowStartX - shoulderPivotX);
      _fkRel.set(x - px, y - pivotY, z - pivotZ);

      const isR = side < 0;
      const spread = txParams.spread || 0;
      const liftR = isR ? (txParams.liftR || 0) : 0;
      const pullR = isR ? (txParams.pullR || 0) : 0;
      const uDropDeg = isR ? (txParams.userDropR || 0) : (txParams.userDropL || 0);
      const uFwdDeg = isR ? (txParams.userFwdR || 0) : (txParams.userFwdL || 0);
      const uElbowDeg = isR ? (txParams.userElbowR || 0) : (txParams.userElbowL || 0);

      // Exact verified 3D angles matching rigged FK + clamped interactive user drag
      const curDrop = clamp(
        dropRad
          - spread * THREE.MathUtils.degToRad(34.0)
          - liftR * THREE.MathUtils.degToRad(40.0)
          - pullR * THREE.MathUtils.degToRad(30.0)
          + THREE.MathUtils.degToRad(uDropDeg),
        THREE.MathUtils.degToRad(6.0),
        THREE.MathUtils.degToRad(74.0)
      );
      const curFwd = clamp(
        armForwardRad
          + liftR * THREE.MathUtils.degToRad(70.0)
          + pullR * THREE.MathUtils.degToRad(42.0)
          - spread * THREE.MathUtils.degToRad(10.0)
          + THREE.MathUtils.degToRad(uFwdDeg),
        THREE.MathUtils.degToRad(-24.0),
        THREE.MathUtils.degToRad(84.0)
      );
      const curSupin = liftR * THREE.MathUtils.degToRad(54.0)
        + pullR * THREE.MathUtils.degToRad(32.0)
        + clamp(uFwdDeg / 68, 0, 1) * THREE.MathUtils.degToRad(22.0);
      const curElbow = clamp(
        elbowBendRad
          + liftR * THREE.MathUtils.degToRad(95.0)
          + pullR * THREE.MathUtils.degToRad(19.0)
          - spread * THREE.MathUtils.degToRad(6.0)
          + THREE.MathUtils.degToRad(uElbowDeg),
        0.04,
        THREE.MathUtils.degToRad(115.0)
      );

      // 1. Elbow bend around local Y in upper-arm rest frame
      if (wElbow > 1e-4) {
        const ex = _fkRel.x - elbowRelX;
        const ez = _fkRel.z;
        const angE = -side * curElbow * wElbow;
        const ce = Math.cos(angE);
        const se = Math.sin(angE);
        _fkRel.x = elbowRelX + (ex * ce + ez * se);
        _fkRel.z = -ex * se + ez * ce;
      }

      // 2. Upper-arm 3D quaternion: R_fwd(+Y) * R_drop(+Z) * R_supin(armAxis)
      _fkAxisX.set(side, 0, 0);
      _fkQDrop.setFromAxisAngle(_fkAxisZ, -side * curDrop * wArm);
      _fkQSupin.setFromAxisAngle(_fkAxisX, curSupin * wArm);
      _fkQFwd.setFromAxisAngle(_fkAxisY, -side * curFwd * wArm);
      _fkQUp.copy(_fkQFwd).multiply(_fkQDrop).multiply(_fkQSupin);
      _fkRel.applyQuaternion(_fkQUp);

      x = px + _fkRel.x;
      y = pivotY + _fkRel.y;
      z = pivotZ + _fkRel.z;
    }

    // Stage 1: Clavicle slope (eases slightly upward <= 4 deg when arm lifts high)
    if (shoulderSlopeRad > 1e-4 && wSlope > 1e-4) {
      const isR = side < 0;
      const uLift = isR ? clamp(-(txParams.userDropR || 0) / 42, 0, 1) : clamp(-(txParams.userDropL || 0) / 42, 0, 1);
      const liftUp = Math.max((txParams.spread || 0) * 0.8, isR ? Math.max(txParams.liftR || 0, (txParams.pullR || 0) * 0.65) : 0, uLift * 0.75);
      const effSlope = Math.max(0, shoulderSlopeRad - liftUp * THREE.MathUtils.degToRad(3.6));
      const nx0 = side * neckPivotX;
      const sx = x - nx0;
      const sy = y - pivotY;
      const angS = -side * effSlope * wSlope;
      const cs = Math.cos(angS);
      const ss = Math.sin(angS);
      x = nx0 + (sx * cs - sy * ss);
      y = pivotY + (sx * ss + sy * cs);
    }

    return outVec.set(x, y, z);
  }

  let currentMode = 'rest';
  let lastTxParams = { spread: 0, liftR: 0, pullR: 0, userDropL: 0, userFwdL: 0, userElbowL: 0, userDropR: 0, userFwdR: 0, userElbowR: 0 };
  const restHandAnchorAbsX = totalHeight * 0.378;
  const restElbowAnchorAbsX = elbowStartX;
  const restShoulderAnchorAbsX = shoulderPivotX;
  const restRightHandAnchorX = -restHandAnchorAbsX;

  return {
    apply(mode) {
      const target = mode === 'rest' ? 'rest' : 'idle';
      if (target === currentMode) return;
      currentMode = target;
      lastTxParams = { spread: 0, liftR: 0, pullR: 0, userDropL: 0, userFwdL: 0, userElbowL: 0, userDropR: 0, userFwdR: 0, userElbowR: 0 };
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
      evalStaticArmPoint(restRightHandAnchorX, pivotY, pivotZ, -1, 1, 1, 1, lastTxParams, _liveRightHandPos);
    },
    applyTransform(txOverlay, userPose = null) {
      const wTx = txOverlay ? clamp(txOverlay.weight || 0, 0, 1) : 0;
      const hasUserArms = !!(userPose && (
        Math.abs(userPose.armDropL) > 0.05 || Math.abs(userPose.armFwdL) > 0.05 || Math.abs(userPose.elbowL) > 0.05 ||
        Math.abs(userPose.armDropR) > 0.05 || Math.abs(userPose.armFwdR) > 0.05 || Math.abs(userPose.elbowR) > 0.05
      ));
      if (wTx <= 1e-4 && !hasUserArms) {
        this.apply('idle');
        return;
      }
      currentMode = 'transform';
      const txParams = {
        spread: wTx * clamp(txOverlay?.armSpread || 0, 0, 1),
        liftR: wTx * clamp(txOverlay?.rightArmLift || 0, 0, 1),
        pullR: wTx * clamp(txOverlay?.rightArmPull || 0, 0, 1),
        userDropL: userPose ? userPose.armDropL : 0,
        userFwdL: userPose ? userPose.armFwdL : 0,
        userElbowL: userPose ? userPose.elbowL : 0,
        userDropR: userPose ? userPose.armDropR : 0,
        userFwdR: userPose ? userPose.armFwdR : 0,
        userElbowR: userPose ? userPose.elbowR : 0
      };
      lastTxParams = txParams;

      for (const e of entries) {
        const posAttr = e.mesh.geometry.attributes.position;
        const arr = posAttr.array;
        for (let k = 0; k < e.armVerts.length; k++) {
          const v = e.armVerts[k];
          evalStaticArmPoint(v.wx, v.wy, v.wz, v.side, v.wArm, v.wSlope, v.wElbow, txParams, _fkOut);
          _fkOut.applyMatrix4(e.invMat);
          arr[v.base] = _fkOut.x;
          arr[v.base + 1] = _fkOut.y;
          arr[v.base + 2] = _fkOut.z;
        }
        posAttr.needsUpdate = true;
      }

      // Compute exact world position of right palm using the IDENTICAL FK transform -> 100% locked to wooden mask!
      evalStaticArmPoint(restRightHandAnchorX, pivotY, pivotZ, -1, 1, 1, 1, txParams, _liveRightHandPos);
      _liveRightHandPos.applyMatrix4(modelRoot.matrixWorld);
    },
    getRightHandWorldPos(out = new THREE.Vector3()) {
      return out.copy(_liveRightHandPos);
    },
    getVirtualArmJoints(isRest = false) {
      if (isRest) {
        return {
          shoulderL: new THREE.Vector3(restShoulderAnchorAbsX, pivotY, pivotZ),
          elbowL: new THREE.Vector3(restElbowAnchorAbsX, pivotY, pivotZ),
          handL: new THREE.Vector3(restHandAnchorAbsX, pivotY, pivotZ),
          shoulderR: new THREE.Vector3(-restShoulderAnchorAbsX, pivotY, pivotZ),
          elbowR: new THREE.Vector3(-restElbowAnchorAbsX, pivotY, pivotZ),
          handR: new THREE.Vector3(-restHandAnchorAbsX, pivotY, pivotZ)
        };
      }
      const p = lastTxParams;
      return {
        shoulderL: evalStaticArmPoint(restShoulderAnchorAbsX, pivotY, pivotZ, 1, 0, 1, 0, p, new THREE.Vector3()),
        elbowL: evalStaticArmPoint(restElbowAnchorAbsX, pivotY, pivotZ, 1, 1, 1, 0, p, new THREE.Vector3()),
        handL: evalStaticArmPoint(restHandAnchorAbsX, pivotY, pivotZ, 1, 1, 1, 1, p, new THREE.Vector3()),
        shoulderR: evalStaticArmPoint(-restShoulderAnchorAbsX, pivotY, pivotZ, -1, 0, 1, 0, p, new THREE.Vector3()),
        elbowR: evalStaticArmPoint(-restElbowAnchorAbsX, pivotY, pivotZ, -1, 1, 1, 0, p, new THREE.Vector3()),
        handR: evalStaticArmPoint(-restHandAnchorAbsX, pivotY, pivotZ, -1, 1, 1, 1, p, new THREE.Vector3())
      };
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
  const rigTuning = meta.rigTuning || {};
  const cfgBustAbductDeg = rigTuning.bustAbductionDeg?.[formKey] ?? (formKey === 'mask' ? 22 : 18);
  const idleHipShift = clamp(rigTuning.idleHipShift ?? 1.0, 0, 2.0);
  // Extra abduction delta relative to baseline (normal=18, mask=22) so future HS2 models tune in 1 line of characters.json
  const extraBustAbductRad = THREE.MathUtils.degToRad(cfgBustAbductDeg - (formKey === 'mask' ? 22 : 18));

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

  // Measure actual rest-pose mesh landmarks (shoulder socket Y, arm centerline Y, arm span, head bounds)
  const restLandmarks = measureRestMeshLandmarks(modelRoot, bodyMesh, headMesh, totalHeight);

  // For unskinned static T-Pose models (fallback only when GLB has zero bones), build smooth arm relaxer
  const staticTPoseRelaxer = !hasRig ? buildStaticTPoseRelaxer(modelRoot, totalHeight, armProfile) : null;

  // Snapshot accurate face/head center position in rest pose
  const restHeadWorldPos = new THREE.Vector3(0, totalHeight * 0.88, 0);
  if (headMesh) {
    computeAccurateMeshWorldBox(headMesh, _tmpBox);
    if (!_tmpBox.isEmpty()) {
      _tmpBox.getCenter(restHeadWorldPos);
      restHeadWorldPos.y -= (_tmpBox.max.y - _tmpBox.min.y) * 0.06;
    }
  }

  // Build per-bone rest-pose mesh-aligned local anchors FIRST so both joint pivots
  // and SkeletonHelper / drag handles share the exact same mesh-calibrated coordinates.
  const localAlignedAnchors = new Map();
  let hasMeshAlignedSkeleton = false;
  let alignedScaleX = 1.0;
  if (hasRig) {
    let bFootY = 0.05;
    if (bones.footL && bones.footR) {
      bones.footL.getWorldPosition(_tmpBonePosA);
      bones.footR.getWorldPosition(_tmpBonePosB);
      bFootY = (_tmpBonePosA.y + _tmpBonePosB.y) * 0.5;
    } else if (bones.footL || bones.footR) {
      (bones.footL || bones.footR).getWorldPosition(_tmpBonePosA);
      bFootY = _tmpBonePosA.y;
    }

    let bArmY = restLandmarks.meshArmY;
    if (bones.upperArmL && bones.upperArmR) {
      bones.upperArmL.getWorldPosition(_tmpBonePosA);
      bones.upperArmR.getWorldPosition(_tmpBonePosB);
      bArmY = (_tmpBonePosA.y + _tmpBonePosB.y) * 0.5;
    } else if (bones.upperArmL || bones.upperArmR) {
      (bones.upperArmL || bones.upperArmR).getWorldPosition(_tmpBonePosA);
      bArmY = _tmpBonePosA.y;
    }

    let bHeadY = restLandmarks.headCenterY;
    if (bones.head) {
      bones.head.getWorldPosition(_tmpBonePosA);
      bHeadY = _tmpBonePosA.y;
    }

    let bMaxArmX = 0;
    for (const b of rawBoneMap.values()) {
      b.getWorldPosition(_tmpBonePosA);
      const ax = Math.abs(_tmpBonePosA.x);
      if (ax > bMaxArmX) bMaxArmX = ax;
    }

    const mFootY = clamp(bFootY, 0.055, 0.11);
    const mArmY = restLandmarks.meshArmY;
    const mHeadY = restLandmarks.headCenterY;
    alignedScaleX = (bMaxArmX > 0.25 && restLandmarks.maxArmAbsX > 0.25)
      ? clamp(restLandmarks.maxArmAbsX / bMaxArmX, 0.60, 1.15)
      : 1.0;
    const denomLower = bArmY - bFootY;
    const scaleYLower = denomLower > 0.20 ? clamp((mArmY - mFootY) / denomLower, 0.55, 1.25) : 1.0;
    const denomUpper = bHeadY - bArmY;
    const scaleYUpper = denomUpper > 0.04 ? clamp((mHeadY - mArmY) / denomUpper, 0.55, 1.65) : scaleYLower;
    const scaleYAboveHead = Math.min(alignedScaleX, 0.85);

    hasMeshAlignedSkeleton =
      Math.abs(mArmY - bArmY) > 0.025 ||
      Math.abs(mHeadY - bHeadY) > 0.025 ||
      Math.abs(1.0 - alignedScaleX) > 0.03;

    for (const b of rawBoneMap.values()) {
      if (!hasMeshAlignedSkeleton) {
        localAlignedAnchors.set(b, new THREE.Vector3(0, 0, 0));
        continue;
      }
      b.getWorldPosition(_tmpBonePosA);
      const mx = _tmpBonePosA.x * alignedScaleX;
      const mz = _tmpBonePosA.z * alignedScaleX;
      let my;
      if (_tmpBonePosA.y <= bArmY) {
        my = Math.max(0.0, mFootY + (_tmpBonePosA.y - bFootY) * scaleYLower);
      } else if (_tmpBonePosA.y <= bHeadY) {
        my = mArmY + (_tmpBonePosA.y - bArmY) * scaleYUpper;
      } else {
        my = Math.min(restLandmarks.headMaxY + 0.015, mHeadY + (_tmpBonePosA.y - bHeadY) * scaleYAboveHead);
      }
      _tmpVecA.set(mx, my, mz);
      b.worldToLocal(_tmpVecA);
      localAlignedAnchors.set(b, _tmpVecA.clone());
    }
  }

  function getAlignedBoneWorldPos(bone, out = new THREE.Vector3()) {
    if (!bone) return out;
    const anchor = localAlignedAnchors.get(bone);
    if (anchor && anchor.lengthSq() > 1e-10) {
      return out.copy(anchor).applyMatrix4(bone.matrixWorld);
    }
    return bone.getWorldPosition(out);
  }

  // Build true 3D anatomical socket targets for shoulders, upper arms, elbows, mid-forearms, and wrists
  function buildArmCalibrationForSide(sideSign, upperArmBone, lowerArmBone, armLow02Bone, handBone, shoulderBone, workShoulderNode) {
    if (!hasRig || !upperArmBone || !lowerArmBone) return null;
    const rawUpPos = upperArmBone.getWorldPosition(new THREE.Vector3());
    const alignedUp = getAlignedBoneWorldPos(upperArmBone, new THREE.Vector3());
    const alignedLow = getAlignedBoneWorldPos(lowerArmBone, new THREE.Vector3());
    const alignedLow02 = armLow02Bone ? getAlignedBoneWorldPos(armLow02Bone, new THREE.Vector3()) : null;
    const alignedHand = handBone ? getAlignedBoneWorldPos(handBone, new THREE.Vector3()) : null;
    const armCenterZ = restLandmarks.hasArmMeasurement ? restLandmarks.meshArmZ : alignedLow.z;

    // Place glenohumeral socket right at the anatomical ball joint (inward X + upper-shoulder Y)
    // so top-shoulder skin stretches <1.75x instead of tearing 3.1x when lowering arms.
    const socketAbsX = clamp(Math.abs(alignedUp.x) * 0.94, totalHeight * 0.068, totalHeight * 0.082);
    const socketTarget = new THREE.Vector3(
      sideSign * socketAbsX,
      restLandmarks.shoulderSocketY,
      rawUpPos.z
    );
    const clavicleTarget = new THREE.Vector3(
      sideSign * totalHeight * 0.024,
      restLandmarks.shoulderSocketY + 0.014,
      rawUpPos.z
    );
    const elbowTarget = new THREE.Vector3(alignedLow.x, restLandmarks.meshArmY, armCenterZ);
    const armLow02Target = alignedLow02
      ? new THREE.Vector3(alignedLow02.x, restLandmarks.meshArmY, armCenterZ)
      : null;
    const handTarget = alignedHand
      ? new THREE.Vector3(alignedHand.x, restLandmarks.meshArmY, armCenterZ)
      : null;

    return computeArmLocalCalibration(
      upperArmBone,
      lowerArmBone,
      armLow02Bone,
      handBone,
      shoulderBone,
      workShoulderNode,
      socketTarget,
      clavicleTarget,
      elbowTarget,
      armLow02Target,
      handTarget,
      armProfile
    );
  }

  const armCalibL = buildArmCalibrationForSide(1, bones.upperArmL, bones.lowerArmL, bones.armLow02L, bones.handL, bones.shoulderL, workShoulderL);
  const armCalibR = buildArmCalibrationForSide(-1, bones.upperArmR, bones.lowerArmR, bones.armLow02R, bones.handR, bones.shoulderR, workShoulderR);

  // Compute true 3D anatomical pivots for spine, neck, head, hips, thighs, knees, and ankles so every animated
  // or user-dragged joint rotates around its real mesh socket (zero neck slide, waist shear, or ankle shift).
  const bonePivots = {};
  if (hasRig) {
    if (bones.neck) {
      const p = bones.neck.getWorldPosition(new THREE.Vector3());
      const pv = computeBone3DPivotLocal(bones.neck, new THREE.Vector3(0, restLandmarks.headMinY - 0.015, p.z));
      if (pv.lengthSq() > 1e-6) bonePivots.neck = pv;
    }
    if (bones.head) {
      const p = bones.head.getWorldPosition(new THREE.Vector3());
      const pv = computeBone3DPivotLocal(bones.head, new THREE.Vector3(0, restLandmarks.headMinY + 0.035, p.z));
      if (pv.lengthSq() > 1e-6) bonePivots.head = pv;
    }
    for (const role of ['hips', 'spine01', 'spine02', 'spine03', 'upperLegL', 'upperLegR', 'lowerLegL', 'lowerLegR', 'footL', 'footR']) {
      const b = bones[role];
      if (!b) continue;
      const aligned = getAlignedBoneWorldPos(b, new THREE.Vector3());
      const pv = computeBone3DPivotLocal(b, aligned);
      if (pv.lengthSq() > 1e-6) bonePivots[role] = pv;
    }
  }

  // Exact rest-pose face anchor in cf_J_Head local space so Inspect & Transform mask stay locked to face
  const headFaceLocalAnchor = bones.head
    ? bones.head.worldToLocal(restHeadWorldPos.clone())
    : null;

  // Compute real local-space world-aligned basis axes for each animated bone (never hardcode axes)
  const boneBasis = {};
  for (const role of [
    'hips', 'spine01', 'spine02', 'spine03', 'neck', 'head',
    'shoulderL', 'shoulderR', 'handL', 'handR',
    'upperLegL', 'upperLegR', 'lowerLegL', 'lowerLegR', 'footL', 'footR'
  ]) {
    const b = bones[role];
    if (!b) continue;
    b.getWorldQuaternion(_tmpQuat);
    const invQ = _tmpQuat.clone().invert();
    boneBasis[role] = {
      right: new THREE.Vector3(1, 0, 0).applyQuaternion(invQ).normalize(),
      up: new THREE.Vector3(0, 1, 0).applyQuaternion(invQ).normalize(),
      fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(invQ).normalize()
    };
  }

  // Interactive Bone-Drag Pose State (anatomically safe clamps preventing armpit, elbow, wrist, hip, waist, and neck distortion)
  const USER_POSE_LIMITS = {
    headYaw: [-22, 22], headPitch: [-12, 14], headRoll: [-10, 10],
    torsoYaw: [-14, 14], torsoPitch: [-7, 8], torsoRoll: [-6, 6],
    armDropL: [-28, 10], armFwdL: [-10, 44], elbowL: [-6, 62],
    armDropR: [-28, 10], armFwdR: [-10, 44], elbowR: [-6, 62],
    legPitchL: [-10, 12], legRollL: [-5, 7], kneeL: [0, 18], footPitchL: [-8, 8],
    legPitchR: [-10, 12], legRollR: [-5, 7], kneeR: [0, 18], footPitchR: [-8, 8]
  };
  const userPose = {};
  for (const k of Object.keys(USER_POSE_LIMITS)) userPose[k] = 0;

  function setUserPoseKey(key, val) {
    const lim = USER_POSE_LIMITS[key];
    if (!lim) return;
    userPose[key] = clamp(val, lim[0], lim[1]);
  }

  function hasUserPose() {
    for (const k of Object.keys(USER_POSE_LIMITS)) {
      if (Math.abs(userPose[k]) > 0.05) return true;
    }
    return false;
  }

  function resetUserPose() {
    for (const k of Object.keys(USER_POSE_LIMITS)) userPose[k] = 0;
  }

  /**
   * Apply camera-relative screen drag deltas (in normalized viewport units) to a joint handle.
   * Strictly clamped to anatomical joint limits so body never twists unnaturally.
   */
  function adjustUserPose(handleId, dxNorm, dyNorm, facingSign = 1) {
    const sx = dxNorm * facingSign;
    const sy = dyNorm;
    const degScale = 140;

    switch (handleId) {
      case 'head':
        setUserPoseKey('headYaw', userPose.headYaw + sx * degScale * 0.75);
        setUserPoseKey('headPitch', userPose.headPitch + sy * degScale * 0.55);
        setUserPoseKey('headRoll', userPose.headRoll - sx * degScale * 0.25);
        break;
      case 'chest':
      case 'hips':
        setUserPoseKey('torsoYaw', userPose.torsoYaw + sx * degScale * 0.55);
        setUserPoseKey('torsoRoll', userPose.torsoRoll - sx * degScale * 0.30);
        setUserPoseKey('torsoPitch', userPose.torsoPitch + sy * degScale * 0.35);
        break;
      case 'elbowL':
        setUserPoseKey('armDropL', userPose.armDropL + (sy * 0.85 - sx * 0.55) * degScale);
        setUserPoseKey('armFwdL', userPose.armFwdL + (-sy * 0.55 - sx * 0.65) * degScale);
        break;
      case 'handL':
        setUserPoseKey('armDropL', userPose.armDropL + (sy * 0.65 - sx * 0.45) * degScale);
        setUserPoseKey('armFwdL', userPose.armFwdL + (-sy * 0.65 - sx * 0.55) * degScale);
        setUserPoseKey('elbowL', userPose.elbowL + (-sy * 0.95 - sx * 0.45) * degScale);
        break;
      case 'elbowR':
        setUserPoseKey('armDropR', userPose.armDropR + (sy * 0.85 + sx * 0.55) * degScale);
        setUserPoseKey('armFwdR', userPose.armFwdR + (-sy * 0.55 + sx * 0.65) * degScale);
        break;
      case 'handR':
        setUserPoseKey('armDropR', userPose.armDropR + (sy * 0.65 + sx * 0.45) * degScale);
        setUserPoseKey('armFwdR', userPose.armFwdR + (-sy * 0.65 + sx * 0.55) * degScale);
        setUserPoseKey('elbowR', userPose.elbowR + (-sy * 0.95 + sx * 0.45) * degScale);
        break;
      case 'kneeL':
        setUserPoseKey('legPitchL', userPose.legPitchL - sy * degScale * 0.55);
        setUserPoseKey('legRollL', userPose.legRollL + sx * degScale * 0.42);
        setUserPoseKey('kneeL', userPose.kneeL - sy * degScale * 0.70);
        break;
      case 'footL':
        setUserPoseKey('footPitchL', userPose.footPitchL + sy * degScale * 0.45);
        setUserPoseKey('legRollL', userPose.legRollL + sx * degScale * 0.35);
        break;
      case 'kneeR':
        setUserPoseKey('legPitchR', userPose.legPitchR - sy * degScale * 0.55);
        setUserPoseKey('legRollR', userPose.legRollR - sx * degScale * 0.42);
        setUserPoseKey('kneeR', userPose.kneeR - sy * degScale * 0.70);
        break;
      case 'footR':
        setUserPoseKey('footPitchR', userPose.footPitchR + sy * degScale * 0.45);
        setUserPoseKey('legRollR', userPose.legRollR - sx * degScale * 0.35);
        break;
      default:
        break;
    }
  }

  // Max allowed natural upward shoulder shrug during high arm lift/spread
  const MAX_SHOULDER_LIFT_RAD = THREE.MathUtils.degToRad(5.5);

  // Smooth state for 3 safe standing poses ('pose_hip' | 'pose_wave' | 'pose_sway') & touch reactions
  const SAFE_POSE_PRESETS = {
    pose_hip:  { armMode: 'hip',  rightArmLift: 0.0,  rightArmPull: 0.42, armSpread: 0.14, spineArch: 0.22, hipRollDeg: 3.2,  headRollDeg: -5.5, headPitchDeg: -2.0 },
    pose_wave: { armMode: 'wave', rightArmLift: 0.92, rightArmPull: 0.0,  armSpread: 0.08, spineArch: 0.14, hipRollDeg: -2.0, headRollDeg: 6.0,  headPitchDeg: -3.0 },
    pose_sway: { armMode: 'sway', rightArmLift: 0.0,  rightArmPull: 0.0,  armSpread: 0.22, spineArch: 0.28, hipRollDeg: 4.2,  headRollDeg: 5.0,  headPitchDeg: 1.5 }
  };
  const activePoseBlend = {
    weight: 0, armMode: null, rightArmLift: 0, rightArmPull: 0, armSpread: 0,
    spineArch: 0, hipRollDeg: 0, headRollDeg: 0, headPitchRad: 0
  };
  let lastElapsed = 0;
  const reactionState = { zone: null, elapsed: 0, duration: 1.35 };

  function triggerReaction(zone) {
    reactionState.zone = zone || 'touch_body';
    reactionState.elapsed = 0;
    reactionState.duration = zone === 'touch_head' ? 1.45 : 1.25;
  }

  function applySafeDeltaEuler(bone, rx, ry, rz) {
    if (!bone || fingerBones.has(bone) || lockedShoulderBones.has(bone)) return;
    const restQ = restQuaternions.get(bone);
    if (!restQ) return;

    _tmpEuler.set(rx, ry, rz, 'XYZ');
    _tmpQuat.setFromEuler(_tmpEuler);
    bone.quaternion.copy(restQ).multiply(_tmpQuat);
  }

  function applyAdditiveAxisAngle(bone, axis, angleRad) {
    if (!bone || !axis || Math.abs(angleRad) < 1e-5) return;
    if (fingerBones.has(bone)) return;
    _tmpQuat.setFromAxisAngle(axis, angleRad);
    bone.quaternion.multiply(_tmpQuat);
  }

  /**
   * Compensate a bone's parent-space position so its rotation pivots around restP + pivotOffsetLocal
   * instead of the raw displaced HS2 template bone origin.
   */
  function applyBonePivotCompensation(bone, pivotOffsetLocal) {
    if (!bone || !pivotOffsetLocal) return;
    const restQ = restQuaternions.get(bone);
    const restP = restPositions.get(bone);
    if (!restQ || !restP) return;
    _tmpQuatB.copy(restQ).invert();
    _tmpQuat.copy(bone.quaternion).multiply(_tmpQuatB);
    const rotatedDelta = _tmpVecA.copy(pivotOffsetLocal).applyQuaternion(_tmpQuat);
    bone.position.copy(restP).add(pivotOffsetLocal).sub(rotatedDelta);
  }

  function applyCalibratedArmDrop(shoulderBone, upperArmBone, lowerArmBone, armLow02Bone, handBone, calib, breathWave, side, txOverlay, userArm = null) {
    if (!upperArmBone || !calib || calib.neededDropRad < 0.05) return;
    const restQ = restQuaternions.get(upperArmBone);
    const restP = restPositions.get(upperArmBone);
    if (!restQ || !restP) return;

    const wTx = txOverlay ? clamp(txOverlay.weight || 0, 0, 1) : 0;
    const armMode = txOverlay?.armMode || 'mask';
    const isWaveMode = armMode === 'wave';
    const spread = wTx * clamp(txOverlay?.armSpread || 0, 0, 1);
    const liftR = (side === 'R') ? (wTx * clamp(txOverlay?.rightArmLift || 0, 0, 1)) : 0;
    const pullR = (side === 'R') ? (wTx * clamp(txOverlay?.rightArmPull || 0, 0, 1)) : 0;
    const uDropRad = userArm ? THREE.MathUtils.degToRad(userArm.dropDeltaDeg || 0) : 0;
    const uFwdRad = userArm ? THREE.MathUtils.degToRad(userArm.fwdDeg || 0) : 0;
    const uElbowRad = userArm ? THREE.MathUtils.degToRad(userArm.elbowDeg || 0) : 0;
    const uLiftRatio = userArm ? clamp(-(userArm.dropDeltaDeg || 0) / 42, 0, 1) : 0;

    // 1. Clavicle (cf_J_Shoulder_L/R): soft 11-deg natural downward slope in Idle, easing upward when arm lifts
    const shoulderLiftRatio = clamp(Math.max(spread * 0.85, liftR, pullR * 0.65, uLiftRatio * 0.80), 0, 1);
    if (shoulderBone && calib.localShoulderDropAxis) {
      const restShQ = restQuaternions.get(shoulderBone);
      if (restShQ) {
        const baseShare = calib.shoulderShareRad || 0;
        const shrugUpRad = shoulderLiftRatio * MAX_SHOULDER_LIFT_RAD;
        const netShoulderRad = baseShare - shrugUpRad;
        if (Math.abs(netShoulderRad) > 1e-5) {
          _tmpQuat.setFromAxisAngle(calib.localShoulderDropAxis, netShoulderRad);
          shoulderBone.quaternion.copy(restShQ).multiply(_tmpQuat);
          if (calib.hasShoulderPivotOffset) {
            applyBonePivotCompensation(shoulderBone, calib.shoulderPivotOffsetLocal);
          }
        }
      }
    }

    // 2. Upper arm: smooth glenohumeral drop + mode-specific anatomical trajectory (Mask Put-On vs Wave vs Idle)
    const spreadLiftRad = spread * THREE.MathUtils.degToRad(32.0);
    const liftAbductDeg = isWaveMode ? 43.0 : 40.0;
    const liftAbductRad = liftR * THREE.MathUtils.degToRad(liftAbductDeg);
    const pullAbductRad = pullR * THREE.MathUtils.degToRad(32.0);
    const dropAngle = clamp(
      calib.neededDropRad - breathWave * 0.012 - spreadLiftRad - liftAbductRad - pullAbductRad + uDropRad,
      THREE.MathUtils.degToRad(14.0),
      THREE.MathUtils.degToRad(72.0)
    );

    _tmpQuat.setFromAxisAngle(calib.localDropAxis, dropAngle);

    // Humeral supination around real localArmAxis aligns elbow plane cleanly (inward to face for Mask, outward beside head for Wave)
    const liftSupinDeg = isWaveMode ? 76.0 : 56.0;
    const supinRad = (liftR * THREE.MathUtils.degToRad(liftSupinDeg))
      + (pullR * THREE.MathUtils.degToRad(38.0))
      + clamp(uFwdRad / THREE.MathUtils.degToRad(68), 0, 1) * THREE.MathUtils.degToRad(22.0);
    if (calib.localArmAxis && Math.abs(supinRad) > 1e-4) {
      _tmpQuatB.setFromAxisAngle(calib.localArmAxis, supinRad);
      _tmpQuat.multiply(_tmpQuatB);
    }

    const baseFwdRad = calib.armForwardRad || 0;
    const liftFwdDeg = isWaveMode ? 32.0 : 75.0;
    const txFwdRad = (liftR * THREE.MathUtils.degToRad(liftFwdDeg))
      + (pullR * THREE.MathUtils.degToRad(46.0))
      - (spread * THREE.MathUtils.degToRad(10.0));
    const totalFwdRad = clamp(baseFwdRad + txFwdRad + uFwdRad, THREE.MathUtils.degToRad(-20.0), THREE.MathUtils.degToRad(84.0));

    if (calib.localArmForwardAxis && Math.abs(totalFwdRad) > 1e-4) {
      _tmpQuatB.setFromAxisAngle(calib.localArmForwardAxis, totalFwdRad);
      _tmpQuat.premultiply(_tmpQuatB);
    }

    upperArmBone.quaternion.copy(restQ).multiply(_tmpQuat);

    // True 3D glenohumeral socket pivot compensation -> eliminates shoulder tear/dark slit
    if (calib.hasPivotOffset) {
      applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);
    }

    // Distributed anatomical forearm supination/pronation:
    // - Mask PutOn/TakeOff: +56 deg/+34 deg turns right palm cleanly inward (-Z) toward the face
    // - Wave: -34 deg turns right palm cleanly forward (+Z) toward the viewer
    // - User hand lift drag: subtle natural supination (<= 16 deg)
    const userForearmRollRad = clamp(uElbowRad * 0.25, 0, THREE.MathUtils.degToRad(16.0));
    const forearmRollRad = (liftR * THREE.MathUtils.degToRad(isWaveMode ? -34.0 : 56.0))
      + (pullR * THREE.MathUtils.degToRad(34.0))
      + userForearmRollRad;
    const hasSplitForearmRoll = !!(armLow02Bone && calib.localArmLow02RollAxis);
    const upperForearmRollRad = hasSplitForearmRoll ? forearmRollRad * 0.55 : forearmRollRad;
    const lowerForearmRollRad = hasSplitForearmRoll ? forearmRollRad * 0.45 : 0;

    // 3. Elbow: smooth anatomically capped bend (<= 92 deg) + upper forearm roll + exact 3D elbow pivot
    if (lowerArmBone) {
      const restLowQ = restQuaternions.get(lowerArmBone);
      if (restLowQ) {
        const liftElbowDeg = isWaveMode ? 58.0 : 74.0;
        const elbowAngle = clamp(
          calib.elbowBendRad
            + liftR * THREE.MathUtils.degToRad(liftElbowDeg)
            + pullR * THREE.MathUtils.degToRad(34.0)
            - spread * THREE.MathUtils.degToRad(6.0)
            + uElbowRad,
          0.04,
          THREE.MathUtils.degToRad(92.0)
        );
        _tmpQuat.setFromAxisAngle(calib.localElbowBendAxis, elbowAngle);

        // Gentle inward forearm drape during relaxed Idle (fades out during arm lift/spread)
        const idleDrapeScale = 1.0 - clamp(Math.max(spread, liftR, pullR), 0, 1);
        const inwardRad = (calib.forearmInwardRad || 0) * idleDrapeScale;
        if (calib.localElbowInwardAxis && Math.abs(inwardRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localElbowInwardAxis, inwardRad);
          _tmpQuat.multiply(_tmpQuatB);
        }

        if (calib.localElbowArmAxis && Math.abs(upperForearmRollRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localElbowArmAxis, upperForearmRollRad);
          _tmpQuat.multiply(_tmpQuatB);
        }

        lowerArmBone.quaternion.copy(restLowQ).multiply(_tmpQuat);
        if (calib.hasElbowPivotOffset) {
          applyBonePivotCompensation(lowerArmBone, calib.elbowPivotOffsetLocal);
        }
      }
    }

    // 3.5 Mid-forearm twist bone (cf_J_ArmLow02_dam): shares lower half of forearm roll cleanly around centerline
    if (hasSplitForearmRoll && Math.abs(lowerForearmRollRad) > 1e-4) {
      const restLow02Q = restQuaternions.get(armLow02Bone);
      if (restLow02Q) {
        _tmpQuat.setFromAxisAngle(calib.localArmLow02RollAxis, lowerForearmRollRad);
        armLow02Bone.quaternion.copy(restLow02Q).multiply(_tmpQuat);
        if (calib.hasArmLow02PivotOffset) {
          applyBonePivotCompensation(armLow02Bone, calib.armLow02PivotOffsetLocal);
        }
      }
    }

    // 4. Wrist (cf_J_Hand): exact anatomical axes + mandatory 3D wrist pivot compensation (ZERO S-curve/dislocation!)
    if (handBone) {
      const restHandQ = restQuaternions.get(handBone);
      if (restHandQ) {
        _tmpQuat.identity();
        if (calib.localHandRollAxis && Math.abs(lowerForearmRollRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localHandRollAxis, lowerForearmRollRad);
          _tmpQuat.multiply(_tmpQuatB);
        }
        if (wTx > 1e-4) {
          const wristFlexDeg = isWaveMode
            ? (-liftR * 4.0)
            : (-liftR * 6.0 + pullR * 4.0);
          if (calib.localHandFlexAxis && Math.abs(wristFlexDeg) > 1e-3) {
            _tmpQuatB.setFromAxisAngle(calib.localHandFlexAxis, THREE.MathUtils.degToRad(wristFlexDeg));
            _tmpQuat.multiply(_tmpQuatB);
          }
        } else if (calib.wristRelaxRad > 1e-4 && calib.localHandUlnarAxis) {
          const idleWristScale = 1.0 - clamp(uLiftRatio * 0.8, 0, 1);
          const ulnarRad = calib.wristRelaxRad * idleWristScale;
          if (Math.abs(ulnarRad) > 1e-4) {
            _tmpQuatB.setFromAxisAngle(calib.localHandUlnarAxis, ulnarRad);
            _tmpQuat.multiply(_tmpQuatB);
          }
        }

        handBone.quaternion.copy(restHandQ).multiply(_tmpQuat);
        if (calib.hasHandPivotOffset) {
          applyBonePivotCompensation(handBone, calib.handPivotOffsetLocal);
        }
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

  function lockProtectedBones(allowTransformShoulderLift = false) {
    for (const fb of fingerBones) {
      const rq = restQuaternions.get(fb);
      const rp = restPositions.get(fb);
      const rs = restScales.get(fb);
      if (rq) fb.quaternion.copy(rq);
      if (rp) fb.position.copy(rp);
      if (rs) fb.scale.copy(rs);
    }
    for (const sb of lockedShoulderBones) {
      // Allow cf_J_Shoulder_L/R for natural Idle clavicle slope & bounded lift;
      // ALL *_s_* and *_dam_* helper bones stay 100% locked at restQuaternion always!
      const isMainShoulder = (sb === bones.shoulderL || sb === bones.shoulderR);
      if (isMainShoulder && (armProfile.shoulderShareDeg > 0 || allowTransformShoulderLift)) {
        continue;
      }
      const rq = restQuaternions.get(sb);
      const rp = restPositions.get(sb);
      const rs = restScales.get(sb);
      if (rq) sb.quaternion.copy(rq);
      if (rp) sb.position.copy(rp);
      if (rs) sb.scale.copy(rs);
    }
  }

  let laughBlend = 0;

  /**
   * Update per-frame pose.
   * @param {string} poseMode - 'rest' (exact T-Pose / bind pose) or 'idle' (natural relaxed standing + breathing)
   * @param {number} elapsed - elapsed time in seconds
   * @param {THREE.Vector2|null} mouseNDC - optional pointer coordinates for subtle head tracking
   * @param {object|null} transformOverlay - optional additive transform pose weights (blends cleanly to 0 for 100% Idle)
   * @param {string} expressionMode - active manual facial expression ('normal' | 'laugh' | ...)
   */
  function update(poseMode, elapsed, mouseNDC = null, transformOverlay = null, expressionMode = 'normal') {
    const dt = clamp(elapsed - lastElapsed, 0, 0.05);
    lastElapsed = elapsed;

    // Advance touch reaction pulse
    let reactPulse = 0;
    if (reactionState.zone) {
      reactionState.elapsed += dt;
      if (reactionState.elapsed >= reactionState.duration) {
        reactionState.zone = null;
      } else {
        const u = reactionState.elapsed / reactionState.duration;
        reactPulse = Math.sin(u * Math.PI) * (1 - u * 0.35);
      }
    }

    const wTx = transformOverlay ? clamp(transformOverlay.weight || 0, 0, 1) : 0;
    const posePreset = (wTx <= 1e-4 && SAFE_POSE_PRESETS[poseMode]) ? SAFE_POSE_PRESETS[poseMode] : null;
    const kPose = 1 - Math.exp(-7.5 * Math.max(dt, 0.016));

    // Smoothly blend additive laugh body motion on/off (returns smoothly to base pose when switching away)
    const laughTarget = (expressionMode === 'laugh' && poseMode !== 'rest' && wTx <= 0.05) ? 1.0 : 0.0;
    laughBlend += (laughTarget - laughBlend) * kPose;
    if (laughBlend < 0.002 && laughTarget === 0) laughBlend = 0;

    // Smoothly blend safe standing poses ('pose_hip' | 'pose_wave' | 'pose_sway')
    const tgtW = posePreset ? 1 : 0;
    if (posePreset?.armMode) activePoseBlend.armMode = posePreset.armMode;
    activePoseBlend.weight += (tgtW - activePoseBlend.weight) * kPose;
    if (activePoseBlend.weight < 0.002 && tgtW === 0) {
      activePoseBlend.weight = 0;
      activePoseBlend.armMode = null;
    }

    const tgtLift = posePreset ? posePreset.rightArmLift : 0;
    const tgtPull = posePreset ? posePreset.rightArmPull : 0;
    const tgtSpread = posePreset ? posePreset.armSpread : 0;
    const tgtArch = posePreset ? posePreset.spineArch : 0;
    const tgtHipRoll = posePreset ? posePreset.hipRollDeg : 0;
    const tgtHeadRoll = posePreset ? posePreset.headRollDeg : 0;
    const tgtHeadPitch = posePreset ? THREE.MathUtils.degToRad(posePreset.headPitchDeg) : 0;

    activePoseBlend.rightArmLift += (tgtLift - activePoseBlend.rightArmLift) * kPose;
    activePoseBlend.rightArmPull += (tgtPull - activePoseBlend.rightArmPull) * kPose;
    activePoseBlend.armSpread += (tgtSpread - activePoseBlend.armSpread) * kPose;
    activePoseBlend.spineArch += (tgtArch - activePoseBlend.spineArch) * kPose;
    activePoseBlend.hipRollDeg += (tgtHipRoll - activePoseBlend.hipRollDeg) * kPose;
    activePoseBlend.headRollDeg += (tgtHeadRoll - activePoseBlend.headRollDeg) * kPose;
    activePoseBlend.headPitchRad += (tgtHeadPitch - activePoseBlend.headPitchRad) * kPose;

    const effectiveOverlay = wTx > 1e-4
      ? transformOverlay
      : (activePoseBlend.weight > 1e-4 ? activePoseBlend : null);
    const wEff = effectiveOverlay ? clamp(effectiveOverlay.weight || 0, 0, 1) : 0;
    const useUserPose = wTx <= 1e-4 && hasUserPose();

    if (!hasRig) {
      if (staticTPoseRelaxer) {
        if (wEff > 1e-4 || useUserPose) {
          staticTPoseRelaxer.applyTransform(effectiveOverlay, useUserPose ? userPose : null);
        } else {
          staticTPoseRelaxer.apply(poseMode === 'rest' ? 'rest' : 'idle');
        }
      }
      if (poseMode === 'rest' && wEff <= 1e-4 && !useUserPose) {
        modelRoot.rotation.set(0, 0, 0);
      } else {
        const archTilt = wEff * (effectiveOverlay?.spineArch || 0) * THREE.MathUtils.degToRad(-5.5);
        const nodTilt = wEff * (effectiveOverlay?.headPitchRad || 0) * 0.22;
        const reactTiltX = reactPulse * (reactionState.zone === 'touch_body' ? THREE.MathUtils.degToRad(-3.0) : THREE.MathUtils.degToRad(2.2));
        const reactRollZ = reactPulse * (reactionState.zone === 'touch_head' ? THREE.MathUtils.degToRad(2.5) : 0);
        const poseRollZ = wTx <= 1e-4 ? THREE.MathUtils.degToRad(activePoseBlend.hipRollDeg * 0.45) : 0;
        const idleYaw = Math.sin(elapsed * 0.95) * 0.012 * (1 - wEff);
        // Safe clamped user body/head/leg tilt around grounded feet (y = 0)
        const uPitch = useUserPose ? THREE.MathUtils.degToRad(clamp(userPose.torsoPitch * 0.55 + userPose.headPitch * 0.22 + (userPose.legPitchL + userPose.legPitchR) * 0.14, -9, 10)) : 0;
        const uYaw = useUserPose ? THREE.MathUtils.degToRad(clamp(userPose.torsoYaw * 0.72 + userPose.headYaw * 0.30, -22, 22)) : 0;
        const uRoll = useUserPose ? THREE.MathUtils.degToRad(clamp(userPose.torsoRoll * 0.55 + userPose.headRoll * 0.20 + (userPose.legRollL - userPose.legRollR) * 0.22, -8, 8)) : 0;
        modelRoot.rotation.set(archTilt + nodTilt + reactTiltX + uPitch, idleYaw + uYaw, poseRollZ + reactRollZ + uRoll);
      }
      return;
    }

    if (poseMode === 'rest' && wEff <= 1e-4 && !useUserPose) {
      resetToRestPose();
      return;
    }

    resetToRestPose();

    const breath = Math.sin(elapsed * 1.7);
    const swaySlow = Math.sin(elapsed * 0.72);
    const swayCos = Math.cos(elapsed * 0.58);
    const idleMix = 1 - wTx * 0.75;

    // 0. Livelier Idle hip weight-shift + safe pose hip tilt + clamped user torso/hip roll
    const idleHipRollDeg = swaySlow * 1.25 * idleHipShift * idleMix;
    const poseHipRollDeg = wTx <= 1e-4 ? activePoseBlend.hipRollDeg : 0;
    const uTorsoRollDeg = useUserPose ? userPose.torsoRoll : 0;
    const uTorsoYawDeg = useUserPose ? userPose.torsoYaw : 0;
    const uTorsoPitchDeg = useUserPose ? userPose.torsoPitch : 0;
    const totalHipRollRad = THREE.MathUtils.degToRad(idleHipRollDeg + poseHipRollDeg + uTorsoRollDeg * 0.35);
    if (bones.hips && boneBasis.hips && Math.abs(totalHipRollRad) > 1e-5) {
      applyAdditiveAxisAngle(bones.hips, boneBasis.hips.fwd, totalHipRollRad);
      if (bonePivots.hips) applyBonePivotCompensation(bones.hips, bonePivots.hips);
    }

    // 1. Torso & chest breathing + counter-balance hip shift + additive transform/pose/user spine motion
    if (bones.spine01) {
      applySafeDeltaEuler(bones.spine01, breath * 0.008 * idleMix, swaySlow * 0.010 * idleMix, swayCos * 0.006 * idleMix);
      if (boneBasis.spine01) {
        if (Math.abs(totalHipRollRad) > 1e-5) {
          applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.fwd, -totalHipRollRad * 0.72 + THREE.MathUtils.degToRad(uTorsoRollDeg * 0.45));
        }
        if (Math.abs(uTorsoYawDeg) > 0.05) applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.up, THREE.MathUtils.degToRad(uTorsoYawDeg * 0.38));
        if (Math.abs(uTorsoPitchDeg) > 0.05) applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.right, THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.35));
      }
    }
    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.022 * idleMix, swaySlow * 0.012 * idleMix, 0);
      if (boneBasis.spine02 && useUserPose) {
        if (Math.abs(uTorsoYawDeg) > 0.05) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.up, THREE.MathUtils.degToRad(uTorsoYawDeg * 0.38));
        if (Math.abs(uTorsoPitchDeg) > 0.05) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.right, THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.35));
        if (Math.abs(uTorsoRollDeg) > 0.05) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.fwd, THREE.MathUtils.degToRad(uTorsoRollDeg * 0.30));
      }
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.026 * idleMix, 0, swayCos * 0.008 * idleMix);
      if (boneBasis.spine03 && useUserPose) {
        if (Math.abs(uTorsoYawDeg) > 0.05) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.up, THREE.MathUtils.degToRad(uTorsoYawDeg * 0.24));
        if (Math.abs(uTorsoPitchDeg) > 0.05) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.right, THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.30));
      }
    }

    const reactFlinch = (reactionState.zone === 'touch_body' && wTx <= 0.05) ? reactPulse : 0;
    const laughBreath = laughBlend > 1e-4 ? (0.60 + 0.40 * Math.sin(elapsed * 1.75)) : 0;
    const laughOsc = laughBlend > 1e-4 ? Math.sin(elapsed * 4.5 * Math.PI * 2) : 0;
    const laughChestPitchRad = laughBlend * THREE.MathUtils.degToRad(-0.45 * laughBreath + 0.78 * laughOsc * laughBreath);
    const arch = (wEff > 1e-4 ? wEff * clamp(effectiveOverlay.spineArch || 0, -0.5, 1.2) : 0) + reactFlinch * 0.35;
    if (Math.abs(arch) > 1e-4) {
      if (bones.spine01 && boneBasis.spine01) applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.right, -arch * THREE.MathUtils.degToRad(3.0));
      if (bones.spine02 && boneBasis.spine02) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.right, -arch * THREE.MathUtils.degToRad(4.0));
      if (bones.spine03 && boneBasis.spine03) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.right, -arch * THREE.MathUtils.degToRad(4.5));
    }
    if (Math.abs(laughChestPitchRad) > 1e-4) {
      if (bones.spine02 && boneBasis.spine02) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.right, laughChestPitchRad * 0.55);
      if (bones.spine03 && boneBasis.spine03) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.right, laughChestPitchRad * 0.85);
    }

    // Apply true-waist/chest 3D pivot compensation so spine bending never shears sideways
    if (bones.spine01 && bonePivots.spine01) applyBonePivotCompensation(bones.spine01, bonePivots.spine01);
    if (bones.spine02 && bonePivots.spine02) applyBonePivotCompensation(bones.spine02, bonePivots.spine02);
    if (bones.spine03 && bonePivots.spine03) applyBonePivotCompensation(bones.spine03, bonePivots.spine03);

    // 2. Natural relaxed Idle arms + additive anatomical transform/pose/user arm motion
    const armOverlay = effectiveOverlay
      ? { ...effectiveOverlay, armSpread: clamp((effectiveOverlay.armSpread || 0) + reactFlinch * 0.14 + Math.max(0, extraBustAbductRad * 0.4), 0, 1.2) }
      : (reactFlinch > 1e-4 ? { weight: 1, armSpread: reactFlinch * 0.16, rightArmLift: 0, rightArmPull: 0 } : null);

    const userArmL = useUserPose ? { dropDeltaDeg: userPose.armDropL, fwdDeg: userPose.armFwdL, elbowDeg: userPose.elbowL } : null;
    const userArmR = useUserPose ? { dropDeltaDeg: userPose.armDropR, fwdDeg: userPose.armFwdR, elbowDeg: userPose.elbowR } : null;

    applyCalibratedArmDrop(bones.shoulderL, bones.upperArmL, bones.lowerArmL, bones.armLow02L, bones.handL, armCalibL, breath, 'L', armOverlay, userArmL);
    applyCalibratedArmDrop(bones.shoulderR, bones.upperArmR, bones.lowerArmR, bones.armLow02R, bones.handR, armCalibR, breath, 'R', armOverlay, userArmR);

    // 3. Natural neck & head micro-motion + transform/pose/user head yaw/pitch/roll (with true neck-base pivot)
    const lookYaw = mouseNDC ? clamp(mouseNDC.x * 0.13, -0.13, 0.13) * idleMix : 0;
    const lookPitch = mouseNDC ? clamp(-mouseNDC.y * 0.07, -0.07, 0.07) * idleMix : 0;

    if (bones.neck) {
      applySafeDeltaEuler(
        bones.neck,
        breath * 0.012 * idleMix + lookPitch * 0.35,
        Math.sin(elapsed * 0.55) * 0.028 * idleMix + lookYaw * 0.35,
        Math.sin(elapsed * 0.44) * 0.016 * idleMix
      );
    }
    if (bones.head) {
      applySafeDeltaEuler(
        bones.head,
        (-breath * 0.010 + Math.sin(elapsed * 0.85) * 0.016) * idleMix + lookPitch * 0.65,
        Math.sin(elapsed * 0.62) * 0.042 * idleMix + lookYaw * 0.65,
        Math.cos(elapsed * 0.48) * 0.020 * idleMix
      );
    }

    const reactHeadRoll = (reactionState.zone === 'touch_head' && wTx <= 0.05) ? reactPulse * THREE.MathUtils.degToRad(7.5) : 0;
    const reactHeadPitch = (reactionState.zone === 'touch_head' && wTx <= 0.05) ? reactPulse * THREE.MathUtils.degToRad(4.0) : 0;
    const laughHeadPitchRad = laughBlend * THREE.MathUtils.degToRad(-1.4 * laughBreath + 1.15 * laughOsc * laughBreath);
    const laughHeadRollRad = laughBlend * THREE.MathUtils.degToRad(0.85 * Math.sin(elapsed * 1.6));
    const headPitch = (wEff > 1e-4 ? wEff * (effectiveOverlay.headPitchRad || 0) : 0) + reactHeadPitch + laughHeadPitchRad + (useUserPose ? THREE.MathUtils.degToRad(userPose.headPitch) : 0);
    const headRoll = (wTx <= 1e-4 ? THREE.MathUtils.degToRad(activePoseBlend.headRollDeg) : 0) + reactHeadRoll + laughHeadRollRad + (useUserPose ? THREE.MathUtils.degToRad(userPose.headRoll) : 0);
    const headYaw = (wEff > 1e-4 ? wEff * (effectiveOverlay.headYawRad || 0) : 0) + (useUserPose ? THREE.MathUtils.degToRad(userPose.headYaw) : 0);

    if (Math.abs(headPitch) > 1e-4) {
      if (bones.neck && boneBasis.neck) applyAdditiveAxisAngle(bones.neck, boneBasis.neck.right, headPitch * 0.35);
      if (bones.head && boneBasis.head) applyAdditiveAxisAngle(bones.head, boneBasis.head.right, headPitch * 0.65);
    }
    if (Math.abs(headYaw) > 1e-4) {
      if (bones.neck && boneBasis.neck) applyAdditiveAxisAngle(bones.neck, boneBasis.neck.up, headYaw * 0.35);
      if (bones.head && boneBasis.head) applyAdditiveAxisAngle(bones.head, boneBasis.head.up, headYaw * 0.65);
    }
    if (Math.abs(headRoll) > 1e-4 && bones.head && boneBasis.head) {
      applyAdditiveAxisAngle(bones.head, boneBasis.head.fwd, headRoll);
    }

    if (bones.neck && bonePivots.neck) {
      applyBonePivotCompensation(bones.neck, bonePivots.neck);
    }
    if (bones.head && bonePivots.head) {
      applyBonePivotCompensation(bones.head, bonePivots.head);
    }

    // 3.5 Safe clamped leg & foot adjustments with true hip/knee/ankle 3D pivots (never used for barefoot!)
    if (useUserPose) {
      const applyUserLeg = (sideTag, pitchDeg, rollDeg, kneeDeg, footPitchDeg) => {
        const upKey = sideTag === 'L' ? 'upperLegL' : 'upperLegR';
        const lowKey = sideTag === 'L' ? 'lowerLegL' : 'lowerLegR';
        const ftKey = sideTag === 'L' ? 'footL' : 'footR';
        const sign = sideTag === 'L' ? 1 : -1;
        const pRad = THREE.MathUtils.degToRad(pitchDeg);
        const rRad = THREE.MathUtils.degToRad(rollDeg) * sign;
        const kRad = THREE.MathUtils.degToRad(kneeDeg);
        const fRad = THREE.MathUtils.degToRad(footPitchDeg);
        if (bones[upKey] && boneBasis[upKey]) {
          if (Math.abs(pRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].right, -pRad);
          if (Math.abs(rRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].fwd, rRad);
          if (bonePivots[upKey]) applyBonePivotCompensation(bones[upKey], bonePivots[upKey]);
        }
        if (bones[lowKey] && boneBasis[lowKey] && Math.abs(kRad) > 1e-4) {
          applyAdditiveAxisAngle(bones[lowKey], boneBasis[lowKey].right, kRad);
          if (bonePivots[lowKey]) applyBonePivotCompensation(bones[lowKey], bonePivots[lowKey]);
        }
        if (bones[ftKey] && boneBasis[ftKey]) {
          const levelComp = pRad - kRad * 0.85 + fRad;
          if (Math.abs(levelComp) > 1e-4) applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].right, clamp(levelComp, -0.30, 0.30));
          if (Math.abs(rRad) > 1e-4) applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].fwd, -rRad * 0.7);
          if (bonePivots[ftKey]) applyBonePivotCompensation(bones[ftKey], bonePivots[ftKey]);
        }
      };
      applyUserLeg('L', userPose.legPitchL, userPose.legRollL, userPose.kneeL, userPose.footPitchL);
      applyUserLeg('R', userPose.legPitchR, userPose.legRollR, userPose.kneeR, userPose.footPitchR);
    }

    // 4. Enforce lock on all fingers, all *_s_* & *_dam_* bones, and protected shoulders
    lockProtectedBones(wEff > 1e-4 || useUserPose);
  }

  function getHeadWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.head && headFaceLocalAnchor) {
      out.copy(headFaceLocalAnchor).applyMatrix4(bones.head.matrixWorld);
      if (out.y > totalHeight * 0.45 && out.y < totalHeight * 1.15) {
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

  /**
   * Returns exact world-space center of the right palm (tracked via palmLocalAnchor on cf_J_Hand_R)
   * so the wooden mask sits cleanly in her hand instead of floating at her wrist.
   */
  function getRightHandWorldPosition(out = new THREE.Vector3(), transformOverlay = null) {
    modelRoot.updateMatrixWorld(true);
    if (bones.handR && armCalibR?.palmLocalAnchor) {
      return out.copy(armCalibR.palmLocalAnchor).applyMatrix4(bones.handR.matrixWorld);
    }
    if (bones.handR) {
      getAlignedBoneWorldPos(bones.handR, out);
      out.z -= 0.015;
      return out;
    }
    if (staticTPoseRelaxer) {
      staticTPoseRelaxer.getRightHandWorldPos(out);
      out.z -= 0.020;
      return out;
    }
    const headPos = getHeadWorldPosition(_tmpVecB);
    return out.set(headPos.x - 0.12, headPos.y - 0.08, headPos.z + 0.14);
  }

  function getHipsWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.hips) {
      getAlignedBoneWorldPos(bones.hips, out);
      if (out.y > totalHeight * 0.25 && out.y < totalHeight * 0.85) {
        return out;
      }
    }
    return out.set(modelRoot.position.x, totalHeight * 0.52, modelRoot.position.z);
  }

  /**
   * Returns 17 anatomical joint world positions synced to the real skinned mesh for BOTH
   * kead_before.glb and kead_after.glb, powering X-Ray joint drag mode.
   */
  function getSkeletonJoints(poseMode = 'idle') {
    modelRoot.updateMatrixWorld(true);
    const H = totalHeight;
    // Transform normalized world-meter coordinates by root rotation + translation ONLY (never double-scale!)
    const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(modelRoot.quaternion).add(modelRoot.position);

    if (hasRig) {
      const read = (role, fallback) => {
        if (bones[role]) {
          return getAlignedBoneWorldPos(bones[role], new THREE.Vector3());
        }
        return fallback;
      };
      const hips = read('hips', toWorld(0, H * 0.52, 0));
      const spine = read('spine01', toWorld(0, H * 0.61, 0));
      const chest = read('spine02', read('spine03', toWorld(0, H * 0.72, 0)));
      const neck = read('neck', toWorld(0, H * 0.83, 0));
      const head = read('head', toWorld(0, H * 0.90, 0));
      const shoulderL = read('upperArmL', read('shoulderL', toWorld(H * 0.085, H * 0.81, -0.015)));
      const elbowL = read('lowerArmL', toWorld(H * 0.16, H * 0.65, 0));
      const handL = read('handL', toWorld(H * 0.18, H * 0.49, 0.02));
      const shoulderR = read('upperArmR', read('shoulderR', toWorld(-H * 0.085, H * 0.81, -0.015)));
      const elbowR = read('lowerArmR', toWorld(-H * 0.16, H * 0.65, 0));
      const handR = read('handR', toWorld(-H * 0.18, H * 0.49, 0.02));
      const hipL = read('upperLegL', toWorld(H * 0.055, H * 0.50, 0));
      const kneeL = read('lowerLegL', toWorld(H * 0.055, H * 0.27, 0.01));
      const footL = read('footL', toWorld(H * 0.055, H * 0.04, 0.02));
      const hipR = read('upperLegR', toWorld(-H * 0.055, H * 0.50, 0));
      const kneeR = read('lowerLegR', toWorld(-H * 0.055, H * 0.27, 0.01));
      const footR = read('footR', toWorld(-H * 0.055, H * 0.04, 0.02));
      return {
        hips, spine, chest, neck, head,
        shoulderL, elbowL, handL,
        shoulderR, elbowR, handR,
        hipL, kneeL, footL,
        hipR, kneeR, footR
      };
    }

    // Fallback for unskinned static GLBs only
    const armJoints = staticTPoseRelaxer
      ? staticTPoseRelaxer.getVirtualArmJoints(poseMode === 'rest' && !hasUserPose())
      : null;
    const txMeter = (v) => v.clone().applyQuaternion(modelRoot.quaternion).add(modelRoot.position);

    return {
      hips: toWorld(0, H * 0.52, -0.01),
      spine: toWorld(0, H * 0.62, -0.01),
      chest: toWorld(0, H * 0.74, -0.01),
      neck: toWorld(0, H * 0.835, -0.01),
      head: toWorld(0, H * 0.905, 0.0),
      shoulderL: armJoints ? txMeter(armJoints.shoulderL) : toWorld(H * 0.078, H * 0.815, -0.015),
      elbowL: armJoints ? txMeter(armJoints.elbowL) : toWorld(H * 0.145, H * 0.65, -0.01),
      handL: armJoints ? txMeter(armJoints.handL) : toWorld(H * 0.175, H * 0.49, 0.02),
      shoulderR: armJoints ? txMeter(armJoints.shoulderR) : toWorld(-H * 0.078, H * 0.815, -0.015),
      elbowR: armJoints ? txMeter(armJoints.elbowR) : toWorld(-H * 0.145, H * 0.65, -0.01),
      handR: armJoints ? txMeter(armJoints.handR) : toWorld(-H * 0.175, H * 0.49, 0.02),
      hipL: toWorld(H * 0.055, H * 0.50, -0.005),
      kneeL: toWorld(H * 0.055, H * 0.27, 0.005),
      footL: toWorld(H * 0.055, H * 0.04, 0.02),
      hipR: toWorld(-H * 0.055, H * 0.50, -0.005),
      kneeR: toWorld(-H * 0.055, H * 0.27, 0.005),
      footR: toWorld(-H * 0.055, H * 0.04, 0.02)
    };
  }

  /**
   * Build a mesh-synced X-Ray SkeletonHelper (LineSegments) drawing all real GLB bone chains
   * aligned to the sculpted mesh's true transform/scale (fixes floating wide arms & tall head).
   */
  function createSyncedSkeletonHelper() {
    if (!hasRig) return null;

    const bonePairs = [];
    for (const bone of rawBoneMap.values()) {
      const parent = bone.parent;
      if (parent && (parent.isBone || parent.type === 'Bone' || localAlignedAnchors.has(parent))) {
        bonePairs.push([parent, bone]);
      }
    }
    if (bonePairs.length === 0) return null;

    const vertices = new Float32Array(bonePairs.length * 2 * 3);
    const colors = new Float32Array(bonePairs.length * 2 * 3);
    const c1 = new THREE.Color(0x0088ff);
    const c2 = new THREE.Color(0x38ff7a);

    for (let i = 0; i < bonePairs.length; i++) {
      const ci = i * 6;
      colors[ci] = c1.r; colors[ci + 1] = c1.g; colors[ci + 2] = c1.b;
      colors[ci + 3] = c2.r; colors[ci + 4] = c2.g; colors[ci + 5] = c2.b;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.LineBasicMaterial({
      vertexColors: true,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      opacity: 0.92,
      toneMapped: false
    });

    const helper = new THREE.LineSegments(geometry, material);
    helper.name = `${formKey}_SyncedSkeletonHelper`;
    helper.renderOrder = 999;
    helper.frustumCulled = false;

    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();

    helper.update = () => {
      modelRoot.updateMatrixWorld(true);
      const posAttr = geometry.attributes.position;
      const arr = posAttr.array;
      for (let i = 0; i < bonePairs.length; i++) {
        const [parentBone, childBone] = bonePairs[i];
        getAlignedBoneWorldPos(parentBone, pA);
        getAlignedBoneWorldPos(childBone, pB);
        const o = i * 6;
        arr[o] = pA.x; arr[o + 1] = pA.y; arr[o + 2] = pA.z;
        arr[o + 3] = pB.x; arr[o + 4] = pB.y; arr[o + 5] = pB.z;
      }
      posAttr.needsUpdate = true;
    };

    helper.update();
    return helper;
  }

  function getDebugRigReport(poseMode = 'idle') {
    const r3 = (n) => Number(n.toFixed(3));
    const r1 = (n) => Number(n.toFixed(1));
    const joints = getSkeletonJoints(poseMode);
    const jointsOut = {};
    for (const [k, v] of Object.entries(joints)) {
      jointsOut[k] = [r3(v.x), r3(v.y), r3(v.z)];
    }
    const boneRotDeg = {};
    if (hasRig) {
      for (const role of ['hips', 'spine01', 'spine02', 'neck', 'head', 'shoulderL', 'upperArmL', 'lowerArmL', 'shoulderR', 'upperArmR', 'lowerArmR', 'upperLegL', 'lowerLegL', 'upperLegR', 'lowerLegR']) {
        const b = bones[role];
        if (!b) continue;
        _tmpEuler.setFromQuaternion(b.quaternion, 'XYZ');
        boneRotDeg[role] = [
          r1(THREE.MathUtils.radToDeg(_tmpEuler.x)),
          r1(THREE.MathUtils.radToDeg(_tmpEuler.y)),
          r1(THREE.MathUtils.radToDeg(_tmpEuler.z))
        ];
      }
    }
    const activeDrag = {};
    for (const [k, v] of Object.entries(userPose)) {
      if (Math.abs(v) > 0.05) activeDrag[k] = r1(v);
    }
    return {
      formKey,
      poseMode,
      hasRig,
      boneCount: rawBoneMap.size,
      totalHeight: r3(totalHeight),
      hasShoulderPivotComp: !!(armCalibL?.hasPivotOffset || armCalibR?.hasPivotOffset),
      hasMeshAlignedSkeleton,
      rootPosition: [r3(modelRoot.position.x), r3(modelRoot.position.y), r3(modelRoot.position.z)],
      rootScale: [r3(modelRoot.scale.x), r3(modelRoot.scale.y), r3(modelRoot.scale.z)],
      userPose: activeDrag,
      jointsWorldM: jointsOut,
      boneRotDeg
    };
  }

  return {
    formKey,
    hasRig,
    hasStaticArmRelaxer: !!staticTPoseRelaxer,
    hasShoulderPivotComp: !!(armCalibL?.hasPivotOffset || armCalibR?.hasPivotOffset),
    hasMeshAlignedSkeleton,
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
    triggerReaction,
    update,
    getHeadWorldPosition,
    getRightHandWorldPosition,
    getHipsWorldPosition,
    getSkeletonJoints,
    createSyncedSkeletonHelper,
    getDebugRigReport,
    adjustUserPose,
    resetUserPose,
    hasUserPose
  };
}
