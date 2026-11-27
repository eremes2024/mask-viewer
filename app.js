import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// ======================================================
// 1. ตั้งค่าหลัก (เฟส 2 ค่อยเปลี่ยน useGlbModel เป็น true)
// ======================================================
const CONFIG = {
  useGlbModel: false,
  glbPath: './models/character.glb',
  responsesPath: './responses.json'
};

// สถานะปัจจุบันของตัวละคร
const state = {
  form: 'normal',          // 'normal' หรือ 'mask'
  mood: 50,                // 1 - 100
  morphCurrent: 0,         // 0 = ร่างปกติ, 1 = ร่างสวมหน้ากาก
  morphTarget: 0,
  isTransforming: false,
  transformTimer: 0,
  currentAnim: 'idle',     // 'idle', 'shy', 'nod', 'sexy_pose', 'tease_spin'
  animTimer: 0,
  animDuration: 2.2,
  expression: 'neutral',   // 'neutral', 'shy', 'smirk', 'seductive'
  responses: null,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0)
};

// ======================================================
// 2. เตรียมฉาก Three.js, กล้อง, แสง และตัวควบคุมหมุน 360°
// ======================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  38,
  window.innerWidth / window.innerHeight,
  0.1,
  100
);
camera.position.set(0, 1.35, 3.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.15, 0);
controls.minDistance = 1.6;
controls.maxDistance = 5.5;
controls.maxPolarAngle = Math.PI / 1.9;

// แสงสตูดิโอ 3 ทิศทาง + แสงสีเขียวสำหรับตอนแปลงร่าง
scene.add(new THREE.AmbientLight(0xffffff, 0.75));

const keyLight = new THREE.DirectionalLight(0xfff5e8, 1.8);
keyLight.position.set(2.5, 4.2, 3.2);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
rimLight.position.set(-2.5, 2.5, -2.5);
scene.add(rimLight);

const magicLight = new THREE.PointLight(0x66ff33, 0, 5);
magicLight.position.set(0, 1.2, 0.9);
scene.add(magicLight);

// พื้นเวทีวงกลม
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.4, 1.5, 0.08, 48),
  new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.7, metalness: 0.2 })
);
floor.position.y = -0.04;
floor.receiveShadow = true;
scene.add(floor);

// ======================================================
// 3. สร้างลายผ้าเสือดาวจำลองด้วย CanvasTexture
// ======================================================
function createLeopardTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#c99b63';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 7;
    ctx.fillStyle = '#2a1c14';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * 0.78, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.55, r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ======================================================
// 4. สร้างหุ่นทดสอบ 3D (โหมดเฟส 1) ที่แปลงร่างและขยับหน้าได้จริง
// ======================================================
const hitTargets = []; // เก็บชิ้นส่วนที่คลิก/แตะได้
let mannequin = null;
let glbMixer = null;

function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  hitTargets.push(mesh);
  return mesh;
}

