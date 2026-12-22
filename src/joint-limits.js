import * as THREE from 'three';

// ======================================================
// Shared Anatomical Joint Limits & ROM Catalog
// ======================================================
// Single source of truth for Natural Flexible human joint ROM across:
// - Preset poses & transitions
// - Interactive Drag-Pose (bone-manipulator.js)
// - Collapsible ROM / Joint Test Inspector UI
// - Headless Node 3D sweep verification
//
// Rules enforced:
// - Clavicles (cf_J_Shoulder_L/R) and all finger bones remain locked at restQuaternion (0 deg).
// - Elbows (cf_J_ArmLow01_L/R) and Knees (cf_J_LegLow01_L/R) are strict 1-DOF hinges (zero hyperextension).
// - Stateless evaluation: all clamps operate purely on target angles/quaternions relative to restQuaternion.

export const ANATOMICAL_JOINT_LIMITS = Object.freeze({
  // Strict 1-DOF hinges (preserves [LOCKED: ELBOW_STANDARD] for elbows)
  elbowHinge: [0.0, 140.0],
  elbowUserDragMax: 138.0,
  kneeHinge: [0.0, 140.0],
  kneeUserDragMax: 138.0,

  // Wrist & forearm pronation/supination (prevents dorsal pinch & candy-wrapper twist)
  wristFlex: [-68.0, 68.0],
  wristUlnar: [-25.0, 25.0],
  forearmTwist: [-85.0, 85.0],

  // Clavicles locked at restQuaternion per project standard
  clavicleLift: [0.0, 0.0],
  clavicleFwd: [0.0, 0.0],

  // Upper arm / shoulder (cf_J_ArmUp00_L/R) — Natural Flexible range
  upperArmDropFromTPose: [-95.0, 74.0],
  upperArmFwd: [-35.0, 135.0],
  upperArmRoll: [-60.0, 75.0],

  // Neck & Head (combined pitch [-52,+56], yaw [-73,+73], roll [-40,+40])
  neckPitch: [-22.0, 24.0],
  neckYaw: [-28.0, 28.0],
  neckRoll: [-18.0, 18.0],
  headPitch: [-30.0, 32.0],
  headYaw: [-45.0, 45.0],
  headRoll: [-22.0, 22.0],

  // Spine / Waist (distributed smoothly across Spine01..03) & Pelvis / Hips
  torsoPitch: [-28.0, 42.0],
  torsoYaw: [-40.0, 40.0],
  torsoRoll: [-26.0, 26.0],
  hipPitch: [-20.0, 24.0],
  hipYaw: [-30.0, 30.0],
  hipRoll: [-18.0, 18.0],

  // Thigh / Hip (cf_J_LegUp00_L/R) — Natural Flexible (sitting, kneeling, high leg lift)
  legPitch: [-28.0, 122.0],
  legRoll: [-14.0, 50.0],
  legYaw: [-32.0, 35.0],

  // Ankle / Foot (cf_J_Foot01/02_L/R) — Dorsiflexion [-28] to Plantarflexion [+45]
  footPitch: [-28.0, 45.0],
  footYaw: [-25.0, 28.0],
  footRoll: [-18.0, 18.0]
});

