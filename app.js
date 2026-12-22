import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

import {
  loadCharactersConfig,
  getCharactersConfig,
  getCharacterList,
  getCharacterConfig
} from './src/characters-config.js';
import {
  loadCharacterBundle,
  disposeCharacterBundle
} from './src/glb-loader.js';
import { createTransformController } from './src/transform-controller.js';
import { createAuto360Recorder, createFreeCameraRecorder } from './src/video-recorder.js';
import { createBoneManipulator } from './src/bone-manipulator.js';
import { createRomInspector } from './src/rom-inspector.js';
import { computeAccurateMeshWorldBox } from './src/rig-adapter.js';
import { EXPRESSION_OPTIONS } from './src/expression-controller.js';
import { createNightLabController } from './src/night-lab-scene.js';
import { createStoryPlayer } from './src/story-scenes.js';

// ======================================================
// 1. Application State
// ======================================================
const COMPANION_KEYS = ['alone', 'husband', 'bestfriend'];
const COMPANION_DEFAULT = 'husband';
const COMPANION_STORAGE_KEY = 'maskViewer.companion';

function loadStoredCompanion() {
  try {
    const v = window.localStorage?.getItem(COMPANION_STORAGE_KEY);
    if (COMPANION_KEYS.includes(v)) return v;
  } catch (_) { /* localStorage unavailable */ }
  return COMPANION_DEFAULT;
}

const state = {
  companion: loadStoredCompanion(), // 'alone' | 'husband' | 'bestfriend'
  activeCharId: 'student_01',
  form: 'normal',        // 'normal' | 'mask'
  poseMode: 'idle',      // 'idle' | 'shy_cover' | 'confident_hips' | 'model_stretch' | 'kneeling_arch' | 'walk_loop' | 'rest'
  walkMode: false,       // Interactive Walk Mode (floor click/tap + WASD/Arrow keys)
  expression: 'normal',  // 'normal' | 'smile' | 'laugh' | 'tongue_tease' | 'tongue_hungry' | 'angry' | 'pout'
  mood: 50,
  inspectHideHair: false,
  inspectClayMode: false,
  inspectSkeleton: false,
  inspectAiSkeleton: false,
  responses: null,
  lastSpeechAt: 0,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0),
  sfxSideToggle: 1,
  speechSideToggle: -1,
  charMoods: {},
  bundle: null,          // currently loaded { charId, config, forms: { normal, mask } }
  loading: false
};

function clamp(x, a, b) {
  return x < a ? a : (x > b ? b : x);
}

function getActiveFormObj() {
  return state.bundle?.forms?.[state.form] || null;
}

function getActiveCharConfig() {
  return state.bundle?.config || getCharacterConfig(state.activeCharId);
}

// ======================================================
// 2. Three.js Scene, Studio PMREM Environment, Lights & Circular Stage
// ======================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / Math.max(1, window.innerHeight), 0.03, 100);
camera.updateProjectionMatrix();

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2.0));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.localClippingEnabled = true;
container.appendChild(renderer.domElement);

// Studio PMREM Environment Map (1024x512)
(function setupProceduralStudioEnvironment() {
  const ew = 1024;
  const eh = 512;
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
  scene.environmentIntensity = 0.78;
  equirectTex.dispose();
  pmrem.dispose();
})();

// Three-Point Studio Lights + Kicker + Magic Green Light
const ambientLight = new THREE.AmbientLight(0xfff1e4, 0.36);
scene.add(ambientLight);

const keyLight = new THREE.DirectionalLight(0xfff1de, 1.44);
keyLight.position.set(2.2, 4.1, 3.1);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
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
magicLight.position.set(0, 1.15, 0.85);
scene.add(magicLight);

// Circular Studio Stage (top surface sits cleanly at y = 0)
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
const stageTopTex = new THREE.CanvasTexture(stageTopCanvas);
stageTopTex.colorSpace = THREE.SRGBColorSpace;
stageTopTex.anisotropy = renderer.capabilities?.getMaxAnisotropy?.() || 8;

const stageSideMat = new THREE.MeshStandardMaterial({ color: 0x262024, roughness: 0.48, metalness: 0.24 });
const stageTopMat = new THREE.MeshStandardMaterial({ map: stageTopTex, roughness: 0.44, metalness: 0.08 });
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.52, 1.64, 0.064, 72),
  [stageSideMat, stageTopMat, stageSideMat]
);
floor.position.y = -0.032;
floor.receiveShadow = true;
scene.add(floor);

// Night Lab Scene Preset & 1-Shot Camera Flash Controller (Studio remains default)
const nightLabCtrl = createNightLabController({
  scene,
  renderer,
  studioFloor: floor,
  studioLights: {
    ambient: ambientLight,
    key: keyLight,
    fill: fillLight,
    rim: rimLight,
    kicker: sideKickerLight
  },
  flashOverlayEl: document.getElementById('camera-flash-overlay')
});

// Crisp Contact Shadow right under shoe soles at y = 0.0008 (prevents visual hovering)
const contactShadowCanvas = document.createElement('canvas');
contactShadowCanvas.width = 256;
contactShadowCanvas.height = 256;
const csCtx = contactShadowCanvas.getContext('2d');
const csGrad = csCtx.createRadialGradient(128, 128, 6, 128, 128, 128);
csGrad.addColorStop(0.00, 'rgba(4, 3, 5, 0.86)');
csGrad.addColorStop(0.28, 'rgba(8, 6, 8, 0.62)');
csGrad.addColorStop(0.58, 'rgba(14, 10, 12, 0.22)');
csGrad.addColorStop(1.00, 'rgba(20, 16, 18, 0.00)');
csCtx.fillStyle = csGrad;
csCtx.fillRect(0, 0, 256, 256);

const contactShadowTex = new THREE.CanvasTexture(contactShadowCanvas);
const contactShadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(0.76, 0.76),
  new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.88, depthWrite: false })
);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = 0.0008;
contactShadowMesh.renderOrder = 1;
scene.add(contactShadowMesh);

// Interactive Walk Mode target ring indicator on the stage floor (y = 0.004)
const walkTargetGroup = new THREE.Group();
walkTargetGroup.visible = false;
walkTargetGroup.position.y = 0.004;
const walkRingOuterMat = new THREE.MeshBasicMaterial({
  color: 0x34d399,
  transparent: true,
  opacity: 0.85,
  side: THREE.DoubleSide,
  depthWrite: false
});
const walkRingOuter = new THREE.Mesh(new THREE.RingGeometry(0.105, 0.14, 40), walkRingOuterMat);
walkRingOuter.rotation.x = -Math.PI / 2;
const walkRingInnerMat = new THREE.MeshBasicMaterial({
  color: 0x6ee7b7,
  transparent: true,
  opacity: 0.28,
  side: THREE.DoubleSide,
  depthWrite: false
});
const walkRingInner = new THREE.Mesh(new THREE.CircleGeometry(0.068, 32), walkRingInnerMat);
walkRingInner.rotation.x = -Math.PI / 2;
walkTargetGroup.add(walkRingOuter, walkRingInner);
walkTargetGroup.renderOrder = 2;
scene.add(walkTargetGroup);

// ======================================================
// 3. OrbitControls, Camera Presets & Inspect Camera
// ======================================================
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 0.22;
controls.maxDistance = 7.2;
controls.maxPolarAngle = Math.PI * 0.72;

function getInitialCameraFraming() {
  const aspect = camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
  if (aspect < 0.75) {
    return { pos: new THREE.Vector3(0, 0.92, 5.10), target: new THREE.Vector3(0, 0.84, 0), dist: 5.10 };
  }
  if (aspect < 1.1) {
    return { pos: new THREE.Vector3(0, 0.96, 4.55), target: new THREE.Vector3(0, 0.86, 0), dist: 4.55 };
  }
  return { pos: new THREE.Vector3(0, 0.98, 4.20), target: new THREE.Vector3(0, 0.88, 0), dist: 4.20 };
}

function setInitialCameraFraming() {
  const f = getInitialCameraFraming();
  camera.position.copy(f.pos);
  controls.target.copy(f.target);
  controls.update();
}
setInitialCameraFraming();

const CAM_ANGLES = {
  front:     { az: 0,   elev: 4,   label: 'หน้า 0°' },
  angle:     { az: 45,  elev: 5,   label: 'เฉียง 45°' },
  side:      { az: 90,  elev: 3,   label: 'ข้าง 90°' },
  backAngle: { az: 135, elev: 6,   label: 'หลังเฉียง 135°' },
  back:      { az: 180, elev: 4,   label: 'หลัง 180°' },
  top:       { az: 0,   elev: 60,  label: 'มุมบน' },
  low:       { az: 16,  elev: -24, label: 'เสยล่าง' }
};

const CAPTURE_6_KEYS = ['front', 'angle', 'side', 'back', 'low', 'top'];

const camPresetState = { angleKey: 'front', focusKey: 'full' };
const inspectState = { drawerOpen: false, turntableActive: false, turntableSecPerRev: 14 };
const drawerState = { outfitOpen: false, expressionOpen: false, poseOpen: false, aspectOpen: false };
const camPresetAnim = { active: false, targetPos: new THREE.Vector3(), targetLook: new THREE.Vector3() };
let isUserOrbitDragging = false;

controls.addEventListener('start', () => {
  camPresetAnim.active = false;
  isUserOrbitDragging = true;
});

controls.addEventListener('end', () => {
  isUserOrbitDragging = false;
});

const _tmpHeadPos = new THREE.Vector3();
const _tmpHipsPos = new THREE.Vector3();
const _turnOffset = new THREE.Vector3();

function getRealHeadTarget(out = new THREE.Vector3()) {
  const formObj = getActiveFormObj();
  if (formObj?.rig) {
    return formObj.rig.getHeadWorldPosition(out);
  }
  const h = getActiveCharConfig()?.targetHeight || 1.65;
  return out.set(0, h * 0.88, 0);
}

function getRealHipsTarget(out = new THREE.Vector3()) {
  const formObj = getActiveFormObj();
  if (formObj?.rig) {
    return formObj.rig.getHipsWorldPosition(out);
  }
  const h = getActiveCharConfig()?.targetHeight || 1.65;
  return out.set(0, h * 0.52, 0);
}

function getFocusTargetAndDist(focusKey = camPresetState.focusKey) {
  const aspect = camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
  const narrowScale = aspect < 0.75 ? 1.12 : 1.0;
  const initFrame = getInitialCameraFraming();
  const h = getActiveFormObj()?.totalHeight || 1.65;

  const target = initFrame.target.clone();
  let dist = initFrame.dist;

  switch (focusKey) {
    case 'face':
      getRealHeadTarget(target);
      dist = 0.54 * narrowScale;
      break;
    case 'upper':
      target.set(0, h * 0.72, 0);
      dist = 1.48 * narrowScale;
      break;
    case 'lower':
      getRealHipsTarget(target);
      dist = 1.72 * narrowScale;
      break;
    case 'feet':
      target.set(0, 0.14, 0);
      dist = 1.15 * narrowScale;
      break;
    case 'full':
    default:
      getRealHipsTarget(_tmpHipsPos);
      target.set(_tmpHipsPos.x, clamp(_tmpHipsPos.y, 0.65, 0.92), _tmpHipsPos.z);
      dist = initFrame.dist;
      break;
  }

  return { target, dist };
}

function computeCameraPoseFromTarget(target, dist, azDeg, elevDeg) {
  const azRad = THREE.MathUtils.degToRad(azDeg);
  const elevRad = THREE.MathUtils.degToRad(elevDeg);
  const cosE = Math.cos(elevRad);
  const pos = new THREE.Vector3(
    target.x + dist * cosE * Math.sin(azRad),
    Math.max(0.04, target.y + dist * Math.sin(elevRad)),
    target.z + dist * cosE * Math.cos(azRad)
  );
  return { pos, target: target.clone() };
}