function createPrototypeMannequin() {
  const root = new THREE.Group();
  scene.add(root);

  const skinColorNormal = new THREE.Color(0xf0c4a8);
  const maskColorGreen = new THREE.Color(0x78d936);
  const lipColorNormal = new THREE.Color(0xc97b74);
  const lipColorMask = new THREE.Color(0x111111);

  const bodySkinMat = new THREE.MeshStandardMaterial({ color: skinColorNormal, roughness: 0.55 });
  const stockingMat = new THREE.MeshStandardMaterial({ color: 0xcfa483, roughness: 0.35, metalness: 0.08 });
  const suitMat = new THREE.MeshStandardMaterial({ map: createLeopardTexture(), roughness: 0.6 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 });

  // ผิวหน้าใช้ MeshPhysicalMaterial เพื่อให้ตอนแปลงร่างเงาเหมือนยางสีเขียว
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.62,
    clearcoat: 0.0,
    clearcoatRoughness: 0.25
  });
  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColorNormal.clone(),
    roughness: 0.45,
    clearcoat: 0.4
  });

  // กลุ่มสะโพกและขา
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92;
  root.add(pelvis);

  const hipsMesh = tagHitZone(
    new THREE.Mesh(new THREE.SphereGeometry(0.18, 28, 24), suitMat),
    'touch_body'
  );
  hipsMesh.scale.set(1.05, 0.85, 0.85);
  pelvis.add(hipsMesh);

  // ขาซ้าย-ขวา
  function makeLeg(side) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.1, -0.05, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.062, 0.46, 20), stockingMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.04, 0.44, 20), stockingMat);
    calf.position.y = -0.66;
    calf.castShadow = true;
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.05, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.3, metalness: 0.6 })
    );
    shoe.position.set(0, -0.89, 0.04);
    legGroup.add(thigh, calf, shoe);
    return legGroup;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  pelvis.add(leftLeg, rightLeg);

  // กลุ่มลำตัวบน (เอว + หน้าท้อง + หน้าอก)
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  const bellyMesh = tagHitZone(
    new THREE.Mesh(new THREE.SphereGeometry(0.16, 28, 24), suitMat),
    'touch_body'
  );
  bellyMesh.position.set(0, 0.13, 0.05);
  torso.add(bellyMesh);

  const chestCore = tagHitZone(
    new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.13, 0.34, 24), suitMat),
    'touch_body'
  );
  chestCore.position.y = 0.24;
  torso.add(chestCore);

  const shoulders = tagHitZone(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.22, 12, 20), bodySkinMat),
    'touch_body'
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.43;
  torso.add(shoulders);

  const bustL = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.085, 22, 20), suitMat), 'touch_body');
  bustL.position.set(-0.072, 0.31, 0.085);
  const bustR = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.085, 22, 20), suitMat), 'touch_body');
  bustR.position.set(0.072, 0.31, 0.085);
  torso.add(bustL, bustR);

  // แขนซ้าย-ขวา (แยกข้อต่อหัวไหล่และศอกเพื่อทำท่าทาง)
  function makeArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.19, 0.42, 0);

    const upperArm = tagHitZone(
      new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.036, 0.28, 16), bodySkinMat),
      'touch_body'
    );
    upperArm.position.y = -0.14;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.28;
    shoulderPivot.add(elbowPivot);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.26, 16), bodySkinMat);
    foreArm.position.y = -0.13;
    foreArm.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.032, 14, 14), bodySkinMat);
    hand.position.y = -0.27;
    elbowPivot.add(foreArm, hand);

    return { shoulderPivot, elbowPivot };
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  // คอและศีรษะ (หันมองตามเมาส์/นิ้ว)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.12, 16), bodySkinMat);
  neck.position.y = 0.51;
  torso.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.62;
  torso.add(headPivot);

  const headMesh = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.135, 32, 28), faceMat), 'touch_head');
  headMesh.scale.set(0.92, 1.08, 0.96);
  headPivot.add(headMesh);

  // ผมร่างปกติ (ปล่อยยาวประบ่า)
  const hairDown = new THREE.Group();
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 24, 20, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairCap.position.y = 0.015;
  const hairBack = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.34, 20), hairMat);
  hairBack.position.set(0, -0.11, -0.045);
  hairDown.add(hairCap, hairBack);
  headPivot.add(hairDown);

  // ผมร่างสวมหน้ากาก (เกล้าสูง + หน้าม้า)
  const hairUp = new THREE.Group();
  const hairCapUp = hairCap.clone();
  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 20), hairMat);
  hairBun.position.set(0, 0.18, -0.02);
  const bangs = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.055, 0.06), hairMat);
  bangs.position.set(0, 0.085, 0.105);
  hairUp.add(hairCapUp, hairBun, bangs);
  hairUp.scale.setScalar(0.001);
  headPivot.add(hairUp);

  // ดวงตา, เปลือกตา, คิ้ว และริมฝีปาก (สำหรับแสดงสีหน้า)
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.1 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x1f1f23, roughness: 0.7 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.045, 0.015, 0.116);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.02, 16, 16), eyeWhiteMat);
    white.scale.set(1.15, 0.82, 0.6);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.011, 14, 14), pupilMat);
    pupil.position.z = 0.009;
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.02, 0.022), faceMat);
    lid.position.set(0, 0.014, 0.006);
    eyeGroup.add(white, pupil, lid);
    return { eyeGroup, pupil, lid };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headPivot.add(leftEye.eyeGroup, rightEye.eyeGroup);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.01), browMat);
  browL.position.set(-0.045, 0.046, 0.122);
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.008, 0.01), browMat);
  browR.position.set(0.045, 0.046, 0.122);
  headPivot.add(browL, browR);

  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.01, 0.032, 8, 12), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.055, 0.122);
  headPivot.add(mouth);

  // หน้ากากไม้ลอยตอนกดสวมหน้ากาก
  const woodenMask = new THREE.Mesh(
    new THREE.BoxGeometry(0.17, 0.22, 0.035),
    new THREE.MeshStandardMaterial({ color: 0x4b6344, roughness: 0.88 })
  );
  woodenMask.visible = false;
  headPivot.add(woodenMask);

  // เอฟเฟกต์วงแสงวนสีเขียวรอบตัวตอนแปลงร่าง
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 1.1;
  root.add(swirlGroup);

  const swirlRings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36 + i * 0.07, 0.016, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0x6bff3b, transparent: true, opacity: 0 })
    );
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.35;
    ring.position.y = (i - 1) * 0.32;
    swirlGroup.add(ring);
    swirlRings.push(ring);
  }

  return {
    root, pelvis, torso, hipsMesh, bellyMesh, chestCore, bustL, bustR,
    leftArm, rightArm, headPivot, hairDown, hairUp,
    leftEye, rightEye, browL, browR, mouth, woodenMask,
    faceMat, lipMat, swirlGroup, swirlRings,
    colors: { skinColorNormal, maskColorGreen, lipColorNormal, lipColorMask }
  };
}

