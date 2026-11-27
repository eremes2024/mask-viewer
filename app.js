// ======================================================
// โค้ดสร้างตัวละคร 3D สไตล์การ์ตูนอนิเมะอ้วนเนิร์ด/ยั่วยวน (อัพเกรดจาก app.js เดิม)
// ======================================================
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CONFIG = {
  useGlbModel: false,
  glbPath: './models/character.glb',
  responsesPath: './responses.json'
};

const state = {
  form: 'normal',
  mood: 50,
  morphCurrent: 0,
  morphTarget: 0,
  isTransforming: false,
  transformTimer: 0,
  currentAnim: 'idle',
  animTimer: 0,
  animDuration: 2.2,
  expression: 'neutral',
  responses: null,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0)
};

const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.28, 3.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;
controls.target.set(0, 1.08, 0);
controls.minDistance = 1.2;
controls.maxDistance = 5.0;
controls.maxPolarAngle = Math.PI / 1.95;

// แสงสตูดิโอแบบ Soft 3-Point Light
scene.add(new THREE.AmbientLight(0xffffff, 0.65));

const keyLight = new THREE.DirectionalLight(0xfff8ee, 1.6);
keyLight.position.set(2.2, 3.8, 2.8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.bias = -0.001;
keyLight.shadow.blurSamples = 8;
keyLight.shadow.radius = 4;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xa5c4f2, 0.7);
fillLight.position.set(-2.5, 1.8, 1.5);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
rimLight.position.set(-1.0, 3.0, -3.0);
scene.add(rimLight);

const magicLight = new THREE.PointLight(0x5bff2e, 0, 4);
magicLight.position.set(0, 1.1, 0.7);
scene.add(magicLight);

// พื้นเวทีวงกลมมืดสะท้อนแสงเล็กน้อย
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.6, 1.75, 0.06, 64),
  new THREE.MeshStandardMaterial({ color: 0x141822, roughness: 0.5, metalness: 0.1 })
);
floor.position.y = -0.03;
floor.receiveShadow = true;
scene.add(floor);

// สร้าง Texture ลายเสือดาวที่สวยงามและละเอียดขึ้น
function createLeopardTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cc944e';
  ctx.fillRect(0, 0, 512, 512);

  // จุดวงกลมธรรมชาติกระจายทั่วตัว
  for (let i = 0; i < 180; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = 5 + Math.random() * 8;
    ctx.fillStyle = '#22150f';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.8 + Math.random() * 0.3), Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#7a421b';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.55, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const hitTargets = [];
let mannequin = null;
let glbMixer = null;

function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hitTargets.push(mesh);
  return mesh;
}

