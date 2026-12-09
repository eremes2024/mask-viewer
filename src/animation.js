import * as THREE from "three";
import {
  clamp,
  smoothstep01,
  LIPSTICK_PRESETS,
  CHARACTERS,
  charStates,
  state,
  TRANSFORM_SLOWDOWN,
  HIPS_BASE_Y,
  BASE_SPINE_Y,
  BASE_CHEST_Y,
  BASE_THIGH_LEN,
  BASE_CALF_LEN,
  MORPH_GROWTH,
  LEG_HEIGHT_GROWTH,
  TOTAL_HEIGHT_GROWTH,
  FOOT_SOLE_DROP,
  HEAD_SCALE_NORM,
  HEAD_SCALE_MASK,
  mannequin,
  getMannequin
} from "./config.js";
import { HEAD_MORPH_INDEX, HEAD_LANDMARKS } from "./head-geo.js";
import { HEAD_BONE_LOCAL_Y, evalHeadAnchorOffsetY, NORMAL_EYE_X_SHIFT, NORMAL_EYE_Z_RECESS, NORMAL_EYE_ORBIT_YAW, HEAD_ANCHOR_Z_COMP_NORM } from "./head-sculpt.js";

const _browColNorm = new THREE.Color(0x2f1f19);
const _browColMask = new THREE.Color(0x1b110f);

// Bridge for UI & Audio effects initiated from animation / transformation
let _uiBridge = {
  setCustomSpeech: () => {},
  spawnFloatingSFX: () => {},
  triggerInteraction: () => {},
  updateHUD: () => {}
};

export function setupAnimationBridge(bridge) {
  Object.assign(_uiBridge, bridge);
}

function setCustomSpeech(...args) { _uiBridge.setCustomSpeech?.(...args); }
function spawnFloatingSFX(...args) { _uiBridge.spawnFloatingSFX?.(...args); }
function triggerInteraction(...args) { _uiBridge.triggerInteraction?.(...args); }
function updateHUD(...args) { _uiBridge.updateHUD?.(...args); }

// Magic light reference and controller
let _magicLight = null;
export function setMagicLight(light) {
  _magicLight = light;
}

const magicLight = {
  get intensity() { return _magicLight ? _magicLight.intensity : 0; },
  set intensity(v) { if (_magicLight) _magicLight.intensity = v; }
};

export function setMagicLightIntensity(val) {
  magicLight.intensity = val;
}

export const HELD_POSES = new Set([
  'pose_glam',
  'pose_sit',
  'pose_puppy',
  'pose_walk',
  'pose_shy',
  'pose_confident',
  'pose_tease',
  'story_plead',
  'story_cold'
]);

export function startMaskTransformation(dir, opts = {}) {
  if (state.inspectMorphScrub !== null && state.inspectMorphScrub !== undefined) {
    state.inspectMorphScrub = null;
    state.isTransforming = false;
  }
  if (state.isTransforming) return false;
  const {
    storyMode = false,
    forceTransformMode = null,
    startLine = null,
    startSfx = null,
    transformBeats = null,
    onComplete = null
  } = opts;

  state.activePose = null;
  state.tongueMode = 'none';
  if (charStates[state.activeChar]) charStates[state.activeChar].tongueMode = 'none';
  state.currentAnim = 'idle';
  state.isTransforming = true;
  state.transformTimer = 0;
  state.beatStep = 0;
  state.transformDir = dir >= 0 ? 1 : -1;
  state.transformStoryMode = !!storyMode;
  state.transformStoryBeats = transformBeats || null;
  state.onTransformComplete = typeof onComplete === 'function' ? onComplete : null;
  const charDef = CHARACTERS[state.activeChar];

  if (state.transformDir === 1) {
    state.normalGlassesBeforeMask = !!state.outfitPieces.glasses;
    state.glassesOpacity = state.normalGlassesBeforeMask ? 1 : 0;
    state.transformMode = forceTransformMode || (state.mood <= 45 ? 'resist' : 'willing');
    const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
    const liftLine = startLine || (state.transformMode === 'resist'
      ? charDef.transformBeats.liftResist
      : charDef.transformBeats.liftWilling);
    setCustomSpeech(normalName, liftLine, 'normal');
    spawnFloatingSFX(startSfx || charDef.transformSfx.lift, 'sfx-accent');
    updateHUD(0, '🪵');
  } else {
    const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;
    setCustomSpeech(maskName, startLine || charDef.transformBeats.peelStart, 'mask');
    spawnFloatingSFX(startSfx || charDef.transformSfx.peelStart, 'sfx-accent');
    updateHUD(0, '✋');
  }
  return true;
}


const _tmpLipTargetCol = new THREE.Color();
const _tmpLipSheenNorm = new THREE.Color(0xe8a49c);
const _tmpLipSheenTarget = new THREE.Color();