// ฟังก์ชันโหลดไฟล์ .glb จริงสำหรับเฟส 2
function loadGlbModel(path) {
  const loader = new GLTFLoader();
  loader.load(
    path,
    (gltf) => {
      const model = gltf.scene;
      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.userData.hitZone = child.name.toLowerCase().includes('head') ? 'touch_head' : 'touch_body';
          hitTargets.push(child);
        }
      });
      scene.add(model);
      glbMixer = new THREE.AnimationMixer(model);
      if (gltf.animations.length > 0) {
        glbMixer.clipAction(gltf.animations[0]).play();
      }
    },
    undefined,
    () => {
      // ถ้ายังไม่มีไฟล์ .glb จะสลับกลับมาใช้หุ่นทดสอบให้อัตโนมัติ
      mannequin = createPrototypeMannequin();
    }
  );
}

if (CONFIG.useGlbModel) {
  loadGlbModel(CONFIG.glbPath);
} else {
  mannequin = createPrototypeMannequin();
}

// ======================================================
// 5. ระบบอารมณ์ 1–100 + สุ่มคำตอบจาก responses.json
// ======================================================
const ui = {
  formBadge: document.getElementById('form-badge'),
  moodText: document.getElementById('mood-text'),
  moodFill: document.getElementById('mood-bar-fill'),
  speakerName: document.getElementById('speaker-name'),
  moodDelta: document.getElementById('mood-delta'),
  speechText: document.getElementById('speech-text'),
  btnMask: document.getElementById('btn-mask')
};

function updateHUD(delta = 0) {
  const isMask = state.form === 'mask';
  ui.formBadge.textContent = isMask ? 'ร่างหน้ากาก (The Mask)' : 'ร่างปกติ (ก่อนสวมหน้ากาก)';
  ui.formBadge.className = isMask ? 'badge badge-mask' : 'badge badge-normal';
  ui.btnMask.textContent = isMask ? '✨ ถอดหน้ากาก' : '🎭 สวมหน้ากาก';
  ui.btnMask.classList.toggle('active', isMask);

  ui.moodText.textContent = `อารมณ์: ${state.mood} / 100`;
  ui.moodFill.style.width = `${state.mood}%`;

  if (state.mood <= 33) {
    ui.moodFill.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
  } else if (state.mood <= 66) {
    ui.moodFill.style.background = 'linear-gradient(90deg, #38bdf8, #818cf8)';
  } else {
    ui.moodFill.style.background = isMask
      ? 'linear-gradient(90deg, #4ade80, #a3e635)'
      : 'linear-gradient(90deg, #f472b6, #c084fc)';
  }

  if (delta > 0) {
    ui.moodDelta.textContent = `อารมณ์ +${delta}`;
    ui.moodDelta.className = 'mood-delta plus';
  } else if (delta < 0) {
    ui.moodDelta.textContent = `อารมณ์ ${delta}`;
    ui.moodDelta.className = 'mood-delta minus';
  } else {
    ui.moodDelta.textContent = '';
  }
}