// สร้างหุ่น 3D สไตล์อนิเมะอ้วนกลมนุ่มนวล
function createAnimeCharacter() {
  const root = new THREE.Group();
  scene.add(root);

  const skinColorNormal = new THREE.Color(0xffd4bc); // ผิวขาวอมชมพูอนิเมะ
  const maskColorGreen = new THREE.Color(0x72d130);
  const lipColorNormal = new THREE.Color(0xfa8072);
  const lipColorMask = new THREE.Color(0x18181a);

  // วัสดุผิวแบบ SSS จำลองใน WebGL (Subsurface Scattering)
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.55,
    metalness: 0.05,
    clearcoat: 0.05,
    clearcoatRoughness: 0.4,
    sheen: 0.3,
    sheenColor: 0xffa07a
  });

  const bodySkinMat = faceMat.clone();
  bodySkinMat.clearcoat = 0;

  const suitMat = new THREE.MeshStandardMaterial({ map: createLeopardTexture(), roughness: 0.55 });
  const stockingMat = new THREE.MeshStandardMaterial({ color: 0xe0a98b, roughness: 0.4, metalness: 0.05 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x221a1a, roughness: 0.62 });
  const glassFrameMat = new THREE.MeshStandardMaterial({ color: 0xd9383a, roughness: 0.3 }); // แว่นตาเนิร์ดแดง

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  root.add(pelvis);

  // สะโพกอวบกลมมีมิติ (สไลเดอร์ขนาดได้)
  const hipsMesh = tagHitZone(
    new THREE.Mesh(new THREE.SphereGeometry(0.188, 36, 32), suitMat),
    'touch_body'
  );
  hipsMesh.scale.set(1.15, 0.95, 1.0);
  pelvis.add(hipsMesh);

  // ขาอวบไล่ระดับความหนา (Cylinder ปลายแคบ)
  function makeChubbyLeg(side) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.105, -0.05, 0.015);
    
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.076, 0.38, 24), stockingMat);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    thigh.receiveShadow = true;

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.045, 0.36, 24), stockingMat);
    calf.position.y = -0.55;
    calf.castShadow = true;

    const ankle = new THREE.Mesh(new THREE.SphereGeometry(0.044, 16, 16), stockingMat);
    ankle.position.y = -0.73;

    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.065, 0.055, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xb58b2a, roughness: 0.35, metalness: 0.5 })
    );
    shoe.position.set(0, -0.78, 0.04);
    shoe.castShadow = true;

    legGroup.add(thigh, calf, ankle, shoe);
    return legGroup;
  }
  const leftLeg = makeChubbyLeg(-1);
  const rightLeg = makeChubbyLeg(1);
  pelvis.add(leftLeg, rightLeg);

  // ท้องและอกอวบแบบ Soft-body
  const torso = new THREE.Group();
  torso.position.y = 0.08;
  pelvis.add(torso);

  const bellyMesh = tagHitZone(
    new THREE.Mesh(new THREE.SphereGeometry(0.185, 36, 32), suitMat),
    'touch_body'
  );
  bellyMesh.position.set(0, 0.12, 0.055);
  torso.add(bellyMesh);

  const chestCore = tagHitZone(
    new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.165, 0.32, 28), suitMat),
    'touch_body'
  );
  chestCore.position.y = 0.25;
  torso.add(chestCore);

  const shoulders = tagHitZone(
    new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.23, 16, 24), bodySkinMat),
    'touch_body'
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.y = 0.42;
  torso.add(shoulders);

  // หน้าอกทรงสวยสไตล์อนิเมะ
  const bustL = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 24), suitMat), 'touch_body');
  bustL.position.set(-0.068, 0.31, 0.10);
  const bustR = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 24), suitMat), 'touch_body');
  bustR.position.set(0.068, 0.31, 0.10);
  torso.add(bustL, bustR);

  // แขนแบบนุ่มนวล
  function makeChubbyArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.19, 0.42, 0);

    const upperArm = tagHitZone(
      new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.24, 18), bodySkinMat),
      'touch_body'
    );
    upperArm.position.y = -0.11;
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.23;
    shoulderPivot.add(elbowPivot);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.028, 0.22, 18), bodySkinMat);
    foreArm.position.y = -0.11;
    foreArm.castShadow = true;

    // ฝ่ามือและนิ้วมือที่ละมุนขึ้น
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.23;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.033, 14, 14), bodySkinMat);
    hand.scale.set(1, 1.15, 0.75);
    handGroup.add(hand);
    
    // นิ้วจำลอง 2 แง่งเพื่อให้ถือหน้ากากได้
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.015, 8, 8), bodySkinMat);
    finger.position.set(0, -0.018, 0.012);
    handGroup.add(finger);

    elbowPivot.add(foreArm, handGroup);
    return { shoulderPivot, elbowPivot };
  }
  const leftArm = makeChubbyArm(-1);
  const rightArm = makeChubbyArm(1);
  torso.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  // ลำคอ
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.052, 0.10, 16), bodySkinMat);
  neck.position.y = 0.50;
  torso.add(neck);

  // ศีรษะและใบหน้ากลมมนแบบอนิเมะ
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.60;
  torso.add(headPivot);

  const headMesh = tagHitZone(new THREE.Mesh(new THREE.SphereGeometry(0.145, 32, 28), faceMat), 'touch_head');
  headMesh.scale.set(0.96, 1.02, 1.0); // ปรับกลมบ้องแบ๊วขึ้น
  headPivot.add(headMesh);