export function applyBodyAndAppearance(bodyM, faceM) {
  const mannequin = getMannequin();
  if (!mannequin) return;
  const {
    def,
    bodySkinnedMesh,
    stockingOverlayMesh,
    nippleSkinnedMesh,
    pastiesSkinnedMesh,
    pantiesOverlayMesh,
    pubicHairShellMesh,
    bodyUniforms,
    cranialShell,
    faceUniforms,
    colors
  } = mannequin;

  // 1. Morph Target ร่างกาย + จัดการสถานะถอดชุด/ใส่ชุดแยกชิ้นและชุด Full Catsuit แบบ Zero Clipping 100%
  const pieces = state.outfitPieces;
  const suitOn = !!pieces.suit;
  const catsuitOn = !!pieces.catsuit;
  const latexTopOn = !!pieces.latexTop;
  const latexPantiesOn = !!pieces.latexPanties;
  const pastiesOn = !!pieces.pasties;
  const pantiesOn = !!pieces.panties;
  const stockingsOn = !!pieces.stockings;
  const shoesOn = !!pieces.shoes;
  const glassesOn = !!pieces.glasses;

  bodySkinnedMesh.morphTargetInfluences[0] = bodyM;
  stockingOverlayMesh.morphTargetInfluences[0] = bodyM;
  nippleSkinnedMesh.morphTargetInfluences[0] = bodyM;
  if (pastiesSkinnedMesh) pastiesSkinnedMesh.morphTargetInfluences[0] = bodyM;
  if (pantiesOverlayMesh) pantiesOverlayMesh.morphTargetInfluences[0] = bodyM;
  pubicHairShellMesh.morphTargetInfluences[0] = bodyM;

  // ปรับอัตราส่วนขนาดศีรษะเทียบกับลำตัว (Head-to-Body Ratio) ให้สมดุลทั้งร่างปกติ (155 ซม.) และร่างหน้ากาก (~173.6 ซม.) และซิงก์ 0.000 มม. กับ headMesh (SkinnedMesh)
  const headAnchorMorph = state.isTransforming ? (state.headGeomMorph ?? faceM) : faceM;
  if (mannequin.headAnchor) {
    const curHeadScale = THREE.MathUtils.lerp(HEAD_SCALE_NORM, HEAD_SCALE_MASK, headAnchorMorph);
    mannequin.headAnchor.scale.setScalar(curHeadScale);
    mannequin.headAnchor.position.y = evalHeadAnchorOffsetY(curHeadScale);
  }

  bodyUniforms.uSuitMorph.value = bodyM;
  bodyUniforms.uSuitOn.value = suitOn ? 1.0 : 0.0;
  bodyUniforms.uCatsuitOn.value = catsuitOn ? 1.0 : 0.0;
  if (bodyUniforms.uLatexTopOn) bodyUniforms.uLatexTopOn.value = latexTopOn ? 1.0 : 0.0;
  if (bodyUniforms.uLatexPantiesOn) bodyUniforms.uLatexPantiesOn.value = latexPantiesOn ? 1.0 : 0.0;
  if (bodyUniforms.uPantiesOn) bodyUniforms.uPantiesOn.value = pantiesOn ? 1.0 : 0.0;

  // ถุงน่องโปร่งแสงควบคุมแยกอิสระได้ทั้ง 2 ร่าง (ซ่อนอัตโนมัติเมื่อสวม Full Catsuit เพื่อไม่ให้บดบังความเงาของ Latex)
  const showStockings = stockingsOn && !catsuitOn;
  stockingOverlayMesh.visible = showStockings;
  for (const fm of mannequin.allFootStockingMeshes) {
    fm.visible = showStockings;
  }
  // ระบบซ้อนเลเยอร์เสื้อผ้าตามจริง:
  // - แผ่นแปะจุก (pasties): แสดงตลอดเมื่อเปิด (Shader ปรับผิวตามชั้นนอก bare / latexTop / suit / catsuit และซ่อนหัวนมแหลม 100%)
  // - กกน.ลูกไม้ (panties): ซ่อนใต้ Catsuit (แสดง Vacuum-Molded Panty Line บน bodyMat แทน), ใต้ suit แพลมเฉพาะขอบที่พ้นขอบชุด
  if (pastiesSkinnedMesh) pastiesSkinnedMesh.visible = pastiesOn;
  if (pantiesOverlayMesh) pantiesOverlayMesh.visible = pantiesOn && !catsuitOn && !latexPantiesOn;
  nippleSkinnedMesh.visible = (!suitOn || catsuitOn || latexTopOn) && !pastiesOn;
  pubicHairShellMesh.visible = !suitOn && !catsuitOn && !latexPantiesOn && bodyM < 0.78;
  if (mannequin.allToeNails) {
    for (const tn of mannequin.allToeNails) {
      tn.visible = !catsuitOn;
    }
  }

  // 2. สลับและเกลี่ยระดับรองเท้าระหว่างรองเท้าผ้าใบ (155 ซม.) <-> รองเท้าส้นสูงสีทองทรงหัวแบนโค้งมน (165 ซม.)
  // พร้อมสลับโมเดลเท้า: ถอดรองเท้า -> เท้าเปล่าแบนราบ 0° + นิ้วเท้า 5 นิ้ว | ใส่ส้นสูง -> เท้าโค้งทรงส้นสูงพอดีรองเท้าไม่ทะลุและข้อเท้ากลมกลืน
  const curAnkleY = THREE.MathUtils.lerp(mannequin.normAnkleY, mannequin.maskAnkleY, bodyM);
  const useGoldPump = bodyM >= 0.50;
  mannequin.leftSneakerGroup.visible = !useGoldPump && shoesOn;
  mannequin.rightSneakerGroup.visible = !useGoldPump && shoesOn;
  mannequin.leftPumpGroup.visible = useGoldPump && shoesOn;
  mannequin.rightPumpGroup.visible = useGoldPump && shoesOn;

  const pyPump = curAnkleY / Math.max(0.01, mannequin.maskAnkleY);

  const footAnkleXZ = THREE.MathUtils.lerp(1.0, 1.04, bodyM);

  for (const fd of [mannequin.leftFootDetail, mannequin.rightFootDetail]) {
    fd.footArchPivot.rotation.x = 0.0;
    fd.footArchPivot.position.set(0, 0, 0);
    if (!shoesOn) {
      fd.footArchPivot.visible = true;
      fd.bareFootGroup.visible = true;
      fd.bareFootGroup.scale.set(1.0, 1.0, 1.0);
      if (fd.footSkinMesh && fd.footSkinMesh.morphTargetInfluences) fd.footSkinMesh.morphTargetInfluences[0] = bodyM;
      if (fd.footHoseMesh && fd.footHoseMesh.morphTargetInfluences) fd.footHoseMesh.morphTargetInfluences[0] = bodyM;
      fd.shoeFootGroup.visible = false;
      fd.toesGroup.visible = true;
    } else if (useGoldPump) {
      fd.footArchPivot.visible = true;
      fd.bareFootGroup.visible = false;
      fd.shoeFootGroup.visible = true;
      fd.shoeFootGroup.scale.set(1.0, pyPump, 1.0);
      fd.toesGroup.visible = false;
    } else {
      fd.footArchPivot.visible = false;
      fd.bareFootGroup.visible = false;
      fd.shoeFootGroup.visible = false;
      fd.toesGroup.visible = false;
    }
  }

  // สีเล็บเท้าสั้นพอดีธรรมชาติ: ร่างปกติสีเล็บธรรมชาติ -> ร่างหน้ากากสีดำเงาตรงกับเล็บมือ (คงขนาดสั้นธรรมชาติเสมอ)
  mannequin.toeNailMat.color.lerpColors(colors.nailColorNormal, colors.nailColorMask, bodyM);
  mannequin.toeNailMat.roughness = THREE.MathUtils.lerp(0.44, 0.07, bodyM);
  mannequin.toeNailMat.clearcoat = THREE.MathUtils.lerp(0.18, 1.0, bodyM);

  if (!useGoldPump) {
    const sy = curAnkleY / Math.max(0.01, mannequin.normAnkleY);
    mannequin.leftSneakerGroup.scale.set(1.0, sy, 1.0);
    mannequin.rightSneakerGroup.scale.set(1.0, sy, 1.0);
  } else {
    mannequin.leftPumpGroup.scale.set(1.0, pyPump, 1.0);
    mannequin.rightPumpGroup.scale.set(1.0, pyPump, 1.0);
  }

  // 3. จัดการทรงผมทั้ง 2 ร่าง (ปิดกระหม่อมและโคนผมสนิท 100% + จางหางม้าโปร่งแสงหลังไม้เชื่อมท้ายทอย + Back-to-Front Fade ตอนถอดหน้ากาก)
  const setMaskHairFade = (maxPhi) => {
    if (mannequin.maskHairUniforms) mannequin.maskHairUniforms.uMaxPhi.value = maxPhi;
    if (mannequin.maskHairMat) {
      const fading = maxPhi < 1.18;
      if (mannequin.maskHairMat.transparent !== fading) {
        mannequin.maskHairMat.transparent = fading;
        mannequin.maskHairMat.depthWrite = !fading;
        mannequin.maskHairMat.needsUpdate = true;
      }
    }
  };
  const setPonytailFade = (fadeVal) => {
    const f = clamp(fadeVal, 0.0, 1.0);
    mannequin.ponytailGroup.scale.setScalar(1.0);
    mannequin.ponytailGroup.position.set(0, 0, 0);
    mannequin.ponytailGroup.visible = f > 0.01;
    if (mannequin.ponytailUniforms) mannequin.ponytailUniforms.uPonyFade.value = f;
    const fading = f < 0.995;
    if (mannequin.ponytailMat && mannequin.ponytailMat.transparent !== fading) {
      mannequin.ponytailMat.transparent = fading;
      mannequin.ponytailMat.depthWrite = !fading;
      mannequin.ponytailMat.needsUpdate = true;
    }
    if (mannequin.bunTieMat) {
      mannequin.bunTieMat.opacity = f;
      if (mannequin.bunTieMat.transparent !== fading) {
        mannequin.bunTieMat.transparent = fading;
        mannequin.bunTieMat.depthWrite = !fading;
        mannequin.bunTieMat.needsUpdate = true;
      }
    }
  };

  if (!state.isTransforming) {
    const isMaskForm = state.form === 'mask';
    mannequin.normalHairGroup.visible = !isMaskForm;
    if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = !isMaskForm;
    mannequin.normalHairUniforms.uMinPhi.value = 0.0;
    setPonytailFade(isMaskForm ? 0.0 : 1.0);

    setMaskHairFade(1.25);
    mannequin.maskHairGroup.visible = isMaskForm;
    mannequin.maskHairGroup.scale.setScalar(1.0);
    mannequin.maskBangsMesh.scale.setScalar(1.0);
    mannequin.lowBunGroup.scale.setScalar(1.0);
    mannequin.maskSideHairGroup.scale.set(1, 1, 1);
  } else if (state.transformDir === 1) {
    const tt = state.transformTimer;
    setMaskHairFade(1.25);
    if (tt < 1.9) {
      mannequin.normalHairGroup.visible = true;
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = true;
      mannequin.normalHairUniforms.uMinPhi.value = 0.0;
      setPonytailFade(1.0);
      mannequin.maskHairGroup.visible = false;
    } else if (tt < 3.9) {
      // ช่วงเนื้อไม้งอกครอบหัว: ไม้งอกเชื่อมปิดกะโหลกด้านหลังก่อนถึงตัวหางม้า (shellWoodGrow < 0.78 คงหางม้าทึบ 100%, หลังเชื่อมปิดเริ่มไล่จาง uPonyFade)
      const capVis = state.shellWoodGrow < 0.97;
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = capVis;
      mannequin.normalHairUniforms.uMinPhi.value = 0.28 + state.shellWoodGrow * 0.74;
      const ponyFade = state.shellWoodGrow < 0.78
        ? 1.0
        : 1.0 - smoothstep01(clamp((tt - 3.45) / 1.40, 0, 1));
      setPonytailFade(ponyFade);
      mannequin.normalHairGroup.visible = capVis || mannequin.ponytailGroup.visible;
      mannequin.maskHairGroup.visible = false;
    } else if (tt < 5.8) {
      // ช่วงซึมเป็นยางสีเขียว: หางม้าค่อยๆ จางหายโปร่งแสงลื่นไหลต่อเนื่องจนหมดจดช่วง tt: 3.45..4.85 (ห้ามหด scale เป็นก้อน)
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = false;
      const ponyFade = 1.0 - smoothstep01(clamp((tt - 3.45) / 1.40, 0, 1));
      setPonytailFade(ponyFade);
      mannequin.normalHairGroup.visible = mannequin.ponytailGroup.visible;
      mannequin.maskHairGroup.visible = false;
    } else {
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = false;
      setPonytailFade(0.0);
      mannequin.normalHairGroup.visible = false;
      const maskHairAppear = smoothstep01(clamp((bodyM - 0.15) / 0.50, 0, 1));
      mannequin.maskHairGroup.visible = maskHairAppear > 0.01;
      const hs = Math.max(0.001, maskHairAppear);
      mannequin.maskHairGroup.scale.setScalar(hs);
      mannequin.maskBangsMesh.scale.setScalar(hs);
      mannequin.lowBunGroup.scale.setScalar(hs);
      mannequin.maskSideHairGroup.scale.setScalar(hs);
    }
  } else {
    const tt = state.transformTimer;
    // คงขนาดผมร่างหน้ากากไว้เต็มทรง 1.0 ตลอดการถอดหน้ากาก และใช้ Back-to-Front Translucent Fade ตามแรงดึงลอกยาง
    mannequin.maskHairGroup.scale.setScalar(1.0);
    mannequin.maskBangsMesh.scale.setScalar(1.0);
    mannequin.lowBunGroup.scale.setScalar(1.0);
    mannequin.maskSideHairGroup.scale.set(1, 1, 1);

    if (tt < 1.25) {
      // ช่วงยกมือเอื้อมจับขอบยางด้านหลังศีรษะ: คงผมร่างหน้ากากทึบเต็มทรง 100% ยังไม่จางหายก่อนเริ่มออกแรงดึง
      setMaskHairFade(1.25);
      mannequin.maskHairGroup.visible = true;
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = false;
      setPonytailFade(0.0);
      mannequin.normalHairGroup.visible = false;
    } else if (tt < 3.75) {
      // ช่วงออกแรงดึงลอกยางจากท้ายทอยมาด้านหน้า: ผมร่างหน้ากากค่อยๆ จางโปร่งแสงจากหลังไปหน้า และหางม้าค่อยๆ ปรากฏคืนด้วย uPonyFade
      const peelP = clamp((tt - 1.25) / 2.50, 0, 1);
      const fadeT = smoothstep01(clamp((peelP - 0.02) / 0.84, 0, 1));
      const maxPhi = THREE.MathUtils.lerp(1.10, -0.12, fadeT);
      setMaskHairFade(maxPhi);
      mannequin.maskHairGroup.visible = maxPhi > -0.11;
      mannequin.normalHairGroup.visible = true;
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = true;
      mannequin.normalHairUniforms.uMinPhi.value = state.maskPeelPhi + 0.02;
      const ponyAppear = smoothstep01(clamp((0.68 - state.maskPeelPhi) / 0.26, 0, 1));
      setPonytailFade(ponyAppear);
    } else {
      setMaskHairFade(1.25);
      mannequin.maskHairGroup.visible = false;
      mannequin.normalHairGroup.visible = true;
      if (mannequin.normalCapGroup) mannequin.normalCapGroup.visible = true;
      const fullHair = state.faceMorphCurrent < 0.5 ? 0.0 : (state.maskPeelPhi + 0.02);
      mannequin.normalHairUniforms.uMinPhi.value = fullHair;
      setPonytailFade(1.0);
    }
  }

  if (state.inspectHideHair) {
    if (mannequin.normalHairGroup) mannequin.normalHairGroup.visible = false;
    if (mannequin.maskHairGroup) mannequin.maskHairGroup.visible = false;
    if (mannequin.ponytailGroup) mannequin.ponytailGroup.visible = false;
  }

  // แสดงใบหูทั้ง 2 ร่าง: ในร่างหน้ากากใบหูเคลือบด้วยเนื้อยางสีเขียวด้าน-ซาตินเต็มใบและเห็นชัดเจนทุกมุม
  mannequin.earL.visible = true;
  mannequin.earR.visible = true;

  // 4. อัปเดตโครงหน้า SubD All-Quad, ม่านตาสีแดงสดใสมีมิติ และริมฝีปาก Vermilion Loop ต่อเนื่อง
  // Shader ใน faceMat บังคับหน้ากากยางสีเขียวให้เป็น Strict Ultra-Matte 100% (roughness=1.0, clearcoat=0, directSpecular=0, indirectSpecular=0)
  // พร้อมรักษาค่าพื้นฐานของผิวลำคอบน headMesh ให้ตรงกับลำคอบน bodySkinnedMesh แบบไร้รอยต่อ 100%
  const headGeomM = state.isTransforming ? (state.headGeomMorph ?? faceM) : faceM;
  const lipRevealVal = state.isTransforming ? (state.lipReveal ?? 1.0) : 1.0;
  const lipColorM = clamp(faceM * lipRevealVal, 0.0, 1.0);
  mannequin.headMesh.frustumCulled = false;
  mannequin.headMesh.morphTargetInfluences[HEAD_MORPH_INDEX.maskForm] = headGeomM;
  faceUniforms.uFaceMorph.value = faceM;
  faceUniforms.uMaskPeelPhi.value = state.maskPeelPhi;
  faceUniforms.uMouthOpenCut.value = mannequin.headMesh.morphTargetInfluences[HEAD_MORPH_INDEX.openMouth] || 0.0;
  if (faceUniforms.uLipReveal) faceUniforms.uLipReveal.value = lipRevealVal;
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.56, 0.52, faceM);
  mannequin.faceMat.bumpScale = THREE.MathUtils.lerp(0.0008, 0.0, faceM);
  mannequin.faceMat.sheen = 0.38;
  mannequin.faceMat.reflectivity = 0.48;
  mannequin.faceMat.specularIntensity = 1.0;
  mannequin.faceMat.envMapIntensity = 1.0;

  const eyeXCur = HEAD_LANDMARKS.eyeX + THREE.MathUtils.lerp(NORMAL_EYE_X_SHIFT, 0.0, faceM);
  const eyeZCur = THREE.MathUtils.lerp(HEAD_LANDMARKS.eyeZ + NORMAL_EYE_Z_RECESS + HEAD_ANCHOR_Z_COMP_NORM, HEAD_LANDMARKS.eyeZ, faceM);
  const eyeYawBase = THREE.MathUtils.lerp(NORMAL_EYE_ORBIT_YAW, 0.065, faceM);
  if (mannequin.leftEye?.eyeGroup) {
    mannequin.leftEye.eyeGroup.position.x = -eyeXCur;
    mannequin.leftEye.eyeGroup.position.z = eyeZCur;
    mannequin.leftEye.eyeGroup.rotation.y = -eyeYawBase;
  }
  if (mannequin.rightEye?.eyeGroup) {
    mannequin.rightEye.eyeGroup.position.x = eyeXCur;
    mannequin.rightEye.eyeGroup.position.z = eyeZCur;
    mannequin.rightEye.eyeGroup.rotation.y = eyeYawBase;
  }
  const esx = THREE.MathUtils.lerp(1.04, 1.04, faceM);
  const esy = THREE.MathUtils.lerp(1.00, 1.00, faceM);
  const esz = THREE.MathUtils.lerp(0.85, 0.94, faceM);
  if (mannequin.leftEye?.eyeShapeGroup) mannequin.leftEye.eyeShapeGroup.scale.set(esx, esy, esz);
  if (mannequin.rightEye?.eyeShapeGroup) mannequin.rightEye.eyeShapeGroup.scale.set(esx, esy, esz);

  if (mannequin.leftEye.lashStrip) {
    mannequin.leftEye.lashStrip.morphTargetInfluences[0] = headGeomM;
  }
  if (mannequin.rightEye.lashStrip) {
    mannequin.rightEye.lashStrip.morphTargetInfluences[0] = headGeomM;
  }

  mannequin.irisMat.color.lerpColors(colors.irisColorNormal, colors.irisColorMask, faceM);
  mannequin.irisMat.emissive.lerpColors(colors.irisEmissiveNormal, colors.irisEmissiveMask, faceM);
  mannequin.irisMat.emissiveIntensity = THREE.MathUtils.lerp(0.18, 0.42, faceM);

  // เกลี่ยสีและความฉ่ำวาวของริมฝีปากต่อเนื่องจาก lipstickNormal (ค่าเริ่มต้น none) -> lipstickMask (ค่าเริ่มต้น red) ซิงก์กับ uLipReveal
  const normLipPreset = LIPSTICK_PRESETS[state.lipstickNormal] || LIPSTICK_PRESETS.none;
  const maskLipPreset = LIPSTICK_PRESETS[state.lipstickMask] || LIPSTICK_PRESETS.red;
  const _tmpLipNorm = _tmpLipSheenNorm.setHex(normLipPreset.color);
  _tmpLipTargetCol.setHex(maskLipPreset.color);
  mannequin.maskLipstickMat.color.lerpColors(_tmpLipNorm, _tmpLipTargetCol, lipColorM);
  _tmpLipSheenNorm.setHex(normLipPreset.sheen);
  _tmpLipSheenTarget.setHex(maskLipPreset.sheen);
  mannequin.maskLipstickMat.sheenColor.lerpColors(_tmpLipSheenNorm, _tmpLipSheenTarget, lipColorM);
  const lipGlossCur = THREE.MathUtils.lerp(normLipPreset.gloss ?? 0.0, maskLipPreset.gloss ?? 1.0, lipColorM);
  mannequin.maskLipstickMat.roughness = THREE.MathUtils.lerp(0.46, 0.075, lipGlossCur);
  mannequin.maskLipstickMat.clearcoat = THREE.MathUtils.lerp(0.08, 1.0, lipGlossCur);
  mannequin.maskLipstickMat.envMapIntensity = THREE.MathUtils.lerp(0.48, 1.24, lipGlossCur);
  if (faceUniforms.uLipCol?.value) faceUniforms.uLipCol.value.copy(mannequin.maskLipstickMat.color);
  if (faceUniforms.uLipSheenCol?.value) faceUniforms.uLipSheenCol.value.copy(mannequin.maskLipstickMat.sheenColor);
  if (faceUniforms.uLipGloss) faceUniforms.uLipGloss.value = lipGlossCur;
  mannequin.maskGrinGroup.visible = true;

  // 5. เปลือกหน้ากากหุ้มศีรษะชิ้นเดียว (Strict Ultra-Matte: envMapIntensity = 0.0, roughness = 1.0 เมื่อซึมเป็นหน้ากากยางสีเขียว)
  cranialShell.shellMesh.visible = state.shellVisible;
  cranialShell.shellUniforms.uWoodGrow.value = state.shellWoodGrow;
  cranialShell.shellUniforms.uRubberInfuse.value = state.shellRubberInfuse;
  cranialShell.shellMat.roughness = THREE.MathUtils.lerp(0.86, 0.64, state.shellRubberInfuse);
  cranialShell.shellMat.bumpScale = THREE.MathUtils.lerp(0.0065, 0.0, state.shellRubberInfuse);
  cranialShell.shellMat.envMapIntensity = THREE.MathUtils.lerp(0.28, 0.24, state.shellRubberInfuse);

  // 6. มอร์ฟขนาดม่านตาและรูม่านตาบนผิวลูกตาเดิม + ยกกลุ่ม irisPivot (+0.75 มม. ตามผิวทรงกลมให้เปลือกตาบนคลุม ~18%) + แถบขนตา 3 มิติ
  const irisLiftY = THREE.MathUtils.lerp(0.00075, 0.0, faceM);
  const irisPitchLift = Math.asin(irisLiftY / 0.01426);
  const irisCounterYaw = THREE.MathUtils.lerp(Math.atan((0.85 / 1.04) * Math.tan(NORMAL_EYE_ORBIT_YAW)), 0.0, faceM);
  if (mannequin.leftEye.irisDisc?.morphTargetInfluences) mannequin.leftEye.irisDisc.morphTargetInfluences[0] = faceM;
  if (mannequin.rightEye.irisDisc?.morphTargetInfluences) mannequin.rightEye.irisDisc.morphTargetInfluences[0] = faceM;
  if (mannequin.leftEye.darkCore?.morphTargetInfluences) mannequin.leftEye.darkCore.morphTargetInfluences[0] = faceM;
  if (mannequin.rightEye.darkCore?.morphTargetInfluences) mannequin.rightEye.darkCore.morphTargetInfluences[0] = faceM;
  if (mannequin.leftEye.irisPivot) {
    mannequin.leftEye.irisPivot.rotation.x = -irisPitchLift;
    mannequin.leftEye.irisPivot.rotation.y = irisCounterYaw;
  }
  if (mannequin.rightEye.irisPivot) {
    mannequin.rightEye.irisPivot.rotation.x = -irisPitchLift;
    mannequin.rightEye.irisPivot.rotation.y = -irisCounterYaw;
  }

  const linerT = faceM <= 0.06 ? 0.0 : smoothstep01(clamp((faceM - 0.06) / 0.39, 0, 1));
  const showLiner = faceM > 0.06;
  mannequin.leftEye.eyeliner.visible = false;
  mannequin.rightEye.eyeliner.visible = false;
  if (mannequin.leftEye.lashStrip) {
    mannequin.leftEye.lashStrip.visible = showLiner;
    if (mannequin.leftEye.lashStrip.material) {
      mannequin.leftEye.lashStrip.material.opacity = linerT;
    }
  }
  if (mannequin.rightEye.lashStrip) {
    mannequin.rightEye.lashStrip.visible = showLiner;
    if (mannequin.rightEye.lashStrip.material) {
      mannequin.rightEye.lashStrip.material.opacity = linerT;
    }
  }
  const hideNormEyesActive = !!state.hideNormalEyes && faceM < 0.25;
  if (faceUniforms.uHideNormalEyes) {
    faceUniforms.uHideNormalEyes.value = hideNormEyesActive
      ? (1.0 - smoothstep01(clamp(faceM / 0.25, 0, 1)))
      : 0.0;
  }
  if (faceUniforms.uSocketClayMode) {
    faceUniforms.uSocketClayMode.value = (state.socketClayMode && faceM < 0.25) ? 1.0 : 0.0;
  }
  if (mannequin.leftEye?.eyeGroup) mannequin.leftEye.eyeGroup.visible = !hideNormEyesActive;
  if (mannequin.rightEye?.eyeGroup) mannequin.rightEye.eyeGroup.visible = !hideNormEyesActive;
  if (hideNormEyesActive) {
    if (mannequin.leftEye?.eyelidWall) mannequin.leftEye.eyelidWall.visible = false;
    if (mannequin.rightEye?.eyelidWall) mannequin.rightEye.eyelidWall.visible = false;
    if (mannequin.leftEye?.caruncle) mannequin.leftEye.caruncle.visible = false;
    if (mannequin.rightEye?.caruncle) mannequin.rightEye.caruncle.visible = false;
  }

  const normLashOp = 1.0 - smoothstep01((faceM - 0.04) / 0.18);
  if (mannequin.leftEye.normalLash) {
    mannequin.leftEye.normalLash.visible = !hideNormEyesActive && normLashOp > 0.01;
    if (mannequin.leftEye.normalLash.material) {
      mannequin.leftEye.normalLash.material.opacity = normLashOp;
    }
  }
  if (mannequin.rightEye.normalLash) {
    mannequin.rightEye.normalLash.visible = !hideNormEyesActive && normLashOp > 0.01;
    if (mannequin.rightEye.normalLash.material) {
      mannequin.rightEye.normalLash.material.opacity = normLashOp;
    }
  }
  if (mannequin.leftEye.normalLowerLash) {
    mannequin.leftEye.normalLowerLash.visible = !hideNormEyesActive && normLashOp > 0.01;
    if (mannequin.leftEye.normalLowerLash.material) {
      mannequin.leftEye.normalLowerLash.material.opacity = 0.42 * normLashOp;
    }
  }
  if (mannequin.rightEye.normalLowerLash) {
    mannequin.rightEye.normalLowerLash.visible = !hideNormEyesActive && normLashOp > 0.01;
    if (mannequin.rightEye.normalLowerLash.material) {
      mannequin.rightEye.normalLowerLash.material.opacity = 0.42 * normLashOp;
    }
  }

  // 7. มือและเล็บทรงแอลมอนด์สีดำเงา (ซิงก์ Palm Morph Target กับ bodyM โดยตรงเพื่อให้วงคอข้อมือตรงหน้าตัดปลายแขน SDF 0.00 มม. ทั้งสองร่าง)
  mannequin.leftHandGroup.scale.set(1.0, 1.0, 1.0);
  mannequin.rightHandGroup.scale.set(1.0, 1.0, 1.0);
  if (mannequin.leftPalmMesh?.morphTargetInfluences) {
    mannequin.leftPalmMesh.morphTargetInfluences[0] = bodyM;
  }
  if (mannequin.rightPalmMesh?.morphTargetInfluences) {
    mannequin.rightPalmMesh.morphTargetInfluences[0] = bodyM;
  }

  mannequin.nailMat.color.lerpColors(colors.nailColorNormal, colors.nailColorMask, bodyM);
  mannequin.nailMat.roughness = THREE.MathUtils.lerp(0.46, 0.07, bodyM);
  mannequin.nailMat.clearcoat = THREE.MathUtils.lerp(0.18, 1.0, bodyM);

  for (const nail of mannequin.allNails) {
    nail.mesh.visible = !catsuitOn;
    const nailLen = THREE.MathUtils.lerp(nail.shortLen, nail.longLen, bodyM);
    const nailWidth = nail.rT * THREE.MathUtils.lerp(0.86, 0.92, bodyM);
    const nailArch = nail.rT * THREE.MathUtils.lerp(0.68, 0.88, bodyM);
    nail.mesh.scale.set(nailArch, nailLen, nailWidth);
  }

  // 8. กฎเหล็กคิ้วร่างหน้ากาก (Strict Mask Eyebrow Rule):
  // แสดงคิ้วอ่อนโยนเฉพาะในร่างปกติ (morph = 0) และบังคับซ่อนคิ้ว 3 มิติสนิท 100% (visible = false, opacity = 0)
  // ทันทีที่หน้ากากคลุมถึงแนวคิ้วหรืออยู่ในร่างหน้ากาก (morph = 1) ห้ามมีเมชคิ้วโผล่ทับหน้ากากยางสีเขียวโดยเด็ดขาด
  const browMaskCover = faceM * smoothstep01((state.maskPeelPhi - 0.06) / 0.08);
  const browOpacity = (faceM >= 0.98 || state.browsHidden || state.shellVisible || (state.form === 'mask' && !state.isTransforming))
    ? 0.0
    : clamp(1.0 - Math.max(smoothstep01(faceM / 0.28), browMaskCover), 0.0, 1.0);
  const showBrows = browOpacity > 0.02;
  mannequin.browL.visible = showBrows;
  mannequin.browR.visible = showBrows;
  if (mannequin.browL.userData?.browMesh) mannequin.browL.userData.browMesh.visible = showBrows;
  if (mannequin.browR.userData?.browMesh) mannequin.browR.userData.browMesh.visible = showBrows;
  if (mannequin.browMat) {
    mannequin.browMat.color.copy(_browColNorm);
    const hasBrowTex = !!mannequin.browMat.map;
    mannequin.browMat.transparent = hasBrowTex || browOpacity < 0.999;
    mannequin.browMat.opacity = browOpacity;
    mannequin.browMat.depthWrite = !hasBrowTex && browOpacity > 0.85;
  }

  // 9. แว่นตาเด็กเนิร์ดเลนส์หนา: ซ่อนชั่วคราวตอนแปลงร่างเป็นหน้ากาก แต่สามารถเลือกสวมกลับมาในร่างหน้ากากได้
  if (def.hasGlasses && mannequin.glassesGroup) {
    const gOp = state.isTransforming ? clamp(state.glassesOpacity, 0, 1) : (glassesOn ? 1.0 : 0.0);
    const showGlasses = state.isTransforming
      ? (gOp > 0.03 && state.normalGlassesBeforeMask)
      : glassesOn;
    mannequin.glassesGroup.visible = showGlasses;
    mannequin.glassFrameMat.opacity = gOp;
    mannequin.glassLensMat.opacity = gOp * 0.13;
    mannequin.glassEdgeMat.opacity = gOp * 0.74;
    mannequin.glassesGroup.scale.setScalar((0.90 + gOp * 0.10) * THREE.MathUtils.lerp(1.0, 1.025, faceM));
    mannequin.glassesGroup.position.set(
      0,
      HEAD_LANDMARKS.eyeY - 0.0010,
      HEAD_LANDMARKS.noseBridgeZ + THREE.MathUtils.lerp(0.0072, 0.0090, faceM)
    );
  } else if (mannequin.glassesGroup) {
    mannequin.glassesGroup.visible = false;
  }

  // 10. แหวนแต่งงานสีเงินประดับเพชรที่นิ้วนางซ้าย (สวมได้ทั้งร่างปกติและร่างหน้ากาก)
  if (mannequin.weddingRingGroup) {
    mannequin.weddingRingGroup.visible = !!pieces.weddingRing;
  }

  // 11. หน้ากากราตรี 3 มิติ (Masquerade Eye Mask — สวมได้ทั้ง 2 ร่าง, ซ่อนขณะแปลงร่าง)
  if (mannequin.eveningMaskGroup) {
    const showEveningMask = !!pieces.eveningMask && !state.isTransforming;
    mannequin.eveningMaskGroup.visible = showEveningMask;
    if (showEveningMask) {
      mannequin.eveningMaskGroup.position.set(0, 0, THREE.MathUtils.lerp(0.0005, 0.0018, faceM));
    }
  }
}