function triggerInteraction(actionKey) {
  if (!state.responses) return;
  const formData = state.responses[state.form];
  const buckets = formData?.[actionKey];
  if (!buckets || buckets.length === 0) return;

  // เลือกกลุ่มตามช่วงค่าอารมณ์ปัจจุบัน
  const matched = buckets.find((b) => state.mood >= b.moodMin && state.mood <= b.moodMax) || buckets[0];
  const options = matched.options;
  if (!options || options.length === 0) return;

  // สุ่มคำตอบโดยพยายามไม่ซ้ำกับรอบก่อนหน้า
  const cacheKey = `${state.form}_${actionKey}_${matched.moodMin}`;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && state.lastPicked[cacheKey] === idx) {
    idx = (idx + 1) % options.length;
  }
  state.lastPicked[cacheKey] = idx;
  const picked = options[idx];

  // ปรับค่าอารมณ์ (ล็อกให้อยู่ในช่วง 1–100)
  const delta = picked.moodChange || 0;
  state.mood = Math.max(1, Math.min(100, state.mood + delta));

  // สั่งเล่นท่าทาง + สีหน้า + ข้อความ
  state.currentAnim = picked.animation || 'idle';
  state.animTimer = 0;
  state.animDuration = 2.4;
  state.expression = picked.expression || 'neutral';

  ui.speakerName.textContent = formData.name;
  ui.speechText.textContent = picked.text;
  updateHUD(delta);
}

// โหลดไฟล์ responses.json
fetch(CONFIG.responsesPath)
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    ui.speechText.textContent = 'พร้อมใช้งานแล้วค่ะ ลองกดปุ่มด้านล่าง หรือแตะที่ตัวฉันได้เลย';
    updateHUD(0);
  })
  .catch(() => {
    ui.speechText.textContent = 'โหลด responses.json ไม่สำเร็จ (กรุณาเปิดผ่านปุ่ม Go Live ใน VS Code)';
  });

// ======================================================
// 6. การกดปุ่ม, การมองตามเมาส์/นิ้ว และการแตะโดนตัวละคร
// ======================================================
ui.btnMask.addEventListener('click', () => {
  if (state.isTransforming) return;
  state.isTransforming = true;
  state.transformTimer = 0;

  if (state.form === 'normal') {
    state.form = 'mask';
    state.morphTarget = 1;
    triggerInteraction('transform_on');
  } else {
    state.form = 'normal';
    state.morphTarget = 0;
    triggerInteraction('transform_off');
  }
});

document.querySelectorAll('.btn-action').forEach((btn) => {
  btn.addEventListener('click', () => {
    triggerInteraction(btn.dataset.action);
  });
});

// เก็บตำแหน่งเมาส์/นิ้วเพื่อให้ตัวละครหันมองตาม
window.addEventListener('pointermove', (e) => {
  state.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
  state.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
});