// แว่นตาแดงสไตล์อ้วนเนิร์ด (ขยับออกมาหน้าใบหน้าไม่ให้จม)
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.015, 0.148);
  const frameGeo = new THREE.TorusGeometry(0.032, 0.005, 12, 24);
  const frameL = new THREE.Mesh(frameGeo, glassFrameMat);
  frameL.position.x = -0.044;
  const frameR = new THREE.Mesh(frameGeo, glassFrameMat);
  frameR.position.x = 0.044;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.008), glassFrameMat);
  glassesGroup.add(frameL, frameR, bridge);
  headPivot.add(glassesGroup);

  // ผมร่างปกติ: จัดตำแหน่งด้านบนและด้านหลังเพื่อไม่ให้บังตาและแก้ม
  const hairDown = new THREE.Group();
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.38),
    hairMat
  );
  hairCap.position.set(0, 0.015, -0.01);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.152, 24, 20), hairMat);
  hairBack.scale.set(1.04, 1.05, 0.72);
  hairBack.position.set(0, 0.0, -0.068);

  const hairStrands = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.165, 0.34, 20), hairMat);
  hairStrands.scale.set(1.04, 1, 0.48);
  hairStrands.position.set(0, -0.14, -0.095);

  const sideLockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.22, 8, 12), hairMat);
  sideLockL.position.set(-0.142, -0.06, 0.015);
  const sideLockR = sideLockL.clone();
  sideLockR.position.x = 0.142;

  const bangs = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.15, 8, 12), hairMat);
  bangs.rotation.z = Math.PI / 2;
  bangs.position.set(0, 0.096, 0.112);

  hairDown.add(hairCap, hairBack, hairStrands, sideLockL, sideLockR, bangs);
  headPivot.add(hairDown);

  // ผมร่างสวมหน้ากาก: เกล้าสูง (Bun) + หน้าม้า
  const hairUp = new THREE.Group();
  const hairCapUp = hairCap.clone();
  const hairBackUp = hairBack.clone();
  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.098, 20, 20), hairMat);
  hairBun.position.set(0, 0.195, -0.03);
  const exoticBangs = bangs.clone();
  hairUp.add(hairCapUp, hairBackUp, hairBun, exoticBangs);
  hairUp.scale.setScalar(0.001);
  headPivot.add(hairUp);

  // ดวงตา ดวงตาป่องๆ และคิ้วโก่ง
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x3d2822, roughness: 0.1 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x3d2822, roughness: 0.65 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.044, 0.015, 0.132);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 16), eyeWhiteMat);
    white.scale.set(1.22, 0.95, 0.5);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 14), pupilMat);
    pupil.position.z = 0.01;
    pupil.scale.set(1.15, 1.15, 0.5);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.02), faceMat);
    lid.position.set(0, 0.016, 0.007);
    eyeGroup.add(white, pupil, lid);
    return { eyeGroup, pupil, lid };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headPivot.add(leftEye.eyeGroup, rightEye.eyeGroup);

  const browL = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.012), browMat);
  browL.position.set(-0.045, 0.048, 0.128);
  const browR = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.009, 0.012), browMat);
  browR.position.set(0.045, 0.048, 0.128);
  headPivot.add(browL, browR);

  const lipMat = new THREE.MeshPhysicalMaterial({ color: lipColorNormal.clone(), roughness: 0.35, clearcoat: 0.6 });
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.035, 8, 12), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.055, 0.128);
  headPivot.add(mouth);

  // แก้มป่อง แดงระเรื่อ (blush)
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xffa07a, transparent: true, opacity: 0.28 });
  const blushL = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), blushMat);
  blushL.position.set(-0.065, -0.018, 0.128);
  blushL.scale.set(1.8, 1, 0.4);
  const blushR = blushL.clone();
  blushR.position.x = 0.065;
  headPivot.add(blushL, blushR);

  // หน้ากากไม้ (อิงตาม image_2.png) มีความโค้งและรายละเอียดปานกลาง
  const woodenMask = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.24, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x475e38, roughness: 0.9 })
  );
  woodenMask.scale.set(1, 1, 0.9);
  woodenMask.visible = false;
  headPivot.add(woodenMask);

  // แสงเขียวมูฟวี่
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 1.05;
  root.add(swirlGroup);

  const swirlRings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.42 + i * 0.07, 0.012, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0x61ff2b, transparent: true, opacity: 0 })
    );
    ring.rotation.x = Math.PI / 2 + (i - 1) * 0.32;
    ring.position.y = (i - 1) * 0.35;
    swirlGroup.add(ring);
    swirlRings.push(ring);
  }

  return {
    root, pelvis, torso, hipsMesh, bellyMesh, chestCore, bustL, bustR,
    leftArm, rightArm, headPivot, hairDown, hairUp, glassesGroup,
    leftEye, rightEye, browL, browR, mouth, woodenMask,
    faceMat, lipMat, swirlGroup, swirlRings,
    colors: { skinColorNormal, maskColorGreen, lipColorNormal, lipColorMask }
  };
}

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
      mannequin = createAnimeCharacter();
    }
  );
}