export function updateTransformation(dt) {
  const mannequin = getMannequin();
  if (!mannequin) return;

  // โหมด Inspect Morph Scrubber (0..1): หยุดค้างเฟรมแปลงร่างที่เลือกไว้นิ่งๆ โดยไม่ยิงคำพูด/SFX
  if (state.inspectMorphScrub !== null && state.inspectMorphScrub !== undefined) {
    const pct = clamp(Number(state.inspectMorphScrub) || 0, 0, 1);
    if (pct <= 0.0001) {
      state.isTransforming = false;
      state.transformTimer = 0;
      state.morphCurrent = 0;
      state.faceMorphCurrent = 0;
      state.headGeomMorph = 0;
      state.lipReveal = 1.0;
      state.browsHidden = false;
      state.glassesOpacity = state.outfitPieces.glasses ? 1 : 0;
      state.shellVisible = false;
      state.shellWoodGrow = 0;
      state.shellRubberInfuse = 0;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.maskBlendToFace = 0;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(HEAD_SCALE_NORM);
      mannequin.glowEyeMat.opacity = 0;
      magicLight.intensity = 0;
      clearSwirlEffects();
      return;
    }
    if (pct >= 0.9999) {
      state.isTransforming = false;
      state.transformTimer = 10.2;
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.headGeomMorph = 1;
      state.lipReveal = 1.0;
      state.browsHidden = true;
      state.glassesOpacity = 0;
      state.shellVisible = false;
      state.shellWoodGrow = 1;
      state.shellRubberInfuse = 1;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      magicLight.intensity = 0;
      clearSwirlEffects();
      return;
    }

    const t = pct * 10.2;
    state.isTransforming = true;
    state.transformDir = 1;
    state.transformTimer = t;
    state.shellPeelBackToFront = 0;
    state.shellSnapToFront = 0;

    if (t < 1.9) {
      const p = t / 1.9;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(HEAD_SCALE_NORM);
      state.shellVisible = false;
      state.shellWoodGrow = 0;
      state.shellRubberInfuse = 0;
      state.maskPeelPhi = 1.25;
      state.maskBlendToFace = smoothstep01(p);
      state.faceMorphCurrent = 0;
      state.morphCurrent = 0;
      state.headGeomMorph = 0.0;
      state.lipReveal = 1.0;
      state.browsHidden = p >= 0.90;
      mannequin.glowEyeMat.opacity = smoothstep01((p - 0.25) / 0.75) * 0.85;
      state.glassesOpacity = p < 0.18 ? (state.outfitPieces.glasses ? 1 : 0) : Math.max(0, 1 - (p - 0.18) / 0.16) * (state.outfitPieces.glasses ? 1 : 0);
      magicLight.intensity = p * 0.75;
      clearSwirlEffects();
    } else if (t < 3.9) {
      const p = (t - 1.9) / 2.0;
      state.browsHidden = true;
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      state.shellVisible = true;
      state.shellWoodGrow = clamp(0.32 * p + 0.68 * smoothstep01(p), 0, 1);
      state.shellRubberInfuse = 0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 0;
      state.morphCurrent = 0;
      state.headGeomMorph = 0.0;
      state.lipReveal = 1.0;
      magicLight.intensity = 0.85 + p * 0.85;
      updateSwirlEffects(dt, p * 0.35);
    } else if (t < 5.8) {
      const p = (t - 3.9) / 1.9;
      state.browsHidden = true;
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      const infuseP = smoothstep01(p);
      state.shellRubberInfuse = infuseP;
      state.maskPeelPhi = infuseP * 1.32 - 0.10;
      state.faceMorphCurrent = smoothstep01(clamp(p / 0.22, 0, 1));
      state.headGeomMorph = 0.0;
      state.lipReveal = 0.0;
      state.morphCurrent = infuseP * 0.14;
      magicLight.intensity = 1.7 + Math.sin(p * Math.PI) * 1.3;
      updateSwirlEffects(dt, 0.42 + p * 0.42);
    } else if (t < 9.2) {
      const p = (t - 5.8) / 3.4;
      state.browsHidden = true;
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      state.shellVisible = false;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 1.0;
      state.headGeomMorph = smoothstep01(clamp(p / 0.72, 0, 1));
      state.lipReveal = smoothstep01(clamp((p - 0.14) / 0.70, 0, 1));
      state.morphCurrent = THREE.MathUtils.lerp(0.14, 1.0, smoothstep01(p));
      magicLight.intensity = 2.2 + Math.sin(p * Math.PI) * 1.5;
      updateSwirlEffects(dt, 0.85 * Math.sin(p * Math.PI * 0.85 + 0.15));
    } else {
      const p = Math.min(1, (t - 9.2) / 1.0);
      state.browsHidden = true;
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.headGeomMorph = 1.0;
      state.lipReveal = 1.0;
      state.maskPeelPhi = 1.25;
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      state.shellVisible = false;
      magicLight.intensity = (1 - p) * 2.2;
      updateSwirlEffects(dt, (1 - p) * 0.65);
    }
    return;
  }

  if (!state.isTransforming) {
    const isMask = state.form === 'mask';
    mannequin.woodenMaskGroup.visible = !isMask;
    mannequin.woodenMaskGroup.scale.setScalar(HEAD_SCALE_NORM);
    mannequin.glowEyeMat.opacity = 0;
    state.browsHidden = isMask;
    state.glassesOpacity = state.outfitPieces.glasses ? 1 : 0;
    state.shellVisible = false;
    state.shellWoodGrow = 0;
    state.shellRubberInfuse = isMask ? 1 : 0;
    state.shellPeelBackToFront = 0;
    state.shellSnapToFront = 0;
    state.maskPeelPhi = 1.25;
    state.maskBlendToFace = isMask ? 1 : 0;
    state.headGeomMorph = isMask ? 1 : 0;
    state.lipReveal = 1.0;
    return;
  }

  state.transformTimer += dt / TRANSFORM_SLOWDOWN; // ยืดกระบวนการสวม/ถอดให้นานขึ้น
  const t = state.transformTimer;
  const charDef = CHARACTERS[state.activeChar];
  const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
  const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;

  if (state.transformDir === 1) {
    // === สวมหน้ากาก 4 จังหวะ (กล่องคำพูดแสดงเฉพาะคำพูดตัวละคร + เสียงประกอบลอยแยกข้างลำตัว) ===
    if (t < 1.9) {
      const p = t / 1.9;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(HEAD_SCALE_NORM);
      // ผิวและพิกัดของ woodenMaskGroup ตรงกับ cranialShell 0.000 มม. จึงส่งต่อที่ t = 1.9 แบบไร้รอยต่อโดยไม่ซ้อน Z-fighting
      state.shellVisible = false;
      state.shellWoodGrow = 0;
      state.shellRubberInfuse = 0;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.maskBlendToFace = smoothstep01(p);
      state.headGeomMorph = 0.0;
      state.lipReveal = 1.0;
      state.browsHidden = p >= 0.90;
      mannequin.glowEyeMat.opacity = smoothstep01((p - 0.25) / 0.75) * 0.85;
      // ซ่อนแว่นก่อนหน้ากากไม้แตะสันจมูก (หายสนิทที่ p = 0.34) กันกรอบแว่นทะลุเนื้อไม้
      state.glassesOpacity = p < 0.18 ? 1 : Math.max(0, 1 - (p - 0.18) / 0.16);
      magicLight.intensity = p * 0.75;
    } else if (t < 3.9) {
      const p = (t - 1.9) / 2.0;
      const sb = state.transformStoryBeats;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        if (state.transformStoryMode) {
          setCustomSpeech(normalName, (sb && sb.beat1) || 'อึก... หน้ากากมันดูดติดหน้าฉันแน่นเลย...!', 'normal');
          spawnFloatingSFX('หมับ!! 🎭', 'sfx-accent');
        } else {
          triggerInteraction(
            state.transformMode === 'resist' ? 'transform_start_resist' : 'transform_start_willing',
            'normal'
          );
        }
        updateHUD(0, '🪵');
      }
      if (p > 0.45 && state.beatStep < 2) {
        state.beatStep = 2;
        const growLine = state.transformStoryMode
          ? ((sb && sb.beat2) || 'ไม่นะ... หัวใจฉันมันเริ่มเย็นเฉียบไปหมดแล้ว...!')
          : (state.transformMode === 'resist'
            ? charDef.transformBeats.woodGrowResist
            : charDef.transformBeats.woodGrowWilling);
        setCustomSpeech(normalName, growLine, 'normal');
        spawnFloatingSFX(charDef.transformSfx.woodGrow, 'sfx-accent');
      }
      state.browsHidden = true;
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      // ส่งต่อจาก woodenMaskGroup -> cranialShell ที่ t = 1.9 แบบ 0.000 มม. แล้วเนื้อไม้งอกจากขอบหน้ากากอ้อมขมับและหลังหัวทันที
      mannequin.woodenMaskGroup.visible = false;
      mannequin.glowEyeMat.opacity = 0;
      state.shellVisible = true;
      state.shellWoodGrow = clamp(0.32 * p + 0.68 * smoothstep01(p), 0, 1);
      state.shellRubberInfuse = 0;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 0;
      state.headGeomMorph = 0.0;
      state.lipReveal = 1.0;
      magicLight.intensity = 0.85 + p * 0.85;
      updateSwirlEffects(dt, p * 0.35);
    } else if (t < 5.8) {
      const p = (t - 3.9) / 1.9;
      const sb = state.transformStoryBeats;
      if (state.beatStep < 3) {
        state.beatStep = 3;
        const painLine = state.transformStoryMode
          ? ((sb && sb.beat3) || 'อ๊าา!! ความทรงจำ... ความรักของฉัน... กำลังถูกกลืนกิน!')
          : charDef.transformBeats.pain;
        setCustomSpeech(normalName, painLine, 'normal');
        spawnFloatingSFX(charDef.transformSfx.pain, 'sfx-mask');
        updateHUD(0, '🌀');
      }
      state.browsHidden = true;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      const infuseP = smoothstep01(p);
      state.shellRubberInfuse = infuseP;
      // หน้ากากยางสีเขียวซึมผ่านใบหน้าและใบหูพร้อมคลื่น infuseFront ของ cranialShell แบบไร้จังหวะกระตุก (uLipReveal = 0, headGeomMorph = 0)
      state.maskPeelPhi = infuseP * 1.32 - 0.10;
      state.faceMorphCurrent = smoothstep01(clamp(p / 0.22, 0, 1));
      state.headGeomMorph = 0.0;
      state.lipReveal = 0.0;
      state.morphCurrent = infuseP * 0.14;
      magicLight.intensity = 1.7 + Math.sin(p * Math.PI) * 1.3;
      updateSwirlEffects(dt, 0.42 + p * 0.42);
    } else if (t < 9.2) {
      const p = (t - 5.8) / 3.4;
      const sb = state.transformStoryBeats;
      if (state.beatStep < 4) {
        state.beatStep = 4;
        const shiftLine = state.transformStoryMode
          ? ((sb && sb.beat4) || 'ฮึ... อ่อนแอชะมัด ทำไมฉันต้องไปรักผู้ชายน่าเบื่อคนนั้นด้วยนะ~')
          : charDef.transformBeats.moan;
        setCustomSpeech(maskName, shiftLine, 'mask');
        spawnFloatingSFX(state.transformStoryMode ? 'หึ... 💚' : charDef.transformSfx.moan, 'sfx-mask');
        updateHUD(0, '✨');
      }
      state.browsHidden = true;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 1.0;
      // ค่อยๆ morph โครงริมฝีปากยางให้พองอวบอิ่มขึ้น (0 -> 1) พร้อมแปรสีและความฉ่ำวาวกลายเป็นริมฝีปากใหม่ของร่างหน้ากาก
      state.headGeomMorph = smoothstep01(clamp(p / 0.72, 0, 1));
      state.lipReveal = smoothstep01(clamp((p - 0.14) / 0.70, 0, 1));
      state.morphCurrent = THREE.MathUtils.lerp(0.14, 1.0, smoothstep01(p));
      magicLight.intensity = 2.2 + Math.sin(p * Math.PI) * 1.5;
      updateSwirlEffects(dt, 0.85 * Math.sin(p * Math.PI * 0.85 + 0.15));
    } else {
      const p = Math.min(1, (t - 9.2) / 1.0);
      state.browsHidden = true;
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.headGeomMorph = 1.0;
      state.lipReveal = 1.0;
      state.maskPeelPhi = 1.25;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      magicLight.intensity = (1 - p) * 2.2;
      updateSwirlEffects(dt, (1 - p) * 0.65);

      if (state.beatStep < 5) {
        state.beatStep = 5;
        state.form = 'mask';
        state.outfitPieces.glasses = false;
        if (charStates[state.activeChar]) {
          charStates[state.activeChar].form = 'mask';
          if (charStates[state.activeChar].outfitPieces) {
            charStates[state.activeChar].outfitPieces.glasses = false;
          }
        }
        if (!state.transformStoryMode) {
          triggerInteraction('transform_on', 'mask');
        }
      }

      if (p >= 1) {
        state.isTransforming = false;
        const doneCb = state.onTransformComplete;
        state.onTransformComplete = null;
        state.transformStoryMode = false;
        state.transformStoryBeats = null;
        magicLight.intensity = 0;
        clearSwirlEffects();
        updateHUD(0);
        if (doneCb) doneCb();
      }
    }
  } else {
    // === ถอดหน้ากากแบบ Jim Carrey 3 จังหวะ ===
    if (t < 1.25) {
      const p = t / 1.25;
      mannequin.woodenMaskGroup.visible = false;
      state.browsHidden = true;
      state.faceMorphCurrent = 1.0;
      state.headGeomMorph = 1.0;
      state.lipReveal = 1.0;
      state.maskPeelPhi = 1.25;
      state.shellPeelBackToFront = 0.0;
      state.shellSnapToFront = 0.0;
      if (p < 0.70) {
        state.shellVisible = false;
      } else {
        state.shellVisible = true;
        state.shellWoodGrow = 1.0;
        state.shellRubberInfuse = 1.0;
      }
      state.morphCurrent = 1.0;
      state.glassesOpacity = 0;
      magicLight.intensity = p * 0.65;
    } else if (t < 3.75) {
      const p = (t - 1.25) / 2.50;
      const sb = state.transformStoryBeats;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        const peelLine = state.transformStoryMode
          ? ((sb && sb.peelPull) || 'อ๊าา!! ปล่อยนะ... อย่าดึงมันออก... อึก!')
          : charDef.transformBeats.peelPull;
        setCustomSpeech(maskName, peelLine, 'mask');
        spawnFloatingSFX(charDef.transformSfx.peelPull, 'sfx-accent');
        updateHUD(0, '🤏');
      }
      const peelP = smoothstep01(p);
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.shellPeelBackToFront = peelP;
      state.shellSnapToFront = 0.0;

      state.faceMorphCurrent = 1.0;
      state.headGeomMorph = 1.0;
      state.lipReveal = 1.0;
      state.maskPeelPhi = THREE.MathUtils.lerp(1.02, 0.36, peelP);
      state.browsHidden = true;

      state.morphCurrent = 1.0 - peelP * 0.08;
      magicLight.intensity = 0.75 + peelP * 1.15;
      updateSwirlEffects(dt, peelP * 0.42);
    } else {
      const p = Math.min(1, (t - 3.75) / 2.25);
      const sb = state.transformStoryBeats;
      if (state.beatStep < 2) {
        state.beatStep = 2;
        state.form = 'normal';
        charStates[state.activeChar].form = 'normal';
        spawnFloatingSFX(charDef.transformSfx.snapOff, 'sfx-accent');
        updateHUD(0, '💫');
      }

      if (p < 0.52) {
        const sp = p / 0.52;
        state.shellVisible = true;
        mannequin.woodenMaskGroup.visible = false;
        state.shellPeelBackToFront = 1.0;
        state.shellSnapToFront = smoothstep01(sp);

        // ช่วงแรก (sp: 0 -> 0.58): หดหน้ากากยางสีเขียวล้วนพ้นเปลือกตาและใบหน้าให้หมดก่อน (ห้ามเปลี่ยนเป็นสีไม้/สีเนื้อปนกัน)
        if (sp < 0.58) {
          const retractP = smoothstep01(sp / 0.58);
          state.shellWoodGrow = Math.max(0.0, 1.0 - retractP);
          state.shellRubberInfuse = 1.0;
          state.faceMorphCurrent = 1.0;
          state.headGeomMorph = 1.0 - retractP * 0.35;
          state.lipReveal = 1.0;
          state.maskPeelPhi = THREE.MathUtils.lerp(0.36, 0.0, retractP);
          state.browsHidden = retractP < 0.72;
        } else {
          // หลังหดหลุดพ้นใบหน้าและเปลือกตาหมดแล้ว ค่อยเปลี่ยนเปลือกที่ลอยอยู่ด้านหน้ากลับเป็นหน้ากากไม้
          const woodBackP = smoothstep01((sp - 0.58) / 0.42);
          state.shellWoodGrow = 0.0;
          state.shellRubberInfuse = 1.0 - woodBackP;
          state.faceMorphCurrent = 0.0;
          state.headGeomMorph = 0.0;
          state.lipReveal = 1.0;
          state.maskPeelPhi = 0.0;
          state.browsHidden = false;
        }
      } else {
        const hp = smoothstep01((p - 0.52) / 0.48);
        state.shellVisible = false;
        mannequin.woodenMaskGroup.visible = true;
        mannequin.woodenMaskGroup.scale.setScalar(HEAD_SCALE_NORM);
        mannequin.glowEyeMat.opacity = Math.max(0, (1 - hp * 2.5) * 0.35);
        state.maskBlendToFace = (1.0 - hp) * 0.54;
        state.faceMorphCurrent = 0.0;
        state.headGeomMorph = 0.0;
        state.lipReveal = 1.0;
        state.maskPeelPhi = 0.0;
        state.browsHidden = false;
      }

      const eased = smoothstep01(p);
      state.morphCurrent = THREE.MathUtils.lerp(0.92, 0.0, eased);
      state.glassesOpacity = (state.normalGlassesBeforeMask && p > 0.52)
        ? smoothstep01((p - 0.52) / 0.48)
        : 0;
      magicLight.intensity = (1 - p) * 1.6;
      updateSwirlEffects(dt, (1 - p) * 0.40);

      if (p > 0.58 && state.beatStep < 3) {
        state.beatStep = 3;
        if (state.transformStoryMode) {
          setCustomSpeech(normalName, (sb && sb.reveal) || 'แฮ่ก... คะ...คุณคะ! ฉันกลับมาแล้ว!', 'normal');
        } else {
          triggerInteraction('transform_off', 'normal');
        }
      }

      if (p >= 1) {
        state.isTransforming = false;
        const doneCb = state.onTransformComplete;
        state.onTransformComplete = null;
        state.transformStoryMode = false;
        state.transformStoryBeats = null;
        state.morphCurrent = 0;
        state.faceMorphCurrent = 0;
        state.headGeomMorph = 0;
        state.lipReveal = 1.0;
        state.browsHidden = false;
        state.outfitPieces.glasses = !!state.normalGlassesBeforeMask;
        if (state.outfitPieces.glasses) {
          state.outfitPieces.eveningMask = false;
        }
        if (charStates[state.activeChar]?.outfitPieces) {
          charStates[state.activeChar].outfitPieces.glasses = state.outfitPieces.glasses;
          charStates[state.activeChar].outfitPieces.eveningMask = state.outfitPieces.eveningMask;
        }
        state.glassesOpacity = state.outfitPieces.glasses ? 1 : 0;
        state.maskBlendToFace = 0;
        state.shellVisible = false;
        state.shellPeelBackToFront = 0;
        state.shellSnapToFront = 0;
        state.maskPeelPhi = 1.25;
        magicLight.intensity = 0;
        clearSwirlEffects();
        updateHUD(0);
        if (doneCb) doneCb();
      }
    }
  }
}