function applyCameraPreset(focusKey = camPresetState.focusKey, angleKey = camPresetState.angleKey) {
  camPresetState.focusKey = focusKey;
  camPresetState.angleKey = angleKey;

  const ang = CAM_ANGLES[angleKey] || CAM_ANGLES.front;
  const { target, dist } = getFocusTargetAndDist(focusKey);
  const pose = computeCameraPoseFromTarget(target, dist, ang.az, ang.elev);
  camPresetAnim.targetPos.copy(pose.pos);
  camPresetAnim.targetLook.copy(pose.target);
  camPresetAnim.active = true;
  updateInspectUI();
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

function stopInspectTurntable() {
  if (!inspectState.turntableActive) return;
  inspectState.turntableActive = false;
  updateInspectUI();
}

function updateInspectTurntable(dt) {
  if (!inspectState.turntableActive || camPresetAnim.active || isUserOrbitDragging) return;
  const omega = (Math.PI * 2) / Math.max(6, inspectState.turntableSecPerRev);
  const dTheta = omega * dt;
  const cosT = Math.cos(dTheta);
  const sinT = Math.sin(dTheta);
  _turnOffset.copy(camera.position).sub(controls.target);
  const nx = _turnOffset.x * cosT + _turnOffset.z * sinT;
  const nz = -_turnOffset.x * sinT + _turnOffset.z * cosT;
  _turnOffset.x = nx;
  _turnOffset.z = nz;
  camera.position.copy(controls.target).add(_turnOffset);
  camera.lookAt(controls.target);
}

// ======================================================
// 4. UI References & Loading Progress Overlay
// ======================================================
const ui = {
  loadingOverlay: document.getElementById('loading-overlay'),
  loadingStatus: document.getElementById('loading-status'),
  loadingBarFill: document.getElementById('loading-bar-fill'),
  loadingPercent: document.getElementById('loading-percent'),
  sfxLayer: document.getElementById('sfx-layer'),
  speechBoxWrap: document.getElementById('speech-box-wrap'),
  speechBox: document.getElementById('speech-box'),
  speechText: document.getElementById('speech-text'),
  speechChoices: document.getElementById('speech-choices'),
  companionBtns: Array.from(document.querySelectorAll('.companion-btn')),
  btnMaskConfirm: document.getElementById('btn-mask-confirm'),
  btnMaskCancel: document.getElementById('btn-mask-cancel'),
  btnSpeechHide: document.getElementById('btn-speech-hide'),
  btnSpeechShow: document.getElementById('btn-speech-show'),
  charSwitcher: document.getElementById('char-switcher'),
  topMoodHud: document.getElementById('top-mood-hud'),
  moodTrack: document.getElementById('mood-bar-track'),
  moodFill: document.getElementById('mood-bar-fill'),
  moodThumb: document.getElementById('mood-bar-thumb'),
  btnMask: document.getElementById('btn-mask'),
  btnOutfit: document.getElementById('btn-outfit'),
  clothingCalloutLayer: document.getElementById('clothing-callout-layer'),
  clothingCalloutSvg: document.getElementById('clothing-callout-svg'),
  clothingCalloutPins: document.getElementById('clothing-callout-pins'),
  btnOutfitAllOn: document.getElementById('btn-outfit-all-on'),
  btnOutfitAllOff: document.getElementById('btn-outfit-all-off'),
  btnOutfitClose: document.getElementById('btn-outfit-close'),
  btnExpression: document.getElementById('btn-expression'),
  expressionFloatLayer: document.getElementById('expression-float-layer'),
  expressionFloatPins: document.getElementById('expression-float-pins'),
  btnExpressionReset: document.getElementById('btn-expression-reset'),
  btnExpressionClose: document.getElementById('btn-expression-close'),
  btnPoseDrawer: document.getElementById('btn-pose-drawer'),
  poseDrawer: document.getElementById('pose-drawer'),
  poseModeBtns: document.querySelectorAll('.pose-mode-btn'),
  btnPoseClose: document.getElementById('btn-pose-close'),
  btnWalkMode: document.getElementById('btn-walk-mode'),
  btnWalkCenter: document.getElementById('btn-walk-center'),
  walkModeHint: document.getElementById('walk-mode-hint'),
  rigStatusNote: document.getElementById('rig-status-note'),
  btnCaptureSnap: document.getElementById('btn-capture-snap'),
  captureSnapLabel: document.getElementById('capture-snap-label'),
  btnCapture6: document.getElementById('btn-capture-6'),
  capture6Label: document.getElementById('capture-6-label'),
  btnRecord360: document.getElementById('btn-record-360'),
  record360Icon: document.getElementById('record-360-icon'),
  record360Label: document.getElementById('record-360-label'),
  btnRecordClip: document.getElementById('btn-record-clip'),
  recordClipIcon: document.getElementById('record-clip-icon'),
  recordClipLabel: document.getElementById('record-clip-label'),
  btnAspectRatio: document.getElementById('btn-aspect-ratio'),
  aspectRatioLabel: document.getElementById('aspect-ratio-label'),
  aspectRatioPopover: document.getElementById('aspect-ratio-popover'),
  aspectRatioBtns: document.querySelectorAll('.aspect-ratio-btn'),
  hudStatusToast: document.getElementById('hud-status-toast'),
  btnCameraReset: document.getElementById('btn-camera-reset'),
  camAngleBtns: document.querySelectorAll('.cam-angle-btn'),
  camFocusBtns: document.querySelectorAll('.cam-focus-btn'),
  btnInspectDrawer: document.getElementById('btn-inspect-drawer'),
  inspectDrawer: document.getElementById('inspect-drawer'),
  inspectCalloutSvg: document.getElementById('inspect-callout-svg'),
  inspectFocusPins: document.getElementById('inspect-focus-pins'),
  inspectAnglePins: document.getElementById('inspect-angle-pins'),
  btnInspectClose: document.getElementById('btn-inspect-close'),
  btnInspectTurntable: document.getElementById('btn-inspect-turntable'),
  btnInspectHideHair: document.getElementById('btn-inspect-hide-hair'),
  btnInspectClayMode: document.getElementById('btn-inspect-clay-mode'),
  btnInspectSkeleton: document.getElementById('btn-inspect-skeleton'),
  btnInspectAiSkeleton: document.getElementById('btn-inspect-ai-skeleton'),
  boneLayer: document.getElementById('bone-manipulator-layer'),
  boneSvg: document.getElementById('bone-manipulator-svg'),
  boneHandles: document.getElementById('bone-manipulator-handles'),
  boneModeStatus: document.getElementById('bone-mode-status'),
  btnBoneTwist: document.getElementById('btn-bone-twist'),
  btnBoneReset: document.getElementById('btn-bone-reset'),
  btnBoneClose: document.getElementById('btn-bone-close'),
  aiSkeletonBar: document.getElementById('ai-skeleton-bar'),
  aiSkeletonStatus: document.getElementById('ai-skeleton-status'),
  btnAiCopyRig: document.getElementById('btn-ai-copy-rig'),
  btnAiSkeletonClose: document.getElementById('btn-ai-skeleton-close')
};

function setLoadingOverlay(visible, percent = 0, statusText = 'กำลังโหลดโมเดล 3 มิติ (.glb)...') {
  if (!ui.loadingOverlay) return;
  const pct = clamp(Math.round(percent), 0, 100);
  if (ui.loadingBarFill) ui.loadingBarFill.style.width = `${pct}%`;
  if (ui.loadingPercent) ui.loadingPercent.textContent = `${pct}%`;
  if (ui.loadingStatus) ui.loadingStatus.textContent = statusText;
  ui.loadingOverlay.classList.toggle('is-hidden', !visible);
}

// ======================================================
// 5. Persistent Bottom Dialogue Box, Floating SFX & Mood 1-100
// ======================================================
const _projV = new THREE.Vector3();

function projectWorldToScreen(worldVec, vw, vh) {
  _projV.copy(worldVec).project(camera);
  if (_projV.z >= 1.0) return null;
  return {
    x: (_projV.x * 0.5 + 0.5) * vw,
    y: (-_projV.y * 0.5 + 0.5) * vh
  };
}

// Set to false to re-enable the 2-button chat confirmation prompt before wearing the mask
const SKIP_MASK_CONFIRM = true;
let maskConfirmOpen = false;

function hideMaskConfirmChoices() {
  maskConfirmOpen = false;
  if (ui.speechChoices) {
    ui.speechChoices.hidden = true;
  }
}

function showMaskConfirmChoices() {
  if (state.loading || transformCtrl.isTransforming() || state.form !== 'normal') return;
  closeAllDrawers();
  if (state.inspectSkeleton) setSkeletonMode(false);
  if (state.inspectAiSkeleton) setAiSkeletonMode(false);
  ui.speechBoxWrap?.classList.remove('is-collapsed');

  const companionPrompt = resolveInteractionPick('mask_prompt', 'normal', { companionOnly: true });
  const promptText = companionPrompt?.picked
    || (state.mood >= 70
      ? 'จะให้เกดสวมหน้ากากจริง ๆ ใช่ไหมคะ~?'
      : (state.mood <= 30
        ? 'ดะ...เดี๋ยวก่อนค่ะ! จะให้เกดสวมหน้ากากนี้จริง ๆ เหรอคะ?'
        : 'จะให้เกดสวมหน้ากากนี้จริง ๆ ใช่ไหมคะ?'));

  showFloatingSpeech('', promptText, 'normal', true);
  maskConfirmOpen = true;
  if (ui.speechChoices) {
    ui.speechChoices.hidden = false;
  }
}

// รองรับทั้งข้อความ string และ object { text, type: 'speech' | 'thought' }
function normalizeLine(raw) {
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t ? { text: t, type: 'speech' } : null;
  }
  if (raw && typeof raw === 'object' && typeof raw.text === 'string' && raw.text.trim()) {
    return { text: raw.text.trim(), type: raw.type === 'thought' ? 'thought' : 'speech' };
  }
  return null;
}

function showFloatingSpeech(_speaker, text, formOverride = null, keepChoices = false) {
  const line = normalizeLine(text);
  if (!line || !ui.speechText) return;
  if (!keepChoices && maskConfirmOpen) {
    hideMaskConfirmChoices();
  }
  const isMaskStyle = formOverride ? formOverride === 'mask' : state.form === 'mask';
  const isThought = line.type === 'thought';
  state.lastSpeechAt = performance.now();

  ui.speechBox?.classList.toggle('is-mask', isMaskStyle);
  ui.speechBox?.classList.toggle('is-thought', isThought);
  ui.speechText.classList.remove('is-placeholder');
  ui.speechText.classList.toggle('is-thought', isThought);
  ui.speechText.classList.add('is-updating');
  ui.speechText.textContent = line.text;

  requestAnimationFrame(() => {
    ui.speechText?.classList.remove('is-updating');
  });
}

function spawnFloatingSFX(sfxText, variant = '') {
  if (!sfxText || !ui.sfxLayer) return;
  while (ui.sfxLayer.children.length >= 3) ui.sfxLayer.firstElementChild.remove();

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  state.sfxSideToggle *= -1;
  const useRight = state.sfxSideToggle > 0;

  const posX = useRight
    ? clamp(vw * 0.72 + (Math.random() - 0.5) * 40, vw * 0.58, vw - 76)
    : clamp(vw * 0.28 + (Math.random() - 0.5) * 40, 76, vw * 0.42);
  const posY = clamp(vh * (0.34 + Math.random() * 0.28), 96, vh - 110);

  const el = document.createElement('div');
  const cls = variant || (state.form === 'mask' ? 'sfx-mask' : '');
  el.className = cls ? `sfx-pop ${cls}` : 'sfx-pop';
  el.textContent = sfxText;
  el.style.left = `${Math.round(posX)}px`;
  el.style.top = `${Math.round(posY)}px`;
  ui.sfxLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

function getResponsesBucketOwner() {
  const cfg = getActiveCharConfig();
  const key = cfg?.responsesKey || 'nerd';
  return state.responses?.[key] || state.responses?.nerd || null;
}

// ลำดับ fallback ของคีย์ย่อย (โซนสัมผัสละเอียด -> โซนเดิม)
const INTERACTION_FALLBACKS = {
  touch_face: ['touch_face', 'touch_head'],
  touch_chest: ['touch_chest', 'touch_body'],
  touch_hips: ['touch_hips', 'touch_body']
};

function pickFromBuckets(buckets, cacheKeyPrefix) {
  if (!Array.isArray(buckets) || buckets.length === 0) return null;
  const matched = buckets.find((b) => state.mood >= b.moodMin && state.mood <= b.moodMax) || buckets[0];
  const options = (matched?.options || []).filter((o) => normalizeLine(o));
  if (options.length === 0) return null;

  const cacheKey = `${cacheKeyPrefix}_${matched.moodMin}`;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && state.lastPicked[cacheKey] === idx) {
    idx = (idx + 1) % options.length;
  }
  state.lastPicked[cacheKey] = idx;
  return options[idx];
}

function getCompanionData() {
  return getResponsesBucketOwner()?.companions?.[state.companion] || null;
}

// เลือกบทพูดตาม Companion ปัจจุบัน -> fallback ข้อความเดิม (ไม่คืนค่าว่าง)
function resolveInteractionPick(actionKey, formKey, { companionOnly = false } = {}) {
  const charData = getResponsesBucketOwner();
  if (!charData) return null;
  const chain = INTERACTION_FALLBACKS[actionKey] || [actionKey];
  const compForm = getCompanionData()?.[formKey];
  const legacyForm = charData[formKey];
  const prefix = `${state.activeCharId}_${state.companion}_${formKey}`;

  for (const key of chain) {
    const option = pickFromBuckets(compForm?.[key], `${prefix}_${key}`);
    if (option) return { option, picked: normalizeLine(option), formData: legacyForm };
  }
  if (companionOnly) return null;
  for (const key of chain) {
    const option = pickFromBuckets(legacyForm?.[key], `${state.activeCharId}_${formKey}_${key}`);
    if (option) return { option, picked: normalizeLine(option), formData: legacyForm };
  }
  return null;
}

function triggerInteraction(actionKey, forceForm = null) {
  const formKey = forceForm || state.form;
  const result = resolveInteractionPick(actionKey, formKey);
  if (!result) return;
  const { option, picked, formData } = result;

  const delta = Number(option.moodChange) || 0;
  state.mood = clamp(state.mood + delta, 1, 100);
  state.charMoods[state.activeCharId] = state.mood;

  showFloatingSpeech(formData?.name || '', picked, formKey);
  if (option.sfx) {
    spawnFloatingSFX(option.sfx, formKey === 'mask' ? 'sfx-mask' : '');
  }
  updateHUD();
}

// ตัดสินโซนสัมผัสละเอียดจากความสูงของจุดที่แตะ (ใช้เฉพาะเลือกบทพูด ไม่แตะแอนิเมชัน)
const _zoneBox = new THREE.Box3();
function resolveTouchInteractionKey(baseZone, hitPoint, formObj) {
  try {
    if (!hitPoint || !formObj?.root) return baseZone;
    _zoneBox.setFromObject(formObj.root);
    const fallbackTop = state.form === 'mask' ? 1.8 : 1.65;
    let top = _zoneBox.max.y;
    if (!Number.isFinite(top) || top < 1.2 || top > 2.4) top = fallbackTop;
    const rel = hitPoint.y / top;
    if (baseZone === 'touch_head') return rel >= 0.94 ? 'touch_head' : 'touch_face';
    return rel >= 0.53 ? 'touch_chest' : 'touch_hips';
  } catch (_) {
    return baseZone;
  }
}

function getCompanionBeats() {
  const beats = getCompanionData()?.beats;
  if (!beats || typeof beats !== 'object') return null;
  const out = {};
  for (const [k, v] of Object.entries(beats)) {
    const line = normalizeLine(v);
    if (line) out[k] = line;
  }
  return out;
}

function updateCompanionUI() {
  for (const btn of ui.companionBtns || []) {
    const active = btn.dataset.companion === state.companion;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
  }
}

function setCompanion(key, { announce = true } = {}) {
  if (!COMPANION_KEYS.includes(key)) return;
  const changed = key !== state.companion;
  state.companion = key;
  try { window.localStorage?.setItem(COMPANION_STORAGE_KEY, key); } catch (_) { /* ignore */ }
  updateCompanionUI();
  if (!announce || !changed || state.loading || transformCtrl.isTransforming()) return;

  ui.speechBoxWrap?.classList.remove('is-collapsed');
  if (maskConfirmOpen && state.form === 'normal') {
    showMaskConfirmChoices();
  } else {
    triggerInteraction('opening');
  }
}

