import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ======================================================
// 1. คลังข้อมูลตัวละครและบทพูดจังหวะสวม/ถอดหน้ากาก
// ======================================================
const CHARACTERS = {
  // โครงสร้างแบบ Multi-Character: สามารถคัดลอกบล็อก 'nerd' เพื่อเพิ่มตัวละครใหม่ต่อท้ายได้ทันที
  nerd: {
    id: 'nerd',
    label: 'สาวเนิร์ด',
    hasGlasses: true,
    skinHex: '#f6ccb6',
    stockingHex: '#e7b89e',
    hairHex: 0x1e191a,
    suitBaseHex: '#cf9a5a',
    glassesHex: 0xc92a3e,
    hairStyleNormal: 'bob',
    normalBody: {
      lowerHipX: 0.158, lowerHipZ: 0.102, pelvisBackZ: 0.082,
      waistX: 0.138, waistZ: 0.102,
      chestX: 0.132, chestZ: 0.086,
      bellyDepth: 0.030, bellyWidth: 0.014, bellyY: 1.00,
      bustSize: 0.006, bustY: 1.232, bustDroop: 0.14,
      gluteDepth: 0.008, backArch: 0.002,
      thighCurve: 0.14, armScale: 0.98, legScale: 1.00
    },
    maskBody: {
      lowerHipX: 0.198, lowerHipZ: 0.110, pelvisBackZ: 0.100,
      waistX: 0.100, waistZ: 0.076,
      chestX: 0.144, chestZ: 0.098,
      bellyDepth: 0.002, bellyWidth: 0.0, bellyY: 1.00,
      bustSize: 0.070, bustY: 1.244, bustDroop: 0.08,
      gluteDepth: 0.084, backArch: 0.024,
      thighCurve: 1.00, armScale: 0.90, legScale: 1.05
    },
    transformBeats: {
      lift: 'ค่อยๆ ยกหน้ากากไม้เก่าแก่ขึ้นมาตรงหน้า... ร่องตานั่นเหมือนมีแสงสีเขียวกำลังเต้นตุบๆ อยู่เลยค่ะ...',
      woodGrow: 'อ๊ะ—!! ขอบหน้ากากไม้กำลังงอกแผ่ลามอ้อมขมับกับใบหู ไปโอบรัดคลุมด้านหลังหัวฉันมิดเลย ดึงไม่ออกแล้ว!',
      pain: 'อ๊าาา!! พื้นผิวสีเขียวกำลังซึมไล่จากใบหน้าไปทั่วกะโหลก... ร้อนวูบเหมือนหลอมรวมเป็นยางแนบเนื้อชิ้นเดียวกันเลย อึก!!',
      moan: 'อื้อออ... อ่าาาห์~ ความเจ็บกลายเป็นเสียวซ่านไปทั้งตัวเลย... อื้มมห์~ เอวคอดรับสะโพกผายกับต้นขาอวบอิ่มหมดแล้ว~',
      peelStart: 'อึ้บ...! ต้องยกสองมือจับหน้ากากยางจากด้านหลังหัว แล้วออกแรงดึงแหวกออกซ้าย-ขวาพร้อมกัน... ฮึบบ!!',
      peelPull: 'ฮื้ออออ—!! ยางสีเขียวยืดตึงสองข้างเลย... ลอกหลุดออกมาสิ—เพี๊ยะ!! หดกลับเป็นหน้ากากไม้ในมือสักที!'
    }
  }
};

// เก็บสถานะแยกตามตัวละครอัตโนมัติจาก CHARACTERS
const charStates = Object.fromEntries(
  Object.keys(CHARACTERS).map((id) => [id, { form: 'normal', mood: 50 }])
);

const state = {
  activeChar: 'nerd',
  form: 'normal',
  mood: 50,
  morphCurrent: 0,       // 0 = ร่างปกติ, 1 = ร่างหน้ากาก
  faceMorphCurrent: 0,   // 0 = ผิวปกติ+คิ้ว+ตาน้ำตาล, 1 = หน้ากากยางเขียวเงา+ตาเขียวสด+ปากแดงไร้คิ้ว
  glassesOpacity: 1,
  maskBlendToFace: 0,    // 0 = ถือในมือขวา, 1 = แนบบนใบหน้า
  shellVisible: false,
  shellWoodGrow: 0,      // 0 = เฉพาะแผ่นหน้ากากหน้า, 1 = เนื้อไม้งอกหุ้มเต็มกะโหลกหลังหัว
  shellRubberInfuse: 0,  // 0 = ผิวไม้, 1 = ซึมกลายเป็นหน้ากากยางสีเขียวเงาทั้งหัว
  shellBilateralPull: 0, // 0 = แนบหัว, 1 = สองมือดึงยืดแหวกซ้าย-ขวา
  shellPeelForward: 0,   // 0 = ติดใบหน้า, 1 = ลอกหลุดพ้นหน้า
  shellReturnToHand: 0,  // 0 = หน้าใบหน้า, 1 = หดกลับสู่มือขวา
  isTransforming: false,
  transformDir: 1,       // 1 = สวมหน้ากาก, -1 = ถอดหน้ากาก
  transformTimer: 0,
  transformMode: 'willing',
  beatStep: 0,
  currentAnim: 'idle',
  animTimer: 0,
  animDuration: 2.4,
  expression: 'neutral',
  responses: null,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0)
};

function clamp(x, a, b) {
  return x < a ? a : (x > b ? b : x);
}

function smoothstep01(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// ======================================================
// 2. เตรียมฉาก Three.js, กล้อง, Studio PMREM Environment และแสงนุ่มนวล
// ======================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
container.appendChild(renderer.domElement);

// สร้าง Procedural Studio Gradient Environment Map ด้วยโค้ดล้วนผ่าน THREE.PMREMGenerator (ไม่ใช้ไฟล์ HDRI ภายนอก)
(function setupProceduralStudioEnvironment() {
  const ew = 512, eh = 256;
  const envCanvas = document.createElement('canvas');
  envCanvas.width = ew;
  envCanvas.height = eh;
  const ectx = envCanvas.getContext('2d');

  // ไล่โทนแสงสตูดิโอ: เพดานนุ่มอุ่น -> ขอบฟ้าอมพีชละมุน -> แสงสะท้อนพื้นด้านล่าง
  const baseGrad = ectx.createLinearGradient(0, 0, 0, eh);
  baseGrad.addColorStop(0.00, '#fff5ec');
  baseGrad.addColorStop(0.32, '#eddcd4');
  baseGrad.addColorStop(0.55, '#c5b8be');
  baseGrad.addColorStop(0.80, '#6a626d');
  baseGrad.addColorStop(1.00, '#3a343d');
  ectx.fillStyle = baseGrad;
  ectx.fillRect(0, 0, ew, eh);

  // แผงไฟ Softbox หลักโทนอุ่นนุ่มด้านหน้าเยื้องขวา + แผง Fill โทนฟ้าอ่อนด้านซ้าย + Rim ด้านหลัง
  const softboxes = [
    { x: ew * 0.62, y: eh * 0.28, r: ew * 0.22, col: 'rgba(255, 244, 232, 0.85)' },
    { x: ew * 0.26, y: eh * 0.38, r: ew * 0.20, col: 'rgba(212, 228, 255, 0.55)' },
    { x: ew * 0.06, y: eh * 0.26, r: ew * 0.16, col: 'rgba(255, 235, 224, 0.50)' },
    { x: ew * 0.94, y: eh * 0.26, r: ew * 0.16, col: 'rgba(255, 235, 224, 0.50)' }
  ];
  for (const sb of softboxes) {
    const rg = ectx.createRadialGradient(sb.x, sb.y, 4, sb.x, sb.y, sb.r);
    rg.addColorStop(0, sb.col);
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ectx.fillStyle = rg;
    ectx.fillRect(0, 0, ew, eh);
  }

  const equirectTex = new THREE.CanvasTexture(envCanvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.52;
  equirectTex.dispose();
  pmrem.dispose();
})();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.05;
controls.maxDistance = 7.2;
controls.maxPolarAngle = Math.PI / 1.92;

// จัดระยะกล้องเริ่มต้นให้เห็นตัวละครเต็มตัวตั้งแต่ปลายรองเท้าบนพื้น (y = 0) ถึงมวยผมด้านบนชัดเจนทั้งจอมือถือและคอม
(function setInitialCameraFraming() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.75) {
    camera.position.set(0, 0.96, 5.62);
    controls.target.set(0, 0.84, 0);
  } else if (aspect < 1.1) {
    camera.position.set(0, 1.00, 5.05);
    controls.target.set(0, 0.88, 0);
  } else {
    camera.position.set(0, 1.04, 4.65);
    controls.target.set(0, 0.92, 0);
  }
  controls.update();
})();

scene.add(new THREE.AmbientLight(0xfff5ee, 0.36));

const KEY_LIGHT_POS = new THREE.Vector3(2.3, 4.0, 3.0);
const keyLight = new THREE.DirectionalLight(0xfff4ea, 1.32);
keyLight.position.copy(KEY_LIGHT_POS);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 10.0;
keyLight.shadow.camera.left = -1.25;
keyLight.shadow.camera.right = 1.25;
keyLight.shadow.camera.top = 2.35;
keyLight.shadow.camera.bottom = -0.25;
keyLight.shadow.bias = -0.0003;
keyLight.shadow.normalBias = 0.018;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xc4d6f8, 0.48);
fillLight.position.set(-2.6, 2.0, 1.8);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffe9dc, 0.58);
rimLight.position.set(-0.8, 2.9, -3.2);
scene.add(rimLight);

const magicLight = new THREE.PointLight(0x66ff33, 0, 5.8);
magicLight.position.set(0, 1.25, 0.85);
scene.add(magicLight);

const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.55, 1.68, 0.06, 64),
  new THREE.MeshStandardMaterial({ color: 0x161b25, roughness: 0.60, metalness: 0.12 })
);
floor.position.y = -0.03;
floor.receiveShadow = true;
scene.add(floor);

// ======================================================
// 3. ตัวสร้าง Texture ไร้รอยต่อ (ลายเสือดาวแบบ Tileable + ลายไม้เก่ามีร่องลึก)
// ======================================================
function createTileableLeopardTexture(baseHex) {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // วาดซ้ำขอบซ้าย-ขวาและบน-ล่างเพื่อให้ไร้รอยต่อเวลาแมปด้วยมุมรอบลำตัว
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = 5.0 + rand() * 6.8;
    const aspect = 0.72 + rand() * 0.34;
    const rot = rand() * Math.PI;

    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -30 || px > W + 30 || py < -30 || py > H + 30) continue;

        ctx.fillStyle = '#23150e';
        ctx.beginPath();
        ctx.ellipse(px, py, r, r * aspect, rot, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#874f23';
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.52, r * 0.40, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAntiqueWoodTextures() {
  const W = 512;
  const H = 512;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d');

  // พื้นสีน้ำตาลหม่นเก่าแบบไม้โบราณ
  const grad = cCtx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#5d4736');
  grad.addColorStop(0.5, '#6a523f');
  grad.addColorStop(1, '#4c392b');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // เส้นเสี้ยนไม้และร่องลึกแนวตั้งตามธรรมชาติ
  for (let i = 0; i < 210; i++) {
    const x = (i / 210) * W + (rand() - 0.5) * 4;
    const dark = rand() > 0.42;
    const width = 1.2 + rand() * 2.8;
    const sway1 = (rand() - 0.5) * 18;
    const sway2 = (rand() - 0.5) * 18;

    cCtx.strokeStyle = dark
      ? `rgba(36, 24, 16, ${0.28 + rand() * 0.34})`
      : `rgba(132, 106, 82, ${0.18 + rand() * 0.22})`;
    cCtx.lineWidth = width;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 8, H);
    cCtx.stroke();

    bCtx.strokeStyle = dark ? 'rgba(25, 25, 25, 0.55)' : 'rgba(215, 215, 215, 0.35)';
    bCtx.lineWidth = width;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 8, H);
    bCtx.stroke();
  }

  // รอยบากแกะสลักและคราบความเก่าตามขอบไม้
  for (let i = 0; i < 28; i++) {
    const gx = 40 + rand() * (W - 80);
    const gy = 30 + rand() * (H - 60);
    const len = 25 + rand() * 65;
    cCtx.strokeStyle = 'rgba(28, 18, 12, 0.52)';
    cCtx.lineWidth = 1.6 + rand() * 1.8;
    cCtx.beginPath();
    cCtx.moveTo(gx, gy);
    cCtx.lineTo(gx + (rand() - 0.5) * 10, gy + len);
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(10, 10, 10, 0.78)';
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.moveTo(gx, gy);
    bCtx.lineTo(gx + (rand() - 0.5) * 10, gy + len);
    bCtx.stroke();
  }

  const vignette = cCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.2, W * 0.5, H * 0.5, W * 0.55);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(24, 16, 10, 0.45)');
  cCtx.fillStyle = vignette;
  cCtx.fillRect(0, 0, W, H);

  const colorMap = new THREE.CanvasTexture(colCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return { colorMap, bumpMap };
}

// สร้างโมเดลหน้ากากไม้โบราณทรงวงรี (บนกว้างกว่าล่าง ขนาดเท่าใบหน้า เจาะรูตาจริง + ช่องปากกลวงเล็ก)
const antiqueWoodTex = createAntiqueWoodTextures();