export function updateSwirlEffects(dt, intensity) {
  const mannequin = getMannequin();
  if (!mannequin || !mannequin.swirlGroup) return;
  mannequin.swirlGroup.visible = intensity > 0.005;
  mannequin.swirlGroup.rotation.y += dt * 5.6;
  mannequin.swirlRings.forEach((ring, i) => {
    ring.material.opacity = intensity * 0.85;
    const s = 0.88 + intensity * 0.42;
    ring.scale.set(s, s, s);
    ring.rotation.z += dt * (i % 2 === 0 ? 3.2 : -3.2);
  });
  mannequin.pMat.opacity = intensity * 0.9;
  const pAttr = mannequin.particles.geometry.attributes.position;
  for (let i = 0; i < pAttr.count; i++) {
    let py = pAttr.getY(i) + dt * 0.95;
    if (py > 0.75) py = -0.65;
    pAttr.setY(i, py);
  }
  pAttr.needsUpdate = true;
}

export function clearSwirlEffects() {
  const mannequin = getMannequin();
  if (!mannequin || !mannequin.swirlGroup) return;
  mannequin.swirlGroup.visible = false;
  mannequin.swirlRings.forEach((r) => (r.material.opacity = 0));
  mannequin.pMat.opacity = 0;
}

let _smoothJawOpen = 0.0;
let _smoothSmileExtra = 0.0;

export function applyExpression(t) {
  const mannequin = getMannequin();
  if (!mannequin) return;
  const { headMesh, leftEye, rightEye, browL, browR, updateMaskMouthState } = mannequin;
  const fm = state.faceMorphCurrent;
  const inf = headMesh.morphTargetInfluences;

  // จังหวะกระพริบตาอัตโนมัติแบบธรรมชาติ (ทุก ~3.6 วินาที พร้อมจังหวะ Double-Blink นานๆ ครั้ง)
  const blinkPhase = (t * 0.278) % 1.0;
  let autoBlink = 0.0;
  if (blinkPhase > 0.948) {
    const bp = (blinkPhase - 0.948) / 0.052;
    autoBlink = Math.sin(bp * Math.PI);
  } else if (blinkPhase > 0.885 && blinkPhase < 0.922 && ((Math.floor(t * 0.278) % 3) === 1)) {
    const bp = (blinkPhase - 0.885) / 0.037;
    autoBlink = Math.sin(bp * Math.PI) * 0.92;
  }

  let wBlinkL = autoBlink;
  let wBlinkR = autoBlink;
  let wSmile = THREE.MathUtils.lerp(0.06, 0.16, fm);
  let wSmirk = THREE.MathUtils.lerp(0.0, 0.12, fm);
  let wShy = 0.0;
  let wAngry = 0.0;
  let wOpenMouth = 0.0;
  let browAngle = 0.0;
  let browOffsetY = 0.0;
  let talkPulse = 0.0;

  // ขยับริมฝีปาก ขากรรไกรล่าง และลิ้น 3 มิติขณะโต้ตอบบทพูด
  if (!state.isTransforming && state.currentAnim !== 'idle' && state.animTimer < state.animDuration * 0.75) {
    const syll = 0.5 + 0.5 * Math.sin(state.animTimer * 15.2) * Math.cos(state.animTimer * 6.4);
    talkPulse = syll;
    wOpenMouth += 0.30 * syll;
  }

  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt >= 2.1 && tt < 5.5) {
      wBlinkL = 0.0;
      wBlinkR = 0.0;
      wAngry = 0.34;
      wOpenMouth = 0.62;
      wSmile = 0.0;
      wSmirk = 0.0;
      browAngle = -0.16;
      browOffsetY = 0.0012;
    } else if (tt >= 5.5 && tt < 8.9) {
      wBlinkL = Math.max(autoBlink, 0.14);
      wBlinkR = Math.max(autoBlink, 0.14);
      wSmile = 0.38;
      wSmirk = 0.52;
      talkPulse = 0.5 + 0.5 * Math.sin(t * 7.5);
      wOpenMouth = 0.42 + 0.16 * Math.sin(t * 7.5);
      browAngle = 0.10;
    }
  } else if (state.isTransforming && state.transformDir === -1 && state.transformTimer < 4.1) {
    wBlinkL = Math.max(autoBlink, 0.22);
    wBlinkR = Math.max(autoBlink, 0.22);
    wAngry = 0.28;
    wOpenMouth = 0.68;
    talkPulse = 0.6;
    browAngle = -0.14;
  } else if (state.expression === 'shy') {
    wBlinkL = Math.max(autoBlink, 0.16);
    wBlinkR = Math.max(autoBlink, 0.16);
    wShy = 0.85;
    wSmile = 0.04;
    wSmirk = 0.0;
    wOpenMouth *= 0.45;
    browAngle = -0.12;
    browOffsetY = 0.0008;
  } else if (state.expression === 'smirk') {
    wBlinkL = Math.max(autoBlink * (1.0 - fm), 0.04 * (1.0 - fm));
    wBlinkR = Math.max(autoBlink * (1.0 - fm), 0.08 * (1.0 - fm));
    wSmirk = 0.86;
    wSmile = 0.22;
    wOpenMouth += 0.06;
    browAngle = 0.09;
  } else if (state.expression === 'seductive') {
    wBlinkL = Math.max(autoBlink, 0.14);
    wBlinkR = Math.max(autoBlink, 0.14);
    wSmirk = 0.50;
    wSmile = 0.34;
    wOpenMouth += 0.20;
    browAngle = 0.11;
  } else if (state.expression === 'plead') {
    wBlinkL = autoBlink * 0.90;
    wBlinkR = autoBlink * 0.90;
    wShy = 0.68;
    wSmile = 0.0;
    wSmirk = 0.0;
    wOpenMouth += 0.14;
    browAngle = -0.20;
    browOffsetY = 0.0014;
  } else if (state.expression === 'cold' || state.expression === 'angry') {
    wBlinkL = Math.max(autoBlink, 0.15);
    wBlinkR = Math.max(autoBlink, 0.15);
    wAngry = 0.78;
    wSmile = 0.0;
    wSmirk = 0.18 * fm;
    wOpenMouth *= 0.65;
    browAngle = 0.14;
    browOffsetY = -0.0014;
  } else if (state.expression === 'smile' || state.expression === 'happy') {
    wSmile = 0.88;
    wOpenMouth += 0.16;
    browOffsetY = 0.0008;
  }

  let wMouthCutOverride = null;
  let tongueExt = 0.0, tonguePitchCurl = 0.0, tongueYawSweep = 0.0, tongueTipLift = 0.0, tongueRoll = 0.0, tongueFlatten = 0.0;
  const activeTongue = !state.isTransforming ? (state.tongueMode || 'none') : 'none';

  if (activeTongue === 'playful') {
    wOpenMouth = Math.max(wOpenMouth, 0.72);
    wMouthCutOverride = 0.76;
    wSmile = Math.max(wSmile, 0.36);
    wBlinkL = Math.max(wBlinkL, 0.78); // ขยิบตาข้างซ้ายขี้เล่น
    tongueExt = 0.62 + 0.04 * Math.sin(t * 4.5);
    tongueYawSweep = 0.42;
    tonguePitchCurl = -0.68;
    tongueTipLift = -0.34;
    tongueRoll = 0.10;
  } else if (activeTongue === 'seductive') {
    wOpenMouth = Math.max(wOpenMouth, 0.78);
    wMouthCutOverride = 0.82;
    wSmirk = Math.max(wSmirk, 0.48);
    wBlinkL = Math.max(autoBlink, 0.10);
    wBlinkR = Math.max(autoBlink, 0.10);
    const sweep = Math.sin(t * 1.4);
    tongueExt = 0.74;
    tongueYawSweep = sweep * 0.65;
    tonguePitchCurl = -0.56 + 0.16 * Math.cos(t * 1.4);
    tongueTipLift = -0.28 + 0.08 * (0.5 + 0.5 * Math.cos(t * 2.8));
    tongueRoll = sweep * 0.14;
    tongueFlatten = 0.18;
  } else if (activeTongue === 'hungry') {
    const lickWave = Math.sin(t * 3.8);
    const lickPulse = 0.5 + 0.5 * lickWave;
    wOpenMouth = Math.max(wOpenMouth, 0.90);
    wMouthCutOverride = 0.94;
    wSmirk = Math.max(wSmirk, 0.30);
    tongueExt = 0.80 + 0.14 * lickWave;
    tongueYawSweep = 0.24 * Math.sin(t * 2.6);
    tonguePitchCurl = -0.66 + 0.28 * lickPulse;
    tongueTipLift = -0.30 + 0.12 * lickPulse;
    tongueRoll = 0.14 * Math.sin(t * 3.1);
    tongueFlatten = 0.20;
    talkPulse = Math.max(talkPulse, lickPulse);
  }

  wOpenMouth = clamp(wOpenMouth, 0.0, 0.95);

  const kBlink = autoBlink > 0.2 ? 0.55 : 0.22;
  const kExpr = 0.18;
  const prevBlinkL = mannequin.faceUniforms?.uBlinkL ? mannequin.faceUniforms.uBlinkL.value : 0;
  const prevBlinkR = mannequin.faceUniforms?.uBlinkR ? mannequin.faceUniforms.uBlinkR.value : 0;
  const curBlinkL = THREE.MathUtils.lerp(prevBlinkL, wBlinkL, kBlink);
  const curBlinkR = THREE.MathUtils.lerp(prevBlinkR, wBlinkR, kBlink);
  if (mannequin.faceUniforms?.uBlinkL) mannequin.faceUniforms.uBlinkL.value = curBlinkL;
  if (mannequin.faceUniforms?.uBlinkR) mannequin.faceUniforms.uBlinkR.value = curBlinkR;
  const maskBlinkGate = smoothstep01((state.faceMorphCurrent - 0.18) / 0.32);
  inf[HEAD_MORPH_INDEX.blinkL] = curBlinkL * maskBlinkGate;
  inf[HEAD_MORPH_INDEX.blinkR] = curBlinkR * maskBlinkGate;

  // ซิงก์ปลอกขอบเปลือกตา 3 มิติ (eyelidWall Quadratic Bezier 2-Morph) และเนื้อหัวตา (caruncle) เฉพาะร่างปกติ
  const hideNormEyesExpr = !!state.hideNormalEyes && state.faceMorphCurrent < 0.25;
  const wallBlinkL = smoothstep01(curBlinkL / 0.94);
  const wallBlinkR = smoothstep01(curBlinkR / 0.94);
  if (leftEye.eyelidWall) {
    if (leftEye.eyelidWall.morphTargetInfluences) {
      leftEye.eyelidWall.morphTargetInfluences[0] = 2.0 * wallBlinkL * (1.0 - wallBlinkL);
      leftEye.eyelidWall.morphTargetInfluences[1] = wallBlinkL * wallBlinkL;
    }
    leftEye.eyelidWall.visible = !hideNormEyesExpr && state.faceMorphCurrent < 0.25 && wallBlinkL < 0.995;
  }
  if (rightEye.eyelidWall) {
    if (rightEye.eyelidWall.morphTargetInfluences) {
      rightEye.eyelidWall.morphTargetInfluences[0] = 2.0 * wallBlinkR * (1.0 - wallBlinkR);
      rightEye.eyelidWall.morphTargetInfluences[1] = wallBlinkR * wallBlinkR;
    }
    rightEye.eyelidWall.visible = !hideNormEyesExpr && state.faceMorphCurrent < 0.25 && wallBlinkR < 0.995;
  }
  if (leftEye.normalLash?.morphTargetInfluences) {
    leftEye.normalLash.morphTargetInfluences[0] = 2.0 * wallBlinkL * (1.0 - wallBlinkL);
    leftEye.normalLash.morphTargetInfluences[1] = wallBlinkL * wallBlinkL;
  }
  if (rightEye.normalLash?.morphTargetInfluences) {
    rightEye.normalLash.morphTargetInfluences[0] = 2.0 * wallBlinkR * (1.0 - wallBlinkR);
    rightEye.normalLash.morphTargetInfluences[1] = wallBlinkR * wallBlinkR;
  }
  if (leftEye.caruncle) leftEye.caruncle.visible = !hideNormEyesExpr && state.faceMorphCurrent < 0.25 && curBlinkL < 0.65;
  if (rightEye.caruncle) rightEye.caruncle.visible = !hideNormEyesExpr && state.faceMorphCurrent < 0.25 && curBlinkR < 0.65;
  inf[HEAD_MORPH_INDEX.smile] = THREE.MathUtils.lerp(inf[HEAD_MORPH_INDEX.smile] || 0, wSmile, kExpr);
  inf[HEAD_MORPH_INDEX.smirk] = THREE.MathUtils.lerp(inf[HEAD_MORPH_INDEX.smirk] || 0, wSmirk, kExpr);
  inf[HEAD_MORPH_INDEX.shy] = THREE.MathUtils.lerp(inf[HEAD_MORPH_INDEX.shy] || 0, wShy, kExpr);
  inf[HEAD_MORPH_INDEX.angry] = THREE.MathUtils.lerp(inf[HEAD_MORPH_INDEX.angry] || 0, wAngry, kExpr);
  inf[HEAD_MORPH_INDEX.openMouth] = THREE.MathUtils.lerp(inf[HEAD_MORPH_INDEX.openMouth] || 0, wOpenMouth, 0.24);
  if (mannequin.faceUniforms?.uMouthOpenCut) {
    const cutTarget = wMouthCutOverride !== null
      ? Math.max(inf[HEAD_MORPH_INDEX.openMouth], wMouthCutOverride)
      : inf[HEAD_MORPH_INDEX.openMouth];
    mannequin.faceUniforms.uMouthOpenCut.value = THREE.MathUtils.lerp(
      mannequin.faceUniforms.uMouthOpenCut.value || 0,
      cutTarget,
      0.30
    );
  }

  // ซิงก์แถบขนตา 3 มิติให้พับลงตามน้ำหนักกระพริบตาจริงแบบ 1-ต่อ-1
  if (leftEye.lashStrip) {
    leftEye.lashStrip.morphTargetInfluences[1] = inf[HEAD_MORPH_INDEX.blinkL];
  }
  if (rightEye.lashStrip) {
    rightEye.lashStrip.morphTargetInfluences[1] = inf[HEAD_MORPH_INDEX.blinkR];
  }

  browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, browAngle, 0.16);
  browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, -browAngle, 0.16);
  if (browL.userData?.restY !== undefined) {
    browL.position.y = THREE.MathUtils.lerp(browL.position.y, browL.userData.restY + browOffsetY, 0.16);
    browR.position.y = THREE.MathUtils.lerp(browR.position.y, browR.userData.restY + browOffsetY, 0.16);
  }

  if (updateMaskMouthState) {
    const jawGain = activeTongue !== 'none' ? 0.0138 : 0.0086;
    const targetJawOpen = inf[HEAD_MORPH_INDEX.openMouth] * jawGain - inf[HEAD_MORPH_INDEX.shy] * 0.0012;
    const targetSmileExtra = inf[HEAD_MORPH_INDEX.smile] * 0.30 + inf[HEAD_MORPH_INDEX.smirk] * 0.24;
    _smoothJawOpen = THREE.MathUtils.lerp(_smoothJawOpen, targetJawOpen, 0.35);
    _smoothSmileExtra = THREE.MathUtils.lerp(_smoothSmileExtra, targetSmileExtra, 0.25);
    updateMaskMouthState(_smoothJawOpen, _smoothSmileExtra, talkPulse, fm);
  }
  if (mannequin.updateTonguePose) {
    mannequin.updateTonguePose(tongueExt, tonguePitchCurl, tongueYawSweep, tongueTipLift, tongueRoll, tongueFlatten, fm);
  }
}

// ตัวแปรช่วยคำนวณตำแหน่งหน้ากากไม้ การจับดึงจากหลังศีรษะด้วย 2-Bone IK และจุดแตะพื้นรองเท้าแบบไร้ GC
const _handPos = new THREE.Vector3();
const _handQuat = new THREE.Quaternion();
const _midPos = new THREE.Vector3();
const _midQuat = new THREE.Quaternion();
const _facePos = new THREE.Vector3();
const _faceQuat = new THREE.Quaternion();
const _leftGrabLocal = new THREE.Vector3();
const _rightGrabLocal = new THREE.Vector3();
const _footProbe = new THREE.Vector3();
const _headWorldQuat = new THREE.Quaternion();

const _ikTargetW = new THREE.Vector3();
const _ikWristW = new THREE.Vector3();
const _ikWristS = new THREE.Vector3();
const _ikGrabOffsetW = new THREE.Vector3();
const _ikVecD = new THREE.Vector3();
const _ikUD = new THREE.Vector3();
const _ikPoleRel = new THREE.Vector3();
const _ikUPole = new THREE.Vector3();
const _ikDir1 = new THREE.Vector3();
const _ikElbowS = new THREE.Vector3();
const _ikWristClampS = new THREE.Vector3();
const _ikDir2 = new THREE.Vector3();
const _ikX1 = new THREE.Vector3();
const _ikY1 = new THREE.Vector3();
const _ikZ1 = new THREE.Vector3();
const _ikDir2Local = new THREE.Vector3();
const _ikRestUpperDir = new THREE.Vector3(0, -0.212, 0.005).normalize();
const _ikRestForeDir = new THREE.Vector3(0, -0.198, 0.005).normalize();
const _ikQUpperRest = new THREE.Quaternion();
const _ikHandX = new THREE.Vector3();
const _ikHandY = new THREE.Vector3();
const _ikHandZ = new THREE.Vector3();
const _ikMat4 = new THREE.Matrix4();
const _ikQHeadW = new THREE.Quaternion();
const _ikQShoulderW = new THREE.Quaternion();
const _ikQHandHead = new THREE.Quaternion();
const _ikQHandW = new THREE.Quaternion();
const _ikQUpper = new THREE.Quaternion();
const _ikQUpperInv = new THREE.Quaternion();
const _ikQFore = new THREE.Quaternion();
const _ikQForeW = new THREE.Quaternion();
const _ikQHandLocal = new THREE.Quaternion();
const _ikTargetHeadL = new THREE.Vector3();
const _ikTargetHeadR = new THREE.Vector3();
const _ikPoleS = new THREE.Vector3();
const _ikFingerDir = new THREE.Vector3();
const _ikPalmDir = new THREE.Vector3();