// แยกแยะระหว่าง "ลากหมุนกล้อง" กับ "แตะตัวละคร"
const raycaster = new THREE.Raycaster();
const pointerDownPos = new THREE.Vector2();

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos.set(e.clientX, e.clientY);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (dist > 8) return; // ถ้าลากเกิน 8px ถือว่าหมุนกล้อง ไม่ใช่การแตะ

  const tapNDC = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(tapNDC, camera);
  const hits = raycaster.intersectObjects(hitTargets, false);
  if (hits.length > 0) {
    const zone = hits[0].object.userData.hitZone;
    if (zone) triggerInteraction(zone);
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ======================================================
// 7. ลูปแอนิเมชัน 60 FPS (แปลงร่าง + สีหน้า + ท่าทาง + มองตาม)
// ======================================================
const clock = new THREE.Clock();

function applyMorphAndAppearance(m, dt) {
  // เปลี่ยนสัดส่วนหุ่นจากร่างก่อนสวม (0) -> ร่างนาฬิกาทรายหลังสวมหน้ากาก (1)
  mannequin.bellyMesh.scale.set(
    THREE.MathUtils.lerp(1.12, 0.72, m),
    THREE.MathUtils.lerp(1.08, 0.85, m),
    THREE.MathUtils.lerp(1.22, 0.62, m)
  );
  mannequin.hipsMesh.scale.set(
    THREE.MathUtils.lerp(1.02, 1.24, m),
    0.88,
    THREE.MathUtils.lerp(0.92, 1.12, m)
  );
  const bustScale = THREE.MathUtils.lerp(0.72, 1.32, m);
  mannequin.bustL.scale.setScalar(bustScale);
  mannequin.bustR.scale.setScalar(bustScale);
  mannequin.bustL.position.z = THREE.MathUtils.lerp(0.075, 0.115, m);
  mannequin.bustR.position.z = THREE.MathUtils.lerp(0.075, 0.115, m);

  // สลับทรงผมจากปล่อยยาว -> เกล้าสูง
  mannequin.hairDown.scale.setScalar(Math.max(0.001, 1 - m));
  mannequin.hairUp.scale.setScalar(Math.max(0.001, m));

  // เปลี่ยนผิวหน้าเป็นยางสีเขียวมะนาวเงา + ลิปสติกสีดำ
  mannequin.faceMat.color.lerpColors(mannequin.colors.skinColorNormal, mannequin.colors.maskColorGreen, m);
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.62, 0.22, m);
  mannequin.faceMat.clearcoat = THREE.MathUtils.lerp(0.0, 0.85, m);
  mannequin.lipMat.color.lerpColors(mannequin.colors.lipColorNormal, mannequin.colors.lipColorMask, m);

  // เอฟเฟกต์แสงวนสีเขียวและหน้ากากไม้ตอนกำลังแปลงร่าง
  if (state.isTransforming) {
    state.transformTimer += dt;
    const progress = Math.min(state.transformTimer / 1.4, 1);
    const pulse = Math.sin(progress * Math.PI);

    magicLight.intensity = pulse * 4.5;
    mannequin.swirlGroup.rotation.y += dt * 7;
    mannequin.swirlRings.forEach((ring, i) => {
      ring.material.opacity = pulse * 0.9;
      const s = 0.85 + pulse * 0.45;
      ring.scale.set(s, s, s);
      ring.rotation.z += dt * (i % 2 === 0 ? 3 : -3);
    });

    // หน้ากากไม้ลอยเข้าประกบใบหน้าช่วงครึ่งแรก
    mannequin.woodenMask.visible = progress < 0.65 && state.morphTarget === 1;
    mannequin.woodenMask.position.set(0, 0, THREE.MathUtils.lerp(0.42, 0.12, Math.min(progress * 2, 1)));

    if (progress >= 1) {
      state.isTransforming = false;
      magicLight.intensity = 0;
      mannequin.woodenMask.visible = false;
      mannequin.swirlRings.forEach((r) => (r.material.opacity = 0));
    }
  }
}

function applyExpression() {
  const { leftEye, rightEye, browL, browR, mouth } = mannequin;
  let lidY = 0.017;
  let browAngle = 0;
  let mouthScaleX = 1.0;
  let mouthScaleY = 1.0;

  if (state.expression === 'shy') {
    lidY = 0.011;
    browAngle = -0.22;
    mouthScaleX = 0.72;
  } else if (state.expression === 'smirk') {
    lidY = 0.014;
    browAngle = 0.14;
    mouthScaleX = 1.18;
  } else if (state.expression === 'seductive') {
    lidY = 0.008;
    browAngle = 0.24;
    mouthScaleX = 1.28;
    mouthScaleY = 1.35;
  }

  leftEye.lid.position.y = THREE.MathUtils.lerp(leftEye.lid.position.y, lidY, 0.12);
  rightEye.lid.position.y = THREE.MathUtils.lerp(rightEye.lid.position.y, lidY, 0.12);
  browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, browAngle, 0.12);
  browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, -browAngle, 0.12);
  mouth.scale.x = THREE.MathUtils.lerp(mouth.scale.x, mouthScaleY, 0.12);
  mouth.scale.y = THREE.MathUtils.lerp(mouth.scale.y, mouthScaleX, 0.12);
}