function pickAmbientLine() {
  const formKey = state.form;
  const compPool = getCompanionData()?.[formKey]?.random_pool;
  const legacyPool = getResponsesBucketOwner()?.[formKey]?.random_pool;
  for (const [pool, tag] of [[compPool, state.companion], [legacyPool, 'legacy']]) {
    const valid = Array.isArray(pool) ? pool.filter((l) => normalizeLine(l)) : [];
    if (valid.length === 0) continue;
    const key = `${state.activeCharId}_${formKey}_${tag}_pool`;
    let idx = Math.floor(Math.random() * valid.length);
    if (valid.length > 1 && state.lastPicked[key] === idx) idx = (idx + 1) % valid.length;
    state.lastPicked[key] = idx;
    return valid[idx];
  }
  return null;
}

function scheduleAmbientSpeech() {
  const wait = 20000 + Math.random() * 16000;
  setTimeout(() => {
    const quiet = performance.now() - (state.lastSpeechAt || 0) > 12000;
    if (quiet && !transformCtrl.isTransforming() && !state.loading && !document.hidden && !maskConfirmOpen) {
      const line = pickAmbientLine();
      if (line) showFloatingSpeech('', line, state.form);
    }
    scheduleAmbientSpeech();
  }, wait);
}

// ======================================================
// 6. 3D Clothing Callout Mode (Leader Lines + Pins) & Drawers
// ======================================================
const _calloutBox = new THREE.Box3();
const _calloutMeshBox = new THREE.Box3();
const _calloutCenter = new THREE.Vector3();
const _calloutWorld = new THREE.Vector3();
const SVG_NS = 'http://www.w3.org/2000/svg';

let calloutEntries = [];

function ensureClothingLocalAnchors(formObj) {
  if (!formObj?.clothing?.items || !formObj.root) return;
  formObj.root.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(formObj.root.matrixWorld).invert();

  for (const item of formObj.clothing.items) {
    if (item._localAnchor) continue;
    _calloutBox.makeEmpty();
    for (const m of item.meshes) {
      const prevVis = m.visible;
      m.visible = true;
      m.updateWorldMatrix(true, false);
      computeAccurateMeshWorldBox(m, _calloutMeshBox);
      if (_calloutMeshBox.isEmpty()) {
        _calloutMeshBox.setFromObject(m);
      }
      if (!_calloutMeshBox.isEmpty()) {
        _calloutBox.union(_calloutMeshBox);
      }
      m.visible = prevVis;
    }
    if (!_calloutBox.isEmpty()) {
      _calloutBox.getCenter(_calloutCenter);
      item._localAnchor = _calloutCenter.clone().applyMatrix4(invRoot);
    } else {
      item._localAnchor = new THREE.Vector3(0, 0.9, 0);
    }
  }
}

function renderClothingMenu() {
  if (!ui.clothingCalloutPins || !ui.clothingCalloutSvg) return;
  ui.clothingCalloutPins.textContent = '';
  ui.clothingCalloutSvg.textContent = '';
  calloutEntries = [];

  const formObj = getActiveFormObj();
  const items = formObj?.clothing?.items || [];
  if (items.length === 0) return;

  ensureClothingLocalAnchors(formObj);

  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `callout-pin ${item.visible ? 'is-on' : 'is-off'}`;
    btn.setAttribute('aria-pressed', item.visible ? 'true' : 'false');

    const dotSpan = document.createElement('span');
    dotSpan.className = 'callout-pin-dot';
    dotSpan.setAttribute('aria-hidden', 'true');

    const txtSpan = document.createElement('span');
    txtSpan.textContent = `${item.icon} ${item.label}`;

    btn.append(dotSpan, txtSpan);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const next = formObj.clothing.toggleItem(item.key);
      btn.classList.toggle('is-on', !!next);
      btn.classList.toggle('is-off', !next);
      btn.setAttribute('aria-pressed', next ? 'true' : 'false');
      groundActiveModelToFloor();
      if (drawerState.outfitOpen) updateClothingCallouts();
      triggerInteraction(next ? 'outfit_on' : 'outfit_off');
    });

    const line = document.createElementNS(SVG_NS, 'polyline');
    line.setAttribute('class', `callout-line${item.visible ? '' : ' is-off'}`);

    const dot = document.createElementNS(SVG_NS, 'circle');
    dot.setAttribute('r', '4');
    dot.setAttribute('class', `callout-dot${item.visible ? '' : ' is-off'}`);

    ui.clothingCalloutSvg.append(line, dot);
    ui.clothingCalloutPins.appendChild(btn);

    calloutEntries.push({ item, btn, line, dot });
  }

  if (drawerState.outfitOpen) {
    updateClothingCallouts();
  }
}

function resolveVerticalSpreads(list, minY, maxY, minGap) {
  if (list.length === 0) return;
  list.sort((a, b) => a.ay - b.ay);
  for (const entry of list) {
    entry.py = clamp(entry.ay, minY, maxY);
  }
  for (let i = 1; i < list.length; i++) {
    if (list[i].py < list[i - 1].py + minGap) {
      list[i].py = list[i - 1].py + minGap;
    }
  }
  const overflow = list[list.length - 1].py - maxY;
  if (overflow > 0) {
    for (const entry of list) entry.py -= overflow;
    for (let i = list.length - 2; i >= 0; i--) {
      if (list[i].py > list[i + 1].py - minGap) {
        list[i].py = list[i + 1].py - minGap;
      }
    }
    if (list[0].py < minY) {
      const shift = minY - list[0].py;
      for (const entry of list) entry.py = clamp(entry.py + shift, minY, maxY);
    }
  }
}

function updateClothingCallouts() {
  if (!drawerState.outfitOpen || calloutEntries.length === 0) return;
  const formObj = getActiveFormObj();
  if (!formObj?.root) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isNarrow = vw <= 520;
  const minY = 92;
  const maxY = Math.max(minY + 60, vh - 86);
  const minGap = isNarrow ? 31 : 36;
  const leftMargin = isNarrow ? 64 : 78;
  const rightMargin = vw - (isNarrow ? 64 : 78);

  const projected = [];
  for (const entry of calloutEntries) {
    const { item, btn, line, dot } = entry;
    const isOn = !!item.visible;
    btn.classList.toggle('is-on', isOn);
    btn.classList.toggle('is-off', !isOn);
    line.setAttribute('class', `callout-line${isOn ? '' : ' is-off'}`);
    dot.setAttribute('class', `callout-dot${isOn ? '' : ' is-off'}`);

    _calloutWorld.copy(item._localAnchor || _calloutCenter).applyMatrix4(formObj.root.matrixWorld);
    const p = projectWorldToScreen(_calloutWorld, vw, vh);
    if (!p) {
      btn.style.display = 'none';
      line.style.display = 'none';
      dot.style.display = 'none';
      continue;
    }
    btn.style.display = 'inline-flex';
    line.style.display = '';
    dot.style.display = '';
    projected.push({
      entry,
      ax: clamp(p.x, leftMargin + 16, rightMargin - 16),
      ay: clamp(p.y, minY - 12, maxY + 12),
      py: p.y
    });
  }

  if (projected.length === 0) return;

  // Sort top-to-bottom and alternate left/right so callouts stay balanced and readable
  projected.sort((a, b) => a.ay - b.ay);
  const leftGroup = [];
  const rightGroup = [];
  projected.forEach((p, idx) => {
    if (idx % 2 === 0) leftGroup.push(p);
    else rightGroup.push(p);
  });

  resolveVerticalSpreads(leftGroup, minY, maxY, minGap);
  resolveVerticalSpreads(rightGroup, minY, maxY, minGap);

  const spreadX = isNarrow ? Math.min(92, vw * 0.24) : Math.min(148, vw * 0.22);

  for (const p of leftGroup) {
    const pinW = p.entry.btn.offsetWidth || 96;
    const px = clamp(p.ax - spreadX, leftMargin + pinW, Math.max(leftMargin + pinW, vw * 0.46));
    const elbowX = px + Math.min(20, Math.max(8, (p.ax - px) * 0.35));
    p.entry.btn.classList.add('side-left');
    p.entry.btn.style.left = `${Math.round(px)}px`;
    p.entry.btn.style.top = `${Math.round(p.py)}px`;
    p.entry.line.setAttribute('points', `${p.ax.toFixed(1)},${p.ay.toFixed(1)} ${elbowX.toFixed(1)},${p.py.toFixed(1)} ${px.toFixed(1)},${p.py.toFixed(1)}`);
    p.entry.dot.setAttribute('cx', p.ax.toFixed(1));
    p.entry.dot.setAttribute('cy', p.ay.toFixed(1));
  }

  for (const p of rightGroup) {
    const pinW = p.entry.btn.offsetWidth || 96;
    const px = clamp(p.ax + spreadX, Math.min(rightMargin - pinW, vw * 0.54), rightMargin - pinW);
    const elbowX = px - Math.min(20, Math.max(8, (px - p.ax) * 0.35));
    p.entry.btn.classList.remove('side-left');
    p.entry.btn.style.left = `${Math.round(px)}px`;
    p.entry.btn.style.top = `${Math.round(p.py)}px`;
    p.entry.line.setAttribute('points', `${p.ax.toFixed(1)},${p.ay.toFixed(1)} ${elbowX.toFixed(1)},${p.py.toFixed(1)} ${px.toFixed(1)},${p.py.toFixed(1)}`);
    p.entry.dot.setAttribute('cx', p.ax.toFixed(1));
    p.entry.dot.setAttribute('cy', p.ay.toFixed(1));
  }
}

const expressionFloatEntries = [];
const _exprHeadWorld = new THREE.Vector3();
const _exprHeadEdge = new THREE.Vector3();
const _exprProjCenter = new THREE.Vector3();
const _exprProjEdge = new THREE.Vector3();

function syncExpressionPillState() {
  for (const entry of expressionFloatEntries) {
    const active = state.expression === entry.id;
    entry.btn.classList.toggle('active', active);
    entry.btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  }
}

function setManualExpression(exprId = 'normal') {
  state.expression = exprId || 'normal';
  syncExpressionPillState();
}

function reactToExpressionPick(exprId) {
  if (state.loading || transformCtrl.isTransforming()) return;
  triggerInteraction(`expr_${exprId}`);
}

function renderExpressionPills() {
  if (!ui.expressionFloatPins) return;
  if (expressionFloatEntries.length === EXPRESSION_OPTIONS.length) {
    syncExpressionPillState();
    return;
  }
  ui.expressionFloatPins.textContent = '';
  expressionFloatEntries.length = 0;

  for (const opt of EXPRESSION_OPTIONS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `expression-pill ${opt.side === 'left' ? 'side-left' : 'side-right'}`;
    btn.dataset.expression = opt.id;
    btn.innerHTML = `<span class="expression-pill-icon" aria-hidden="true">${opt.icon}</span><span>${opt.label}</span>`;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setManualExpression(opt.id);
      reactToExpressionPick(opt.id);
    });
    ui.expressionFloatPins.appendChild(btn);
    expressionFloatEntries.push({ id: opt.id, side: opt.side, btn });
  }
  syncExpressionPillState();
}

function getSafeLeftForRowY(_py, isCompact) {
  const leftRailRect = document.getElementById('left-capture-hud')?.getBoundingClientRect();
  return Math.max(isCompact ? 72 : 88, leftRailRect ? Math.ceil(leftRailRect.right) + 10 : (isCompact ? 74 : 90));
}

function updateExpressionFloatingPositions() {
  if (!drawerState.expressionOpen || expressionFloatEntries.length === 0) return;
  const formObj = getActiveFormObj();
  if (!formObj) return;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isCompact = vw <= 600;

  const rightRailRect = document.getElementById('right-action-hud')?.getBoundingClientRect();
  const safeRight = Math.min(vw - (isCompact ? 74 : 90), rightRailRect ? Math.floor(rightRailRect.left) - 10 : (vw - 90));

  if (formObj.rig?.getHeadWorldPosition) {
    formObj.rig.getHeadWorldPosition(_exprHeadWorld);
  } else {
    _exprHeadWorld.set(0, 1.50, 0);
  }

  _exprProjCenter.copy(_exprHeadWorld).project(camera);
  let headX = (_exprProjCenter.x * 0.5 + 0.5) * vw;
  let headY = (-_exprProjCenter.y * 0.5 + 0.5) * vh;

  // Estimate on-screen head+ear half-width from camera-right offset (~0.125m from head center)
  _exprHeadEdge.set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(0.125).add(_exprHeadWorld);
  _exprProjEdge.copy(_exprHeadEdge).project(camera);
  const edgeX = (_exprProjEdge.x * 0.5 + 0.5) * vw;
  const projectedFaceHalfW = Math.abs(edgeX - headX);

  headX = clamp(headX, vw * 0.38, vw * 0.62);
  headY = clamp(headY, Math.max(150, vh * 0.30), Math.min(vh - 145, vh * 0.62));

  const faceClearance = clamp(projectedFaceHalfW + (isCompact ? 16 : 38), isCompact ? 70 : 118, isCompact ? 148 : 240);
  const leftGroup = expressionFloatEntries.filter((e) => e.side === 'left');
  const rightGroup = expressionFloatEntries.filter((e) => e.side === 'right');

  const topLimit = 96;
  const bottomLimit = vh - 88;
  const gapY = clamp(Math.round(vh * 0.070), isCompact ? 40 : 46, 56);

  const layoutColumn = (group, isLeft) => {
    const n = group.length;
    if (n === 0) return;
    const totalH = (n - 1) * gapY;
    let startY = headY - totalH * 0.5;
    if (startY < topLimit) startY = topLimit;
    if (startY + totalH > bottomLimit) startY = Math.max(topLimit, bottomLimit - totalH);

    for (let i = 0; i < n; i++) {
      const entry = group[i];
      const pillW = entry.btn.offsetWidth || (isCompact ? 94 : 122);
      const py = startY + i * gapY;
      const midOffset = Math.abs(i - (n - 1) * 0.5);
      const arcExtra = Math.max(0, 1.0 - midOffset * 0.65) * (isCompact ? 6 : 14);

      if (isLeft) {
        const safeLeft = getSafeLeftForRowY(py, isCompact);
        const minRightEdge = safeLeft + pillW;
        const maxRightEdge = Math.max(minRightEdge, vw * 0.48);
        const px = clamp(headX - faceClearance - arcExtra, minRightEdge, maxRightEdge);
        entry.btn.style.left = `${Math.round(px)}px`;
        entry.btn.style.top = `${Math.round(py)}px`;
      } else {
        const maxLeftEdge = safeRight - pillW;
        const minLeftEdge = Math.min(maxLeftEdge, vw * 0.52);
        const px = clamp(headX + faceClearance + arcExtra, minLeftEdge, maxLeftEdge);
        entry.btn.style.left = `${Math.round(px)}px`;
        entry.btn.style.top = `${Math.round(py)}px`;
      }
    }
  };

  layoutColumn(leftGroup, true);
  layoutColumn(rightGroup, false);
}