function buildAntiqueWoodenMask() {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  const segs = 64;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const sy = Math.sin(a); // +1 = หน้าผากด้านบน, -1 = ปลายคางด้านล่าง
    // ส่วนบนกว้างรับหน้าผากและโหนกแก้ม ส่วนล่างเรียวโค้งมนรับคางเหมือนใบหน้ามนุษย์
    const widthScale = sy >= 0
      ? 0.084 + 0.004 * Math.sin(sy * Math.PI * 0.5)
      : 0.084 - 0.024 * Math.pow(-sy, 1.15);
    const x = Math.cos(a) * widthScale;
    const y = sy * 0.106 - 0.004;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // เจาะช่องตาซ้าย-ขวาพอดีระดับสายตา (y = +0.014, x = +-0.041)
  for (const side of [-1, 1]) {
    const eyeHole = new THREE.Path();
    const cx = side * 0.040;
    const cy = 0.014;
    const rx = 0.020;
    const ry = 0.0105;
    const tilt = side * 0.07;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const px = cx + lx * Math.cos(tilt) - ly * Math.sin(tilt);
      const py = cy + lx * Math.sin(tilt) + ly * Math.cos(tilt);
      if (i === 0) eyeHole.moveTo(px, py);
      else eyeHole.lineTo(px, py);
    }
    shape.holes.push(eyeHole);
  }

  // เจาะช่องปากเป็นเพียงช่องเปิดกลวงขนาดเล็ก (y = -0.054)
  const mouthHole = new THREE.Path();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = Math.cos(a) * 0.0145;
    const py = -0.054 + Math.sin(a) * 0.0068;
    if (i === 0) mouthHole.moveTo(px, py);
    else mouthHole.lineTo(px, py);
  }
  shape.holes.push(mouthHole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0028,
    bevelSize: 0.0024,
    bevelSegments: 2,
    curveSegments: 48
  });

  // ดัดความโค้ง 3 มิติให้โอบรับรูปหน้า + สันจมูกและโหนกคิ้วนูนเล็กน้อย + คำนวณ UV ลายไม้
  const pos = geom.attributes.position;
  const uvs = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) - 0.005;

    const noseBridge = Math.exp(-Math.pow(x / 0.018, 2)) * Math.exp(-Math.pow((y + 0.006) / 0.036, 2)) * 0.011;
    const browRidge = Math.exp(-Math.pow((y - 0.034) / 0.016, 2)) * Math.exp(-Math.pow(x / 0.068, 2)) * 0.005;
    const dishCurve = -(x * x) * 3.15 - (y * y) * 0.72;

    pos.setXYZ(i, x, y, z + dishCurve + noseBridge + browRidge);
    uvs.setXY(i, x / 0.18 + 0.5, y / 0.23 + 0.5);
  }
  geom.computeVertexNormals();

  const woodMat = new THREE.MeshStandardMaterial({
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.007,
    roughness: 0.86,
    metalness: 0.04
  });

  const maskMesh = new THREE.Mesh(geom, woodMat);
  maskMesh.castShadow = true;
  maskMesh.receiveShadow = true;
  group.add(maskMesh);

  // แสงเรืองสีเขียวลึกลับด้านในช่องตา (สว่างขึ้นเฉพาะตอนยกสวมและตอนหลอมรวม)
  const glowEyeMat = new THREE.MeshBasicMaterial({
    color: 0x7dff38,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const glowEyeGeo = new THREE.PlaneGeometry(0.036, 0.018);
  const glowL = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowL.position.set(-0.040, 0.014, -0.006);
  const glowR = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowR.position.set(0.040, 0.014, -0.006);
  group.add(glowL, glowR);

  return { group, glowEyeMat };
}

// สร้าง Procedural Micro-grain Skin Texture ขนาดเล็กด้วย Canvas สำหรับใส่ใน bumpMap และ roughnessMap
function createSkinMicroGrainTexture() {
  const S = 128;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = S;
  bumpCanvas.height = S;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(S, S);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(S, S);

  let s = 9187;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const grid = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) grid[i] = rnd();

  for (let y = 0; y < S; y++) {
    const yp = (y + 1) % S, ym = (y + S - 1) % S;
    for (let x = 0; x < S; x++) {
      const xp = (x + 1) % S, xm = (x + S - 1) % S;
      const center = grid[y * S + x];
      const smooth = (
        center * 4 +
        grid[y * S + xp] + grid[y * S + xm] +
        grid[yp * S + x] + grid[ym * S + x]
      ) / 8;
      // ลายรูขุมขนและไมโครเกรนผิวละเอียดอ่อน
      const grain = 0.62 * smooth + 0.38 * center;
      const bVal = Math.round(112 + grain * 32);
      const rVal = Math.round(226 + (1 - grain) * 26);
      const idx = (y * S + x) * 4;
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);

  return { bumpMap, roughnessMap };
}

const skinMicroTex = createSkinMicroGrainTexture();
const KEY_LIGHT_DIR_NORM = KEY_LIGHT_POS.clone().normalize();

// เพิ่ม Fake Subsurface Scattering (Wrap Diffuse + โทนอุ่นพีชอมแดงตรงรอยต่อแสง-เงา) ให้วัสดุผิวกายและใบหน้า
function enhanceSkinMaterialWithSSS(mat, sssAmountUniform, cacheTag) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssAmount = sssAmountUniform;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSssAmount;
        uniform vec3 uKeyDirWorld;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sssLightDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float sssNdl = dot(normal, sssLightDir);
        float sssWrap = clamp((sssNdl + 0.44) / 1.44, 0.0, 1.0) - max(sssNdl, 0.0);
        float sssTerm = exp(-(sssNdl + 0.06) * (sssNdl + 0.06) * 10.5);
        vec3 sssWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += sssWarmTint * (0.34 * sssWrap + 0.24 * sssTerm) * uSssAmount;`
      );
  };
  mat.customProgramCacheKey = () => cacheTag;
}

// สมการรูปทรงกะโหลกและใบหน้ามาตรฐานร่วมกันระหว่าง headGeo และเปลือกหน้ากากหุ้มศีรษะชิ้นเดียว
function sculptHeadSurfacePoint(nx, ny, nz, radius, outVec) {
  const frontFactor = Math.max(0, nz);
  const templeSoft = ny > 0 ? 0.024 * ny * ny : 0;
  const jawT = smoothstep01((-ny - 0.22) / 0.78);
  const cheekFull = Math.exp(-Math.pow((ny + 0.18) / 0.30, 2)) * frontFactor;
  const chinRound = Math.exp(-Math.pow((ny + 0.78) / 0.20, 2)) * frontFactor;

  const x = (nx * radius) * (0.935 - templeSoft - jawT * 0.075) * (1 + 0.036 * cheekFull);
  const y = (ny * radius) * 1.015 + 0.0034 * smoothstep01((-ny - 0.78) / 0.22);
  const z = (nz * radius) * (1 - jawT * 0.025) + 0.0030 * cheekFull + 0.0020 * chinRound;
  return outVec.set(x, y, z);
}

// สร้างเปลือกหน้ากากหุ้มทั้งศีรษะชิ้นเดียว (Unified Cranial Shell):
// รองรับ 1) เนื้อไม้งอกจากขอบหน้ากากอ้อมขมับ/ใบหูไปคลุมเต็มหลังหัว 2) สีเขียวและยางเงาซึมไล่จากหน้าไปหลัง
// 3) สองมือจับด้านหลัง/ข้างศีรษะดึงยืดแหวกซ้าย-ขวาพร้อมกัน (Bilateral Elastic Stretch) แล้วหดกลับเป็นหน้ากากไม้
function buildCranialMaskShell() {
  const phiSegs = 48;
  const halfThetaSegs = 26;
  const positions = [];
  const basePositions = [];
  const uvs = [];
  const growCoords = [];
  const frontBackCoords = [];
  const sideAttrs = [];
  const indices = [];

  const tmpP = new THREE.Vector3();
  const halfVertexGrid = [];

  // สร้างซีกซ้าย (side = -1) และซีกขวา (side = +1) แยกกริดกันที่รอยตะเข็บหลังหัว (uPhi > 0.50)
  // เพื่อให้เวลาปิดสนิทเป็นเปลือกไร้รอยต่อชิ้นเดียว แต่เวลาสองมือดึงถอดจากหลังศีรษะสามารถแหวกออกซ้าย-ขวาได้จริง
  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const side = hIdx === 0 ? -1 : 1;
    const grid = [];
    for (let ip = 0; ip <= phiSegs; ip++) {
      const uPhi = ip / phiSegs; // 0 = กลางใบหน้า (+Z), 0.5 = ขมับ/ใบหู, 1.0 = กลางท้ายทอย (-Z)
      const phi = uPhi * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const row = [];

      for (let it = 0; it <= halfThetaSegs; it++) {
        const vT = it / halfThetaSegs; // 0 = บนสุด (+Y), 0.5 = ข้างแก้ม/ใบหู, 1 = ล่างสุด (-Y)
        const theta = vT * Math.PI;
        const nx = side * sinP * Math.sin(theta);
        const ny = sinP * Math.cos(theta);
        const nz = cosP;

        sculptHeadSurfacePoint(nx, ny, nz, 0.1322, tmpP);
        // นูนสันจมูกและโหนกคิ้วด้านหน้าเล็กน้อยให้รับกับรูปหน้ากากไม้
        if (nz > 0.25) {
          const noseBridge = Math.exp(-Math.pow(tmpP.x / 0.019, 2)) * Math.exp(-Math.pow((tmpP.y + 0.004) / 0.036, 2)) * 0.008 * nz;
          tmpP.z += noseBridge;
        }

        // คำนวณขอบเขตเริ่มต้นของหน้ากากไม้ทรงวงรีด้านหน้า (uPhiRim ≈ 0.26–0.30)
        const sy = ny;
        const frontRimPhi = sy >= 0 ? 0.295 : 0.295 - 0.045 * Math.pow(-sy, 1.15);
        const growCoord = uPhi <= frontRimPhi
          ? 0.0
          : clamp((uPhi - frontRimPhi) / (1.0 - frontRimPhi), 0.004, 1.0);

        const vIdx = positions.length / 3;
        positions.push(tmpP.x, tmpP.y, tmpP.z);
        basePositions.push(tmpP.x, tmpP.y, tmpP.z);
        uvs.push(
          0.5 + side * (0.18 + 0.32 * uPhi) * Math.sin(theta),
          0.5 + 0.46 * ny
        );
        growCoords.push(growCoord);
        frontBackCoords.push(uPhi);
        sideAttrs.push(side);
        row.push(vIdx);
      }
      grid.push(row);
    }
    halfVertexGrid.push({ side, grid });
  }

  // ตรวจสอบรูเจาะตาซ้าย-ขวา รูช่องปากเล็ก และช่องเปิดลำคอด้านล่าง
  function isHoleAtPoint(x, y, z) {
    if (z > 0.045) {
      for (const s of [-1, 1]) {
        const ex = (x - s * 0.040) / 0.0195;
        const ey = (y - 0.014) / 0.0102;
        if (ex * ex + ey * ey < 1.0) return true;
      }
      const mx = x / 0.015;
      const my = (y + 0.052) / 0.0072;
      if (mx * mx + my * my < 1.0) return true;
    }
    if (y < -0.103 && z < 0.032) return true;
    return false;
  }

  for (const { side, grid } of halfVertexGrid) {
    for (let ip = 0; ip < phiSegs; ip++) {
      for (let it = 0; it < halfThetaSegs; it++) {
        const a = grid[ip][it];
        const b = grid[ip][it + 1];
        const c = grid[ip + 1][it];
        const d = grid[ip + 1][it + 1];

        const cx = (basePositions[a * 3] + basePositions[b * 3] + basePositions[c * 3] + basePositions[d * 3]) * 0.25;
        const cy = (basePositions[a * 3 + 1] + basePositions[b * 3 + 1] + basePositions[c * 3 + 1] + basePositions[d * 3 + 1]) * 0.25;
        const cz = (basePositions[a * 3 + 2] + basePositions[b * 3 + 2] + basePositions[c * 3 + 2] + basePositions[d * 3 + 2]) * 0.25;
        if (isHoleAtPoint(cx, cy, cz)) continue;

        if (side > 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  const posAttr = new THREE.Float32BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('position', posAttr);
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aGrowCoord', new THREE.Float32BufferAttribute(growCoords, 1));
  geom.setAttribute('aFrontBack', new THREE.Float32BufferAttribute(frontBackCoords, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const shellUniforms = {
    uWoodGrow: { value: 0.0 },
    uRubberInfuse: { value: 0.0 },
    uRubberColor: { value: new THREE.Color(0x5ed62c) }
  };

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.0065,
    roughness: 0.84,
    metalness: 0.02,
    clearcoat: 0.92,
    clearcoatRoughness: 0.10,
    side: THREE.DoubleSide
  });

  shellMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWoodGrow = shellUniforms.uWoodGrow;
    shader.uniforms.uRubberInfuse = shellUniforms.uRubberInfuse;
    shader.uniforms.uRubberColor = shellUniforms.uRubberColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aGrowCoord;
        attribute float aFrontBack;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGrowCoord = aGrowCoord;
        vFrontBack = aFrontBack;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWoodGrow;
        uniform float uRubberInfuse;
        uniform vec3 uRubberColor;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // ตัดขอบการงอกของเนื้อไม้จากขอบหน้ากากอ้อมขมับและหลังใบหูไปปิดท้ายทอยอย่างเป็นธรรมชาติ
        float grainWave = (diffuseColor.r - 0.25) * 0.055;
        float growFrontier = uWoodGrow * 1.06 + grainWave;
        if (vGrowCoord > 0.001 && vGrowCoord > growFrontier) discard;

        // เอฟเฟกต์สีเขียวและผิวยางซึมไล่จากด้านหน้า (vFrontBack = 0) ไปด้านหลังศีรษะ (vFrontBack = 1)
        float infuseFront = uRubberInfuse * 1.18 - 0.09;
        float rubberBlend = smoothstep(infuseFront + 0.085, infuseFront - 0.085, vFrontBack);
        float infuseGlowBand = exp(-pow((vFrontBack - infuseFront) / 0.055, 2.0))
                             * step(0.01, uRubberInfuse) * step(uRubberInfuse, 0.99);
        float growRimGlow = (vGrowCoord > 0.002)
          ? exp(-pow((vGrowCoord - growFrontier) / 0.042, 2.0)) * step(0.01, uWoodGrow) * step(uWoodGrow, 0.98)
          : 0.0;

        diffuseColor.rgb = mix(diffuseColor.rgb, uRubberColor, rubberBlend);
        diffuseColor.rgb += vec3(0.45, 1.0, 0.22) * (infuseGlowBand * 0.65 + growRimGlow * 0.35);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float infFrontR = uRubberInfuse * 1.18 - 0.09;
        float rubR = smoothstep(infFrontR + 0.085, infFrontR - 0.085, vFrontBack);
        roughnessFactor = mix(0.84, 0.13, rubR);`
      )
      .replace(
        '#include <clearcoat_fragment>',
        `float infFrontC = uRubberInfuse * 1.18 - 0.09;
        float rubC = smoothstep(infFrontC + 0.085, infFrontC - 0.085, vFrontBack);
        material.clearcoat *= rubC;
        #include <clearcoat_fragment>`
      );
  };
  shellMat.customProgramCacheKey = () => 'cranial-mask-shell-v1';

  const shellMesh = new THREE.Mesh(geom, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.visible = false;

  const baseArr = new Float32Array(basePositions);
  const growArr = new Float32Array(growCoords);
  const fbArr = new Float32Array(frontBackCoords);
  const sideArr = new Float32Array(sideAttrs);
  const vCount = baseArr.length / 3;

  // ฟังก์ชันดัดยืดเปลือกหน้ากากยางแบบชิ้นเดียวกันตามมือซ้าย-ขวา (Bilateral Elastic Stretch & Peel)
  let wasDeformed = false;
  function updateDeformation(leftLocal, rightLocal, stretchP, peelForwardP, rubberInfuse) {
    const needDeform = stretchP > 0.0005 || peelForwardP > 0.0005 || rubberInfuse < 0.999;
    if (!needDeform && !wasDeformed) return;
    wasDeformed = needDeform;

    const arr = posAttr.array;
    // ความหนาของเปลือกไม้ (+3.5 มม.) ค่อยๆ แนบสนิทเป็นเนื้อยางรัดรูป (+0.6 มม.) เมื่อซึมเป็นหน้ากากยาง
    const radialScale = THREE.MathUtils.lerp(1.028, 1.004, rubberInfuse);

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      let bx = baseArr[i3] * radialScale;
      let by = baseArr[i3 + 1] * radialScale;
      let bz = baseArr[i3 + 2] * radialScale;

      if (stretchP > 0.0005 || peelForwardP > 0.0005) {
        const uPhi = fbArr[i];
        const s = sideArr[i];
        const handTarget = s < 0 ? leftLocal : rightLocal;

        // ด้านหลังหัวแหวกแยกซ้าย-ขวาก่อน แล้วดึงยืดแผ่นยางตึงเข้าหาฝ่ามือซ้าย (-X) และฝ่ามือขวา (+X) โดยตรงแบบไร้ช่องว่าง
        const backSplit = smoothstep01((uPhi - 0.36) / 0.26) * stretchP;
        const sidePull = smoothstep01((uPhi - 0.06) / 0.26) * stretchP;
        const gripPinch = 1.0 - 0.58 * sidePull * smoothstep01((Math.abs(bx) - 0.03) / 0.08);

        const targetX = THREE.MathUtils.lerp(bx, handTarget.x + s * 0.014, 0.98 * sidePull) + s * 0.030 * backSplit;
        const targetY = THREE.MathUtils.lerp(by, handTarget.y + (by - handTarget.y) * gripPinch, 0.88 * sidePull);
        // ดึงลอกส่วนหลังหัวอ้าออกอ้อมซ้าย-ขวามาข้างหน้า (+Z) ไม่บังรูตาด้านหน้าตอนหดกลับเป็นหน้ากากไม้
        const backFlattenZ = uPhi > 0.30 ? (0.048 - bz) * smoothstep01(peelForwardP / 0.70) : 0.0;
        const wrapForwardZ = THREE.MathUtils.lerp(bz, handTarget.z, 0.78 * sidePull) + backSplit * 0.055;

        const recoil = 1.0 - smoothstep01((peelForwardP - 0.48) / 0.52) * 0.88;
        bx = THREE.MathUtils.lerp(bx, targetX, recoil);
        by = THREE.MathUtils.lerp(by, targetY, recoil);
        bz = THREE.MathUtils.lerp(bz, wrapForwardZ, recoil) + backFlattenZ + peelForwardP * 0.135;
      }

      arr[i3] = bx;
      arr[i3 + 1] = by;
      arr[i3 + 2] = bz;
    }
    posAttr.needsUpdate = true;
    geom.computeVertexNormals();
  }

  return { shellMesh, shellUniforms, shellMat, updateDeformation, growArr };
}

// ======================================================
// 4. ระบบสร้าง Unified Seamless SkinnedMesh ด้วย Procedural SDF (sdRoundCone) + Taubin + Analytical Normals
// ======================================================
function smin(a, b, k) {
  if (k <= 0) return a < b ? a : b;
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return (a < b ? a : b) - h * h * h * k * (1.0 / 6.0);
}

function smax(a, b, k) {
  return -smin(-a, -b, k);
}

// ทรงกรวยปลายมนแบบต่อเนื่องแม่นยำ (Exact C1 Continuous Round Cone / Tapered Capsule ของ Inigo Quilez)
function sdRoundCone(px, py, pz, ax, ay, az, bx, by, bz, r1, r2) {
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const l2 = bax * bax + bay * bay + baz * baz;
  if (l2 < 1e-10) {
    const dx = px - ax, dy = py - ay, dz = pz - az;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - Math.max(r1, r2);
  }
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  if (a2 <= 1e-10) {
    if (r1 >= r2) {
      const dx = px - ax, dy = py - ay, dz = pz - az;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - r1;
    }
    const dx = px - bx, dy = py - by, dz = pz - bz;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r2;
  }
  const il2 = 1.0 / l2;
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const y = pax * bax + pay * bay + paz * baz;
  const z = y - l2;
  const xox = pax * l2 - bax * y;
  const xoy = pay * l2 - bay * y;
  const xoz = paz * l2 - baz * y;
  const x2 = xox * xox + xoy * xoy + xoz * xoz;
  const y2 = y * y * l2;
  const z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  const kx = dx / rx, ky = dy / ry, kz = dz / rz;
  const k0 = Math.sqrt(kx * kx + ky * ky + kz * kz);
  if (k0 < 1e-6) return -Math.min(rx, ry, rz);
  const k1x = dx / (rx * rx), k1y = dy / (ry * ry), k1z = dz / (rz * rz);
  return (k0 * (k0 - 1.0)) / Math.sqrt(k1x * k1x + k1y * k1y + k1z * k1z);
}

function distToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const pax = px - ax, pay = py - ay, paz = pz - az;
  const bax = bx - ax, bay = by - ay, baz = bz - az;
  const len2 = bax * bax + bay * bay + baz * baz;
  const h = len2 > 1e-8 ? clamp((pax * bax + pay * bay + paz * baz) / len2, 0.0, 1.0) : 0.0;
  const dx = pax - bax * h, dy = pay - bay * h, dz = paz - baz * h;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function createMonotoneSpline(xs, ys) {
  const n = xs.length;
  const d = new Float64Array(n - 1);
  const m = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) d[k] = (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) {
    m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) * 0.5;
  }
  for (let k = 0; k < n - 1; k++) {
    if (d[k] === 0) {
      m[k] = 0;
      m[k + 1] = 0;
    } else {
      const a = m[k] / d[k], b = m[k + 1] / d[k], s = a * a + b * b;
      if (s > 9) {
        const tau = 3 / Math.sqrt(s);
        m[k] = tau * a * d[k];
        m[k + 1] = tau * b * d[k];
      }
    }
  }
  return function evalSpline(v) {
    if (v <= xs[0]) return ys[0];
    if (v >= xs[n - 1]) return ys[n - 1];
    let k = 0;
    while (k < n - 2 && v > xs[k + 1]) k++;
    const h = xs[k + 1] - xs[k];
    const t = (v - xs[k]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k]
      + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
  };
}

// ค่าพิกัด Rest A-Pose และค่าการยืดความสูงตอนสวมหน้ากาก (+0.176m ≈ +10.0% ของความสูงรวม)
const REST_ARM_Z = 0.94;
const REST_LEG_Z = 0.024;
const HIPS_BASE_Y = 0.900;
const BASE_THIGH_LEN = 0.405;
const BASE_CALF_LEN = 0.400;
const MORPH_GROWTH = {
  thighExtend: 0.058,   // ยืดช่วงต้นขา +5.8 ซม.
  calfExtend: 0.056,    // ยืดช่วงน่อง +5.6 ซม.
  heelLift: 0.062       // ยกส้นรองเท้าส้นสูง +6.2 ซม.
};
const TOTAL_HEIGHT_GROWTH = MORPH_GROWTH.thighExtend + MORPH_GROWTH.calfExtend + MORPH_GROWTH.heelLift;

function createBodyRigHierarchy(morphAmount = 0) {
  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, HIPS_BASE_Y + TOTAL_HEIGHT_GROWTH * morphAmount, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.150, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.180, 0);
  spine.add(chest);

  // ยกฐานคอและศีรษะให้สูงขึ้นเหนือแนวบ่าอย่างสมส่วนเป็นธรรมชาติ ไม่จมชิดไหล่และไม่ยาวเก้งก้าง
  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.set(0, 0.205, -0.004);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'head';
  head.position.set(0, 0.145, 0.004);
  neck.add(head);

  function makeArmChain(side, tag) {
    const shoulder = new THREE.Bone();
    shoulder.name = `shoulder${tag}`;
    shoulder.position.set(side * 0.064, 0.167, -0.006);
    chest.add(shoulder);

    const upperArm = new THREE.Bone();
    upperArm.name = `upperArm${tag}`;
    upperArm.position.set(side * 0.094, -0.028, 0);
    upperArm.rotation.z = side * REST_ARM_Z;
    shoulder.add(upperArm);

    const foreArm = new THREE.Bone();
    foreArm.name = `foreArm${tag}`;
    foreArm.position.set(0, -0.235, 0);
    upperArm.add(foreArm);

    const hand = new THREE.Bone();
    hand.name = `hand${tag}`;
    hand.position.set(0, -0.220, 0.010);
    foreArm.add(hand);

    return { shoulder, upperArm, foreArm, hand };
  }

  const thighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * morphAmount;
  const calfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * morphAmount;

  function makeLegChain(side, tag) {
    const thigh = new THREE.Bone();
    thigh.name = `thigh${tag}`;
    thigh.position.set(side * 0.095, -0.020, 0.004);
    thigh.rotation.z = side * REST_LEG_Z;
    hips.add(thigh);

    const calf = new THREE.Bone();
    calf.name = `calf${tag}`;
    calf.position.set(0, -thighLen, -0.004);
    thigh.add(calf);

    const foot = new THREE.Bone();
    foot.name = `foot${tag}`;
    foot.position.set(0, -calfLen, -0.006);
    calf.add(foot);

    return { thigh, calf, foot };
  }

  const armL = makeArmChain(-1, 'L');
  const armR = makeArmChain(1, 'R');
  const legL = makeLegChain(-1, 'L');
  const legR = makeLegChain(1, 'R');

  hips.updateWorldMatrix(true, true);

  const bones = [
    hips, spine, chest, neck, head,
    armL.shoulder, armL.upperArm, armL.foreArm, armL.hand,
    armR.shoulder, armR.upperArm, armR.foreArm, armR.hand,
    legL.thigh, legL.calf, legL.foot,
    legR.thigh, legR.calf, legR.foot
  ];

  // ดึงตำแหน่งข้อต่อจริงจากกระดูกฝั่งขวา (+X) เพื่อให้ SDF ตรงกับกระดูก 100%
  const v = new THREE.Vector3();
  const shPos = armR.upperArm.getWorldPosition(new THREE.Vector3());
  const elPos = armR.foreArm.getWorldPosition(new THREE.Vector3());
  const wrPos = armR.hand.getWorldPosition(new THREE.Vector3());
  const palmRadPos = v.set(0, -0.040, 0.013).applyMatrix4(armR.hand.matrixWorld).clone();
  const palmUlnPos = v.set(0, -0.038, -0.012).applyMatrix4(armR.hand.matrixWorld).clone();
  const tipPos = v.set(0, -0.088, 0.004).applyMatrix4(armR.hand.matrixWorld).clone();

  const hpPos = legR.thigh.getWorldPosition(new THREE.Vector3());
  const knPos = legR.calf.getWorldPosition(new THREE.Vector3());
  const akPos = legR.foot.getWorldPosition(new THREE.Vector3());

  return {
    bones,
    joints: { hips, spine, chest, neck, head, armL, armR, legL, legR },
    restPts: { shPos, elPos, wrPos, palmRadPos, palmUlnPos, tipPos, hpPos, knPos, akPos }
  };
}

