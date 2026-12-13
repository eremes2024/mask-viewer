import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import {
  LIPSTICK_PRESETS,
  CHARACTERS,
  charStates,
  state,
  clamp,
  smoothstep01,
  REST_LEG_Z,
  HEAD_SCALE_NORM,
  hitTargets,
  tagHitZone,
  mannequin,
  setMannequin,
  getMannequin,
  createDefaultOutfitPieces,
  KEY_LIGHT_POS,
  KEY_LIGHT_DIR_NORM
} from "./src/config.js";

import {
  skinMicroTex,
  faceAnatomyTex,
  facialAcneTex,
  getDetailedIrisTexture,
  createSlickedDarkGrayStreakHairTexture,
  createRichDarkBrownHairTexture,
  registerProceduralTexture,
  updateAllTexturesAnisotropy
} from "./src/textures.js";

import {
  createBodyRigHierarchy,
  getOrBuildSeamlessBodyData,
  createSeamlessBodyMaterial,
  createSheerStockingOverlayMaterial,
  createFootStockingMaterial,
  createBodyMatchedFootMaterial,
  createMorphingNippleMaterial,
  createPubicHairShellMaterial,
  createPastiesMaterial,
  createSheerPantiesMaterial
} from "./src/body-sdf.js";

import {
  buildAntiqueWoodenMask,
  enhanceFaceMaterialWithPeelAndSSS,
  createSculptedHeadGeometry,
  createSculptedEarGeometry,
  buildCranialMaskShell,
  createWingedEyelinerOnLid,
  createThickNerdFrameGeometry,
  createThickMyopiaLensGroup,
  buildEveningMasqueradeMask,
  createNormalPonytailCapGeometry,
  createNormalSweptFrontLocksGeometries,
  createHighPonytailGeometry,
  createMaskFullCoverageCapGeometry,
  createMaskLayeredBangsGeometries,
  createSculptedBunGeometry,
  createMaskChignonCoilGeometries,
  createMaskCurvedSideLockGeometry,
  buildExpressiveMaskGrinGroup,
  HEAD_MORPH_INDEX,
  HEAD_LANDMARKS,
  create3DEyelashStripMesh,
  createEyelashMaterial,
  createMorphingEyebrowGroup
} from "./src/head-hair.js";
import { evalHeadAnchorOffsetY, NORMAL_EYE_X_SHIFT, NORMAL_EYE_Z_RECESS, NORMAL_EYE_ORBIT_YAW, HEAD_ANCHOR_Z_COMP_NORM, evalEyeballSurfaceZ } from "./src/head-sculpt.js";
import { createNormalEyelidMarginWallMesh, createNormalNaturalLashMesh, createNormalLowerLashMesh } from "./src/head-geo.js";

import {
  buildHandFingersAndNails,
  buildWeddingRingMesh,
  buildAnatomicalFootAndToes,
  buildCasualSneaker,
  buildGoldHighHeelPump
} from "./src/limbs-shoes.js";

import {
  HELD_POSES,
  setupAnimationBridge,
  setMagicLight,
  startMaskTransformation,
  updateTransformation,
  applyBodyAndAppearance,
  applyExpression,
  applySkeletonPoseAndMaskProp,
  clearSwirlEffects
} from "./src/animation.js";

// ======================================================
// 1. จัดเตรียมฉาก Three.js, กล้อง, Studio PMREM Environment และแสงไฟ
// ======================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.03, 100);
camera.updateProjectionMatrix();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

// สร้าง Procedural Cinematic Studio Environment Map (1024x512) ผ่าน THREE.PMREMGenerator เพื่อให้รองเท้าส้นสูงสีทอง ลิปสติก และชุดสะท้อนแสงสมจริง
(function setupProceduralStudioEnvironment() {
  const ew = 1024, eh = 512;
  const envCanvas = document.createElement('canvas');
  envCanvas.width = ew;
  envCanvas.height = eh;
  const ectx = envCanvas.getContext('2d');

  const baseGrad = ectx.createLinearGradient(0, 0, 0, eh);
  baseGrad.addColorStop(0.00, '#fff4df');
  baseGrad.addColorStop(0.24, '#f2dcc7');
  baseGrad.addColorStop(0.52, '#8f7e84');
  baseGrad.addColorStop(0.78, '#483c44');
  baseGrad.addColorStop(1.00, '#262028');
  ectx.fillStyle = baseGrad;
  ectx.fillRect(0, 0, ew, eh);

  // แถบไฟสตูดิโอแนวตั้งและโคมสปอตไลต์โทนทองอุ่น ช่วยสร้างไฮไลต์ซาตินยาวต่อเนื่องบนถุงน่องไนลอนและส้นสูงสีทอง
  const softboxes = [
    { x: ew * 0.60, y: eh * 0.25, r: ew * 0.24, col: 'rgba(255, 246, 230, 0.95)' },
    { x: ew * 0.30, y: eh * 0.32, r: ew * 0.20, col: 'rgba(255, 234, 210, 0.78)' },
    { x: ew * 0.08, y: eh * 0.24, r: ew * 0.16, col: 'rgba(255, 216, 172, 0.80)' },
    { x: ew * 0.92, y: eh * 0.24, r: ew * 0.16, col: 'rgba(255, 216, 172, 0.80)' },
    { x: ew * 0.48, y: eh * 0.14, r: ew * 0.12, col: 'rgba(255, 252, 244, 0.88)' }
  ];
  for (const sb of softboxes) {
    const rg = ectx.createRadialGradient(sb.x, sb.y, 4, sb.x, sb.y, sb.r);
    rg.addColorStop(0, sb.col);
    rg.addColorStop(0.55, sb.col.replace('0.95', '0.45').replace('0.78', '0.36').replace('0.80', '0.38').replace('0.88', '0.42'));
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ectx.fillStyle = rg;
    ectx.fillRect(0, 0, ew, eh);
  }

  // แถบสะท้อนแสงแนวตั้ง (Studio Specular Strip Cards) สำหรับไฮไลต์โลหะสีทองและไนลอนซาติน
  ectx.fillStyle = 'rgba(255, 250, 240, 0.65)';
  ectx.fillRect(ew * 0.54, eh * 0.06, ew * 0.038, eh * 0.56);
  ectx.fillStyle = 'rgba(255, 236, 210, 0.48)';
  ectx.fillRect(ew * 0.36, eh * 0.10, ew * 0.028, eh * 0.50);
  ectx.fillStyle = 'rgba(255, 244, 224, 0.38)';
  ectx.fillRect(ew * 0.72, eh * 0.12, ew * 0.022, eh * 0.44);

  const equirectTex = new THREE.CanvasTexture(envCanvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.74;
  equirectTex.dispose();
  pmrem.dispose();
})();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.22;
controls.maxDistance = 7.2;
controls.maxPolarAngle = Math.PI * 0.72;

// จัดระยะกล้องเริ่มต้นให้เห็นตัวละครเต็มตัว (155 ซม. -> ~173.6 ซม.) ตั้งแต่ปลายรองเท้าบนพื้น (y = 0) ถึงศีรษะได้สบายไม่ตกเฟรมทั้งจอมือถือและคอม
function getInitialCameraFraming() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.75) {
    return { pos: new THREE.Vector3(0, 0.92, 5.38), target: new THREE.Vector3(0, 0.83, 0), dist: 5.38 };
  }
  if (aspect < 1.1) {
    return { pos: new THREE.Vector3(0, 0.96, 4.82), target: new THREE.Vector3(0, 0.86, 0), dist: 4.82 };
  }
  return { pos: new THREE.Vector3(0, 0.99, 4.46), target: new THREE.Vector3(0, 0.88, 0), dist: 4.46 };
}

function setInitialCameraFraming() {
  const f = getInitialCameraFraming();
  camera.position.copy(f.pos);
  controls.target.copy(f.target);
  controls.update();
}
setInitialCameraFraming();

// ระบบ Camera Inspection Presets (7 องศา × 12 จุดซูม อ้างอิง World Position จริงของกระดูก Skeleton)
const CAM_ANGLES = {
  front:     { az: 0,   elev: 4 },
  angle:     { az: 38,  elev: 6 },
  side:      { az: 90,  elev: 3 },
  backAngle: { az: 135, elev: 6 },
  back:      { az: 180, elev: 4 },
  top:       { az: 18,  elev: 52 },
  low:       { az: 18,  elev: -24 }
};

const camPresetState = {
  angleKey: 'front',
  focusKey: 'full',
  drawerOpen: false,
  cleanMode: false
};

const camPresetAnim = {
  active: false,
  targetPos: new THREE.Vector3(),
  targetLook: new THREE.Vector3()
};

// ยกเลิกการเคลื่อนกล้องอัตโนมัติทันทีเมื่อผู้ใช้หมุน/ซูมด้วยมือเอง
controls.addEventListener('start', () => {
  camPresetAnim.active = false;
  if (typeof stopInspectTurntable === 'function') stopInspectTurntable();
});

const _camBoneA = new THREE.Vector3();
const _camBoneB = new THREE.Vector3();

function computeCameraPresetPose(focusKey, angleKey) {
  const curM = getMannequin();
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const narrowScale = aspect < 0.75 ? 1.12 : 1.0;
  const angDef = CAM_ANGLES[angleKey] || CAM_ANGLES.front;
  let azDeg = angDef.az;
  const elevDeg = angDef.elev;

  const initFrame = getInitialCameraFraming();
  const target = initFrame.target.clone();
  let dist = initFrame.dist;

  if (curM && curM.rig && curM.rig.joints) {
    if (curM.root) curM.root.updateMatrixWorld(true);
    const j = curM.rig.joints;
    const getW = (bone, out) => bone ? bone.getWorldPosition(out) : out.set(0, 0.86, 0);

    switch (focusKey) {
      case 'full': {
        getW(j.hips, _camBoneA);
        target.set(0, clamp(_camBoneA.y + 0.03, 0.45, 0.92), 0);
        dist = initFrame.dist;
        break;
      }
      case 'face': {
        getW(j.head, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y + 0.02, _camBoneA.z + 0.02);
        dist = 0.52 * narrowScale;
        break;
      }
      case 'neck': {
        getW(j.neck, _camBoneA);
        getW(j.head, _camBoneB);
        target.lerpVectors(_camBoneA, _camBoneB, 0.5);
        target.y -= 0.01;
        dist = 0.48 * narrowScale;
        break;
      }
      case 'head': {
        getW(j.head, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y + 0.05, _camBoneA.z - 0.02);
        dist = 0.78 * narrowScale;
        break;
      }
      case 'upper': {
        getW(j.chest, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y + 0.04, _camBoneA.z);
        dist = 0.92 * narrowScale;
        break;
      }
      case 'wrist': {
        getW(j.armR?.hand, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y + 0.01, _camBoneA.z);
        if (angleKey === 'front') azDeg = 22;
        dist = 0.42 * narrowScale;
        break;
      }
      case 'lower': {
        getW(j.hips, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y + 0.04, _camBoneA.z);
        dist = 1.05 * narrowScale;
        break;
      }
      case 'intimate': {
        getW(j.hips, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y - 0.08, _camBoneA.z + 0.04);
        dist = 0.46 * narrowScale;
        break;
      }
      case 'glutes': {
        getW(j.hips, _camBoneA);
        target.set(_camBoneA.x, _camBoneA.y - 0.05, _camBoneA.z - 0.06);
        dist = 0.62 * narrowScale;
        break;
      }
      case 'thigh': {
        getW(j.hips, _camBoneA);
        getW(j.legR?.calf, _camBoneB);
        target.lerpVectors(_camBoneA, _camBoneB, 0.5);
        target.x = 0;
        dist = 0.78 * narrowScale;
        break;
      }
      case 'legs': {
        getW(j.legR?.calf, _camBoneA);
        getW(j.legR?.foot, _camBoneB);
        target.lerpVectors(_camBoneA, _camBoneB, 0.5);
        target.x = 0;
        dist = 0.98 * narrowScale;
        break;
      }
      case 'feet': {
        getW(j.legL?.foot, _camBoneA);
        getW(j.legR?.foot, _camBoneB);
        target.lerpVectors(_camBoneA, _camBoneB, 0.5);
        target.y -= 0.02;
        target.z += 0.04;
        dist = 0.58 * narrowScale;
        break;
      }
      default:
        break;
    }
  }

  const azRad = THREE.MathUtils.degToRad(azDeg);
  const elevRad = THREE.MathUtils.degToRad(elevDeg);
  const cosE = Math.cos(elevRad);
  const pos = new THREE.Vector3(
    target.x + dist * cosE * Math.sin(azRad),
    Math.max(0.04, target.y + dist * Math.sin(elevRad)),
    target.z + dist * cosE * Math.cos(azRad)
  );
  return { pos, target };
}

function updateCameraPresetUI() {
  if (ui.camAngleBtns) {
    ui.camAngleBtns.forEach((b) => b.classList.toggle('active', b.dataset.angle === camPresetState.angleKey));
  }
  if (ui.camFocusBtns) {
    ui.camFocusBtns.forEach((b) => b.classList.toggle('active', b.dataset.focus === camPresetState.focusKey));
  }
}

function applyCameraPreset(focusKey = camPresetState.focusKey, angleKey = camPresetState.angleKey) {
  camPresetState.focusKey = focusKey;
  camPresetState.angleKey = angleKey;
  const { pos, target } = computeCameraPresetPose(focusKey, angleKey);
  camPresetAnim.targetPos.copy(pos);
  camPresetAnim.targetLook.copy(target);
  camPresetAnim.active = true;
  updateCameraPresetUI();
}

function resetCameraPreset() {
  camPresetState.focusKey = 'full';
  camPresetState.angleKey = 'front';
  const f = getInitialCameraFraming();
  camPresetAnim.targetPos.copy(f.pos);
  camPresetAnim.targetLook.copy(f.target);
  camPresetAnim.active = true;
  updateCameraPresetUI();
}

function updateCameraPresetAnim(dt) {
  if (!camPresetAnim.active) return;
  const kCam = 1 - Math.exp(-10.5 * dt);
  camera.position.lerp(camPresetAnim.targetPos, kCam);
  controls.target.lerp(camPresetAnim.targetLook, kCam);
  if (
    camera.position.distanceTo(camPresetAnim.targetPos) < 0.0015 &&
    controls.target.distanceTo(camPresetAnim.targetLook) < 0.0015
  ) {
    camera.position.copy(camPresetAnim.targetPos);
    controls.target.copy(camPresetAnim.targetLook);
    camPresetAnim.active = false;
  }
}

scene.add(new THREE.AmbientLight(0xfff1e4, 0.34));

const keyLight = new THREE.DirectionalLight(0xfff1de, 1.44);
keyLight.position.copy(KEY_LIGHT_POS);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(4096, 4096);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 10.0;
keyLight.shadow.camera.left = -1.25;
keyLight.shadow.camera.right = 1.25;
keyLight.shadow.camera.top = 2.45;
keyLight.shadow.camera.bottom = -0.25;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.0055;
keyLight.shadow.radius = 2.2;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xffe6d0, 0.54);
fillLight.position.set(-2.5, 2.1, 2.2);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffd7a8, 0.82);
rimLight.position.set(-1.1, 3.0, -3.0);
scene.add(rimLight);

const sideKickerLight = new THREE.DirectionalLight(0xffe2be, 0.46);
sideKickerLight.position.set(2.8, 1.5, -1.6);
scene.add(sideKickerLight);

const magicLight = new THREE.PointLight(0x66ff33, 0, 5.8);
magicLight.position.set(0, 1.12, 0.85);
scene.add(magicLight);

// แท่นเวทีกลมสไตล์ Cinematic Game Stage (1024x1024 ป้องกัน Banding)
const stageTopCanvas = document.createElement('canvas');
stageTopCanvas.width = 1024;
stageTopCanvas.height = 1024;
const stCtx = stageTopCanvas.getContext('2d');
const stGrad = stCtx.createRadialGradient(512, 512, 28, 512, 512, 512);
stGrad.addColorStop(0.00, '#c59d70');
stGrad.addColorStop(0.24, '#ad885e');
stGrad.addColorStop(0.50, '#866444');
stGrad.addColorStop(0.76, '#4f3b2d');
stGrad.addColorStop(0.92, '#282124');
stGrad.addColorStop(1.00, '#1a1619');
stCtx.fillStyle = stGrad;
stCtx.fillRect(0, 0, 1024, 1024);
const stageTopTex = registerProceduralTexture(new THREE.CanvasTexture(stageTopCanvas));
stageTopTex.colorSpace = THREE.SRGBColorSpace;

const stageSideMat = new THREE.MeshStandardMaterial({ color: 0x262024, roughness: 0.48, metalness: 0.24 });
const stageTopMat = new THREE.MeshStandardMaterial({ map: stageTopTex, roughness: 0.44, metalness: 0.08 });
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.52, 1.64, 0.064, 72),
  [stageSideMat, stageTopMat, stageSideMat]
);
floor.position.y = -0.032;
floor.receiveShadow = true;
scene.add(floor);

// เงาสัมผัสพื้นนุ่มนวล (Soft Ground Contact AO Mesh, y = 0.0012)
const contactShadowCanvas = document.createElement('canvas');
contactShadowCanvas.width = 256;
contactShadowCanvas.height = 256;
const csCtx = contactShadowCanvas.getContext('2d');
const csGrad = csCtx.createRadialGradient(128, 128, 10, 128, 128, 128);
csGrad.addColorStop(0.00, 'rgba(8, 6, 8, 0.70)');
csGrad.addColorStop(0.32, 'rgba(12, 9, 10, 0.46)');
csGrad.addColorStop(0.68, 'rgba(16, 12, 14, 0.16)');
csGrad.addColorStop(1.00, 'rgba(20, 16, 18, 0.00)');
csCtx.fillStyle = csGrad;
csCtx.fillRect(0, 0, 256, 256);

const contactShadowTex = registerProceduralTexture(new THREE.CanvasTexture(contactShadowCanvas));
const contactShadowMat = new THREE.MeshBasicMaterial({
  map: contactShadowTex,
  transparent: true,
  opacity: 0.76,
  depthWrite: false
});
const contactShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), contactShadowMat);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = 0.0012;
contactShadowMesh.renderOrder = 1;
scene.add(contactShadowMesh);

// ระบบสลับโหมดคุณภาพภาพ Ultra / Standard แบบเรียลไทม์
const currentQuality = 'ultra';

function applyFixedRenderQuality() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
  keyLight.shadow.mapSize.set(2048, 2048);
  const maxAniso = renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 16;
  updateAllTexturesAnisotropy(maxAniso);
  if (stageTopTex) stageTopTex.anisotropy = maxAniso;
  if (keyLight.shadow.map) {
    keyLight.shadow.map.dispose();
    keyLight.shadow.map = null;
  }
  keyLight.shadow.needsUpdate = true;
}