const _poseCenterWorld = new THREE.Vector3();
const _poseProjCenter = new THREE.Vector3();

function updatePoseFloatingPositions() {
  if (!drawerState.poseOpen || !ui.poseModeBtns || ui.poseModeBtns.length === 0) return;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isCompact = vw <= 600;

  const rightRailRect = document.getElementById('right-action-hud')?.getBoundingClientRect();
  const safeRight = Math.min(vw - (isCompact ? 74 : 90), rightRailRect ? Math.floor(rightRailRect.left) - 10 : (vw - 90));

  const formObj = getActiveFormObj();
  if (formObj?.rig?.getHipsWorldPosition) {
    formObj.rig.getHipsWorldPosition(_poseCenterWorld);
    _poseCenterWorld.y += 0.08;
  } else {
    _poseCenterWorld.set(0, 0.92, 0);
  }
  _poseProjCenter.copy(_poseCenterWorld).project(camera);
  const centerX = clamp((_poseProjCenter.x * 0.5 + 0.5) * vw, vw * 0.42, vw * 0.58);
  const centerY = clamp((-_poseProjCenter.y * 0.5 + 0.5) * vh, Math.max(185, vh * 0.36), Math.min(vh - 140, vh * 0.58));

  const bodyClearance = isCompact ? clamp(vw * 0.145, 58, 86) : clamp(vw * 0.14, 108, 196);
  const leftBtns = [];
  const rightBtns = [];
  ui.poseModeBtns.forEach((btn) => {
    if (btn.dataset.poseSide === 'right') rightBtns.push(btn);
    else leftBtns.push(btn);
  });

  const topLimit = 104;
  const bottomLimit = vh - 86;
  const baseGapY = clamp(Math.round(vh * 0.068), isCompact ? 36 : 42, 52);

  const layoutPoseCol = (group, isLeft) => {
    const n = group.length;
    if (n === 0) return;
    const maxSpan = Math.max(120, bottomLimit - topLimit);
    const gapY = n > 1 ? Math.min(baseGapY, Math.floor(maxSpan / (n - 1))) : baseGapY;
    const totalH = (n - 1) * gapY;
    let startY = centerY - totalH * 0.5;
    if (startY < topLimit) startY = topLimit;
    if (startY + totalH > bottomLimit) startY = Math.max(topLimit, bottomLimit - totalH);

    for (let i = 0; i < n; i++) {
      const btn = group[i];
      const pillW = btn.offsetWidth || (isCompact ? 92 : 108);
      const py = startY + i * gapY;
      const midOffset = Math.abs(i - (n - 1) * 0.5);
      const arcExtra = Math.max(0, 1.0 - midOffset * 0.65) * (isCompact ? 4 : 12);

      if (isLeft) {
        const safeLeft = getSafeLeftForRowY(py, isCompact);
        const minRightEdge = safeLeft + pillW;
        const maxRightEdge = Math.max(minRightEdge, vw * 0.46);
        const px = clamp(centerX - bodyClearance - arcExtra, minRightEdge, maxRightEdge);
        btn.style.left = `${Math.round(px)}px`;
        btn.style.top = `${Math.round(py)}px`;
      } else {
        const maxLeftEdge = safeRight - pillW;
        const minLeftEdge = Math.min(maxLeftEdge, vw * 0.54);
        const px = clamp(centerX + bodyClearance + arcExtra, minLeftEdge, maxLeftEdge);
        btn.style.left = `${Math.round(px)}px`;
        btn.style.top = `${Math.round(py)}px`;
      }
    }
  };

  layoutPoseCol(leftBtns, true);
  layoutPoseCol(rightBtns, false);
}

const inspectFocusLines = new Map();
const _inspectAnchorWorld = new THREE.Vector3();

function ensureInspectFocusLines() {
  if (!ui.inspectCalloutSvg || !ui.camFocusBtns || inspectFocusLines.size > 0) return;
  const svgNS = 'http://www.w3.org/2000/svg';
  ui.camFocusBtns.forEach((btn) => {
    const key = btn.dataset.focus;
    if (!key) return;
    const line = document.createElementNS(svgNS, 'polyline');
    line.setAttribute('class', 'callout-line');
    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('class', 'callout-dot');
    dot.setAttribute('r', '3.5');
    ui.inspectCalloutSvg.appendChild(line);
    ui.inspectCalloutSvg.appendChild(dot);
    inspectFocusLines.set(key, { btn, line, dot });
  });
}

function getInspectFocusWorldAnchor(focusKey, out = new THREE.Vector3()) {
  const formObj = getActiveFormObj();
  const h = formObj?.totalHeight || 1.65;
  const rx = formObj?.root?.position?.x || 0;
  const rz = formObj?.root?.position?.z || 0;
  switch (focusKey) {
    case 'face':
      return getRealHeadTarget(out);
    case 'upper':
      if (formObj?.rig?.bones?.spine02) {
        formObj.rig.bones.spine02.updateWorldMatrix(true, false);
        return formObj.rig.bones.spine02.getWorldPosition(out);
      }
      return out.set(rx, h * 0.72, rz);
    case 'lower':
      if (formObj?.rig?.bones?.upperLegL) {
        formObj.rig.bones.upperLegL.updateWorldMatrix(true, false);
        formObj.rig.bones.upperLegL.getWorldPosition(out);
        out.y -= 0.14;
        return out;
      }
      return out.set(rx, h * 0.38, rz);
    case 'feet':
      return out.set(rx, 0.06, rz);
    case 'full':
    default:
      return getRealHipsTarget(out);
  }
}

function updateInspectCallouts() {
  if (!inspectState.drawerOpen) return;
  ensureInspectFocusLines();

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const isCompact = vw <= 600;
  const safeLeft = getSafeLeftForRowY(vh * 0.5, isCompact);
  const rightRailRect = document.getElementById('right-action-hud')?.getBoundingClientRect();
  const safeRight = Math.min(vw - (isCompact ? 74 : 90), rightRailRect ? Math.floor(rightRailRect.left) - 10 : (vw - 90));

  const minY = 92;
  const maxY = Math.max(minY + 80, vh - 116);
  const minGap = isCompact ? 34 : 40;

  // 1. Project Focus Points with SVG leader lines (left side of character, clothing-callout style)
  const projected = [];
  for (const [key, entry] of inspectFocusLines.entries()) {
    const isAct = camPresetState.focusKey === key;
    entry.line.setAttribute('class', `callout-line${isAct ? '' : ' is-off'}`);
    entry.dot.setAttribute('class', `callout-dot${isAct ? '' : ' is-off'}`);
    getInspectFocusWorldAnchor(key, _inspectAnchorWorld);
    const p = projectWorldToScreen(_inspectAnchorWorld, vw, vh);
    if (!p) {
      entry.btn.style.display = 'none';
      entry.line.style.display = 'none';
      entry.dot.style.display = 'none';
      continue;
    }
    entry.btn.style.display = 'inline-flex';
    entry.line.style.display = '';
    entry.dot.style.display = '';
    projected.push({
      entry,
      ax: clamp(p.x, safeLeft + 18, safeRight - 18),
      ay: clamp(p.y, minY - 10, maxY + 10),
      py: p.y
    });
  }

  projected.sort((a, b) => a.ay - b.ay);
  resolveVerticalSpreads(projected, minY, maxY, minGap);

  const spreadX = isCompact ? Math.min(96, vw * 0.24) : Math.min(156, vw * 0.22);
  for (const p of projected) {
    const pinW = p.entry.btn.offsetWidth || 86;
    const minPx = safeLeft + pinW;
    const maxPx = Math.max(minPx, vw * 0.44);
    const px = clamp(p.ax - spreadX, minPx, maxPx);
    const elbowX = px + Math.min(20, Math.max(8, (p.ax - px) * 0.35));
    p.entry.btn.classList.add('side-left');
    p.entry.btn.style.left = `${Math.round(px)}px`;
    p.entry.btn.style.top = `${Math.round(p.py)}px`;
    p.entry.line.setAttribute('points', `${p.ax.toFixed(1)},${p.ay.toFixed(1)} ${elbowX.toFixed(1)},${p.py.toFixed(1)} ${px.toFixed(1)},${p.py.toFixed(1)}`);
    p.entry.dot.setAttribute('cx', p.ax.toFixed(1));
    p.entry.dot.setAttribute('cy', p.ay.toFixed(1));
  }

  // 2. Float compact Camera Angle pills + Reset along right flank (unobstructed center character)
  const angleBtns = ui.inspectAnglePins ? Array.from(ui.inspectAnglePins.querySelectorAll('.inspect-angle-pin')) : [];
  if (angleBtns.length > 0) {
    const n = angleBtns.length;
    const angleGap = clamp(Math.floor((maxY - minY) / Math.max(1, n - 1)), isCompact ? 30 : 34, 42);
    const totalH = (n - 1) * angleGap;
    let startY = clamp((minY + maxY) * 0.5 - totalH * 0.5, minY, Math.max(minY, maxY - totalH));
    for (let i = 0; i < n; i++) {
      const btn = angleBtns[i];
      const pinW = btn.offsetWidth || (isCompact ? 78 : 92);
      const py = startY + i * angleGap;
      const midOffset = Math.abs(i - (n - 1) * 0.5);
      const arcExtra = Math.max(0, 1.0 - midOffset * 0.5) * (isCompact ? 4 : 10);
      const maxLeftEdge = safeRight - pinW;
      const minLeftEdge = Math.min(maxLeftEdge, vw * 0.56);
      const px = clamp(vw * 0.5 + spreadX * 0.85 + arcExtra, minLeftEdge, maxLeftEdge);
      btn.style.left = `${Math.round(px)}px`;
      btn.style.top = `${Math.round(py)}px`;
    }
  }
}

function closeAllDrawers(except = null) {
  if (except !== 'inspect') setInspectDrawerOpen(false);
  if (except !== 'outfit') setOutfitDrawerOpen(false);
  if (except !== 'expression') setExpressionDrawerOpen(false);
  if (except !== 'pose') setPoseDrawerOpen(false);
  if (except !== 'aspect') setAspectPopoverOpen(false);
  if (except !== 'story' && typeof storyPlayer !== 'undefined') storyPlayer?.setOpen(false);
}

function setInspectDrawerOpen(open) {
  inspectState.drawerOpen = !!open;
  if (inspectState.drawerOpen) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    closeAllDrawers('inspect');
  }
  nightLabCtrl.setInspectMode(inspectState.drawerOpen);
  document.body.classList.toggle('inspect-mode-active', inspectState.drawerOpen);
  ui.inspectDrawer?.classList.toggle('open', inspectState.drawerOpen);
  ui.inspectDrawer?.setAttribute('aria-hidden', inspectState.drawerOpen ? 'false' : 'true');
  ui.btnInspectDrawer?.classList.toggle('open', inspectState.drawerOpen);
  ui.btnInspectDrawer?.setAttribute('aria-expanded', inspectState.drawerOpen ? 'true' : 'false');
  updateInspectUI();
  if (inspectState.drawerOpen) {
    updateInspectCallouts();
  }
}

function setOutfitDrawerOpen(open) {
  drawerState.outfitOpen = !!open;
  if (drawerState.outfitOpen) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    if (state.inspectAiSkeleton) setAiSkeletonMode(false);
    closeAllDrawers('outfit');
    renderClothingMenu();
  }
  document.body.classList.toggle('clothing-mode-active', drawerState.outfitOpen);
  ui.clothingCalloutLayer?.classList.toggle('open', drawerState.outfitOpen);
  ui.clothingCalloutLayer?.setAttribute('aria-hidden', drawerState.outfitOpen ? 'false' : 'true');
  ui.btnOutfit?.classList.toggle('open', drawerState.outfitOpen);
  ui.btnOutfit?.setAttribute('aria-expanded', drawerState.outfitOpen ? 'true' : 'false');
  if (drawerState.outfitOpen) {
    updateClothingCallouts();
  }
}

function setExpressionDrawerOpen(open) {
  drawerState.expressionOpen = !!open;
  if (drawerState.expressionOpen) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    if (state.inspectAiSkeleton) setAiSkeletonMode(false);
    closeAllDrawers('expression');
    renderExpressionPills();
    applyCameraPreset('face', camPresetState.angleKey);
  }
  document.body.classList.toggle('expression-mode-active', drawerState.expressionOpen);
  ui.expressionFloatLayer?.classList.toggle('open', drawerState.expressionOpen);
  ui.expressionFloatLayer?.setAttribute('aria-hidden', drawerState.expressionOpen ? 'false' : 'true');
  ui.btnExpression?.classList.toggle('open', drawerState.expressionOpen);
  ui.btnExpression?.setAttribute('aria-expanded', drawerState.expressionOpen ? 'true' : 'false');
  if (drawerState.expressionOpen) {
    updateExpressionFloatingPositions();
  }
}

