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
import { createWakeLockManager, createAuto360Recorder } from './src/video-recorder.js';

// ======================================================
// 1. Application State
// ======================================================
const state = {
  activeCharId: 'student_01',
  form: 'normal',        // 'normal' | 'mask'
  poseMode: 'idle',      // 'idle' | 'rest'
  mood: 50,
  inspectHideHair: false,
  inspectHideEyes: false,
  inspectClayMode: false,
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
scene.add(new THREE.AmbientLight(0xfff1e4, 0.36));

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

// Soft Contact Shadow at y = 0.0012
const contactShadowCanvas = document.createElement('canvas');
contactShadowCanvas.width = 256;
contactShadowCanvas.height = 256;
const csCtx = contactShadowCanvas.getContext('2d');
const csGrad = csCtx.createRadialGradient(128, 128, 10, 128, 128, 128);
csGrad.addColorStop(0.00, 'rgba(8, 6, 8, 0.68)');
csGrad.addColorStop(0.32, 'rgba(12, 9, 10, 0.44)');
csGrad.addColorStop(0.68, 'rgba(16, 12, 14, 0.14)');
csGrad.addColorStop(1.00, 'rgba(20, 16, 18, 0.00)');
csCtx.fillStyle = csGrad;
csCtx.fillRect(0, 0, 256, 256);

const contactShadowTex = new THREE.CanvasTexture(contactShadowCanvas);
const contactShadowMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(0.88, 0.88),
  new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.74, depthWrite: false })
);
contactShadowMesh.rotation.x = -Math.PI / 2;
contactShadowMesh.position.y = 0.0012;
contactShadowMesh.renderOrder = 1;
scene.add(contactShadowMesh);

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
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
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
  front:     { az: 0,   elev: 4 },
  angle:     { az: 38,  elev: 6 },
  side:      { az: 90,  elev: 3 },
  backAngle: { az: 135, elev: 6 },
  back:      { az: 180, elev: 4 },
  top:       { az: 18,  elev: 52 },
  low:       { az: 18,  elev: -24 }
};

const INSPECT_ANGLES = {
  front:    { az: 0,   elev: 4 },
  left45:   { az: 45,  elev: 5 },
  left90:   { az: 90,  elev: 3 },
  back180:  { az: 180, elev: 4 },
  lowChin:  { az: 16,  elev: -24 },
  topCrown: { az: 0,   elev: 62 }
};

const camPresetState = { angleKey: 'front', focusKey: 'full', drawerOpen: false, cleanMode: false };
const inspectState = { drawerOpen: false, focusMode: 'head', angleKey: 'front', turntableActive: false, turntableSecPerRev: 12 };
const drawerState = { outfitOpen: false, poseOpen: false };
const camPresetAnim = { active: false, targetPos: new THREE.Vector3(), targetLook: new THREE.Vector3() };