// คำนวณ 2-Bone Analytic IK แม่นยำระดับมิลลิเมตรสำหรับยกสองมืออ้อมจับหลังใบหู/ท้ายทอยแล้วดึงรั้งมาข้างหน้าแบบ Jim Carrey
export function solveTwoBoneArmGrabIK(
  armChain,
  grabSocket,
  side,
  headAnchor,
  targetHeadLocal,
  poleShoulderLocal,
  fingerHeadDir,
  palmInwardHeadDir,
  ikWeight
) {
  if (ikWeight <= 0.0005) return;

  headAnchor.getWorldQuaternion(_ikQHeadW);
  armChain.shoulder.getWorldQuaternion(_ikQShoulderW);

  _ikHandX.copy(palmInwardHeadDir);
  if (side > 0) _ikHandX.negate();
  _ikHandX.normalize();

  _ikHandY.copy(fingerHeadDir).negate().normalize();
  _ikHandZ.crossVectors(_ikHandX, _ikHandY);
  if (_ikHandZ.lengthSq() < 1e-6) _ikHandZ.set(0, 0, -1);
  else _ikHandZ.normalize();
  _ikHandY.crossVectors(_ikHandZ, _ikHandX).normalize();

  _ikMat4.makeBasis(_ikHandX, _ikHandY, _ikHandZ);
  _ikQHandHead.setFromRotationMatrix(_ikMat4);
  _ikQHandW.multiplyQuaternions(_ikQHeadW, _ikQHandHead);

  _ikTargetW.copy(targetHeadLocal).applyMatrix4(headAnchor.matrixWorld);
  _ikGrabOffsetW.copy(grabSocket.position).applyQuaternion(_ikQHandW);
  _ikWristW.subVectors(_ikTargetW, _ikGrabOffsetW);
  _ikWristS.copy(_ikWristW);
  armChain.shoulder.worldToLocal(_ikWristS);

  const S = armChain.upperArm.position;
  const L1 = armChain.foreArm.position.length();
  const L2 = armChain.hand.position.length();

  _ikVecD.subVectors(_ikWristS, S);
  const rawDist = Math.max(1e-5, _ikVecD.length());
  const d = clamp(rawDist, Math.abs(L1 - L2) + 0.015, L1 + L2 - 0.010);
  _ikUD.copy(_ikVecD).divideScalar(rawDist);

  _ikPoleRel.subVectors(poleShoulderLocal, S);
  _ikUPole.copy(_ikPoleRel).addScaledVector(_ikUD, -_ikPoleRel.dot(_ikUD));
  if (_ikUPole.lengthSq() < 1e-6) _ikUPole.set(side * 0.4, 0.0, 0.9).normalize();
  else _ikUPole.normalize();

  const cosA = clamp((L1 * L1 + d * d - L2 * L2) / (2.0 * L1 * d), -1.0, 1.0);
  const sinA = Math.sqrt(Math.max(0.0, 1.0 - cosA * cosA));

  _ikDir1.copy(_ikUD).multiplyScalar(cosA).addScaledVector(_ikUPole, sinA).normalize();
  _ikElbowS.copy(S).addScaledVector(_ikDir1, L1);
  _ikWristClampS.copy(S).addScaledVector(_ikUD, d);
  _ikDir2.subVectors(_ikWristClampS, _ikElbowS).normalize();

  _ikY1.copy(_ikDir1).negate();
  _ikX1.crossVectors(_ikDir2, _ikDir1);
  if (_ikX1.lengthSq() < 1e-6) _ikX1.set(1, 0, 0);
  else _ikX1.normalize();
  _ikZ1.crossVectors(_ikX1, _ikY1).normalize();

  _ikMat4.makeBasis(_ikX1, _ikY1, _ikZ1);
  _ikQUpper.setFromRotationMatrix(_ikMat4);
  _ikRestUpperDir.copy(armChain.foreArm.position).normalize();
  _ikQUpperRest.setFromUnitVectors(_ikRestUpperDir, _ikZ1.set(0, -1, 0));
  _ikQUpper.multiply(_ikQUpperRest);

  _ikQUpperInv.copy(_ikQUpper).invert();
  _ikDir2Local.copy(_ikDir2).applyQuaternion(_ikQUpperInv).normalize();
  _ikRestForeDir.copy(armChain.hand.position).normalize();
  _ikQFore.setFromUnitVectors(_ikRestForeDir, _ikDir2Local);

  _ikQForeW.copy(_ikQShoulderW).multiply(_ikQUpper).multiply(_ikQFore);
  _ikQHandLocal.copy(_ikQForeW).invert().multiply(_ikQHandW);

  armChain.upperArm.quaternion.slerp(_ikQUpper, ikWeight);
  armChain.foreArm.quaternion.slerp(_ikQFore, ikWeight);
  armChain.hand.quaternion.slerp(_ikQHandLocal, ikWeight);
  armChain.shoulder.updateWorldMatrix(false, true);
}

const _physState = {
  headWPrev: new THREE.Vector3(),
  chestWPrev: new THREE.Vector3(),
  headVel: new THREE.Vector3(),
  chestVel: new THREE.Vector3(),
  pony: [ { rx: 0, vx: 0, rz: 0, vz: 0 }, { rx: 0, vx: 0, rz: 0, vz: 0 }, { rx: 0, vx: 0, rz: 0, vz: 0 } ],
  breastL: { dy: 0, vy: 0, dz: 0, vz: 0 },
  breastR: { dy: 0, vy: 0, dz: 0, vz: 0 },
  sideL: { rx: 0, vx: 0, rz: 0, vz: 0 },
  sideR: { rx: 0, vx: 0, rz: 0, vz: 0 }
};