if (CONFIG.useGlbModel) {
  loadGlbModel(CONFIG.glbPath);
} else {
  mannequin = createAnimeCharacter();
}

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
      ? 'linear-gradient(90deg, #51cf38, #96f022)'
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

  const matched = buckets.find((b) => state.mood >= b.moodMin && state.mood <= b.moodMax) || buckets[0];
  const options = matched.options;
  if (!options || options.length === 0) return;

  const cacheKey = `${state.form}_${actionKey}_${matched.moodMin}`;
  let idx = Math.floor(Math.random() * options.length);
  if (options.length > 1 && state.lastPicked[cacheKey] === idx) {
    idx = (idx + 1) % options.length;
  }
  state.lastPicked[cacheKey] = idx;
  const picked = options[idx];

  const delta = picked.moodChange || 0;
  state.mood = Math.max(1, Math.min(100, state.mood + delta));

  state.currentAnim = picked.animation || 'idle';
  state.animTimer = 0;
  state.animDuration = 2.4;
  state.expression = picked.expression || 'neutral';

  ui.speakerName.textContent = formData.name;
  ui.speechText.textContent = picked.text;
  updateHUD(delta);
}

fetch(CONFIG.responsesPath)
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    ui.speechText.textContent = 'พร้อมใช้งานแล้วค่ะ ลองกดปุ่มด้านล่าง หรือแตะที่ตัวฉันได้เลย';
    updateHUD(0);
  })
  .catch(() => {
    ui.speechText.textContent = 'โหลด responses.json ไม่สำเร็จ (กรุณาเปิดผ่านลิงก์ Pages)';
  });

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
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();