controls.addEventListener('start', () => {
  camPresetAnim.active = false;
  stopInspectTurntable();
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
  stopInspectTurntable();

  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const narrowScale = aspect < 0.75 ? 1.12 : 1.0;
  const ang = CAM_ANGLES[angleKey] || CAM_ANGLES.front;
  const initFrame = getInitialCameraFraming();
  const h = getActiveFormObj()?.totalHeight || 1.65;

  let target = initFrame.target.clone();
  let dist = initFrame.dist;

  switch (focusKey) {
    case 'face':
      getRealHeadTarget(target);
      dist = 0.56 * narrowScale;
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
      target.set(0, clamp(_tmpHipsPos.y, 0.65, 0.92), 0);
      dist = initFrame.dist;
      break;
  }

  const pose = computeCameraPoseFromTarget(target, dist, ang.az, ang.elev);
  camPresetAnim.targetPos.copy(pose.pos);
  camPresetAnim.targetLook.copy(pose.target);
  camPresetAnim.active = true;
  updateCameraPresetUI();
}

function applyInspectCameraPreset(angleKey = inspectState.angleKey) {
  inspectState.angleKey = angleKey;
  stopInspectTurntable();

  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const narrowScale = aspect < 0.75 ? 1.12 : 1.0;
  const ang = INSPECT_ANGLES[angleKey] || INSPECT_ANGLES.front;
  const initFrame = getInitialCameraFraming();

  const target = new THREE.Vector3();
  let dist = initFrame.dist;

  if (inspectState.focusMode === 'head') {
    // Always target real cf_J_Head world position (fallback 88% height) so face fills frame
    getRealHeadTarget(target);
    dist = 0.54 * narrowScale;
  } else {
    getRealHipsTarget(_tmpHipsPos);
    target.set(_tmpHipsPos.x, clamp(_tmpHipsPos.y, 0.65, 0.92), _tmpHipsPos.z);
    dist = initFrame.dist;
  }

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
  if (!inspectState.turntableActive || camPresetAnim.active) return;
  const omega = (Math.PI * 2) / Math.max(4, inspectState.turntableSecPerRev);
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
  speechLayer: document.getElementById('speech-layer'),
  topRightTools: document.getElementById('top-right-tools'),
  leftMoodHud: document.getElementById('left-mood-hud'),
  bottomHud: document.getElementById('bottom-hud'),
  charSwitcher: document.getElementById('char-switcher'),
  moodTrack: document.getElementById('mood-bar-track'),
  moodEmoji: document.getElementById('mood-emoji'),
  moodFill: document.getElementById('mood-bar-fill'),
  btnMask: document.getElementById('btn-mask'),
  btnOutfit: document.getElementById('btn-outfit'),
  outfitDrawer: document.getElementById('outfit-drawer'),
  clothingList: document.getElementById('clothing-list'),
  btnOutfitAllOn: document.getElementById('btn-outfit-all-on'),
  btnOutfitAllOff: document.getElementById('btn-outfit-all-off'),
  btnPoseDrawer: document.getElementById('btn-pose-drawer'),
  poseDrawer: document.getElementById('pose-drawer'),
  poseModeBtns: document.querySelectorAll('.pose-mode-btn'),
  rigStatusNote: document.getElementById('rig-status-note'),
  btnCameraDrawer: document.getElementById('btn-camera-drawer'),
  cameraDrawer: document.getElementById('camera-drawer'),
  btnRecord360: document.getElementById('btn-record-360'),
  btnWakeLock: document.getElementById('btn-wake-lock'),
  hudStatusToast: document.getElementById('hud-status-toast'),
  btnHideUi: document.getElementById('btn-hide-ui'),
  btnCameraReset: document.getElementById('btn-camera-reset'),
  camAngleBtns: document.querySelectorAll('.cam-angle-btn'),
  camFocusBtns: document.querySelectorAll('.cam-focus-btn'),
  btnInspectDrawer: document.getElementById('btn-inspect-drawer'),
  inspectDrawer: document.getElementById('inspect-drawer'),
  inspectFocusBtns: document.querySelectorAll('.inspect-focus-btn'),
  inspectAngleBtns: document.querySelectorAll('.inspect-angle-btn'),
  btnInspectTurntable: document.getElementById('btn-inspect-turntable'),
  inspectSpeedBtns: document.querySelectorAll('.inspect-speed-btn'),
  btnInspectHideHair: document.getElementById('btn-inspect-hide-hair'),
  btnInspectHideEyes: document.getElementById('btn-inspect-hide-eyes'),
  btnInspectClayMode: document.getElementById('btn-inspect-clay-mode')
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
// 5. Floating Speech Bubbles, Floating SFX & Mood 1-100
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

function showFloatingSpeech(speaker, text, formOverride = null) {
  if (!text || !ui.speechLayer) return;
  ui.speechLayer.querySelectorAll('.speech-bubble').forEach((oldEl) => oldEl.remove());

  state.speechSideToggle *= -1;
  const isRight = state.speechSideToggle > 0;
  const isMaskStyle = formOverride ? formOverride === 'mask' : state.form === 'mask';

  const el = document.createElement('div');
  el.className = `speech-bubble ${isRight ? 'side-right' : 'side-left'}${isMaskStyle ? ' is-mask' : ''}`;

  const textEl = document.createElement('div');
  textEl.className = 'speech-bubble-text';
  textEl.textContent = text;
  el.appendChild(textEl);
  state.lastSpeechAt = performance.now();
  ui.speechLayer.appendChild(el);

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

  const moodRect = ui.leftMoodHud ? ui.leftMoodHud.getBoundingClientRect() : { top: vh * 0.3, right: 64 };
  const hudRect = ui.bottomHud ? ui.bottomHud.getBoundingClientRect() : null;

  getRealHeadTarget(_tmpHeadPos);
  const pTop = projectWorldToScreen(new THREE.Vector3(_tmpHeadPos.x, _tmpHeadPos.y + 0.16, _tmpHeadPos.z), vw, vh);
  const headTopY = pTop ? pTop.y : vh * 0.18;
  const idealOverheadY = headTopY - bh - 14;
  const posY = idealOverheadY < topSafe ? topSafe : clamp(idealOverheadY, topSafe, Math.max(topSafe, vh * 0.36 - bh));

  const overlapsMoodY = (posY + bh) > (moodRect.top - 8);
  const leftSafe = overlapsMoodY ? Math.max(12, moodRect.right + 10) : 12;
  const overlapsRightHudY = hudRect && hudRect.width > 0 && (posY + bh) > (hudRect.top - 8);
  const rightSafe = overlapsRightHudY ? Math.min(vw - 12, hudRect.left - 10) : (vw - 12);

  const posX = !isRight
    ? clamp(vw * 0.48 - bw - 8, leftSafe, Math.max(leftSafe, rightSafe - bw))
    : clamp(vw * 0.52 + 8, leftSafe, Math.max(leftSafe, rightSafe - bw));

  el.style.left = `${Math.round(posX)}px`;
  el.style.top = `${Math.round(posY)}px`;

  requestAnimationFrame(() => {
    if (el.dataset.exiting !== '1') el.classList.add('is-visible');
  });

  const holdMs = clamp(7200 + text.length * 120, 8500, 15000);
  el._dismissTimer = setTimeout(() => dismissSpeechBubble(el), holdMs);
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
  const posY = clamp(vh * (0.34 + Math.random() * 0.28), 90, vh - 90);

  const el = document.createElement('div');
  const cls = variant || (state.form === 'mask' ? 'sfx-mask' : '');
  el.className = cls ? `sfx-pop ${cls}` : 'sfx-pop';
  el.textContent = sfxText;
  el.style.left = `${Math.round(posX)}px`;
  el.style.top = `${Math.round(posY)}px`;
  ui.sfxLayer.appendChild(el);
  el.addEventListener('animationend', () => el.remove(), { once: true });
}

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

function getResponsesBucketOwner() {
  const cfg = getActiveCharConfig();
  const key = cfg?.responsesKey || 'nerd';
  return state.responses?.[key] || state.responses?.nerd || null;
}

function triggerInteraction(actionKey, forceForm = null) {
  const charData = getResponsesBucketOwner();
  if (!charData) return;
  const formKey = forceForm || state.form;
  const formData = charData[formKey];
  const buckets = formData?.[actionKey];
  if (!buckets || buckets.length === 0) return;

  const matched = buckets.find((b) => state.mood >= b.moodMin && state.mood <= b.moodMax) || buckets[0];
  const options = matched.options;
  if (!options || options.length === 0) return;

  const cacheKey = `${state.activeCharId}_${formKey}_${actionKey}_${matched.moodMin}`;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && state.lastPicked[cacheKey] === idx) {
    idx = (idx + 1) % options.length;
  }
  state.lastPicked[cacheKey] = idx;
  const picked = options[idx];

  const delta = picked.moodChange || 0;
  state.mood = clamp(state.mood + delta, 1, 100);
  state.charMoods[state.activeCharId] = state.mood;

  showFloatingSpeech(formData.name || '', picked.text, formKey);
  if (picked.sfx) {
    spawnFloatingSFX(picked.sfx, formKey === 'mask' ? 'sfx-mask' : '');
  }
  updateHUD();
}

function scheduleAmbientSpeech() {
  const wait = 20000 + Math.random() * 16000;
  setTimeout(() => {
    const quiet = performance.now() - (state.lastSpeechAt || 0) > 12000;
    if (quiet && !transformCtrl.isTransforming() && !state.loading && !document.hidden) {
      const pool = getResponsesBucketOwner()?.[state.form]?.random_pool;
      if (Array.isArray(pool) && pool.length > 0) {
        const key = `${state.activeCharId}_${state.form}_pool`;
        let idx = Math.floor(Math.random() * pool.length);
        if (pool.length > 1 && state.lastPicked[key] === idx) idx = (idx + 1) % pool.length;
        state.lastPicked[key] = idx;
        showFloatingSpeech('', pool[idx], state.form);
      }
    }
    scheduleAmbientSpeech();
  }, wait);
}

// ======================================================
// 6. Clothing Toggle UI & Drawers
// ======================================================
function renderClothingMenu() {
  if (!ui.clothingList) return;
  ui.clothingList.textContent = '';

  const formObj = getActiveFormObj();
  const items = formObj?.clothing?.items || [];
  if (items.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'rig-status-note';
    empty.textContent = 'ไม่พบชิ้นส่วนเสื้อผ้าแยกชิ้นในโมเดลนี้';
    ui.clothingList.appendChild(empty);
    return;
  }

  for (const item of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `clothing-item-btn${item.visible ? ' is-on' : ''}`;
    btn.setAttribute('aria-pressed', item.visible ? 'true' : 'false');

    const leftSpan = document.createElement('span');
    leftSpan.textContent = `${item.icon} ${item.label}`;

    const rightSpan = document.createElement('span');
    rightSpan.className = 'clothing-item-state';
    rightSpan.textContent = item.visible ? 'แสดง' : 'ซ่อน';

    btn.append(leftSpan, rightSpan);
    btn.addEventListener('click', () => {
      const next = formObj.clothing.toggleItem(item.key);
      renderClothingMenu();
      triggerInteraction(next ? 'outfit_on' : 'outfit_off');
    });
    ui.clothingList.appendChild(btn);
  }
}

function closeAllDrawers(except = null) {
  if (except !== 'camera') setCameraDrawerOpen(false);
  if (except !== 'inspect') setInspectDrawerOpen(false);
  if (except !== 'outfit') setOutfitDrawerOpen(false);
  if (except !== 'pose') setPoseDrawerOpen(false);
}

function setCameraDrawerOpen(open) {
  camPresetState.drawerOpen = !!open;
  if (camPresetState.drawerOpen) closeAllDrawers('camera');
  ui.cameraDrawer?.classList.toggle('open', camPresetState.drawerOpen);
  ui.cameraDrawer?.setAttribute('aria-hidden', camPresetState.drawerOpen ? 'false' : 'true');
  ui.btnCameraDrawer?.classList.toggle('open', camPresetState.drawerOpen);
  ui.btnCameraDrawer?.setAttribute('aria-expanded', camPresetState.drawerOpen ? 'true' : 'false');
}

function setInspectDrawerOpen(open) {
  inspectState.drawerOpen = !!open;
  if (inspectState.drawerOpen) closeAllDrawers('inspect');
  ui.inspectDrawer?.classList.toggle('open', inspectState.drawerOpen);
  ui.inspectDrawer?.setAttribute('aria-hidden', inspectState.drawerOpen ? 'false' : 'true');
  ui.btnInspectDrawer?.classList.toggle('open', inspectState.drawerOpen);
  ui.btnInspectDrawer?.setAttribute('aria-expanded', inspectState.drawerOpen ? 'true' : 'false');
  updateInspectUI();
}

function setOutfitDrawerOpen(open) {
  drawerState.outfitOpen = !!open;
  if (drawerState.outfitOpen) {
    closeAllDrawers('outfit');
    renderClothingMenu();
  }
  ui.outfitDrawer?.classList.toggle('open', drawerState.outfitOpen);
  ui.outfitDrawer?.setAttribute('aria-hidden', drawerState.outfitOpen ? 'false' : 'true');
  ui.btnOutfit?.classList.toggle('open', drawerState.outfitOpen);
  ui.btnOutfit?.setAttribute('aria-expanded', drawerState.outfitOpen ? 'true' : 'false');
}

function setPoseDrawerOpen(open) {
  drawerState.poseOpen = !!open;
  if (drawerState.poseOpen) closeAllDrawers('pose');
  ui.poseDrawer?.classList.toggle('open', drawerState.poseOpen);
  ui.poseDrawer?.setAttribute('aria-hidden', drawerState.poseOpen ? 'false' : 'true');
  ui.btnPoseDrawer?.classList.toggle('open', drawerState.poseOpen);
  ui.btnPoseDrawer?.setAttribute('aria-expanded', drawerState.poseOpen ? 'true' : 'false');
}

function setCleanCaptureMode(clean) {
  camPresetState.cleanMode = !!clean;
  if (camPresetState.cleanMode) closeAllDrawers();
  document.body.classList.toggle('ui-clean-mode', camPresetState.cleanMode);
  ui.btnHideUi?.setAttribute('aria-pressed', camPresetState.cleanMode ? 'true' : 'false');
}

function updateCameraPresetUI() {
  ui.camAngleBtns.forEach((b) => b.classList.toggle('active', b.dataset.angle === camPresetState.angleKey));
  ui.camFocusBtns.forEach((b) => b.classList.toggle('active', b.dataset.focus === camPresetState.focusKey));
}

function updateInspectUI() {
  ui.inspectFocusBtns.forEach((b) => b.classList.toggle('active', b.dataset.inspectFocus === inspectState.focusMode));
  ui.inspectAngleBtns.forEach((b) => b.classList.toggle('active', b.dataset.inspectAngle === inspectState.angleKey));
  if (ui.btnInspectTurntable) {
    ui.btnInspectTurntable.classList.toggle('active', inspectState.turntableActive);
    ui.btnInspectTurntable.setAttribute('aria-pressed', inspectState.turntableActive ? 'true' : 'false');
  }
  ui.inspectSpeedBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.inspectSpeed) === inspectState.turntableSecPerRev));
  if (ui.btnInspectHideHair) {
    ui.btnInspectHideHair.classList.toggle('active', state.inspectHideHair);
    ui.btnInspectHideHair.setAttribute('aria-pressed', state.inspectHideHair ? 'true' : 'false');
    ui.btnInspectHideHair.textContent = state.inspectHideHair ? '🙈 ซ่อนผมชั่วคราว (เปิด)' : '💇 ซ่อนผมชั่วคราว (ปิด)';
  }
  if (ui.btnInspectHideEyes) {
    ui.btnInspectHideEyes.classList.toggle('active', state.inspectHideEyes);
    ui.btnInspectHideEyes.setAttribute('aria-pressed', state.inspectHideEyes ? 'true' : 'false');
    ui.btnInspectHideEyes.textContent = state.inspectHideEyes ? '👁️ ซ่อนตา (เปิด)' : '👁️ ซ่อนตา (ปิด)';
  }
  if (ui.btnInspectClayMode) {
    ui.btnInspectClayMode.classList.toggle('active', state.inspectClayMode);
    ui.btnInspectClayMode.setAttribute('aria-pressed', state.inspectClayMode ? 'true' : 'false');
    ui.btnInspectClayMode.textContent = state.inspectClayMode ? '🗿 ผิวปูน (เปิด)' : '🗿 ผิวปูน (ปิด)';
  }
}