function makeBodySDFEvaluator(p, restPts, opts = {}) {
  const yShift = opts.yShift || 0;
  const heelHeight = opts.heelHeight || 0;
  const { shPos, elPos, wrPos, palmRadPos, palmUlnPos, hpPos, knPos, akPos } = restPts;

  const lowHipX = p.lowerHipX || p.hipX || 0.170;
  const lowHipZ = p.lowerHipZ || p.hipZ || 0.104;
  const pelvisBackZ = p.pelvisBackZ || 0.088;
  const tc = p.thighCurve !== undefined ? p.thighCurve : 0.35;

  // 1. โครงลำตัวส่วนกลางชิ้นเดียวต่อเนื่อง (อก -> เอวคอดนาฬิกาทราย -> เส้น S-Curve ผายออกสู่สะโพกล่าง -> เชิงกรานและเป้า)
  const ys = [0.755, 0.795, 0.855, 0.930, 1.010, 1.095, 1.185, 1.265, 1.335, 1.385, 1.412];
  const rxs = [
    0.044,
    lowHipX * 0.76,
    lowHipX * (1.0 - 0.05 * tc),
    p.waistX + (lowHipX - p.waistX) * 0.68,
    p.waistX + (lowHipX - p.waistX) * 0.26,
    p.waistX,
    p.chestX * 0.90,
    p.chestX,
    p.chestX * 1.02,
    0.106,
    0.062
  ];
  const rzf = [
    0.050,
    lowHipZ * 0.86,
    lowHipZ,
    THREE.MathUtils.lerp(p.waistZ, lowHipZ, 0.72),
    p.waistZ * 1.06,
    p.waistZ,
    p.chestZ * 0.94,
    p.chestZ,
    p.chestZ * 0.90,
    0.070,
    0.050
  ];
  const rzb = [
    0.054,
    pelvisBackZ * 0.90,
    pelvisBackZ,
    pelvisBackZ * 0.92,
    p.waistZ * 0.88,
    p.waistZ * 0.80,
    0.086,
    0.094,
    0.090,
    0.068,
    0.048
  ];
  const zOffs = [
    0.000,
    0.002,
    0.004,
    0.008 + p.backArch * 0.45,
    0.011 + p.backArch * 0.85,
    0.012 + p.backArch,
    0.004,
    -0.006,
    -0.008,
    -0.006,
    -0.005
  ];

  const spRx = createMonotoneSpline(ys, rxs);
  const spRzf = createMonotoneSpline(ys, rzf);
  const spRzb = createMonotoneSpline(ys, rzb);
  const spZ = createMonotoneSpline(ys, zOffs);

  const TAB_N = 680;
  const Y_MIN = 0.755, Y_MAX = 1.412, INV_DY = TAB_N / (Y_MAX - Y_MIN);
  const Y_MID = 0.5 * (Y_MIN + Y_MAX), Y_HALF = 0.5 * (Y_MAX - Y_MIN);
  const tabRx = new Float32Array(TAB_N + 1);
  const tabRzf = new Float32Array(TAB_N + 1);
  const tabRzb = new Float32Array(TAB_N + 1);
  const tabZ = new Float32Array(TAB_N + 1);
  for (let i = 0; i <= TAB_N; i++) {
    const yy = Y_MIN + (Y_MAX - Y_MIN) * (i / TAB_N);
    tabRx[i] = spRx(yy);
    tabRzf[i] = spRzf(yy);
    tabRzb[i] = spRzb(yy);
    tabZ[i] = spZ(yy);
  }

  const armS = p.armScale;
  const legS = p.legScale;

  const rShoulder = 0.041 * armS;
  const rElbow = 0.0315 * armS;
  const rWrist = 0.0195 * armS;

  const rThighBase = 0.085 * legS;
  const rKnee = 0.0510 * legS;
  const rAnkle = 0.0310 * legS;

  // แกนต้นขาเริ่มจากด้านในเชิงกรานบน (yt ≈ 1.005) เพื่อให้ C2 Bell Curve ไหลออกจากสะโพกโดยไม่มีเส้นพับคาดเอว
  const thAx = 0.074, thAy = hpPos.y + 0.125, thAz = hpPos.z;
  const thBx = knPos.x, thBy = knPos.y, thBz = knPos.z;
  const thBax = thBx - thAx, thBay = thBy - thAy, thBaz = thBz - thAz;
  const thInvL2 = 1.0 / (thBax * thBax + thBay * thBay + thBaz * thBaz);

  const calfSpanY = Math.max(0.05, knPos.y - akPos.y);

  return function evalSDF(px, y, z) {
    const ax = px < 0 ? -px : px;
    const yt = y - yShift;

    // 1. ลำตัวหลักแบบ Spline Cross-Section ต่อเนื่องชิ้นเดียวตั้งแต่เชิงกรานถึงบ่า
    const yc = clamp(yt, Y_MIN, Y_MAX);
    const fi = (yc - Y_MIN) * INV_DY;
    const i0 = Math.min(TAB_N - 1, fi | 0);
    const ft = fi - i0;
    let rx = tabRx[i0] + (tabRx[i0 + 1] - tabRx[i0]) * ft;
    let rzfV = tabRzf[i0] + (tabRzf[i0 + 1] - tabRzf[i0]) * ft;
    const rzbV = tabRzb[i0] + (tabRzb[i0 + 1] - tabRzb[i0]) * ft;
    const zc = tabZ[i0] + (tabZ[i0 + 1] - tabZ[i0]) * ft;

    // หน้าท้องอวบเล็กน้อยในร่างสาวเนิร์ดปกติ
    if (p.bellyDepth > 0.001 && yt > 0.82 && yt < 1.26) {
      const tb = (yt - p.bellyY) / 0.115;
      const bg = Math.exp(-tb * tb);
      rzfV += p.bellyDepth * bg;
      rx += p.bellyWidth * bg;
    }

    const dz = z - zc;
    const rz = dz >= 0 ? rzfV : rzbV;
    const qx = ax / rx, qz = dz / rz;
    const k0 = Math.sqrt(qx * qx + qz * qz);
    const r1x = ax / (rx * rx), r1z = dz / (rz * rz);
    const k1 = Math.sqrt(r1x * r1x + r1z * r1z);
    const d2d = k0 < 1e-6 ? -Math.min(rx, rz) : (k0 * (k0 - 1.0)) / k1;
    const dySigned = Math.abs(yt - Y_MID) - Y_HALF;
    const ox = Math.max(d2d, 0.0), oy = Math.max(dySigned, 0.0);
    let d = Math.min(Math.max(d2d, dySigned), 0.0) + Math.sqrt(ox * ox + oy * oy);

    // 1B. ชิ้นเนื้อเชื่อมส่วนเป้า (Anatomical Gusset Saddle) โอบจากด้านหน้าทะลุระหว่างขาไปถึงด้านหลังอย่างสมบูรณ์
    if (yt > 0.70 && yt < 0.89) {
      const dGusset = sdRoundCone(ax, yt, z, 0.0, 0.785, 0.048, 0.0, 0.780, -0.052, 0.043, 0.047);
      d = smin(d, dGusset, 0.025);
    }

    // 2. ลำคอเรียวยาวสมส่วนด้วย sdRoundCone แบบต่อเนื่องชิ้นเดียวเชื่อมจากเนินอกขึ้นสู่ฐานกะโหลก
    if (yt > 1.30) {
      const dNeck = sdRoundCone(ax, yt, z, 0.0, 1.368, -0.006, 0.0, 1.598, -0.002, 0.055, 0.044);
      d = smin(d, dNeck, 0.034);
    }

    // 3. หน้าอก (แบนราบใน normalBody และอวบอิ่มทรงหยดน้ำใน maskBody)
    if (yt > 1.00 && yt < 1.46 && z > -0.10) {
      const bT = smoothstep01((p.bustSize - 0.004) / 0.066);
      const bCx = 0.064 + p.bustSize * 0.06;
      const bCy = p.bustY - p.bustSize * p.bustDroop;
      const bCz = 0.040 + p.bustSize * 0.64;
      const bRx = 0.058 + p.bustSize * 0.35;
      const bRy = 0.062 + p.bustSize * 0.33;
      const bRz = 0.042 + p.bustSize * 0.64;
      let dBust = sdEllipsoid(ax, yt, z, bCx, bCy, bCz, bRx, bRy, bRz);
      const dPec = sdRoundCone(
        ax, yt, z,
        0.052, 1.335, 0.022,
        bCx, bCy + 0.016, bCz * 0.78,
        0.030 + 0.006 * bT,
        bRx * 0.76
      );
      dBust = smin(dBust, dPec, 0.026);
      d = smin(d, dBust, 0.022 + 0.018 * bT);
    }

    // 4. บั้นท้ายและสะโพกล่างทรงหัวใจคว่ำ (Inverted Heart-Shaped Buttocks & Lower Hips)
    // อิ่มกลมเด่นชัดบริเวณสะโพกล่าง-บั้นท้าย และลาดเชื่อมเข้าสู่ต้นขาด้านหลังแบบไร้ขั้นบันได
    if (yt > 0.56 && yt < 1.12 && z < 0.15) {
      const gT = smoothstep01((p.gluteDepth - 0.004) / 0.080);
      const gCx = 0.072 + 0.016 * gT;
      const gCy = 0.816;
      const gCz = -0.026 - p.gluteDepth * 0.54;
      const gRx = 0.068 + 0.038 * gT;
      const gRy = 0.098 + 0.026 * gT;
      const gRz = 0.052 + p.gluteDepth * 0.80;
      let dGlute = sdEllipsoid(ax, yt, z, gCx, gCy, gCz, gRx, gRy, gRz);

      if (gT > 0.02) {
        const dUnderBridge = sdRoundCone(
          ax, yt, z,
          gCx + 0.016, gCy - 0.020, gCz * 0.74,
          0.104, 0.652, -0.024,
          0.072 + 0.026 * gT, 0.063 * legS
        );
        dGlute = smin(dGlute, dUnderBridge, 0.040);
      }
      d = smin(d, dGlute, 0.036 + 0.018 * gT);
    }

    // 5. ไหล่ ต้นแขน ท่อนแขน และฐานข้อมือโค้งมนเชื่อมต่อเข้าสู่ฝ่ามือแบบมีมิติ
    if (yt > 0.80 && yt < 1.56) {
      const dClav = sdRoundCone(ax, y, z, 0.038, shPos.y + 0.026, -0.006, shPos.x, shPos.y, shPos.z, 0.041, rShoulder);
      d = smin(d, dClav, 0.032);

      const dUpperArm = sdRoundCone(ax, y, z, shPos.x, shPos.y, shPos.z, elPos.x, elPos.y, elPos.z, rShoulder, rElbow);
      const dForeArm = sdRoundCone(ax, y, z, elPos.x, elPos.y, elPos.z, wrPos.x, wrPos.y, wrPos.z, rElbow, rWrist);
      let dArm = smin(dUpperArm, dForeArm, 0.006);

      const dWristCup = sdRoundCone(ax, y, z, wrPos.x, wrPos.y, wrPos.z, palmRadPos.x, palmRadPos.y * 0.45 + wrPos.y * 0.55, wrPos.z, rWrist * 0.94, 0.0145 * armS);
      const dWristUln = sdRoundCone(ax, y, z, wrPos.x, wrPos.y, wrPos.z, palmUlnPos.x, palmUlnPos.y * 0.45 + wrPos.y * 0.55, palmUlnPos.z * 0.5 + wrPos.z * 0.5, rWrist * 0.92, 0.0135 * armS);
      dArm = smin(dArm, smin(dWristCup, dWristUln, 0.010), 0.008);

      d = smin(d, dArm, 0.020);
    }

    // 6. สะโพกล่าง-บั้นท้าย-ต้นขาส่วนบนอวบใหญ่โค้งกลมกลึง (Inverted-Heart Lower Body & Thick Upper Thighs)
    if (yt < 1.09) {
      const pax = ax - thAx, pay = y - thAy, paz = z - thAz;
      const thH = clamp((pax * thBax + pay * thBay + paz * thBaz) * thInvL2, 0.0, 1.0);
      const u = 1.0 - thH;
      // C2 Smooth Bell Curve เน้นความอวบอิ่มของสะโพกล่างและต้นขาส่วนบน แล้วเรียวลงสู่หัวเข่าอย่างลื่นไหลไร้รอยพับ
      const bell = Math.pow(thH, 1.40) * Math.pow(u, 1.80) * 5.9;

      const tCx = thAx + thBax * thH + tc * 0.018 * bell;
      const tCy = thAy + thBay * thH;
      const tCz = thAz + thBaz * thH;

      const baseR = rKnee + (rThighBase - rKnee) * Math.pow(u, 0.78) * smoothstep01(thH / 0.22 + 0.38);
      const tdx = ax - tCx, tdy = y - tCy, tdz = z - tCz;
      // ด้านนอกและด้านหลังต้นขาอวบโค้งเต็มรูป ด้านในต้นขาโค้งสะอาดไม่กินพื้นที่ส่วนเป้า
      const tRx = tdx >= 0 ? (baseR + tc * 0.056 * bell) : (baseR * (0.86 + 0.08 * u));
      const tRz = tdz >= 0 ? (baseR + tc * 0.026 * bell) : (baseR + tc * 0.042 * bell);

      const tqx = tdx / tRx, tqy = tdy / tRz, tqz = tdz / tRz;
      const tk0 = Math.sqrt(tqx * tqx + tqy * tqy + tqz * tqz);
      const tr1x = tdx / (tRx * tRx), tr1y = tdy / (tRz * tRz), tr1z = tdz / (tRz * tRz);
      const dThigh = tk0 < 1e-6
        ? -Math.min(tRx, tRz)
        : ((tk0 * (tk0 - 1.0)) / Math.sqrt(tr1x * tr1x + tr1y * tr1y + tr1z * tr1z)) * 0.94;

      // น่องเรียวโค้งต่อเนื่องในสมการเดียว
      const calfT = clamp((knPos.y - y) / (calfSpanY * 0.76), 0.0, 1.0);
      const sCalf = Math.sin(calfT * Math.PI);
      const backCurve = z < knPos.z ? 0.0065 * sCalf * sCalf : 0.0;
      const dCalf = sdRoundCone(
        ax, y, z + backCurve,
        knPos.x, knPos.y, knPos.z,
        akPos.x, akPos.y, akPos.z,
        rKnee, rAnkle
      );

      let dLeg = smin(dThigh, dCalf, 0.006);

      let dFootAll;
      if (heelHeight <= 0.001) {
        const dHeel = sdRoundCone(ax, y, z, akPos.x, akPos.y, akPos.z, akPos.x, 0.024, -0.026, rAnkle, 0.026);
        const dFore = sdRoundCone(ax, y, z, akPos.x, akPos.y - 0.008, akPos.z + 0.004, akPos.x, 0.018, 0.108, 0.029, 0.022);
        dFootAll = smax(smin(dHeel, dFore, 0.014), -y, 0.005);
      } else {
        const dHeelCup = sdRoundCone(ax, y, z, akPos.x, akPos.y, akPos.z, akPos.x, 0.090, -0.025, rAnkle, 0.026);
        const dStiletto = sdRoundCone(ax, y, z, akPos.x, 0.092, -0.026, akPos.x, 0.006, -0.026, 0.021, 0.0145);
        const dArch = sdRoundCone(ax, y, z, akPos.x, akPos.y - 0.008, akPos.z + 0.004, akPos.x, 0.019, 0.068, 0.029, 0.025);
        const dToe = sdRoundCone(ax, y, z, akPos.x, 0.019, 0.068, akPos.x, 0.012, 0.118, 0.025, 0.0155);
        const dPump = smin(smin(dHeelCup, dStiletto, 0.010), smin(dArch, dToe, 0.008), 0.012);
        dFootAll = smax(dPump, -y, 0.004);
      }

      dLeg = smin(dLeg, dFootAll, 0.012);
      d = smin(d, dLeg, 0.046);
    }

    return d;
  };
}

// คำนวณ Vertex Normals จาก Analytical SDF Gradient (Central Difference บนสมการ SDF ต่อเนื่อง)
function computeAnalyticalSDFNormals(posArr, sdfFn) {
  const normals = new Float32Array(posArr.length);
  const eps = 0.0025;
  for (let i = 0; i < posArr.length; i += 3) {
    const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
    let gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
    const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
    const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
    if (Math.abs(x) < 1e-5) gx = 0;
    const len = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    normals[i] = gx / len;
    normals[i + 1] = gy / len;
    normals[i + 2] = gz / len;
  }
  return normals;
}

// แคช Geometry ของแต่ละตัวละครเพื่อให้สลับตัวละครได้ทันทีใน 0 ms หลังสร้างครั้งแรก
const cachedBodyData = {};