function setPoseDrawerOpen(open) {
  drawerState.poseOpen = !!open;
  if (drawerState.poseOpen) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    if (state.inspectAiSkeleton) setAiSkeletonMode(false);
    closeAllDrawers('pose');
    // Auto zoom-out smoothly to Full-Body framing so entire pose (head to shoes) is visible
    applyCameraPreset('full', camPresetState.angleKey);
  }
  document.body.classList.toggle('pose-mode-active', drawerState.poseOpen);
  ui.poseDrawer?.classList.toggle('open', drawerState.poseOpen);
  ui.poseDrawer?.setAttribute('aria-hidden', drawerState.poseOpen ? 'false' : 'true');
  ui.btnPoseDrawer?.classList.toggle('open', drawerState.poseOpen);
  ui.btnPoseDrawer?.setAttribute('aria-expanded', drawerState.poseOpen ? 'true' : 'false');
  if (drawerState.poseOpen) {
    updatePoseFloatingPositions();
  }
}

const ASPECT_RATIO_MAP = {
  full: null,
  '16:9': 16 / 9,
  '4:3': 4 / 3,
  '1:1': 1
};

function setAspectPopoverOpen(open) {
  drawerState.aspectOpen = !!open;
  if (drawerState.aspectOpen) closeAllDrawers('aspect');
  ui.aspectRatioPopover?.classList.toggle('open', drawerState.aspectOpen);
  ui.aspectRatioPopover?.setAttribute('aria-hidden', drawerState.aspectOpen ? 'false' : 'true');
  ui.btnAspectRatio?.classList.toggle('open', drawerState.aspectOpen);
  ui.btnAspectRatio?.setAttribute('aria-expanded', drawerState.aspectOpen ? 'true' : 'false');
}

function applyAspectRatioFrame(ratioKey = 'full') {
  const key = Object.prototype.hasOwnProperty.call(ASPECT_RATIO_MAP, ratioKey) ? ratioKey : 'full';
  state.aspectRatio = key;
  const targetRatio = ASPECT_RATIO_MAP[key];

  const maxW = Math.max(1, window.innerWidth);
  const maxH = Math.max(1, window.innerHeight);
  let vpW = maxW;
  let vpH = maxH;

  if (targetRatio) {
    const winRatio = maxW / maxH;
    if (winRatio > targetRatio) {
      vpH = maxH;
      vpW = Math.max(1, Math.round(vpH * targetRatio));
    } else {
      vpW = maxW;
      vpH = Math.max(1, Math.round(vpW / targetRatio));
    }
  }

  camera.aspect = vpW / Math.max(1, vpH);
  camera.updateProjectionMatrix();
  renderer.setSize(vpW, vpH);

  const isFramed = key !== 'full';
  document.body.classList.toggle('aspect-framed', isFramed);
  ui.btnAspectRatio?.classList.toggle('is-framed', isFramed);
  if (ui.aspectRatioLabel) {
    ui.aspectRatioLabel.textContent = isFramed ? key : 'กรอบจอ';
  }
  ui.aspectRatioBtns?.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.aspect === key);
  });

  if (drawerState.outfitOpen) updateClothingCallouts();
  if (drawerState.expressionOpen) updateExpressionFloatingPositions();
  if (drawerState.poseOpen) updatePoseFloatingPositions();
  if (inspectState.drawerOpen) updateInspectCallouts();
  if (state.inspectSkeleton) boneManipulator.update();
}

function updateInspectUI() {
  ui.camFocusBtns.forEach((b) => b.classList.toggle('active', b.dataset.focus === camPresetState.focusKey));
  ui.camAngleBtns.forEach((b) => b.classList.toggle('active', b.dataset.angle === camPresetState.angleKey));
  if (ui.btnInspectTurntable) {
    ui.btnInspectTurntable.classList.toggle('active', inspectState.turntableActive);
    ui.btnInspectTurntable.setAttribute('aria-pressed', inspectState.turntableActive ? 'true' : 'false');
    ui.btnInspectTurntable.textContent = inspectState.turntableActive ? '⏹️ หยุดหมุน' : '🔄 หมุน 360°';
  }
  if (ui.btnInspectHideHair) {
    ui.btnInspectHideHair.classList.toggle('active', state.inspectHideHair);
    ui.btnInspectHideHair.setAttribute('aria-pressed', state.inspectHideHair ? 'true' : 'false');
    ui.btnInspectHideHair.textContent = state.inspectHideHair ? '🙈 ซ่อนผม' : '💇 ซ่อนผม';
  }
  if (ui.btnInspectClayMode) {
    ui.btnInspectClayMode.classList.toggle('active', state.inspectClayMode);
    ui.btnInspectClayMode.setAttribute('aria-pressed', state.inspectClayMode ? 'true' : 'false');
    ui.btnInspectClayMode.textContent = '🗿 ผิวปูน';
  }
  if (ui.btnInspectSkeleton) {
    ui.btnInspectSkeleton.classList.toggle('active', state.inspectSkeleton);
    ui.btnInspectSkeleton.setAttribute('aria-pressed', state.inspectSkeleton ? 'true' : 'false');
    ui.btnInspectSkeleton.textContent = '✋ ดึงจัดท่า';
  }
  if (ui.btnInspectAiSkeleton) {
    ui.btnInspectAiSkeleton.classList.toggle('active', state.inspectAiSkeleton);
    ui.btnInspectAiSkeleton.setAttribute('aria-pressed', state.inspectAiSkeleton ? 'true' : 'false');
    ui.btnInspectAiSkeleton.textContent = '🦴 กระดูก AI';
  }
}

function updatePoseUI() {
  ui.poseModeBtns.forEach((b) => {
    const act = b.dataset.poseMode === state.poseMode;
    b.classList.toggle('active', act);
    b.setAttribute('aria-pressed', act ? 'true' : 'false');
  });
  if (ui.btnWalkMode) {
    ui.btnWalkMode.classList.toggle('active', state.walkMode);
    ui.btnWalkMode.setAttribute('aria-pressed', state.walkMode ? 'true' : 'false');
    ui.btnWalkMode.textContent = '🚶 เดินอิสระ';
  }
}

// ======================================================
// 6.5 Interactive Walk Mode (Click/Tap Floor + WASD/Arrows)
// ======================================================
const WALK_MAX_RADIUS = 1.18; // Safe inner radius inside 1.52m stage top
const walkCtrl = {
  x: 0,
  z: 0,
  yaw: 0,
  speedNorm: 0,
  walkPhase: 0,
  hasTarget: false,
  targetX: 0,
  targetZ: 0,
  returningCenter: false,
  ringFade: 0,
  keys: { up: false, down: false, left: false, right: false }
};
const _walkCamFwd = new THREE.Vector3();
const _walkCamRight = new THREE.Vector3();
const _walkUpAxis = new THREE.Vector3(0, 1, 0);

function shortestAngleDiff(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function clampToStageRadius(x, z) {
  const r = Math.hypot(x, z);
  if (r > WALK_MAX_RADIUS && r > 1e-5) {
    const s = WALK_MAX_RADIUS / r;
    return { x: x * s, z: z * s };
  }
  return { x, z };
}

function setWalkClickTarget(worldX, worldZ) {
  const clamped = clampToStageRadius(worldX, worldZ);
  walkCtrl.targetX = clamped.x;
  walkCtrl.targetZ = clamped.z;
  walkCtrl.hasTarget = true;
  walkCtrl.returningCenter = false;
  walkCtrl.ringFade = 1.0;
  walkTargetGroup.position.set(clamped.x, 0.004, clamped.z);
  walkTargetGroup.visible = true;
}

function requestWalkReturnToCenter() {
  walkCtrl.hasTarget = false;
  walkCtrl.targetX = 0;
  walkCtrl.targetZ = 0;
  walkTargetGroup.visible = false;
  if (Math.hypot(walkCtrl.x, walkCtrl.z) > 0.03 || Math.abs(shortestAngleDiff(walkCtrl.yaw, 0)) > 0.05) {
    walkCtrl.returningCenter = true;
  } else {
    walkCtrl.x = 0;
    walkCtrl.z = 0;
    walkCtrl.yaw = 0;
    walkCtrl.speedNorm = 0;
    walkCtrl.returningCenter = false;
  }
}

function setWalkMode(enabled, { walkBackToCenter = true } = {}) {
  const next = !!enabled;
  if (next === state.walkMode) return;
  state.walkMode = next;
  walkCtrl.keys.up = walkCtrl.keys.down = walkCtrl.keys.left = walkCtrl.keys.right = false;
  if (next) {
    walkCtrl.returningCenter = false;
    if (state.poseMode !== 'idle') {
      state.poseMode = 'idle';
    }
    getActiveFormObj()?.rig?.resetUserPose?.();
  } else {
    walkCtrl.hasTarget = false;
    walkTargetGroup.visible = false;
    if (walkBackToCenter) {
      requestWalkReturnToCenter();
    } else {
      walkCtrl.returningCenter = false;
      walkCtrl.x = 0;
      walkCtrl.z = 0;
      walkCtrl.yaw = 0;
      walkCtrl.speedNorm = 0;
    }
  }
  updatePoseUI();
}

function stepInteractiveWalk(dt) {
  // Smoothly pull back to stage center during transformation (so tornado & camera stay dead-center)
  if (transformCtrl.isTransforming()) {
    walkCtrl.hasTarget = false;
    walkCtrl.returningCenter = false;
    walkTargetGroup.visible = false;
    const kPull = 1 - Math.exp(-6.0 * dt);
    walkCtrl.x += (0 - walkCtrl.x) * kPull;
    walkCtrl.z += (0 - walkCtrl.z) * kPull;
    walkCtrl.yaw += shortestAngleDiff(walkCtrl.yaw, 0) * kPull;
    walkCtrl.speedNorm *= (1 - kPull);
    return null;
  }

  const isActive = state.walkMode || walkCtrl.returningCenter;
  if (!isActive || state.poseMode !== 'idle') {
    walkTargetGroup.visible = false;
    return null;
  }

  let moveX = 0;
  let moveZ = 0;
  let wantSpeed = 0;
  const maxSpeed = 0.96; // m/s

  // 1. Keyboard WASD / Arrow Keys (camera-relative horizontal movement, cancels click target)
  const kFwd = (walkCtrl.keys.up ? 1 : 0) - (walkCtrl.keys.down ? 1 : 0);
  const kRight = (walkCtrl.keys.right ? 1 : 0) - (walkCtrl.keys.left ? 1 : 0);
  if (state.walkMode && (kFwd !== 0 || kRight !== 0)) {
    walkCtrl.hasTarget = false;
    walkCtrl.returningCenter = false;
    camera.getWorldDirection(_walkCamFwd);
    _walkCamFwd.y = 0;
    if (_walkCamFwd.lengthSq() < 1e-6) _walkCamFwd.set(0, 0, -1);
    _walkCamFwd.normalize();
    _walkCamRight.crossVectors(_walkCamFwd, _walkUpAxis).normalize();
    moveX = _walkCamFwd.x * kFwd + _walkCamRight.x * kRight;
    moveZ = _walkCamFwd.z * kFwd + _walkCamRight.z * kRight;
    const len = Math.hypot(moveX, moveZ);
    if (len > 1e-5) {
      moveX /= len;
      moveZ /= len;
      wantSpeed = 1.0;
    }
  } else if (walkCtrl.hasTarget || walkCtrl.returningCenter) {
    // 2. Click-to-walk target OR smooth return to center (0, 0, 0)
    const tx = walkCtrl.returningCenter ? 0 : walkCtrl.targetX;
    const tz = walkCtrl.returningCenter ? 0 : walkCtrl.targetZ;
    const dx = tx - walkCtrl.x;
    const dz = tz - walkCtrl.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.04) {
      moveX = dx / dist;
      moveZ = dz / dist;
      // Smooth deceleration within 0.28m of destination
      wantSpeed = Math.min(1.0, Math.max(0.22, dist / 0.28));
    } else {
      walkCtrl.x = tx;
      walkCtrl.z = tz;
      walkCtrl.hasTarget = false;
      wantSpeed = 0;
      if (walkCtrl.returningCenter) {
        const yawDiff = shortestAngleDiff(walkCtrl.yaw, 0);
        if (Math.abs(yawDiff) > 0.025) {
          walkCtrl.yaw += yawDiff * Math.min(1, dt * 7.5);
        } else {
          walkCtrl.yaw = 0;
          walkCtrl.returningCenter = false;
        }
      }
    }
  }

  // Smoothly turn yaw toward movement direction
  if (wantSpeed > 0.01) {
    const targetYaw = Math.atan2(moveX, moveZ);
    const diff = shortestAngleDiff(walkCtrl.yaw, targetYaw);
    const maxTurn = 8.5 * dt;
    walkCtrl.yaw += Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;
  }

  // Smoothly damp walk speed & advance position + distance-locked walkPhase (zero foot slide!)
  const kSpd = 1 - Math.exp(-(wantSpeed > walkCtrl.speedNorm ? 9.0 : 11.0) * dt);
  walkCtrl.speedNorm += (wantSpeed - walkCtrl.speedNorm) * kSpd;
  if (walkCtrl.speedNorm < 0.008 && wantSpeed === 0) walkCtrl.speedNorm = 0;

  if (wantSpeed > 0.01 && walkCtrl.speedNorm > 0.005) {
    const stepDist = maxSpeed * walkCtrl.speedNorm * dt;
    const nextPos = clampToStageRadius(walkCtrl.x + moveX * stepDist, walkCtrl.z + moveZ * stepDist);
    const actualDist = Math.hypot(nextPos.x - walkCtrl.x, nextPos.z - walkCtrl.z);
    walkCtrl.x = nextPos.x;
    walkCtrl.z = nextPos.z;
    walkCtrl.walkPhase += (actualDist / 0.92) * Math.PI * 2;
  }

  // Update 3D floor target ring pulse & smooth fade-out
  if (walkCtrl.hasTarget) {
    walkTargetGroup.visible = true;
    const pulse = 1.0 + 0.10 * Math.sin(elapsedSec * 5.2);
    walkTargetGroup.scale.set(pulse, 1, pulse);
    walkRingOuterMat.opacity = 0.85;
    walkRingInnerMat.opacity = 0.28;
  } else if (walkTargetGroup.visible) {
    walkCtrl.ringFade = Math.max(0, walkCtrl.ringFade - dt * 3.8);
    walkRingOuterMat.opacity = 0.85 * walkCtrl.ringFade;
    walkRingInnerMat.opacity = 0.28 * walkCtrl.ringFade;
    if (walkCtrl.ringFade <= 0.01) walkTargetGroup.visible = false;
  }

  return {
    active: true,
    x: walkCtrl.x,
    z: walkCtrl.z,
    yaw: walkCtrl.yaw,
    speedNorm: walkCtrl.speedNorm,
    walkPhase: walkCtrl.walkPhase
  };
}