function updatePoseUI() {
  ui.poseModeBtns.forEach((b) => {
    const act = b.dataset.poseMode === state.poseMode;
    b.classList.toggle('active', act);
    b.setAttribute('aria-pressed', act ? 'true' : 'false');
  });
  if (ui.rigStatusNote) {
    const formObj = getActiveFormObj();
    if (!formObj) {
      ui.rigStatusNote.textContent = 'กำลังโหลดโครงกระดูก...';
    } else if (formObj.rig.hasRig) {
      ui.rigStatusNote.textContent = `Rig: ${formObj.rig.boneCount} กระดูก | ล็อกไหล่ & นิ้วมือ 100% | หุบแขน 58°`;
    } else if (formObj.rig.hasStaticArmRelaxer) {
      ui.rigStatusNote.textContent = 'โหมด Idle หุบแขนผ่อนคลาย 58° (กดสลับ Rest Pose เทียบได้)';
    } else {
      ui.rigStatusNote.textContent = 'Static Mesh — ยืนระดับพื้นปกติ';
    }
  }
}

function updateHUD() {
  const isMask = state.form === 'mask';
  const transforming = transformCtrl.isTransforming();

  if (ui.btnMask) {
    const maskLabel = isMask ? 'ถอดหน้ากาก' : 'สวมหน้ากาก';
    ui.btnMask.textContent = isMask ? '✨' : '🎭';
    ui.btnMask.setAttribute('aria-label', maskLabel);
    ui.btnMask.title = maskLabel;
    ui.btnMask.classList.toggle('active', isMask);
    ui.btnMask.disabled = transforming || state.loading;
  }

  if (ui.moodEmoji) ui.moodEmoji.textContent = getMoodEmoji(state.mood, isMask);
  if (ui.moodTrack) ui.moodTrack.setAttribute('aria-valuenow', String(Math.round(state.mood)));
  if (ui.moodFill) {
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

  updatePoseUI();
  updateInspectUI();
}

// ======================================================
// 7. Form Switching, Inspect Material Sync & 4-Stage Transform
// ======================================================
function applyInspectMaterialToggles() {
  const formObj = getActiveFormObj();
  if (!formObj?.materials) return;
  formObj.materials.setHairHidden(state.inspectHideHair);
  formObj.materials.setEyesHidden(state.inspectHideEyes);
  formObj.materials.setClayMode(state.inspectClayMode);
}

function setActiveForm(nextForm) {
  if (!state.bundle) return;
  state.form = nextForm === 'mask' ? 'mask' : 'normal';
  const { normal, mask } = state.bundle.forms;
  if (normal?.root) normal.root.visible = (state.form === 'normal');
  if (mask?.root) mask.root.visible = (state.form === 'mask');

  applyInspectMaterialToggles();
  renderClothingMenu();
  updateHUD();
}

const transformCtrl = createTransformController(scene, magicLight, {
  onSpeech: (speaker, text, formKey) => showFloatingSpeech(speaker, text, formKey),
  onSfx: (sfxText, variant) => spawnFloatingSFX(sfxText, variant),
  onSwapForm: (nextForm) => setActiveForm(nextForm),
  onStateChange: () => updateHUD(),
  onComplete: (finalForm) => {
    setActiveForm(finalForm);
    triggerInteraction(finalForm === 'mask' ? 'transform_on' : 'transform_off', finalForm);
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
  transformCtrl.cancel();
  setLoadingOverlay(true, 0, `กำลังโหลด ${charConfig.label || charConfig.id}...`);

  // Cleanly remove previous GLB models before loading new one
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
ui.btnMask?.addEventListener('click', () => {
  if (state.loading || transformCtrl.isTransforming()) return;
  const dir = state.form === 'normal' ? 1 : -1;
  transformCtrl.start(dir, getActiveCharConfig(), state.mood);
});

ui.btnOutfit?.addEventListener('click', () => setOutfitDrawerOpen(!drawerState.outfitOpen));
ui.btnPoseDrawer?.addEventListener('click', () => setPoseDrawerOpen(!drawerState.poseOpen));
ui.btnCameraDrawer?.addEventListener('click', () => setCameraDrawerOpen(!camPresetState.drawerOpen));
ui.btnInspectDrawer?.addEventListener('click', () => setInspectDrawerOpen(!inspectState.drawerOpen));
ui.btnHideUi?.addEventListener('click', () => setCleanCaptureMode(!camPresetState.cleanMode));

ui.btnOutfitAllOn?.addEventListener('click', () => {
  const formObj = getActiveFormObj();
  if (!formObj?.clothing) return;
  formObj.clothing.setAllVisible(true);
  renderClothingMenu();
  triggerInteraction('outfit_on');
});

ui.btnOutfitAllOff?.addEventListener('click', () => {
  const formObj = getActiveFormObj();
  if (!formObj?.clothing) return;
  formObj.clothing.setAllVisible(false);
  renderClothingMenu();
  triggerInteraction('outfit_off');
});

ui.poseModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.poseMode || 'idle';
    state.poseMode = mode;
    const formObj = getActiveFormObj();
    if (mode === 'rest') {
      formObj?.rig?.resetToRestPose?.();
      formObj?.expressions?.clearAll?.();
    }
    updatePoseUI();
  });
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
  stopInspectTurntable();
  camPresetAnim.active = false;
  setInitialCameraFraming();
  updateCameraPresetUI();
});