// ======================================================
// 2. ฟังก์ชันประกอบตัวละคร 3D (Assembly of SkinnedMesh, Head, Limbs, Outfits)
// ======================================================
function buildCharacter(charId) {
  if (mannequin && mannequin.root) {
    scene.remove(mannequin.root);
  }
  hitTargets.length = 0;

  const def = CHARACTERS[charId];
  const root = new THREE.Group();
  scene.add(root);

  const skinColorNormal = new THREE.Color(def.skinHex);
  const maskColorGreen = new THREE.Color(0x55cf28);
  const irisColorNormal = new THREE.Color(0x7a4a2a);
  const irisColorMask = new THREE.Color(0xd41428);     // ดวงตาสีแดงทับทิมสดใสคมชัด
  const irisEmissiveNormal = new THREE.Color(0x160a05);
  const irisEmissiveMask = new THREE.Color(0x580612);  // เรืองแสงเส้นใยม่านตาแดงเข้มละมุนไม่กลบสีม่านตา
  const lipColorNormal = new THREE.Color(0xc8827d);
  const nailColorNormal = new THREE.Color(0xf2cbbd);
  const nailColorMask = new THREE.Color(0x0a0a0e);

  // 1. สร้างกระดูก Skeleton + โมเดลร่างกายเนื้อเดียวกันไร้รอยต่อทั้งตัว + ชั้นถุงน่องโปร่งแสง/หัวนม/ขนลับแบบแยกเลเยอร์ไม่เกิด Z-fighting
  const rig = createBodyRigHierarchy(0);
  root.add(rig.joints.hips);

  const bodyData = getOrBuildSeamlessBodyData(def);
  const { geom: bodyGeo, normAnkleY, maskAnkleY } = bodyData;
  const { mat: bodyMat, uniforms: bodyUniforms } = createSeamlessBodyMaterial(def, bodyData);

  const bodySkinnedMesh = new THREE.SkinnedMesh(bodyGeo, bodyMat);
  bodySkinnedMesh.frustumCulled = false;
  bodySkinnedMesh.renderOrder = 1;
  const skeleton = new THREE.Skeleton(rig.bones);
  bodySkinnedMesh.bind(skeleton);
  bodySkinnedMesh.morphTargetInfluences[0] = 0;
  tagHitZone(bodySkinnedMesh, 'touch_body');
  root.add(bodySkinnedMesh);

  // เลเยอร์ถุงน่องเต็มตัวถึงเอวแยกชั้นเหนือผิวจริง (+0.65..1.15 มม., renderOrder = 2) ปิด castShadow เพื่อไม่ให้ทอดเงาเส้นแตกใส่ผิวกายด้านใน
  const stockingOverlayMat = createSheerStockingOverlayMaterial(
    def, bodyUniforms.uSuitMorph, bodyUniforms.uSuitOn, normAnkleY, bodyUniforms.uLatexPantiesOn
  );
  const stockingOverlayMesh = new THREE.SkinnedMesh(bodyData.stockingOverlayGeo, stockingOverlayMat);
  stockingOverlayMesh.frustumCulled = false;
  stockingOverlayMesh.castShadow = false;
  stockingOverlayMesh.receiveShadow = false;
  stockingOverlayMesh.renderOrder = 2;
  stockingOverlayMesh.bind(skeleton);
  stockingOverlayMesh.morphTargetInfluences[0] = 0;
  root.add(stockingOverlayMesh);

  // เรขาคณิตหัวนม 3 มิติแนบสนิทกับทรงหน้าอก (แสดงเมื่อถอดชุด หรือขึ้นรูปรัดแนบใต้ชุด Full Catsuit / เกาะอกลาเท็กซ์ และปิดซ่อนสนิทเมื่อใส่ชุดปกติ)
  const nippleMat = createMorphingNippleMaterial(
    def, bodyUniforms.uSuitMorph, bodyUniforms.uCatsuitOn, bodyUniforms.uLatexTopOn
  );
  const nippleSkinnedMesh = new THREE.SkinnedMesh(bodyData.nippleGeo, nippleMat);
  nippleSkinnedMesh.frustumCulled = false;
  nippleSkinnedMesh.castShadow = false;
  nippleSkinnedMesh.receiveShadow = true;
  nippleSkinnedMesh.renderOrder = 2;
  nippleSkinnedMesh.visible = false;
  nippleSkinnedMesh.bind(skeleton);
  nippleSkinnedMesh.morphTargetInfluences[0] = 0;
  root.add(nippleSkinnedMesh);

  // เลเยอร์เส้นขนลับ 3D Curly Shell น้ำหนักเบาเฉพาะร่างปกติ (แสดงเฉพาะเมื่อถอดชุด และค่อยๆ จางหายเมื่อแปลงร่างเป็นหน้ากาก)
  const pubicHairShellMat = createPubicHairShellMaterial(bodyUniforms.uSuitMorph);
  const pubicHairShellMesh = new THREE.SkinnedMesh(bodyData.pubicHairShellGeo, pubicHairShellMat);
  pubicHairShellMesh.frustumCulled = false;
  pubicHairShellMesh.castShadow = false;
  pubicHairShellMesh.receiveShadow = false;
  pubicHairShellMesh.renderOrder = 3;
  pubicHairShellMesh.visible = false;
  pubicHairShellMesh.bind(skeleton);
  pubicHairShellMesh.morphTargetInfluences[0] = 0;
  root.add(pubicHairShellMesh);

  // แผ่นแปะจุก 3 มิติแนบผิวหน้าอกทั้ง 2 ร่าง (renderOrder = 2, ปรับผิวตามชั้นนอก bare/latexTop/suit/catsuit และปิดซ่อนหัวนม 3 มิติอัตโนมัติ)
  const pastiesMat = createPastiesMaterial(bodyUniforms.uSuitMorph, bodyUniforms);
  const pastiesSkinnedMesh = new THREE.SkinnedMesh(bodyData.pastiesGeo, pastiesMat);
  pastiesSkinnedMesh.frustumCulled = false;
  pastiesSkinnedMesh.castShadow = false;
  pastiesSkinnedMesh.receiveShadow = true;
  pastiesSkinnedMesh.renderOrder = 2;
  pastiesSkinnedMesh.visible = false;
  pastiesSkinnedMesh.bind(skeleton);
  pastiesSkinnedMesh.morphTargetInfluences[0] = 0;
  root.add(pastiesSkinnedMesh);

  // กางเกงในลูกไม้ตาข่ายโปร่งใสแบบ Skinned Layered Overlay (renderOrder = 4 อยู่เหนือขนลับ 3 และถุงน่อง 2, แพลมเฉพาะขอบนอกชุดวันพีซ)
  const pantiesMat = createSheerPantiesMaterial(bodyUniforms.uSuitMorph, bodyUniforms.uSuitOn);
  const pantiesOverlayMesh = new THREE.SkinnedMesh(bodyData.pantiesOverlayGeo, pantiesMat);
  pantiesOverlayMesh.frustumCulled = false;
  pantiesOverlayMesh.castShadow = false;
  pantiesOverlayMesh.receiveShadow = false;
  pantiesOverlayMesh.renderOrder = 4;
  pantiesOverlayMesh.visible = false;
  pantiesOverlayMesh.bind(skeleton);
  pantiesOverlayMesh.morphTargetInfluences[0] = 0;
  root.add(pantiesOverlayMesh);

  // 1B. มือและนิ้วทั้ง 5 ซ้าย-ขวา เชื่อมต่อผิวและแสง SSS / Full Catsuit กลมกลืนเป็นเนื้อเดียวกับข้อมือและข้อเท้า 100%
  const limbSkinMat = createBodyMatchedFootMaterial(def, bodyUniforms.uSuitMorph, bodyUniforms.uCatsuitOn);

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: nailColorNormal.clone(),
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.18,
    side: THREE.DoubleSide
  });

  const leftHandDetail = buildHandFingersAndNails(-1, limbSkinMat, nailMat, bodyData.normWristProfile, bodyData.maskWristProfile);
  const rightHandDetail = buildHandFingersAndNails(1, limbSkinMat, nailMat, bodyData.normWristProfile, bodyData.maskWristProfile);
  rig.joints.armL.hand.add(leftHandDetail.handGroup);
  rig.joints.armR.hand.add(rightHandDetail.handGroup);
  const allNails = [...leftHandDetail.nails, ...rightHandDetail.nails];

  // แหวนแต่งงานสีเงินประดับเพชรเม็ดพอดีที่โคนนิ้วนางซ้าย (ผูกกระดูก MCP เพื่อเคลื่อนตามการงอนิ้วและทุกท่าโพส)
  const weddingRingGroup = buildWeddingRingMesh();
  weddingRingGroup.position.set(0, -0.0115, 0);
  if (leftHandDetail.fingerRig?.ring?.[0]) {
    leftHandDetail.fingerRig.ring[0].add(weddingRingGroup);
  }

  // 1B-2. เท้ามนุษย์สมส่วน (โหมดเท้าเปล่า 5 นิ้ว + เล็บเท้าสั้นธรรมชาติ และโหมดสวมส้นสูง) + ถุงน่องเต็มตัวหุ้มเท้าไร้ Clipping
  const toeNailMat = new THREE.MeshPhysicalMaterial({
    color: nailColorNormal.clone(),
    roughness: 0.44,
    metalness: 0.0,
    clearcoat: 0.18,
    side: THREE.DoubleSide
  });
  const footStockingMat = createFootStockingMaterial(def, bodyUniforms.uSuitMorph);
  // ถุงน่องเท้าในรองเท้าส้นสูง: ปิด polygonOffset ไม่ให้ดึงชั้นถุงน่องทะลุผนังรองเท้ามาทับด้านหน้าตามมุมกล้อง
  const shoeFootStockingMat = createFootStockingMaterial(def, bodyUniforms.uSuitMorph, false);
  const leftFootDetail = buildAnatomicalFootAndToes(-1, maskAnkleY, limbSkinMat, toeNailMat, footStockingMat, bodyData.normAnkleProfile, bodyData.maskAnkleProfile, shoeFootStockingMat);
  const rightFootDetail = buildAnatomicalFootAndToes(1, maskAnkleY, limbSkinMat, toeNailMat, footStockingMat, bodyData.normAnkleProfile, bodyData.maskAnkleProfile, shoeFootStockingMat);
  leftFootDetail.footArchPivot.rotation.z = 0.0;
  rightFootDetail.footArchPivot.rotation.z = 0.0;
  rig.joints.legL.foot.add(leftFootDetail.footArchPivot);
  rig.joints.legR.foot.add(rightFootDetail.footArchPivot);
  const allFootStockingMeshes = [
    ...leftFootDetail.toeStockingMeshes,
    ...rightFootDetail.toeStockingMeshes
  ];
  const allToeNails = [
    ...leftFootDetail.toeNailMeshes,
    ...rightFootDetail.toeNailMeshes
  ];

  // 1C. รองเท้า 2 ร่าง:
  // - ร่างปกติ (155 ซม.): รองเท้าผ้าใบลำลอง (Casual Sneakers)
  // - ร่างหน้ากาก (165 ซม.): รองเท้าส้นสูงสีทองเงาหัวโค้งมน (Smooth Rounded-Toe Gold High-Heel Pumps)
  const sneakerUpperMat = new THREE.MeshPhysicalMaterial({
    color: 0x262d3b,
    roughness: 0.62,
    metalness: 0.02,
    sheen: 0.20,
    sheenRoughness: 0.75,
    sheenColor: new THREE.Color(0x4a5568)
  });
  const sneakerMidsoleMat = new THREE.MeshStandardMaterial({
    color: 0xf3f5f8,
    roughness: 0.54,
    metalness: 0.02
  });
  const sneakerOutsoleMat = new THREE.MeshStandardMaterial({
    color: 0x20242c,
    roughness: 0.86,
    metalness: 0.03
  });
  const sneakerAccentWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfafbfd,
    roughness: 0.46,
    metalness: 0.02
  });

  const leftSneakerGroup = buildCasualSneaker(
    -1, normAnkleY, sneakerUpperMat, sneakerMidsoleMat, sneakerOutsoleMat, sneakerAccentWhiteMat
  );
  leftSneakerGroup.rotation.z = 0.0;
  const rightSneakerGroup = buildCasualSneaker(
    1, normAnkleY, sneakerUpperMat, sneakerMidsoleMat, sneakerOutsoleMat, sneakerAccentWhiteMat
  );
  rightSneakerGroup.rotation.z = 0.0;
  rig.joints.legL.foot.add(leftSneakerGroup);
  rig.joints.legR.foot.add(rightSneakerGroup);

  const goldPumpUpperMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2cb58,
    roughness: 0.11,
    metalness: 0.88,
    clearcoat: 0.94,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0
  });
  const goldPumpSoleMat = new THREE.MeshStandardMaterial({
    color: 0x6b4e1e,
    roughness: 0.34,
    metalness: 0.48
  });
  const goldPumpLiningMat = new THREE.MeshStandardMaterial({
    color: 0xd4ae52,
    roughness: 0.32,
    metalness: 0.44,
    side: THREE.DoubleSide
  });

  const leftPumpGroup = buildGoldHighHeelPump(
    -1, maskAnkleY, goldPumpUpperMat, goldPumpSoleMat, goldPumpLiningMat
  );
  leftPumpGroup.rotation.z = 0.0;
  leftPumpGroup.visible = false;
  const rightPumpGroup = buildGoldHighHeelPump(
    1, maskAnkleY, goldPumpUpperMat, goldPumpSoleMat, goldPumpLiningMat
  );
  rightPumpGroup.rotation.z = 0.0;
  rightPumpGroup.visible = false;
  rig.joints.legL.foot.add(leftPumpGroup);
  rig.joints.legR.foot.add(rightPumpGroup);

  // 2. ศีรษะและใบหน้ากายวิภาค All-Quad Catmull-Clark Subdivision (7,936 Quads):
  // - ร่างปกติ: ผิวหนัง PBR + SSS + Procedural Anatomical AO / Rosy Blush / Roughness + รอยสิวธรรมชาติ
  // - ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness 1.0, specular 0, envMap 0) จบคมที่แนวกรามไม่ล้นลงลำคอ
  const maskMouthRig = buildExpressiveMaskGrinGroup(state.lipstick);
  const faceUniforms = {
    uFaceMorph: { value: 0.0 },
    uMaskPeelPhi: { value: 1.25 },
    uMouthOpenCut: { value: 0.0 },
    uBlinkL: { value: 0.0 },
    uBlinkR: { value: 0.0 },
    uLipReveal: { value: 1.0 },
    uLipGloss: { value: 0.0 },
    uHideNormalEyes: { value: 0.0 },
    uSocketClayMode: { value: 0.0 },
    uSkinCol: { value: skinColorNormal.clone() },
    uMaskCol: { value: maskColorGreen.clone() },
    uLipCol: { value: maskMouthRig.maskLipstickMat.color },
    uLipSheenCol: { value: maskMouthRig.maskLipstickMat.sheenColor },
    uFacialAcneMap: { value: facialAcneTex },
    uFaceAnatomyMap: { value: faceAnatomyTex },
    uHeadCenterW: { value: new THREE.Vector3(0, 1.41, 0) },
    uHeadForwardW: { value: new THREE.Vector3(0, 0, 1) }
  };
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    roughnessMap: skinMicroTex.roughnessMap,
    bumpMap: skinMicroTex.bumpMap,
    bumpScale: 0.0008,
    metalness: 0.0,
    clearcoat: 0.0,
    reflectivity: 0.50,
    specularIntensity: 1.0,
    // ปรับความสว่าง Environment และ Sheen ให้ตรงกับผิวลำคอ/ร่างกาย 100% (หน้ากากเขียวยังตัด specular/envMap เป็น 0 ใน shader)
    envMapIntensity: 1.0,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });
  enhanceFaceMaterialWithPeelAndSSS(faceMat, faceUniforms, 'face-peel-ultramatte-sculpt-v65');

  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, evalHeadAnchorOffsetY(HEAD_SCALE_NORM), 0.0);
  headAnchor.scale.setScalar(HEAD_SCALE_NORM);
  rig.joints.head.add(headAnchor);

  const headGeo = createSculptedHeadGeometry(0.128, { bodyGeo });
  const headMesh = tagHitZone(new THREE.SkinnedMesh(headGeo, faceMat), 'touch_head');
  for (let mi = 0; mi < headMesh.morphTargetInfluences.length; mi++) {
    headMesh.morphTargetInfluences[mi] = 0;
  }
  headMesh.frustumCulled = false;
  headMesh.bind(skeleton);
  root.add(headMesh);

  // ใบหู 3 มิติ (Helix / Antihelix / Scapha / Concha + AO / Tragus / Earlobe) กะทัดรัดตั้งตรงแนบกะโหลกสมจริง
  const earL = new THREE.Mesh(createSculptedEarGeometry(-1), faceMat);
  earL.position.set(-HEAD_LANDMARKS.earX, HEAD_LANDMARKS.earY, HEAD_LANDMARKS.earZ);
  earL.rotation.set(-0.12, 0.14, 0.02);
  earL.castShadow = true;
  earL.receiveShadow = true;
  earL.frustumCulled = false;
  const earR = new THREE.Mesh(createSculptedEarGeometry(1), faceMat);
  earR.position.set(HEAD_LANDMARKS.earX, HEAD_LANDMARKS.earY, HEAD_LANDMARKS.earZ);
  earR.rotation.set(-0.12, -0.14, -0.02);
  earR.castShadow = true;
  earR.receiveShadow = true;
  earR.frustumCulled = false;
  headAnchor.add(earL, earR);

  // 2B. แว่นตาเด็กเนิร์ดกรอบหนาเลนส์สายตาสั้นหนา (เฉพาะร่างปกติเท่านั้น ซ่อน 100% ในร่างหน้ากาก)
  // กรอบทรงกลมมนอมเหลี่ยมขอบหนา 3.5 มม. สะพานจมูกและแป้นรองแนบสันจมูกจริง ขาแว่นโค้งรับขมับและเกี่ยวบนใบหู 3 มิติพอดี
  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: def.glassesHex,
    roughness: 0.42,
    metalness: 0.08,
    transparent: true,
    opacity: 1
  });
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef9ff,
    roughness: 0.05,
    metalness: 0.0,
    clearcoat: 0.30,
    clearcoatRoughness: 0.05,
    ior: 1.54,
    reflectivity: 0.96,
    transparent: true,
    opacity: 0.13,
    depthWrite: false
  });
  const glassEdgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8f5ff,
    emissive: new THREE.Color(0x1a3d4a),
    emissiveIntensity: 0.34,
    roughness: 0.10,
    metalness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.74,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, HEAD_LANDMARKS.eyeY - 0.0010, HEAD_LANDMARKS.noseBridgeZ + 0.0072);

  const frameGeo = createThickNerdFrameGeometry(0.0222, 0.0176, 0.0024, 48);
  const frameL = new THREE.Mesh(frameGeo, glassFrameMat);
  frameL.position.x = -HEAD_LANDMARKS.eyeX;
  const frameR = new THREE.Mesh(frameGeo, glassFrameMat);
  frameR.position.x = HEAD_LANDMARKS.eyeX;

  const lensL = createThickMyopiaLensGroup(glassLensMat, glassEdgeMat, 0.0218, 0.0172);
  lensL.position.x = -HEAD_LANDMARKS.eyeX;
  const lensR = createThickMyopiaLensGroup(glassLensMat, glassEdgeMat, 0.0218, 0.0172);
  lensR.position.x = HEAD_LANDMARKS.eyeX;

  // สะพานจมูกโค้งเพรียวเชื่อมขอบในกรอบแว่นซ้าย-ขวา
  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0096, 0.0042, -0.0005),
    new THREE.Vector3(0.0, 0.0062, 0.0018),
    new THREE.Vector3(0.0096, 0.0042, -0.0005)
  ]);
  const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 12, 0.0020, 10, false), glassFrameMat);

  // แป้นรองจมูกซ้าย-ขวาพาดแนบสันจมูกจริงพอดี (z_world ตรง HEAD_LANDMARKS.noseBridgeZ)
  const padGeo = new THREE.SphereGeometry(0.0028, 10, 8);
  const nosePadL = new THREE.Mesh(padGeo, glassFrameMat);
  nosePadL.scale.set(0.60, 1.45, 0.85);
  nosePadL.position.set(-0.0066, -0.0015, -0.0070);
  nosePadL.rotation.z = 0.26;
  const nosePadR = nosePadL.clone();
  nosePadR.position.x = 0.0066;
  nosePadR.rotation.z = -0.26;

  // หมุดข้อพับมุมบนกรอบแว่น (Classic Nerd Frame Detail)
  const hingePinGeo = new THREE.BoxGeometry(0.0042, 0.0020, 0.0018);
  const hingePinL = new THREE.Mesh(hingePinGeo, glassEdgeMat);
  hingePinL.position.set(-0.0522, 0.0064, 0.0028);
  const hingePinR = hingePinL.clone();
  hingePinR.position.x = 0.0522;

  // ขาแว่นโค้งรับขมับพ้นแก้มและวางพาดบนร่องเหนือโคนใบหูพอดี (ลดปลายขาลง ~3 มม.)
  function buildTempleMesh(side) {
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.0522, 0.0056, -0.0012),
      new THREE.Vector3(side * 0.0715, 0.0062, -0.042),
      new THREE.Vector3(side * 0.0725, 0.0074, -0.084),
      new THREE.Vector3(side * 0.0700, 0.0080, -0.108),
      new THREE.Vector3(side * 0.0680, 0.0025, -0.118),
      new THREE.Vector3(side * 0.0668, -0.0075, -0.123)
    ]);
    return new THREE.Mesh(new THREE.TubeGeometry(tCurve, 26, 0.0022, 10, false), glassFrameMat);
  }
  const templeL = buildTempleMesh(-1);
  const templeR = buildTempleMesh(1);
  glassesGroup.add(frameL, lensL, frameR, lensR, bridge, nosePadL, nosePadR, hingePinL, hingePinR, templeL, templeR);
  glassesGroup.visible = def.hasGlasses && !!state.outfitPieces.glasses;
  headAnchor.add(glassesGroup);

  // 2B-2. หน้ากากราตรี 3 มิติ (Masquerade Eye Mask — ซ่อนไว้เริ่มต้น สวมได้ทั้งร่างปกติและร่างหน้ากาก)
  const eveningMaskGroup = buildEveningMasqueradeMask();
  eveningMaskGroup.visible = false;
  headAnchor.add(eveningMaskGroup);

  // 2C. ทรงผมทั้ง 2 ร่างพร้อมเงาเส้นผมแบบ Kajiya-Kay Dual-Lobe Anisotropic Sheen (ลดแถบแสงสะท้อนแข็งแนวนอน)
  const KAJIYA_KAY_HAIR_GLSL = `
    vec3 hairUpV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    vec3 hairT = hairUpV - normal * dot(hairUpV, normal);
    float hairTLen = length(hairT);
    hairT = hairTLen > 1e-4 ? (hairT / hairTLen) : normalize(cross(normal, vec3(1.0, 0.0, 0.0)));
    vec3 hairL = normalize((viewMatrix * vec4(uHairKeyDirW, 0.0)).xyz);
    vec3 hairV = normalize(vViewPosition);
    vec3 hairH = normalize(hairL + hairV);
    float strandShift = (dot(diffuseColor.rgb, vec3(0.333)) - 0.10) * 0.52;
    vec3 t1 = normalize(hairT + normal * (0.14 + strandShift));
    vec3 t2 = normalize(hairT + normal * (-0.18 + strandShift * 0.72));
    float sinTH1 = sqrt(max(0.0, 1.0 - dot(t1, hairH) * dot(t1, hairH)));
    float sinTH2 = sqrt(max(0.0, 1.0 - dot(t2, hairH) * dot(t2, hairH)));
    float hairNdl = smoothstep(-0.15, 0.35, dot(normal, hairL));
    float kkSpec1 = pow(sinTH1, 46.0) * 0.045 * (1.0 - 0.45 * smoothstep(0.35, 0.9, normal.y));
    float kkSpec2 = pow(sinTH2, 18.0) * 0.050 * (1.0 - 0.45 * smoothstep(0.35, 0.9, normal.y));
    reflectedLight.directSpecular *= 0.22;
    reflectedLight.indirectSpecular *= 0.30;
    reflectedLight.directSpecular += (vec3(0.86, 0.76, 0.68) * kkSpec1 + (diffuseColor.rgb * 1.28 + vec3(0.04, 0.028, 0.020)) * kkSpec2) * hairNdl;
  `;

  // - ร่างปกติ: ผมน้ำตาลดำธรรมชาติมีช่อปัดหน้าและปอยกรอบหน้า 3 มิติ + หางม้าพริ้วซ้อนชั้น + รองรับการเผยผมตอนลอกหน้ากาก
  const normalHairTex = createSlickedDarkGrayStreakHairTexture();
  const normalHairUniforms = {
    uMinPhi: { value: 0.0 },
    uHeadCenterW: faceUniforms.uHeadCenterW,
    uHeadForwardW: faceUniforms.uHeadForwardW,
    uHairKeyDirW: { value: KEY_LIGHT_DIR_NORM }
  };
  const normalHairMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: normalHairTex.colorMap,
    bumpMap: normalHairTex.bumpMap,
    bumpScale: 0.0046,
    roughness: 0.72,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.14,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(0x3a2a24)
  });
  normalHairMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMinPhi = normalHairUniforms.uMinPhi;
    shader.uniforms.uHeadCenterW = normalHairUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = normalHairUniforms.uHeadForwardW;
    shader.uniforms.uHairKeyDirW = normalHairUniforms.uHairKeyDirW;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vHairWPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vHairWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMinPhi;
        uniform vec3 uHeadCenterW;
        uniform vec3 uHeadForwardW;
        uniform vec3 uHairKeyDirW;
        varying vec3 vHairWPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uMinPhi > 0.001) {
          vec3 hDiff = vHairWPos - uHeadCenterW;
          float hDiffLen = length(hDiff);
          vec3 hDir = hDiffLen > 1e-5 ? hDiff / hDiffLen : vec3(0.0, 0.0, 1.0);
          float fwdLen = length(uHeadForwardW);
          vec3 fwdNorm = fwdLen > 1e-5 ? uHeadForwardW / fwdLen : vec3(0.0, 0.0, 1.0);
          float hPhi = acos(clamp(dot(hDir, fwdNorm), -1.0, 1.0)) / 3.14159265;
          if (hPhi < uMinPhi) discard;
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        ${KAJIYA_KAY_HAIR_GLSL}`
      );
  };
  normalHairMat.customProgramCacheKey = () => 'normal-slicked-hair-peel-kk-v6';

  // แยกวัสดุหางม้า (ponytailMat) โคลนจาก normalHairMat พร้อม uPonyFade + Kajiya-Kay สำหรับจางหายโปร่งแสงลื่นไหลหลังเนื้อไม้งอกปิดท้ายทอย
  const ponytailUniforms = {
    uPonyFade: { value: 1.0 },
    uHairKeyDirW: { value: KEY_LIGHT_DIR_NORM }
  };
  const ponytailMat = normalHairMat.clone();
  ponytailMat.onBeforeCompile = (shader) => {
    shader.uniforms.uPonyFade = ponytailUniforms.uPonyFade;
    shader.uniforms.uHairKeyDirW = ponytailUniforms.uHairKeyDirW;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vPonyV;`
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
        vPonyV = clamp(uv.y * 0.45, 0.0, 1.0);`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uPonyFade;
        uniform vec3 uHairKeyDirW;
        varying float vPonyV;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uPonyFade < 0.995) {
          float fadeEdge = uPonyFade * 1.24 - 0.12;
          float fadeAlpha = smoothstep(vPonyV - 0.16, vPonyV + 0.16, fadeEdge) * smoothstep(0.0, 0.14, uPonyFade);
          if (fadeAlpha < 0.015) discard;
          diffuseColor.a *= fadeAlpha;
          float rimDist = abs(vPonyV - fadeEdge);
          float magicRim = exp(-pow(rimDist / 0.09, 2.0)) * smoothstep(0.995, 0.86, uPonyFade) * smoothstep(0.0, 0.18, uPonyFade);
          diffuseColor.rgb += vec3(0.24, 0.92, 0.42) * magicRim * 0.58;
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        ${KAJIYA_KAY_HAIR_GLSL}`
      );
  };
  ponytailMat.customProgramCacheKey = () => 'normal-ponytail-fade-kk-v2';

  const normalHairGroup = new THREE.Group();
  const normalCapGroup = new THREE.Group();
  const normalCapMesh = new THREE.Mesh(createNormalPonytailCapGeometry(), normalHairMat);
  normalCapMesh.castShadow = true;
  normalCapMesh.receiveShadow = true;
  normalCapGroup.add(normalCapMesh);

  // ช่อผมปัดหน้าแสกธรรมชาติและปอยกรอบหน้าเรียวอ่อนช้อย (12 ช่อซ้อนชั้น ไร้ขอบหมวกว่ายน้ำ)
  for (const lockGeo of createNormalSweptFrontLocksGeometries()) {
    const lockMesh = new THREE.Mesh(lockGeo, normalHairMat);
    lockMesh.castShadow = true;
    lockMesh.receiveShadow = true;
    normalCapGroup.add(lockMesh);
  }
  normalHairGroup.add(normalCapGroup);

  const ponytailGroup = new THREE.Group();
  const ponyData = createHighPonytailGeometry();
  const ponytailMesh = new THREE.SkinnedMesh(ponyData.geo, ponytailMat);
  const ponySkeleton = new THREE.Skeleton(ponyData.bones);
  ponytailMesh.add(ponyData.bones[0]);
  ponytailMesh.bind(ponySkeleton);
  ponytailMesh.castShadow = true;
  ponytailMesh.receiveShadow = true;
  const ponytailBones = ponyData.bones;

  // แกนปิดโคนรัดผมและยางรัดผมแนบสนิทท้ายทอยใหม่ไร้ช่องว่าง
  const ponytailRootCore = new THREE.Mesh(new THREE.SphereGeometry(0.017, 18, 14), ponytailMat);
  ponytailRootCore.scale.set(1.00, 0.88, 0.86);
  ponytailRootCore.position.set(0.0, 0.059, -0.074);
  ponytailRootCore.castShadow = true;
  ponytailRootCore.receiveShadow = true;

  const bunTieMat = new THREE.MeshStandardMaterial({ color: 0x151216, roughness: 0.72, transparent: false, opacity: 1.0 });
  const ponytailTie = new THREE.Mesh(new THREE.TorusGeometry(0.020, 0.0044, 12, 28), bunTieMat);
  ponytailTie.position.set(0.0, 0.060, -0.080);
  ponytailTie.rotation.x = Math.PI * 0.36;
  ponytailTie.castShadow = true;
  ponytailGroup.add(ponytailMesh, ponytailRootCore, ponytailTie);
  normalHairGroup.add(ponytailGroup);
  normalHairGroup.visible = !state.inspectHideHair;
  headAnchor.add(normalHairGroup);

  // - ร่างหน้ากาก: ผมน้ำตาลเอสเปรสโซเข้มหรูหรา ช่อหน้าม้าปัดข้าง 13 ชั้น + มวยต่ำเกลียวซาลอน + Back-to-Front Magic Dissolve
  const maskHairTex = createRichDarkBrownHairTexture();
  const maskHairUniforms = {
    uMaxPhi: { value: 1.25 },
    uHeadCenterW: faceUniforms.uHeadCenterW,
    uHeadForwardW: faceUniforms.uHeadForwardW,
    uHairKeyDirW: { value: KEY_LIGHT_DIR_NORM }
  };
  const maskHairMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: maskHairTex.colorMap,
    bumpMap: maskHairTex.bumpMap,
    bumpScale: 0.0042,
    roughness: 0.72,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.20,
    sheenRoughness: 0.74,
    sheenColor: new THREE.Color(0x885234)
  });
  maskHairMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMaxPhi = maskHairUniforms.uMaxPhi;
    shader.uniforms.uHeadCenterW = maskHairUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = maskHairUniforms.uHeadForwardW;
    shader.uniforms.uHairKeyDirW = maskHairUniforms.uHairKeyDirW;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMaskHairWPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vMaskHairWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uMaxPhi;
        uniform vec3 uHeadCenterW;
        uniform vec3 uHeadForwardW;
        uniform vec3 uHairKeyDirW;
        varying vec3 vMaskHairWPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uMaxPhi < 1.18) {
          vec3 hDiff = vMaskHairWPos - uHeadCenterW;
          float hDiffLen = length(hDiff);
          vec3 hDir = hDiffLen > 1e-5 ? hDiff / hDiffLen : vec3(0.0, 0.0, 1.0);
          float fwdLen = length(uHeadForwardW);
          vec3 fwdNorm = fwdLen > 1e-5 ? uHeadForwardW / fwdLen : vec3(0.0, 0.0, 1.0);
          float hPhi = acos(clamp(dot(hDir, fwdNorm), -1.0, 1.0)) / 3.14159265;
          float dissolveAlpha = smoothstep(uMaxPhi + 0.09, uMaxPhi - 0.09, hPhi);
          if (dissolveAlpha < 0.015) discard;
          diffuseColor.a *= dissolveAlpha;
          float rimDist = abs(hPhi - uMaxPhi);
          float dissolveRim = exp(-pow(rimDist / 0.065, 2.0)) * smoothstep(1.18, 1.04, uMaxPhi);
          diffuseColor.rgb += vec3(0.28, 0.92, 0.42) * dissolveRim * 0.65;
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        ${KAJIYA_KAY_HAIR_GLSL}`
      );
  };
  maskHairMat.customProgramCacheKey = () => 'mask-hair-magic-dissolve-kk-v7';

  const maskHairGroup = new THREE.Group();
  const maskCapMesh = new THREE.Mesh(createMaskFullCoverageCapGeometry(), maskHairMat);
  maskCapMesh.castShadow = true;
  maskCapMesh.receiveShadow = true;
  maskHairGroup.add(maskCapMesh);

  // หน้าม้าปัดข้างโค้งต่อเนื่องซาลอนและปอยกรอบหน้านุ่มละมุนรวมในกลุ่ม maskBangsMesh (ซิงก์ animation.js scale 100%)
  const maskBangsMesh = new THREE.Group();
  for (const bangGeo of createMaskLayeredBangsGeometries()) {
    const bangMesh = new THREE.Mesh(bangGeo, maskHairMat);
    bangMesh.castShadow = true;
    bangMesh.receiveShadow = true;
    maskBangsMesh.add(bangMesh);
  }
  maskHairGroup.add(maskBangsMesh);

  const lowBunGroup = new THREE.Group();
  lowBunGroup.position.set(0, -0.032, -0.074);
  const lowBunMesh = new THREE.Mesh(createSculptedBunGeometry(0.039, 6, 0.034), maskHairMat);
  lowBunMesh.castShadow = true;
  lowBunMesh.receiveShadow = true;

  // แกนโคนมวยผมและเกลียวพันมวยซาลอน 4 ชั้นเชื่อมเนียนเข้าท้ายทอยเต็มมน
  const lowBunRootCore = new THREE.Mesh(new THREE.SphereGeometry(0.033, 24, 18), maskHairMat);
  lowBunRootCore.scale.set(1.10, 0.90, 0.92);
  lowBunRootCore.position.set(0, 0.007, 0.020);
  lowBunRootCore.castShadow = true;
  lowBunRootCore.receiveShadow = true;

  const lowBunWrap = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.0085, 12, 28), maskHairMat);
  lowBunWrap.scale.set(1.10, 0.86, 0.76);
  lowBunWrap.position.set(0, 0.005, 0.012);
  lowBunWrap.rotation.x = 0.28;
  lowBunGroup.add(lowBunMesh, lowBunRootCore, lowBunWrap);
  for (const coilGeo of createMaskChignonCoilGeometries()) {
    const coilMesh = new THREE.Mesh(coilGeo, maskHairMat);
    coilMesh.castShadow = true;
    coilMesh.receiveShadow = true;
    lowBunGroup.add(coilMesh);
  }
  maskHairGroup.add(lowBunGroup);

  const maskSideHairGroup = new THREE.Group();
  const maskSideHairL = new THREE.Group();
  const maskSideHairR = new THREE.Group();
  maskSideHairGroup.add(maskSideHairL, maskSideHairR);

  // ผมทัดข้างขมับและช่อโอบหลังใบหูแนบกระชับผิวโดมผมเหนือใบหูไม่ลอยห่าง เผยใบหูสีเขียวเต็มใบ
  const sideLockConfigs = [
    { azStart: 0.90, azEnd: 1.88, nyTopStart: 0.56, nyTopEnd: 0.44, nyBotStart: 0.29, nyBotEnd: 0.27, earArchAmp: 0.055, thickMax: 0.0022 },
    { azStart: 1.92, azEnd: 2.66, nyTopStart: 0.34, nyTopEnd: 0.14, nyBotStart: -0.08, nyBotEnd: -0.70, earArchAmp: 0.02, thickMax: 0.0026 }
  ];
  for (const s of [-1, 1]) {
    const grp = s < 0 ? maskSideHairL : maskSideHairR;
    for (const cfg of sideLockConfigs) {
      const geo = createMaskCurvedSideLockGeometry(s, cfg);
      const lockMesh = new THREE.Mesh(geo, maskHairMat);
      lockMesh.castShadow = true;
      lockMesh.receiveShadow = true;
      grp.add(lockMesh);
    }
  }
  maskHairGroup.add(maskSideHairGroup);
  maskHairGroup.visible = false;
  headAnchor.add(maskHairGroup);

  // 2D. ดวงตาทรงอัลมอนด์ฝังลึกในเบ้าตา SubD จริง + แถบขนตา 3 มิติ (ลดแสงสะท้อนจ้าให้เห็นม่านตาแดง/น้ำตาลและรูม่านตาดำคมชัด)
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8f6f4,
    roughness: 0.22,
    clearcoat: 0.48,
    clearcoatRoughness: 0.10,
    envMapIntensity: 0.38
  });
  eyeWhiteMat.customProgramCacheKey = () => 'eye-white-lid-shadow-v8';
  eyeWhiteMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEyeLocalPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEyeLocalPos = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFaceMorph;\nvarying vec3 vEyeLocalPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float normScleraW = 1.0 - smoothstep(0.15, 0.65, uFaceMorph);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.94, 0.92, 0.91), normScleraW);
        float canthusWarm = smoothstep(0.0056, 0.0124, abs(vEyeLocalPos.x)) * 0.24 * normScleraW;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.00, 0.87, 0.86), canthusWarm);
        float upperLidShadow = smoothstep(-0.0008, 0.0056, vEyeLocalPos.y) * 0.68;
        float sideSocketShadow = smoothstep(0.0056, 0.0124, abs(vEyeLocalPos.x)) * 0.40;
        float scleraAO = clamp(upperLidShadow + sideSocketShadow, 0.0, 0.78) * normScleraW;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.58, 0.59), scleraAO);`
      );
  };
  const irisTex = getDetailedIrisTexture();
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: irisColorNormal.clone(),
    map: irisTex,
    emissive: irisEmissiveNormal.clone(),
    emissiveMap: irisTex,
    emissiveIntensity: 0.18,
    roughness: 0.18,
    metalness: 0.0,
    clearcoat: 0.65,
    clearcoatRoughness: 0.07,
    reflectivity: 0.70,
    ior: 1.38,
    envMapIntensity: 0.42
  });
  irisMat.customProgramCacheKey = () => 'iris-limbal-depth-v6';
  irisMat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vIrisLocalPos;')
      .replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\nvIrisLocalPos = transformed;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFaceMorph;\nvarying vec3 vIrisLocalPos;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float normIrisW = 1.0 - smoothstep(0.15, 0.50, uFaceMorph);
        if (normIrisW > 0.001) {
          float irisRad = length(vIrisLocalPos.xy);
          float limbalW = smoothstep(0.0040, 0.0058, irisRad) * 0.56 * normIrisW;
          float irisTopShadow = smoothstep(0.0016, 0.0056, vIrisLocalPos.y) * 0.22 * normIrisW;
          float midIrisRing = exp(-pow((irisRad - 0.0030) / 0.0016, 2.0)) * 0.26 * normIrisW;
          float lowerGlow = smoothstep(0.0016, -0.0044, vIrisLocalPos.y) * 0.44 * normIrisW;
          diffuseColor.rgb *= (1.0 - limbalW) * (1.0 - irisTopShadow);
          diffuseColor.rgb += diffuseColor.rgb * vec3(1.24, 0.94, 0.68) * (lowerGlow + midIrisRing);
        }`
      );
  };
  const pupilCoreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
  const hiSoftMat = new THREE.MeshBasicMaterial({ color: 0xfff7f9, transparent: true, opacity: 0.52 });
  const caruncleMat = new THREE.MeshPhysicalMaterial({ color: 0xd48886, roughness: 0.36, clearcoat: 0.42 });
  const lashStripMat = createEyelashMaterial();
  const browMat = new THREE.MeshStandardMaterial({ color: 0x2f1f19, roughness: 0.60 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * (HEAD_LANDMARKS.eyeX + NORMAL_EYE_X_SHIFT), HEAD_LANDMARKS.eyeY, HEAD_LANDMARKS.eyeZ + NORMAL_EYE_Z_RECESS + HEAD_ANCHOR_Z_COMP_NORM);
    eyeGroup.rotation.y = side * NORMAL_EYE_ORBIT_YAW;

    const eyeShapeGroup = new THREE.Group();
    eyeShapeGroup.scale.set(1.04, 1.00, 0.85);
    eyeGroup.add(eyeShapeGroup);

    const pupil = new THREE.Group();
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0141, 28, 22), eyeWhiteMat);

    const irisPivot = new THREE.Group();
    irisPivot.rotation.order = 'YXZ';
    const irisCounterYawNorm = Math.atan((0.85 / 1.04) * Math.tan(NORMAL_EYE_ORBIT_YAW));
    irisPivot.rotation.y = -side * irisCounterYawNorm;
    const irisCapGeo = new THREE.SphereGeometry(0.01426, 36, 18, 0, Math.PI * 2, 0, 0.455);
    irisCapGeo.rotateX(Math.PI / 2);
    const irisCapMaskGeo = new THREE.SphereGeometry(0.01426, 36, 18, 0, Math.PI * 2, 0, 0.48);
    irisCapMaskGeo.rotateX(Math.PI / 2);
    irisCapGeo.morphAttributes.position = [irisCapMaskGeo.attributes.position];
    irisCapGeo.morphAttributes.normal = [irisCapMaskGeo.attributes.normal];
    const irisDisc = new THREE.Mesh(irisCapGeo, irisMat);
    irisDisc.updateMorphTargets();

    const darkCoreGeo = new THREE.SphereGeometry(0.01438, 26, 12, 0, Math.PI * 2, 0, 0.180);
    darkCoreGeo.rotateX(Math.PI / 2);
    const darkCoreMaskGeo = new THREE.SphereGeometry(0.01438, 26, 12, 0, Math.PI * 2, 0, 0.21);
    darkCoreMaskGeo.rotateX(Math.PI / 2);
    darkCoreGeo.morphAttributes.position = [darkCoreMaskGeo.attributes.position];
    darkCoreGeo.morphAttributes.normal = [darkCoreMaskGeo.attributes.normal];
    const darkCore = new THREE.Mesh(darkCoreGeo, pupilCoreMat);
    darkCore.updateMorphTargets();

    const hiMain = new THREE.Mesh(new THREE.CircleGeometry(0.00110, 16), hiMat);
    hiMain.position.set(0.0017, 0.0015, 0.01444);
    const hiSub = new THREE.Mesh(new THREE.CircleGeometry(0.00048, 12), hiSoftMat);
    hiSub.position.set(-0.0015, -0.0013, 0.01442);
    irisPivot.add(irisDisc, darkCore, hiMain, hiSub);
    pupil.add(white, irisPivot);

    // ปลอกขอบเปลือกตา 3 มิติปิดผนึกช่องกลวง 360°, ขนตาบน-ล่างธรรมชาติ 3 มิติ และเนื้อหัวตา 3 มิติยึดกับ headAnchor (ชดเชย Z ตรง headMesh 0.000 มม.)
    const eyelidWall = createNormalEyelidMarginWallMesh(side);
    headAnchor.add(eyelidWall);

    const normalLash = createNormalNaturalLashMesh(side);
    headAnchor.add(normalLash);

    const normalLowerLash = createNormalLowerLashMesh(side);
    headAnchor.add(normalLowerLash);

    const caruncle = new THREE.Mesh(new THREE.SphereGeometry(0.00115, 12, 10), caruncleMat);
    caruncle.scale.set(1.15, 0.65, 0.38);
    caruncle.position.set(side * 0.0156, 0.0130, Math.max(evalEyeballSurfaceZ(0.0156, 0.0130, 0.0) - 0.00042, 0.0868) + HEAD_ANCHOR_Z_COMP_NORM);
    caruncle.castShadow = false;
    caruncle.receiveShadow = false;
    headAnchor.add(caruncle);

// คง dummy Group สำหรับ lid / lowerLid / eyeliner เพื่อความเข้ากันได้ 100% (เปลือกตาจริงถูกปั้นอยู่ใน headMesh SubD แล้ว)
    const lid = new THREE.Group();
    const lowerLid = new THREE.Group();
    const eyeliner = new THREE.Group();

    const lashStrip = create3DEyelashStripMesh(side, lashStripMat);
    headAnchor.add(lashStrip);

    eyeShapeGroup.add(pupil, lid, lowerLid);
    return { eyeGroup, eyeShapeGroup, pupil, irisPivot, irisDisc, darkCore, hiMain, hiSub, eyelidWall, normalLash, normalLowerLash, caruncle, lid, lowerLid, eyeliner, lashStrip };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headAnchor.add(leftEye.eyeGroup, rightEye.eyeGroup);

  // คิ้ว 3 มิติโค้งแนบรับสันคิ้ว SubD พร้อม Morph 2 ร่าง (ร่างปกติคิ้วตรงอ่อนโยน -> ร่างหน้ากากคิ้วโก่งคมมั่นใจ)
  const browL = createMorphingEyebrowGroup(-1, browMat);
  const browR = createMorphingEyebrowGroup(1, browMat);
  headAnchor.add(browL, browR);

  // โพรงปาก ฟันบน-ล่าง และลิ้น 3 มิติ เชื่อมหลังช่องปาก SubD อย่างแนบสนิท
  const maskGrinGroup = maskMouthRig.group;
  maskGrinGroup.visible = true;
  maskMouthRig.updateMouthState(0.0, 0.08, 0.0, 0.0);
  headAnchor.add(maskGrinGroup);

  // 3. จุดยึดหน้ากากในมือขวา (จับขอบด้านข้างโดยหันด้านในเว้าเข้าหาลำตัว ไร้การทิ่มต้นขา), จุดจับหลังศีรษะซ้าย-ขวา และจุดสวมหน้ากากตรงกับศูนย์กลางศีรษะ 100%
  const handMaskSocket = new THREE.Group();
  handMaskSocket.position.set(-0.039, -0.094, 0.077);
  handMaskSocket.rotation.set(-0.08, 1.48, -0.12);
  rig.joints.armR.hand.add(handMaskSocket);

  const leftGrabSocket = new THREE.Group();
  leftGrabSocket.position.set(0.014, -0.082, 0.008);
  rig.joints.armL.hand.add(leftGrabSocket);

  const rightGrabSocket = new THREE.Group();
  rightGrabSocket.position.set(-0.014, -0.082, 0.008);
  rig.joints.armR.hand.add(rightGrabSocket);

  const faceMaskSocket = new THREE.Group();
  faceMaskSocket.position.set(0, 0, 0);
  faceMaskSocket.rotation.set(0, 0, 0);
  headAnchor.add(faceMaskSocket);

  const chestHoldSocket = new THREE.Group();
  chestHoldSocket.position.set(0, -0.02, 0.16);
  chestHoldSocket.rotation.set(0.08, 0.12, 0.0);
  headAnchor.add(chestHoldSocket);

  const { group: woodenMaskGroup, glowEyeMat } = buildAntiqueWoodenMask();
  root.add(woodenMaskGroup);

  const cranialShell = buildCranialMaskShell();
  cranialShell.shellMesh.frustumCulled = false;
  headAnchor.add(cranialShell.shellMesh);

  // 4. เอฟเฟกต์พายุแสงสีเขียวและละอองเวทมนตร์ตอนแปลงร่าง (ปิด visible & depthWrite: false เพื่อไม่บังชั้นถุงน่องใน Depth Buffer)
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 1.05;
  swirlGroup.visible = false;
  root.add(swirlGroup);

  const swirlRings = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36 + i * 0.06, 0.011, 12, 56),
      new THREE.MeshBasicMaterial({ color: 0x6bff3b, transparent: true, opacity: 0, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2 + (i - 1.5) * 0.28;
    ring.position.y = (i - 1.5) * 0.26;
    swirlGroup.add(ring);
    swirlRings.push(ring);
  }

  const pCount = 70;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 0.28 + Math.random() * 0.38;
    pPos[i * 3] = Math.cos(ang) * rad;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 1.45;
    pPos[i * 3 + 2] = Math.sin(ang) * rad;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0x99ff55, size: 0.045, transparent: true, opacity: 0, depthWrite: false });
  const particles = new THREE.Points(pGeo, pMat);
  swirlGroup.add(particles);

  const builtMannequin = {
    // Mannequin bundle

    def,
    root,
    rig,
    normAnkleY,
    maskAnkleY,
    bodySkinnedMesh,
    stockingOverlayMesh,
    nippleSkinnedMesh,
    pastiesSkinnedMesh,
    pantiesOverlayMesh,
    pubicHairShellMesh,
    bodyUniforms,
    leftHandGroup: leftHandDetail.handGroup,
    rightHandGroup: rightHandDetail.handGroup,
    leftPalmMesh: leftHandDetail.palmMesh,
    rightPalmMesh: rightHandDetail.palmMesh,
    leftFingerRig: leftHandDetail.fingerRig,
    rightFingerRig: rightHandDetail.fingerRig,
    allNails,
    allToeNails,
    nailMat,
    toeNailMat,
    leftFootDetail,
    rightFootDetail,
    allFootStockingMeshes,
    leftSneakerGroup,
    rightSneakerGroup,
    leftPumpGroup,
    rightPumpGroup,
    headAnchor,
    headMesh,
    earL,
    earR,
    normalHairGroup,
    normalCapGroup,
    normalHairUniforms,
    ponytailGroup,
    ponytailMat,
    ponytailUniforms,
    bunTieMat,
    ponytailBones,
    maskHairGroup,
    maskHairUniforms,
    maskHairMat,
    maskBangsMesh,
    lowBunGroup,
    maskSideHairGroup,
    maskSideHairL,
    maskSideHairR,
    glassesGroup,
    eveningMaskGroup,
    weddingRingGroup,
    glassFrameMat,
    glassLensMat,
    glassEdgeMat,
    leftEye,
    rightEye,
    browL,
    browR,
    browMat,
    maskGrinGroup,
    maskLipstickMat: maskMouthRig.maskLipstickMat,
    updateMaskMouthState: maskMouthRig.updateMouthState,
    updateTonguePose: maskMouthRig.updateTonguePose,
    handMaskSocket,
    leftGrabSocket,
    rightGrabSocket,
    faceMaskSocket,
    chestHoldSocket,
    woodenMaskGroup,
    glowEyeMat,
    cranialShell,
    faceMat,
    faceUniforms,
    irisMat,
    swirlGroup,
    swirlRings,
    particles,
    pMat,
    colors: {
      skinColorNormal,
      maskColorGreen,
      irisColorNormal,
      irisColorMask,
      irisEmissiveNormal,
      irisEmissiveMask,
      lipColorNormal,
      nailColorNormal,
      nailColorMask
    }
  };
  setMannequin(builtMannequin);
  return getMannequin();
}

// ======================================================

// ======================================================
// 3. ระบบ UI, ข้อความลอย, SFX, HUD, ลิปสติก และเมนูชุด
// ======================================================
// ======================================================
const ui = {
  sfxLayer: document.getElementById('sfx-layer'),
  speechLayer: document.getElementById('speech-layer'),
  topRightTools: document.getElementById('top-right-tools'),
  leftMoodHud: document.getElementById('left-mood-hud'),
  bottomHud: document.getElementById('bottom-hud'),
  charSwitcher: document.getElementById('char-switcher'),
  moodTrack: document.getElementById('mood-bar-track'),
  moodEmoji: document.getElementById('mood-emoji'),
  moodFill: document.getElementById('mood-bar-fill'),
  outfitCalloutOverlay: document.getElementById('outfit-callout-overlay'),
  outfitLinesLayer: document.getElementById('outfit-lines-layer'),
  outfitPinsLayer: document.getElementById('outfit-pins-layer'),
  outfitSlotPopover: document.getElementById('outfit-slot-popover'),
  outfitBtnLabel: document.getElementById('outfit-btn-label'),
  btnOutfitAllOn: document.getElementById('btn-outfit-all-on'),
  btnOutfitAllOff: document.getElementById('btn-outfit-all-off'),
  btnOutfitClose: document.getElementById('btn-outfit-close'),
  poseDrawer: document.getElementById('pose-drawer'),
  btnPoseDrawer: document.getElementById('btn-pose-drawer'),
  btnMask: document.getElementById('btn-mask'),
  btnOutfit: document.getElementById('btn-outfit'),
  cameraDrawer: document.getElementById('camera-drawer'),
  btnCameraDrawer: document.getElementById('btn-camera-drawer'),
  btnHideUi: document.getElementById('btn-hide-ui'),
  btnCameraReset: document.getElementById('btn-camera-reset'),
  camTabBtns: document.querySelectorAll('.cam-tab-btn'),
  camTabCamera: document.getElementById('cam-tab-camera'),
  camTabPose: document.getElementById('cam-tab-pose'),
  btnPoseReset: document.getElementById('btn-pose-reset'),
  camAngleBtns: document.querySelectorAll('.cam-angle-btn'),
  camFocusBtns: document.querySelectorAll('.cam-focus-btn'),
  actionBtns: document.querySelectorAll('.btn-action'),
  tongueBtns: document.querySelectorAll('.btn-tongue'),
  charBtns: document.querySelectorAll('.char-btn'),
};

// แสดงแถบสลับตัวละครเฉพาะเมื่อมีมากกว่า 1 ตัวละครใน CHARACTERS
if (ui.charSwitcher) {
  ui.charSwitcher.style.display = Object.keys(CHARACTERS).length > 1 ? 'flex' : 'none';
}

const _sfxProjV = new THREE.Vector3();
const _speechProjV = new THREE.Vector3();

function projectRootPointToScreen(ox, oy, oz, vw, vh) {
  if (!mannequin || !mannequin.root) return null;
  _speechProjV.set(ox, oy, oz).applyMatrix4(mannequin.root.matrixWorld).project(camera);
  if (_speechProjV.z >= 1.0) return null;
  return {
    x: (_speechProjV.x * 0.5 + 0.5) * vw,
    y: (-_speechProjV.y * 0.5 + 0.5) * vh
  };
}

// แสดงคำพูดลอยเหนือศีรษะสลับฝั่งซ้าย <-> ขวา ทุกครั้งที่มีประโยคใหม่
// วางในพื้นที่ว่างเหนือศีรษะขึ้นไปและใต้แถบเครื่องมือบนขวาอย่างชัดเจน ไม่พาดทับหน้าผาก/ผม และไม่มีตัวเลข +N/-N
function dismissSpeechBubble(el) {
  if (!el || el.dataset.exiting === '1') return;
  el.dataset.exiting = '1';
  if (el._dismissTimer) {
    clearTimeout(el._dismissTimer);
    el._dismissTimer = null;
  }
  el.classList.remove('is-visible');
  el.classList.add('is-exiting');
  setTimeout(() => {
    if (el.parentNode) el.remove();
  }, 2300);
}

function showFloatingSpeech(speaker, text, _delta = 0, formOverride = null) {
  if (!text || !ui.speechLayer) return;

  // ให้ข้อความเดิมที่ค้างอยู่ค่อยๆ ลอยขึ้นและจางหายอย่างนุ่มนวล
  // ลบบับเบิลเก่า (ทั้งที่แสดงอยู่และกำลัง fade-out) ทิ้งทันที เหลือข้อความล่าสุดเพียง 1 ชุดเสมอ ห้ามซ้อนทับกัน
  ui.speechLayer.querySelectorAll('.speech-bubble').forEach((oldEl) => oldEl.remove());

  // สลับฝั่ง ซ้าย <-> ขวา ทุกประโยคใหม่อย่างสม่ำเสมอ
  state.speechSideToggle *= -1;
  const isRight = state.speechSideToggle > 0;

  const isMaskStyle = formOverride
    ? formOverride === 'mask'
    : (speaker && speaker.includes('หน้ากาก')) || state.form === 'mask';

  const el = document.createElement('div');
  el.className = `speech-bubble ${isRight ? 'side-right' : 'side-left'}${isMaskStyle ? ' is-mask' : ''}`;

  // แสดงเฉพาะข้อความพูดล้วน ไม่มีกรอบและห้ามต่อท้ายตัวเลขค่าอารมณ์ (+N / -N)
  const textEl = document.createElement('div');
  textEl.className = 'speech-bubble-text';
  textEl.textContent = text;
  el.appendChild(textEl);
  state.lastSpeechAt = performance.now();
  ui.speechLayer.appendChild(el);

  // วัดขนาดจริงของบับเบิลหลังใส่ข้อความเพื่อคำนวณตำแหน่งให้อยู่ในพื้นที่ว่างเหนือศีรษะชัดเจน
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const bw = el.offsetWidth || 168;
  const bh = el.offsetHeight || 42;

  const topToolsRect = ui.topRightTools ? ui.topRightTools.getBoundingClientRect() : null;
  let topSafe = topToolsRect && topToolsRect.height > 0 ? Math.ceil(topToolsRect.bottom) + 10 : 50;
  if (ui.charSwitcher && ui.charSwitcher.style.display !== 'none') {
    const swRect = ui.charSwitcher.getBoundingClientRect();
    topSafe = Math.max(topSafe, Math.ceil(swRect.bottom) + 10);
  }

  const moodRect = ui.leftMoodHud
    ? ui.leftMoodHud.getBoundingClientRect()
    : { top: vh * 0.30, bottom: vh * 0.65, right: 64 };
  const hudRect = ui.bottomHud && !ui.bottomHud.classList.contains('is-hidden-for-story')
    ? ui.bottomHud.getBoundingClientRect()
    : null;

  const yGrowth = 0.14 * state.morphCurrent;
  const pTop = projectRootPointToScreen(0, 1.75 + yGrowth, 0, vw, vh);
  const pLeft = projectRootPointToScreen(-0.15, 1.56 + yGrowth, 0, vw, vh);
  const pRight = projectRootPointToScreen(0.15, 1.56 + yGrowth, 0, vw, vh);

  const headTopY = pTop ? pTop.y : vh * 0.18;
  const headLeftX = pLeft ? clamp(pLeft.x, vw * 0.24, vw * 0.48) : vw * 0.42;
  const headRightX = pRight ? clamp(pRight.x, vw * 0.52, vw * 0.76) : vw * 0.58;

  // บังคับวางเหนือจุดยอดศีรษะ (headTopY - bh - 14) และอยู่ต่ำกว่าแถบปุ่มบนขวาอย่างน้อย 10px เสมอ
  // หากซูมใกล้มากจน headTopY - bh - 14 < topSafe ให้ตรึงไว้โซนบนสุดใต้แถบเครื่องมือโดยไม่เลื่อนลงมาทับใบหน้า
  const idealOverheadY = headTopY - bh - 14;
  const posY = idealOverheadY < topSafe
    ? topSafe
    : clamp(idealOverheadY, topSafe, Math.max(topSafe, vh * 0.38 - bh));

  const overlapsMoodY = (posY + bh) > (moodRect.top - 8);
  const leftSafe = overlapsMoodY ? Math.max(12, moodRect.right + 10) : 12;
  const overlapsRightHudY = hudRect && hudRect.width > 0 && (posY + bh) > (hudRect.top - 8);
  const rightSafe = overlapsRightHudY ? Math.min(vw - 12, hudRect.left - 10) : (vw - 12);

  let posX;
  if (!isRight) {
    posX = clamp(Math.min(headLeftX - bw * 0.55, vw * 0.50 - bw - 6), leftSafe, Math.max(leftSafe, rightSafe - bw));
  } else {
    posX = clamp(Math.max(headRightX - bw * 0.45, vw * 0.50 + 6), leftSafe, Math.max(leftSafe, rightSafe - bw));
  }

  el.style.left = `${Math.round(clamp(posX, leftSafe, Math.max(leftSafe, rightSafe - bw)))}px`;
  el.style.top = `${Math.round(posY)}px`;

  requestAnimationFrame(() => {
    if (el.dataset.exiting !== '1') {
      el.classList.add('is-visible');
    }
  });

  // ค้างอ่านนานขึ้น (ไม่รัวคำพูด) แล้วจางหายช้าๆ
  const holdMs = clamp(7200 + text.length * 120, 8500, 16000);
  el._dismissTimer = setTimeout(() => dismissSpeechBubble(el), holdMs);
}

// ขอบขวาปลอดภัยของบับเบิล/SFX = ขอบซ้ายของแผงควบคุมด้านขวา (ถ้าแผงซ่อนอยู่ตอนฉากละครให้ใช้ขอบจอ)
function getRightHudSafeX(vw) {
  const hud = ui.bottomHud;
  if (!hud || hud.classList.contains('is-hidden-for-story')) return vw - 12;
  const r = hud.getBoundingClientRect();
  if (!r.width || r.left < vw * 0.45) return vw - 12;
  return r.left - 10;
}

// แสดงข้อความเสียงประกอบลอยด้านข้างตัวละคร (Floating Side SFX):
// คำนวณขอบเขตตัวละครแบบ Real-time เพื่อวางเฉพาะโซนว่างซ้าย/ขวา ห้ามทับศีรษะ/ลำตัว ห้ามทับคำพูดเหนือหัว และห้ามทับหลอดอารมณ์แนวตั้งด้านซ้าย
function spawnFloatingSFX(sfxText, variant = '') {
  if (!sfxText || !ui.sfxLayer) return;

  // จำกัดจำนวนป๊อปอัปพร้อมกันไม่ให้รกหน้าจอ
  while (ui.sfxLayer.children.length >= 3) {
    ui.sfxLayer.firstElementChild.remove();
  }

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const moodRect = ui.leftMoodHud ? ui.leftMoodHud.getBoundingClientRect() : { right: 54 };
  // แผงควบคุมย้ายไปอยู่ขอบขวาแล้ว -> พื้นที่ด้านล่างโล่งเต็ม (เห็นเท้า/ส้นรองเท้า) ส่วนขอบขวาปลอดภัยคำนวณจากขอบซ้ายของแผงขวา
  const rightSafe = getRightHudSafeX(vw);
  const leftHudSafeRight = Math.max(54, moodRect.right) + 12;
  const bottomSafeTop = vh - 56;

  // คำนวณกรอบหน้าจอของศีรษะและลำตัวตัวละครจริงผ่านกล้องปัจจุบัน
  let charMinX = vw * 0.37;
  let charMaxX = vw * 0.63;
  let charTopY = vh * 0.16;
  let charBotY = vh * 0.78;

  if (mannequin && mannequin.root) {
    let minPx = Infinity, maxPx = -Infinity;
    let minPy = Infinity, maxPy = -Infinity;
    const sampleOffsets = [
      [0, 1.66, 0],
      [-0.27, 1.25, 0],
      [0.27, 1.25, 0],
      [-0.28, 0.85, 0],
      [0.28, 0.85, 0],
      [0, 0.10, 0]
    ];
    for (const [ox, oy, oz] of sampleOffsets) {
      _sfxProjV.set(ox, oy, oz).applyMatrix4(mannequin.root.matrixWorld).project(camera);
      if (_sfxProjV.z < 1.0) {
        const sx = (_sfxProjV.x * 0.5 + 0.5) * vw;
        const sy = (-_sfxProjV.y * 0.5 + 0.5) * vh;
        if (sx < minPx) minPx = sx;
        if (sx > maxPx) maxPx = sx;
        if (sy < minPy) minPy = sy;
        if (sy > maxPy) maxPy = sy;
      }
    }
    if (Number.isFinite(minPx) && Number.isFinite(maxPx)) {
      charMinX = clamp(minPx - 20, vw * 0.18, vw * 0.46);
      charMaxX = clamp(maxPx + 20, vw * 0.54, vw * 0.84);
      charTopY = clamp(minPy, 54, vh * 0.45);
      charBotY = clamp(maxPy, vh * 0.48, bottomSafeTop);
    }
  }

  const estHalfW = Math.min(82, Math.max(46, sfxText.length * 4.8 + 16));
  const leftMinCenter = leftHudSafeRight + estHalfW;
  const leftMaxCenter = charMinX - estHalfW;
  const rightMinCenter = charMaxX + estHalfW;
  const rightMaxCenter = rightSafe - estHalfW;

  const leftFits = leftMaxCenter >= leftMinCenter + 4;
  const rightFits = rightMaxCenter >= rightMinCenter + 4;

  state.sfxSideToggle *= -1;
  let useRight = state.sfxSideToggle > 0;
  if (!leftFits && rightFits) useRight = true;
  else if (leftFits && !rightFits) useRight = false;
  else if (!leftFits && !rightFits) {
    // กรณีจอแคบมากหรือซูมใกล้มาก เลือกฝั่งขวาซึ่งไม่มีหลอดอารมณ์ซ้ายและดันชิดขอบขวาไม่ให้ทับตัวละคร
    useRight = (vw - charMaxX) >= (charMinX - leftHudSafeRight);
  }

  let posX;
  if (useRight) {
    const lo = Math.min(rightMinCenter, Math.max(charMaxX + 18, rightSafe - estHalfW - 4));
    const hi = Math.max(lo, rightMaxCenter);
    posX = THREE.MathUtils.lerp(lo, hi, 0.25 + Math.random() * 0.45);
  } else {
    const hi = Math.max(leftMinCenter, Math.min(charMinX - 18, leftMaxCenter));
    const lo = Math.min(leftMinCenter, hi);
    posX = THREE.MathUtils.lerp(lo, hi, 0.30 + Math.random() * 0.45);
  }
  posX = clamp(posX, leftHudSafeRight + estHalfW * 0.75, Math.max(leftHudSafeRight + estHalfW * 0.75, rightSafe - 4 - estHalfW * 0.75));

  const activeCount = ui.sfxLayer.children.length;
  const bandFrac = 0.25 + ((activeCount * 0.19 + Math.random() * 0.14) % 0.44);
  const minY = Math.max(charTopY + 62, vh * 0.28);
  const maxY = Math.max(minY + 12, Math.min(charBotY - 36, bottomSafeTop - 22));
  const posY = THREE.MathUtils.lerp(minY, maxY, bandFrac);

  const el = document.createElement('div');
  const cls = variant || (state.form === 'mask' ? 'sfx-mask' : '');
  el.className = cls ? `sfx-pop ${cls}` : 'sfx-pop';
  el.textContent = sfxText;
  el.style.left = `${Math.round(posX)}px`;
  el.style.top = `${Math.round(posY)}px`;

  ui.sfxLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

function setCameraDrawerTab(tabKey) {
  const nextTab = tabKey === 'pose' ? 'pose' : 'camera';
  camPresetState.activeTab = nextTab;
  if (ui.camTabBtns) {
    ui.camTabBtns.forEach((btn) => {
      const isAct = btn.dataset.camTab === nextTab;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', isAct ? 'true' : 'false');
    });
  }
  if (ui.camTabCamera) ui.camTabCamera.classList.toggle('active', nextTab === 'camera');
  if (ui.camTabPose) ui.camTabPose.classList.toggle('active', nextTab === 'pose');
}

function setCameraDrawerOpen(open) {
  camPresetState.drawerOpen = !!open;
  if (camPresetState.drawerOpen) {
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (poseDrawerState.open) setPoseDrawerOpen(false);
    if (typeof setInspectDrawerOpen === 'function') setInspectDrawerOpen(false);
  }
  if (ui.cameraDrawer) {
    ui.cameraDrawer.classList.toggle('open', camPresetState.drawerOpen);
    ui.cameraDrawer.setAttribute('aria-hidden', camPresetState.drawerOpen ? 'false' : 'true');
  }
  if (ui.btnCameraDrawer) {
    ui.btnCameraDrawer.classList.toggle('open', camPresetState.drawerOpen);
    ui.btnCameraDrawer.setAttribute('aria-expanded', camPresetState.drawerOpen ? 'true' : 'false');
  }
}

function setCleanCaptureMode(clean) {
  camPresetState.cleanMode = !!clean;
  if (camPresetState.cleanMode) {
    if (camPresetState.drawerOpen) setCameraDrawerOpen(false);
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (poseDrawerState.open) setPoseDrawerOpen(false);
    if (typeof setInspectDrawerOpen === 'function') setInspectDrawerOpen(false);
  }
  document.body.classList.toggle('ui-clean-mode', camPresetState.cleanMode);
  if (ui.btnHideUi) {
    ui.btnHideUi.setAttribute('aria-pressed', camPresetState.cleanMode ? 'true' : 'false');
  }
}

let activeOutfitSlotId = null;
const _calloutAnchorV = new THREE.Vector3();
const _calloutAnchorB = new THREE.Vector3();
const _calloutSampleV = new THREE.Vector3();
const _calloutPinNodes = new Map();
const _calloutLastPinPos = new Map();

const OUTFIT_CALLOUT_SLOTS = [
  {
    id: 'face',
    side: 'left',
    title: 'ใบหน้า / ศีรษะ',
    getIcon: () => (state.outfitPieces.eveningMask ? '🎭' : '👓'),
    getAnchorWorld: (j, out) => {
      if (!j.head) return null;
      return out.set(0, 0.02, 0.08).applyMatrix4(j.head.matrixWorld);
    },
    getItems: (formKey, charDef) => {
      const items = [];
      if (charDef && charDef.hasGlasses) items.push({ key: 'glasses', label: '👓 แว่นตา' });
      items.push({ key: 'eveningMask', label: '🎭 หน้ากากราตรี' });
      return items;
    }
  },
  {
    id: 'lips',
    side: 'left',
    title: 'สีลิปสติก',
    isLipstickSlot: true,
    getIcon: () => '💋',
    getAnchorWorld: (j, out) => {
      if (!j.head) return null;
      return out.set(0, -0.048, 0.106).applyMatrix4(j.head.matrixWorld);
    },
    getItems: () => []
  },
  {
    id: 'hand',
    side: 'left',
    title: 'นิ้วมือซ้าย',
    getIcon: () => '💍',
    getAnchorWorld: (j, out) => {
      if (!j.armL?.hand) return null;
      return out.set(0, -0.04, 0).applyMatrix4(j.armL.hand.matrixWorld);
    },
    getItems: () => [{ key: 'weddingRing', label: '💍 แหวนแต่งงาน' }]
  },
  {
    id: 'legs',
    side: 'left',
    title: 'เรียวขา',
    getIcon: () => '🧦',
    getAnchorWorld: (j, out) => {
      if (!j.legL?.thigh || !j.legL?.calf) return null;
      j.legL.thigh.getWorldPosition(out);
      j.legL.calf.getWorldPosition(_calloutAnchorB);
      return out.lerp(_calloutAnchorB, 0.5);
    },
    getItems: () => [{ key: 'stockings', label: '🧦 ถุงน่อง' }]
  },
  {
    id: 'upper',
    side: 'right',
    title: 'ชุดช่วงบน',
    getIcon: () => ((state.outfitPieces.catsuit || state.outfitPieces.latexTop) ? '🖤' : '👗'),
    getAnchorWorld: (j, out) => {
      if (!j.chest) return null;
      return out.set(0, 0.05, 0.08).applyMatrix4(j.chest.matrixWorld);
    },
    getItems: (formKey) => [
      { key: 'suit', label: formKey === 'mask' ? '🐆 บอดี้สูท' : '🐆 วันพีซ' },
      { key: 'catsuit', label: '🖤 Catsuit' },
      { key: 'latexTop', label: '🖤 เกาะอกลาเท็กซ์' },
      { key: 'pasties', label: '🌸 แปะจุก' }
    ]
  },
  {
    id: 'lower',
    side: 'right',
    title: 'ช่วงล่าง',
    getIcon: () => (state.outfitPieces.latexPanties ? '🖤' : '🩲'),
    getAnchorWorld: (j, out) => {
      if (!j.hips) return null;
      return out.set(0, -0.02, 0.08).applyMatrix4(j.hips.matrixWorld);
    },
    getItems: () => [
      { key: 'latexPanties', label: '🖤 กกน.ลาเท็กซ์' },
      { key: 'panties', label: '🩲 กกน.ใส' }
    ]
  },
  {
    id: 'feet',
    side: 'right',
    title: 'รองเท้า',
    getIcon: (formKey) => (formKey === 'mask' ? '👠' : '👟'),
    getAnchorWorld: (j, out) => {
      if (!j.legR?.foot) return null;
      return out.set(0, 0, 0.04).applyMatrix4(j.legR.foot.matrixWorld);
    },
    getItems: (formKey) => [
      { key: 'shoes', label: formKey === 'mask' ? '👠 ส้นสูงสีทอง' : '👟 รองเท้าผ้าใบ' }
    ]
  }
];

function ensureOutfitCalloutElements() {
  if (!ui.outfitLinesLayer || !ui.outfitPinsLayer) return;
  if (_calloutPinNodes.size === OUTFIT_CALLOUT_SLOTS.length) return;

  const svgNS = 'http://www.w3.org/2000/svg';
  ui.outfitLinesLayer.textContent = '';
  ui.outfitPinsLayer.textContent = '';
  _calloutPinNodes.clear();

  for (const slot of OUTFIT_CALLOUT_SLOTS) {
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('class', 'callout-line');

    const ring = document.createElementNS(svgNS, 'circle');
    ring.setAttribute('class', 'callout-dot-ring');
    ring.setAttribute('r', '7');

    const core = document.createElementNS(svgNS, 'circle');
    core.setAttribute('class', 'callout-dot-core');
    core.setAttribute('r', '4.5');

    ui.outfitLinesLayer.appendChild(path);
    ui.outfitLinesLayer.appendChild(ring);
    ui.outfitLinesLayer.appendChild(core);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'outfit-pin';
    btn.dataset.slot = slot.id;
    btn.setAttribute('aria-label', slot.title);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleOutfitSlotPopover(slot.id);
    });
    ui.outfitPinsLayer.appendChild(btn);

    _calloutPinNodes.set(slot.id, { btn, path, ring, core });
  }
}

function closeOutfitSlotPopover() {
  activeOutfitSlotId = null;
  if (ui.outfitSlotPopover) {
    ui.outfitSlotPopover.classList.remove('open');
    ui.outfitSlotPopover.setAttribute('aria-hidden', 'true');
  }
  renderOutfitPiecesUI();
}

function toggleOutfitSlotPopover(slotId) {
  if (activeOutfitSlotId === slotId) {
    closeOutfitSlotPopover();
    return;
  }
  activeOutfitSlotId = slotId;
  renderOutfitPiecesUI();
  updateOutfitCalloutPositions();
}

function setOutfitDrawerOpen(open) {
  state.outfitDrawerOpen = !!open;
  if (state.outfitDrawerOpen) {
    if (state.actionsOpen) setActionsDrawerOpen(false);
    if (poseDrawerState.open) setPoseDrawerOpen(false);
    if (camPresetState.drawerOpen) setCameraDrawerOpen(false);
    ensureOutfitCalloutElements();
    renderOutfitPiecesUI();
    updateOutfitCalloutPositions();
  } else {
    activeOutfitSlotId = null;
    if (ui.outfitSlotPopover) {
      ui.outfitSlotPopover.classList.remove('open');
      ui.outfitSlotPopover.setAttribute('aria-hidden', 'true');
    }
  }
  if (ui.outfitCalloutOverlay) {
    ui.outfitCalloutOverlay.classList.toggle('open', state.outfitDrawerOpen);
    ui.outfitCalloutOverlay.setAttribute('aria-hidden', state.outfitDrawerOpen ? 'false' : 'true');
  }
  if (ui.btnOutfit) {
    ui.btnOutfit.classList.toggle('open', state.outfitDrawerOpen);
    ui.btnOutfit.setAttribute('aria-expanded', state.outfitDrawerOpen ? 'true' : 'false');
  }
}

function setActionsDrawerOpen(open) {
  state.actionsOpen = false;
  if (!open && camPresetState.drawerOpen) {
    setCameraDrawerOpen(false);
  }
}

const poseDrawerState = { open: false };

function setPoseDrawerOpen(open) {
  poseDrawerState.open = !!open;
  if (poseDrawerState.open) {
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (camPresetState.drawerOpen) setCameraDrawerOpen(false);
  }
  if (ui.poseDrawer) {
    ui.poseDrawer.classList.toggle('open', poseDrawerState.open);
    ui.poseDrawer.setAttribute('aria-hidden', poseDrawerState.open ? 'false' : 'true');
  }
  if (ui.btnPoseDrawer) {
    ui.btnPoseDrawer.classList.toggle('open', poseDrawerState.open);
    ui.btnPoseDrawer.setAttribute('aria-expanded', poseDrawerState.open ? 'true' : 'false');
  }
}

// รายการชิ้นส่วนชุดตามร่างปัจจุบัน (รองรับ Full Catsuit, เกาะอกลาเท็กซ์, กกน.ลาเท็กซ์, แปะจุก, กกน.ใส, แว่นทั้ง 2 ร่าง, หน้ากากราตรี และแหวนแต่งงาน)
function getActiveOutfitPieceDefs(formKey = state.form) {
  const charDef = CHARACTERS[state.activeChar];
  const list = [
    { key: 'suit', label: formKey === 'mask' ? 'บอดี้สูท' : 'วันพีซ' },
    { key: 'catsuit', label: 'Catsuit' },
    { key: 'latexTop', label: 'เกาะอกลาเท็กซ์' },
    { key: 'latexPanties', label: 'กกน.ลาเท็กซ์' },
    { key: 'pasties', label: 'แปะจุก' },
    { key: 'panties', label: 'กกน.ใส' },
    { key: 'stockings', label: 'ถุงน่อง' },
    { key: 'shoes', label: 'รองเท้า' }
  ];
  if (charDef && charDef.hasGlasses) {
    list.push({ key: 'glasses', label: 'แว่น' });
  }
  list.push({ key: 'eveningMask', label: 'หน้ากากราตรี' });
  list.push({ key: 'weddingRing', label: 'แหวน' });
  return list;
}

function getCurrentFormLipstick() {
  return state.form === 'mask'
    ? (state.lipstickMask || 'red')
    : (state.lipstickNormal || 'none');
}

function renderOutfitPiecesUI() {
  ensureOutfitCalloutElements();
  const charDef = CHARACTERS[state.activeChar];
  const currentLipKey = getCurrentFormLipstick();

  for (const slot of OUTFIT_CALLOUT_SLOTS) {
    const nodes = _calloutPinNodes.get(slot.id);
    if (!nodes) continue;
    const hasEquipped = slot.isLipstickSlot
      ? currentLipKey !== 'none'
      : slot.getItems(state.form, charDef).some((it) => !!state.outfitPieces[it.key]);
    const isActive = activeOutfitSlotId === slot.id;

    nodes.btn.textContent = slot.getIcon(state.form);
    nodes.btn.classList.toggle('has-equipped', hasEquipped);
    nodes.btn.classList.toggle('is-active', isActive);
    nodes.btn.setAttribute('aria-expanded', isActive ? 'true' : 'false');
    nodes.path.classList.toggle('is-active', isActive);
    nodes.ring.classList.toggle('is-active', isActive);
    nodes.core.classList.toggle('is-active', isActive);
  }

  if (!ui.outfitSlotPopover) return;
  if (!state.outfitDrawerOpen || !activeOutfitSlotId) {
    ui.outfitSlotPopover.classList.remove('open');
    ui.outfitSlotPopover.classList.remove('is-swatch-popover');
    ui.outfitSlotPopover.setAttribute('aria-hidden', 'true');
    return;
  }

  const slot = OUTFIT_CALLOUT_SLOTS.find((s) => s.id === activeOutfitSlotId);
  if (!slot) {
    ui.outfitSlotPopover.classList.remove('open');
    ui.outfitSlotPopover.classList.remove('is-swatch-popover');
    ui.outfitSlotPopover.setAttribute('aria-hidden', 'true');
    return;
  }

  ui.outfitSlotPopover.textContent = '';

  if (slot.isLipstickSlot) {
    ui.outfitSlotPopover.classList.add('is-swatch-popover');
    const grid = document.createElement('div');
    grid.className = 'lip-swatch-grid';
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', 'เลือกสีลิปสติก');

    for (const [key, preset] of Object.entries(LIPSTICK_PRESETS)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `lip-dot-btn${key === 'none' ? ' lip-dot-none' : ''}${currentLipKey === key ? ' active' : ''}`;
      btn.dataset.lip = key;
      btn.setAttribute('aria-label', preset.label);
      btn.setAttribute('aria-pressed', currentLipKey === key ? 'true' : 'false');
      btn.title = preset.label;
      if (key !== 'none') {
        const sheenHex = `#${preset.sheen.toString(16).padStart(6, '0')}`;
        btn.style.background = `radial-gradient(circle at 32% 30%, ${sheenHex}, ${preset.swatch} 58%, #0a0c12 125%)`;
      }
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyLipstickShade(key, true);
      });
      grid.appendChild(btn);
    }

    ui.outfitSlotPopover.appendChild(grid);
    ui.outfitSlotPopover.classList.add('open');
    ui.outfitSlotPopover.setAttribute('aria-hidden', 'false');
    return;
  }

  ui.outfitSlotPopover.classList.remove('is-swatch-popover');
  const items = slot.getItems(state.form, charDef);

  const titleEl = document.createElement('div');
  titleEl.className = 'outfit-slot-title';
  titleEl.textContent = slot.title;
  ui.outfitSlotPopover.appendChild(titleEl);

  for (const item of items) {
    const isOn = !!state.outfitPieces[item.key];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `piece-btn ${isOn ? 'is-on' : 'is-off'}`;
    btn.dataset.piece = item.key;
    btn.setAttribute('aria-pressed', isOn ? 'true' : 'false');

    const labelSpan = document.createElement('span');
    labelSpan.textContent = item.label;

    const pillSpan = document.createElement('span');
    pillSpan.className = 'piece-state-pill';
    pillSpan.textContent = isOn ? 'ใส่' : 'ถอด';

    btn.appendChild(labelSpan);
    btn.appendChild(pillSpan);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setOutfitPiece(item.key, !state.outfitPieces[item.key], true);
    });
    ui.outfitSlotPopover.appendChild(btn);
  }

  ui.outfitSlotPopover.classList.add('open');
  ui.outfitSlotPopover.setAttribute('aria-hidden', 'false');
}