function getOrBuildSeamlessBodyData(def) {
  if (cachedBodyData[def.id]) return cachedBodyData[def.id];

  const rigNorm = createBodyRigHierarchy(0);
  const rigMask = createBodyRigHierarchy(1);

  const evalMask = makeBodySDFEvaluator(def.maskBody, rigMask.restPts, {
    yShift: TOTAL_HEIGHT_GROWTH,
    heelHeight: MORPH_GROWTH.heelLift
  });
  const evalNorm = makeBodySDFEvaluator(def.normalBody, rigNorm.restPts, {
    yShift: 0,
    heelHeight: 0
  });

  // ฟังก์ชันแปลงพิกัดแกน Y แบบต่อเนื่องระหว่างร่างหน้ากาก (สูง +10%) <-> ร่างปกติ (Bind Space)
  const hpY0 = rigNorm.restPts.hpPos.y, knY0 = rigNorm.restPts.knPos.y, akY0 = rigNorm.restPts.akPos.y;
  const hpY1 = rigMask.restPts.hpPos.y, knY1 = rigMask.restPts.knPos.y, akY1 = rigMask.restPts.akPos.y;

  function mapMaskYToNormY(y1) {
    if (y1 >= hpY1) return y1 - TOTAL_HEIGHT_GROWTH;
    if (y1 >= knY1) return knY0 + ((y1 - knY1) / (hpY1 - knY1)) * (hpY0 - knY0);
    if (y1 >= akY1) return akY0 + ((y1 - akY1) / (knY1 - akY1)) * (knY0 - akY0);
    if (y1 > 0) return (y1 / akY1) * akY0;
    return y1;
  }

  function mapNormYToMaskY(y0) {
    if (y0 >= hpY0) return y0 + TOTAL_HEIGHT_GROWTH;
    if (y0 >= knY0) return knY1 + ((y0 - knY0) / (hpY0 - knY0)) * (hpY1 - knY1);
    if (y0 >= akY0) return akY1 + ((y0 - akY0) / (knY0 - akY0)) * (knY1 - akY1);
    if (y0 > 0) return (y0 / akY0) * akY1;
    return y0;
  }

  // 1. สกัดพื้นผิวไร้รอยต่อด้วย Surface Nets บนกริดความละเอียดสูงสมมาตร
  const h = 0.012;
  const halfNx = 56;
  const nx = halfNx * 2;
  const yMin = -0.03, yMax = 1.83;
  const ny = Math.ceil((yMax - yMin) / h);
  const zMin = -0.29, zMax = 0.28;
  const nz = Math.ceil((zMax - zMin) / h);

  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const field = new Float32Array(sx * sy * sz).fill(1.0);
  const idx3 = (i, j, k) => (k * sy + j) * sx + i;

  for (let k = 0; k < sz; k++) {
    const z = zMin + k * h;
    for (let j = 0; j < sy; j++) {
      const y = yMin + j * h;
      const maxX = (y > 0.98 && y < 1.74) ? 0.66 : 0.32;
      const maxI = Math.min(nx, halfNx + Math.ceil(maxX / h));
      for (let i = halfNx; i <= maxI; i++) {
        const val = evalMask((i - halfNx) * h, y, z);
        field[idx3(i, j, k)] = val;
        field[idx3(nx - i, j, k)] = val;
      }
    }
  }

  const cellVert = new Int32Array(nx * ny * nz).fill(-1);
  const cellIdx = (i, j, k) => (k * ny + j) * nx + i;
  const verts = [];
  const cubeEdges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7]
  ];

  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const c = [
          field[idx3(i, j, k)],
          field[idx3(i + 1, j, k)],
          field[idx3(i, j + 1, k)],
          field[idx3(i + 1, j + 1, k)],
          field[idx3(i, j, k + 1)],
          field[idx3(i + 1, j, k + 1)],
          field[idx3(i, j + 1, k + 1)],
          field[idx3(i + 1, j + 1, k + 1)]
        ];
        let mask = 0;
        for (let b = 0; b < 8; b++) if (c[b] < 0) mask |= (1 << b);
        if (mask === 0 || mask === 255) continue;

        let sxSum = 0, sySum = 0, szSum = 0, cnt = 0;
        for (const [a, b] of cubeEdges) {
          if (((mask >> a) & 1) !== ((mask >> b) & 1)) {
            const t = c[a] / (c[a] - c[b]);
            sxSum += (a & 1) + ((b & 1) - (a & 1)) * t;
            sySum += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
            szSum += ((a >> 2) & 1) + (((b >> 2) & 1) - ((a >> 2) & 1)) * t;
            cnt++;
          }
        }
        cellVert[cellIdx(i, j, k)] = verts.length / 3;
        verts.push(
          (i + sxSum / cnt - halfNx) * h,
          yMin + (j + sySum / cnt) * h,
          zMin + (k + szSum / cnt) * h
        );
      }
    }
  }

  const indices = [];
  function addQuad(a, b, c, d, flip) {
    if (flip) indices.push(a, c, b, a, d, c);
    else indices.push(a, b, c, a, c, d);
  }

  for (let k = 1; k < nz; k++) {
    for (let j = 1; j < ny; j++) {
      for (let i = 1; i < nx; i++) {
        const s0 = field[idx3(i, j, k)];
        const sx1 = field[idx3(i + 1, j, k)];
        if ((s0 < 0) !== (sx1 < 0)) {
          addQuad(cellVert[cellIdx(i, j - 1, k - 1)], cellVert[cellIdx(i, j, k - 1)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i, j - 1, k)], s0 >= 0);
        }
        const sy1 = field[idx3(i, j + 1, k)];
        if ((s0 < 0) !== (sy1 < 0)) {
          addQuad(cellVert[cellIdx(i - 1, j, k - 1)], cellVert[cellIdx(i - 1, j, k)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i, j, k - 1)], s0 >= 0);
        }
        const sz1 = field[idx3(i, j, k + 1)];
        if ((s0 < 0) !== (sz1 < 0)) {
          addQuad(cellVert[cellIdx(i - 1, j - 1, k)], cellVert[cellIdx(i, j - 1, k)], cellVert[cellIdx(i, j, k)], cellVert[cellIdx(i - 1, j, k)], s0 >= 0);
        }
      }
    }
  }

  // 2. สร้างกราฟเพื่อนบ้าน CSR สำหรับ Taubin Smoothing, Iso-surface Projection และการเกลี่ย Skin Weights
  const nV = verts.length / 3;
  const deg = new Uint16Array(nV);
  for (let t = 0; t < indices.length; t += 3) {
    deg[indices[t]] += 2;
    deg[indices[t + 1]] += 2;
    deg[indices[t + 2]] += 2;
  }
  const adjOff = new Int32Array(nV + 1);
  for (let i = 0; i < nV; i++) adjOff[i + 1] = adjOff[i] + deg[i];
  const adj = new Int32Array(adjOff[nV]);
  const cur = new Int32Array(adjOff);
  function link(u, v) {
    adj[cur[u]++] = v;
    adj[cur[v]++] = u;
  }
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    link(a, b);
    link(b, c);
    link(c, a);
  }

  const posMaskWorld = new Float32Array(verts);
  const tmp = new Float32Array(posMaskWorld.length);
  function laplacianPass(arr, weight) {
    for (let i = 0; i < nV; i++) {
      const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
      let mx = 0, my = 0, mz = 0;
      for (let p = s; p < e; p++) {
        const nb = adj[p] * 3;
        mx += arr[nb];
        my += arr[nb + 1];
        mz += arr[nb + 2];
      }
      const i3 = i * 3;
      tmp[i3] = arr[i3] + weight * (mx * inv - arr[i3]);
      tmp[i3 + 1] = arr[i3 + 1] + weight * (my * inv - arr[i3 + 1]);
      tmp[i3 + 2] = arr[i3 + 2] + weight * (mz * inv - arr[i3 + 2]);
    }
    arr.set(tmp);
  }

  const nrmBuf = new Float32Array(nV * 3);
  function projectToIsoSurface(arr, sdfFn, iters, relax) {
    const eps = 0.0020;
    for (let step = 0; step < iters; step++) {
      for (let i = 0; i < nV; i++) {
        const i3 = i * 3;
        const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
        const d = sdfFn(x, y, z);
        let gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
        const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
        const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
        if (Math.abs(x) < 1e-5) gx = 0;
        const invG = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
        const nx0 = gx * invG, ny0 = gy * invG, nz0 = gz * invG;
        nrmBuf[i3] = nx0;
        nrmBuf[i3 + 1] = ny0;
        nrmBuf[i3 + 2] = nz0;
        const sd = clamp(0.92 * d, -0.022, 0.022);
        arr[i3] = x - sd * nx0;
        arr[i3 + 1] = y - sd * ny0;
        arr[i3 + 2] = z - sd * nz0;
      }
      if (relax > 0) {
        for (let i = 0; i < nV; i++) {
          const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
          let mx = 0, my = 0, mz = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            mx += arr[nb];
            my += arr[nb + 1];
            mz += arr[nb + 2];
          }
          const i3 = i * 3;
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const dx = mx * inv - x, dy = my * inv - y, dz = mz * inv - z;
          const nx0 = nrmBuf[i3], ny0 = nrmBuf[i3 + 1], nz0 = nrmBuf[i3 + 2];
          const dn = dx * nx0 + dy * ny0 + dz * nz0;
          tmp[i3] = x + relax * (dx - dn * nx0);
          tmp[i3 + 1] = y + relax * (dy - dn * ny0);
          tmp[i3 + 2] = z + relax * (dz - dn * nz0);
        }
        arr.set(tmp);
      }
    }
  }

  // Taubin Smoothing 8 รอบ (ลบคลื่นขั้นบันไดของ Surface Nets โดยไม่ทำให้หุ่นหดเล็กลง)
  for (let it = 0; it < 8; it++) {
    laplacianPass(posMaskWorld, 0.50);
    laplacianPass(posMaskWorld, -0.53);
  }
  // ตามด้วย SDF Iso-surface Projection ขยับจุดยอดกลับลงบนผิว sdf(p) = 0 จำนวน 2 รอบ
  projectToIsoSurface(posMaskWorld, evalMask, 1, 0.30);
  projectToIsoSurface(posMaskWorld, evalMask, 1, 0.0);

  // สร้างพิกัดอ้างอิงชุด (restPosAttr) และเมล็ดเริ่มต้นของร่างปกติ (posNorm) ด้วยการย่อแกน Y กลับสู่สัดส่วนร่างปกติ
  const restPosAttr = new Float32Array(nV * 3);
  const posNorm = new Float32Array(nV * 3);
  for (let i = 0; i < nV; i++) {
    const i3 = i * 3;
    const x = posMaskWorld[i3];
    const yNormSeed = mapMaskYToNormY(posMaskWorld[i3 + 1]);
    const z = posMaskWorld[i3 + 2];
    restPosAttr[i3] = x;
    restPosAttr[i3 + 1] = yNormSeed;
    restPosAttr[i3 + 2] = z;
    posNorm[i3] = x;
    posNorm[i3 + 1] = yNormSeed;
    posNorm[i3 + 2] = z;
  }

  // 3. Level-Set Homotopy Advection จากร่างหน้ากาก -> ร่างปกติ (รวมถึงส้นสูง -> รองเท้าส้นเตี้ย)
  const evalMaskWarpedToNorm = (x, y, z) => evalMask(x, mapNormYToMaskY(y), z);
  for (const alpha of [0.65, 0.30, 0.0]) {
    const blendFn = alpha === 0
      ? evalNorm
      : (x, y, z) => (1 - alpha) * evalNorm(x, y, z) + alpha * evalMaskWarpedToNorm(x, y, z);
    projectToIsoSurface(posNorm, blendFn, 2, 0.40);
  }

  // Taubin Smoothing 8 รอบบนร่างปกติ + SDF Iso-surface Projection 2 รอบลงบน evalNorm(p) = 0
  for (let it = 0; it < 8; it++) {
    laplacianPass(posNorm, 0.50);
    laplacianPass(posNorm, -0.53);
  }
  projectToIsoSurface(posNorm, evalNorm, 1, 0.28);
  projectToIsoSurface(posNorm, evalNorm, 2, 0.0);

  // ปรับพื้นรองเท้าแตะระนาบ y = 0.000 พอดีเป๊ะทั้งสองร่าง (ไม่ลอยและไม่จมพื้นเวที)
  let minYNorm = Infinity, minYMask = Infinity;
  for (let i = 1; i < posNorm.length; i += 3) {
    if (posNorm[i] < minYNorm) minYNorm = posNorm[i];
    if (posMaskWorld[i] < minYMask) minYMask = posMaskWorld[i];
  }
  for (let i = 1; i < posNorm.length; i += 3) {
    posNorm[i] -= minYNorm;
    posMaskWorld[i] -= minYMask;
  }

  // คำนวณ Analytical SDF Gradient Normals แทนการคำนวณจากเหลี่ยม Mesh ดิบ
  const normNormals = computeAnalyticalSDFNormals(posNorm, evalNorm);
  const maskNormals = computeAnalyticalSDFNormals(posMaskWorld, evalMask);

  // 4. คำนวณ Smooth Geodesic-Diffused Skin Weights สำหรับกระดูกทั้ง 19 ชิ้นบนสัดส่วนจริง
  const { shPos, elPos, wrPos, tipPos, hpPos, knPos, akPos } = rigMask.restPts;
  const ys1 = TOTAL_HEIGHT_GROWTH;
  // ลำดับกระดูก: 0:hips, 1:spine, 2:chest, 3:neck, 4:head,
  // 5..8: shoulderL,upperArmL,foreArmL,handL, 9..12: shoulderR,upperArmR,foreArmR,handR,
  // 13..15: thighL,calfL,footL, 16..18: thighR,calfR,footR
  const boneSegs = [
    { ax: 0, ay: 0.83 + ys1, az: 0, bx: 0, by: 0.96 + ys1, bz: 0, r: 0.14, side: 0 },
    { ax: 0, ay: 0.97 + ys1, az: 0, bx: 0, by: 1.14 + ys1, bz: 0, r: 0.14, side: 0 },
    { ax: 0, ay: 1.15 + ys1, az: 0, bx: 0, by: 1.38 + ys1, bz: 0, r: 0.16, side: 0 },
    { ax: 0, ay: 1.40 + ys1, az: -0.004, bx: 0, by: 1.56 + ys1, bz: -0.002, r: 0.065, side: 0 },
    { ax: 0, ay: 1.57 + ys1, az: 0, bx: 0, by: 1.66 + ys1, bz: 0, r: 0.065, side: 0 },

    { ax: -0.055, ay: 1.395 + ys1, az: -0.006, bx: -shPos.x, by: shPos.y, bz: shPos.z, r: 0.065, side: -1, arm: true },
    { ax: -shPos.x, ay: shPos.y, az: shPos.z, bx: -elPos.x, by: elPos.y, bz: elPos.z, r: 0.055, side: -1, arm: true },
    { ax: -elPos.x, ay: elPos.y, az: elPos.z, bx: -wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.045, side: -1, arm: true },
    { ax: -wrPos.x, ay: wrPos.y, az: wrPos.z, bx: -tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.045, side: -1, arm: true },

    { ax: 0.055, ay: 1.395 + ys1, az: -0.006, bx: shPos.x, by: shPos.y, bz: shPos.z, r: 0.065, side: 1, arm: true },
    { ax: shPos.x, ay: shPos.y, az: shPos.z, bx: elPos.x, by: elPos.y, bz: elPos.z, r: 0.055, side: 1, arm: true },
    { ax: elPos.x, ay: elPos.y, az: elPos.z, bx: wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.045, side: 1, arm: true },
    { ax: wrPos.x, ay: wrPos.y, az: wrPos.z, bx: tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.045, side: 1, arm: true },

    { ax: -hpPos.x, ay: hpPos.y, az: hpPos.z, bx: -knPos.x, by: knPos.y, bz: knPos.z, r: 0.092, side: -1 },
    { ax: -knPos.x, ay: knPos.y, az: knPos.z, bx: -akPos.x, by: akPos.y, bz: akPos.z, r: 0.064, side: -1 },
    { ax: -akPos.x, ay: akPos.y, az: akPos.z, bx: -akPos.x, by: 0.015, bz: 0.095, r: 0.060, side: -1 },

    { ax: hpPos.x, ay: hpPos.y, az: hpPos.z, bx: knPos.x, by: knPos.y, bz: knPos.z, r: 0.092, side: 1 },
    { ax: knPos.x, ay: knPos.y, az: knPos.z, bx: akPos.x, by: akPos.y, bz: akPos.z, r: 0.064, side: 1 },
    { ax: akPos.x, ay: akPos.y, az: akPos.z, bx: akPos.x, by: 0.015, bz: 0.095, r: 0.060, side: 1 }
  ];

  const B = boneSegs.length;
  let weights = new Float32Array(nV * B);
  let weightsNext = new Float32Array(nV * B);

  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
    const base = i * B;
    for (let b = 0; b < B; b++) {
      const seg = boneSegs[b];
      if (seg.side === -1 && px > 0.02) continue;
      if (seg.side === 1 && px < -0.02) continue;
      let gate = 1.0;
      if (seg.side === -1) gate *= smoothstep01((0.02 - px) / 0.045);
      if (seg.side === 1) gate *= smoothstep01((px + 0.02) / 0.045);
      if (seg.arm && py < 1.32 + ys1) gate *= smoothstep01((Math.abs(px) - 0.115) / 0.055);
      if (gate <= 0.0001) continue;

      const dist = distToSegment(px, py, pz, seg.ax, seg.ay, seg.az, seg.bx, seg.by, seg.bz);
      const u = dist / seg.r;
      weights[base + b] = gate * Math.exp(-u * u * 2.4);
    }
  }

  // เกลี่ยน้ำหนักกระดูกตามเส้นเชื่อมพื้นผิว (Geodesic Diffusion) 5 รอบ เพื่อให้ข้อพับไหล่/สะโพก/เข่ายืดหยุ่นนุ่มนวล
  for (let pass = 0; pass < 5; pass++) {
    for (let i = 0; i < nV; i++) {
      const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
      const base = i * B;
      for (let b = 0; b < B; b++) {
        let sum = 0;
        for (let p = s; p < e; p++) sum += weights[adj[p] * B + b];
        weightsNext[base + b] = 0.45 * weights[base + b] + 0.55 * (sum * inv);
      }
    }
    const swap = weights;
    weights = weightsNext;
    weightsNext = swap;
  }

  // คำนวณระยะเลื่อนของกระดูกแต่ละชิ้นระหว่างร่างปกติ (m=0) กับร่างหน้ากาก (m=1) เพื่อชดเชยใน Bind-Space Morph Target แบบแม่นยำ 100%
  const boneDelta = new Float32Array(B * 3);
  const tmpV0 = new THREE.Vector3();
  const tmpV1 = new THREE.Vector3();
  for (let b = 0; b < B; b++) {
    rigNorm.bones[b].getWorldPosition(tmpV0);
    rigMask.bones[b].getWorldPosition(tmpV1);
    boneDelta[b * 3] = tmpV1.x - tmpV0.x;
    boneDelta[b * 3 + 1] = tmpV1.y - tmpV0.y;
    boneDelta[b * 3 + 2] = tmpV1.z - tmpV0.z;
  }

  const skinIndices = new Uint16Array(nV * 4);
  const skinWeights = new Float32Array(nV * 4);
  const partMask = new Float32Array(nV * 2); // x = arm/neck exclusion, y = leg weight
  const posMaskBind = new Float32Array(nV * 3);

  for (let i = 0; i < nV; i++) {
    const base = i * B;
    let totalW = 0, armNeckW = 0, legW = 0;
    for (let b = 0; b < B; b++) {
      const w = weights[base + b];
      totalW += w;
      if (b >= 3 && b <= 12) armNeckW += w;
      if (b >= 13) legW += w;
    }
    partMask[i * 2] = totalW > 0 ? armNeckW / totalW : 0;
    partMask[i * 2 + 1] = totalW > 0 ? legW / totalW : 0;

    let i0 = 0, i1 = 0, i2 = 0, i3 = 0;
    let w0 = -1, w1 = -1, w2 = -1, w3 = -1;
    for (let b = 0; b < B; b++) {
      const w = weights[base + b];
      if (w > w0) {
        w3 = w2; i3 = i2; w2 = w1; i2 = i1; w1 = w0; i1 = i0; w0 = w; i0 = b;
      } else if (w > w1) {
        w3 = w2; i3 = i2; w2 = w1; i2 = i1; w1 = w; i1 = b;
      } else if (w > w2) {
        w3 = w2; i3 = i2; w2 = w; i2 = b;
      } else if (w > w3) {
        w3 = w; i3 = b;
      }
    }
    w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); w3 = Math.max(0, w3);
    const wSum = (w0 + w1 + w2 + w3) || 1;
    const nw0 = w0 / wSum, nw1 = w1 / wSum, nw2 = w2 / wSum, nw3 = w3 / wSum;

    const o = i * 4;
    skinIndices[o] = i0; skinIndices[o + 1] = i1; skinIndices[o + 2] = i2; skinIndices[o + 3] = i3;
    skinWeights[o] = nw0; skinWeights[o + 1] = nw1; skinWeights[o + 2] = nw2; skinWeights[o + 3] = nw3;

    // หักลบระยะยืดกระดูกออกจาก posMaskWorld เพื่อให้หลังผ่าน LBS ได้พิกัด posMaskWorld แม่นยำทุกระดับ Morph
    const i3c = i * 3;
    const dx = nw0 * boneDelta[i0 * 3] + nw1 * boneDelta[i1 * 3] + nw2 * boneDelta[i2 * 3] + nw3 * boneDelta[i3 * 3];
    const dy = nw0 * boneDelta[i0 * 3 + 1] + nw1 * boneDelta[i1 * 3 + 1] + nw2 * boneDelta[i2 * 3 + 1] + nw3 * boneDelta[i3 * 3 + 1];
    const dz = nw0 * boneDelta[i0 * 3 + 2] + nw1 * boneDelta[i1 * 3 + 2] + nw2 * boneDelta[i2 * 3 + 2] + nw3 * boneDelta[i3 * 3 + 2];
    posMaskBind[i3c] = posMaskWorld[i3c] - dx;
    posMaskBind[i3c + 1] = posMaskWorld[i3c + 1] - dy;
    posMaskBind[i3c + 2] = posMaskWorld[i3c + 2] - dz;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(posNorm, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normNormals, 3));
  geom.setAttribute('aRestPos', new THREE.BufferAttribute(restPosAttr, 3));
  geom.setAttribute('aPartMask', new THREE.BufferAttribute(partMask, 2));
  geom.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geom.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geom.morphAttributes.position = [new THREE.BufferAttribute(posMaskBind, 3)];
  geom.morphAttributes.normal = [new THREE.BufferAttribute(maskNormals, 3)];
  geom.setIndex(indices);
  geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 2.5);

  const built = {
    geom,
    normAnkleY: akY0,
    maskAnkleY: akY1
  };
  cachedBodyData[def.id] = built;
  return built;
}