export function buildUserPoseLimits() {
  return {
    headYaw: [...ANATOMICAL_JOINT_LIMITS.headYaw],
    headPitch: [...ANATOMICAL_JOINT_LIMITS.headPitch],
    headRoll: [...ANATOMICAL_JOINT_LIMITS.headRoll],
    neckYaw: [...ANATOMICAL_JOINT_LIMITS.neckYaw],
    neckPitch: [...ANATOMICAL_JOINT_LIMITS.neckPitch],
    neckRoll: [...ANATOMICAL_JOINT_LIMITS.neckRoll],
    torsoYaw: [...ANATOMICAL_JOINT_LIMITS.torsoYaw],
    torsoPitch: [...ANATOMICAL_JOINT_LIMITS.torsoPitch],
    torsoRoll: [...ANATOMICAL_JOINT_LIMITS.torsoRoll],
    hipYaw: [...ANATOMICAL_JOINT_LIMITS.hipYaw],
    hipPitch: [...ANATOMICAL_JOINT_LIMITS.hipPitch],
    hipRoll: [...ANATOMICAL_JOINT_LIMITS.hipRoll],
    // Clavicles strictly locked at restQuaternion (0 deg)
    shoulderShrugL: [...ANATOMICAL_JOINT_LIMITS.clavicleLift],
    shoulderFwdL: [...ANATOMICAL_JOINT_LIMITS.clavicleFwd],
    shoulderShrugR: [...ANATOMICAL_JOINT_LIMITS.clavicleLift],
    shoulderFwdR: [...ANATOMICAL_JOINT_LIMITS.clavicleFwd],
    // Upper arm + strict 1-DOF elbow hinge (idle elbow is ~16 deg -> [-16, 122] spans 0..138 deg)
    armDropL: [-95.0, 14.0],
    armFwdL: [...ANATOMICAL_JOINT_LIMITS.upperArmFwd],
    armRollL: [...ANATOMICAL_JOINT_LIMITS.upperArmRoll],
    elbowL: [-16.0, ANATOMICAL_JOINT_LIMITS.elbowUserDragMax - 16.0],
    wristRollL: [...ANATOMICAL_JOINT_LIMITS.forearmTwist],
    wristFlexL: [...ANATOMICAL_JOINT_LIMITS.wristFlex],
    wristUlnarL: [...ANATOMICAL_JOINT_LIMITS.wristUlnar],
    armDropR: [-95.0, 14.0],
    armFwdR: [...ANATOMICAL_JOINT_LIMITS.upperArmFwd],
    armRollR: [...ANATOMICAL_JOINT_LIMITS.upperArmRoll],
    elbowR: [-16.0, ANATOMICAL_JOINT_LIMITS.elbowUserDragMax - 16.0],
    wristRollR: [...ANATOMICAL_JOINT_LIMITS.forearmTwist],
    wristFlexR: [...ANATOMICAL_JOINT_LIMITS.wristFlex],
    wristUlnarR: [...ANATOMICAL_JOINT_LIMITS.wristUlnar],
    // Thigh / Hip + strict 1-DOF knee hinge + Ankle / Foot
    legPitchL: [...ANATOMICAL_JOINT_LIMITS.legPitch],
    legRollL: [...ANATOMICAL_JOINT_LIMITS.legRoll],
    legYawL: [...ANATOMICAL_JOINT_LIMITS.legYaw],
    kneeL: [0.0, ANATOMICAL_JOINT_LIMITS.kneeUserDragMax],
    footPitchL: [...ANATOMICAL_JOINT_LIMITS.footPitch],
    footYawL: [...ANATOMICAL_JOINT_LIMITS.footYaw],
    footRollL: [...ANATOMICAL_JOINT_LIMITS.footRoll],
    legPitchR: [...ANATOMICAL_JOINT_LIMITS.legPitch],
    legRollR: [...ANATOMICAL_JOINT_LIMITS.legRoll],
    legYawR: [...ANATOMICAL_JOINT_LIMITS.legYaw],
    kneeR: [0.0, ANATOMICAL_JOINT_LIMITS.kneeUserDragMax],
    footPitchR: [...ANATOMICAL_JOINT_LIMITS.footPitch],
    footYawR: [...ANATOMICAL_JOINT_LIMITS.footYaw],
    footRollR: [...ANATOMICAL_JOINT_LIMITS.footRoll]
  };
}

/**
 * Structured catalog of every inspectable body joint for the ROM / Joint Test Inspector UI
 * and automated headless sweep checks.
 */