function positionOutfitSlotPopover(vw, vh) {
  if (!ui.outfitSlotPopover || !activeOutfitSlotId || !state.outfitDrawerOpen) return;
  const pinPos = _calloutLastPinPos.get(activeOutfitSlotId);
  if (!pinPos) return;

  const popW = ui.outfitSlotPopover.offsetWidth || 168;
  const popH = ui.outfitSlotPopover.offsetHeight || 110;
  const isLeft = pinPos.side === 'left';

  let left = isLeft ? (pinPos.x + 26) : (pinPos.x - popW - 26);
  if (isLeft && left + popW > vw - 10) left = pinPos.x - popW - 26;
  if (!isLeft && left < 10) left = pinPos.x + 26;

  const clampedLeft = clamp(left, 10, Math.max(10, vw - popW - 10));
  const clampedTop = clamp(pinPos.y - popH * 0.5, 54, Math.max(54, vh - popH - 64));

  ui.outfitSlotPopover.style.left = `${Math.round(clampedLeft)}px`;
  ui.outfitSlotPopover.style.top = `${Math.round(clampedTop)}px`;
}

function updateOutfitCalloutPositions() {
  if (!state.outfitDrawerOpen || !ui.outfitLinesLayer || !ui.outfitPinsLayer) return;
  const curM = getMannequin();
  if (!curM || !curM.root || !curM.rig || !curM.rig.joints) return;

  ensureOutfitCalloutElements();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const j = curM.rig.joints;

  // คำนวณขอบซ้าย-ขวาจริงของตัวละครบนหน้าจอเพื่อกันปุ่มไม่ให้ทับตัวละคร
  let charMinX = vw * 0.36;
  let charMaxX = vw * 0.64;
  let minPx = Infinity;
  let maxPx = -Infinity;
  const sampleOffsets = [
    [-0.22, 1.55, 0], [0.22, 1.55, 0],
    [-0.26, 1.18, 0], [0.26, 1.18, 0],
    [-0.24, 0.85, 0], [0.24, 0.85, 0],
    [-0.18, 0.20, 0], [0.18, 0.20, 0]
  ];
  for (const [ox, oy, oz] of sampleOffsets) {
    _calloutSampleV.set(ox, oy, oz).applyMatrix4(curM.root.matrixWorld).project(camera);
    if (_calloutSampleV.z < 1.0) {
      const sx = (_calloutSampleV.x * 0.5 + 0.5) * vw;
      if (sx < minPx) minPx = sx;
      if (sx > maxPx) maxPx = sx;
    }
  }
  if (Number.isFinite(minPx) && Number.isFinite(maxPx)) {
    charMinX = clamp(minPx, vw * 0.16, vw * 0.48);
    charMaxX = clamp(maxPx, vw * 0.52, vw * 0.84);
  }

  const moodRect = ui.leftMoodHud ? ui.leftMoodHud.getBoundingClientRect() : { right: 34 };
  const rightSafeEdge = getRightHudSafeX(vw);
  const pinHalf = vw <= 480 ? 18 : 20;

  const leftMinX = Math.max(pinHalf + 8, (moodRect.right || 34) + pinHalf + 10);
  const leftMaxX = Math.max(leftMinX, Math.min(vw * 0.42, charMinX - pinHalf - 12));
  const leftColX = clamp(charMinX - pinHalf - 22, leftMinX, leftMaxX);

  const rightMaxX = Math.max(pinHalf + 8, rightSafeEdge - pinHalf - 6);
  const rightMinX = Math.min(rightMaxX, Math.max(vw * 0.58, charMaxX + pinHalf + 12));
  const rightColX = clamp(charMaxX + pinHalf + 22, rightMinX, rightMaxX);

  const topSafe = 60;
  const bottomSafe = Math.max(topSafe + 120, vh - 76);

  const leftItems = [];
  const rightItems = [];

  for (const slot of OUTFIT_CALLOUT_SLOTS) {
    const worldPt = slot.getAnchorWorld(j, _calloutAnchorV);
    let ax = vw * 0.5;
    let ay = vh * 0.5;
    let visible = true;
    if (worldPt) {
      worldPt.project(camera);
      if (worldPt.z >= 1.0) {
        visible = false;
      } else {
        ax = clamp((worldPt.x * 0.5 + 0.5) * vw, 12, vw - 12);
        ay = clamp((-worldPt.y * 0.5 + 0.5) * vh, 24, vh - 24);
      }
    }
    const entry = {
      slot,
      ax,
      ay,
      pinY: clamp(ay, topSafe, bottomSafe),
      pinX: slot.side === 'left' ? leftColX : rightColX,
      visible
    };
    if (slot.side === 'left') leftItems.push(entry);
    else rightItems.push(entry);
  }

  // ดันระยะห่างแนวตั้ง (Vertical De-overlap >= 42px) ให้ปุ่มฝั่งเดียวกันไม่ซ้อนกัน
  const resolveVerticalOverlap = (list) => {
    const minGap = vw <= 480 ? 42 : 46;
    list.sort((a, b) => a.pinY - b.pinY);
    for (let i = 1; i < list.length; i++) {
      if (list[i].pinY - list[i - 1].pinY < minGap) {
        list[i].pinY = list[i - 1].pinY + minGap;
      }
    }
    if (list.length > 0 && list[list.length - 1].pinY > bottomSafe) {
      list[list.length - 1].pinY = bottomSafe;
      for (let i = list.length - 2; i >= 0; i--) {
        if (list[i + 1].pinY - list[i].pinY < minGap) {
          list[i].pinY = list[i + 1].pinY - minGap;
        }
      }
    }
    for (const item of list) {
      item.pinY = clamp(item.pinY, topSafe, bottomSafe);
    }
  };

  resolveVerticalOverlap(leftItems);
  resolveVerticalOverlap(rightItems);

  for (const item of [...leftItems, ...rightItems]) {
    const nodes = _calloutPinNodes.get(item.slot.id);
    if (!nodes) continue;
    if (!item.visible) {
      nodes.btn.style.display = 'none';
      nodes.path.style.display = 'none';
      nodes.ring.style.display = 'none';
      nodes.core.style.display = 'none';
      continue;
    }
    nodes.btn.style.display = '';
    nodes.path.style.display = '';
    nodes.ring.style.display = '';
    nodes.core.style.display = '';

    nodes.btn.style.left = `${Math.round(item.pinX)}px`;
    nodes.btn.style.top = `${Math.round(item.pinY)}px`;
    _calloutLastPinPos.set(item.slot.id, { x: item.pinX, y: item.pinY, side: item.slot.side });

    const isLeft = item.slot.side === 'left';
    const startX = isLeft ? (item.pinX + pinHalf) : (item.pinX - pinHalf);
    const elbowX = isLeft
      ? Math.min(item.ax - 8, startX + Math.max(12, (item.ax - startX) * 0.42))
      : Math.max(item.ax + 8, startX - Math.max(12, (startX - item.ax) * 0.42));

    const dStr = `M ${startX.toFixed(1)} ${item.pinY.toFixed(1)} L ${elbowX.toFixed(1)} ${item.pinY.toFixed(1)} L ${item.ax.toFixed(1)} ${item.ay.toFixed(1)}`;
    nodes.path.setAttribute('d', dStr);
    nodes.ring.setAttribute('cx', item.ax.toFixed(1));
    nodes.ring.setAttribute('cy', item.ay.toFixed(1));
    nodes.core.setAttribute('cx', item.ax.toFixed(1));
    nodes.core.setAttribute('cy', item.ay.toFixed(1));
  }

  positionOutfitSlotPopover(vw, vh);
}