ui.inspectFocusBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    inspectState.focusMode = btn.dataset.inspectFocus === 'full' ? 'full' : 'head';
    applyInspectCameraPreset(inspectState.angleKey);
  });
});

ui.inspectAngleBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (btn.dataset.inspectAngle && INSPECT_ANGLES[btn.dataset.inspectAngle]) {
      applyInspectCameraPreset(btn.dataset.inspectAngle);
    }
  });
});

ui.btnInspectTurntable?.addEventListener('click', () => {
  inspectState.turntableActive = !inspectState.turntableActive;
  if (inspectState.turntableActive) {
    camPresetAnim.active = false;
    // Snap controls target to real head or full-body center before orbiting
    if (inspectState.focusMode === 'head') {
      getRealHeadTarget(controls.target);
    } else {
      getRealHipsTarget(controls.target);
    }
    controls.update();
  }
  updateInspectUI();
});

ui.inspectSpeedBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const sec = Number(btn.dataset.inspectSpeed);
    if (sec > 0) {
      inspectState.turntableSecPerRev = sec;
      updateInspectUI();
    }
  });
});

ui.btnInspectHideHair?.addEventListener('click', () => {
  state.inspectHideHair = !state.inspectHideHair;
  applyInspectMaterialToggles();
  updateInspectUI();
});