export const ROM_JOINT_CATALOG = Object.freeze([
  {
    id: 'head',
    label: 'ศีรษะ (Head)',
    axes: [
      { key: 'headPitch', label: 'ก้ม/เงย (Pitch)', min: ANATOMICAL_JOINT_LIMITS.headPitch[0], max: ANATOMICAL_JOINT_LIMITS.headPitch[1] },
      { key: 'headYaw', label: 'หันซ้าย/ขวา (Yaw)', min: ANATOMICAL_JOINT_LIMITS.headYaw[0], max: ANATOMICAL_JOINT_LIMITS.headYaw[1] },
      { key: 'headRoll', label: 'เอียงคอ (Roll)', min: ANATOMICAL_JOINT_LIMITS.headRoll[0], max: ANATOMICAL_JOINT_LIMITS.headRoll[1] }
    ]
  },
  {
    id: 'neck',
    label: 'คอ (Neck)',
    axes: [
      { key: 'neckPitch', label: 'ก้ม/เงย (Pitch)', min: ANATOMICAL_JOINT_LIMITS.neckPitch[0], max: ANATOMICAL_JOINT_LIMITS.neckPitch[1] },
      { key: 'neckYaw', label: 'หันซ้าย/ขวา (Yaw)', min: ANATOMICAL_JOINT_LIMITS.neckYaw[0], max: ANATOMICAL_JOINT_LIMITS.neckYaw[1] },
      { key: 'neckRoll', label: 'เอียง (Roll)', min: ANATOMICAL_JOINT_LIMITS.neckRoll[0], max: ANATOMICAL_JOINT_LIMITS.neckRoll[1] }
    ]
  },
  {
    id: 'torso',
    label: 'เอว/ลำตัว (Waist & Spine)',
    axes: [
      { key: 'torsoPitch', label: 'ก้ม/แอ่น (Pitch)', min: ANATOMICAL_JOINT_LIMITS.torsoPitch[0], max: ANATOMICAL_JOINT_LIMITS.torsoPitch[1] },
      { key: 'torsoYaw', label: 'บิดเอว (Yaw)', min: ANATOMICAL_JOINT_LIMITS.torsoYaw[0], max: ANATOMICAL_JOINT_LIMITS.torsoYaw[1] },
      { key: 'torsoRoll', label: 'เอียงข้าง (Roll)', min: ANATOMICAL_JOINT_LIMITS.torsoRoll[0], max: ANATOMICAL_JOINT_LIMITS.torsoRoll[1] }
    ]
  },
  {
    id: 'hips',
    label: 'สะโพก/เชิงกราน (Pelvis)',
    axes: [
      { key: 'hipPitch', label: 'กระดก/ม้วน (Pitch)', min: ANATOMICAL_JOINT_LIMITS.hipPitch[0], max: ANATOMICAL_JOINT_LIMITS.hipPitch[1] },
      { key: 'hipYaw', label: 'บิดสะโพก (Yaw)', min: ANATOMICAL_JOINT_LIMITS.hipYaw[0], max: ANATOMICAL_JOINT_LIMITS.hipYaw[1] },
      { key: 'hipRoll', label: 'เอียงสะโพก (Roll)', min: ANATOMICAL_JOINT_LIMITS.hipRoll[0], max: ANATOMICAL_JOINT_LIMITS.hipRoll[1] }
    ]
  },
  {
    id: 'upperArmL',
    label: 'ไหล่/ต้นแขนซ้าย (Arm L)',
    axes: [
      { key: 'armDropL', label: 'ยกข้าง/หุบ (Abduct)', min: -95, max: 14 },
      { key: 'armFwdL', label: 'เหวี่ยงหน้า/หลัง (Fwd)', min: ANATOMICAL_JOINT_LIMITS.upperArmFwd[0], max: ANATOMICAL_JOINT_LIMITS.upperArmFwd[1] },
      { key: 'armRollL', label: 'หมุนแกนแขน (Twist)', min: ANATOMICAL_JOINT_LIMITS.upperArmRoll[0], max: ANATOMICAL_JOINT_LIMITS.upperArmRoll[1] }
    ]
  },
  {
    id: 'upperArmR',
    label: 'ไหล่/ต้นแขนขวา (Arm R)',
    axes: [
      { key: 'armDropR', label: 'ยกข้าง/หุบ (Abduct)', min: -95, max: 14 },
      { key: 'armFwdR', label: 'เหวี่ยงหน้า/หลัง (Fwd)', min: ANATOMICAL_JOINT_LIMITS.upperArmFwd[0], max: ANATOMICAL_JOINT_LIMITS.upperArmFwd[1] },
      { key: 'armRollR', label: 'หมุนแกนแขน (Twist)', min: ANATOMICAL_JOINT_LIMITS.upperArmRoll[0], max: ANATOMICAL_JOINT_LIMITS.upperArmRoll[1] }
    ]
  },
  {
    id: 'elbowL',
    label: 'ศอกซ้าย (Elbow L · 1-DOF)',
    axes: [
      { key: 'elbowL', label: 'พับศอก (Flex)', min: -16, max: ANATOMICAL_JOINT_LIMITS.elbowUserDragMax - 16, displayOffset: 16 }
    ]
  },
  {
    id: 'elbowR',
    label: 'ศอกขวา (Elbow R · 1-DOF)',
    axes: [
      { key: 'elbowR', label: 'พับศอก (Flex)', min: -16, max: ANATOMICAL_JOINT_LIMITS.elbowUserDragMax - 16, displayOffset: 16 }
    ]
  },
  {
    id: 'wristL',
    label: 'ข้อมือซ้าย (Wrist L)',
    axes: [
      { key: 'wristFlexL', label: 'กระดก/งอ (Flex)', min: ANATOMICAL_JOINT_LIMITS.wristFlex[0], max: ANATOMICAL_JOINT_LIMITS.wristFlex[1] },
      { key: 'wristUlnarL', label: 'เอียงข้าง (Ulnar)', min: ANATOMICAL_JOINT_LIMITS.wristUlnar[0], max: ANATOMICAL_JOINT_LIMITS.wristUlnar[1] },
      { key: 'wristRollL', label: 'พลิกฝ่ามือ (Twist)', min: ANATOMICAL_JOINT_LIMITS.forearmTwist[0], max: ANATOMICAL_JOINT_LIMITS.forearmTwist[1] }
    ]
  },
  {
    id: 'wristR',
    label: 'ข้อมือขวา (Wrist R)',
    axes: [
      { key: 'wristFlexR', label: 'กระดก/งอ (Flex)', min: ANATOMICAL_JOINT_LIMITS.wristFlex[0], max: ANATOMICAL_JOINT_LIMITS.wristFlex[1] },
      { key: 'wristUlnarR', label: 'เอียงข้าง (Ulnar)', min: ANATOMICAL_JOINT_LIMITS.wristUlnar[0], max: ANATOMICAL_JOINT_LIMITS.wristUlnar[1] },
      { key: 'wristRollR', label: 'พลิกฝ่ามือ (Twist)', min: ANATOMICAL_JOINT_LIMITS.forearmTwist[0], max: ANATOMICAL_JOINT_LIMITS.forearmTwist[1] }
    ]
  },
  {
    id: 'thighL',
    label: 'ต้นขาซ้าย (Thigh L)',
    axes: [
      { key: 'legPitchL', label: 'ยกหน้า/เหยียดหลัง (Pitch)', min: ANATOMICAL_JOINT_LIMITS.legPitch[0], max: ANATOMICAL_JOINT_LIMITS.legPitch[1] },
      { key: 'legRollL', label: 'กาง/หุบขา (Abduct)', min: ANATOMICAL_JOINT_LIMITS.legRoll[0], max: ANATOMICAL_JOINT_LIMITS.legRoll[1] },
      { key: 'legYawL', label: 'หมุนปลายขา (Yaw)', min: ANATOMICAL_JOINT_LIMITS.legYaw[0], max: ANATOMICAL_JOINT_LIMITS.legYaw[1] }
    ]
  },
  {
    id: 'thighR',
    label: 'ต้นขาขวา (Thigh R)',
    axes: [
      { key: 'legPitchR', label: 'ยกหน้า/เหยียดหลัง (Pitch)', min: ANATOMICAL_JOINT_LIMITS.legPitch[0], max: ANATOMICAL_JOINT_LIMITS.legPitch[1] },
      { key: 'legRollR', label: 'กาง/หุบขา (Abduct)', min: ANATOMICAL_JOINT_LIMITS.legRoll[0], max: ANATOMICAL_JOINT_LIMITS.legRoll[1] },
      { key: 'legYawR', label: 'หมุนปลายขา (Yaw)', min: ANATOMICAL_JOINT_LIMITS.legYaw[0], max: ANATOMICAL_JOINT_LIMITS.legYaw[1] }
    ]
  },
  {
    id: 'kneeL',
    label: 'เข่า/น่องซ้าย (Knee L · 1-DOF)',
    axes: [
      { key: 'kneeL', label: 'พับเข่า (Flex)', min: 0, max: ANATOMICAL_JOINT_LIMITS.kneeUserDragMax }
    ]
  },
  {
    id: 'kneeR',
    label: 'เข่า/น่องขวา (Knee R · 1-DOF)',
    axes: [
      { key: 'kneeR', label: 'พับเข่า (Flex)', min: 0, max: ANATOMICAL_JOINT_LIMITS.kneeUserDragMax }
    ]
  },
  {
    id: 'ankleL',
    label: 'ข้อเท้าซ้าย (Ankle L)',
    axes: [
      { key: 'footPitchL', label: 'กระดก/จิกเท้า (Pitch)', min: ANATOMICAL_JOINT_LIMITS.footPitch[0], max: ANATOMICAL_JOINT_LIMITS.footPitch[1] },
      { key: 'footYawL', label: 'บิดปลายเท้า (Yaw)', min: ANATOMICAL_JOINT_LIMITS.footYaw[0], max: ANATOMICAL_JOINT_LIMITS.footYaw[1] },
      { key: 'footRollL', label: 'พลิกข้อเท้า (Roll)', min: ANATOMICAL_JOINT_LIMITS.footRoll[0], max: ANATOMICAL_JOINT_LIMITS.footRoll[1] }
    ]
  },
  {
    id: 'ankleR',
    label: 'ข้อเท้าขวา (Ankle R)',
    axes: [
      { key: 'footPitchR', label: 'กระดก/จิกเท้า (Pitch)', min: ANATOMICAL_JOINT_LIMITS.footPitch[0], max: ANATOMICAL_JOINT_LIMITS.footPitch[1] },
      { key: 'footYawR', label: 'บิดปลายเท้า (Yaw)', min: ANATOMICAL_JOINT_LIMITS.footYaw[0], max: ANATOMICAL_JOINT_LIMITS.footYaw[1] },
      { key: 'footRollR', label: 'พลิกข้อเท้า (Roll)', min: ANATOMICAL_JOINT_LIMITS.footRoll[0], max: ANATOMICAL_JOINT_LIMITS.footRoll[1] }
    ]
  }
]);