function setOutfitPiece(pieceKey, isOn, emitReaction = true) {
  if (!(pieceKey in state.outfitPieces)) return;
  const nextVal = !!isOn;
  state.outfitPieces[pieceKey] = nextVal;
  // ระบบซ้อนเลเยอร์เสื้อผ้าตามจริง: สลับแทนกันเฉพาะชิ้นที่อยู่ชั้นเดียวกันเท่านั้น
  // - ชั้นนอกเต็มตัว: suit <-> catsuit
  // - ชั้นในช่วงล่าง: panties <-> latexPanties
  // - ใบหน้า/ดวงตา: eveningMask <-> glasses
  // - ห้ามปิด pasties, latexTop, panties, latexPanties เมื่อเปิด suit หรือ catsuit (และกลับกัน) เพื่อให้ซ้อนชั้นได้อิสระ!
  if (pieceKey === 'catsuit' && nextVal) {
    state.outfitPieces.suit = false;
  } else if (pieceKey === 'suit' && nextVal) {
    state.outfitPieces.catsuit = false;
  } else if (pieceKey === 'latexPanties' && nextVal) {
    state.outfitPieces.panties = false;
  } else if (pieceKey === 'panties' && nextVal) {
    state.outfitPieces.latexPanties = false;
  } else if (pieceKey === 'eveningMask' && nextVal) {
    state.outfitPieces.glasses = false;
  } else if (pieceKey === 'glasses' && nextVal) {
    state.outfitPieces.eveningMask = false;
  }
  if (charStates[state.activeChar]) {
    charStates[state.activeChar].outfitPieces = { ...state.outfitPieces };
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  updateHUD(0);

  if (emitReaction && !state.isTransforming) {
    const sfxVariant = state.form === 'mask' ? 'sfx-mask' : '';
    if (pieceKey === 'catsuit') {
      if (state.responses) {
        triggerInteraction(nextVal ? 'catsuit_on' : 'catsuit_off');
      } else {
        spawnFloatingSFX(nextVal ? 'ฟืดด~ 🖤' : 'ครืดด~', sfxVariant);
      }
    } else if (pieceKey === 'latexTop') {
      spawnFloatingSFX(nextVal ? 'รัดเกาะอกลาเท็กซ์~ 🖤' : 'ลอกเกาะอกลาเท็กซ์~', sfxVariant);
    } else if (pieceKey === 'latexPanties') {
      spawnFloatingSFX(nextVal ? 'สวมกกน.ลาเท็กซ์~ 🖤' : 'ถอดกกน.ลาเท็กซ์~', sfxVariant);
    } else if (pieceKey === 'suit') {
      if (state.responses) {
        triggerInteraction(nextVal ? 'outfit_on' : 'outfit_off');
      } else {
        spawnFloatingSFX(nextVal ? 'สวบ~ ✨' : 'ฟึ่บ~!', sfxVariant);
      }
    } else if (pieceKey === 'pasties') {
      spawnFloatingSFX(nextVal ? 'แปะจุก~ 🖤' : 'ลอกแปะจุก~', sfxVariant);
    } else if (pieceKey === 'panties') {
      spawnFloatingSFX(nextVal ? 'สวมกกน.ใส~ 🖤' : 'รูดกกน.ออก~', sfxVariant);
    } else if (pieceKey === 'stockings') {
      spawnFloatingSFX(nextVal ? 'สวมถุงน่อง~ ✨' : 'รูดถุงน่อง~', sfxVariant);
    } else if (pieceKey === 'shoes') {
      spawnFloatingSFX(nextVal ? 'สวมรองเท้า~ ✨' : 'ถอดรองเท้า~', sfxVariant);
    } else if (pieceKey === 'glasses') {
      spawnFloatingSFX(nextVal ? 'ใส่แว่น~ ✨' : 'ถอดแว่น~', sfxVariant);
    } else if (pieceKey === 'eveningMask') {
      spawnFloatingSFX(nextVal ? 'สวมหน้ากากราตรี~ 🎭' : 'ถอดหน้ากากราตรี~', sfxVariant);
    } else if (pieceKey === 'weddingRing') {
      spawnFloatingSFX(nextVal ? 'สวมแหวนเพชร~ 💍' : 'ถอดแหวน~', sfxVariant);
    }
  }
}

// ถอดทั้งหมด / ใส่ทั้งหมดในปุ่มเดียว (คงสถานะต่อเนื่องข้ามการแปลงร่าง)
function setAllOutfitPieces(allOn, emitReaction = true) {
  const on = !!allOn;
  state.outfitPieces.suit = on;
  state.outfitPieces.catsuit = false;
  state.outfitPieces.latexTop = false;
  state.outfitPieces.latexPanties = false;
  state.outfitPieces.pasties = false;
  state.outfitPieces.panties = false;
  state.outfitPieces.stockings = on;
  state.outfitPieces.shoes = on;
  state.outfitPieces.glasses = on && state.form !== 'mask';
  state.outfitPieces.eveningMask = false;
  state.outfitPieces.weddingRing = on;
  if (charStates[state.activeChar]) {
    charStates[state.activeChar].outfitPieces = { ...state.outfitPieces };
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  updateHUD(0);

  if (emitReaction && !state.isTransforming) {
    if (state.responses) {
      triggerInteraction(on ? 'outfit_on' : 'outfit_off');
    } else {
      spawnFloatingSFX(on ? 'สวบ~ ✨' : 'ฟึ่บ~!', state.form === 'mask' ? 'sfx-mask' : '');
    }
  }
}

// เปลี่ยนสีลิปสติกฉ่ำตามร่างปัจจุบันทันทีโดยไม่รีเซ็ตท่าทาง แอนิเมชัน หรือระดับอารมณ์
function applyLipstickShade(lipKey, emitSfx = false, targetForm = null) {
  const preset = LIPSTICK_PRESETS[lipKey];
  if (!preset) return;
  const formKey = targetForm || state.form;
  if (formKey === 'mask') {
    state.lipstickMask = lipKey;
  } else {
    state.lipstickNormal = lipKey;
  }
  state.lipstick = lipKey;
  if (charStates[state.activeChar]) {
    charStates[state.activeChar].lipstick = lipKey;
    charStates[state.activeChar].lipstickNormal = state.lipstickNormal;
    charStates[state.activeChar].lipstickMask = state.lipstickMask;
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  renderOutfitPiecesUI();
  if (emitSfx && !state.isTransforming) {
    spawnFloatingSFX(
      lipKey === 'none' ? 'เช็ดลิป~ ✨' : 'จุ๊บ~ 💋',
      state.form === 'mask' ? 'sfx-mask' : ''
    );
  }
}

function setCustomSpeech(speaker, text, formOverride = null) {
  showFloatingSpeech(speaker, text, 0, formOverride);
}

const TRANSFORM_SLOWDOWN = 1.75;

// (HELD_POSES imported from src/animation.js)

function getMoodEmoji(mood, isMask) {
  if (isMask) {
    if (mood <= 25) return '😒';
    if (mood <= 45) return '🙄';
    if (mood <= 68) return '😏';
    if (mood <= 85) return '😈';
    return '🥵';
  }
  if (mood <= 25) return '😣';
  if (mood <= 45) return '😟';
  if (mood <= 68) return '🙂';
  if (mood <= 85) return '😊';
  return '🥰';
}

function updateHUD(delta = 0) {
  const isMask = state.form === 'mask';

  const maskLabel = isMask ? 'ถอดหน้ากาก' : 'สวมหน้ากาก';
  ui.btnMask.textContent = isMask ? '✨' : '🎭';
  ui.btnMask.setAttribute('aria-label', maskLabel);
  ui.btnMask.title = maskLabel;
  ui.btnMask.classList.toggle('active', isMask);
  ui.btnMask.disabled = state.isTransforming;

  // อัปเดตปุ่มเมนูชุดและสถานะชิ้นส่วนแต่ละชิ้นตามร่างปัจจุบัน (รองรับการซ้อนเลเยอร์เสื้อผ้าตามจริง)
  const suitOn = !!state.outfitPieces.suit;
  const catsuitOn = !!state.outfitPieces.catsuit;
  const latexTopOn = !!state.outfitPieces.latexTop;
  const latexPantiesOn = !!state.outfitPieces.latexPanties;
  const latexAnyOn = latexTopOn || latexPantiesOn;
  const pastiesOn = !!state.outfitPieces.pasties;
  const pantiesOn = !!state.outfitPieces.panties;
  const standardPieceDefs = getActiveOutfitPieceDefs(state.form).filter(
    (p) => p.key !== 'catsuit' && p.key !== 'latexTop' && p.key !== 'latexPanties'
      && p.key !== 'pasties' && p.key !== 'panties' && p.key !== 'eveningMask' && p.key !== 'glasses'
  );
  const totalPieces = standardPieceDefs.length;
  const onCount = standardPieceDefs.reduce((acc, item) => acc + (state.outfitPieces[item.key] ? 1 : 0), 0);
  if (ui.btnOutfit) {
    const layers = [];
    if (catsuitOn) layers.push('Catsuit');
    else if (suitOn) layers.push(isMask ? 'บอดี้สูท' : 'ชุดวันพีซ');
    if (latexTopOn && latexPantiesOn) layers.push('ลาเท็กซ์ 2 ชิ้น');
    else if (latexTopOn) layers.push('เกาะอกลาเท็กซ์');
    else if (latexPantiesOn) layers.push('กกน.ลาเท็กซ์');
    if (pastiesOn) layers.push('แปะจุก');
    if (pantiesOn) layers.push('กกน.ใส');

    let outfitTitle = 'ชุด';
    if (layers.length > 0) {
      outfitTitle = layers.join(' + ');
    } else if (onCount === 0) {
      outfitTitle = 'ถอดหมด';
    } else if (onCount < totalPieces) {
      outfitTitle = `ชุด (${onCount}/${totalPieces})`;
    }

    if (ui.outfitBtnLabel) {
      ui.outfitBtnLabel.textContent = (catsuitOn || (!suitOn && (latexAnyOn || pastiesOn || pantiesOn))) ? '🖤' : '👗';
    }
    ui.btnOutfit.setAttribute('aria-label', outfitTitle);
    ui.btnOutfit.title = outfitTitle;
    ui.btnOutfit.classList.toggle('catsuit-active', catsuitOn || latexAnyOn);
    ui.btnOutfit.classList.toggle('undressed', !catsuitOn && !suitOn && !latexAnyOn && onCount < totalPieces);
  }
  renderOutfitPiecesUI();

  ui.actionBtns.forEach((b) => {
    b.disabled = state.isTransforming;
    b.classList.toggle('is-active', !!state.activePose && b.dataset.action === state.activePose);
  });
  if (ui.tongueBtns) {
    ui.tongueBtns.forEach((b) => {
      b.disabled = state.isTransforming;
      b.classList.toggle('is-active', state.tongueMode !== 'none' && b.dataset.tongue === state.tongueMode);
    });
  }
  if (ui.btnPoseReset) {
    ui.btnPoseReset.disabled = state.isTransforming || (!state.activePose && state.tongueMode === 'none');
  }

  // หลอดอารมณ์แนวตั้งไร้พื้นหลังแบบลากขึ้นลงได้ + อิโมชันอารมณ์ด้านล่าง (1–100 เติมจากล่างขึ้นบน)
  if (ui.moodEmoji) {
    ui.moodEmoji.textContent = getMoodEmoji(state.mood, isMask);
  }
  if (ui.moodTrack) {
    ui.moodTrack.setAttribute('aria-valuenow', String(Math.round(state.mood)));
  }
  ui.moodFill.style.height = `${state.mood}%`;

  if (state.mood <= 45) {
    ui.moodFill.style.background = 'linear-gradient(0deg, #dc2626, #fb923c)';
  } else if (state.mood <= 70) {
    ui.moodFill.style.background = 'linear-gradient(0deg, #0284c7, #818cf8)';
  } else {
    ui.moodFill.style.background = isMask
      ? 'linear-gradient(0deg, #22c55e, #a3e635)'
      : 'linear-gradient(0deg, #ec4899, #c084fc)';
  }
}

// คำพูดสุ่ม 20 ชุดต่อร่าง (responses.json -> random_pool) พูดเองเป็นจังหวะห่างๆ ไม่ซ้ำประโยคเดิมติดกัน
function pickRandomPoolLine() {
  const pool = state.responses?.[state.activeChar]?.[state.form]?.random_pool;
  if (!pool || pool.length === 0) return null;
  const key = `${state.activeChar}_${state.form}_pool`;
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && state.lastPicked[key] === idx) idx = (idx + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
  state.lastPicked[key] = idx;
  return pool[idx];
}

function scheduleAmbientSpeech() {
  const wait = 20000 + Math.random() * 16000;
  setTimeout(() => {
    const quiet = performance.now() - (state.lastSpeechAt || 0) > 12000;
    if (quiet && !state.isTransforming && !state.story.active && !document.hidden) {
      const line = pickRandomPoolLine();
      if (line) showFloatingSpeech('', line, 0, state.form);
    }
    scheduleAmbientSpeech();
  }, wait);
}

function triggerInteraction(actionKey, forceForm = null) {
  if (!state.responses) return;
  const charData = state.responses[state.activeChar];
  const formKey = forceForm || state.form;
  const formData = charData?.[formKey];
  const buckets = formData?.[actionKey];
  if (!buckets || buckets.length === 0) return;

  const matched = buckets.find((b) => state.mood >= b.moodMin && state.mood <= b.moodMax) || buckets[0];
  const options = matched.options;
  if (!options || options.length === 0) return;

  const cacheKey = `${state.activeChar}_${formKey}_${actionKey}_${matched.moodMin}`;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && state.lastPicked[cacheKey] === idx) {
    idx = (idx + 1) % options.length;
  }
  state.lastPicked[cacheKey] = idx;
  const picked = options[idx];

  const delta = picked.moodChange || 0;
  state.mood = Math.max(1, Math.min(100, state.mood + delta));
  charStates[state.activeChar].mood = state.mood;

  const nextAnim = picked.animation || 'idle';
  state.currentAnim = nextAnim;
  state.activePose = HELD_POSES.has(nextAnim) ? nextAnim : null;
  state.animTimer = 0;
  state.animDuration = 4.4;
  state.expression = picked.expression || 'neutral';

  showFloatingSpeech(formData.name, picked.text, delta, formKey);
  if (picked.sfx) {
    spawnFloatingSFX(picked.sfx, formKey === 'mask' ? 'sfx-mask' : '');
  }
  updateHUD(delta);
}

function switchCharacter(charId) {
  if (state.isTransforming || state.story.active || !CHARACTERS[charId]) return;
  charStates[state.activeChar] = {
    form: state.form,
    mood: state.mood,
    lipstick: state.lipstick,
    lipstickNormal: state.lipstickNormal,
    lipstickMask: state.lipstickMask,
    outfitPieces: { ...state.outfitPieces }
  };

  state.activeChar = charId;
  const saved = charStates[charId] || {
    form: 'normal',
    mood: 50,
    lipstick: 'none',
    lipstickNormal: 'none',
    lipstickMask: 'red',
    outfitPieces: createDefaultOutfitPieces()
  };
  state.form = saved.form;
  state.mood = saved.mood;
  state.lipstickNormal = saved.lipstickNormal || 'none';
  state.lipstickMask = saved.lipstickMask || 'red';
  state.lipstick = saved.form === 'mask' ? state.lipstickMask : state.lipstickNormal;
  state.outfitPieces = saved.outfitPieces
    ? { ...createDefaultOutfitPieces(), ...saved.outfitPieces }
    : createDefaultOutfitPieces();
  state.morphCurrent = saved.form === 'mask' ? 1 : 0;
  state.faceMorphCurrent = saved.form === 'mask' ? 1 : 0;
  state.browsHidden = saved.form === 'mask';
  state.glassesOpacity = state.outfitPieces.glasses ? 1 : 0;
  state.maskBlendToFace = saved.form === 'mask' ? 1 : 0;
  state.shellPeelBackToFront = 0;
  state.shellSnapToFront = 0;
  state.maskPeelPhi = 1.25;
  state.activePose = null;
  state.currentAnim = 'idle';
  state.expression = saved.form === 'mask' ? 'smirk' : 'neutral';

  buildCharacter(charId);
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);

  ui.charBtns.forEach((b) => b.classList.toggle('active', b.dataset.char === charId));
  updateHUD(0);
}

// ฟังก์ชันกลางสำหรับเริ่มแอนิเมชันสวม/ถอดหน้ากาก 3 มิติจริง (ใช้ร่วมกันทั้งโหมดปกติและโหมดฉากละคร)


// เชื่อมต่อ Callbacks ระหว่าง UI, Audio SFX, Story Engine และ Animation Loop
setupAnimationBridge({
  setCustomSpeech,
  spawnFloatingSFX,
  triggerInteraction,
  updateHUD
});

setMagicLight(magicLight);


// ======================================================
// 4. ติดตั้ง Event Listeners, โหลด responses.json, และ Raycasting
// ======================================================

// เริ่มสร้างตัวละครหลักและตั้งค่าเริ่มต้นให้แผงเมนูทั้งหมดพับเก็บไว้เพื่อความโปร่งโล่ง
buildCharacter(state.activeChar);

// อัปเดตสถานะเริ่มต้นให้ครบทุกส่วนทันที (ร่างปกติ = ลิปไม่มีสี, ร่างหน้ากาก = แดงสดฉ่ำ)
state.lipstick = state.form === 'mask' ? state.lipstickMask : state.lipstickNormal;
applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
applyExpression(0);
applySkeletonPoseAndMaskProp(0, 0.016);

const initialMannequin = getMannequin();
if (initialMannequin && initialMannequin.root) {
  initialMannequin.root.updateMatrixWorld(true);
}

setOutfitDrawerOpen(false);
setPoseDrawerOpen(false);
setCameraDrawerTab('camera');
setCameraDrawerOpen(false);
updateCameraPresetUI();
updateHUD(0);

controls.update();
renderer.render(scene, camera);

fetch('./responses.json')
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    // ไม่พูดต้อนรับตอนเข้ามา: เริ่มจากความเงียบแล้วค่อยมีคำพูดสุ่มเป็นจังหวะห่างๆ
    updateHUD(0);
    scheduleAmbientSpeech();
  })
  .catch(() => {});