ui.btnInspectHideEyes?.addEventListener('click', () => {
  state.inspectHideEyes = !state.inspectHideEyes;
  applyInspectMaterialToggles();
  updateInspectUI();
});

ui.btnInspectClayMode?.addEventListener('click', () => {
  state.inspectClayMode = !state.inspectClayMode;
  applyInspectMaterialToggles();
  updateInspectUI();
});

// Draggable Vertical Mood Bar (1–100)
if (ui.moodTrack) {
  let moodDragging = false;
  let moodPointerId = null;

  const setMoodDirect = (val) => {
    const nextMood = clamp(Math.round(val), 1, 100);
    if (nextMood === state.mood) return;
    state.mood = nextMood;
    state.charMoods[state.activeCharId] = nextMood;
    updateHUD();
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
    try { ui.moodTrack.setPointerCapture(e.pointerId); } catch (_) {}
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

// Pointer tracking & Real GLB Mesh Raycaster
window.addEventListener('pointermove', (e) => {
  state.mouseNDC.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
  state.mouseNDC.y = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
});

const raycaster = new THREE.Raycaster();
const pointerDownPos = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (state.loading || transformCtrl.isTransforming()) return;
  if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 8) return;

  const formObj = getActiveFormObj();
  if (!formObj) return;

  const tapNDC = new THREE.Vector2(
    (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
    -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1
  );
  raycaster.setFromCamera(tapNDC, camera);
  const visibleTargets = formObj.hitMeshes.filter((m) => m.visible);
  const hits = raycaster.intersectObjects(visibleTargets, false);

  if (hits.length > 0) {
    const zone = hits[0].object.userData.hitZone || 'touch_body';
    formObj.rig?.triggerReaction?.(zone);
    formObj.expressions?.triggerReaction?.(zone, state.mood);
    triggerInteraction(zone);
  } else {
    closeAllDrawers();
  }
});