const _qRel = new THREE.Quaternion();
const _qTwist = new THREE.Quaternion();
const _qSwing = new THREE.Quaternion();
const _qAxis = new THREE.Vector3();

function clamp(v, min, max) {
  return v < min ? min : (v > max ? max : v);
}

/**
 * Stateless Quaternion Swing-Twist clamp around a bone's true longitudinal axis.
 * Prevents 180-degree wrap-around flips, candy-wrapper twisting, and non-finite NaN drift.
 */
export function clampBoneSwingTwist(bone, restQ, localLongAxis, maxSwingDeg, minTwistDeg, maxTwistDeg) {
  if (!bone || !restQ || !localLongAxis) return false;
  if (!Number.isFinite(bone.quaternion.x) || !Number.isFinite(bone.quaternion.w)) {
    bone.quaternion.copy(restQ);
    return true;
  }

  _qRel.copy(restQ).invert().multiply(bone.quaternion).normalize();
  if (_qRel.w < 0) _qRel.set(-_qRel.x, -_qRel.y, -_qRel.z, -_qRel.w);

  const ax = localLongAxis;
  const proj = _qRel.x * ax.x + _qRel.y * ax.y + _qRel.z * ax.z;
  _qTwist.set(ax.x * proj, ax.y * proj, ax.z * proj, _qRel.w);

  let twistRad = 0;
  if (_qTwist.lengthSq() > 1e-8) {
    _qTwist.normalize();
    const s = _qTwist.x * ax.x + _qTwist.y * ax.y + _qTwist.z * ax.z;
    twistRad = 2 * Math.atan2(s, _qTwist.w);
  } else {
    _qTwist.identity();
  }

  _qSwing.copy(_qRel).multiply(_qTwist.clone().invert()).normalize();
  if (_qSwing.w < 0) _qSwing.set(-_qSwing.x, -_qSwing.y, -_qSwing.z, -_qSwing.w);

  const swingRad = 2 * Math.acos(clamp(_qSwing.w, -1, 1));
  const maxSwingRad = THREE.MathUtils.degToRad(maxSwingDeg);
  const minTwistRad = THREE.MathUtils.degToRad(minTwistDeg);
  const maxTwistRad = THREE.MathUtils.degToRad(maxTwistDeg);

  let changed = false;
  if (swingRad > maxSwingRad && swingRad > 1e-5) {
    const sinHalf = Math.sqrt(Math.max(1e-10, 1 - _qSwing.w * _qSwing.w));
    _qAxis.set(_qSwing.x / sinHalf, _qSwing.y / sinHalf, _qSwing.z / sinHalf).normalize();
    _qSwing.setFromAxisAngle(_qAxis, maxSwingRad);
    changed = true;
  }

  const clampedTwist = clamp(twistRad, minTwistRad, maxTwistRad);
  if (Math.abs(clampedTwist - twistRad) > 1e-4) {
    _qTwist.setFromAxisAngle(ax, clampedTwist);
    changed = true;
  }

  if (changed) {
    bone.quaternion.copy(restQ).multiply(_qSwing).multiply(_qTwist).normalize();
  }
  return changed;
}

/**
 * Clamp every key in a userPose map against USER_POSE_LIMITS in-place.
 */
export function clampAllUserPoseAngles(userPose, limits) {
  if (!userPose || !limits) return;
  for (const key of Object.keys(limits)) {
    const lim = limits[key];
    const v = Number(userPose[key]);
    userPose[key] = Number.isFinite(v) ? clamp(v, lim[0], lim[1]) : 0;
  }
}