ui.charBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchCharacter(btn.dataset.char));
});

// ลากหลอดอารมณ์ขึ้นลงเองได้อิสระ (รองรับทั้งนิ้วสัมผัสบนมือถือ เมาส์ และคีย์บอร์ด)
if (ui.moodTrack) {
  let moodDragging = false;
  let moodPointerId = null;

  const setMoodDirect = (val) => {
    const nextMood = Math.max(1, Math.min(100, Math.round(val)));
    if (nextMood === state.mood) return;
    state.mood = nextMood;
    if (charStates[state.activeChar]) {
      charStates[state.activeChar].mood = nextMood;
    }
    if (!state.isTransforming && !state.story.active) {
      const isMask = state.form === 'mask';
      if (nextMood <= 25) state.expression = 'angry';
      else if (nextMood <= 45) state.expression = 'shy';
      else if (nextMood <= 68) state.expression = isMask ? 'smirk' : 'neutral';
      else if (nextMood <= 85) state.expression = 'smile';
      else state.expression = isMask ? 'smirk' : 'smile';
    }
    updateHUD(0);
  };

  const applyMoodFromClientY = (clientY) => {
    const rect = ui.moodTrack.getBoundingClientRect();
    if (rect.height <= 1) return;
    const ratio = clamp((rect.bottom - clientY) / rect.height, 0, 1);
    setMoodDirect(1 + ratio * 99);
  };

  ui.moodTrack.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    moodDragging = true;
    moodPointerId = e.pointerId;
    ui.moodTrack.classList.add('is-dragging');
    try {
      ui.moodTrack.setPointerCapture(e.pointerId);
    } catch (_) {}
    applyMoodFromClientY(e.clientY);
  });

  ui.moodTrack.addEventListener('pointermove', (e) => {
    if (!moodDragging || e.pointerId !== moodPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyMoodFromClientY(e.clientY);
  });

  const endMoodDrag = (e) => {
    if (!moodDragging || (moodPointerId !== null && e.pointerId !== moodPointerId)) return;
    moodDragging = false;
    ui.moodTrack.classList.remove('is-dragging');
    try {
      if (moodPointerId !== null && ui.moodTrack.hasPointerCapture(moodPointerId)) {
        ui.moodTrack.releasePointerCapture(moodPointerId);
      }
    } catch (_) {}
    moodPointerId = null;
  };

  ui.moodTrack.addEventListener('pointerup', endMoodDrag);
  ui.moodTrack.addEventListener('pointercancel', endMoodDrag);

  ui.moodTrack.addEventListener('keydown', (e) => {
    let delta = 0;
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') delta = 5;
    else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') delta = -5;
    else if (e.key === 'PageUp') delta = 15;
    else if (e.key === 'PageDown') delta = -15;
    else if (e.key === 'Home') { setMoodDirect(1); e.preventDefault(); return; }
    else if (e.key === 'End') { setMoodDirect(100); e.preventDefault(); return; }
    if (delta !== 0) {
      e.preventDefault();
      setMoodDirect(state.mood + delta);
    }
  });
}