window.addEventListener('resize', () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
});

// ======================================================
// 9.5 360° Auto Video Recorder & Screen Wake Lock API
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

function syncWakeLockUI() {
  if (!ui.btnWakeLock) return;
  const active = wakeLockMgr.isActive() || wakeLockMgr.isUserEnabled();
  ui.btnWakeLock.classList.toggle('is-active', active);
  ui.btnWakeLock.setAttribute('aria-pressed', active ? 'true' : 'false');
  ui.btnWakeLock.textContent = active ? '☀️' : '🌙';
  ui.btnWakeLock.title = !wakeLockMgr.isSupported
    ? 'กันพักจอ (เบราว์เซอร์ไม่รองรับ)'
    : (active ? 'กันพักจอ: เปิดอยู่' : 'กันพักจอ: ปิดอยู่');
}

const wakeLockMgr = createWakeLockManager((msg, variant) => {
  syncWakeLockUI();
  if (msg) showHudStatusToast(msg, variant === 'sync' ? 'info' : variant);
});

const auto360Recorder = createAuto360Recorder({
  canvas: renderer.domElement,
  camera,
  controls,
  wakeLock: wakeLockMgr,
  onNotice: (msg, variant) => showHudStatusToast(msg, variant),
  onStateChange: ({ active, paused, progress }) => {
    if (ui.btnRecord360) {
      ui.btnRecord360.classList.toggle('is-recording', active && !paused);
      ui.btnRecord360.classList.toggle('is-paused', active && paused);
      ui.btnRecord360.setAttribute('aria-pressed', active ? 'true' : 'false');
      if (active) {
        ui.btnRecord360.textContent = paused ? `⏸️ ${progress}%` : `🔴 ${progress}%`;
      } else {
        ui.btnRecord360.textContent = '🎥 360°';
      }
    }
    syncWakeLockUI();
  }
});