// ======================================================
// 5. Procedural Rest-Space Shader (ชุดเสือดาว + ถุงน่องไร้รอยต่อ + รองเท้าทองส้นเตี้ย/ส้นสูง)
// ======================================================
function createSeamlessBodyMaterial(def) {
  const leopardMap = createTileableLeopardTexture(def.suitBaseHex);
  const uniforms = {
    uLeopardMap: { value: leopardMap },
    uMicroGrainMap: { value: skinMicroTex.roughnessMap },
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uShoeColor: { value: new THREE.Color(0xd4af37) },
    uSuitMorph: { value: 0.0 },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  // ผิวจริงไม่เงาพลาสติก: roughness 0.57, metalness 0, clearcoat 0 พร้อม Sheen โทนพีชอุ่นนุ่มบริเวณขอบผิว
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.57,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xffaa8c)
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLeopardMap = uniforms.uLeopardMap;
    shader.uniforms.uMicroGrainMap = uniforms.uMicroGrainMap;
    shader.uniforms.uSkinColor = uniforms.uSkinColor;
    shader.uniforms.uStockingColor = uniforms.uStockingColor;
    shader.uniforms.uShoeColor = uniforms.uShoeColor;
    shader.uniforms.uSuitMorph = uniforms.uSuitMorph;
    shader.uniforms.uKeyDirWorld = uniforms.uKeyDirWorld;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRestPos = aRestPos;
        vSuitPos = mix(position, aRestPos, uSuitMorph);
        vPartMask = aPartMask;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uLeopardMap;
        uniform sampler2D uMicroGrainMap;
        uniform vec3 uSkinColor;
        uniform vec3 uStockingColor;
        uniform vec3 uShoeColor;
        uniform float uSuitMorph;
        uniform vec3 uKeyDirWorld;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        float vSssSkinFactor;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        // ไมโครเกรนผิวหนังแบบ Procedural Tri-planar จากพิกัดตั้งต้น (ละเอียดแบบเนื้อผิวจริง ไร้รอยตะเข็บ UV)
        vec2 grainUV1 = vRestPos.xy * 13.5;
        vec2 grainUV2 = vRestPos.zy * 13.5;
        float microGrain = 0.5 * (texture2D(uMicroGrainMap, grainUV1).r + texture2D(uMicroGrainMap, grainUV2).r) - 0.92;

        // ขอบบนของชุด: เกาะอกเรียบร้อยในร่างปกติ -> คอวีลึกโอบรับทรงอกในร่างหน้ากาก
        float sweetNorm = exp(-pow((dF - 0.085) / 0.065, 2.0)) * 0.010
                        - exp(-pow(dF / 0.048, 2.0)) * 0.008;
        float yTopNorm = 1.294 + sweetNorm - 0.050 * pow(dF * 2.0, 2.0);

        float plunge = exp(-pow(dF / 0.044, 1.45)) * 0.155;
        float cupLift = exp(-pow((dF - 0.092) / 0.058, 2.0)) * 0.022;
        float sideBackT = smoothstep(0.105, 0.50, dF);
        float backDrop = pow(sideBackT, 1.15) * 0.170;
        float yTopMask = 1.282 + cupLift - plunge - backDrop;
        float yTop = mix(yTopNorm, yTopMask, uSuitMorph);

        // ขอบล่างของชุด:
        // ร่างปกติ (uSuitMorph=0) เป็น Leotard ปิดเรียบร้อยไม่เว้าสูง ขอบขาไต่ตามร่องขาหนีบคมกริบถึงข้างสะโพก (~0.882) และโอบลงปิดส่วนเป้าครบทั้งหน้า-กลาง-หลัง (~0.718)
        // ร่างหน้ากาก (uSuitMorph=1) เว้าขาสูง High-cut โชว์สะโพกนาฬิกาทรายและต้นขาทรงหัวใจคว่ำ แต่ยังคงชิ้นเป้าด้านล่างปิดสนิท
        float groinCreaseNorm = smoothstep(0.026, 0.156, abs(vSuitPos.x));
        float yBotNorm = 0.718 + 0.164 * groinCreaseNorm;
        float hipArchMask = exp(-pow((dF - 0.238) / 0.122, 2.0)) * 0.308;
        float yBotMask = 0.718 + hipArchMask;
        float yBot = mix(yBotNorm, yBotMask, uSuitMorph);

        // ซ่อนรอยต่อขอบบนของถุงน่องไว้กึ่งกลางใต้ชุดบอดี้สูทเสมอ 360 องศา (ไม่มีทางโผล่เป็นเส้นตัดที่เอวหรือหลัง!)
        float ySuitCenter = 0.5 * (yTop + yBot);
        float stockMask = smoothstep(ySuitCenter + 0.020, ySuitCenter - 0.020, vSuitPos.y) * armNeckExcl;
        vec3 skinWithGrain = uSkinColor * (1.0 + microGrain * 0.045);
        vec3 baseCol = mix(skinWithGrain, uStockingColor * (1.0 + microGrain * 0.03), stockMask);

        // เปิดให้ชิ้นเป้า (|x| < 0.068) เชื่อมทะลุระหว่างขาจากหน้าไปหลังเป็นชุดชิ้นเดียวสมบูรณ์ โดยตัดเฉพาะขาด้านล่างใต้ขอบชุด
        float outerLegMask = smoothstep(0.056, 0.088, abs(vRestPos.x)) * smoothstep(0.755, 0.722, vSuitPos.y);
        float deepThighExcl = smoothstep(0.718, 0.685, vSuitPos.y);
        float legOnlyExcl = 1.0 - clamp(outerLegMask + deepThighExcl, 0.0, 1.0) * smoothstep(0.45, 0.78, vPartMask.y);
        float torsoAllow = armNeckExcl * legOnlyExcl;

        float aaTop = max(fwidth(vSuitPos.y - yTop), 0.0022);
        float aaBot = max(fwidth(vSuitPos.y - yBot), 0.0022);
        float inTop = smoothstep(yTop + aaTop, yTop - aaTop, vSuitPos.y);
        float inBot = smoothstep(yBot - aaBot, yBot + aaBot, vSuitPos.y);
        float suitMask = inTop * inBot * torsoAllow;

        float leoAng = atan(vRestPos.x, vRestPos.z);
        vec2 leoUV = vec2(leoAng / 6.28318530718 + 0.5, (vRestPos.y - 0.76) * 1.58);
        vec3 leoCol = texture2D(uLeopardMap, leoUV).rgb;

        // ขอบเย็บกุ๊นผ้าคมชัดตามแนวขอบชุด (ไม่ตัดเส้นกลางเป้า)
        float isOuterEdge = smoothstep(0.032, 0.058, abs(vRestPos.x));
        float botEdgeDist = mix(1.0, abs(vSuitPos.y - yBot), isOuterEdge);
        float seamDist = min(abs(vSuitPos.y - yTop), botEdgeDist);
        float seamLine = (1.0 - smoothstep(0.0018, 0.0048, seamDist)) * suitMask;
        leoCol = mix(leoCol, vec3(0.06, 0.03, 0.015), seamLine * 0.76);
        baseCol = mix(baseCol, leoCol, suitMask);

        // รองเท้าคัทชูส้นเตี้ย -> ส้นสูงหัวแหลมสีทองเมทัลลิก
        float heelCupBoost = uSuitMorph * 0.018 * smoothstep(0.008, -0.020, vRestPos.z);
        float shoeCut = 0.039 + 0.022 * clamp(-vRestPos.z * 8.5, -0.42, 1.0)
                      + 0.014 * smoothstep(0.055, 0.095, vRestPos.z) + heelCupBoost;
        float shoeMask = smoothstep(shoeCut + 0.003, shoeCut - 0.003, vRestPos.y) * armNeckExcl;
        baseCol = mix(baseCol, uShoeColor, shoeMask);

        // เก็บสัดส่วนความเป็นผิวเนื้อจริงสำหรับคำนวณ Fake SSS ในขั้นตอนคำนวณแสง
        vSssSkinFactor = (1.0 - suitMask) * (1.0 - shoeMask) * mix(1.0, 0.42, stockMask);
        diffuseColor.rgb = baseCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float grainR = 0.5 * (texture2D(uMicroGrainMap, vRestPos.xy * 13.5).r + texture2D(uMicroGrainMap, vRestPos.zy * 13.5).r) - 0.92;
        float skinRough = clamp(0.57 + grainR * 0.35, 0.50, 0.63);
        roughnessFactor = mix(skinRough, 0.50, stockMask);
        roughnessFactor = mix(roughnessFactor, 0.48, suitMask);
        roughnessFactor = mix(roughnessFactor, 0.24, shoeMask);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.0, 0.68, shoeMask);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Fake Subsurface Scattering: Wrap Diffuse + โทนสีพีชอมแดงอุ่นตรง Shadow Terminator แทนเงาเทาหม่น
        vec3 bodyKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float bodyNdl = dot(normal, bodyKeyDir);
        float bodyWrap = clamp((bodyNdl + 0.44) / 1.44, 0.0, 1.0) - max(bodyNdl, 0.0);
        float bodyTerm = exp(-(bodyNdl + 0.06) * (bodyNdl + 0.06) * 10.5);
        vec3 bodyWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += bodyWarmTint * (0.34 * bodyWrap + 0.24 * bodyTerm) * vSssSkinFactor;`
      );
  };

  mat.customProgramCacheKey = () => 'seamless-bodysuit-sss-v7';
  return { mat, uniforms };
}

// ======================================================
// 6. สร้างนิ้วมือทั้ง 5 + เล็บทรงแอลมอนด์ + อายไลเนอร์คมดุดัน และประกอบตัวละคร 3D
// ======================================================
let _sharedAlmondNailGeo = null;
function getSharedAlmondNailGeometry() {
  if (_sharedAlmondNailGeo) return _sharedAlmondNailGeo;
  // แผ่นเล็บทรงแอลมอนด์โค้งแนบรับหลังปลายนิ้ว (ไม่ยื่นแหลมลอยแยกชิ้น)
  const uSegs = 16;
  const vSegs = 10;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    let widthProfile;
    if (u < 0.20) {
      const t = u / 0.20;
      widthProfile = 0.58 + 0.42 * Math.sqrt(Math.max(0, 2 * t - t * t));
    } else {
      const t = (u - 0.20) / 0.80;
      widthProfile = Math.max(0.10, 1.0 - Math.pow(t, 1.55) * 0.90);
    }
    const y = -u;
    // โค้งงุ้มรับปลายนิ้วอย่างเป็นธรรมชาติ (Natural Nail C-Curve & Distal Curve)
    const longitudinalCurve = -0.22 * u * u - 0.04 * u;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const z = v * widthProfile;
      const cArch = (Math.cos(v * 1.28) - 0.28) * 0.36 * widthProfile + longitudinalCurve;
      positions.push(cArch, y, z);
      uvs.push(iv / vSegs, u);
    }
  }
  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  _sharedAlmondNailGeo = geo;
  return geo;
}

// ปั้นฝ่ามือ 3 มิติที่มีความหนา อุ้งมือโค้งเว้าเล็กน้อย พร้อมเนินกล้ามเนื้อโคนนิ้วโป้ง (Thenar) และสันมือ (Hypothenar)
function createSculptedPalmGeometry(side) {
  const rings = 16;
  const segs = 20;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings; // 0 = ข้อมือบน, 1 = แนวข้อนิ้วสันหมัด (MCP Arch)
    const wristBlend = smoothstep01(u / 0.30);
    const tipCap = u > 0.86 ? Math.sqrt(Math.max(0.04, 1 - Math.pow((u - 0.86) / 0.14, 2))) : 1.0;

    // ความกว้างฝ่ามือผายออกจากข้อมือสู่สันหมัด และมีความหนานุ่มสมจริง
    const halfWidthZ = THREE.MathUtils.lerp(0.0165, 0.0218, Math.pow(u, 0.65)) * (0.35 + 0.65 * tipCap);
    const halfThickX = THREE.MathUtils.lerp(0.0128, 0.0098, u) * (0.32 + 0.68 * tipCap);
    const palmCupShiftX = -side * 0.0024 * u * u;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const palmar = Math.max(0, -side * ca);
      const radial = Math.max(0, sa);
      const ulnar = Math.max(0, -sa);
      const midBelly = Math.sin(clamp(u, 0, 1) * Math.PI);

      // เนินโคนนิ้วโป้ง (Thenar) + เนินสันมือด้านก้อย (Hypothenar) + ร่องอุ้งมือเว้ากลางเล็กน้อย
      const thenarPad = radial * palmar * midBelly * 0.0052;
      const hypothenarPad = ulnar * palmar * midBelly * 0.0030;
      const centerHollow = (1.0 - Math.min(1.0, sa * sa * 2.4)) * palmar * wristBlend * 0.0020;
      const metacarpalArch = -side * (sa * sa) * wristBlend * 0.0028;

      const x = palmCupShiftX
        + ca * halfThickX
        - side * (thenarPad + hypothenarPad - centerHollow)
        + metacarpalArch;
      const z = sa * halfWidthZ + radial * midBelly * 0.0024 - ulnar * u * 0.0012;

      // แนวสันหมัดโค้งตามกายวิภาค (ข้อนิ้วกลางยาวสุด ข้อนิ้วก้อยสั้นลง)
      const knuckleCurveY = -0.0035 * (1.0 - Math.pow(sa - 0.18, 2)) * wristBlend;
      const y = THREE.MathUtils.lerp(0.007, -0.0375, u) + knuckleCurveY;

      positions.push(x, y, z);
      uvs.push(is / segs, u);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// สร้างนิ้วมือแบ่ง 3 ข้อนิ้วจริง (Proximal -> PIP -> Middle -> DIP -> Distal) โค้งงอผ่อนคลายพร้อมท้องนิ้วอิ่มมน
function createArticulatedFingerGeometry(len, rBase, rTip, mcpBend, pipBend, dipBend, side) {
  const rings = 22;
  const segs = 14;
  const positions = [];
  const uvs = [];
  const indices = [];

  // คำนวณเส้นแกนกลางนิ้วแบบแบ่งข้อนิ้ว 3 ท่อนอย่างต่อเนื่อง (u: -0.14 โคนฝังฝ่ามือ .. 1.0 ปลายนิ้ว)
  const sampleSamples = 64;
  const axisX = new Float32Array(sampleSamples + 1);
  const axisY = new Float32Array(sampleSamples + 1);
  const axisAng = new Float32Array(sampleSamples + 1);
  let curX = 0, curY = 0;
  const ds = len / sampleSamples;
  for (let k = 0; k <= sampleSamples; k++) {
    const u = k / sampleSamples;
    // มุมงอสะสมจากโคนนิ้ว (MCP) -> ข้อกลาง (PIP ที่ u≈0.46) -> ข้อปลาย (DIP ที่ u≈0.76)
    const wPip = smoothstep01((u - 0.34) / 0.22);
    const wDip = smoothstep01((u - 0.66) / 0.20);
    const theta = mcpBend + pipBend * wPip + dipBend * wDip;
    axisX[k] = curX;
    axisY[k] = curY;
    axisAng[k] = theta;
    curX += -side * Math.sin(theta) * ds;
    curY += -Math.cos(theta) * ds;
  }

  function evalAxis(u) {
    if (u <= 0) {
      const ang0 = axisAng[0];
      return {
        cx: -side * Math.sin(ang0) * (u * len),
        cy: -Math.cos(ang0) * (u * len),
        ang: ang0
      };
    }
    const fk = clamp(u, 0, 1) * sampleSamples;
    const k0 = Math.min(sampleSamples - 1, fk | 0);
    const ft = fk - k0;
    return {
      cx: THREE.MathUtils.lerp(axisX[k0], axisX[k0 + 1], ft),
      cy: THREE.MathUtils.lerp(axisY[k0], axisY[k0 + 1], ft),
      ang: THREE.MathUtils.lerp(axisAng[k0], axisAng[k0 + 1], ft)
    };
  }

  for (let ir = 0; ir <= rings; ir++) {
    const s = ir / rings;
    let u, capScale = 1.0;
    if (s < 0.12) {
      const kt = s / 0.12;
      u = -0.14 * (1 - kt);
      capScale = Math.sqrt(Math.max(0.03, 2 * kt - kt * kt));
    } else if (s > 0.88) {
      const kt = (s - 0.88) / 0.12;
      u = 0.88 + 0.12 * kt;
      capScale = Math.sqrt(Math.max(0.015, 1 - kt * kt));
    } else {
      u = ((s - 0.12) / 0.76) * 0.88;
    }

    const uc = clamp(u, 0, 1);
    const { cx, cy, ang } = evalAxis(u);
    const nxAxis = Math.cos(ang);
    const nyAxis = -side * Math.sin(ang);

    // เพิ่มความนูนเบาๆ ตรงข้อนิ้วกลาง (PIP) และความอิ่มของท้องปลายนิ้ว (Fingertip Pulp)
    const pipKnuckle = 1.0 + 0.045 * Math.exp(-Math.pow((uc - 0.46) / 0.09, 2));
    const baseRad = THREE.MathUtils.lerp(rBase, rTip, Math.pow(uc, 0.80)) * pipKnuckle * capScale;
    const nailBedFlat = smoothstep01((uc - 0.72) / 0.14);

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const isDorsal = side * ca > 0;
      const isPalmar = -side * ca > 0;

      // หลังปลายนิ้วเรียบรับฐานเล็บ ส่วนด้านท้องปลายนิ้วอิ่มมนเป็นธรรมชาติ
      let rxLocal = baseRad * 0.96;
      if (isDorsal) rxLocal *= (1.0 - 0.16 * nailBedFlat);
      if (isPalmar) rxLocal *= (1.0 + 0.08 * Math.exp(-Math.pow((uc - 0.86) / 0.12, 2)));
      const rzLocal = baseRad * 1.04;

      positions.push(cx + ca * rxLocal * nxAxis, cy + ca * rxLocal * nyAxis, sa * rzLocal);
      uvs.push(is / segs, s);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // คืนพิกัดและมุมสัมผัสของฐานเล็บที่ข้อปลายนิ้ว (u = 0.77) เพื่อให้เล็บแนบสนิทไปกับปลายนิ้ว
  const nailAnchor = evalAxis(0.77);
  return { geo, nailAnchor };
}

function buildHandFingersAndNails(side, fingerSkinMat, nailMat) {
  const handGroup = new THREE.Group();
  const nailGeo = getSharedAlmondNailGeometry();
  const nails = [];

  // 1. ฝ่ามือโค้งมีมิติความหนาและเนินกล้ามเนื้อนิ้วโป้งสมจริง
  const palmMesh = new THREE.Mesh(createSculptedPalmGeometry(side), fingerSkinMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  handGroup.add(palmMesh);

  // 2. นิ้วทั้ง 4 ความยาวลดหลั่นจริง (กลางยาวสุด ก้อยสั้นสุด) โค้งงอไล่ระดับผ่อนคลาย + นิ้วโป้งแยกเอียงเข้าด้านในตามกายวิภาค
  const specs = [
    // นิ้วชี้ (Index)
    { x: -side * 0.0020, y: -0.0365, z: 0.0156, len: 0.0410, rB: 0.0056, rT: 0.0039, mcp: 0.10, pip: 0.24, dip: 0.16, rotX: -0.055, rotY: 0.0, rotZ: 0.0 },
    // นิ้วกลาง (Middle — ยาวที่สุด)
    { x: -side * 0.0012, y: -0.0388, z: 0.0052, len: 0.0465, rB: 0.0059, rT: 0.0041, mcp: 0.12, pip: 0.28, dip: 0.18, rotX: -0.008, rotY: 0.0, rotZ: 0.0 },
    // นิ้วนาง (Ring)
    { x: -side * 0.0018, y: -0.0374, z: -0.0054, len: 0.0430, rB: 0.0055, rT: 0.0039, mcp: 0.15, pip: 0.33, dip: 0.21, rotX: 0.042, rotY: 0.0, rotZ: 0.0 },
    // นิ้วก้อย (Pinky — สั้นที่สุดและงอผ่อนคลายมากที่สุด)
    { x: -side * 0.0032, y: -0.0342, z: -0.0150, len: 0.0335, rB: 0.0047, rT: 0.0034, mcp: 0.18, pip: 0.40, dip: 0.25, rotX: 0.096, rotY: 0.0, rotZ: 0.0 },
    // นิ้วโป้ง (Thumb — แยกจากโคนเนิน Thenar เอียงหันท้องนิ้วเข้าด้านในฝ่ามือตามหลักกายวิภาค)
    { x: -side * 0.0068, y: -0.0155, z: 0.0182, len: 0.0335, rB: 0.0067, rT: 0.0046, mcp: 0.14, pip: 0.24, dip: 0.12, rotX: -0.42, rotY: side * 0.54, rotZ: -side * 0.32 }
  ];

  for (const sp of specs) {
    const fHolder = new THREE.Group();
    fHolder.position.set(sp.x, sp.y, sp.z);
    fHolder.rotation.set(sp.rotX, sp.rotY, sp.rotZ);

    const { geo: fGeo, nailAnchor } = createArticulatedFingerGeometry(
      sp.len, sp.rB, sp.rT, sp.mcp, sp.pip, sp.dip, side
    );
    const fMesh = new THREE.Mesh(fGeo, fingerSkinMat);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fHolder.add(fMesh);

    // วางโคนเล็บแนบสนิทไปกับระนาบข้อปลายนิ้ว (Distal Phalanx) ไม่ยื่นแหลมแยกชิ้น
    const dorsalR = THREE.MathUtils.lerp(sp.rB, sp.rT, Math.pow(0.77, 0.80)) * 0.80;
    const nxDorsal = Math.cos(nailAnchor.ang);
    const nyDorsal = -side * Math.sin(nailAnchor.ang);

    const nailPivot = new THREE.Group();
    nailPivot.position.set(
      nailAnchor.cx + side * dorsalR * nxDorsal,
      nailAnchor.cy + side * dorsalR * nyDorsal,
      0
    );
    nailPivot.rotation.z = -side * nailAnchor.ang;
    if (side < 0) {
      nailPivot.scale.x = -1;
    }

    const nailMesh = new THREE.Mesh(nailGeo, nailMat);
    nailMesh.castShadow = true;
    nailPivot.add(nailMesh);
    fHolder.add(nailPivot);

    nails.push({
      mesh: nailMesh,
      rT: sp.rT,
      shortLen: sp.len * 0.22, // เล็บสั้นธรรมชาติแนบพอดีปลายนิ้วในร่างปกติ
      longLen: sp.len * 0.34   // เล็บดำทรงแอลมอนด์โค้งรับปลายนิ้วอย่างสมจริงในร่างหน้ากาก
    });

    handGroup.add(fHolder);
  }

  return { handGroup, nails };
}

function createWingedEyelinerGroup(side, linerMat) {
  const group = new THREE.Group();

  // เส้นอายไลเนอร์ขอบตาบนโค้งแนบผิวเปลือกตาและโอบรับแนวขมับ 3 มิติ ตวัดหางตาเชิดคมแบบ Cat-Eye ดุดัน
  const upperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.0185, -0.0022, 0.0122),
    new THREE.Vector3(-side * 0.0095, 0.0070, 0.0108),
    new THREE.Vector3(0.0, 0.0098, 0.0106),
    new THREE.Vector3(side * 0.0125, 0.0078, 0.0092),
    new THREE.Vector3(side * 0.0215, 0.0040, 0.0032),
    new THREE.Vector3(side * 0.0288, 0.0112, -0.0062)
  ]);
  const upperGeo = new THREE.TubeGeometry(upperCurve, 28, 0.0021, 7, false);
  // บีบปลายหัวตาและปลายหางตาให้เรียวแหลมคมกริบเหมือนกรีดพู่กันอายไลเนอร์จริง
  const uPos = upperGeo.attributes.position;
  const ptOnCurve = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const ringStride = 8;
  for (let i = 0; i <= 28; i++) {
    const t = i / 28;
    upperCurve.getPointAt(t, ptOnCurve);
    // หัวตาบาง -> กลางถึงหางตาหนาคม -> ปลายปีกตวัดแหลมกริบ
    let thick;
    if (t < 0.20) thick = 0.30 + 0.70 * (t / 0.20);
    else if (t < 0.78) thick = 1.0 + 0.38 * ((t - 0.20) / 0.58);
    else thick = Math.max(0.05, 1.38 * (1 - (t - 0.78) / 0.22));
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      vTmp.fromBufferAttribute(uPos, idx).sub(ptOnCurve).multiplyScalar(thick).add(ptOnCurve);
      uPos.setXYZ(idx, vTmp.x, vTmp.y, vTmp.z);
    }
  }
  upperGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upperGeo, linerMat);
  group.add(upperMesh);

  // เส้นอินไลเนอร์ขอบตาล่างช่วงหางตาเชื่อมเข้ากับปลายวิงเพิ่มความคมดุดัน
  const lowerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.0085, -0.0078, 0.0092),
    new THREE.Vector3(side * 0.0175, -0.0042, 0.0060),
    new THREE.Vector3(side * 0.0245, 0.0060, -0.0012)
  ]);
  const lowerGeo = new THREE.TubeGeometry(lowerCurve, 12, 0.0011, 6, false);
  const lowerMesh = new THREE.Mesh(lowerGeo, linerMat);
  group.add(lowerMesh);

  group.visible = false;
  return group;
}

const hitTargets = [];
let mannequin = null;

function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hitTargets.push(mesh);
  return mesh;
}

function buildCharacter(charId) {
  if (mannequin && mannequin.root) {
    scene.remove(mannequin.root);
  }
  hitTargets.length = 0;

  const def = CHARACTERS[charId];
  const root = new THREE.Group();
  scene.add(root);

  const skinColorNormal = new THREE.Color(def.skinHex);
  const maskColorGreen = new THREE.Color(0x5ed62c);
  const irisColorNormal = new THREE.Color(0x35221c);
  const irisColorMask = new THREE.Color(0x1ce848);
  const irisEmissiveNormal = new THREE.Color(0x000000);
  const irisEmissiveMask = new THREE.Color(0x0b3f16);
  // ก่อนสวมหน้ากาก: หน้าสดไม่แต่งหน้า ริมฝีปากสีเนื้อธรรมชาติแมตต์ / หลังสวม: ปากแดงสดเงาวาว
  const lipColorNormal = new THREE.Color(0xe1a598);
  const lipColorMask = new THREE.Color(0xdc1428);
  const nailColorNormal = new THREE.Color(0xf2cbbd);
  const nailColorMask = new THREE.Color(0x0a0a0e);

  // 1. สร้างกระดูก Skeleton + โมเดลร่างกายเนื้อเดียวกันไร้รอยต่อทั้งตัว
  const rig = createBodyRigHierarchy(0);
  root.add(rig.joints.hips);

  const { geom: bodyGeo, normAnkleY, maskAnkleY } = getOrBuildSeamlessBodyData(def);
  const { mat: bodyMat, uniforms: bodyUniforms } = createSeamlessBodyMaterial(def);

  const bodySkinnedMesh = new THREE.SkinnedMesh(bodyGeo, bodyMat);
  bodySkinnedMesh.frustumCulled = false;
  const skeleton = new THREE.Skeleton(rig.bones);
  bodySkinnedMesh.bind(skeleton);
  bodySkinnedMesh.morphTargetInfluences[0] = 0;
  tagHitZone(bodySkinnedMesh, 'touch_body');
  root.add(bodySkinnedMesh);

  // 1B. นิ้วมือทั้ง 5 ซ้าย-ขวา พร้อมวัสดุผิว PBR + Micro-grain + Fake SSS
  const fingerSssUniform = { value: 1.0 };
  const fingerSkinMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.57,
    roughnessMap: skinMicroTex.roughnessMap,
    bumpMap: skinMicroTex.bumpMap,
    bumpScale: 0.0008,
    metalness: 0.0,
    clearcoat: 0.0,
    sheen: 0.42,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xffaa8c)
  });
  enhanceSkinMaterialWithSSS(fingerSkinMat, fingerSssUniform, 'finger-skin-sss-v1');

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: nailColorNormal.clone(),
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.18,
    side: THREE.DoubleSide
  });

  const leftHandDetail = buildHandFingersAndNails(-1, fingerSkinMat, nailMat);
  const rightHandDetail = buildHandFingersAndNails(1, fingerSkinMat, nailMat);
  rig.joints.armL.hand.add(leftHandDetail.handGroup);
  rig.joints.armR.hand.add(rightHandDetail.handGroup);
  const allNails = [...leftHandDetail.nails, ...rightHandDetail.nails];

  // 2. ศีรษะและใบหน้า: ผิวเนียนสมจริงในร่างปกติ -> หน้ากากยางสีเขียวเงาไร้รอยต่อในร่างหน้ากาก
  const faceSssUniform = { value: 1.0 };
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.57,
    roughnessMap: skinMicroTex.roughnessMap,
    bumpMap: skinMicroTex.bumpMap,
    bumpScale: 0.0008,
    metalness: 0.0,
    clearcoat: 0.0,
    clearcoatRoughness: 0.12,
    sheen: 0.42,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xffaa8c)
  });
  enhanceSkinMaterialWithSSS(faceMat, faceSssUniform, 'face-skin-sss-v1');

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColorNormal.clone(),
    roughness: 0.56,
    clearcoat: 0.02
  });

  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairHex, roughness: 0.52 });
  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: def.glassesHex,
    roughness: 0.25,
    metalness: 0.2,
    transparent: true,
    opacity: 1
  });
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdff6ff,
    roughness: 0.05,
    transparent: true,
    opacity: 0.22
  });

  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, 0.018, 0.0);
  rig.joints.head.add(headAnchor);

  const headGeo = new THREE.SphereGeometry(0.128, 44, 40);
  const hPos = headGeo.attributes.position;
  const tmpHeadV = new THREE.Vector3();
  for (let i = 0; i < hPos.count; i++) {
    const nx = hPos.getX(i) / 0.128;
    const ny = hPos.getY(i) / 0.128;
    const nz = hPos.getZ(i) / 0.128;
    sculptHeadSurfacePoint(nx, ny, nz, 0.128, tmpHeadV);
    hPos.setXYZ(i, tmpHeadV.x, tmpHeadV.y, tmpHeadV.z);
  }
  headGeo.computeVertexNormals();

  const headMesh = tagHitZone(new THREE.Mesh(headGeo, faceMat), 'touch_head');
  headAnchor.add(headMesh);

  // หูและจมูกใช้ faceMat เพื่อให้หลอมเป็นหน้ากากยางสีเขียวชิ้นเดียวกันทั้งศีรษะ
  const earGeo = new THREE.SphereGeometry(0.021, 12, 12);
  const earL = new THREE.Mesh(earGeo, faceMat);
  earL.scale.set(0.45, 1.25, 0.8);
  earL.position.set(-0.117, -0.008, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.117;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 14, 14), faceMat);
  nose.scale.set(0.84, 1.28, 1.12);
  nose.position.set(0, -0.014, 0.124);
  headAnchor.add(earL, earR, nose);

  // แว่นตา
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.014, 0.135);
  const frameGeo = new THREE.TorusGeometry(0.028, 0.0040, 12, 24);
  const lensGeo = new THREE.CircleGeometry(0.027, 20);
  const frameL = new THREE.Mesh(frameGeo, glassFrameMat);
  frameL.position.x = -0.040;
  const lensL = new THREE.Mesh(lensGeo, glassLensMat);
  lensL.position.x = -0.040;
  const frameR = new THREE.Mesh(frameGeo, glassFrameMat);
  frameR.position.x = 0.040;
  const lensR = new THREE.Mesh(lensGeo, glassLensMat);
  lensR.position.x = 0.040;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.023, 0.005, 0.006), glassFrameMat);
  const templeL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.115), glassFrameMat);
  templeL.position.set(-0.069, 0.004, -0.058);
  const templeR = templeL.clone();
  templeR.position.x = 0.069;
  glassesGroup.add(frameL, lensL, frameR, lensR, bridge, templeL, templeR);
  glassesGroup.visible = def.hasGlasses;
  headAnchor.add(glassesGroup);

  // พื้นผมคลุมศีรษะ + ส่วนปอยปล่อยและมวยเกล้าสูง
  const hairBase = new THREE.Group();
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.137, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hairMat
  );
  hairCap.position.set(0, 0.014, -0.010);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.138, 24, 20), hairMat);
  hairBack.scale.set(1.02, 1.05, 0.72);
  hairBack.position.set(0, 0.0, -0.062);

  const bangs = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 0.138, 8, 12), hairMat);
  bangs.rotation.z = Math.PI / 2;
  bangs.position.set(0, 0.088, 0.100);

  hairBase.add(hairCap, hairBack, bangs);
  headAnchor.add(hairBase);

  const hairDown = new THREE.Group();
  const hairLen = def.hairStyleNormal === 'long' ? 0.42 : 0.27;
  const hairStrands = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.148, hairLen, 22), hairMat);
  hairStrands.scale.set(1.02, 1, 0.48);
  hairStrands.position.set(0, -0.04 - hairLen * 0.35, -0.088);

  const lockLen = def.hairStyleNormal === 'long' ? 0.29 : 0.175;
  const sideLockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, lockLen, 8, 12), hairMat);
  sideLockL.position.set(-0.120, -0.02 - lockLen * 0.24, 0.016);
  const sideLockR = sideLockL.clone();
  sideLockR.position.x = 0.120;

  hairDown.add(hairStrands, sideLockL, sideLockR);
  headAnchor.add(hairDown);

  const hairUp = new THREE.Group();
  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.090, 22, 20), hairMat);
  hairBun.scale.set(1.05, 0.92, 1.0);
  hairBun.position.set(0, 0.182, -0.025);
  const wispL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, 0.155, 6, 8), hairMat);
  wispL.position.set(-0.108, -0.04, 0.062);
  wispL.rotation.z = 0.15;
  const wispR = wispL.clone();
  wispR.position.x = 0.108;
  wispR.rotation.z = -0.15;
  hairUp.add(hairBun, wispL, wispR);
  hairUp.scale.setScalar(0.001);
  headAnchor.add(hairUp);

  // ดวงตา + อายไลเนอร์วิงคมดุดัน + คิ้ว + ริมฝีปาก
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
  const irisMat = new THREE.MeshStandardMaterial({
    color: irisColorNormal.clone(),
    emissive: irisEmissiveNormal.clone(),
    roughness: 0.12
  });
  const pupilCoreMat = new THREE.MeshBasicMaterial({ color: 0x0b120d });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const linerMat = new THREE.MeshBasicMaterial({ color: 0x060709 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261b17, roughness: 0.65 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.040, 0.014, 0.116);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0185, 16, 16), eyeWhiteMat);
    white.scale.set(1.18, 0.90, 0.50);

    const pupil = new THREE.Group();
    pupil.position.z = 0.0082;
    const irisDisc = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 14, 14), irisMat);
    irisDisc.scale.set(1.1, 1.1, 0.42);
    const darkCore = new THREE.Mesh(new THREE.SphereGeometry(0.0056, 12, 12), pupilCoreMat);
    darkCore.position.z = 0.0032;
    darkCore.scale.set(1.0, 1.0, 0.45);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 8), hiMat);
    hi.position.set(0.0038, 0.0038, 0.0055);
    pupil.add(irisDisc, darkCore, hi);

    const lidGeo = new THREE.SphereGeometry(0.0196, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const lid = new THREE.Mesh(lidGeo, faceMat);
    lid.scale.set(1.20, 0.94, 0.54);
    lid.rotation.x = -0.55;

    const eyeliner = createWingedEyelinerGroup(side, linerMat);

    eyeGroup.add(white, pupil, lid, eyeliner);
    return { eyeGroup, pupil, lid, eyeliner };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headAnchor.add(leftEye.eyeGroup, rightEye.eyeGroup);

  const browL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0040, 0.034, 6, 8), browMat);
  browL.rotation.z = Math.PI / 2;
  browL.position.set(-0.040, 0.045, 0.118);
  const browR = browL.clone();
  browR.position.x = 0.040;
  headAnchor.add(browL, browR);

  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.052, 0.118);
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0062, 0.025, 6, 10), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.y = 0.0028;
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.023, 6, 10), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.y = -0.0038;
  mouthGroup.add(upperLip, lowerLip);
  headAnchor.add(mouthGroup);

  // 3. จุดยึดหน้ากากในมือขวา จุดจับดึงสองมือซ้าย-ขวา และเปลือกหน้ากากหุ้มศีรษะชิ้นเดียว (ไม่มีก้อนยางแยกชิ้นด้านหลังผมอีกต่อไป)
  const handMaskSocket = new THREE.Group();
  handMaskSocket.position.set(-0.030, -0.068, 0.032);
  handMaskSocket.rotation.set(0.35, -1.15, 1.45);
  rig.joints.armR.hand.add(handMaskSocket);

  const leftGrabSocket = new THREE.Group();
  leftGrabSocket.position.set(0.010, -0.058, 0.006);
  rig.joints.armL.hand.add(leftGrabSocket);

  const rightGrabSocket = new THREE.Group();
  rightGrabSocket.position.set(-0.010, -0.058, 0.006);
  rig.joints.armR.hand.add(rightGrabSocket);

  const faceMaskSocket = new THREE.Group();
  faceMaskSocket.position.set(0, 0.004, 0.132);
  headAnchor.add(faceMaskSocket);

  const chestHoldSocket = new THREE.Group();
  chestHoldSocket.position.set(0, 0.015, 0.30);
  headAnchor.add(chestHoldSocket);

  const { group: woodenMaskGroup, glowEyeMat } = buildAntiqueWoodenMask();
  root.add(woodenMaskGroup);

  const cranialShell = buildCranialMaskShell();
  headAnchor.add(cranialShell.shellMesh);

  // 4. เอฟเฟกต์พายุแสงสีเขียวและละอองเวทมนตร์ตอนแปลงร่าง
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 1.05;
  root.add(swirlGroup);

  const swirlRings = [];
  for (let i = 0; i < 4; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.36 + i * 0.06, 0.011, 12, 56),
      new THREE.MeshBasicMaterial({ color: 0x6bff3b, transparent: true, opacity: 0 })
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
  const pMat = new THREE.PointsMaterial({ color: 0x99ff55, size: 0.045, transparent: true, opacity: 0 });
  const particles = new THREE.Points(pGeo, pMat);
  swirlGroup.add(particles);

  mannequin = {
    def,
    root,
    rig,
    normAnkleY,
    maskAnkleY,
    bodySkinnedMesh,
    bodyUniforms,
    leftHandGroup: leftHandDetail.handGroup,
    rightHandGroup: rightHandDetail.handGroup,
    allNails,
    nailMat,
    headAnchor,
    hairBase,
    hairDown,
    hairUp,
    glassesGroup,
    glassFrameMat,
    glassLensMat,
    leftEye,
    rightEye,
    browL,
    browR,
    mouthGroup,
    handMaskSocket,
    leftGrabSocket,
    rightGrabSocket,
    faceMaskSocket,
    chestHoldSocket,
    woodenMaskGroup,
    glowEyeMat,
    cranialShell,
    faceMat,
    faceSssUniform,
    irisMat,
    lipMat,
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
      lipColorMask,
      nailColorNormal,
      nailColorMask
    }
  };
}

// ======================================================
// 7. ระบบ UI, อารมณ์ 1–100 และคลังคำพูด
// ======================================================
const ui = {
  charSwitcher: document.getElementById('char-switcher'),
  formBadge: document.getElementById('form-badge'),
  moodText: document.getElementById('mood-text'),
  moodFill: document.getElementById('mood-bar-fill'),
  speakerName: document.getElementById('speaker-name'),
  moodDelta: document.getElementById('mood-delta'),
  speechText: document.getElementById('speech-text'),
  btnMask: document.getElementById('btn-mask'),
  actionBtns: document.querySelectorAll('.btn-action'),
  charBtns: document.querySelectorAll('.char-btn')
};

// แสดงแถบสลับตัวละครเฉพาะเมื่อมีมากกว่า 1 ตัวละครใน CHARACTERS
if (ui.charSwitcher) {
  ui.charSwitcher.style.display = Object.keys(CHARACTERS).length > 1 ? 'flex' : 'none';
}

function setCustomSpeech(speaker, text) {
  ui.speakerName.textContent = speaker;
  ui.speechText.textContent = text;
  ui.moodDelta.textContent = '';
}

function updateHUD(delta = 0, customBadge = null) {
  const isMask = state.form === 'mask';
  const charLabel = CHARACTERS[state.activeChar].label;

  if (customBadge) {
    ui.formBadge.textContent = customBadge;
    ui.formBadge.className = 'badge badge-transform';
  } else {
    ui.formBadge.textContent = isMask ? `${charLabel} (ร่างหน้ากาก)` : `${charLabel} (ร่างปกติ)`;
    ui.formBadge.className = isMask ? 'badge badge-mask' : 'badge badge-normal';
  }

  ui.btnMask.textContent = isMask ? '✨ ถอดหน้ากาก' : '🎭 สวมหน้ากาก';
  ui.btnMask.classList.toggle('active', isMask);
  ui.btnMask.disabled = state.isTransforming;
  ui.actionBtns.forEach((b) => (b.disabled = state.isTransforming));

  ui.moodText.textContent = `อารมณ์: ${state.mood} / 100`;
  ui.moodFill.style.width = `${state.mood}%`;

  if (state.mood <= 45) {
    ui.moodFill.style.background = 'linear-gradient(90deg, #ef4444, #f97316)';
  } else if (state.mood <= 70) {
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

  state.currentAnim = picked.animation || 'idle';
  state.animTimer = 0;
  state.animDuration = 2.5;
  state.expression = picked.expression || 'neutral';

  ui.speakerName.textContent = formData.name;
  ui.speechText.textContent = picked.text;
  updateHUD(delta);
}

function switchCharacter(charId) {
  if (state.isTransforming || !CHARACTERS[charId]) return;
  charStates[state.activeChar] = { form: state.form, mood: state.mood };

  state.activeChar = charId;
  const saved = charStates[charId] || { form: 'normal', mood: 50 };
  state.form = saved.form;
  state.mood = saved.mood;
  state.morphCurrent = saved.form === 'mask' ? 1 : 0;
  state.faceMorphCurrent = saved.form === 'mask' ? 1 : 0;
  state.glassesOpacity = saved.form === 'mask' ? 0 : 1;
  state.maskBlendToFace = saved.form === 'mask' ? 1 : 0;
  state.currentAnim = 'idle';
  state.expression = saved.form === 'mask' ? 'smirk' : 'neutral';

  buildCharacter(charId);
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);

  ui.charBtns.forEach((b) => b.classList.toggle('active', b.dataset.char === charId));
  const formName = state.responses?.[charId]?.[state.form]?.name || CHARACTERS[charId].label;
  ui.speakerName.textContent = formName;
  ui.speechText.textContent = `สลับมาที่ "${CHARACTERS[charId].label}" แล้ว ลองหมุนดูโมเดลไร้รอยต่อหรือกดสวมหน้ากากได้เลย`;
  updateHUD(0);
}

// เริ่มสร้างตัวละครหลัก
buildCharacter(state.activeChar);

fetch('./responses.json')
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    const initChar = data[state.activeChar];
    ui.speakerName.textContent = initChar?.normal?.name || CHARACTERS[state.activeChar].label;
    ui.speechText.textContent = 'พร้อมใช้งานแล้วค่ะ สังเกตหน้ากากไม้โบราณในมือฉันสิคะ ลองหมุนดูรอบตัวหรือกดสวมหน้ากากได้เลยนะ';
    updateHUD(0);
  })
  .catch(() => {
    ui.speechText.textContent = 'โหลด responses.json ไม่สำเร็จ กรุณาตรวจสอบไฟล์ responses.json';
  });

ui.charBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchCharacter(btn.dataset.char));
});

ui.btnMask.addEventListener('click', () => {
  if (state.isTransforming) return;
  state.isTransforming = true;
  state.transformTimer = 0;
  state.beatStep = 0;
  const charDef = CHARACTERS[state.activeChar];

  if (state.form === 'normal') {
    state.transformDir = 1;
    state.transformMode = state.mood <= 45 ? 'resist' : 'willing';
    const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
    setCustomSpeech(normalName, charDef.transformBeats.lift);
    updateHUD(0, '🎭 กำลังยกหน้ากากไม้ขึ้นสวม...');
  } else {
    state.transformDir = -1;
    const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;
    setCustomSpeech(maskName, charDef.transformBeats.peelStart);
    updateHUD(0, '💪 กำลังแกะหน้ากากยางจากหลังศีรษะ...');
  }
});

ui.actionBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!state.isTransforming) triggerInteraction(btn.dataset.action);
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
  if (state.isTransforming) return;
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

// ======================================================
// 8. อัปเดต Morph Target 60 FPS, สีหน้ากากยาง/ตาเขียว/ปากแดง และลำดับแปลงร่างใหม่
// ======================================================
function applyBodyAndAppearance(bodyM, faceM) {
  if (!mannequin) return;
  const { def, bodySkinnedMesh, bodyUniforms, cranialShell, colors } = mannequin;

  // Morph Target บน GPU 60 FPS + อัปเดตความเว้าชุดบอดี้สูทใน Procedural Shader
  bodySkinnedMesh.morphTargetInfluences[0] = bodyM;
  bodyUniforms.uSuitMorph.value = bodyM;

  // ขณะเปลือกไม้/ยางหุ้มรอบกะโหลกศีรษะ ให้เก็บพื้นผมเข้าด้านในเล็กน้อยเพื่อเห็นเนื้อไม้งอกคลุมหลังหัวและเห็นยางแหวกซ้าย-ขวาชัดเจน
  const hairTuck = state.shellVisible
    ? smoothstep01((state.shellWoodGrow - 0.12) / 0.52) * (1.0 - smoothstep01(state.shellPeelForward / 0.65))
    : 0.0;
  mannequin.hairBase.scale.set(
    1.0 - 0.10 * hairTuck,
    1.0 - 0.08 * hairTuck,
    1.0 - 0.15 * hairTuck
  );

  // สลับทรงผม ปล่อย -> เกล้าสูง
  mannequin.hairDown.scale.set(
    1.0 - 0.08 * hairTuck,
    Math.max(0.001, (1 - bodyM) * (1.0 - 0.32 * hairTuck)),
    1.0 - 0.12 * hairTuck
  );
  mannequin.hairDown.visible = bodyM < 0.98;
  mannequin.hairUp.scale.setScalar(Math.max(0.001, bodyM * (1.0 - 0.25 * hairTuck)));
  mannequin.hairUp.visible = bodyM > 0.02;

  // ผิวใบหน้า: ผิวเนียนแมตต์นุ่ม SSS ในร่างปกติ -> หน้ากากยางสีเขียวเงาในร่างหน้ากาก
  mannequin.faceMat.color.lerpColors(colors.skinColorNormal, colors.maskColorGreen, faceM);
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.57, 0.13, faceM);
  mannequin.faceMat.clearcoat = THREE.MathUtils.lerp(0.0, 0.92, faceM);
  mannequin.faceMat.bumpScale = THREE.MathUtils.lerp(0.0008, 0.0001, faceM);
  mannequin.faceMat.sheen = THREE.MathUtils.lerp(0.42, 0.04, faceM);
  mannequin.faceSssUniform.value = THREE.MathUtils.lerp(1.0, 0.12, faceM);

  mannequin.irisMat.color.lerpColors(colors.irisColorNormal, colors.irisColorMask, faceM);
  mannequin.irisMat.emissive.lerpColors(colors.irisEmissiveNormal, colors.irisEmissiveMask, faceM);

  mannequin.lipMat.color.lerpColors(colors.lipColorNormal, colors.lipColorMask, faceM);
  mannequin.lipMat.roughness = THREE.MathUtils.lerp(0.56, 0.14, faceM);
  mannequin.lipMat.clearcoat = THREE.MathUtils.lerp(0.02, 0.94, faceM);

  // อัปเดต Uniforms เปลือกหน้ากากหุ้มศีรษะชิ้นเดียว
  cranialShell.shellMesh.visible = state.shellVisible;
  cranialShell.shellUniforms.uWoodGrow.value = state.shellWoodGrow;
  cranialShell.shellUniforms.uRubberInfuse.value = state.shellRubberInfuse;
  cranialShell.shellMat.bumpScale = THREE.MathUtils.lerp(0.0065, 0.0002, state.shellRubberInfuse);

  // อายไลเนอร์วิงคมดุดันเฉพาะร่างหน้ากาก
  const linerT = smoothstep01(clamp((faceM - 0.05) / 0.65, 0, 1));
  const showLiner = linerT > 0.01;
  mannequin.leftEye.eyeliner.visible = showLiner;
  mannequin.rightEye.eyeliner.visible = showLiner;
  if (showLiner) {
    const ls = 0.86 + 0.14 * linerT;
    mannequin.leftEye.eyeliner.scale.set(ls, ls, 1);
    mannequin.rightEye.eyeliner.scale.set(ls, ls, 1);
  }

  // นิ้วมือและเล็บทรงแอลมอนด์ที่แนบรับไปกับปลายนิ้ว
  const handWidthScale = THREE.MathUtils.lerp(1.0, 0.94, bodyM);
  mannequin.leftHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);
  mannequin.rightHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);

  mannequin.nailMat.color.lerpColors(colors.nailColorNormal, colors.nailColorMask, bodyM);
  mannequin.nailMat.roughness = THREE.MathUtils.lerp(0.48, 0.07, bodyM);
  mannequin.nailMat.clearcoat = THREE.MathUtils.lerp(0.12, 1.0, bodyM);

  for (const nail of mannequin.allNails) {
    const nailLen = THREE.MathUtils.lerp(nail.shortLen, nail.longLen, bodyM);
    const nailWidth = nail.rT * THREE.MathUtils.lerp(0.86, 0.92, bodyM);
    const nailArch = nail.rT * THREE.MathUtils.lerp(0.68, 0.88, bodyM);
    nail.mesh.scale.set(nailArch, nailLen, nailWidth);
  }

  // ซ่อนคิ้วเมื่อเป็นร่างหน้ากาก และกลับมาเมื่อถอดหน้ากาก
  const browS = Math.max(0, 1 - faceM * 2.2);
  mannequin.browL.visible = browS > 0.02;
  mannequin.browR.visible = browS > 0.02;
  mannequin.browL.scale.setScalar(Math.max(0.001, browS));
  mannequin.browR.scale.setScalar(Math.max(0.001, browS));

  // ซ่อนแว่นตาชั่วคราวเมื่อสวมหน้ากาก
  if (def.hasGlasses) {
    const gOp = state.glassesOpacity;
    mannequin.glassesGroup.visible = gOp > 0.03;
    mannequin.glassFrameMat.opacity = gOp;
    mannequin.glassLensMat.opacity = gOp * 0.22;
    mannequin.glassesGroup.scale.setScalar(0.85 + gOp * 0.15);
  } else {
    mannequin.glassesGroup.visible = false;
  }
}

function updateTransformation(dt) {
  if (!state.isTransforming) {
    mannequin.woodenMaskGroup.visible = state.form === 'normal';
    mannequin.woodenMaskGroup.scale.setScalar(1);
    mannequin.glowEyeMat.opacity = 0;
    state.shellVisible = false;
    state.shellWoodGrow = 0;
    state.shellRubberInfuse = state.form === 'mask' ? 1 : 0;
    state.shellBilateralPull = 0;
    state.shellPeelForward = 0;
    state.shellReturnToHand = 0;
    state.maskBlendToFace = state.form === 'mask' ? 1 : 0;
    return;
  }

  state.transformTimer += dt;
  const t = state.transformTimer;
  const charDef = CHARACTERS[state.activeChar];
  const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
  const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;

  if (state.transformDir === 1) {
    // === กระบวนการสวมหน้ากาก 3 ช่วงต่อเนื่อง (ประกบหน้า -> เนื้อไม้งอกคลุมหลังหัว -> ซึมกลายเป็นยางสีเขียว) ===
    // ช่วงที่ 1 (0.0 - 1.9 วิ): หน้ากากไม้ลอยจากมือขึ้นมาประกบติดใบหน้า
    if (t < 1.9) {
      const p = t / 1.9;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(1);
      state.shellVisible = false;
      state.shellWoodGrow = 0;
      state.shellRubberInfuse = 0;
      state.shellBilateralPull = 0;
      state.shellPeelForward = 0;
      state.maskBlendToFace = smoothstep01(p);
      mannequin.glowEyeMat.opacity = smoothstep01((p - 0.25) / 0.75) * 0.85;
      state.glassesOpacity = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.35);
      magicLight.intensity = p * 0.75;
    }
    // ช่วงที่ 2 (1.9 - 3.9 วิ): เนื้อไม้ค่อยๆ งอกแผ่ขยายจากขอบหน้ากากไม้ อ้อมขมับและใบหูไปโอบหุ้มเต็มหลังศีรษะเป็นเปลือกชิ้นเดียว!
    else if (t < 3.9) {
      const p = (t - 1.9) / 2.0;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        triggerInteraction(
          state.transformMode === 'resist' ? 'transform_start_resist' : 'transform_start_willing',
          'normal'
        );
        updateHUD(0, '🪵 เนื้อไม้กำลังงอกอ้อมขมับไปหุ้มหลังศีรษะ...');
      }
      if (p > 0.45 && state.beatStep < 2) {
        state.beatStep = 2;
        setCustomSpeech(normalName, charDef.transformBeats.woodGrow);
      }
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = smoothstep01(p);
      state.shellRubberInfuse = 0;
      state.shellBilateralPull = 0;
      state.shellPeelForward = 0;
      state.faceMorphCurrent = 0;
      magicLight.intensity = 0.85 + p * 0.85;
      updateSwirlEffects(dt, p * 0.35);
    }
    // ช่วงที่ 3 (3.9 - 5.8 วิ): เมื่อไม้ครอบเต็มหัวแล้ว สีเขียวและพื้นผิวยางค่อยๆ ซึมไล่จากหน้าไปหลังหลอมเป็นหน้ากากยางสีเขียวแนบเนื้อชิ้นเดียว!
    else if (t < 5.8) {
      const p = (t - 3.9) / 1.9;
      if (state.beatStep < 3) {
        state.beatStep = 3;
        setCustomSpeech(normalName, charDef.transformBeats.pain);
        updateHUD(0, '💚 ผิวยางสีเขียวกำลังซึมไล่หลอมรวมทั้งศีรษะ...');
      }
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = smoothstep01(p);
      // ผิวศีรษะจริงด้านใต้ซึมเปลี่ยนเป็นยางสีเขียวตามจังหวะคลื่นจากหน้าไปหลังแบบไร้รอยสะดุด
      state.faceMorphCurrent = smoothstep01(clamp((p - 0.18) / 0.78, 0, 1));
      state.morphCurrent = smoothstep01(p) * 0.14;
      magicLight.intensity = 1.7 + Math.sin(p * Math.PI) * 1.3;
      updateSwirlEffects(dt, 0.42 + p * 0.42);
    }
    // ช่วงที่ 4 (5.8 - 9.2 วิ): เปลือกหลอมเป็นเนื้อเดียวกับหน้ากากยางบนศีรษะ + ค่อยๆ ปรับสรีระนาฬิกาทรายและชุดเว้าสูง
    else if (t < 9.2) {
      const p = (t - 5.8) / 3.4;
      if (state.beatStep < 4) {
        state.beatStep = 4;
        setCustomSpeech(maskName, charDef.transformBeats.moan);
        updateHUD(0, '✨ กำลังปรับสรีระนาฬิกาทรายและชุดช้าๆ...');
      }
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.faceMorphCurrent = 1.0;
      state.morphCurrent = THREE.MathUtils.lerp(0.14, 1.0, smoothstep01(p));
      magicLight.intensity = 2.2 + Math.sin(p * Math.PI) * 1.5;
      updateSwirlEffects(dt, 0.85 * Math.sin(p * Math.PI * 0.85 + 0.15));
    }
    // ช่วงที่ 5 (9.2 - 10.2 วิ): แปลงร่างเสร็จสมบูรณ์ & โพสท่ามั่นใจ
    else {
      const p = Math.min(1, (t - 9.2) / 1.0);
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      magicLight.intensity = (1 - p) * 2.2;
      updateSwirlEffects(dt, (1 - p) * 0.65);

      if (state.beatStep < 5) {
        state.beatStep = 5;
        state.form = 'mask';
        charStates[state.activeChar].form = 'mask';
        triggerInteraction('transform_on', 'mask');
      }

      if (p >= 1) {
        state.isTransforming = false;
        magicLight.intensity = 0;
        clearSwirlEffects();
        updateHUD(0);
      }
    }
  } else {
    // === กระบวนการถอดหน้ากาก: สองมือจับหน้ากากยางชิ้นเดียวกัน ดึงยืดแยกซ้าย-ขวา -> ลอกหลุดหน้า -> หดกลับเป็นหน้ากากไม้ในมือ ===
    // ช่วงที่ 1 (0.0 - 1.3 วิ): ยกสองมือไปจับด้านหลัง/ข้างศีรษะบนหน้ากากยางสีเขียวชิ้นเดียวกัน
    if (t < 1.3) {
      const p = t / 1.3;
      mannequin.woodenMaskGroup.visible = false;
      if (p < 0.68) {
        state.shellVisible = false;
        state.faceMorphCurrent = 1.0;
      } else {
        // เปลือกหน้ากากยางชิ้นเดียวรับช่วงต่อบนหัว ขณะที่ใบหน้าจริงด้านใต้กลับเป็นผิวมนุษย์รอจังหวะลอกออก
        const handoff = smoothstep01((p - 0.68) / 0.32);
        state.shellVisible = true;
        state.shellWoodGrow = 1.0;
        state.shellRubberInfuse = 1.0;
        state.shellBilateralPull = handoff * 0.12;
        state.shellPeelForward = 0.0;
        state.faceMorphCurrent = 1.0 - handoff;
      }
      state.morphCurrent = 1;
      state.glassesOpacity = 0;
      magicLight.intensity = p * 0.6;
    }
    // ช่วงที่ 2 (1.3 - 3.6 วิ): ออกแรงดึงยืดหน้ากากยางออกทางซ้ายและขวาพร้อมกัน (Bilateral Elastic Stretch) แล้วลอกหลุดจากใบหน้า!
    else if (t < 3.6) {
      const p = (t - 1.3) / 2.3;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        setCustomSpeech(maskName, charDef.transformBeats.peelPull);
        updateHUD(0, '💥 สองมือดึงยืดหน้ากากยางแยกซ้าย-ขวา...');
      }
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.faceMorphCurrent = 0.0;

      // ครึ่งแรกดึงกางยืดออกซ้าย-ขวาสุดแรง ครึ่งหลังลอกแหวกอ้อมซ้าย-ขวาหลุดพ้นจมูกและใบหน้า
      if (p < 0.68) {
        const sp = smoothstep01(p / 0.68);
        state.shellWoodGrow = 1.0;
        state.shellRubberInfuse = 1.0;
        state.shellBilateralPull = 0.14 + 0.86 * sp;
        state.shellPeelForward = smoothstep01(Math.max(0, (p - 0.36) / 0.32)) * 0.32;
      } else {
        const fp = smoothstep01((p - 0.68) / 0.32);
        state.shellWoodGrow = 1.0 - fp * 0.82;
        state.shellRubberInfuse = 1.0 - fp * 0.28;
        state.shellBilateralPull = 1.0 - fp * 0.62;
        state.shellPeelForward = 0.32 + fp * 0.68;
      }
      state.morphCurrent = 1 - smoothstep01(p) * 0.12;
      magicLight.intensity = 0.7 + p * 1.1;
      updateSwirlEffects(dt, p * 0.42);
    }
    // ช่วงที่ 3 (3.6 - 5.8 วิ): ทันทีที่หลุดพ้นใบหน้า หน้ากากยางหดตัวและเปลี่ยนสภาพ (Morph) กลับคืนเป็นหน้ากากไม้แข็งในมือขวา!
    else {
      const p = Math.min(1, (t - 3.6) / 2.2);
      if (state.beatStep < 2) {
        state.beatStep = 2;
        state.form = 'normal';
        charStates[state.activeChar].form = 'normal';
        updateHUD(0, '🪵 หน้ากากยางหดตัวกลับเป็นหน้ากากไม้ในมือ...');
      }
      state.faceMorphCurrent = 0.0;

      if (p < 0.44) {
        // หดส่วนคลุมหลังหัวและเปลี่ยนผิวยางสีเขียวกลับเป็นเนื้อไม้แข็งตรงหน้าอก ก่อนส่งต่อเข้ามือขวา
        const mp = smoothstep01(p / 0.44);
        state.shellVisible = true;
        mannequin.woodenMaskGroup.visible = false;
        state.shellBilateralPull = (1.0 - mp) * 0.38;
        state.shellPeelForward = 1.0 + mp * 0.25;
        state.shellWoodGrow = Math.max(0.0, 0.18 * (1.0 - mp));
        state.shellRubberInfuse = 0.72 * (1.0 - mp);
      } else {
        const hp = smoothstep01((p - 0.44) / 0.56);
        state.shellVisible = false;
        mannequin.woodenMaskGroup.visible = true;
        mannequin.woodenMaskGroup.scale.setScalar(1);
        mannequin.glowEyeMat.opacity = Math.max(0, (1 - hp * 2.5) * 0.35);
        state.maskBlendToFace = (1.0 - hp) * 0.52;
      }

      const eased = smoothstep01(p);
      state.morphCurrent = THREE.MathUtils.lerp(0.88, 0.0, eased);
      state.glassesOpacity = p > 0.45 ? smoothstep01((p - 0.45) / 0.55) : 0;
      magicLight.intensity = (1 - p) * 1.6;
      updateSwirlEffects(dt, (1 - p) * 0.40);

      if (p > 0.56 && state.beatStep < 3) {
        state.beatStep = 3;
        triggerInteraction('transform_off', 'normal');
      }

      if (p >= 1) {
        state.isTransforming = false;
        state.morphCurrent = 0;
        state.faceMorphCurrent = 0;
        state.glassesOpacity = 1;
        state.maskBlendToFace = 0;
        state.shellVisible = false;
        magicLight.intensity = 0;
        clearSwirlEffects();
        updateHUD(0);
      }
    }
  }
}

function updateSwirlEffects(dt, intensity) {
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

function clearSwirlEffects() {
  mannequin.swirlRings.forEach((r) => (r.material.opacity = 0));
  mannequin.pMat.opacity = 0;
}

function applyExpression() {
  const { leftEye, rightEye, browL, browR, mouthGroup } = mannequin;
  const fm = state.faceMorphCurrent;
  // ร่างหน้ากากหรี่เปลือกตาคมเชิดเล็กน้อยรับกับอายไลเนอร์ให้สายตาดูดุดันมั่นใจ
  let lidRotX = THREE.MathUtils.lerp(-0.55, -0.36, fm);
  let browAngle = 0;
  let mouthScaleX = 1.0 + 0.08 * fm;
  let mouthScaleY = 1.0 + 0.06 * fm;

  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt >= 2.1 && tt < 5.5) {
      // หลับตาแน่นและอ้าปากร้องตอนขัดขืน/เจ็บปวด
      lidRotX = 0.12;
      browAngle = -0.28;
      mouthScaleX = 0.82;
      mouthScaleY = 1.55;
    } else if (tt >= 5.5 && tt < 8.9) {
      // ปรือตาเคลิ้มและเผยอปากครางตอนสรีระกำลังเปลี่ยน
      lidRotX = -0.15;
      browAngle = 0.18;
      mouthScaleX = 0.94;
      mouthScaleY = 1.38;
    }
  } else if (state.isTransforming && state.transformDir === -1 && state.transformTimer < 3.3) {
    // ขบกรามหลับตาออกแรงดึงหน้ากากยาง
    lidRotX = 0.08;
    browAngle = -0.24;
    mouthScaleX = 1.22;
    mouthScaleY = 1.35;
  } else if (state.expression === 'shy') {
    lidRotX = -0.28;
    browAngle = -0.20;
    mouthScaleX = 0.78;
  } else if (state.expression === 'smirk') {
    lidRotX = THREE.MathUtils.lerp(-0.42, -0.34, fm);
    browAngle = 0.14;
    mouthScaleX = 1.18;
  } else if (state.expression === 'seductive') {
    lidRotX = -0.18;
    browAngle = 0.22;
    mouthScaleX = 1.24;
    mouthScaleY = 1.20;
  }

  const fierceSlant = 0.14 * fm;
  leftEye.lid.rotation.x = THREE.MathUtils.lerp(leftEye.lid.rotation.x, lidRotX, 0.15);
  rightEye.lid.rotation.x = THREE.MathUtils.lerp(rightEye.lid.rotation.x, lidRotX, 0.15);
  leftEye.lid.rotation.z = THREE.MathUtils.lerp(leftEye.lid.rotation.z, -fierceSlant, 0.15);
  rightEye.lid.rotation.z = THREE.MathUtils.lerp(rightEye.lid.rotation.z, fierceSlant, 0.15);
  browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, Math.PI / 2 + browAngle, 0.15);
  browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, Math.PI / 2 - browAngle, 0.15);
  mouthGroup.scale.x = THREE.MathUtils.lerp(mouthGroup.scale.x, mouthScaleX, 0.15);
  mouthGroup.scale.y = THREE.MathUtils.lerp(mouthGroup.scale.y, mouthScaleY, 0.15);
}

// ตัวแปรช่วยคำนวณตำแหน่งหน้ากากไม้ การดึงยืดสองมือซ้าย-ขวา และจุดแตะพื้นรองเท้าแบบไร้ GC
const _handPos = new THREE.Vector3();
const _handQuat = new THREE.Quaternion();
const _midPos = new THREE.Vector3();
const _midQuat = new THREE.Quaternion();
const _facePos = new THREE.Vector3();
const _faceQuat = new THREE.Quaternion();
const _leftGrabLocal = new THREE.Vector3();
const _rightGrabLocal = new THREE.Vector3();
const _footProbe = new THREE.Vector3();

function applySkeletonPoseAndMaskProp(t, dt) {
  const {
    root, rig, leftEye, rightEye, headAnchor,
    handMaskSocket, leftGrabSocket, rightGrabSocket, faceMaskSocket, chestHoldSocket,
    woodenMaskGroup, cranialShell, swirlGroup
  } = mannequin;
  const { hips, spine, chest, neck, head, armL, armR, legL, legR } = rig.joints;

  const m = state.morphCurrent;

  // จังหวะหายใจขยายเฉพาะช่วงอก เพื่อไม่ให้ส้นเท้าขยับลอย/จมทะลุพื้น
  const breath = Math.sin(t * 2.1);
  let hipsX = 0, hipsZ = 0;
  let rootRotY = 0;
  let spinePitch = 0, spineRoll = 0;
  let chestPitch = breath * 0.015;
  let headPitchOffset = 0, headYawOverride = null, headRoll = 0;

  // มุมพื้นฐานของแขนและข้อมือ (ห้อยข้างลำตัวแบบธรรมชาติ โดยมือขวาถือหน้ากากไม้ไว้ข้างสะโพกในร่างปกติ)
  let lUpX = 0.02, lUpY = 0.0, lUpZ = -0.14;
  let lFoX = -0.16, lFoZ = 0.08;
  let lHandY = 0.0, lHandZ = 0.0;
  let rUpX = -0.08, rUpY = 0.0, rUpZ = 0.18;
  let rFoX = -0.28, rFoZ = -0.10;
  let rHandY = 0.0, rHandZ = 0.0;

  let lThZ = -0.012, rThZ = 0.012;
  let lThX = 0, rThX = 0, lCfX = 0, rCfX = 0;
  let lFootX = 0, rFootX = 0;

  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    // 1. ยกหน้ากากไม้จากมือขวาขึ้นประคองสองมือประกบเข้าใบหน้า + เริ่มเซถอยหลัง (0.0 - 1.9 วิ)
    if (tt < 1.9) {
      const p = smoothstep01(tt / 1.9);
      const liftArc = Math.sin(p * Math.PI);
      const latchImpact = tt > 1.58 ? smoothstep01((tt - 1.58) / 0.32) : 0;

      lUpX = THREE.MathUtils.lerp(0.02, -1.40, p);
      rUpX = THREE.MathUtils.lerp(-0.08, -1.40, p);
      lUpZ = THREE.MathUtils.lerp(-0.14, -0.28 - liftArc * 0.06, p);
      rUpZ = THREE.MathUtils.lerp(0.18, 0.28 + liftArc * 0.06, p);
      lFoX = THREE.MathUtils.lerp(-0.16, -1.88, p);
      rFoX = THREE.MathUtils.lerp(-0.28, -1.88, p);
      lFoZ = THREE.MathUtils.lerp(0.08, 0.54, p);
      rFoZ = THREE.MathUtils.lerp(-0.10, -0.54, p);

      headPitchOffset = THREE.MathUtils.lerp(0.14, -0.16, p);
      spinePitch = THREE.MathUtils.lerp(0.04, -0.15, latchImpact);
      chestPitch = -0.09 * latchImpact;

      hipsZ = -0.115 * latchImpact;
      hipsX = 0.018 * latchImpact;
      lThZ = THREE.MathUtils.lerp(-0.012, -0.048, latchImpact);
      rThZ = THREE.MathUtils.lerp(0.012, 0.058, latchImpact);
      lThX = -0.44 * latchImpact;
      lCfX = 0.74 * latchImpact;
      rThX = -0.30 * latchImpact;
      rCfX = 0.70 * latchImpact;
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);
    }
    // 2. เนื้อไม้งอกอ้อมขมับและใบหูไปโอบคลุมเต็มหลังศีรษะ + เซถอยหลังย่อเข่าเกือบล้ม (1.9 - 3.9 วิ)
    else if (tt < 3.9) {
      const p = (tt - 1.9) / 2.0;
      const joltBack = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5);
      const balanceCatch = smoothstep01(clamp((p - 0.38) / 0.62, 0, 1));
      const wobble = Math.sin(tt * 7.2) * 0.024 * (1 - p * 0.25);

      hipsZ = THREE.MathUtils.lerp(-0.152, -0.118, balanceCatch);
      hipsX = 0.022 + wobble;
      spineRoll = -wobble * 1.4;

      lThZ = -0.052;
      rThZ = 0.064;
      lThX = THREE.MathUtils.lerp(-0.58, -0.48, balanceCatch) + Math.sin(tt * 9.5) * 0.025;
      lCfX = THREE.MathUtils.lerp(0.96, 0.82, balanceCatch);
      rThX = THREE.MathUtils.lerp(-0.38, -0.32, balanceCatch) - Math.sin(tt * 9.5) * 0.020;
      rCfX = THREE.MathUtils.lerp(0.90, 0.78, balanceCatch);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      // ขณะเนื้อไม้ลามอ้อมใบหูไปด้านหลัง กางมือออกจากขมับเล็กน้อยช่วงท้ายให้เห็นเนื้อไม้งอกหุ้มหัวชัดเจน
      const spreadForShell = smoothstep01((p - 0.35) / 0.65) * 0.14;
      if (state.transformMode === 'resist') {
        const pull = Math.sin(tt * 22);
        lUpX = -1.44 + pull * 0.14;
        rUpX = -1.44 - pull * 0.14;
        lUpZ = -0.32 - spreadForShell;
        rUpZ = 0.32 + spreadForShell;
        lFoX = -1.82 + pull * 0.15;
        rFoX = -1.82 - pull * 0.15;
        lFoZ = 0.52;
        rFoZ = -0.52;
        spinePitch = THREE.MathUtils.lerp(-0.18 * joltBack, 0.06, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.11, 0.04, balanceCatch);
        headYawOverride = Math.sin(tt * 12) * 0.36;
        headPitchOffset = THREE.MathUtils.lerp(-0.18, -0.05, balanceCatch);
      } else {
        const shiver = Math.sin(tt * 26) * 0.03;
        lUpX = -1.36;
        rUpX = -1.36;
        lUpZ = -0.36 - spreadForShell + shiver;
        rUpZ = 0.36 + spreadForShell - shiver;
        lFoX = -1.82;
        rFoX = -1.82;
        lFoZ = 0.50;
        rFoZ = -0.50;
        spinePitch = THREE.MathUtils.lerp(-0.16 * joltBack, 0.05, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.10, 0.03, balanceCatch);
        headYawOverride = Math.sin(tt * 5.0) * 0.28;
        headPitchOffset = THREE.MathUtils.lerp(-0.20, -0.08, balanceCatch);
      }
    }
    // 3. สีเขียวและผิวยางซึมไล่จากหน้าไปหลังหลอมรวมเป็นหน้ากากยางแนบเนื้อ (3.9 - 5.8 วิ)
    else if (tt < 5.8) {
      const p = (tt - 3.9) / 1.9;
      const easeP = smoothstep01(p);
      const spasm = Math.sin(tt * 24) * 0.05;
      lUpX = -1.32 + spasm;
      rUpX = -1.32 - spasm;
      lUpZ = -0.52;
      rUpZ = 0.52;
      lFoX = -1.72;
      rFoX = -1.72;
      lFoZ = 0.52;
      rFoZ = -0.52;

      hipsZ = THREE.MathUtils.lerp(-0.118, -0.055, easeP);
      hipsX = THREE.MathUtils.lerp(0.018, 0.0, easeP) + Math.sin(tt * 11) * 0.008;
      lThZ = THREE.MathUtils.lerp(-0.052, -0.025, easeP);
      rThZ = THREE.MathUtils.lerp(0.064, 0.028, easeP);
      lThX = THREE.MathUtils.lerp(-0.48, -0.22, easeP);
      lCfX = THREE.MathUtils.lerp(0.82, 0.38, easeP);
      rThX = THREE.MathUtils.lerp(-0.32, -0.16, easeP);
      rCfX = THREE.MathUtils.lerp(0.78, 0.34, easeP);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      spinePitch = 0.16 * Math.sin(p * Math.PI) + 0.04 * (1 - easeP);
      chestPitch = 0.12 * Math.sin(p * Math.PI);
      headPitchOffset = 0.20 * Math.sin(p * Math.PI);
      headYawOverride = Math.sin(tt * 9.5) * 0.26;
    }
    // 4. ยืดตัวขึ้นจากท่าย่อ แอ่นอกครางรับพลังขณะสรีระนาฬิกาทราย ความสูง และชุดค่อยๆ เปลี่ยน (5.8 - 9.2 วิ)
    else if (tt < 9.2) {
      const p = smoothstep01((tt - 5.8) / 3.4);
      const wave = Math.sin(p * Math.PI);
      const rise = smoothstep01(Math.min(1, p * 1.6));

      hipsZ = THREE.MathUtils.lerp(-0.055, 0.0, rise);
      lThZ = THREE.MathUtils.lerp(-0.025, -0.012, rise);
      rThZ = THREE.MathUtils.lerp(0.028, 0.012, rise);
      lThX = THREE.MathUtils.lerp(-0.22, 0.0, rise);
      lCfX = THREE.MathUtils.lerp(0.38, 0.0, rise);
      rThX = THREE.MathUtils.lerp(-0.16, 0.0, rise);
      rCfX = THREE.MathUtils.lerp(0.34, 0.0, rise);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      lUpZ = THREE.MathUtils.lerp(-0.52, -0.95, wave);
      rUpZ = THREE.MathUtils.lerp(0.52, 0.95, wave);
      lUpX = THREE.MathUtils.lerp(-0.92, -0.06, p);
      rUpX = THREE.MathUtils.lerp(-0.92, -0.06, p);
      lFoX = THREE.MathUtils.lerp(-1.25, -0.28, p);
      rFoX = THREE.MathUtils.lerp(-1.25, -0.24, p);
      lFoZ = THREE.MathUtils.lerp(0.55, 0.34, p);
      rFoZ = THREE.MathUtils.lerp(-0.55, -0.20, p);
      lHandY = 0.25 * p;
      rHandY = -0.25 * p;
      spinePitch = -0.10 * wave;
      chestPitch = -0.12 * wave;
      headPitchOffset = -0.22 * wave;
      hipsX = Math.sin(tt * 3.2) * 0.025 * wave;
    }
  } else if (state.isTransforming && state.transformDir === -1) {
    const tt = state.transformTimer;
    // 1. ยกสองมือขึ้นจับด้านหลัง/ข้างศีรษะบนหน้ากากยางสีเขียวชิ้นเดียวกัน (0.0 - 1.3 วิ)
    if (tt < 1.3) {
      const p = smoothstep01(tt / 1.3);
      lUpX = THREE.MathUtils.lerp(0.08, -0.38, p);
      rUpX = THREE.MathUtils.lerp(-0.06, -0.38, p);
      lUpZ = THREE.MathUtils.lerp(-0.62, -2.26, p);
      rUpZ = THREE.MathUtils.lerp(0.24, 2.26, p);
      lFoX = THREE.MathUtils.lerp(-0.24, 0.42, p);
      rFoX = THREE.MathUtils.lerp(-0.20, 0.42, p);
      lFoZ = THREE.MathUtils.lerp(0.96, -1.98, p);
      rFoZ = THREE.MathUtils.lerp(-0.16, 1.98, p);
      lHandY = THREE.MathUtils.lerp(0.38, 0.0, p);
      lHandZ = THREE.MathUtils.lerp(-0.46, 0.0, p);
      headPitchOffset = 0.12 * p;
      spinePitch = 0.05 * p;
    }
    // 2. สองมือออกแรงดึงยืดหน้ากากยางแยกซ้ายและขวาพร้อมกัน (Bilateral Elastic Stretch) แล้วลอกอ้อมหลุดพ้นหน้า! (1.3 - 3.6 วิ)
    else if (tt < 3.6) {
      const p = (tt - 1.3) / 2.3;
      const tug = Math.sin(tt * 24) * 0.045 * (1 - p * 0.35);

      if (p < 0.68) {
        // กางดึงยืดออกด้านซ้าย (-X) และด้านขวา (+X) พร้อมกันในระดับข้างใบหน้าสุดช่วงแขนอย่างตึงมือ
        const sp = smoothstep01(Math.min(1, p / 0.44));
        lUpX = THREE.MathUtils.lerp(-0.38, -0.18, sp) + tug * 0.4;
        rUpX = THREE.MathUtils.lerp(-0.38, -0.18, sp) - tug * 0.4;
        lUpZ = THREE.MathUtils.lerp(-2.26, -1.46, sp) + Math.abs(tug);
        rUpZ = THREE.MathUtils.lerp(2.26, 1.46, sp) - Math.abs(tug);
        lFoX = THREE.MathUtils.lerp(0.42, -0.22, sp);
        rFoX = THREE.MathUtils.lerp(0.42, -0.22, sp);
        lFoZ = THREE.MathUtils.lerp(-1.98, -0.44, sp);
        rFoZ = THREE.MathUtils.lerp(1.98, 0.44, sp);
        headPitchOffset = 0.14 + Math.abs(tug) * 0.6;
        headYawOverride = tug * 1.4;
        spinePitch = 0.08 * sp;
      } else {
        // ดึงอ้อมซ้าย-ขวากระชากหลุดมาด้านหน้าใบหน้า
        const fp = smoothstep01((p - 0.68) / 0.32);
        lUpX = THREE.MathUtils.lerp(-0.18, -1.28, fp);
        rUpX = THREE.MathUtils.lerp(-0.18, -1.28, fp);
        lUpZ = THREE.MathUtils.lerp(-1.46, -0.46, fp);
        rUpZ = THREE.MathUtils.lerp(1.46, 0.46, fp);
        lFoX = THREE.MathUtils.lerp(-0.22, -1.52, fp);
        rFoX = THREE.MathUtils.lerp(-0.22, -1.52, fp);
        lFoZ = THREE.MathUtils.lerp(-0.44, 0.44, fp);
        rFoZ = THREE.MathUtils.lerp(0.44, -0.44, fp);
        headPitchOffset = THREE.MathUtils.lerp(0.16, -0.06, fp);
        spinePitch = THREE.MathUtils.lerp(0.08, -0.04, fp);
      }
    }
    // 3. หน้ากากหดตัวกลับเป็นหน้ากากไม้ในมือขวา แล้วลดมือลงมาถือข้างลำตัว (3.6 - 5.8 วิ)
    else {
      const p = smoothstep01((tt - 3.6) / 2.2);
      lUpX = THREE.MathUtils.lerp(-1.28, 0.02, p);
      lUpZ = THREE.MathUtils.lerp(-0.46, -0.14, p);
      lFoX = THREE.MathUtils.lerp(-1.52, -0.16, p);
      lFoZ = THREE.MathUtils.lerp(0.44, 0.08, p);

      rUpX = THREE.MathUtils.lerp(-1.28, -0.08, p);
      rUpZ = THREE.MathUtils.lerp(0.46, 0.18, p);
      rFoX = THREE.MathUtils.lerp(-1.52, -0.28, p);
      rFoZ = THREE.MathUtils.lerp(-0.44, -0.10, p);

      headYawOverride = 0.0;
      headPitchOffset = THREE.MathUtils.lerp(-0.04, 0.0, p);
    }
  } else {
    if (state.currentAnim !== 'idle') {
      state.animTimer += dt;
      if (state.animTimer >= state.animDuration) state.currentAnim = 'idle';
    }

    if (state.currentAnim === 'shy') {
      lUpZ = -0.08; rUpZ = 0.16;
      lUpX = -0.54; rUpX = -0.25;
      lFoX = -0.82; rFoX = -0.45;
      lFoZ = 0.42; rFoZ = -0.18;
      headPitchOffset = 0.18;
      lThZ = 0.015; rThZ = -0.015;
    } else if (state.currentAnim === 'nod') {
      headPitchOffset = Math.sin(state.animTimer * 10) * 0.15;
    } else if (state.currentAnim === 'sexy_pose') {
      hipsX = 0.034;
      spineRoll = -0.06;
      // มือซ้ายวางท้าวโค้งสะโพกนาฬิกาทราย/หัวใจคว่ำพอดี ไม่จมเนื้อและไม่ลอย
      lUpX = 0.08; lUpZ = -0.64; lFoZ = 0.96; lFoX = -0.22;
      lHandY = 0.36; lHandZ = -0.42;
      rUpX = -0.32; rUpZ = 2.24; rFoZ = 1.98; rFoX = 0.25;
      rThX = -0.06; rCfX = 0.12; rFootX = -0.06;
    } else if (state.currentAnim === 'tease_spin') {
      const p = Math.min(state.animTimer / state.animDuration, 1);
      rootRotY = Math.sin(p * Math.PI) * Math.PI * 2;
      lUpZ = -0.72; rUpZ = 0.72;
      lFoX = -0.35; rFoX = -0.35;
    } else if (state.form === 'mask') {
      hipsX = 0.026;
      spineRoll = -0.04;
      lUpX = 0.08; lUpZ = -0.62; lFoZ = 0.96; lFoX = -0.22;
      lHandY = 0.36; lHandZ = -0.42;
      rUpX = -0.06; rUpZ = 0.24; rFoZ = -0.16; rFoX = -0.20;
      rHandY = -0.28; rHandZ = 0.08;
    }
  }

  // อัปเดตความยาวต้นขา น่อง และความสูงสะโพกตามค่า morph แบบซิงค์ตรงกัน 100%
  const curThighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * m;
  const curCalfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * m;
  legL.calf.position.y = -curThighLen;
  legR.calf.position.y = -curThighLen;
  legL.foot.position.y = -curCalfLen;
  legR.foot.position.y = -curCalfLen;

  swirlGroup.position.y = 1.04 + 0.09 * m;

  // อัปเดตการหมุนของกระดูกทุกชิ้นแบบ Frame-rate Independent
  const kLerp = 1 - Math.exp(-10.5 * dt);
  const kBody = 1 - Math.exp(-8.0 * dt);
  hips.position.x = THREE.MathUtils.lerp(hips.position.x, hipsX, kBody);
  hips.position.z = THREE.MathUtils.lerp(hips.position.z, hipsZ, kBody);
  hips.position.y = HIPS_BASE_Y + TOTAL_HEIGHT_GROWTH * m;
  chest.position.y = 0.180 + breath * 0.0022;
  root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, rootRotY, kBody);

  spine.rotation.x = THREE.MathUtils.lerp(spine.rotation.x, spinePitch, kBody);
  spine.rotation.z = THREE.MathUtils.lerp(spine.rotation.z, spineRoll, kBody);
  chest.rotation.x = THREE.MathUtils.lerp(chest.rotation.x, chestPitch, kBody);

  armL.upperArm.rotation.x = THREE.MathUtils.lerp(armL.upperArm.rotation.x, lUpX, kLerp);
  armL.upperArm.rotation.y = THREE.MathUtils.lerp(armL.upperArm.rotation.y, lUpY, kLerp);
  armL.upperArm.rotation.z = THREE.MathUtils.lerp(armL.upperArm.rotation.z, lUpZ, kLerp);
  armL.foreArm.rotation.x = THREE.MathUtils.lerp(armL.foreArm.rotation.x, lFoX, kLerp);
  armL.foreArm.rotation.z = THREE.MathUtils.lerp(armL.foreArm.rotation.z, lFoZ, kLerp);
  armL.hand.rotation.y = THREE.MathUtils.lerp(armL.hand.rotation.y, lHandY, kLerp);
  armL.hand.rotation.z = THREE.MathUtils.lerp(armL.hand.rotation.z, lHandZ, kLerp);

  armR.upperArm.rotation.x = THREE.MathUtils.lerp(armR.upperArm.rotation.x, rUpX, kLerp);
  armR.upperArm.rotation.y = THREE.MathUtils.lerp(armR.upperArm.rotation.y, rUpY, kLerp);
  armR.upperArm.rotation.z = THREE.MathUtils.lerp(armR.upperArm.rotation.z, rUpZ, kLerp);
  armR.foreArm.rotation.x = THREE.MathUtils.lerp(armR.foreArm.rotation.x, rFoX, kLerp);
  armR.foreArm.rotation.z = THREE.MathUtils.lerp(armR.foreArm.rotation.z, rFoZ, kLerp);
  armR.hand.rotation.y = THREE.MathUtils.lerp(armR.hand.rotation.y, rHandY, kLerp);
  armR.hand.rotation.z = THREE.MathUtils.lerp(armR.hand.rotation.z, rHandZ, kLerp);

  legL.thigh.rotation.z = THREE.MathUtils.lerp(legL.thigh.rotation.z, lThZ, kBody);
  legR.thigh.rotation.z = THREE.MathUtils.lerp(legR.thigh.rotation.z, rThZ, kBody);
  legL.thigh.rotation.x = THREE.MathUtils.lerp(legL.thigh.rotation.x, lThX, kBody);
  legR.thigh.rotation.x = THREE.MathUtils.lerp(legR.thigh.rotation.x, rThX, kBody);
  legL.calf.rotation.x = THREE.MathUtils.lerp(legL.calf.rotation.x, lCfX, kBody);
  legR.calf.rotation.x = THREE.MathUtils.lerp(legR.calf.rotation.x, rCfX, kBody);
  legL.foot.rotation.x = THREE.MathUtils.lerp(legL.foot.rotation.x, lFootX, kBody);
  legR.foot.rotation.x = THREE.MathUtils.lerp(legR.foot.rotation.x, rFootX, kBody);

  const targetYaw = headYawOverride !== null
    ? headYawOverride
    : clamp(state.mouseNDC.x * 0.38, -0.38, 0.38);
  const targetPitch = clamp(-state.mouseNDC.y * 0.20, -0.20, 0.20) + headPitchOffset;

  neck.rotation.y = THREE.MathUtils.lerp(neck.rotation.y, targetYaw * 0.35, kBody);
  neck.rotation.x = THREE.MathUtils.lerp(neck.rotation.x, targetPitch * 0.30, kBody);
  head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, targetYaw * 0.65, kBody);
  head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetPitch * 0.70, kBody);
  head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, headRoll, kBody);

  leftEye.pupil.position.x = targetYaw * 0.010;
  rightEye.pupil.position.x = targetYaw * 0.010;

  // คำนวณ World Matrix และปรับแกน Y ของ pelvis/hips แบบไดนามิกให้ส้นและปลายเท้าแตะพื้นเวที (y = 0) พอดีตลอดช่วง Morph/ย่อเข่า
  root.updateWorldMatrix(true, true);

  const soleLocalY = -THREE.MathUtils.lerp(mannequin.normAnkleY, mannequin.maskAnkleY, m);
  const toeZ = THREE.MathUtils.lerp(0.088, 0.070, m);
  let minSoleY = Infinity;
  for (const footBone of [legL.foot, legR.foot]) {
    _footProbe.set(0, soleLocalY, -0.026).applyMatrix4(footBone.matrixWorld);
    if (_footProbe.y < minSoleY) minSoleY = _footProbe.y;
    _footProbe.set(0, soleLocalY, toeZ).applyMatrix4(footBone.matrixWorld);
    if (_footProbe.y < minSoleY) minSoleY = _footProbe.y;
  }
  if (Number.isFinite(minSoleY) && Math.abs(minSoleY) > 1e-6) {
    hips.position.y -= minSoleY;
    root.updateWorldMatrix(true, true);
  }

  // อัปเดตตำแหน่งหน้ากากไม้แข็งเมื่อถือในมือหรือลอยประกบใบหน้า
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

  // อัปเดตการดัดยืดเปลือกหน้ากากหุ้มศีรษะชิ้นเดียวตามตำแหน่งมือซ้ายและมือขวาจริง (Bilateral Elastic Stretch)
  if (state.shellVisible) {
    leftGrabSocket.getWorldPosition(_leftGrabLocal);
    rightGrabSocket.getWorldPosition(_rightGrabLocal);
    headAnchor.worldToLocal(_leftGrabLocal);
    headAnchor.worldToLocal(_rightGrabLocal);

    cranialShell.updateDeformation(
      _leftGrabLocal,
      _rightGrabLocal,
      state.shellBilateralPull,
      state.shellPeelForward,
      state.shellRubberInfuse
    );
  }
}

// ======================================================
// 9. ลูปแสดงผลหลัก 60 FPS (ใช้ performance.now แทน THREE.Clock ที่ Deprecated)
// ======================================================
let lastFrameMs = performance.now();

function animate() {
  requestAnimationFrame(animate);
  const nowMs = performance.now();
  const dt = Math.min((nowMs - lastFrameMs) * 0.001, 0.05);
  lastFrameMs = nowMs;
  const t = nowMs * 0.001;

  controls.update();

  if (mannequin) {
    updateTransformation(dt);
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    applyExpression();
    applySkeletonPoseAndMaskProp(t, dt);
  }

  renderer.render(scene, camera);
}

animate();