if (ui.btnOutfit) {
  ui.btnOutfit.addEventListener('click', () => {
    setOutfitDrawerOpen(!state.outfitDrawerOpen);
  });
}

if (ui.btnOutfitAllOn) {
  ui.btnOutfitAllOn.addEventListener('click', () => {
    setAllOutfitPieces(true, true);
  });
}

if (ui.btnOutfitAllOff) {
  ui.btnOutfitAllOff.addEventListener('click', () => {
    setAllOutfitPieces(false, true);
  });
}

if (ui.btnOutfitClose) {
  ui.btnOutfitClose.addEventListener('click', () => {
    setOutfitDrawerOpen(false);
  });
}

if (ui.btnPoseDrawer) {
  ui.btnPoseDrawer.addEventListener('click', () => {
    setPoseDrawerOpen(!poseDrawerState.open);
  });
}

if (ui.btnCameraDrawer) {
  ui.btnCameraDrawer.addEventListener('click', () => {
    setCameraDrawerOpen(!camPresetState.drawerOpen);
  });
}

if (ui.camTabBtns) {
  ui.camTabBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setCameraDrawerTab(btn.dataset.camTab);
    });
  });
}

if (ui.btnHideUi) {
  ui.btnHideUi.addEventListener('click', () => {
    setCleanCaptureMode(!camPresetState.cleanMode);
  });
}