function applyPoseAnimation(t, dt) {
  const { root, pelvis, torso, leftArm, rightArm, headPivot, leftEye, rightEye } = mannequin;

  // ลมหายใจพื้นฐาน
  torso.position.y = 0.08 + Math.sin(t * 2.2) * 0.006;

  // เป้าหมายมุมข้อต่อตามท่าทาง
  let lShZ = -0.15, rShZ = 0.15, lShX = 0, rShX = 0;
  let lElbZ = 0, rElbZ = 0, hipX = 0, rootRotY = 0, headPitchOffset = 0;

  if (state.currentAnim !== 'idle') {
    state.animTimer += dt;
    if (state.animTimer >= state.animDuration) {
      state.currentAnim = 'idle';
    }
  }

  if (state.currentAnim === 'shy') {
    lShZ = 0.12; rShZ = -0.12;
    lShX = -0.45; rShX = -0.45;
    lElbZ = 0.55; rElbZ = -0.55;
    headPitchOffset = 0.22;
  } else if (state.currentAnim === 'nod') {
    headPitchOffset = Math.sin(state.animTimer * 10) * 0.18;
  } else if (state.currentAnim === 'sexy_pose') {
    // ท่าเท้าเอว + ยกมือแตะผมเหมือนภาพตัวอย่าง
    hipX = 0.05;
    lShZ = -0.75; lElbZ = 1.45;
    rShZ = 2.35;  rElbZ = -1.65;
  } else if (state.currentAnim === 'tease_spin') {
    const p = Math.min(state.animTimer / state.animDuration, 1);
    rootRotY = Math.sin(p * Math.PI) * Math.PI * 2;
    lShZ = -0.65; rShZ = 0.65;
  } else if (state.form === 'mask') {
    // ท่ายืนพักของร่างหน้ากากจะเอียงสะโพกมั่นใจกว่าเล็กน้อย
    hipX = 0.025;
    lShZ = -0.35; lElbZ = 0.65;
    rShZ = 0.22;
  }

  pelvis.position.x = THREE.MathUtils.lerp(pelvis.position.x, hipX, 0.08);
  root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, rootRotY, 0.1);
  leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.z, lShZ, 0.1);
  rightArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.z, rShZ, 0.1);
  leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.x, lShX, 0.1);
  rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.x, rShX, 0.1);
  leftArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(leftArm.elbowPivot.rotation.z, lElbZ, 0.1);
  rightArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(rightArm.elbowPivot.rotation.z, rElbZ, 0.1);

  // ศีรษะและลูกตามองตามเมาส์/นิ้ว
  const targetYaw = THREE.MathUtils.clamp(state.mouseNDC.x * 0.45, -0.45, 0.45);
  const targetPitch = THREE.MathUtils.clamp(-state.mouseNDC.y * 0.25, -0.25, 0.25) + headPitchOffset;
  headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, targetYaw, 0.08);
  headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, targetPitch, 0.08);

  leftEye.pupil.position.x = targetYaw * 0.014;
  rightEye.pupil.position.x = targetYaw * 0.014;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  controls.update();

  if (glbMixer) {
    glbMixer.update(dt);
  }

  if (mannequin) {
    state.morphCurrent = THREE.MathUtils.lerp(state.morphCurrent, state.morphTarget, dt * 3.5);
    applyMorphAndAppearance(state.morphCurrent, dt);
    applyExpression();
    applyPoseAnimation(t, dt);
  }

  renderer.render(scene, camera);
}

animate();