ui.btnRecord360?.addEventListener('click', () => {
  if (state.loading) return;
  stopInspectTurntable();
  camPresetAnim.active = false;
  closeAllDrawers();
  auto360Recorder.start(`${state.activeCharId}_${state.form}`, 10.0);
});

ui.btnWakeLock?.addEventListener('click', () => {
  wakeLockMgr.toggleUserLock();
});

syncWakeLockUI();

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
  } else {
    // Reset delta clock on tab return to prevent large time-jump spikes
    clock.getDelta();
    wakeLockMgr.handleVisibilityVisible();
    if (auto360Recorder.isActive()) {
      auto360Recorder.resumeFromVisibleTab();
    }
  }
});

function animate() {
  requestAnimationFrame(animate);
  const rawDt = clock.getDelta();
  const dt = document.hidden ? 0 : Math.min(Math.max(rawDt, 0), 0.05);
  elapsedSec += dt;

  // 1. Advance 4-stage transform pose overlay & mid-pose form swap using clamped dt
  transformCtrl.stepPose(dt, getActiveCharConfig());

  // 2. Update active form's isolated rig (Idle + safe pose + additive transform overlay), expressions & mask shader
  const formObj = getActiveFormObj();
  if (formObj) {
    const txOverlay = transformCtrl.getPoseOverlay();
    formObj.rig.update(state.poseMode, elapsedSec, state.mouseNDC, txOverlay);
    formObj.expressions?.update?.(dt, {
      poseMode: state.poseMode,
      mood: state.mood,
      txOverlay,
    });
    formObj.materials.updateFrame();
  }

  // 3. Sync wooden mask prop (cf_J_Hand_R / cf_J_Head) & green vortex AFTER rig update (zero lag)
  transformCtrl.syncVisuals(formObj);

  if (auto360Recorder.isActive()) {
    auto360Recorder.update(dt);
  } else {
    updateCameraPresetAnim(dt);
    updateInspectTurntable(dt);
  }
  controls.update();
  renderer.render(scene, camera);
}

async function init() {
  const cfg = await loadCharactersConfig('./characters.json');
  await loadAndActivateCharacter(cfg.defaultCharacter || 'student_01');
  scheduleAmbientSpeech();
  animate();
}

init();