function updateHUD() {
  const isMask = state.form === 'mask';
  const transforming = transformCtrl.isTransforming();

  if (ui.btnMask) {
    const maskLabel = isMask ? 'ถอดหน้ากาก' : 'สวมหน้ากาก';
    ui.btnMask.setAttribute('aria-label', maskLabel);
    ui.btnMask.title = maskLabel;
    ui.btnMask.classList.toggle('active', isMask);
    ui.btnMask.disabled = transforming || state.loading;
  }

  ui.topMoodHud?.classList.toggle('is-mask', isMask);
  ui.speechBox?.classList.toggle('is-mask', isMask);

  if (ui.moodTrack) ui.moodTrack.setAttribute('aria-valuenow', String(Math.round(state.mood)));
  if (ui.moodFill) {
    ui.moodFill.style.width = `${state.mood}%`;
    if (state.mood <= 45) {
      ui.moodFill.style.background = 'linear-gradient(90deg, #dc2626, #fb923c)';
    } else if (state.mood <= 70) {
      ui.moodFill.style.background = 'linear-gradient(90deg, #0284c7, #818cf8)';
    } else {
      ui.moodFill.style.background = isMask
        ? 'linear-gradient(90deg, #22c55e, #a3e635)'
        : 'linear-gradient(90deg, #f43f5e, #fb7185)';
    }
  }
  if (ui.moodThumb) {
    ui.moodThumb.style.left = `${state.mood}%`;
  }

  updatePoseUI();
  updateInspectUI();
}

// ======================================================
// 7. Form Switching, Inspect Material Sync, X-Ray Skeleton & 4-Stage Transform
// ======================================================
const boneManipulator = createBoneManipulator({
  layerEl: ui.boneLayer,
  svgEl: ui.boneSvg,
  handlesEl: ui.boneHandles,
  statusEl: ui.boneModeStatus,
  twistBtnEl: ui.btnBoneTwist,
  camera,
  controls,
  getActiveFormObj,
  getPoseMode: () => state.poseMode,
  isTransforming: () => transformCtrl.isTransforming()
});

const romInspector = createRomInspector({
  panelEl: document.getElementById('rom-inspector-panel'),
  toggleBtnEl: document.getElementById('btn-rom-inspector'),
  closeBtnEl: document.getElementById('btn-rom-close'),
  jointSelectEl: document.getElementById('rom-joint-select'),
  axesContainerEl: document.getElementById('rom-axes-container'),
  sweepBtnEl: document.getElementById('btn-rom-sweep'),
  resetJointBtnEl: document.getElementById('btn-rom-reset-joint'),
  resetAllBtnEl: document.getElementById('btn-rom-reset-all'),
  collisionStatusEl: document.getElementById('rom-collision-status'),
  getActiveFormObj,
  isTransforming: () => transformCtrl.isTransforming()
});

let activeAiSkeletonHelper = null;

function disposeAiSkeletonHelper() {
  if (!activeAiSkeletonHelper) return;
  scene.remove(activeAiSkeletonHelper);
  activeAiSkeletonHelper.geometry?.dispose?.();
  if (Array.isArray(activeAiSkeletonHelper.material)) {
    activeAiSkeletonHelper.material.forEach((m) => m?.dispose?.());
  } else {
    activeAiSkeletonHelper.material?.dispose?.();
  }
  activeAiSkeletonHelper = null;
}

function syncAiSkeletonHelper() {
  disposeAiSkeletonHelper();
  document.body.classList.toggle('ai-skeleton-active', state.inspectAiSkeleton);
  ui.aiSkeletonBar?.classList.toggle('open', state.inspectAiSkeleton);
  ui.aiSkeletonBar?.setAttribute('aria-hidden', state.inspectAiSkeleton ? 'false' : 'true');

  if (!state.inspectAiSkeleton) return;
  const formObj = getActiveFormObj();
  if (!formObj?.root) return;

  if (!formObj.rig?.hasRig) {
    if (ui.aiSkeletonStatus) {
      ui.aiSkeletonStatus.textContent = '🦴 Static Mesh (ไม่มีกระดูกจริงใน GLB)';
    }
    return;
  }

  const helper = formObj.rig.createSyncedSkeletonHelper
    ? formObj.rig.createSyncedSkeletonHelper()
    : new THREE.SkeletonHelper(formObj.root);
  if (!helper) return;

  helper.renderOrder = 999;
  const mats = Array.isArray(helper.material) ? helper.material : [helper.material];
  for (const m of mats) {
    if (!m) continue;
    m.depthTest = false;
    m.depthWrite = false;
    m.transparent = true;
    m.opacity = 0.92;
  }
  scene.add(helper);
  activeAiSkeletonHelper = helper;
  if (ui.aiSkeletonStatus) {
    ui.aiSkeletonStatus.textContent = `🦴 Rig จริง: ${formObj.rig.boneCount} กระดูก (ซิงก์สเกลเมช)`;
  }
}

function setSkeletonMode(open) {
  state.inspectSkeleton = !!open;
  if (state.inspectSkeleton) {
    if (state.inspectAiSkeleton) setAiSkeletonMode(false);
    setOutfitDrawerOpen(false);
    setInspectDrawerOpen(false);
  }
  boneManipulator.setActive(state.inspectSkeleton);
  updateInspectUI();
}

function setAiSkeletonMode(open) {
  state.inspectAiSkeleton = !!open;
  if (state.inspectAiSkeleton) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    setOutfitDrawerOpen(false);
    setInspectDrawerOpen(false);
  }
  syncAiSkeletonHelper();
  updateInspectUI();
}

function disposeSkeletonHelper() {
  boneManipulator.setActive(false);
  disposeAiSkeletonHelper();
}

function syncSkeletonHelper() {
  boneManipulator.setActive(state.inspectSkeleton);
  syncAiSkeletonHelper();
}

function applyInspectMaterialToggles() {
  const formObj = getActiveFormObj();
  if (!formObj?.materials) return;
  formObj.materials.setHairHidden(state.inspectHideHair);
  formObj.materials.setClayMode(state.inspectClayMode);
  syncSkeletonHelper();
}

function groundActiveModelToFloor() {
  const formObj = getActiveFormObj();
  if (!formObj) return;
  if (state.poseMode !== 'rest') {
    formObj.rig?.groundModelToFloor?.();
  }
  if (formObj.root) {
    contactShadowMesh.position.x = formObj.root.position.x;
    contactShadowMesh.position.z = formObj.root.position.z;
  }
}

function setActiveForm(nextForm) {
  if (!state.bundle) return;
  state.form = nextForm === 'mask' ? 'mask' : 'normal';
  const { normal, mask } = state.bundle.forms;
  if (normal?.root) normal.root.visible = (state.form === 'normal');
  if (mask?.root) mask.root.visible = (state.form === 'mask');

  applyInspectMaterialToggles();
  groundActiveModelToFloor();
  renderClothingMenu();
  updateHUD();
}

function resetAllTransformVisuals() {
  if (!state.bundle?.forms) return;
  const { normal, mask } = state.bundle.forms;
  normal?.materials?.resetTransformState?.();
  mask?.materials?.resetTransformState?.();
  normal?.rig?.resetToRestPose?.();
  mask?.rig?.resetToRestPose?.();
}

const transformCtrl = createTransformController(scene, magicLight, {
  onSpeech: (speaker, text, formKey) => showFloatingSpeech(speaker, text, formKey),
  getBeats: () => getCompanionBeats(),
  onSfx: (sfxText, variant) => spawnFloatingSFX(sfxText, variant),
  onSwapForm: (nextForm) => {
    const prevKey = nextForm === 'mask' ? 'normal' : 'mask';
    const prevForm = state.bundle?.forms?.[prevKey];
    const nextFormObj = state.bundle?.forms?.[nextForm];
    prevForm?.materials?.resetTransformState?.();
    prevForm?.rig?.resetToRestPose?.();
    nextFormObj?.materials?.setClippingPlanes?.(null);
    if (nextForm === 'normal') {
      nextFormObj?.materials?.resetTransformState?.();
    }
    setActiveForm(nextForm);
  },
  onStateChange: () => updateHUD(),
  onComplete: (finalForm) => {
    resetAllTransformVisuals();
    setActiveForm(finalForm);
    groundActiveModelToFloor();
    if (!storyPlayer?.handleTransformComplete?.(finalForm)) {
      triggerInteraction(finalForm === 'mask' ? 'transform_on' : 'transform_off', finalForm);
    }
  }
});

// ======================================================
// 8. Character Loader & Switcher (Config-Driven)
// ======================================================
function renderCharacterSwitcher() {
  if (!ui.charSwitcher) return;
  const list = getCharacterList();
  ui.charSwitcher.textContent = '';
  ui.charSwitcher.style.display = list.length > 1 ? 'flex' : 'none';

  for (const ch of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `char-btn${ch.id === state.activeCharId ? ' active' : ''}`;
    btn.dataset.char = ch.id;
    btn.textContent = ch.label || ch.id;
    btn.addEventListener('click', () => {
      if (ch.id !== state.activeCharId && !state.loading && !transformCtrl.isTransforming()) {
        loadAndActivateCharacter(ch.id);
      }
    });
    ui.charSwitcher.appendChild(btn);
  }
}

async function loadResponsesForCharacter(charConfig) {
  const url = charConfig?.responsesFile || './responses.json';
  try {
    const res = await fetch(url);
    if (res.ok) {
      state.responses = await res.json();
    }
  } catch (err) {
    console.warn('[responses] Failed to load:', err?.message || err);
  }
}

async function loadAndActivateCharacter(charId) {
  const charConfig = getCharacterConfig(charId);
  if (!charConfig) return;

  state.loading = true;
  hideMaskConfirmChoices();
  transformCtrl.cancel();
  setLoadingOverlay(true, 0, `กำลังโหลด ${charConfig.label || charConfig.id}...`);

  // Cleanly remove previous GLB models before loading new one
  disposeSkeletonHelper();
  if (state.bundle) {
    scene.remove(state.bundle.forms.normal.root);
    scene.remove(state.bundle.forms.mask.root);
    disposeCharacterBundle(state.bundle);
    state.bundle = null;
  }

  state.activeCharId = charConfig.id;
  state.form = 'normal';
  state.mood = state.charMoods[charConfig.id] ?? 50;
  renderCharacterSwitcher();

  const dracoPath = getCharactersConfig().dracoDecoderPath;

  try {
    const [bundle] = await Promise.all([
      loadCharacterBundle(charConfig, dracoPath, (pct) => {
        setLoadingOverlay(true, pct, `กำลังโหลดโมเดล 3 มิติ (.glb)...`);
      }),
      loadResponsesForCharacter(charConfig)
    ]);

    state.bundle = bundle;
    bundle.forms.normal.rig.update(state.poseMode, 0, state.mouseNDC);
    bundle.forms.mask.rig.update(state.poseMode, 0, state.mouseNDC);
    bundle.forms.normal.root.visible = true;
    bundle.forms.mask.root.visible = false;
    scene.add(bundle.forms.normal.root);
    scene.add(bundle.forms.mask.root);

    setActiveForm('normal');
    setInitialCameraFraming();
    state.loading = false;
    setLoadingOverlay(false, 100, 'พร้อมใช้งาน');
    updateHUD();
  } catch (err) {
    console.error('[glb-loader] Failed to load character:', err);
    state.loading = false;
    setLoadingOverlay(true, 0, 'โหลดโมเดลไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ');
  }
}

// ======================================================
// 9. Event Listeners & Raycaster (Bound to Real GLB Meshes)
// ======================================================
function startUnifiedMaskTransform() {
  if (state.loading || transformCtrl.isTransforming() || state.form !== 'normal') return;
  hideMaskConfirmChoices();
  if (state.walkMode || walkCtrl.returningCenter) {
    setWalkMode(false, { walkBackToCenter: false });
  }
  if (state.poseMode !== 'idle') {
    state.poseMode = 'idle';
    updatePoseUI();
  }
  getActiveFormObj()?.rig?.resetUserPose?.();
  setManualExpression('normal');
  transformCtrl.start(1, getActiveCharConfig(), state.mood);
}

ui.btnMask?.addEventListener('click', () => {
  if (state.loading || transformCtrl.isTransforming()) return;
  if (state.form === 'normal') {
    if (SKIP_MASK_CONFIRM) {
      closeAllDrawers();
      if (state.inspectSkeleton) setSkeletonMode(false);
      if (state.inspectAiSkeleton) setAiSkeletonMode(false);
      startUnifiedMaskTransform();
      return;
    }
    if (maskConfirmOpen) {
      hideMaskConfirmChoices();
    } else {
      showMaskConfirmChoices();
    }
    return;
  }
  hideMaskConfirmChoices();
  if (state.walkMode || walkCtrl.returningCenter) {
    setWalkMode(false, { walkBackToCenter: false });
  }
  if (state.poseMode !== 'idle') {
    state.poseMode = 'idle';
    updatePoseUI();
  }
  getActiveFormObj()?.rig?.resetUserPose?.();
  setManualExpression('normal');
  transformCtrl.start(-1, getActiveCharConfig(), state.mood);
});

ui.btnMaskConfirm?.addEventListener('click', (e) => {
  e.stopPropagation();
  startUnifiedMaskTransform();
});