function applyMorphAndAppearance(m, dt) {
  // สลับสัดส่วนหุ่นจากอ้วนเนิร์ดอวบกลม (0.0) -> นาฬิกาทรายฟิตเซ็กซี่ (1.0)
  mannequin.bellyMesh.scale.set(
    THREE.MathUtils.lerp(1.08, 0.81, m),
    THREE.MathUtils.lerp(1.04, 0.86, m),
    THREE.MathUtils.lerp(1.18, 0.76, m)
  );
  mannequin.hipsMesh.scale.set(
    THREE.MathUtils.lerp(1.15, 1.25, m),
    THREE.MathUtils.lerp(0.95, 0.88, m),
    THREE.MathUtils.lerp(1.0, 1.15, m)
  );
  const bustScale = THREE.MathUtils.lerp(0.85, 1.35, m);
  mannequin.bustL.scale.setScalar(bustScale);
  mannequin.bustR.scale.setScalar(bustScale);
  mannequin.bustL.position.z = THREE.MathUtils.lerp(0.10, 0.13, m);
  mannequin.bustR.position.z = THREE.MathUtils.lerp(0.10, 0.13, m);

  // ซ่อนแว่นตาเมื่อใส่หน้ากาก
  mannequin.glassesGroup.scale.setScalar(Math.max(0.001, 1 - m));

  // สลับทรงผม ปล่อย -> เกล้า Bun
  mannequin.hairDown.scale.setScalar(Math.max(0.001, 1 - m));
  mannequin.hairUp.scale.setScalar(Math.max(0.001, m));

  // เปลี่ยนสีผิวและหน้ากากยางเขียว
  mannequin.faceMat.color.lerpColors(mannequin.colors.skinColorNormal, mannequin.colors.maskColorGreen, m);
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.55, 0.14, m); // สกินธรรมดา -> ยางมะนาวสะท้อนเงา
  mannequin.faceMat.clearcoat = THREE.MathUtils.lerp(0.05, 0.90, m);
  mannequin.lipMat.color.lerpColors(mannequin.colors.lipColorNormal, mannequin.colors.lipColorMask, m);

  if (state.isTransforming) {
    state.transformTimer += dt;
    const progress = Math.min(state.transformTimer / 1.4, 1);
    const pulse = Math.sin(progress * Math.PI);

    magicLight.intensity = pulse * 4.8;
    mannequin.swirlGroup.rotation.y += dt * 6.5;
    mannequin.swirlRings.forEach((ring, i) => {
      ring.material.opacity = pulse * 0.85;
      const s = 0.85 + pulse * 0.45;
      ring.scale.set(s, s, s);
      ring.rotation.z += dt * (i % 2 === 0 ? 3.5 : -3.5);
    });

    mannequin.woodenMask.visible = progress < 0.65 && state.morphTarget === 1;
    mannequin.woodenMask.position.set(0, 0, THREE.MathUtils.lerp(0.40, 0.12, Math.min(progress * 2, 1)));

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
    browAngle = -0.20;
    mouthScaleX = 0.70;
  } else if (state.expression === 'smirk') {
    lidY = 0.013;
    browAngle = 0.14;
    mouthScaleX = 1.15;
  } else if (state.expression === 'seductive') {
    lidY = 0.008;
    browAngle = 0.22;
    mouthScaleX = 1.25;
    mouthScaleY = 1.30;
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

  torso.position.y = 0.08 + Math.sin(t * 2.1) * 0.006;

  let lShZ = -0.15, rShZ = 0.15, lShX = 0, rShX = 0;
  let lElbZ = 0.15, rElbZ = -0.15, hipX = 0, rootRotY = 0, headPitchOffset = 0;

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
    headPitchOffset = 0.20;
  } else if (state.currentAnim === 'nod') {
    headPitchOffset = Math.sin(state.animTimer * 10) * 0.15;
  } else if (state.currentAnim === 'sexy_pose') {
    hipX = 0.04;
    lShZ = -0.72; lElbZ = 1.35;
    rShZ = 2.25;  rElbZ = -1.55;
  } else if (state.currentAnim === 'tease_spin') {
    const p = Math.min(state.animTimer / state.animDuration, 1);
    rootRotY = Math.sin(p * Math.PI) * Math.PI * 2;
    lShZ = -0.65; rShZ = 0.65;
  } else if (state.form === 'mask') {
    hipX = 0.03;
    lShZ = -0.32; lElbZ = 0.60;
    rShZ = 0.18;
  }

  pelvis.position.x = THREE.MathUtils.lerp(pelvis.position.x, hipX, 0.08);
  root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, rootRotY, 0.08);
  leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.z, lShZ, 0.08);
  rightArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.z, rShZ, 0.08);
  leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.x, lShX, 0.08);
  rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.x, rShX, 0.08);
  leftArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(leftArm.elbowPivot.rotation.z, lElbZ, 0.08);
  rightArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(rightArm.elbowPivot.rotation.z, rElbZ, 0.08);

  const targetYaw = THREE.MathUtils.clamp(state.mouseNDC.x * 0.40, -0.40, 0.40);
  const targetPitch = THREE.MathUtils.clamp(-state.mouseNDC.y * 0.22, -0.22, 0.22) + headPitchOffset;
  headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, targetYaw, 0.08);
  headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, targetPitch, 0.08);

  leftEye.pupil.position.x = targetYaw * 0.012;
  rightEye.pupil.position.x = targetYaw * 0.012;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.04);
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