if (ui.camAngleBtns) {
  ui.camAngleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const angKey = btn.dataset.angle;
      if (angKey && CAM_ANGLES[angKey]) {
        applyCameraPreset(camPresetState.focusKey, angKey);
      }
    });
  });
}

if (ui.camFocusBtns) {
  ui.camFocusBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const focKey = btn.dataset.focus;
      if (!focKey) return;
      // หากอยู่ด้านหน้าแล้วกดดู "ตูด" ให้สลับองศาเป็น "หลังเฉียง" อัตโนมัติเพื่อความสะดวก
      const nextAngle = (focKey === 'glutes' && camPresetState.angleKey === 'front')
        ? 'backAngle'
        : camPresetState.angleKey;
      applyCameraPreset(focKey, nextAngle);
    });
  });
}

if (ui.btnCameraReset) {
  ui.btnCameraReset.addEventListener('click', () => {
    resetCameraPreset();
  });
}

if (ui.btnPoseReset) {
  ui.btnPoseReset.addEventListener('click', () => {
    if (state.isTransforming || (!state.activePose && state.tongueMode === 'none')) return;
    state.activePose = null;
    state.tongueMode = 'none';
    if (charStates[state.activeChar]) charStates[state.activeChar].tongueMode = 'none';
    state.currentAnim = 'idle';
    state.expression = state.form === 'mask' ? 'smirk' : 'neutral';
    spawnFloatingSFX('พักท่า~ ✨', state.form === 'mask' ? 'sfx-mask' : '');
    updateHUD(0);
  });
}

if (ui.tongueBtns) {
  const TONGUE_SFX = {
    playful: 'แบร่~ 😛',
    seductive: 'แผล็บ~ 👅',
    hungry: 'แผล็บๆ~ 🤤'
  };
  ui.tongueBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.isTransforming) return;
      const modeKey = btn.dataset.tongue;
      if (!modeKey) return;
      const nextMode = state.tongueMode === modeKey ? 'none' : modeKey;
      state.tongueMode = nextMode;
      if (charStates[state.activeChar]) charStates[state.activeChar].tongueMode = nextMode;
      const sfxVariant = state.form === 'mask' ? 'sfx-mask' : '';
      spawnFloatingSFX(nextMode === 'none' ? 'เก็บลิ้น~ ✨' : (TONGUE_SFX[nextMode] || 'แผล็บ~ 👅'), sfxVariant);
      updateHUD(0);
    });
  });
}

ui.btnMask.addEventListener('click', () => {
  if (state.isTransforming) return;
  startMaskTransformation(state.form === 'normal' ? 1 : -1);
});

ui.actionBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (state.isTransforming) return;
    const poseKey = btn.dataset.action;
    if (state.activePose === poseKey) {
      state.activePose = null;
      state.currentAnim = 'idle';
      state.expression = state.form === 'mask' ? 'smirk' : 'neutral';
      spawnFloatingSFX('พักท่า~ ✨', state.form === 'mask' ? 'sfx-mask' : '');
      updateHUD(0);
      return;
    }
    triggerInteraction(poseKey);
  });
});

window.addEventListener('pointermove', (e) => {
  state.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  state.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

const raycaster = new THREE.Raycaster();
const pointerDownPos = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.isTransforming || state.story.active) return;
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 8) return;

  const tapNDC = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(tapNDC, camera);
  const hits = raycaster.intersectObjects(hitTargets, false);
  if (hits.length > 0) {
    const zone = hits[0].object.userData.hitZone;
    if (zone) triggerInteraction(zone);
  } else {
    // แตะพื้นที่ว่างบน Canvas -> พับปิด Drawer ทั้งหมดโดยอัตโนมัติ
    if (state.outfitDrawerOpen || poseDrawerState.open || camPresetState.drawerOpen || inspectState.drawerOpen) {
      setOutfitDrawerOpen(false);
      setPoseDrawerOpen(false);
      setCameraDrawerOpen(false);
      setInspectDrawerOpen(false);
    }
  }
});

// ======================================================
// 8.5 แผงตรวจโมเดล Inspect (Focus, 6 มุมมาตรฐาน, Turntable, 6-View PNG, Morph Scrubber)
// ======================================================
const INSPECT_ANGLES = [
  { key: 'front',    az: 0,   elev: 4,   label: 'Front 0°' },
  { key: 'left45',   az: 45,  elev: 5,   label: '3/4 Left 45°' },
  { key: 'left90',   az: 90,  elev: 3,   label: 'Side Profile 90°' },
  { key: 'back180',  az: 180, elev: 4,   label: 'Back / Nape 180°' },
  { key: 'lowChin',  az: 16,  elev: -26, label: 'Low Chin-Neck' },
  { key: 'topCrown', az: 0,   elev: 62,  label: 'Top / Crown' }
];
const INSPECT_ANGLE_MAP = Object.fromEntries(INSPECT_ANGLES.map((a) => [a.key, a]));

const inspectState = {
  drawerOpen: false,
  focusMode: 'head',      // 'head' | 'full'
  angleKey: 'front',
  turntableActive: false,
  turntableSecPerRev: 12, // 12 | 18
  capturing: false,
  recording: false,
  recordAbort: false
};

const inspectUI = {
  drawer: document.getElementById('inspect-drawer'),
  btnDrawer: document.getElementById('btn-inspect-drawer'),
  focusBtns: document.querySelectorAll('.inspect-focus-btn'),
  angleBtns: document.querySelectorAll('.inspect-angle-btn'),
  btnTurntable: document.getElementById('btn-inspect-turntable'),
  speedBtns: document.querySelectorAll('.inspect-speed-btn'),
  btnCapture: document.getElementById('btn-inspect-capture'),
  btnRecordVideo: document.getElementById('btn-inspect-record-video'),
  btnHideHair: document.getElementById('btn-inspect-hide-hair'),
  btnHideEyes: document.getElementById('btn-inspect-hide-eyes'),
  btnClayMode: document.getElementById('btn-inspect-clay-mode'),
  morphSlider: document.getElementById('inspect-morph-slider'),
  morphVal: document.getElementById('inspect-morph-val'),
  morphQuickBtns: document.querySelectorAll('.inspect-morph-quick'),
  btnMorphLive: document.getElementById('btn-inspect-morph-live')
};

const _inspectBoneA = new THREE.Vector3();
const _inspectBoneB = new THREE.Vector3();
const _inspectTurnOffset = new THREE.Vector3();

function updateInspectUI() {
  if (inspectUI.focusBtns) {
    inspectUI.focusBtns.forEach((b) => b.classList.toggle('active', b.dataset.inspectFocus === inspectState.focusMode));
  }
  if (inspectUI.angleBtns) {
    inspectUI.angleBtns.forEach((b) => b.classList.toggle('active', b.dataset.inspectAngle === inspectState.angleKey));
  }
  if (inspectUI.btnTurntable) {
    inspectUI.btnTurntable.classList.toggle('active', inspectState.turntableActive);
    inspectUI.btnTurntable.setAttribute('aria-pressed', inspectState.turntableActive ? 'true' : 'false');
  }
  if (inspectUI.speedBtns) {
    inspectUI.speedBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.inspectSpeed) === inspectState.turntableSecPerRev));
  }
  if (inspectUI.btnHideHair) {
    const hidden = !!state.inspectHideHair;
    inspectUI.btnHideHair.classList.toggle('active', hidden);
    inspectUI.btnHideHair.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    inspectUI.btnHideHair.textContent = hidden ? '🙈 ซ่อนผมชั่วคราว (เปิดอยู่)' : '💇 ซ่อนผมชั่วคราว (ปิดอยู่)';
  }
  if (inspectUI.btnHideEyes) {
    const hideEyes = !!state.hideNormalEyes;
    inspectUI.btnHideEyes.classList.toggle('active', hideEyes);
    inspectUI.btnHideEyes.setAttribute('aria-pressed', hideEyes ? 'true' : 'false');
    inspectUI.btnHideEyes.textContent = hideEyes ? '👁️ ซ่อนตา (เปิด)' : '👁️ ซ่อนตา (ปิด)';
  }
  if (inspectUI.btnClayMode) {
    const clay = !!state.socketClayMode;
    inspectUI.btnClayMode.classList.toggle('active', clay);
    inspectUI.btnClayMode.setAttribute('aria-pressed', clay ? 'true' : 'false');
    inspectUI.btnClayMode.textContent = clay ? '🗿 ผิวปูน (เปิด)' : '🗿 ผิวปูน (ปิด)';
  }
}

function setInspectDrawerOpen(open) {
  inspectState.drawerOpen = !!open;
  if (inspectState.drawerOpen) {
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (poseDrawerState.open) setPoseDrawerOpen(false);
    if (camPresetState.drawerOpen) setCameraDrawerOpen(false);
  }
  if (inspectUI.drawer) {
    inspectUI.drawer.classList.toggle('open', inspectState.drawerOpen);
    inspectUI.drawer.setAttribute('aria-hidden', inspectState.drawerOpen ? 'false' : 'true');
  }
  if (inspectUI.btnDrawer) {
    inspectUI.btnDrawer.classList.toggle('open', inspectState.drawerOpen);
    inspectUI.btnDrawer.setAttribute('aria-expanded', inspectState.drawerOpen ? 'true' : 'false');
  }
  updateInspectUI();
}

function stopInspectTurntable() {
  if (!inspectState.turntableActive) return;
  inspectState.turntableActive = false;
  updateInspectUI();
}

function computeInspectCameraPose(focusMode, angleKey, aspectOverride = null) {
  const curM = getMannequin();
  const aspect = aspectOverride || (window.innerWidth / Math.max(1, window.innerHeight));
  const narrowScale = aspect < 0.75 ? 1.12 : 1.0;
  const angDef = INSPECT_ANGLE_MAP[angleKey] || INSPECT_ANGLES[0];

  const initFrame = getInitialCameraFraming();
  const target = initFrame.target.clone();
  let dist = aspectOverride ? 4.35 : initFrame.dist;

  if (curM && curM.rig && curM.rig.joints) {
    if (curM.root) curM.root.updateMatrixWorld(true);
    const j = curM.rig.joints;
    const getW = (bone, out) => (bone ? bone.getWorldPosition(out) : out.set(0, 0.86, 0));

    if (focusMode === 'head') {
      getW(j.neck, _inspectBoneA);
      getW(j.head, _inspectBoneB);
      target.lerpVectors(_inspectBoneA, _inspectBoneB, 0.58);
      target.y += 0.015;
      dist = 0.56 * narrowScale;
    } else {
      getW(j.hips, _inspectBoneA);
      target.set(_inspectBoneA.x, clamp(_inspectBoneA.y + 0.03, 0.45, 0.92), _inspectBoneA.z);
      dist = aspectOverride ? 3.95 : initFrame.dist;
    }
  }

  const azRad = THREE.MathUtils.degToRad(angDef.az);
  const elevRad = THREE.MathUtils.degToRad(angDef.elev);
  const cosE = Math.cos(elevRad);
  const pos = new THREE.Vector3(
    target.x + dist * cosE * Math.sin(azRad),
    Math.max(0.04, target.y + dist * Math.sin(elevRad)),
    target.z + dist * cosE * Math.cos(azRad)
  );
  return { pos, target };
}

function applyInspectCameraPreset(angleKey = inspectState.angleKey) {
  inspectState.angleKey = angleKey;
  stopInspectTurntable();
  const { pos, target } = computeInspectCameraPose(inspectState.focusMode, angleKey);
  camPresetAnim.targetPos.copy(pos);
  camPresetAnim.targetLook.copy(target);
  camPresetAnim.active = true;
  updateInspectUI();
}

function updateInspectTurntable(dt) {
  if (!inspectState.turntableActive || camPresetAnim.active) return;
  const omega = (Math.PI * 2) / Math.max(4, inspectState.turntableSecPerRev);
  const dTheta = omega * dt;
  const cosT = Math.cos(dTheta);
  const sinT = Math.sin(dTheta);
  _inspectTurnOffset.copy(camera.position).sub(controls.target);
  const nx = _inspectTurnOffset.x * cosT + _inspectTurnOffset.z * sinT;
  const nz = -_inspectTurnOffset.x * sinT + _inspectTurnOffset.z * cosT;
  _inspectTurnOffset.x = nx;
  _inspectTurnOffset.z = nz;
  camera.position.copy(controls.target).add(_inspectTurnOffset);
  camera.lookAt(controls.target);
}

function getInspectMorphPercent() {
  if (state.inspectMorphScrub !== null && state.inspectMorphScrub !== undefined) {
    return Math.round(clamp(state.inspectMorphScrub, 0, 1) * 100);
  }
  return Math.round(clamp(state.morphCurrent || 0, 0, 1) * 100);
}

function syncInspectMorphUI() {
  const isScrub = state.inspectMorphScrub !== null && state.inspectMorphScrub !== undefined;
  const pct = getInspectMorphPercent();
  if (inspectUI.morphSlider && Number(inspectUI.morphSlider.value) !== pct) {
    inspectUI.morphSlider.value = String(pct);
  }
  if (inspectUI.morphVal) {
    inspectUI.morphVal.textContent = isScrub ? `Frozen ${pct}%` : `Live (${pct}%)`;
  }
  if (inspectUI.morphQuickBtns) {
    inspectUI.morphQuickBtns.forEach((b) => {
      b.classList.toggle('active', isScrub && Number(b.dataset.inspectMorph) === pct);
    });
  }
}

function setInspectMorphScrub(percent) {
  const p = clamp(Math.round(Number(percent) || 0), 0, 100);
  state.inspectMorphScrub = p / 100;
  syncInspectMorphUI();
}

function restoreInspectMorphLive() {
  state.inspectMorphScrub = null;
  state.isTransforming = false;
  const isMask = state.form === 'mask';
  state.morphCurrent = isMask ? 1 : 0;
  state.faceMorphCurrent = isMask ? 1 : 0;
  state.headGeomMorph = isMask ? 1 : 0;
  state.lipReveal = 1.0;
  state.shellVisible = false;
  syncInspectMorphUI();
}