ui.btnMaskCancel?.addEventListener('click', (e) => {
  e.stopPropagation();
  hideMaskConfirmChoices();
  const declined = resolveInteractionPick('mask_decline', 'normal', { companionOnly: true });
  showFloatingSpeech('', declined?.picked || 'โอเคค่ะ งั้นยังไม่สวมนะคะ~', 'normal');
});

ui.btnOutfit?.addEventListener('click', () => setOutfitDrawerOpen(!drawerState.outfitOpen));
ui.btnOutfitClose?.addEventListener('click', () => setOutfitDrawerOpen(false));
ui.btnExpression?.addEventListener('click', () => setExpressionDrawerOpen(!drawerState.expressionOpen));
ui.btnExpressionReset?.addEventListener('click', () => {
  setManualExpression('normal');
  reactToExpressionPick('normal');
});
ui.btnExpressionClose?.addEventListener('click', () => setExpressionDrawerOpen(false));
ui.btnPoseDrawer?.addEventListener('click', () => setPoseDrawerOpen(!drawerState.poseOpen));
ui.btnPoseClose?.addEventListener('click', () => setPoseDrawerOpen(false));
ui.btnInspectDrawer?.addEventListener('click', () => setInspectDrawerOpen(!inspectState.drawerOpen));

const btnStoryDrawer = document.getElementById('btn-story-drawer');
const storyPlayer = createStoryPlayer({
  panelEl: document.getElementById('story-panel'),
  toggleBtnEl: btnStoryDrawer,
  closeBtnEl: document.getElementById('btn-story-close'),
  sceneTabsEl: document.getElementById('story-scene-tabs'),
  subStepsEl: document.getElementById('story-substeps'),
  titleEl: document.getElementById('story-scene-title'),
  resetBtnEl: document.getElementById('btn-story-reset'),
  sceneToggleBtnEl: document.getElementById('btn-scene-toggle'),
  flashBtnEl: document.getElementById('btn-camera-flash'),
  api: {
    ensureCharacter: async (charId) => {
      if (state.activeCharId !== charId) {
        await loadAndActivateCharacter(charId);
      }
    },
    getScenePreset: () => nightLabCtrl.getPreset(),
    setScenePreset: (preset, opts) => nightLabCtrl.setPreset(preset, opts),
    getForm: () => state.form,
    setForm: (formKey) => {
      if (formKey !== state.form) {
        resetAllTransformVisuals();
        setActiveForm(formKey);
        groundActiveModelToFloor();
      }
    },
    getActiveFormObj,
    refreshClothingUI: () => {
      if (drawerState.outfitOpen) renderClothingMenu();
    },
    setPose: (poseId) => {
      if (state.walkMode || walkCtrl.returningCenter) {
        setWalkMode(false, { walkBackToCenter: false });
      }
      state.poseMode = poseId;
      getActiveFormObj()?.rig?.resetUserPose?.();
      updatePoseUI();
    },
    setExpression: (exprId) => {
      setManualExpression(exprId || 'normal');
    },
    showDialogue: (text, formKey) => {
      ui.speechBoxWrap?.classList.remove('is-collapsed');
      showFloatingSpeech('', text, formKey);
    },
    spawnSfx: (sfxText, variant) => spawnFloatingSFX(sfxText, variant),
    triggerCameraFlash: () => nightLabCtrl.triggerCameraFlash(),
    isTransforming: () => transformCtrl.isTransforming(),
    cancelTransform: () => {
      transformCtrl.cancel();
      resetAllTransformVisuals();
    },
    startMaskTransform: () => {
      if (!state.loading && !transformCtrl.isTransforming() && state.form === 'normal') {
        startUnifiedMaskTransform();
      }
    },
    resetCamera: () => {
      camPresetState.angleKey = 'front';
      camPresetState.focusKey = 'full';
      camPresetAnim.active = false;
      setInitialCameraFraming();
      updateInspectUI();
    },
    showToast: (msg, kind, ms) => showHudStatusToast(msg, kind, ms)
  }
});

btnStoryDrawer?.addEventListener('click', () => {
  const nextOpen = !storyPlayer.isOpen();
  if (nextOpen) {
    if (state.inspectSkeleton) setSkeletonMode(false);
    if (state.inspectAiSkeleton) setAiSkeletonMode(false);
    closeAllDrawers('story');
  }
  storyPlayer.setOpen(nextOpen);
});
ui.btnAspectRatio?.addEventListener('click', (e) => {
  e.stopPropagation();
  setAspectPopoverOpen(!drawerState.aspectOpen);
});
ui.aspectRatioBtns?.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const ratio = btn.dataset.aspect || 'full';
    applyAspectRatioFrame(ratio);
    setAspectPopoverOpen(false);
    showHudStatusToast(ratio === 'full' ? '🖥️ กรอบหน้าจอ: เต็มจอ' : `📐 กรอบหน้าจอ: ${ratio}`, 'info', 1800);
  });
});

ui.btnSpeechHide?.addEventListener('click', () => {
  ui.speechBoxWrap?.classList.add('is-collapsed');
});

ui.btnSpeechShow?.addEventListener('click', () => {
  ui.speechBoxWrap?.classList.remove('is-collapsed');
});

ui.btnOutfitAllOn?.addEventListener('click', () => {
  const formObj = getActiveFormObj();
  if (!formObj?.clothing) return;
  formObj.clothing.setAllVisible(true);
  groundActiveModelToFloor();
  renderClothingMenu();
  triggerInteraction('outfit_on');
});

ui.btnOutfitAllOff?.addEventListener('click', () => {
  const formObj = getActiveFormObj();
  if (!formObj?.clothing) return;
  formObj.clothing.setAllVisible(false);
  groundActiveModelToFloor();
  renderClothingMenu();
  triggerInteraction('outfit_off');
});

ui.poseModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.poseMode || 'idle';
    if (state.walkMode && mode !== 'idle') {
      // Smoothly exit Walk Mode; pose-to-pose blending glides root & bones seamlessly into the selected pose
      setWalkMode(false, { walkBackToCenter: false });
    } else if (state.walkMode && mode === 'idle') {
      setWalkMode(false, { walkBackToCenter: true });
    }
    state.poseMode = mode;
    const formObj = getActiveFormObj();
    formObj?.rig?.resetUserPose?.();
    if (mode === 'rest') {
      formObj?.expressions?.clearAll?.();
    }
    updatePoseUI();
  });
});

ui.btnWalkMode?.addEventListener('click', () => {
  if (state.loading || transformCtrl.isTransforming()) return;
  setWalkMode(!state.walkMode, { walkBackToCenter: true });
});

ui.btnWalkCenter?.addEventListener('click', () => {
  if (!state.walkMode || transformCtrl.isTransforming()) return;
  requestWalkReturnToCenter();
});

const WALK_KEY_MAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right'
};
window.addEventListener('keydown', (e) => {
  if (!state.walkMode || state.loading || transformCtrl.isTransforming()) return;
  const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  const dir = WALK_KEY_MAP[e.code];
  if (!dir) return;
  walkCtrl.keys[dir] = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
window.addEventListener('keyup', (e) => {
  const dir = WALK_KEY_MAP[e.code];
  if (!dir) return;
  walkCtrl.keys[dir] = false;
});
window.addEventListener('blur', () => {
  walkCtrl.keys.up = walkCtrl.keys.down = walkCtrl.keys.left = walkCtrl.keys.right = false;
});

ui.camAngleBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.angle && CAM_ANGLES[btn.dataset.angle]) {
      applyCameraPreset(camPresetState.focusKey, btn.dataset.angle);
    }
  });
});

ui.camFocusBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.focus) {
      applyCameraPreset(btn.dataset.focus, camPresetState.angleKey);
    }
  });
});

ui.btnCameraReset?.addEventListener('click', () => {
  camPresetState.angleKey = 'front';
  camPresetState.focusKey = 'full';
  camPresetAnim.active = false;
  setInitialCameraFraming();
  updateInspectUI();
});

ui.btnInspectClose?.addEventListener('click', () => {
  setInspectDrawerOpen(false);
});

ui.btnInspectTurntable?.addEventListener('click', () => {
  inspectState.turntableActive = !inspectState.turntableActive;
  if (inspectState.turntableActive) {
    camPresetAnim.active = false;
    const { target } = getFocusTargetAndDist(camPresetState.focusKey);
    controls.target.copy(target);
    controls.update();
  }
  updateInspectUI();
});

ui.btnInspectHideHair?.addEventListener('click', () => {
  state.inspectHideHair = !state.inspectHideHair;
  applyInspectMaterialToggles();
  updateInspectUI();
});

ui.btnInspectClayMode?.addEventListener('click', () => {
  state.inspectClayMode = !state.inspectClayMode;
  applyInspectMaterialToggles();
  updateInspectUI();
});

ui.btnInspectSkeleton?.addEventListener('click', () => {
  setSkeletonMode(!state.inspectSkeleton);
});

ui.btnBoneReset?.addEventListener('click', () => {
  const formObj = getActiveFormObj();
  formObj?.rig?.resetUserPose?.();
  showHudStatusToast('🔄 รีเซ็ตท่าดึงเรียบร้อยแล้ว', 'ok', 2200);
});

ui.btnBoneClose?.addEventListener('click', () => {
  setSkeletonMode(false);
});

ui.btnInspectAiSkeleton?.addEventListener('click', () => {
  setAiSkeletonMode(!state.inspectAiSkeleton);
});

ui.btnAiSkeletonClose?.addEventListener('click', () => {
  setAiSkeletonMode(false);
});

ui.btnAiCopyRig?.addEventListener('click', async () => {
  const formObj = getActiveFormObj();
  if (!formObj?.rig?.getDebugRigReport) return;
  const report = formObj.rig.getDebugRigReport(state.poseMode);
  report.barefoot = !!formObj.clothing?.isBarefoot?.();
  report.hasBarefootMorph = !!formObj.clothing?.hasBarefootMorph;
  const text = JSON.stringify(report, null, 2);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    showHudStatusToast('📋 คัดลอกค่ากระดูกสำหรับ AI แล้ว (วางส่งในแชทได้เลย)', 'ok', 3200);
  } catch (_) {
    console.log('[AI Rig Report]', text);
    showHudStatusToast('คัดลอกไม่สำเร็จ (ดูค่าใน Console ได้)', 'warn', 3200);
  }
});

// Draggable Horizontal Top Mood Bar (1–100)
if (ui.moodTrack) {
  let moodDragging = false;
  let moodPointerId = null;

  const setMoodDirect = (val) => {
    const nextMood = clamp(Math.round(val), 1, 100);
    if (nextMood === state.mood) return;
    state.mood = nextMood;
    state.charMoods[state.activeCharId] = nextMood;
    if (state.expression !== 'normal') setManualExpression('normal');
    updateHUD();
  };

  const applyMoodFromClientX = (clientX) => {
    const rect = ui.moodTrack.getBoundingClientRect();
    if (rect.width <= 1) return;
    const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
    setMoodDirect(1 + ratio * 99);
  };

  ui.moodTrack.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    e.preventDefault();
    moodDragging = true;
    moodPointerId = e.pointerId;
    ui.moodTrack.classList.add('is-dragging');
    try { ui.moodTrack.setPointerCapture(e.pointerId); } catch (_) {}
    applyMoodFromClientX(e.clientX);
  });

  ui.moodTrack.addEventListener('pointermove', (e) => {
    if (!moodDragging || e.pointerId !== moodPointerId) return;
    e.stopPropagation();
    e.preventDefault();
    applyMoodFromClientX(e.clientX);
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
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') delta = 5;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') delta = -5;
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

// Pointer tracking & Real GLB Mesh Raycaster (canvas-rect aware for Aspect Ratio Frame Switcher)
function getCanvasNDCFromEvent(e, out = new THREE.Vector2()) {
  const rect = renderer.domElement.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  return out.set(
    ((e.clientX - rect.left) / w) * 2 - 1,
    -((e.clientY - rect.top) / h) * 2 + 1
  );
}

window.addEventListener('pointermove', (e) => {
  getCanvasNDCFromEvent(e, state.mouseNDC);
});

const raycaster = new THREE.Raycaster();
const pointerDownPos = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.loading || transformCtrl.isTransforming()) return;
  const dragDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dragDist > 8) return;

  const formObj = getActiveFormObj();
  if (!formObj) return;

  const tapNDC = getCanvasNDCFromEvent(e, new THREE.Vector2());
  raycaster.setFromCamera(tapNDC, camera);
  const visibleTargets = formObj.hitMeshes.filter((m) => m.visible);
  const hits = raycaster.intersectObjects(visibleTargets, false);

  if (hits.length > 0) {
    const zone = hits[0].object.userData.hitZone || 'touch_body';
    formObj.rig?.triggerReaction?.(zone);
    formObj.expressions?.triggerReaction?.(zone, state.mood);
    triggerInteraction(resolveTouchInteractionKey(zone, hits[0].point, formObj));
    return;
  }

  // Interactive Walk Mode: short click/tap (< 6px drag) on stage floor sets walk destination
  if (state.walkMode && dragDist < 6) {
    const floorHits = raycaster.intersectObject(floor, false);
    if (floorHits.length > 0 && floorHits[0].point.y > -0.025) {
      setWalkClickTarget(floorHits[0].point.x, floorHits[0].point.z);
      return;
    }
  }

  closeAllDrawers();
});

window.addEventListener('resize', () => {
  applyAspectRatioFrame(state.aspectRatio || 'full');
});

// ======================================================
// 9.5 Auto 6-Angle Screenshot (3×2 PNG) & 360° Auto Video Recorder
// ======================================================
let _toastTimer = null;
function showHudStatusToast(text, variant = 'info', durationMs = 3200) {
  if (!text || !ui.hudStatusToast) return;
  if (_toastTimer) {
    clearTimeout(_toastTimer);
    _toastTimer = null;
  }
  ui.hudStatusToast.textContent = text;
  ui.hudStatusToast.className = `hud-status-toast is-visible${variant === 'warn' ? ' is-warn' : (variant === 'ok' ? ' is-ok' : '')}`;
  ui.hudStatusToast.setAttribute('aria-hidden', 'false');
  _toastTimer = setTimeout(() => {
    if (!ui.hudStatusToast) return;
    ui.hudStatusToast.classList.remove('is-visible');
    ui.hudStatusToast.setAttribute('aria-hidden', 'true');
  }, durationMs);
}

