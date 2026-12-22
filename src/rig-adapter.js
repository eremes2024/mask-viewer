import * as THREE from 'three';
import { createSelfCollisionSystem } from './self-collision.js';
import {
  ANATOMICAL_JOINT_LIMITS,
  ROM_JOINT_CATALOG,
  buildUserPoseLimits,
  clampAllUserPoseAngles
} from './joint-limits.js';
import { sharpenBodyJointSkinWeights } from './joint-skinning.js';
import { createCompliantPushSystem } from './compliant-push.js';
export { ANATOMICAL_JOINT_LIMITS, ROM_JOINT_CATALOG };

// ======================================================
// Isolated Per-GLB Skeleton & Safe Pose Adapter
// ======================================================
// Rules enforced by design:
// 1. Each loaded GLB has its own isolated boneMap, restQuaternion, restPosition, restScale.
// 2. Separate arm-tuning profiles for 'normal' (kead_before.glb) and 'mask' (kead_after.glb)
//    so approved mask-form shoulders & arms are preserved 100%.
// 3. Locks ALL finger bones and ALL *_s_* deltoid/shoulder scale-helper bones strictly to rest pose.
// 4. Computes arm-lowering, elbow-bend, and twist-distribution axes from REAL bone vectors in local space.
// 5. Compensates 3D bone socket offsets around true anatomical pivots (zero shoulder tear or wrist S-curve).
// 6. Enforces anatomical joint clamps, forearm/upper-arm/shin twist distribution, and per-GLB self-collision push-out.

export const BONE_ALIASES = {
  hips: ['cf_J_Hips', 'Hips', 'mixamorigHips', 'J_Bip_C_Hips', 'pelvis', 'hips'],
  kosi01: ['cf_J_Kosi01', 'Pelvis', 'pelvis'],
  spine01: ['cf_J_Spine01', 'Spine', 'mixamorigSpine', 'J_Bip_C_Spine', 'spine'],
  spine02: ['cf_J_Spine02', 'Spine1', 'Chest', 'mixamorigSpine1', 'J_Bip_C_Chest', 'chest'],
  spine03: ['cf_J_Spine03', 'Spine2', 'UpperChest', 'mixamorigSpine2', 'J_Bip_C_UpperChest', 'upper_chest'],
  neck: ['cf_J_Neck', 'Neck', 'mixamorigNeck', 'J_Bip_C_Neck', 'neck'],
  head: ['cf_J_Head', 'Head', 'mixamorigHead', 'J_Bip_C_Head', 'head'],
  shoulderL: ['cf_J_Shoulder_L', 'LeftShoulder', 'mixamorigLeftShoulder', 'J_Bip_L_Shoulder', 'shoulder.L', 'shoulder_L'],
  shoulderR: ['cf_J_Shoulder_R', 'RightShoulder', 'mixamorigRightShoulder', 'J_Bip_R_Shoulder', 'shoulder.R', 'shoulder_R'],
  upperArmL: ['cf_J_ArmUp00_L', 'LeftUpperArm', 'mixamorigLeftArm', 'J_Bip_L_UpperArm', 'upper_arm.L'],
  upperArmR: ['cf_J_ArmUp00_R', 'RightUpperArm', 'mixamorigRightArm', 'J_Bip_R_UpperArm', 'upper_arm.R'],
  armUpRoll1L: ['cf_J_ArmUp01_Roll_L', 'cf_J_ArmUp01_dam_L'],
  armUpRoll1R: ['cf_J_ArmUp01_Roll_R', 'cf_J_ArmUp01_dam_R'],
  armUpRoll2L: ['cf_J_ArmUp02_Roll_L', 'cf_J_ArmUp02_dam_L'],
  armUpRoll2R: ['cf_J_ArmUp02_Roll_R', 'cf_J_ArmUp02_dam_R'],
  armUpRoll3L: ['cf_J_ArmUp03_Roll_L', 'cf_J_ArmUp03_dam_L'],
  armUpRoll3R: ['cf_J_ArmUp03_Roll_R', 'cf_J_ArmUp03_dam_R'],
  armElboDamL: ['cf_J_ArmElbo_dam_01_L'],
  armElboDamR: ['cf_J_ArmElbo_dam_01_R'],
  armElboLowSL: ['cf_J_ArmElbo_low_s_L'],
  armElboLowSR: ['cf_J_ArmElbo_low_s_R'],
  armElboUraDamL: ['cf_J_ArmElboura_dam_L'],
  armElboUraDamR: ['cf_J_ArmElboura_dam_R'],
  armElboUraSL: ['cf_J_ArmElboura_s_L'],
  armElboUraSR: ['cf_J_ArmElboura_s_R'],
  lowerArmL: ['cf_J_ArmLow01_L', 'LeftLowerArm', 'mixamorigLeftForeArm', 'J_Bip_L_LowerArm', 'forearm.L'],
  lowerArmR: ['cf_J_ArmLow01_R', 'RightLowerArm', 'mixamorigRightForeArm', 'J_Bip_R_LowerArm', 'forearm.R'],
  armLow01SL: ['cf_J_ArmLow01_s_L'],
  armLow01SR: ['cf_J_ArmLow01_s_R'],
  armLow02L: ['cf_J_ArmLow01_Roll_L', 'cf_J_ArmLow02_dam_L', 'cf_J_ArmLow02_s_L'],
  armLow02R: ['cf_J_ArmLow01_Roll_R', 'cf_J_ArmLow02_dam_R', 'cf_J_ArmLow02_s_R'],
  wristRollL: ['cf_J_Hand_Wrist_dam_L', 'cf_J_ArmLow02_Roll_L'],
  wristRollR: ['cf_J_Hand_Wrist_dam_R', 'cf_J_ArmLow02_Roll_R'],
  handL: ['cf_J_Hand_L', 'LeftHand', 'mixamorigLeftHand', 'J_Bip_L_Hand', 'hand.L'],
  handR: ['cf_J_Hand_R', 'RightHand', 'mixamorigRightHand', 'J_Bip_R_Hand', 'hand.R'],
  upperLegL: ['cf_J_LegUp00_L', 'LeftUpperLeg', 'mixamorigLeftUpLeg', 'J_Bip_L_UpperLeg', 'thigh.L'],
  upperLegR: ['cf_J_LegUp00_R', 'RightUpperLeg', 'mixamorigRightUpLeg', 'J_Bip_R_UpperLeg', 'thigh.R'],
  legUp01L: ['cf_J_LegUp01_L'],
  legUp01R: ['cf_J_LegUp01_R'],
  legUp02L: ['cf_J_LegUp02_L'],
  legUp02R: ['cf_J_LegUp02_R'],
  legUp03L: ['cf_J_LegUp03_L'],
  legUp03R: ['cf_J_LegUp03_R'],
  legKneeDamL: ['cf_J_LegKnee_dam_L'],
  legKneeDamR: ['cf_J_LegKnee_dam_R'],
  legKneeLowSL: ['cf_J_LegKnee_low_s_L'],
  legKneeLowSR: ['cf_J_LegKnee_low_s_R'],
  legKneeBackL: ['cf_J_LegKnee_back_L'],
  legKneeBackR: ['cf_J_LegKnee_back_R'],
  legKneeBackSL: ['cf_J_LegKnee_back_s_L'],
  legKneeBackSR: ['cf_J_LegKnee_back_s_R'],
  lowerLegL: ['cf_J_LegLow01_L', 'LeftLowerLeg', 'mixamorigLeftLeg', 'J_Bip_L_LowerLeg', 'shin.L'],
  lowerLegR: ['cf_J_LegLow01_R', 'RightLowerLeg', 'mixamorigRightLeg', 'J_Bip_R_LowerLeg', 'shin.R'],
  legLow01SL: ['cf_J_LegLow01_s_L'],
  legLow01SR: ['cf_J_LegLow01_s_R'],
  legLowRollL: ['cf_J_LegLowRoll_L', 'cf_J_LegLow02_Roll_L'],
  legLowRollR: ['cf_J_LegLowRoll_R', 'cf_J_LegLow02_Roll_R'],
  footL: ['cf_J_Foot01_L', 'LeftFoot', 'mixamorigLeftFoot', 'J_Bip_L_Foot', 'foot.L'],
  footR: ['cf_J_Foot01_R', 'RightFoot', 'mixamorigRightFoot', 'J_Bip_R_Foot', 'foot.R']
};

const FINGER_REGEX = /(thumb|index|middle|ring|little|pinky|finger|hand_.*0[1-3])/i;
const LOCKED_SHOULDER_REGEX = /(shoulder|clavicle|armup0[1-3]_s|armup01_dam)/i;
const STATIC_ARM_SKIP_REGEX = /(head|hair|eye|lash|glasses|megane|tooth|tang|skirt|bot_|shorts|panst|shoes|sneak|pump)/i;
// Filter non-anatomical HS2 cage/physics/origin helper bones from visual SkeletonHelper so lines never float wide
const SKELETON_HELPER_SKIP_REGEX = /(legsk|cf_j_sk_|spinesk|vagina|cf_j_ana|belly_pivot|belly_low|siri|mune|neutral_bone|bodytop|p_cf_anim|cf_j_root|cf_n_height|_dam|_s$|_s_[lr]$|face_?root|eye|mayu|earbase|k_f_|f_t_|f_k_|f_pv_|hs2_colliders)/i;
const ARM_BONE_REGION_REGEX = /(shoulder|armup|armlow|hand|thumb|index|middle|ring|little|pinky|wrist|elbo)/i;
const LEG_BONE_REGION_REGEX = /(legup|leglow|legknee|foot|toes)/i;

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

// Master Human Anatomical Joint Limits (Natural Flexible) are imported and re-exported from ./joint-limits.js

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

function isBoneAncestor(candidateAncestor, node) {
  if (!candidateAncestor || !node) return false;
  let cur = node.parent;
  while (cur) {
    if (cur === candidateAncestor) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Measure actual rest-pose anatomical landmarks (shoulder socket Y, arm centerline Y/Z, arm max X span,
 * torso/waist/hip/bust/thigh/calf cross-sections, and head bounds) directly from the loaded GLB meshes
 * so HS2 bone-to-mesh alignment, SkeletonHelper, and self-collision colliders fit each GLB accurately.
 */
function measureRestMeshLandmarks(modelRoot, bodyMesh, headMesh, totalHeight) {
  let armYSum = 0;
  let armZSum = 0;
  let armSamples = 0;
  let maxArmAbsX = 0;

  let shBandMinY = Infinity;
  let shBandMaxY = -Infinity;
  let shBandSamples = 0;

  // Per-region cross-section accumulators for SkeletonHelper & Self-Collision calibration
  let chestMaxX = 0, chestSamples = 0;
  let bustMaxZ = -Infinity, bustPeakXSum = 0, bustPeakYSum = 0, bustPeakSamples = 0;
  let waistMaxX = 0, waistMinZ = Infinity, waistMaxZ = -Infinity, waistSamples = 0;
  let hipMaxX = 0, hipMinZ = Infinity, hipMaxZ = -Infinity, hipSamples = 0;
  let thighAbsXSum = 0, thighMinAbsX = Infinity, thighMaxAbsX = 0, thighZSum = 0, thighSamples = 0;
  let calfAbsXSum = 0, calfMinAbsX = Infinity, calfMaxAbsX = 0, calfZSum = 0, calfSamples = 0;

  const bandYMin = totalHeight * 0.66;
  const bandYMax = totalHeight * 0.92;
  const armXMin = totalHeight * 0.16;
  const armXMax = totalHeight * 0.36;
  const shXMin = totalHeight * 0.068;
  const shXMax = totalHeight * 0.112;
  const shYMin = totalHeight * 0.75;
  const shYMax = totalHeight * 0.90;

  const chestYMin = totalHeight * 0.70, chestYMax = totalHeight * 0.775;
  const bustYMin = totalHeight * 0.68, bustYMax = totalHeight * 0.77;
  const waistYMin = totalHeight * 0.585, waistYMax = totalHeight * 0.655;
  const hipYMin = totalHeight * 0.485, hipYMax = totalHeight * 0.555;
  const thighYMin = totalHeight * 0.33, thighYMax = totalHeight * 0.44;
  const calfYMin = totalHeight * 0.11, calfYMax = totalHeight * 0.27;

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

      const ax = Math.abs(_tmpV.x);
      const y = _tmpV.y;
      const z = _tmpV.z;

      if (y >= bandYMin && y <= bandYMax) {
        if (ax > maxArmAbsX) maxArmAbsX = ax;
        if (ax >= armXMin && ax <= armXMax) {
          armYSum += y;
          armZSum += z;
          armSamples++;
        }
        if (ax >= shXMin && ax <= shXMax && y >= shYMin && y <= shYMax) {
          if (y < shBandMinY) shBandMinY = y;
          if (y > shBandMaxY) shBandMaxY = y;
          shBandSamples++;
        }
      }

      if (y >= chestYMin && y <= chestYMax && ax <= totalHeight * 0.13) {
        if (ax > chestMaxX) chestMaxX = ax;
        chestSamples++;
      }
      if (y >= bustYMin && y <= bustYMax && ax <= totalHeight * 0.11 && z > 0.01) {
        if (z > bustMaxZ) bustMaxZ = z;
        if (z > 0.045 && ax > totalHeight * 0.015) {
          bustPeakXSum += ax;
          bustPeakYSum += y;
          bustPeakSamples++;
        }
      }
      if (y >= waistYMin && y <= waistYMax && ax <= totalHeight * 0.14) {
        if (ax > waistMaxX) waistMaxX = ax;
        if (z < waistMinZ) waistMinZ = z;
        if (z > waistMaxZ) waistMaxZ = z;
        waistSamples++;
      }
      if (y >= hipYMin && y <= hipYMax && ax <= totalHeight * 0.16) {
        if (ax > hipMaxX) hipMaxX = ax;
        if (z < hipMinZ) hipMinZ = z;
        if (z > hipMaxZ) hipMaxZ = z;
        hipSamples++;
      }
      if (y >= thighYMin && y <= thighYMax && ax > 0.008 && ax <= totalHeight * 0.15) {
        thighAbsXSum += ax;
        if (ax < thighMinAbsX) thighMinAbsX = ax;
        if (ax > thighMaxAbsX) thighMaxAbsX = ax;
        thighZSum += z;
        thighSamples++;
      }
      if (y >= calfYMin && y <= calfYMax && ax > 0.008 && ax <= totalHeight * 0.13) {
        calfAbsXSum += ax;
        if (ax < calfMinAbsX) calfMinAbsX = ax;
        if (ax > calfMaxAbsX) calfMaxAbsX = ax;
        calfZSum += z;
        calfSamples++;
      }
    }
  }

  let headMinY = totalHeight * 0.85;
  let headMaxY = totalHeight * 0.99;
  let headCenterY = totalHeight * 0.92;
  let headCenterZ = 0.0;
  let headRadiusX = totalHeight * 0.055;
  let headRadiusZ = totalHeight * 0.058;
  if (headMesh) {
    computeAccurateMeshWorldBox(headMesh, _tmpBox);
    if (!_tmpBox.isEmpty()) {
      headMinY = _tmpBox.min.y;
      headMaxY = _tmpBox.max.y;
      headCenterY = (_tmpBox.min.y + _tmpBox.max.y) * 0.5;
      headCenterZ = (_tmpBox.min.z + _tmpBox.max.z) * 0.5;
      headRadiusX = clamp((_tmpBox.max.x - _tmpBox.min.x) * 0.5, totalHeight * 0.044, totalHeight * 0.072);
      headRadiusZ = clamp((_tmpBox.max.z - _tmpBox.min.z) * 0.5, totalHeight * 0.046, totalHeight * 0.075);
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

  const chestHalfW = chestSamples > 20 ? clamp(chestMaxX, totalHeight * 0.058, totalHeight * 0.095) : totalHeight * 0.072;
  const waistHalfW = waistSamples > 20 ? clamp(waistMaxX, totalHeight * 0.052, totalHeight * 0.090) : totalHeight * 0.068;
  const waistHalfD = (waistSamples > 20 && Number.isFinite(waistMinZ) && Number.isFinite(waistMaxZ))
    ? clamp((waistMaxZ - waistMinZ) * 0.5, totalHeight * 0.042, totalHeight * 0.078)
    : totalHeight * 0.056;
  const waistCenterZ = (waistSamples > 20 && Number.isFinite(waistMinZ) && Number.isFinite(waistMaxZ))
    ? (waistMinZ + waistMaxZ) * 0.5
    : -0.01;
  const hipHalfW = hipSamples > 20 ? clamp(hipMaxX, totalHeight * 0.070, totalHeight * 0.120) : totalHeight * 0.092;
  const hipHalfD = (hipSamples > 20 && Number.isFinite(hipMinZ) && Number.isFinite(hipMaxZ))
    ? clamp((hipMaxZ - hipMinZ) * 0.5, totalHeight * 0.050, totalHeight * 0.088)
    : totalHeight * 0.068;
  const hipCenterZ = (hipSamples > 20 && Number.isFinite(hipMinZ) && Number.isFinite(hipMaxZ))
    ? (hipMinZ + hipMaxZ) * 0.5
    : -0.015;
  const meshThighCenterX = thighSamples > 20 ? clamp(thighAbsXSum / thighSamples, totalHeight * 0.036, totalHeight * 0.072) : totalHeight * 0.052;
  const meshThighCenterZ = thighSamples > 20 ? (thighZSum / thighSamples) : hipCenterZ;
  const thighRadius = (thighSamples > 20 && Number.isFinite(thighMinAbsX))
    ? clamp((thighMaxAbsX - thighMinAbsX) * 0.48, totalHeight * 0.034, totalHeight * 0.056)
    : totalHeight * 0.044;
  const meshLegLowCenterX = calfSamples > 20 ? clamp(calfAbsXSum / calfSamples, totalHeight * 0.032, totalHeight * 0.068) : meshThighCenterX;
  const meshLegLowCenterZ = calfSamples > 20 ? (calfZSum / calfSamples) : meshThighCenterZ;
  const calfRadius = (calfSamples > 20 && Number.isFinite(calfMinAbsX))
    ? clamp((calfMaxAbsX - calfMinAbsX) * 0.48, totalHeight * 0.024, totalHeight * 0.042)
    : totalHeight * 0.032;
  const bustPeakX = bustPeakSamples > 12 ? clamp(bustPeakXSum / bustPeakSamples, totalHeight * 0.030, totalHeight * 0.052) : totalHeight * 0.039;
  const bustCenterY = bustPeakSamples > 12 ? (bustPeakYSum / bustPeakSamples) : (totalHeight * 0.725);
  const resolvedBustMaxZ = Number.isFinite(bustMaxZ) ? bustMaxZ : (waistCenterZ + waistHalfD + 0.045);
  const bustProtrusion = clamp(resolvedBustMaxZ - (waistCenterZ + waistHalfD * 0.65), 0.035, 0.095);
  const bustRadius = clamp(bustProtrusion * 0.72 + totalHeight * 0.012, totalHeight * 0.036, totalHeight * 0.056);

  return {
    hasArmMeasurement: armSamples > 20,
    meshArmY,
    meshArmZ,
    shoulderSocketY,
    shoulderTopY: Number.isFinite(shBandMaxY) ? shBandMaxY : (shoulderSocketY + 0.035),
    maxArmAbsX: maxArmAbsX > totalHeight * 0.25 ? maxArmAbsX : totalHeight * 0.43,
    chestHalfW,
    waistHalfW,
    waistHalfD,
    waistCenterZ,
    hipHalfW,
    hipHalfD,
    hipCenterZ,
    meshThighCenterX,
    meshThighCenterZ,
    thighRadius,
    meshLegLowCenterX,
    meshLegLowCenterZ,
    calfRadius,
    bustPeakX,
    bustCenterY,
    bustMaxZ: resolvedBustMaxZ,
    bustRadius,
    headMinY,
    headMaxY,
    headCenterY,
    headCenterZ,
    headRadiusX,
    headRadiusZ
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
 * Convert a world-space meter offset vector (e.g. +1 cm backward) into a bone's parent-local
 * displacement vector (automatically accounts for uniformScale ~ 11.94 and parent rotation).
 */
function worldMeterVecToParentLocal(bone, worldVec) {
  if (!bone || !bone.parent || !worldVec) return new THREE.Vector3(0, 0, 0);
  _tmpInvMat.copy(bone.parent.matrixWorld).invert();
  const origin = new THREE.Vector3(0, 0, 0).applyMatrix4(_tmpInvMat);
  const tip = worldVec.clone().applyMatrix4(_tmpInvMat);
  return tip.sub(origin);
}

/**
 * Compute the exact local-space rotation axes to lower an upper arm from its real rest vector
 * (shoulder -> elbow) toward world -Y, bend the elbow strictly around its 1-axis hinge,
 * distribute progressive upper-arm & forearm roll, and articulate the clavicle & wrist around true 3D pivots.
 */
function computeArmLocalCalibration(
  upperArmBone,
  lowerArmBone,
  armLow02Bone,
  wristRollBone,
  armUpRoll1Bone,
  armUpRoll2Bone,
  armUpRoll3Bone,
  handBone,
  shoulderBone,
  workShoulderNode,
  socketTargetWorldPos,
  clavicleTargetWorldPos,
  elbowTargetWorldPos,
  armLow02TargetWorldPos,
  wristRollTargetWorldPos,
  armUpRoll1TargetWorldPos,
  armUpRoll2TargetWorldPos,
  armUpRoll3TargetWorldPos,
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

  // Exact local forward-bend axis for elbow/shoulder: cross(worldArmDir, worldForward(+Z))
  const worldForward = new THREE.Vector3(0, 0, 1);
  const worldForwardAxis = new THREE.Vector3().crossVectors(worldArmDir, worldForward);
  if (worldForwardAxis.lengthSq() > 1e-6) {
    worldForwardAxis.normalize();
  } else {
    worldForwardAxis.set(0, 1, 0);
  }

  let localShoulderDropAxis = null;
  let localShoulderFwdAxis = null;
  if (shoulderBone) {
    shoulderBone.getWorldQuaternion(_tmpQuatB);
    const invShQ = _tmpQuatB.clone().invert();
    localShoulderDropAxis = worldDropAxis.clone().applyQuaternion(invShQ).normalize();
    localShoulderFwdAxis = worldForwardAxis.clone().applyQuaternion(invShQ).normalize();
  }

  // Dynamic forearm longitudinal vector from real rest-pose lowerArm -> hand (distinct from upper arm, handles _L/_R symmetrically)
  const worldUpperArmDir = worldArmDir.clone();
  const worldForearmDir = worldArmDir.clone();
  if (handBone) {
    lowerArmBone.getWorldPosition(_tmpBonePosA);
    handBone.getWorldPosition(_tmpBonePosB);
    _tmpVecB.subVectors(_tmpBonePosB, _tmpBonePosA);
    if (_tmpVecB.lengthSq() > 1e-6) {
      worldForearmDir.copy(_tmpVecB).normalize();
    }
  }

  lowerArmBone.getWorldQuaternion(_tmpQuatB);
  const invLowerQ = _tmpQuatB.clone().invert();
  const localElbowBendAxis = worldForwardAxis.clone().applyQuaternion(invLowerQ).normalize();
  const localElbowInwardAxis = worldDropAxis.clone().applyQuaternion(invLowerQ).normalize();
  const localElbowArmAxis = worldForearmDir.clone().applyQuaternion(invLowerQ).normalize();
  const localArmForwardAxis = worldForwardAxis.clone().applyQuaternion(invUpperQ).normalize();

  // Progressive upper-arm twist/roll bones (cf_J_ArmUp01/02/03 Roll/dam) around dynamic worldUpperArmDir
  let localArmUpRoll1Axis = null;
  const armUpRoll1PivotOffsetLocal = armUpRoll1Bone
    ? computeBone3DPivotLocal(armUpRoll1Bone, armUpRoll1TargetWorldPos || socketTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (armUpRoll1Bone) {
    armUpRoll1Bone.getWorldQuaternion(_tmpQuatB);
    localArmUpRoll1Axis = worldUpperArmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }
  const isArmUpRoll1AncestorOfLower = isBoneAncestor(armUpRoll1Bone, lowerArmBone);

  let localArmUpRoll2Axis = null;
  const armUpRoll2PivotOffsetLocal = armUpRoll2Bone
    ? computeBone3DPivotLocal(armUpRoll2Bone, armUpRoll2TargetWorldPos || elbowTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (armUpRoll2Bone) {
    armUpRoll2Bone.getWorldQuaternion(_tmpQuatB);
    localArmUpRoll2Axis = worldUpperArmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }

  let localArmUpRoll3Axis = null;
  const armUpRoll3PivotOffsetLocal = armUpRoll3Bone
    ? computeBone3DPivotLocal(armUpRoll3Bone, armUpRoll3TargetWorldPos || elbowTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (armUpRoll3Bone) {
    armUpRoll3Bone.getWorldQuaternion(_tmpQuatB);
    localArmUpRoll3Axis = worldUpperArmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }

  // Mid-forearm twist bone (cf_J_ArmLow01_Roll / cf_J_ArmLow02_dam) around dynamic worldForearmDir
  let localArmLow02RollAxis = null;
  const armLow02PivotOffsetLocal = armLow02Bone
    ? computeBone3DPivotLocal(armLow02Bone, armLow02TargetWorldPos || elbowTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (armLow02Bone) {
    armLow02Bone.getWorldQuaternion(_tmpQuatB);
    localArmLow02RollAxis = worldForearmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }
  const isArmLow02AncestorOfHand = isBoneAncestor(armLow02Bone, handBone);

  // Distal wrist-cuff twist bone (cf_J_Hand_Wrist_dam) around dynamic worldForearmDir
  let localWristRollAxis = null;
  const wristRollPivotOffsetLocal = wristRollBone
    ? computeBone3DPivotLocal(wristRollBone, wristRollTargetWorldPos || handTargetWorldPos || elbowTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (wristRollBone) {
    wristRollBone.getWorldQuaternion(_tmpQuatB);
    localWristRollAxis = worldForearmDir.clone().applyQuaternion(_tmpQuatB.clone().invert()).normalize();
  }
  const isWristRollAncestorOfHand = isBoneAncestor(wristRollBone, handBone);

  // Hand/wrist (cf_J_Hand) exact anatomical local axes + dynamic restFingerDir / restPalmNormal
  // measured directly from actual finger bone rest positions (per-side, per-GLB — zero hardcoded Euler!)
  let localHandRollAxis = null;
  let localHandFlexAxis = null;
  let localHandUlnarAxis = null;
  let palmLocalAnchor = null;
  let palmInnerLocalAnchor = null;
  const restFingerDir = worldForearmDir.clone().normalize();
  const restPalmNormal = new THREE.Vector3(0, -1, 0);
  let localFingerDir = null;
  let localPalmNormal = null;
  const handPivotOffsetLocal = handBone
    ? computeBone3DPivotLocal(handBone, handTargetWorldPos)
    : new THREE.Vector3(0, 0, 0);
  if (handBone) {
    handBone.getWorldQuaternion(_tmpQuatB);
    const invHandQ = _tmpQuatB.clone().invert();
    localHandRollAxis = worldForearmDir.clone().applyQuaternion(invHandQ).normalize();
    localHandFlexAxis = worldForwardAxis.clone().applyQuaternion(invHandQ).normalize();
    localHandUlnarAxis = worldDropAxis.clone().applyQuaternion(invHandQ).normalize();

    // Locate real proximal finger bones dynamically under cf_J_Hand_L/R
    let idxBone = null;
    let midBone = null;
    let litBone = null;
    let thumbBone = null;
    handBone.traverse((child) => {
      if (child === handBone || !child.name) return;
      if (!idxBone && /Index01/i.test(child.name)) idxBone = child;
      if (!midBone && /Middle01/i.test(child.name)) midBone = child;
      if (!litBone && /(Little01|Pinky01)/i.test(child.name)) litBone = child;
      if (!thumbBone && /Thumb01/i.test(child.name)) thumbBone = child;
    });

    const pHandRest = handBone.getWorldPosition(new THREE.Vector3());
    let knuckleDistF = 0.056;
    let knuckleOffT = 0.0;
    if (midBone) {
      const vMid = midBone.getWorldPosition(new THREE.Vector3()).sub(pHandRest);
      const midLen = vMid.length();
      if (midLen > 1e-4) {
        restFingerDir.copy(vMid).divideScalar(midLen);
        knuckleDistF = clamp(midLen * 0.85, 0.044, 0.068);
      }
    } else if (idxBone && litBone) {
      const vAvg = idxBone.getWorldPosition(new THREE.Vector3())
        .add(litBone.getWorldPosition(new THREE.Vector3()))
        .multiplyScalar(0.5)
        .sub(pHandRest);
      const avgLen = vAvg.length();
      if (avgLen > 1e-4) {
        restFingerDir.copy(vAvg).divideScalar(avgLen);
        knuckleDistF = clamp(avgLen * 0.85, 0.044, 0.068);
      }
    }

    if (idxBone && litBone) {
      const vIdx = idxBone.getWorldPosition(new THREE.Vector3()).sub(pHandRest);
      const vLit = litBone.getWorldPosition(new THREE.Vector3()).sub(pHandRest);
      // Left hand (+X): vLit x vIdx -> palmar normal (-Y); Right hand (-X): vIdx x vLit -> palmar normal (-Y)
      const isLeftSide = worldForearmDir.x >= 0;
      const rawPalmN = isLeftSide
        ? new THREE.Vector3().crossVectors(vLit, vIdx)
        : new THREE.Vector3().crossVectors(vIdx, vLit);
      if (rawPalmN.lengthSq() > 1e-10) {
        rawPalmN.normalize();
        // Self-verify palmar orientation against Thumb01 (thumb sits strictly on the palmar side)
        if (thumbBone) {
          const vThumb = thumbBone.getWorldPosition(new THREE.Vector3()).sub(pHandRest);
          vThumb.addScaledVector(restFingerDir, -vThumb.dot(restFingerDir));
          if (vThumb.lengthSq() > 1e-10 && rawPalmN.dot(vThumb) < -1e-5) {
            rawPalmN.negate();
          }
        }
        restPalmNormal.copy(rawPalmN);
      }
    }

    // Orthonormalize restPalmNormal against restFingerDir
    restPalmNormal.addScaledVector(restFingerDir, -restPalmNormal.dot(restFingerDir));
    if (restPalmNormal.lengthSq() > 1e-8) restPalmNormal.normalize();
    else restPalmNormal.set(0, -1, 0);

    const restHandSide = new THREE.Vector3().crossVectors(restFingerDir, restPalmNormal).normalize();
    if (idxBone && litBone) {
      const vPalmMid = idxBone.getWorldPosition(new THREE.Vector3())
        .add(litBone.getWorldPosition(new THREE.Vector3()))
        .multiplyScalar(0.5)
        .sub(pHandRest);
      knuckleOffT = clamp(vPalmMid.dot(restHandSide) * 0.65, -0.014, 0.014);
    }

    localFingerDir = restFingerDir.clone().applyQuaternion(invHandQ).normalize();
    localPalmNormal = restPalmNormal.clone().applyQuaternion(invHandQ).normalize();

    if (handTargetWorldPos) {
      // Real palm center sits ~6cm past wrist along fingers and ~2.6cm off palm surface
      const palmWorld = handTargetWorldPos.clone()
        .addScaledVector(restFingerDir, 0.060)
        .addScaledVector(restPalmNormal, 0.026);
      palmLocalAnchor = handBone.worldToLocal(palmWorld);
      // True inner palm/knuckle skin contact surface measured per-side from real finger bones
      const palmInnerWorld = handTargetWorldPos.clone()
        .addScaledVector(restFingerDir, knuckleDistF)
        .addScaledVector(restPalmNormal, 0.010)
        .addScaledVector(restHandSide, knuckleOffT);
      palmInnerLocalAnchor = handBone.worldToLocal(palmInnerWorld);
    }
    var wristToPalmF = knuckleDistF;
    var wristToPalmN = 0.010;
    var wristToPalmT = knuckleOffT;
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

  // Analytical 2-Bone Arm IK rest calibration (strictly per-GLB isolated)
  const upperArmRestWorldQuat = upperArmBone.getWorldQuaternion(new THREE.Quaternion());
  const handRestWorldQuat = handBone ? handBone.getWorldQuaternion(new THREE.Quaternion()) : new THREE.Quaternion();
  const shoulderSocketInParent = (upperArmBone.parent && resolvedSocketPos)
    ? upperArmBone.parent.worldToLocal(resolvedSocketPos.clone())
    : upperArmBone.position.clone();
  const fallbackElbowPos = lowerArmBone.getWorldPosition(new THREE.Vector3());
  const fallbackHandPos = handBone ? handBone.getWorldPosition(new THREE.Vector3()) : fallbackElbowPos.clone().addScaledVector(worldForearmDir, 0.22);
  const ikSocketPos = resolvedSocketPos || upperArmBone.getWorldPosition(new THREE.Vector3());
  const ikElbowPos = elbowTargetWorldPos || fallbackElbowPos;
  const ikHandPos = handTargetWorldPos || fallbackHandPos;
  const ikUpperArmLen = clamp(ikSocketPos.distanceTo(ikElbowPos), 0.14, 0.38);
  const ikForearmLen = clamp(ikElbowPos.distanceTo(ikHandPos), 0.12, 0.36);

  return {
    neededDropRad: upperArmDropRad,
    shoulderShareRad,
    armForwardRad: THREE.MathUtils.degToRad(profile.armForwardDeg || 0),
    elbowBendRad: THREE.MathUtils.degToRad(profile.elbowForwardBendDeg),
    forearmInwardRad: THREE.MathUtils.degToRad(profile.forearmInwardDeg || 0),
    wristRelaxRad: THREE.MathUtils.degToRad(profile.wristRelaxDeg || 0),
    worldUpperArmDir,
    worldForearmDir,
    restFingerDir,
    restPalmNormal,
    localFingerDir,
    localPalmNormal,
    wristToPalmF: wristToPalmF ?? 0.056,
    wristToPalmN: wristToPalmN ?? 0.010,
    wristToPalmT: wristToPalmT ?? 0.0,
    worldElbowBendAxis: worldForwardAxis.clone(),
    elbowTargetWorldPos: elbowTargetWorldPos ? elbowTargetWorldPos.clone() : null,
    upperArmRestWorldQuat,
    handRestWorldQuat,
    shoulderSocketInParent,
    ikUpperArmLen,
    ikForearmLen,
    localDropAxis,
    localArmAxis,
    localShoulderDropAxis,
    localShoulderFwdAxis,
    localArmForwardAxis,
    localElbowBendAxis,
    localElbowInwardAxis,
    localElbowArmAxis,
    localArmUpRoll1Axis,
    isArmUpRoll1AncestorOfLower,
    localArmUpRoll2Axis,
    localArmUpRoll3Axis,
    localArmLow02RollAxis,
    isArmLow02AncestorOfHand,
    localWristRollAxis,
    isWristRollAncestorOfHand,
    localHandRollAxis,
    localHandFlexAxis,
    localHandUlnarAxis,
    palmLocalAnchor,
    palmInnerLocalAnchor,
    pivotOffsetLocal,
    hasPivotOffset: pivotOffsetLocal.lengthSq() > 1e-6,
    shoulderPivotOffsetLocal,
    hasShoulderPivotOffset: shoulderPivotOffsetLocal.lengthSq() > 1e-6,
    elbowPivotOffsetLocal,
    hasElbowPivotOffset: elbowPivotOffsetLocal.lengthSq() > 1e-6,
    armUpRoll1PivotOffsetLocal,
    hasArmUpRoll1PivotOffset: armUpRoll1PivotOffsetLocal.lengthSq() > 1e-6,
    armUpRoll2PivotOffsetLocal,
    hasArmUpRoll2PivotOffset: armUpRoll2PivotOffsetLocal.lengthSq() > 1e-6,
    armUpRoll3PivotOffsetLocal,
    hasArmUpRoll3PivotOffset: armUpRoll3PivotOffsetLocal.lengthSq() > 1e-6,
    armLow02PivotOffsetLocal,
    hasArmLow02PivotOffset: armLow02PivotOffsetLocal.lengthSq() > 1e-6,
    wristRollPivotOffsetLocal,
    hasWristRollPivotOffset: wristRollPivotOffsetLocal.lengthSq() > 1e-6,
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

  // Sanitize hair mesh skinning: re-bind any rogue vertices skinned to non-head bones (e.g. neutral_bone under Armature)
  // onto the head/hair bone hierarchy so hair never stretches into black spikes when bending or kneeling!
  if (hasRig && bones.head) {
    const isUnderHead = (node) => {
      let cur = node;
      while (cur) {
        if (cur === bones.head) return true;
        cur = cur.parent;
      }
      return false;
    };
    modelRoot.traverse((obj) => {
      if (!obj.isSkinnedMesh || !obj.skeleton || !/hair|kami|ahoge|ponytail|braid/i.test(obj.name || '')) return;
      const skBones = obj.skeleton.bones;
      if (!skBones || skBones.length === 0) return;
      const validFlags = skBones.map((b) => isUnderHead(b));
      let fallbackIdx = skBones.findIndex((b, idx) => validFlags[idx] && /hairb_top|hair_top|hair_root/i.test(b.name || ''));
      if (fallbackIdx < 0) fallbackIdx = skBones.indexOf(bones.head);
      if (fallbackIdx < 0) fallbackIdx = validFlags.findIndex(Boolean);
      if (fallbackIdx < 0) return;

      const si = obj.geometry?.attributes?.skinIndex;
      const sw = obj.geometry?.attributes?.skinWeight;
      if (!si || !sw) return;
      let fixedVerts = 0;
      for (let i = 0; i < si.count; i++) {
        let dirty = false;
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k);
          if (w > 1e-4) {
            const bi = si.getComponent(i, k);
            if (!validFlags[bi]) {
              si.setComponent(i, k, fallbackIdx);
              dirty = true;
            }
          }
        }
        if (dirty) fixedVerts++;
      }
      if (fixedVerts > 0) {
        si.needsUpdate = true;
      }
    });
  }

  // Auto-detect high heels vs flat sneakers from rest foot-to-toes vertical drop (before ~0.069m flat, after ~0.161m heels)
  const isHighHeels = (() => {
    const fL = bones.footL || bones.footR;
    const tL = rawBoneMap.get('cf_J_Toes01_L') || rawBoneMap.get('cf_J_Toes01_R');
    if (fL && tL) {
      fL.getWorldPosition(_tmpBonePosA);
      tL.getWorldPosition(_tmpBonePosB);
      return (_tmpBonePosA.y - _tmpBonePosB.y) > 0.115;
    }
    return formKey === 'mask';
  })();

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

  // Build per-bone rest-pose mesh-aligned local anchors FIRST using PER-REGION mesh measurements
  // so SkeletonHelper, joint pivots, and drag handles sit strictly inside BOTH kead_before and kead_after meshes.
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
    let bShoulderX = 0.155;
    if (bones.upperArmL && bones.upperArmR) {
      bones.upperArmL.getWorldPosition(_tmpBonePosA);
      bones.upperArmR.getWorldPosition(_tmpBonePosB);
      bArmY = (_tmpBonePosA.y + _tmpBonePosB.y) * 0.5;
      bShoulderX = (Math.abs(_tmpBonePosA.x) + Math.abs(_tmpBonePosB.x)) * 0.5;
    } else if (bones.upperArmL || bones.upperArmR) {
      (bones.upperArmL || bones.upperArmR).getWorldPosition(_tmpBonePosA);
      bArmY = _tmpBonePosA.y;
      bShoulderX = Math.abs(_tmpBonePosA.x);
    }

    let bLegX = 0.105;
    let bHipY = bArmY * 0.72;
    if (bones.upperLegL && bones.upperLegR) {
      bones.upperLegL.getWorldPosition(_tmpBonePosA);
      bones.upperLegR.getWorldPosition(_tmpBonePosB);
      bLegX = (Math.abs(_tmpBonePosA.x) + Math.abs(_tmpBonePosB.x)) * 0.5;
      bHipY = (_tmpBonePosA.y + _tmpBonePosB.y) * 0.5;
    } else if (bones.upperLegL || bones.upperLegR) {
      (bones.upperLegL || bones.upperLegR).getWorldPosition(_tmpBonePosA);
      bLegX = Math.abs(_tmpBonePosA.x);
      bHipY = _tmpBonePosA.y;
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

    // Per-region horizontal alignment calibrated to actual sculpted bodyMesh width (fixes kead_after wide skeleton!)
    const armShoulderTargetX = clamp(
      (restLandmarks.chestHalfW || totalHeight * 0.070) + 0.012,
      totalHeight * 0.064,
      totalHeight * 0.078
    );
    const armTipTargetX = restLandmarks.maxArmAbsX * 0.985;
    const legUpperScaleX = (bLegX > 0.02 && restLandmarks.meshThighCenterX > 0.02)
      ? clamp(restLandmarks.meshThighCenterX / bLegX, 0.52, 0.94)
      : Math.min(alignedScaleX, 0.85);
    const legLowerScaleX = (bLegX > 0.02 && restLandmarks.meshLegLowCenterX > 0.02)
      ? clamp(restLandmarks.meshLegLowCenterX / bLegX, 0.48, 0.94)
      : legUpperScaleX;
    const torsoScaleX = clamp(
      Math.min(alignedScaleX, (restLandmarks.hipHalfW || totalHeight * 0.09) / 0.125),
      0.62,
      0.88
    );

    const denomLower = bArmY - bFootY;
    const scaleYLower = denomLower > 0.20 ? clamp((mArmY - mFootY) / denomLower, 0.55, 1.25) : 1.0;
    const denomUpper = bHeadY - bArmY;
    const scaleYUpper = denomUpper > 0.04 ? clamp((mHeadY - mArmY) / denomUpper, 0.55, 1.65) : scaleYLower;
    const scaleYAboveHead = Math.min(torsoScaleX, 0.82);

    hasMeshAlignedSkeleton =
      Math.abs(mArmY - bArmY) > 0.025 ||
      Math.abs(mHeadY - bHeadY) > 0.025 ||
      Math.abs(1.0 - alignedScaleX) > 0.03 ||
      Math.abs(1.0 - legUpperScaleX) > 0.04;

    for (const b of rawBoneMap.values()) {
      if (!hasMeshAlignedSkeleton) {
        localAlignedAnchors.set(b, new THREE.Vector3(0, 0, 0));
        continue;
      }
      const nm = b.name || '';
      b.getWorldPosition(_tmpBonePosA);
      const rawX = _tmpBonePosA.x;
      const rawY = _tmpBonePosA.y;
      const rawZ = _tmpBonePosA.z;
      const absX = Math.abs(rawX);
      const signX = rawX >= 0 ? 1 : -1;

      let mx;
      let mz;
      if (ARM_BONE_REGION_REGEX.test(nm)) {
        if (absX <= bShoulderX && bShoulderX > 0.02) {
          mx = signX * (absX / bShoulderX) * armShoulderTargetX;
        } else if (bMaxArmX > bShoulderX + 0.05) {
          const tArm = clamp((absX - bShoulderX) / (bMaxArmX - bShoulderX), 0, 1);
          mx = signX * (armShoulderTargetX + (armTipTargetX - armShoulderTargetX) * tArm);
        } else {
          mx = rawX * alignedScaleX;
        }
        const zBlend = clamp((absX - bShoulderX * 0.5) / Math.max(0.15, bShoulderX * 2.0), 0, 1);
        const scaledZ = rawZ * torsoScaleX;
        mz = restLandmarks.hasArmMeasurement
          ? (scaledZ * (1 - zBlend) + restLandmarks.meshArmZ * zBlend)
          : scaledZ;
      } else if (LEG_BONE_REGION_REGEX.test(nm)) {
        const tLegY = clamp((rawY - bFootY) / Math.max(0.20, bHipY - bFootY), 0, 1);
        const legSX = legLowerScaleX + (legUpperScaleX - legLowerScaleX) * tLegY;
        mx = rawX * legSX;
        const targetLegZ = restLandmarks.meshLegLowCenterZ + (restLandmarks.meshThighCenterZ - restLandmarks.meshLegLowCenterZ) * tLegY;
        mz = rawZ * legSX * 0.45 + targetLegZ * 0.55;
      } else {
        mx = rawX * torsoScaleX;
        mz = rawZ * torsoScaleX;
      }

      let my;
      if (rawY <= bArmY) {
        my = Math.max(0.0, mFootY + (rawY - bFootY) * scaleYLower);
      } else if (rawY <= bHeadY) {
        my = mArmY + (rawY - bArmY) * scaleYUpper;
      } else {
        my = Math.min(restLandmarks.headMaxY + 0.015, mHeadY + (rawY - bHeadY) * scaleYAboveHead);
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

  // Measure the exact 3D world-space rest centroid of the skinned-mesh seam ring shared by two bone groups
  // (e.g. pelvis<->upperLeg, thigh<->shin, upperArm<->forearm) so hip, knee, and elbow pivots sit dead-center
  // inside the actual sculpted skin with ZERO forward/backward shift when bent.
  function measureSkinnedJointCenter(mesh, groupARegex, groupBRegex, fallbackPos = null, maxDrift = 0.16) {
    if (!mesh || !mesh.isSkinnedMesh || !mesh.geometry || !mesh.skeleton) return null;
    const skelBones = mesh.skeleton.bones;
    const posAttr = mesh.geometry.attributes?.position;
    const skinIdxAttr = mesh.geometry.attributes?.skinIndex;
    const skinWAttr = mesh.geometry.attributes?.skinWeight;
    if (!Array.isArray(skelBones) || !posAttr || !skinIdxAttr || !skinWAttr) return null;

    const numB = skelBones.length;
    const maskA = new Uint8Array(numB);
    const maskB = new Uint8Array(numB);
    let hasA = false;
    let hasB = false;
    for (let b = 0; b < numB; b++) {
      const nm = skelBones[b]?.name || '';
      if (groupARegex.test(nm)) { maskA[b] = 1; hasA = true; }
      if (groupBRegex.test(nm)) { maskB[b] = 1; hasB = true; }
    }
    if (!hasA || !hasB) return null;

    const isNormW = !!skinWAttr.normalized;
    const normDiv = isNormW
      ? (skinWAttr.array instanceof Uint16Array ? 65535 : (skinWAttr.array instanceof Uint8Array ? 255 : 1))
      : 1;
    const readW = (i, k) => (isNormW ? skinWAttr.array[i * 4 + k] / normDiv : skinWAttr.array[i * 4 + k]);
    const useGetVert = typeof mesh.getVertexPosition === 'function';
    mesh.skeleton?.update();

    let sx = 0, sy = 0, sz = 0, sw = 0;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      const i0 = skinIdxAttr.getX(i), i1 = skinIdxAttr.getY(i), i2 = skinIdxAttr.getZ(i), i3 = skinIdxAttr.getW(i);
      const w0 = readW(i, 0), w1 = readW(i, 1), w2 = readW(i, 2), w3 = readW(i, 3);
      let wA = 0, wB = 0;
      if (w0 > 1e-4) { if (maskA[i0]) wA += w0; if (maskB[i0]) wB += w0; }
      if (w1 > 1e-4) { if (maskA[i1]) wA += w1; if (maskB[i1]) wB += w1; }
      if (w2 > 1e-4) { if (maskA[i2]) wA += w2; if (maskB[i2]) wB += w2; }
      if (w3 > 1e-4) { if (maskA[i3]) wA += w3; if (maskB[i3]) wB += w3; }
      if (wA > 0.08 && wB > 0.08) {
        const pw = Math.min(wA, wB);
        if (useGetVert) mesh.getVertexPosition(i, _tmpV);
        else _tmpV.fromBufferAttribute(posAttr, i);
        _tmpV.applyMatrix4(mesh.matrixWorld);
        sx += _tmpV.x * pw;
        sy += _tmpV.y * pw;
        sz += _tmpV.z * pw;
        sw += pw;
      }
    }
    if (sw < 0.25) return null;
    const res = new THREE.Vector3(sx / sw, sy / sw, sz / sw);
    if (fallbackPos && res.distanceTo(fallbackPos) > maxDrift) return null;
    return res;
  }

  // Measure the exact 3D world-space rest centroid of vertices weighted to a single corrective leaf bone
  // so radial volume scaling expands symmetrically around its own skin patch with zero unwanted translation.
  function measureSkinnedBoneCentroid(mesh, boneObj, fallbackPos = null, maxDrift = 0.14) {
    if (!mesh || !mesh.isSkinnedMesh || !mesh.geometry || !mesh.skeleton || !boneObj) return null;
    const skelBones = mesh.skeleton.bones;
    const targetIdx = skelBones.indexOf(boneObj);
    if (targetIdx < 0) return null;
    const posAttr = mesh.geometry.attributes?.position;
    const skinIdxAttr = mesh.geometry.attributes?.skinIndex;
    const skinWAttr = mesh.geometry.attributes?.skinWeight;
    if (!posAttr || !skinIdxAttr || !skinWAttr) return null;

    const isNormW = !!skinWAttr.normalized;
    const normDiv = isNormW
      ? (skinWAttr.array instanceof Uint16Array ? 65535 : (skinWAttr.array instanceof Uint8Array ? 255 : 1))
      : 1;
    const readW = (i, k) => (isNormW ? skinWAttr.array[i * 4 + k] / normDiv : skinWAttr.array[i * 4 + k]);
    const useGetVert = typeof mesh.getVertexPosition === 'function';
    mesh.skeleton?.update();

    let sx = 0, sy = 0, sz = 0, sw = 0;
    const count = posAttr.count;
    for (let i = 0; i < count; i++) {
      let w = 0;
      if (skinIdxAttr.getX(i) === targetIdx) w += readW(i, 0);
      if (skinIdxAttr.getY(i) === targetIdx) w += readW(i, 1);
      if (skinIdxAttr.getZ(i) === targetIdx) w += readW(i, 2);
      if (skinIdxAttr.getW(i) === targetIdx) w += readW(i, 3);
      if (w > 0.05) {
        if (useGetVert) mesh.getVertexPosition(i, _tmpV);
        else _tmpV.fromBufferAttribute(posAttr, i);
        _tmpV.applyMatrix4(mesh.matrixWorld);
        sx += _tmpV.x * w;
        sy += _tmpV.y * w;
        sz += _tmpV.z * w;
        sw += w;
      }
    }
    if (sw < 0.15) return null;
    const res = new THREE.Vector3(sx / sw, sy / sw, sz / sw);
    if (fallbackPos && res.distanceTo(fallbackPos) > maxDrift) return null;
    return res;
  }

  // Refine hip, knee, ankle, shoulder, elbow, wrist, and neck anchors to exact skinned-mesh joint seam centroids
  // so every rotational pivot AND every Pose Gizmo handle tracks its true 3D anatomical joint with zero drift.
  const measuredJointCenters = {};
  const gizmoJointAnchors = new Map();
  if (hasRig && bodyMesh && bodyMesh.isSkinnedMesh) {
    const refineAnchor = (role, bone, center, updateAligned = true) => {
      if (!bone || !center) return;
      measuredJointCenters[role] = center.clone();
      const localPt = center.clone();
      bone.worldToLocal(localPt);
      gizmoJointAnchors.set(bone, localPt.clone());
      if (updateAligned) {
        localAlignedAnchors.set(bone, localPt);
      }
    };
    for (const s of ['L', 'R']) {
      const hipBone = bones[`upperLeg${s}`];
      if (hipBone) {
        const fb = getAlignedBoneWorldPos(hipBone, new THREE.Vector3());
        const hipC = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?(?:Kosi0[12]|Hips|Waist02|Siri_${s})$`, 'i'),
          new RegExp(`^(?:cf_J_)?LegUp0[01](?:_s)?_${s}$`, 'i'),
          fb,
          0.16
        );
        refineAnchor(`upperLeg${s}`, hipBone, hipC);
      }
      const kneeBone = bones[`lowerLeg${s}`];
      if (kneeBone) {
        const fb = getAlignedBoneWorldPos(kneeBone, new THREE.Vector3());
        const kneeC = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?Leg(?:Up0[23]|Knee_dam|Knee_low|Knee_back).*_${s}$`, 'i'),
          new RegExp(`^(?:cf_J_)?LegLow0(?:1|2|Roll).*_${s}$`, 'i'),
          fb,
          0.14
        );
        refineAnchor(`lowerLeg${s}`, kneeBone, kneeC);
      }
      const footBone = bones[`foot${s}`];
      if (footBone) {
        const fb = getAlignedBoneWorldPos(footBone, new THREE.Vector3());
        const ankleC = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?LegLow0(?:2|3|Roll).*_${s}$`, 'i'),
          new RegExp(`^(?:cf_J_)?Foot0[12].*_${s}$`, 'i'),
          fb,
          0.12
        );
        refineAnchor(`foot${s}`, footBone, ankleC);
      }
      const upArmBone = bones[`upperArm${s}`];
      if (upArmBone) {
        const fb = getAlignedBoneWorldPos(upArmBone, new THREE.Vector3());
        const shoulderSeamC = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?(?:Shoulder02_s_${s}|Shoulder_${s}|Spine03(?:_s)?)$`, 'i'),
          new RegExp(`^(?:cf_J_)?ArmUp0[01](?:_dam|_s)?_${s}$`, 'i'),
          fb,
          0.14
        );
        // Keep alignedUp heuristic for low-stretch Idle socketTarget while giving Pose Gizmo the exact shoulder joint!
        refineAnchor(`upperArm${s}`, upArmBone, shoulderSeamC, false);
      }
      const elbowBone = bones[`lowerArm${s}`];
      if (elbowBone) {
        const fb = getAlignedBoneWorldPos(elbowBone, new THREE.Vector3());
        const elbowShaft = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?ArmUp0[0-3](?:_dam|_s)?_${s}$`, 'i'),
          new RegExp(`^(?:cf_J_)?ArmLow0[12](?:_dam|_s)?_${s}$`, 'i'),
          fb,
          0.14
        );
        const armMidZ = restLandmarks.hasArmMeasurement ? restLandmarks.meshArmZ : fb.z;
        const elbowCentered = elbowShaft
          ? new THREE.Vector3(elbowShaft.x, elbowShaft.y, elbowShaft.z)
          : new THREE.Vector3(fb.x, restLandmarks.meshArmY, armMidZ);
        refineAnchor(`lowerArm${s}`, elbowBone, elbowCentered);
      }
      const wristBone = bones[`hand${s}`];
      if (wristBone) {
        const fb = getAlignedBoneWorldPos(wristBone, new THREE.Vector3());
        const wristSeamC = measureSkinnedJointCenter(
          bodyMesh,
          new RegExp(`^(?:cf_J_)?(?:ArmLow02|Hand_Wrist)(?:_dam|_s)?_${s}$`, 'i'),
          new RegExp(`^(?:cf_J_)?Hand(?:_s)?_${s}$`, 'i'),
          fb,
          0.14
        );
        refineAnchor(`hand${s}`, wristBone, wristSeamC);
      }
    }
    if (bones.neck) {
      const fbNeck = getAlignedBoneWorldPos(bones.neck, new THREE.Vector3());
      const neckSeamC = measureSkinnedJointCenter(
        bodyMesh,
        /^(?:cf_J_)?Spine03(?:_s)?$/i,
        /^(?:cf_J_)?Neck(?:_s)?$/i,
        fbNeck,
        0.14
      );
      refineAnchor('neck', bones.neck, neckSeamC, false);
    }
  }

  // Build true 3D anatomical socket targets for shoulders, upper arms, roll bones, elbows, mid-forearms, and wrists
  function buildArmCalibrationForSide(
    sideSign,
    upperArmBone,
    armUpRoll1Bone,
    armUpRoll2Bone,
    armUpRoll3Bone,
    lowerArmBone,
    armLow02Bone,
    wristRollBone,
    handBone,
    shoulderBone,
    workShoulderNode
  ) {
    if (!hasRig || !upperArmBone || !lowerArmBone) return null;
    const sideTag = sideSign > 0 ? 'L' : 'R';
    const alignedUp = getAlignedBoneWorldPos(upperArmBone, new THREE.Vector3());
    const alignedUpRoll1 = armUpRoll1Bone ? getAlignedBoneWorldPos(armUpRoll1Bone, new THREE.Vector3()) : null;
    const alignedUpRoll2 = armUpRoll2Bone ? getAlignedBoneWorldPos(armUpRoll2Bone, new THREE.Vector3()) : null;
    const alignedUpRoll3 = armUpRoll3Bone ? getAlignedBoneWorldPos(armUpRoll3Bone, new THREE.Vector3()) : null;
    const alignedLow = getAlignedBoneWorldPos(lowerArmBone, new THREE.Vector3());
    const alignedLow02 = armLow02Bone ? getAlignedBoneWorldPos(armLow02Bone, new THREE.Vector3()) : null;
    const alignedWristRoll = wristRollBone ? getAlignedBoneWorldPos(wristRollBone, new THREE.Vector3()) : null;
    const alignedHand = handBone ? getAlignedBoneWorldPos(handBone, new THREE.Vector3()) : null;
    const armCenterZ = restLandmarks.hasArmMeasurement ? restLandmarks.meshArmZ : alignedLow.z;

    // Place glenohumeral socket right at the anatomical ball joint (inward X + upper-shoulder Y)
    // so top-shoulder skin stretches <1.75x instead of tearing 3.1x when lowering arms.
    const socketAbsX = clamp(Math.abs(alignedUp.x) * 0.96, totalHeight * 0.065, totalHeight * 0.080);
    const socketTarget = new THREE.Vector3(
      sideSign * socketAbsX,
      restLandmarks.shoulderSocketY,
      armCenterZ
    );
    const clavicleTarget = new THREE.Vector3(
      sideSign * totalHeight * 0.024,
      restLandmarks.shoulderSocketY + 0.014,
      armCenterZ
    );
    const measuredElbow = measuredJointCenters[`lowerArm${sideTag}`];
    const elbowTarget = measuredElbow
      ? measuredElbow.clone()
      : new THREE.Vector3(alignedLow.x, restLandmarks.meshArmY, armCenterZ);
    const measuredWrist = measuredJointCenters[`hand${sideTag}`];
    const handTarget = measuredWrist
      ? measuredWrist.clone()
      : (alignedHand ? new THREE.Vector3(alignedHand.x, restLandmarks.meshArmY, armCenterZ) : null);
    const armUpRoll1Target = alignedUpRoll1
      ? new THREE.Vector3(alignedUpRoll1.x, restLandmarks.meshArmY, armCenterZ)
      : socketTarget;
    const armUpRoll2Target = alignedUpRoll2
      ? new THREE.Vector3(alignedUpRoll2.x, restLandmarks.meshArmY, armCenterZ)
      : null;
    const armUpRoll3Target = alignedUpRoll3
      ? new THREE.Vector3(alignedUpRoll3.x, restLandmarks.meshArmY, armCenterZ)
      : elbowTarget;
    const armLow02Target = alignedLow02
      ? new THREE.Vector3(alignedLow02.x, restLandmarks.meshArmY, armCenterZ)
      : null;
    const wristRollTarget = alignedWristRoll
      ? new THREE.Vector3(alignedWristRoll.x, restLandmarks.meshArmY, armCenterZ)
      : null;

    return computeArmLocalCalibration(
      upperArmBone,
      lowerArmBone,
      armLow02Bone,
      wristRollBone,
      armUpRoll1Bone,
      armUpRoll2Bone,
      armUpRoll3Bone,
      handBone,
      shoulderBone,
      workShoulderNode,
      socketTarget,
      clavicleTarget,
      elbowTarget,
      armLow02Target,
      wristRollTarget,
      armUpRoll1Target,
      armUpRoll2Target,
      armUpRoll3Target,
      handTarget,
      armProfile
    );
  }

  const armCalibL = buildArmCalibrationForSide(
    1, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L, bones.lowerArmL,
    bones.armLow02L, bones.wristRollL, bones.handL, bones.shoulderL, workShoulderL
  );
  const armCalibR = buildArmCalibrationForSide(
    -1, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R, bones.lowerArmR,
    bones.armLow02R, bones.wristRollR, bones.handR, bones.shoulderR, workShoulderR
  );

  // Precompute per-GLB bind-space elbow pivots, orthonormal axes, and real measured armRadiusL/R
  // for Anatomical Elbow Sculpting shader & skinWeight sharpening (zero hardcoded cross-form coordinates!)
  const elbowShaderConfig = (() => {
    if (!hasRig || !bodyMesh || !bodyMesh.isSkinnedMesh || !bodyMesh.skeleton) return null;
    const skel = bodyMesh.skeleton;
    const refBone = bones.lowerArmR || bones.lowerArmL || skel.bones[0];
    const refIdx = skel.bones.indexOf(refBone);
    if (refIdx < 0) return null;
    const restSkinToWorld = new THREE.Matrix4().multiplyMatrices(refBone.matrixWorld, skel.boneInverses[refIdx]);
    const invBindToWorld = restSkinToWorld.clone().invert();
    const bindScale = Math.max(1e-5, new THREE.Vector3().setFromMatrixScale(restSkinToWorld).x);
    const postScale = Math.max(1e-5, new THREE.Vector3().setFromMatrixScale(bodyMesh.matrixWorld).x);
    const bindUnitsPerMeter = 1.0 / bindScale;
    const postSkinUnitsPerMeter = 1.0 / postScale;

    const posAttr = bodyMesh.geometry?.attributes?.position;
    const measureArmRadius = (pivotBind, axisUBind, axisIBind) => {
      if (!posAttr) return 0.0255;
      const axisL = new THREE.Vector3().crossVectors(axisUBind, axisIBind).normalize();
      const vTmp = new THREE.Vector3();
      const rel = new THREE.Vector3();
      const invU = 1.0 / bindUnitsPerMeter;
      let sum = 0;
      let cnt = 0;
      for (let i = 0; i < posAttr.count; i++) {
        vTmp.fromBufferAttribute(posAttr, i);
        rel.subVectors(vTmp, pivotBind).multiplyScalar(invU);
        const s = rel.dot(axisUBind);
        if (Math.abs(s) > 0.015) continue;
        const r = Math.hypot(rel.dot(axisIBind), rel.dot(axisL));
        if (r > 0.008 && r < 0.065) {
          sum += r;
          cnt++;
        }
      }
      return cnt >= 8 ? clamp(sum / cnt, 0.018, 0.045) : 0.0255;
    };

    const buildSideBind = (calib, sideSign) => {
      const pW = calib?.elbowTargetWorldPos || new THREE.Vector3(sideSign * 0.38, totalHeight * 0.81, -0.038);
      const uW = (calib?.worldUpperArmDir || new THREE.Vector3(sideSign, 0, 0)).clone().normalize();
      const bendAxW = (calib?.worldElbowBendAxis || new THREE.Vector3(0, -sideSign, 0)).clone().normalize();
      const inW = new THREE.Vector3().crossVectors(bendAxW, uW);
      if (inW.lengthSq() > 1e-6) inW.normalize();
      else inW.set(0, 0, 1);

      const pivotBind = pW.clone().applyMatrix4(invBindToWorld);
      const axisUBind = pW.clone().add(uW).applyMatrix4(invBindToWorld).sub(pivotBind).normalize();
      const axisIBind = pW.clone().add(inW).applyMatrix4(invBindToWorld).sub(pivotBind);
      axisIBind.addScaledVector(axisUBind, -axisIBind.dot(axisUBind));
      if (axisIBind.lengthSq() > 1e-8) axisIBind.normalize();
      else axisIBind.set(0, 0, 1);
      const armRadius = measureArmRadius(pivotBind, axisUBind, axisIBind);
      return { pivotBind, axisUBind, axisIBind, armRadius };
    };

    const leftB = buildSideBind(armCalibL, 1);
    const rightB = buildSideBind(armCalibR, -1);
    return {
      bindUnitsPerMeter,
      postSkinUnitsPerMeter,
      armRadiusL: leftB.armRadius,
      armRadiusR: rightB.armRadius,
      pivotBindL: leftB.pivotBind,
      axisUBindL: leftB.axisUBind,
      axisIBindL: leftB.axisIBind,
      pivotBindR: rightB.pivotBind,
      axisUBindR: rightB.axisUBind,
      axisIBindR: rightB.axisIBind
    };
  })();

  // Layer 1 Elbow De-Hosing: tighten wide ~9cm HS2 elbow skinWeight blend zone down to ~3.2cm
  // using an S-curve around the real elbow hinge on o_body_cf.001 AND sleeved garments (1:1 sync!).
  // [LOCKED: ELBOW_STANDARD] Approved S-Curve elbow skinWeight sharpening — do not modify
  function sharpenElbowSkinWeightsOnMesh(mesh, cfg) {
    if (!mesh || !mesh.isSkinnedMesh || !mesh.skeleton || !cfg) return 0;
    const geom = mesh.geometry;
    const posAttr = geom?.attributes?.position;
    const sIdx = geom?.attributes?.skinIndex;
    const sWgt = geom?.attributes?.skinWeight;
    if (!posAttr || !sIdx || !sWgt) return 0;
    if (mesh.userData?.__elbowWeightsSharpened) return 0;

    const skelBones = mesh.skeleton.bones;
    const boneClass = new Int8Array(skelBones.length); // 1=ArmUpL, 2=ArmLowL, 3=ArmElboL, -1=ArmUpR, -2=ArmLowR, -3=ArmElboR
    let domUpL = -1, domLowL = -1, domUpR = -1, domLowR = -1;
    for (let i = 0; i < skelBones.length; i++) {
      const n = skelBones[i]?.name || '';
      const isL = /_L($|_)/i.test(n);
      const isR = /_R($|_)/i.test(n);
      if (!isL && !isR) continue;
      const sgn = isL ? 1 : -1;
      if (/ArmElbo/i.test(n)) boneClass[i] = 3 * sgn;
      else if (/ArmUp/i.test(n)) {
        boneClass[i] = 1 * sgn;
        if (/ArmUp03_s/i.test(n) || (isL ? domUpL < 0 : domUpR < 0)) {
          if (isL) domUpL = i; else domUpR = i;
        }
      } else if (/ArmLow/i.test(n)) {
        boneClass[i] = 2 * sgn;
        if (/ArmLow01_s/i.test(n) || (isL ? domLowL < 0 : domLowR < 0)) {
          if (isL) domLowL = i; else domLowR = i;
        }
      }
    }

    const sides = [
      { sgn: 1, pivot: cfg.pivotBindL, axisU: cfg.axisUBindL, axisI: cfg.axisIBindL, rArm: cfg.armRadiusL, domUp: domUpL, domLow: domLowL },
      { sgn: -1, pivot: cfg.pivotBindR, axisU: cfg.axisUBindR, axisI: cfg.axisIBindR, rArm: cfg.armRadiusR, domUp: domUpR, domLow: domLowR }
    ];
    const invU = 1.0 / Math.max(cfg.bindUnitsPerMeter, 1e-5);
    const vTmp = new THREE.Vector3();
    const rel = new THREE.Vector3();
    const axisL = new THREE.Vector3();
    let modified = 0;

    for (const side of sides) {
      axisL.crossVectors(side.axisU, side.axisI).normalize();
      const halfBand = side.rArm * 0.95; // ~2.4cm half-width -> ~2.6-3.2cm crisp elbow hinge zone!
      const maxS = side.rArm * 3.2;
      const maxR = side.rArm * 2.8;
      const cUp = 1 * side.sgn;
      const cLow = 2 * side.sgn;
      const cElb = 3 * side.sgn;

      for (let i = 0; i < posAttr.count; i++) {
        vTmp.fromBufferAttribute(posAttr, i);
        rel.subVectors(vTmp, side.pivot).multiplyScalar(invU);
        const s = rel.dot(side.axisU);
        if (Math.abs(s) > maxS) continue;
        const r = Math.hypot(rel.dot(side.axisI), rel.dot(axisL));
        if (r > maxR) continue;

        let wUp = 0, wLow = 0, wElb = 0, wOther = 0;
        const idx = [sIdx.getX(i), sIdx.getY(i), sIdx.getZ(i), sIdx.getW(i)];
        const wgt = [sWgt.getX(i), sWgt.getY(i), sWgt.getZ(i), sWgt.getW(i)];
        for (let k = 0; k < 4; k++) {
          const w = wgt[k];
          if (w <= 1e-6) continue;
          const cls = boneClass[idx[k]] || 0;
          if (cls === cUp) wUp += w;
          else if (cls === cLow) wLow += w;
          else if (cls === cElb) wElb += w;
          else wOther += w;
        }
        const armSum = wUp + wLow + wElb;
        if (armSum < 0.85) continue;
        // Only modify vertices that actually blend across upper/lower/elbow
        if (wElb < 1e-4 && (wUp < 1e-4 || wLow < 1e-4)) continue;

        const t = clamp(s / Math.max(halfBand, 0.012), -1, 1);
        let pLow = 0.5 + 0.5 * t;
        // Double smoothstep S-curve for crisp anatomical hinge transition without pinching
        pLow = pLow * pLow * (3 - 2 * pLow);
        pLow = pLow * pLow * (3 - 2 * pLow);

        // Concentrate ArmElbo* strictly into the inner 1.8cm core and damp by 55% so it doesn't round out the elbow
        const elboU = clamp(Math.abs(s) / Math.max(side.rArm * 0.90, 0.016), 0, 1);
        const elboEnv = (1 - elboU * elboU) * (1 - elboU * elboU);
        const wElbNew = wElb * elboEnv * 0.42;
        const rem = Math.max(0, armSum - wElbNew);
        const wLowNew = rem * pLow;
        const wUpNew = rem * (1 - pLow);

        // Redistribute cleanly into existing slots (or replace smallest zero/elbow slot if needed)
        const assignGroup = (clsCode, targetTotal, domBoneIdx) => {
          let cur = 0;
          for (let k = 0; k < 4; k++) if (boneClass[idx[k]] === clsCode) cur += wgt[k];
          if (cur > 1e-6) {
            const sc = targetTotal / cur;
            for (let k = 0; k < 4; k++) if (boneClass[idx[k]] === clsCode) wgt[k] *= sc;
          } else if (targetTotal > 1e-4 && domBoneIdx >= 0) {
            let minK = 0;
            for (let k = 1; k < 4; k++) if (wgt[k] < wgt[minK]) minK = k;
            idx[minK] = domBoneIdx;
            wgt[minK] = targetTotal;
          }
        };

        assignGroup(cElb, wElbNew, -1);
        assignGroup(cUp, wUpNew, side.domUp);
        assignGroup(cLow, wLowNew, side.domLow);

        const total = wgt[0] + wgt[1] + wgt[2] + wgt[3];
        if (total > 1e-6) {
          const invT = 1.0 / total;
          sIdx.setXYZW(i, idx[0], idx[1], idx[2], idx[3]);
          sWgt.setXYZW(i, wgt[0] * invT, wgt[1] * invT, wgt[2] * invT, wgt[3] * invT);
          modified++;
        }
      }
    }

    if (modified > 0) {
      sIdx.needsUpdate = true;
      sWgt.needsUpdate = true;
      mesh.userData = mesh.userData || {};
      mesh.userData.__elbowWeightsSharpened = true;
    }
    return modified;
  }

  if (elbowShaderConfig) {
    modelRoot.traverse((obj) => {
      if (!obj.isSkinnedMesh || !obj.skeleton) return;
      const n = (obj.name || '').toLowerCase();
      if (/head|hair|eye|brow|lash|glass|tooth|tongue/i.test(n)) return;
      sharpenElbowSkinWeightsOnMesh(obj, elbowShaderConfig);
    });
  }

  // Sharpen wide HS2 Knee (~10.9cm), Ankle (~11.5cm), and Wrist (~6.4-11.2cm) skinWeight blend zones
  // across body + clothing/stockings/gloves/shoes (mirrors ELBOW_STANDARD quality without modifying locked elbow code)
  if (hasRig && bodyMesh) {
    sharpenBodyJointSkinWeights(modelRoot, {
      bones,
      bodyMesh,
      getAlignedBoneWorldPos,
      restLandmarks,
      totalHeight
    });
  }

  // Real per-GLB Head+Hair Oriented Ellipsoid Collider (bound to cf_J_Head) + Neck/Chest/Torso Capsule Colliders
  // Used for 100% stateless Full-Limb Segment/Capsule Collision + Elbow Swivel Avoidance (ZERO jitter!)
  const headHairCollider = (() => {
    if (!hasRig || !bones.head) return null;
    modelRoot.updateMatrixWorld(true);
    const invHead = bones.head.matrixWorld.clone().invert();
    const headScale = Math.max(1e-5, new THREE.Vector3().setFromMatrixScale(bones.head.matrixWorld).x);
    const hBox = new THREE.Box3();
    const tmpP = new THREE.Vector3();
    const minHeadYWorld = (restLandmarks.headMinY || totalHeight * 0.85) - 0.015;

    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const n = obj.name || '';
      if (!/head|hair|eye|face|brow|lash|glass/i.test(n)) return;
      if (/pony|tail/i.test(n)) return;
      const pAttr = obj.geometry.attributes.position;
      const step = Math.max(1, Math.floor(pAttr.count / 600));
      const useSkin = obj.isSkinnedMesh && typeof obj.getVertexPosition === 'function';
      for (let i = 0; i < pAttr.count; i += step) {
        if (useSkin) obj.getVertexPosition(i, tmpP);
        else tmpP.fromBufferAttribute(pAttr, i);
        tmpP.applyMatrix4(obj.matrixWorld);
        // Exclude long dangling hair strands below the chin/neck
        if (tmpP.y < minHeadYWorld) continue;
        tmpP.applyMatrix4(invHead);
        hBox.expandByPoint(tmpP);
      }
    });

    if (hBox.isEmpty()) return null;
    const cLocal = new THREE.Vector3();
    const szLocal = new THREE.Vector3();
    hBox.getCenter(cLocal);
    hBox.getSize(szLocal);
    const avgArmR = elbowShaderConfig
      ? (elbowShaderConfig.armRadiusL + elbowShaderConfig.armRadiusR) * 0.5
      : 0.025;
    // Tight 0-2 mm hard-stop head/hair ellipsoid wrap (zero wide invisible gap)
    const baseWrapM = 0.0015;
    return {
      bone: bones.head,
      centerLocal: cLocal,
      rxM: clamp(szLocal.x * 0.5 * headScale + baseWrapM, 0.072, 0.125),
      ryM: clamp(szLocal.y * 0.5 * headScale + baseWrapM, 0.092, 0.145),
      rzM: clamp(szLocal.z * 0.5 * headScale + baseWrapM, 0.075, 0.130),
      armClearR: clamp(avgArmR + 0.0015, 0.022, 0.030),
      handClearR: 0.017
    };
  })();

  const torsoIkColliders = (() => {
    const out = [];
    if (!hasRig) return out;
    modelRoot.updateMatrixWorld(true);
    const lm = restLandmarks || {};
    const H = totalHeight || 1.65;
    const isMask = formKey === 'mask';
    const chestOwner = bones.spine03 || bones.spine02;
    const torsoOwner = bones.spine02 || bones.spine01;
    const pSp2 = bones.spine02 ? getAlignedBoneWorldPos(bones.spine02, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.69, 0);
    const pSp3 = bones.spine03 ? getAlignedBoneWorldPos(bones.spine03, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.77, -0.01);
    const pNeck = bones.neck ? getAlignedBoneWorldPos(bones.neck, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.835, -0.01);
    const pHips = bones.hips ? getAlignedBoneWorldPos(bones.hips, new THREE.Vector3()) : new THREE.Vector3(0, H * 0.52, 0);

    // Neck Capsule (cf_J_Neck -> cf_J_Head): bridges chin-to-chest gap cleanly
    if (bones.neck) {
      const neckR = clamp(H * 0.031, 0.046, 0.058);
      const neckBotY = Math.min(pNeck.y - 0.030, (lm.headMinY || H * 0.85) - 0.055);
      const neckTopY = (lm.headMinY || H * 0.85) + 0.025;
      const neckZ = Number.isFinite(lm.headCenterZ) ? lm.headCenterZ - 0.006 : pNeck.z;
      out.push({
        tag: 'neck',
        type: 'capsule',
        bone: bones.neck,
        localA: bones.neck.worldToLocal(new THREE.Vector3(0, neckBotY, neckZ)),
        localB: bones.neck.worldToLocal(new THREE.Vector3(0, neckTopY, neckZ)),
        radius: neckR
      });
    }

    if (chestOwner) {
      const bustR = clamp(lm.bustRadius || (isMask ? H * 0.048 : H * 0.043), H * 0.038, H * 0.060);
      const bustX = clamp(lm.bustPeakX || (isMask ? H * 0.038 : H * 0.040), H * 0.030, H * 0.052);
      const bustY = lm.bustCenterY || (pSp2.y * 0.42 + pSp3.y * 0.58);
      const bustFrontZ = Number.isFinite(lm.bustMaxZ) ? lm.bustMaxZ : (isMask ? 0.115 : 0.095);
      const bustZ = clamp(bustFrontZ - bustR * 0.80, 0.015, 0.098);
      out.push({ tag: 'chest', type: 'sphere', bone: chestOwner, localA: chestOwner.worldToLocal(new THREE.Vector3(bustX, bustY, bustZ)), radius: bustR });
      out.push({ tag: 'chest', type: 'sphere', bone: chestOwner, localA: chestOwner.worldToLocal(new THREE.Vector3(-bustX, bustY, bustZ)), radius: bustR });
    }
    if (torsoOwner) {
      const waistW = lm.waistHalfW || (isMask ? H * 0.066 : H * 0.072);
      const waistD = lm.waistHalfD || (isMask ? H * 0.056 : H * 0.060);
      const torsoZ = Number.isFinite(lm.waistCenterZ) ? lm.waistCenterZ : pSp2.z;
      const torsoR = clamp((waistW * 0.48 + waistD * 0.52) * 0.98, H * 0.054, H * 0.082);
      const ribYTop = Math.min(pSp3.y + 0.020, (lm.shoulderSocketY || H * 0.82) - 0.045);
      const waistYBot = Math.max(pHips.y + 0.02, pSp2.y - 0.12);
      out.push({
        tag: 'torso',
        type: 'capsule',
        bone: torsoOwner,
        localA: torsoOwner.worldToLocal(new THREE.Vector3(0, waistYBot, torsoZ)),
        localB: torsoOwner.worldToLocal(new THREE.Vector3(0, ribYTop, torsoZ)),
        radius: torsoR
      });
    }

    // Full Pelvis, Buttocks, Groin & Upper Thigh Colliders for 2-Bone Hand IK (fixes hand-through-groin clipping!)
    const pelvisOwner = bones.kosi01 || bones.hips;
    const pLegUpL = bones.upperLegL ? getAlignedBoneWorldPos(bones.upperLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.50, -0.01);
    const pLegUpR = bones.upperLegR ? getAlignedBoneWorldPos(bones.upperLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.50, -0.01);
    const pKneeL = bones.lowerLegL ? getAlignedBoneWorldPos(bones.lowerLegL, new THREE.Vector3()) : new THREE.Vector3(H * 0.052, H * 0.27, -0.01);
    const pKneeR = bones.lowerLegR ? getAlignedBoneWorldPos(bones.lowerLegR, new THREE.Vector3()) : new THREE.Vector3(-H * 0.052, H * 0.27, -0.01);
    if (pelvisOwner) {
      const hipW = lm.hipHalfW || (isMask ? H * 0.088 : H * 0.092);
      const hipD = lm.hipHalfD || (isMask ? H * 0.062 : H * 0.064);
      const hipZ = Number.isFinite(lm.hipCenterZ) ? lm.hipCenterZ : pHips.z;
      const pelvisR = clamp(hipD * 0.88, H * 0.045, H * 0.072);
      const pelvisSpanX = clamp(hipW - pelvisR, H * 0.010, H * 0.050);
      const pelvisY = pHips.y * 0.55 + (pLegUpL.y + pLegUpR.y) * 0.225;
      out.push({
        tag: 'pelvis',
        type: 'capsule',
        bone: pelvisOwner,
        localA: pelvisOwner.worldToLocal(new THREE.Vector3(-pelvisSpanX, pelvisY, hipZ)),
        localB: pelvisOwner.worldToLocal(new THREE.Vector3(pelvisSpanX, pelvisY, hipZ)),
        radius: pelvisR
      });
      const gluteR = clamp(hipD * 0.74, H * 0.036, H * 0.058);
      const gluteX = clamp(hipW * 0.44, 0.034, 0.062);
      const gluteY = pelvisY - 0.022;
      const gluteZ = hipZ - hipD * 0.34;
      out.push({ tag: 'pelvis', type: 'sphere', bone: pelvisOwner, localA: pelvisOwner.worldToLocal(new THREE.Vector3(gluteX, gluteY, gluteZ)), radius: gluteR });
      out.push({ tag: 'pelvis', type: 'sphere', bone: pelvisOwner, localA: pelvisOwner.worldToLocal(new THREE.Vector3(-gluteX, gluteY, gluteZ)), radius: gluteR });
      out.push({
        tag: 'pelvis',
        type: 'capsule',
        bone: pelvisOwner,
        localA: pelvisOwner.worldToLocal(new THREE.Vector3(0, pelvisY + 0.015, hipZ)),
        localB: pelvisOwner.worldToLocal(new THREE.Vector3(0, pelvisY - 0.062, hipZ)),
        radius: clamp(hipD * 0.76, H * 0.038, H * 0.058)
      });
    }
    const thighR = clamp((lm.thighRadius || (isMask ? H * 0.040 : H * 0.042)) * 0.92, H * 0.032, H * 0.050);
    if (bones.upperLegL) {
      out.push({
        tag: 'legL',
        type: 'capsule',
        bone: bones.upperLegL,
        localA: bones.upperLegL.worldToLocal(new THREE.Vector3(pLegUpL.x, pLegUpL.y - 0.015, pLegUpL.z)),
        localB: bones.upperLegL.worldToLocal(new THREE.Vector3(pKneeL.x, pKneeL.y + 0.02, pKneeL.z)),
        radius: thighR
      });
    }
    if (bones.upperLegR) {
      out.push({
        tag: 'legR',
        type: 'capsule',
        bone: bones.upperLegR,
        localA: bones.upperLegR.worldToLocal(new THREE.Vector3(pLegUpR.x, pLegUpR.y - 0.015, pLegUpR.z)),
        localB: bones.upperLegR.worldToLocal(new THREE.Vector3(pKneeR.x, pKneeR.y + 0.02, pKneeR.z)),
        radius: thighR
      });
    }
    return out;
  })();

  const liveElbowShaderState = {
    bendL: 0,
    bendR: 0,
    liveOutDirL: new THREE.Vector3(0, 1, 0),
    liveTanDirL: new THREE.Vector3(1, 0, 0),
    liveOutDirR: new THREE.Vector3(0, 1, 0),
    liveTanDirR: new THREE.Vector3(-1, 0, 0)
  };
  const _elbInvMeshW = new THREE.Matrix4();
  const _elbSL = new THREE.Vector3();
  const _elbEL = new THREE.Vector3();
  const _elbHL = new THREE.Vector3();
  const _elbU = new THREE.Vector3();
  const _elbF = new THREE.Vector3();

  // Compute true 3D anatomical pivots for spine, neck, head, hips, pelvis, thighs, knees, shin rolls, and ankles
  // so every animated or user-dragged joint rotates around its real mesh socket (zero neck slide, waist shear, or ankle shift).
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
    for (const role of [
      'hips', 'kosi01', 'spine01', 'spine02', 'spine03',
      'upperLegL', 'upperLegR',
      'legUp01L', 'legUp01R', 'legUp02L', 'legUp02R', 'legUp03L', 'legUp03R',
      'lowerLegL', 'lowerLegR',
      'legLowRollL', 'legLowRollR', 'footL', 'footR'
    ]) {
      const b = bones[role];
      if (!b) continue;
      const aligned = measuredJointCenters[role] || getAlignedBoneWorldPos(b, new THREE.Vector3());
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
    'hips', 'kosi01', 'spine01', 'spine02', 'spine03', 'neck', 'head',
    'shoulderL', 'shoulderR', 'handL', 'handR',
    'upperLegL', 'upperLegR',
    'legUp01L', 'legUp01R', 'legUp02L', 'legUp02R', 'legUp03L', 'legUp03R',
    'lowerLegL', 'lowerLegR',
    'legLowRollL', 'legLowRollR', 'footL', 'footR'
  ]) {
    const b = bones[role];
    if (!b) continue;
    b.getWorldQuaternion(_tmpQuat);
    const invQ = _tmpQuat.clone().invert();
    boneBasis[role] = {
      right: new THREE.Vector3(1, 0, 0).applyQuaternion(invQ).normalize(),
      up: new THREE.Vector3(0, 1, 0).applyQuaternion(invQ).normalize(),
      fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(invQ).normalize(),
      invRestWorldQuat: invQ
    };
  }

  // Precompute HS2 Corrective Joint Volume Preservation drivers for elbows & knees (per-GLB isolated).
  // Computes localBoneAxis & localBendDepthAxis dynamically from real parent->child rest vectors (ZERO hardcoded X/Y/Z!)
  // and strictly verifies bone.children.length === 0 before enabling scale on leaf (*_s) bones so child limbs never bloat.
  function calibrateCorrectiveNode(bone, worldLongAxis, worldBendAxis, pivotWorldPos, worldPushVec = null) {
    if (!bone) return null;
    bone.getWorldQuaternion(_tmpQuatB);
    const invQ = _tmpQuatB.clone().invert();
    const localBoneAxis = worldLongAxis ? worldLongAxis.clone().applyQuaternion(invQ).normalize() : null;
    const localBendAxis = worldBendAxis ? worldBendAxis.clone().applyQuaternion(invQ).normalize() : null;
    let localBendDepthAxis = null;
    if (localBoneAxis && localBendAxis) {
      localBendDepthAxis = new THREE.Vector3().crossVectors(localBendAxis, localBoneAxis);
      if (localBendDepthAxis.lengthSq() > 1e-6) localBendDepthAxis.normalize();
      else localBendDepthAxis = null;
    }
    const pivotOffsetLocal = pivotWorldPos ? computeBone3DPivotLocal(bone, pivotWorldPos) : new THREE.Vector3();
    const pushLocal = worldPushVec ? worldMeterVecToParentLocal(bone, worldPushVec) : null;
    const isTrueLeaf = !bone.children || bone.children.length === 0;
    return {
      bone,
      isTrueLeaf,
      localBoneAxis,
      localBendAxis,
      localBendDepthAxis,
      pivotOffsetLocal,
      hasPivotOffset: pivotOffsetLocal.lengthSq() > 1e-6,
      pushLocal
    };
  }

  function buildElbowCorrectiveCalib(sideTag, armCalib) {
    if (!hasRig || !armCalib?.worldElbowBendAxis || !armCalib?.elbowTargetWorldPos) return null;
    const bendAxis = armCalib.worldElbowBendAxis;
    const upperLong = armCalib.worldUpperArmDir;
    const foreLong = armCalib.worldForearmDir || upperLong;
    const elbowPivot = armCalib.elbowTargetWorldPos;
    const elboLowSBone = bones[`armElboLowS${sideTag}`];
    const elboUraSBone = bones[`armElboUraS${sideTag}`];
    const low01SBone = bones[`armLow01S${sideTag}`];

    // Dynamic bend-plane inside (inner crease, +Z in T-pose) & outside (outer olecranon, -Z) directions for BOTH _L and _R
    const worldElbowInsideDir = new THREE.Vector3().crossVectors(bendAxis, upperLong);
    if (worldElbowInsideDir.lengthSq() > 1e-6) worldElbowInsideDir.normalize();
    else worldElbowInsideDir.set(0, 0, 1);
    const worldElbowOutsideDir = worldElbowInsideDir.clone().negate();

    const resolveLeafPivot = (bone, fallback) => {
      if (!bone) return fallback;
      const aligned = getAlignedBoneWorldPos(bone, new THREE.Vector3());
      const measured = bodyMesh ? measureSkinnedBoneCentroid(bodyMesh, bone, aligned, 0.14) : null;
      return measured || aligned || fallback;
    };

    const elboLowSPivot = resolveLeafPivot(elboLowSBone, elbowPivot);
    const elboUraSPivot = resolveLeafPivot(elboUraSBone, elbowPivot);
    const low01SPivot = resolveLeafPivot(low01SBone, elbowPivot);

    // Zero outward push on elboLowS so it never rounds out the sharpened Olecranon Peak;
    // subtle 0.5mm inward crease tuck on elboUraS only above 70 deg.
    const innerCreaseTuck = worldElbowOutsideDir.clone().multiplyScalar(0.0005);

    return {
      elboDam: calibrateCorrectiveNode(bones[`armElboDam${sideTag}`], upperLong, bendAxis, elbowPivot, null),
      elboLowS: calibrateCorrectiveNode(elboLowSBone, upperLong, bendAxis, elboLowSPivot, null),
      elboUraDam: calibrateCorrectiveNode(bones[`armElboUraDam${sideTag}`], upperLong, bendAxis, elbowPivot, null),
      elboUraS: calibrateCorrectiveNode(elboUraSBone, upperLong, bendAxis, elboUraSPivot, innerCreaseTuck),
      low01S: calibrateCorrectiveNode(low01SBone, foreLong, bendAxis, low01SPivot, null)
    };
  }

  function buildKneeCorrectiveCalib(sideTag) {
    const upLeg = bones[`upperLeg${sideTag}`];
    const lowLeg = bones[`lowerLeg${sideTag}`];
    const foot = bones[`foot${sideTag}`];
    if (!hasRig || !lowLeg) return null;

    // Derive thigh & shin longitudinal axes + knee hinge & inside/outside directions dynamically from real rest bone positions
    const hipPos = upLeg ? upLeg.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.2, 0);
    const kneeRawPos = lowLeg.getWorldPosition(new THREE.Vector3());
    const footRawPos = foot ? foot.getWorldPosition(new THREE.Vector3()) : kneeRawPos.clone().add(new THREE.Vector3(0, -0.5, 0));

    const worldThighDir = new THREE.Vector3().subVectors(kneeRawPos, hipPos);
    if (worldThighDir.lengthSq() > 1e-6) worldThighDir.normalize();
    else worldThighDir.set(0, -1, 0);

    const worldShinDir = new THREE.Vector3().subVectors(footRawPos, kneeRawPos);
    if (worldShinDir.lengthSq() > 1e-6) worldShinDir.normalize();
    else worldShinDir.copy(worldThighDir);

    // Knee bends backward (-Z): bendAxis = normalize(cross(worldThighDir, worldBack(-Z))) -> (+1, 0, 0)
    const worldBack = new THREE.Vector3(0, 0, -1);
    const bendAxis = new THREE.Vector3().crossVectors(worldThighDir, worldBack);
    if (bendAxis.lengthSq() > 1e-6) bendAxis.normalize();
    else bendAxis.set(1, 0, 0);

    // Universal bend-plane inside (popliteal rear, -Z) & outside (patella front, +Z) directions
    const worldKneeInsideDir = new THREE.Vector3().crossVectors(bendAxis, worldThighDir).normalize();
    const worldKneeOutsideDir = worldKneeInsideDir.clone().negate();

    const kneePivot = measuredJointCenters[`lowerLeg${sideTag}`] || getAlignedBoneWorldPos(lowLeg, new THREE.Vector3());
    const kneeLowSBone = bones[`legKneeLowS${sideTag}`];
    const kneeBackBone = bones[`legKneeBack${sideTag}`];
    const kneeBackSBone = bones[`legKneeBackS${sideTag}`];
    const low01SBone = bones[`legLow01S${sideTag}`];

    const resolveLeafPivot = (bone, fallback) => {
      if (!bone) return fallback;
      const aligned = getAlignedBoneWorldPos(bone, new THREE.Vector3());
      const measured = bodyMesh ? measureSkinnedBoneCentroid(bodyMesh, bone, aligned, 0.14) : null;
      return measured || aligned || fallback;
    };

    const kneeLowSPivot = resolveLeafPivot(kneeLowSBone, kneePivot);
    const kneeBackSPivot = resolveLeafPivot(kneeBackSBone, kneePivot);
    const low01SPivot = resolveLeafPivot(low01SBone, kneePivot);
    // Smooth mid-pivot between rear-knee skin centroid and knee hinge so rear thigh curves without pulling inward or bulging
    const kneeBackMidPivot = kneeBackSPivot.clone().lerp(kneePivot, 0.45);

    const backFillMult = formKey === 'mask' ? 0.90 : 1.00;

    // Hybrid DQS-LBS calibrated knee cushions (smooth patella & popliteal crease without collapse or bulge)
    const frontPush = worldKneeOutsideDir.clone().multiplyScalar(0.0010);
    const backPush = worldKneeInsideDir.clone().multiplyScalar(0.0018 * backFillMult);

    return {
      backFillMult,
      kneeDam: calibrateCorrectiveNode(bones[`legKneeDam${sideTag}`], worldThighDir, bendAxis, kneePivot, null),
      kneeLowS: calibrateCorrectiveNode(kneeLowSBone, worldThighDir, bendAxis, kneeLowSPivot, frontPush),
      kneeBack: calibrateCorrectiveNode(kneeBackBone, worldThighDir, bendAxis, kneeBackMidPivot, null),
      kneeBackS: calibrateCorrectiveNode(kneeBackSBone, worldThighDir, bendAxis, kneeBackSPivot, backPush),
      low01S: calibrateCorrectiveNode(low01SBone, worldShinDir, bendAxis, low01SPivot, null)
    };
  }

  const elbowCorrectiveL = buildElbowCorrectiveCalib('L', armCalibL);
  const elbowCorrectiveR = buildElbowCorrectiveCalib('R', armCalibR);
  const kneeCorrectiveL = buildKneeCorrectiveCalib('L');
  const kneeCorrectiveR = buildKneeCorrectiveCalib('R');

  // Isolated per-GLB invisible Capsule/Sphere Self-Collision engine (calibrated to this GLB's real mesh proportions)
  const selfCollision = hasRig
    ? createSelfCollisionSystem({
        formKey,
        totalHeight,
        bones,
        restLandmarks,
        getAlignedBoneWorldPos
      })
    : null;
  const compliantPush = hasRig
    ? createCompliantPushSystem({
        bones,
        getAlignedBoneWorldPos,
        restLandmarks,
        totalHeight
      })
    : null;
  let activeDragHandleId = null;
  let lastCollisionStats = { resolvedCount: 0, maxPenMm: 0, minClearanceMm: 999, hitPair: 'none' };

  // Interactive Bone-Drag & ROM Inspector Pose State synced with shared Natural Flexible limits (src/joint-limits.js)
  const USER_POSE_LIMITS = buildUserPoseLimits();
  const userPose = {};
  for (const k of Object.keys(USER_POSE_LIMITS)) userPose[k] = 0;

  // Interactive 3D Camera-Plane 2-Bone Arm IK state for handL / handR dragging
  const userArmIK = {
    L: { active: false, targetRootLocal: new THREE.Vector3(), poleSwivelDeg: 0 },
    R: { active: false, targetRootLocal: new THREE.Vector3(), poleSwivelDeg: 0 }
  };
  const _uIkTmpW = new THREE.Vector3();
  const _uIkShW = new THREE.Vector3();
  const _uIkDelta = new THREE.Vector3();
  const _uIkAxis = new THREE.Vector3();
  const _uIkQuat = new THREE.Quaternion();

  function readLiveGizmoBoneWorld(bone, out = new THREE.Vector3()) {
    if (!bone) return out;
    const gAnchor = gizmoJointAnchors.get(bone);
    if (gAnchor) return out.copy(gAnchor).applyMatrix4(bone.matrixWorld);
    return getAlignedBoneWorldPos(bone, out);
  }

  function ensureUserArmIKInitialized(side) {
    const st = userArmIK[side];
    const handB = side === 'L' ? bones.handL : bones.handR;
    if (!st || !handB || !hasRig) return false;
    if (!st.active) {
      modelRoot.updateMatrixWorld(true);
      readLiveGizmoBoneWorld(handB, _uIkTmpW);
      modelRoot.worldToLocal(_uIkTmpW);
      st.targetRootLocal.copy(_uIkTmpW);
      st.poleSwivelDeg = 0;
      st.active = true;
    }
    return true;
  }

  function beginUserHandleDrag(handleId, opts = {}) {
    activeDragHandleId = handleId || null;
    if (!hasRig || opts?.twistMode) return;
    if (handleId === 'handL') ensureUserArmIKInitialized('L');
    else if (handleId === 'handR') ensureUserArmIKInitialized('R');
  }

  function clampUserIkTargetToReach(side, worldTarget) {
    const calib = side === 'L' ? armCalibL : armCalibR;
    const upBone = side === 'L' ? bones.upperArmL : bones.upperArmR;
    if (!calib || !upBone) return worldTarget;
    modelRoot.updateMatrixWorld(true);
    if (upBone.parent) {
      _uIkShW.copy(calib.shoulderSocketInParent).applyMatrix4(upBone.parent.matrixWorld);
    } else {
      readLiveGizmoBoneWorld(upBone, _uIkShW);
    }
    const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    const L1 = calib.ikUpperArmLen * armScale;
    const L2 = calib.ikForearmLen * armScale;
    const maxFlexRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowUserDragMax);
    const minDist = Math.max(
      Math.abs(L1 - L2) + 0.020 * armScale,
      Math.sqrt(Math.max(1e-5, L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - maxFlexRad)))
    );
    const maxDist = (L1 + L2) * 0.9992;
    _uIkDelta.subVectors(worldTarget, _uIkShW);
    const dist = _uIkDelta.length();
    if (dist < 1e-5) {
      worldTarget.copy(_uIkShW).add(new THREE.Vector3(0, -minDist, 0.05));
    } else if (dist < minDist || dist > maxDist) {
      _uIkDelta.multiplyScalar(clamp(dist, minDist, maxDist) / dist);
      worldTarget.copy(_uIkShW).add(_uIkDelta);
    }
    return worldTarget;
  }

  function setUserPoseKey(key, val) {
    const lim = USER_POSE_LIMITS[key];
    if (!lim) return;
    userPose[key] = clamp(val, lim[0], lim[1]);
  }

  function hasUserPose() {
    if (userArmIK.L.active || userArmIK.R.active) return true;
    for (const k of Object.keys(USER_POSE_LIMITS)) {
      if (Math.abs(userPose[k]) > 0.05) return true;
    }
    return false;
  }

  function resetUserPose() {
    activeDragHandleId = null;
    for (const k of Object.keys(USER_POSE_LIMITS)) userPose[k] = 0;
    userArmIK.L.active = false;
    userArmIK.L.poleSwivelDeg = 0;
    userArmIK.R.active = false;
    userArmIK.R.poleSwivelDeg = 0;
  }

  function getUserPoseValues() {
    return { ...userPose };
  }

  function inferHandleFromKey(key) {
    if (/^(arm|elbow|wrist).*L$/.test(key)) return 'handL';
    if (/^(arm|elbow|wrist).*R$/.test(key)) return 'handR';
    if (/^(leg|knee|foot).*L$/.test(key)) return 'kneeL';
    if (/^(leg|knee|foot).*R$/.test(key)) return 'kneeR';
    return null;
  }

  function setUserPoseValue(key, deg, opts = null) {
    if (!Object.prototype.hasOwnProperty.call(USER_POSE_LIMITS, key)) return;
    // Direct FK arm slider overrides active 2-Bone Hand IK on that side for deterministic ROM sweeps
    if (/^(armDrop|armFwd|armRoll|elbow)L$/.test(key)) userArmIK.L.active = false;
    if (/^(armDrop|armFwd|armRoll|elbow)R$/.test(key)) userArmIK.R.active = false;
    if (!opts?.fromPush) {
      activeDragHandleId = inferHandleFromKey(key);
    }
    setUserPoseKey(key, Number(deg) || 0);
    clampAllUserPoseAngles(userPose, USER_POSE_LIMITS);
  }

  function resetJointGroup(jointId) {
    const entry = ROM_JOINT_CATALOG.find((j) => j.id === jointId);
    if (!entry) return;
    for (const ax of entry.axes) {
      userPose[ax.key] = 0;
    }
    if (jointId === 'upperArmL' || jointId === 'elbowL' || jointId === 'wristL') {
      userArmIK.L.active = false;
      userArmIK.L.poleSwivelDeg = 0;
    } else if (jointId === 'upperArmR' || jointId === 'elbowR' || jointId === 'wristR') {
      userArmIK.R.active = false;
      userArmIK.R.poleSwivelDeg = 0;
    }
  }

  /**
   * Apply camera-relative screen drag deltas (or 3D camera-plane worldDelta for 2-Bone Hand IK)
   * to a joint handle. Supports 14 anatomical handles + wrist/ankle orientation mode (opts.twistMode),
   * strictly clamped to ANATOMICAL_JOINT_LIMITS with collision-aware inward drag dampening.
   */
  function adjustUserPose(handleId, dxNorm, dyNorm, facingSign = 1, opts = {}) {
    activeDragHandleId = handleId || null;
    const sx = dxNorm * facingSign;
    const sy = dyNorm;
    const degScale = 140;
    const twistMode = !!opts?.twistMode;

    // Dampen further inward drag when the dragged limb is already pressing against a body collider
    // so the limb glides tangentially along the skin without building up hidden angle overshoot.
    const pen = (!twistMode && selfCollision)
      ? selfCollision.sampleHandlePenetration(handleId, armCalibL, armCalibR)
      : 0;
    const inDamp = pen > 0.002 ? 0.30 : 1.0;

    const moveHandIkTarget = (side) => {
      if (!ensureUserArmIKInitialized(side)) return false;
      const st = userArmIK[side];
      modelRoot.updateMatrixWorld(true);
      _uIkTmpW.copy(st.targetRootLocal).applyMatrix4(modelRoot.matrixWorld);
      if (opts?.worldDelta && opts.worldDelta.isVector3) {
        _uIkTmpW.addScaledVector(opts.worldDelta, inDamp);
      } else {
        // Programmatic / camera-less fallback: map normalized viewport delta to ~0.85m character plane
        const fallbackScale = totalHeight * 0.54 * inDamp;
        _uIkTmpW.x += sx * fallbackScale;
        _uIkTmpW.y -= sy * fallbackScale;
        // Subtle forward Z lift when pulling hand upward/inward in 2D fallback mode
        const inwardSign = side === 'L' ? -sx : sx;
        _uIkTmpW.z += clamp((-sy * 0.45 + inwardSign * 0.40) * fallbackScale, -0.18, 0.22);
      }
      clampUserIkTargetToReach(side, _uIkTmpW);
      modelRoot.worldToLocal(_uIkTmpW);
      st.targetRootLocal.copy(_uIkTmpW);
      return true;
    };

    const swivelOrSwingElbow = (side) => {
      const st = userArmIK[side];
      if (st.active) {
        // When 2-Bone Hand IK is active on this arm, dragging the elbow swivels the Pole Vector
        // AND gently arcs the IK target around the shoulder so the elbow responds immediately!
        st.poleSwivelDeg = clamp(st.poleSwivelDeg + (side === 'L' ? -sx : sx) * degScale * 0.55 - sy * degScale * 0.35, -55, 65);
        const upBone = side === 'L' ? bones.upperArmL : bones.upperArmR;
        const calib = side === 'L' ? armCalibL : armCalibR;
        if (upBone && calib) {
          modelRoot.updateMatrixWorld(true);
          if (upBone.parent) _uIkShW.copy(calib.shoulderSocketInParent).applyMatrix4(upBone.parent.matrixWorld);
          else readLiveGizmoBoneWorld(upBone, _uIkShW);
          _uIkTmpW.copy(st.targetRootLocal).applyMatrix4(modelRoot.matrixWorld).sub(_uIkShW);
          if (opts?.worldDelta && opts.worldDelta.isVector3) {
            _uIkTmpW.addScaledVector(opts.worldDelta, 0.42 * inDamp);
          } else {
            _uIkAxis.set(1, 0, 0);
            _uIkQuat.setFromAxisAngle(_uIkAxis, sy * 0.55 * inDamp);
            _uIkTmpW.applyQuaternion(_uIkQuat);
          }
          _uIkTmpW.add(_uIkShW);
          clampUserIkTargetToReach(side, _uIkTmpW);
          modelRoot.worldToLocal(_uIkTmpW);
          st.targetRootLocal.copy(_uIkTmpW);
        }
        return true;
      }
      return false;
    };

    switch (handleId) {
      case 'head':
        setUserPoseKey('headYaw', userPose.headYaw + sx * degScale * 0.78);
        setUserPoseKey('headPitch', userPose.headPitch + sy * degScale * 0.56);
        setUserPoseKey('headRoll', userPose.headRoll - sx * degScale * 0.24);
        break;
      case 'neck':
        setUserPoseKey('neckYaw', userPose.neckYaw + sx * degScale * 0.62);
        setUserPoseKey('neckPitch', userPose.neckPitch + sy * degScale * 0.48);
        setUserPoseKey('neckRoll', userPose.neckRoll - sx * degScale * 0.30);
        break;
      case 'chest':
        setUserPoseKey('torsoYaw', userPose.torsoYaw + sx * degScale * 0.58);
        setUserPoseKey('torsoRoll', userPose.torsoRoll - sx * degScale * 0.30);
        setUserPoseKey('torsoPitch', userPose.torsoPitch + sy * degScale * 0.38);
        break;
      case 'hips':
        setUserPoseKey('hipYaw', userPose.hipYaw + sx * degScale * 0.56);
        setUserPoseKey('hipRoll', userPose.hipRoll - sx * degScale * 0.36);
        setUserPoseKey('hipPitch', userPose.hipPitch + sy * degScale * 0.34);
        break;
      case 'shoulderL':
        setUserPoseKey('shoulderShrugL', userPose.shoulderShrugL - sy * degScale * 0.36);
        setUserPoseKey('shoulderFwdL', userPose.shoulderFwdL - sx * degScale * 0.26);
        break;
      case 'shoulderR':
        setUserPoseKey('shoulderShrugR', userPose.shoulderShrugR - sy * degScale * 0.36);
        setUserPoseKey('shoulderFwdR', userPose.shoulderFwdR + sx * degScale * 0.26);
        break;
      case 'elbowL': {
        if (!swivelOrSwingElbow('L')) {
          const dDrop = (sy * 0.85 - sx * 0.55) * degScale;
          const dFwd = (-sy * 0.55 - sx * 0.65) * degScale;
          setUserPoseKey('armDropL', userPose.armDropL + (dDrop > 0 ? dDrop * inDamp : dDrop));
          setUserPoseKey('armFwdL', userPose.armFwdL + (dFwd > 0 ? dFwd * inDamp : dFwd));
          setUserPoseKey('armRollL', userPose.armRollL - sx * degScale * 0.22);
        }
        break;
      }
      case 'handL':
        if (twistMode) {
          setUserPoseKey('wristRollL', userPose.wristRollL - sx * degScale * 1.15);
          setUserPoseKey('wristFlexL', userPose.wristFlexL + sy * degScale * 0.95);
          setUserPoseKey('wristUlnarL', userPose.wristUlnarL + sx * degScale * 0.36);
        } else if (!moveHandIkTarget('L')) {
          const dDrop = (sy * 0.65 - sx * 0.45) * degScale;
          const dFwd = (-sy * 0.65 - sx * 0.55) * degScale;
          const dElb = (-sy * 0.95 - sx * 0.45) * degScale;
          setUserPoseKey('armDropL', userPose.armDropL + (dDrop > 0 ? dDrop * inDamp : dDrop));
          setUserPoseKey('armFwdL', userPose.armFwdL + (dFwd > 0 ? dFwd * inDamp : dFwd));
          setUserPoseKey('elbowL', userPose.elbowL + (dElb > 0 ? dElb * inDamp : dElb));
        }
        break;
      case 'elbowR': {
        if (!swivelOrSwingElbow('R')) {
          const dDrop = (sy * 0.85 + sx * 0.55) * degScale;
          const dFwd = (-sy * 0.55 + sx * 0.65) * degScale;
          setUserPoseKey('armDropR', userPose.armDropR + (dDrop > 0 ? dDrop * inDamp : dDrop));
          setUserPoseKey('armFwdR', userPose.armFwdR + (dFwd > 0 ? dFwd * inDamp : dFwd));
          setUserPoseKey('armRollR', userPose.armRollR + sx * degScale * 0.22);
        }
        break;
      }
      case 'handR':
        if (twistMode) {
          setUserPoseKey('wristRollR', userPose.wristRollR + sx * degScale * 1.15);
          setUserPoseKey('wristFlexR', userPose.wristFlexR + sy * degScale * 0.95);
          setUserPoseKey('wristUlnarR', userPose.wristUlnarR - sx * degScale * 0.36);
        } else if (!moveHandIkTarget('R')) {
          const dDrop = (sy * 0.65 + sx * 0.45) * degScale;
          const dFwd = (-sy * 0.65 + sx * 0.55) * degScale;
          const dElb = (-sy * 0.95 + sx * 0.45) * degScale;
          setUserPoseKey('armDropR', userPose.armDropR + (dDrop > 0 ? dDrop * inDamp : dDrop));
          setUserPoseKey('armFwdR', userPose.armFwdR + (dFwd > 0 ? dFwd * inDamp : dFwd));
          setUserPoseKey('elbowR', userPose.elbowR + (dElb > 0 ? dElb * inDamp : dElb));
        }
        break;
      case 'kneeL': {
        const dRoll = sx * degScale * 0.48;
        setUserPoseKey('legPitchL', userPose.legPitchL - sy * degScale * 0.65);
        setUserPoseKey('legRollL', userPose.legRollL + (dRoll < 0 ? dRoll * inDamp : dRoll));
        setUserPoseKey('kneeL', userPose.kneeL - sy * degScale * 1.05);
        break;
      }
      case 'footL':
        if (twistMode) {
          setUserPoseKey('footYawL', userPose.footYawL + sx * degScale * 0.85);
          setUserPoseKey('footPitchL', userPose.footPitchL + sy * degScale * 0.70);
          setUserPoseKey('footRollL', userPose.footRollL - sx * degScale * 0.35);
        } else {
          const dRoll = sx * degScale * 0.38;
          setUserPoseKey('footPitchL', userPose.footPitchL + sy * degScale * 0.52);
          setUserPoseKey('legRollL', userPose.legRollL + (dRoll < 0 ? dRoll * inDamp : dRoll));
          setUserPoseKey('footYawL', userPose.footYawL + sx * degScale * 0.25);
        }
        break;
      case 'kneeR': {
        const dRoll = -sx * degScale * 0.48;
        setUserPoseKey('legPitchR', userPose.legPitchR - sy * degScale * 0.65);
        setUserPoseKey('legRollR', userPose.legRollR + (dRoll < 0 ? dRoll * inDamp : dRoll));
        setUserPoseKey('kneeR', userPose.kneeR - sy * degScale * 1.05);
        break;
      }
      case 'footR':
        if (twistMode) {
          setUserPoseKey('footYawR', userPose.footYawR + sx * degScale * 0.85);
          setUserPoseKey('footPitchR', userPose.footPitchR + sy * degScale * 0.70);
          setUserPoseKey('footRollR', userPose.footRollR - sx * degScale * 0.35);
        } else {
          const dRoll = -sx * degScale * 0.38;
          setUserPoseKey('footPitchR', userPose.footPitchR + sy * degScale * 0.52);
          setUserPoseKey('legRollR', userPose.legRollR + (dRoll < 0 ? dRoll * inDamp : dRoll));
          setUserPoseKey('footYawR', userPose.footYawR + sx * degScale * 0.25);
        }
        break;
      default:
        break;
    }
  }

  // Ironclad Clavicle Safety Rule: max +10.0 deg upward auto-elevation ONLY when lifting arm high, 0 deg when arm is lowered!
  const MAX_SHOULDER_LIFT_RAD = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.clavicleLift[1]);

  // Anatomical Pose Presets (pure stateless targets, blended smoothly via poseBlendState)
  const POSE_IDS = Object.freeze([
    'idle',
    'shy_cover',
    'confident_hips',
    'model_stretch',
    'kneeling_arch',
    'lab_skeptic',
    'lab_phone',
    'lab_tease',
    'mask_shock',
    'mask_reveal',
    'flash_startled',
    'walk_loop',
    'rest'
  ]);
  const SAFE_POSE_PRESETS = {
    shy_cover:      { id: 'shy_cover',      type: 'static_ik', blendDur: 0.96 },
    confident_hips: { id: 'confident_hips', type: 'static_ik', blendDur: 0.96 },
    model_stretch:  { id: 'model_stretch',  type: 'static_ik', blendDur: 1.00 },
    kneeling_arch:  { id: 'kneeling_arch',  type: 'kneel_ik',  blendDur: 1.35 },
    lab_skeptic:    { id: 'lab_skeptic',    type: 'static_ik', blendDur: 0.90 },
    lab_phone:      { id: 'lab_phone',      type: 'static_ik', blendDur: 0.92 },
    lab_tease:      { id: 'lab_tease',      type: 'static_ik', blendDur: 0.90 },
    mask_shock:     { id: 'mask_shock',     type: 'static_ik', blendDur: 0.72 },
    mask_reveal:    { id: 'mask_reveal',    type: 'static_ik', blendDur: 0.96 },
    flash_startled: { id: 'flash_startled', type: 'static_ik', blendDur: 0.65 },
    walk_loop:      { id: 'walk_loop',      type: 'walk_loop', blendDur: 0.85 }
  };
  const activePoseBlend = {
    weight: 0, armMode: null, rightArmLift: 0, rightArmPull: 0, armSpread: 0,
    spineArch: 0, hipRollDeg: 0, headRollDeg: 0, headPitchRad: 0
  };
  // Continuous Pose-to-Pose Blending state (snapshot current frame -> slerp/lerp + Arc Arm IK + 2-Phase Stand<->Kneel)
  const poseBlendState = {
    active: false,
    initialized: false,
    lastPoseMode: 'idle',
    fromPoseMode: 'idle',
    toPoseMode: 'idle',
    isStandKneel: false,
    kneelDir: 0, // +1 = Stand->Kneel, -1 = Kneel->Stand
    useArmArcIK: false,
    elapsed: 0,
    duration: 0.85,
    fromQuats: new Map(),
    fromPositions: new Map(),
    fromRootPos: new THREE.Vector3(),
    fromRootYaw: 0,
    fromElbowL: 0,
    fromElbowR: 0,
    fromKneeL: 0,
    fromKneeR: 0,
    fromPalmL: new THREE.Vector3(),
    fromPalmR: new THREE.Vector3(),
    fromElbowPosL: new THREE.Vector3(),
    fromElbowPosR: new THREE.Vector3(),
    fromHandInL: new THREE.Vector3(-1, 0, 0),
    fromHandInR: new THREE.Vector3(1, 0, 0),
    fromHandFingL: new THREE.Vector3(0, -1, 0),
    fromHandFingR: new THREE.Vector3(0, -1, 0),
    prevQuats: new Map(),
    prevPositions: new Map(),
    prevRootPos: new THREE.Vector3(),
    prevRootYaw: 0,
    prevElbowL: 0,
    prevElbowR: 0,
    prevKneeL: 0,
    prevKneeR: 0,
    prevPalmL: new THREE.Vector3(),
    prevPalmR: new THREE.Vector3(),
    prevElbowPosL: new THREE.Vector3(),
    prevElbowPosR: new THREE.Vector3(),
    prevHandInL: new THREE.Vector3(-1, 0, 0),
    prevHandInR: new THREE.Vector3(1, 0, 0),
    prevHandFingL: new THREE.Vector3(0, -1, 0),
    prevHandFingR: new THREE.Vector3(0, -1, 0)
  };
  // Scenic circular/oval walk_loop state
  const walkLoopState = {
    active: false,
    elapsed: 0,
    phase: 0,
    duration: 8.6,
    finished: false,
    posX: 0,
    posZ: 0,
    yaw: 0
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

  /**
   * Exact 3D pivot compensation for combined rotation + anisotropic scale + outward volume push
   * around the true anatomical joint center (restP + pivotOffsetLocal).
   * Prevents HS2 bone-to-mesh offset drift when scaling true leaf (*_s) volume-preservation bones.
   */
  function applyBonePivotTransformCompensation(bone, pivotOffsetLocal, pushOutParentLocal = null, pushScale = 1.0) {
    if (!bone) return;
    const restQ = restQuaternions.get(bone);
    const restP = restPositions.get(bone);
    const restS = restScales.get(bone);
    if (!restQ || !restP || !restS) return;

    if (pivotOffsetLocal && pivotOffsetLocal.lengthSq() > 1e-10) {
      _tmpQuatB.copy(restQ).invert();
      _tmpVecA.copy(pivotOffsetLocal).applyQuaternion(_tmpQuatB);
      _tmpVecA.set(
        _tmpVecA.x * (bone.scale.x / (restS.x || 1)),
        _tmpVecA.y * (bone.scale.y / (restS.y || 1)),
        _tmpVecA.z * (bone.scale.z / (restS.z || 1))
      );
      _tmpVecA.applyQuaternion(bone.quaternion);
      bone.position.copy(restP).add(pivotOffsetLocal).sub(_tmpVecA);
    } else {
      bone.position.copy(restP);
    }

    if (pushOutParentLocal && Math.abs(pushScale) > 1e-5) {
      bone.position.addScaledVector(pushOutParentLocal, pushScale);
    }
  }

  /**
   * Drive a single HS2 corrective bone with half-angle follow + dynamic perpendicular true-leaf volume compensation.
   * Uses dynamic localBendAxis & localBendDepthAxis (orthogonal to localBoneAxis) instead of hardcoded X/Y/Z,
   * and strictly verifies node.isTrueLeaf === true before scaling so parent chains never bloat.
   */
  function driveCorrectiveBone(node, bendRad, followRatio, sinHalf, widthAdd = 0, depthAdd = 0, pushWeight = 0) {
    if (!node || !node.bone) return;
    const b = node.bone;
    const restQ = restQuaternions.get(b);
    const restS = restScales.get(b);
    if (!restQ || !restS) return;

    const rotAng = bendRad * followRatio;
    if (node.localBendAxis && Math.abs(rotAng) > 1e-5) {
      _tmpQuat.setFromAxisAngle(node.localBendAxis, rotAng);
      b.quaternion.copy(restQ).multiply(_tmpQuat);
    } else {
      b.quaternion.copy(restQ);
    }

    if (node.isTrueLeaf && sinHalf > 1e-4 && (widthAdd !== 0 || depthAdd !== 0) && node.localBendAxis && node.localBendDepthAxis) {
      const wA = node.localBendAxis;
      const dA = node.localBendDepthAxis;
      const dx = sinHalf * (widthAdd * wA.x * wA.x + depthAdd * dA.x * dA.x);
      const dy = sinHalf * (widthAdd * wA.y * wA.y + depthAdd * dA.y * dA.y);
      const dz = sinHalf * (widthAdd * wA.z * wA.z + depthAdd * dA.z * dA.z);
      b.scale.set(
        restS.x * (1 + dx),
        restS.y * (1 + dy),
        restS.z * (1 + dz)
      );
    } else {
      b.scale.copy(restS);
    }

    applyBonePivotTransformCompensation(
      b,
      node.hasPivotOffset ? node.pivotOffsetLocal : null,
      node.pushLocal,
      sinHalf * pushWeight
    );
  }

  /**
   * HS2 Elbow Corrective Drivers (calibrated up to 140 deg for Hybrid DQS-LBS + Anatomical Elbow Sculpting):
   * - Symmetric 50% half-angle follow on outer (elboDam) & inner (elboUraDam) elbow bones keeps edge loops smooth
   * - elboLowS: gentle 0.6mm outer olecranon contour only (zero lateral widening)
   * - elboUraS: 0mm push up to 70 deg; above 70 deg smoothstep inward tuck (<=0.8mm) supports V-crease cleanly
   * - low01S: 100% pure rigid (zero bulge, zero distortion)
   */
  function applyElbowCorrectives(sideTag, elbowAngleRad) {
    const corr = sideTag === 'L' ? elbowCorrectiveL : elbowCorrectiveR;
    if (!corr) return;
    const theta = clamp(elbowAngleRad || 0, 0, THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[1]));
    if (theta < 1e-4) return;
    const sinHalf = Math.sin(theta * 0.5);

    // Smoothstep deep-flexion factor: 0.0 below 70 deg -> 1.0 at 125 deg (gentle inward crease tuck only)
    const tuckT = clamp((theta - THREE.MathUtils.degToRad(70.0)) / THREE.MathUtils.degToRad(55.0), 0, 1);
    const deepFlexTuck = tuckT * tuckT * (3.0 - 2.0 * tuckT);

    // Outer elbow (cf_J_ArmElbo_dam_01 -> leaf cf_J_ArmElbo_low_s): 50% half-angle + subtle 0.6mm outer contour
    driveCorrectiveBone(corr.elboDam, theta, 0.50, sinHalf, 0, 0, 0);
    driveCorrectiveBone(corr.elboLowS, 0, 0, sinHalf, 0, 0, 1.0);

    // Inner elbow crease (cf_J_ArmElboura_dam -> leaf cf_J_ArmElboura_s): 50% bisector + 0mm (<=70 deg) / gentle inward tuck (>70 deg)
    driveCorrectiveBone(corr.elboUraDam, theta, 0.50, sinHalf, 0, 0, 0);
    driveCorrectiveBone(corr.elboUraS, 0, 0, sinHalf, 0, 0, deepFlexTuck);

    // Upper forearm (leaf cf_J_ArmLow01_s under cf_J_ArmLow01): 100% pure rigid
    driveCorrectiveBone(corr.low01S, 0, 0, sinHalf, 0, 0, 0);
  }

  /**
   * HS2 Knee Corrective Drivers (calibrated up to 138 deg 1-DOF knee hinge for Hybrid DQS-LBS):
   * - Half-angle follow on patella (46%) and rear knee (38%) paired with Hybrid DQS-LBS
   * - Caps rear leaf cushion smoothly past 85 deg so deep 90-138 deg knee flexion never over-bulges calf
   */
  function applyKneeCorrectives(sideTag, kneeAngleRad) {
    const corr = sideTag === 'L' ? kneeCorrectiveL : kneeCorrectiveR;
    if (!corr) return;
    const theta = clamp(kneeAngleRad || 0, 0, THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.kneeHinge[1]));
    if (theta < 1e-4) return;
    const sinHalf = Math.sin(theta * 0.5);
    const softSin = Math.min(sinHalf, Math.sin(THREE.MathUtils.degToRad(42.5)));
    const fill = corr.backFillMult || 1.0;

    // Front kneecap (cf_J_LegKnee_dam -> leaf cf_J_LegKnee_low_s): 46% half-angle + subtle 1.0mm rounded contour
    driveCorrectiveBone(corr.kneeDam, theta, 0.46, sinHalf, 0, 0, 0);
    driveCorrectiveBone(corr.kneeLowS, 0, 0, softSin, 0, 0, 1.0);

    // Back of knee / popliteal fossa (cf_J_LegKnee_back -> leaf cf_J_LegKnee_back_s): 38% follow + soft rear fill
    driveCorrectiveBone(corr.kneeBack, theta, 0.38, sinHalf, 0, 0, 0);
    driveCorrectiveBone(corr.kneeBackS, 0, 0, softSin, 0.012 * fill, 0.025 * fill, 1.0);

    // Upper calf collar (leaf cf_J_LegLow01_s under cf_J_LegLow01): gentle -8% transition, zero bulge
    driveCorrectiveBone(corr.low01S, theta, -0.08, sinHalf, 0, 0, 0);
  }

  /**
   * Shared 4-stage Forearm Twist Distribution + Clamped Wrist Helper:
   * Distributes axial pronation/supination smoothly across actual GLB forearm bones:
   *   0% ArmLow01_s -> 45% ArmLow02_dam -> 78% Hand_Wrist_dam -> 100% Hand,
   * while strictly clamping wrist flexion (±70 deg) and radial/ulnar deviation (±25 deg).
   */
  function applyForearmTwistAndClampedWrist(
    armLow02Bone,
    wristRollBone,
    handBone,
    calib,
    rawForearmRollRad,
    rawWristFlexRad,
    rawWristUlnarRad
  ) {
    const maxTwistRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.forearmTwist[1]);
    const totalForearmRollRad = clamp(rawForearmRollRad, -maxTwistRad, maxTwistRad);

    const hasSplitForearmRoll = !!(armLow02Bone && calib.localArmLow02RollAxis);
    const hasWristCuffRoll = !!(wristRollBone && calib.localWristRollAxis);

    const midForearmRollRad = hasSplitForearmRoll ? totalForearmRollRad * 0.45 : 0;
    const wristCuffRollRad = (hasWristCuffRoll && !calib.isWristRollAncestorOfHand)
      ? totalForearmRollRad * 0.78
      : 0;
    const handRemainderRollRad = (hasSplitForearmRoll && calib.isArmLow02AncestorOfHand)
      ? (totalForearmRollRad - midForearmRollRad)
      : totalForearmRollRad;

    if (hasSplitForearmRoll) {
      const restLow02Q = restQuaternions.get(armLow02Bone);
      if (restLow02Q) {
        if (Math.abs(midForearmRollRad) > 1e-4) {
          _tmpQuat.setFromAxisAngle(calib.localArmLow02RollAxis, midForearmRollRad);
          armLow02Bone.quaternion.copy(restLow02Q).multiply(_tmpQuat);
        } else {
          armLow02Bone.quaternion.copy(restLow02Q);
        }
        if (calib.hasArmLow02PivotOffset) {
          applyBonePivotCompensation(armLow02Bone, calib.armLow02PivotOffsetLocal);
        }
      }
    }

    if (hasWristCuffRoll) {
      const restWstQ = restQuaternions.get(wristRollBone);
      if (restWstQ) {
        if (Math.abs(wristCuffRollRad) > 1e-4) {
          _tmpQuat.setFromAxisAngle(calib.localWristRollAxis, wristCuffRollRad);
          wristRollBone.quaternion.copy(restWstQ).multiply(_tmpQuat);
        } else {
          wristRollBone.quaternion.copy(restWstQ);
        }
        if (calib.hasWristRollPivotOffset) {
          applyBonePivotCompensation(wristRollBone, calib.wristRollPivotOffsetLocal);
        }
      }
    }

    if (handBone) {
      const restHandQ = restQuaternions.get(handBone);
      if (restHandQ) {
        _tmpQuat.identity();
        if (calib.localHandRollAxis && Math.abs(handRemainderRollRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localHandRollAxis, handRemainderRollRad);
          _tmpQuat.multiply(_tmpQuatB);
        }
        const netWristFlexRad = clamp(
          rawWristFlexRad,
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.wristFlex[0]),
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.wristFlex[1])
        );
        if (calib.localHandFlexAxis && Math.abs(netWristFlexRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localHandFlexAxis, netWristFlexRad);
          _tmpQuat.multiply(_tmpQuatB);
        }
        const netWristUlnarRad = clamp(
          rawWristUlnarRad,
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.wristUlnar[0]),
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.wristUlnar[1])
        );
        if (calib.localHandUlnarAxis && Math.abs(netWristUlnarRad) > 1e-4) {
          _tmpQuatB.setFromAxisAngle(calib.localHandUlnarAxis, netWristUlnarRad);
          _tmpQuat.multiply(_tmpQuatB);
        }

        handBone.quaternion.copy(restHandQ).multiply(_tmpQuat).normalize();
        if (calib.hasHandPivotOffset) {
          applyBonePivotCompensation(handBone, calib.handPivotOffsetLocal);
        }
      }
    }
  }

  function applyCalibratedArmDrop(
    shoulderBone,
    upperArmBone,
    armUpRoll1Bone,
    armUpRoll2Bone,
    armUpRoll3Bone,
    lowerArmBone,
    armLow02Bone,
    wristRollBone,
    handBone,
    calib,
    breathWave,
    side,
    txOverlay,
    userArm = null
  ) {
    if (!upperArmBone || !calib || calib.neededDropRad < 0.05) return 0;
    const restQ = restQuaternions.get(upperArmBone);
    const restP = restPositions.get(upperArmBone);
    if (!restQ || !restP) return 0;

    const wTx = txOverlay ? clamp(txOverlay.weight || 0, 0, 1) : 0;
    const armMode = txOverlay?.armMode || 'mask';
    const isWaveMode = armMode === 'wave';
    const spread = wTx * clamp(txOverlay?.armSpread || 0, 0, 1);
    const liftSide = (side === 'R')
      ? (wTx * clamp(txOverlay?.rightArmLift || 0, 0, 1))
      : (wTx * clamp(txOverlay?.leftArmLift || 0, 0, 1));
    const pullSide = (side === 'R')
      ? (wTx * clamp(txOverlay?.rightArmPull || 0, 0, 1))
      : (wTx * clamp(txOverlay?.leftArmPull || 0, 0, 1));
    const bringClose = wTx * clamp(txOverlay?.armBringClose || 0, 0, 1);
    const reachHigh = wTx * clamp(txOverlay?.armReachHigh || 0, 0, 1);
    const reachBack = wTx * clamp(txOverlay?.armReachBack || 0, 0, 1);
    const tugSide = wTx * clamp((side === 'R' ? txOverlay?.struggleTugR : txOverlay?.struggleTugL) || 0, -1, 1);
    const uShoulderShrugRad = userArm ? THREE.MathUtils.degToRad(clamp(userArm.shoulderShrugDeg || 0, 0, 10)) : 0;
    const uShoulderFwdRad = userArm ? THREE.MathUtils.degToRad(clamp(userArm.shoulderFwdDeg || 0, -5, 6)) : 0;
    const uDropRad = userArm ? THREE.MathUtils.degToRad(userArm.dropDeltaDeg || 0) : 0;
    const uFwdRad = userArm ? THREE.MathUtils.degToRad(userArm.fwdDeg || 0) : 0;
    const uArmRollRad = userArm ? THREE.MathUtils.degToRad(userArm.armRollDeg || 0) : 0;
    const uElbowRad = userArm ? THREE.MathUtils.degToRad(userArm.elbowDeg || 0) : 0;
    const uWristRollRad = userArm ? THREE.MathUtils.degToRad(userArm.wristRollDeg || 0) : 0;
    const uWristFlexRad = userArm ? THREE.MathUtils.degToRad(userArm.wristFlexDeg || 0) : 0;
    const uWristUlnarRad = userArm ? THREE.MathUtils.degToRad(userArm.wristUlnarDeg || 0) : 0;
    const uLiftRatio = userArm ? clamp(-(userArm.dropDeltaDeg || 0) / 52, 0, 1) : 0;

    // 1. Clavicle (cf_J_Shoulder_L/R): NEVER depress below baseShare (0 deg extra drop when arm is lowered),
    //    and cap upward auto-elevation + shrug strictly to <= 10.0 deg (MAX_SHOULDER_LIFT_RAD)!
    const shoulderLiftRatio = clamp(Math.max(spread * 0.75, liftSide, pullSide * 0.55, reachHigh, uLiftRatio * 0.85), 0, 1);
    if (shoulderBone && calib.localShoulderDropAxis) {
      const restShQ = restQuaternions.get(shoulderBone);
      if (restShQ) {
        const baseShare = calib.shoulderShareRad || 0;
        const totalUpLiftRad = clamp(shoulderLiftRatio * MAX_SHOULDER_LIFT_RAD + uShoulderShrugRad, 0, MAX_SHOULDER_LIFT_RAD);
        const netShoulderRad = clamp(
          baseShare - totalUpLiftRad,
          baseShare - MAX_SHOULDER_LIFT_RAD,
          baseShare
        );
        const netShoulderFwdRad = clamp(
          uShoulderFwdRad + bringClose * liftSide * THREE.MathUtils.degToRad(4.5) - reachBack * THREE.MathUtils.degToRad(3.5),
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.clavicleFwd[0]),
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.clavicleFwd[1])
        );
        if (Math.abs(netShoulderRad) > 1e-5 || Math.abs(netShoulderFwdRad) > 1e-5) {
          _tmpQuat.setFromAxisAngle(calib.localShoulderDropAxis, netShoulderRad);
          if (calib.localShoulderFwdAxis && Math.abs(netShoulderFwdRad) > 1e-5) {
            _tmpQuatB.setFromAxisAngle(calib.localShoulderFwdAxis, netShoulderFwdRad);
            _tmpQuat.premultiply(_tmpQuatB);
          }
          shoulderBone.quaternion.copy(restShQ).multiply(_tmpQuat);
          if (calib.hasShoulderPivotOffset) {
            applyBonePivotCompensation(shoulderBone, calib.shoulderPivotOffsetLocal);
          }
        }
      }
    }

    // 2. Upper arm (3-DOF glenohumeral ball joint): anatomically clamped drop, forward swing, and progressive twist
    const spreadLiftRad = spread * THREE.MathUtils.degToRad(32.0);
    const liftAbductDeg = isWaveMode
      ? 43.0
      : (40.0 - bringClose * 17.0 + reachHigh * 46.0 + reachBack * 12.0 + tugSide * 3.0);
    const liftAbductRad = liftSide * THREE.MathUtils.degToRad(liftAbductDeg);
    const pullAbductRad = pullSide * THREE.MathUtils.degToRad(32.0);
    const idleDrapeScale = 1.0 - clamp(Math.max(spread, liftSide, pullSide, uLiftRatio), 0, 1);
    const idleShoulderInwardRad = (calib.forearmInwardRad || 0) * 0.45 * idleDrapeScale;
    const minDropRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.upperArmDropFromTPose[0]);
    const maxDropRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.upperArmDropFromTPose[1]);
    const dropAngle = clamp(
      calib.neededDropRad + idleShoulderInwardRad - breathWave * 0.012 - spreadLiftRad - liftAbductRad - pullAbductRad + uDropRad,
      minDropRad,
      maxDropRad
    );

    _tmpQuat.setFromAxisAngle(calib.localDropAxis, dropAngle);

    const supinSign = (side === 'R') ? 1 : -1;
    const liftSupinDeg = isWaveMode ? 76.0 : (56.0 + bringClose * 10.0 - reachHigh * 14.0 - reachBack * 12.0);
    const rawHumeralRollRad = supinSign * (
        (liftSide * THREE.MathUtils.degToRad(liftSupinDeg))
        + (pullSide * THREE.MathUtils.degToRad(38.0))
        + clamp(uFwdRad / THREE.MathUtils.degToRad(68), 0, 1) * THREE.MathUtils.degToRad(16.0)
      )
      + uArmRollRad;
    const maxHumeralRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.upperArmRoll[1]);
    const totalHumeralRollRad = clamp(rawHumeralRollRad, -maxHumeralRad, maxHumeralRad);
    const hasUpRoll1 = !!(armUpRoll1Bone && calib.localArmUpRoll1Axis);
    const upperArmAppliedRoll = (hasUpRoll1 && calib.isArmUpRoll1AncestorOfLower)
      ? totalHumeralRollRad * 0.55
      : totalHumeralRollRad;

    if (calib.localArmAxis && Math.abs(upperArmAppliedRoll) > 1e-4) {
      _tmpQuatB.setFromAxisAngle(calib.localArmAxis, upperArmAppliedRoll);
      _tmpQuat.multiply(_tmpQuatB);
    }

    const baseFwdRad = calib.armForwardRad || 0;
    const liftFwdDeg = isWaveMode
      ? 32.0
      : (75.0 + bringClose * 10.0 + reachHigh * 14.0 - reachBack * 34.0 + tugSide * 2.8);
    const txFwdRad = (liftSide * THREE.MathUtils.degToRad(liftFwdDeg))
      + (pullSide * THREE.MathUtils.degToRad(46.0))
      - (spread * THREE.MathUtils.degToRad(10.0));
    const totalFwdRad = clamp(
      baseFwdRad + txFwdRad + uFwdRad,
      THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.upperArmFwd[0]),
      THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.upperArmFwd[1])
    );

    if (calib.localArmForwardAxis && Math.abs(totalFwdRad) > 1e-4) {
      _tmpQuatB.setFromAxisAngle(calib.localArmForwardAxis, totalFwdRad);
      _tmpQuat.premultiply(_tmpQuatB);
    }

    upperArmBone.quaternion.copy(restQ).multiply(_tmpQuat);

    if (calib.hasPivotOffset) {
      applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);
    }

    // 2.5 Bounded Upper-Arm Progressive Twist Distribution (ArmUp01 -> ArmUp02 -> ArmUp03)
    if (hasUpRoll1 && Math.abs(totalHumeralRollRad) > 1e-4) {
      const restUpR1Q = restQuaternions.get(armUpRoll1Bone);
      if (restUpR1Q) {
        const upRoll1Angle = calib.isArmUpRoll1AncestorOfLower
          ? clamp(totalHumeralRollRad * 0.45, THREE.MathUtils.degToRad(-28.0), THREE.MathUtils.degToRad(28.0))
          : clamp(-totalHumeralRollRad * 0.45, THREE.MathUtils.degToRad(-26.0), THREE.MathUtils.degToRad(26.0));
        _tmpQuat.setFromAxisAngle(calib.localArmUpRoll1Axis, upRoll1Angle);
        armUpRoll1Bone.quaternion.copy(restUpR1Q).multiply(_tmpQuat);
        if (calib.hasArmUpRoll1PivotOffset) {
          applyBonePivotCompensation(armUpRoll1Bone, calib.armUpRoll1PivotOffsetLocal);
        }
      }
    }
    if (armUpRoll2Bone && calib.localArmUpRoll2Axis && !calib.isArmUpRoll1AncestorOfLower && Math.abs(totalHumeralRollRad) > 1e-4) {
      const restUpR2Q = restQuaternions.get(armUpRoll2Bone);
      if (restUpR2Q) {
        const upRoll2Angle = clamp(-totalHumeralRollRad * 0.22, THREE.MathUtils.degToRad(-14.0), THREE.MathUtils.degToRad(14.0));
        _tmpQuat.setFromAxisAngle(calib.localArmUpRoll2Axis, upRoll2Angle);
        armUpRoll2Bone.quaternion.copy(restUpR2Q).multiply(_tmpQuat);
        if (calib.hasArmUpRoll2PivotOffset) {
          applyBonePivotCompensation(armUpRoll2Bone, calib.armUpRoll2PivotOffsetLocal);
        }
      }
    }

    // 3. Elbow (cf_J_ArmLow01_L/R): STRICT 1-DOF ANATOMICAL HINGE [0..140 deg] (ZERO twist, ZERO sideways tilt, NEVER < 0!)
    let elbowAngle = 0;
    if (lowerArmBone) {
      const restLowQ = restQuaternions.get(lowerArmBone);
      if (restLowQ) {
        const liftElbowDeg = isWaveMode
          ? 58.0
          : (74.0 + bringClose * 19.0 - reachHigh * 6.0 + reachBack * 8.0 - tugSide * 4.5);
        elbowAngle = clamp(
          calib.elbowBendRad
            + liftSide * THREE.MathUtils.degToRad(liftElbowDeg)
            + pullSide * THREE.MathUtils.degToRad(34.0)
            - spread * THREE.MathUtils.degToRad(6.0)
            + uElbowRad,
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[0]),
          THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[1])
        );
        _tmpQuat.setFromAxisAngle(calib.localElbowBendAxis, elbowAngle);
        lowerArmBone.quaternion.copy(restLowQ).multiply(_tmpQuat);
        if (calib.hasElbowPivotOffset) {
          applyBonePivotCompensation(lowerArmBone, calib.elbowPivotOffsetLocal);
        }
      }
    }

    // 4. 4-Stage Forearm Twist Distribution + Clamped Wrist (±70 deg flex, ±25 deg ulnar)
    const userForearmRollRad = supinSign * clamp(uElbowRad * 0.08, 0, THREE.MathUtils.degToRad(7.0));
    const rawForearmRollRad = supinSign * (
        (liftSide * THREE.MathUtils.degToRad(isWaveMode ? -34.0 : (56.0 + bringClose * 10.0 - reachBack * 20.0)))
        + (pullSide * THREE.MathUtils.degToRad(34.0))
      )
      + userForearmRollRad
      + uWristRollRad;
    const txWristFlexRad = wTx > 1e-4
      ? THREE.MathUtils.degToRad(isWaveMode ? (-liftSide * 4.0) : (-liftSide * 6.0 + pullSide * 4.0))
      : 0;
    const idleWristScale = wTx > 1e-4 ? 0 : (1.0 - clamp(uLiftRatio * 0.8, 0, 1));
    const rawWristUlnarRad = (calib.wristRelaxRad || 0) * idleWristScale + uWristUlnarRad;

    applyForearmTwistAndClampedWrist(
      armLow02Bone,
      wristRollBone,
      handBone,
      calib,
      rawForearmRollRad,
      txWristFlexRad + uWristFlexRad,
      rawWristUlnarRad
    );

    return elbowAngle;
  }

  const baseRootScale = modelRoot.scale.clone();
  const baseRootPosition = modelRoot.position.clone();

  // Pre-collect the lowest left & right sole vertex indices on shoe mesh (and bodyMesh fallback)
  // so per-frame Ground-Lock measures exact skinned world Y of the real soles in <0.02ms!
  function collectSoleSamples(mesh) {
    if (!mesh || !mesh.geometry?.attributes?.position) return null;
    const posAttr = mesh.geometry.attributes.position;
    const count = posAttr.count;
    const useGetVert = typeof mesh.getVertexPosition === 'function';
    if (mesh.isSkinnedMesh) mesh.skeleton?.update();
    mesh.updateMatrixWorld(true);

    let minY = Infinity;
    for (let i = 0; i < count; i++) {
      if (useGetVert) mesh.getVertexPosition(i, _tmpV);
      else _tmpV.fromBufferAttribute(posAttr, i);
      _tmpV.applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(_tmpV.y) && _tmpV.y < minY) minY = _tmpV.y;
    }
    if (!Number.isFinite(minY)) return null;

    const bandTop = minY + 0.018;
    const leftIdx = [];
    const rightIdx = [];
    for (let i = 0; i < count; i++) {
      if (useGetVert) mesh.getVertexPosition(i, _tmpV);
      else _tmpV.fromBufferAttribute(posAttr, i);
      _tmpV.applyMatrix4(mesh.matrixWorld);
      if (_tmpV.y <= bandTop) {
        if (_tmpV.x >= 0) leftIdx.push(i);
        else rightIdx.push(i);
      }
    }
    const pickEvenly = (arr, maxN) => {
      if (arr.length <= maxN) return arr;
      const out = [];
      const step = arr.length / maxN;
      for (let k = 0; k < maxN; k++) out.push(arr[Math.floor(k * step)]);
      return out;
    };
    const indices = [...pickEvenly(leftIdx, 32), ...pickEvenly(rightIdx, 32)];
    return indices.length > 0 ? { mesh, indices } : null;
  }

  let shoeSoleSample = null;
  modelRoot.traverse((obj) => {
    if (!shoeSoleSample && obj.isMesh && /shoe|sneak|pump|sandal|beasan|boot/i.test(obj.name || '')) {
      shoeSoleSample = collectSoleSamples(obj);
    }
  });
  const bodySoleSample = collectSoleSamples(bodyMesh);
  const footGroundBones = [
    rawBoneMap.get('cf_J_Foot02_L'),
    rawBoneMap.get('cf_J_Foot02_R'),
    rawBoneMap.get('cf_J_Toes01_L'),
    rawBoneMap.get('cf_J_Toes01_R'),
    bones.footL,
    bones.footR
  ].filter(Boolean);

  function measureLowestFootWorldY() {
    const sample = (shoeSoleSample && shoeSoleSample.mesh.visible) ? shoeSoleSample : bodySoleSample;
    if (sample && sample.mesh && sample.indices.length > 0) {
      const m = sample.mesh;
      const useGetVert = typeof m.getVertexPosition === 'function';
      const posAttr = m.geometry.attributes.position;
      if (m.isSkinnedMesh) m.skeleton?.update();
      let minY = Infinity;
      for (let i = 0; i < sample.indices.length; i++) {
        const idx = sample.indices[i];
        if (useGetVert) m.getVertexPosition(idx, _tmpV);
        else _tmpV.fromBufferAttribute(posAttr, idx);
        _tmpV.applyMatrix4(m.matrixWorld);
        if (Number.isFinite(_tmpV.y) && _tmpV.y < minY) minY = _tmpV.y;
      }
      if (Number.isFinite(minY)) return minY;
    }
    let minBoneY = Infinity;
    for (const b of footGroundBones) {
      b.getWorldPosition(_tmpBonePosA);
      if (_tmpBonePosA.y < minBoneY) minBoneY = _tmpBonePosA.y;
    }
    return Number.isFinite(minBoneY) ? Math.max(0, minBoneY - 0.03) : 0;
  }

  // Exact stage top surface world Y (0.000) + 1mm anti-sink clearance (above contact shadow at 0.0008; zero sink, zero hover!)
  const STAGE_TOP_Y = 0.001;

  // Compact visible-mesh contact vertex sampler covering ALL shoes (heels + soles + toe-caps)
  // AND body knees, shins, ankles, forearms, and hands — excludes hair/eyes/hidden meshes and never relies on displaced HS2 bone origins!
  const groundContactSamples = [];
  (() => {
    modelRoot.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.geometry?.attributes?.position) return;
      const nm = obj.name || '';
      if (/hair|kami|ahoge|ponytail|braid|eye|lash|brow|tongue|tooth|teeth|mouth|face|head/i.test(nm)) return;
      const isShoe = /shoe|sneak|pump|sandal|beasan|boot/i.test(nm);
      const isBody = (obj === bodyMesh) || /o_body|body_cf/i.test(nm);
      if (!isShoe && !isBody) return;
      const pos = obj.geometry.attributes.position;
      const useGetVert = obj.isSkinnedMesh && typeof obj.getVertexPosition === 'function';
      if (obj.isSkinnedMesh) obj.skeleton?.update();
      const indices = [];
      if (isShoe) {
        // Sample all shoe regions densely (soles, heels, toe-caps) ~600 verts max per shoe mesh
        const step = Math.max(1, Math.floor(pos.count / 600));
        for (let i = 0; i < pos.count; i += step) indices.push(i);
      } else {
        // Body mesh: sample lower legs/knees/feet (y < 0.46*H) AND arms/hands (|x| > 0.22*H)
        const step = Math.max(1, Math.floor(pos.count / 5000));
        for (let i = 0; i < pos.count; i += step) {
          if (useGetVert) obj.getVertexPosition(i, v);
          else v.fromBufferAttribute(pos, i);
          v.applyMatrix4(obj.matrixWorld);
          if (v.y < totalHeight * 0.46 || Math.abs(v.x) > totalHeight * 0.22) {
            indices.push(i);
          }
        }
      }
      if (indices.length > 0) {
        groundContactSamples.push({ mesh: obj, indices });
      }
    });
  })();

  function measureLowestVisibleContactY() {
    let minY = Infinity;
    const soleY = measureLowestFootWorldY();
    if (Number.isFinite(soleY) && soleY < minY) minY = soleY;
    for (let s = 0; s < groundContactSamples.length; s++) {
      const { mesh, indices } = groundContactSamples[s];
      if (!mesh || !mesh.visible) continue;
      const useGetVert = mesh.isSkinnedMesh && typeof mesh.getVertexPosition === 'function';
      const posAttr = mesh.geometry.attributes.position;
      if (mesh.isSkinnedMesh) mesh.skeleton?.update();
      for (let i = 0; i < indices.length; i++) {
        const idx = indices[i];
        if (useGetVert) mesh.getVertexPosition(idx, _tmpV);
        else _tmpV.fromBufferAttribute(posAttr, idx);
        _tmpV.applyMatrix4(mesh.matrixWorld);
        if (Number.isFinite(_tmpV.y) && _tmpV.y < minY) minY = _tmpV.y;
      }
    }
    return minY;
  }

  // Exact per-GLB vertex contour metrics measured in rest pose at true waist (Spine01), bust, and lower front (pelvis)
  const trueSurfaceMetrics = (() => {
    modelRoot.updateMatrixWorld(true);
    const sp1Pos = bones.spine01 ? getAlignedBoneWorldPos(bones.spine01, new THREE.Vector3()) : new THREE.Vector3(0, totalHeight * 0.62, 0);
    const hipsPos = bones.hips ? getAlignedBoneWorldPos(bones.hips, new THREE.Vector3()) : new THREE.Vector3(0, totalHeight * 0.54, 0);
    const bustY = restLandmarks?.bustCenterY || (totalHeight * 0.74);
    const pelvisY = hipsPos.y - 0.08 * (totalHeight / 1.65);

    let waistMaxX = 0, waistMinX = 0, bustMaxZ = -Infinity, pelvisMaxZ = -Infinity;
    const v = new THREE.Vector3();
    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !obj.visible || !obj.geometry?.attributes?.position) return;
      const nm = obj.name || '';
      if (!/body|top|shirt|corset|suit|bra|swim|skirt|bot/i.test(nm)) return;
      const isTorsoMesh = /body|top|shirt|corset|suit|bra|swim/i.test(nm);
      const useGetVert = obj.isSkinnedMesh && typeof obj.getVertexPosition === 'function';
      if (obj.isSkinnedMesh) obj.skeleton?.update();
      const pos = obj.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        if (useGetVert) obj.getVertexPosition(i, v);
        else v.fromBufferAttribute(pos, i);
        v.applyMatrix4(obj.matrixWorld);
        if (isTorsoMesh && Math.abs(v.y - sp1Pos.y) <= 0.032 && Math.abs(v.x) < 0.21) {
          if (v.x > waistMaxX) waistMaxX = v.x;
          if (v.x < waistMinX) waistMinX = v.x;
        }
        if (isTorsoMesh && Math.abs(v.y - bustY) <= 0.042 && Math.abs(v.x) < 0.14 && v.z > bustMaxZ) {
          bustMaxZ = v.z;
        }
        if (Math.abs(v.y - pelvisY) <= 0.045 && Math.abs(v.x) < 0.13 && v.z > pelvisMaxZ) {
          pelvisMaxZ = v.z;
        }
      }
    });
    const measuredWaistHalfW = (waistMaxX > 0.06 && waistMinX < -0.06)
      ? (waistMaxX - waistMinX) * 0.5
      : (restLandmarks?.waistHalfW || totalHeight * 0.078);
    return {
      waistHalfW: clamp(measuredWaistHalfW, 0.095, 0.165),
      bustFrontZ: Number.isFinite(bustMaxZ) ? bustMaxZ : (restLandmarks?.bustMaxZ || totalHeight * 0.075),
      pelvisFrontZ: Number.isFinite(pelvisMaxZ) ? pelvisMaxZ : ((restLandmarks?.hipCenterZ || 0) + (restLandmarks?.hipHalfD || totalHeight * 0.065)),
      sp1RestY: sp1Pos.y,
      bustY,
      pelvisY
    };
  })();

  // Discover per-GLB HS2 Legsk skirt bone chains (cf_J_Legsk_01..07) + skirt material kneeling radial clearance uniform
  // for Kneeling Buttocks Coverage (Normal pleated skirt) & Zero-Tear Back Skirt Wrap (Masked tight skirt).
  const skirtRigState = (() => {
    const specs = [
      { key: 'backR',  prefix: 'cf_J_Legsk_03_', role: 'back',  sideSign: -1 },
      { key: 'backL',  prefix: 'cf_J_Legsk_05_', role: 'back',  sideSign:  1 },
      { key: 'sideR',  prefix: 'cf_J_Legsk_02_', role: 'side',  sideSign: -1 },
      { key: 'sideL',  prefix: 'cf_J_Legsk_06_', role: 'side',  sideSign:  1 },
      { key: 'frontR', prefix: 'cf_J_Legsk_01_', role: 'front', sideSign: -1 },
      { key: 'frontL', prefix: 'cf_J_Legsk_07_', role: 'front', sideSign:  1 }
    ];
    const chains = [];
    for (const sp of specs) {
      const nodes = [];
      for (let i = 0; i <= 5; i++) {
        const idxStr = i < 10 ? `0${i}` : `${i}`;
        const b = rawBoneMap.get(`${sp.prefix}${idxStr}`);
        if (!b) continue;
        b.getWorldQuaternion(_tmpQuat);
        const invQ = _tmpQuat.clone().invert();
        nodes.push({
          bone: b,
          idx: i,
          restScale: b.scale.clone(),
          right: new THREE.Vector3(1, 0, 0).applyQuaternion(invQ).normalize(),
          up: new THREE.Vector3(0, 1, 0).applyQuaternion(invQ).normalize(),
          fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(invQ).normalize()
        });
      }
      if (nodes.length > 0) {
        chains.push({ ...sp, bones: nodes });
      }
    }

    let isPleatedSkirt = false;
    let isTightSkirt = false;
    const skirtMeshes = [];
    modelRoot.traverse((obj) => {
      if (!obj.isMesh || !/skirt/i.test(obj.name || '')) return;
      const objIsPleated = /skirt01|skirt06|pleat/i.test(obj.name || '');
      const objIsTight = /tsk3/i.test(obj.name || '');
      if (objIsPleated) isPleatedSkirt = true;
      if (objIsTight) isTightSkirt = true;

      let cx = 0;
      let cz = 0;
      if (obj.geometry) {
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        if (obj.geometry.boundingBox) {
          cx = (obj.geometry.boundingBox.min.x + obj.geometry.boundingBox.max.x) * 0.5;
          cz = (obj.geometry.boundingBox.min.z + obj.geometry.boundingBox.max.z) * 0.5;
        }
      }
      skirtMeshes.push({ mesh: obj, cx, cz, isTight: objIsTight });
    });

    const pushUniforms = [];
    const ensureSkirtMaterialsHooked = () => {
      for (let mIdx = 0; mIdx < skirtMeshes.length; mIdx++) {
        const entry = skirtMeshes[mIdx];
        const mats = Array.isArray(entry.mesh.material) ? entry.mesh.material : [entry.mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (!mat.userData) mat.userData = {};
          if (mat.userData.__kneelSkirtPushHooked) continue;
          mat.userData.__kneelSkirtPushHooked = true;
          const uPush = { value: 0.0 };
          const uCenter = { value: new THREE.Vector2(entry.cx, entry.cz) };
          const uMode = { value: entry.isTight ? 1.0 : 0.0 };
          mat.userData.__kneelSkirtPushUniform = uPush;
          pushUniforms.push(uPush);
          const prevCompile = mat.onBeforeCompile;
          const prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : null;
          mat.customProgramCacheKey = () => `${prevKey ? prevKey() : ''}|kneelSkirtPushV3`;
          mat.onBeforeCompile = (shader, renderer) => {
            if (typeof prevCompile === 'function') prevCompile(shader, renderer);
            shader.uniforms.uKneelSkirtPush = uPush;
            shader.uniforms.uKneelSkirtCenter = uCenter;
            shader.uniforms.uKneelSkirtMode = uMode;
            if (!shader.vertexShader.includes('uniform float uKneelSkirtPush;')) {
              shader.vertexShader = `uniform float uKneelSkirtPush;\nuniform vec2 uKneelSkirtCenter;\nuniform float uKneelSkirtMode;\n${shader.vertexShader}`;
            }
            if (shader.vertexShader.includes('#include <begin_vertex>') && !shader.vertexShader.includes('/*kneelSkirtPushV3*/')) {
              shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `#include <begin_vertex>
                /*kneelSkirtPushV3*/
                if (uKneelSkirtPush > 1e-4) {
                  vec2 relXZ = transformed.xz - uKneelSkirtCenter;
                  float rLen = length(relXZ);
                  vec3 radialDir = rLen > 1e-5 ? vec3(relXZ.x / rLen, 0.0, relXZ.y / rLen) : vec3(0.0, 0.0, -1.0);
                  if (uKneelSkirtMode > 0.5) {
                    // Tight masked skirt: 360-degree radial shell clearance prevents side & center thigh/tights poke-through
                    vec3 pushDir = normalize(mix(radialDir, objectNormal, 0.45));
                    transformed += pushDir * uKneelSkirtPush;
                  } else {
                    // Pleated normal skirt: pleat-independent radial clearance over buttocks, stockings & hip seams
                    float rearMask = smoothstep(0.42, -0.25, radialDir.z);
                    float sideMask = smoothstep(0.15, 0.78, abs(radialDir.x)) * 0.88;
                    float pushMask = clamp(max(rearMask, sideMask), 0.0, 1.0);
                    vec3 pushDir = normalize(radialDir + vec3(0.0, 0.14, -0.26));
                    transformed += pushDir * (uKneelSkirtPush * pushMask);
                  }
                }`
              );
            }
          };
          mat.needsUpdate = true;
        }
      }
    };

    return { chains, isPleatedSkirt, isTightSkirt, skirtMeshes, pushUniforms, ensureSkirtMaterialsHooked };
  })();

  // Discover scalp/hair root anchor bones + long ponytail / back-hair bone chains (e.g. hair_ponytail_01..08, hair_left_01..10, hair_right_01..10)
  // for World-Space Gravity Ponytail Drape, Scalp Root Lock & Torso/Floor Collision Clamp!
  const hairRootBones = ['c_J_hairB_top', 'N_hair_Root', 'c_N_J_hairback_01', 'ct_hairB']
    .map((n) => rawBoneMap.get(n))
    .filter(Boolean);

  const ponytailChains = (() => {
    const prefixes = [
      { key: 'hair_ponytail_', alt: 'hair ponytail ', sideHint: 0 },
      { key: 'hair_left_',     alt: 'hair left ',     sideHint: 1 },
      { key: 'hair_right_',    alt: 'hair right ',    sideHint: -1 }
    ];
    const chains = [];
    const pA = new THREE.Vector3();
    const pB = new THREE.Vector3();
    for (const pref of prefixes) {
      const chain = [];
      for (let i = 1; i <= 12; i++) {
        const idxStr = i < 10 ? `0${i}` : `${i}`;
        const b = rawBoneMap.get(`${pref.key}${idxStr}`) || rawBoneMap.get(`${pref.alt}${idxStr}`);
        if (!b) break;
        b.getWorldQuaternion(_tmpQuat);
        const invQ = _tmpQuat.clone().invert();
        chain.push({
          bone: b,
          name: `${pref.key}${idxStr}`,
          restDirLocal: new THREE.Vector3(0, 1, 0),
          segLen: 0.04,
          right: new THREE.Vector3(1, 0, 0).applyQuaternion(invQ).normalize(),
          up: new THREE.Vector3(0, 1, 0).applyQuaternion(invQ).normalize(),
          fwd: new THREE.Vector3(0, 0, 1).applyQuaternion(invQ).normalize()
        });
      }
      // Compute true local bone axis and world segment length from rest pose child offsets
      for (let i = 0; i < chain.length; i++) {
        const cur = chain[i];
        if (i + 1 < chain.length) {
          const next = chain[i + 1];
          const childPos = next.bone.position;
          if (childPos.lengthSq() > 1e-8) {
            cur.restDirLocal.copy(childPos).normalize();
          }
          cur.bone.getWorldPosition(pA);
          next.bone.getWorldPosition(pB);
          cur.segLen = clamp(pA.distanceTo(pB), 0.015, 0.14);
        } else if (i > 0) {
          cur.restDirLocal.copy(chain[i - 1].restDirLocal);
          cur.segLen = chain[i - 1].segLen;
        }
      }
      if (chain.length > 0) {
        chains.push({ prefix: pref.key, sideHint: pref.sideHint, bones: chain });
      }
    }
    return chains;
  })();

  // Exact rest leg segment lengths (measured from aligned mesh-synced sockets) for Zero-Float Grounded Step IK
  function measureRestLegLengths(sideTag) {
    const up = bones[`upperLeg${sideTag}`];
    const low = bones[`lowerLeg${sideTag}`];
    const ft = bones[`foot${sideTag}`];
    if (!up || !low || !ft) return { L1: totalHeight * 0.242, L2: totalHeight * 0.258 };
    const pHip = getAlignedBoneWorldPos(up, new THREE.Vector3());
    const pKnee = getAlignedBoneWorldPos(low, new THREE.Vector3());
    const pFoot = getAlignedBoneWorldPos(ft, new THREE.Vector3());
    return {
      L1: clamp(pHip.distanceTo(pKnee), 0.24, 0.56),
      L2: clamp(pKnee.distanceTo(pFoot), 0.24, 0.58)
    };
  }
  const restLegLenL = measureRestLegLengths('L');
  const restLegLenR = measureRestLegLengths('R');

  // Scan real HS2 scale bones isolated to this GLB for progressive body growth on kead_before:
  // - Nested breast chain (Mune00_s -> Mune01_s -> Mune02_s) calibrated so cumulative scale = ~1.48x (no overshoot)
  // - Leaf hip/glute/thigh scale bones (Siri_s, Kosi02_s, LegUpDam_s, LegUp01_s, LegUp02_s) scaled on X/Z only (waist stays slim!)
  const pickExistingBones = (primaryNames, fallbackNames = []) => {
    const prim = primaryNames.map((n) => rawBoneMap.get(n)).filter(Boolean);
    if (prim.length > 0) return prim;
    return fallbackNames.map((n) => rawBoneMap.get(n)).filter(Boolean);
  };
  const morphScaleGroups = {
    bust00: pickExistingBones(['cf_J_Mune00_s_L', 'cf_J_Mune00_s_R'], ['cf_J_Mune00_L_00', 'cf_J_Mune00_R_00']),
    bust01: pickExistingBones(['cf_J_Mune01_s_L', 'cf_J_Mune01_s_R'], ['cf_J_Mune01_L_00', 'cf_J_Mune01_R_00']),
    bust02: pickExistingBones(['cf_J_Mune02_s_L', 'cf_J_Mune02_s_R'], ['cf_J_Mune02_L_00', 'cf_J_Mune02_R_00']),
    glutes: pickExistingBones(['cf_J_Siri_s_L', 'cf_J_Siri_s_R']),
    hips: pickExistingBones(['cf_J_Kosi02_s']),
    hipBridge: pickExistingBones(['cf_J_LegUpDam_s_L', 'cf_J_LegUpDam_s_R']),
    thighUpper: pickExistingBones(['cf_J_LegUp01_s_L', 'cf_J_LegUp01_s_R']),
    thighMid: pickExistingBones(['cf_J_LegUp02_s_L', 'cf_J_LegUp02_s_R'])
  };

  // Scratch math objects for zero-GC per-frame 2-Bone Arm IK & live mask pose synchronization
  const _ikShoulderW = new THREE.Vector3();
  const _ikWristTgt = new THREE.Vector3();
  const _ikDir = new THREE.Vector3();
  const _ikPoleRel = new THREE.Vector3();
  const _ikBendDir = new THREE.Vector3();
  const _ikElbowW = new THREE.Vector3();
  const _ikU1 = new THREE.Vector3();
  const _ikV1 = new THREE.Vector3();
  const _ikB1 = new THREE.Vector3();
  const _ikC1 = new THREE.Vector3();
  const _ikU0 = new THREE.Vector3();
  const _ikB0 = new THREE.Vector3();
  const _ikC0 = new THREE.Vector3();
  const _ikM0 = new THREE.Matrix4();
  const _ikM1 = new THREE.Matrix4();
  const _ikMDelta = new THREE.Matrix4();
  const _ikQDelta = new THREE.Quaternion();
  const _ikQParent = new THREE.Quaternion();
  const _ikQTarget = new THREE.Quaternion();
  const _ikQFkUp = new THREE.Quaternion();
  const _ikQFkLow = new THREE.Quaternion();
  const _ikQFkLow02 = new THREE.Quaternion();
  const _ikQFkWst = new THREE.Quaternion();
  const _ikQFkHand = new THREE.Quaternion();
  const _ikQHandRel = new THREE.Quaternion();
  const _ikQTwist = new THREE.Quaternion();
  const _ikQSwing = new THREE.Quaternion();
  const _ikHandF = new THREE.Vector3();
  const _ikHandN = new THREE.Vector3();
  const _ikHandT = new THREE.Vector3();
  const _ikHandF0 = new THREE.Vector3();
  const _ikHandN0 = new THREE.Vector3();
  const _ikHandT0 = new THREE.Vector3();

  // Live mask prop pose solved in the SAME pass as 2-Bone Arm IK (0.000mm lag between palms & mask!)
  const lastSolvedMaskPose = {
    valid: false,
    position: new THREE.Vector3(),
    quaternion: new THREE.Quaternion()
  };
  // Live dual-flap peel hand/fingertip sockets solved in the SAME pass as 2-Bone Arm IK
  const lastSolvedPeelHands = {
    valid: false,
    palmL: new THREE.Vector3(),
    palmR: new THREE.Vector3(),
    tipL: new THREE.Vector3(),
    tipR: new THREE.Vector3(),
    headPos: new THREE.Vector3(),
    headQuat: new THREE.Quaternion(),
    headRx: 0.082,
    headRy: 0.104,
    headRz: 0.090
  };
  const _ikSurfPt = new THREE.Vector3();
  const _ikSurfN = new THREE.Vector3();
  const _ikSurfTan = new THREE.Vector3();
  const _ikProbePt = new THREE.Vector3();
  const _ikRelHead = new THREE.Vector3();
  const _ikPryQuat = new THREE.Quaternion();
  const _ikHandPosTmp = new THREE.Vector3();
  const _ikHandQuatTmp = new THREE.Quaternion();
  const _ikHandFingTmp = new THREE.Vector3();
  const _ikHeadPos = new THREE.Vector3();
  const _ikHeadQuat = new THREE.Quaternion();
  const _ikHeadLeft = new THREE.Vector3();
  const _ikHeadUp = new THREE.Vector3();
  const _ikHeadFwd = new THREE.Vector3();
  const _ikCharLeft = new THREE.Vector3();
  const _ikCharUp = new THREE.Vector3();
  const _ikCharFwd = new THREE.Vector3();
  const _ikCharQuat = new THREE.Quaternion();
  const _ikMaskPos = new THREE.Vector3();
  const _ikMaskQuat = new THREE.Quaternion();
  const _ikMaskLeft = new THREE.Vector3();
  const _ikMaskUp = new THREE.Vector3();
  const _ikMaskFwd = new THREE.Vector3();
  const _ikTiltEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const _ikTiltQuat = new THREE.Quaternion();
  const _ikPalmL = new THREE.Vector3();
  const _ikPalmR = new THREE.Vector3();
  const _ikNormL = new THREE.Vector3();
  const _ikNormR = new THREE.Vector3();
  const _ikFingL = new THREE.Vector3();
  const _ikFingR = new THREE.Vector3();
  const _ikPoleL = new THREE.Vector3();
  const _ikPoleR = new THREE.Vector3();
  const _ikActualPalm = new THREE.Vector3();
  const _ikPalmErr = new THREE.Vector3();
  const _ikQUpRel = new THREE.Quaternion();
  const _ikQUpTwist = new THREE.Quaternion();
  const _ikEstDir = new THREE.Vector3();

  // Persistent one-way exponential damping state for transform 2-Bone Arm IK (eliminates jitter & cross-frame bounce)
  const ikDampState = {
    active: false,
    palmL: new THREE.Vector3(),
    palmR: new THREE.Vector3(),
    normL: new THREE.Vector3(),
    normR: new THREE.Vector3(),
    fingL: new THREE.Vector3(),
    fingR: new THREE.Vector3(),
    poleL: new THREE.Vector3(),
    poleR: new THREE.Vector3(),
    initL: false,
    initR: false,
    qUpL: new THREE.Quaternion(),
    qLowL: new THREE.Quaternion(),
    qHandL: new THREE.Quaternion(),
    qUpR: new THREE.Quaternion(),
    qLowR: new THREE.Quaternion(),
    qHandR: new THREE.Quaternion()
  };

  function resetIkDampState() {
    ikDampState.active = false;
    ikDampState.initL = false;
    ikDampState.initR = false;
  }

  function softClampTendon(val, limitRad) {
    if (limitRad <= 1e-6) return 0;
    return limitRad * Math.tanh(val / limitRad);
  }

  /**
   * One-Way Deterministic Single-Pass 2-Bone Arm IK (cf_J_ArmUp00 -> cf_J_ArmLow01 -> cf_J_Hand):
   * Pipeline: Target Smooth Damping -> Exact Per-Side wristToPalmOffset -> Analytical 2-Bone IK ->
   *           Anatomical Tendon Soft-Clamps (Elbow 0-146 deg, Wrist ±55/±45 deg + 50% ArmLow02 coupling,
   *           Clavicle 22.5% auto-lift >55 deg + ArmUp01-03 twist) -> One-Way Quaternion Filter (ZERO jitter!).
   */
  function solveTwoBoneArmIK(
    side,
    shoulderBone,
    upperArmBone,
    armUpRoll1Bone,
    armUpRoll2Bone,
    armUpRoll3Bone,
    lowerArmBone,
    armLow02Bone,
    wristRollBone,
    handBone,
    calib,
    palmTargetWorld,
    palmInwardWorld,
    fingerDirWorld,
    poleHintWorld,
    ikWeight,
    fkElbowRad,
    dt = 1 / 60,
    stateless = false,
    ikOpts = null
  ) {
    if (!upperArmBone || !lowerArmBone || !calib || ikWeight <= 1e-4) return fkElbowRad;
    const w = clamp(ikWeight, 0, 1);
    const restLowQ = restQuaternions.get(lowerArmBone);
    const restUpQ = restQuaternions.get(upperArmBone);
    if (!restLowQ || !restUpQ) return fkElbowRad;
    const lockShoulder = Boolean(ikOpts?.lockShoulder);
    const enforceReachCone = Boolean(ikOpts?.enforceReachCone);

    // Save FK pose so smooth blending (0 -> 1 -> 0) never snaps
    _ikQFkUp.copy(upperArmBone.quaternion);
    _ikQFkLow.copy(lowerArmBone.quaternion);
    if (armLow02Bone) _ikQFkLow02.copy(armLow02Bone.quaternion);
    if (wristRollBone) _ikQFkWst.copy(wristRollBone.quaternion);
    if (handBone) _ikQFkHand.copy(handBone.quaternion);

    const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    const L1 = calib.ikUpperArmLen * armScale;
    const L2 = calib.ikForearmLen * armScale;

    // 1. Exact Per-Side Palm-Center -> Wrist Target Offset (measured from real GLB rest finger bones for L & R)
    _ikHandF.copy(fingerDirWorld).normalize();
    _ikHandN.copy(palmInwardWorld).addScaledVector(_ikHandF, -palmInwardWorld.dot(_ikHandF));
    if (_ikHandN.lengthSq() < 1e-6) _ikHandN.set(side === 'L' ? -1 : 1, 0, 0);
    _ikHandN.normalize();
    _ikHandT.crossVectors(_ikHandF, _ikHandN).normalize();
    _ikHandN.crossVectors(_ikHandT, _ikHandF).normalize();

    const offF = (calib.wristToPalmF ?? 0.056) * armScale;
    const offN = (calib.wristToPalmN ?? 0.010) * armScale;
    const offT = (calib.wristToPalmT ?? 0.0) * armScale;

    _ikWristTgt.copy(palmTargetWorld)
      .addScaledVector(_ikHandF, -offF)
      .addScaledVector(_ikHandN, -offN)
      .addScaledVector(_ikHandT, -offT);

    // 2. Clavicle / Shoulder Handling (cf_J_Shoulder_L/R):
    // When lockShoulder is true (transform Put-On/Take-Off), keep cf_J_Shoulder_L/R strictly locked at restQuaternion
    // so shoulders NEVER collapse or pinch during behind-ear/nape reaches.
    if (shoulderBone) {
      const restShQ = restQuaternions.get(shoulderBone);
      if (restShQ) {
        if (lockShoulder) {
          shoulderBone.quaternion.copy(restShQ);
          if (calib.hasShoulderPivotOffset) {
            applyBonePivotCompensation(shoulderBone, calib.shoulderPivotOffsetLocal);
          }
        } else if (calib.localShoulderDropAxis) {
          if (upperArmBone.parent) {
            upperArmBone.parent.updateWorldMatrix(true, false);
            _ikShoulderW.copy(calib.shoulderSocketInParent).applyMatrix4(upperArmBone.parent.matrixWorld);
          } else {
            upperArmBone.getWorldPosition(_ikShoulderW);
          }
          _ikEstDir.subVectors(_ikWristTgt, _ikShoulderW);
          if (_ikEstDir.lengthSq() > 1e-6) _ikEstDir.normalize();
          else _ikEstDir.set(0, 0, 1);
          const armElevRad = Math.acos(clamp(-_ikEstDir.y, -1, 1));
          const elevExcess = Math.max(0, armElevRad - THREE.MathUtils.degToRad(55.0));
          const autoClavLift = clamp(elevExcess * 0.225, 0, MAX_SHOULDER_LIFT_RAD);
          const baseShare = calib.shoulderShareRad || 0;
          const shLiftRad = clamp(((stateless ? 0 : THREE.MathUtils.degToRad(4.0)) + autoClavLift) * w, 0, MAX_SHOULDER_LIFT_RAD);
          const netShDrop = clamp(baseShare - shLiftRad, -MAX_SHOULDER_LIFT_RAD, baseShare);
          const netShFwd = stateless ? 0 : clamp(THREE.MathUtils.degToRad(10.0) * w, THREE.MathUtils.degToRad(-4.0), THREE.MathUtils.degToRad(10.0));
          _tmpQuat.setFromAxisAngle(calib.localShoulderDropAxis, netShDrop);
          if (calib.localShoulderFwdAxis && Math.abs(netShFwd) > 1e-5) {
            _tmpQuatB.setFromAxisAngle(calib.localShoulderFwdAxis, netShFwd);
            _tmpQuat.premultiply(_tmpQuatB);
          }
          _ikQTarget.copy(restShQ).multiply(_tmpQuat);
          shoulderBone.quaternion.slerp(_ikQTarget, w);
          if (calib.hasShoulderPivotOffset) {
            applyBonePivotCompensation(shoulderBone, calib.shoulderPivotOffsetLocal);
          }
        }
      }
    }

    if (upperArmBone.parent) {
      upperArmBone.parent.updateWorldMatrix(true, false);
      _ikShoulderW.copy(calib.shoulderSocketInParent).applyMatrix4(upperArmBone.parent.matrixWorld);
      upperArmBone.parent.getWorldQuaternion(_ikQParent);
    } else {
      upperArmBone.getWorldPosition(_ikShoulderW);
      _ikQParent.identity();
    }

    // 3. Single-Pass Analytical Law-of-Cosines 2-Bone IK with strict 140-deg Anatomical Elbow Cap
    const minElbowRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[0]);
    const maxElbowRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[1]);
    const minDistByFlex = Math.sqrt(Math.max(1e-5, L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - maxElbowRad)));
    const minDist = Math.max(Math.abs(L1 - L2) + 0.018 * armScale, minDistByFlex);
    const maxDist = (L1 + L2) * 0.988;

    _ikDir.subVectors(_ikWristTgt, _ikShoulderW);
    const rawDist = _ikDir.length();
    const d = clamp(rawDist, minDist, maxDist);
    if (rawDist > 1e-5) _ikDir.divideScalar(rawDist);
    else _ikDir.set(0, 0, 1);

    _ikPoleRel.subVectors(poleHintWorld, _ikShoulderW);
    _ikBendDir.copy(_ikPoleRel).addScaledVector(_ikDir, -_ikPoleRel.dot(_ikDir));
    if (_ikBendDir.lengthSq() < 1e-6) {
      _ikBendDir.set(side === 'L' ? 0.5 : -0.5, -0.7, 0.5);
      _ikBendDir.addScaledVector(_ikDir, -_ikBendDir.dot(_ikDir));
    }
    _ikBendDir.normalize();

    const cosA = clamp((L1 * L1 + d * d - L2 * L2) / Math.max(1e-6, 2 * L1 * d), -1, 1);
    const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    _ikElbowW.copy(_ikShoulderW)
      .addScaledVector(_ikDir, L1 * cosA)
      .addScaledVector(_ikBendDir, L1 * sinA);

    const cosC = clamp((L1 * L1 + L2 * L2 - d * d) / Math.max(1e-6, 2 * L1 * L2), -1, 1);
    const rawElbowRad = Math.PI - Math.acos(cosC);
    // Smooth soft-tendon cushion approaching 140 deg above 124 deg (strict 1-axis hinge, never < 0 deg)
    const elbowSoftStart = THREE.MathUtils.degToRad(124.0);
    const ikElbowRad = rawElbowRad > elbowSoftStart
      ? clamp(elbowSoftStart + softClampTendon(rawElbowRad - elbowSoftStart, maxElbowRad - elbowSoftStart), minElbowRad, maxElbowRad)
      : clamp(rawElbowRad, minElbowRad, maxElbowRad);

    // 4. Solve exact upper-arm quaternion aligning upper-arm axis + strict 1-axis elbow hinge plane
    _ikU1.subVectors(_ikElbowW, _ikShoulderW).normalize();
    let finalElbowRad = ikElbowRad;
    if (enforceReachCone) {
      clampArmDirInChestLocal(_ikU1, side === 'L' ? 1 : -1, _ikCharLeft, _ikCharUp, _ikCharFwd);
      _ikElbowW.copy(_ikShoulderW).addScaledVector(_ikU1, L1);
      _ikV1.subVectors(_ikWristTgt, _ikElbowW);
      if (_ikV1.lengthSq() > 1e-6) {
        _ikV1.normalize();
        const rawClampElbow = Math.acos(clamp(_ikU1.dot(_ikV1), -1, 1));
        finalElbowRad = clamp(rawClampElbow, minElbowRad, maxElbowRad);
      } else {
        _ikV1.copy(_ikShoulderW).addScaledVector(_ikDir, d).sub(_ikElbowW).normalize();
      }
    } else {
      _ikV1.copy(_ikShoulderW).addScaledVector(_ikDir, d).sub(_ikElbowW).normalize();
    }
    _ikB1.crossVectors(_ikU1, _ikV1);
    if (_ikB1.lengthSq() < 1e-6) _ikB1.crossVectors(_ikBendDir, _ikU1);
    _ikB1.normalize();
    _ikC1.crossVectors(_ikU1, _ikB1).normalize();

    _ikU0.copy(calib.worldUpperArmDir).normalize();
    _ikB0.copy(calib.worldElbowBendAxis).normalize();
    _ikC0.crossVectors(_ikU0, _ikB0).normalize();
    _ikB0.crossVectors(_ikC0, _ikU0).normalize();

    _ikM0.makeBasis(_ikU0, _ikB0, _ikC0);
    _ikM1.makeBasis(_ikU1, _ikB1, _ikC1);
    _ikM0.transpose();
    _ikMDelta.multiplyMatrices(_ikM1, _ikM0);
    _ikQDelta.setFromRotationMatrix(_ikMDelta);

    // Local upper-arm target quaternion: inv(Q_parent_world) * Q_delta * Q_rest_world
    _ikQTarget.copy(_ikQParent).invert().multiply(_ikQDelta).multiply(calib.upperArmRestWorldQuat);
    upperArmBone.quaternion.copy(_ikQFkUp).slerp(_ikQTarget, w);

    // 5. Strict 1-Axis Anatomical Elbow Hinge (cf_J_ArmLow01, 0 - 140 deg)
    _tmpQuat.setFromAxisAngle(calib.localElbowBendAxis, finalElbowRad);
    _ikQTarget.copy(restLowQ).multiply(_tmpQuat);
    lowerArmBone.quaternion.copy(_ikQFkLow).slerp(_ikQTarget, w);

    // One-way smooth quaternion filter on upperArm & lowerArm (eliminates any cross-frame micro-jitter!)
    const safeDt = clamp(dt || 1 / 60, 0.001, 0.05);
    const aBone = 1.0 - Math.exp(-20.0 * safeDt);
    const isL = side === 'L';
    const qUpMem = isL ? ikDampState.qUpL : ikDampState.qUpR;
    const qLowMem = isL ? ikDampState.qLowL : ikDampState.qLowR;
    const qHandMem = isL ? ikDampState.qHandL : ikDampState.qHandR;
    const memInit = isL ? ikDampState.initL : ikDampState.initR;

    if (!stateless) {
      if (memInit && w > 0.15) {
        qUpMem.slerp(upperArmBone.quaternion, aBone);
        qLowMem.slerp(lowerArmBone.quaternion, aBone);
        upperArmBone.quaternion.copy(qUpMem);
        lowerArmBone.quaternion.copy(qLowMem);
      } else {
        qUpMem.copy(upperArmBone.quaternion);
        qLowMem.copy(lowerArmBone.quaternion);
      }
    }

    if (calib.hasPivotOffset) {
      applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);
    }
    if (calib.hasElbowPivotOffset) {
      applyBonePivotCompensation(lowerArmBone, calib.elbowPivotOffsetLocal);
    }

    // 4b. Upper-Arm Twist Distribution (cf_J_ArmUp01_dam, ArmUp02_dam, ArmUp03_dam) to prevent deltoid lumping
    let upTwistRad = 0;
    if (calib.localArmAxis) {
      _ikQUpRel.copy(restUpQ).invert().multiply(upperArmBone.quaternion);
      if (_ikQUpRel.w < 0) _ikQUpRel.set(-_ikQUpRel.x, -_ikQUpRel.y, -_ikQUpRel.z, -_ikQUpRel.w);
      const uax = calib.localArmAxis;
      const uProj = _ikQUpRel.x * uax.x + _ikQUpRel.y * uax.y + _ikQUpRel.z * uax.z;
      _ikQUpTwist.set(uax.x * uProj, uax.y * uProj, uax.z * uProj, _ikQUpRel.w);
      if (_ikQUpTwist.lengthSq() > 1e-8) {
        _ikQUpTwist.normalize();
        const uSin = _ikQUpTwist.x * uax.x + _ikQUpTwist.y * uax.y + _ikQUpTwist.z * uax.z;
        upTwistRad = softClampTendon(2 * Math.atan2(uSin, _ikQUpTwist.w), THREE.MathUtils.degToRad(72.0));
      }
    }
    if (armUpRoll1Bone && restQuaternions.has(armUpRoll1Bone) && !calib.isArmUpRoll1AncestorOfLower) {
      const ax1 = calib.localArmUpRoll1Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax1, -upTwistRad * 0.60);
      _ikQTarget.copy(restQuaternions.get(armUpRoll1Bone)).multiply(_tmpQuat);
      armUpRoll1Bone.quaternion.slerp(_ikQTarget, w);
      if (calib.hasArmUpRoll1PivotOffset) applyBonePivotCompensation(armUpRoll1Bone, calib.armUpRoll1PivotOffsetLocal);
    }
    if (armUpRoll2Bone && restQuaternions.has(armUpRoll2Bone)) {
      const ax2 = calib.localArmUpRoll2Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax2, -upTwistRad * 0.35);
      _ikQTarget.copy(restQuaternions.get(armUpRoll2Bone)).multiply(_tmpQuat);
      armUpRoll2Bone.quaternion.slerp(_ikQTarget, w);
      if (calib.hasArmUpRoll2PivotOffset) applyBonePivotCompensation(armUpRoll2Bone, calib.armUpRoll2PivotOffsetLocal);
    }
    if (armUpRoll3Bone && restQuaternions.has(armUpRoll3Bone)) {
      const ax3 = calib.localArmUpRoll3Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax3, -upTwistRad * 0.15);
      _ikQTarget.copy(restQuaternions.get(armUpRoll3Bone)).multiply(_tmpQuat);
      armUpRoll3Bone.quaternion.slerp(_ikQTarget, w);
      if (calib.hasArmUpRoll3PivotOffset) applyBonePivotCompensation(armUpRoll3Bone, calib.armUpRoll3PivotOffsetLocal);
    }

    // 6. Dynamic Finger-Measured Inward Palm Orientation + Anatomical Wrist Tendon Soft-Clamps
    // (±55 deg pronation/supination, ±45 deg flex/swing, 50% twist coupled to cf_J_ArmLow02_dam, 100% finger lock!)
    upperArmBone.updateWorldMatrix(true, false);
    lowerArmBone.updateWorldMatrix(true, false);

    if (handBone && restQuaternions.has(handBone) && handBone.parent) {
      const restHandQ = restQuaternions.get(handBone);

      // Use real per-GLB finger-measured rest basis [restFingerDir, restPalmNormal, restSide] (NEVER hardcoded Euler!)
      _ikHandF0.copy(calib.restFingerDir || calib.worldForearmDir).normalize();
      _ikHandN0.copy(calib.restPalmNormal || _ikHandN0.set(0, -1, 0)).normalize();
      _ikHandN0.addScaledVector(_ikHandF0, -_ikHandN0.dot(_ikHandF0)).normalize();
      _ikHandT0.crossVectors(_ikHandF0, _ikHandN0).normalize();

      _ikM0.makeBasis(_ikHandF0, _ikHandN0, _ikHandT0);
      _ikM1.makeBasis(_ikHandF, _ikHandN, _ikHandT);
      _ikM0.transpose();
      _ikMDelta.multiplyMatrices(_ikM1, _ikM0);
      _ikQDelta.setFromRotationMatrix(_ikMDelta);

      // Compute desired hand orientation relative to lowerArmBone and canonicalize w >= 0 (prevents 180-deg flip!)
      lowerArmBone.getWorldQuaternion(_ikQParent);
      _ikQTarget.copy(_ikQParent).invert().multiply(_ikQDelta).multiply(calib.handRestWorldQuat);
      _ikQHandRel.copy(restHandQ).invert().multiply(_ikQTarget);
      if (_ikQHandRel.w < 0) {
        _ikQHandRel.set(-_ikQHandRel.x, -_ikQHandRel.y, -_ikQHandRel.z, -_ikQHandRel.w);
      }

      // Decompose axial forearm pronation/supination twist around localHandRollAxis -> Soft-clamp ±55 deg!
      let twistRad = 0;
      if (calib.localHandRollAxis) {
        const ax = calib.localHandRollAxis;
        const proj = _ikQHandRel.x * ax.x + _ikQHandRel.y * ax.y + _ikQHandRel.z * ax.z;
        _ikQTwist.set(ax.x * proj, ax.y * proj, ax.z * proj, _ikQHandRel.w);
        if (_ikQTwist.lengthSq() > 1e-8) {
          _ikQTwist.normalize();
          const sinHalf = _ikQTwist.x * ax.x + _ikQTwist.y * ax.y + _ikQTwist.z * ax.z;
          const rawTwist = 2 * Math.atan2(sinHalf, _ikQTwist.w);
          twistRad = softClampTendon(rawTwist, THREE.MathUtils.degToRad(55.0));
        }
      }

      // Distribute 50% of axial twist to mid-forearm (cf_J_ArmLow02_dam) & 76% to wrist cuff (cf_J_Hand_Wrist_dam)
      const hasSplit = !!(armLow02Bone && calib.localArmLow02RollAxis && restQuaternions.has(armLow02Bone));
      const hasWst = !!(wristRollBone && calib.localWristRollAxis && restQuaternions.has(wristRollBone));
      const midRoll = hasSplit ? twistRad * 0.50 : 0;
      const wstRoll = (hasWst && !calib.isWristRollAncestorOfHand) ? twistRad * 0.76 : 0;

      if (hasSplit) {
        _tmpQuat.setFromAxisAngle(calib.localArmLow02RollAxis, midRoll);
        _ikQTarget.copy(restQuaternions.get(armLow02Bone)).multiply(_tmpQuat);
        armLow02Bone.quaternion.copy(_ikQFkLow02).slerp(_ikQTarget, w);
        if (calib.hasArmLow02PivotOffset) applyBonePivotCompensation(armLow02Bone, calib.armLow02PivotOffsetLocal);
      }
      if (hasWst && !calib.isWristRollAncestorOfHand) {
        _tmpQuat.setFromAxisAngle(calib.localWristRollAxis, wstRoll);
        _ikQTarget.copy(restQuaternions.get(wristRollBone)).multiply(_tmpQuat);
        wristRollBone.quaternion.copy(_ikQFkWst).slerp(_ikQTarget, w);
        if (calib.hasWristRollPivotOffset) applyBonePivotCompensation(wristRollBone, calib.wristRollPivotOffsetLocal);
      }

      // Decompose wrist flexion/ulnar swing -> Soft-clamp ±45 deg!
      if (calib.localHandRollAxis) {
        const ax = calib.localHandRollAxis;
        const proj = _ikQHandRel.x * ax.x + _ikQHandRel.y * ax.y + _ikQHandRel.z * ax.z;
        _ikQTwist.set(ax.x * proj, ax.y * proj, ax.z * proj, _ikQHandRel.w);
        if (_ikQTwist.lengthSq() > 1e-8) _ikQTwist.normalize();
        else _ikQTwist.identity();
        _ikQSwing.copy(_ikQHandRel).multiply(_ikQTwist.clone().invert());
        if (_ikQSwing.w < 0) {
          _ikQSwing.set(-_ikQSwing.x, -_ikQSwing.y, -_ikQSwing.z, -_ikQSwing.w);
        }
        const rawSwing = 2 * Math.acos(clamp(_ikQSwing.w, 0, 1));
        const clampedSwing = softClampTendon(rawSwing, THREE.MathUtils.degToRad(45.0));
        if (rawSwing > 1e-4 && clampedSwing < rawSwing) {
          _ikQSwing.slerp(_tmpQuat.identity(), 1.0 - clampedSwing / rawSwing);
        }
        const remTwist = (hasSplit && calib.isArmLow02AncestorOfHand) ? (twistRad - midRoll) : twistRad;
        _tmpQuat.setFromAxisAngle(calib.localHandRollAxis, remTwist);
        _ikQTarget.copy(restHandQ).multiply(_ikQSwing).multiply(_tmpQuat);
      } else {
        _ikQTarget.copy(restHandQ);
      }

      handBone.quaternion.copy(_ikQFkHand).slerp(_ikQTarget, w);
      if (!stateless) {
        if (memInit && w > 0.15) {
          qHandMem.slerp(handBone.quaternion, aBone);
          handBone.quaternion.copy(qHandMem);
        } else {
          qHandMem.copy(handBone.quaternion);
        }
      }
      if (calib.hasHandPivotOffset) {
        applyBonePivotCompensation(handBone, calib.handPivotOffsetLocal);
      }
    }

    if (!stateless) {
      if (isL) ikDampState.initL = true;
      else ikDampState.initR = true;
    }

    return THREE.MathUtils.lerp(fkElbowRad, ikElbowRad, w);
  }

  // Scratch math objects for stateless Head+Hair Ellipsoid & Chest/Torso Multi-Point Hand Probe projection
  const _hcCenterW = new THREE.Vector3();
  const _hcQuatW = new THREE.Quaternion();
  const _hcQuatInv = new THREE.Quaternion();
  const _hcLocal = new THREE.Vector3();
  const _hcNormW = new THREE.Vector3();
  const _tcA = new THREE.Vector3();
  const _tcB = new THREE.Vector3();
  const _tcAB = new THREE.Vector3();
  const _tcAP = new THREE.Vector3();
  const _tcClosest = new THREE.Vector3();
  const _tcDiff = new THREE.Vector3();
  const _probePush = new THREE.Vector3();
  const _probeTotalPush = new THREE.Vector3();
  const _probePt = new THREE.Vector3();
  const _probeFingDir = new THREE.Vector3();
  const _probePalmDir = new THREE.Vector3();
  const _shLocalDir = new THREE.Vector3();
  const _shSwingQ = new THREE.Quaternion();
  const _shTwistQ = new THREE.Quaternion();
  const _shHandQ = new THREE.Quaternion();

  /**
   * 100% Stateless surface-normal push-out of a 3D point against the per-GLB Head+Hair Oriented Ellipsoid
   * and Chest/Torso Capsule/Bust colliders. Returns { hit, hitHead, pen, normal }.
   */
  function projectPointOutOfHeadAndTorso(worldPt, probeRadius, sideSign, outPush, outHeadNormal = null) {
    outPush.set(0, 0, 0);
    let maxPen = 0;
    let hitHead = false;
    if (outHeadNormal) outHeadNormal.set(0, 0, 0);

    // 1. Head+Hair Oriented Ellipsoid (bound to cf_J_Head)
    if (headHairCollider && headHairCollider.bone) {
      const hc = headHairCollider;
      _hcCenterW.copy(hc.centerLocal).applyMatrix4(hc.bone.matrixWorld);
      hc.bone.getWorldQuaternion(_hcQuatW);
      _hcQuatInv.copy(_hcQuatW).invert();
      _hcLocal.subVectors(worldPt, _hcCenterW).applyQuaternion(_hcQuatInv);

      const rx = hc.rxM + probeRadius;
      const ry = hc.ryM + probeRadius;
      const rz = hc.rzM + probeRadius;
      const nx = _hcLocal.x / rx;
      const ny = _hcLocal.y / ry;
      const nz = _hcLocal.z / rz;
      const eLen = Math.hypot(nx, ny, nz);

      if (eLen < 1.0) {
        hitHead = true;
        if (eLen > 1e-5) {
          // Exact outward point on ellipsoid surface + gradient normal
          const surfX = (nx / eLen) * rx;
          const surfY = (ny / eLen) * ry;
          const surfZ = (nz / eLen) * rz;
          _hcNormW.set(surfX - _hcLocal.x, surfY - _hcLocal.y, surfZ - _hcLocal.z);
          const pen = _hcNormW.length() + 0.002;
          _hcNormW.normalize().applyQuaternion(_hcQuatW);
          outPush.addScaledVector(_hcNormW, pen);
          if (outHeadNormal) outHeadNormal.copy(_hcNormW);
          if (pen > maxPen) maxPen = pen;
        } else {
          _hcNormW.set(sideSign * 0.85, 0.15, 0.5).normalize().applyQuaternion(_hcQuatW);
          const pen = rx + 0.004;
          outPush.addScaledVector(_hcNormW, pen);
          if (outHeadNormal) outHeadNormal.copy(_hcNormW);
          if (pen > maxPen) maxPen = pen;
        }
      }
    }

    // 2. Chest/Bust & Torso Capsule Colliders (bound to cf_J_Spine02/03)
    for (let i = 0; i < torsoIkColliders.length; i++) {
      const c = torsoIkColliders[i];
      _tcA.copy(c.localA).applyMatrix4(c.bone.matrixWorld);
      if (c.type === 'sphere') {
        _tcClosest.copy(_tcA);
      } else {
        _tcB.copy(c.localB).applyMatrix4(c.bone.matrixWorld);
        _tcAB.subVectors(_tcB, _tcA);
        const lenSq = _tcAB.lengthSq();
        if (lenSq > 1e-8) {
          _tcAP.subVectors(worldPt, _tcA);
          const t = clamp(_tcAP.dot(_tcAB) / lenSq, 0, 1);
          _tcClosest.copy(_tcA).addScaledVector(_tcAB, t);
        } else {
          _tcClosest.copy(_tcA);
        }
      }
      _tcDiff.subVectors(worldPt, _tcClosest);
      const distSq = _tcDiff.lengthSq();
      const minD = c.radius + probeRadius;
      if (distSq < minD * minD) {
        const dist = Math.sqrt(distSq);
        const pen = (minD - dist) + 0.0015;
        if (dist > 1e-5) {
          _tcDiff.divideScalar(dist);
        } else {
          _tcDiff.set(sideSign * 0.7, 0.05, 0.7).normalize();
        }
        const along = outPush.dot(_tcDiff);
        if (pen > along) {
          outPush.addScaledVector(_tcDiff, pen - along);
        }
        if (pen > maxPen) maxPen = pen;
      }
    }

    return { hit: maxPen > 1e-5, hitHead, pen: maxPen };
  }

  // Scratch vectors for continuous Segment-to-Ellipsoid & Segment-to-Capsule collision (zero per-frame GC)
  const _segA = new THREE.Vector3();
  const _segB = new THREE.Vector3();
  const _segUa = new THREE.Vector3();
  const _segUb = new THREE.Vector3();
  const _segUd = new THREE.Vector3();
  const _segUc = new THREE.Vector3();
  const _segPush = new THREE.Vector3();
  const _segBestPush = new THREE.Vector3();
  const _segUpStart = new THREE.Vector3();
  const _segHandTip = new THREE.Vector3();
  const _segSample = new THREE.Vector3();
  const _fkDir0 = new THREE.Vector3();
  const _fkDir1 = new THREE.Vector3();
  const _fkQSwing = new THREE.Quaternion();
  const _fkQWorld = new THREE.Quaternion();
  const _fkQParent = new THREE.Quaternion();

  /**
   * Exact continuous Segment-to-Ellipsoid (Head+Hair) & Segment-to-Capsule (Neck/Chest/Torso) query.
   * In normalized ellipsoid space, Head+Hair is a unit sphere -> analytic closest point on segment!
   * Returns { hit, hitHead, clearance (meters, >=0 is clear), pen }.
   */
  function evaluateSegmentVsHeadAndTorso(segA, segB, segRadius, sideSign, headNeckOnly, outPush) {
    outPush.set(0, 0, 0);
    let minClearance = Infinity;
    let maxPen = 0;
    let hitHead = false;

    // 1. Exact Continuous Segment vs Head+Hair Oriented Ellipsoid (normalized unit-sphere space)
    if (headHairCollider && headHairCollider.bone) {
      const hc = headHairCollider;
      _hcCenterW.copy(hc.centerLocal).applyMatrix4(hc.bone.matrixWorld);
      hc.bone.getWorldQuaternion(_hcQuatW);
      _hcQuatInv.copy(_hcQuatW).invert();

      const rx = hc.rxM + segRadius;
      const ry = hc.ryM + segRadius;
      const rz = hc.rzM + segRadius;

      _segUa.subVectors(segA, _hcCenterW).applyQuaternion(_hcQuatInv);
      _segUb.subVectors(segB, _hcCenterW).applyQuaternion(_hcQuatInv);
      _segUa.set(_segUa.x / rx, _segUa.y / ry, _segUa.z / rz);
      _segUb.set(_segUb.x / rx, _segUb.y / ry, _segUb.z / rz);

      _segUd.subVectors(_segUb, _segUa);
      const udLenSq = _segUd.lengthSq();
      const tStar = udLenSq > 1e-10 ? clamp(-_segUa.dot(_segUd) / udLenSq, 0, 1) : 0;
      _segUc.copy(_segUa).addScaledVector(_segUd, tStar);

      const eLen = _segUc.length();
      // Approximate signed metric clearance (negative = penetration in meters)
      const avgR = (rx + ry + rz) / 3.0;
      if (eLen < 1.0) {
        hitHead = true;
        if (eLen > 1e-4) {
          const sx = (_segUc.x / eLen) * rx;
          const sy = (_segUc.y / eLen) * ry;
          const sz = (_segUc.z / eLen) * rz;
          const cx = _segUc.x * rx;
          const cy = _segUc.y * ry;
          const cz = _segUc.z * rz;
          _hcNormW.set(sx - cx, sy - cy, sz - cz);
          const pen = _hcNormW.length() + 0.0025;
          // If segment cuts deep through forehead/crown, prefer forward/upward/outward escape (never behind head!)
          if (_segUc.z < -0.15 && _segUc.y > -0.2) {
            _hcNormW.z = Math.abs(_hcNormW.z) * 0.4;
            _hcNormW.y = Math.max(_hcNormW.y, 0.015);
            _hcNormW.x += sideSign * 0.012;
          }
          _hcNormW.normalize().applyQuaternion(_hcQuatW);
          outPush.addScaledVector(_hcNormW, pen);
          if (-pen < minClearance) minClearance = -pen;
          if (pen > maxPen) maxPen = pen;
        } else {
          // Segment passes straight through head center -> push forward-upward-outward cleanly
          _hcNormW.set(sideSign * 0.45, 0.55, 0.70).normalize().applyQuaternion(_hcQuatW);
          const pen = Math.max(rx, rz) + 0.004;
          outPush.addScaledVector(_hcNormW, pen);
          if (-pen < minClearance) minClearance = -pen;
          if (pen > maxPen) maxPen = pen;
        }
      } else {
        const clearM = (eLen - 1.0) * avgR;
        if (clearM < minClearance) minClearance = clearM;
      }
    }

    // 2. Continuous Segment vs Neck Capsule (+ Chest/Torso Capsules/Spheres when !headNeckOnly)
    for (let i = 0; i < torsoIkColliders.length; i++) {
      const c = torsoIkColliders[i];
      if (headNeckOnly && c.tag !== 'neck') continue;
      _tcA.copy(c.localA).applyMatrix4(c.bone.matrixWorld);
      if (c.type === 'capsule') _tcB.copy(c.localB).applyMatrix4(c.bone.matrixWorld);

      const minD = c.radius + segRadius;
      let worstSegDist = Infinity;
      let worstT = 0;
      // 5-point dense segment sampling (exact at endpoints & quartiles — catches any mid-chord cut)
      for (let si = 0; si <= 4; si++) {
        const st = si * 0.25;
        _segSample.copy(segA).lerp(segB, st);
        if (c.type === 'sphere') {
          _tcClosest.copy(_tcA);
        } else {
          _tcAB.subVectors(_tcB, _tcA);
          const lenSq = _tcAB.lengthSq();
          const ct = lenSq > 1e-8 ? clamp(_tcAP.subVectors(_segSample, _tcA).dot(_tcAB) / lenSq, 0, 1) : 0;
          _tcClosest.copy(_tcA).addScaledVector(_tcAB, ct);
        }
        const d = _segSample.distanceTo(_tcClosest);
        if (d < worstSegDist) {
          worstSegDist = d;
          worstT = st;
        }
      }

      const clearM = worstSegDist - minD;
      if (clearM < minClearance) minClearance = clearM;
      if (clearM < 0) {
        _segSample.copy(segA).lerp(segB, worstT);
        if (c.type === 'sphere') {
          _tcClosest.copy(_tcA);
        } else {
          _tcAB.subVectors(_tcB, _tcA);
          const lenSq = _tcAB.lengthSq();
          const ct = lenSq > 1e-8 ? clamp(_tcAP.subVectors(_segSample, _tcA).dot(_tcAB) / lenSq, 0, 1) : 0;
          _tcClosest.copy(_tcA).addScaledVector(_tcAB, ct);
        }
        _tcDiff.subVectors(_segSample, _tcClosest);
        const dist = _tcDiff.length();
        const pen = (-clearM) + 0.002;
        if (dist > 1e-5) _tcDiff.divideScalar(dist);
        else _tcDiff.set(sideSign * 0.7, 0.05, 0.7).normalize();
        const along = outPush.dot(_tcDiff);
        if (pen > along) outPush.addScaledVector(_tcDiff, pen - along);
        if (pen > maxPen) maxPen = pen;
        if (c.tag === 'neck') hitHead = true;
      }
    }

    return { hit: maxPen > 1e-5, hitHead, clearance: minClearance, pen: maxPen };
  }

  /**
   * Full-Limb Segment/Capsule Collision across ALL 4 arm segments:
   * 1. UpperArm (22% shoulder->elbow .. elbow) with armClearR
   * 2. Elbow (elbow point) with armClearR
   * 3. Forearm (elbow .. wrist) with armClearR
   * 4. Hand (wrist .. palm .. fingertips +9.5cm) with handClearR
   */
  function evaluateFullArmCollision(
    shoulderW, elbowW, wristW, fingerDirW, armScale, sideSign, armClearR, handClearR, headNeckOnly, outPush
  ) {
    outPush.set(0, 0, 0);
    let minClearance = Infinity;
    let armClearance = Infinity;
    let armHit = false;
    let handHit = false;
    let hitHead = false;

    const mergePush = (pVec) => {
      const pLen = pVec.length();
      if (pLen <= 1e-6) return;
      const along = outPush.dot(pVec) / pLen;
      if (pLen > along) outPush.addScaledVector(pVec, (pLen - along) / pLen);
    };

    // 1. UpperArm segment (24% down from shoulder -> elbow so shoulder socket itself isn't falsely pushed)
    _segUpStart.copy(shoulderW).lerp(elbowW, 0.24);
    const rUp = evaluateSegmentVsHeadAndTorso(_segUpStart, elbowW, armClearR, sideSign, headNeckOnly, _segPush);
    if (rUp.clearance < minClearance) minClearance = rUp.clearance;
    if (rUp.clearance < armClearance) armClearance = rUp.clearance;
    if (rUp.hit) { armHit = true; if (rUp.hitHead) hitHead = true; mergePush(_segPush); }

    // 2. Forearm segment (elbow -> wrist; automatically covers Elbow endpoint at t=0!)
    const rFore = evaluateSegmentVsHeadAndTorso(elbowW, wristW, armClearR, sideSign, headNeckOnly, _segPush);
    if (rFore.clearance < minClearance) minClearance = rFore.clearance;
    if (rFore.clearance < armClearance) armClearance = rFore.clearance;
    if (rFore.hit) { armHit = true; if (rFore.hitHead) hitHead = true; mergePush(_segPush); }

    // 3. Hand segment (wrist -> palmCenter -> fingertips +9.5cm)
    _segHandTip.copy(wristW).addScaledVector(fingerDirW, 0.095 * armScale);
    const rHand = evaluateSegmentVsHeadAndTorso(wristW, _segHandTip, handClearR, sideSign, headNeckOnly, _segPush);
    if (rHand.clearance < minClearance) minClearance = rHand.clearance;
    if (rHand.hit) { handHit = true; if (rHand.hitHead) hitHead = true; mergePush(_segPush); }

    return {
      hit: armHit || handHit,
      armHit,
      handHit,
      hitHead,
      minClearance,
      armClearance,
      upClearance: rUp.clearance,
      foreClearance: rFore.clearance,
      handClearance: rHand.clearance
    };
  }

  /**
   * Direct FK Elbow Drag Protection: when user drags elbowL/R directly (not hand IK),
   * push upperArmBone smoothly away from Head+Hair+Neck if any segment intersects (stateless!).
   */
  function resolveFkArmHeadCollision(side) {
    const isL = side === 'L';
    const sideSign = isL ? 1 : -1;
    const calib = isL ? armCalibL : armCalibR;
    const upperArmBone = isL ? bones.upperArmL : bones.upperArmR;
    const lowerArmBone = isL ? bones.lowerArmL : bones.lowerArmR;
    const handBone = isL ? bones.handL : bones.handR;
    if (!upperArmBone || !lowerArmBone || !calib || !headHairCollider) return;

    const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    const armClearR = headHairCollider.armClearR ?? 0.044;
    const handClearR = headHairCollider.handClearR ?? 0.030;

    for (let pass = 0; pass < 4; pass++) {
      upperArmBone.updateMatrixWorld(true);
      readLiveGizmoBoneWorld(upperArmBone, _elbSL);
      readLiveGizmoBoneWorld(lowerArmBone, _ikElbowW);
      const wristW = handBone ? readLiveGizmoBoneWorld(handBone, _elbHL) : _ikElbowW;
      if (handBone) {
        handBone.getWorldQuaternion(_shHandQ);
        _probeFingDir.copy(calib.restFingerDir || calib.worldForearmDir).applyQuaternion(_shHandQ).normalize();
      } else {
        _probeFingDir.subVectors(wristW, _ikElbowW).normalize();
      }

      const col = evaluateFullArmCollision(
        _elbSL, _ikElbowW, wristW, _probeFingDir, armScale, sideSign, armClearR, handClearR, true, _segBestPush
      );
      if (!col.hit || _segBestPush.lengthSq() < 1e-8) break;

      // Swing upperArmBone around shoulder socket so upper-arm shaft & elbow clear Head+Hair+Neck cleanly
      const probeRef = col.handHit && !col.armHit ? wristW : _ikElbowW;
      const swingGain = col.upClearance < 0 ? 2.1 : 1.15;
      _fkDir0.subVectors(probeRef, _elbSL);
      if (_fkDir0.lengthSq() < 1e-4) break;
      _fkDir0.normalize();
      _fkDir1.copy(probeRef).addScaledVector(_segBestPush, swingGain).sub(_elbSL);
      if (_fkDir1.lengthSq() < 1e-4) break;
      _fkDir1.normalize();
      if (_fkDir0.dot(_fkDir1) > 0.999995) break;

      _fkQSwing.setFromUnitVectors(_fkDir0, _fkDir1);
      upperArmBone.getWorldQuaternion(_fkQWorld);
      if (upperArmBone.parent) upperArmBone.parent.getWorldQuaternion(_fkQParent);
      else _fkQParent.identity();
      _fkQWorld.premultiply(_fkQSwing);
      upperArmBone.quaternion.copy(_fkQParent).invert().multiply(_fkQWorld).normalize();
      if (calib.hasPivotOffset) applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);
    }
  }

  function getArmHeadClearance(side) {
    const isL = side === 'L';
    const sideSign = isL ? 1 : -1;
    const calib = isL ? armCalibL : armCalibR;
    const upperArmBone = isL ? bones.upperArmL : bones.upperArmR;
    const lowerArmBone = isL ? bones.lowerArmL : bones.lowerArmR;
    const handBone = isL ? bones.handL : bones.handR;
    if (!upperArmBone || !lowerArmBone || !calib || !headHairCollider) return null;
    modelRoot.updateMatrixWorld(true);
    const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    readLiveGizmoBoneWorld(upperArmBone, _elbSL);
    readLiveGizmoBoneWorld(lowerArmBone, _ikElbowW);
    const wristW = handBone ? readLiveGizmoBoneWorld(handBone, _elbHL) : _ikElbowW;
    if (handBone) {
      handBone.getWorldQuaternion(_shHandQ);
      _probeFingDir.copy(calib.restFingerDir || calib.worldForearmDir).applyQuaternion(_shHandQ).normalize();
    } else {
      _probeFingDir.subVectors(wristW, _ikElbowW).normalize();
    }
    return evaluateFullArmCollision(
      _elbSL, _ikElbowW, wristW, _probeFingDir, armScale, sideSign,
      headHairCollider.armClearR, headHairCollider.handClearR, true, _segBestPush
    );
  }

  /**
   * Asymmetric Spherical Reach Cone in Chest-Local Space (cf_J_Spine03: [chestOut, chestUp, chestForward]):
   * - Dynamic Hard Backward Wall: <= 30 deg behind coronal plane when low/mid, tightening smoothly to <= 12 deg
   *   when raised above shoulder level (up > 0.15) so the arm NEVER swings behind the head/ears!
   * - Behind-Plane Medial Wall: whenever fwd < 0, out >= 0 strictly (cannot wrap behind spine).
   * - Front Cross-Chest Wall: inward adduction <= 34 deg (out >= -sin(34)).
   * - Overhead Elevation Ceiling: <= 148 deg from straight down (up <= cos(32)), never past vertical behind head.
   * - Continuous Hemisphere Projection: any 360-deg rear/illegal target projects cleanly to the nearest legal boundary.
   */
  function clampArmDirInChestLocal(worldDir, sideSign, charLeft, charUp, charFwd) {
    let out = worldDir.dot(charLeft) * sideSign; // +out is outward away from torso for BOTH L and R
    let up = worldDir.dot(charUp);               // +up is character Up
    let fwd = worldDir.dot(charFwd);             // +fwd is character Forward
    const len = Math.hypot(out, up, fwd);
    if (len < 1e-6) return worldDir.copy(charUp).multiplyScalar(-1);
    out /= len; up /= len; fwd /= len;

    // Helper: max legal backward sin(angle) given current elevation `up`
    // <= 30 deg when arm is low/mid, smoothly tightening to <= 13 deg by shoulder level (up >= 0.15)
    const getMaxBackSin = (uVal) => {
      const highBlend = smoothstep(-0.10, 0.15, uVal);
      const maxBackDeg = THREE.MathUtils.lerp(30.0, 13.0, highBlend);
      return Math.sin(THREE.MathUtils.degToRad(maxBackDeg));
    };

    // 1. Overhead Elevation Ceiling: angle from straight down (-Y) <= 168 deg -> up <= cos(12) = 0.9781
    // Allows natural overhead model stretch while still preventing wraparound past vertical behind head
    const maxUpCos = Math.cos(THREE.MathUtils.degToRad(12.0));
    if (up > maxUpCos) {
      up = maxUpCos;
      const ofLen = Math.hypot(out, fwd);
      const targetOF = Math.sin(THREE.MathUtils.degToRad(12.0));
      if (ofLen > 1e-5) {
        out = (out / ofLen) * targetOF;
        fwd = (fwd / ofLen) * targetOF;
      } else {
        out = 0.7071 * targetOF;
        fwd = 0.7071 * targetOF;
      }
    }

    // 2. Behind-Plane Medial Wall: if behind coronal plane (fwd < 0), arm CANNOT cross inward behind spine (out >= 0)
    if (fwd < 0 && out < 0) {
      out = 0;
      const ufLen = Math.hypot(up, fwd);
      if (ufLen > 1e-5) {
        up /= ufLen;
        fwd /= ufLen;
      } else {
        up = -0.866;
        fwd = -0.5;
      }
    }

    // 3. Dynamic Hard Backward Wall with Continuous Hemisphere Projection (prevents 180-deg wraparound!)
    const maxBackSin1 = getMaxBackSin(up);
    if (fwd < -maxBackSin1) {
      // Continuously project onto the nearest legal boundary fwd = -maxBackSin
      fwd = -maxBackSin1;
      if (out < 0) out = 0;
      const ouLen = Math.hypot(out, up);
      const targetOU = Math.sqrt(Math.max(1e-6, 1.0 - fwd * fwd));
      if (ouLen > 1e-5) {
        out = (out / ouLen) * targetOU;
        up = (up / ouLen) * targetOU;
      } else {
        out = 0.65 * targetOU;
        up = -0.76 * targetOU;
      }
      // Re-check overhead & dynamic backward cap after up changed
      if (up > maxUpCos) up = maxUpCos;
      const maxBackSin2 = getMaxBackSin(up);
      if (fwd < -maxBackSin2) fwd = -maxBackSin2;
      const remOut = Math.sqrt(Math.max(0, 1.0 - up * up - fwd * fwd));
      out = Math.max(0, remOut);
    }

    // 4. Front Cross-Chest Adduction Wall: inward <= 34 deg (out >= -sin(34))
    const maxInwardSin = Math.sin(THREE.MathUtils.degToRad(34.0));
    if (out < -maxInwardSin) {
      out = -maxInwardSin;
      if (fwd < 0) fwd = 0;
      const ufLen = Math.hypot(up, fwd);
      const targetUF = Math.sqrt(Math.max(1e-6, 1.0 - out * out));
      if (ufLen > 1e-5) {
        up = (up / ufLen) * targetUF;
        fwd = (fwd / ufLen) * targetUF;
      } else {
        up = -0.5 * targetUF;
        fwd = 0.866 * targetUF;
      }
    }

    // 5. Final exact normalization & hard safety guarantee
    const fLen = Math.hypot(out, up, fwd);
    if (fLen > 1e-6) {
      out /= fLen; up /= fLen; fwd /= fLen;
    }
    const finalMaxBack = getMaxBackSin(up);
    if (fwd < -finalMaxBack - 1e-4) {
      fwd = -finalMaxBack;
      const rem = Math.sqrt(Math.max(1e-6, 1.0 - fwd * fwd));
      const ouLen = Math.hypot(Math.max(0, out), up);
      if (ouLen > 1e-5) {
        out = (Math.max(0, out) / ouLen) * rem;
        up = (up / ouLen) * rem;
      } else {
        out = rem;
        up = 0;
      }
    }

    worldDir.copy(charLeft).multiplyScalar(out * sideSign)
      .addScaledVector(charUp, up)
      .addScaledVector(charFwd, fwd)
      .normalize();
    return worldDir;
  }

  const _authCurU = new THREE.Vector3();
  const _authClampedU = new THREE.Vector3();
  const _authQWorld = new THREE.Quaternion();
  const _authQParent = new THREE.Quaternion();
  const _authQSwingW = new THREE.Quaternion();
  const _authQRel = new THREE.Quaternion();
  const _authQTwist = new THREE.Quaternion();
  const _authQSwingL = new THREE.Quaternion();

  /**
   * Final Authoritative Shoulder Anatomical Limit (100% Stateless, runs for BOTH L & R across ALL modes:
   * wrist IK drag, elbow FK drag, shoulder drag, and presets):
   * 1. Projects live cf_J_ArmUp00 direction strictly inside the Chest-Local Asymmetric Reach Cone.
   * 2. Decomposes Quaternion Swing-Twist around real per-side localArmAxis (uDir_L=+X, uDir_R=-X)
   *    and hard-clamps axial twist to [-45 deg, +60 deg] (eliminates 360-deg shoulder flip & armpit candy-wrapper!).
   * 3. Syncs progressive upper-arm twist distribution (ArmUp01/02/03_dam) cleanly from the clamped twist.
   */
  function enforceShoulderAnatomicalLimit(side, allowOverheadTwist = false) {
    const isL = side === 'L';
    const sideSign = isL ? 1 : -1;
    const calib = isL ? armCalibL : armCalibR;
    const upperArmBone = isL ? bones.upperArmL : bones.upperArmR;
    const armUpRoll1Bone = isL ? bones.armUpRoll1L : bones.armUpRoll1R;
    const armUpRoll2Bone = isL ? bones.armUpRoll2L : bones.armUpRoll2R;
    const armUpRoll3Bone = isL ? bones.armUpRoll3L : bones.armUpRoll3R;
    if (!upperArmBone || !calib || !calib.localArmAxis) return;
    const restUpQ = restQuaternions.get(upperArmBone);
    if (!restUpQ) return;

    modelRoot.updateMatrixWorld(true);
    if (bones.spine03) {
      bones.spine03.getWorldQuaternion(_ikCharQuat);
    } else {
      _ikCharQuat.copy(modelRoot.quaternion);
    }
    _ikCharLeft.set(1, 0, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharUp.set(0, 1, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharFwd.set(0, 0, 1).applyQuaternion(_ikCharQuat).normalize();

    // 1. Project live upper-arm longitudinal axis into Chest-Local Asymmetric Reach Cone
    upperArmBone.getWorldQuaternion(_authQWorld);
    _authCurU.copy(calib.localArmAxis).applyQuaternion(_authQWorld).normalize();
    _authClampedU.copy(_authCurU);
    clampArmDirInChestLocal(_authClampedU, sideSign, _ikCharLeft, _ikCharUp, _ikCharFwd);

    if (_authCurU.dot(_authClampedU) < 0.999999) {
      _authQSwingW.setFromUnitVectors(_authCurU, _authClampedU);
      if (upperArmBone.parent) {
        upperArmBone.parent.getWorldQuaternion(_authQParent);
      } else {
        _authQParent.identity();
      }
      _authQWorld.premultiply(_authQSwingW);
      upperArmBone.quaternion.copy(_authQParent).invert().multiply(_authQWorld).normalize();
    }

    // 2. Quaternion Swing-Twist Decomposition around real localArmAxis -> HARD CLAMP [-45 deg, +60 deg]
    _authQRel.copy(restUpQ).invert().multiply(upperArmBone.quaternion);
    if (_authQRel.w < 0) _authQRel.set(-_authQRel.x, -_authQRel.y, -_authQRel.z, -_authQRel.w);
    const uax = calib.localArmAxis;
    const uProj = _authQRel.x * uax.x + _authQRel.y * uax.y + _authQRel.z * uax.z;
    _authQTwist.set(uax.x * uProj, uax.y * uProj, uax.z * uProj, _authQRel.w);
    let clampedTwistRad = 0;
    if (_authQTwist.lengthSq() > 1e-8) {
      _authQTwist.normalize();
      const uSin = _authQTwist.x * uax.x + _authQTwist.y * uax.y + _authQTwist.z * uax.z;
      const rawTwist = 2 * Math.atan2(uSin, _authQTwist.w);
      const minTwist = THREE.MathUtils.degToRad(allowOverheadTwist ? -75.0 : -65.0);
      const maxTwist = THREE.MathUtils.degToRad(allowOverheadTwist ? 115.0 : 88.0);
      clampedTwistRad = clamp(rawTwist, minTwist, maxTwist);
      if (Math.abs(clampedTwistRad - rawTwist) > 1e-4) {
        _authQSwingL.copy(_authQRel).multiply(_authQTwist.clone().invert());
        _authQTwist.setFromAxisAngle(uax, clampedTwistRad);
        upperArmBone.quaternion.copy(restUpQ).multiply(_authQSwingL).multiply(_authQTwist).normalize();
      }
    }

    if (calib.hasPivotOffset) applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);

    // 3. Re-sync progressive upper-arm twist bones (ArmUp01/02/03_dam) to clamped axial twist
    if (armUpRoll1Bone && restQuaternions.has(armUpRoll1Bone) && !calib.isArmUpRoll1AncestorOfLower) {
      const ax1 = calib.localArmUpRoll1Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax1, -clampedTwistRad * 0.58);
      armUpRoll1Bone.quaternion.copy(restQuaternions.get(armUpRoll1Bone)).multiply(_tmpQuat).normalize();
      if (calib.hasArmUpRoll1PivotOffset) applyBonePivotCompensation(armUpRoll1Bone, calib.armUpRoll1PivotOffsetLocal);
    }
    if (armUpRoll2Bone && restQuaternions.has(armUpRoll2Bone)) {
      const ax2 = calib.localArmUpRoll2Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax2, -clampedTwistRad * 0.32);
      armUpRoll2Bone.quaternion.copy(restQuaternions.get(armUpRoll2Bone)).multiply(_tmpQuat).normalize();
      if (calib.hasArmUpRoll2PivotOffset) applyBonePivotCompensation(armUpRoll2Bone, calib.armUpRoll2PivotOffsetLocal);
    }
    if (armUpRoll3Bone && restQuaternions.has(armUpRoll3Bone)) {
      const ax3 = calib.localArmUpRoll3Axis || calib.localArmAxis;
      _tmpQuat.setFromAxisAngle(ax3, -clampedTwistRad * 0.12);
      armUpRoll3Bone.quaternion.copy(restQuaternions.get(armUpRoll3Bone)).multiply(_tmpQuat).normalize();
      if (calib.hasArmUpRoll3PivotOffset) applyBonePivotCompensation(armUpRoll3Bone, calib.armUpRoll3PivotOffsetLocal);
    }
  }

  /**
   * 100% Stateless Interactive 3D Camera-Plane 2-Bone Arm IK for dragging handL / handR:
   * - ZERO cross-frame feedback or mutation -> 0.0000 rad jitter when mouse is still!
   * - Chest-Local (cf_J_Spine03) Asymmetric Reach Cone (<=30 deg backward low, <=12 deg overhead,
   *   out>=0 behind plane, <=34 deg cross-chest, <=148 deg up, -45..+60 deg axial twist) + singularity-safe Pole Vector
   * - Strict 1-DOF Anatomical Elbow Hinge [0..140 deg] (user drag 0..135 deg)
   * - One-Shot Multi-Point Hand Probe Collision (wrist, palmCenter +4.5cm, fingertips +9.5cm, forearmMid)
   *   against per-GLB Head+Hair Ellipsoid & Chest/Torso Capsule Colliders
   */
  function solveInteractiveHandIK(side, userArm = null) {
    const isL = side === 'L';
    const sideSign = isL ? 1 : -1;
    const st = userArmIK[side];
    const calib = isL ? armCalibL : armCalibR;
    const shoulderBone = isL ? bones.shoulderL : bones.shoulderR;
    const upperArmBone = isL ? bones.upperArmL : bones.upperArmR;
    const armUpRoll1Bone = isL ? bones.armUpRoll1L : bones.armUpRoll1R;
    const armUpRoll2Bone = isL ? bones.armUpRoll2L : bones.armUpRoll2R;
    const armUpRoll3Bone = isL ? bones.armUpRoll3L : bones.armUpRoll3R;
    const lowerArmBone = isL ? bones.lowerArmL : bones.lowerArmR;
    const armLow02Bone = isL ? bones.armLow02L : bones.armLow02R;
    const wristRollBone = isL ? bones.wristRollL : bones.wristRollR;
    const handBone = isL ? bones.handL : bones.handR;
    if (!st?.active || !upperArmBone || !lowerArmBone || !calib) return 0;

    const restUpQ = restQuaternions.get(upperArmBone);
    const restLowQ = restQuaternions.get(lowerArmBone);
    if (!restUpQ || !restLowQ) return 0;

    modelRoot.updateMatrixWorld(true);
    _ikWristTgt.copy(st.targetRootLocal).applyMatrix4(modelRoot.matrixWorld);

    // Chest-local orthonormal basis (cf_J_Spine03) — completely isolated from arm solving
    if (bones.spine03) {
      bones.spine03.getWorldQuaternion(_ikCharQuat);
    } else {
      _ikCharQuat.copy(modelRoot.quaternion);
    }
    _ikCharLeft.set(1, 0, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharUp.set(0, 1, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharFwd.set(0, 0, 1).applyQuaternion(_ikCharQuat).normalize();

    const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    const L1 = calib.ikUpperArmLen * armScale;
    const L2 = calib.ikForearmLen * armScale;
    const minElbowRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[0]);
    const maxUserElbowRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowUserDragMax);
    const maxHardElbowRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[1]);
    const minDistByFlex = Math.sqrt(Math.max(1e-5, L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(Math.PI - maxUserElbowRad)));
    const minDist = Math.max(Math.abs(L1 - L2) + 0.020 * armScale, minDistByFlex);
    const maxDist = (L1 + L2) * 0.9992;

    // 1. Ironclad Clavicle Safety Rule: 0 deg when arm lowered, <= 10 deg upward lift when raised high, NEVER depress!
    if (shoulderBone && calib.localShoulderDropAxis) {
      const restShQ = restQuaternions.get(shoulderBone);
      if (restShQ) {
        if (upperArmBone.parent) {
          upperArmBone.parent.updateWorldMatrix(true, false);
          _ikShoulderW.copy(calib.shoulderSocketInParent).applyMatrix4(upperArmBone.parent.matrixWorld);
        } else {
          readLiveGizmoBoneWorld(upperArmBone, _ikShoulderW);
        }
        _ikEstDir.subVectors(_ikWristTgt, _ikShoulderW);
        if (_ikEstDir.lengthSq() > 1e-6) _ikEstDir.normalize();
        else _ikEstDir.set(0, -1, 0);
        const armElevRad = Math.acos(clamp(-_ikEstDir.y, -1, 1));
        const elevExcess = Math.max(0, armElevRad - THREE.MathUtils.degToRad(55.0));
        const autoLiftRad = clamp(elevExcess * 0.16, 0, MAX_SHOULDER_LIFT_RAD);
        const userShrugRad = userArm ? THREE.MathUtils.degToRad(clamp(userArm.shoulderShrugDeg || 0, 0, ANATOMICAL_JOINT_LIMITS.clavicleLift[1])) : 0;
        const userShFwdRad = userArm ? THREE.MathUtils.degToRad(clamp(userArm.shoulderFwdDeg || 0, ANATOMICAL_JOINT_LIMITS.clavicleFwd[0], ANATOMICAL_JOINT_LIMITS.clavicleFwd[1])) : 0;
        const totalLiftRad = clamp(Math.max(autoLiftRad, userShrugRad), 0, MAX_SHOULDER_LIFT_RAD);
        const baseShare = calib.shoulderShareRad || 0;
        const netShDrop = clamp(baseShare - totalLiftRad, -MAX_SHOULDER_LIFT_RAD, baseShare);
        _tmpQuat.setFromAxisAngle(calib.localShoulderDropAxis, netShDrop);
        if (calib.localShoulderFwdAxis && Math.abs(userShFwdRad) > 1e-5) {
          _tmpQuatB.setFromAxisAngle(calib.localShoulderFwdAxis, userShFwdRad);
          _tmpQuat.premultiply(_tmpQuatB);
        }
        shoulderBone.quaternion.copy(restShQ).multiply(_tmpQuat);
        if (calib.hasShoulderPivotOffset) {
          applyBonePivotCompensation(shoulderBone, calib.shoulderPivotOffsetLocal);
        }
      }
    }

    if (upperArmBone.parent) {
      upperArmBone.parent.updateWorldMatrix(true, false);
      _ikShoulderW.copy(calib.shoulderSocketInParent).applyMatrix4(upperArmBone.parent.matrixWorld);
      upperArmBone.parent.getWorldQuaternion(_ikQParent);
    } else {
      readLiveGizmoBoneWorld(upperArmBone, _ikShoulderW);
      _ikQParent.identity();
    }

    // Helper: deterministic single-pass analytic 2-Bone IK + Chest-Local Shoulder Swing-Twist clamp
    const solveAnalyticPass = (wristTargetW, headDeflectRad = 0, swivelOffsetDeg = 0) => {
      // Pre-clamp target direction in Chest-Local Asymmetric Reach Cone
      _ikDir.subVectors(wristTargetW, _ikShoulderW);
      const rawD = _ikDir.length();
      const d = clamp(rawD, minDist, maxDist);
      if (rawD > 1e-5) _ikDir.divideScalar(rawD);
      else _ikDir.copy(_ikCharUp).multiplyScalar(-1);
      clampArmDirInChestLocal(_ikDir, sideSign, _ikCharLeft, _ikCharUp, _ikCharFwd);

      // Singularity-safe Pole Vector in Chest-Local space (smoothly blends fallback near collinearity — ZERO ±180 flip!)
      _ikPoleRel.copy(_ikCharLeft).multiplyScalar(sideSign * 0.42)
        .addScaledVector(_ikCharUp, -0.72)
        .addScaledVector(_ikCharFwd, -0.46)
        .normalize();

      const swivelDeg = (st.poleSwivelDeg || 0) + (userArm ? (userArm.armRollDeg || 0) * 0.45 : 0) + swivelOffsetDeg;
      if (Math.abs(swivelDeg) > 1e-3) {
        _uIkQuat.setFromAxisAngle(_ikDir, THREE.MathUtils.degToRad(clamp(swivelDeg, -75, 85)));
        _ikPoleRel.applyQuaternion(_uIkQuat);
      }

      _ikBendDir.copy(_ikPoleRel).addScaledVector(_ikDir, -_ikPoleRel.dot(_ikDir));
      const bendLen = _ikBendDir.length();
      if (bendLen < 0.25) {
        _shLocalDir.copy(_ikCharLeft).multiplyScalar(sideSign * 0.82).addScaledVector(_ikCharFwd, -0.57);
        _shLocalDir.addScaledVector(_ikDir, -_shLocalDir.dot(_ikDir));
        if (_shLocalDir.lengthSq() > 1e-6) _shLocalDir.normalize();
        else _shLocalDir.copy(_ikCharLeft).multiplyScalar(sideSign);
        const blend = smoothstep(0.05, 0.25, bendLen);
        if (bendLen > 1e-6) _ikBendDir.divideScalar(bendLen);
        else _ikBendDir.copy(_shLocalDir);
        _ikBendDir.lerp(_shLocalDir, 1.0 - blend).normalize();
      } else {
        _ikBendDir.divideScalar(bendLen);
      }

      const cosA = clamp((L1 * L1 + d * d - L2 * L2) / Math.max(1e-6, 2 * L1 * d), -1, 1);
      const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
      _ikElbowW.copy(_ikShoulderW)
        .addScaledVector(_ikDir, L1 * cosA)
        .addScaledVector(_ikBendDir, L1 * sinA);

      // Post-clamp solved upper-arm vector in Chest-Local Asymmetric Reach Cone
      _ikU1.subVectors(_ikElbowW, _ikShoulderW).normalize();
      clampArmDirInChestLocal(_ikU1, sideSign, _ikCharLeft, _ikCharUp, _ikCharFwd);
      _ikElbowW.copy(_ikShoulderW).addScaledVector(_ikU1, L1);

      const cosC = clamp((L1 * L1 + L2 * L2 - d * d) / Math.max(1e-6, 2 * L1 * L2), -1, 1);
      const rawElbowRad = Math.PI - Math.acos(cosC);
      const elbowSoftStart = THREE.MathUtils.degToRad(122.0);
      const ikElbowRad = rawElbowRad > elbowSoftStart
        ? clamp(elbowSoftStart + softClampTendon(rawElbowRad - elbowSoftStart, maxHardElbowRad - elbowSoftStart), minElbowRad, maxHardElbowRad)
        : clamp(rawElbowRad, minElbowRad, maxHardElbowRad);

      // Build exact orthonormal upper-arm basis aligning 1-DOF elbow hinge to Pole bend plane
      _ikV1.copy(_ikShoulderW).addScaledVector(_ikDir, d).sub(_ikElbowW);
      if (_ikV1.lengthSq() > 1e-6) _ikV1.normalize();
      else _ikV1.copy(_ikDir);
      _ikB1.crossVectors(_ikU1, _ikV1);
      if (_ikB1.lengthSq() < 1e-6) _ikB1.crossVectors(_ikBendDir, _ikU1);
      if (_ikB1.lengthSq() < 1e-6) _ikB1.copy(_ikCharFwd);
      _ikB1.normalize();
      _ikC1.crossVectors(_ikU1, _ikB1).normalize();

      _ikU0.copy(calib.worldUpperArmDir).normalize();
      _ikB0.copy(calib.worldElbowBendAxis).normalize();
      _ikC0.crossVectors(_ikU0, _ikB0).normalize();
      _ikB0.crossVectors(_ikC0, _ikU0).normalize();

      _ikM0.makeBasis(_ikU0, _ikB0, _ikC0);
      _ikM1.makeBasis(_ikU1, _ikB1, _ikC1);
      _ikM0.transpose();
      _ikMDelta.multiplyMatrices(_ikM1, _ikM0);
      _ikQDelta.setFromRotationMatrix(_ikMDelta);

      _ikQTarget.copy(_ikQParent).invert().multiply(_ikQDelta).multiply(calib.upperArmRestWorldQuat);

      // Quaternion Swing-Twist Decomposition on cf_J_ArmUp00 around localArmAxis -> HARD CLAMP [-45, +60 deg]
      let upTwistRad = 0;
      if (calib.localArmAxis) {
        _ikQUpRel.copy(restUpQ).invert().multiply(_ikQTarget);
        if (_ikQUpRel.w < 0) _ikQUpRel.set(-_ikQUpRel.x, -_ikQUpRel.y, -_ikQUpRel.z, -_ikQUpRel.w);
        const uax = calib.localArmAxis;
        const uProj = _ikQUpRel.x * uax.x + _ikQUpRel.y * uax.y + _ikQUpRel.z * uax.z;
        _shTwistQ.set(uax.x * uProj, uax.y * uProj, uax.z * uProj, _ikQUpRel.w);
        if (_shTwistQ.lengthSq() > 1e-8) {
          _shTwistQ.normalize();
          const uSin = _shTwistQ.x * uax.x + _shTwistQ.y * uax.y + _shTwistQ.z * uax.z;
          const rawTwist = 2 * Math.atan2(uSin, _shTwistQ.w);
          const minTwist = THREE.MathUtils.degToRad(-45.0);
          const maxTwist = THREE.MathUtils.degToRad(60.0);
          upTwistRad = clamp(rawTwist, minTwist, maxTwist);
          if (Math.abs(upTwistRad - rawTwist) > 1e-4) {
            _shSwingQ.copy(_ikQUpRel).multiply(_shTwistQ.clone().invert());
            _shTwistQ.setFromAxisAngle(uax, upTwistRad);
            _ikQTarget.copy(restUpQ).multiply(_shSwingQ).multiply(_shTwistQ);
          }
        }
      }
      upperArmBone.quaternion.copy(_ikQTarget).normalize();

      // Strict 1-Axis Anatomical Elbow Hinge (cf_J_ArmLow01_L/R, 0..140 deg — ZERO twist/tilt)
      _tmpQuat.setFromAxisAngle(calib.localElbowBendAxis, ikElbowRad);
      lowerArmBone.quaternion.copy(restLowQ).multiply(_tmpQuat).normalize();

      if (calib.hasPivotOffset) applyBonePivotCompensation(upperArmBone, calib.pivotOffsetLocal);
      if (calib.hasElbowPivotOffset) applyBonePivotCompensation(lowerArmBone, calib.elbowPivotOffsetLocal);

      // Progressive Upper-Arm Twist Distribution (ArmUp01/02/03_dam)
      if (armUpRoll1Bone && restQuaternions.has(armUpRoll1Bone) && !calib.isArmUpRoll1AncestorOfLower) {
        const ax1 = calib.localArmUpRoll1Axis || calib.localArmAxis;
        _tmpQuat.setFromAxisAngle(ax1, -upTwistRad * 0.58);
        armUpRoll1Bone.quaternion.copy(restQuaternions.get(armUpRoll1Bone)).multiply(_tmpQuat).normalize();
        if (calib.hasArmUpRoll1PivotOffset) applyBonePivotCompensation(armUpRoll1Bone, calib.armUpRoll1PivotOffsetLocal);
      }
      if (armUpRoll2Bone && restQuaternions.has(armUpRoll2Bone)) {
        const ax2 = calib.localArmUpRoll2Axis || calib.localArmAxis;
        _tmpQuat.setFromAxisAngle(ax2, -upTwistRad * 0.32);
        armUpRoll2Bone.quaternion.copy(restQuaternions.get(armUpRoll2Bone)).multiply(_tmpQuat).normalize();
        if (calib.hasArmUpRoll2PivotOffset) applyBonePivotCompensation(armUpRoll2Bone, calib.armUpRoll2PivotOffsetLocal);
      }
      if (armUpRoll3Bone && restQuaternions.has(armUpRoll3Bone)) {
        const ax3 = calib.localArmUpRoll3Axis || calib.localArmAxis;
        _tmpQuat.setFromAxisAngle(ax3, -upTwistRad * 0.12);
        armUpRoll3Bone.quaternion.copy(restQuaternions.get(armUpRoll3Bone)).multiply(_tmpQuat).normalize();
        if (calib.hasArmUpRoll3PivotOffset) applyBonePivotCompensation(armUpRoll3Bone, calib.armUpRoll3PivotOffsetLocal);
      }

      // 4-Stage Forearm Twist Distribution + Clamped Wrist (±70 deg flex, ±25 deg ulnar)
      const supinSign = isL ? -1 : 1;
      const autoForearmRollRad = supinSign * clamp(ikElbowRad * 0.10, 0, THREE.MathUtils.degToRad(10.0));
      const uWristRollRad = userArm ? THREE.MathUtils.degToRad(userArm.wristRollDeg || 0) : 0;
      const uWristFlexRad = (userArm ? THREE.MathUtils.degToRad(userArm.wristFlexDeg || 0) : 0) + headDeflectRad;
      const uWristUlnarRad = userArm ? THREE.MathUtils.degToRad(userArm.wristUlnarDeg || 0) : 0;

      applyForearmTwistAndClampedWrist(
        armLow02Bone,
        wristRollBone,
        handBone,
        calib,
        autoForearmRollRad + uWristRollRad,
        uWristFlexRad,
        uWristUlnarRad
      );

      upperArmBone.updateMatrixWorld(true);
      return ikElbowRad;
    };

    const armClearR = headHairCollider?.armClearR ?? 0.044;
    const handClearR = headHairCollider?.handClearR ?? 0.030;

    // Helper: evaluate continuous Segment-to-Ellipsoid & Segment-to-Capsule collision across ALL 4 arm segments
    const evalCurrentArmCollision = (headNeckOnly, outPush) => {
      readLiveGizmoBoneWorld(upperArmBone, _elbSL);
      readLiveGizmoBoneWorld(lowerArmBone, _ikElbowW);
      const wristW = handBone ? readLiveGizmoBoneWorld(handBone, _elbHL) : _ikWristTgt;
      if (handBone) {
        handBone.getWorldQuaternion(_shHandQ);
        _probeFingDir.copy(calib.restFingerDir || calib.worldForearmDir).applyQuaternion(_shHandQ).normalize();
      } else {
        _probeFingDir.subVectors(wristW, _ikElbowW).normalize();
      }
      return evaluateFullArmCollision(
        _elbSL, _ikElbowW, wristW, _probeFingDir, armScale, sideSign, armClearR, handClearR, headNeckOnly, outPush
      );
    };

    // 2. Pre-project wrist target outside Head+Hair+Neck+Torso before initial solve
    projectPointOutOfHeadAndTorso(_ikWristTgt, handClearR, sideSign, _probePush);
    if (_probePush.lengthSq() > 1e-8) {
      _ikWristTgt.add(_probePush);
    }

    let headDeflectRad = 0;
    let bestSwivelDeg = 0;
    let ikElbowRad = solveAnalyticPass(_ikWristTgt, headDeflectRad, 0);

    // 3. STEP 1 — Elbow Swivel Avoidance:
    // If UpperArm, Elbow, or Forearm penetrates Head+Hair+Neck, sweep swivel around Shoulder->Wrist
    // toward the clear forward-outward side (NEVER behind the head!) before pushing the wrist target.
    const swivRes0 = evalCurrentArmCollision(true, _probeTotalPush);
    if (swivRes0.armHit) {
      let bestClearance = swivRes0.armClearance;
      // Forward-outward swivel direction depends on arm side (L: -deg swings elbow fwd/out; R: +deg swings fwd/out)
      const fwdOutSign = isL ? -1 : 1;
      const candidates = [14, 28, 42, 56, 70, -16, -32];
      for (let ci = 0; ci < candidates.length; ci++) {
        const candDeg = candidates[ci] * fwdOutSign;
        solveAnalyticPass(_ikWristTgt, headDeflectRad, candDeg);
        const r = evalCurrentArmCollision(true, _probePush);
        if (r.armClearance > bestClearance + 0.001) {
          bestClearance = r.armClearance;
          bestSwivelDeg = candDeg;
          if (bestClearance >= 0.002) break;
        }
      }
      ikElbowRad = solveAnalyticPass(_ikWristTgt, headDeflectRad, bestSwivelDeg);
    }

    // 4. STEP 2 — Chord / Target Push-Out (4 deterministic stateless passes inside the SAME frame):
    // If ANY segment (UpperArm, Elbow, Forearm, Hand) still intersects Head+Hair+Neck or Chest/Torso,
    // push _ikWristTgt along the outward surface normal (arcing cleanly over forehead/crown) until clearance >= 0!
    for (let pass = 0; pass < 4; pass++) {
      const col = evalCurrentArmCollision(false, _probeTotalPush);
      if (!col.hit || _probeTotalPush.lengthSq() < 1e-8) break;

      // When UpperArm or Forearm slices across the forehead/crown, amplify lever gain so mid-shaft clears cleanly
      const gain = col.upClearance < 0 ? 1.55 : (col.armHit ? 1.22 : 1.06);
      _ikWristTgt.addScaledVector(_probeTotalPush, gain);
      if (col.hitHead && col.armHit) {
        // Gentle forward-upward arc preference so cross-forehead drags clear the bangs/crown smoothly
        _ikWristTgt.addScaledVector(_ikCharFwd, Math.min(0.025, Math.abs(col.minClearance) * 0.45));
      }
      if (col.handHit && col.hitHead) {
        headDeflectRad = clamp(headDeflectRad - THREE.MathUtils.degToRad(10.0), THREE.MathUtils.degToRad(-28.0), 0);
      }

      // Re-solve analytic 2-Bone IK (with Chest-Space Reach Cone & Swing-Twist inside the SAME pass!)
      ikElbowRad = solveAnalyticPass(_ikWristTgt, headDeflectRad, bestSwivelDeg);

      // Re-check swivel once if wrist moved significantly and arm still touches head
      if (pass === 1 && col.hitHead) {
        const reCol = evalCurrentArmCollision(true, _probePush);
        if (reCol.armHit) {
          const fwdOutSign = isL ? -1 : 1;
          let curBest = reCol.armClearance;
          for (const dSw of [24, 48, 72]) {
            const cDeg = dSw * fwdOutSign;
            solveAnalyticPass(_ikWristTgt, headDeflectRad, cDeg);
            const r = evalCurrentArmCollision(true, _probePush);
            if (r.armClearance > curBest + 0.001) {
              curBest = r.armClearance;
              bestSwivelDeg = cDeg;
              if (curBest >= 0.002) break;
            }
          }
          ikElbowRad = solveAnalyticPass(_ikWristTgt, headDeflectRad, bestSwivelDeg);
        }
      }
    }

    // 5. Final stateless UpperArm overhead clearance nudge (guarantees UpperArm shaft never grazes ear/hair when straight up)
    const finalCol = evalCurrentArmCollision(true, _probeTotalPush);
    if (finalCol.hit) {
      resolveFkArmHeadCollision(side);
    }

    return ikElbowRad;
  }

  /**
   * Solve synchronized live wooden mask world pose & Symmetric Left/Right Palm-Surface 2-Bone Arm IK
   * with 100% Head Collider bypass during transformation, face-fitted mask dimensions, asymmetric
   * natural elbow pole heights, and one-way exponential damping (ZERO jitter, ZERO floating left hand!).
   */
  function applyTransformArmIK(armIK, wTx, elbowAngleL, elbowAngleR, dt = 1 / 60) {
    lastSolvedMaskPose.valid = false;
    lastSolvedPeelHands.valid = false;
    if (!armIK || wTx <= 1e-4) {
      resetIkDampState();
      return { elbowAngleL, elbowAngleR };
    }

    const weightL = clamp((armIK.weightL || 0) * wTx, 0, 1);
    const weightR = clamp((armIK.weightR || 0) * wTx, 0, 1);
    if (weightL <= 1e-4 && weightR <= 1e-4) {
      resetIkDampState();
      return { elbowAngleL, elbowAngleR };
    }

    modelRoot.updateMatrixWorld(true);

    // Live head frame (after ground-lock and body growth!)
    if (bones.head && headFaceLocalAnchor) {
      _ikHeadPos.copy(headFaceLocalAnchor).applyMatrix4(bones.head.matrixWorld);
      bones.head.getWorldQuaternion(_ikHeadQuat);
    } else {
      getHeadWorldPosition(_ikHeadPos);
      _ikHeadQuat.copy(modelRoot.quaternion);
    }
    _ikHeadLeft.set(1, 0, 0).applyQuaternion(_ikHeadQuat).normalize();
    _ikHeadUp.set(0, 1, 0).applyQuaternion(_ikHeadQuat).normalize();
    _ikHeadFwd.set(0, 0, 1).applyQuaternion(_ikHeadQuat).normalize();

    // Live torso orientation for natural forward-down elbow pole vectors & Reach Cone
    if (bones.spine03) {
      bones.spine03.getWorldQuaternion(_ikCharQuat);
    } else {
      _ikCharQuat.copy(modelRoot.quaternion);
    }
    _ikCharLeft.set(1, 0, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharUp.set(0, 1, 0).applyQuaternion(_ikCharQuat).normalize();
    _ikCharFwd.set(0, 0, 1).applyQuaternion(_ikCharQuat).normalize();

    const headScaleX = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
    const headScaleY = baseRootScale.y > 1e-5 ? (modelRoot.scale.y / baseRootScale.y) : 1.0;
    // Live measured head ellipsoid radii in world space (calibrated per-GLB from restLandmarks)
    const headRx = clamp((restLandmarks.headRadiusX || 0.088) * headScaleX, 0.072 * headScaleX, 0.095 * headScaleX);
    const headRy = clamp(((restLandmarks.headHeight || 0.215) * 0.48) * headScaleY, 0.086 * headScaleY, 0.114 * headScaleY);
    const headRz = clamp((restLandmarks.headRadiusZ || 0.090) * headScaleX, 0.076 * headScaleX, 0.104 * headScaleX);
    const faceHalfW = clamp(headRx * 0.86, 0.068 * headScaleX, 0.084 * headScaleX);
    // Exact outer rim of the face-fitted sculpted wooden mask prop (halfW = 0.069 * 0.95 = 0.066m)
    const maskHalfW = clamp(faceHalfW * 0.88, 0.064 * headScaleX, 0.072 * headScaleX);
    // Palm/finger thickness clearance strictly in 0.012-0.018m band (scales with character)
    const palmClearance = 0.0155 * headScaleX;
    const mode = armIK.mode || 'hold';

    /**
     * Evaluate Dynamic Surface-Tangent Contact on the live head ellipsoid + mask shell thickness:
     * - azimRad: 0 = front nose (+Z), PI/2 = ear/side (±X), PI = back nape (-Z)
     * - elevRad: vertical elevation angle (-PI/3..+PI/3)
     * - shellThick: active mask shell thickness (wood ~0.006m, rubber ~0.003m)
     * - clearance: palm/finger thickness offset (0.012-0.018m)
     * - normalPull: outward prying/pulling travel along surface normal (>= 0, never negative!)
     * - fingerTiltRad: tangent pitch tilt along the azimuth direction
     * - pryRollRad: subtle wrist micro-rocking oscillation during prying
     * Includes 3-point wrist/palm/fingertip ellipsoid non-penetration verification.
     */
    const evalEllipsoidTangentContact = (
      sideSign,
      azimRad,
      elevRad,
      shellThick,
      clearance,
      normalPull,
      fingerTiltRad,
      pryRollRad,
      outPalm,
      outNorm,
      outFing
    ) => {
      const rx = headRx + shellThick;
      const ry = headRy + shellThick;
      const rz = headRz + shellThick;

      const sinA = Math.sin(azimRad);
      const cosA = Math.cos(azimRad);
      const sinE = Math.sin(elevRad);
      const cosE = Math.cos(elevRad);

      const lx = sideSign * rx * sinA * cosE;
      const ly = ry * sinE;
      const lz = rz * cosA * cosE;

      // Exact outward surface normal of the ellipsoid at (lx, ly, lz)
      let nx = (sideSign * sinA * cosE) / Math.max(1e-4, rx);
      let ny = sinE / Math.max(1e-4, ry);
      let nz = (cosA * cosE) / Math.max(1e-4, rz);
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen; ny /= nLen; nz /= nLen;

      _ikSurfPt.copy(_ikHeadPos)
        .addScaledVector(_ikHeadLeft, lx)
        .addScaledVector(_ikHeadUp, ly)
        .addScaledVector(_ikHeadFwd, lz);

      _ikSurfN.copy(_ikHeadLeft).multiplyScalar(nx)
        .addScaledVector(_ikHeadUp, ny)
        .addScaledVector(_ikHeadFwd, nz)
        .normalize();

      // Place palm center strictly outside surface by clearance + non-negative normal pull
      const totalOffset = Math.max(0.012 * headScaleX, clearance) + Math.max(0, normalPull);
      outPalm.copy(_ikSurfPt).addScaledVector(_ikSurfN, totalOffset);

      // Azimuthal tangent pointing toward the back of the head around the skull
      _ikSurfTan.copy(_ikHeadLeft).multiplyScalar(sideSign * cosA)
        .addScaledVector(_ikHeadFwd, -sinA)
        .normalize();

      // Base finger direction lies strictly in the ellipsoid tangent plane (headUp tilted along azimuth tangent)
      outFing.copy(_ikHeadUp).multiplyScalar(Math.cos(fingerTiltRad))
        .addScaledVector(_ikSurfTan, Math.sin(fingerTiltRad));
      outFing.addScaledVector(_ikSurfN, -outFing.dot(_ikSurfN));
      if (outFing.lengthSq() < 1e-6) outFing.copy(_ikHeadUp);
      outFing.normalize();

      // Palm faces strictly inward along -surfaceNormal (flush tangent contact!)
      outNorm.copy(_ikSurfN).negate();

      // Apply subtle wrist prying micro-rocking around the finger/tangent axis (clamped safe)
      if (Math.abs(pryRollRad) > 1e-4) {
        _ikPryQuat.setFromAxisAngle(outFing, clamp(pryRollRad, -0.24, 0.24));
        outNorm.applyQuaternion(_ikPryQuat).normalize();
      }

      // 3-Point Non-Penetration Verification (wrist, palm, fingertip) against head+shell ellipsoid
      const safeRx = rx + 0.008 * headScaleX;
      const safeRy = ry + 0.008 * headScaleY;
      const safeRz = rz + 0.008 * headScaleX;
      const probeOffsets = [-0.054 * headScaleX, 0.0, 0.054 * headScaleX];
      let minEllipR = 999;
      for (let pi = 0; pi < probeOffsets.length; pi++) {
        _ikProbePt.copy(outPalm).addScaledVector(outFing, probeOffsets[pi]);
        _ikRelHead.subVectors(_ikProbePt, _ikHeadPos);
        const px = _ikRelHead.dot(_ikHeadLeft) / safeRx;
        const py = _ikRelHead.dot(_ikHeadUp) / safeRy;
        const pz = _ikRelHead.dot(_ikHeadFwd) / safeRz;
        const er = Math.sqrt(px * px + py * py + pz * pz);
        if (er < minEllipR) minEllipR = er;
      }
      if (minEllipR < 1.025) {
        const pushM = (1.025 - minEllipR) * Math.max(safeRx, safeRz) + 0.003 * headScaleX;
        outPalm.addScaledVector(_ikSurfN, pushM);
      }
    };

    let poleOutL = 0.25;
    let poleDownL = -0.46;
    let poleFwdL = 0.34;
    let poleOutR = 0.25;
    let poleDownR = -0.46;
    let poleFwdR = 0.34;

    if (mode === 'hold' || mode === 'suction') {
      const liftT = clamp(armIK.liftT ?? 0, 0, 1);
      const suctionT = clamp(armIK.suctionT ?? 0, 0, 1);
      const sinkT = clamp(armIK.sinkT ?? 0, 0, 1);
      const tugL = mode === 'suction' ? clamp(armIK.tugL ?? 0, -1, 1) : 0;
      const tugR = mode === 'suction' ? clamp(armIK.tugR ?? 0, -1, 1) : 0;
      const pryOscL = mode === 'suction' ? clamp(armIK.pryOscL ?? 0, -1, 1) : 0;
      const pryOscR = mode === 'suction' ? clamp(armIK.pryOscR ?? 0, -1, 1) : 0;

      if (mode === 'hold') {
        poleOutL = poleOutR = 0.28;
        poleDownL = poleDownR = -0.48;
        poleFwdL = poleFwdR = 0.24;
      }

      // Face-fitted prop placement: covers nose (+0.097m), cheeks & brow snugly without protruding past forehead;
      // sinkT presses prop smoothly -1.0cm flush into o_head during 0.55s Z-flatten & crossfade!
      const startDistFwd = 0.270 * headScaleX;
      const startDropY = 0.215 * headScaleY;
      const nearDistFwd = 0.110 * headScaleX;
      const nearDropY = 0.004 * headScaleY;
      const flushDistFwd = (0.061 - 0.010 * sinkT) * headScaleX;
      const flushDropY = 0.006 * headScaleY;

      const curFwd = mode === 'suction'
        ? THREE.MathUtils.lerp(nearDistFwd, flushDistFwd, suctionT)
        : THREE.MathUtils.lerp(startDistFwd, nearDistFwd, liftT);
      const curDrop = mode === 'suction'
        ? THREE.MathUtils.lerp(nearDropY, flushDropY, suctionT)
        : THREE.MathUtils.lerp(startDropY, nearDropY, liftT);

      _ikMaskPos.copy(_ikHeadPos)
        .addScaledVector(_ikHeadFwd, curFwd)
        .addScaledVector(_ikHeadUp, -curDrop);

      const tiltFactor = mode === 'suction' ? 0 : (1.0 - smoothstep(0.15, 0.95, liftT));
      _ikTiltEuler.set(
        THREE.MathUtils.degToRad(-15.0 * tiltFactor),
        THREE.MathUtils.degToRad(3.0 * tiltFactor),
        0
      );
      _ikTiltQuat.setFromEuler(_ikTiltEuler);
      _ikMaskQuat.copy(_ikHeadQuat).multiply(_ikTiltQuat);

      lastSolvedMaskPose.position.copy(_ikMaskPos);
      lastSolvedMaskPose.quaternion.copy(_ikMaskQuat);
      lastSolvedMaskPose.valid = true;

      _ikMaskLeft.set(1, 0, 0).applyQuaternion(_ikMaskQuat).normalize();
      _ikMaskUp.set(0, 1, 0).applyQuaternion(_ikMaskQuat).normalize();
      _ikMaskFwd.set(0, 0, 1).applyQuaternion(_ikMaskQuat).normalize();

      // Symmetric (+x, -x) palm-surface sockets directly on the outer wooden mask rims with 0.0155m finger clearance
      // Ensure palms & wrists NEVER sink inside headRx + palmClearance during suction flush!
      const rimClearX = Math.max(maskHalfW + 0.0145 * headScaleX, (headRx + 0.010 * headScaleX + palmClearance) * (mode === 'suction' ? suctionT : 0));
      const rimZ = (0.008 + 0.006 * (1 - sinkT)) * headScaleX;
      const rimY = -0.008 * headScaleY;
      const pullOutL = (0.006 * Math.max(0, tugL) + 0.009 * Math.max(0, pryOscL)) * headScaleX;
      const pullOutR = (0.006 * Math.max(0, tugR) + 0.009 * Math.max(0, pryOscR)) * headScaleX;
      const pullFwdL = (0.010 * Math.max(0, tugL) + 0.005 * Math.max(0, pryOscL)) * headScaleX;
      const pullFwdR = (0.010 * Math.max(0, tugR) + 0.005 * Math.max(0, pryOscR)) * headScaleX;

      _ikPalmL.copy(_ikMaskPos)
        .addScaledVector(_ikMaskLeft, rimClearX + pullOutL)
        .addScaledVector(_ikMaskUp, rimY)
        .addScaledVector(_ikMaskFwd, rimZ + pullFwdL);
      _ikPalmR.copy(_ikMaskPos)
        .addScaledVector(_ikMaskLeft, -(rimClearX + pullOutR))
        .addScaledVector(_ikMaskUp, rimY)
        .addScaledVector(_ikMaskFwd, rimZ + pullFwdR);

      // Palms face strictly tangent against the wooden mask rims with subtle pry rock
      _ikNormL.copy(_ikMaskLeft).multiplyScalar(-0.92).addScaledVector(_ikMaskFwd, -0.39 + 0.10 * pryOscL).normalize();
      _ikNormR.copy(_ikMaskLeft).multiplyScalar(0.92).addScaledVector(_ikMaskFwd, -0.39 + 0.10 * pryOscR).normalize();
      _ikFingL.copy(_ikMaskUp).addScaledVector(_ikMaskFwd, -0.14).normalize();
      _ikFingR.copy(_ikMaskUp).addScaledVector(_ikMaskFwd, -0.14).normalize();
    } else if (mode === 'creep') {
      // Dynamic Surface-Tangent Contact on live head ellipsoid + wood shell thickness
      // Includes Prying Rhythm (micro-oscillation + 0.008-0.014m normal pull) & 1-2 Behind-Ear/Nape Chase Reaches!
      const wp = clamp(armIK.wrapProgress ?? 0.20, 0, 1);
      const climbL = clamp(armIK.climbL ?? wp, 0, 1);
      const climbR = clamp(armIK.climbR ?? wp, 0, 1);
      const tugL = clamp(armIK.tugL ?? 0, -1, 1);
      const tugR = clamp(armIK.tugR ?? 0, -1, 1);
      const pryL = clamp(armIK.pryL ?? 0, -1, 1);
      const pryR = clamp(armIK.pryR ?? 0, -1, 1);
      const pryOscL = clamp(armIK.pryOscL ?? 0, -1, 1);
      const pryOscR = clamp(armIK.pryOscR ?? 0, -1, 1);
      const chaseBackL = clamp(armIK.chaseBackL ?? 0, 0, 1);
      const chaseBackR = clamp(armIK.chaseBackR ?? 0, 0, 1);

      // Dynamic elbow poles widen cleanly as hands chase behind ears so forearms NEVER clip temples/cheeks
      poleOutL = 0.26 + 0.12 * climbL + 0.14 * chaseBackL;
      poleDownL = -0.46 + 0.16 * climbL + 0.12 * chaseBackL;
      poleFwdL = 0.34 - 0.08 * climbL - 0.14 * chaseBackL;
      poleOutR = 0.26 + 0.12 * climbR + 0.14 * chaseBackR;
      poleDownR = -0.46 + 0.16 * climbR + 0.12 * chaseBackR;
      poleFwdR = 0.34 - 0.08 * climbR - 0.14 * chaseBackR;

      // Keep sculpted prop smoothly flattening & melting into o_head during the 0.55s Zero-Pop overlap
      if (armIK.showPropOverlap) {
        const sinkT = clamp(armIK.sinkT ?? 1, 0, 1);
        const flushDistFwd = (0.061 - 0.010 * sinkT) * headScaleX;
        const flushDropY = 0.006 * headScaleY;
        _ikMaskPos.copy(_ikHeadPos)
          .addScaledVector(_ikHeadFwd, flushDistFwd)
          .addScaledVector(_ikHeadUp, -flushDropY);
        _ikMaskQuat.copy(_ikHeadQuat);
        lastSolvedMaskPose.position.copy(_ikMaskPos);
        lastSolvedMaskPose.quaternion.copy(_ikMaskQuat);
        lastSolvedMaskPose.valid = true;
      }

      const woodShellThick = (0.0055 * (1.0 - 0.35 * smoothstep(0.80, 1.0, wp))) * headScaleX;

      const evalCreepTangent = (sideSign, climbU, tug, pry, pryOsc, chaseBack, outPalm, outNorm, outFing) => {
        const tMid = smootherstep(0.28, 0.70, climbU);
        const tHigh = smootherstep(0.68, 0.98, climbU);

        // Azimuth sweeps from lower cheek/jaw (~48 deg) -> temple (~72 deg) -> ear (~92 deg) -> behind-ear/occiput chase (~130 deg)
        const baseAzimDeg = 48.0 * (1 - tMid) + 74.0 * tMid * (1 - tHigh) + 94.0 * tHigh;
        const azimRad = THREE.MathUtils.degToRad(clamp(baseAzimDeg + 38.0 * chaseBack, 42.0, 134.0));

        // Elevation climbs from lower cheek (-14 deg) -> temple (+18 deg) -> behind-ear/back-head (+6 deg)
        const baseElevDeg = ((-14.0) * (1 - tMid) + 18.0 * tMid) * (1 - tHigh) + (12.0 - 10.0 * chaseBack) * tHigh;
        const elevRad = THREE.MathUtils.degToRad(baseElevDeg);

        // Prying normal pull: 0.008-0.015m outward micro-oscillation then snaps back flush onto mask edge!
        const pryNormalPull = (0.006 * Math.max(0, tug) + 0.004 * Math.max(0, pry) + 0.011 * Math.max(0, pryOsc)) * headScaleX;
        const fingerTiltRad = THREE.MathUtils.degToRad(14.0 + 18.0 * tHigh + 26.0 * chaseBack);
        const pryRollRad = sideSign * (0.14 * pryOsc + 0.06 * pry);

        evalEllipsoidTangentContact(
          sideSign,
          azimRad,
          elevRad,
          woodShellThick,
          palmClearance,
          pryNormalPull,
          fingerTiltRad,
          pryRollRad,
          outPalm,
          outNorm,
          outFing
        );
      };

      evalCreepTangent(1, climbL, tugL, pryL, pryOscL, chaseBackL, _ikPalmL, _ikNormL, _ikFingL);
      evalCreepTangent(-1, climbR, tugR, pryR, pryOscR, chaseBackR, _ikPalmR, _ikNormR, _ikFingR);
    } else if (mode === 'peel_nape') {
      // Take-Off Phase 1: Both hands arc cleanly around the sides of the head to grip the back nape rubber seam
      const reachT = clamp(armIK.reachT ?? 0, 0, 1);
      const azimRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(66.0, 136.0, reachT));
      const elevRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-10.0, -18.0, reachT));
      const rubberShellThick = 0.0032 * headScaleX;
      const approachOut = (0.020 * Math.sin(reachT * Math.PI)) * headScaleX;

      // Forward-outward elbow pole keeps upper arm strictly inside Chest-Space Reach Cone while forearm reaches nape!
      poleOutL = poleOutR = THREE.MathUtils.lerp(0.32, 0.44, reachT);
      poleDownL = poleDownR = THREE.MathUtils.lerp(-0.42, -0.32, reachT);
      poleFwdL = poleFwdR = THREE.MathUtils.lerp(0.28, 0.24, reachT);

      const fingerTiltRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(16.0, 42.0, reachT));
      evalEllipsoidTangentContact(1, azimRad, elevRad, rubberShellThick, palmClearance, approachOut, fingerTiltRad, 0, _ikPalmL, _ikNormL, _ikFingL);
      evalEllipsoidTangentContact(-1, azimRad, elevRad, rubberShellThick, palmClearance, approachOut, fingerTiltRad, 0, _ikPalmR, _ikNormR, _ikFingR);
    } else if (mode === 'peel_dual') {
      // Take-Off Phase 2-3: Orange-Peel Dual-Flap Pull (nape 136 deg -> ears 90 deg -> cheeks 45 deg -> front 26 deg)
      const peelL = clamp(armIK.peelL ?? 0, 0, 1);
      const peelR = clamp(armIK.peelR ?? 0, 0, 1);
      const tugOscL = clamp(armIK.tugOscL ?? 0, -1, 1);
      const tugOscR = clamp(armIK.tugOscR ?? 0, -1, 1);
      const rubberShellThick = 0.0032 * headScaleX;

      const evalPeelSide = (sideSign, peelU, tugOsc, outPalm, outNorm, outFing) => {
        const azimRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(136.0, 26.0, peelU));
        const elevRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(-18.0, -3.0, smootherstep(0.0, 0.85, peelU)));
        // Radial peel flare: pulls rubber flap outward away from skull while sweeping forward!
        const peelFlare = (0.008 + 0.036 * Math.sin(peelU * Math.PI * 0.92) + 0.018 * smootherstep(0.68, 1.0, peelU) + 0.006 * Math.max(0, tugOsc)) * headScaleX;
        const fingerTiltRad = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(42.0, 10.0, peelU));
        const pryRollRad = sideSign * (0.12 * Math.sin(peelU * Math.PI) + 0.08 * tugOsc);

        evalEllipsoidTangentContact(
          sideSign,
          azimRad,
          elevRad,
          rubberShellThick,
          palmClearance,
          peelFlare,
          fingerTiltRad,
          pryRollRad,
          outPalm,
          outNorm,
          outFing
        );
      };

      poleOutL = THREE.MathUtils.lerp(0.44, 0.30, peelL);
      poleDownL = THREE.MathUtils.lerp(-0.32, -0.44, peelL);
      poleFwdL = THREE.MathUtils.lerp(0.24, 0.30, peelL);
      poleOutR = THREE.MathUtils.lerp(0.44, 0.30, peelR);
      poleDownR = THREE.MathUtils.lerp(-0.32, -0.44, peelR);
      poleFwdR = THREE.MathUtils.lerp(0.24, 0.30, peelR);

      evalPeelSide(1, peelL, tugOscL, _ikPalmL, _ikNormL, _ikFingL);
      evalPeelSide(-1, peelR, tugOscR, _ikPalmR, _ikNormR, _ikFingR);
    } else if (mode === 'peel_merge') {
      // Take-Off Phase 4-5: Dual rubber flaps shrink & merge into a single mask sheet held in front of face -> morph -> lower
      const mergeT = clamp(armIK.mergeT ?? 0, 0, 1);
      const lowerT = clamp(armIK.lowerT ?? 0, 0, 1);

      poleOutL = poleOutR = 0.28;
      poleDownL = poleDownR = -0.48;
      poleFwdL = poleFwdR = 0.26;

      // Mask pulls cleanly forward from face (0.125m -> 0.235m) and drops gently during lowerT
      const fwdDist = THREE.MathUtils.lerp(0.125, 0.235, mergeT) * headScaleX;
      const dropDist = (THREE.MathUtils.lerp(0.008, 0.055, mergeT) + 0.145 * lowerT) * headScaleY;

      _ikMaskPos.copy(_ikHeadPos)
        .addScaledVector(_ikHeadFwd, fwdDist)
        .addScaledVector(_ikHeadUp, -dropDist);

      _ikTiltEuler.set(
        THREE.MathUtils.degToRad(-8.0 * mergeT - 14.0 * lowerT),
        0,
        0
      );
      _ikTiltQuat.setFromEuler(_ikTiltEuler);
      _ikMaskQuat.copy(_ikHeadQuat).multiply(_ikTiltQuat);

      lastSolvedMaskPose.position.copy(_ikMaskPos);
      lastSolvedMaskPose.quaternion.copy(_ikMaskQuat);
      lastSolvedMaskPose.valid = true;

      _ikMaskLeft.set(1, 0, 0).applyQuaternion(_ikMaskQuat).normalize();
      _ikMaskUp.set(0, 1, 0).applyQuaternion(_ikMaskQuat).normalize();
      _ikMaskFwd.set(0, 0, 1).applyQuaternion(_ikMaskQuat).normalize();

      // Both hands grip left & right outer rims of the single mask sheet with exact 0.014m finger clearance
      const rimX = maskHalfW + 0.0135 * headScaleX + 0.018 * (1.0 - mergeT) * headScaleX;
      const rimY = -0.008 * headScaleY;
      const rimZ = 0.006 * headScaleX;

      _ikPalmL.copy(_ikMaskPos)
        .addScaledVector(_ikMaskLeft, rimX)
        .addScaledVector(_ikMaskUp, rimY)
        .addScaledVector(_ikMaskFwd, rimZ);
      _ikPalmR.copy(_ikMaskPos)
        .addScaledVector(_ikMaskLeft, -rimX)
        .addScaledVector(_ikMaskUp, rimY)
        .addScaledVector(_ikMaskFwd, rimZ);

      _ikNormL.copy(_ikMaskLeft).multiplyScalar(-0.94).addScaledVector(_ikMaskFwd, -0.34).normalize();
      _ikNormR.copy(_ikMaskLeft).multiplyScalar(0.94).addScaledVector(_ikMaskFwd, -0.34).normalize();
      _ikFingL.copy(_ikMaskUp).addScaledVector(_ikMaskFwd, -0.16).normalize();
      _ikFingR.copy(_ikMaskUp).addScaledVector(_ikMaskFwd, -0.16).normalize();
    } else if (mode === 'peel') {
      // Legacy single-hand fallback
      const peelT = clamp(armIK.peelT ?? 0, 0, 1);
      const peelOut = (faceHalfW * 0.94 + 0.165 * peelT);
      const peelFwd = (0.062 + 0.215 * peelT) * headScaleX;
      const peelDown = (0.012 + 0.095 * peelT) * headScaleY;

      _ikPalmR.copy(_ikHeadPos)
        .addScaledVector(_ikHeadLeft, -peelOut)
        .addScaledVector(_ikHeadUp, -peelDown)
        .addScaledVector(_ikHeadFwd, peelFwd);

      _ikNormR.copy(_ikHeadLeft).multiplyScalar(0.92).addScaledVector(_ikHeadFwd, -0.38).normalize();
      _ikFingR.copy(_ikHeadUp).multiplyScalar(0.94).addScaledVector(_ikHeadFwd, -0.24).normalize();

      _ikTiltEuler.set(THREE.MathUtils.degToRad(-12 * peelT), THREE.MathUtils.degToRad(28 * peelT), THREE.MathUtils.degToRad(-8 * peelT));
      _ikTiltQuat.setFromEuler(_ikTiltEuler);
      _ikMaskQuat.copy(_ikHeadQuat).multiply(_ikTiltQuat);
      _ikMaskLeft.set(1, 0, 0).applyQuaternion(_ikMaskQuat).normalize();
      _ikMaskPos.copy(_ikPalmR).addScaledVector(_ikMaskLeft, maskHalfW * 0.96);

      lastSolvedMaskPose.position.copy(_ikMaskPos);
      lastSolvedMaskPose.quaternion.copy(_ikMaskQuat);
      lastSolvedMaskPose.valid = true;
    }

    // Build per-arm natural forward-down elbow poles (aligns neutral forearm palm ~90% inward -> zero wrist flip!)
    if (bones.upperArmL && armCalibL) {
      if (bones.upperArmL.parent) {
        bones.upperArmL.parent.updateWorldMatrix(true, false);
        _ikPoleL.copy(armCalibL.shoulderSocketInParent).applyMatrix4(bones.upperArmL.parent.matrixWorld);
      } else {
        bones.upperArmL.getWorldPosition(_ikPoleL);
      }
      _ikPoleL.addScaledVector(_ikCharLeft, poleOutL).addScaledVector(_ikCharUp, poleDownL).addScaledVector(_ikCharFwd, poleFwdL);
    }
    if (bones.upperArmR && armCalibR) {
      if (bones.upperArmR.parent) {
        bones.upperArmR.parent.updateWorldMatrix(true, false);
        _ikPoleR.copy(armCalibR.shoulderSocketInParent).applyMatrix4(bones.upperArmR.parent.matrixWorld);
      } else {
        bones.upperArmR.getWorldPosition(_ikPoleR);
      }
      _ikPoleR.addScaledVector(_ikCharLeft, -poleOutR).addScaledVector(_ikCharUp, poleDownR).addScaledVector(_ikCharFwd, poleFwdR);
    }

    // Smooth Exponential Target Damping (one-way filter -> removes all micro-jitter & gives natural human inertia)
    const safeDt = clamp(dt || 1 / 60, 0.001, 0.05);
    if (!ikDampState.active) {
      ikDampState.palmL.copy(_ikPalmL);
      ikDampState.palmR.copy(_ikPalmR);
      ikDampState.normL.copy(_ikNormL);
      ikDampState.normR.copy(_ikNormR);
      ikDampState.fingL.copy(_ikFingL);
      ikDampState.fingR.copy(_ikFingR);
      ikDampState.poleL.copy(_ikPoleL);
      ikDampState.poleR.copy(_ikPoleR);
      ikDampState.active = true;
    } else {
      const aPos = 1.0 - Math.exp(-13.0 * safeDt);
      const aDir = 1.0 - Math.exp(-13.0 * safeDt);
      ikDampState.palmL.lerp(_ikPalmL, aPos);
      ikDampState.palmR.lerp(_ikPalmR, aPos);
      ikDampState.normL.lerp(_ikNormL, aDir).normalize();
      ikDampState.normR.lerp(_ikNormR, aDir).normalize();
      ikDampState.fingL.lerp(_ikFingL, aDir).normalize();
      ikDampState.fingR.lerp(_ikFingR, aDir).normalize();
      ikDampState.poleL.lerp(_ikPoleL, aPos);
      ikDampState.poleR.lerp(_ikPoleR, aPos);
    }

    // Post-damp ellipsoid surface guard: prevents linear lerp chords from ever cutting into head/cheeks during rapid twists!
    if (mode === 'creep' || mode === 'peel_nape' || mode === 'peel_dual') {
      const guardRx = headRx + 0.006 * headScaleX + palmClearance;
      const guardRy = headRy + 0.006 * headScaleY + palmClearance;
      const guardRz = headRz + 0.006 * headScaleX + palmClearance;
      const guardPalm = (pt) => {
        _ikRelHead.subVectors(pt, _ikHeadPos);
        const gx = _ikRelHead.dot(_ikHeadLeft);
        const gy = _ikRelHead.dot(_ikHeadUp);
        const gz = _ikRelHead.dot(_ikHeadFwd);
        const er = Math.sqrt((gx / guardRx) ** 2 + (gy / guardRy) ** 2 + (gz / guardRz) ** 2);
        if (er < 1.02 && er > 1e-4) {
          const scaleOut = 1.02 / er;
          pt.copy(_ikHeadPos)
            .addScaledVector(_ikHeadLeft, gx * scaleOut)
            .addScaledVector(_ikHeadUp, gy * scaleOut)
            .addScaledVector(_ikHeadFwd, gz * scaleOut);
        }
      };
      guardPalm(ikDampState.palmL);
      guardPalm(ikDampState.palmR);
    }

    const txIkOpts = { lockShoulder: true, enforceReachCone: true };
    if (weightL > 1e-4 && bones.upperArmL && armCalibL) {
      elbowAngleL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        ikDampState.palmL, ikDampState.normL, ikDampState.fingL, ikDampState.poleL, weightL, elbowAngleL, safeDt, false, txIkOpts
      );
    }

    if (weightR > 1e-4 && bones.upperArmR && armCalibR) {
      elbowAngleR = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        ikDampState.palmR, ikDampState.normR, ikDampState.fingR, ikDampState.poleR, weightR, elbowAngleR, safeDt, false, txIkOpts
      );
    }

    // Export exact live solved fingertip/palm world sockets for Dual-Flap Rubber Peel attachment (0.000mm lag!)
    if (mode === 'peel_nape' || mode === 'peel_dual' || mode === 'peel_merge') {
      modelRoot.updateMatrixWorld(true);
      const readSolvedTip = (handBone, calib, fallbackPalm, fallbackFing, outPalm, outTip) => {
        if (handBone && calib) {
          handBone.getWorldPosition(_ikHandPosTmp);
          handBone.getWorldQuaternion(_ikHandQuatTmp);
          _ikHandFingTmp.copy(calib.restFingerDir || calib.worldForearmDir).applyQuaternion(_ikHandQuatTmp).normalize();
          const palmDist = (calib.wristToPalmF ?? 0.056) * headScaleX;
          outPalm.copy(_ikHandPosTmp).addScaledVector(_ikHandFingTmp, palmDist);
          outTip.copy(_ikHandPosTmp).addScaledVector(_ikHandFingTmp, palmDist + 0.044 * headScaleX);
        } else {
          outPalm.copy(fallbackPalm);
          outTip.copy(fallbackPalm).addScaledVector(fallbackFing, 0.044 * headScaleX);
        }
      };
      readSolvedTip(bones.handL, armCalibL, ikDampState.palmL, ikDampState.fingL, lastSolvedPeelHands.palmL, lastSolvedPeelHands.tipL);
      readSolvedTip(bones.handR, armCalibR, ikDampState.palmR, ikDampState.fingR, lastSolvedPeelHands.palmR, lastSolvedPeelHands.tipR);
      lastSolvedPeelHands.headPos.copy(_ikHeadPos);
      lastSolvedPeelHands.headQuat.copy(_ikHeadQuat);
      lastSolvedPeelHands.headRx = headRx;
      lastSolvedPeelHands.headRy = headRy;
      lastSolvedPeelHands.headRz = headRz;
      lastSolvedPeelHands.valid = true;
    }

    return { elbowAngleL, elbowAngleR };
  }

  /**
   * Solve exact sagittal-plane 2-Bone Leg IK for Zero-Float Grounded Backward Steps:
   * - Planted foot stays flat on y = 0.000 at its fixed world Z (zero sliding, zero floating)
   * - Swing foot grazes floor (max 0.025-0.035m lift) and alternates cleanly
   * - Returns exact hip vertical drop + per-leg { pitchDeg, kneeDeg, footPitchDeg, rollDeg }
   */
  function solveGroundedStepKinematics(gs) {
    const legScaleY = baseRootScale.y > 1e-5 ? (modelRoot.scale.y / baseRootScale.y) : 1.0;
    const L1L = restLegLenL.L1 * legScaleY;
    const L2L = restLegLenL.L2 * legScaleY;
    const L1R = restLegLenR.L1 * legScaleY;
    const L2R = restLegLenR.L2 * legScaleY;
    const maxLen = Math.min(L1L + L2L, L1R + L2R);

    const env = clamp(gs.activeEnv ?? 1, 0, 1);
    const relZL = (gs.relZL || 0) * env;
    const relZR = (gs.relZR || 0) * env;
    const liftYL = clamp(gs.liftYL || 0, 0, 0.035) * env;
    const liftYR = clamp(gs.liftYR || 0, 0, 0.035) * env;

    // Drop hips just enough so the further-extended planted foot reaches the floor with a natural slight knee bend
    const maxAbsZ = Math.max(Math.abs(relZL), Math.abs(relZR));
    const comfortableReach = maxLen * 0.990;
    const reachY = Math.sqrt(Math.max(0.09, comfortableReach * comfortableReach - maxAbsZ * maxAbsZ));
    const hipDropY = clamp(Math.max(0.012 * env, maxLen - reachY + 0.006 * env), 0, 0.14);

    const solveOneLeg = (L1, L2, dz, liftY) => {
      const restH = L1 + L2;
      const dy = clamp(restH - hipDropY - liftY, 0.25, restH * 0.995);
      const d = clamp(Math.hypot(dz, dy), Math.abs(L1 - L2) + 0.02, restH * 0.995);
      const cosKnee = clamp((L1 * L1 + L2 * L2 - d * d) / Math.max(1e-6, 2 * L1 * L2), -1, 1);
      const kneeRad = clamp(Math.PI - Math.acos(cosKnee), 0, THREE.MathUtils.degToRad(46.0));
      const alpha = Math.atan2(dz, dy);
      const cosBeta = clamp((L1 * L1 + d * d - L2 * L2) / Math.max(1e-6, 2 * L1 * d), -1, 1);
      const beta = Math.acos(cosBeta);
      const thighPitchRad = clamp(alpha + beta, THREE.MathUtils.degToRad(-24.0), THREE.MathUtils.degToRad(30.0));
      // Exact flat-sole ankle compensation in applyLegPose (which already applies pRad - kRad * 0.85):
      // passing -kRad * 0.15 makes planted sole 100% parallel to y = 0.000!
      const swingToeRelaxDeg = (liftY > 0.002) ? (liftY / 0.030) * 3.5 : 0;
      const footPitchDeg = -THREE.MathUtils.radToDeg(kneeRad) * 0.15 + swingToeRelaxDeg;
      return {
        pitchDeg: THREE.MathUtils.radToDeg(thighPitchRad),
        kneeDeg: THREE.MathUtils.radToDeg(kneeRad),
        footPitchDeg,
        rollDeg: (gs.stanceRollDeg ?? 2.0) * env
      };
    };

    return {
      hipDropY,
      legL: solveOneLeg(L1L, L2L, relZL, liftYL),
      legR: solveOneLeg(L1R, L2R, relZR, liftYR)
    };
  }

  function getSolvedMaskPose() {
    return lastSolvedMaskPose.valid ? lastSolvedMaskPose : null;
  }

  function getSolvedPeelHands() {
    return lastSolvedPeelHands.valid ? lastSolvedPeelHands : null;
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
    modelRoot.scale.copy(baseRootScale);
    modelRoot.position.copy(baseRootPosition);
    lastSolvedMaskPose.valid = false;
    lastSolvedPeelHands.valid = false;
    liveElbowShaderState.bendL = 0;
    liveElbowShaderState.bendR = 0;
  }

  function updateLiveElbowShaderState(elbowAngleL, elbowAngleR) {
    if (!elbowShaderConfig || !bodyMesh) {
      liveElbowShaderState.bendL = 0;
      liveElbowShaderState.bendR = 0;
      return;
    }
    const maxFlexRad = THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.elbowHinge[1]);
    liveElbowShaderState.bendL = clamp((elbowAngleL || 0) / maxFlexRad, 0, 1);
    liveElbowShaderState.bendR = clamp((elbowAngleR || 0) / maxFlexRad, 0, 1);

    modelRoot.updateMatrixWorld(true);
    _elbInvMeshW.copy(bodyMesh.matrixWorld).invert();

    const solveSideDirs = (upB, lowB, handB, outDir, tanDir) => {
      if (!upB || !lowB || !handB) return;
      readLiveGizmoBoneWorld(upB, _elbSL);
      readLiveGizmoBoneWorld(lowB, _elbEL);
      readLiveGizmoBoneWorld(handB, _elbHL);
      _elbU.subVectors(_elbEL, _elbSL);
      _elbF.subVectors(_elbHL, _elbEL);
      if (_elbU.lengthSq() > 1e-8) _elbU.normalize();
      else _elbU.set(0, -1, 0);
      if (_elbF.lengthSq() > 1e-8) _elbF.normalize();
      else _elbF.copy(_elbU);

      // Outer Olecranon bisector in world space: normalize(uW - fW) points away from inner crease toward outer elbow tip
      outDir.subVectors(_elbU, _elbF);
      if (outDir.lengthSq() < 1e-5) {
        outDir.set(0, 0, -1);
      }
      outDir.transformDirection(_elbInvMeshW).normalize();

      // Longitudinal tangent in world space: normalize(uW + fW) points upper-arm -> forearm, orthogonal to outDir
      tanDir.addVectors(_elbU, _elbF);
      if (tanDir.lengthSq() < 1e-5) {
        tanDir.copy(_elbU);
      }
      tanDir.transformDirection(_elbInvMeshW).normalize();
    };

    solveSideDirs(bones.upperArmL, bones.lowerArmL, bones.handL, liveElbowShaderState.liveOutDirL, liveElbowShaderState.liveTanDirL);
    solveSideDirs(bones.upperArmR, bones.lowerArmR, bones.handR, liveElbowShaderState.liveOutDirR, liveElbowShaderState.liveTanDirR);
  }

  function lockProtectedBones(allowTransformShoulderLift = false) {
    // ALL finger bones remain 100% locked at restQuaternion ALWAYS
    for (const fb of fingerBones) {
      const rq = restQuaternions.get(fb);
      const rp = restPositions.get(fb);
      const rs = restScales.get(fb);
      if (rq) fb.quaternion.copy(rq);
      if (rp) fb.position.copy(rp);
      if (rs) fb.scale.copy(rs);
    }
    for (const sb of lockedShoulderBones) {
      // Allow cf_J_Shoulder_L/R for natural Idle clavicle slope & narrow-clamped drag,
      // and allow cf_J_ArmUp01_dam_L/R ONLY for pure axial humeral twist distribution;
      // ALL *_s_* deltoid/shoulder scale-helper bones stay 100% locked at restQuaternion always!
      const isMainShoulder = (sb === bones.shoulderL || sb === bones.shoulderR);
      const isUpperArmRoll = (sb === bones.armUpRoll1L || sb === bones.armUpRoll1R);
      if (isMainShoulder && (armProfile.shoulderShareDeg > 0 || allowTransformShoulderLift)) {
        continue;
      }
      if (isUpperArmRoll) {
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

  // Shortest signed angle difference in [-PI, PI]
  function shortestAngleDelta(fromRad, toRad) {
    let d = (toRad - fromRad) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  function easeInOutQuint(t) {
    const u = clamp(t, 0, 1);
    return u * u * u * (u * (u * 6 - 15) + 10);
  }

  // Reusable scratch vectors for stateless preset pose IK & walk cycle (zero per-frame allocations)
  const _pCharLeft = new THREE.Vector3();
  const _pCharUp = new THREE.Vector3();
  const _pCharFwd = new THREE.Vector3();
  const _pQ = new THREE.Quaternion();
  const _pOrigin = new THREE.Vector3();
  const _pPalmL = new THREE.Vector3();
  const _pPalmR = new THREE.Vector3();
  const _pInL = new THREE.Vector3();
  const _pInR = new THREE.Vector3();
  const _pFingL = new THREE.Vector3();
  const _pFingR = new THREE.Vector3();
  const _pPoleL = new THREE.Vector3();
  const _pPoleR = new THREE.Vector3();
  const _pTmp = new THREE.Vector3();
  const _pHeadW = new THREE.Vector3();
  const _pShL = new THREE.Vector3();
  const _pShR = new THREE.Vector3();

  // Cache rest torso reference Z values in world meters for accurate per-GLB forward clearance
  const _restBustRefZ = (() => {
    const lm = restLandmarks || {};
    return Number.isFinite(lm.bustMaxZ) ? lm.bustMaxZ : (totalHeight * 0.068);
  })();
  const _restHipFrontZ = (() => {
    const lm = restLandmarks || {};
    const cz = Number.isFinite(lm.hipCenterZ) ? lm.hipCenterZ : 0;
    const hd = Number.isFinite(lm.hipHalfD) ? lm.hipHalfD : (totalHeight * 0.058);
    return cz + hd;
  })();

  function getBoneWorldBasis(role, outLeft, outUp, outFwd) {
    const b = typeof role === 'string' ? bones[role] : role;
    const bs = typeof role === 'string' ? boneBasis[role] : null;
    if (b && bs?.invRestWorldQuat) {
      b.getWorldQuaternion(_pQ);
      _pQ.multiply(bs.invRestWorldQuat).normalize();
    } else {
      _pQ.copy(modelRoot.quaternion);
    }
    outLeft.set(1, 0, 0).applyQuaternion(_pQ).normalize();
    outUp.set(0, 1, 0).applyQuaternion(_pQ).normalize();
    outFwd.set(0, 0, 1).applyQuaternion(_pQ).normalize();
  }

  function applyLegAnglesRaw(sideTag, pitchDeg, rollDeg, yawDeg, kneeDeg, footPitchDeg, footYawDeg, footRollDeg, allowKneelRange = false) {
    const upKey = sideTag === 'L' ? 'upperLegL' : 'upperLegR';
    const up01Key = sideTag === 'L' ? 'legUp01L' : 'legUp01R';
    const up02Key = sideTag === 'L' ? 'legUp02L' : 'legUp02R';
    const up03Key = sideTag === 'L' ? 'legUp03L' : 'legUp03R';
    const lowKey = sideTag === 'L' ? 'lowerLegL' : 'lowerLegR';
    const rollKey = sideTag === 'L' ? 'legLowRollL' : 'legLowRollR';
    const ftKey = sideTag === 'L' ? 'footL' : 'footR';
    const sign = sideTag === 'L' ? 1 : -1;

    const minLegP = allowKneelRange ? -45.0 : ANATOMICAL_JOINT_LIMITS.legPitch[0];
    const maxLegP = allowKneelRange ? 125.0 : ANATOMICAL_JOINT_LIMITS.legPitch[1];
    const minFootP = allowKneelRange ? -75.0 : ANATOMICAL_JOINT_LIMITS.footPitch[0];
    const maxFootP = allowKneelRange ? 75.0 : ANATOMICAL_JOINT_LIMITS.footPitch[1];

    const pRad = THREE.MathUtils.degToRad(clamp(pitchDeg, minLegP, maxLegP));
    const rRad = THREE.MathUtils.degToRad(clamp(rollDeg, ANATOMICAL_JOINT_LIMITS.legRoll[0], ANATOMICAL_JOINT_LIMITS.legRoll[1])) * sign;
    const yRad = THREE.MathUtils.degToRad(clamp(yawDeg, ANATOMICAL_JOINT_LIMITS.legYaw[0], ANATOMICAL_JOINT_LIMITS.legYaw[1]));
    const kRad = clamp(
      THREE.MathUtils.degToRad(kneeDeg),
      THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.kneeHinge[0]),
      THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.kneeHinge[1])
    );
    const fPitchRad = THREE.MathUtils.degToRad(clamp(footPitchDeg, minFootP, maxFootP));
    const fYawRad = THREE.MathUtils.degToRad(clamp(footYawDeg, ANATOMICAL_JOINT_LIMITS.footYaw[0], ANATOMICAL_JOINT_LIMITS.footYaw[1]));
    const fRollRad = THREE.MathUtils.degToRad(clamp(footRollDeg, ANATOMICAL_JOINT_LIMITS.footRoll[0], ANATOMICAL_JOINT_LIMITS.footRoll[1]));

    if (bones[upKey] && boneBasis[upKey]) {
      if (Math.abs(pRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].right, -pRad);
      if (Math.abs(rRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].fwd, rRad);
      if (Math.abs(yRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].up, yRad);
      if (bonePivots[upKey]) applyBonePivotCompensation(bones[upKey], bonePivots[upKey]);
    }
    if (Math.abs(yRad) > 1e-4) {
      const thighStages = [[up01Key, -0.58], [up02Key, -0.30], [up03Key, -0.10]];
      for (const [key, counterRatio] of thighStages) {
        if (bones[key] && boneBasis[key]) {
          applyAdditiveAxisAngle(bones[key], boneBasis[key].up, yRad * counterRatio);
          if (bonePivots[key]) applyBonePivotCompensation(bones[key], bonePivots[key]);
        }
      }
    }
    if (bones[lowKey] && boneBasis[lowKey] && kRad > 1e-4) {
      applyAdditiveAxisAngle(bones[lowKey], boneBasis[lowKey].right, kRad);
      if (bonePivots[lowKey]) applyBonePivotCompensation(bones[lowKey], bonePivots[lowKey]);
    }
    const hasLegRoll = !!(bones[rollKey] && boneBasis[rollKey]);
    const shinTwistRad = hasLegRoll ? fYawRad * 0.45 : 0;
    const footYawRemRad = hasLegRoll ? fYawRad * 0.55 : fYawRad;
    if (hasLegRoll && Math.abs(shinTwistRad) > 1e-4) {
      applyAdditiveAxisAngle(bones[rollKey], boneBasis[rollKey].up, shinTwistRad);
      if (bonePivots[rollKey]) applyBonePivotCompensation(bones[rollKey], bonePivots[rollKey]);
    }
    if (bones[ftKey] && boneBasis[ftKey]) {
      const levelComp = allowKneelRange ? fPitchRad : (pRad - kRad * 0.85 + fPitchRad);
      if (Math.abs(levelComp) > 1e-4) {
        applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].right, clamp(levelComp, THREE.MathUtils.degToRad(minFootP), THREE.MathUtils.degToRad(maxFootP)));
      }
      if (Math.abs(footYawRemRad) > 1e-4) {
        applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].up, clamp(footYawRemRad, THREE.MathUtils.degToRad(-30.0), THREE.MathUtils.degToRad(30.0)));
      }
      const netFootRoll = -rRad * 0.7 + fRollRad;
      if (Math.abs(netFootRoll) > 1e-4) {
        applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].fwd, clamp(netFootRoll, THREE.MathUtils.degToRad(-18.0), THREE.MathUtils.degToRad(18.0)));
      }
      if (bonePivots[ftKey]) applyBonePivotCompensation(bones[ftKey], bonePivots[ftKey]);
    }
    return kRad;
  }

  /**
   * Pure stateless procedural walk cycle overlay (zero foot slide when phase = distance / stride * 2*PI).
   * Blended smoothly by speedNorm in [0, 1].
   */
  function applyWalkCycleOverlay(walkPhase, speedNorm, elbowAngleL, elbowAngleR) {
    const s = clamp(speedNorm, 0, 1);
    if (s <= 1e-4) return { elbowAngleL, elbowAngleR, kneeAngleL: 0, kneeAngleR: 0 };

    const sinP = Math.sin(walkPhase);
    const cosP = Math.cos(walkPhase);
    const sin2P = Math.sin(walkPhase * 2);

    // 1. Pelvis bounce, sway, roll & counter-yaw
    if (bones.hips && boneBasis.hips) {
      applyAdditiveAxisAngle(bones.hips, boneBasis.hips.fwd, THREE.MathUtils.degToRad(sinP * 3.8 * s));
      applyAdditiveAxisAngle(bones.hips, boneBasis.hips.up, THREE.MathUtils.degToRad(-cosP * 5.2 * s));
      applyAdditiveAxisAngle(bones.hips, boneBasis.hips.right, THREE.MathUtils.degToRad(2.2 * s));
      if (bonePivots.hips) applyBonePivotCompensation(bones.hips, bonePivots.hips);
      if (bones.hips.parent) {
        const bobY = (-0.014 + 0.012 * Math.abs(sinP)) * s;
        const swayX = sinP * 0.016 * s;
        const offLocal = worldMeterVecToParentLocal(bones.hips, _pTmp.set(swayX, bobY, 0));
        bones.hips.position.add(offLocal);
      }
    }

    // 2. Counter-rotating upper torso (natural runway/casual balance)
    const spineCounterYaw = THREE.MathUtils.degToRad(cosP * 5.8 * s);
    const spineCounterRoll = THREE.MathUtils.degToRad(-sinP * 2.6 * s);
    if (bones.spine01 && boneBasis.spine01) {
      applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.up, spineCounterYaw * 0.35);
      applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.fwd, spineCounterRoll * 0.5);
      if (bonePivots.spine01) applyBonePivotCompensation(bones.spine01, bonePivots.spine01);
    }
    if (bones.spine02 && boneBasis.spine02) {
      applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.up, spineCounterYaw * 0.40);
      applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.fwd, spineCounterRoll * 0.35);
      if (bonePivots.spine02) applyBonePivotCompensation(bones.spine02, bonePivots.spine02);
    }
    if (bones.spine03 && boneBasis.spine03) {
      applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.up, spineCounterYaw * 0.25);
      applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.fwd, spineCounterRoll * 0.15);
      if (bonePivots.spine03) applyBonePivotCompensation(bones.spine03, bonePivots.spine03);
    }

    // 3. Legs: synchronized swing & stance phases (L = phase, R = phase + PI)
    const solveWalkLeg = (ph) => {
      const sp = Math.sin(ph);
      const cp = Math.cos(ph);
      // Thigh swings forward (+23 deg) on swing, extends back (-15 deg) on push-off
      const pitchDeg = (sp * 19.0 + 3.5) * s;
      // Knee flexes strongly (+46 deg) during mid-swing (cp > 0), stays nearly straight (+5 deg) at stance
      const swingLift = Math.max(0, cp);
      const heelFlex = Math.max(0, -sp) * 14.0;
      const kneeDeg = (5.0 + swingLift * 42.0 + heelFlex) * s;
      // Ankle dorsiflexes on heel-strike, plantarflexes on push-off
      const footPitchDeg = (-cp * 12.0 + Math.max(0, -sp) * 10.0) * s;
      return { pitchDeg, kneeDeg, footPitchDeg };
    };
    const wL = solveWalkLeg(walkPhase);
    const wR = solveWalkLeg(walkPhase + Math.PI);
    const kneeAngleL = applyLegAnglesRaw('L', wL.pitchDeg, -1.2 * s, 0, wL.kneeDeg, wL.footPitchDeg, 0, 0, false);
    const kneeAngleR = applyLegAnglesRaw('R', wR.pitchDeg, -1.2 * s, 0, wR.kneeDeg, wR.footPitchDeg, 0, 0, false);

    // 4. Arms: natural counter-swing opposite to legs (R swings forward when L leg forward)
    const swingArm = (side, phaseVal, baseElbow) => {
      const isL = side === 'L';
      const calib = isL ? armCalibL : armCalibR;
      const upper = isL ? bones.upperArmL : bones.upperArmR;
      const lower = isL ? bones.lowerArmL : bones.lowerArmR;
      if (!upper || !lower || !calib) return baseElbow;
      const swingSin = Math.sin(phaseVal);
      const fwdRad = THREE.MathUtils.degToRad((swingSin * 18.0 + 3.0) * s);
      if (calib.localFwdAxis) {
        applyAdditiveAxisAngle(upper, calib.localFwdAxis, fwdRad);
        if (calib.hasPivotOffset) applyBonePivotCompensation(upper, calib.pivotOffsetLocal);
      }
      const addElbow = THREE.MathUtils.degToRad((8.0 + Math.max(0, swingSin) * 14.0) * s);
      const nextElbow = clamp(baseElbow + addElbow, 0, THREE.MathUtils.degToRad(135));
      if (calib.localElbowBendAxis && restQuaternions.has(lower)) {
        _tmpQuat.setFromAxisAngle(calib.localElbowBendAxis, nextElbow);
        lower.quaternion.copy(restQuaternions.get(lower)).multiply(_tmpQuat);
        if (calib.hasElbowPivotOffset) applyBonePivotCompensation(lower, calib.elbowPivotOffsetLocal);
      }
      return nextElbow;
    };

    const nextEL = swingArm('L', walkPhase + Math.PI, elbowAngleL);
    const nextER = swingArm('R', walkPhase, elbowAngleR);
    return { elbowAngleL: nextEL, elbowAngleR: nextER, kneeAngleL, kneeAngleR };
  }

  /**
   * Evaluate scenic circular/oval walk_loop path (starts at (0,0,0), loops safely inside stage,
   * returns to (0,0,0), turns back toward camera yaw=0, and eases smoothly to Idle).
   */
  function stepWalkLoop(dt) {
    if (!walkLoopState.active) return { x: 0, z: 0, yaw: 0, speedNorm: 0, phase: 0, finished: true };
    const prevX = walkLoopState.posX;
    const prevZ = walkLoopState.posZ;
    walkLoopState.elapsed += dt;
    const dur = walkLoopState.duration;
    const tNorm = clamp(walkLoopState.elapsed / dur, 0, 1);

    // Path phase: 0..0.88 walks full smooth closed oval passing through (0, 0, 0); 0.88..1.0 turns cleanly to face camera (yaw=0)
    const walkFrac = 0.88;
    const rx = 0.68;
    const rz = 0.56;
    let x = 0;
    let z = 0;
    let yaw = 0;
    let speedNorm = 0;

    if (tNorm < walkFrac) {
      const u = tNorm / walkFrac;
      // Smooth ease-in at start and ease-out at end so she accelerates/decelerates naturally
      const theta = easeInOutQuint(u) * Math.PI * 2;
      // Closed oval starting & ending at (0, 0) with center at (0, +rz) in front of stage center
      x = Math.sin(theta) * rx;
      z = (1 - Math.cos(theta)) * rz * 0.5;
      // Tangent derivative for natural forward facing yaw
      const dx = Math.cos(theta) * rx;
      const dz = Math.sin(theta) * rz * 0.5;
      const segDist = Math.hypot(x - prevX, z - prevZ);
      // Stride length ~0.92m per full 2*PI cycle -> zero foot slide
      walkLoopState.phase += (segDist / 0.92) * Math.PI * 2;
      const instSpeed = dt > 1e-4 ? (segDist / dt) : 0;
      speedNorm = clamp(instSpeed / 0.88, 0, 1);
      if (Math.hypot(dx, dz) > 1e-4) {
        const targetYaw = Math.atan2(dx, dz);
        if (u < 0.08) {
          yaw = shortestAngleDelta(0, targetYaw) * smoothstep(0, 0.08, u);
        } else if (u > 0.92) {
          const endBlend = smoothstep(0.92, 1.0, u);
          yaw = targetYaw + shortestAngleDelta(targetYaw, 0) * endBlend;
        } else {
          yaw = targetYaw;
        }
      }
    } else {
      x = 0;
      z = 0;
      const turnU = (tNorm - walkFrac) / (1 - walkFrac);
      yaw = walkLoopState.yaw + shortestAngleDelta(walkLoopState.yaw, 0) * smoothstep(0, 1, turnU);
      speedNorm = 0;
      if (tNorm >= 1) {
        yaw = 0;
        walkLoopState.finished = true;
      }
    }

    walkLoopState.posX = x;
    walkLoopState.posZ = z;
    walkLoopState.yaw = yaw;
    return { x, z, yaw, speedNorm, phase: walkLoopState.phase, finished: walkLoopState.finished };
  }

  /**
   * Exact Visible-Mesh Stage-Surface Grounding (stageTopY = 0.000, anti-sink clearance = +0.001):
   * Measures real lowest skinned vertex across visible shoes/knees/shins/forearms/hands
   * (never displaced HS2 toe bones, never hair/hidden meshes).
   * - If minY < STAGE_TOP_Y: instant upward anti-sink clamp so character NEVER sinks below the stage.
   * - If minY > STAGE_TOP_Y: exact pin when pinExactly=true, or smooth exponential settle when continuous.
   */
  function groundKneelingToFloor() {
    modelRoot.updateMatrixWorld(true);
    const minY = measureLowestVisibleContactY();
    if (Number.isFinite(minY) && Math.abs(minY - STAGE_TOP_Y) > 1e-5) {
      modelRoot.position.y -= (minY - STAGE_TOP_Y);
      modelRoot.updateMatrixWorld(true);
    }
  }

  function clampLowestContactToFloor(pinExactly = true, stepDt = 1 / 60) {
    modelRoot.updateMatrixWorld(true);
    const minY = measureLowestVisibleContactY();
    if (!Number.isFinite(minY)) return;
    const diff = minY - STAGE_TOP_Y;
    if (Math.abs(diff) <= 1e-5) return;
    if (pinExactly || diff < 0) {
      // Instant anti-sink clamp (diff < 0) or exact preset pin
      modelRoot.position.y -= diff;
      modelRoot.updateMatrixWorld(true);
    } else {
      // Smooth continuous settle downward to eliminate floating without jarring pops
      const safeDt = clamp(stepDt || (1 / 60), 1 / 240, 0.05);
      const settleAlpha = 1 - Math.exp(-26.0 * safeDt);
      const stepY = diff * settleAlpha;
      modelRoot.position.y -= (Math.abs(diff - stepY) < 0.0004 ? diff : stepY);
      modelRoot.updateMatrixWorld(true);
    }
  }

  /**
   * Pose-Aware Skirt Coverage Solver (Normal pleated skirt + Masked tight skirt):
   * - Restores cf_J_Legsk_* skirt bones and uKneelSkirtPush = 0 in standing poses (0% standing regression).
   * - In kneeling_arch (and Stand<->Kneel transitions), counter-pitches back skirt panels (03/05) over the
   *   buttocks, gently flares side panels (02/06), and applies subtle rear-normal radial clearance so neither
   *   skin nor tights poke through from any 360-degree angle.
   */
  function applyPoseAwareSkirtCoverage() {
    if (!skirtRigState) return;
    if (typeof skirtRigState.ensureSkirtMaterialsHooked === 'function') {
      skirtRigState.ensureSkirtMaterialsHooked();
    }
    const hasChains = skirtRigState.chains && skirtRigState.chains.length > 0;
    const hasUniforms = skirtRigState.pushUniforms && skirtRigState.pushUniforms.length > 0;
    if (!hasChains && !hasUniforms) return;

    // Reset all skirt bones to exact rest pose first
    for (const ch of skirtRigState.chains) {
      for (let i = 0; i < ch.bones.length; i++) {
        const node = ch.bones[i];
        const rq = restQuaternions.get(node.bone);
        const rp = restPositions.get(node.bone);
        if (rq) node.bone.quaternion.copy(rq);
        if (rp) node.bone.position.copy(rp);
        node.bone.scale.copy(node.restScale);
      }
    }

    // Measure live pelvis/hip forward pitch angle from hips up-vector
    modelRoot.updateMatrixWorld(true);
    getBoneWorldBasis(bones.hips ? 'hips' : 'spine01', _pCharLeft, _pCharUp, _pCharFwd);
    const hipPitchDeg = THREE.MathUtils.radToDeg(Math.acos(clamp(_pCharUp.y, -1, 1)));
    const kneelSkirtFactor = smoothstep(22.0, 88.0, hipPitchDeg);

    // Update skirt vertex-shader radial clearance uniform (converted from world meters to local mesh space)
    if (hasUniforms) {
      const worldPushM = (skirtRigState.isTightSkirt ? 0.032 : 0.044) * kneelSkirtFactor;
      const localPush = worldPushM / Math.max(0.01, modelRoot.scale.x || 1.0);
      for (let u = 0; u < skirtRigState.pushUniforms.length; u++) {
        skirtRigState.pushUniforms[u].value = localPush;
      }
    }

    if (kneelSkirtFactor <= 1e-4 || !hasChains) return;

    const isPleated = skirtRigState.isPleatedSkirt || !skirtRigState.isTightSkirt;
    for (const ch of skirtRigState.chains) {
      for (let i = 0; i < ch.bones.length; i++) {
        const node = ch.bones[i];
        if (isPleated) {
          // Normal pleated skirt: gentle natural drape (no umbrella/parachute flare!) + radial expansion over hips
          if (ch.role === 'back') {
            const basePitch = (i === 0 ? 14.0 : (i === 1 ? 8.0 : 4.0)) * kneelSkirtFactor;
            const flareSide = 4.0 * ch.sideSign * (i === 0 ? 1.0 : 0.5) * kneelSkirtFactor;
            applyAdditiveAxisAngle(node.bone, node.right, THREE.MathUtils.degToRad(basePitch));
            applyAdditiveAxisAngle(node.bone, node.fwd, THREE.MathUtils.degToRad(flareSide));
            if (i <= 1) {
              const radGrow = (i === 0 ? 0.18 : 0.10) * kneelSkirtFactor;
              node.bone.scale.set(
                node.restScale.x * (1 + radGrow * 0.85),
                node.restScale.y * (1 + radGrow * 0.2),
                node.restScale.z * (1 + radGrow)
              );
            }
          } else if (ch.role === 'side') {
            const outDeg = (i === 0 ? 8.5 : 4.0) * ch.sideSign * kneelSkirtFactor;
            const backBias = (i === 0 ? 5.0 : 2.5) * kneelSkirtFactor;
            applyAdditiveAxisAngle(node.bone, node.fwd, THREE.MathUtils.degToRad(outDeg));
            applyAdditiveAxisAngle(node.bone, node.right, THREE.MathUtils.degToRad(backBias));
            if (i === 0) {
              const sideGrow = 0.13 * kneelSkirtFactor;
              node.bone.scale.set(
                node.restScale.x * (1 + sideGrow),
                node.restScale.y,
                node.restScale.z * (1 + sideGrow * 0.85)
              );
            }
          }
        } else {
          // Masked tight skirt: keep bone rotation neutral (zero fold notches!) with subtle uniform radial expansion
          if (i <= 1) {
            const radGrow = (i === 0 ? 0.085 : 0.05) * kneelSkirtFactor;
            node.bone.scale.set(
              node.restScale.x * (1 + radGrow),
              node.restScale.y,
              node.restScale.z * (1 + radGrow)
            );
          }
        }
      }
    }
    modelRoot.updateMatrixWorld(true);
  }

  // Scratch math objects for zero-GC Smooth Back-Drape Hair Solver
  const _hBoneW = new THREE.Vector3();
  const _hTipW = new THREE.Vector3();
  const _hCurDir = new THREE.Vector3();
  const _hWantDir = new THREE.Vector3();
  const _hCapsA = new THREE.Vector3();
  const _hCapsB = new THREE.Vector3();
  const _hCapsAB = new THREE.Vector3();
  const _hProj = new THREE.Vector3();
  const _hPush = new THREE.Vector3();
  const _hParentQ = new THREE.Quaternion();
  const _hParentQInv = new THREE.Quaternion();
  const _hRestW = new THREE.Quaternion();
  const _hDeltaW = new THREE.Quaternion();
  const _hTargetW = new THREE.Quaternion();

  /**
   * Smooth Spine-Aligned Back/Shoulder Hair Drape (Masked Form Ponytail & Side Locks):
   * - Locks scalp root bones (c_J_hairB_top, N_hair_Root, etc.) and every hair bone's position 100% to rest
   *   so hair NEVER detaches from the skull or explodes.
   * - Main ponytail (sideHint === 0): aligns smoothly along the live upper-back/spine direction with a gentle
   *   shoulder offset so it rests naturally along her back — ZERO chest/corset clipping, ZERO zig-zagging!
   * - Side locks (sideHint !== 0): gentle, strictly monotonic single-curve sweep (ZERO reactive collision bounce,
   *   ZERO lightning-bolt kinks!).
   */
  function applyPoseAwarePonytailDrape() {
    if (!ponytailChains || ponytailChains.length === 0) return;
    modelRoot.updateMatrixWorld(true);

    // 1. Always lock scalp root anchors & every hair bone position 100% to rest (zero skull detachment or stretch!)
    for (let r = 0; r < hairRootBones.length; r++) {
      const rb = hairRootBones[r];
      const rq = restQuaternions.get(rb);
      const rp = restPositions.get(rb);
      if (rq) rb.quaternion.copy(rq);
      if (rp) rb.position.copy(rp);
    }
    for (const chain of ponytailChains) {
      for (let i = 0; i < chain.bones.length; i++) {
        const b = chain.bones[i].bone;
        const rp = restPositions.get(b);
        if (rp) b.position.copy(rp);
      }
    }

    // 2. Measure live torso forward pitch
    getBoneWorldBasis(bones.spine02 ? 'spine02' : 'hips', _pCharLeft, _pCharUp, _pCharFwd);
    const torsoPitchDeg = THREE.MathUtils.radToDeg(Math.acos(clamp(_pCharUp.y, -1, 1)));
    const drapeFactor = smoothstep(25.0, 75.0, torsoPitchDeg);
    if (drapeFactor <= 1e-4) {
      for (const chain of ponytailChains) {
        for (let i = 0; i < chain.bones.length; i++) {
          const rq = restQuaternions.get(chain.bones[i].bone);
          if (rq) chain.bones[i].bone.quaternion.copy(rq);
        }
      }
      modelRoot.updateMatrixWorld(true);
      return;
    }

    // 3. Compute smooth upper-back spine direction (from spine03/neck toward hips, slightly lifted & shifted off-center)
    //    so the high ponytail glides smoothly ALONG her back/shoulder instead of diving down into her chest/corset!
    if (bones.hips) getAlignedBoneWorldPos(bones.hips, _hCapsA);
    else _hCapsA.set(0, totalHeight * 0.50, 0);
    if (bones.spine03) getAlignedBoneWorldPos(bones.spine03, _hCapsB);
    else if (bones.neck) getAlignedBoneWorldPos(bones.neck, _hCapsB);
    else _hCapsB.set(0, totalHeight * 0.78, 0);

    // _hCapsAB points from upper-back (spine03) backward toward hips, lifted slightly above the back surface
    _hCapsAB.subVectors(_hCapsA, _hCapsB);
    if (_hCapsAB.lengthSq() > 1e-6) {
      _hCapsAB.normalize();
    } else {
      _hCapsAB.set(0, 0.12, -0.99).normalize();
    }
    _hWantDir.copy(_hCapsAB)
      .addScaledVector(_pCharLeft, -0.22)
      .add(_hPush.set(0, 0.14, 0))
      .normalize();

    // 4. Apply smooth, cohesive curves per hair chain (ZERO reactive bounce, ZERO zig-zag!)
    for (const chain of ponytailChains) {
      if (chain.sideHint !== 0) {
        // Side locks (hair_left / hair_right): gentle, strictly monotonic outward-back curve (never zig-zags!)
        for (let i = 0; i < chain.bones.length; i++) {
          const node = chain.bones[i];
          const b = node.bone;
          const rq = restQuaternions.get(b);
          const rp = restPositions.get(b);
          if (!rq) continue;
          b.quaternion.copy(rq);
          if (rp) b.position.copy(rp);
          if (i <= 4) {
            const taper = 1.0 - i * 0.18;
            const outDeg = chain.sideHint * 3.8 * taper * drapeFactor;
            const backDeg = 3.2 * taper * drapeFactor;
            applyAdditiveAxisAngle(b, node.fwd, THREE.MathUtils.degToRad(outDeg));
            applyAdditiveAxisAngle(b, node.right, THREE.MathUtils.degToRad(backDeg));
          }
        }
        continue;
      }

      // Main ponytail (hair_ponytail_01..08): smooth progressive alignment along upper back/shoulder
      for (let i = 0; i < chain.bones.length; i++) {
        const node = chain.bones[i];
        const b = node.bone;
        const rq = restQuaternions.get(b);
        const rp = restPositions.get(b);
        if (!rq || !b.parent) continue;

        b.quaternion.copy(rq);
        if (rp) b.position.copy(rp);
        b.parent.updateWorldMatrix(true, false);
        b.updateMatrixWorld(false);

        b.parent.getWorldQuaternion(_hParentQ);
        _hRestW.copy(_hParentQ).multiply(rq).normalize();
        _hCurDir.copy(node.restDirLocal).applyQuaternion(_hRestW).normalize();

        // Smoothly taper tip slightly downward only on the very last segments once well clear of the back
        _hTipW.copy(_hWantDir);
        if (i >= 5) {
          _hTipW.y -= (i - 4) * 0.08;
          _hTipW.normalize();
        }

        const dotDir = clamp(_hCurDir.dot(_hTipW), -1, 1);
        const rawAngle = Math.acos(dotDir);
        const maxJointRad = THREE.MathUtils.degToRad(i === 0 ? 15.0 : (i <= 3 ? 20.0 : 14.0));
        const clampedAngle = Math.min(rawAngle, maxJointRad) * drapeFactor;

        if (clampedAngle > 1e-4 && rawAngle > 1e-4) {
          _hDeltaW.setFromUnitVectors(_hCurDir, _hTipW);
          if (clampedAngle < rawAngle) {
            _tmpQuat.identity();
            _hDeltaW.slerpQuaternions(_tmpQuat, _hDeltaW, clampedAngle / rawAngle);
          }
          _hTargetW.copy(_hDeltaW).multiply(_hRestW).normalize();
          _hParentQInv.copy(_hParentQ).invert();
          b.quaternion.copy(_hParentQInv).multiply(_hTargetW).normalize();
          b.updateMatrixWorld(false);
        }
      }
    }
    modelRoot.updateMatrixWorld(true);
  }

  /**
   * Pure stateless solver for the 4 static anatomical preset poses:
   * - 'shy_cover'      (เขินอาย / ปิดบัง)
   * - 'confident_hips' (ท้าวสะเอวมั่นใจ)
   * - 'model_stretch'  (บิดขี้เกียจโพสนางแบบ)
   * - 'kneeling_arch'  (คุกเข่าแอ่นหลัง — pure human Forearm Puppy Arch pose)
   */
  function applyAnatomicalPresetPose(poseId, elbowAngleL, elbowAngleR) {
    const lm = restLandmarks || {};
    const sm = trueSurfaceMetrics;
    const H = totalHeight || 1.65;
    let outEL = elbowAngleL;
    let outER = elbowAngleR;
    let outKL = 0;
    let outKR = 0;

    const applyTorsoChain = (hipP, hipY, hipR, sp1P, sp1Y, sp1R, sp2P, sp2Y, sp2R, sp3P, sp3Y, sp3R, nkP, nkY, nkR, hdP, hdY, hdR) => {
      const rot = (key, pDeg, yDeg, rDeg) => {
        const b = bones[key];
        const bs = boneBasis[key];
        if (!b || !bs) return;
        if (Math.abs(pDeg) > 1e-4) applyAdditiveAxisAngle(b, bs.right, THREE.MathUtils.degToRad(pDeg));
        if (Math.abs(yDeg) > 1e-4) applyAdditiveAxisAngle(b, bs.up, THREE.MathUtils.degToRad(yDeg));
        if (Math.abs(rDeg) > 1e-4) applyAdditiveAxisAngle(b, bs.fwd, THREE.MathUtils.degToRad(rDeg));
        if (bonePivots[key]) applyBonePivotCompensation(b, bonePivots[key]);
      };
      rot('hips', hipP, hipY, hipR);
      rot('spine01', sp1P, sp1Y, sp1R);
      rot('spine02', sp2P, sp2Y, sp2R);
      rot('spine03', sp3P, sp3Y, sp3R);
      rot('neck', nkP, nkY, nkR);
      rot('head', hdP, hdY, hdR);
    };

    if (poseId === 'shy_cover') {
      // Shy stance: slight inward knees, soft torso hunch, shy head tilt
      applyTorsoChain(
        2.0, -4.0, -2.2,
        1.5, -2.0, 1.5,
        2.0, -2.0, 1.0,
        1.5, -1.5, 0.8,
        3.5, 4.5, -2.5,
        4.5, 6.5, -4.5
      );
      outKL = applyLegAnglesRaw('L', 4.0, -4.2, -5.5, 8.0, 0, 3.0, 0, false);
      outKR = applyLegAnglesRaw('R', 5.5, -4.2, 5.5, 10.0, 0, -3.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      // Right Hand grazing chest surface (0.8-1.2 cm clearance in front of actual bustFrontZ, palm flat facing torso!)
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine02) getAlignedBoneWorldPos(bones.spine02, _pOrigin);
      else _pOrigin.set(0, H * 0.72, 0);
      const bustClearFwd = Math.max(0.065, sm.bustFrontZ - _pOrigin.z) + 0.029;
      _pPalmR.copy(_pOrigin)
        .addScaledVector(_pCharLeft, 0.022 * (H / 1.65))
        .addScaledVector(_pCharUp, sm.bustY - _pOrigin.y)
        .addScaledVector(_pCharFwd, bustClearFwd);
      _pInR.copy(_pCharFwd).multiplyScalar(-1);
      _pFingR.copy(_pCharLeft).multiplyScalar(0.88).addScaledVector(_pCharUp, 0.44).addScaledVector(_pCharFwd, -0.14).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.32).addScaledVector(_pCharUp, -0.26).addScaledVector(_pCharFwd, 0.10);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Left Hand grazing lower front/pelvis surface (0.8-1.2 cm clearance in front of actual pelvisFrontZ, palm flat facing body!)
      getBoneWorldBasis('hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.52, 0);
      const pelvisClearFwd = Math.max(0.055, sm.pelvisFrontZ - _pOrigin.z) + 0.053;
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, -0.010 * (H / 1.65))
        .addScaledVector(_pCharUp, -0.095 * (H / 1.65))
        .addScaledVector(_pCharFwd, pelvisClearFwd);
      _pInL.copy(_pCharFwd).multiplyScalar(-1);
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.46).addScaledVector(_pCharUp, -0.88).addScaledVector(_pCharFwd, -0.10).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.30).addScaledVector(_pCharUp, -0.04).addScaledVector(_pCharFwd, 0.10);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );
    } else if (poseId === 'confident_hips') {
      // Contrapposto stance: weight on Right leg, Left hip popped out, proud chest, chin slightly up
      applyTorsoChain(
        -2.0, 4.0, -4.8,
        -1.6, -2.0, 2.5,
        -2.0, -2.0, 1.8,
        -1.8, -1.5, 0.9,
        -2.0, -2.0, 1.5,
        -2.8, -3.5, 2.5
      );
      outKL = applyLegAnglesRaw('L', 8.5, 5.5, 7.0, 14.0, -4.0, 5.0, 0, false);
      outKR = applyLegAnglesRaw('R', -2.0, -2.0, -3.5, 2.0, 0, -2.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      // Anchor palms snugly to ACTUAL waist vertex contour at cf_J_Spine01 height (0.3-0.8 cm grazing contact!)
      // Elbows lowered 42-48 deg below shoulders so forearms fold cleanly inward onto waist without hitting shoulder limits!
      getBoneWorldBasis(bones.spine01 ? 'spine01' : 'hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine01) getAlignedBoneWorldPos(bones.spine01, _pOrigin);
      else if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.62, 0);

      const waistSurfR = sm.waistHalfW;
      const waistTargetXL = waistSurfR + 0.047; // Exact 0.6-0.8 cm grazing contact on L waist contour
      const waistTargetXR = waistSurfR + 0.025; // Exact 0.6-0.8 cm grazing contact on R waist contour
      const waistYOff = -0.022 * (H / 1.65);
      const waistFwdOff = 0.014 * (H / 1.65);

      // Left hand hugging left waist rim (wrist angled inward, palm & thumb-web pressing waist)
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, waistTargetXL)
        .addScaledVector(_pCharUp, waistYOff)
        .addScaledVector(_pCharFwd, waistFwdOff);
      _pInL.copy(_pCharLeft).multiplyScalar(-0.96).addScaledVector(_pCharUp, -0.26).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.34).addScaledVector(_pCharUp, -0.52).addScaledVector(_pCharFwd, 0.78).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.44).addScaledVector(_pCharUp, -0.22).addScaledVector(_pCharFwd, -0.22);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );

      // Right hand hugging right waist rim
      _pPalmR.copy(_pOrigin)
        .addScaledVector(_pCharLeft, -waistTargetXR)
        .addScaledVector(_pCharUp, waistYOff)
        .addScaledVector(_pCharFwd, waistFwdOff);
      _pInR.copy(_pCharLeft).multiplyScalar(0.96).addScaledVector(_pCharUp, -0.26).normalize();
      _pFingR.copy(_pCharLeft).multiplyScalar(0.34).addScaledVector(_pCharUp, -0.52).addScaledVector(_pCharFwd, 0.78).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.44).addScaledVector(_pCharUp, -0.22).addScaledVector(_pCharFwd, -0.22);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );
    } else if (poseId === 'model_stretch') {
      // Redesigned Graceful Overhead Model Stretch:
      // - S-curve torso tilt (~10 deg), upper-back arch, relaxed 9-deg head tilt looking at camera
      // - Weight firmly on Left leg (poised straight), Right knee softly bent & drawn slightly inward (no wide stiff stance!)
      // - Right arm: elbow bent ~95-110 deg touching behind nape, elbow angled ~15 deg forward (zero hair clip)
      // - Left arm: gracefully arched overhead framing head (45-60 deg elbow bend, relaxed downward/inward wrist — NOT 90-deg straight hand-raise!)
      applyTorsoChain(
        -2.2, -5.0, 5.5,
        -3.2, 5.2, -2.6,
        -3.8, 5.2, -2.4,
        -3.4, 3.8, -2.0,
        -2.5, -3.5, -2.5,
        -3.8, -5.0, -7.2
      );
      outKL = applyLegAnglesRaw('L', -1.5, -1.5, 2.5, 2.0, 0, 2.0, 0, false);
      outKR = applyLegAnglesRaw('R', 9.0, -3.2, -5.0, 16.0, -3.5, -4.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.head) getAlignedBoneWorldPos(bones.head, _pHeadW);
      else _pHeadW.set(0, H * 0.89, 0);
      const headClearBack = (headHairCollider?.rz || lm.headRadiusZ || (H * 0.068)) + 0.056;
      const headClearSide = (headHairCollider?.rx || lm.headRadiusX || (H * 0.058)) + 0.018;

      // Right arm: palm behind RIGHT-BACK of nape (~95-110 deg elbow), elbow angled ~15 deg forward
      _pPalmR.copy(_pHeadW)
        .addScaledVector(_pCharLeft, -headClearSide * 1.42)
        .addScaledVector(_pCharUp, 0.022 * (H / 1.65))
        .addScaledVector(_pCharFwd, -headClearBack);
      _pInR.copy(_pCharFwd).multiplyScalar(0.88).addScaledVector(_pCharLeft, 0.42).normalize();
      _pFingR.copy(_pCharLeft).multiplyScalar(0.62).addScaledVector(_pCharUp, 0.28).addScaledVector(_pCharFwd, -0.73).normalize();
      _pPoleR.copy(_pHeadW).addScaledVector(_pCharLeft, -0.58).addScaledVector(_pCharUp, 0.24).addScaledVector(_pCharFwd, 0.32);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Left arm: graceful curved overhead model frame (elbow ~48-58 deg, wrist softly drooping inward above crown of head!)
      if (bones.upperArmL && armCalibL && bones.upperArmL.parent) {
        bones.upperArmL.parent.updateWorldMatrix(true, false);
        _pShL.copy(armCalibL.shoulderSocketInParent).applyMatrix4(bones.upperArmL.parent.matrixWorld);
      } else {
        _pShL.set(0.16, H * 0.80, 0);
      }
      const armTotalL = (armCalibL?.ikUpperArmLen || 0.26) + (armCalibL?.ikForearmLen || 0.24);
      const armReachL = armTotalL * 0.855; // wrist sits at ~0.83*armTotalL -> ~50-56 deg graceful curved overhead elbow!
      _pPalmL.copy(_pShL)
        .addScaledVector(_pCharLeft, armReachL * 0.08)
        .addScaledVector(_pCharUp, armReachL * 0.96)
        .addScaledVector(_pCharFwd, armReachL * 0.14);
      _pInL.copy(_pCharUp).multiplyScalar(-0.72).addScaledVector(_pCharLeft, -0.55).addScaledVector(_pCharFwd, 0.42).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.62).addScaledVector(_pCharUp, 0.68).addScaledVector(_pCharFwd, 0.38).normalize();
      _pPoleL.copy(_pShL).addScaledVector(_pCharLeft, 0.56).addScaledVector(_pCharUp, 0.42).addScaledVector(_pCharFwd, 0.24);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );
    } else if (poseId === 'kneeling_arch') {
      // Pure Human Yoga / Fashion Model Forearm Puppy Back-Arch:
      // - Knees, shins & plantarflexed shoe insteps/toes (both sneakers and high heels) flush on stageTopY
      // - Hips elevated above vertical thighs; chest & shoulders lowered so elbows, forearms & palms lie flat on stage floor
      // - Neck (-40 deg) & Head (-50 deg) lifted so face looks cleanly toward camera
      applyTorsoChain(
        122.0, 0.0, 0.0,
        -12.0, 0.0, 0.0,
        -9.0, 0.0, 0.0,
        6.0, 0.0, 0.0,
        -40.0, 0.0, 0.0,
        -50.0, 0.0, 0.0
      );
      // Plantarflex feet naturally back along the floor so knees, shins, and shoe insteps/toes share the exact floor plane
      const kneelKneeDeg = isHighHeels ? 91.0 : 87.0;
      const kneelFootPitch = isHighHeels ? 58.0 : 59.0;
      outKL = applyLegAnglesRaw('L', 118.0, 4.0, 0.0, kneelKneeDeg, kneelFootPitch, 0.0, 0.0, true);
      outKR = applyLegAnglesRaw('R', 118.0, 4.0, 0.0, kneelKneeDeg, kneelFootPitch, 0.0, 0.0, true);

      // Pin exact lowest visible mesh contact (knees/shins/shoes) flush to STAGE_TOP_Y (+0.001) BEFORE forearm IK
      groundKneelingToFloor();

      if (bones.upperArmL && armCalibL && bones.upperArmL.parent) {
        bones.upperArmL.parent.updateWorldMatrix(true, false);
        _pShL.copy(armCalibL.shoulderSocketInParent).applyMatrix4(bones.upperArmL.parent.matrixWorld);
      } else {
        _pShL.set(0.15, 0.24, 0.38);
      }
      if (bones.upperArmR && armCalibR && bones.upperArmR.parent) {
        bones.upperArmR.parent.updateWorldMatrix(true, false);
        _pShR.copy(armCalibR.shoulderSocketInParent).applyMatrix4(bones.upperArmR.parent.matrixWorld);
      } else {
        _pShR.set(-0.15, 0.24, 0.38);
      }

      // Compute exact floor-resting elbow & palm positions from this GLB's real arm segment lengths
      // Account for downward IK elbow sag + mesh radius so elbows/hands rest flush on floor without lifting knees
      const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
      const upLenL = (armCalibL?.ikUpperArmLen || 0.25) * armScale;
      const foreLenL = (armCalibL?.ikForearmLen || 0.23) * armScale;
      const upLenR = (armCalibR?.ikUpperArmLen || 0.25) * armScale;
      const foreLenR = (armCalibR?.ikForearmLen || 0.23) * armScale;
      const elbowRestY = STAGE_TOP_Y + (isHighHeels ? 0.024 : 0.042);
      const handFloorY = STAGE_TOP_Y + (isHighHeels ? 0.072 : 0.062);
      const elbowSpreadX = Math.max(0.132, Math.abs(_pShL.x) * 0.96);
      const handSpreadX = Math.max(0.095, elbowSpreadX - 0.036);

      const dyL = Math.max(0.01, _pShL.y - elbowRestY);
      const elbowFwdL = Math.sqrt(Math.max(0.0, upLenL * upLenL - dyL * dyL));
      const handFwdZL = _pShL.z + elbowFwdL + foreLenL * 0.96;

      _pPalmL.set(handSpreadX, handFloorY, handFwdZL);
      _pInL.set(0, -1, 0);
      _pFingL.set(-0.15, 0.28, 0.948).normalize();
      _pPoleL.set(elbowSpreadX + 0.08, -0.06, _pShL.z - 0.04);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );

      const dyR = Math.max(0.01, _pShR.y - elbowRestY);
      const elbowFwdR = Math.sqrt(Math.max(0.0, upLenR * upLenR - dyR * dyR));
      const handFwdZR = _pShR.z + elbowFwdR + foreLenR * 0.96;

      _pPalmR.set(-handSpreadX, handFloorY, handFwdZR);
      _pInR.set(0, -1, 0);
      _pFingR.set(0.15, 0.28, 0.948).normalize();
      _pPoleR.set(-elbowSpreadX - 0.08, -0.06, _pShR.z - 0.04);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Pose-Aware Skirt Coverage & Smooth Back-Drape Hair
      applyPoseAwareSkirtCoverage();
      applyPoseAwarePonytailDrape();
    } else if (poseId === 'lab_skeptic') {
      // Loose crossed arms, slight skeptical head tilt & subtle weight shift
      applyTorsoChain(
        -1.2, 3.0, -2.4,
        -0.8, -1.5, 1.4,
        -0.8, -1.5, 1.0,
        -0.6, -1.0, 0.8,
        1.5, -2.5, 3.2,
        2.0, -4.5, 6.8
      );
      outKL = applyLegAnglesRaw('L', 3.5, 3.0, 4.0, 6.0, 0, 2.5, 0, false);
      outKR = applyLegAnglesRaw('R', -1.0, -1.5, -2.5, 2.0, 0, -1.5, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine02) getAlignedBoneWorldPos(bones.spine02, _pOrigin);
      else _pOrigin.set(0, H * 0.70, 0);
      const bustClearFwd = Math.max(0.068, sm.bustFrontZ - _pOrigin.z) + 0.046;

      // Right forearm loosely crossed below bust toward left ribcage
      _pPalmR.copy(_pOrigin)
        .addScaledVector(_pCharLeft, 0.095 * hScale)
        .addScaledVector(_pCharUp, (sm.bustY - _pOrigin.y) - 0.072 * hScale)
        .addScaledVector(_pCharFwd, bustClearFwd);
      _pInR.copy(_pCharFwd).multiplyScalar(-0.92).addScaledVector(_pCharUp, -0.38).normalize();
      _pFingR.copy(_pCharLeft).multiplyScalar(0.92).addScaledVector(_pCharUp, 0.24).addScaledVector(_pCharFwd, -0.30).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.38).addScaledVector(_pCharUp, -0.24).addScaledVector(_pCharFwd, 0.14);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Left forearm loosely layered slightly forward of right arm toward right elbow/rib
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, -0.095 * hScale)
        .addScaledVector(_pCharUp, (sm.bustY - _pOrigin.y) - 0.048 * hScale)
        .addScaledVector(_pCharFwd, bustClearFwd + 0.028);
      _pInL.copy(_pCharFwd).multiplyScalar(-0.92).addScaledVector(_pCharUp, -0.38).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.92).addScaledVector(_pCharUp, 0.20).addScaledVector(_pCharFwd, -0.30).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.38).addScaledVector(_pCharUp, -0.22).addScaledVector(_pCharFwd, 0.16);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );
    } else if (poseId === 'lab_phone') {
      // Gentle warm stance: right hand raised beside right ear as if holding a phone, left arm relaxed
      applyTorsoChain(
        -0.8, -2.5, 1.8,
        -0.5, 1.2, -1.0,
        -0.5, 1.2, -0.8,
        -0.4, 1.0, -0.6,
        1.5, 2.0, -2.5,
        2.5, 3.5, -5.5
      );
      outKL = applyLegAnglesRaw('L', 2.5, 2.0, 3.0, 5.0, 0, 2.0, 0, false);
      outKR = applyLegAnglesRaw('R', 1.0, -1.5, -2.0, 3.0, 0, -1.5, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.head) getAlignedBoneWorldPos(bones.head, _pHeadW);
      else _pHeadW.set(0, H * 0.89, 0);
      const headClearSide = (headHairCollider?.rx || lm.headRadiusX || (H * 0.058)) + 0.044;

      // Right hand raised beside right ear (clear of hair & cheek)
      _pPalmR.copy(_pHeadW)
        .addScaledVector(_pCharLeft, -headClearSide)
        .addScaledVector(_pCharUp, -0.022 * hScale)
        .addScaledVector(_pCharFwd, 0.036 * hScale);
      _pInR.copy(_pCharLeft).multiplyScalar(0.92).addScaledVector(_pCharFwd, -0.35).normalize();
      _pFingR.copy(_pCharUp).multiplyScalar(0.86).addScaledVector(_pCharFwd, 0.42).addScaledVector(_pCharLeft, 0.26).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.26).addScaledVector(_pCharUp, -0.40).addScaledVector(_pCharFwd, 0.24);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Left arm softly relaxed beside left hip/thigh
      getBoneWorldBasis('hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.52, 0);
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, sm.waistHalfW + 0.088)
        .addScaledVector(_pCharUp, -0.115 * hScale)
        .addScaledVector(_pCharFwd, 0.048 * hScale);
      _pInL.copy(_pCharLeft).multiplyScalar(-0.92).addScaledVector(_pCharFwd, -0.28).normalize();
      _pFingL.copy(_pCharUp).multiplyScalar(-0.92).addScaledVector(_pCharFwd, 0.34).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.26).addScaledVector(_pCharUp, 0.16).addScaledVector(_pCharFwd, -0.24);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );
    } else if (poseId === 'lab_tease') {
      // Playful one-hand-on-hip pose with weight shifted to right leg & knowing tilt
      applyTorsoChain(
        -1.8, 4.5, -5.0,
        -1.4, -2.0, 2.6,
        -1.8, -2.0, 1.8,
        -1.4, -1.5, 1.0,
        -1.2, 2.0, -2.2,
        -2.0, 4.2, -5.2
      );
      outKL = applyLegAnglesRaw('L', 7.5, 5.0, 6.5, 13.0, -3.5, 4.5, 0, false);
      outKR = applyLegAnglesRaw('R', -1.5, -2.0, -3.0, 2.0, 0, -2.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine01 ? 'spine01' : 'hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine01) getAlignedBoneWorldPos(bones.spine01, _pOrigin);
      else if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.62, 0);

      // Left hand on waist/hip
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, sm.waistHalfW + 0.047)
        .addScaledVector(_pCharUp, -0.022 * hScale)
        .addScaledVector(_pCharFwd, 0.014 * hScale);
      _pInL.copy(_pCharLeft).multiplyScalar(-0.96).addScaledVector(_pCharUp, -0.26).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.34).addScaledVector(_pCharUp, -0.52).addScaledVector(_pCharFwd, 0.78).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.44).addScaledVector(_pCharUp, -0.22).addScaledVector(_pCharFwd, -0.22);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );

      // Right arm relaxed gracefully by right thigh
      getBoneWorldBasis('hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.52, 0);
      _pPalmR.copy(_pOrigin)
        .addScaledVector(_pCharLeft, -(sm.waistHalfW + 0.088))
        .addScaledVector(_pCharUp, -0.115 * hScale)
        .addScaledVector(_pCharFwd, 0.042 * hScale);
      _pInR.copy(_pCharLeft).multiplyScalar(0.92).addScaledVector(_pCharFwd, -0.28).normalize();
      _pFingR.copy(_pCharUp).multiplyScalar(-0.92).addScaledVector(_pCharFwd, 0.34).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.26).addScaledVector(_pCharUp, 0.16).addScaledVector(_pCharFwd, -0.24);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );
    } else if (poseId === 'mask_shock') {
      // Shocked recoil: both hands raised beside face/cheeks with generous clearance (zero mask/face penetration)
      applyTorsoChain(
        -1.5, 0.0, 0.0,
        -2.0, 0.0, 0.0,
        -2.2, 0.0, 0.0,
        -1.8, 0.0, 0.0,
        -3.0, 1.5, 0.0,
        -2.0, 2.0, -1.8
      );
      outKL = applyLegAnglesRaw('L', 5.0, 4.5, 5.0, 10.0, 0, 2.5, 0, false);
      outKR = applyLegAnglesRaw('R', 4.5, 4.5, -5.0, 9.0, 0, -2.5, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.head) getAlignedBoneWorldPos(bones.head, _pHeadW);
      else _pHeadW.set(0, H * 0.89, 0);
      const headClearSide = (headHairCollider?.rx || lm.headRadiusX || (H * 0.058)) + 0.072;
      const headClearFwd = (headHairCollider?.rz || lm.headRadiusZ || (H * 0.068)) + 0.052;

      // Left hand raised beside left cheek/jaw with safe clearance
      _pPalmL.copy(_pHeadW)
        .addScaledVector(_pCharLeft, headClearSide)
        .addScaledVector(_pCharUp, -0.025 * hScale)
        .addScaledVector(_pCharFwd, headClearFwd);
      _pInL.copy(_pCharLeft).multiplyScalar(-0.76).addScaledVector(_pCharFwd, -0.62).normalize();
      _pFingL.copy(_pCharUp).multiplyScalar(0.92).addScaledVector(_pCharLeft, -0.24).addScaledVector(_pCharFwd, 0.28).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.30).addScaledVector(_pCharUp, -0.38).addScaledVector(_pCharFwd, 0.22);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );

      // Right hand raised beside right cheek/jaw with safe clearance
      _pPalmR.copy(_pHeadW)
        .addScaledVector(_pCharLeft, -headClearSide)
        .addScaledVector(_pCharUp, -0.025 * hScale)
        .addScaledVector(_pCharFwd, headClearFwd);
      _pInR.copy(_pCharLeft).multiplyScalar(0.76).addScaledVector(_pCharFwd, -0.62).normalize();
      _pFingR.copy(_pCharUp).multiplyScalar(0.92).addScaledVector(_pCharLeft, 0.24).addScaledVector(_pCharFwd, 0.28).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.30).addScaledVector(_pCharUp, -0.38).addScaledVector(_pCharFwd, 0.22);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );
    } else if (poseId === 'mask_reveal') {
      // Confident reveal: lifted chin, popped hip, left hand on slim waist, right hand lightly near cheek/neck
      applyTorsoChain(
        -2.2, 5.5, -5.8,
        -1.8, -2.5, 3.0,
        -2.2, -2.2, 2.2,
        -1.8, -1.8, 1.2,
        -3.2, -2.5, 2.0,
        -5.2, -4.8, 4.2
      );
      outKL = applyLegAnglesRaw('L', 9.0, 5.5, 8.0, 14.5, -4.0, 5.0, 0, false);
      outKR = applyLegAnglesRaw('R', -2.0, -2.0, -3.5, 2.0, 0, -2.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine01 ? 'spine01' : 'hips', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine01) getAlignedBoneWorldPos(bones.spine01, _pOrigin);
      else if (bones.hips) getAlignedBoneWorldPos(bones.hips, _pOrigin);
      else _pOrigin.set(0, H * 0.62, 0);

      // Left hand resting on slim waist
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, sm.waistHalfW + 0.047)
        .addScaledVector(_pCharUp, -0.022 * hScale)
        .addScaledVector(_pCharFwd, 0.014 * hScale);
      _pInL.copy(_pCharLeft).multiplyScalar(-0.96).addScaledVector(_pCharUp, -0.26).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.34).addScaledVector(_pCharUp, -0.52).addScaledVector(_pCharFwd, 0.78).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.44).addScaledVector(_pCharUp, -0.22).addScaledVector(_pCharFwd, -0.22);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );

      // Right hand delicately near right cheek/neck line (safe clearance, no clipping)
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.head) getAlignedBoneWorldPos(bones.head, _pHeadW);
      else _pHeadW.set(0, H * 0.89, 0);
      const headClearSide = (headHairCollider?.rx || lm.headRadiusX || (H * 0.058)) + 0.046;
      const headClearFwd = (headHairCollider?.rz || lm.headRadiusZ || (H * 0.068)) + 0.036;
      _pPalmR.copy(_pHeadW)
        .addScaledVector(_pCharLeft, -headClearSide)
        .addScaledVector(_pCharUp, -0.062 * hScale)
        .addScaledVector(_pCharFwd, headClearFwd);
      _pInR.copy(_pCharLeft).multiplyScalar(0.84).addScaledVector(_pCharFwd, -0.50).normalize();
      _pFingR.copy(_pCharUp).multiplyScalar(0.76).addScaledVector(_pCharLeft, 0.54).addScaledVector(_pCharFwd, -0.22).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.34).addScaledVector(_pCharUp, -0.34).addScaledVector(_pCharFwd, 0.22);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );
    } else if (poseId === 'flash_startled') {
      // Camera flash startle: slight shy recoil with both arms shielding upper chest
      applyTorsoChain(
        2.0, -5.5, -2.5,
        1.8, -2.2, 1.6,
        2.0, -2.2, 1.2,
        1.8, -1.6, 0.8,
        3.0, 5.0, -3.2,
        4.5, 7.5, -5.8
      );
      outKL = applyLegAnglesRaw('L', 5.0, -3.5, -5.0, 10.0, 0, 3.0, 0, false);
      outKR = applyLegAnglesRaw('R', 6.0, -3.5, 5.0, 11.5, 0, -3.0, 0, false);
      modelRoot.updateMatrixWorld(true);
      clampLowestContactToFloor(true);

      const hScale = H / 1.65;
      getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
      if (bones.spine02) getAlignedBoneWorldPos(bones.spine02, _pOrigin);
      else _pOrigin.set(0, H * 0.72, 0);
      const bustClearFwd = Math.max(0.068, sm.bustFrontZ - _pOrigin.z) + 0.042;

      // Right arm shielding upper chest
      _pPalmR.copy(_pOrigin)
        .addScaledVector(_pCharLeft, 0.055 * hScale)
        .addScaledVector(_pCharUp, (sm.bustY - _pOrigin.y) + 0.022 * hScale)
        .addScaledVector(_pCharFwd, bustClearFwd);
      _pInR.copy(_pCharFwd).multiplyScalar(-0.96).addScaledVector(_pCharUp, -0.22).normalize();
      _pFingR.copy(_pCharLeft).multiplyScalar(0.84).addScaledVector(_pCharUp, 0.50).addScaledVector(_pCharFwd, -0.18).normalize();
      _pPoleR.copy(_pPalmR).addScaledVector(_pCharLeft, -0.34).addScaledVector(_pCharUp, -0.26).addScaledVector(_pCharFwd, 0.14);

      outER = solveTwoBoneArmIK(
        'R', bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
        bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR, armCalibR,
        _pPalmR, _pInR, _pFingR, _pPoleR, 1.0, outER, 1 / 60, true
      );

      // Left arm crossed slightly lower & forward in front of chest
      _pPalmL.copy(_pOrigin)
        .addScaledVector(_pCharLeft, -0.055 * hScale)
        .addScaledVector(_pCharUp, (sm.bustY - _pOrigin.y) - 0.026 * hScale)
        .addScaledVector(_pCharFwd, bustClearFwd + 0.032);
      _pInL.copy(_pCharFwd).multiplyScalar(-0.96).addScaledVector(_pCharUp, -0.22).normalize();
      _pFingL.copy(_pCharLeft).multiplyScalar(-0.84).addScaledVector(_pCharUp, 0.44).addScaledVector(_pCharFwd, -0.22).normalize();
      _pPoleL.copy(_pPalmL).addScaledVector(_pCharLeft, 0.34).addScaledVector(_pCharUp, -0.26).addScaledVector(_pCharFwd, 0.16);

      outEL = solveTwoBoneArmIK(
        'L', bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
        bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL, armCalibL,
        _pPalmL, _pInL, _pFingL, _pPoleL, 1.0, outEL, 1 / 60, true
      );
    }

    return { elbowAngleL: outEL, elbowAngleR: outER, kneeAngleL: outKL, kneeAngleR: outKR };
  }

  const _arcPalmL = new THREE.Vector3();
  const _arcPalmR = new THREE.Vector3();
  const _arcPoleL = new THREE.Vector3();
  const _arcPoleR = new THREE.Vector3();
  const _arcInL = new THREE.Vector3();
  const _arcInR = new THREE.Vector3();
  const _arcFingL = new THREE.Vector3();
  const _arcFingR = new THREE.Vector3();
  const _toPalmL = new THREE.Vector3();
  const _toPalmR = new THREE.Vector3();
  const _toElbowPosL = new THREE.Vector3();
  const _toElbowPosR = new THREE.Vector3();
  const _toHandInL = new THREE.Vector3();
  const _toHandInR = new THREE.Vector3();
  const _toHandFingL = new THREE.Vector3();
  const _toHandFingR = new THREE.Vector3();
  const _qHandW = new THREE.Quaternion();

  function captureArmWorldVectors(outPalmL, outPalmR, outElbL, outElbR, outInL, outInR, outFingL, outFingR) {
    modelRoot.updateMatrixWorld(true);
    const captureSide = (side, outP, outE, outIn, outF) => {
      const isL = side === 'L';
      const hand = isL ? bones.handL : bones.handR;
      const lower = isL ? bones.lowerArmL : bones.lowerArmR;
      const calib = isL ? armCalibL : armCalibR;
      if (hand && calib?.palmLocalAnchor) {
        outP.copy(calib.palmLocalAnchor).applyMatrix4(hand.matrixWorld);
      } else if (hand) {
        getAlignedBoneWorldPos(hand, outP);
      }
      if (lower) {
        getAlignedBoneWorldPos(lower, outE);
      }
      if (hand && calib) {
        hand.getWorldQuaternion(_qHandW);
        _qHandW.multiply(_tmpQuatB.copy(calib.handRestWorldQuat).invert()).normalize();
        outF.copy(calib.restFingerDir || calib.worldForearmDir).applyQuaternion(_qHandW).normalize();
        outIn.copy(calib.restPalmNormal || _pTmp.set(0, -1, 0)).applyQuaternion(_qHandW).normalize();
      }
    };
    captureSide('L', outPalmL, outElbL, outInL, outFingL);
    captureSide('R', outPalmR, outElbR, outInR, outFingR);
  }

  function snapshotCurrentFrameForBlend(targetQuatMap, targetPosMap) {
    for (const bone of restQuaternions.keys()) {
      let q = targetQuatMap.get(bone);
      if (!q) { q = new THREE.Quaternion(); targetQuatMap.set(bone, q); }
      q.copy(bone.quaternion);
      let p = targetPosMap.get(bone);
      if (!p) { p = new THREE.Vector3(); targetPosMap.set(bone, p); }
      p.copy(bone.position);
    }
  }

  function copySnapshotMaps(srcQ, srcP, dstQ, dstP) {
    for (const [bone, q] of srcQ.entries()) {
      let dq = dstQ.get(bone);
      if (!dq) { dq = new THREE.Quaternion(); dstQ.set(bone, dq); }
      dq.copy(q);
    }
    for (const [bone, p] of srcP.entries()) {
      let dp = dstP.get(bone);
      if (!dp) { dp = new THREE.Vector3(); dstP.set(bone, dp); }
      dp.copy(p);
    }
  }

  const _legBoneSet = new Set([
    bones.upperLegL, bones.upperLegR,
    bones.legUp01L, bones.legUp01R, bones.legUp02L, bones.legUp02R, bones.legUp03L, bones.legUp03R,
    bones.lowerLegL, bones.lowerLegR,
    bones.legLowRollL, bones.legLowRollR,
    bones.footL, bones.footR
  ].filter(Boolean));

  /**
   * Update per-frame pose.
   * @param {string} poseMode - 'idle' | 'shy_cover' | 'confident_hips' | 'model_stretch' | 'kneeling_arch' | 'walk_loop' | 'rest'
   * @param {number} elapsed - elapsed time in seconds
   * @param {THREE.Vector2|null} mouseNDC - optional pointer coordinates for subtle head tracking
   * @param {object|null} transformOverlay - optional additive transform pose weights (blends cleanly to 0 for 100% Idle)
   * @param {string} expressionMode - active manual facial expression ('normal' | 'laugh' | ...)
   * @param {object|null} walkInput - optional Interactive Walk Mode state { active, x, z, yaw, speedNorm, walkPhase }
   */
  function update(poseMode, elapsed, mouseNDC = null, transformOverlay = null, expressionMode = 'normal', walkInput = null) {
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

    // Detect poseMode switch -> start Continuous Pose-to-Pose Blending from exact previous frame snapshot (NEVER snaps or passes through T-Pose!)
    if (hasRig && wTx <= 1e-4 && !hasUserPose()) {
      if (poseMode !== poseBlendState.lastPoseMode) {
        if (poseBlendState.initialized) {
          copySnapshotMaps(poseBlendState.prevQuats, poseBlendState.prevPositions, poseBlendState.fromQuats, poseBlendState.fromPositions);
          poseBlendState.fromRootPos.copy(poseBlendState.prevRootPos);
          poseBlendState.fromRootYaw = poseBlendState.prevRootYaw;
          poseBlendState.fromElbowL = poseBlendState.prevElbowL;
          poseBlendState.fromElbowR = poseBlendState.prevElbowR;
          poseBlendState.fromKneeL = poseBlendState.prevKneeL;
          poseBlendState.fromKneeR = poseBlendState.prevKneeR;
          poseBlendState.fromPalmL.copy(poseBlendState.prevPalmL);
          poseBlendState.fromPalmR.copy(poseBlendState.prevPalmR);
          poseBlendState.fromElbowPosL.copy(poseBlendState.prevElbowPosL);
          poseBlendState.fromElbowPosR.copy(poseBlendState.prevElbowPosR);
          poseBlendState.fromHandInL.copy(poseBlendState.prevHandInL);
          poseBlendState.fromHandInR.copy(poseBlendState.prevHandInR);
          poseBlendState.fromHandFingL.copy(poseBlendState.prevHandFingL);
          poseBlendState.fromHandFingR.copy(poseBlendState.prevHandFingR);

          poseBlendState.fromPoseMode = poseBlendState.lastPoseMode;
          poseBlendState.toPoseMode = poseMode;
          const involvesKneel = (poseMode === 'kneeling_arch' || poseBlendState.lastPoseMode === 'kneeling_arch');
          poseBlendState.isStandKneel = involvesKneel && poseMode !== 'rest' && poseBlendState.lastPoseMode !== 'rest';
          poseBlendState.kneelDir = poseMode === 'kneeling_arch' ? 1 : (poseBlendState.lastPoseMode === 'kneeling_arch' ? -1 : 0);
          poseBlendState.useArmArcIK = (poseMode !== 'rest' && poseBlendState.lastPoseMode !== 'rest');
          poseBlendState.duration = involvesKneel ? 1.35 : (posePreset?.blendDur || 0.85);
          poseBlendState.elapsed = 0;
          poseBlendState.active = true;
        }
        if (poseMode === 'walk_loop') {
          walkLoopState.active = true;
          walkLoopState.elapsed = 0;
          walkLoopState.phase = 0;
          walkLoopState.finished = false;
          walkLoopState.posX = 0;
          walkLoopState.posZ = 0;
          walkLoopState.yaw = 0;
        } else {
          walkLoopState.active = false;
        }
        poseBlendState.lastPoseMode = poseMode;
      }
    } else if (wTx > 1e-4) {
      poseBlendState.active = false;
      walkLoopState.active = false;
    }

    activePoseBlend.weight = 0;
    activePoseBlend.armMode = null;

    const effectiveOverlay = wTx > 1e-4 ? transformOverlay : null;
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
        const uPitch = useUserPose ? THREE.MathUtils.degToRad(clamp((userPose.torsoPitch + userPose.hipPitch * 0.5) * 0.55 + (userPose.headPitch + userPose.neckPitch * 0.5) * 0.22 + (userPose.legPitchL + userPose.legPitchR) * 0.14, -9, 10)) : 0;
        const uYaw = useUserPose ? THREE.MathUtils.degToRad(clamp((userPose.torsoYaw + userPose.hipYaw * 0.6) * 0.72 + (userPose.headYaw + userPose.neckYaw * 0.5) * 0.30, -22, 22)) : 0;
        const uRoll = useUserPose ? THREE.MathUtils.degToRad(clamp((userPose.torsoRoll + userPose.hipRoll * 0.6) * 0.55 + (userPose.headRoll + userPose.neckRoll * 0.5) * 0.20 + (userPose.legRollL - userPose.legRollR) * 0.22, -8, 8)) : 0;
        modelRoot.rotation.set(archTilt + nodTilt + reactTiltX + uPitch, idleYaw + uYaw, poseRollZ + reactRollZ + uRoll);
      }
      return;
    }

    const slerpShortestArc = (outQuat, fromQ, toQ, t) => {
      _tmpQuatB.copy(toQ);
      if (fromQ.dot(_tmpQuatB) < 0) {
        _tmpQuatB.set(-_tmpQuatB.x, -_tmpQuatB.y, -_tmpQuatB.z, -_tmpQuatB.w);
      }
      outQuat.copy(fromQ).slerp(_tmpQuatB, t).normalize();
    };

    const applyContinuousPoseBlendAndSnapshot = (curEL, curER, curKL, curKR, allowShoulderLift) => {
      let outEL = curEL;
      let outER = curER;
      let outKL = curKL;
      let outKR = curKR;

      if (poseBlendState.active && wTx <= 1e-4 && !useUserPose) {
        poseBlendState.elapsed += dt;
        const rawT = clamp(poseBlendState.elapsed / Math.max(0.05, poseBlendState.duration), 0, 1);
        const alpha = smoothstep(0, 1, rawT);

        // Capture exact target world-space arm IK vectors BEFORE overwriting bones with blended torso/legs
        if (poseBlendState.useArmArcIK) {
          captureArmWorldVectors(_toPalmL, _toPalmR, _toElbowPosL, _toElbowPosR, _toHandInL, _toHandInR, _toHandFingL, _toHandFingR);
        }

        // 2-Phase Stand <-> Kneel timing:
        // Going down (+1): legs bend into squat first (Phase 1), then pelvis/torso pitch & arch into kneel (Phase 2)
        // Standing up (-1): torso/pelvis rises into squat first (Phase 1), then legs straighten to standing (Phase 2)
        const alphaLegs = poseBlendState.isStandKneel
          ? (poseBlendState.kneelDir > 0 ? easeInOutQuint(clamp(rawT / 0.68, 0, 1)) : easeInOutQuint(clamp((rawT - 0.28) / 0.72, 0, 1)))
          : alpha;
        const alphaBody = poseBlendState.isStandKneel
          ? (poseBlendState.kneelDir > 0 ? easeInOutQuint(clamp((rawT - 0.22) / 0.78, 0, 1)) : easeInOutQuint(clamp(rawT / 0.72, 0, 1)))
          : alpha;

        // Pure Shortest-Arc Quaternion Slerp on all bones (preserves exact elbow hinge sync!)
        for (const bone of restQuaternions.keys()) {
          const bAlpha = _legBoneSet.has(bone) ? alphaLegs : alphaBody;
          const fq = poseBlendState.fromQuats.get(bone);
          if (fq) {
            _tmpQuat.copy(bone.quaternion);
            slerpShortestArc(bone.quaternion, fq, _tmpQuat, bAlpha);
          }
          const fp = poseBlendState.fromPositions.get(bone);
          if (fp) {
            bone.position.lerpVectors(fp, bone.position, bAlpha);
          }
        }
        modelRoot.position.lerpVectors(poseBlendState.fromRootPos, modelRoot.position, alpha);
        modelRoot.rotation.y = poseBlendState.fromRootYaw + shortestAngleDelta(poseBlendState.fromRootYaw, modelRoot.rotation.y) * alpha;
        outEL = THREE.MathUtils.lerp(poseBlendState.fromElbowL, outEL, alpha);
        outER = THREE.MathUtils.lerp(poseBlendState.fromElbowR, outER, alpha);
        outKL = THREE.MathUtils.lerp(poseBlendState.fromKneeL, outKL, alphaLegs);
        outKR = THREE.MathUtils.lerp(poseBlendState.fromKneeR, outKR, alphaLegs);

        applyKneeCorrectives('L', outKL);
        applyKneeCorrectives('R', outKR);
        modelRoot.updateMatrixWorld(true);

        // Pin lowest visible contact BEFORE Arm Corridor IK
        clampLowestContactToFloor(false, dt);

        // Singularity-Free 3D Unit-Vector Corridor Arm Transition Engine:
        // - Uses 3D unit-vector interpolation in chest frame (ZERO atan2 210-deg wraparound, ZERO overhead gimbal pole!)
        // - Smooth Torso Capsule + Head+Hair Keep-Out Corridor (ZERO body clipping, ZERO warp/snap!)
        // - Returns exact live outEL/outER from solveTwoBoneArmIK so [LOCKED: ELBOW_STANDARD] elbow sculpting stays 100% normal!
        if (poseBlendState.useArmArcIK && rawT > 0.004 && rawT < 0.996) {
          getBoneWorldBasis(bones.spine03 ? 'spine03' : 'spine02', _pCharLeft, _pCharUp, _pCharFwd);
          const hcCapA = _pOrigin;
          const hcCapB = _pHeadW;
          if (bones.hips) getAlignedBoneWorldPos(bones.hips, hcCapA);
          else hcCapA.set(0, totalHeight * 0.52, 0);
          if (bones.spine03) getAlignedBoneWorldPos(bones.spine03, _pPalmL);
          else _pPalmL.set(0, totalHeight * 0.76, 0);
          if (bones.head) getAlignedBoneWorldPos(bones.head, hcCapB);
          else hcCapB.set(0, totalHeight * 0.89, 0);
          const torsoKeepOutR = (trueSurfaceMetrics?.waistHalfW || 0.13) + 0.060;
          const headKeepOutR = Math.max(headHairCollider?.rx || 0.10, headHairCollider?.rz || 0.11, totalHeight * 0.068) + 0.072;
          const torsoAB = _pPalmR.subVectors(_pPalmL, hcCapA);
          const torsoABSq = Math.max(1e-6, torsoAB.lengthSq());

          const solveCorridorSide = (side, fromP, toP, fromElbP, toElbP, fromIn, toIn, fromF, toF, curElb) => {
            const isL = side === 'L';
            const sideSign = isL ? 1 : -1;
            const calib = isL ? armCalibL : armCalibR;
            const upper = isL ? bones.upperArmL : bones.upperArmR;
            const lower = isL ? bones.lowerArmL : bones.lowerArmR;
            const hand = isL ? bones.handL : bones.handR;
            if (!upper || !lower || !calib) return curElb;

            const shW = isL ? _pShL : _pShR;
            if (upper.parent) {
              upper.parent.updateWorldMatrix(true, false);
              shW.copy(calib.shoulderSocketInParent).applyMatrix4(upper.parent.matrixWorld);
            } else {
              upper.getWorldPosition(shW);
            }
            const armScale = baseRootScale.x > 1e-5 ? (modelRoot.scale.x / baseRootScale.x) : 1.0;
            const armLen = (calib.ikUpperArmLen + calib.ikForearmLen) * armScale;
            const midArc = Math.sin(alpha * Math.PI);

            // Express start & end shoulder->palm vectors in chest-local orthonormal basis (out, up, fwd)
            _pTmp.subVectors(fromP, shW);
            const r0 = Math.max(0.08, _pTmp.length());
            const o0 = _pTmp.dot(_pCharLeft) * sideSign / r0;
            const u0 = _pTmp.dot(_pCharUp) / r0;
            const f0 = _pTmp.dot(_pCharFwd) / r0;

            _pTmp.subVectors(toP, shW);
            const r1 = Math.max(0.08, _pTmp.length());
            const o1 = _pTmp.dot(_pCharLeft) * sideSign / r1;
            const u1 = _pTmp.dot(_pCharUp) / r1;
            const f1 = _pTmp.dot(_pCharFwd) / r1;

            // Detect behind-head/nape endpoint paired with a lower pose (e.g. confident_hips <-> model_stretch R arm):
            // Human arms ALWAYS lift/lower laterally-outward & slightly forward before curling behind the nape,
            // never swinging behind the lower back or across the face!
            const fromBehindHead = (f0 < -0.15 && u0 > 0.25);
            const toBehindHead = (f1 < -0.15 && u1 > 0.25);
            const isNapeTransition = (fromBehindHead && u1 < 0.15) || (toBehindHead && u0 < 0.15);

            // Smooth 3D unit-vector blend with natural lateral-outward arc (zero atan2 wrap, zero overhead gimbal pole!)
            const dirDot = clamp(o0 * o1 + u0 * u1 + f0 * f1, -1, 1);
            const wideSwing = smoothstep(0.25, -0.65, dirDot);
            const crossesMid = (f0 * f1 < 0) || (Math.min(o0, o1) < 0.08);
            const lateralBoost = (0.18 + (crossesMid ? 0.24 : 0.0) + wideSwing * 0.42 + (isNapeTransition ? 0.28 : 0.0)) * midArc;

            let dOut = THREE.MathUtils.lerp(o0, o1, alpha) + lateralBoost;
            let dUp = THREE.MathUtils.lerp(u0, u1, alpha);
            let dFwd = THREE.MathUtils.lerp(f0, f1, alpha) + wideSwing * 0.18 * midArc;

            // Prevent low-elevation backward swing behind torso (force lateral-forward lift until above shoulder/ear)
            if (isNapeTransition) {
              const lowMask = smoothstep(0.58, 0.05, dUp) * midArc;
              if (dFwd < 0.12) {
                dFwd = THREE.MathUtils.lerp(dFwd, 0.14, lowMask);
              }
              // Keep hand clear laterally outside head while passing ear height
              dOut = Math.max(dOut, 0.48 * midArc);
            } else if (wideSwing > 0.2) {
              // Wide vertical swing (e.g. Left arm Hip <-> Overhead): keep cleanly on lateral-front arc, never behind ear
              const midFwdFloor = 0.12 * midArc;
              if (dFwd < midFwdFloor) dFwd = THREE.MathUtils.lerp(dFwd, midFwdFloor, midArc);
            }

            const dLen = Math.hypot(dOut, dUp, dFwd);
            if (dLen > 1e-5) {
              dOut /= dLen; dUp /= dLen; dFwd /= dLen;
            } else {
              dOut = 1; dUp = 0; dFwd = 0;
            }

            // Natural elbow flex during travel (never straight stiff airplane wings!)
            const rawR = THREE.MathUtils.lerp(r0, r1, alpha);
            const naturalFlexR = clamp(rawR, armLen * 0.72, armLen * 0.84);
            const r = clamp(THREE.MathUtils.lerp(rawR, naturalFlexR, midArc * 0.82), 0.16, armLen * 0.94);

            const outPalm = isL ? _arcPalmL : _arcPalmR;
            outPalm.copy(shW)
              .addScaledVector(_pCharLeft, dOut * sideSign * r)
              .addScaledVector(_pCharUp, dUp * r)
              .addScaledVector(_pCharFwd, dFwd * r);

            // Anti-flip hand orientation interpolation (avoid zero-length cancel when start/end vectors oppose)
            const outIn = (isL ? _arcInL : _arcInR).lerpVectors(fromIn, toIn, alpha);
            if (outIn.lengthSq() < 0.08) {
              outIn.addScaledVector(_pCharLeft, -sideSign * 0.5).addScaledVector(_pCharFwd, 0.5);
            }
            outIn.normalize();
            const outF = (isL ? _arcFingL : _arcFingR).lerpVectors(fromF, toF, alpha);
            if (outF.lengthSq() < 0.08) {
              outF.addScaledVector(_pCharLeft, sideSign * 0.5).addScaledVector(_pCharUp, 0.5);
            }
            outF.normalize();

            // Smooth Torso Capsule + Head+Hair Keep-Out Corridor (prevents body clipping without sudden warps!)
            if (midArc > 0.02) {
              const tProj = clamp(_pTmp.subVectors(outPalm, hcCapA).dot(torsoAB) / torsoABSq, 0, 1);
              _pTmp.copy(hcCapA).addScaledVector(torsoAB, tProj);
              const dTorso = outPalm.distanceTo(_pTmp);
              if (dTorso < torsoKeepOutR) {
                const push = (torsoKeepOutR - dTorso) * smoothstep(0.02, 0.22, midArc);
                outPalm.addScaledVector(_pCharLeft, sideSign * push * 0.92).addScaledVector(_pCharFwd, push * 0.35);
              }
              const dHead = outPalm.distanceTo(hcCapB);
              if (dHead < headKeepOutR) {
                const push = (headKeepOutR - dHead) * smoothstep(0.02, 0.22, midArc);
                outPalm.addScaledVector(_pCharLeft, sideSign * push * 0.95).addScaledVector(_pCharUp, push * 0.25);
              }
              const w2p = (calib.wristToPalmF || 0.056) * armScale;
              _pTmp.copy(outPalm).addScaledVector(outF, -w2p).sub(shW);
              const wristDist = _pTmp.length();
              const maxWristTravelR = THREE.MathUtils.lerp(armLen * 0.88, armLen * 0.78, midArc);
              if (wristDist > maxWristTravelR && wristDist > 1e-5) {
                outPalm.copy(shW).addScaledVector(_pTmp, maxWristTravelR / wristDist).addScaledVector(outF, w2p);
              }
            }

            // Anatomical Elbow Pole Lock:
            // - Low arm (dUp < 0): elbow tip MUST point lateral-down-BACK (-Fwd) so forearm bends forward naturally!
            // - Mid arm (dUp ~ 0): elbow tip points lateral-outward, slightly down/back.
            // - High/Overhead arm (dUp > 0.45): elbow tip points lateral-up-FRONT (+Fwd) so forearm bends toward head/nape!
            // Blend seamlessly with captured start/end elbow directions so alpha=0 and alpha=1 have zero snap.
            const elevBlend = smoothstep(-0.45, 0.55, dUp);
            const outPole = isL ? _arcPoleL : _arcPoleR;
            outPole.set(0, 0, 0)
              .addScaledVector(_pCharLeft, THREE.MathUtils.lerp(0.84, 0.72, elevBlend) * sideSign)
              .addScaledVector(_pCharUp, THREE.MathUtils.lerp(-0.36, 0.32, elevBlend))
              .addScaledVector(_pCharFwd, THREE.MathUtils.lerp(-0.34, 0.42, elevBlend))
              .normalize();

            if (fromElbP && toElbP) {
              _pTmp.subVectors(fromElbP, shW);
              if (_pTmp.lengthSq() > 1e-5) _pTmp.normalize();
              else _pTmp.copy(outPole);
              const endElbDir = _pOrigin;
              const savedOriginX = endElbDir.x, savedOriginY = endElbDir.y, savedOriginZ = endElbDir.z;
              endElbDir.subVectors(toElbP, shW);
              if (endElbDir.lengthSq() > 1e-5) endElbDir.normalize();
              else endElbDir.copy(outPole);
              _pTmp.lerp(endElbDir, alpha);
              endElbDir.set(savedOriginX, savedOriginY, savedOriginZ);
              if (_pTmp.lengthSq() > 1e-4) {
                _pTmp.normalize();
                // Weight anatomical pole strongly in mid-travel (prevents wrong-hemisphere twist), endpoints at 0/1
                outPole.lerpVectors(_pTmp, outPole, clamp(midArc * 1.35, 0, 1)).normalize();
              }
            }

            _pTmp.subVectors(outPalm, shW).normalize();
            const alignDot = outPole.dot(_pTmp);
            if (Math.abs(alignDot) > Math.cos(THREE.MathUtils.degToRad(26.0))) {
              outPole.addScaledVector(_pTmp, -alignDot);
              if (outPole.lengthSq() < 1e-5) outPole.copy(_pCharLeft).multiplyScalar(sideSign);
              outPole.normalize();
            }
            outPole.multiplyScalar(0.45).add(shW);

            // Full corridor authority through mid-transition so raw bone slerp cannot twist the arm backwards
            const edgeFade = smoothstep(0.0, 0.08, rawT) * smoothstep(1.0, 0.92, rawT);
            const corridorIkW = clamp(edgeFade, 0, 1.0);
            return solveTwoBoneArmIK(
              side,
              isL ? bones.shoulderL : bones.shoulderR,
              upper,
              isL ? bones.armUpRoll1L : bones.armUpRoll1R,
              isL ? bones.armUpRoll2L : bones.armUpRoll2R,
              isL ? bones.armUpRoll3L : bones.armUpRoll3R,
              lower,
              isL ? bones.armLow02L : bones.armLow02R,
              isL ? bones.wristRollL : bones.wristRollR,
              hand,
              calib,
              outPalm, outIn, outF, outPole,
              corridorIkW, curElb, 1 / 60, true
            );
          };

          outEL = solveCorridorSide('L', poseBlendState.fromPalmL, _toPalmL, poseBlendState.fromElbowPosL, _toElbowPosL, poseBlendState.fromHandInL, _toHandInL, poseBlendState.fromHandFingL, _toHandFingL, outEL);
          outER = solveCorridorSide('R', poseBlendState.fromPalmR, _toPalmR, poseBlendState.fromElbowPosR, _toElbowPosR, poseBlendState.fromHandInR, _toHandInR, poseBlendState.fromHandFingR, _toHandFingR, outER);
          const transOverhead = (poseBlendState.fromPoseMode === 'model_stretch' || poseBlendState.toPoseMode === 'model_stretch');
          enforceShoulderAnatomicalLimit('L', transOverhead);
          enforceShoulderAnatomicalLimit('R', transOverhead);
        }

        applyElbowCorrectives('L', outEL);
        applyElbowCorrectives('R', outER);
        applyPoseAwareSkirtCoverage();
        applyPoseAwarePonytailDrape();
        lockProtectedBones(allowShoulderLift);
        // Continuous Smooth Stage-Surface Grounding (never sinks below stageTopY + 0.001, smoothly settles downward)
        clampLowestContactToFloor(false, dt);

        if (rawT >= 1.0 - 1e-5) {
          poseBlendState.active = false;
        }
      } else if ((poseMode !== 'rest' || wTx > 1e-4) && !useUserPose) {
        // Apply skirt & hair drape + Continuous Smooth Stage Grounding on steady poses & morph transitions
        applyPoseAwareSkirtCoverage();
        applyPoseAwarePonytailDrape();
        clampLowestContactToFloor(false, dt);
      }

      // Snapshot final rendered frame (bones + world-space arm IK vectors) for seamless future Pose-to-Pose Blending
      snapshotCurrentFrameForBlend(poseBlendState.prevQuats, poseBlendState.prevPositions);
      poseBlendState.prevRootPos.copy(modelRoot.position);
      poseBlendState.prevRootYaw = modelRoot.rotation.y;
      poseBlendState.prevElbowL = outEL;
      poseBlendState.prevElbowR = outER;
      poseBlendState.prevKneeL = outKL;
      poseBlendState.prevKneeR = outKR;
      captureArmWorldVectors(
        poseBlendState.prevPalmL, poseBlendState.prevPalmR,
        poseBlendState.prevElbowPosL, poseBlendState.prevElbowPosR,
        poseBlendState.prevHandInL, poseBlendState.prevHandInR,
        poseBlendState.prevHandFingL, poseBlendState.prevHandFingR
      );
      poseBlendState.initialized = true;

      updateLiveElbowShaderState(outEL, outER);
    };

    if (poseMode === 'rest' && wEff <= 1e-4 && !useUserPose) {
      resetToRestPose();
      applyContinuousPoseBlendAndSnapshot(0, 0, 0, 0, false);
      return;
    }

    // Pure stateless anatomical preset poses ('shy_cover' | 'confident_hips' | 'model_stretch' | 'kneeling_arch')
    if (posePreset && (posePreset.type === 'static_ik' || posePreset.type === 'kneel_ik') && wTx <= 1e-4 && !useUserPose) {
      resetToRestPose();
      const presetRes = applyAnatomicalPresetPose(poseMode, 0, 0);
      let pEL = presetRes.elbowAngleL;
      let pER = presetRes.elbowAngleR;
      const pKL = presetRes.kneeAngleL;
      const pKR = presetRes.kneeAngleR;

      // Tight 0-2 mm Hard-Stop Self-Collision on ALL Preset Poses (zero hip/waist/chest/leg penetration!)
      if (selfCollision) {
        selfCollision.setHeadColliderEnabled(true);
        lastCollisionStats = selfCollision.resolveLimbCollisions({
          modelRoot,
          armCalibL,
          armCalibR,
          restQuaternions,
          elbowAngles: { L: pEL, R: pER },
          bonePivots,
          applyBonePivotCompensation,
          skipArms: null
        });
        if (lastCollisionStats?.elbowAngles) {
          pEL = lastCollisionStats.elbowAngles.L;
          pER = lastCollisionStats.elbowAngles.R;
        }
      }

      // Authoritative Shoulder Anatomical Limit (expanded 168-deg overhead Reach Cone + anatomical Swing-Twist)
      const isOverheadPose = poseMode === 'model_stretch';
      enforceShoulderAnatomicalLimit('L', isOverheadPose);
      enforceShoulderAnatomicalLimit('R', isOverheadPose);

      applyKneeCorrectives('L', pKL);
      applyKneeCorrectives('R', pKR);
      applyElbowCorrectives('L', pEL);
      applyElbowCorrectives('R', pER);
      lockProtectedBones(true);

      if (posePreset.type === 'kneel_ik') {
        groundKneelingToFloor();
      } else {
        groundModelToFloor();
      }

      applyContinuousPoseBlendAndSnapshot(pEL, pER, pKL, pKR, true);
      return;
    }

    resetToRestPose();

    const idleMix = useUserPose ? 0 : (1 - wTx * 0.75);
    const breath = useUserPose ? 0 : Math.sin(elapsed * 1.7);
    const swaySlow = useUserPose ? 0 : Math.sin(elapsed * 0.72);
    const swayCos = useUserPose ? 0 : Math.cos(elapsed * 0.58);

    // 0. Livelier Idle hip weight-shift + safe pose hip tilt + dedicated pelvis/hips (cf_J_Hips + cf_J_Kosi01) user control
    const idleHipRollDeg = swaySlow * 1.25 * idleHipShift * idleMix;
    const poseHipRollDeg = wTx <= 1e-4 ? activePoseBlend.hipRollDeg : 0;
    const uTorsoRollDeg = useUserPose ? userPose.torsoRoll : 0;
    const uTorsoYawDeg = useUserPose ? userPose.torsoYaw : 0;
    const uTorsoPitchDeg = useUserPose ? userPose.torsoPitch : 0;
    const uHipRollDeg = useUserPose ? userPose.hipRoll : 0;
    const uHipYawDeg = useUserPose ? userPose.hipYaw : 0;
    const uHipPitchDeg = useUserPose ? userPose.hipPitch : 0;

    const baseHipRollRad = THREE.MathUtils.degToRad(idleHipRollDeg + poseHipRollDeg);
    const txHipRollRad = wTx > 1e-4 ? (wTx * (transformOverlay.hipRollRad || 0)) : 0;
    const txHipYawRad = wTx > 1e-4 ? (wTx * (transformOverlay.hipYawRad || 0)) : 0;
    const txHipPitchRad = wTx > 1e-4 ? (wTx * (transformOverlay.hipPitchRad || 0)) : 0;
    const totalHipRollRad = baseHipRollRad + txHipRollRad + THREE.MathUtils.degToRad(uTorsoRollDeg * 0.28 + uHipRollDeg * 0.60);
    const hipsYawRad = txHipYawRad + THREE.MathUtils.degToRad(uHipYawDeg * 0.60);
    const hipsPitchRad = txHipPitchRad + THREE.MathUtils.degToRad(uHipPitchDeg * 0.55);

    if (bones.hips && boneBasis.hips && (Math.abs(totalHipRollRad) > 1e-5 || Math.abs(hipsYawRad) > 1e-5 || Math.abs(hipsPitchRad) > 1e-5)) {
      if (Math.abs(totalHipRollRad) > 1e-5) applyAdditiveAxisAngle(bones.hips, boneBasis.hips.fwd, totalHipRollRad);
      if (Math.abs(hipsYawRad) > 1e-5) applyAdditiveAxisAngle(bones.hips, boneBasis.hips.up, hipsYawRad);
      if (Math.abs(hipsPitchRad) > 1e-5) applyAdditiveAxisAngle(bones.hips, boneBasis.hips.right, hipsPitchRad);
      if (bonePivots.hips) applyBonePivotCompensation(bones.hips, bonePivots.hips);
    }

    if (useUserPose && bones.kosi01 && bones.kosi01 !== bones.hips && boneBasis.kosi01) {
      const kRoll = THREE.MathUtils.degToRad(uHipRollDeg * 0.40);
      const kYaw = THREE.MathUtils.degToRad(uHipYawDeg * 0.40);
      const kPitch = THREE.MathUtils.degToRad(uHipPitchDeg * 0.45);
      if (Math.abs(kRoll) > 1e-5 || Math.abs(kYaw) > 1e-5 || Math.abs(kPitch) > 1e-5) {
        if (Math.abs(kRoll) > 1e-5) applyAdditiveAxisAngle(bones.kosi01, boneBasis.kosi01.fwd, kRoll);
        if (Math.abs(kYaw) > 1e-5) applyAdditiveAxisAngle(bones.kosi01, boneBasis.kosi01.up, kYaw);
        if (Math.abs(kPitch) > 1e-5) applyAdditiveAxisAngle(bones.kosi01, boneBasis.kosi01.right, kPitch);
        if (bonePivots.kosi01) applyBonePivotCompensation(bones.kosi01, bonePivots.kosi01);
      }
    }

    // 1. Torso & chest breathing + counter-balance hip shift + additive transform/pose/user spine motion
    const txSpinePitchRad = wTx > 1e-4 ? (wTx * (transformOverlay.spinePitchRad || 0)) : 0;
    const txSpineRollRad = wTx > 1e-4 ? (wTx * (transformOverlay.spineRollRad || 0)) : 0;
    const txSpineYawRad = wTx > 1e-4 ? (wTx * (transformOverlay.spineYawRad || 0)) : 0;

    if (bones.spine01) {
      applySafeDeltaEuler(bones.spine01, breath * 0.008 * idleMix, swaySlow * 0.010 * idleMix, swayCos * 0.006 * idleMix);
      if (boneBasis.spine01) {
        const sp1Roll = -baseHipRollRad * 0.72 + txSpineRollRad * 0.32 + THREE.MathUtils.degToRad(uTorsoRollDeg * 0.42 - uHipRollDeg * 0.18);
        if (Math.abs(sp1Roll) > 1e-5) {
          applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.fwd, sp1Roll);
        }
        const sp1Yaw = txSpineYawRad * 0.30 + THREE.MathUtils.degToRad(uTorsoYawDeg * 0.36);
        const sp1Pitch = txSpinePitchRad * 0.30 + THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.35);
        if (Math.abs(sp1Yaw) > 1e-4) applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.up, sp1Yaw);
        if (Math.abs(sp1Pitch) > 1e-4) applyAdditiveAxisAngle(bones.spine01, boneBasis.spine01.right, sp1Pitch);
      }
    }
    if (bones.spine02) {
      applySafeDeltaEuler(bones.spine02, breath * 0.022 * idleMix, swaySlow * 0.012 * idleMix, 0);
      if (boneBasis.spine02) {
        const sp2Yaw = txSpineYawRad * 0.36 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoYawDeg * 0.38) : 0);
        const sp2Pitch = txSpinePitchRad * 0.36 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.35) : 0);
        const sp2Roll = txSpineRollRad * 0.36 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoRollDeg * 0.33) : 0);
        if (Math.abs(sp2Yaw) > 1e-4) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.up, sp2Yaw);
        if (Math.abs(sp2Pitch) > 1e-4) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.right, sp2Pitch);
        if (Math.abs(sp2Roll) > 1e-4) applyAdditiveAxisAngle(bones.spine02, boneBasis.spine02.fwd, sp2Roll);
      }
    }
    if (bones.spine03) {
      applySafeDeltaEuler(bones.spine03, breath * 0.026 * idleMix, 0, swayCos * 0.008 * idleMix);
      if (boneBasis.spine03) {
        const sp3Yaw = txSpineYawRad * 0.34 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoYawDeg * 0.26) : 0);
        const sp3Pitch = txSpinePitchRad * 0.34 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoPitchDeg * 0.30) : 0);
        const sp3Roll = txSpineRollRad * 0.32 + (useUserPose ? THREE.MathUtils.degToRad(uTorsoRollDeg * 0.25) : 0);
        if (Math.abs(sp3Yaw) > 1e-4) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.up, sp3Yaw);
        if (Math.abs(sp3Pitch) > 1e-4) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.right, sp3Pitch);
        if (Math.abs(sp3Roll) > 1e-4) applyAdditiveAxisAngle(bones.spine03, boneBasis.spine03.fwd, sp3Roll);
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

    // 2. Natural relaxed Idle arms + additive anatomical transform/pose/user arm + shoulder + wrist orientation
    const armOverlay = effectiveOverlay
      ? { ...effectiveOverlay, armSpread: clamp((effectiveOverlay.armSpread || 0) + reactFlinch * 0.14 + Math.max(0, extraBustAbductRad * 0.4), 0, 1.2) }
      : (reactFlinch > 1e-4 ? { weight: 1, armSpread: reactFlinch * 0.16, rightArmLift: 0, rightArmPull: 0 } : null);

    const userArmL = useUserPose ? {
      shoulderShrugDeg: userPose.shoulderShrugL,
      shoulderFwdDeg: userPose.shoulderFwdL,
      dropDeltaDeg: userPose.armDropL,
      fwdDeg: userPose.armFwdL,
      armRollDeg: userPose.armRollL,
      elbowDeg: userPose.elbowL,
      wristRollDeg: userPose.wristRollL,
      wristFlexDeg: userPose.wristFlexL,
      wristUlnarDeg: userPose.wristUlnarL
    } : null;
    const userArmR = useUserPose ? {
      shoulderShrugDeg: userPose.shoulderShrugR,
      shoulderFwdDeg: userPose.shoulderFwdR,
      dropDeltaDeg: userPose.armDropR,
      fwdDeg: userPose.armFwdR,
      armRollDeg: userPose.armRollR,
      elbowDeg: userPose.elbowR,
      wristRollDeg: userPose.wristRollR,
      wristFlexDeg: userPose.wristFlexR,
      wristUlnarDeg: userPose.wristUlnarR
    } : null;

    let elbowAngleL = applyCalibratedArmDrop(
      bones.shoulderL, bones.upperArmL, bones.armUpRoll1L, bones.armUpRoll2L, bones.armUpRoll3L,
      bones.lowerArmL, bones.armLow02L, bones.wristRollL, bones.handL,
      armCalibL, breath, 'L', armOverlay, userArmL
    );
    let elbowAngleR = applyCalibratedArmDrop(
      bones.shoulderR, bones.upperArmR, bones.armUpRoll1R, bones.armUpRoll2R, bones.armUpRoll3R,
      bones.lowerArmR, bones.armLow02R, bones.wristRollR, bones.handR,
      armCalibR, breath, 'R', armOverlay, userArmR
    );

    if (useUserPose && userArmIK.L.active) {
      elbowAngleL = solveInteractiveHandIK('L', userArmL);
    }
    if (useUserPose && userArmIK.R.active) {
      elbowAngleR = solveInteractiveHandIK('R', userArmR);
    }

    // 3. Natural neck & head micro-motion + dedicated neck (cf_J_Neck) & head controls (with true neck-base pivot)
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
    const txHeadRoll = wEff > 1e-4 ? (wEff * (effectiveOverlay.headRollRad || 0)) : 0;
    const headPitch = (wEff > 1e-4 ? wEff * (effectiveOverlay.headPitchRad || 0) : 0) + reactHeadPitch + laughHeadPitchRad + (useUserPose ? THREE.MathUtils.degToRad(userPose.headPitch) : 0);
    const headRoll = (wTx <= 1e-4 ? THREE.MathUtils.degToRad(activePoseBlend.headRollDeg) : 0) + txHeadRoll + reactHeadRoll + laughHeadRollRad + (useUserPose ? THREE.MathUtils.degToRad(userPose.headRoll) : 0);
    const headYaw = (wEff > 1e-4 ? wEff * (effectiveOverlay.headYawRad || 0) : 0) + (useUserPose ? THREE.MathUtils.degToRad(userPose.headYaw) : 0);

    const uNeckPitch = useUserPose ? THREE.MathUtils.degToRad(userPose.neckPitch) : 0;
    const uNeckYaw = useUserPose ? THREE.MathUtils.degToRad(userPose.neckYaw) : 0;
    const uNeckRoll = useUserPose ? THREE.MathUtils.degToRad(userPose.neckRoll) : 0;

    // Safely cap combined neck rotation to protect the o_head/o_body_cf neck seam
    const netNeckPitch = clamp(headPitch * 0.35 + uNeckPitch, THREE.MathUtils.degToRad(-18.0), THREE.MathUtils.degToRad(20.0));
    const netNeckYaw = clamp(headYaw * 0.35 + uNeckYaw, THREE.MathUtils.degToRad(-22.0), THREE.MathUtils.degToRad(22.0));
    const netNeckRoll = clamp(txHeadRoll * 0.35 + uNeckRoll, THREE.MathUtils.degToRad(-14.0), THREE.MathUtils.degToRad(14.0));

    if (bones.neck && boneBasis.neck) {
      if (Math.abs(netNeckPitch) > 1e-4) applyAdditiveAxisAngle(bones.neck, boneBasis.neck.right, netNeckPitch);
      if (Math.abs(netNeckYaw) > 1e-4) applyAdditiveAxisAngle(bones.neck, boneBasis.neck.up, netNeckYaw);
      if (Math.abs(netNeckRoll) > 1e-4) applyAdditiveAxisAngle(bones.neck, boneBasis.neck.fwd, netNeckRoll);
    }
    if (bones.head && boneBasis.head) {
      if (Math.abs(headPitch) > 1e-4) applyAdditiveAxisAngle(bones.head, boneBasis.head.right, headPitch * 0.65);
      if (Math.abs(headYaw) > 1e-4) applyAdditiveAxisAngle(bones.head, boneBasis.head.up, headYaw * 0.65);
      if (Math.abs(headRoll) > 1e-4) applyAdditiveAxisAngle(bones.head, boneBasis.head.fwd, headRoll * 0.65);
    }

    if (bones.neck && bonePivots.neck) {
      applyBonePivotCompensation(bones.neck, bonePivots.neck);
    }
    if (bones.head && bonePivots.head) {
      applyBonePivotCompensation(bones.head, bonePivots.head);
    }

    // 3.5 Safe clamped leg, progressive thigh twist (LegUp01/02/03), strict 1-axis knee hinge [0..138 deg], shin roll, and ankle controls
    let kneeAngleL = 0;
    let kneeAngleR = 0;
    const applyLegPose = (sideTag, pitchDeg, rollDeg, yawDeg, kneeDeg, footPitchDeg, footYawDeg, footRollDeg) => {
      const upKey = sideTag === 'L' ? 'upperLegL' : 'upperLegR';
      const up01Key = sideTag === 'L' ? 'legUp01L' : 'legUp01R';
      const up02Key = sideTag === 'L' ? 'legUp02L' : 'legUp02R';
      const up03Key = sideTag === 'L' ? 'legUp03L' : 'legUp03R';
      const lowKey = sideTag === 'L' ? 'lowerLegL' : 'lowerLegR';
      const rollKey = sideTag === 'L' ? 'legLowRollL' : 'legLowRollR';
      const ftKey = sideTag === 'L' ? 'footL' : 'footR';
      const sign = sideTag === 'L' ? 1 : -1;
      const pRad = THREE.MathUtils.degToRad(clamp(pitchDeg, ANATOMICAL_JOINT_LIMITS.legPitch[0], ANATOMICAL_JOINT_LIMITS.legPitch[1]));
      const rRad = THREE.MathUtils.degToRad(clamp(rollDeg, ANATOMICAL_JOINT_LIMITS.legRoll[0], ANATOMICAL_JOINT_LIMITS.legRoll[1])) * sign;
      const yRad = THREE.MathUtils.degToRad(clamp(yawDeg, ANATOMICAL_JOINT_LIMITS.legYaw[0], ANATOMICAL_JOINT_LIMITS.legYaw[1]));
      const kRad = clamp(
        THREE.MathUtils.degToRad(kneeDeg),
        THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.kneeHinge[0]),
        THREE.MathUtils.degToRad(ANATOMICAL_JOINT_LIMITS.kneeHinge[1])
      );
      const fPitchRad = THREE.MathUtils.degToRad(clamp(footPitchDeg, ANATOMICAL_JOINT_LIMITS.footPitch[0], ANATOMICAL_JOINT_LIMITS.footPitch[1]));
      const fYawRad = THREE.MathUtils.degToRad(clamp(footYawDeg, ANATOMICAL_JOINT_LIMITS.footYaw[0], ANATOMICAL_JOINT_LIMITS.footYaw[1]));
      const fRollRad = THREE.MathUtils.degToRad(clamp(footRollDeg, ANATOMICAL_JOINT_LIMITS.footRoll[0], ANATOMICAL_JOINT_LIMITS.footRoll[1]));

      if (bones[upKey] && boneBasis[upKey]) {
        if (Math.abs(pRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].right, -pRad);
        if (Math.abs(rRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].fwd, rRad);
        if (Math.abs(yRad) > 1e-4) applyAdditiveAxisAngle(bones[upKey], boneBasis[upKey].up, yRad);
        if (bonePivots[upKey]) applyBonePivotCompensation(bones[upKey], bonePivots[upKey]);
      }

      // Progressive 3-stage thigh twist distribution (LegUp01 -> 42%, LegUp02 -> 70%, LegUp03 -> 90%, Knee -> 100%)
      if (Math.abs(yRad) > 1e-4) {
        const thighStages = [
          [up01Key, -0.58],
          [up02Key, -0.30],
          [up03Key, -0.10]
        ];
        for (const [key, counterRatio] of thighStages) {
          if (bones[key] && boneBasis[key]) {
            applyAdditiveAxisAngle(bones[key], boneBasis[key].up, yRad * counterRatio);
            if (bonePivots[key]) applyBonePivotCompensation(bones[key], bonePivots[key]);
          }
        }
      }

      // Strict 1-Axis Anatomical Knee Hinge on cf_J_LegLow01_L/R [0..138 deg] (ONLY flexion axis — zero twist or sideways tilt!)
      if (bones[lowKey] && boneBasis[lowKey] && kRad > 1e-4) {
        applyAdditiveAxisAngle(bones[lowKey], boneBasis[lowKey].right, kRad);
        if (bonePivots[lowKey]) applyBonePivotCompensation(bones[lowKey], bonePivots[lowKey]);
      }
      // Distribute ~45% of ankle turn (footYaw) onto cf_J_LegLowRoll_L/R so shin & ankle stay smooth
      const hasLegRoll = !!(bones[rollKey] && boneBasis[rollKey]);
      const shinTwistRad = hasLegRoll ? fYawRad * 0.45 : 0;
      const footYawRemRad = hasLegRoll ? fYawRad * 0.55 : fYawRad;
      if (hasLegRoll && Math.abs(shinTwistRad) > 1e-4) {
        applyAdditiveAxisAngle(bones[rollKey], boneBasis[rollKey].up, shinTwistRad);
        if (bonePivots[rollKey]) applyBonePivotCompensation(bones[rollKey], bonePivots[rollKey]);
      }
      if (bones[ftKey] && boneBasis[ftKey]) {
        const levelComp = pRad - kRad * 0.85 + fPitchRad;
        if (Math.abs(levelComp) > 1e-4) {
          applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].right, clamp(levelComp, THREE.MathUtils.degToRad(-35.0), THREE.MathUtils.degToRad(42.0)));
        }
        if (Math.abs(footYawRemRad) > 1e-4) {
          applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].up, clamp(footYawRemRad, THREE.MathUtils.degToRad(-30.0), THREE.MathUtils.degToRad(30.0)));
        }
        const netFootRoll = -rRad * 0.7 + fRollRad;
        if (Math.abs(netFootRoll) > 1e-4) {
          applyAdditiveAxisAngle(bones[ftKey], boneBasis[ftKey].fwd, clamp(netFootRoll, THREE.MathUtils.degToRad(-18.0), THREE.MathUtils.degToRad(18.0)));
        }
        if (bonePivots[ftKey]) applyBonePivotCompensation(bones[ftKey], bonePivots[ftKey]);
      }
      return kRad;
    };

    // 3.55 Progressive body proportion growth on kead_before ONLY (resetToRestPose restores 100% restScales & baseRootScale):
    // - Bust (~1.48x cumulative across nested Mune00_s -> Mune01_s -> Mune02_s)
    // - Hips & glutes (~1.36x on X/Z, waist stays slim!) + upper thighs (~1.22x on X/Z, child shins untouched!)
    // - Height (~1.06x moderate vertical growth, locked to y = 0.000 every frame)
    const bm = (wTx > 1e-4 && formKey === 'normal') ? clamp(transformOverlay.bodyMorph || 0, 0, 1) : 0;
    if (bm > 1e-4) {
      for (const b of morphScaleGroups.bust00) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.24 * bm), rs.y * (1 + 0.24 * bm), rs.z * (1 + 0.26 * bm));
      }
      for (const b of morphScaleGroups.bust01) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.14 * bm), rs.y * (1 + 0.14 * bm), rs.z * (1 + 0.15 * bm));
      }
      for (const b of morphScaleGroups.bust02) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.05 * bm), rs.y * (1 + 0.05 * bm), rs.z * (1 + 0.05 * bm));
      }
      for (const b of morphScaleGroups.glutes) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.36 * bm), rs.y * (1 + 0.05 * bm), rs.z * (1 + 0.38 * bm));
      }
      for (const b of morphScaleGroups.hips) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.34 * bm), rs.y, rs.z * (1 + 0.30 * bm));
      }
      for (const b of morphScaleGroups.hipBridge) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.22 * bm), rs.y, rs.z * (1 + 0.18 * bm));
      }
      for (const b of morphScaleGroups.thighUpper) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.23 * bm), rs.y, rs.z * (1 + 0.22 * bm));
      }
      for (const b of morphScaleGroups.thighMid) {
        const rs = restScales.get(b);
        if (rs) b.scale.set(rs.x * (1 + 0.18 * bm), rs.y, rs.z * (1 + 0.18 * bm));
      }
      modelRoot.scale.set(
        baseRootScale.x * (1 + 0.015 * bm),
        baseRootScale.y * (1 + 0.060 * bm),
        baseRootScale.z * (1 + 0.015 * bm)
      );
    }

    // 3.6 Legs: Interactive Pose Drag OR Zero-Float Grounded Backward-Step IK (mutually exclusive stance/swing feet!)
    let solvedGroundedHipDrop = 0;
    if (useUserPose) {
      kneeAngleL = applyLegPose('L', userPose.legPitchL, userPose.legRollL, userPose.legYawL, userPose.kneeL, userPose.footPitchL, userPose.footYawL, userPose.footRollL);
      kneeAngleR = applyLegPose('R', userPose.legPitchR, userPose.legRollR, userPose.legYawR, userPose.kneeR, userPose.footPitchR, userPose.footYawR, userPose.footRollR);
    } else if (wTx > 1e-4 && transformOverlay.groundedSteps) {
      const solved = solveGroundedStepKinematics(transformOverlay.groundedSteps);
      solvedGroundedHipDrop = solved.hipDropY;
      kneeAngleL = applyLegPose('L', solved.legL.pitchDeg * wTx, solved.legL.rollDeg * wTx, 0, solved.legL.kneeDeg * wTx, solved.legL.footPitchDeg * wTx, 0, 0);
      kneeAngleR = applyLegPose('R', solved.legR.pitchDeg * wTx, solved.legR.rollDeg * wTx, 0, solved.legR.kneeDeg * wTx, solved.legR.footPitchDeg * wTx, 0, 0);
    } else if (wTx > 1e-4 && (transformOverlay.staggerLegL || transformOverlay.staggerLegR)) {
      const sL = transformOverlay.staggerLegL;
      const sR = transformOverlay.staggerLegR;
      if (sL) kneeAngleL = applyLegPose('L', (sL.pitchDeg || 0) * wTx, (sL.rollDeg || 0) * wTx, 0, (sL.kneeDeg || 0) * wTx, (sL.footPitchDeg || 0) * wTx, 0, 0);
      if (sR) kneeAngleR = applyLegPose('R', (sR.pitchDeg || 0) * wTx, (sR.rollDeg || 0) * wTx, 0, (sR.kneeDeg || 0) * wTx, (sR.footPitchDeg || 0) * wTx, 0, 0);
    }

    // 3.65 Scenic walk_loop OR Interactive Walk Mode locomotion (pure stateless walk cycle + root XZ/Yaw)
    if (wTx <= 1e-4 && !useUserPose) {
      if (poseMode === 'walk_loop') {
        const loop = stepWalkLoop(dt);
        modelRoot.position.set(baseRootPosition.x + loop.x, baseRootPosition.y, baseRootPosition.z + loop.z);
        modelRoot.rotation.y = loop.yaw;
        if (loop.speedNorm > 0.005) {
          const wRes = applyWalkCycleOverlay(loop.phase, loop.speedNorm, elbowAngleL, elbowAngleR);
          elbowAngleL = wRes.elbowAngleL;
          elbowAngleR = wRes.elbowAngleR;
          kneeAngleL = wRes.kneeAngleL;
          kneeAngleR = wRes.kneeAngleR;
        }
      } else if (walkInput && walkInput.active && poseMode === 'idle') {
        modelRoot.position.set(baseRootPosition.x + (walkInput.x || 0), baseRootPosition.y, baseRootPosition.z + (walkInput.z || 0));
        modelRoot.rotation.y = walkInput.yaw || 0;
        if ((walkInput.speedNorm || 0) > 0.005) {
          const wRes = applyWalkCycleOverlay(walkInput.walkPhase || 0, walkInput.speedNorm, elbowAngleL, elbowAngleR);
          elbowAngleL = wRes.elbowAngleL;
          elbowAngleR = wRes.elbowAngleR;
          kneeAngleL = wRes.kneeAngleL;
          kneeAngleR = wRes.kneeAngleR;
        }
      }
    }

    // 3.7 Transform root displacement (grounded backward stagger / roaming tornado) & Y-axis spin
    if (wTx > 1e-4) {
      const rx = (transformOverlay.rootOffsetX || 0) * wTx;
      const rz = (transformOverlay.rootOffsetZ || 0) * wTx;
      modelRoot.position.set(baseRootPosition.x + rx, baseRootPosition.y, baseRootPosition.z + rz);
      if (Math.abs(transformOverlay.spinYawRad || 0) > 1e-5) {
        modelRoot.rotation.y = transformOverlay.spinYawRad;
      }

      // Lower cf_J_Hips according to true knee flexion / grounded stance-leg IK so feet stay planted
      const stanceKnee = Math.max(kneeAngleL, kneeAngleR);
      const explicitDrop = (transformOverlay.hipDropY || 0) * wTx;
      const kneeDrop = solvedGroundedHipDrop > 1e-4
        ? solvedGroundedHipDrop
        : (stanceKnee > 1e-3 ? (0.34 * (1.0 - Math.cos(stanceKnee * 0.65))) : 0);
      const totalHipDrop = clamp(kneeDrop + explicitDrop, 0, 0.16);
      if (totalHipDrop > 1e-4 && bones.hips && bones.hips.parent) {
        const dropLocal = worldMeterVecToParentLocal(bones.hips, _tmpVecC.set(0, -totalHipDrop, 0));
        bones.hips.position.add(dropLocal);
      }
    }

    // 3.74 Apply knee correctives BEFORE pre-IK ground-lock so shoe sole Y & cf_J_Head world pos are 100% final
    applyKneeCorrectives('L', kneeAngleL);
    applyKneeCorrectives('R', kneeAngleR);

    // 3.75 Pre-IK Ground-Lock so cf_J_Head world coordinates are 100% grounded before 2-Bone Arm IK solves!
    if (wTx > 1e-4 && !useUserPose) {
      groundModelToFloor();
    }

    // 3.78 True 2-Bone Arm IK (Hand-to-Mask Contact across Hold, Suction, Wood Creep & Take-Off Peel)
    if (wTx > 1e-4 && transformOverlay.armIK) {
      const ikRes = applyTransformArmIK(transformOverlay.armIK, wTx, elbowAngleL, elbowAngleR, Math.max(dt, 1 / 120));
      elbowAngleL = ikRes.elbowAngleL;
      elbowAngleR = ikRes.elbowAngleR;
    } else {
      lastSolvedMaskPose.valid = false;
      lastSolvedPeelHands.valid = false;
      resetIkDampState();
    }

    // 3.79 Persistent Compliant Push (Limbs & Head):
    // When dragging a limb into opposite arm, head, or opposite leg, gently push the contacted part
    // aside within its anatomical ROM (persists in userPose; torso & pelvis remain Solid Core).
    if (useUserPose && compliantPush && activeDragHandleId && poseMode !== 'rest' && wTx <= 1e-4) {
      compliantPush.applyCompliantPush({
        activeHandleId: activeDragHandleId,
        userPose,
        setUserPoseValue: (k, v) => setUserPoseValue(k, v, { fromPush: true }),
        modelRoot,
        armCalibL,
        armCalibR
      });
    }

    // 3.8 Tight 0-2 mm Hard-Stop Surface-Slide Self-Collision across ALL modes (Preset, Drag-Pose, ROM, AND 2-Bone Hand IK!)
    // Never skips active IK arms so hands dragged behind the back or near hips NEVER pierce pelvis/groin!
    if (selfCollision?.setHeadColliderEnabled) {
      selfCollision.setHeadColliderEnabled(!(wTx > 1e-4));
    }
    if (selfCollision && poseMode !== 'rest' && wTx <= 1e-4) {
      lastCollisionStats = selfCollision.resolveLimbCollisions({
        modelRoot,
        armCalibL,
        armCalibR,
        restQuaternions,
        elbowAngles: { L: elbowAngleL, R: elbowAngleR },
        bonePivots,
        applyBonePivotCompensation,
        skipArms: null
      });
      if (lastCollisionStats?.elbowAngles) {
        elbowAngleL = lastCollisionStats.elbowAngles.L;
        elbowAngleR = lastCollisionStats.elbowAngles.R;
      }
    } else {
      lastCollisionStats = { resolvedCount: 0, maxPenMm: 0, minClearanceMm: 999, hitPair: 'none' };
    }

    // 3.83 Direct FK Elbow Drag Protection against Head+Hair+Neck (stateless, runs only on non-IK arms when posing)
    if (useUserPose && wTx <= 1e-4) {
      if (!userArmIK.L.active) resolveFkArmHeadCollision('L');
      if (!userArmIK.R.active) resolveFkArmHeadCollision('R');
    }

    // 3.85 Final Authoritative Shoulder Anatomical Limit (Chest-Space Reach Cone + [-45,+60 deg] Swing-Twist)
    // Enforced across ALL interactive drag modes (wrist IK, elbow FK, shoulder) & presets (zero 360-deg flips!).
    if (wTx <= 1e-4) {
      enforceShoulderAnatomicalLimit('L');
      enforceShoulderAnatomicalLimit('R');
    }

    // 3.9 HS2 Elbow Corrective Joint Volume Preservation (driven by exact post-IK / post-collision elbow angles)
    applyElbowCorrectives('L', elbowAngleL);
    applyElbowCorrectives('R', elbowAngleR);

    // 4. Enforce lock on all fingers, all *_s_* deltoid/shoulder scale helpers
    lockProtectedBones(wEff > 1e-4 || useUserPose);

    // 4.5 Mandatory Per-Frame World-Space Skinned Ground-Lock (includes custom Drag-Pose & ROM Inspector -> zero mid-air floating!)
    if (poseMode !== 'rest' || wTx > 1e-4) {
      groundModelToFloor();
    }

    // 4.8 Continuous Pose-to-Pose Blending + Snapshot + Sync live anatomical elbow sculpting shader uniforms
    applyContinuousPoseBlendAndSnapshot(elbowAngleL, elbowAngleR, kneeAngleL, kneeAngleR, wEff > 1e-4 || useUserPose);
  }

  function groundModelToFloor() {
    modelRoot.updateMatrixWorld(true);
    const lowestContactY = measureLowestVisibleContactY();
    if (Number.isFinite(lowestContactY) && Math.abs(lowestContactY - STAGE_TOP_Y) > 1e-5) {
      modelRoot.position.y -= (lowestContactY - STAGE_TOP_Y);
      modelRoot.updateMatrixWorld(true);
    }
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

  function getLeftHandWorldPosition(out = new THREE.Vector3()) {
    modelRoot.updateMatrixWorld(true);
    if (bones.handL && armCalibL?.palmLocalAnchor) {
      return out.copy(armCalibL.palmLocalAnchor).applyMatrix4(bones.handL.matrixWorld);
    }
    if (bones.handL) {
      getAlignedBoneWorldPos(bones.handL, out);
      out.z -= 0.015;
      return out;
    }
    const headPos = getHeadWorldPosition(_tmpVecB);
    return out.set(headPos.x + 0.12, headPos.y - 0.08, headPos.z + 0.14);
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
   * Returns 17 anatomical joint world positions synced directly to each live bone's matrixWorld
   * via real skinned-mesh joint anchors for BOTH kead_before.glb and kead_after.glb.
   */
  function getSkeletonJoints(poseMode = 'idle') {
    modelRoot.updateMatrixWorld(true);
    const H = totalHeight;
    // Transform normalized world-meter coordinates by root rotation + translation ONLY (never double-scale!)
    const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(modelRoot.quaternion).add(modelRoot.position);

    if (hasRig) {
      const read = (role, fallback) => {
        if (bones[role]) {
          return readLiveGizmoBoneWorld(bones[role], new THREE.Vector3());
        }
        return fallback;
      };
      const hips = read('kosi01', read('hips', toWorld(0, H * 0.52, 0)));
      const spine = read('spine01', toWorld(0, H * 0.61, 0));
      const chest = read('spine02', read('spine03', toWorld(0, H * 0.72, 0)));
      const neck = read('neck', toWorld(0, H * 0.83, 0));
      const head = getHeadWorldPosition(new THREE.Vector3());
      const shoulderL = read('upperArmL', toWorld(H * 0.075, H * 0.81, -0.015));
      const elbowL = read('lowerArmL', toWorld(H * 0.16, H * 0.65, 0));
      const handL = read('handL', toWorld(H * 0.18, H * 0.49, 0.02));
      const shoulderR = read('upperArmR', toWorld(-H * 0.075, H * 0.81, -0.015));
      const elbowR = read('lowerArmR', toWorld(-H * 0.16, H * 0.65, 0));
      const handR = read('handR', toWorld(-H * 0.18, H * 0.49, 0.02));
      const hipL = read('upperLegL', toWorld(H * 0.052, H * 0.50, 0));
      const kneeL = read('lowerLegL', toWorld(H * 0.052, H * 0.27, 0.01));
      const footL = read('footL', toWorld(H * 0.052, H * 0.04, 0.02));
      const hipR = read('upperLegR', toWorld(-H * 0.052, H * 0.50, 0));
      const kneeR = read('lowerLegR', toWorld(-H * 0.052, H * 0.27, 0.01));
      const footR = read('footR', toWorld(-H * 0.052, H * 0.04, 0.02));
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
      shoulderL: armJoints ? txMeter(armJoints.shoulderL) : toWorld(H * 0.075, H * 0.815, -0.015),
      elbowL: armJoints ? txMeter(armJoints.elbowL) : toWorld(H * 0.145, H * 0.65, -0.01),
      handL: armJoints ? txMeter(armJoints.handL) : toWorld(H * 0.175, H * 0.49, 0.02),
      shoulderR: armJoints ? txMeter(armJoints.shoulderR) : toWorld(-H * 0.075, H * 0.815, -0.015),
      elbowR: armJoints ? txMeter(armJoints.elbowR) : toWorld(-H * 0.145, H * 0.65, -0.01),
      handR: armJoints ? txMeter(armJoints.handR) : toWorld(-H * 0.175, H * 0.49, 0.02),
      hipL: toWorld(H * 0.052, H * 0.50, -0.005),
      kneeL: toWorld(H * 0.052, H * 0.27, 0.005),
      footL: toWorld(H * 0.052, H * 0.04, 0.02),
      hipR: toWorld(-H * 0.052, H * 0.50, -0.005),
      kneeR: toWorld(-H * 0.052, H * 0.27, 0.005),
      footR: toWorld(-H * 0.052, H * 0.04, 0.02)
    };
  }

  /**
   * Build a mesh-synced X-Ray SkeletonHelper (LineSegments) drawing true anatomical GLB bone chains
   * aligned per-region to the sculpted mesh (excludes HS2 skirt-cage/physics/origin clutter so
   * kead_after.glb & kead_before.glb lines never float wider than the character mesh).
   */
  function createSyncedSkeletonHelper() {
    if (!hasRig) return null;

    const bonePairs = [];
    for (const bone of rawBoneMap.values()) {
      const bName = bone.name || '';
      if (SKELETON_HELPER_SKIP_REGEX.test(bName)) continue;
      const parent = bone.parent;
      if (!parent) continue;
      const pName = parent.name || '';
      if (SKELETON_HELPER_SKIP_REGEX.test(pName)) continue;
      if (parent.isBone || parent.type === 'Bone' || localAlignedAnchors.has(parent)) {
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
      for (const role of [
        'hips', 'kosi01', 'spine01', 'spine02', 'neck', 'head',
        'shoulderL', 'upperArmL', 'lowerArmL', 'armLow02L', 'handL',
        'shoulderR', 'upperArmR', 'lowerArmR', 'armLow02R', 'handR',
        'upperLegL', 'lowerLegL', 'legLowRollL', 'footL',
        'upperLegR', 'lowerLegR', 'legLowRollR', 'footR'
      ]) {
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
      userArmIK: { L: userArmIK.L.active, R: userArmIK.R.active },
      elbowBend: { L: r3(liveElbowShaderState.bendL), R: r3(liveElbowShaderState.bendR) },
      selfCollision: {
        colliderCount: selfCollision ? selfCollision.colliders.length : 0,
        lastResolvedCount: lastCollisionStats.resolvedCount,
        lastMaxPenMm: r1(lastCollisionStats.maxPenMm),
        colliders: selfCollision ? selfCollision.getColliderDebugSummary() : []
      },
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
    ANATOMICAL_JOINT_LIMITS,
    ROM_JOINT_CATALOG,
    resetToRestPose,
    groundModelToFloor,
    triggerReaction,
    update,
    getHeadWorldPosition,
    getRightHandWorldPosition,
    getLeftHandWorldPosition,
    getSolvedMaskPose,
    getSolvedPeelHands,
    getHipsWorldPosition,
    getSkeletonJoints,
    getElbowShaderConfig: () => elbowShaderConfig,
    getLiveElbowShaderState: () => liveElbowShaderState,
    getHeadHairCollider: () => headHairCollider,
    getBodyLandmarks: () => restLandmarks,
    isWalkLoopFinished: () => walkLoopState.finished,
    isPoseBlending: () => poseBlendState.active,
    POSE_IDS,
    getArmHeadClearance,
    createSyncedSkeletonHelper,
    getDebugRigReport,
    beginUserHandleDrag,
    adjustUserPose,
    resetUserPose,
    hasUserPose,
    getUserPoseValues,
    setUserPoseValue,
    resetJointGroup,
    getLastCollisionStats: () => ({ ...lastCollisionStats }),
    getColliderDebugSummary: () => (selfCollision ? selfCollision.getColliderDebugSummary() : [])
  };
}