function captureInspect6Views() {
  if (inspectState.capturing) return;
  inspectState.capturing = true;
  if (inspectUI.btnCapture) inspectUI.btnCapture.disabled = true;

  const prevPos = camera.position.clone();
  const prevTarget = controls.target.clone();
  const prevAspect = camera.aspect;
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevAnimActive = camPresetAnim.active;
  const prevTurntable = inspectState.turntableActive;

  camPresetAnim.active = false;
  inspectState.turntableActive = false;

  try {
    const cellW = 640;
    const cellH = 640;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = cellW * 3;  // 1920
    outCanvas.height = cellH * 2; // 1280
    const ctx = outCanvas.getContext('2d');
    ctx.fillStyle = '#0f1218';
    ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    // เรนเดอร์แบบจัตุรัส 1:1 ชั่วคราวเพื่อรักษาอัตราส่วนไม่ยืดเบี้ยว
    camera.aspect = 1.0;
    camera.updateProjectionMatrix();
    renderer.setSize(cellW, cellH, false);

    const charDef = CHARACTERS[state.activeChar];
    const charLabel = (charDef && charDef.label) ? charDef.label : state.activeChar;
    const morphPct = getInspectMorphPercent();
    const focusTag = inspectState.focusMode === 'head' ? 'head' : 'body';

    INSPECT_ANGLES.forEach((ang, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const dx = col * cellW;
      const dy = row * cellH;

      const { pos, target } = computeInspectCameraPose(inspectState.focusMode, ang.key, 1.0);
      camera.position.copy(pos);
      controls.target.copy(target);
      camera.lookAt(target);
      camera.updateMatrixWorld(true);

      // เรียก render ทันทีก่อน drawImage เพื่อป้องกันภาพดำจาก WebGL buffer
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, dx, dy, cellW, cellH);

      // ป้ายชื่อมุมตัวอักษรคมชัดมุมซ้ายบนของแต่ละช่อง
      const badgeText = `${ang.label}  |  ${charLabel}  |  Morph ${morphPct}%`;
      ctx.font = '600 18px system-ui, -apple-system, "Segoe UI", sans-serif';
      const textW = ctx.measureText(badgeText).width;
      const padX = 12;
      const boxH = 30;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.fillRect(dx + 10, dy + 10, textW + padX * 2, boxH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dx + 10, dy + 10, textW + padX * 2, boxH);
      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, dx + 10 + padX, dy + 10 + boxH * 0.5);
    });

    // เส้นแบ่งช่องบางๆ
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cellW, 0); ctx.lineTo(cellW, outCanvas.height);
    ctx.moveTo(cellW * 2, 0); ctx.lineTo(cellW * 2, outCanvas.height);
    ctx.moveTo(0, cellH); ctx.lineTo(outCanvas.width, cellH);
    ctx.stroke();

    const safeChar = String(state.activeChar || 'char').replace(/[^a-z0-9_-]/gi, '');
    const fileName = `inspect-${focusTag}-${safeChar}-morph${morphPct}.png`;
    const link = document.createElement('a');
    link.download = fileName;
    link.href = outCanvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    // คืนตำแหน่งกล้องและขนาด Renderer กลับจุดเดิมทันที
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    renderer.setSize(prevSize.x, prevSize.y, false);
    camera.position.copy(prevPos);
    controls.target.copy(prevTarget);
    controls.update();
    camPresetAnim.active = prevAnimActive;
    inspectState.turntableActive = prevTurntable;
    renderer.render(scene, camera);
    inspectState.capturing = false;
    if (inspectUI.btnCapture) inspectUI.btnCapture.disabled = false;
    updateInspectUI();
  }
}

async function patchWebmDuration(blob, durationMs) {
  try {
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const findSeq = (seq, start, limit) => {
      const end = Math.min(bytes.length - seq.length, limit);
      for (let i = start; i <= end; i++) {
        let ok = true;
        for (let j = 0; j < seq.length; j++) {
          if (bytes[i + j] !== seq[j]) { ok = false; break; }
        }
        if (ok) return i;
      }
      return -1;
    };
    const readVint = (pos, isId = false) => {
      if (pos >= bytes.length) return null;
      const b0 = bytes[pos];
      if (b0 === 0) return null;
      let mask = 0x80, len = 1;
      while (len <= 8 && (b0 & mask) === 0) { mask >>= 1; len++; }
      if (len > 8 || pos + len > bytes.length) return null;
      if (isId) {
        let id = 0;
        for (let i = 0; i < len; i++) id = id * 256 + bytes[pos + i];
        return { value: id, len };
      }
      let val = b0 & (mask - 1);
      let allOnes = val === (mask - 1);
      for (let i = 1; i < len; i++) {
        val = val * 256 + bytes[pos + i];
        if (bytes[pos + i] !== 0xff) allOnes = false;
      }
      return { value: val, len, isUnknown: allOnes };
    };
    const encodeVintSize = (val, minLen = 1) => {
      let len = Math.max(1, minLen);
      while (len < 8 && val >= Math.pow(2, 7 * len) - 1) len++;
      const out = new Uint8Array(len);
      let rem = Math.floor(val);
      for (let i = len - 1; i >= 0; i--) {
        out[i] = rem & 0xff;
        rem = Math.floor(rem / 256);
      }
      out[0] |= (0x80 >> (len - 1));
      return out;
    };

    const segPos = findSeq([0x18, 0x53, 0x80, 0x67], 0, 256);
    const segSizePos = segPos >= 0 ? segPos + 4 : -1;
    const segSizeInfo = segSizePos >= 0 ? readVint(segSizePos, false) : null;
    const infoSearchStart = (segSizeInfo && segSizePos >= 0) ? segSizePos + segSizeInfo.len : 0;
    const infoPos = findSeq([0x15, 0x49, 0xa9, 0x66], infoSearchStart, 65536);
    if (infoPos < 0) return blob;

    const infoSizePos = infoPos + 4;
    const infoSizeInfo = readVint(infoSizePos, false);
    if (!infoSizeInfo || infoSizeInfo.isUnknown) return blob;

    const infoDataStart = infoSizePos + infoSizeInfo.len;
    const infoDataEnd = infoDataStart + infoSizeInfo.value;
    if (infoDataEnd > bytes.length) return blob;

    let tcScale = 1000000;
    let p = infoDataStart;
    while (p < infoDataEnd) {
      const idInfo = readVint(p, true);
      if (!idInfo) break;
      const szInfo = readVint(p + idInfo.len, false);
      if (!szInfo || szInfo.isUnknown) break;
      const dataStart = p + idInfo.len + szInfo.len;
      const dataEnd = dataStart + szInfo.value;
      if (dataEnd > infoDataEnd) break;
      if (idInfo.value === 0x4489) return blob; // Duration already present
      if (idInfo.value === 0x2ad7b1 && szInfo.value > 0 && szInfo.value <= 8) {
        let sc = 0;
        for (let k = 0; k < szInfo.value; k++) sc = sc * 256 + bytes[dataStart + k];
        if (sc > 0) tcScale = sc;
      }
      p = dataEnd;
    }

    const durationTicks = (Math.max(1, durationMs) * 1000000) / tcScale;
    const durElem = new Uint8Array(11);
    durElem[0] = 0x44;
    durElem[1] = 0x89;
    durElem[2] = 0x88;
    new DataView(durElem.buffer).setFloat64(3, durationTicks, false);

    const newInfoSize = infoSizeInfo.value + durElem.length;
    const newInfoVint = encodeVintSize(newInfoSize, infoSizeInfo.len);
    const infoDelta = durElem.length + (newInfoVint.length - infoSizeInfo.len);

    const patchSeg = !!(segSizeInfo && !segSizeInfo.isUnknown && segSizePos < infoPos);
    const newSegVint = patchSeg ? encodeVintSize(segSizeInfo.value + infoDelta, segSizeInfo.len) : null;
    const segLenDelta = patchSeg ? (newSegVint.length - segSizeInfo.len) : 0;

    const out = new Uint8Array(bytes.length + infoDelta + segLenDelta);
    let w = 0;
    if (patchSeg) {
      out.set(bytes.subarray(0, segSizePos), w); w += segSizePos;
      out.set(newSegVint, w); w += newSegVint.length;
      const midStart = segSizePos + segSizeInfo.len;
      out.set(bytes.subarray(midStart, infoSizePos), w); w += (infoSizePos - midStart);
    } else {
      out.set(bytes.subarray(0, infoSizePos), w); w += infoSizePos;
    }
    out.set(newInfoVint, w); w += newInfoVint.length;
    out.set(bytes.subarray(infoDataStart, infoDataEnd), w); w += (infoDataEnd - infoDataStart);
    out.set(durElem, w); w += durElem.length;
    out.set(bytes.subarray(infoDataEnd), w);

    return new Blob([out], { type: blob.type || 'video/webm' });
  } catch {
    return blob;
  }
}

async function recordInspectTurnaroundVideo() {
  if (inspectState.recording) {
    inspectState.recordAbort = true;
    return;
  }
  if (inspectState.capturing) return;
  if (typeof MediaRecorder === 'undefined' || typeof HTMLCanvasElement === 'undefined' || typeof HTMLCanvasElement.prototype.captureStream !== 'function') {
    window.alert('เบราว์เซอร์นี้ไม่รองรับการอัดวิดีโอจาก Canvas (MediaRecorder)');
    return;
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm'
  ];
  const mimeType = mimeCandidates.find((m) => typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(m)) || '';

  inspectState.recording = true;
  inspectState.recordAbort = false;
  if (inspectUI.btnCapture) inspectUI.btnCapture.disabled = true;
  if (inspectUI.btnRecordVideo) {
    inspectUI.btnRecordVideo.classList.add('is-recording');
    inspectUI.btnRecordVideo.textContent = '🔴 กำลังอัด 0%... (แตะเพื่อหยุด)';
  }

  const prevPos = camera.position.clone();
  const prevTarget = controls.target.clone();
  const prevAspect = camera.aspect;
  const prevSize = new THREE.Vector2();
  renderer.getSize(prevSize);
  const prevAnimActive = camPresetAnim.active;
  const prevTurntable = inspectState.turntableActive;
  const prevControlsEnabled = controls.enabled;

  camPresetAnim.active = false;
  inspectState.turntableActive = false;
  controls.enabled = false;

  let stream = null;
  try {
    const vidSize = 720;
    const vidCanvas = document.createElement('canvas');
    vidCanvas.width = vidSize;
    vidCanvas.height = vidSize;
    const ctx = vidCanvas.getContext('2d');

    camera.aspect = 1.0;
    camera.updateProjectionMatrix();
    renderer.setSize(vidSize, vidSize, false);

    const charDef = CHARACTERS[state.activeChar];
    const charLabel = (charDef && charDef.label) ? charDef.label : state.activeChar;
    const morphPct = getInspectMorphPercent();
    const focusTag = inspectState.focusMode === 'head' ? 'head' : 'body';

    stream = vidCanvas.captureStream(30);
    const recOpts = mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : { videoBitsPerSecond: 3500000 };
    const recorder = new MediaRecorder(stream, recOpts);
    const chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };
    const stoppedPromise = new Promise((resolve) => {
      recorder.onstop = resolve;
    });

    const totalSec = 10.5;
    const phase1End = 6.0;
    const phase2End = 6.7;
    const smoothstep01 = (x) => {
      const c = clamp(x, 0, 1);
      return c * c * (3 - 2 * c);
    };

    const renderVideoFrame = (elapsedSec) => {
      let azDeg = 0;
      let elevDeg = 3;
      if (elapsedSec <= phase1End) {
        const u = clamp(elapsedSec / phase1End, 0, 1);
        azDeg = u * 360;
        elevDeg = 3;
      } else if (elapsedSec <= phase2End) {
        const s = smoothstep01((elapsedSec - phase1End) / (phase2End - phase1End));
        azDeg = -65 * s;
        elevDeg = 3 + (-24 - 3) * s;
      } else {
        const u = clamp((elapsedSec - phase2End) / (totalSec - phase2End), 0, 1);
        azDeg = -65 + 130 * u;
        elevDeg = -24;
      }

      const basePose = computeInspectCameraPose(inspectState.focusMode, 'front', 1.0);
      const dist = basePose.pos.distanceTo(basePose.target);
      const azRad = THREE.MathUtils.degToRad(azDeg);
      const elevRad = THREE.MathUtils.degToRad(elevDeg);
      const cosE = Math.cos(elevRad);
      camera.position.set(
        basePose.target.x + dist * cosE * Math.sin(azRad),
        Math.max(0.04, basePose.target.y + dist * Math.sin(elevRad)),
        basePose.target.z + dist * cosE * Math.cos(azRad)
      );
      controls.target.copy(basePose.target);
      camera.lookAt(basePose.target);
      camera.updateMatrixWorld(true);

      renderer.render(scene, camera);
      ctx.fillStyle = '#0f1218';
      ctx.fillRect(0, 0, vidSize, vidSize);
      ctx.drawImage(renderer.domElement, 0, 0, vidSize, vidSize);

      const azDisp = Math.round(azDeg);
      const elevDisp = Math.round(elevDeg);
      const elevSign = elevDisp >= 0 ? `+${elevDisp}` : `${elevDisp}`;
      const badgeText = `Az ${azDisp}° / Elev ${elevSign}°  |  ${charLabel}  |  Morph ${morphPct}%`;
      ctx.font = '600 18px system-ui, -apple-system, "Segoe UI", sans-serif';
      const textW = ctx.measureText(badgeText).width;
      const padX = 12;
      const boxH = 30;
      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      ctx.fillRect(12, 12, textW + padX * 2, boxH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(12, 12, textW + padX * 2, boxH);
      ctx.fillStyle = '#f8fafc';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, 12 + padX, 12 + boxH * 0.5);
    };

    renderVideoFrame(0);
    recorder.start(250);
    const startMs = performance.now();

    await new Promise((resolve) => {
      const step = () => {
        const elapsedSec = (performance.now() - startMs) * 0.001;
        if (inspectState.recordAbort || elapsedSec >= totalSec) {
          if (!inspectState.recordAbort) renderVideoFrame(totalSec);
          resolve();
          return;
        }
        renderVideoFrame(elapsedSec);
        const pct = Math.min(99, Math.round((elapsedSec / totalSec) * 100));
        if (inspectUI.btnRecordVideo) {
          inspectUI.btnRecordVideo.textContent = `🔴 กำลังอัด ${pct}%... (แตะเพื่อหยุด)`;
        }
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });

    const actualDurationMs = Math.max(500, performance.now() - startMs);
    if (recorder.state !== 'inactive') {
      recorder.stop();
      await stoppedPromise;
    }

    if (!inspectState.recordAbort && chunks.length > 0) {
      const isMp4 = mimeType.includes('mp4');
      const rawBlob = new Blob(chunks, { type: mimeType || (isMp4 ? 'video/mp4' : 'video/webm') });
      const finalBlob = isMp4 ? rawBlob : await patchWebmDuration(rawBlob, actualDurationMs);
      const url = URL.createObjectURL(finalBlob);
      const safeChar = String(state.activeChar || 'char').replace(/[^a-z0-9_-]/gi, '');
      const ext = isMp4 ? 'mp4' : 'webm';
      const fileName = `inspect-video-${focusTag}-${safeChar}-morph${morphPct}.${ext}`;
      const link = document.createElement('a');
      link.download = fileName;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    }
  } finally {
    if (stream) {
      stream.getTracks().forEach((tr) => tr.stop());
    }
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    renderer.setSize(prevSize.x, prevSize.y, false);
    camera.position.copy(prevPos);
    controls.target.copy(prevTarget);
    controls.enabled = prevControlsEnabled;
    controls.update();
    camPresetAnim.active = prevAnimActive;
    inspectState.turntableActive = prevTurntable;
    renderer.render(scene, camera);
    inspectState.recording = false;
    inspectState.recordAbort = false;
    if (inspectUI.btnCapture) inspectUI.btnCapture.disabled = false;
    if (inspectUI.btnRecordVideo) {
      inspectUI.btnRecordVideo.classList.remove('is-recording');
      inspectUI.btnRecordVideo.textContent = '🎥 อัดวิดีโอตรวจรอบหัว (10 วิ)';
    }
    updateInspectUI();
  }
}

if (inspectUI.btnDrawer) {
  inspectUI.btnDrawer.addEventListener('click', () => {
    setInspectDrawerOpen(!inspectState.drawerOpen);
  });
}

if (inspectUI.focusBtns) {
  inspectUI.focusBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextFocus = btn.dataset.inspectFocus === 'full' ? 'full' : 'head';
      inspectState.focusMode = nextFocus;
      applyInspectCameraPreset(inspectState.angleKey);
    });
  });
}

if (inspectUI.angleBtns) {
  inspectUI.angleBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const angKey = btn.dataset.inspectAngle || 'front';
      applyInspectCameraPreset(angKey);
    });
  });
}

if (inspectUI.btnTurntable) {
  inspectUI.btnTurntable.addEventListener('click', () => {
    inspectState.turntableActive = !inspectState.turntableActive;
    if (inspectState.turntableActive) {
      camPresetAnim.active = false;
      const { target } = computeInspectCameraPose(inspectState.focusMode, inspectState.angleKey);
      controls.target.copy(target);
      controls.update();
    }
    updateInspectUI();
  });
}

if (inspectUI.speedBtns) {
  inspectUI.speedBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = Number(btn.dataset.inspectSpeed);
      inspectState.turntableSecPerRev = sec === 18 ? 18 : 12;
      updateInspectUI();
    });
  });
}

if (inspectUI.btnCapture) {
  inspectUI.btnCapture.addEventListener('click', () => {
    captureInspect6Views();
  });
}

if (inspectUI.btnRecordVideo) {
  inspectUI.btnRecordVideo.addEventListener('click', () => {
    recordInspectTurnaroundVideo();
  });
}

if (inspectUI.btnHideHair) {
  inspectUI.btnHideHair.addEventListener('click', () => {
    state.inspectHideHair = !state.inspectHideHair;
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    updateInspectUI();
    renderer.render(scene, camera);
  });
}

if (inspectUI.btnHideEyes) {
  inspectUI.btnHideEyes.addEventListener('click', () => {
    state.hideNormalEyes = !state.hideNormalEyes;
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    applyExpression(0);
    updateInspectUI();
    renderer.render(scene, camera);
  });
}

if (inspectUI.btnClayMode) {
  inspectUI.btnClayMode.addEventListener('click', () => {
    state.socketClayMode = !state.socketClayMode;
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    updateInspectUI();
    renderer.render(scene, camera);
  });
}

if (inspectUI.morphSlider) {
  inspectUI.morphSlider.addEventListener('input', (e) => {
    setInspectMorphScrub(e.target.value);
  });
}

if (inspectUI.morphQuickBtns) {
  inspectUI.morphQuickBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      setInspectMorphScrub(btn.dataset.inspectMorph);
    });
  });
}

if (inspectUI.btnMorphLive) {
  inspectUI.btnMorphLive.addEventListener('click', () => {
    restoreInspectMorphLive();
  });
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
});

// ล็อกคุณภาพเรนเดอร์มาตรฐาน (Shadow 2048, DPR<=2.0)
applyFixedRenderQuality();

// ======================================================
// 9. ลูปแสดงผลหลัก 60 FPS (ใช้ performance.now แทน THREE.Clock ที่ Deprecated)
// ======================================================
let lastFrameMs = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const nowMs = performance.now();
  const rawDt = (nowMs - lastFrameMs) * 0.001;
  const dt = Number.isFinite(rawDt) && rawDt > 0.0001 ? clamp(rawDt, 0.0001, 0.05) : 0.016;
  lastFrameMs = nowMs;
  const t = nowMs * 0.001;

  if (!inspectState.recording) {
    updateCameraPresetAnim(dt);
    updateInspectTurntable(dt);
    controls.update();
    if (camera.position.y < 0.04) camera.position.y = 0.04;
  }

  const curMannequin = getMannequin();
  if (curMannequin) {
    updateTransformation(dt);
    if (inspectState.drawerOpen) syncInspectMorphUI();
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    if (curMannequin.leftPalmMesh && curMannequin.leftPalmMesh.morphTargetInfluences) {
      curMannequin.leftPalmMesh.morphTargetInfluences[0] = state.morphCurrent;
    }
    if (curMannequin.rightPalmMesh && curMannequin.rightPalmMesh.morphTargetInfluences) {
      curMannequin.rightPalmMesh.morphTargetInfluences[0] = state.morphCurrent;
    }
    applyExpression(t);
    applySkeletonPoseAndMaskProp(t, dt);

    if (contactShadowMesh) {
      contactShadowMesh.position.x = curMannequin.root.position.x;
      contactShadowMesh.position.z = curMannequin.root.position.z;
    }

    if (state.outfitDrawerOpen) {
      curMannequin.root.updateMatrixWorld(true);
      updateOutfitCalloutPositions();
    }
  }

  renderer.render(scene, camera);
}

animate();