let isCapturing6Angles = false;

async function captureSingleSnapshot() {
  if (isCapturing6Angles || state.loading || auto360Recorder.isActive()) return;
  try {
    renderer.render(scene, camera);
    const srcW = renderer.domElement.width;
    const srcH = renderer.domElement.height;
    const snapCanvas = document.createElement('canvas');
    snapCanvas.width = srcW;
    snapCanvas.height = srcH;
    const ctx = snapCanvas.getContext('2d');

    const bgGrad = ctx.createRadialGradient(
      srcW * 0.5, srcH * 0.48, Math.min(srcW, srcH) * 0.08,
      srcW * 0.5, srcH * 0.5, Math.max(srcW, srcH) * 0.72
    );
    bgGrad.addColorStop(0, '#252b36');
    bgGrad.addColorStop(1, '#0f1218');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, srcW, srcH);
    ctx.drawImage(renderer.domElement, 0, 0, srcW, srcH);

    const blob = await new Promise((resolve) => snapCanvas.toBlob(resolve, 'image/png'));
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `${state.activeCharId}_${state.form}_snap_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1500);
      showHudStatusToast('✅ บันทึกภาพหน้าจอสำเร็จ (.png)', 'ok');
    } else {
      showHudStatusToast('ไม่สามารถสร้างไฟล์ภาพได้', 'warn');
    }
  } catch (err) {
    console.error('[captureSnap] Failed:', err);
    showHudStatusToast('แคปภาพหน้าจอไม่สำเร็จ', 'warn');
  }
}

ui.btnCaptureSnap?.addEventListener('click', () => {
  captureSingleSnapshot();
});

async function captureSixAnglesGrid() {
  if (isCapturing6Angles || state.loading || auto360Recorder.isActive()) return;
  isCapturing6Angles = true;
  stopInspectTurntable();
  camPresetAnim.active = false;
  closeAllDrawers();

  if (ui.btnCapture6) {
    ui.btnCapture6.disabled = true;
    ui.btnCapture6.classList.add('is-capturing');
  }
  if (ui.capture6Label) ui.capture6Label.textContent = 'กำลังถ่าย';
  showHudStatusToast('📸 กำลังถ่ายภาพ 6 มุมอัตโนมัติ...', 'info', 2500);

  const savedPos = camera.position.clone();
  const savedTarget = controls.target.clone();
  const savedDamping = controls.enableDamping;
  controls.enableDamping = false;

  try {
    const srcW = renderer.domElement.width;
    const srcH = renderer.domElement.height;
    const cols = 3;
    const rows = 2;
    const cellW = 640;
    const cellH = clamp(Math.round(cellW * (srcH / Math.max(1, srcW))), 480, 900);
    const pad = 12;

    const sheet = document.createElement('canvas');
    sheet.width = cols * cellW + (cols + 1) * pad;
    sheet.height = rows * cellH + (rows + 1) * pad;
    const ctx = sheet.getContext('2d');

    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, sheet.width, sheet.height);

    const { target, dist } = getFocusTargetAndDist(camPresetState.focusKey);

    for (let i = 0; i < CAPTURE_6_KEYS.length; i++) {
      const key = CAPTURE_6_KEYS[i];
      const ang = CAM_ANGLES[key];
      const pose = computeCameraPoseFromTarget(target, dist, ang.az, ang.elev);
      camera.position.copy(pose.pos);
      controls.target.copy(pose.target);
      camera.lookAt(pose.target);
      controls.update();
      renderer.render(scene, camera);

      const col = i % cols;
      const row = Math.floor(i / cols);
      const dx = pad + col * (cellW + pad);
      const dy = pad + row * (cellH + pad);

      // Studio radial backdrop for transparent WebGL canvas
      const bgGrad = ctx.createRadialGradient(
        dx + cellW * 0.5, dy + cellH * 0.45, cellW * 0.08,
        dx + cellW * 0.5, dy + cellH * 0.5, cellW * 0.85
      );
      bgGrad.addColorStop(0, '#252b36');
      bgGrad.addColorStop(1, '#0f1218');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(dx, dy, cellW, cellH);

      // Preserve aspect ratio cleanly inside cell
      const srcAspect = srcW / Math.max(1, srcH);
      const cellAspect = cellW / cellH;
      let drawW = cellW;
      let drawH = cellH;
      let offX = 0;
      let offY = 0;
      if (srcAspect > cellAspect) {
        drawH = cellW / srcAspect;
        offY = (cellH - drawH) * 0.5;
      } else {
        drawW = cellH * srcAspect;
        offX = (cellW - drawW) * 0.5;
      }
      ctx.drawImage(renderer.domElement, 0, 0, srcW, srcH, dx + offX, dy + offY, drawW, drawH);

      // Angle label pill
      ctx.fillStyle = 'rgba(12, 16, 26, 0.72)';
      ctx.fillRect(dx + 10, dy + cellH - 36, 128, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 14px "Segoe UI", Tahoma, sans-serif';
      ctx.fillText(ang.label, dx + 18, dy + cellH - 18);

      // Subtle frame border
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(dx, dy, cellW, cellH);
    }

    // Restore user's camera immediately
    camera.position.copy(savedPos);
    controls.target.copy(savedTarget);
    controls.enableDamping = savedDamping;
    controls.update();
    renderer.render(scene, camera);

    const blob = await new Promise((resolve) => sheet.toBlob(resolve, 'image/png'));
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `${state.activeCharId}_${state.form}_6angles_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
      }, 1500);
      showHudStatusToast('✅ บันทึกภาพ 6 มุมสำเร็จ (.png)', 'ok');
    } else {
      showHudStatusToast('ไม่สามารถสร้างไฟล์ภาพ 6 มุมได้', 'warn');
    }
  } catch (err) {
    console.error('[capture6] Failed:', err);
    camera.position.copy(savedPos);
    controls.target.copy(savedTarget);
    controls.enableDamping = savedDamping;
    controls.update();
    showHudStatusToast('บันทึกภาพ 6 มุมไม่สำเร็จ', 'warn');
  } finally {
    isCapturing6Angles = false;
    if (ui.btnCapture6) {
      ui.btnCapture6.disabled = false;
      ui.btnCapture6.classList.remove('is-capturing');
    }
    if (ui.capture6Label) ui.capture6Label.textContent = '6 มุม';
  }
}

ui.btnCapture6?.addEventListener('click', () => {
  captureSixAnglesGrid();
});

const auto360Recorder = createAuto360Recorder({
  canvas: renderer.domElement,
  camera,
  controls,
  onNotice: (msg, variant) => showHudStatusToast(msg, variant),
  onStateChange: ({ active, paused, progress }) => {
    if (ui.btnRecord360) {
      ui.btnRecord360.classList.toggle('is-recording', active && !paused);
      ui.btnRecord360.classList.toggle('is-paused', active && paused);
      ui.btnRecord360.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (ui.btnRecordClip) {
      ui.btnRecordClip.disabled = active;
    }
    if (ui.record360Icon) {
      ui.record360Icon.textContent = active ? (paused ? '⏸️' : '🔴') : '🎥';
    }
    if (ui.record360Label) {
      ui.record360Label.textContent = active ? `${progress}%` : '360°';
    }
  }
});

const freeClipRecorder = createFreeCameraRecorder({
  canvas: renderer.domElement,
  onNotice: (msg, variant) => showHudStatusToast(msg, variant),
  onStateChange: ({ active, paused, timeText }) => {
    if (ui.btnRecordClip) {
      ui.btnRecordClip.classList.toggle('is-recording', active && !paused);
      ui.btnRecordClip.classList.toggle('is-paused', active && paused);
      ui.btnRecordClip.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    if (ui.btnRecord360) {
      ui.btnRecord360.disabled = active;
    }
    if (ui.recordClipIcon) {
      ui.recordClipIcon.textContent = active ? (paused ? '⏸️' : '🔴') : '🎬';
    }
    if (ui.recordClipLabel) {
      ui.recordClipLabel.textContent = active ? (timeText || '00:00') : 'อัดคลิป';
    }
  }
});

ui.btnRecord360?.addEventListener('click', () => {
  if (state.loading || isCapturing6Angles || freeClipRecorder.isActive()) return;
  stopInspectTurntable();
  camPresetAnim.active = false;
  closeAllDrawers();
  auto360Recorder.start(`${state.activeCharId}_${state.form}`, 10.0);
});

ui.btnRecordClip?.addEventListener('click', () => {
  if (state.loading || isCapturing6Angles || auto360Recorder.isActive()) return;
  freeClipRecorder.start(`${state.activeCharId}_${state.form}`, 60.0);
});

// ======================================================
// 10. Main Render Loop, visibilitychange Guard & Startup
// ======================================================
const clock = new THREE.Clock();
let elapsedSec = 0;

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (auto360Recorder.isActive()) {
      auto360Recorder.pauseForHiddenTab();
    }
    if (freeClipRecorder.isActive()) {
      freeClipRecorder.pauseForHiddenTab();
    }
  } else {
    // Reset delta clock on tab return to prevent large time-jump spikes
    clock.getDelta();
    if (auto360Recorder.isActive()) {
      auto360Recorder.resumeFromVisibleTab();
    }
    if (freeClipRecorder.isActive()) {
      freeClipRecorder.resumeFromVisibleTab();
    }
  }
});

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = document.hidden ? 0 : Math.min(Math.max(rawDt, 0), 0.05);
  elapsedSec += dt;

  // 1. Advance unified transformation choreography & mid-tornado form swap using clamped dt
  transformCtrl.stepPose(dt, getActiveCharConfig());

  // 2. Update active form's isolated rig, expressions & shaders (100% opaque single form)
  const walkInput = stepInteractiveWalk(dt);
  const formObj = getActiveFormObj();
  if (formObj) {
    const txOverlay = transformCtrl.getPoseOverlay();
    formObj.rig.update(state.poseMode, elapsedSec, state.mouseNDC, txOverlay, state.expression, walkInput);
    if (state.poseMode === 'walk_loop' && formObj.rig.isWalkLoopFinished?.()) {
      state.poseMode = 'idle';
      updatePoseUI();
    }
    formObj.expressions?.update?.(dt, {
      poseMode: state.poseMode,
      mood: state.mood,
      txOverlay,
      manualExpression: state.expression
    });
    formObj.materials.updateFrame();
    if (formObj.root) {
      contactShadowMesh.position.x = formObj.root.position.x;
      contactShadowMesh.position.z = formObj.root.position.z;
    }
  }

  // 3. Sync wooden mask prop, shader uniforms, roaming tornado & lightning bolts AFTER rig update (zero lag)
  transformCtrl.syncVisuals(formObj, state.bundle);
  nightLabCtrl.update(dt);

  if (auto360Recorder.isActive()) {
    auto360Recorder.update(dt);
  } else {
    updateCameraPresetAnim(dt);
    updateInspectTurntable(dt);
  }
  if (activeAiSkeletonHelper?.update) {
    activeAiSkeletonHelper.update();
  }
  controls.update();
  renderer.render(scene, camera);

  // Capture composited dark-studio frame AFTER WebGL render for free-camera clip recording
  if (freeClipRecorder.isActive()) {
    freeClipRecorder.update(dt);
  }

  if (drawerState.outfitOpen) {
    updateClothingCallouts();
  }
  if (drawerState.expressionOpen) {
    updateExpressionFloatingPositions();
  }
  if (drawerState.poseOpen) {
    updatePoseFloatingPositions();
  }
  if (inspectState.drawerOpen) {
    updateInspectCallouts();
  }
  if (state.inspectSkeleton) {
    boneManipulator.update();
  }
  romInspector.update(dt);
}

// Automatic Screen Wake Lock (prevents mobile screen dimming/sleep during 3D viewing, 360° orbit, or clip recording)
let screenWakeLockSentinel = null;
let screenWakeLockRequesting = false;

async function requestScreenWakeLock() {
  if (screenWakeLockSentinel && !screenWakeLockSentinel.released) return;
  if (screenWakeLockRequesting) return;
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || !navigator.wakeLock?.request) return;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  screenWakeLockRequesting = true;
  try {
    const sentinel = await navigator.wakeLock.request('screen');
    screenWakeLockSentinel = sentinel;
    sentinel.addEventListener('release', () => {
      if (screenWakeLockSentinel === sentinel) {
        screenWakeLockSentinel = null;
      }
    });
  } catch (_) {
    // Gracefully ignore unsupported environments, low-power mode, or policy denials
  } finally {
    screenWakeLockRequesting = false;
  }
}

async function releaseScreenWakeLock() {
  const sentinel = screenWakeLockSentinel;
  screenWakeLockSentinel = null;
  if (!sentinel || sentinel.released) return;
  try {
    await sentinel.release();
  } catch (_) {
    // Ignore release errors during unload
  }
}

function initScreenWakeLock() {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  requestScreenWakeLock();

  const onFirstUserGesture = () => {
    requestScreenWakeLock();
  };
  window.addEventListener('pointerdown', onFirstUserGesture, { once: true, passive: true });
  window.addEventListener('touchstart', onFirstUserGesture, { once: true, passive: true });
  window.addEventListener('click', onFirstUserGesture, { once: true, passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      requestScreenWakeLock();
    } else {
      releaseScreenWakeLock();
    }
  });
  window.addEventListener('pagehide', () => {
    releaseScreenWakeLock();
  });
  window.addEventListener('beforeunload', () => {
    releaseScreenWakeLock();
  });
}

async function init() {
  // Clean up any legacy persisted transformation state from older builds
  try {
    window.localStorage?.removeItem('maskViewer.transformState.v1');
  } catch (_) { /* ignore storage errors */ }

  initScreenWakeLock();
  updateCompanionUI();
  for (const btn of ui.companionBtns) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      setCompanion(btn.dataset.companion);
    });
  }
  const cfg = await loadCharactersConfig('./characters.json');
  await loadAndActivateCharacter(cfg.defaultCharacter || 'student_01');
  scheduleAmbientSpeech();
  animate();
}

init();