export function applySkeletonPoseAndMaskProp(t, dt) {
  const mannequin = getMannequin();
  if (!mannequin) return;
  const {
    root, rig, leftEye, rightEye, headAnchor, faceUniforms,
    handMaskSocket, leftGrabSocket, rightGrabSocket, faceMaskSocket, chestHoldSocket,
    woodenMaskGroup, cranialShell, swirlGroup,
    leftFingerRig, rightFingerRig, ponytailBones,
    maskSideHairL, maskSideHairR
  } = mannequin;
  const { hips, spine, chest, neck, head, armL, armR, legL, legR, breastL, breastR } = rig.joints;

  const dtSafe = Number.isFinite(dt) && dt > 0.0001 ? clamp(dt, 0.0001, 0.05) : 0.016;

  // Calculate World Velocities for Secondary Physics
  const headW = head.getWorldPosition(new THREE.Vector3());
  const chestW = chest.getWorldPosition(new THREE.Vector3());
  if (t < 0.1) {
    _physState.headWPrev.copy(headW);
    _physState.chestWPrev.copy(chestW);
  }
  _physState.headVel.subVectors(headW, _physState.headWPrev).divideScalar(dtSafe);
  _physState.chestVel.subVectors(chestW, _physState.chestWPrev).divideScalar(dtSafe);
  _physState.headWPrev.copy(headW);
  _physState.chestWPrev.copy(chestW);

  const m = state.morphCurrent;

  // จังหวะหายใจขยายเฉพาะช่วงอก เพื่อไม่ให้ส้นเท้าขยับลอย/จมทะลุพื้น
  const breath = Math.sin(t * 2.1);
  let hipsX = 0, hipsZ = 0, hipsYOffset = 0;
  let hipsPitch = 0, hipsRoll = 0, hipsYaw = 0;
  let rootRotY = 0;
  let spinePitch = 0, spineRoll = 0;
  let chestPitch = breath * 0.015;
  let headPitchOffset = 0, headYawOverride = null, headRoll = 0;

  // ท่าพักแขนทิ้งตัวแนบข้างลำตัวเป็นธรรมชาติ (ลดมุมกางแขน Idle Pose ลงตามสัดส่วนมนุษย์จริง โดยพ้นแนวซี่โครงและสะโพกไร้ Mesh Clipping)
  let lShZ = 0.0, lShY = 0.0, rShZ = 0.0, rShY = 0.0;
  // กางแขนพักและจัดมุมข้อมือให้พ้นแนวสะโพก Soft Pear ไม่ให้แขนห้อยชิดหรือทะลุผิวหนัง
  let lUpX = 0.02, lUpY = 0.06, lUpZ = THREE.MathUtils.lerp(-0.330, -0.500, m);
  let lFoX = -0.14, lFoZ = 0.0;
  let lHandX = 0.0, lHandY = 0.05, lHandZ = -0.08;
  let rUpX = -0.04, rUpY = -0.05, rUpZ = THREE.MathUtils.lerp(0.330, 0.500, m);
  let rFoX = -0.18, rFoZ = 0.0;
  let rHandX = 0.0, rHandY = -0.05, rHandZ = 0.08;

  // หุบขาจาก A-Pose Bind Pose (BIND_LEG_Z) สู่ท่ายืนตรงธรรมชาติ: ร่างปกติผอมมีช่องว่างขาธรรมชาติ, ร่างหน้ากากอวบต้นขาด้านในเบียดชิดกันพอดี
  const idleLegZ = THREE.MathUtils.lerp(-0.062, 0.020, m);
  let lThZ = -idleLegZ, rThZ = idleLegZ;
  let lThX = 0, rThX = 0, lCfX = 0, rCfX = 0;
  let lFootX = 0, rFootX = 0;

  let lGrip = 0.0, rGrip = 0.0;
  let lSplay = 0.0, rSplay = 0.0;
  let lThumbFlex = 0.0, rThumbFlex = 0.0;

  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt < 1.9) {
      const p = smoothstep01(tt / 1.9);
      const liftArc = Math.sin(p * Math.PI);
      const latchImpact = tt > 1.58 ? smoothstep01((tt - 1.58) / 0.32) : 0;

      // ยกแขนประคองหน้ากากด้วยกลไกกระดูกจริง: ยกไหปลาร้า + หมุนแกนต้นแขนเข้าด้านใน + พับข้อศอก 1 แกน (ไร้การหักศอกออกข้าง)
      lShZ = -0.14 * p; rShZ = 0.14 * p;
      lShY = -0.08 * p; rShY = 0.08 * p;
      lUpX = THREE.MathUtils.lerp(0.02, -1.36, p);
      rUpX = THREE.MathUtils.lerp(-0.05, -1.36, p);
      lUpY = THREE.MathUtils.lerp(0.14, 0.62, p);
      rUpY = THREE.MathUtils.lerp(-0.12, -0.62, p);
      lUpZ = THREE.MathUtils.lerp(-0.155, -0.34 - liftArc * 0.06, p);
      rUpZ = THREE.MathUtils.lerp(0.168, 0.34 + liftArc * 0.06, p);
      lFoX = THREE.MathUtils.lerp(-0.15, -1.92, p);
      rFoX = THREE.MathUtils.lerp(-0.22, -1.92, p);
      lFoZ = 0.0;
      rFoZ = 0.0;
      lHandY = 0; rHandY = 0;

      headPitchOffset = THREE.MathUtils.lerp(0.14, -0.16, p);
      spinePitch = THREE.MathUtils.lerp(0.04, -0.15, latchImpact);
      chestPitch = -0.09 * latchImpact;

      hipsZ = -0.115 * latchImpact;
      hipsX = 0.018 * latchImpact;
      lThZ = THREE.MathUtils.lerp(-0.012, -0.048, latchImpact);
      rThZ = THREE.MathUtils.lerp(0.012, 0.058, latchImpact);
      lThX = -0.36 * latchImpact;
      lCfX = 0.58 * latchImpact;
      rThX = -0.26 * latchImpact;
      rCfX = 0.50 * latchImpact;
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);
      lGrip = p; rGrip = p; lThumbFlex = p; rThumbFlex = p;
    } else if (tt < 3.9) {
      const p = (tt - 1.9) / 2.0;
      const joltBack = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5);
      const balanceCatch = smoothstep01(clamp((p - 0.38) / 0.62, 0, 1));
      const wobble = Math.sin(tt * 7.2) * 0.024 * (1 - p * 0.25);

      hipsZ = THREE.MathUtils.lerp(-0.152, -0.118, balanceCatch);
      hipsX = 0.022 + wobble;
      spineRoll = -wobble * 1.4;
      lHandY = 0; rHandY = 0;

      lThZ = -0.052;
      rThZ = 0.064;
      lThX = THREE.MathUtils.lerp(-0.44, -0.36, balanceCatch) + Math.sin(tt * 9.5) * 0.022;
      lCfX = THREE.MathUtils.lerp(0.70, 0.60, balanceCatch);
      rThX = THREE.MathUtils.lerp(-0.32, -0.26, balanceCatch) - Math.sin(tt * 9.5) * 0.018;
      rCfX = THREE.MathUtils.lerp(0.58, 0.48, balanceCatch);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);
      lGrip = 1.0; rGrip = 1.0; lThumbFlex = 1.0; rThumbFlex = 1.0;

      const spreadForShell = smoothstep01((p - 0.35) / 0.65) * 0.14;
      lShZ = -0.16; rShZ = 0.16;
      lShY = -0.08; rShY = 0.08;
      if (state.transformMode === 'resist') {
        const pull = Math.sin(tt * 22);
        lUpX = -1.40 + pull * 0.14;
        rUpX = -1.40 - pull * 0.14;
        lUpY = 0.60; rUpY = -0.60;
        lUpZ = -0.34 - spreadForShell;
        rUpZ = 0.34 + spreadForShell;
        lFoX = -1.86 + pull * 0.14;
        rFoX = -1.86 - pull * 0.14;
        lFoZ = 0.0; rFoZ = 0.0;
        spinePitch = THREE.MathUtils.lerp(-0.18 * joltBack, 0.06, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.11, 0.04, balanceCatch);
        headYawOverride = Math.sin(tt * 12) * 0.36;
        headPitchOffset = THREE.MathUtils.lerp(-0.18, -0.05, balanceCatch);
      } else {
        const shiver = Math.sin(tt * 26) * 0.03;
        lUpX = -1.34;
        rUpX = -1.34;
        lUpY = 0.58; rUpY = -0.58;
        lUpZ = -0.36 - spreadForShell + shiver;
        rUpZ = 0.36 + spreadForShell - shiver;
        lFoX = -1.86;
        rFoX = -1.86;
        lFoZ = 0.0; rFoZ = 0.0;
        spinePitch = THREE.MathUtils.lerp(-0.16 * joltBack, 0.05, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.10, 0.03, balanceCatch);
        headYawOverride = Math.sin(tt * 5.0) * 0.28;
        headPitchOffset = THREE.MathUtils.lerp(-0.20, -0.08, balanceCatch);
      }
    } else if (tt < 5.8) {
      const p = (tt - 3.9) / 1.9;
      const easeP = smoothstep01(p);
      const spasm = Math.sin(tt * 24) * 0.05;
      lHandY = 0; rHandY = 0;
      lShZ = -0.15; rShZ = 0.15;
      lShY = -0.06; rShY = 0.06;
      lUpX = -1.30 + spasm;
      rUpX = -1.30 - spasm;
      lUpY = 0.55; rUpY = -0.55;
      lUpZ = -0.46;
      rUpZ = 0.46;
      lFoX = -1.78;
      rFoX = -1.78;
      lFoZ = 0.0; rFoZ = 0.0;

      hipsZ = THREE.MathUtils.lerp(-0.118, -0.055, easeP);
      hipsX = THREE.MathUtils.lerp(0.018, 0.0, easeP) + Math.sin(tt * 11) * 0.008;
      lThZ = THREE.MathUtils.lerp(-0.052, -0.025, easeP);
      rThZ = THREE.MathUtils.lerp(0.064, 0.028, easeP);
      lThX = THREE.MathUtils.lerp(-0.36, -0.18, easeP);
      lCfX = THREE.MathUtils.lerp(0.60, 0.30, easeP);
      rThX = THREE.MathUtils.lerp(-0.26, -0.14, easeP);
      rCfX = THREE.MathUtils.lerp(0.48, 0.26, easeP);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      spinePitch = 0.16 * Math.sin(p * Math.PI) + 0.04 * (1 - easeP);
      chestPitch = 0.12 * Math.sin(p * Math.PI);
      headPitchOffset = 0.20 * Math.sin(p * Math.PI);
      headYawOverride = Math.sin(tt * 9.5) * 0.26;
    } else if (tt < 9.2) {
      const p = smoothstep01((tt - 5.8) / 3.4);
      const wave = Math.sin(p * Math.PI);
      const rise = smoothstep01(Math.min(1, p * 1.6));

      hipsZ = THREE.MathUtils.lerp(-0.055, 0.0, rise);
      lThZ = THREE.MathUtils.lerp(-0.025, -0.012, rise);
      rThZ = THREE.MathUtils.lerp(0.028, 0.012, rise);
      lThX = THREE.MathUtils.lerp(-0.18, 0.0, rise);
      lCfX = THREE.MathUtils.lerp(0.30, 0.0, rise);
      rThX = THREE.MathUtils.lerp(-0.14, 0.0, rise);
      rCfX = THREE.MathUtils.lerp(0.26, 0.0, rise);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      lShZ = -0.14 * wave; rShZ = 0.14 * wave;
      lUpY = THREE.MathUtils.lerp(0.45, 0.06, p);
      rUpY = THREE.MathUtils.lerp(-0.45, -0.06, p);
      lUpZ = THREE.MathUtils.lerp(-0.185, -0.78, wave);
      rUpZ = THREE.MathUtils.lerp(0.185, 0.78, wave);
      lUpX = THREE.MathUtils.lerp(-0.88, -0.04, p);
      rUpX = THREE.MathUtils.lerp(-0.88, -0.05, p);
      lFoX = THREE.MathUtils.lerp(-1.20, -0.18, p);
      rFoX = THREE.MathUtils.lerp(-1.20, -0.18, p);
      lFoZ = 0.0; rFoZ = 0.0;
      lHandY = 0.18 * p;
      rHandY = -0.18 * p;
      lGrip = 1.0 - p; rGrip = 1.0 - p; lThumbFlex = 1.0 - p; rThumbFlex = 1.0 - p;
      spinePitch = -0.10 * wave;
      chestPitch = -0.12 * wave;
      headPitchOffset = -0.22 * wave;
      hipsX = Math.sin(tt * 3.2) * 0.025 * wave;
    }
  }

  let unmaskIKWeight = 0.0;
  let unmaskGrabX = 0.101, unmaskGrabY = 0.008, unmaskGrabZ = -0.056;
  let unmaskFingerY = 0.84, unmaskFingerZ = -0.48;

  if (state.isTransforming && state.transformDir === -1) {
    const tt = state.transformTimer;
    // === ท่าแขนถอดหน้ากาก 3 จังหวะแบบ Jim Carrey (ยกไหปลาร้าร่วมตามหลัก Scapulohumeral Rhythm) ===
    if (tt < 1.25) {
      const p = smoothstep01(tt / 1.25);
      lShZ = -0.16 * p; rShZ = 0.16 * p;
      lShY = -0.06 * p; rShY = 0.06 * p;
      lUpX = -0.04; lUpY = 0.06; lUpZ = -0.295; lFoZ = 0.0; lFoX = -0.18;
      lHandY = 0.18; lHandZ = -0.03;
      rUpX = -0.05; rUpY = -0.06; rUpZ = 0.305; rFoZ = 0.0; rFoX = -0.18;
      rHandY = -0.18; rHandZ = 0.03;

      unmaskIKWeight = smoothstep01(tt / 1.05);
      unmaskGrabX = THREE.MathUtils.lerp(0.122, 0.101, p);
      unmaskGrabY = THREE.MathUtils.lerp(-0.045, 0.008, p);
      unmaskGrabZ = THREE.MathUtils.lerp(0.025, -0.056, p);
      unmaskFingerY = 0.84;
      unmaskFingerZ = -0.48;

      lGrip = p; rGrip = p; lThumbFlex = p; rThumbFlex = p;

      headPitchOffset = 0.10 * p;
      spinePitch = 0.05 * p;
    } else if (tt < 3.75) {
      const p = (tt - 1.25) / 2.50;
      const sp = smoothstep01(p);
      const tug = Math.sin(tt * 21) * 0.032;
      const phiHand = THREE.MathUtils.lerp(0.64, 0.37, sp) * Math.PI;

      lShZ = -0.18; rShZ = 0.18;
      lShY = -0.08; rShY = 0.08;
      unmaskIKWeight = 1.0;
      unmaskGrabX = 0.102 + 0.006 * Math.sin(sp * Math.PI);
      unmaskGrabY = 0.008 + 0.022 * sp + tug * 0.16;
      unmaskGrabZ = 0.134 * Math.cos(phiHand) + Math.abs(tug) * 0.12;
      unmaskFingerY = THREE.MathUtils.lerp(0.84, 0.74, sp);
      unmaskFingerZ = THREE.MathUtils.lerp(-0.48, -0.62, sp);

      lGrip = 1.0; rGrip = 1.0; lThumbFlex = 1.0; rThumbFlex = 1.0;

      headPitchOffset = 0.14 + 0.08 * sp + Math.abs(tug) * 0.55;
      headYawOverride = tug * 1.4;
      spinePitch = 0.07 + 0.04 * sp;
      chestPitch = 0.05;
    } else {
      const p = (tt - 3.75) / 2.25;
      if (p < 0.44) {
        const kp = smoothstep01(p / 0.44);
        lShZ = THREE.MathUtils.lerp(-0.18, -0.12, kp);
        rShZ = THREE.MathUtils.lerp(0.18, 0.12, kp);
        lShY = -0.06; rShY = 0.06;
        unmaskIKWeight = 1.0;
        unmaskGrabX = THREE.MathUtils.lerp(0.102, 0.068, kp);
        unmaskGrabY = THREE.MathUtils.lerp(0.030, -0.012, kp);
        unmaskGrabZ = THREE.MathUtils.lerp(0.054, 0.240, kp);
        unmaskFingerY = THREE.MathUtils.lerp(0.74, 0.88, kp);
        unmaskFingerZ = THREE.MathUtils.lerp(-0.62, -0.20, kp);

        lGrip = 1.0; rGrip = 1.0; lThumbFlex = 1.0; rThumbFlex = 1.0;

        headPitchOffset = THREE.MathUtils.lerp(0.20, -0.05, kp);
        spinePitch = THREE.MathUtils.lerp(0.10, -0.02, kp);
      } else {
        const dp = smoothstep01((p - 0.44) / 0.56);
        lShZ = THREE.MathUtils.lerp(-0.12, 0.0, dp);
        rShZ = THREE.MathUtils.lerp(0.12, 0.0, dp);
        lShY = THREE.MathUtils.lerp(-0.06, 0.0, dp);
        rShY = THREE.MathUtils.lerp(0.06, 0.0, dp);
        unmaskIKWeight = 1.0 - dp;
        unmaskGrabX = 0.068;
        unmaskGrabY = -0.012;
        unmaskGrabZ = 0.240;
        unmaskFingerY = 0.88;
        unmaskFingerZ = -0.20;

        headYawOverride = 0.0;
        headPitchOffset = THREE.MathUtils.lerp(-0.05, 0.0, dp);
      }
    }
  } else if (!(state.isTransforming && state.transformDir === 1)) {
    if (state.currentAnim !== 'idle') {
      state.animTimer += dt;
      if (!HELD_POSES.has(state.currentAnim) && state.animTimer >= state.animDuration) {
        state.currentAnim = 'idle';
      }
    }

    const sway = Math.sin(t * 1.85);
    const sway2 = Math.cos(t * 1.35);

    if (state.currentAnim === 'shy') {
      // ท่าเขินอายชั่วคราว (จากการแตะตัว/เปลี่ยนชุด): หมุนต้นแขนเข้าและพับข้อศอกแกนเดียว
      lShZ = -0.04; lShY = -0.05;
      rShZ = 0.03; rShY = 0.04;
      lUpX = -0.50; lUpY = 0.78; lUpZ = -0.22; lFoX = -1.18; lFoZ = 0.0;
      rUpX = -0.28; rUpY = -0.52; rUpZ = 0.20; rFoX = -0.78; rFoZ = 0.0;
      headPitchOffset = 0.18;
      lThZ = 0.015; rThZ = -0.015;
    } else if (state.currentAnim === 'nod') {
      headPitchOffset = Math.sin(state.animTimer * 10) * 0.15;
    } else if (state.currentAnim === 'sexy_pose' || state.currentAnim === 'pose_glam') {
      // โพส 1 (โพสยกแขน): ซ้ายเท้าเอวโค้งรับเอวอย่างเป็นธรรมชาติไร้การบิดแกนท่อนแขน ขวายกไหปลาร้าและพับศอกประคองข้างศีรษะอย่างอ่อนช้อย
      hipsX = 0.022 + sway2 * 0.004;
      spineRoll = -0.038 - sway2 * 0.008;
      lShZ = -0.08; lShY = 0.16;
      lUpX = 0.22; lUpY = 0.56; lUpZ = -0.48; lFoX = -1.32; lFoZ = 0.0;
      lHandX = -0.08; lHandY = 0.24; lHandZ = -0.28;
      rShZ = 0.36; rShY = -0.08;
      rUpX = -0.32; rUpY = 0.44; rUpZ = 1.50 + sway * 0.025; rFoX = -1.52; rFoZ = 0.0;
      rHandY = -0.16; rHandZ = -0.12;
      rThX = -0.06; rCfX = 0.12; rFootX = -0.06;
      headPitchOffset = -0.04 + sway * 0.015;
      lGrip = 0.15; rGrip = -0.12; lSplay = 0.10; rSplay = 0.35;
    } else if (state.currentAnim === 'pose_sit') {
      // โพส 2 (ท่านั่งยองเต็มรูปแบบ - Deep Squat): ฝ่าเท้าและส้นรองเท้าทั้งสองข้างแนบพื้นเวที y = 0 มั่นคง ย่อสะโพกต่ำใกล้ส้นเท้า แยกเข่าออกพอดี
      hipsYOffset = -(0.58 + 0.06 * m);
      hipsX = 0.0;
      hipsZ = -0.04;
      spinePitch = 0.42;
      chestPitch = -0.08;
      spineRoll = 0.0;

      // พับต้นขาและน่องย่อลงเป็นท่านั่งยองเต็มรูปแบบ พร้อมตั้งข้อเท้าขนานพื้นเวทีทั้ง 2 ร่าง
      lThX = -2.18; rThX = -2.18;
      lThZ = -0.22; rThZ = 0.22;
      lCfX = 2.45;  rCfX = 2.45;
      lFootX = -0.27; rFootX = -0.27;

      // วางท่อนแขนทั้งสองข้างพาดพักบนหัวเข่า/ต้นขาอย่างเป็นธรรมชาติ ไม่จมทะลุเนื้อ
      lShZ = -0.04; rShZ = 0.04;
      lUpX = -0.82; rUpX = -0.82;
      lUpY = 0.24;  rUpY = -0.24;
      lUpZ = -0.22; rUpZ = 0.22;
      lFoX = -1.15; rFoX = -1.15;
      lFoZ = 0.0;   rFoZ = 0.0;
      lHandX = 0.12; rHandX = 0.12;
      lHandY = 0.18; rHandY = -0.18;
      lHandZ = -0.12; rHandZ = 0.12;

      headPitchOffset = -0.12 + sway * 0.010;
      lGrip = 0.08; rGrip = 0.08; lSplay = 0.15; rSplay = 0.15;
    } else if (state.currentAnim === 'pose_puppy') {
      // โพส 3 (ท่าคุกเข่าโน้มตัวยันพื้นแอ่นหลังเงยหน้า - Multi-Point Grounded Arched Crawl):
      // เหยียดข้อเท้า (Plantarflexion) ให้หลังเท้าและปลายรองเท้าทอดราบไปด้านหลัง ไม่ทิ่มจมพื้น และประสานมุมสะโพกให้เข่า-หน้าแข้ง-เท้า-ฝ่ามือแตะ y = 0 พร้อมกันทั้ง 2 ร่าง
      hipsYOffset = -(0.42 + 0.11 * m);
      hipsZ = -0.14;
      hipsX = 0.0;
      hipsPitch = THREE.MathUtils.lerp(0.86, 0.94, m);
      spinePitch = THREE.MathUtils.lerp(0.52, 0.48, m);
      chestPitch = THREE.MathUtils.lerp(-0.24, -0.30, m);
      spineRoll = 0.0;

      // ในร่างหน้ากากที่ขายาวขึ้น (+11 ซม.) ถอยสะโพกเฉียงไปด้านหลังอย่างสง่างามเพื่อให้ความสูงหัวไหล่สัมพันธ์กับความยาวแขนจริง ฝ่ามือจึงแตะพื้นพร้อมเข่า 100%
      const puppyThighRelX = THREE.MathUtils.lerp(-1.10, -1.54, m);
      lThX = puppyThighRelX; rThX = puppyThighRelX;
      lThZ = -0.11; rThZ = 0.11;
      lCfX = THREE.MathUtils.lerp(1.66, 2.12, m);
      rCfX = lCfX;
      const puppyShoesOn = !!state.outfitPieces.shoes;
      const puppyFootPitch = puppyShoesOn
        ? THREE.MathUtils.lerp(1.18, 0.72, m)
        : 1.28;
      lFootX = puppyFootPitch; rFootX = puppyFootPitch;

      // เฉียงแนวแขนไปด้านหน้าเล็กน้อย (~12–14 องศา) เพื่อลดมุมหักข้อมือจาก 90° เหลือมุมธรรมชาติ (~72–75°) โดยส้นฝ่ามือและนิ้ววางแนบพื้น y = 0 สนิท
      lShZ = -0.08; rShZ = 0.08;
      lShY = 0.0; rShY = 0.0;
      lUpX = -1.72; rUpX = -1.72;
      lUpY = 0.08; rUpY = -0.08;
      lUpZ = -0.06; rUpZ = 0.06;
      lFoX = -0.07; rFoX = -0.07;
      lFoZ = 0.0; rFoZ = 0.0;

      lHandX = 0.06; rHandX = 0.06;
      lHandY = 1.35; rHandY = -1.35;
      lHandZ = -1.20; rHandZ = 1.20;

      headPitchOffset = THREE.MathUtils.lerp(-1.16, -1.24, m);

      // เหยียดฝ่ามือและนิ้วมือราบแนบระนาบเดียวกับส้นมือบนพื้นเวที y = 0 (ไม่ชี้กระดกและไม่จิกทะลุพื้น)
      lGrip = -0.31; rGrip = -0.31; lSplay = 0.18; rSplay = 0.18; lThumbFlex = 0.04; rThumbFlex = 0.04;
    } else if (state.currentAnim === 'pose_walk') {
      // โพส 4 (ท่าเดินเยื้องย่าง Catwalk ไปข้างหน้าตามหลักชีวกลศาสตร์จริง):
      // - Stance Phase (เท้าแตะพื้น): กวาดขาจากด้านหน้า (+Z, thX < 0) ไปด้านหลัง (-Z, thX > 0) เข่าเหยียดตรง เพื่อส่งแรงขับเคลื่อนไปข้างหน้า
      // - Swing Phase (เท้าลอยในอากาศ): พับเข่าขึ้น (cfX > 0) แล้วกวาดต้นขาจากด้านหลัง (-Z, thX > 0) มาข้างหน้า (+Z, thX < 0) แล้วเหยียดเข่ารับพื้น
      const walkT = t * 3.4;
      const phaseL = walkT % (Math.PI * 2);
      const phaseR = (walkT + Math.PI) % (Math.PI * 2);

      // โยกสะโพกและแกว่งลำตัวอย่างมีเสน่ห์แบบ Catwalk
      hipsX = Math.sin(walkT) * 0.022;
      hipsYOffset = Math.abs(Math.sin(walkT * 2.0)) * 0.012 - 0.006;
      hipsZ = 0.0; // เดินอยู่กับที่กลางเวที ไม่ถอยหลังสวนทาง
      spineRoll = -Math.sin(walkT) * 0.028;
      rootRotY = -Math.cos(walkT) * 0.035;
      chestPitch = breath * 0.015 + 0.02;

      // ขาซ้าย: Stance (0..PI) vs Swing (PI..2*PI)
      if (phaseL < Math.PI) {
        const u = phaseL / Math.PI;
        lThX = THREE.MathUtils.lerp(-0.32, 0.28, u);
        lCfX = 0.04 + Math.sin(u * Math.PI) * 0.08;
        lFootX = THREE.MathUtils.lerp(-0.14, 0.20, u);
      } else {
        const v = (phaseL - Math.PI) / Math.PI;
        lThX = THREE.MathUtils.lerp(0.28, -0.32, v);
        lCfX = 0.04 + Math.sin(v * Math.PI) * 0.65;
        lFootX = -0.14 * Math.sin(v * Math.PI);
      }
      lThZ = -0.018 - Math.sin(walkT) * 0.010;

      // ขาขวา: Stance (0..PI) vs Swing (PI..2*PI)
      if (phaseR < Math.PI) {
        const u = phaseR / Math.PI;
        rThX = THREE.MathUtils.lerp(-0.32, 0.28, u);
        rCfX = 0.04 + Math.sin(u * Math.PI) * 0.08;
        rFootX = THREE.MathUtils.lerp(-0.14, 0.20, u);
      } else {
        const v = (phaseR - Math.PI) / Math.PI;
        rThX = THREE.MathUtils.lerp(0.28, -0.32, v);
        rCfX = 0.04 + Math.sin(v * Math.PI) * 0.65;
        rFootX = -0.14 * Math.sin(v * Math.PI);
      }
      rThZ = 0.018 - Math.sin(walkT) * 0.010;

      // แขนแกว่งสวนทางกับขาอย่างเป็นธรรมชาติ
      lShZ = -0.04; rShZ = 0.04;
      lUpX = -lThX * 0.85;
      rUpX = -rThX * 0.85;
      lUpZ = -0.185;
      rUpZ = 0.185;
      lFoX = -0.22 - Math.max(0, -lThX) * 0.35;
      rFoX = -0.22 - Math.max(0, -rThX) * 0.35;

      headPitchOffset = 0.02 + Math.abs(Math.sin(walkT)) * 0.015;
      lGrip = 0.12; rGrip = 0.12;
      lSplay = 0.15; rSplay = 0.15;
    } else if (state.currentAnim === 'pose_shy') {
      // โพสเขินอาย (เดิม/สำรอง): กุมมือประสานนุ่มนวลช่วงอก ก้มหน้าเอียงน้อยๆ เข่าบิดเข้าด้านในเล็กน้อย
      hipsX = -0.008 + sway2 * 0.003;
      spinePitch = 0.035;
      spineRoll = 0.026;
      lShZ = -0.03; lShY = 0.08;
      rShZ = 0.03; rShY = -0.08;
      lUpX = -0.46; lUpY = 0.72; lUpZ = -0.22; lFoX = -1.24 + sway * 0.025; lFoZ = 0.0;
      rUpX = -0.34; rUpY = -0.62; rUpZ = 0.22; rFoX = -1.04 - sway * 0.025; rFoZ = 0.0;
      lHandY = 0.12; lHandZ = -0.08;
      rHandY = -0.12; rHandZ = 0.08;
      headPitchOffset = 0.17 + sway * 0.015;
      lThZ = 0.018; rThZ = -0.018;
      lGrip = 0.4; rGrip = 0.4; lThumbFlex = 0.5; rThumbFlex = 0.5;
    } else if (state.currentAnim === 'pose_confident') {
      // โพสมั่นใจ (เดิม/สำรอง): สองมือเท้าเอวสง่างาม เปิดอก เชิดคาง ยืนมั่นคง
      hipsX = sway2 * 0.004;
      spinePitch = -0.022;
      chestPitch = -0.035 + sway * 0.01;
      lShZ = -0.04; lShY = 0.0;
      rShZ = 0.04; rShY = 0.0;
      lUpX = 0.10; lUpY = 1.06; lUpZ = -0.60; lFoX = -1.34; lFoZ = 0.0;
      rUpX = 0.10; rUpY = -1.06; rUpZ = 0.60; rFoX = -1.34; rFoZ = 0.0;
      lHandY = 0.22; lHandZ = -0.18;
      rHandY = -0.22; rHandZ = 0.18;
      headPitchOffset = -0.08;
      lThZ = -0.028; rThZ = 0.028;
      lGrip = 0.3; rGrip = 0.3; lSplay = 0.2; rSplay = 0.2;
    } else if (state.currentAnim === 'pose_tease') {
      // โพสยั่วเย้า (เดิม/สำรอง): โน้มตัวเอียงสะโพกขี้เล่น ซ้ายเท้าสะโพก ขวายกมือแตะใกล้แก้ม/คางอย่างมีเสน่ห์
      hipsX = -0.024 + sway2 * 0.004;
      spinePitch = 0.055;
      spineRoll = 0.042 + sway2 * 0.008;
      lShZ = -0.05; lShY = 0.0;
      lUpX = 0.06; lUpY = 0.96; lUpZ = -0.52; lFoX = -1.20; lFoZ = 0.0;
      lHandY = 0.20; lHandZ = -0.14;
      rShZ = 0.12; rShY = -0.08;
      rUpX = -1.08; rUpY = -0.42; rUpZ = 0.34; rFoX = -1.62 + sway * 0.025; rFoZ = 0.0;
      rHandY = -0.24; rHandZ = 0.18;
      lThX = -0.05; lCfX = 0.10; lFootX = -0.05;
      headPitchOffset = 0.06 + sway * 0.015;
      rHandY = -0.24; rHandZ = 0.18;
      lThX = -0.05; lCfX = 0.10; lFootX = -0.05;
      headPitchOffset = 0.06 + sway * 0.015;
    } else if (state.currentAnim === 'story_plead') {
      // ท่าละคร 1 (อ้อนวอน/เป็นห่วงสามี): สองมือประสานยกแนบอก โน้มตัวขอร้องอย่างสะเทือนใจ
      spinePitch = 0.05;
      lShZ = -0.04; lShY = 0.10;
      rShZ = 0.04; rShY = -0.10;
      lUpX = -0.62; lUpY = 0.68; lUpZ = -0.22; lFoX = -1.34 + sway * 0.02; lFoZ = 0.0;
      rUpX = -0.62; rUpY = -0.68; rUpZ = 0.22; rFoX = -1.34 + sway * 0.02; rFoZ = 0.0;
      lHandY = 0.10; lHandZ = -0.10;
      rHandY = -0.10; rHandZ = 0.10;
      headPitchOffset = -0.05 - sway * 0.015;
      lThZ = 0.015; rThZ = -0.015;
      lGrip = 0.5; rGrip = 0.5; lThumbFlex = 0.8; rThumbFlex = 0.8;
    } else if (state.currentAnim === 'story_cold') {
      // ท่าละคร 2 (เย็นชา/เย่อหยิ่งหลังสวมหน้ากาก): ซ้ายเท้าเอว ขวาปล่อยผ่อนคลายเชิดหน้ามองลงอย่างเย็นชา
      hipsX = 0.018 + sway2 * 0.003;
      spineRoll = -0.026;
      chestPitch = -0.03;
      lShZ = -0.04; lShY = 0.0;
      lUpX = 0.10; lUpY = 1.06; lUpZ = -0.60; lFoX = -1.36; lFoZ = 0.0;
      lHandY = 0.22; lHandZ = -0.18;
      rShZ = 0.06; rShY = -0.06;
      rUpX = -0.32; rUpY = -0.22; rUpZ = 0.38; rFoX = -0.52 + sway * 0.02; rFoZ = 0.0;
      rHandY = -0.20; rHandZ = 0.12;
      headPitchOffset = -0.11;
      rThX = -0.04; rCfX = 0.08; rFootX = -0.04;
      lGrip = 0.2; rGrip = 0.1; lSplay = 0.1; rSplay = 0.1;
    } else if (state.currentAnim === 'tease_spin') {
      // โต้ตอบเมื่อคลิกลำตัวร่างหน้ากาก: เอียงไหล่ โยกสะโพกเบาๆ และเอียงหน้ายิ้มยั่วยวนอยู่กับที่ (ยกเลิกการหมุน 360 องศา)
      const p = Math.min(state.animTimer / state.animDuration, 1);
      const swayPulse = Math.sin(p * Math.PI * 2);
      rootRotY = swayPulse * 0.06; // โยกตัวเบาๆ ไม่หมุนรอบตัว
      hipsX = 0.016 + swayPulse * 0.012;
      spineRoll = -0.028 - swayPulse * 0.015;
      lShZ = -0.06 - swayPulse * 0.03; rShZ = 0.06 + swayPulse * 0.03;
      lUpX = 0.08; lUpY = 0.88; lUpZ = -0.52; lFoX = -1.24; lFoZ = 0.0;
      rUpX = -0.28; rUpY = 0.45; rUpZ = 0.95 + swayPulse * 0.08; rFoX = -1.42; rFoZ = 0.0;
      headPitchOffset = -0.06;
      headRoll = swayPulse * 0.05;
      lGrip = 0.15; rGrip = 0.10;
    } else if (state.form === 'mask') {
      // ท่าพักร่างหน้ากาก: แขนปล่อยลงอย่างผ่อนคลายรับแนวไหล่ลาดและสะโพกทรงลูกแพร์ ให้ฝ่ามือและเล็บดำห่างพ้นผิวสะโพก 100%
      hipsX = 0.008;
      spineRoll = -0.015;
      lUpX = -0.04; lUpY = 0.08; lUpZ = -0.315; lFoZ = 0.0; lFoX = -0.18;
      lHandY = 0.16; lHandZ = -0.07;
      rUpX = -0.05; rUpY = -0.08; rUpZ = 0.315; rFoZ = 0.0; rFoX = -0.18;
      rHandY = -0.16; rHandZ = 0.07;
    }
  }

  // บังคับขีดจำกัดกระดูกข้อศอกและไหปลาร้ามนุษย์จริงทุกเฟรม (1-DOF Hinge Elbow + Scapulohumeral Rhythm ~38%)
  const autoLShZ = -clamp(Math.max(0, (-lUpZ - 0.40) * 0.38) + Math.max(0, (-lUpX - 0.50) * 0.16), 0, 0.48);
  const autoRShZ = clamp(Math.max(0, (rUpZ - 0.40) * 0.38) + Math.max(0, (-rUpX - 0.50) * 0.16), 0, 0.48);
  lShZ = Math.min(lShZ, autoLShZ);
  rShZ = Math.max(rShZ, autoRShZ);
  lFoX = clamp(lFoX, -2.35, -0.04);
  rFoX = clamp(rFoX, -2.35, -0.04);
  lFoZ = clamp(lFoZ, -0.06, 0.06);
  rFoZ = clamp(rFoZ, -0.06, 0.06);

  // อัปเดตความยาวต้นขา น่อง ลำตัว และความสูงสะโพกตามค่า morph (155.0 ซม. -> ~173.6 ซม.)
  const curThighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * m;
  const curCalfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * m;
  legL.calf.position.y = -curThighLen;
  legR.calf.position.y = -curThighLen;
  legL.foot.position.y = -curCalfLen;
  legR.foot.position.y = -curCalfLen;

  swirlGroup.position.y = 0.92 + 0.11 * m;

  const kLerp = 1 - Math.exp(-10.5 * dtSafe);
  const kBody = 1 - Math.exp(-8.0 * dtSafe);
  hips.position.x = THREE.MathUtils.lerp(hips.position.x, hipsX, kBody);
  hips.position.z = THREE.MathUtils.lerp(hips.position.z, hipsZ, kBody);
  hips.position.y = HIPS_BASE_Y + LEG_HEIGHT_GROWTH * m + hipsYOffset;
  hips.rotation.x = THREE.MathUtils.lerp(hips.rotation.x, hipsPitch, kBody);
  hips.rotation.y = THREE.MathUtils.lerp(hips.rotation.y, hipsYaw, kBody);
  hips.rotation.z = THREE.MathUtils.lerp(hips.rotation.z, hipsRoll, kBody);
  spine.position.y = BASE_SPINE_Y + MORPH_GROWTH.spineExtend * m;
  chest.position.y = BASE_CHEST_Y + MORPH_GROWTH.chestExtend * m + breath * 0.0020;
  // ขยายระยะไหล่ร่างหน้ากากซิงก์กับโครงสร้าง rigMask + ล็อกความยาวช่วงคอตรงกับ Bind Pose (HEAD_BONE_LOCAL_Y = 0.126) 0.000 มม.
  armL.shoulder.position.x = -(0.048 + MORPH_GROWTH.shoulderExtend * m);
  armR.shoulder.position.x =  (0.048 + MORPH_GROWTH.shoulderExtend * m);
  head.position.y = HEAD_BONE_LOCAL_Y;
  root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, rootRotY, kBody);

  spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, spinePitch, kBody);
  spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, spineRoll, kBody);
  chest.rotation.x = THREE.MathUtils.lerp(chest.rotation.x, chestPitch, kBody);

  armL.shoulder.rotation.z = THREE.MathUtils.lerp(armL.shoulder.rotation.z, lShZ, kLerp);
  armL.shoulder.rotation.y = THREE.MathUtils.lerp(armL.shoulder.rotation.y, lShY, kLerp);
  armL.upperArm.rotation.x = THREE.MathUtils.lerp(armL.upperArm.rotation.x, lUpX, kLerp);
  armL.upperArm.rotation.y = THREE.MathUtils.lerp(armL.upperArm.rotation.y, lUpY, kLerp);
  armL.upperArm.rotation.z = THREE.MathUtils.lerp(armL.upperArm.rotation.z, lUpZ, kLerp);
  armL.foreArm.rotation.x = THREE.MathUtils.lerp(armL.foreArm.rotation.x, lFoX, kLerp);
  armL.foreArm.rotation.y = THREE.MathUtils.lerp(armL.foreArm.rotation.y, 0.0, kLerp);
  armL.foreArm.rotation.z = THREE.MathUtils.lerp(armL.foreArm.rotation.z, lFoZ, kLerp);
  armL.hand.rotation.x = THREE.MathUtils.lerp(armL.hand.rotation.x, lHandX, kLerp);
  armL.hand.rotation.y = THREE.MathUtils.lerp(armL.hand.rotation.y, lHandY, kLerp);
  armL.hand.rotation.z = THREE.MathUtils.lerp(armL.hand.rotation.z, lHandZ, kLerp);

  armR.shoulder.rotation.z = THREE.MathUtils.lerp(armR.shoulder.rotation.z, rShZ, kLerp);
  armR.shoulder.rotation.y = THREE.MathUtils.lerp(armR.shoulder.rotation.y, rShY, kLerp);
  armR.upperArm.rotation.x = THREE.MathUtils.lerp(armR.upperArm.rotation.x, rUpX, kLerp);
  armR.upperArm.rotation.y = THREE.MathUtils.lerp(armR.upperArm.rotation.y, rUpY, kLerp);
  armR.upperArm.rotation.z = THREE.MathUtils.lerp(armR.upperArm.rotation.z, rUpZ, kLerp);
  armR.foreArm.rotation.x = THREE.MathUtils.lerp(armR.foreArm.rotation.x, rFoX, kLerp);
  armR.foreArm.rotation.y = THREE.MathUtils.lerp(armR.foreArm.rotation.y, 0.0, kLerp);
  armR.foreArm.rotation.z = THREE.MathUtils.lerp(armR.foreArm.rotation.z, rFoZ, kLerp);
  armR.hand.rotation.x = THREE.MathUtils.lerp(armR.hand.rotation.x, rHandX, kLerp);
  armR.hand.rotation.y = THREE.MathUtils.lerp(armR.hand.rotation.y, rHandY, kLerp);
  armR.hand.rotation.z = THREE.MathUtils.lerp(armR.hand.rotation.z, rHandZ, kLerp);

  // ระบบกันชนผิวหนังแบบ Real-time สำหรับฝ่ามือ นิ้วทั้ง 5 และเล็บยาว (ยกเว้นท่าคุกเข่าวางมือบนพื้น)
  if (!state.isTransforming && state.currentAnim !== 'pose_puppy') {
    rig.joints.hips.updateMatrixWorld(true);
    const hipHalfW = THREE.MathUtils.lerp(0.155, 0.226, m);
    const waistHalfW = THREE.MathUtils.lerp(0.106, 0.120, m);
    const yOffBody = LEG_HEIGHT_GROWTH * m;
    const hipsPosX = rig.joints.hips.position.x;
    const probePt = new THREE.Vector3();
    for (const [side, arm] of [[-1, armL], [1, armR]]) {
      let maxPen = 0.0;
      const samples = [
        [-side * 0.015, -0.045, -0.022],
        [-side * 0.036, -0.095, -0.022],
        [-side * 0.048, -0.118, -0.020],
        [-side * 0.048, -0.126,  0.002],
        [-side * 0.040, -0.116,  0.020],
        [-side * 0.052, -0.138, -0.016],
        [-side * 0.054, -0.146,  0.002],
        [-side * 0.048, -0.136,  0.018]
      ];
      for (const [lx, ly, lz] of samples) {
        probePt.set(lx, ly, lz).applyMatrix4(arm.hand.matrixWorld);
        const ytP = probePt.y - yOffBody;
        if (ytP < 0.45 || ytP > 1.18) continue;
        const hipEnv = Math.exp(-Math.pow((ytP - 0.76) / 0.15, 2));
        const thighEnv = ytP < 0.72 ? smoothstep01((ytP - 0.44) / 0.26) * 0.86 : 0.0;
        const bodyR = Math.max(waistHalfW, hipHalfW * Math.max(hipEnv, thighEnv));
        const zFactor = Math.sqrt(Math.max(0.15, 1.0 - Math.pow(probePt.z / 0.165, 2)));
        const surfaceX = bodyR * zFactor + 0.026;
        const curSideX = side * (probePt.x - hipsPosX);
        if (curSideX > 0.02 && curSideX < surfaceX) {
          const pen = surfaceX - curSideX;
          if (pen > maxPen) maxPen = pen;
        }
      }
      if (maxPen > 0.0005) {
        const pushAng = Math.min(0.38, Math.asin(Math.min(0.95, maxPen / 0.42)));
        arm.upperArm.rotation.z += side * pushAng;
        arm.hand.rotation.z += side * Math.min(0.16, pushAng * 0.45);
      }
    }
  }

  legL.thigh.rotation.z = THREE.MathUtils.lerp(legL.thigh.rotation.z, lThZ, kBody);
  legR.thigh.rotation.z = THREE.MathUtils.lerp(legR.thigh.rotation.z, rThZ, kBody);
  legL.thigh.rotation.x = THREE.MathUtils.lerp(legL.thigh.rotation.x, lThX, kBody);
  legR.thigh.rotation.x = THREE.MathUtils.lerp(legR.thigh.rotation.x, rThX, kBody);
  legL.calf.rotation.x = THREE.MathUtils.lerp(legL.calf.rotation.x, lCfX, kBody);
  legR.calf.rotation.x = THREE.MathUtils.lerp(legR.calf.rotation.x, rCfX, kBody);
  legL.foot.rotation.x = THREE.MathUtils.lerp(legL.foot.rotation.x, lFootX, kBody);
  legR.foot.rotation.x = THREE.MathUtils.lerp(legR.foot.rotation.x, rFootX, kBody);
  // ชดเชยมุมข้อเท้าแกน Z ให้ฝ่าเท้าและรองเท้าขนานพื้นเวที y = 0 ตรงเป๊ะทุกท่า (สอดคล้องกับ A-Pose Bind Pose)
  legL.foot.rotation.z = -legL.thigh.rotation.z;
  legR.foot.rotation.z = -legR.thigh.rotation.z;

  const targetYaw = headYawOverride !== null
    ? headYawOverride
    : clamp(state.mouseNDC.x * 0.38, -0.38, 0.38);
  const targetPitch = clamp(-state.mouseNDC.y * 0.20, -0.20, 0.20) + headPitchOffset;
  const targetRoll = headRoll + (!state.isTransforming && state.tongueMode === 'playful' ? 0.11 : 0.0);

  // แบ่งการหมุนศีรษะระหว่างกระดูกคอ (45%) และศีรษะ (55%) เพื่อให้ลำคอโค้งตามอย่างอ่อนช้อยไม่หักเป็นปล้อง
  neck.rotation.y = THREE.MathUtils.lerp(neck.rotation.y, targetYaw * 0.45, kBody);
  neck.rotation.x = THREE.MathUtils.lerp(neck.rotation.x, targetPitch * 0.45, kBody);
  neck.rotation.z = THREE.MathUtils.lerp(neck.rotation.z, targetRoll * 0.45, kBody);
  head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, targetYaw * 0.55, kBody);
  head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetPitch * 0.55, kBody);
  head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, targetRoll * 0.55, kBody);

  // หมุนลูกตาร่วมศูนย์ตามเมาส์/สัมผัสภายในระยะปลอดภัยของเบ้าตาอัลมอนด์
  const eyeYaw = clamp(targetYaw * 0.22, -0.15, 0.15);
  const eyePitch = clamp(targetPitch * 0.14, -0.09, 0.09);
  leftEye.pupil.rotation.y = eyeYaw;
  rightEye.pupil.rotation.y = eyeYaw;
  leftEye.pupil.rotation.x = eyePitch;
  rightEye.pupil.rotation.x = eyePitch;

  // Apply Finger Bones Articulation with Strict Human Flexion Limits BEFORE Grounding Solver
  const applyFingerRig = (fRig, grip, splay, thumbFlex, side) => {
    if (!fRig) return;
    const fingerBase = [
      { mcp: 0.12, pip: 0.22, dip: 0.14 }, // index
      { mcp: 0.14, pip: 0.26, dip: 0.16 }, // middle
      { mcp: 0.18, pip: 0.32, dip: 0.20 }, // ring
      { mcp: 0.22, pip: 0.38, dip: 0.24 }  // pinky
    ];
    const fingers = ['index', 'middle', 'ring', 'pinky'];
    for (let i = 0; i < 4; i++) {
      const fName = fingers[i];
      const bones = fRig[fName];
      if (bones) {
        const fb = fingerBase[i];
        const curlMCP = clamp(fb.mcp + grip * 0.95, -0.08, 1.45);
        const curlPIP = clamp(fb.pip + grip * 1.25, 0.00, 1.65);
        const curlDIP = clamp(fb.dip + grip * 0.95, 0.00, 1.25);

        bones[0].rotation.z = -side * curlMCP;
        bones[1].rotation.z = -side * curlPIP;
        bones[2].rotation.z = -side * curlDIP;

        const splayAng = (i - 1.5) * splay * 0.12;
        bones[0].rotation.x = splayAng;
        bones[0].rotation.y = 0;
        bones[1].rotation.x = 0;
        bones[1].rotation.y = 0;
        bones[2].rotation.x = 0;
        bones[2].rotation.y = 0;
      }
    }
    if (fRig.thumb) {
      const tMCP = clamp(thumbFlex * 0.45, 0.0, 1.10);
      const tPIP = clamp(thumbFlex * 0.65, 0.0, 1.25);
      const tDIP = clamp(thumbFlex * 0.55, 0.0, 1.05);

      fRig.thumb[0].rotation.y = -side * tMCP;
      fRig.thumb[0].rotation.z = -side * (tMCP * 0.35);
      fRig.thumb[0].rotation.x = tMCP * 0.15;

      fRig.thumb[1].rotation.y = -side * tPIP;
      fRig.thumb[1].rotation.z = -side * (tPIP * 0.25);
      fRig.thumb[1].rotation.x = 0;

      fRig.thumb[2].rotation.y = -side * tDIP;
      fRig.thumb[2].rotation.z = -side * (tDIP * 0.20);
      fRig.thumb[2].rotation.x = 0;
    }
  };

  // เมื่อถือหน้ากากไม้ในมือขวา (ร่างปกติที่ไม่ได้นั่งยอง/ท่าหมา) ให้งอนิ้วมือขวาและนิ้วโป้งประคองขอบหน้ากากอย่างเป็นธรรมชาติ
  const holdingWoodenMask = !state.isTransforming && state.form === 'normal'
    && state.currentAnim !== 'pose_sit' && state.currentAnim !== 'pose_puppy';
  if (holdingWoodenMask) {
    rGrip = Math.max(rGrip, 0.50);
    rThumbFlex = Math.max(rThumbFlex, 0.55);
    rSplay = 0.0;
  }

  applyFingerRig(leftFingerRig, lGrip, lSplay, lThumbFlex, -1);
  applyFingerRig(rightFingerRig, rGrip, rSplay, rThumbFlex, 1);

  // ระบบลงน้ำหนักพื้นจริง (Multi-Point Grounding) ทุกท่าโพส
  root.position.set(0, 0, 0);
  root.updateWorldMatrix(true, true);

  const shoesOn = !!state.outfitPieces.shoes;

  // ท่านั่งยอง (pose_sit): ปรับระนาบฝ่าเท้าและส้นรองเท้าทั้ง 2 ข้างให้ขนานแนบพื้น y = 0 สนิททั้ง 2 ร่าง
  if (state.currentAnim === 'pose_sit' && !state.isTransforming) {
    for (const leg of [legL, legR]) {
      leg.calf.updateWorldMatrix(true, false);
      leg.foot.updateWorldMatrix(true, false);
      _ikHandZ.set(0, 0, 1).applyQuaternion(leg.foot.getWorldQuaternion(_ikQHandW));
      _ikHandZ.y = 0;
      if (_ikHandZ.lengthSq() < 1e-6) _ikHandZ.set(0, 0, 1);
      else _ikHandZ.normalize();
      _ikHandY.set(0, 1, 0);
      _ikHandX.crossVectors(_ikHandY, _ikHandZ).normalize();
      _ikMat4.makeBasis(_ikHandX, _ikHandY, _ikHandZ);
      _ikQHandHead.setFromRotationMatrix(_ikMat4);
      leg.calf.getWorldQuaternion(_ikQShoulderW);
      _ikQShoulderW.invert().multiply(_ikQHandHead);
      leg.foot.quaternion.slerp(_ikQShoulderW, 0.94);
    }
    root.updateWorldMatrix(true, true);
  }

  let heelLocalY;
  let toeLocalY;
  let heelZ;
  let toeZ;
  if (shoesOn) {
    heelLocalY = -THREE.MathUtils.lerp(mannequin.normAnkleY, mannequin.maskAnkleY, m);
    toeLocalY = heelLocalY;
    heelZ = THREE.MathUtils.lerp(-0.046, -0.032, m);
    toeZ = THREE.MathUtils.lerp(0.128, 0.102, m);
  } else {
    heelLocalY = -FOOT_SOLE_DROP;
    toeLocalY = -FOOT_SOLE_DROP;
    heelZ = -0.042;
    toeZ = 0.148;
  }

  let minGroundY = Infinity;

  if (state.currentAnim === 'pose_puppy' && !state.isTransforming) {
    // Two-Point + Exact 3D Footwear Hull Ground Alignment Solver:
    // สกัดจุดยอดขอบเขตจริงของรองเท้าผ้าใบ รองเท้าส้นสูง และเท้าเปล่าในปริภูมิกระดูกข้อเท้า (Cache ครั้งเดียว ไร้ GC)
    // เพื่อปรับ pitch สะโพกและมุมน่องให้เข่า ฝ่ามือ และส่วนต่ำสุดจริงของรองเท้าแตะ y = 0.000 พร้อมกันเป๊ะทั้ง 2 ร่าง
    if (!mannequin._puppyFootHulls) {
      const dirs = [];
      for (let i = 0; i < 54; i++) {
        const yD = 1 - (2 * (i + 0.5)) / 54;
        const rD = Math.sqrt(Math.max(0, 1 - yD * yD));
        const phi = i * 2.399963229728653;
        dirs.push([Math.cos(phi) * rD, yD, Math.sin(phi) * rD]);
      }
      const extractHull = (footBone, grp) => {
        if (!grp) return new Float32Array([0, -FOOT_SOLE_DROP, 0.10]);
        footBone.updateWorldMatrix(true, true);
        const invFoot = new THREE.Matrix4().copy(footBone.matrixWorld).invert();
        const relMat = new THREE.Matrix4();
        const vTmp = new THREE.Vector3();
        const localPts = [];
        const walkGrp = (o) => {
          if (o.geometry && o.geometry.attributes && o.geometry.attributes.position && o.geometry.attributes.position.count > 2) {
            relMat.multiplyMatrices(invFoot, o.matrixWorld);
            const arr = o.geometry.attributes.position.array;
            for (let k = 0; k < arr.length; k += 3) {
              vTmp.set(arr[k], arr[k + 1], arr[k + 2]).applyMatrix4(relMat);
              localPts.push(vTmp.x, vTmp.y, vTmp.z);
            }
          }
          for (const ch of o.children) walkGrp(ch);
        };
        walkGrp(grp);
        if (localPts.length === 0) return new Float32Array([0, -FOOT_SOLE_DROP, 0.10]);
        const chosen = new Set();
        for (const [dx, dy, dz] of dirs) {
          let bestIdx = 0, bestDot = -Infinity;
          for (let p = 0; p < localPts.length; p += 3) {
            const d = localPts[p] * dx + localPts[p + 1] * dy + localPts[p + 2] * dz;
            if (d > bestDot) { bestDot = d; bestIdx = p; }
          }
          chosen.add(bestIdx);
        }
        const out = new Float32Array(chosen.size * 3);
        let oi = 0;
        for (const idx of chosen) {
          out[oi++] = localPts[idx];
          out[oi++] = localPts[idx + 1];
          out[oi++] = localPts[idx + 2];
        }
        return out;
      };
      mannequin._puppyFootHulls = {
        sneakerL: extractHull(legL.foot, mannequin.leftSneakerGroup),
        sneakerR: extractHull(legR.foot, mannequin.rightSneakerGroup),
        pumpL: extractHull(legL.foot, mannequin.leftPumpGroup),
        pumpR: extractHull(legR.foot, mannequin.rightPumpGroup),
        bareL: extractHull(legL.foot, mannequin.leftFootDetail && mannequin.leftFootDetail.bareFootGroup),
        bareR: extractHull(legR.foot, mannequin.rightFootDetail && mannequin.rightFootDetail.bareFootGroup)
      };
    }

    const kneeSkinR = THREE.MathUtils.lerp(0.0468, 0.0528, m);
    const shinSkinR = THREE.MathUtils.lerp(0.0300, 0.0345, m);
    const usePumpMesh = shoesOn && m >= 0.5;
    const hulls = mannequin._puppyFootHulls;
    const hullL = !shoesOn ? hulls.bareL : (usePumpMesh ? hulls.pumpL : hulls.sneakerL);
    const hullR = !shoesOn ? hulls.bareR : (usePumpMesh ? hulls.pumpR : hulls.sneakerR);

    const orientHandsFlatToStage = () => {
      for (const [side, arm] of [[-1, armL], [1, armR]]) {
        arm.foreArm.updateWorldMatrix(true, false);
        // ชดเชยความเรียวของฝ่ามือจากส้นข้อมือ (~15.2 มม.) สู่ข้อนิ้วและปลายนิ้ว ให้ทั้งส้นมือและนิ้ววางราบแนบพื้น y = 0 พร้อมกันสนิท
        _ikHandY.set(-side * 0.10, 0.098, -1.0).normalize();
        _ikHandZ.set(-side, 0.0, 0.10).normalize();
        _ikHandX.crossVectors(_ikHandY, _ikHandZ).normalize();
        _ikMat4.makeBasis(_ikHandX, _ikHandY, _ikHandZ);
        _ikQHandHead.setFromRotationMatrix(_ikMat4);
        arm.foreArm.getWorldQuaternion(_ikQShoulderW);
        _ikQShoulderW.invert().multiply(_ikQHandHead);
        arm.hand.quaternion.copy(_ikQShoulderW);
      }
    };

    const evalKneesMinY = () => {
      let ky = Infinity;
      for (const calf of [legL.calf, legR.calf]) {
        _footProbe.set(0, 0, 0).applyMatrix4(calf.matrixWorld);
        const yk = _footProbe.y - kneeSkinR;
        if (yk < ky) ky = yk;
      }
      return ky;
    };

    const evalPalmsMinY = () => {
      let pyMin = Infinity;
      for (const [side, arm, fRig] of [[-1, armL, leftFingerRig], [1, armR, rightFingerRig]]) {
        const palmSamples = [
          [-side * 0.0150, -0.004,  0.000],
          [-side * 0.0138, -0.028,  0.012],
          [-side * 0.0128, -0.028, -0.012],
          [-side * 0.0096, -0.062,  0.014],
          [-side * 0.0096, -0.062, -0.014]
        ];
        for (const [lx, ly, lz] of palmSamples) {
          _footProbe.set(lx, ly, lz).applyMatrix4(arm.hand.matrixWorld);
          if (_footProbe.y < pyMin) pyMin = _footProbe.y;
        }
        if (fRig) {
          for (const fname of ['index', 'middle', 'ring']) {
            if (fRig[fname] && fRig[fname][2]) {
              _footProbe.set(-side * 0.0056, -0.016, 0).applyMatrix4(fRig[fname][2].matrixWorld);
              if (_footProbe.y < pyMin) pyMin = _footProbe.y;
            }
          }
        }
      }
      return pyMin;
    };

    const evalFootEnvelopeMinY = (footBone, hullArr) => {
      const e = footBone.matrixWorld.elements;
      const e1 = e[1], e5 = e[5], e9 = e[9], e13 = e[13];
      let fyMin = Infinity;
      for (let i = 0; i < hullArr.length; i += 3) {
        const wy = e1 * hullArr[i] + e5 * hullArr[i + 1] + e9 * hullArr[i + 2] + e13;
        if (wy < fyMin) fyMin = wy;
      }
      return fyMin;
    };

    const desiredWorldThighX = THREE.MathUtils.lerp(-0.24, -0.60, m);
    const evalPalmMinusKnee = (testPitch) => {
      hips.rotation.x = testPitch;
      legL.thigh.rotation.x = desiredWorldThighX - testPitch;
      legR.thigh.rotation.x = desiredWorldThighX - testPitch;
      hips.updateWorldMatrix(true, true);
      orientHandsFlatToStage();
      armL.hand.updateWorldMatrix(true, true);
      armR.hand.updateWorldMatrix(true, true);
      return evalPalmsMinY() - evalKneesMinY();
    };

    // 1) ปรับ pitch สะโพกแบบ 2-step Secant จนฝ่ามือทั้ง 2 ข้างแตะระนาบเดียวกับหัวเข่าทั้ง 2 ข้างเป๊ะ (< 0.2 มม.)
    let p0 = hips.rotation.x;
    let f0 = evalPalmMinusKnee(p0);
    if (Math.abs(f0) > 0.0002) {
      let p1 = clamp(p0 + clamp(f0 / 0.35, -0.30, 0.30), 0.45, 1.56);
      if (Math.abs(p1 - p0) < 1e-4) p1 = clamp(p0 + 0.03, 0.45, 1.56);
      let f1 = evalPalmMinusKnee(p1);
      for (let it = 0; it < 4; it++) {
        if (Math.abs(f1) <= 0.00015 || Math.abs(f1 - f0) < 1e-7) break;
        const pNext = clamp(p1 - f1 * ((p1 - p0) / (f1 - f0)), 0.45, 1.56);
        p0 = p1; f0 = f1;
        p1 = pNext;
        f1 = evalPalmMinusKnee(p1);
      }
    }

    // 2) ปรับมุมน่อง (calf.rotation.x) ทั้งซ้าย-ขวา ให้ส่วนต่ำสุดจริงของรองเท้า/หลังเท้าแตะระนาบเดียวกับหัวเข่าและฝ่ามือเป๊ะ
    const targetGroundPlaneY = evalKneesMinY();
    for (const [leg, hullArr] of [[legL, hullL], [legR, hullR]]) {
      let c0 = (Math.PI * 0.5) - desiredWorldThighX;
      leg.calf.rotation.x = c0;
      leg.calf.updateWorldMatrix(true, true);
      let g0 = evalFootEnvelopeMinY(leg.foot, hullArr) - targetGroundPlaneY;
      if (Math.abs(g0) > 0.0002) {
        let c1 = clamp(c0 - clamp(g0 / Math.max(0.20, curCalfLen), -0.28, 0.28), 1.05, 2.45);
        if (Math.abs(c1 - c0) < 1e-4) c1 = clamp(c0 + 0.03, 1.05, 2.45);
        leg.calf.rotation.x = c1;
        leg.calf.updateWorldMatrix(true, true);
        let g1 = evalFootEnvelopeMinY(leg.foot, hullArr) - targetGroundPlaneY;
        for (let it = 0; it < 3; it++) {
          if (Math.abs(g1) <= 0.00015 || Math.abs(g1 - g0) < 1e-7) break;
          const cNext = clamp(c1 - g1 * ((c1 - c0) / (g1 - g0)), 1.05, 2.45);
          c0 = c1; g0 = g1;
          c1 = cNext;
          leg.calf.rotation.x = c1;
          leg.calf.updateWorldMatrix(true, true);
          g1 = evalFootEnvelopeMinY(leg.foot, hullArr) - targetGroundPlaneY;
        }
      }
    }

    root.updateWorldMatrix(true, true);

    const kMin = evalKneesMinY();
    const pMin = evalPalmsMinY();
    const fMinL = evalFootEnvelopeMinY(legL.foot, hullL);
    const fMinR = evalFootEnvelopeMinY(legR.foot, hullR);
    minGroundY = Math.min(kMin, pMin, fMinL, fMinR);
    for (const calf of [legL.calf, legR.calf]) {
      _footProbe.set(0, -curCalfLen * 0.45, 0).applyMatrix4(calf.matrixWorld);
      const shinLowestY = _footProbe.y - shinSkinR;
      if (shinLowestY < minGroundY) minGroundY = shinLowestY;
    }
  } else {
    for (const footBone of [legL.foot, legR.foot]) {
      _footProbe.set(0, heelLocalY, heelZ).applyMatrix4(footBone.matrixWorld);
      if (_footProbe.y < minGroundY) minGroundY = _footProbe.y;
      _footProbe.set(0, toeLocalY, toeZ).applyMatrix4(footBone.matrixWorld);
      if (_footProbe.y < minGroundY) minGroundY = _footProbe.y;
    }
  }

  if (Number.isFinite(minGroundY) && Math.abs(minGroundY) > 1e-6 && Math.abs(minGroundY) < 0.95) {
    hips.position.y -= minGroundY;
    root.updateWorldMatrix(true, true);
  }

  // ประมวลผล 2-Bone Analytic IK ตอนถอดหน้ากาก
  if (unmaskIKWeight > 0.0005) {
    _ikTargetHeadL.set(-unmaskGrabX, unmaskGrabY, unmaskGrabZ);
    _ikPoleS.set(-0.26, 0.04, 0.36);
    _ikFingerDir.set(0.20, unmaskFingerY, unmaskFingerZ).normalize();
    _ikPalmDir.set(0.90, -0.26, -0.28).normalize();
    solveTwoBoneArmGrabIK(
      armL, leftGrabSocket, -1, headAnchor,
      _ikTargetHeadL, _ikPoleS, _ikFingerDir, _ikPalmDir, unmaskIKWeight
    );

    _ikTargetHeadR.set(unmaskGrabX, unmaskGrabY, unmaskGrabZ);
    _ikPoleS.set(0.26, 0.04, 0.36);
    _ikFingerDir.set(-0.20, unmaskFingerY, unmaskFingerZ).normalize();
    _ikPalmDir.set(-0.90, -0.26, -0.28).normalize();
    solveTwoBoneArmGrabIK(
      armR, rightGrabSocket, 1, headAnchor,
      _ikTargetHeadR, _ikPoleS, _ikFingerDir, _ikPalmDir, unmaskIKWeight
    );
  }

  headAnchor.getWorldPosition(faceUniforms.uHeadCenterW.value);
  headAnchor.getWorldQuaternion(_headWorldQuat);
  faceUniforms.uHeadForwardW.value.set(0, 0, 1).applyQuaternion(_headWorldQuat);

  // ซ่อนหน้ากากไม้ในท่า pose_sit และ pose_puppy เพื่อไม่ให้ทิ่มต้นขาหรือทะลุพื้น
  if (woodenMaskGroup) {
    if ((state.currentAnim === 'pose_sit' || state.currentAnim === 'pose_puppy') && !state.isTransforming) {
      woodenMaskGroup.visible = false;
    } else if (!state.isTransforming) {
      woodenMaskGroup.visible = (state.form === 'normal');
    }
  }

  if (woodenMaskGroup.visible) {
    handMaskSocket.getWorldPosition(_handPos);
    handMaskSocket.getWorldQuaternion(_handQuat);
    chestHoldSocket.getWorldPosition(_midPos);
    chestHoldSocket.getWorldQuaternion(_midQuat);
    faceMaskSocket.getWorldPosition(_facePos);
    faceMaskSocket.getWorldQuaternion(_faceQuat);

    root.worldToLocal(_handPos);
    root.worldToLocal(_midPos);
    root.worldToLocal(_facePos);

    const b = state.maskBlendToFace;
    if (b <= 0.001) {
      woodenMaskGroup.position.copy(_handPos);
      woodenMaskGroup.quaternion.copy(_handQuat);
    } else if (b < 0.55) {
      const k = smoothstep01(b / 0.55);
      woodenMaskGroup.position.lerpVectors(_handPos, _midPos, k);
      woodenMaskGroup.quaternion.slerpQuaternions(_handQuat, _midQuat, k);
    } else if (b < 0.999) {
      const k = smoothstep01((b - 0.55) / 0.45);
      woodenMaskGroup.position.lerpVectors(_midPos, _facePos, k);
      woodenMaskGroup.quaternion.slerpQuaternions(_midQuat, _faceQuat, k);
    } else {
      woodenMaskGroup.position.copy(_facePos);
      woodenMaskGroup.quaternion.copy(_faceQuat);
    }
  }

  if (state.shellVisible) {
    leftGrabSocket.getWorldPosition(_leftGrabLocal);
    rightGrabSocket.getWorldPosition(_rightGrabLocal);
    headAnchor.worldToLocal(_leftGrabLocal);
    headAnchor.worldToLocal(_rightGrabLocal);

    cranialShell.updateDeformation(
      _leftGrabLocal,
      _rightGrabLocal,
      state.shellPeelBackToFront,
      state.shellSnapToFront,
      state.shellRubberInfuse
    );
  }

  // Secondary Physics: Spring-Damper for Ponytail, Side Locks, and Breasts
  const springUpdate = (st, target, accel, k, d, limitMin, limitMax) => {
    const force = -k * (st.x - target) - d * st.v + accel;
    st.v += force * dtSafe;
    st.x += st.v * dtSafe;
    if (st.x < limitMin) { st.x = limitMin; st.v *= -0.5; }
    if (st.x > limitMax) { st.x = limitMax; st.v *= -0.5; }
    return st.x;
  };

  const hvX = _physState.headVel.x;
  const hvZ = _physState.headVel.z;
  const cvY = _physState.chestVel.y;
  const cvZ = _physState.chestVel.z;

  if (ponytailBones && ponytailBones.length >= 4) {
    for (let i = 0; i < 3; i++) {
      const p = _physState.pony[i];
      const accelX = hvX * (0.8 + i * 0.4);
      const accelZ = hvZ * (0.8 + i * 0.4);
      const stX = { x: p.rx, v: p.vx };
      const stZ = { x: p.rz, v: p.vz };
      const rx = springUpdate(stX, 0, accelZ, 120, 8, -0.4, 0.4);
      const rz = springUpdate(stZ, 0, -accelX, 120, 8, -0.4, 0.4);
      p.rx = rx; p.vx = stX.v;
      p.rz = rz; p.vz = stZ.v;
      ponytailBones[i + 1].rotation.x = rx;
      ponytailBones[i + 1].rotation.z = rz;
    }
  }

  if (maskSideHairL && maskSideHairR) {
    // ผมทัดข้างขมับแนบผิวกะโหลก คงมุม 0 ให้กลืนกับโดมผม 100% ไม่แยกขอบระหว่างหมุนศีรษะ
    maskSideHairL.rotation.set(0, 0, 0);
    maskSideHairR.rotation.set(0, 0, 0);
  }

  if (breastL && breastR) {
    const bl = _physState.breastL;
    const br = _physState.breastR;
    const accelY = -cvY * 1.2 - breath * 0.03;
    const accelZ = -cvZ * 1.2;
    const stYL = { x: bl.dy, v: bl.vy };
    const stZL = { x: bl.dz, v: bl.vz };
    const dyL = springUpdate(stYL, 0, accelY, 320, 18, -0.005, 0.005);
    const dzL = springUpdate(stZL, 0, accelZ, 320, 18, -0.003, 0.005);
    bl.dy = dyL; bl.vy = stYL.v; bl.dz = dzL; bl.vz = stZL.v;
    breastL.position.y = 0.08 + dyL; breastL.position.z = 0.12 + dzL;

    const stYR = { x: br.dy, v: br.vy };
    const stZR = { x: br.dz, v: br.vz };
    const dyR = springUpdate(stYR, 0, accelY, 320, 18, -0.005, 0.005);
    const dzR = springUpdate(stZR, 0, accelZ, 320, 18, -0.003, 0.005);
    br.dy = dyR; br.vy = stYR.v; br.dz = dzR; br.vz = stZR.v;
    breastR.position.y = 0.08 + dyR; breastR.position.z = 0.12 + dzR;
  }
}
