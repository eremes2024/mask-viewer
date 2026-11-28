import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ======================================================
// 1. คลังข้อมูลตัวละครและบทพูดจังหวะสวม/ถอดหน้ากาก
// ======================================================
const LIPSTICK_PRESETS = {
  red: { id: 'red', label: 'แดงฉ่ำ', color: 0xb80f28, sheen: 0xff3355 },
  black: { id: 'black', label: 'ดำฉ่ำ', color: 0x090a0e, sheen: 0x2a2e3d },
  green: { id: 'green', label: 'เขียวเข้มฉ่ำ', color: 0x0a4a25, sheen: 0x1f8a4c }
};

const CHARACTERS = {
  // โครงสร้างแบบ Multi-Character: สามารถคัดลอกบล็อก 'nerd' เพื่อเพิ่มตัวละครใหม่ต่อท้ายได้ทันที
  nerd: {
    id: 'nerd',
    label: 'สาวเนิร์ด',
    hasGlasses: true,
    skinHex: '#f6ccb6',
    stockingHex: '#bf8860',
    hairHex: 0x1e191b,
    maskHairHex: 0x422618,
    suitBaseHex: '#d39a52',
    glassesHex: 0xc92a3e,
    hairStyleNormal: 'high_ponytail',
    normalBody: {
      // สรีระมนุษย์เพศหญิงธรรมชาติ สูง 155 ซม. ไหล่-รักแร้แนบลำตัวสมส่วน หน้าอกคัพ B ทรงหยดน้ำธรรมชาติคล้อยเล็กน้อย (Natural Modest B-Cup)
      lowerHipX: 0.150, lowerHipZ: 0.090, pelvisBackZ: 0.095,
      waistX: 0.113, waistZ: 0.082, waistBackZ: 0.081, chestBackZ: 0.079,
      chestX: 0.117, chestZ: 0.085,
      bellyDepth: 0.008, bellyWidth: 0.003, bellyY: 0.90,
      bustSize: 0.025, bustY: 1.132, bustDroop: 0.22,
      gluteDepth: 0.015, backArch: 0.008,
      thighOuter: 0.084, thighInner: 0.070, thighFront: 0.078, thighBack: 0.086,
      armScale: 0.94, legScale: 0.97
    },
    maskBody: {
      // สรีระสมส่วนเย้ายวนไร้รอยต่อ สูง 165 ซม. (เอวคอดหลังเว้ามนรับสะโพกและก้นกลมผายออกด้านข้าง + ต้นขา-น่อง-ข้อเท้าอิ่มสมดุล)
      lowerHipX: 0.204, lowerHipZ: 0.100, pelvisBackZ: 0.120,
      waistX: 0.112, waistZ: 0.084, waistBackZ: 0.058, chestBackZ: 0.082,
      chestX: 0.114, chestZ: 0.077,
      bellyDepth: 0.003, bellyWidth: 0.002, bellyY: 0.89,
      bustSize: 0.056, bustY: 1.132, bustDroop: 0.11,
      gluteDepth: 0.046, backArch: 0.032,
      thighOuter: 0.124, thighInner: 0.098, thighFront: 0.114, thighBack: 0.125,
      armScale: 1.04, legScale: 1.12
    },
    transformBeats: {
      liftResist: 'เดี๋ยวสิ... ทำไมมือฉันถึงขยับยกมันขึ้นมาเองแบบนี้ล่ะคะ?!',
      liftWilling: 'ทำไมรู้สึกเหมือนมันกำลังเรียกหาฉันเลยนะ... ลองดูสักหน่อยคงไม่เป็นไรหรอกมั้งคะ',
      woodGrowResist: 'ไม่นะ! มันรัดแน่นไปหมดเลย ใครก็ได้ช่วยดึงออกทีค่ะ!',
      woodGrowWilling: 'เดี๋ยวนะคะ... มันแน่นจนขยับไม่ได้เลย ถอดไม่ออกแล้ว!',
      pain: 'ร้อนวูบไปทั้งหน้าเลยค่ะ... หัวหมุนไปหมดแล้ว ทนไม่ไหวแล้วนะ!',
      moan: 'ความรู้สึกซู่ซ่านี่มันอะไรกันเนี่ย... วิเศษชะมัดเลย~',
      peelStart: 'สนุกพอหอมปากหอมคอแล้ว... ได้เวลากลับไปพักก่อนดีกว่าจ้ะ~',
      peelPull: 'ติดแน่นชะมัดเลยแฮะ... ยอมหลุดออกมาดีๆ สักทีสิ!'
    },
    transformSfx: {
      lift: 'วูบบบ~ ✨',
      woodGrow: 'กึก! กร๊อบแกร๊บ~ 🪵',
      pain: 'ซู่ห์ห์~ 💚',
      moan: 'วิ้งงง~ ✨',
      peelStart: 'หมับ! กึก~',
      peelPull: 'ยืดดดด~!!',
      snapOff: 'เพี๊ยะ!! 💥'
    }
  }
};

function createDefaultOutfitPieces() {
  return { suit: true, catsuit: false, stockings: true, shoes: true, glasses: true };
}

// เก็บสถานะแยกตามตัวละครอัตโนมัติจาก CHARACTERS
const charStates = Object.fromEntries(
  Object.keys(CHARACTERS).map((id) => [id, {
    form: 'normal',
    mood: 50,
    lipstick: 'red',
    outfitPieces: createDefaultOutfitPieces()
  }])
);

const state = {
  activeChar: 'nerd',
  form: 'normal',
  mood: 50,
  lipstick: 'red',          // 'red' | 'black' | 'green' (สีลิปสติกฉ่ำสำหรับร่างหน้ากาก)
  outfitPieces: createDefaultOutfitPieces(), // ควบคุมการถอด/ใส่ชุดแยกชิ้นและทั้งหมด
  outfitDrawerOpen: false,  // สถานะเปิด/ปิดเมนูป๊อปโอเวอร์ชุด
  actionsOpen: false,       // สถานะพับเก็บ/กางออกของแผงปุ่มโพสและตัวเลือกเสริม
  sceneDrawerOpen: false,   // สถานะเปิด/ปิดเมนูเลือกฉากละคร
  activePose: null,         // ท่าโพสที่กำลังค้างไว้ (null = ท่าพัก idle)
  morphCurrent: 0,          // 0 = ร่างปกติ, 1 = ร่างหน้ากาก
  faceMorphCurrent: 0,      // 0 = ผิวปกติ+ตาน้ำตาล, 1 = หน้ากากเขียวด้านเนียน+ลิปฉ่ำ+ตาแดงสดใส
  browsHidden: false,       // true ทันทีที่หน้ากากไม้ประกบและเข้าช่วงหน้าเขียว จนกว่าจะถอดกลับหน้าปกติเสร็จ
  glassesOpacity: 1,
  maskBlendToFace: 0,       // 0 = ถือในมือขวา, 1 = แนบบนใบหน้า
  shellVisible: false,
  shellWoodGrow: 0,         // 0 = เฉพาะแผ่นหน้ากากหน้า, 1 = เนื้อไม้งอกหุ้มเต็มกะโหลกหลังหัว
  shellRubberInfuse: 0,     // 0 = ผิวไม้, 1 = ซึมกลายเป็นหน้ากากสีเขียวด้านทั้งหัว
  shellPeelBackToFront: 0,  // 0 = คลุมเต็มหัว, 1 = ลอกจากหลังศีรษะยืดรั้งมาถึงขมับหน้า
  shellSnapToFront: 0,      // 0 = ยังรั้งอยู่กับมือ, 1 = ดีดรวบเข้าหาหน้าด้านหน้าแล้วหลุดออก
  maskPeelPhi: 1.25,        // ขอบเขตมุม uPhi บนกะโหลกที่ยังเป็นหน้าสีเขียว (1.25 = เขียวทั้งหัว, ลดลงเมื่อลอกจากหลังมาหน้า)
  isTransforming: false,
  transformDir: 1,          // 1 = สวมหน้ากาก, -1 = ถอดหน้ากาก
  transformTimer: 0,
  transformMode: 'willing',
  transformStoryMode: false,
  transformStoryBeats: null,
  onTransformComplete: null,
  beatStep: 0,
  currentAnim: 'idle',
  animTimer: 0,
  animDuration: 2.4,
  expression: 'neutral',
  responses: null,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0),
  sfxSideToggle: 1,
  speechSideToggle: -1,     // สลับฝั่งคำพูดลอยเหนือหัว ซ้าย (-1) <-> ขวา (+1)
  story: {
    active: false,
    sceneId: null,
    nodeId: null,
    flags: {}
  }
};

function clamp(x, a, b) {
  return x < a ? a : (x > b ? b : x);
}

function smoothstep01(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// ======================================================
// 2. เตรียมฉาก Three.js, กล้อง, Studio PMREM Environment และจัดแสง Cinematic Stage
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
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

// สร้าง Procedural Cinematic Studio Environment Map ผ่าน THREE.PMREMGenerator เพื่อให้ไนลอนเงา ยางลาเท็กซ์ และส้นสูงทองสะท้อนแสงคมชัดหรูหรา
(function setupProceduralStudioEnvironment() {
  const ew = 512, eh = 256;
  const envCanvas = document.createElement('canvas');
  envCanvas.width = ew;
  envCanvas.height = eh;
  const ectx = envCanvas.getContext('2d');

  const baseGrad = ectx.createLinearGradient(0, 0, 0, eh);
  baseGrad.addColorStop(0.00, '#fff4df');
  baseGrad.addColorStop(0.28, '#f0d8c2');
  baseGrad.addColorStop(0.54, '#8b7b82');
  baseGrad.addColorStop(0.80, '#463b42');
  baseGrad.addColorStop(1.00, '#262028');
  ectx.fillStyle = baseGrad;
  ectx.fillRect(0, 0, ew, eh);

  // แถบไฟสตูดิโอแนวตั้งและโคมสปอตไลต์โทนทองอุ่น ช่วยสร้างไฮไลต์ซาตินยาวต่อเนื่องบนถุงน่องไนลอนและหน้ากากยางเงา
  const softboxes = [
    { x: ew * 0.60, y: eh * 0.26, r: ew * 0.22, col: 'rgba(255, 244, 224, 0.94)' },
    { x: ew * 0.30, y: eh * 0.34, r: ew * 0.19, col: 'rgba(255, 232, 206, 0.72)' },
    { x: ew * 0.08, y: eh * 0.25, r: ew * 0.15, col: 'rgba(255, 214, 168, 0.76)' },
    { x: ew * 0.92, y: eh * 0.25, r: ew * 0.15, col: 'rgba(255, 214, 168, 0.76)' }
  ];
  for (const sb of softboxes) {
    const rg = ectx.createRadialGradient(sb.x, sb.y, 3, sb.x, sb.y, sb.r);
    rg.addColorStop(0, sb.col);
    rg.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ectx.fillStyle = rg;
    ectx.fillRect(0, 0, ew, eh);
  }

  // แถบสะท้อนแสงแนวตั้ง (Studio Specular Strip Cards) สำหรับไฮไลต์โลหะสีทองและไนลอนซาติน
  ectx.fillStyle = 'rgba(255, 248, 236, 0.55)';
  ectx.fillRect(ew * 0.54, eh * 0.08, ew * 0.035, eh * 0.52);
  ectx.fillStyle = 'rgba(255, 234, 204, 0.42)';
  ectx.fillRect(ew * 0.36, eh * 0.12, ew * 0.026, eh * 0.46);

  const equirectTex = new THREE.CanvasTexture(envCanvas);
  equirectTex.mapping = THREE.EquirectangularReflectionMapping;
  equirectTex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromEquirectangular(equirectTex);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.70;
  equirectTex.dispose();
  pmrem.dispose();
})();

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 1.05;
controls.maxDistance = 7.2;
controls.maxPolarAngle = Math.PI / 1.92;

// จัดระยะกล้องเริ่มต้นให้เห็นตัวละครเต็มตัว (155 ซม. -> 165 ซม.) ตั้งแต่รองเท้าบนพื้น (y = 0) ถึงศีรษะชัดเจนทั้งจอมือถือและคอม
(function setInitialCameraFraming() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  if (aspect < 0.75) {
    camera.position.set(0, 0.88, 5.15);
    controls.target.set(0, 0.78, 0);
  } else if (aspect < 1.1) {
    camera.position.set(0, 0.92, 4.62);
    controls.target.set(0, 0.81, 0);
  } else {
    camera.position.set(0, 0.95, 4.25);
    controls.target.set(0, 0.84, 0);
  }
  controls.update();
})();

scene.add(new THREE.AmbientLight(0xfff1e4, 0.34));

const KEY_LIGHT_POS = new THREE.Vector3(2.2, 4.1, 3.1);
const keyLight = new THREE.DirectionalLight(0xfff1de, 1.44);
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

// แท่นเวทีกลมสไตล์ Cinematic Game Stage พร้อมวงแสงสปอตไลต์โทนทองอุ่นด้านบน
const stageTopCanvas = document.createElement('canvas');
stageTopCanvas.width = 512;
stageTopCanvas.height = 512;
const stCtx = stageTopCanvas.getContext('2d');
const stGrad = stCtx.createRadialGradient(256, 256, 18, 256, 256, 256);
stGrad.addColorStop(0.00, '#b99368');
stGrad.addColorStop(0.38, '#96734e');
stGrad.addColorStop(0.72, '#5c4634');
stGrad.addColorStop(0.94, '#2d2524');
stGrad.addColorStop(1.00, '#1c181b');
stCtx.fillStyle = stGrad;
stCtx.fillRect(0, 0, 512, 512);
const stageTopTex = new THREE.CanvasTexture(stageTopCanvas);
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

// ======================================================
// 3. ตัวสร้าง Texture ไร้รอยต่อ (ลายเสือดาว Rosette คมชัดสมจริง + ลายไม้เก่ามีร่องลึก)
// ======================================================
function createTileableLeopardTexture(baseHex) {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // พื้นผ้ายืดสีทองอำพันอุ่นไล่เฉดละเอียด
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // วาดดอกลายเสือดาวแบบ Multi-lobed Rosettes + จุดแซมเล็กๆ ซ้ำขอบ 3x3 เพื่อให้ไร้รอยต่อรอบตัว 100%
  for (let i = 0; i < 420; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const isSmallSpot = rand() < 0.24;
    const r = isSmallSpot ? (2.4 + rand() * 2.6) : (4.2 + rand() * 5.2);
    const aspect = 0.76 + rand() * 0.30;
    const rot = rand() * Math.PI * 2;
    const lobeCount = 3 + ((rand() * 2) | 0);
    const gapAng = rand() * Math.PI * 2;

    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -28 || px > W + 28 || py < -28 || py > H + 28) continue;

        if (isSmallSpot) {
          ctx.fillStyle = '#1b0f08';
          ctx.beginPath();
          ctx.ellipse(px, py, r, r * aspect, rot, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // ใจกลางดอกสีน้ำตาลทองอำพันเข้ม
          ctx.fillStyle = '#8d511f';
          ctx.beginPath();
          ctx.ellipse(px, py, r * 0.72, r * aspect * 0.68, rot, 0, Math.PI * 2);
          ctx.fill();

          // กลีบขอบดำเข้มล้อมรอบเป็นรูปตัว C / ดอกเสือดาวแท้
          ctx.fillStyle = '#170c06';
          for (let lb = 0; lb < lobeCount; lb++) {
            const a = gapAng + 0.55 + (lb / lobeCount) * Math.PI * 1.65;
            const lx = px + Math.cos(a) * r * 0.62;
            const ly = py + Math.sin(a) * r * aspect * 0.62;
            ctx.beginPath();
            ctx.ellipse(lx, ly, r * 0.48, r * 0.30, a + Math.PI * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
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
    // ส่วนบนรับหน้าผากและโหนกแก้ม ส่วนล่างเรียวโค้งมนรับคางที่ได้สัดส่วนศีรษะมนุษย์จริง
    const widthScale = sy >= 0
      ? 0.073 + 0.003 * Math.sin(sy * Math.PI * 0.5)
      : 0.073 - 0.025 * Math.pow(-sy, 1.18);
    const x = Math.cos(a) * widthScale;
    const y = sy * 0.105 - 0.004;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // เจาะช่องตาซ้าย-ขวาพอดีระดับสายตาของใบหน้าที่เรียวขึ้น (y = +0.014, x = +-0.0345)
  for (const side of [-1, 1]) {
    const eyeHole = new THREE.Path();
    const cx = side * 0.0345;
    const cy = 0.014;
    const rx = 0.0178;
    const ry = 0.0098;
    const tilt = side * 0.055;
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

  // เจาะช่องปากกลวงขนาดกะทัดรัด (y = -0.052)
  const mouthHole = new THREE.Path();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = Math.cos(a) * 0.0130;
    const py = -0.052 + Math.sin(a) * 0.0062;
    if (i === 0) mouthHole.moveTo(px, py);
    else mouthHole.lineTo(px, py);
  }
  shape.holes.push(mouthHole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0026,
    bevelSize: 0.0022,
    bevelSegments: 2,
    curveSegments: 48
  });

  // ดัดความโค้ง 3 มิติให้โอบรับรูปหน้าเรียว + สันจมูกและโหนกคิ้วละมุน + คำนวณ UV ลายไม้
  const pos = geom.attributes.position;
  const uvs = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) - 0.005;

    const noseBridge = Math.exp(-Math.pow(x / 0.0155, 2)) * Math.exp(-Math.pow((y + 0.010) / 0.034, 2)) * 0.0165;
    const browRidge = Math.exp(-Math.pow((y - 0.034) / 0.015, 2)) * Math.exp(-Math.pow(x / 0.058, 2)) * 0.0038;
    const dishCurve = -(x * x) * 3.85 - (y * y) * 0.72;

    pos.setXYZ(i, x, y, z + dishCurve + noseBridge + browRidge);
    uvs.setXY(i, x / 0.16 + 0.5, y / 0.23 + 0.5);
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
  const glowEyeGeo = new THREE.PlaneGeometry(0.032, 0.017);
  const glowL = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowL.position.set(-0.0345, 0.014, -0.006);
  const glowR = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowR.position.set(0.0345, 0.014, -0.006);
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

// 1) สร้าง Procedural Texture รอยสิวและจุดแดง/รอยดำจางๆ บนใบหน้าเฉพาะร่างปกติ (จางหายเมื่อ morph -> 1)
function createFacialAcneBlemishTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 24681;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function toPxX(fx) {
    return ((fx + 0.088) / 0.176) * S;
  }
  function toPxY(fy) {
    // Canvas y=0 คือด้านบน (fy = +0.086), y=S คือด้านล่าง (fy = -0.106)
    return ((0.086 - fy) / 0.192) * S;
  }

  function paintSoftSpot(fx, fy, radiusM, innerCol, midCol, aspect = 1.0, rot = 0.0) {
    const px = toPxX(fx);
    const py = toPxY(fy);
    const rPx = Math.max(1.8, (radiusM / 0.176) * S);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(1.0, aspect);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rPx);
    g.addColorStop(0.0, innerCol);
    g.addColorStop(0.45, midCol);
    g.addColorStop(1.0, 'rgba(165, 95, 88, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // รอยสิวอักเสบเล็กๆ โทนชมพูอมแดงธรรมชาติบริเวณแก้ม หน้าผาก และคาง (ปริมาณพอเหมาะ ไม่รก)
  const activeSpots = [
    [-0.044, -0.012, 0.0026, 0.36],
    [-0.035, -0.026, 0.0021, 0.30],
    [0.041, -0.008, 0.0025, 0.35],
    [0.049, -0.023, 0.0022, 0.31],
    [-0.021, 0.038, 0.0022, 0.28],
    [0.016, 0.043, 0.0020, 0.27],
    [-0.011, -0.074, 0.0023, 0.30],
    [0.014, -0.068, 0.0019, 0.26]
  ];
  for (const [fx, fy, rad, a] of activeSpots) {
    paintSoftSpot(
      fx, fy, rad * 1.45,
      `rgba(186, 72, 70, ${(a * 0.65).toFixed(3)})`,
      `rgba(204, 98, 92, ${(a * 0.32).toFixed(3)})`
    );
    paintSoftSpot(
      fx, fy, rad * 0.62,
      `rgba(166, 56, 56, ${a.toFixed(3)})`,
      `rgba(188, 78, 74, ${(a * 0.45).toFixed(3)})`
    );
  }

  // จุดแดงจางๆ และรอยดำสิวเก่าจางๆ กระจายตามแก้ม ขมับ กรอบกราม และหน้าผากอย่างเป็นธรรมชาติ
  const Zones = [
    { x0: -0.058, x1: -0.024, y0: -0.038, y1: 0.003, count: 6 },
    { x0: 0.024, x1: 0.058, y0: -0.038, y1: 0.003, count: 6 },
    { x0: -0.038, x1: 0.038, y0: 0.031, y1: 0.052, count: 4 },
    { x0: -0.028, x1: 0.028, y0: -0.086, y1: -0.066, count: 3 }
  ];
  for (const z of Zones) {
    for (let i = 0; i < z.count; i++) {
      const fx = z.x0 + rnd() * (z.x1 - z.x0);
      const fy = z.y0 + rnd() * (z.y1 - z.y0);
      const rad = 0.0013 + rnd() * 0.0014;
      const isBrownish = rnd() > 0.42;
      const alpha = 0.16 + rnd() * 0.13;
      const aspect = 0.78 + rnd() * 0.36;
      const rot = rnd() * Math.PI;
      if (isBrownish) {
        paintSoftSpot(
          fx, fy, rad,
          `rgba(116, 74, 64, ${alpha.toFixed(3)})`,
          `rgba(136, 90, 78, ${(alpha * 0.48).toFixed(3)})`,
          aspect, rot
        );
      } else {
        paintSoftSpot(
          fx, fy, rad,
          `rgba(176, 84, 80, ${alpha.toFixed(3)})`,
          `rgba(192, 104, 96, ${(alpha * 0.45).toFixed(3)})`,
          aspect, rot
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// 2) สร้าง Procedural Texture รอยสิวและจุดแดง/น้ำตาลบนแผ่นหลังช่วงบนและกลางหลังเฉพาะร่างปกติ (คมชัดมีมิติผิว)
function createBackAcneScarsTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 67891;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // พิกัด UV แผ่นหลัง: u = x in [-0.175, +0.175], v = y in [0.90, 1.28]
  // วาดรอยสิว/รอยแดง-น้ำตาลธรรมชาติกระจายช่วงบ่าหลัง สะบัก และกลางหลังให้มองเห็นชัดเจนในมุมกล้องด้านหลัง
  for (let i = 0; i < 54; i++) {
    const isUpperBack = i < 34;
    const bx = (rnd() * 2 - 1) * (isUpperBack ? 0.132 : 0.092);
    const by = isUpperBack
      ? (1.095 + rnd() * 0.150)
      : (0.935 + rnd() * 0.160);

    const px = ((bx + 0.175) / 0.350) * S;
    const py = ((1.28 - by) / 0.380) * S;
    const rPx = 3.2 + rnd() * 4.6;
    const alpha = 0.36 + rnd() * 0.34;
    const kind = rnd();
    const aspect = 0.72 + rnd() * 0.44;
    const rot = rnd() * Math.PI;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(1.0, aspect);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rPx);
    if (kind > 0.46) {
      // รอยสิวเก่าสีน้ำตาลอมแดงชัดเจน
      g.addColorStop(0.0, `rgba(98, 52, 44, ${alpha.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(128, 72, 62, ${(alpha * 0.62).toFixed(3)})`);
    } else if (kind > 0.18) {
      // จุดแดงอักเสบจางๆ ตามธรรมชาติ
      g.addColorStop(0.0, `rgba(154, 56, 54, ${(alpha * 0.96).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(176, 84, 78, ${(alpha * 0.56).toFixed(3)})`);
    } else {
      // หัวสิวขนาดเล็กมีแกนเข้มชัดเพิ่มมิติผิว
      g.addColorStop(0.0, `rgba(138, 38, 40, ${Math.min(0.84, alpha * 1.15).toFixed(3)})`);
      g.addColorStop(0.32, `rgba(172, 68, 66, ${(alpha * 0.72).toFixed(3)})`);
      g.addColorStop(0.70, `rgba(190, 102, 92, ${(alpha * 0.30).toFixed(3)})`);
    }
    g.addColorStop(1.0, 'rgba(135, 82, 72, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

// 3A) สร้าง Procedural Tileable Texture ขนหน้าแข้งเส้นละเอียดแต่หนาแน่นคมชัดแบบผู้หญิงขนดกเฉพาะร่างปกติ (ฝังบนชั้นผิวจริง)
function createFeminineLegHairTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  let seed = 13579;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // วาดเส้นขนเรียวคมเรียงตัวชี้ลงตามแนวธรรมชาติของหน้าแข้งและน่อง (ซ้ำขอบ 3x3 ไร้รอยต่อ) มองเห็นชัดเจนในระยะกล้องปกติ
  const hairCount = 620;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 22 + rnd() * 24;
    const tilt = (rnd() - 0.5) * 0.44;
    const bend = (rnd() - 0.5) * 4.8;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.42 + rnd() * 0.36;
    const rootW = 1.10 + rnd() * 0.78;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -52 || sx > S + 52 || sy < -52 || sy > S + 52) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(28, 19, 17, ${(alpha * 0.72).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(22, 14, 13, ${alpha.toFixed(3)})`);
        g.addColorStop(0.75, `rgba(34, 24, 21, ${(alpha * 0.48).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(36, 26, 22, 0.0)');

        ctx.strokeStyle = g;
        ctx.lineWidth = rootW;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + dx * 0.5 + bend, sy + dy * 0.5, sx + dx, sy + dy);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// 3B) สร้าง Procedural Tileable Texture ขนแขนละเอียดโทนเดียวกับขนหน้าแข้งสำหรับท่อนแขนด้านนอก/แขนล่างเฉพาะร่างปกติ
function createFeminineArmHairTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  let seed = 24683;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const hairCount = 460;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 18 + rnd() * 20;
    const tilt = 0.22 + (rnd() - 0.5) * 0.46; // ลู่เฉียงตามแนวท่อนแขนด้านนอกลงสู่ข้อมือ
    const bend = (rnd() - 0.5) * 3.6;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.34 + rnd() * 0.30;
    const rootW = 0.90 + rnd() * 0.62;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -48 || sx > S + 48 || sy < -48 || sy > S + 48) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(34, 24, 21, ${(alpha * 0.68).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(28, 19, 17, ${alpha.toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(38, 28, 24, 0.0)');

        ctx.strokeStyle = g;
        ctx.lineWidth = rootW;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + dx * 0.5 + bend, sy + dy * 0.5, sx + dx, sy + dy);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// 4) สร้าง Procedural Texture ขนลับสีเข้มดกหนาเป็นธรรมชาติบริเวณหัวหน่าวสำหรับร่างปกติ (Feathered Alpha 0% รอบนอก ไร้กรอบสี่เหลี่ยม 100%)
function createPubicHairTextures() {
  const S = 512;
  const baseC = document.createElement('canvas');
  baseC.width = S;
  baseC.height = S;
  const bCtx = baseC.getContext('2d');
  bCtx.clearRect(0, 0, S, S);
  bCtx.lineCap = 'round';

  const shellC = document.createElement('canvas');
  shellC.width = S;
  shellC.height = S;
  const sCtx = shellC.getContext('2d');
  sCtx.clearRect(0, 0, S, S);
  sCtx.lineCap = 'round';

  let seed = 97531;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // ขอบเขตสามเหลี่ยมหัวหน่าวแบบผู้หญิงธรรมชาติที่เบลนด์ขอบเป็น Alpha 0% สนิทห่างจากขอบ Canvas ทุกด้าน (>= 12%)
  function evalEscutcheonDensity(u, cy) {
    const dyTop = (cy - 0.24) / 0.58; // 0 = ขอบบนหัวหน่าว, 1 = ปลายล่างเข้าสู่ร่องรัก
    if (dyTop <= 0.0 || dyTop >= 1.0) return 0.0;
    const topSoft = smoothstep01(dyTop / 0.22);
    const botSoft = 1.0 - smoothstep01((dyTop - 0.78) / 0.22);
    const halfWidth = THREE.MathUtils.lerp(0.28, 0.068, Math.pow(clamp(dyTop, 0, 1), 0.78));
    const ax = Math.abs(u - 0.5);
    const sideSoft = 1.0 - smoothstep01((ax - halfWidth * 0.56) / Math.max(0.045, halfWidth * 0.44));
    return topSoft * botSoft * sideSoft;
  }

  // เงาพื้นรูขุมขนหนานุ่มด้านในพร้อมขอบเฟดอ่อนลงเป็น 0% รอบนอก
  const coreImg = bCtx.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    const cy = py / S;
    for (let px = 0; px < S; px++) {
      const u = px / S;
      const dens = evalEscutcheonDensity(u, cy);
      if (dens <= 0.002) continue;
      const idx = (py * S + px) * 4;
      coreImg.data[idx] = 24;
      coreImg.data[idx + 1] = 18;
      coreImg.data[idx + 2] = 20;
      coreImg.data[idx + 3] = Math.round(clamp(Math.pow(dens, 1.35) * 0.80, 0, 1) * 255);
    }
  }
  bCtx.putImageData(coreImg, 0, 0);

  // วาดเส้นขนหยักศกโค้งฟูธรรมชาติเฉพาะภายในเขต Feathered Escutcheon (ห้ามล้ำใกล้ขอบภาพ)
  for (let i = 0; i < 1650; i++) {
    const u = 0.16 + rnd() * 0.68;
    const cy = 0.22 + rnd() * 0.62;
    const dens = evalEscutcheonDensity(u, cy);
    if (dens < 0.05 || rnd() > dens * 1.15) continue;

    const sx = u * S;
    const sy = cy * S;
    const len = (12 + rnd() * 20) * (0.55 + 0.45 * dens);
    const inwardBias = (0.5 - u) * 0.92;
    const ang = inwardBias + (rnd() - 0.5) * 1.25;
    const curl1X = (rnd() - 0.5) * 12;
    const curl1Y = len * 0.36 + (rnd() - 0.5) * 5;
    const curl2X = -curl1X * 0.72 + (rnd() - 0.5) * 9;
    const curl2Y = len * 0.70 + (rnd() - 0.5) * 5;
    const endX = clamp(sx + Math.sin(ang) * len, S * 0.12, S * 0.88);
    const endY = clamp(sy + Math.cos(ang) * len * 0.86, S * 0.16, S * 0.88);

    const shade = 14 + ((rnd() * 22) | 0);
    const alphaBase = (0.42 + rnd() * 0.46) * Math.min(1.0, dens * 1.35);
    bCtx.strokeStyle = `rgba(${shade + 4}, ${shade}, ${shade + 2}, ${alphaBase.toFixed(3)})`;
    bCtx.lineWidth = 1.0 + rnd() * 1.30;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.bezierCurveTo(sx + curl1X, sy + curl1Y, sx + curl2X, sy + curl2Y, endX, endY);
    bCtx.stroke();

    if (dens > 0.14 && i % 2 === 0) {
      const shellReach = clamp((0.35 + rnd() * 0.65) * Math.pow(dens, 0.65), 0.12, 1.0);
      const sShade = 16 + ((rnd() * 26) | 0);
      sCtx.strokeStyle = `rgba(${sShade + 5}, ${sShade + 1}, ${sShade + 3}, ${shellReach.toFixed(3)})`;
      sCtx.lineWidth = 1.15 + rnd() * 1.40;
      sCtx.beginPath();
      sCtx.moveTo(sx, sy);
      sCtx.bezierCurveTo(sx + curl1X * 1.10, sy + curl1Y, sx + curl2X * 1.10, sy + curl2Y, endX, endY);
      sCtx.stroke();
    }
  }

  const baseMap = new THREE.CanvasTexture(baseC);
  baseMap.colorSpace = THREE.SRGBColorSpace;
  baseMap.wrapS = baseMap.wrapT = THREE.ClampToEdgeWrapping;

  const shellMap = new THREE.CanvasTexture(shellC);
  shellMap.colorSpace = THREE.SRGBColorSpace;
  shellMap.wrapS = shellMap.wrapT = THREE.ClampToEdgeWrapping;

  return { baseMap, shellMap };
}

// 5) สร้าง Procedural Canvas Texture มิติกายวิภาคใบหน้า (R = Anatomical AO, G = Soft Rosy Blush, B = Facial Roughness Variation)
// เติมเงาอ่อนตามเบ้าตา ใต้คิ้ว ข้างสัน/ปีกจมูก ร่องเหนือปาก ใต้ริมฝีปากล่าง ใต้โหนกแก้ม และใต้แนวกราม ทำงานร่วมกับ PBR + SSS และหน้ากากยางด้านสนิท
function createFaceAnatomyTextures() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const data = img.data;

  // พิกัด local ใบหน้า: fx ใน [-0.105, +0.105], fy ใน [-0.125, +0.115]
  // Canvas py=0 คือบนสุด (fy=+0.115) -> WebGL v=1.0, py=S-1 คือล่างสุด (fy=-0.125) -> WebGL v=0.0
  for (let py = 0; py < S; py++) {
    const fy = 0.115 - (py / (S - 1)) * 0.240;
    for (let px = 0; px < S; px++) {
      const fx = -0.105 + (px / (S - 1)) * 0.210;
      const ax = Math.abs(fx);

      // 1. Anatomical AO (0 = เงาเข้มสุด, 1 = สว่างสะอาด)
      let aoDip = 0.0;
      // เบ้าตาและร่องพับเปลือกตาบน-ใต้คิ้ว
      const eyeSocket = Math.exp(-Math.pow((ax - 0.0345) / 0.0205, 2) - Math.pow((fy - 0.0150) / 0.0145, 2));
      const underBrow = Math.exp(-Math.pow((ax - 0.0340) / 0.0235, 2) - Math.pow((fy - 0.0285) / 0.0082, 2));
      const innerCanthus = Math.exp(-Math.pow((ax - 0.0155) / 0.0085, 2) - Math.pow((fy - 0.0145) / 0.0110, 2));
      aoDip += 0.28 * eyeSocket + 0.20 * underBrow + 0.22 * innerCanthus;

      // ข้างสันจมูก ปีกจมูก รูจมูก และเงาใต้ปลายจมูก
      const noseSide = Math.exp(-Math.pow((ax - 0.0098) / 0.0046, 2))
        * smoothstep01((0.022 - fy) / 0.010) * (1.0 - smoothstep01((-0.018 - fy) / 0.008));
      const alarCrease = Math.exp(-Math.pow((ax - 0.0132) / 0.0044, 2) - Math.pow((fy + 0.0195) / 0.0056, 2));
      const underNose = Math.exp(-Math.pow(ax / 0.0125, 2) - Math.pow((fy + 0.0242) / 0.0046, 2));
      aoDip += 0.16 * noseSide + 0.28 * alarCrease + 0.26 * underNose;

      // ร่องเหนือริมฝีปาก (Philtrum) และรอยเว้าใต้ริมฝีปากล่าง (Soft Mentolabial Crease — ละมุนไม่บุ๋มลึก)
      const philtrumAO = Math.exp(-Math.pow(ax / 0.0036, 2) - Math.pow((fy + 0.0320) / 0.0068, 2));
      const underLipAO = Math.exp(-Math.pow(ax / 0.0195, 2) - Math.pow((fy + 0.0650) / 0.0078, 2));
      const mouthCornerAO = Math.exp(-Math.pow((ax - 0.0235) / 0.0055, 2) - Math.pow((fy + 0.0492) / 0.0048, 2));
      aoDip += 0.12 * philtrumAO + 0.11 * underLipAO + 0.18 * mouthCornerAO;

      // เงาอ่อนใต้โหนกแก้ม (Sub-malar Hollow) และแนวใต้สันกราม/ใต้คาง
      const subMalarAO = Math.exp(-Math.pow((ax - 0.056) / 0.0185, 2) - Math.pow((fy + 0.028) / 0.0175, 2));
      const jawLineY = -0.104 + 0.044 * smoothstep01((ax - 0.014) / 0.068);
      const underJawAO = Math.exp(-Math.pow((fy - jawLineY) / 0.0115, 2))
        * (1.0 - smoothstep01((ax - 0.072) / 0.020));
      aoDip += 0.15 * subMalarAO + 0.24 * underJawAO;

      const aoVal = clamp(1.0 - aoDip * 0.85, 0.35, 1.0);

      // 2. โทนอมชมพูระเรื่อธรรมชาติเฉพาะร่างปกติ (แก้มโหนกแก้ม + ปลายจมูก + ติ่งคางเบาๆ)
      const cheekBlush = Math.exp(-Math.pow((ax - 0.0455) / 0.0215, 2) - Math.pow((fy + 0.0085) / 0.0155, 2));
      const noseTipBlush = Math.exp(-Math.pow(ax / 0.0095, 2) - Math.pow((fy + 0.0155) / 0.0075, 2));
      const chinBlush = Math.exp(-Math.pow(ax / 0.0160, 2) - Math.pow((fy + 0.090) / 0.0110, 2));
      const blushVal = clamp(cheekBlush * 0.85 + noseTipBlush * 0.42 + chinBlush * 0.18, 0.0, 1.0);

      // 3. Facial Roughness Variation (ต่ำลงเล็กน้อยที่โหนกแก้ม สัน/ปลายจมูก หน้าผาก และด้านขึ้นในซอกเบ้าตา/ข้างกราม)
      const cheekGlow = Math.exp(-Math.pow((ax - 0.047) / 0.018, 2) - Math.pow((fy + 0.003) / 0.013, 2));
      const tZoneGlow = Math.exp(-Math.pow(ax / 0.012, 2) - Math.pow((fy - 0.002) / 0.024, 2))
        + 0.65 * Math.exp(-Math.pow(ax / 0.028, 2) - Math.pow((fy - 0.056) / 0.018, 2));
      const roughVal = clamp(0.54 - 0.14 * cheekGlow - 0.12 * tZoneGlow + 0.16 * (1.0 - aoVal), 0.24, 0.84);

      const idx = (py * S + px) * 4;
      data[idx] = Math.round(aoVal * 255);
      data[idx + 1] = Math.round(blushVal * 255);
      data[idx + 2] = Math.round(roughVal * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

// 6) สร้าง Procedural Canvas Texture ขนรักแร้แบบผู้หญิง (เส้นละเอียดอ่อนนุ่มกระจายตามแอ่งรักแร้ เฟดขอบโปร่งใส 0% ไร้กรอบ — แสดงเฉพาะร่างปกติ)
function createFeminineUnderarmHairTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 88421;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // เงารากขนอ่อนๆ ในแอ่งรักแร้ทรงรีละมุน (เฟดขอบโปร่งใสสมบูรณ์)
  const bgGrad = ctx.createRadialGradient(S * 0.50, S * 0.50, 6, S * 0.50, S * 0.50, S * 0.42);
  bgGrad.addColorStop(0.0, 'rgba(34, 24, 21, 0.24)');
  bgGrad.addColorStop(0.55, 'rgba(38, 27, 24, 0.12)');
  bgGrad.addColorStop(1.0, 'rgba(38, 27, 24, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.ellipse(S * 0.50, S * 0.50, S * 0.34, S * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // เส้นขนรักแร้ผู้หญิงโค้งอ่อนช้อยเรียงตัวตามร่องรักแร้ (หนาแน่นกลางแอ่งแล้วค่อยๆ บางโปร่งรอบขอบ)
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.62);
    const nx = Math.cos(ang) * rad;
    const ny = Math.sin(ang) * rad;
    const sx = S * (0.50 + nx * 0.31);
    const sy = S * (0.50 + ny * 0.39);
    const dens = Math.max(0, 1.0 - rad * rad);
    if (dens < 0.06) continue;

    // โค้งลงเล็กน้อยและแยกตามแนวแอ่งรักแร้
    const len = (7 + rnd() * 13) * (0.55 + 0.45 * dens);
    const dirAng = (ny < 0 ? Math.PI * 0.42 : Math.PI * 0.58) + nx * 0.45 + (rnd() - 0.5) * 0.95;
    const curl = (rnd() - 0.5) * 7.5;
    const ex = sx + Math.cos(dirAng) * len;
    const ey = sy + Math.sin(dirAng) * len;
    const mx = (sx + ex) * 0.5 + curl;
    const my = (sy + ey) * 0.5 + (rnd() - 0.5) * 4.5;

    const shade = 20 + ((rnd() * 24) | 0);
    const alpha = clamp((0.26 + rnd() * 0.52) * Math.pow(dens, 0.55), 0.05, 0.80);
    ctx.strokeStyle = `rgba(${shade + 8}, ${shade + 2}, ${shade}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.75 + rnd() * 0.95;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

const skinMicroTex = createSkinMicroGrainTexture();
const faceAnatomyTex = createFaceAnatomyTextures();
const facialAcneTex = createFacialAcneBlemishTexture();
const backAcneTex = createBackAcneScarsTexture();
const feminineLegHairTex = createFeminineLegHairTexture();
const feminineArmHairTex = createFeminineArmHairTexture();
const feminineUnderarmHairTex = createFeminineUnderarmHairTexture();
const pubicHairTex = createPubicHairTextures();
const KEY_LIGHT_DIR_NORM = KEY_LIGHT_POS.clone().normalize();

// เพิ่ม Fake Subsurface Scattering (Wrap Diffuse + โทนอุ่นพีชอมแดงตรงรอยต่อแสง-เงา) ให้วัสดุผิวกายและนิ้ว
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

// วัสดุผิวศีรษะและใบหน้า:
// - ร่างปกติ: ผิวหนัง PBR + Fake SSS + Procedural Anatomical AO / Rosy Blush / Roughness Map + รอยสิวธรรมชาติ
// - ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness = 1.0, specular = 0, envMap = 0) + Soft Diffuse + Subtle AO
// - จบคมกริบบริเวณแนวกรามและใต้คาง (Zero Neck Bleed — ลำคอบน bodySkinnedMesh เป็นผิวมนุษย์พร้อม SSS 100%)
function enhanceFaceMaterialWithPeelAndSSS(mat, faceUniforms, cacheTag) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.uniforms.uMaskPeelPhi = faceUniforms.uMaskPeelPhi;
    shader.uniforms.uMouthOpenCut = faceUniforms.uMouthOpenCut;
    shader.uniforms.uSkinCol = faceUniforms.uSkinCol;
    shader.uniforms.uMaskCol = faceUniforms.uMaskCol;
    shader.uniforms.uFacialAcneMap = faceUniforms.uFacialAcneMap;
    shader.uniforms.uFaceAnatomyMap = faceUniforms.uFaceAnatomyMap;
    shader.uniforms.uHeadCenterW = faceUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = faceUniforms.uHeadForwardW;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vFaceLocalPos = transformed;
        vFaceWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFaceMorph;
        uniform float uMaskPeelPhi;
        uniform float uMouthOpenCut;
        uniform vec3 uSkinCol;
        uniform vec3 uMaskCol;
        uniform sampler2D uFacialAcneMap;
        uniform sampler2D uFaceAnatomyMap;
        uniform vec3 uHeadCenterW;
        uniform vec3 uHeadForwardW;
        uniform vec3 uKeyDirWorld;
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;
        float vLocalMaskFactor;
        float vAcneRoughBoost;
        float vFaceRoughTarget;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // แยกเมชกะโหลกหลัก (length > 0.075) ออกจากใบหู/เปลือกตาที่แชร์ faceMat ร่วมกัน เพื่อให้พิกัด UV ใบหน้าตรง 100%
        float isMainHeadMesh = smoothstep(0.050, 0.075, length(vFaceLocalPos));

        // เปิดช่องปากด้านในเฉพาะบริเวณที่ซ่อนอยู่หลังริมฝีปาก 3D เพื่อให้มองเห็นโพรงปาก ฟัน และลิ้น 3D มีมิติลึกจริง
        if (uMouthOpenCut > 0.5 && isMainHeadMesh > 0.5 && vFaceLocalPos.z > 0.068) {
          float cutRx = mix(0.0148, 0.0196, uFaceMorph);
          float cutRy = mix(0.0042, 0.0068, uFaceMorph);
          float mArcY = -0.0498 + 0.0022 * pow(vFaceLocalPos.x / max(0.014, cutRx), 2.0);
          vec2 mOpen = vec2(vFaceLocalPos.x / cutRx, (vFaceLocalPos.y - mArcY) / cutRy);
          if (dot(mOpen, mOpen) < 1.0) discard;
        }

        vec3 relHeadDir = normalize(vFaceWorldPos - uHeadCenterW);
        float headPhi = acos(clamp(dot(relHeadDir, normalize(uHeadForwardW)), -1.0, 1.0)) / 3.14159265;
        float frontKeep = smoothstep(uMaskPeelPhi + 0.035, uMaskPeelPhi - 0.035, headPhi);
        vLocalMaskFactor = uFaceMorph * frontKeep;

        // สุ่ม Procedural Facial Anatomy Map (AO ตามซอกกายวิภาค + แก้มชมพูระเรื่อ + Roughness Variation)
        float faceFrontCov = smoothstep(-0.025, 0.055, vFaceLocalPos.z) * isMainHeadMesh;
        vec2 anatUV = vec2(
          (vFaceLocalPos.x + 0.105) / 0.210,
          (vFaceLocalPos.y + 0.125) / 0.240
        );
        float inAnat = step(0.005, anatUV.x) * step(anatUV.x, 0.995) * step(0.005, anatUV.y) * step(anatUV.y, 0.995) * faceFrontCov;
        vec3 anatSample = texture2D(uFaceAnatomyMap, clamp(anatUV, 0.0, 1.0)).rgb;
        float anatAO = mix(1.0, anatSample.r, inAnat);
        float anatBlush = anatSample.g * inAnat;
        float anatRough = mix(0.54, anatSample.b, inAnat);

        // ร่างปกติ: ปล่อย AO บริเวณใต้คาง/แนวกรามให้โปร่งใส 100% เพื่อให้หัวกับคอเป็นสีผิวเดียวกันสนิท (คงมิติเงาใต้กรามในร่างหน้ากาก)
        float underChinShade = smoothstep(-0.092, -0.116, vFaceLocalPos.y) * smoothstep(-0.045, 0.065, vFaceLocalPos.z) * isMainHeadMesh;
        float normAnatAO = mix(anatAO, 1.0, smoothstep(-0.050, -0.092, vFaceLocalPos.y));
        anatAO = min(anatAO, 1.0 - 0.22 * underChinShade);

        // ร่างปกติ: ผิวหนังสีเดียวกับลำคอและร่างกาย 100% พร้อมเงาซอกกายวิภาคอ่อนละมุนและแก้มชมพูระเรื่อธรรมชาติ
        vAcneRoughBoost = 0.0;
        vec3 normalFaceSkin = mix(uSkinCol * vec3(0.88, 0.78, 0.75), uSkinCol, mix(1.0, normAnatAO, 0.32));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(1.02, 0.84, 0.82), anatBlush * 0.26);

        float faceFrontMask = smoothstep(0.035, 0.085, vFaceLocalPos.z)
                            * (1.0 - smoothstep(0.074, 0.086, abs(vFaceLocalPos.x))) * isMainHeadMesh;
        float acneFade = (1.0 - smoothstep(0.0, 0.80, uFaceMorph)) * (1.0 - vLocalMaskFactor) * faceFrontMask;
        if (acneFade > 0.005) {
          vec2 acneUV = vec2(
            (vFaceLocalPos.x + 0.088) / 0.176,
            (vFaceLocalPos.y + 0.106) / 0.192
          );
          if (acneUV.x > 0.01 && acneUV.x < 0.99 && acneUV.y > 0.01 && acneUV.y < 0.99) {
            float eyeExclL = exp(-pow((vFaceLocalPos.x + 0.0345) / 0.023, 2.0) - pow((vFaceLocalPos.y - 0.014) / 0.015, 2.0));
            float eyeExclR = exp(-pow((vFaceLocalPos.x - 0.0345) / 0.023, 2.0) - pow((vFaceLocalPos.y - 0.014) / 0.015, 2.0));
            float mouthNoseExcl = exp(-pow(vFaceLocalPos.x / 0.027, 2.0) - pow((vFaceLocalPos.y + 0.046) / 0.016, 2.0))
                                + exp(-pow(vFaceLocalPos.x / 0.012, 2.0) - pow((vFaceLocalPos.y + 0.016) / 0.012, 2.0));
            float safeSkinZone = clamp(1.0 - (eyeExclL + eyeExclR + mouthNoseExcl), 0.0, 1.0);
            vec4 blemish = texture2D(uFacialAcneMap, acneUV);
            float bW = blemish.a * acneFade * safeSkinZone;
            vec3 blemishTarget = mix(uSkinCol * vec3(0.72, 0.44, 0.42), blemish.rgb, 0.45);
            normalFaceSkin = mix(normalFaceSkin, blemishTarget, bW);
            vAcneRoughBoost = bW * 0.09;
          }
        }
        vFaceRoughTarget = clamp(anatRough + vAcneRoughBoost, 0.42, 0.78);

        // ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิท + Procedural AO อ่อนๆ ตามร่องเบ้าตา ข้างปีกจมูก ใต้โหนกแก้ม และใต้กราม (ไร้เงาสะท้อน)
        vec3 maskAoShade = mix(uMaskCol * vec3(0.62, 0.72, 0.56), uMaskCol, mix(1.0, anatAO, 0.58));
        float fFront = smoothstep(0.04, 0.10, vFaceLocalPos.z) * isMainHeadMesh;
        float axF = abs(vFaceLocalPos.x);
        float yF = vFaceLocalPos.y;
        float cheekSoftLift = exp(-pow((yF - (-0.008 + 0.012 * smoothstep(0.024, 0.062, axF))) / 0.015, 2.0))
                            * smoothstep(0.024, 0.038, axF) * (1.0 - smoothstep(0.058, 0.076, axF));
        vec3 matteMaskCol = maskAoShade + vec3(0.022, 0.040, 0.012) * cheekSoftLift * fFront;

        diffuseColor.rgb = mix(normalFaceSkin, matteMaskCol, vLocalMaskFactor);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Strict Ultra-Matte Non-Reflective Rubber: roughness = 1.0 สนิทในร่างหน้ากาก
        float normRoughFinal = clamp(mix(roughnessFactor, vFaceRoughTarget, 0.72), 0.42, 0.78);
        roughnessFactor = mix(normRoughFinal, 1.0, vLocalMaskFactor);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // เฉพาะร่างปกติ: ปรับทิศแสง Normal บริเวณใต้คาง/ฐานศีรษะที่เชื่อมลำคอให้เอนขนานลำคอ ลบเงาตัด 90 องศาให้หัวกับคอเป็นเนื้อเดียวกัน 100%
        float normalNeckBlend = smoothstep(-0.062, -0.108, vFaceLocalPos.y) * smoothstep(0.050, 0.075, length(vFaceLocalPos)) * (1.0 - vLocalMaskFactor);
        if (normalNeckBlend > 0.001) {
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 horizN = normalize(normal - upV * dot(normal, upV) * (0.78 * normalNeckBlend) + vec3(0.0001));
          normal = normalize(mix(normal, horizN, normalNeckBlend));
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float localSss = 1.0 - vLocalMaskFactor;
        // เฉพาะร่างปกติ: ลดโทน SSS สีส้มแดงใต้แนวกราม/ใต้คางและชดเชยแสงสะท้อนอ่อนๆ ให้ผิวส่วนล่างของศีรษะกลมกลืนเป็นเนื้อเดียวกับลำคอ 100%
        float jawMerge = smoothstep(-0.042, -0.106, vFaceLocalPos.y) * smoothstep(0.050, 0.075, length(vFaceLocalPos)) * localSss;
        vec3 sssLightDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float sssNdl = dot(normal, sssLightDir);
        float sssWrap = clamp((sssNdl + 0.44) / 1.44, 0.0, 1.0) - max(sssNdl, 0.0);
        float sssTerm = exp(-(sssNdl + 0.06) * (sssNdl + 0.06) * 10.5);
        vec3 sssWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += sssWarmTint * (0.34 * sssWrap + 0.24 * sssTerm) * localSss * (1.0 - 0.92 * jawMerge);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.28 * jawMerge);

        // หน้ากากยางสีเขียวด้านสนิท: ใช้เฉพาะ Soft Diffuse Shading และตัด Direct/Indirect Specular เป็น 0.00 สนิท (Zero Specular / Zero EnvMap Glare)
        float maskSoftWrap = clamp((sssNdl + 0.34) / 1.34, 0.0, 1.0) - max(sssNdl, 0.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.18, 0.24, 0.12) * maskSoftWrap * vLocalMaskFactor;
        float nonMaskSpecKeep = clamp(1.0 - vLocalMaskFactor, 0.0, 1.0);
        reflectedLight.directSpecular *= nonMaskSpecKeep;
        reflectedLight.indirectSpecular *= nonMaskSpecKeep;`
      );
  };
  mat.customProgramCacheKey = () => cacheTag;
}

// สมการปั้นโครงสร้างศีรษะและกายวิภาคใบหน้ามนุษย์ (Semi-Realistic Stylized — ใช้ร่วมและ Morph ต่อเนื่องทั้ง 2 ร่าง):
// กะโหลกและขมับ (Cranium & Temples), โหนกแก้มและแก้มใต้โหนก (Zygomatic & Sub-Malar), แนวกราม คาง รอยเว้าใต้ปาก (Jawline/Chin/Mentolabial),
// เบ้าตาลึกจริง สันคิ้วโค้ง สันจมูก ปลายจมูก ปีกจมูก รูจมูก และร่องเหนือริมฝีปาก (Philtrum)
function sculptHeadSurfacePoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  const axN = Math.abs(nx);
  const signX = nx < 0 ? -1 : 1;
  const frontFactor = Math.max(0, nz);
  const frontWeight = smoothstep01((nz + 0.22) / 0.84);
  const backWeight = smoothstep01((-nz - 0.12) / 0.68);
  const scaleR = radius / 0.128;

  // 1. กะโหลก (Cranium) คงความโค้งมนท้ายทอย + กดช่วงขมับ (Temples) ให้แคบลงอย่างมีโครงสร้างกะโหลกมนุษย์
  const craniumTopTaper = ny > 0.25 ? 0.026 * Math.pow((ny - 0.25) / 0.75, 1.7) : 0.0;
  const templePinch = Math.exp(-Math.pow((ny - 0.30) / 0.23, 2))
    * smoothstep01((axN - 0.50) / 0.30)
    * smoothstep01((nz + 0.05) / 0.42) * (1.0 - smoothstep01((nz - 0.56) / 0.30));
  const occipitalFull = Math.exp(-Math.pow((ny + 0.04) / 0.46, 2)) * backWeight;

  // 2. โหนกแก้ม (Zygomatic Cheekbones) นูนรับแสง + ยุบใต้โหนกแก้ม (Sub-malar Hollow) เกิดมิติแสงเงาชัดเจนในมุมเฉียง/ด้านข้าง
  const zygomaMask = Math.exp(-Math.pow((ny + 0.075) / 0.145, 2))
    * Math.exp(-Math.pow((axN - 0.52) / 0.20, 2))
    * smoothstep01((nz - 0.16) / 0.46);
  const subMalarMask = Math.exp(-Math.pow((ny + 0.31) / 0.155, 2))
    * Math.exp(-Math.pow((axN - 0.48) / 0.19, 2))
    * smoothstep01((nz - 0.14) / 0.44);

  // 3. แนวกราม มุมขากรรไกร (Mandibular Angle) คางมีมิติไม่ยาวเป็นทรงไข่ และรอยเว้าใต้ริมฝีปากล่าง (Mentolabial Crease)
  const jawT = smoothstep01((-ny - 0.06) / 0.88);
  const jawNarrow = jawT * (0.138 + 0.182 * frontWeight * Math.pow(jawT, 1.05));
  const jawAngleRidge = Math.exp(-Math.pow((ny + 0.44) / 0.14, 2))
    * Math.exp(-Math.pow((axN - 0.62) / 0.18, 2))
    * smoothstep01((nz + 0.28) / 0.40) * (1.0 - smoothstep01((nz - 0.36) / 0.32));

  // คางสมดุลรับแนวริมฝีปากล่างและปลายจมูกในมุมด้านข้าง พร้อมรอยเว้าเหนือคางละมุนและสันใต้แนวกราม (Submental Shelf) คมชัดไม่ล้นลงคอ
  const chinPad = Math.exp(-Math.pow((ny + 0.775) / 0.138, 2)) * Math.exp(-Math.pow(nx / 0.27, 2)) * frontFactor;
  const underLipDip = Math.exp(-Math.pow((ny + 0.545) / 0.088, 2)) * Math.exp(-Math.pow(nx / 0.22, 2)) * frontFactor;
  const chinDrop = 0.0044 * Math.pow(smoothstep01((-ny - 0.56) / 0.44), 1.35) * frontWeight;
  const submentalShelf = 0.0115 * Math.pow(smoothstep01((-ny - 0.78) / 0.22), 1.45) * (0.45 + 0.55 * (1.0 - frontWeight));

  // สันหน้าผากเรียบเนียนเชื่อมรับสันคิ้ว
  const foreheadPlane = Math.exp(-Math.pow((ny - 0.48) / 0.22, 2)) * Math.exp(-Math.pow(axN / 0.46, 2)) * frontFactor;

  let x = (nx * radius) * (0.788 - craniumTopTaper - jawNarrow)
    + signX * (-0.0046 * templePinch + 0.0044 * zygomaMask - 0.0036 * subMalarMask + 0.0026 * jawAngleRidge) * scaleR;
  let y = (ny * radius) * 0.992 - chinDrop * scaleR + submentalShelf * scaleR;
  let z = (nz * radius) * (1.0 - jawT * 0.032)
    + (
      -0.0044 * occipitalFull
      + 0.0018 * foreheadPlane
      + 0.0046 * zygomaMask
      - 0.0030 * subMalarMask
      + 0.0016 * jawAngleRidge
      + 0.0098 * chinPad
      - 0.0010 * underLipDip
    ) * scaleR;

  if (withEyeSockets && nz > 0.38) {
    const frontOrbit = smoothstep01((nz - 0.40) / 0.34);

    // 4) เบ้าตายุบลึกตามกายวิภาคจริง (Recessed Orbital Eye Sockets) + สันคิ้วโค้งรับด้านบน (Supraorbital Brow Ridge)
    const ex = (axN - 0.338) / 0.148;
    const ey = (ny - 0.112) / 0.104;
    const eyeSocket = Math.exp(-(ex * ex + ey * ey));
    const upperOrbitalTuck = Math.exp(-Math.pow((axN - 0.342) / 0.155, 2) - Math.pow((ny - 0.205) / 0.056, 2));

    const browCurveNy = 0.285 + 0.052 * Math.sin(clamp((axN - 0.06) / 0.48, 0.0, 1.0) * 2.55);
    const browEnv = smoothstep01((axN - 0.04) / 0.10) * (1.0 - smoothstep01((axN - 0.48) / 0.16));
    const browRidge = Math.exp(-Math.pow((ny - browCurveNy) / 0.062, 2)) * browEnv;
    const glabella = Math.exp(-Math.pow(axN / 0.11, 2) - Math.pow((ny - 0.255) / 0.070, 2));

    z += (-0.0074 * eyeSocket - 0.0018 * upperOrbitalTuck + 0.0034 * browRidge + 0.0014 * glabella) * frontOrbit * scaleR;

    // 5) จมูกเชื่อมจากหว่างคิ้ว: สันจมูกโค้งเรียว ปลายจมูกมน ปีกจมูกชัดเจน รูจมูก และร่องเหนือริมฝีปาก (Philtrum)
    const axL = Math.abs(x) / scaleR;
    const yL = y / scaleR;
    if (yL > -0.044 && yL < 0.036 && axL < 0.032) {
      const fNose = smoothstep01((nz - 0.46) / 0.32);
      const tNose = clamp((0.026 - yL) / 0.0415, 0.0, 1.0);
      const topEnv = smoothstep01((0.034 - yL) / 0.010);
      const botEnv = 1.0 - smoothstep01((-0.0155 - yL) / 0.0110);

      // ดั้งจมูกเชื่อมจากหว่างคิ้ว เว้าโค้งเรียวละมุนแล้วเชิดมนที่ปลายจมูก
      const nasionDip = -0.0008 * Math.exp(-Math.pow((yL - 0.0185) / 0.0072, 2));
      const bridgeScoop = 0.0022 + 0.0136 * Math.pow(tNose, 1.52) - 0.00105 * Math.sin(tNose * Math.PI) + nasionDip;
      const midPinch = Math.sin(tNose * Math.PI);
      const tipSpread = Math.exp(-Math.pow((tNose - 0.96) / 0.20, 2));
      const columellaTaper = smoothstep01((-0.0168 - yL) / 0.0082);
      const wBridge = (0.0061 - 0.0014 * midPinch + 0.0020 * tipSpread) * (1.0 - 0.40 * columellaTaper);

      const dorsumZ = bridgeScoop * topEnv * botEnv * Math.exp(-Math.pow(axL / wBridge, 2.08));
      const tipBell = Math.exp(-Math.pow((yL + 0.0152) / 0.0046, 2)) * Math.exp(-Math.pow(axL / 0.0056, 2));
      const alarWing = 0.0054 * Math.exp(-Math.pow((axL - 0.0086) / 0.0044, 2)) * Math.exp(-Math.pow((yL + 0.0188) / 0.0046, 2));
      const alarCrease = -0.00115 * Math.exp(-Math.pow((axL - 0.0138) / 0.0028, 2)) * Math.exp(-Math.pow((yL + 0.0186) / 0.0052, 2));
      const nostrilTuck = -0.00175 * Math.exp(-Math.pow((axL - 0.0052) / 0.0024, 2)) * Math.exp(-Math.pow((yL + 0.0226) / 0.0023, 2));

      // ร่องเหนือริมฝีปากบน (Philtrum) + สันขอบข้างร่องบางๆ เชื่อมสู่หยักกระจับ Cupid's Bow
      const philEnvY = smoothstep01((-0.0245 - yL) / 0.004) * (1.0 - smoothstep01((-0.0375 - yL) / 0.004));
      const philtrumDip = -0.00110 * Math.exp(-Math.pow(axL / 0.0026, 2)) * philEnvY;
      const philtrumColumns = 0.00048 * Math.exp(-Math.pow((axL - 0.0044) / 0.0020, 2)) * philEnvY;

      y += 0.00095 * tipBell * fNose * scaleR;
      z += (dorsumZ + 0.00145 * tipBell + alarWing + alarCrease + nostrilTuck + philtrumDip + philtrumColumns) * fNose * scaleR;
    }

    // 6) โหนกฐานริมฝีปาก (Muzzle / Mouth Barrel) เพื่อให้ริมฝีปาก 3 มิติแนบรับโครงกระดูกกรามบน-ล่างอย่างเป็นธรรมชาติ
    const axM = Math.abs(x) / scaleR;
    const yM = y / scaleR;
    if (yM > -0.072 && yM < -0.026 && axM < 0.044) {
      const mouthBarrel = 0.0020 * Math.exp(-Math.pow(axM / 0.028, 2)) * Math.exp(-Math.pow((yM + 0.048) / 0.015, 2));
      z += mouthBarrel * frontOrbit * scaleR;
    }
  }

  return outVec.set(x, y, z);
}

// สมการปั้นใบหน้าร่างหน้ากากต่อยอดบนโครงศีรษะมนุษย์เดียวกันเพื่อให้ Morph 100% ลื่นไหล
function sculptMaskLatexHeadPoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  sculptHeadSurfacePoint(nx, ny, nz, radius, outVec, withEyeSockets);
  if (nz <= 0.12) return outVec;

  const fMask = smoothstep01((nz - 0.12) / 0.55);
  const signX = nx < 0 ? -1 : 1;
  const ax = Math.abs(outVec.x);
  const y = outVec.y;

  // เสริมความชัดเจนของโหนกคิ้ว โหนกแก้ม และแนวกรามในร่างหน้ากากให้สวยมีมิติ (ยังคงโครงหน้าเดียวกันเพื่อ Morph ไร้รอยต่อ)
  const browArchY = 0.036 + 0.0072 * Math.sin(clamp((ax - 0.007) / 0.046, 0.0, 1.0) * 2.52);
  const browEnvX = smoothstep01((ax - 0.006) / 0.012) * (1.0 - smoothstep01((ax - 0.048) / 0.018));
  const browRidge = 0.0015 * Math.exp(-Math.pow((y - browArchY) / 0.0085, 2)) * browEnvX;

  const cheekArchY = -0.009 + 0.014 * smoothstep01((ax - 0.024) / 0.036);
  const cheekEnvX = smoothstep01((ax - 0.022) / 0.014) * (1.0 - smoothstep01((ax - 0.058) / 0.020));
  const zygoma = Math.exp(-Math.pow((y - cheekArchY) / 0.0145, 2)) * cheekEnvX;
  const subMalarSculpt = Math.exp(-Math.pow((y - (cheekArchY - 0.023)) / 0.014, 2))
    * smoothstep01((ax - 0.032) / 0.016) * (1.0 - smoothstep01((ax - 0.062) / 0.018));

  const maskChinPad = Math.exp(-Math.pow((y + 0.094) / 0.016, 2)) * Math.exp(-Math.pow(ax / 0.022, 2));

  outVec.x += signX * (0.0016 * zygoma - 0.0010 * subMalarSculpt) * fMask;
  outVec.y += (0.0005 * browRidge) * fMask;
  outVec.z += (
    browRidge
    + 0.0020 * zygoma - 0.0012 * subMalarSculpt
    + 0.0018 * maskChinPad
  ) * fMask;

  return outVec;
}

const _surfSolveV = new THREE.Vector3();
const _surfSolveNormV = new THREE.Vector3();
function evalMaskFaceSurfaceZ(targetX, targetY, radius = 0.128, faceMorph = 1.0) {
  let nx = clamp(targetX / (radius * 0.76), -0.86, 0.86);
  let ny = clamp(targetY / radius, -0.92, 0.92);
  for (let it = 0; it < 7; it++) {
    const r2 = nx * nx + ny * ny;
    if (r2 > 0.96) {
      const s = Math.sqrt(0.96 / r2);
      nx *= s;
      ny *= s;
    }
    const nz = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
    sculptMaskLatexHeadPoint(nx, ny, nz, radius, _surfSolveV, true);
    nx = clamp(nx + (targetX - _surfSolveV.x) / (radius * 0.76), -0.88, 0.88);
    ny = clamp(ny + (targetY - _surfSolveV.y) / radius, -0.92, 0.92);
  }
  const nzFinal = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
  sculptMaskLatexHeadPoint(nx, ny, nzFinal, radius, _surfSolveV, true);
  if (faceMorph >= 0.999) return _surfSolveV.z;
  sculptHeadSurfacePoint(nx, ny, nzFinal, radius, _surfSolveNormV, true);
  return THREE.MathUtils.lerp(_surfSolveNormV.z, _surfSolveV.z, faceMorph);
}

// สร้างเมชศีรษะและใบหน้าความละเอียดสูง (160×112 High-Segment Subdivision โฟกัสโซนใบหน้า ~1.5 มม.)
// เพื่อให้เบ้าตา สันคิ้ว โหนกแก้ม สัน/ปีกจมูก ร่องเหนือปาก แนวกราม และคางเนียนละเอียดคมชัดไร้เหลี่ยม
function createSculptedHeadGeometry(radius = 0.128) {
  const uSegs = 160;
  const vSegs = 112;
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const normPositions = new Float32Array(vertCount * 3);
  const maskPositions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  const vNorm = new THREE.Vector3();
  const vMask = new THREE.Vector3();
  let p3 = 0, p2 = 0;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const rawPhi = v * Math.PI;
    // เพิ่มความละเอียดแนวตั้งบริเวณสันคิ้ว เบ้าตา จมูก ปาก แนวกราม และคางอย่างต่อเนื่อง
    const phi = rawPhi + 0.28 * Math.sin(2.0 * rawPhi);
    const sinPhi = Math.sin(phi);
    const ny = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const rawAz = (u - 0.5) * Math.PI * 2.0; // -π .. +π (0 = กลางใบหน้าด้านหน้า +Z)
      const az = rawAz - 0.42 * Math.sin(rawAz);
      const nx = Math.sin(az) * sinPhi;
      const nz = Math.cos(az) * sinPhi;

      sculptHeadSurfacePoint(nx, ny, nz, radius, vNorm, true);
      sculptMaskLatexHeadPoint(nx, ny, nz, radius, vMask, true);

      normPositions[p3] = vNorm.x;
      normPositions[p3 + 1] = vNorm.y;
      normPositions[p3 + 2] = vNorm.z;

      maskPositions[p3] = vMask.x;
      maskPositions[p3 + 1] = vMask.y;
      maskPositions[p3 + 2] = vMask.z;
      p3 += 3;

      uvs[p2] = u;
      uvs[p2 + 1] = 1.0 - v;
      p2 += 2;
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (iv !== 0) indices.push(a, c, b);
      if (iv !== vSegs - 1) indices.push(b, c, d);
    }
  }

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.BufferAttribute(normPositions, 3));
  headGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  headGeo.setIndex(indices);
  weldPeriodicGridNormals(headGeo, uSegs, vSegs);

  const maskNormGeo = new THREE.BufferGeometry();
  maskNormGeo.setAttribute('position', new THREE.BufferAttribute(maskPositions, 3));
  maskNormGeo.setIndex(indices);
  weldPeriodicGridNormals(maskNormGeo, uSegs, vSegs);

  headGeo.morphAttributes.position = [new THREE.BufferAttribute(maskPositions, 3)];
  headGeo.morphAttributes.normal = [maskNormGeo.getAttribute('normal')];
  return headGeo;
}

// สร้างเรขาคณิตใบหู 3 มิติตามกายวิภาค (Sculpted Pinna: ขอบใบหู Helix, แอ่งใบหู Concha, สัน Antihelix, Tragus และติ่งหู Earlobe)
function createSculptedEarGeometry(side) {
  const uSegs = 28;
  const vSegs = 20;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = บนสุดของใบหู -> 1 = ปลายติ่งหูด้านล่าง
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = u * Math.PI * 2; // 0 = ด้านหน้าติดขมับ (+Z), π = ขอบหลังใบหู (-Z), ±π/2 = ผิวนอก/ผิวใน
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // รูปทรงใบหูรูปตัว C โค้งกว้างด้านบนแล้วเรียวลงสู่ติ่งหูมนด้านล่าง
      const upperSpread = 1.0 + 0.16 * Math.exp(-Math.pow((v - 0.30) / 0.24, 2));
      const lobeNarrow = 1.0 - 0.30 * smoothstep01((v - 0.62) / 0.36);
      const ry = 0.0255;
      const rz = 0.0145 * upperSpread * lobeNarrow;
      const rx = 0.0056;

      let py = cosP * ry;
      let pz = sinP * cosT * rz;
      // เอนใบหูไปด้านหลังเล็กน้อยตามธรรมชาติ (~12 องศา)
      pz -= py * 0.18;

      let px = sinP * sinT * rx;
      // ดัดความโค้งใบหูให้ขอบหลัง (cosT < 0) กางออกเล็กน้อยจากกะโหลกและสร้างแอ่งใบหู (Concha) ด้านนอก
      const isOuter = side * sinT > 0 ? 1.0 : 0.0;
      const backRim = smoothstep01((-cosT - 0.10) / 0.78);
      const midHeight = Math.sin(v * Math.PI);
      const helixRoll = Math.exp(-Math.pow((Math.abs(cosT + 0.35) - 0.55) / 0.22, 2)) * midHeight;
      const conchaBowl = Math.exp(-Math.pow((v - 0.52) / 0.24, 2)) * Math.exp(-Math.pow((cosT + 0.05) / 0.45, 2));
      const tragusBump = Math.exp(-Math.pow((v - 0.56) / 0.14, 2)) * Math.exp(-Math.pow((cosT - 0.68) / 0.24, 2));

      // พื้นหลังใบหูแนบหัว (side * sinT < 0), ขอบหลังกางออกนุ่มนวล, แอ่งกลางยุบเข้า
      px += side * (0.0044 * backRim * midHeight + isOuter * (0.0014 * helixRoll - 0.0024 * conchaBowl + 0.0012 * tragusBump));

      positions.push(px, py, pz);
      uvs.push(u, 1.0 - v);
    }
  }

  const st = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      if (iv !== 0) indices.push(a, c, b);
      if (iv !== vSegs - 1) indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  weldPeriodicGridNormals(geo, uSegs, vSegs);
  return geo;
}

// สร้างเปลือกหน้ากากหุ้มทั้งศีรษะชิ้นเดียว (Unified Cranial Shell):
// รองรับการสวมหน้ากาก 3 จังหวะ และการถอดหน้ากากแบบ Jim Carrey:
// จังหวะ 1 จับหลังหู/หลังหัว -> จังหวะ 2 ดึงลอกจากหลังศีรษะยืดรั้งไปด้านหน้า -> จังหวะ 3 ดีดรวบเข้าหาหน้าด้านหน้าแล้วหดกลับเป็นหน้ากากไม้
function buildCranialMaskShell() {
  const phiSegs = 56;
  const halfThetaSegs = 32;
  const positions = [];
  const basePositions = [];
  const rimCircleDirs = [];
  const uvs = [];
  const growCoords = [];
  const frontBackCoords = [];
  const rimPhiArr = [];
  const sideAttrs = [];
  const indices = [];

  const tmpP = new THREE.Vector3();
  const halfVertexGrid = [];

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
        const cux = side * Math.sin(theta);
        const cuy = Math.cos(theta);
        const nx = sinP * cux;
        const ny = sinP * cuy;
        const nz = cosP;

        // รับรูปทรงจมูกโค้งสวยอัตโนมัติพร้อมระยะคลุมปลอดภัยเหนือปลายจมูก
        sculptMaskLatexHeadPoint(nx, ny, nz, 0.1318, tmpP, true);
        if (nz > 0.35) {
          tmpP.z += 0.0015 * nz;
        }

        const sy = ny;
        const frontRimPhi = sy >= 0 ? 0.295 : 0.295 - 0.045 * Math.pow(-sy, 1.15);
        const growCoord = uPhi <= frontRimPhi
          ? 0.0
          : clamp((uPhi - frontRimPhi) / (1.0 - frontRimPhi), 0.004, 1.0);

        const vIdx = positions.length / 3;
        positions.push(tmpP.x, tmpP.y, tmpP.z);
        basePositions.push(tmpP.x, tmpP.y, tmpP.z);
        rimCircleDirs.push(cux, cuy);
        uvs.push(
          0.5 + side * (0.18 + 0.32 * uPhi) * Math.sin(theta),
          0.5 + 0.46 * ny
        );
        growCoords.push(growCoord);
        frontBackCoords.push(uPhi);
        rimPhiArr.push(frontRimPhi);
        sideAttrs.push(side);
        row.push(vIdx);
      }
      grid.push(row);
    }
    halfVertexGrid.push({ side, grid });
  }

  for (const { side, grid } of halfVertexGrid) {
    for (let ip = 0; ip < phiSegs; ip++) {
      for (let it = 0; it < halfThetaSegs; it++) {
        const a = grid[ip][it];
        const b = grid[ip][it + 1];
        const c = grid[ip + 1][it];
        const d = grid[ip + 1][it + 1];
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
  geom.setAttribute('aBasePos', new THREE.Float32BufferAttribute(basePositions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aGrowCoord', new THREE.Float32BufferAttribute(growCoords, 1));
  geom.setAttribute('aFrontBack', new THREE.Float32BufferAttribute(frontBackCoords, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const shellUniforms = {
    uWoodGrow: { value: 0.0 },
    uRubberInfuse: { value: 0.0 },
    uRubberColor: { value: new THREE.Color(0x55cf28) }
  };

  // พื้นผิวหน้ากากสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness 1.0, metalness 0, clearcoat 0, reflectivity 0, specularIntensity 0)
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.0065,
    roughness: 0.90,
    metalness: 0.0,
    clearcoat: 0.0,
    reflectivity: 0.0,
    specularIntensity: 0.0,
    envMapIntensity: 0.16,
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
        attribute vec3 aBasePos;
        attribute float aGrowCoord;
        attribute float aFrontBack;
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBasePos = aBasePos;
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
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // ตัดขอบช่องดวงตา ช่องปากรองรับริมฝีปากอวบอิ่ม และแนวสันกราม/ใต้คางคมกริบไม่ล้นลงลำคอ
        if (vBasePos.z > 0.045) {
          vec2 eL = vec2((vBasePos.x + 0.0345) / 0.0182, (vBasePos.y - 0.014) / 0.0102);
          vec2 eR = vec2((vBasePos.x - 0.0345) / 0.0182, (vBasePos.y - 0.014) / 0.0102);
          float mRx = mix(0.0135, 0.0258, uRubberInfuse);
          float mRy = mix(0.0065, 0.0132, uRubberInfuse);
          float mCy = mix(-0.052, -0.049, uRubberInfuse) + 0.004 * pow(vBasePos.x / 0.025, 2.0) * uRubberInfuse;
          vec2 mH = vec2(vBasePos.x / mRx, (vBasePos.y - mCy) / mRy);
          if (dot(eL, eL) < 1.0 || dot(eR, eR) < 1.0 || dot(mH, mH) < 1.0) discard;
        }
        float neckCutY = -0.104 + 0.018 * smoothstep(0.04, -0.07, vBasePos.z);
        if (vBasePos.z < 0.050 && vBasePos.y < neckCutY) discard;

        // ตัดขอบการงอกของเนื้อไม้จากขอบหน้ากากอ้อมขมับและหลังใบหูไปปิดท้ายทอยอย่างเป็นธรรมชาติ
        float grainWave = (diffuseColor.r - 0.25) * 0.055;
        float growFrontier = uWoodGrow * 1.06 + grainWave;
        if (vGrowCoord > 0.001 && vGrowCoord > growFrontier) discard;

        // เอฟเฟกต์สีเขียวด้านสนิทซึมไล่จากด้านหน้า (vFrontBack = 0) ไปด้านหลังศีรษะ (vFrontBack = 1)
        float infuseFront = uRubberInfuse * 1.18 - 0.09;
        float rubberBlend = smoothstep(infuseFront + 0.085, infuseFront - 0.085, vFrontBack);
        float infuseGlowBand = exp(-pow((vFrontBack - infuseFront) / 0.055, 2.0))
                             * step(0.01, uRubberInfuse) * step(uRubberInfuse, 0.99);
        float growRimGlow = (vGrowCoord > 0.002)
          ? exp(-pow((vGrowCoord - growFrontier) / 0.042, 2.0)) * step(0.01, uWoodGrow) * step(uWoodGrow, 0.98)
          : 0.0;

        diffuseColor.rgb = mix(diffuseColor.rgb, uRubberColor, rubberBlend);
        diffuseColor.rgb += vec3(0.42, 0.92, 0.20) * (infuseGlowBand * 0.55 + growRimGlow * 0.32);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float infFrontR = uRubberInfuse * 1.18 - 0.09;
        float rubR = smoothstep(infFrontR + 0.085, infFrontR - 0.085, vFrontBack);
        roughnessFactor = mix(0.88, 1.0, rubR);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float infFrontS = uRubberInfuse * 1.18 - 0.09;
        float rubS = smoothstep(infFrontS + 0.085, infFrontS - 0.085, vFrontBack);
        reflectedLight.directSpecular *= clamp(1.0 - rubS, 0.0, 1.0);
        reflectedLight.indirectSpecular *= clamp(1.0 - rubS, 0.0, 1.0);`
      );
  };
  shellMat.customProgramCacheKey = () => 'cranial-mask-shell-ultramatte-v6';

  const shellMesh = new THREE.Mesh(geom, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.visible = false;

  const baseArr = new Float32Array(basePositions);
  const rimDirArr = new Float32Array(rimCircleDirs);
  const growArr = new Float32Array(growCoords);
  const fbArr = new Float32Array(frontBackCoords);
  const rimArr = new Float32Array(rimPhiArr);
  const sideArr = new Float32Array(sideAttrs);
  const vCount = baseArr.length / 3;
  const deformTmp = new THREE.Vector3();

  // ดัดยืดเปลือกหน้ากากยางแบบลอกจากด้านหลังศีรษะมาด้านหน้า (Back-to-Front Rolled Peel) แล้วดีดรวบเข้าหาหน้าด้านหน้า (Snap & Pop-Off)
  let wasDeformed = false;
  function updateDeformation(leftLocal, rightLocal, peelBackToFrontP, snapToFrontP, rubberInfuse) {
    const needDeform = peelBackToFrontP > 0.0005 || snapToFrontP > 0.0005 || rubberInfuse < 0.999;
    if (!needDeform && !wasDeformed) return;
    wasDeformed = needDeform;

    const arr = posAttr.array;
    const radialScale = THREE.MathUtils.lerp(1.028, 1.004, rubberInfuse);

    // ขอบการลอกไล่จากท้ายทอย (1.02) ยืดรั้งมาถึงขมับหน้า/เหนือคิ้ว (0.36) โดยใบหน้าด้านหน้ายังคงแนบเขียวเต็มใบหน้า
    const snapCollapse = smoothstep01(Math.min(1.0, snapToFrontP / 0.44));
    const popOffP = smoothstep01(clamp((snapToFrontP - 0.34) / 0.66, 0.0, 1.0));
    const peelFrontier = THREE.MathUtils.lerp(1.02, 0.36, peelBackToFrontP);

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const i2 = i * 2;
      let bx = baseArr[i3] * radialScale;
      let by = baseArr[i3 + 1] * radialScale;
      let bz = baseArr[i3 + 2] * radialScale;

      if (peelBackToFrontP > 0.0005 || snapToFrontP > 0.0005) {
        const uPhi = fbArr[i];
        const rimPhi = rimArr[i];
        const s = sideArr[i];
        const ux = rimDirArr[i2];     // side * sin(theta), ต่อเนื่องสม่ำเสมอไม่กระโดดที่ขั้วท้ายทอย
        const uy = rimDirArr[i2 + 1]; // cos(theta): +1 = บนกระหม่อม, 0 = ระดับใบหู, -1 = ใต้คาง
        const upperCrownMask = smoothstep01((uy + 0.55) / 0.75);

        if (uPhi <= peelFrontier) {
          // 1) รอยย่นนูนตึงของเนื้อยางสีเขียวบริเวณหน้าผากและขมับขณะออกแรงรั้งจากด้านหลัง (แบบภาพอ้างอิง Jim Carrey)
          const bunch = Math.exp(-Math.pow((peelFrontier - uPhi) / 0.075, 2))
            * smoothstep01(peelBackToFrontP / 0.16) * (1.0 - snapCollapse) * (0.25 + 0.75 * upperCrownMask);
          const ripple = 1.0 + 0.32 * Math.sin((peelFrontier - uPhi) * 85.0);
          const lift = 0.0065 * bunch * ripple;
          bx += ux * lift;
          by += uy * lift;
          bz += 0.0038 * bunch;
        } else {
          // 2) เนื้อยางด้านหลังศีรษะที่ถูกลอกพ้นท้ายทอยแล้ว ม้วนรวบเป็นขอบยางตึง (Rolled Rubber Collar) ตามแนว peelFrontier
          //    เผยผมและท้ายทอยเดิมจากด้านหลัง โดยไม่ยื่นเป็นฮู้ดบังใบหน้าสีเขียวด้านหน้า!
          const over = (uPhi - peelFrontier) / Math.max(0.08, 1.0 - peelFrontier);
          const collarPhiU = Math.max(rimPhi * 0.96, peelFrontier - over * 0.046);
          const targetPhi = THREE.MathUtils.lerp(collarPhiU, rimPhi * 0.94, snapCollapse) * Math.PI;
          const sinTP = Math.sin(targetPhi);
          const cosTP = Math.cos(targetPhi);

          const rollArch = Math.sin(clamp(over, 0, 1) * Math.PI);
          const collarRadius = 0.1335 + (0.009 + 0.009 * rollArch) * upperCrownMask * (1.0 - 0.80 * snapCollapse);
          sculptHeadSurfacePoint(ux * sinTP, uy * sinTP, cosTP, collarRadius, deformTmp, false);

          // ดึงเฉพาะช่วงขอบยางข้างขมับ/ใบหูเข้าสู่นิ้วมือซ้าย-ขวาที่กำลังจับรั้งมาด้านหน้าอย่างพอดี
          const handTarget = s < 0 ? leftLocal : rightLocal;
          const templeGrip = Math.exp(-Math.pow((uy - 0.06) / 0.36, 2))
            * Math.pow(Math.abs(ux), 2.2)
            * smoothstep01(over / 0.24)
            * smoothstep01(peelBackToFrontP / 0.14)
            * (1.0 - snapCollapse);

          const pullDx = clamp(handTarget.x - deformTmp.x, -0.028, 0.028);
          const pullDy = clamp(handTarget.y - deformTmp.y, -0.024, 0.024);
          const pullDz = clamp(handTarget.z - deformTmp.z, -0.020, 0.032);
          bx = deformTmp.x + pullDx * templeGrip * 0.72;
          by = deformTmp.y + pullDy * templeGrip * 0.60;
          bz = deformTmp.z + pullDz * templeGrip * 0.72;
        }

        // 3) จังหวะที่ 3: หลังเนื้อยางดีดรวบเข้าหาใบหน้าด้านหน้าแล้ว ให้หลุดเด้งออกจากหน้า (+Z) หดเปลี่ยนกลับเป็นหน้ากากไม้
        if (popOffP > 0.0005) {
          const shrinkPlate = 1.0 - 0.05 * popOffP;
          bx *= shrinkPlate;
          by = by * shrinkPlate - 0.018 * popOffP;
          bz += 0.145 * popOffP;
        }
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

// Smooth Weighted-Harmonic Monotone Cubic Spline (เกลี่ยความชันต่อเนื่องไร้ขั้นพักแข็งและไม่เกิดคลื่น Overshoot)
function createMonotoneSpline(xs, ys) {
  const n = xs.length;
  const d = new Float64Array(n - 1);
  const m = new Float64Array(n);
  for (let k = 0; k < n - 1; k++) d[k] = (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) {
    if (d[k - 1] * d[k] <= 0) {
      m[k] = 0;
    } else {
      const h0 = xs[k] - xs[k - 1];
      const h1 = xs[k + 1] - xs[k];
      const w1 = 2 * h1 + h0;
      const w2 = h1 + 2 * h0;
      m[k] = (w1 + w2) / (w1 / d[k - 1] + w2 / d[k]);
    }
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

// เกลี่ยตารางความโค้ง 1 มิติด้วย Binomial/Gaussian Kernel เพื่อให้ความโค้ง (Curvature) ต่อเนื่องระดับ C2 ไร้คลื่นเงาสะท้อน
function smoothProfileTable1D(arr, passes = 6) {
  const n = arr.length;
  const tmp = new Float32Array(n);
  for (let p = 0; p < passes; p++) {
    tmp[0] = arr[0];
    tmp[n - 1] = arr[n - 1];
    for (let i = 1; i < n - 1; i++) {
      tmp[i] = 0.25 * arr[i - 1] + 0.50 * arr[i] + 0.25 * arr[i + 1];
    }
    arr.set(tmp);
  }
}

// พิกัดโครงกระดูกมาตรฐานสัดส่วนมนุษย์จริง:
// - ร่างปกติ (morphAmount = 0): สูง 155.0 ซม. สวมรองเท้าผ้าใบ (Casual Sneakers)
// - ร่างหน้ากาก (morphAmount = 1): สูง 165.0 ซม. (+10.0 ซม.) สวมรองเท้าส้นสูงสีทองแบบเรียบ (Gold High-Heel Pumps)
const REST_ARM_Z = 0.62;
const REST_LEG_Z = 0.022;
const HIPS_BASE_Y = 0.8065;
const BASE_THIGH_LEN = 0.362;
const BASE_CALF_LEN = 0.358;
const MORPH_GROWTH = {
  thighExtend: 0.024,   // ยืดต้นขา +2.4 ซม.
  calfExtend: 0.024,    // ยืดน่อง +2.4 ซม.
  heelLift: 0.052       // ยกระดับข้อเท้ารองรับส้นสูงสีทอง +5.2 ซม. (รวมเพิ่มความสูง 155 -> 165 ซม. พอดีเป๊ะ)
};
const TOTAL_HEIGHT_GROWTH = MORPH_GROWTH.thighExtend + MORPH_GROWTH.calfExtend + MORPH_GROWTH.heelLift;

function createBodyRigHierarchy(morphAmount = 0) {
  const hips = new THREE.Bone();
  hips.name = 'hips';
  hips.position.set(0, HIPS_BASE_Y + TOTAL_HEIGHT_GROWTH * morphAmount, 0);

  const spine = new THREE.Bone();
  spine.name = 'spine';
  spine.position.set(0, 0.134, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'chest';
  chest.position.set(0, 0.160, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'neck';
  neck.position.set(0, 0.178, -0.004);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'head';
  // เพิ่มความยาวช่วงคอ +2.6 ซม. ให้ทั้งสองร่างดูระหงสมส่วน ไม่ตันติดไหปลาร้า
  head.position.set(0, 0.150, 0.004);
  neck.add(head);

  function makeArmChain(side, tag) {
    const shoulder = new THREE.Bone();
    shoulder.name = `shoulder${tag}`;
    shoulder.rotation.order = 'YXZ';
    shoulder.position.set(side * 0.052, 0.146, -0.005);
    chest.add(shoulder);

    const upperArm = new THREE.Bone();
    upperArm.name = `upperArm${tag}`;
    upperArm.rotation.order = 'XZY';
    upperArm.position.set(side * 0.081, -0.022, 0);
    upperArm.rotation.z = side * REST_ARM_Z;
    shoulder.add(upperArm);

    const foreArm = new THREE.Bone();
    foreArm.name = `foreArm${tag}`;
    foreArm.position.set(0, -0.212, 0);
    upperArm.add(foreArm);

    const hand = new THREE.Bone();
    hand.name = `hand${tag}`;
    hand.position.set(0, -0.198, 0.010);
    foreArm.add(hand);

    return { shoulder, upperArm, foreArm, hand };
  }

  const thighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * morphAmount;
  const calfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * morphAmount;

  function makeLegChain(side, tag) {
    const thigh = new THREE.Bone();
    thigh.name = `thigh${tag}`;
    thigh.position.set(side * 0.095, -0.018, 0.004);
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

const SNEAKER_SOLE_H = 0.020;
const PUMP_INSTEP_DROP = 0.096;
const FOOT_SOLE_DROP = 0.0485;   // ระยะดิ่งจากข้อเท้าลงสู่ฝ่าเท้าแบนราบ (0 องศา) ให้ฝ่าเท้าแตะ y = 0 พอดีเมื่อถอดรองเท้า
const ANKLE_STUB_DROP = 0.022;   // ยืดแนวขา SDF ลงต่ำกว่าระนาบตัดข้อเท้าเพื่อให้ Normal บริเวณข้อเท้าตั้งตรงสมบูรณ์ 100% ไร้การบิดขอบล่าง

function makeBodySDFEvaluator(p, restPts, opts = {}) {
  const yShift = opts.yShift || 0;
  const isMask = !!opts.isMask;
  const { shPos, elPos, wrPos, hpPos, knPos, akPos } = restPts;

  const lowHipX = p.lowerHipX || 0.150;
  const lowHipZ = p.lowerHipZ || 0.090;
  const pelvisBackZ = p.pelvisBackZ || 0.095;

  // 1. โครงลำตัวส่วนกลาง เอวคอด และเชิงกราน:
  // ขยายแกนสะโพกด้านข้างให้ผายโค้งกลมสวยและสลักแนวหลังส่วนล่างให้เว้ามนเป็น S-curve รับกับแก้มก้น
  const pelvCoreX = isMask ? lowHipX * 0.84 : lowHipX;
  const pelvCoreZf = isMask ? 0.088 : lowHipZ;
  const ys = [
    0.668, 0.715, 0.768, 0.825, 0.888,
    0.955, 1.020, 1.078, 1.135, 1.188,
    1.236, 1.272, 1.302
  ];
  const hipWaistSpan = lowHipX - p.waistX;
  const rxs = [
    0.044,
    pelvCoreX * 0.80,
    pelvCoreX,
    isMask ? (p.waistX + hipWaistSpan * 0.72) : (p.waistX + hipWaistSpan * 0.84),
    p.waistX + hipWaistSpan * 0.44,
    p.waistX,
    THREE.MathUtils.lerp(p.waistX, p.chestX, 0.14),
    THREE.MathUtils.lerp(p.waistX, p.chestX, 0.54),
    p.chestX,
    p.chestX * 1.01,
    0.096,
    0.055,
    0.046
  ];
  const zFronts = [
    0.040,
    pelvCoreZf * 0.80,
    pelvCoreZf,
    THREE.MathUtils.lerp(p.waistZ, lowHipZ, isMask ? 0.66 : 0.80),
    THREE.MathUtils.lerp(p.waistZ, lowHipZ, 0.40),
    p.waistZ,
    THREE.MathUtils.lerp(p.waistZ, p.chestZ, 0.16),
    THREE.MathUtils.lerp(p.waistZ, p.chestZ, 0.54),
    p.chestZ,
    p.chestZ * 0.92,
    0.056,
    0.041,
    0.037
  ];

  const scapulaBackZ = -(p.chestBackZ || 0.078);
  const lumbarBackZ = -(p.waistBackZ || 0.082);
  const pelvisBack = -(isMask ? pelvisBackZ * 0.90 : pelvisBackZ);
  const zBacks = [
    -0.052,
    pelvisBack * 0.84,
    pelvisBack,
    THREE.MathUtils.lerp(lumbarBackZ, -pelvisBackZ, isMask ? 0.62 : 0.80),
    THREE.MathUtils.lerp(lumbarBackZ, -pelvisBackZ, isMask ? 0.18 : 0.42),
    lumbarBackZ,
    THREE.MathUtils.lerp(lumbarBackZ, scapulaBackZ, isMask ? 0.30 : 0.20),
    THREE.MathUtils.lerp(lumbarBackZ, scapulaBackZ, 0.64),
    scapulaBackZ,
    scapulaBackZ * 0.96,
    -0.060,
    -0.043,
    -0.039
  ];

  const spRx = createMonotoneSpline(ys, rxs);
  const spZf = createMonotoneSpline(ys, zFronts);
  const spZb = createMonotoneSpline(ys, zBacks);

  const TAB_N = 900;
  const Y_MIN = 0.668, Y_MAX = 1.302, INV_DY = TAB_N / (Y_MAX - Y_MIN);
  const Y_MID = 0.5 * (Y_MIN + Y_MAX), Y_HALF = 0.5 * (Y_MAX - Y_MIN);
  const tabRx = new Float32Array(TAB_N + 1);
  const tabRz = new Float32Array(TAB_N + 1);
  const tabZc = new Float32Array(TAB_N + 1);
  const tabSlopeScale = new Float32Array(TAB_N + 1);
  for (let i = 0; i <= TAB_N; i++) {
    const yy = Y_MIN + (Y_MAX - Y_MIN) * (i / TAB_N);
    const zf = spZf(yy);
    const zb = spZb(yy);
    tabRx[i] = spRx(yy);
    tabRz[i] = 0.5 * (zf - zb);
    tabZc[i] = 0.5 * (zf + zb);
  }
  smoothProfileTable1D(tabRx, 8);
  smoothProfileTable1D(tabRz, 8);
  smoothProfileTable1D(tabZc, 8);

  const dyTorsoStep = (Y_MAX - Y_MIN) / TAB_N;
  for (let i = 0; i <= TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(TAB_N, i + 1);
    const span = (iNext - iPrev) * dyTorsoStep || dyTorsoStep;
    const drx = (tabRx[iNext] - tabRx[iPrev]) / span;
    const drz = (tabRz[iNext] - tabRz[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drx), Math.abs(drz));
    tabSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }
  smoothProfileTable1D(tabSlopeScale, 24);

  const armS = p.armScale;
  const legS = p.legScale;

  // แนวแขนไร้รอยคลื่นแบบ Single Unbroken Monotonic C2 Spline (หัวไหล่ -> ต้นแขน -> ข้อศอก -> ท่อนแขน -> ข้อมือ)
  // ขจัดรอยต่อแคปซูลและวงคอด 2 วงบนต้นแขน/ข้อศอกอย่างสมบูรณ์
  const sinArm = Math.sin(REST_ARM_Z);
  const cosArm = Math.cos(REST_ARM_Z);
  const upperArmLen = Math.hypot(elPos.x - shPos.x, elPos.y - shPos.y);
  const foreArmPlanarLen = Math.hypot(wrPos.x - elPos.x, wrPos.y - elPos.y);
  const armTotalLen = upperArmLen + foreArmPlanarLen;
  const ARM_S_MIN = -0.028;
  const ARM_S_MAX = armTotalLen + 0.004;
  const ARM_TAB_N = 600;
  const ARM_INV_DS = ARM_TAB_N / (ARM_S_MAX - ARM_S_MIN);
  const ARM_S_MID = 0.5 * (ARM_S_MIN + ARM_S_MAX);
  const ARM_S_HALF = 0.5 * (ARM_S_MAX - ARM_S_MIN);

  const rWristScale = Math.min(armS, 1.02);
  const armSKnots = [
    ARM_S_MIN,
    0.000,
    upperArmLen * 0.34,
    upperArmLen * 0.70,
    upperArmLen,
    upperArmLen + foreArmPlanarLen * 0.32,
    upperArmLen + foreArmPlanarLen * 0.68,
    armTotalLen,
    ARM_S_MAX
  ];
  // เส้นโค้งรัศมีลดหลั่นแบบ Monotonic ต่อเนื่องตลอดทั้งท่อนแขน รับหน้าตัดข้อมือทรงรีแนบฝ่ามือกลมกลืนไร้ขั้นตัด
  const spArmRPerp = createMonotoneSpline(armSKnots, [
    0.0405 * armS,
    0.0392 * armS,
    0.0358 * armS,
    0.0326 * armS,
    0.0294 * armS,
    0.0270 * armS,
    0.0212 * armS,
    0.0138 * rWristScale,
    0.0128 * rWristScale
  ]);
  const spArmRZ = createMonotoneSpline(armSKnots, [
    0.0410 * armS,
    0.0396 * armS,
    0.0364 * armS,
    0.0332 * armS,
    0.0302 * armS,
    0.0280 * armS,
    0.0228 * armS,
    0.0170 * rWristScale,
    0.0158 * rWristScale
  ]);
  const spArmZc = createMonotoneSpline(
    [ARM_S_MIN, 0.0, upperArmLen, armTotalLen, ARM_S_MAX],
    [shPos.z, shPos.z, elPos.z, wrPos.z, wrPos.z]
  );

  const armRPerp = new Float32Array(ARM_TAB_N + 1);
  const armRZ = new Float32Array(ARM_TAB_N + 1);
  const armZc = new Float32Array(ARM_TAB_N + 1);
  const armSlopeScale = new Float32Array(ARM_TAB_N + 1);
  for (let i = 0; i <= ARM_TAB_N; i++) {
    const ss = ARM_S_MIN + (ARM_S_MAX - ARM_S_MIN) * (i / ARM_TAB_N);
    armRPerp[i] = spArmRPerp(ss);
    armRZ[i] = spArmRZ(ss);
    armZc[i] = spArmZc(ss);
  }
  smoothProfileTable1D(armRPerp, 16);
  smoothProfileTable1D(armRZ, 16);
  smoothProfileTable1D(armZc, 12);

  const dsArmStep = (ARM_S_MAX - ARM_S_MIN) / ARM_TAB_N;
  for (let i = 0; i <= ARM_TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(ARM_TAB_N, i + 1);
    const span = (iNext - iPrev) * dsArmStep || dsArmStep;
    const drp = (armRPerp[iNext] - armRPerp[iPrev]) / span;
    const drz = (armRZ[iNext] - armRZ[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drp), Math.abs(drz));
    armSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }

  // 2. โครงสะโพก-ต้นขา-เข่า-น่อง-ข้อเท้าแบบ Single Unbroken C2 Spline (LEG_TAB_N = 900)
  const legSpanY = Math.max(0.20, hpPos.y - akPos.y);
  const LEG_Y_MIN = akPos.y - ANKLE_STUB_DROP;
  const LEG_Y_MAX = hpPos.y + (isMask ? 0.108 : 0.045);
  const LEG_TAB_N = 900;
  const LEG_INV_DY = LEG_TAB_N / (LEG_Y_MAX - LEG_Y_MIN);
  const LEG_Y_MID = 0.5 * (LEG_Y_MIN + LEG_Y_MAX);
  const LEG_Y_HALF = 0.5 * (LEG_Y_MAX - LEG_Y_MIN);

  const axisYKnots = [LEG_Y_MIN, akPos.y, knPos.y, hpPos.y, LEG_Y_MAX];
  const spLegCx = createMonotoneSpline(axisYKnots, [
    akPos.x,
    akPos.x,
    knPos.x,
    hpPos.x,
    isMask ? hpPos.x * 0.75 : hpPos.x * 0.86
  ]);
  const spLegCz = createMonotoneSpline(axisYKnots, [
    akPos.z,
    akPos.z,
    knPos.z,
    hpPos.z - 0.008,
    hpPos.z - 0.012
  ]);

  const thOut = p.thighOuter || 0.084;
  const thIn = p.thighInner || 0.070;
  const thFr = p.thighFront || 0.078;
  const thBk = p.thighBack || 0.086;

  // ช่วงต้นขา-เข่า-น่องอิ่มสมดุล แล้วคอดเพรียวลงสู่เอ็นร้อยหวายและข้อเท้าตามสัดส่วนมนุษย์ผู้หญิงจริง (ไร้ข้อเท้าหนาโปนเป็นท่อน)
  const ankleS = isMask ? 0.96 : 0.96;
  const sKnots = [-0.04, 0.00, 0.045, 0.11, 0.21, 0.34, 0.50, 0.66, 0.81, 0.93, 1.03, 1.15];
  const spROut = createMonotoneSpline(sKnots, [
    0.0234 * ankleS,
    0.0236 * ankleS,
    0.0246 * ankleS,
    0.0278 * ankleS,
    0.0385 * legS,
    0.0520 * legS,
    0.0542 * legS,
    THREE.MathUtils.lerp(0.0542 * legS, thOut, 0.50),
    thOut * 0.94,
    thOut * 1.03,
    isMask ? thOut * 0.96 : thOut * 0.84,
    isMask ? thOut * 0.55 : thOut * 0.58
  ]);
  const spRIn = createMonotoneSpline(sKnots, [
    0.0230 * ankleS,
    0.0232 * ankleS,
    0.0242 * ankleS,
    0.0270 * ankleS,
    0.0362 * legS,
    0.0482 * legS,
    0.0500 * legS,
    THREE.MathUtils.lerp(0.0500 * legS, thIn, 0.54),
    thIn * 0.95,
    thIn * 0.99,
    thIn * 0.84,
    thIn * 0.52
  ]);
  const spRFront = createMonotoneSpline(sKnots, [
    0.0250 * ankleS,
    0.0252 * ankleS,
    0.0260 * ankleS,
    0.0285 * ankleS,
    0.0372 * legS,
    0.0476 * legS,
    0.0518 * legS,
    THREE.MathUtils.lerp(0.0518 * legS, thFr, 0.52),
    thFr * 0.95,
    thFr * 1.01,
    isMask ? thFr * 0.90 : thFr * 0.80,
    thFr * 0.54
  ]);
  const spRBack = createMonotoneSpline(sKnots, [
    0.0246 * ankleS,
    0.0248 * ankleS,
    0.0256 * ankleS,
    0.0294 * ankleS,
    0.0420 * legS,
    0.0575 * legS,
    0.0536 * legS,
    THREE.MathUtils.lerp(0.0536 * legS, thBk, 0.52),
    thBk * 0.94,
    isMask ? thBk * 0.92 : thBk * 0.96,
    isMask ? thBk * 0.78 : thBk * 0.78,
    thBk * 0.50
  ]);

  const legXMid = new Float32Array(LEG_TAB_N + 1);
  const legRx = new Float32Array(LEG_TAB_N + 1);
  const legZMid = new Float32Array(LEG_TAB_N + 1);
  const legRz = new Float32Array(LEG_TAB_N + 1);
  const legSlopeScale = new Float32Array(LEG_TAB_N + 1);

  for (let i = 0; i <= LEG_TAB_N; i++) {
    const yy = LEG_Y_MIN + (LEG_Y_MAX - LEG_Y_MIN) * (i / LEG_TAB_N);
    const s = clamp((yy - akPos.y) / legSpanY, sKnots[0], sKnots[sKnots.length - 1]);
    const cx = spLegCx(yy);
    const cz = spLegCz(yy);
    const rOut = spROut(s);
    let rIn = spRIn(s);
    const yTorsoRef = yy - yShift;
    if (yTorsoRef < 0.688) {
      const maxMedial = Math.max(0.024, cx - 0.0048);
      const clampT = smoothstep01((0.688 - yTorsoRef) / 0.038);
      rIn = THREE.MathUtils.lerp(rIn, Math.min(rIn, maxMedial), clampT);
    }
    const rFr = spRFront(s);
    const rBk = spRBack(s);

    legXMid[i] = cx + 0.5 * (rOut - rIn);
    legRx[i] = 0.5 * (rOut + rIn);
    legZMid[i] = cz + 0.5 * (rFr - rBk);
    legRz[i] = 0.5 * (rFr + rBk);
  }
  smoothProfileTable1D(legXMid, 10);
  smoothProfileTable1D(legRx, 10);
  smoothProfileTable1D(legZMid, 10);
  smoothProfileTable1D(legRz, 10);

  const dyLegStep = (LEG_Y_MAX - LEG_Y_MIN) / LEG_TAB_N;
  for (let i = 0; i <= LEG_TAB_N; i++) {
    const iPrev = Math.max(0, i - 1), iNext = Math.min(LEG_TAB_N, i + 1);
    const span = (iNext - iPrev) * dyLegStep || dyLegStep;
    const drx = (legRx[iNext] - legRx[iPrev]) / span;
    const drz = (legRz[iNext] - legRz[iPrev]) / span;
    const maxSlope = Math.max(Math.abs(drx), Math.abs(drz));
    legSlopeScale[i] = 1.0 / Math.sqrt(1.0 + maxSlope * maxSlope);
  }
  smoothProfileTable1D(legSlopeScale, 20);

  return function evalSDF(px, y, z) {
    const ax = px < 0 ? -px : px;
    const yt = y - yShift;

    // 1. ลำตัว เอว และเชิงกรานแบบ Pure Elliptical Spline ต่อเนื่องชิ้นเดียว
    const yc = clamp(yt, Y_MIN, Y_MAX);
    const fi = (yc - Y_MIN) * INV_DY;
    const i0 = Math.min(TAB_N - 1, fi | 0);
    const ft = fi - i0;
    let rx = tabRx[i0] + (tabRx[i0 + 1] - tabRx[i0]) * ft;
    let rz = tabRz[i0] + (tabRz[i0 + 1] - tabRz[i0]) * ft;
    let zc = tabZc[i0] + (tabZc[i0 + 1] - tabZc[i0]) * ft;
    const tSlope = tabSlopeScale[i0] + (tabSlopeScale[i0 + 1] - tabSlopeScale[i0]) * ft;

    if (p.bellyDepth > 0.001 && yt > 0.72 && yt < 1.16) {
      const tb = (yt - p.bellyY) / 0.135;
      const bg = Math.exp(-tb * tb);
      const bAdd = 0.5 * p.bellyDepth * bg;
      rz += bAdd;
      zc += bAdd;
      rx += p.bellyWidth * bg;
    }

    const dz = z - zc;
    const qx = ax / rx, qz = dz / rz;
    const k0 = Math.sqrt(qx * qx + qz * qz);
    const r1x = ax / (rx * rx), r1z = dz / (rz * rz);
    const k1 = Math.sqrt(r1x * r1x + r1z * r1z);
    const d2d = (k0 < 1e-6 ? -Math.min(rx, rz) : (k0 * (k0 - 1.0)) / k1) * tSlope;
    const dySigned = Math.abs(yt - Y_MID) - Y_HALF;
    const ox = Math.max(d2d, 0.0), oy = Math.max(dySigned, 0.0);
    let d = Math.min(Math.max(d2d, dySigned), 0.0) + Math.sqrt(ox * ox + oy * oy);

    // 1B. โครงสร้างช่วงหัวหน่าวและร่องรักตามกายวิภาคจริง (Anatomical Mons Pubis & Pelvic Cleft — แยกสรีระร่างปกติ/ร่างหน้ากาก)
    if (yt > 0.64 && yt < 0.83) {
      const dMons = sdRoundCone(ax, yt, z, 0.0, 0.752, 0.048, 0.0, 0.696, 0.018, 0.044, 0.026);
      // หดปลายด้านหลังของพื้นเชิงกรานให้เรียวกระชับไม่ป่องคั่นช่วงล่างของร่องก้น
      const dPerineum = sdRoundCone(ax, yt, z, 0.0, 0.696, 0.018, 0.0, 0.684, -0.022, 0.022, 0.018);
      let dPelvicFloor = smin(dMons, dPerineum, 0.016);

      // เนินขอบข้างร่องรัก: ร่างปกติทรงนุ่มผ่อนคลายกว่า (วางกลมกลืนใต้ขนลับ) | ร่างหน้ากากทรงกระชับเรียวเนียนได้รูป
      const labCx = isMask ? 0.0102 : 0.0136;
      const labRx = isMask ? 0.0092 : 0.0114;
      const labRy = isMask ? 0.0155 : 0.0176;
      const labRz = isMask ? 0.0285 : 0.0300;
      const dLabia = sdEllipsoid(ax, yt, z, labCx, 0.694, 0.006, labRx, labRy, labRz);
      dPelvicFloor = smin(dPelvicFloor, dLabia, 0.010);

      d = smin(d, dPelvicFloor, 0.022);

      // แกะร่องรักแนวกึ่งกลาง 3 มิติ (Anatomical Pelvic Cleft): ร่างปกติเปิดนุ่มกว้างกว่าเล็กน้อย, ร่างหน้ากากเรียวกระชับคมสวย
      if (ax < 0.022 && yt > 0.658 && yt < 0.734 && z > -0.030 && z < 0.052) {
        const cleftEnv = smoothstep01((0.732 - yt) / 0.024)
          * smoothstep01((yt - 0.660) / 0.014)
          * smoothstep01((z + 0.028) / 0.016)
          * (1.0 - smoothstep01((z - 0.030) / 0.018));
        const cleftW = isMask ? 0.0036 : 0.0060;
        const cleftDepth = isMask ? 0.0066 : 0.0058;
        d += cleftDepth * Math.exp(-Math.pow(ax / cleftW, 2)) * cleftEnv;
      }
    }

    // 2. ลำคอเพรียวสมส่วนรับกับไหล่และแนวสันกรามใหม่ (สีผิวมนุษย์ 100% ไร้สีเขียวล้นลงลำคอ)
    if (yt > 1.20) {
      const dNeck = sdRoundCone(ax, yt, z, 0.0, 1.258, -0.006, 0.0, 1.488, -0.003, 0.045, 0.041);
      d = smin(d, dNeck, 0.036);
    }

    // 3. หน้าอกแยกสัดส่วนชัดเจนตามร่าง:
    // - ร่างปกติ (bustSize = 0.025 -> bT ≈ 0): คัพ B ขนาดพอดี ทรงหยดน้ำอ่อนๆ คล้อยตามแรงโน้มถ่วงธรรมชาติ ไม่แข็งกลม
    // - ร่างหน้ากาก (bustSize = 0.056 -> bT = 1): คงทรงนางแบบอิ่มกระชับ ร่องอกธรรมชาติชัดเจนตามสเปกเดิม 100%
    if (yt > 0.94 && yt < 1.32 && z > -0.08) {
      const bT = smoothstep01((p.bustSize - 0.024) / 0.032);
      const bCx = THREE.MathUtils.lerp(0.055, 0.051 + 0.056 * 0.115, bT);
      const bCy = p.bustY - p.bustSize * p.bustDroop;
      const bCzBase = THREE.MathUtils.lerp(p.chestZ * 0.62 + 0.012, p.chestZ * 0.46 + 0.056 * 0.76, bT);

      const bRxIn = THREE.MathUtils.lerp(0.042, 0.045 + 0.056 * 0.35, bT);
      const bRxOut = THREE.MathUtils.lerp(0.045, 0.046 + 0.056 * 0.41, bT);
      const bRyUp = THREE.MathUtils.lerp(0.048, 0.050 + 0.056 * 0.47, bT);
      const bRyDown = THREE.MathUtils.lerp(0.036, 0.044 + 0.056 * 0.37, bT);
      const bRz = THREE.MathUtils.lerp(0.0365, 0.036 + 0.056 * 0.66, bT);

      const bdy = yt - bCy;
      const normTeardropShiftZ = 0.0042 * Math.exp(-Math.pow((bdy + 0.014) / 0.028, 2))
        - 0.0055 * Math.pow(clamp(bdy / bRyUp, 0.0, 1.0), 1.48);
      const maskTeardropShiftZ = p.bustSize * 0.095 * Math.exp(-Math.pow((bdy + 0.011) / 0.036, 2))
        - p.bustSize * 0.090 * Math.pow(clamp(bdy / bRyUp, 0.0, 1.0), 1.65);
      const lowerFullShiftZ = THREE.MathUtils.lerp(normTeardropShiftZ, maskTeardropShiftZ, bT);
      const bdx = ax - bCx;
      const bdz = z - (bCzBase + lowerFullShiftZ);

      const bRx = bdx < 0 ? bRxIn : bRxOut;
      const bRy = bdy >= 0 ? bRyUp : bRyDown;
      const bqx = bdx / bRx, bqy = bdy / bRy, bqz = bdz / bRz;
      const bk0 = Math.sqrt(bqx * bqx + bqy * bqy + bqz * bqz);
      const br1x = bdx / (bRx * bRx), br1y = bdy / (bRy * bRy), br1z = bdz / (bRz * bRz);
      let dBust = bk0 < 1e-6
        ? -Math.min(bRx, Math.min(bRy, bRz))
        : (bk0 * (bk0 - 1.0)) / Math.sqrt(br1x * br1x + br1y * br1y + br1z * br1z);

      // เนินอกส่วนบนเต็มอิ่มสำหรับร่างหน้ากาก (ลดลงอย่างเป็นธรรมชาติในร่างปกติคัพ B ทรงหยดน้ำ)
      if (bT > 0.08) {
        const dUpperPole = sdRoundCone(
          ax, yt, z,
          0.045, 1.224, p.chestZ * 0.36,
          bCx * 0.94, bCy + 0.020, bCzBase * 0.88,
          THREE.MathUtils.lerp(0.015, 0.031, bT),
          bRxIn * 0.82
        );
        dBust = smin(dBust, dUpperPole, THREE.MathUtils.lerp(0.018, 0.026, bT));
      }

      // ร่องอกกึ่งกลาง (Natural Cleavage Valley) ชัดเจนในร่างหน้ากาก และเปิดช่องอกนุ่มนวลในร่างปกติคัพ B
      if (bT > 0.12) {
        const cleavGap = 0.0018 + 0.0056 * smoothstep01((z - (p.chestZ + 0.016)) / 0.056);
        dBust = smax(dBust, cleavGap - ax, THREE.MathUtils.lerp(0.014, 0.0085, bT));
      }

      const medialCleavMask = bT * (1.0 - smoothstep01((ax - 0.008) / 0.026))
        * smoothstep01((z - (p.chestZ - 0.005)) / 0.030);
      const kRibBlend = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.036, 0.040, bT), 0.0085, medialCleavMask);
      d = smin(d, dBust, kRibBlend);
    }

    // 4. สะโพกและแก้มก้นทรงรีโค้งกลมบริสุทธิ์ 100% (Pure Unwarped Convex Peach-Round Glutes — ไร้คลื่น ไร้รอยหัก ไร้รอยพับ):
    if (yt > 0.50 && yt < 1.02 && z < 0.08) {
      const gT = smoothstep01((p.gluteDepth - 0.012) / 0.044);
      const gCx = 0.052 + 0.015 * gT;
      const gCy = 0.742 + 0.008 * gT;
      const gCz = -0.042 - p.gluteDepth * 0.54;
      const gRx = 0.072 + 0.038 * gT; // ผายกลมออกด้านข้างอย่างอิ่มสวย
      const gRy = 0.106 + 0.026 * gT;
      const gRz = 0.056 + p.gluteDepth * 0.72; // โค้งมนไม่แหลมยื่นด้านหลัง

      // ใช้สมการทรงรีบริสุทธิ์ไร้การบิดแกน (Zero spatial warp) + ค่าเชื่อม smin กว้างพิเศษให้ผิวเรียบเนียนเป็นเส้นโค้งเดียวต่อเนื่อง
      const dGlute = sdEllipsoid(ax, yt, z, gCx, gCy, gCz, gRx, gRy, gRz);

      // ค่าเชื่อม smin พอดีทรงรีแก้มก้นโค้งกลมบริสุทธิ์ ไม่ดึงขอบล่างลำตัวขึ้นมาเป็นสันนูนขวางก้น
      const kGluteBlend = 0.056 + 0.010 * gT;
      d = smin(d, dGlute, kGluteBlend);
    }

    // 5. หัวไหล่โค้งมนไร้สันเหลี่ยม (Seamless Organic Deltoid & Trapezius) + แนวแขนเรียบเนียนไร้คลื่น
    if (yt > 0.70 && yt < 1.44) {
      // แนวบ่า-ไหปลาร้า-กล้ามเนื้อคอลาดโค้งนุ่มนวลสู่หัวไหล่ไร้สันเหลี่ยมทั้งด้านหน้าและด้านหลัง
      const dTrap = sdRoundCone(
        ax, y, z,
        0.028, shPos.y + 0.042, -0.008,
        shPos.x - 0.005, shPos.y + 0.005, shPos.z,
        0.042, 0.041 * armS
      );
      d = smin(d, dTrap, 0.042);

      // โดมหัวไหล่โค้งกลมมน (Rounded Deltoid Dome) เชื่อมโคนแขนกับลำตัวเป็นเนื้อเดียวกันไร้ขอบตัด
      const dDeltoid = sdEllipsoid(
        ax, y, z,
        shPos.x - 0.003, shPos.y - 0.004, shPos.z,
        0.043 * armS, 0.043 * armS, 0.042 * armS
      );
      d = smin(d, dDeltoid, 0.036);

      // เชื่อมรอยพับรักแร้เฉพาะโคนไหล่ติดลำตัวอย่างอ่อนโยน ไม่สร้างรอยคอดบนต้นแขน
      const dAxillaWeb = sdRoundCone(
        ax, y, z,
        0.090, shPos.y - 0.028, 0.002,
        shPos.x - 0.004, shPos.y - 0.006, shPos.z,
        0.028, 0.030
      );
      d = smin(d, dAxillaWeb, 0.026);

      // แขนทั้งท่อนจากตาราง C2 Monotonic Spline พร้อมปิดปลายบนด้วยโดมทรงรีโค้งมน (ลบฝาตัดแบนที่เป็นต้นเหตุเส้นเหลี่ยมหัวไหล่!)
      const relAx = ax - shPos.x;
      const relDy = shPos.y - y;
      const sArm = relAx * sinArm + relDy * cosArm;
      const qPerp = relAx * cosArm - relDy * sinArm;

      const sc = clamp(sArm, 0.0, ARM_S_MAX);
      const afi = (sc - ARM_S_MIN) * ARM_INV_DS;
      const ai0 = Math.min(ARM_TAB_N - 1, Math.max(0, afi | 0));
      const aft = afi - ai0;

      const rP = armRPerp[ai0] + (armRPerp[ai0 + 1] - armRPerp[ai0]) * aft;
      const rZ = armRZ[ai0] + (armRZ[ai0 + 1] - armRZ[ai0]) * aft;
      const zcA = armZc[ai0] + (armZc[ai0 + 1] - armZc[ai0]) * aft;
      const aSlope = armSlopeScale[ai0] + (armSlopeScale[ai0 + 1] - armSlopeScale[ai0]) * aft;
      const dzArm = z - zcA;

      let dArm;
      if (sArm < 0.0) {
        // โดมหัวไหล่ครึ่งทรงรีเรียบเนียน C1 ต่อเนื่องจากท่อนต้นแขน ไร้สันตัดขอบบน
        const rTop = 0.5 * (rP + rZ);
        const aqx = qPerp / rP, aqz = dzArm / rZ, aqs = sArm / rTop;
        const ak0 = Math.sqrt(aqx * aqx + aqz * aqz + aqs * aqs);
        const ar1x = qPerp / (rP * rP), ar1z = dzArm / (rZ * rZ), ar1s = sArm / (rTop * rTop);
        const ak1 = Math.sqrt(ar1x * ar1x + ar1z * ar1z + ar1s * ar1s) || 1.0;
        dArm = ak0 < 1e-6 ? -Math.min(rP, rZ) : (ak0 * (ak0 - 1.0)) / ak1;
      } else {
        const aqx = qPerp / rP, aqz = dzArm / rZ;
        const ak0 = Math.sqrt(aqx * aqx + aqz * aqz);
        const ar1x = qPerp / (rP * rP), ar1z = dzArm / (rZ * rZ);
        const ak1 = Math.sqrt(ar1x * ar1x + ar1z * ar1z);
        const d2dArm = (ak0 < 1e-6 ? -Math.min(rP, rZ) : (ak0 * (ak0 - 1.0)) / ak1) * aSlope;
        const dsBot = sArm - ARM_S_MAX;
        const aox = Math.max(d2dArm, 0.0), aoy = Math.max(dsBot, 0.0);
        dArm = Math.min(Math.max(d2dArm, dsBot), 0.0) + Math.sqrt(aox * aox + aoy * aoy);
      }

      d = smin(d, dArm, 0.036);
    }

    // 6. ขาทั้งแท่งไร้รอยต่อ + หลังเท้าโค้งรับรองเท้าส้นสูงทรงเพรียว/เท้าเปล่าอย่างสมส่วนไม่ทะลุปลายรองเท้า
    if (y < LEG_Y_MAX + 0.06) {
      const lyc = clamp(y, LEG_Y_MIN, LEG_Y_MAX);
      const lfi = (lyc - LEG_Y_MIN) * LEG_INV_DY;
      const li0 = Math.min(LEG_TAB_N - 1, lfi | 0);
      const lft = lfi - li0;

      const lxMid = legXMid[li0] + (legXMid[li0 + 1] - legXMid[li0]) * lft;
      const lrx = legRx[li0] + (legRx[li0 + 1] - legRx[li0]) * lft;
      const lzMid = legZMid[li0] + (legZMid[li0 + 1] - legZMid[li0]) * lft;
      const lrz = legRz[li0] + (legRz[li0 + 1] - legRz[li0]) * lft;
      const lSlope = legSlopeScale[li0] + (legSlopeScale[li0 + 1] - legSlopeScale[li0]) * lft;

      const ldx = ax - lxMid;
      const ldz = z - lzMid;
      const lqx = ldx / lrx, lqz = ldz / lrz;
      const lk0 = Math.sqrt(lqx * lqx + lqz * lqz);
      const lr1x = ldx / (lrx * lrx), lr1z = ldz / (lrz * lrz);
      const lk1 = Math.sqrt(lr1x * lr1x + lr1z * lr1z);
      const d2dLeg = (lk0 < 1e-6 ? -Math.min(lrx, lrz) : (lk0 * (lk0 - 1.0)) / lk1) * lSlope;
      const dyLeg = Math.abs(y - LEG_Y_MID) - LEG_Y_HALF;
      const lox = Math.max(d2dLeg, 0.0), loy = Math.max(dyLeg, 0.0);
      let dLeg = Math.min(Math.max(d2dLeg, dyLeg), 0.0) + Math.sqrt(lox * lox + loy * loy);

      // คงความต่อเนื่องทรงกระบอกของข้อเท้าลงมาจนถึงระดับ ANKLE_STUB_DROP (ไม่บีบหดเข้าเป็นขั้นเงา เพื่อเชื่อมกลมกลืนกับโมเดลเท้า 3 มิติ)
      dLeg = smax(dLeg, (akPos.y - ANKLE_STUB_DROP) - y, 0.0025);

      if (yt < 0.674) {
        dLeg = smax(dLeg, 0.0048 - ax, 0.004);
      }

      // เชื่อมแก้มก้นโค้งกลมลงสู่ต้นขาด้านหลังด้วยค่า smin กว้างพิเศษเรียบเนียนไร้คลื่นพับ
      d = smin(d, dLeg, 0.048);
    }

    // 7. แกะร่องก้นแนวตั้งเรียวคมพอดีระดับแก้มก้น (ไม่ลากสูงขึ้นไปบนแผ่นหลัง และไม่ขุดร่องขวางใต้ก้นให้เป็นคลื่น)
    if (z < -0.014 && yt > 0.630 && yt < 0.795) {
      const rearEnv = smoothstep01((-z - 0.018) / 0.032);
      const cleftYEnv = smoothstep01((yt - 0.636) / 0.026) * (1.0 - smoothstep01((yt - 0.734) / 0.042));
      const cleftCoreW = isMask ? 0.0070 : 0.0076;
      const cleftCoreD = isMask ? 0.0145 : 0.0105;
      const cleftRollD = isMask ? 0.0032 : 0.0024;
      d += (cleftCoreD * Math.exp(-Math.pow(ax / cleftCoreW, 2))
        + cleftRollD * Math.exp(-Math.pow(ax / 0.0155, 2))) * cleftYEnv * rearEnv;
    }

    // 7B. แกะรูปทรงกลีบรักด้านหน้าสูงขึ้นอย่างสมส่วนตามกายวิภาค (ร่างปกติ: โค้งนุ่มกว้างกว่าเล็กน้อย | ร่างหน้ากาก: เรียวกระชับปิดแนบสนิท)
    if (z > -0.028 && z < 0.072 && yt > 0.646 && yt < 0.774 && ax < 0.036) {
      const antEnv = smoothstep01((yt - 0.650) / 0.018)
        * (1.0 - smoothstep01((yt - 0.744) / 0.028))
        * smoothstep01((z - (-0.026)) / 0.018)
        * (1.0 - smoothstep01((z - 0.056) / 0.016));
      if (antEnv > 0.002) {
        const moundCx = isMask ? 0.0092 : 0.0124;
        const moundW = isMask ? 0.0078 : 0.0095;
        const moundLift = (isMask ? 0.0028 : 0.0024) * Math.exp(-Math.pow((ax - moundCx) / moundW, 2));
        const slitW = isMask ? 0.0028 : 0.0046;
        const slitDepth = (isMask ? 0.0042 : 0.0052) * Math.exp(-Math.pow(ax / slitW, 2));
        d += (slitDepth - moundLift) * antEnv;
      }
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
    isMask: true
  });
  const evalNorm = makeBodySDFEvaluator(def.normalBody, rigNorm.restPts, {
    yShift: 0,
    isMask: false
  });

  // ฟังก์ชันแปลงพิกัดแกน Y แบบต่อเนื่องระหว่างร่างหน้ากาก (165 ซม.) <-> ร่างปกติ (155 ซม.)
  const hpY0 = rigNorm.restPts.hpPos.y, knY0 = rigNorm.restPts.knPos.y, akY0 = rigNorm.restPts.akPos.y;
  const hpY1 = rigMask.restPts.hpPos.y, knY1 = rigMask.restPts.knPos.y, akY1 = rigMask.restPts.akPos.y;
  const normFootMinY = akY0 - ANKLE_STUB_DROP;
  const maskFootMinY = akY1 - ANKLE_STUB_DROP;

  function mapMaskYToNormY(y1) {
    if (y1 >= hpY1) return y1 - TOTAL_HEIGHT_GROWTH;
    if (y1 >= knY1) return knY0 + ((y1 - knY1) / (hpY1 - knY1)) * (hpY0 - knY0);
    if (y1 >= akY1) return akY0 + ((y1 - akY1) / (knY1 - akY1)) * (knY0 - akY0);
    if (y1 > maskFootMinY) {
      return normFootMinY + ((y1 - maskFootMinY) / Math.max(0.01, akY1 - maskFootMinY)) * (akY0 - normFootMinY);
    }
    return normFootMinY;
  }

  function mapNormYToMaskY(y0) {
    if (y0 >= hpY0) return y0 + TOTAL_HEIGHT_GROWTH;
    if (y0 >= knY0) return knY1 + ((y0 - knY0) / (hpY0 - knY0)) * (hpY1 - knY1);
    if (y0 >= akY0) return akY1 + ((y0 - akY0) / (knY0 - akY0)) * (knY1 - akY1);
    if (y0 > normFootMinY) {
      return maskFootMinY + ((y0 - normFootMinY) / Math.max(0.01, akY0 - normFootMinY)) * (akY1 - maskFootMinY);
    }
    return maskFootMinY;
  }

  // 1. สกัดพื้นผิวไร้รอยต่อด้วย Surface Nets ความละเอียดสูง (h = 0.0092) เพื่อขาและสะโพกเรียบเนียนไร้คลื่นทั้งสองร่าง
  const h = 0.0092;
  const halfNx = 68;
  const nx = halfNx * 2;
  const yMin = 0.00, yMax = 1.65;
  const ny = Math.ceil((yMax - yMin) / h);
  const zMin = -0.26, zMax = 0.25;
  const nz = Math.ceil((zMax - zMin) / h);

  const sx = nx + 1, sy = ny + 1, sz = nz + 1;
  const field = new Float32Array(sx * sy * sz).fill(1.0);
  const idx3 = (i, j, k) => (k * sy + j) * sx + i;

  for (let k = 0; k < sz; k++) {
    const z = zMin + k * h;
    for (let j = 0; j < sy; j++) {
      const y = yMin + j * h;
      const maxX = (y > 0.84 && y < 1.56) ? 0.62 : 0.32;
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

  // 2. สร้างกราฟเพื่อนบ้าน CSR สำหรับ Taubin Smoothing, Tangential Iso-surface Projection และการเกลี่ย Skin Weights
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
        const sd = clamp(0.92 * d, -0.020, 0.020);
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

  // Taubin Smoothing 12 รอบ + Tangential Relaxation เพื่อให้ทรง Pear-Hourglass เนียนลื่นไหลไร้รอยพับ
  for (let it = 0; it < 12; it++) {
    laplacianPass(posMaskWorld, 0.50);
    laplacianPass(posMaskWorld, -0.53);
  }
  projectToIsoSurface(posMaskWorld, evalMask, 3, 0.42);
  projectToIsoSurface(posMaskWorld, evalMask, 1, 0.18);
  for (let it = 0; it < 2; it++) {
    laplacianPass(posMaskWorld, 0.24);
    laplacianPass(posMaskWorld, -0.25);
  }

  // เกลี่ยผิวบริเวณบ่า-หัวไหล่-แขนต่อเนื่องไร้รอยต่อ (Seamless Shoulder-Deltoid-Arm Vertex Smoothing)
  const shMaskX = rigMask.restPts.shPos.x;
  const shMaskY = rigMask.restPts.shPos.y;
  function smoothArmRegionPasses(arr, sdfFn, shXRef, shYRef, passes) {
    const sinA = Math.sin(REST_ARM_Z), cosA = Math.cos(REST_ARM_Z);
    const evalMaskW = (x, y) => {
      const absX = Math.abs(x);
      const sA = (absX - shXRef) * sinA + (shYRef - y) * cosA;
      const armW = smoothstep01((sA + 0.042) / 0.065) * smoothstep01((absX - (shXRef - 0.048)) / 0.045);
      // ครอบคลุมช่วงบ่า ไหปลาร้า และหัวไหล่ด้านหน้า-หลังให้โค้งมนเนียนเป็นเนื้อเดียวกับลำตัวและคอ
      const shDomeW = smoothstep01((absX - 0.036) / 0.042)
        * smoothstep01((y - (shYRef - 0.095)) / 0.055)
        * (1.0 - smoothstep01((y - (shYRef + 0.075)) / 0.045));
      return Math.max(armW, shDomeW * 0.88);
    };

    for (let it = 0; it < passes; it++) {
      for (const w of [0.46, -0.48]) {
        for (let i = 0; i < nV; i++) {
          const i3 = i * 3;
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const smMask = evalMaskW(x, y);
          if (smMask <= 0.001) {
            tmp[i3] = x; tmp[i3 + 1] = y; tmp[i3 + 2] = z;
            continue;
          }
          const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
          let mx = 0, my = 0, mz = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            mx += arr[nb]; my += arr[nb + 1]; mz += arr[nb + 2];
          }
          const effW = w * smMask;
          tmp[i3] = x + effW * (mx * inv - x);
          tmp[i3 + 1] = y + effW * (my * inv - y);
          tmp[i3 + 2] = z + effW * (mz * inv - z);
        }
        arr.set(tmp);
      }
    }
    // ดึงเฉพาะแนวตั้งฉากเข้าหาพื้นผิว SDF เบาๆ โดยรักษาความโค้งมนของหัวไหล่และแขนที่เรียบสนิท
    const eps = 0.0022;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
      const smMask = evalMaskW(x, y);
      if (smMask <= 0.001) continue;
      const d = sdfFn(x, y, z);
      const gx = sdfFn(x + eps, y, z) - sdfFn(x - eps, y, z);
      const gy = sdfFn(x, y + eps, z) - sdfFn(x, y - eps, z);
      const gz = sdfFn(x, y, z + eps) - sdfFn(x, y, z - eps);
      const invG = 1 / (Math.sqrt(gx * gx + gy * gy + gz * gz) || 1);
      const sd = clamp(0.60 * d * smMask, -0.008, 0.008);
      arr[i3] = x - sd * gx * invG;
      arr[i3 + 1] = y - sd * gy * invG;
      arr[i3 + 2] = z - sd * gz * invG;
    }
  }
  smoothArmRegionPasses(posMaskWorld, evalMask, shMaskX, shMaskY, 7);

  // เกลี่ยผิวบริเวณสะโพก-แก้มก้น-โคนขาหลังให้เรียบเนียน 100% (12 รอบ Taubin ไร้คลื่น SurfaceNets แม้ภายใต้ไฮไลท์เงาถุงน่อง)
  function smoothGluteRegionPasses(arr, yTorsoOff, passes = 12) {
    const evalGluteW = (x, y, z) => {
      const absX = Math.abs(x);
      const yt = y - yTorsoOff;
      return smoothstep01((absX - 0.015) / 0.022)
        * smoothstep01((yt - 0.54) / 0.06) * (1.0 - smoothstep01((yt - 0.90) / 0.07))
        * smoothstep01((-z + 0.035) / 0.055);
    };
    for (let it = 0; it < passes; it++) {
      for (const w of [0.44, -0.45]) {
        for (let i = 0; i < nV; i++) {
          const i3 = i * 3;
          const x = arr[i3], y = arr[i3 + 1], z = arr[i3 + 2];
          const gw = evalGluteW(x, y, z);
          if (gw <= 0.002) {
            tmp[i3] = x; tmp[i3 + 1] = y; tmp[i3 + 2] = z;
            continue;
          }
          const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
          let mx = 0, my = 0, mz = 0;
          for (let p = s; p < e; p++) {
            const nb = adj[p] * 3;
            mx += arr[nb]; my += arr[nb + 1]; mz += arr[nb + 2];
          }
          const ew = w * gw;
          tmp[i3] = x + ew * (mx * inv - x);
          tmp[i3 + 1] = y + ew * (my * inv - y);
          tmp[i3 + 2] = z + ew * (mz * inv - z);
        }
        arr.set(tmp);
      }
    }
  }
  smoothGluteRegionPasses(posMaskWorld, TOTAL_HEIGHT_GROWTH, 26);

  // สร้างพิกัดอ้างอิงชุด (restPosAttr) และเมล็ดเริ่มต้นของร่างปกติ (posNorm) ด้วยการย่อแกน Y กลับสู่สัดส่วน 155 ซม.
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

  // 3. Level-Set Homotopy Advection จากร่างหน้ากาก -> ร่างปกติ พร้อมเกลี่ยกระจายจุดในแนวสัมผัสผิวให้สม่ำเสมอ
  const evalMaskWarpedToNorm = (x, y, z) => evalMask(x, mapNormYToMaskY(y), z);
  for (const alpha of [0.68, 0.34, 0.0]) {
    const blendFn = alpha === 0
      ? evalNorm
      : (x, y, z) => (1 - alpha) * evalNorm(x, y, z) + alpha * evalMaskWarpedToNorm(x, y, z);
    projectToIsoSurface(posNorm, blendFn, 3, 0.45);
  }

  // Taubin Smoothing 12 รอบบนร่างปกติ + Tangential Iso-surface Projection + Shoulder/Arm Smoothing
  for (let it = 0; it < 12; it++) {
    laplacianPass(posNorm, 0.50);
    laplacianPass(posNorm, -0.53);
  }
  projectToIsoSurface(posNorm, evalNorm, 3, 0.42);
  projectToIsoSurface(posNorm, evalNorm, 1, 0.18);
  for (let it = 0; it < 2; it++) {
    laplacianPass(posNorm, 0.24);
    laplacianPass(posNorm, -0.25);
  }
  smoothArmRegionPasses(posNorm, evalNorm, rigNorm.restPts.shPos.x, rigNorm.restPts.shPos.y, 7);
  smoothGluteRegionPasses(posNorm, 0.0, 14);

  // จัดระดับฐานข้อเท้าด้านในให้ตรงกับระดับข้อเท้าจริงของทั้งสองร่าง
  let minYNorm = Infinity, minYMask = Infinity;
  for (let i = 1; i < posNorm.length; i += 3) {
    if (posNorm[i] < minYNorm) minYNorm = posNorm[i];
    if (posMaskWorld[i] < minYMask) minYMask = posMaskWorld[i];
  }
  const shiftNormY = minYNorm - normFootMinY;
  const shiftMaskY = minYMask - maskFootMinY;
  for (let i = 1; i < posNorm.length; i += 3) {
    posNorm[i] -= shiftNormY;
    posMaskWorld[i] -= shiftMaskY;
  }

  // วัดขนาดหน้าตัดข้อเท้าจริง ณ ระนาบตัดข้อเท้า (ankleY + 0.012) พร้อมค่าเยื้องศูนย์จริง (dx, dz) เทียบกับกระดูกข้อเท้า
  function measureAnkleProfile(posArr, akPt) {
    const targetY = akPt.y + 0.012;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < posArr.length; i += 3) {
      const x = posArr[i], y = posArr[i + 1], z = posArr[i + 2];
      if (x > 0.02 && Math.abs(y - targetY) < 0.005) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const cx = 0.5 * (minX + maxX);
    const cz = 0.5 * (minZ + maxZ);
    return {
      cx, cz,
      dx: cx - akPt.x,
      dz: cz - akPt.z,
      rx: 0.5 * (maxX - minX),
      rz: 0.5 * (maxZ - minZ)
    };
  }
  const normAnkleProfile = measureAnkleProfile(posNorm, rigNorm.restPts.akPos);
  const maskAnkleProfile = measureAnkleProfile(posMaskWorld, rigMask.restPts.akPos);

  // เก็บความสูงเหนือข้อเท้าจริงของทั้ง 2 ร่าง (aAnkleH.x = ร่างปกติ, aAnkleH.y = ร่างหน้ากาก) เพื่อให้ระนาบตัดข้อเท้าและถุงน่องตรงเป๊ะ 0.00 มม. ทุกสถานะ
  const ankleHAttr = new Float32Array(nV * 2);
  for (let i = 0; i < nV; i++) {
    ankleHAttr[i * 2] = posNorm[i * 3 + 1] - akY0;
    ankleHAttr[i * 2 + 1] = posMaskWorld[i * 3 + 1] - akY1;
  }

  // คำนวณ Analytical SDF Normals (ใช้ Pure C2 Analytical Normals บนแก้มก้นและสะโพกเพื่อผิวเรียบเนียนสนิทไร้เปลือกส้ม 100%)
  function computeBlendedSmoothNormals(posArr, sdfFn, yShiftSdf, shXRef, shYRef, isMaskHeight = false) {
    const ana = computeAnalyticalSDFNormals(posArr, (x, y, z) => sdfFn(x, y + yShiftSdf, z));
    const tmpGeo = new THREE.BufferGeometry();
    tmpGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    tmpGeo.setIndex(indices);
    tmpGeo.computeVertexNormals();
    const vNrm = tmpGeo.attributes.normal.array;

    const sinA = Math.sin(REST_ARM_Z), cosA = Math.cos(REST_ARM_Z);
    const yTorsoOffN = isMaskHeight ? TOTAL_HEIGHT_GROWTH : 0.0;
    const evalArmShoulderBlend = (x, y, z = 0) => {
      const absX = Math.abs(x);
      const sA = (absX - shXRef) * sinA + (shYRef - y) * cosA;
      const armW = smoothstep01((sA + 0.048) / 0.068);
      const shW = smoothstep01((absX - 0.035) / 0.045)
        * smoothstep01((y - (shYRef - 0.105)) / 0.060)
        * (1.0 - smoothstep01((y - (shYRef + 0.080)) / 0.045));
      const ytN = y - yTorsoOffN;
      const gluteSmoothW = smoothstep01((absX - 0.016) / 0.024)
        * smoothstep01((ytN - 0.56) / 0.06) * (1.0 - smoothstep01((ytN - 0.88) / 0.07))
        * smoothstep01((-z + 0.020) / 0.050);
      return Math.max(armW, shW, gluteSmoothW * 0.85);
    };

    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < nV; i++) {
        const i3 = i * 3;
        const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
        const wZone = evalArmShoulderBlend(x, y, z);
        if (wZone <= 0.002) {
          tmp[i3] = vNrm[i3]; tmp[i3 + 1] = vNrm[i3 + 1]; tmp[i3 + 2] = vNrm[i3 + 2];
          continue;
        }
        const s = adjOff[i], e = adjOff[i + 1];
        let nxS = vNrm[i3] * 1.6, nyS = vNrm[i3 + 1] * 1.6, nzS = vNrm[i3 + 2] * 1.6;
        for (let p = s; p < e; p++) {
          const nb = adj[p] * 3;
          nxS += vNrm[nb]; nyS += vNrm[nb + 1]; nzS += vNrm[nb + 2];
        }
        const len = Math.hypot(nxS, nyS, nzS) || 1;
        tmp[i3] = THREE.MathUtils.lerp(vNrm[i3], nxS / len, wZone);
        tmp[i3 + 1] = THREE.MathUtils.lerp(vNrm[i3 + 1], nyS / len, wZone);
        tmp[i3 + 2] = THREE.MathUtils.lerp(vNrm[i3 + 2], nzS / len, wZone);
        const nLen = Math.hypot(tmp[i3], tmp[i3 + 1], tmp[i3 + 2]) || 1;
        tmp[i3] /= nLen; tmp[i3 + 1] /= nLen; tmp[i3 + 2] /= nLen;
      }
      vNrm.set(tmp);
    }

    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
      const shArmBlend = 0.68 * evalArmShoulderBlend(x, y, z);
      if (shArmBlend > 0.001) {
        const bx = THREE.MathUtils.lerp(ana[i3], vNrm[i3], shArmBlend);
        const by = THREE.MathUtils.lerp(ana[i3 + 1], vNrm[i3 + 1], shArmBlend);
        const bz = THREE.MathUtils.lerp(ana[i3 + 2], vNrm[i3 + 2], shArmBlend);
        const len = Math.hypot(bx, by, bz) || 1;
        ana[i3] = bx / len; ana[i3 + 1] = by / len; ana[i3 + 2] = bz / len;
      }
    }
    return ana;
  }

  const normNormals = computeBlendedSmoothNormals(posNorm, evalNorm, shiftNormY, rigNorm.restPts.shPos.x, rigNorm.restPts.shPos.y, false);
  const maskNormals = computeBlendedSmoothNormals(posMaskWorld, evalMask, shiftMaskY, shMaskX, shMaskY, true);

  // 4. คำนวณ Smooth Geodesic-Diffused Skin Weights จากตำแหน่งกระดูกจริงของ rigMask ทั้ง 19 ชิ้น
  // ปรับ Gate แขน-ลำตัวแบบ C1 ต่อเนื่องไร้ขั้นกระโดด ป้องกันกระดูกอกดึงรั้งต้นแขนเป็นวงคอดเมื่อหุบแขนลง
  const { shPos, elPos, wrPos, tipPos, hpPos, knPos, akPos } = rigMask.restPts;
  const hipsW = rigMask.joints.hips.getWorldPosition(new THREE.Vector3());
  const spineW = rigMask.joints.spine.getWorldPosition(new THREE.Vector3());
  const chestW = rigMask.joints.chest.getWorldPosition(new THREE.Vector3());
  const neckW = rigMask.joints.neck.getWorldPosition(new THREE.Vector3());
  const headW = rigMask.joints.head.getWorldPosition(new THREE.Vector3());
  const shCollarL = rigMask.joints.armL.shoulder.getWorldPosition(new THREE.Vector3());
  const shCollarR = rigMask.joints.armR.shoulder.getWorldPosition(new THREE.Vector3());

  const boneSegs = [
    { ax: 0, ay: hipsW.y - 0.06, az: 0, bx: 0, by: spineW.y - 0.01, bz: 0, r: 0.14, side: 0, torso: true },
    { ax: 0, ay: spineW.y, az: 0, bx: 0, by: chestW.y - 0.01, bz: 0, r: 0.14, side: 0, torso: true },
    { ax: 0, ay: chestW.y, az: 0, bx: 0, by: neckW.y - 0.02, bz: 0, r: 0.15, side: 0, torso: true },
    { ax: 0, ay: neckW.y - 0.01, az: neckW.z, bx: 0, by: headW.y - 0.01, bz: headW.z, r: 0.060, side: 0 },
    { ax: 0, ay: headW.y, az: 0, bx: 0, by: headW.y + 0.10, bz: 0, r: 0.060, side: 0 },

    { ax: shCollarL.x, ay: shCollarL.y, az: shCollarL.z, bx: -(shPos.x - 0.014), by: shPos.y + 0.006, bz: shPos.z, r: 0.052, side: -1, arm: true, collar: true },
    { ax: -shPos.x, ay: shPos.y, az: shPos.z, bx: -elPos.x, by: elPos.y, bz: elPos.z, r: 0.064, side: -1, arm: true, upperArm: true },
    { ax: -elPos.x, ay: elPos.y, az: elPos.z, bx: -wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.036, side: -1, arm: true },
    { ax: -wrPos.x, ay: wrPos.y, az: wrPos.z, bx: -tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.038, side: -1, arm: true },

    { ax: shCollarR.x, ay: shCollarR.y, az: shCollarR.z, bx: shPos.x - 0.014, by: shPos.y + 0.006, bz: shPos.z, r: 0.052, side: 1, arm: true, collar: true },
    { ax: shPos.x, ay: shPos.y, az: shPos.z, bx: elPos.x, by: elPos.y, bz: elPos.z, r: 0.064, side: 1, arm: true, upperArm: true },
    { ax: elPos.x, ay: elPos.y, az: elPos.z, bx: wrPos.x, by: wrPos.y, bz: wrPos.z, r: 0.036, side: 1, arm: true },
    { ax: wrPos.x, ay: wrPos.y, az: wrPos.z, bx: tipPos.x, by: tipPos.y, bz: tipPos.z, r: 0.038, side: 1, arm: true },

    { ax: -hpPos.x, ay: hpPos.y, az: hpPos.z, bx: -knPos.x, by: knPos.y, bz: knPos.z, r: 0.106, side: -1, thigh: true },
    { ax: -knPos.x, ay: knPos.y, az: knPos.z, bx: -akPos.x, by: akPos.y, bz: akPos.z, r: 0.056, side: -1, calf: true },
    { ax: -akPos.x, ay: akPos.y, az: akPos.z, bx: -akPos.x, by: akPos.y - 0.086, bz: akPos.z + 0.080, r: 0.044, side: -1, foot: true },

    { ax: hpPos.x, ay: hpPos.y, az: hpPos.z, bx: knPos.x, by: knPos.y, bz: knPos.z, r: 0.106, side: 1, thigh: true },
    { ax: knPos.x, ay: knPos.y, az: knPos.z, bx: akPos.x, by: akPos.y, bz: akPos.z, r: 0.056, side: 1, calf: true },
    { ax: akPos.x, ay: akPos.y, az: akPos.z, bx: akPos.x, by: akPos.y - 0.086, bz: akPos.z + 0.080, r: 0.044, side: 1, foot: true }
  ];

  const sinArmW = Math.sin(REST_ARM_Z), cosArmW = Math.cos(REST_ARM_Z);
  const B = boneSegs.length;
  let weights = new Float32Array(nV * B);
  let weightsNext = new Float32Array(nV * B);

  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1], pz = posMaskWorld[i * 3 + 2];
    const absX = Math.abs(px);
    const sArm = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
    const qPerp = (absX - shPos.x) * cosArmW - (shPos.y - py) * sinArmW;
    const dPerpArm = Math.hypot(qPerp, pz - shPos.z);
    // วางจุดเปลี่ยนผ่านไหล่-ต้นแขนตรงกึ่งกลางข้อไหล่ (sArm ≈ 0) เพื่อขจัดรอยหักบนท่อนแขนบนเมื่อยกแขนสูง
    const freeArmFactor = smoothstep01((sArm + 0.018) / 0.056) * (1.0 - smoothstep01((dPerpArm - 0.054) / 0.026));
    const belowShoulderT = smoothstep01((shPos.y + 0.020 - py) / 0.056);
    const outFromRibT = smoothstep01((absX - 0.094) / 0.042);
    const upperArmTaperR = THREE.MathUtils.lerp(0.064, 0.042, smoothstep01((sArm - 0.06) / 0.14));

    const base = i * B;
    for (let b = 0; b < B; b++) {
      const seg = boneSegs[b];
      if (seg.side === -1 && px > 0.02) continue;
      if (seg.side === 1 && px < -0.02) continue;
      let gate = 1.0;
      if (seg.side === -1) gate *= smoothstep01((0.02 - px) / 0.045);
      if (seg.side === 1) gate *= smoothstep01((px + 0.02) / 0.045);
      if (seg.torso) gate *= (1.0 - freeArmFactor);
      if (seg.arm) {
        gate *= THREE.MathUtils.lerp(1.0, outFromRibT, belowShoulderT);
        if (seg.collar) gate *= (1.0 - smoothstep01((sArm + 0.020) / 0.052));
      }
      // กั้นขอบเขตสะโพก-ต้นขา-ข้อเข่า-น่องตามกายวิภาคจริง:
      // 1) ให้สะโพก (hips) ค่อยๆ ปล่อยมือใต้ข้อสะโพก ไม่ตรึงต้นขาบนไว้จนงอเป็น 2 ท่อน
      if (b === 0) gate *= smoothstep01((py - (hpPos.y - 0.078)) / 0.100);
      // 2) กั้นข้อเข่าไม่ให้น้ำหนักต้นขารั่วลงไปดึงหลังน่องบนจนบุ๋มเวลางอเข่า
      if (seg.thigh) gate *= smoothstep01((py - (knPos.y - 0.032)) / 0.064);
      if (seg.calf) gate *= (1.0 - smoothstep01((py - (knPos.y - 0.030)) / 0.064));
      if (gate <= 0.0001) continue;

      const dist = distToSegment(px, py, pz, seg.ax, seg.ay, seg.az, seg.bx, seg.by, seg.bz);
      const effR = seg.upperArm ? upperArmTaperR : seg.r;
      const u = dist / effR;
      weights[base + b] = gate * Math.exp(-u * u * 2.4);
    }
  }

  // เกลี่ยน้ำหนักกระดูกตามเส้นเชื่อมพื้นผิว (Geodesic Diffusion): เนียนลื่นช่วงหัวไหล่-ต้นแขนบน และกระชับช่วงข้อศอก
  for (let pass = 0; pass < 6; pass++) {
    for (let i = 0; i < nV; i++) {
      const px = posMaskWorld[i * 3], py = posMaskWorld[i * 3 + 1];
      const absX = Math.abs(px);
      const sArmV = (absX - shPos.x) * sinArmW + (shPos.y - py) * cosArmW;
      const isLowerArm = (absX > shPos.x + 0.020 && sArmV > 0.14);
      const isKneeAnkle = (py < knPos.y + 0.10);
      const diffW = isLowerArm ? 0.24 : (isKneeAnkle ? 0.26 : 0.56);
      const keepW = 1.0 - diffW;
      const s = adjOff[i], e = adjOff[i + 1], inv = 1 / (e - s);
      const base = i * B;
      for (let b = 0; b < B; b++) {
        let sum = 0;
        for (let p = s; p < e; p++) sum += weights[adj[p] * B + b];
        weightsNext[base + b] = keepW * weights[base + b] + diffW * (sum * inv);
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

  // ล็อกน้ำหนักกระดูกหน้าแข้งส่วนล่างสุดให้เคลื่อนตามกระดูกเท้า 100% ที่ระนาบตัดข้อเท้า (ตรงกับโมเดลเท้าที่ติดกระดูกเท้าแข็ง)
  // แล้วไล่กลับสู่น้ำหนักธรรมชาติขึ้นไปตามหน้าแข้ง -> ไม่เกิดรอยพับ/ช่องว่าง/ขั้นที่ข้อต่อเท้า-ขาเมื่อข้อเท้าเหยียด-งอ
  const FOOT_BONE_L = 15, FOOT_BONE_R = 18;
  for (let i = 0; i < nV; i++) {
    const px = posMaskWorld[i * 3];
    if (Math.abs(px) < 0.02) continue;
    const hAbove = posMaskWorld[i * 3 + 1] - akPos.y;
    const lockT = 1.0 - smoothstep01((hAbove - 0.012) / 0.026);
    if (lockT <= 0.0001) continue;
    const base = i * B;
    let tot = 0;
    for (let b = 0; b < B; b++) tot += weights[base + b];
    if (tot <= 0) continue;
    const footB = px < 0 ? FOOT_BONE_L : FOOT_BONE_R;
    for (let b = 0; b < B; b++) weights[base + b] *= (1.0 - lockT);
    weights[base + footB] += lockT * tot;
  }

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

    const i3c = i * 3;
    const dx = nw0 * boneDelta[i0 * 3] + nw1 * boneDelta[i1 * 3] + nw2 * boneDelta[i2 * 3] + nw3 * boneDelta[i3 * 3];
    const dy = nw0 * boneDelta[i0 * 3 + 1] + nw1 * boneDelta[i1 * 3 + 1] + nw2 * boneDelta[i2 * 3 + 1] + nw3 * boneDelta[i3 * 3 + 1];
    const dz = nw0 * boneDelta[i0 * 3 + 2] + nw1 * boneDelta[i1 * 3 + 2] + nw2 * boneDelta[i2 * 3 + 2] + nw3 * boneDelta[i3 * 3 + 2];
    posMaskBind[i3c] = posMaskWorld[i3c] - dx;
    posMaskBind[i3c + 1] = posMaskWorld[i3c + 1] - dy;
    posMaskBind[i3c + 2] = posMaskWorld[i3c + 2] - dz;
  }

  // 5A. ค้นหาพิกัดยอดหน้าอกจริงทั้ง 2 ร่าง และสร้างเรขาคณิตหัวนม 3 มิติ (Skinned + Morphing Nipples) แนบสนิทไร้รอยต่อ
  function findBreastApexVertex(posArr, nrmArr, xMin, xMax, yMinB, yMaxB) {
    let bestIdx = 0;
    let bestZ = -Infinity;
    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const x = posArr[i3], y = posArr[i3 + 1], z = posArr[i3 + 2];
      if (x >= xMin && x <= xMax && y >= yMinB && y <= yMaxB && z > bestZ) {
        bestZ = z;
        bestIdx = i;
      }
    }
    const b3 = bestIdx * 3;
    return {
      vIdx: bestIdx,
      pos: new THREE.Vector3(posArr[b3], posArr[b3 + 1], posArr[b3 + 2]),
      nrm: new THREE.Vector3(nrmArr[b3], nrmArr[b3 + 1], nrmArr[b3 + 2]).normalize()
    };
  }

  const apexNormR = findBreastApexVertex(posNorm, normNormals, 0.036, 0.084, 1.100, 1.176);
  const apexMaskR = findBreastApexVertex(
    posMaskWorld, maskNormals, 0.040, 0.092,
    1.075 + TOTAL_HEIGHT_GROWTH, 1.175 + TOTAL_HEIGHT_GROWTH
  );
  const areolaNormCenter = apexNormR.pos.clone();
  const areolaMaskRestCenter = new THREE.Vector3(
    apexMaskR.pos.x,
    restPosAttr[apexMaskR.vIdx * 3 + 1],
    apexMaskR.pos.z
  );

  function snapPointToShiftedSDF(pt, sdfFn, yShiftSdf) {
    const eps = 0.0018;
    for (let it = 0; it < 5; it++) {
      const d = sdfFn(pt.x, pt.y + yShiftSdf, pt.z);
      const gx = sdfFn(pt.x + eps, pt.y + yShiftSdf, pt.z) - sdfFn(pt.x - eps, pt.y + yShiftSdf, pt.z);
      const gy = sdfFn(pt.x, pt.y + yShiftSdf + eps, pt.z) - sdfFn(pt.x, pt.y + yShiftSdf - eps, pt.z);
      const gz = sdfFn(pt.x, pt.y + yShiftSdf, pt.z + eps) - sdfFn(pt.x, pt.y + yShiftSdf, pt.z - eps);
      const invG = 1 / (Math.hypot(gx, gy, gz) || 1);
      pt.x -= d * gx * invG;
      pt.y -= d * gy * invG;
      pt.z -= d * gz * invG;
    }
    return pt;
  }

  const nipRings = 16;
  const nipSegs = 28;
  const nipVertsPerSide = (nipRings + 1) * (nipSegs + 1);
  const nipTotalV = nipVertsPerSide * 2;
  const nipPosNorm = new Float32Array(nipTotalV * 3);
  const nipPosMaskBind = new Float32Array(nipTotalV * 3);
  const nipPosMaskWorld = new Float32Array(nipTotalV * 3);
  const nipSkinIdx = new Uint16Array(nipTotalV * 4);
  const nipSkinWgt = new Float32Array(nipTotalV * 4);
  const nipRadFrac = new Float32Array(nipTotalV);
  const nipIndices = [];

  for (let sIdx = 0; sIdx < 2; sIdx++) {
    const side = sIdx === 0 ? -1 : 1;
    const baseVOffset = sIdx * nipVertsPerSide;

    const c0 = new THREE.Vector3(side * apexNormR.pos.x, apexNormR.pos.y, apexNormR.pos.z);
    const n0 = new THREE.Vector3(side * apexNormR.nrm.x, apexNormR.nrm.y, apexNormR.nrm.z).normalize();
    snapPointToShiftedSDF(c0, evalNorm, shiftNormY);

    const c1 = new THREE.Vector3(side * apexMaskR.pos.x, apexMaskR.pos.y, apexMaskR.pos.z);
    const n1 = new THREE.Vector3(side * apexMaskR.nrm.x, apexMaskR.nrm.y, apexMaskR.nrm.z).normalize();
    snapPointToShiftedSDF(c1, evalMask, shiftMaskY);

    const upRef = new THREE.Vector3(0, 1, 0);
    const t0X = new THREE.Vector3().crossVectors(upRef, n0).normalize();
    const t0Y = new THREE.Vector3().crossVectors(n0, t0X).normalize();
    const t1X = new THREE.Vector3().crossVectors(upRef, n1).normalize();
    const t1Y = new THREE.Vector3().crossVectors(n1, t1X).normalize();

    // ค้นหาจุดยอดเมชหน้าอกฝั่งเดียวกันเพื่อดึงค่าน้ำหนักกระดูกที่ตรงกัน 100%
    let nearestBodyV = apexMaskR.vIdx;
    let bestDist2 = Infinity;
    for (let i = 0; i < nV; i++) {
      const dx = posMaskWorld[i * 3] - c1.x;
      const dy = posMaskWorld[i * 3 + 1] - c1.y;
      const dz = posMaskWorld[i * 3 + 2] - c1.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bestDist2) {
        bestDist2 = d2;
        nearestBodyV = i;
      }
    }
    const skOff = nearestBodyV * 4;
    const bi0 = skinIndices[skOff], bi1 = skinIndices[skOff + 1], bi2 = skinIndices[skOff + 2], bi3 = skinIndices[skOff + 3];
    const bw0 = skinWeights[skOff], bw1 = skinWeights[skOff + 1], bw2 = skinWeights[skOff + 2], bw3 = skinWeights[skOff + 3];
    const bDx = bw0 * boneDelta[bi0 * 3] + bw1 * boneDelta[bi1 * 3] + bw2 * boneDelta[bi2 * 3] + bw3 * boneDelta[bi3 * 3];
    const bDy = bw0 * boneDelta[bi0 * 3 + 1] + bw1 * boneDelta[bi1 * 3 + 1] + bw2 * boneDelta[bi2 * 3 + 1] + bw3 * boneDelta[bi3 * 3 + 1];
    const bDz = bw0 * boneDelta[bi0 * 3 + 2] + bw1 * boneDelta[bi1 * 3 + 2] + bw2 * boneDelta[bi2 * 3 + 2] + bw3 * boneDelta[bi3 * 3 + 2];

    const p0Tmp = new THREE.Vector3();
    const p1Tmp = new THREE.Vector3();
    // ร่างปกติ (morph=0): ฐานหัวนมกว้างแบนนุ่มธรรมชาติ
    // ร่างหน้ากาก (morph=1): ฐานลานนมอิ่มหนาสมส่วน (r = 14.8 มม.) พร้อมหัวนมทรงโดมมนอวบพอดี ไม่แหลมเป็นกรวย
    const rSkirt0 = 0.0092;
    const rSkirt1 = 0.0148;

    for (let ir = 0; ir <= nipRings; ir++) {
      const rf = ir / nipRings;
      const r0 = rf * rSkirt0;
      const r1 = rf * rSkirt1;

      const u0 = clamp(rf / 0.72, 0.0, 1.0);
      const h0 = 0.0024 * Math.pow(1.0 - u0 * u0, 1.45);

      // ฐานลานนมนูนอิ่มนุ่มนวล (baseMound) + หัวนมทรงโดมมนโค้งรับ (papillaDome, dh/dr = 0 ที่ปลายไม่แหลม)
      const baseMound1 = 0.0024 * Math.pow(Math.cos(rf * Math.PI * 0.5), 1.35);
      const pFrac = clamp(rf / 0.42, 0.0, 1.0);
      const papillaDome1 = 0.0031 * Math.pow(Math.cos(pFrac * Math.PI * 0.5), 0.72);
      const h1 = baseMound1 + papillaDome1;

      for (let is = 0; is <= nipSegs; is++) {
        const a = (is / nipSegs) * Math.PI * 2.0;
        const ca = Math.cos(a), sa = Math.sin(a);

        p0Tmp.copy(c0).addScaledVector(t0X, ca * r0).addScaledVector(t0Y, sa * r0);
        snapPointToShiftedSDF(p0Tmp, evalNorm, shiftNormY);
        p0Tmp.addScaledVector(n0, h0 - 0.00015 * smoothstep01((rf - 0.80) / 0.20));

        p1Tmp.copy(c1).addScaledVector(t1X, ca * r1).addScaledVector(t1Y, sa * r1);
        snapPointToShiftedSDF(p1Tmp, evalMask, shiftMaskY);
        p1Tmp.addScaledVector(n1, h1 - 0.00015 * smoothstep01((rf - 0.80) / 0.20));
        // เชิดปลายหัวนมร่างหน้ากากขึ้นเพียงเล็กน้อยอย่างเป็นธรรมชาติ
        p1Tmp.y += 0.00045 * (papillaDome1 / 0.0031);

        const vi = baseVOffset + ir * (nipSegs + 1) + is;
        const vi3 = vi * 3;
        const vi4 = vi * 4;
        nipPosNorm[vi3] = p0Tmp.x;
        nipPosNorm[vi3 + 1] = p0Tmp.y;
        nipPosNorm[vi3 + 2] = p0Tmp.z;

        nipPosMaskWorld[vi3] = p1Tmp.x;
        nipPosMaskWorld[vi3 + 1] = p1Tmp.y;
        nipPosMaskWorld[vi3 + 2] = p1Tmp.z;

        nipPosMaskBind[vi3] = p1Tmp.x - bDx;
        nipPosMaskBind[vi3 + 1] = p1Tmp.y - bDy;
        nipPosMaskBind[vi3 + 2] = p1Tmp.z - bDz;

        nipSkinIdx[vi4] = bi0; nipSkinIdx[vi4 + 1] = bi1; nipSkinIdx[vi4 + 2] = bi2; nipSkinIdx[vi4 + 3] = bi3;
        nipSkinWgt[vi4] = bw0; nipSkinWgt[vi4 + 1] = bw1; nipSkinWgt[vi4 + 2] = bw2; nipSkinWgt[vi4 + 3] = bw3;
        nipRadFrac[vi] = rf;
      }
    }

    const stN = nipSegs + 1;
    for (let ir = 0; ir < nipRings; ir++) {
      for (let is = 0; is < nipSegs; is++) {
        const a = baseVOffset + ir * stN + is;
        const b = a + 1;
        const c = a + stN;
        const d = c + 1;
        nipIndices.push(a, c, b, b, c, d);
      }
    }
  }

  const nippleGeo = new THREE.BufferGeometry();
  nippleGeo.setAttribute('position', new THREE.BufferAttribute(nipPosNorm, 3));
  nippleGeo.setAttribute('aNippleRadFrac', new THREE.BufferAttribute(nipRadFrac, 1));
  nippleGeo.setAttribute('skinIndex', new THREE.BufferAttribute(nipSkinIdx, 4));
  nippleGeo.setAttribute('skinWeight', new THREE.BufferAttribute(nipSkinWgt, 4));
  nippleGeo.setIndex(nipIndices);
  nippleGeo.computeVertexNormals();

  const nipMaskNormGeo = new THREE.BufferGeometry();
  nipMaskNormGeo.setAttribute('position', new THREE.BufferAttribute(nipPosMaskWorld, 3));
  nipMaskNormGeo.setIndex(nipIndices);
  nipMaskNormGeo.computeVertexNormals();

  nippleGeo.morphAttributes.position = [new THREE.BufferAttribute(nipPosMaskBind, 3)];
  nippleGeo.morphAttributes.normal = [nipMaskNormGeo.getAttribute('normal')];
  nippleGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.15, 0), 1.5);

  // 5B. สร้าง Shell เส้นขนลับ 3 ชั้นแบบน้ำหนักเบาบริเวณหัวหน่าวสำหรับร่างปกติ (ขยายขอบเมชให้พ้นเขต Alpha 0% เสมอ ไร้กรอบสี่เหลี่ยม 100%)
  const pubTriVerts = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const axA = Math.abs(restPosAttr[a * 3]), ayA = restPosAttr[a * 3 + 1], azA = restPosAttr[a * 3 + 2];
    const axB = Math.abs(restPosAttr[b * 3]), ayB = restPosAttr[b * 3 + 1], azB = restPosAttr[b * 3 + 2];
    const axC = Math.abs(restPosAttr[c * 3]), ayC = restPosAttr[c * 3 + 1], azC = restPosAttr[c * 3 + 2];
    if (
      Math.max(axA, axB, axC) < 0.074 &&
      Math.min(ayA, ayB, ayC) > 0.656 &&
      Math.max(ayA, ayB, ayC) < 0.812 &&
      Math.min(azA, azB, azC) > 0.001
    ) {
      pubTriVerts.push(a, b, c);
    }
  }

  const pubUsedMap = new Int32Array(nV).fill(-1);
  const pubSrcList = [];
  const pubBaseTris = [];
  for (let k = 0; k < pubTriVerts.length; k++) {
    const orig = pubTriVerts[k];
    if (pubUsedMap[orig] === -1) {
      pubUsedMap[orig] = pubSrcList.length;
      pubSrcList.push(orig);
    }
    pubBaseTris.push(pubUsedMap[orig]);
  }

  const shellOffsets = [0.0011, 0.0023, 0.0035];
  const shellLayers = [0.30, 0.62, 0.92];
  const pubPerShell = pubSrcList.length;
  const pubTotalV = pubPerShell * shellOffsets.length;
  const pubPosNorm = new Float32Array(pubTotalV * 3);
  const pubPosMaskBind = new Float32Array(pubTotalV * 3);
  const pubNormArr = new Float32Array(pubTotalV * 3);
  const pubRestArr = new Float32Array(pubTotalV * 3);
  const pubLayerAttr = new Float32Array(pubTotalV);
  const pubSkinIdx = new Uint16Array(pubTotalV * 4);
  const pubSkinWgt = new Float32Array(pubTotalV * 4);
  const pubIndices = [];

  for (let sl = 0; sl < shellOffsets.length; sl++) {
    const off = shellOffsets[sl];
    const lVal = shellLayers[sl];
    const vBase = sl * pubPerShell;
    for (let j = 0; j < pubPerShell; j++) {
      const src = pubSrcList[j];
      const s3 = src * 3, s4 = src * 4;
      const dIdx = vBase + j;
      const d3 = dIdx * 3, d4 = dIdx * 4;

      pubPosNorm[d3] = posNorm[s3] + normNormals[s3] * off;
      pubPosNorm[d3 + 1] = posNorm[s3 + 1] + normNormals[s3 + 1] * off;
      pubPosNorm[d3 + 2] = posNorm[s3 + 2] + normNormals[s3 + 2] * off;

      pubPosMaskBind[d3] = posMaskBind[s3] + maskNormals[s3] * (off * 0.25);
      pubPosMaskBind[d3 + 1] = posMaskBind[s3 + 1] + maskNormals[s3 + 1] * (off * 0.25);
      pubPosMaskBind[d3 + 2] = posMaskBind[s3 + 2] + maskNormals[s3 + 2] * (off * 0.25);

      pubNormArr[d3] = normNormals[s3];
      pubNormArr[d3 + 1] = normNormals[s3 + 1];
      pubNormArr[d3 + 2] = normNormals[s3 + 2];

      pubRestArr[d3] = restPosAttr[s3];
      pubRestArr[d3 + 1] = restPosAttr[s3 + 1];
      pubRestArr[d3 + 2] = restPosAttr[s3 + 2];
      pubLayerAttr[dIdx] = lVal;

      pubSkinIdx[d4] = skinIndices[s4]; pubSkinIdx[d4 + 1] = skinIndices[s4 + 1];
      pubSkinIdx[d4 + 2] = skinIndices[s4 + 2]; pubSkinIdx[d4 + 3] = skinIndices[s4 + 3];
      pubSkinWgt[d4] = skinWeights[s4]; pubSkinWgt[d4 + 1] = skinWeights[s4 + 1];
      pubSkinWgt[d4 + 2] = skinWeights[s4 + 2]; pubSkinWgt[d4 + 3] = skinWeights[s4 + 3];
    }
    for (let k = 0; k < pubBaseTris.length; k += 3) {
      pubIndices.push(vBase + pubBaseTris[k], vBase + pubBaseTris[k + 1], vBase + pubBaseTris[k + 2]);
    }
  }

  const pubicHairShellGeo = new THREE.BufferGeometry();
  pubicHairShellGeo.setAttribute('position', new THREE.BufferAttribute(pubPosNorm, 3));
  pubicHairShellGeo.setAttribute('normal', new THREE.BufferAttribute(pubNormArr, 3));
  pubicHairShellGeo.setAttribute('aRestPos', new THREE.BufferAttribute(pubRestArr, 3));
  pubicHairShellGeo.setAttribute('aShellLayer', new THREE.BufferAttribute(pubLayerAttr, 1));
  pubicHairShellGeo.setAttribute('skinIndex', new THREE.BufferAttribute(pubSkinIdx, 4));
  pubicHairShellGeo.setAttribute('skinWeight', new THREE.BufferAttribute(pubSkinWgt, 4));
  pubicHairShellGeo.morphAttributes.position = [new THREE.BufferAttribute(pubPosMaskBind, 3)];
  pubicHairShellGeo.setIndex(pubIndices);
  pubicHairShellGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.75, 0), 1.0);

  // 5C. สร้างเลเยอร์ถุงน่องเต็มตัวถึงเอวแบบเงาวาว (Outer Shiny Full Pantyhose to Waist + 3D Elastic Waistband Rim)
  // ครอบคลุมตั้งแต่ข้อเท้า เรียวขา สะโพก แก้มก้น ถึงเอว (y <= 0.964) ทั้ง 2 ร่าง โดยขนหน้าแข้งร่างปกติอยู่ใต้ถุงน่องและไร้ Mesh Clipping
  const hoseTriVerts = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const minY = Math.min(restPosAttr[a * 3 + 1], restPosAttr[b * 3 + 1], restPosAttr[c * 3 + 1]);
    const maxArm = Math.max(partMask[a * 2], partMask[b * 2], partMask[c * 2]);
    if (minY < 0.990 && maxArm < 0.45) {
      hoseTriVerts.push(a, b, c);
    }
  }

  const hoseUsedMap = new Int32Array(nV).fill(-1);
  const hoseSrcList = [];
  const hoseIndices = [];
  for (let k = 0; k < hoseTriVerts.length; k++) {
    const orig = hoseTriVerts[k];
    if (hoseUsedMap[orig] === -1) {
      hoseUsedMap[orig] = hoseSrcList.length;
      hoseSrcList.push(orig);
    }
    hoseIndices.push(hoseUsedMap[orig]);
  }

  const HOSE_OFFSET = 0.00065;
  const WAIST_RIM_EXTRA = 0.00145; // ความหนาขอบยางยืดรัดเอว 3 มิติ (+1.45 มม.) บริเวณเอว y = 0.936..0.964
  const hNV = hoseSrcList.length;
  const hosePosNorm = new Float32Array(hNV * 3);
  const hosePosMaskBind = new Float32Array(hNV * 3);
  const hoseNormNorm = new Float32Array(hNV * 3);
  const hoseMaskNorm = new Float32Array(hNV * 3);
  const hoseRestPos = new Float32Array(hNV * 3);
  const hosePartMask = new Float32Array(hNV * 2);
  const hoseAnkleH = new Float32Array(hNV * 2);
  const hoseSkinIdx = new Uint16Array(hNV * 4);
  const hoseSkinWgt = new Float32Array(hNV * 4);

  for (let j = 0; j < hNV; j++) {
    const src = hoseSrcList[j];
    const s2 = src * 2, s3 = src * 3, s4 = src * 4;
    const j2 = j * 2, j3 = j * 3, j4 = j * 4;

    const ry = restPosAttr[s3 + 1];
    const ny = posNorm[s3 + 1];
    const torsoOnlyW = 1.0 - smoothstep01((partMask[s2] - 0.30) / 0.25);
    const waistCuffNorm = smoothstep01((ny - 0.932) / 0.006) * (1.0 - smoothstep01((ny - 0.966) / 0.006)) * torsoOnlyW;
    const waistCuffRest = smoothstep01((ry - 0.932) / 0.006) * (1.0 - smoothstep01((ry - 0.966) / 0.006)) * torsoOnlyW;
    const offNorm = HOSE_OFFSET + WAIST_RIM_EXTRA * waistCuffNorm;
    const offMask = HOSE_OFFSET + WAIST_RIM_EXTRA * waistCuffRest;

    hosePosNorm[j3] = posNorm[s3] + normNormals[s3] * offNorm;
    hosePosNorm[j3 + 1] = posNorm[s3 + 1] + normNormals[s3 + 1] * offNorm;
    hosePosNorm[j3 + 2] = posNorm[s3 + 2] + normNormals[s3 + 2] * offNorm;

    hosePosMaskBind[j3] = posMaskBind[s3] + maskNormals[s3] * offMask;
    hosePosMaskBind[j3 + 1] = posMaskBind[s3 + 1] + maskNormals[s3 + 1] * offMask;
    hosePosMaskBind[j3 + 2] = posMaskBind[s3 + 2] + maskNormals[s3 + 2] * offMask;

    hoseNormNorm[j3] = normNormals[s3];
    hoseNormNorm[j3 + 1] = normNormals[s3 + 1];
    hoseNormNorm[j3 + 2] = normNormals[s3 + 2];

    hoseMaskNorm[j3] = maskNormals[s3];
    hoseMaskNorm[j3 + 1] = maskNormals[s3 + 1];
    hoseMaskNorm[j3 + 2] = maskNormals[s3 + 2];

    hoseRestPos[j3] = restPosAttr[s3];
    hoseRestPos[j3 + 1] = restPosAttr[s3 + 1];
    hoseRestPos[j3 + 2] = restPosAttr[s3 + 2];

    hosePartMask[j2] = partMask[s2];
    hosePartMask[j2 + 1] = partMask[s2 + 1];
    hoseAnkleH[j2] = ankleHAttr[s2];
    hoseAnkleH[j2 + 1] = ankleHAttr[s2 + 1];

    hoseSkinIdx[j4] = skinIndices[s4]; hoseSkinIdx[j4 + 1] = skinIndices[s4 + 1];
    hoseSkinIdx[j4 + 2] = skinIndices[s4 + 2]; hoseSkinIdx[j4 + 3] = skinIndices[s4 + 3];
    hoseSkinWgt[j4] = skinWeights[s4]; hoseSkinWgt[j4 + 1] = skinWeights[s4 + 1];
    hoseSkinWgt[j4 + 2] = skinWeights[s4 + 2]; hoseSkinWgt[j4 + 3] = skinWeights[s4 + 3];
  }

  const stockingOverlayGeo = new THREE.BufferGeometry();
  stockingOverlayGeo.setAttribute('position', new THREE.BufferAttribute(hosePosNorm, 3));
  stockingOverlayGeo.setAttribute('normal', new THREE.BufferAttribute(hoseNormNorm, 3));
  stockingOverlayGeo.setAttribute('aRestPos', new THREE.BufferAttribute(hoseRestPos, 3));
  stockingOverlayGeo.setAttribute('aPartMask', new THREE.BufferAttribute(hosePartMask, 2));
  stockingOverlayGeo.setAttribute('aAnkleH', new THREE.BufferAttribute(hoseAnkleH, 2));
  stockingOverlayGeo.setAttribute('skinIndex', new THREE.BufferAttribute(hoseSkinIdx, 4));
  stockingOverlayGeo.setAttribute('skinWeight', new THREE.BufferAttribute(hoseSkinWgt, 4));
  stockingOverlayGeo.morphAttributes.position = [new THREE.BufferAttribute(hosePosMaskBind, 3)];
  stockingOverlayGeo.morphAttributes.normal = [new THREE.BufferAttribute(hoseMaskNorm, 3)];
  stockingOverlayGeo.setIndex(hoseIndices);
  stockingOverlayGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.55, 0), 2.0);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(posNorm, 3));
  geom.setAttribute('normal', new THREE.BufferAttribute(normNormals, 3));
  geom.setAttribute('aRestPos', new THREE.BufferAttribute(restPosAttr, 3));
  geom.setAttribute('aPartMask', new THREE.BufferAttribute(partMask, 2));
  geom.setAttribute('aAnkleH', new THREE.BufferAttribute(ankleHAttr, 2));
  geom.setAttribute('skinIndex', new THREE.BufferAttribute(skinIndices, 4));
  geom.setAttribute('skinWeight', new THREE.BufferAttribute(skinWeights, 4));
  geom.morphAttributes.position = [new THREE.BufferAttribute(posMaskBind, 3)];
  geom.morphAttributes.normal = [new THREE.BufferAttribute(maskNormals, 3)];
  geom.setIndex(indices);
  geom.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.0, 0), 2.5);

  const built = {
    geom,
    nippleGeo,
    pubicHairShellGeo,
    stockingOverlayGeo,
    areolaNormCenter,
    areolaMaskRestCenter,
    normAnkleY: akY0,
    maskAnkleY: akY1,
    normAnkleProfile,
    maskAnkleProfile
  };
  cachedBodyData[def.id] = built;
  return built;
}

// ======================================================
// 5. Procedural Skin + Bodysuit Shader & Layered Sheer Stocking / Nipple / Pubic Hair Materials
// ======================================================
const SUIT_NECKLINE_GLSL = `
  // ขอบบนชุดวันพีซร่างปกติแนบกระชับพอดีกับทรงหน้าอกคัพ B ธรรมชาติ ไม่ลอยพองและไม่จมทะลุผิว
  float sweetNorm = exp(-pow((dF - 0.068) / 0.058, 2.0)) * 0.011
                  - exp(-pow(dF / 0.044, 2.0)) * 0.008;
  float yTopNorm = 1.178 + sweetNorm - 0.042 * pow(dF * 2.0, 2.0);

  // ขอบบนชุดบอดี้สูทลายเสือเกาะอกรับทรงหน้าอกนางแบบร่างหน้ากาก (คงสเปกเดิม 100%)
  float plunge = exp(-pow(dF / 0.036, 1.65)) * 0.084;
  float cupLift = exp(-pow((dF - 0.068) / 0.052, 2.0)) * 0.024;
  float sideBackT = smoothstep(0.108, 0.50, dF);
  float backDrop = pow(sideBackT, 1.12) * 0.120;
  float yTopMask = 1.142 + cupLift - plunge - backDrop;
  float yTop = mix(yTopNorm, yTopMask, uSuitMorph);

  float groinCreaseNorm = smoothstep(0.026, 0.142, abs(vSuitPos.x));
  float yBotNorm = 0.676 + 0.142 * groinCreaseNorm;
  float hipArchMask = exp(-pow((dF - 0.245) / 0.134, 2.0)) * 0.226;
  float yBotMask = 0.672 + hipArchMask;
  float yBot = mix(yBotNorm, yBotMask, uSuitMorph);

  float outerLegMask = smoothstep(0.050, 0.082, abs(vRestPos.x)) * smoothstep(0.706, 0.674, vSuitPos.y);
  float deepThighExcl = smoothstep(0.674, 0.644, vSuitPos.y);
  float legOnlyExcl = 1.0 - clamp(outerLegMask + deepThighExcl, 0.0, 1.0) * smoothstep(0.45, 0.78, vPartMask.y);
  float torsoAllow = armNeckExcl * legOnlyExcl;
`;

// Hybrid Dual-Quaternion + Linear Blend Skinning (mix 0.78):
// ป้องกันข้อศอกและไหล่พับแบนเหมือนกระดาษ (LBS collapse) พร้อมคุมปริมาตรไม่ให้เนื้อข้อพับปูดล้น (anti-bulge)
const HYBRID_DQS_COMMON_GLSL = `
  #ifdef USE_SKINNING
    vec4 dqsMat3ToQuat(mat3 m) {
      float m00 = m[0][0], m10 = m[0][1], m20 = m[0][2];
      float m01 = m[1][0], m11 = m[1][1], m21 = m[1][2];
      float m02 = m[2][0], m12 = m[2][1], m22 = m[2][2];
      float tr = m00 + m11 + m22;
      vec4 q;
      if (tr > 0.0) {
        float s = 2.0 * sqrt(max(1e-8, tr + 1.0));
        q = vec4((m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, 0.25 * s);
      } else if (m00 > m11 && m00 > m22) {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m00 - m11 - m22));
        q = vec4(0.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s);
      } else if (m11 > m22) {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m11 - m00 - m22));
        q = vec4((m01 + m10) / s, 0.25 * s, (m12 + m21) / s, (m02 - m20) / s);
      } else {
        float s = 2.0 * sqrt(max(1e-8, 1.0 + m22 - m00 - m11));
        q = vec4((m02 + m20) / s, (m12 + m21) / s, 0.25 * s, (m10 - m01) / s);
      }
      return normalize(q);
    }
    vec4 dqsQuatMul(vec4 a, vec4 b) {
      return vec4(
        a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz),
        a.w * b.w - dot(a.xyz, b.xyz)
      );
    }
    void dqsFromMat4(mat4 m, out vec4 qr, out vec4 qd) {
      qr = dqsMat3ToQuat(mat3(m));
      vec3 t = m[3].xyz;
      qd = 0.5 * dqsQuatMul(vec4(t, 0.0), qr);
    }
    void dqsBlend4(mat4 m0, mat4 m1, mat4 m2, mat4 m3, vec4 w, out vec4 bR, out vec4 bD) {
      vec4 r0, d0, r1, d1, r2, d2, r3, d3;
      dqsFromMat4(m0, r0, d0);
      dqsFromMat4(m1, r1, d1);
      dqsFromMat4(m2, r2, d2);
      dqsFromMat4(m3, r3, d3);
      if (dot(r1, r0) < 0.0) { r1 = -r1; d1 = -d1; }
      if (dot(r2, r0) < 0.0) { r2 = -r2; d2 = -d2; }
      if (dot(r3, r0) < 0.0) { r3 = -r3; d3 = -d3; }
      bR = r0 * w.x + r1 * w.y + r2 * w.z + r3 * w.w;
      bD = d0 * w.x + d1 * w.y + d2 * w.z + d3 * w.w;
      float invL = inversesqrt(max(dot(bR, bR), 1e-8));
      bR *= invL;
      bD = (bD - bR * dot(bR, bD)) * invL;
    }
  #endif
`;

const HYBRID_DQS_NORMAL_GLSL = `
  #ifdef USE_SKINNING
    vec4 dqsR, dqsD;
    dqsBlend4(boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight, dqsR, dqsD);
    mat4 skinMatrix = mat4(0.0);
    skinMatrix += skinWeight.x * boneMatX;
    skinMatrix += skinWeight.y * boneMatY;
    skinMatrix += skinWeight.z * boneMatZ;
    skinMatrix += skinWeight.w * boneMatW;
    skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
    vec3 nrmLBS = normalize(vec4(skinMatrix * vec4(objectNormal, 0.0)).xyz);
    vec3 nBind = normalize(mat3(bindMatrix) * objectNormal);
    vec3 nRotDQS = nBind + 2.0 * cross(dqsR.xyz, cross(dqsR.xyz, nBind) + dqsR.w * nBind);
    vec3 nrmDQS = normalize(mat3(bindMatrixInverse) * nRotDQS);
    objectNormal = normalize(mix(nrmLBS, nrmDQS, 0.78));
  #endif
`;

const HYBRID_DQS_VERTEX_GLSL = `
  #ifdef USE_SKINNING
    vec4 skinVertex = bindMatrix * vec4(transformed, 1.0);
    vec4 skinnedLBS = vec4(0.0);
    skinnedLBS += boneMatX * skinVertex * skinWeight.x;
    skinnedLBS += boneMatY * skinVertex * skinWeight.y;
    skinnedLBS += boneMatZ * skinVertex * skinWeight.z;
    skinnedLBS += boneMatW * skinVertex * skinWeight.w;
    vec3 pBind = skinVertex.xyz;
    vec3 pRotDQS = pBind + 2.0 * cross(dqsR.xyz, cross(dqsR.xyz, pBind) + dqsR.w * pBind);
    vec3 pTrnDQS = 2.0 * (dqsR.w * dqsD.xyz - dqsD.w * dqsR.xyz + cross(dqsR.xyz, dqsD.xyz));
    vec3 posHybrid = mix(skinnedLBS.xyz, pRotDQS + pTrnDQS, 0.78);
    transformed = (bindMatrixInverse * vec4(posHybrid, 1.0)).xyz;
  #endif
`;

function createSeamlessBodyMaterial(def, bodyData) {
  const leopardMap = createTileableLeopardTexture(def.suitBaseHex);
  const uniforms = {
    uLeopardMap: { value: leopardMap },
    uMicroGrainMap: { value: skinMicroTex.roughnessMap },
    uBackAcneMap: { value: backAcneTex },
    uLegHairMap: { value: feminineLegHairTex },
    uArmHairMap: { value: feminineArmHairTex },
    uUnderarmHairMap: { value: feminineUnderarmHairTex },
    uPubicBaseMap: { value: pubicHairTex.baseMap },
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uSuitMorph: { value: 0.0 },
    uSuitOn: { value: 1.0 },
    uCatsuitOn: { value: 0.0 },
    uAnkleCutY: { value: bodyData.normAnkleY + 0.012 },
    uAreolaNorm: { value: bodyData.areolaNormCenter.clone() },
    uAreolaMask: { value: bodyData.areolaMaskRestCenter.clone() },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        attribute vec2 aAnkleH;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec3 vNormPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRestPos = aRestPos;
        vNormPos = position;
        vSuitPos = mix(position, aRestPos, uSuitMorph);
        vPartMask = aPartMask;
        vAnkleH = aAnkleH;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uLeopardMap;
        uniform sampler2D uMicroGrainMap;
        uniform sampler2D uBackAcneMap;
        uniform sampler2D uLegHairMap;
        uniform sampler2D uArmHairMap;
        uniform sampler2D uUnderarmHairMap;
        uniform sampler2D uPubicBaseMap;
        uniform vec3 uSkinColor;
        uniform float uSuitMorph;
        uniform float uSuitOn;
        uniform float uCatsuitOn;
        uniform float uAnkleCutY;
        uniform vec3 uAreolaNorm;
        uniform vec3 uAreolaMask;
        uniform vec3 uKeyDirWorld;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec3 vNormPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        float vSssSkinFactor;
        float vSuitFlag;
        float vCatsuitFlag;
        float vCatsuitZip;
        float vCatsuitTrim;
        float vExtraSkinRough;
        float vBackAcneRelief;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // ตัดปลายขาเมช SDF ณ ระดับ +12 มม. เหนือข้อเท้าจริงของร่างปัจจุบันเป๊ะ (0.00 มม.) เพื่อต่อชนกับโมเดลเท้า 3 มิติอย่างไร้รอยต่อ
        float ankleH = mix(vAnkleH.x, vAnkleH.y, uSuitMorph);
        if (ankleH < 0.010) discard;

        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        vec2 grainUV1 = vRestPos.xy * 13.5;
        vec2 grainUV2 = vRestPos.zy * 13.5;
        float microGrain = 0.5 * (texture2D(uMicroGrainMap, grainUV1).r + texture2D(uMicroGrainMap, grainUV2).r) - 0.92;
        float grainMaskFade = 1.0 - 0.90 * uSuitMorph;
        vec3 baseCol = uSkinColor * (1.0 + microGrain * 0.042 * grainMaskFade);
        vExtraSkinRough = 0.0;
        vBackAcneRelief = 0.0;
        vCatsuitFlag = 0.0;
        vCatsuitZip = 0.0;
        vCatsuitTrim = 0.0;

        ${SUIT_NECKLINE_GLSL}

        float aaTop = max(fwidth(vSuitPos.y - yTop), 0.0022);
        float aaBot = max(fwidth(vSuitPos.y - yBot), 0.0022);
        float inTop = smoothstep(yTop + aaTop, yTop - aaTop, vSuitPos.y);
        float inBot = smoothstep(yBot - aaBot, yBot + aaBot, vSuitPos.y);
        float suitMask = inTop * inBot * torsoAllow * uSuitOn * (1.0 - uCatsuitOn);

        // หน้ากากชุด Full Catsuit รัดแนบทุกสัดส่วนเหมือนผิวชั้นที่สอง (คอเต่าจบคมที่ vNormPos.y = 1.288 ไม่ล้นขึ้นคางหรือหน้ากาก)
        float yCollar = 1.288;
        float aaCollar = max(fwidth(vNormPos.y - yCollar), 0.0018);
        float catMask = smoothstep(yCollar + aaCollar, yCollar - aaCollar, vNormPos.y) * uCatsuitOn;

        float normalSkinTraitFade = 1.0 - smoothstep(0.0, 0.78, uSuitMorph);
        float nudeReveal = (1.0 - uSuitOn) * (1.0 - uCatsuitOn);

        // 1) รอยสิวและจุดแดง/น้ำตาลบนแผ่นหลังช่วงบนและกลางหลังเฉพาะร่างปกติ (ชัดเจนในมุมด้านหลัง และจางหายหมด 100% เมื่อแปลงร่างเป็นหน้ากากหรือสวมชุด)
        float backZone = smoothstep(-0.008, -0.038, vRestPos.z) * (1.0 - smoothstep(0.158, 0.180, abs(vRestPos.x)));
        float backFade = normalSkinTraitFade * backZone * (1.0 - suitMask) * (1.0 - catMask);
        if (backFade > 0.004 && vRestPos.y > 0.90 && vRestPos.y < 1.28) {
          vec2 backUV = vec2((vRestPos.x + 0.175) / 0.350, (vRestPos.y - 0.90) / 0.380);
          vec4 bScar = texture2D(uBackAcneMap, backUV);
          float bW = clamp(bScar.a * backFade * 1.28, 0.0, 0.92);
          vec3 scarTint = mix(uSkinColor * vec3(0.60, 0.36, 0.32), bScar.rgb, 0.58);
          baseCol = mix(baseCol, scarTint, bW);
          vExtraSkinRough += bW * 0.14;
          vBackAcneRelief = bW;
        }

        // 2A) ขนหน้าแข้งเส้นละเอียดหนาแน่นแบบผู้หญิงขนดกเฉพาะร่างปกติ (ฝังบนชั้นผิวจริง เห็นชัดในระยะกล้องปกติ และไร้ขน 100% ในร่างหน้ากาก/เมื่อใส่ Catsuit)
        float legHairBand = smoothstep(0.105, 0.155, vNormPos.y)
                          * (1.0 - smoothstep(0.425, 0.490, vNormPos.y))
                          * smoothstep(0.55, 0.85, vPartMask.y)
                          * normalSkinTraitFade * (1.0 - catMask);
        if (legHairBand > 0.004) {
          float legCenterX = vNormPos.x < 0.0 ? -0.095 : 0.095;
          float legAng = atan(vNormPos.x - legCenterX, vNormPos.z);
          vec2 legHairUV = vec2((legAng / 6.28318530718 + 0.5) * 3.8, vNormPos.y * 12.0);
          vec4 lHair = texture2D(uLegHairMap, legHairUV);
          float lhW = clamp(lHair.a * legHairBand * 1.15, 0.0, 0.88);
          vec3 hairDark = mix(uSkinColor * vec3(0.32, 0.23, 0.20), vec3(0.11, 0.08, 0.07), 0.72);
          baseCol = mix(baseCol, hairDark, lhW);
          vExtraSkinRough += lhW * 0.10;
        }

        // 2B) ขนแขนละเอียดโทนเดียวกับขนหน้าแข้งบริเวณท่อนแขนด้านนอก/แขนล่างเฉพาะร่างปกติ (ไร้ขน 100% ในร่างหน้ากาก/เมื่อใส่ Catsuit)
        float armHairZone = smoothstep(0.50, 0.78, vPartMask.x)
                          * smoothstep(0.205, 0.265, abs(vNormPos.x))
                          * smoothstep(0.76, 0.84, vNormPos.y)
                          * (1.0 - smoothstep(1.13, 1.21, vNormPos.y))
                          * normalSkinTraitFade * (1.0 - catMask);
        if (armHairZone > 0.004) {
          // เน้นด้านนอกและหลังท่อนแขน (ลดความเข้มบริเวณท้องแขนด้านในตามธรรมชาติ)
          float armS = (abs(vNormPos.x) - 0.133) * 0.5810 + (1.230 - vNormPos.y) * 0.8139;
          float armOuterBias = smoothstep(0.12, 0.25, armS) * (1.0 - smoothstep(0.41, 0.46, armS));
          float armAng = atan(vNormPos.z, abs(vNormPos.x) - 0.24);
          vec2 armHairUV = vec2((armAng / 6.28318530718 + 0.5) * 3.2, armS * 14.0);
          vec4 aHair = texture2D(uArmHairMap, armHairUV);
          float ahW = clamp(aHair.a * armHairZone * (0.45 + 0.55 * armOuterBias) * 0.96, 0.0, 0.76);
          vec3 armHairCol = mix(uSkinColor * vec3(0.36, 0.26, 0.23), vec3(0.13, 0.09, 0.08), 0.66);
          baseCol = mix(baseCol, armHairCol, ahW);
          vExtraSkinRough += ahW * 0.08;
        }

        // 2B-2) ขนรักแร้แบบผู้หญิงเฉพาะร่างปกติในแอ่งรักแร้ (เส้นละเอียดนุ่มเฟดขอบโปร่งใส และหายเนียน 100% ในร่างหน้ากาก/เมื่อใส่ Catsuit)
        float axX = abs(vNormPos.x);
        float axZone = smoothstep(0.102, 0.124, axX) * (1.0 - smoothstep(0.156, 0.180, axX))
                     * smoothstep(1.138, 1.164, vNormPos.y) * (1.0 - smoothstep(1.206, 1.232, vNormPos.y))
                     * smoothstep(-0.040, -0.020, vNormPos.z) * (1.0 - smoothstep(0.016, 0.034, vNormPos.z))
                     * normalSkinTraitFade * (1.0 - suitMask) * (1.0 - catMask);
        if (axZone > 0.004) {
          vec2 axUV = vec2((vNormPos.z + 0.036) / 0.068, (vNormPos.y - 1.142) / 0.086);
          float axEdge = smoothstep(0.04, 0.20, axUV.x) * smoothstep(0.04, 0.20, 1.0 - axUV.x)
                       * smoothstep(0.04, 0.20, axUV.y) * smoothstep(0.04, 0.20, 1.0 - axUV.y);
          if (axEdge > 0.004) {
            vec4 axSample = texture2D(uUnderarmHairMap, clamp(axUV, 0.0, 1.0));
            float axW = clamp(axSample.a * axZone * axEdge * 1.15, 0.0, 0.86);
            vec3 axHairCol = mix(uSkinColor * vec3(0.28, 0.20, 0.18), vec3(0.10, 0.07, 0.065), 0.74);
            baseCol = mix(baseCol, axHairCol, axW);
            vExtraSkinRough += axW * 0.16;
          }
        }

        // 2C) แรเงานุ่มนวล Ambient Occlusion ในร่องก้นแนวตั้งเรียวคมพอดีระดับแก้มก้น (ไม่ลากสูงถึงหลังและไม่มีแถบเงาใต้ก้นให้เป็นคลื่น)
        if (vRestPos.z < -0.014 && vRestPos.y > 0.630 && vRestPos.y < 0.800 && suitMask < 0.99 && catMask < 0.99) {
          float rearVis = (1.0 - suitMask) * (1.0 - catMask) * smoothstep(-0.018, -0.056, vRestPos.z);
          float gCleftY = smoothstep(0.636, 0.664, vRestPos.y) * (1.0 - smoothstep(0.742, 0.784, vRestPos.y));
          float gCoreAO = exp(-pow(vRestPos.x / 0.0056, 2.0)) * gCleftY * rearVis;
          float gSoftAO = exp(-pow(vRestPos.x / 0.0120, 2.0)) * gCleftY * rearVis;

          float aoStrength = mix(0.28, 0.40, uSuitMorph);
          vec3 creviceWarmTint = uSkinColor * vec3(0.66, 0.47, 0.43);
          float totalGluteAO = clamp((gCoreAO * 0.72 + gSoftAO * 0.30) * aoStrength, 0.0, 0.50);
          baseCol = mix(baseCol, creviceWarmTint, totalGluteAO);
        }

        // 3) รายละเอียดเมื่อชุดบอดี้สูท/ชุดวันพีซถูกถอดออก (Zero Clipping 100%: ปิดสนิททันทีเมื่อใส่ชุด uSuitOn = 1 หรือ Catsuit)
        if (nudeReveal > 0.005) {
          // 3A. พื้นผิวลานนมแยกตามร่าง: ร่างปกติสีคล้ำอมน้ำตาล -> ร่างหน้ากากฐานอิ่มสมส่วนสีชมพูระเรื่อสุขภาพดี
          vec3 areolaC = mix(uAreolaNorm, uAreolaMask, uSuitMorph);
          vec3 symSuitP = vec3(abs(vSuitPos.x), vSuitPos.y, vSuitPos.z);
          float dAreola = length((symSuitP - areolaC) * vec3(1.0, 1.04, 0.72));
          float rAreola = mix(0.0172, 0.0196, uSuitMorph);
          if (dAreola < rAreola * 1.24 && vSuitPos.z > 0.05) {
            float edgeNoise = microGrain * 0.040;
            float aMask = (1.0 - smoothstep(rAreola * 0.58, rAreola * (1.08 + edgeNoise), dAreola)) * nudeReveal;
            float centerRich = 1.0 - smoothstep(0.0, rAreola * 0.68, dAreola);
            vec3 normAreolaCol = uSkinColor * mix(vec3(0.54, 0.35, 0.29), vec3(0.45, 0.28, 0.23), centerRich);
            vec3 maskAreolaCol = mix(
              mix(uSkinColor, vec3(0.84, 0.39, 0.44), 0.78),
              mix(uSkinColor, vec3(0.76, 0.29, 0.36), 0.88),
              centerRich
            );
            vec3 targetAreola = mix(normAreolaCol, maskAreolaCol, uSuitMorph);
            baseCol = mix(baseCol, targetAreola, aMask * 0.92);
            vExtraSkinRough += aMask * 0.05;
          }

          // 3B. รายละเอียดกลีบรักสูงขึ้นทั้ง 2 ร่าง (ร่างปกติคล้ำอมน้ำตาลดูผ่านการเสียดสี | ร่างหน้ากากเรียวกระชับสีชมพูอ่อนใส) + พื้นขนลับเฉพาะร่างปกติ
          if (vRestPos.y > 0.646 && vRestPos.y < 0.822) {
            if (vRestPos.z > -0.036 && vRestPos.z < 0.078 && abs(vRestPos.x) < 0.042) {
              float cEnv = smoothstep(0.774, 0.742, vRestPos.y)
                * smoothstep(0.648, 0.668, vRestPos.y)
                * smoothstep(-0.032, -0.010, vRestPos.z)
                * (1.0 - smoothstep(0.054, 0.076, vRestPos.z))
                * nudeReveal;

              // ร่างปกติ: กลีบกว้างกว่าเล็กน้อย โทนคล้ำอมน้ำตาล-ม่วงหม่นและมีรอยคล้ำเสียดสีรอบขาหนีบ
              // ร่างหน้ากาก: กลีบเรียวปิดสนิทกระชับ โทนผิวสะอาดอมชมพูอ่อนระเรื่อ
              float wChafe = 0.030;
              float wOuter = mix(0.0155, 0.0094, uSuitMorph);
              float wCore = mix(0.0052, 0.0022, uSuitMorph);
              float chafeGlow = exp(-pow(vRestPos.x / wChafe, 2.0)) * cEnv * (1.0 - uSuitMorph);
              float outerFlush = exp(-pow(vRestPos.x / wOuter, 2.0)) * cEnv;
              float innerSlit = exp(-pow(vRestPos.x / wCore, 2.0)) * cEnv;

              vec3 normChafeCol = uSkinColor * vec3(0.78, 0.59, 0.54);
              vec3 normOuterCol = uSkinColor * vec3(0.66, 0.46, 0.43);
              vec3 maskOuterCol = mix(uSkinColor, vec3(0.95, 0.72, 0.74), 0.54);
              vec3 normInnerCol = uSkinColor * vec3(0.40, 0.24, 0.23);
              vec3 maskInnerCol = mix(uSkinColor * vec3(0.84, 0.54, 0.58), vec3(0.82, 0.42, 0.50), 0.54);

              baseCol = mix(baseCol, normChafeCol, chafeGlow * 0.42);
              baseCol = mix(baseCol, mix(normOuterCol, maskOuterCol, uSuitMorph), outerFlush * mix(0.66, 0.52, uSuitMorph));
              baseCol = mix(baseCol, mix(normInnerCol, maskInnerCol, uSuitMorph), innerSlit * mix(0.74, 0.66, uSuitMorph));
              vExtraSkinRough += (outerFlush * 0.08 + chafeGlow * 0.05) * (1.0 - uSuitMorph);
            }

            // พื้นขนลับเฟดขอบ Feathered รอบทิศทางเป็น 0% สนิท (เปิดช่วงล่างกลางเล็กน้อยให้เห็นกลีบรักส่วนล่างอย่างเป็นธรรมชาติ)
            float pubFade = nudeReveal * normalSkinTraitFade * smoothstep(0.004, 0.024, vRestPos.z);
            vec2 pubUV = vec2(vRestPos.x / 0.136 + 0.5, (vRestPos.y - 0.666) / 0.148);
            float pubEdgeFeather = smoothstep(0.04, 0.16, pubUV.x) * smoothstep(0.04, 0.16, 1.0 - pubUV.x)
                                 * smoothstep(0.04, 0.16, pubUV.y) * smoothstep(0.04, 0.16, 1.0 - pubUV.y);
            if (pubFade * pubEdgeFeather > 0.003) {
              vec4 pubSample = texture2D(uPubicBaseMap, clamp(pubUV, 0.0, 1.0));
              float lowerParting = 1.0 - 0.45 * exp(-pow(vRestPos.x / 0.011, 2.0)) * (1.0 - smoothstep(0.722, 0.752, vRestPos.y));
              float pW = pubSample.a * pubFade * pubEdgeFeather * lowerParting;
              baseCol = mix(baseCol, pubSample.rgb, pW * 0.94);
              vExtraSkinRough += pW * 0.24;
            }
          }
        }

        // 4) ชุดว่ายน้ำวันพีซ/บอดี้สูทลายเสือเกาะอกเว้าสูง (แสดงเฉพาะเมื่อเปิดชิ้นชุด uSuitOn = 1 และไม่ได้สวม Catsuit)
        if (suitMask > 0.001) {
          float leoAng = atan(vRestPos.x, vRestPos.z);
          vec2 leoUV = vec2(leoAng / 6.28318530718 + 0.5, (vRestPos.y - 0.68) * 1.85);
          vec3 leoCol = texture2D(uLeopardMap, leoUV).rgb * mix(1.0, 1.05, uSuitMorph);

          float isOuterEdge = smoothstep(0.030, 0.056, abs(vRestPos.x));
          float botEdgeDist = mix(1.0, abs(vSuitPos.y - yBot), isOuterEdge);
          float seamDist = min(abs(vSuitPos.y - yTop), botEdgeDist);
          float seamLine = (1.0 - smoothstep(0.0018, 0.0048, seamDist)) * suitMask;
          leoCol = mix(leoCol, vec3(0.05, 0.025, 0.012), seamLine * 0.78);
          baseCol = mix(baseCol, leoCol, suitMask);
        }

        // 5) ชุด Full Catsuit ขึ้นรูปรัดอวัยวะทุกสัดส่วนเหมือนผิวชั้นที่สอง (Second-Skin Vacuum-Molded Obsidian Latex)
        if (catMask > 0.001) {
          vec3 catCol = vec3(0.032, 0.035, 0.044);

          // ขอบคอเต่าแบบเย็บม้วนกระชับรอบลำคอ (4.5 มม. ใต้แนว yCollar)
          float collarBand = smoothstep(yCollar - 0.0060, yCollar - 0.0038, vNormPos.y)
                           * smoothstep(yCollar + 0.0005, yCollar - 0.0012, vNormPos.y);
          float collarSeam = 1.0 - smoothstep(0.0008, 0.0022, abs(vNormPos.y - (yCollar - 0.0048)));
          catCol = mix(catCol, vec3(0.016, 0.018, 0.024), clamp(collarBand * 0.45 + collarSeam * 0.65, 0.0, 0.85));
          vCatsuitTrim = collarBand;

          // ซิปไมโครสีกันเมทัลเรียบหรูกลางอกตั้งแต่คอเต่าลงถึงเหนือสะดือ (อ่านเป็นชุด Catsuit ชัดเจนแต่ไม่บดบังส่วนโค้ง)
          float zipZoneY = smoothstep(0.955, 0.968, vNormPos.y) * smoothstep(yCollar - 0.001, yCollar - 0.006, vNormPos.y);
          float zipFront = smoothstep(0.025, 0.055, vRestPos.z) * armNeckExcl;
          float zipBand = (1.0 - smoothstep(0.0020, 0.0038, abs(vRestPos.x))) * zipZoneY * zipFront;
          float zipTeeth = 0.55 + 0.45 * sin(vNormPos.y * 540.0);
          if (zipBand > 0.01) {
            vec3 zipMetal = mix(vec3(0.06, 0.065, 0.08), vec3(0.24, 0.26, 0.32), zipTeeth);
            catCol = mix(catCol, zipMetal, zipBand * 0.82);
            vCatsuitZip = zipBand;
          }

          // ตะเข็บขึ้นรูปแนบสรีระช่วงข้างลำตัวและกลางหลังแบบละเอียด (Contour Panel Seams)
          float spineSeam = (1.0 - smoothstep(0.0009, 0.0024, abs(vRestPos.x)))
                          * smoothstep(-0.020, -0.050, vRestPos.z)
                          * smoothstep(0.790, 0.825, vNormPos.y) * smoothstep(yCollar - 0.002, yCollar - 0.015, vNormPos.y)
                          * armNeckExcl;
          catCol = mix(catCol, vec3(0.014, 0.016, 0.022), spineSeam * 0.55);

          // เงาลึกตามร่องสรีระที่ชุดรัดแนบลงไป (ร่องอก, ร่องก้น, แนวร่องกลางขาหนีบ) เพื่อเน้นมิติขึ้นรูปเหมือนผิวชั้นที่สอง
          float catCrevice = 0.0;
          if (vRestPos.z < -0.014 && vRestPos.y > 0.630 && vRestPos.y < 0.795) {
            float gCY = smoothstep(0.636, 0.664, vRestPos.y) * (1.0 - smoothstep(0.742, 0.784, vRestPos.y));
            catCrevice = max(catCrevice, exp(-pow(vRestPos.x / 0.0068, 2.0)) * gCY * smoothstep(-0.018, -0.056, vRestPos.z) * 0.75);
          }
          if (vRestPos.y > 0.646 && vRestPos.y < 0.782 && vRestPos.z > -0.034 && vRestPos.z < 0.075 && abs(vRestPos.x) < 0.032) {
            float lEnv = smoothstep(0.774, 0.740, vRestPos.y) * smoothstep(0.648, 0.670, vRestPos.y)
                       * smoothstep(-0.030, -0.008, vRestPos.z) * (1.0 - smoothstep(0.052, 0.072, vRestPos.z));
            catCrevice = max(catCrevice, exp(-pow(vRestPos.x / 0.0046, 2.0)) * lEnv * 0.72);
          }
          if (vNormPos.y > 1.02 && vNormPos.y < 1.18 && vRestPos.z > 0.05 && abs(vRestPos.x) < 0.030) {
            float clY = smoothstep(1.025, 1.065, vNormPos.y) * (1.0 - smoothstep(1.135, 1.175, vNormPos.y));
            catCrevice = max(catCrevice, exp(-pow(vRestPos.x / 0.010, 2.0)) * clY * 0.58);
          }
          catCol *= (1.0 - catCrevice * 0.62);

          baseCol = mix(baseCol, catCol, catMask);
          vCatsuitFlag = catMask;
        }

        vSuitFlag = suitMask;
        vSssSkinFactor = (1.0 - suitMask) * (1.0 - catMask);
        diffuseColor.rgb = baseCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float grainR = 0.5 * (texture2D(uMicroGrainMap, vRestPos.xy * 13.5).r + texture2D(uMicroGrainMap, vRestPos.zy * 13.5).r) - 0.92;
        float grainRoughFade = 1.0 - 0.90 * uSuitMorph;
        float skinRough = clamp(mix(0.56, 0.52, uSuitMorph) + grainR * 0.34 * grainRoughFade + vExtraSkinRough, 0.48, 0.84);
        float suitRough = mix(0.46, 0.175, uSuitMorph);
        float baseRough = mix(skinRough, suitRough, vSuitFlag);
        float catRough = mix(0.130, 0.320, vCatsuitTrim);
        catRough = mix(catRough, 0.240, vCatsuitZip);
        roughnessFactor = mix(baseRough, catRough, vCatsuitFlag);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float catMetal = mix(0.14, 0.62, vCatsuitZip) * (1.0 - vCatsuitTrim * 0.6);
        metalnessFactor = mix(metalnessFactor, catMetal, vCatsuitFlag);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float suitCoat = 0.72 * uSuitMorph * vSuitFlag;
        float catCoat = (1.0 - vCatsuitTrim * 0.65) * vCatsuitFlag;
        material.clearcoat = max(suitCoat, catCoat);
        material.clearcoatRoughness = mix(0.10, 0.065, vCatsuitFlag);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 bodyKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float bodyNdl = dot(normal, bodyKeyDir);
        float bodyWrap = clamp((bodyNdl + 0.44) / 1.44, 0.0, 1.0) - max(bodyNdl, 0.0);
        float bodyTerm = exp(-(bodyNdl + 0.06) * (bodyNdl + 0.06) * 10.5);
        vec3 bodyWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += bodyWarmTint * (0.34 * bodyWrap + 0.24 * bodyTerm) * vSssSkinFactor;

        // แสงสะท้อนเงา Latex/Spandex + ขอบ Fresnel Contour Rim บนชุด Catsuit เพื่อขับเน้นทุกส่วนโค้งสรีระให้คมชัดเหมือนผิวชั้นที่สอง
        if (vCatsuitFlag > 0.01) {
          vec3 catViewDir = normalize(vViewPosition);
          vec3 catHalfKey = normalize(bodyKeyDir + catViewDir);
          float catNdl = max(bodyNdl, 0.0);
          float catNh = max(dot(normal, catHalfKey), 0.0);
          float catSharpSpec = pow(catNh, 52.0) * catNdl;
          float catBroadSpec = pow(catNh, 12.0) * catNdl;
          vec3 catFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float catFillNh = max(dot(normal, normalize(catFillDir + catViewDir)), 0.0);
          float catFillSpec = pow(catFillNh, 24.0) * max(dot(normal, catFillDir), 0.0);
          float catRim = pow(1.0 - clamp(dot(normal, catViewDir), 0.0, 1.0), 2.65);
          vec3 catSheenTint = vec3(0.78, 0.82, 0.92);
          reflectedLight.directSpecular += (
            vec3(1.0, 0.99, 0.98) * (0.58 * catSharpSpec + 0.14 * catBroadSpec)
            + catSheenTint * (0.24 * catFillSpec + 0.32 * catRim * (0.38 + 0.62 * catNdl))
          ) * vCatsuitFlag * (1.0 - vCatsuitTrim * 0.72);
        }

        // เพิ่มมิติผิวนูนตื้นระดับไมโครบริเวณรอยสิวแผ่นหลังร่างปกติให้รับแสงเงาสมจริง
        if (vBackAcneRelief > 0.02) {
          float reliefGrad = clamp((dFdx(vBackAcneRelief) - dFdy(vBackAcneRelief)) * 2.2, -0.25, 0.25);
          reflectedLight.directDiffuse *= (1.0 + reliefGrad * 0.55 - vBackAcneRelief * 0.08);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'seamless-skin-bodysuit-v18';
  return { mat, uniforms };
}

// เลเยอร์ถุงน่องเต็มตัวถึงเอวแบบเงาวาว (Shiny Full Pantyhose to Waist + 3D Elastic Waistband + Control-Top, renderOrder = 2):
// รองรับทั้งร่างปกติ (Shiny Suntan/Caramel Sheer Pantyhose) และร่างหน้ากาก (Shiny Smoky Black Nylon Pantyhose) เต็มตัวถึงเอว y = 0.964
function createSheerStockingOverlayMaterial(def, suitMorphUniform, suitOnUniform, ankleCutY = 0.0687) {
  const uniforms = {
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uSuitMorph: suitMorphUniform,
    uSuitOn: suitOnUniform,
    uAnkleCutY: { value: ankleCutY },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSuitMorph;
        attribute vec3 aRestPos;
        attribute vec2 aPartMask;
        attribute vec2 aAnkleH;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec3 vHoseNormal;
        ${HYBRID_DQS_COMMON_GLSL}`
      )
      .replace('#include <skinnormal_vertex>', HYBRID_DQS_NORMAL_GLSL)
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vHoseNormal = normalize(transformedNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRestPos = aRestPos;
        vSuitPos = mix(position, aRestPos, uSuitMorph);
        vPartMask = aPartMask;
        vAnkleH = aAnkleH;`
      )
      .replace('#include <skinning_vertex>', HYBRID_DQS_VERTEX_GLSL);

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStockingColor;
        uniform float uSuitMorph;
        uniform float uSuitOn;
        uniform float uAnkleCutY;
        uniform vec3 uKeyDirWorld;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;
        varying vec2 vAnkleH;
        varying vec3 vHoseNormal;
        float vHoseGlow;
        float vBandMatte;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // เกลี่ยรอยต่อถุงน่องขากับส่วนเท้าแบบ Complementary Cross-Fade (+12..+20 มม. เหนือข้อเท้าจริงเป๊ะทั้ง 2 ร่าง) ไร้รอยต่อ 100%
        float ankleH = mix(vAnkleH.x, vAnkleH.y, uSuitMorph);
        float legAnkleFade = smoothstep(0.012, 0.022, ankleH);
        if (legAnkleFade < 0.002) discard;

        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        ${SUIT_NECKLINE_GLSL}

        float aaTop = max(fwidth(vSuitPos.y - yTop), 0.0022);
        float aaBot = max(fwidth(vSuitPos.y - yBot), 0.0022);
        float suitCover = smoothstep(yTop + aaTop, yTop - aaTop, vSuitPos.y)
                        * smoothstep(yBot - aaBot, yBot + aaBot, vSuitPos.y)
                        * torsoAllow
                        * uSuitOn;

        // ขอบเอวถุงน่องเต็มตัวถึงเอว (Full Pantyhose Elastic Waistband: y = 0.936..0.964) ทั้งสองร่าง
        float yWaistTop = 0.964;
        float yWaistBot = 0.936;
        float aaWaist = max(fwidth(vSuitPos.y - yWaistTop), 0.0018);
        float belowWaistTop = smoothstep(yWaistTop + aaWaist, yWaistTop - aaWaist, vSuitPos.y);
        float exposedHose = belowWaistTop * armNeckExcl * (1.0 - suitCover);
        if (exposedHose < 0.004) discard;

        vec3 hNorm = normalize(vHoseNormal);
        vec3 viewDirH = normalize(vViewPosition);
        float ndvH = clamp(dot(hNorm, viewDirH), 0.0, 1.0);
        float denierEdge = pow(1.0 - ndvH, 1.24);

        // แถบยางยืดขอบเอว (Woven Elastic Waistband) พร้อมลายทอละเอียดและตะเข็บขอบบน-ล่าง
        float waistBandZone = smoothstep(yWaistBot - 0.003, yWaistBot + 0.003, vSuitPos.y) * belowWaistTop;
        float waistTopTrim = exp(-pow((vSuitPos.y - (yWaistTop - 0.0038)) / 0.0020, 2.0));
        float waistBotTrim = exp(-pow((vSuitPos.y - (yWaistBot + 0.0038)) / 0.0020, 2.0));
        float waistRib = 0.5 + 0.5 * sin(ang * 60.0);
        float bandWeight = clamp(waistBandZone * (0.86 + 0.14 * waistRib) + (waistTopTrim + waistBotTrim) * 0.25, 0.0, 1.0);

        // ช่วงกางเกง Control-Top Panty Brief ด้านบนของถุงน่องเต็มตัว (y ~ 0.65..0.936 เฉียงโค้งรับต้นขา)
        float legCreaseRise = smoothstep(0.030, 0.135, abs(vSuitPos.x)) * 0.036;
        float controlTopY = 0.654 + legCreaseRise;
        float controlTopZone = smoothstep(controlTopY - 0.012, controlTopY + 0.014, vSuitPos.y) * (1.0 - waistBandZone);

        // เนื้อถุงน่องเต็มตัว Shiny Sheer Nylon ทั้ง 2 ร่าง (สว่างเงาวาวและแยกจากผิวเปลือยชัดเจนทันที)
        float centerAlpha = mix(0.34, 0.48, uSuitMorph);
        float edgeAlpha = mix(0.72, 0.90, uSuitMorph);
        float hoseAlpha = mix(centerAlpha, edgeAlpha, denierEdge);
        hoseAlpha = clamp(hoseAlpha + controlTopZone * 0.15, 0.0, 0.92);
        hoseAlpha = clamp(mix(hoseAlpha, mix(0.88, 0.96, uSuitMorph), waistBandZone), 0.0, 0.96) * exposedHose;
        hoseAlpha = 1.0 - pow(max(0.001, 1.0 - hoseAlpha), legAnkleFade);

        vec3 normSheerCol = mix(uStockingColor * vec3(0.95, 0.80, 0.68), uStockingColor * vec3(0.52, 0.40, 0.32), 0.62 * denierEdge);
        vec3 maskSheerCol = mix(vec3(0.22, 0.15, 0.14), vec3(0.05, 0.035, 0.042), 0.78 * denierEdge);
        vec3 finalHoseCol = mix(normSheerCol, maskSheerCol, uSuitMorph);
        finalHoseCol = mix(finalHoseCol, finalHoseCol * 0.80, controlTopZone * 0.45);

        vec3 normBandCol = uStockingColor * vec3(0.42, 0.31, 0.25) * (0.92 + 0.10 * waistRib);
        vec3 maskBandCol = vec3(0.045, 0.032, 0.038) * (0.90 + 0.16 * waistRib);
        vec3 bandCol = mix(normBandCol, maskBandCol, uSuitMorph);
        bandCol = mix(bandCol, bandCol * 0.66, clamp(waistTopTrim + waistBotTrim, 0.0, 1.0) * 0.55);
        finalHoseCol = mix(finalHoseCol, bandCol, waistBandZone);

        diffuseColor.rgb = finalHoseCol;
        diffuseColor.a = hoseAlpha;
        // คงความสว่างเงาเต็ม 100% (ไม่คูณ legAnkleFade ซ้ำ เพราะ alpha = 1-(1-a)^t เกลี่ยความทึบแบบคู่สมมาตรสมบูรณ์อยู่แล้ว)
        vHoseGlow = exposedHose * mix(0.92, 1.0, uSuitMorph);
        vBandMatte = bandWeight;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.145, 0.110, uSuitMorph), 0.44, vBandMatte);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.15, 0.22, uSuitMorph) * (1.0 - vBandMatte);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = mix(0.90, 1.0, uSuitMorph) * vHoseGlow * (1.0 - vBandMatte * 0.65);
        material.clearcoatRoughness = mix(0.075, 0.050, uSuitMorph);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        if (vHoseGlow > 0.01) {
          vec3 hKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
          vec3 vDirN = normalize(vViewPosition);
          vec3 upView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 fiberT = normalize(upView - normal * dot(upView, normal) + vec3(0.0, 0.0001, 0.0));
          vec3 fiberB = normalize(cross(normal, fiberT));

          vec3 hKey = normalize(hKeyDir + vDirN);
          float ndlKey = max(dot(normal, hKeyDir), 0.0);
          float nhKey = max(dot(normal, hKey), 0.001);
          float thKey = dot(fiberT, hKey);
          float bhKey = dot(fiberB, hKey);
          float satinKey = exp(-((thKey * thKey) / 0.170 + (bhKey * bhKey) / 0.0085) / max(nhKey * nhKey, 0.045)) * ndlKey;
          float metalKey = exp(-((thKey * thKey) / 0.075 + (bhKey * bhKey) / 0.0020) / max(nhKey * nhKey, 0.045)) * ndlKey;

          vec3 fillDirV = normalize(vec3(-0.38, 0.34, 0.86));
          vec3 hFill = normalize(fillDirV + vDirN);
          float ndlFill = max(dot(normal, fillDirV), 0.0);
          float nhFill = max(dot(normal, hFill), 0.001);
          float thFill = dot(fiberT, hFill);
          float bhFill = dot(fiberB, hFill);
          float satinFill = exp(-((thFill * thFill) / 0.185 + (bhFill * bhFill) / 0.0100) / max(nhFill * nhFill, 0.045)) * ndlFill;

          // แสงสะท้อนเงาวาว Shiny Full Pantyhose (Anisotropic Specular + Fresnel Glossy Sheen) ชัดเจนทั้งสองร่าง
          float fresnelSheen = pow(1.0 - clamp(dot(normal, vDirN), 0.0, 1.0), 2.0) * (0.42 + 0.58 * ndlKey);
          vec3 satinTint = mix(vec3(1.00, 0.90, 0.80), vec3(0.95, 0.86, 0.82), uSuitMorph);
          vec3 metallicTint = vec3(1.00, 0.97, 0.94);
          reflectedLight.directSpecular += (
            satinTint * (0.70 * satinKey + 0.42 * satinFill + 0.38 * fresnelSheen)
            + metallicTint * (0.76 * metalKey)
          ) * vHoseGlow * (1.0 - vBandMatte * 0.78);
        }`
      );
  };

  mat.customProgramCacheKey = () => 'shiny-full-pantyhose-v9';
  return mat;
}

// วัสดุถุงน่อง Shiny Full Pantyhose ส่วนเท้าและนิ้วเท้าทั้ง 5 (Complementary Cross-Fade ต่อเนื่องจากถุงน่องขาไร้เส้นช่องว่างและไร้แถบซ้อนทับ 100%)
function createFootStockingMaterial(def, suitMorphUniform, usePolygonOffset = true) {
  const uniforms = {
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uSuitMorph: suitMorphUniform,
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    polygonOffset: usePolygonOffset,
    polygonOffsetFactor: usePolygonOffset ? -1 : 0,
    polygonOffsetUnits: usePolygonOffset ? -2 : 0
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aReinforce;
        varying float vReinforce;
        varying float vFootLocalY;
        varying vec3 vFootHoseNormal;`
      )
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vFootHoseNormal = normalize(transformedNormal);`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vReinforce = aReinforce;
        vFootLocalY = transformed.y;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStockingColor;
        uniform float uSuitMorph;
        uniform vec3 uKeyDirWorld;
        varying float vReinforce;
        varying float vFootLocalY;
        varying vec3 vFootHoseNormal;
        float vFootFade;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Complementary Cross-Fade คู่สมมาตรกับถุงน่องขาในช่วง y = +12..+24 มม. ให้ความทึบรวมคงที่ 100% ไร้เส้นช่องว่างและไร้แถบดำ
        float footFade = smoothstep(0.022, 0.012, vFootLocalY);
        if (footFade < 0.002) discard;

        vec3 fNorm = normalize(vFootHoseNormal);
        vec3 fView = normalize(vViewPosition);
        float ndvF = clamp(dot(fNorm, fView), 0.0, 1.0);
        float denierF = pow(max(0.001, 1.0 - ndvF), 1.24);

        float centerA = mix(0.34, 0.48, uSuitMorph);
        float edgeA = mix(0.72, 0.90, uSuitMorph);
        float reinfBoost = vReinforce * mix(0.14, 0.18, uSuitMorph);
        float alphaF = clamp(mix(centerA, edgeA, denierF) + reinfBoost, 0.0, 0.94);
        alphaF = 1.0 - pow(max(0.001, 1.0 - alphaF), footFade);

        vec3 normCol = mix(uStockingColor * vec3(0.95, 0.80, 0.68), uStockingColor * vec3(0.52, 0.40, 0.32), 0.62 * denierF);
        vec3 maskCol = mix(vec3(0.22, 0.15, 0.14), vec3(0.05, 0.035, 0.042), 0.78 * denierF);
        vec3 finalCol = mix(normCol, maskCol, uSuitMorph);
        // เพิ่มโทนทึบอ่อนๆ ช่วงปลายนิ้วเท้าและส้นเท้า (Reinforced Toe & Heel Denier)
        finalCol = mix(finalCol, finalCol * 0.78, vReinforce * 0.40);

        diffuseColor.rgb = finalCol;
        diffuseColor.a = alphaF;
        vFootFade = footFade;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(mix(0.145, 0.110, uSuitMorph), 0.34, vReinforce * 0.45);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.15, 0.22, uSuitMorph) * (1.0 - vReinforce * 0.35);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = mix(0.90, 1.0, uSuitMorph);
        material.clearcoatRoughness = mix(0.075, 0.050, uSuitMorph);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 fkDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        vec3 fvDir = normalize(vViewPosition);
        vec3 fUp = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vec3 fFibT = normalize(fUp - normal * dot(fUp, normal) + vec3(0.0, 0.0001, 0.0));
        vec3 fFibB = normalize(cross(normal, fFibT));
        vec3 fkHalf = normalize(fkDir + fvDir);
        float fNdl = max(dot(normal, fkDir), 0.0);
        float fNh = max(dot(normal, fkHalf), 0.001);
        float fTh = dot(fFibT, fkHalf), fBh = dot(fFibB, fkHalf);
        float fSatin = exp(-((fTh * fTh) / 0.170 + (fBh * fBh) / 0.0085) / max(fNh * fNh, 0.045)) * fNdl;
        float fMetal = exp(-((fTh * fTh) / 0.075 + (fBh * fBh) / 0.0020) / max(fNh * fNh, 0.045)) * fNdl;
        vec3 fFillDir = normalize(vec3(-0.38, 0.34, 0.86));
        vec3 fHFill = normalize(fFillDir + fvDir);
        float fNdlFill = max(dot(normal, fFillDir), 0.0);
        float fNhFill = max(dot(normal, fHFill), 0.001);
        float fThFill = dot(fFibT, fHFill), fBhFill = dot(fFibB, fHFill);
        float fSatinFill = exp(-((fThFill * fThFill) / 0.185 + (fBhFill * fBhFill) / 0.0100) / max(fNhFill * fNhFill, 0.045)) * fNdlFill;
        float fFresnel = pow(max(0.001, 1.0 - clamp(dot(normal, fvDir), 0.0, 1.0)), 2.0) * (0.42 + 0.58 * fNdl);
        vec3 fTint = mix(vec3(1.00, 0.90, 0.80), vec3(0.95, 0.86, 0.82), uSuitMorph);
        vec3 fMetalTint = vec3(1.00, 0.97, 0.94);
        reflectedLight.directSpecular += (
          fTint * (0.70 * fSatin + 0.42 * fSatinFill + 0.38 * fFresnel)
          + fMetalTint * (0.76 * fMetal)
        ) * mix(0.92, 1.0, uSuitMorph) * (1.0 - vReinforce * 0.35);`
      );
  };

  mat.customProgramCacheKey = () => 'shiny-foot-pantyhose-v8';
  return mat;
}

// วัสดุผิวเท้าและมือที่กลมกลืนเป็นเนื้อเดียวกับผิวลำตัว/ขา (Body-Matched Skin Shader + Second-Skin Full Catsuit Mode ไร้รอยต่อข้อมือและข้อเท้า 100%)
function createBodyMatchedFootMaterial(def, suitMorphUniform, catsuitOnUniform) {
  const uniforms = {
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uMicroGrainMap: { value: skinMicroTex.roughnessMap },
    uSuitMorph: suitMorphUniform,
    uCatsuitOn: catsuitOnUniform,
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.065,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLimbLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLimbLocalPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSkinColor;
        uniform sampler2D uMicroGrainMap;
        uniform float uSuitMorph;
        uniform float uCatsuitOn;
        uniform vec3 uKeyDirWorld;
        varying vec3 vLimbLocalPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 gUV1 = vLimbLocalPos.xy * 13.5;
        vec2 gUV2 = vLimbLocalPos.zy * 13.5;
        float mGrain = 0.5 * (texture2D(uMicroGrainMap, gUV1).r + texture2D(uMicroGrainMap, gUV2).r) - 0.92;
        float gFade = 1.0 - 0.90 * uSuitMorph;
        vec3 skinCol = uSkinColor * (1.0 + mGrain * 0.042 * gFade);
        vec3 catCol = vec3(0.032, 0.035, 0.044);
        diffuseColor.rgb = mix(skinCol, catCol, uCatsuitOn);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float gR = 0.5 * (texture2D(uMicroGrainMap, vLimbLocalPos.xy * 13.5).r + texture2D(uMicroGrainMap, vLimbLocalPos.zy * 13.5).r) - 0.92;
        float gRFade = 1.0 - 0.90 * uSuitMorph;
        float sRough = clamp(mix(0.56, 0.52, uSuitMorph) + gR * 0.34 * gRFade, 0.48, 0.84);
        roughnessFactor = mix(sRough, 0.130, uCatsuitOn);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.14, uCatsuitOn);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = uCatsuitOn;
        material.clearcoatRoughness = 0.065;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 fKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float fNdl = dot(normal, fKeyDir);
        float fWrap = clamp((fNdl + 0.44) / 1.44, 0.0, 1.0) - max(fNdl, 0.0);
        float fTerm = exp(-(fNdl + 0.06) * (fNdl + 0.06) * 10.5);
        vec3 fWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += fWarmTint * (0.34 * fWrap + 0.24 * fTerm) * (1.0 - uCatsuitOn);

        if (uCatsuitOn > 0.01) {
          vec3 lcViewDir = normalize(vViewPosition);
          vec3 lcHalfKey = normalize(fKeyDir + lcViewDir);
          float lcNdl = max(fNdl, 0.0);
          float lcNh = max(dot(normal, lcHalfKey), 0.0);
          float lcSharpSpec = pow(lcNh, 52.0) * lcNdl;
          float lcBroadSpec = pow(lcNh, 12.0) * lcNdl;
          vec3 lcFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float lcFillNh = max(dot(normal, normalize(lcFillDir + lcViewDir)), 0.0);
          float lcFillSpec = pow(lcFillNh, 24.0) * max(dot(normal, lcFillDir), 0.0);
          float lcRim = pow(1.0 - clamp(dot(normal, lcViewDir), 0.0, 1.0), 2.65);
          vec3 lcSheenTint = vec3(0.78, 0.82, 0.92);
          reflectedLight.directSpecular += (
            vec3(1.0, 0.99, 0.98) * (0.58 * lcSharpSpec + 0.14 * lcBroadSpec)
            + lcSheenTint * (0.24 * lcFillSpec + 0.32 * lcRim * (0.38 + 0.62 * lcNdl))
          ) * uCatsuitOn;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'body-matched-limb-skin-v2';
  return mat;
}

// วัสดุเรขาคณิตหัวนม 3 มิติ: Morph สีต่อเนื่อง (ปกติ -> หน้ากาก) และเปลี่ยนเป็นผิว Latex เงารัดแนบเหมือนผิวชั้นที่สองทันทีเมื่อสวม Full Catsuit
function createMorphingNippleMaterial(def, suitMorphUniform, catsuitOnUniform) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.065,
    sheen: 0.30,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color(0xff9c9c),
    transparent: true
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSkinColor = { value: new THREE.Color(def.skinHex) };
    shader.uniforms.uSuitMorph = suitMorphUniform;
    shader.uniforms.uCatsuitOn = catsuitOnUniform;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aNippleRadFrac;
        varying float vNippleRadFrac;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vNippleRadFrac = aNippleRadFrac;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uSkinColor;
        uniform float uSuitMorph;
        uniform float uCatsuitOn;
        uniform vec3 uKeyDirWorld;
        varying float vNippleRadFrac;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float tipFocus = 1.0 - smoothstep(0.0, 0.70, vNippleRadFrac);
        vec3 normNipCol = uSkinColor * mix(vec3(0.47, 0.29, 0.24), vec3(0.40, 0.23, 0.19), tipFocus);
        vec3 maskNipCol = mix(
          mix(uSkinColor, vec3(0.76, 0.29, 0.36), 0.88),
          mix(uSkinColor, vec3(0.71, 0.24, 0.32), 0.93),
          tipFocus
        );
        vec3 nipSkinCol = mix(normNipCol, maskNipCol, uSuitMorph);
        vec3 nipCatCol = vec3(0.032, 0.035, 0.044);
        diffuseColor.rgb = mix(nipSkinCol, nipCatCol, uCatsuitOn);
        diffuseColor.a = 1.0 - smoothstep(0.72, 0.99, vNippleRadFrac);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float nSkinRough = mix(0.52, 0.40, uSuitMorph);
        roughnessFactor = mix(nSkinRough, 0.130, uCatsuitOn);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.14, uCatsuitOn);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        material.clearcoat = mix(0.06, 1.0, uCatsuitOn);
        material.clearcoatRoughness = mix(0.28, 0.065, uCatsuitOn);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 nipKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float nipNdl = dot(normal, nipKeyDir);
        float nipWrap = clamp((nipNdl + 0.44) / 1.44, 0.0, 1.0) - max(nipNdl, 0.0);
        reflectedLight.directDiffuse += vec3(1.0, 0.34, 0.30) * diffuseColor.rgb * 0.36 * nipWrap * (1.0 - uCatsuitOn);

        if (uCatsuitOn > 0.01) {
          vec3 ncViewDir = normalize(vViewPosition);
          vec3 ncHalfKey = normalize(nipKeyDir + ncViewDir);
          float ncNdl = max(nipNdl, 0.0);
          float ncNh = max(dot(normal, ncHalfKey), 0.0);
          float ncSharpSpec = pow(ncNh, 52.0) * ncNdl;
          float ncBroadSpec = pow(ncNh, 12.0) * ncNdl;
          vec3 ncFillDir = normalize(vec3(-0.42, 0.36, 0.83));
          float ncFillNh = max(dot(normal, normalize(ncFillDir + ncViewDir)), 0.0);
          float ncFillSpec = pow(ncFillNh, 24.0) * max(dot(normal, ncFillDir), 0.0);
          float ncRim = pow(1.0 - clamp(dot(normal, ncViewDir), 0.0, 1.0), 2.65);
          vec3 ncSheenTint = vec3(0.78, 0.82, 0.92);
          reflectedLight.directSpecular += (
            vec3(1.0, 0.99, 0.98) * (0.58 * ncSharpSpec + 0.14 * ncBroadSpec)
            + ncSheenTint * (0.24 * ncFillSpec + 0.32 * ncRim * (0.38 + 0.62 * ncNdl))
          ) * uCatsuitOn;
        }`
      );
  };

  mat.customProgramCacheKey = () => 'morphing-nipple-sss-v3';
  return mat;
}

// วัสดุ Shell ขนลับฟูมีมิติ 3 ชั้นเฉพาะร่างปกติ (Feathered Alpha 0% รอบนอก + ตัด Specular บนพื้นที่โปร่งใส ไร้กรอบสี่เหลี่ยม 100%)
function createPubicHairShellMaterial(suitMorphUniform) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.96,
    metalness: 0.0,
    envMapIntensity: 0.05,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uPubicShellMap = { value: pubicHairTex.shellMap };
    shader.uniforms.uSuitMorph = suitMorphUniform;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aRestPos;
        attribute float aShellLayer;
        varying vec3 vPubRestPos;
        varying float vShellLayer;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPubRestPos = aRestPos;
        vShellLayer = aShellLayer;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uPubicShellMap;
        uniform float uSuitMorph;
        varying vec3 vPubRestPos;
        varying float vShellLayer;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float morphFade = 1.0 - smoothstep(0.0, 0.74, uSuitMorph);
        float zFade = smoothstep(0.006, 0.022, vPubRestPos.z);
        vec2 pubUV = vec2(vPubRestPos.x / 0.136 + 0.5, (vPubRestPos.y - 0.658) / 0.148);
        float edgeFeather = smoothstep(0.06, 0.20, pubUV.x) * smoothstep(0.06, 0.20, 1.0 - pubUV.x)
                          * smoothstep(0.06, 0.20, pubUV.y) * smoothstep(0.06, 0.20, 1.0 - pubUV.y);
        float totalMask = morphFade * zFade * edgeFeather;
        if (totalMask < 0.01) discard;

        vec4 strand = texture2D(uPubicShellMap, clamp(pubUV, 0.0, 1.0));
        float layerAlpha = smoothstep(vShellLayer - 0.14, vShellLayer + 0.22, strand.a) * totalMask;
        if (layerAlpha < 0.04) discard;

        // ปลายขนชั้นนอกสว่างขึ้นเล็กน้อยให้ดูฟูมีมิติธรรมชาติโดยไม่เกิดขอบสี่เหลี่ยม
        diffuseColor.rgb = strand.rgb * (0.84 + 0.28 * vShellLayer);
        diffuseColor.a = layerAlpha * (0.86 - 0.18 * vShellLayer);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // ตัดแสงสะท้อน Specular/Environment บนบริเวณที่ Alpha ต่ำเพื่อป้องกันเงากรอบสี่เหลี่ยมในทุกมุมแสง
        float specKeep = diffuseColor.a * diffuseColor.a;
        reflectedLight.directSpecular *= specKeep * 0.25;
        reflectedLight.indirectSpecular *= specKeep * 0.15;`
      );
  };

  mat.customProgramCacheKey = () => 'pubic-hair-shell-v2';
  return mat;
}

// ======================================================
// 6. สร้างนิ้วมือทั้ง 5 + เล็บทรงแอลมอนด์ + อายไลเนอร์คมดุดัน และประกอบตัวละคร 3D
// ======================================================
let _sharedAlmondNailGeo = null;
function getSharedAlmondNailGeometry() {
  if (_sharedAlmondNailGeo) return _sharedAlmondNailGeo;
  // แผ่นเล็บทรงแอลมอนด์เรียวสวยโค้งรับปลายนิ้วและยื่นพ้นปลายนิ้วชัดเจนในร่างหน้ากาก
  const uSegs = 20;
  const vSegs = 12;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    let widthProfile;
    if (u < 0.18) {
      const t = u / 0.18;
      widthProfile = 0.62 + 0.38 * Math.sqrt(Math.max(0, 2 * t - t * t));
    } else if (u < 0.48) {
      widthProfile = 1.0 - 0.08 * ((u - 0.18) / 0.30);
    } else {
      const t = (u - 0.48) / 0.52;
      widthProfile = Math.max(0.12, 0.92 * (1.0 - Math.pow(t, 1.48) * 0.87));
    }
    const y = -u;
    // โค้งสันเล็บนุ่มนวลและปลายเล็บยื่นเรียวสวยไม่ม้วนจมเข้าเนื้อนิ้ว
    const apexArch = 0.055 * Math.sin(clamp(u * 1.15, 0, 1) * Math.PI);
    const longitudinalCurve = apexArch - 0.11 * u * u;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const z = v * widthProfile;
      const cArch = (Math.cos(v * 1.24) - 0.26) * 0.34 * widthProfile + longitudinalCurve;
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

// ปั้นฝ่ามือ 3 มิติสัดส่วนกายวิภาคจริง เชื่อมต่อข้อมือและโคนนิ้วทั้ง 5 อย่างกลมกลืนไร้รอยคอด/รอยต่อ
function createSculptedPalmGeometry(side) {
  const rings = 24;
  const segs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings; // 0 = สอดเข้าปลายท่อนแขน (y=+0.032), ~0.33 = ข้อต่อข้อมือ (y=0), 1 = แนวข้อนิ้วสันหมัด (y=-0.065)
    const yBase = THREE.MathUtils.lerp(0.032, -0.0650, u);
    const palmT = smoothstep01((u - 0.30) / 0.70); // 0 บริเวณข้อมือ -> 1 บริเวณฝ่ามือและสันหมัด
    const wristBlend = smoothstep01((u - 0.34) / 0.32);
    // สอดปลายบน (u < 0.14) เข้าด้านในท่อนแขนเล็กน้อย -0.8 มม. ให้ผิวท่อนแขนไหลทับกลมกลืนไร้ขั้นขอบ
    const topTuck = (1.0 - smoothstep01(u / 0.14)) * 0.0009;
    const tipCap = u > 0.94 ? Math.sqrt(Math.max(0.45, 1.0 - Math.pow((u - 0.94) / 0.06, 2) * 0.55)) : 1.0;

    // ปลอกข้อมือไล่ขนาดตรงตามหน้าตัดปลายท่อนแขนจริง (rPerp 0.0162 -> 0.0151, rZ 0.0192 -> 0.0179) แล้วค่อยๆ ผายออกเป็นฝ่ามือ
    const foreToWristT = smoothstep01(u / 0.33);
    const wristHalfX = THREE.MathUtils.lerp(0.0162, 0.0151, foreToWristT) - topTuck;
    const wristHalfZ = THREE.MathUtils.lerp(0.0192, 0.0179, foreToWristT) - topTuck;
    const halfThickX = THREE.MathUtils.lerp(wristHalfX, 0.0094, palmT) * (0.78 + 0.22 * tipCap);
    const halfWidthZ = THREE.MathUtils.lerp(wristHalfZ, 0.0296, Math.pow(palmT, 0.82)) * (0.86 + 0.14 * tipCap);
    const palmCupShiftX = -side * 0.0018 * palmT * palmT;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const palmar = Math.max(0, -side * ca);
      const dorsal = Math.max(0, side * ca);
      const radial = Math.max(0, sa);
      const ulnar = Math.max(0, -sa);
      const midBelly = Math.sin(clamp(palmT, 0, 1) * Math.PI);

      const thenarPad = radial * palmar * midBelly * 0.0056;
      const hypothenarPad = ulnar * palmar * midBelly * 0.0034;
      const centerHollow = (1.0 - Math.min(1.0, sa * sa * 2.4)) * palmar * wristBlend * 0.0020;
      const metacarpalArch = -side * (sa * sa) * wristBlend * 0.0022;

      const zCur = sa * halfWidthZ;
      const mcpSocketGlow = dorsal * smoothstep01((palmT - 0.65) / 0.35) * 0.0012
        * (Math.exp(-Math.pow((zCur - 0.021) / 0.006, 2))
          + Math.exp(-Math.pow((zCur - 0.007) / 0.006, 2))
          + Math.exp(-Math.pow((zCur + 0.007) / 0.006, 2))
          + Math.exp(-Math.pow((zCur + 0.020) / 0.006, 2)));

      const x = palmCupShiftX
        + ca * halfThickX
        - side * (thenarPad + hypothenarPad - centerHollow - mcpSocketGlow)
        + metacarpalArch;
      const z = zCur + radial * midBelly * 0.0030 - ulnar * palmT * 0.0012;

      const knuckleCurveY = -0.0044 * (1.0 - Math.pow(sa - 0.18, 2)) * wristBlend;
      const y = yBase + knuckleCurveY;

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
  weldPeriodicGridNormals(geo, segs, rings);
  return geo;
}

// สร้างนิ้วมือทั้ง 4 แบ่ง 3 ข้อนิ้วจริง (MCP -> PIP -> DIP) โคนนิ้วบานรับเข้าฝ่ามือไร้รอยคอดหรือขั้นตัด
function createArticulatedFingerGeometry(len, rBase, rTip, mcpBend, pipBend, dipBend, side) {
  const rings = 24;
  const segs = 16;
  const positions = [];
  const uvs = [];
  const indices = [];

  const sampleSamples = 64;
  const axisX = new Float32Array(sampleSamples + 1);
  const axisY = new Float32Array(sampleSamples + 1);
  const axisAng = new Float32Array(sampleSamples + 1);
  let curX = 0, curY = 0;
  const ds = len / sampleSamples;
  for (let k = 0; k <= sampleSamples; k++) {
    const u = k / sampleSamples;
    const wPip = smoothstep01((u - 0.36) / 0.20);
    const wDip = smoothstep01((u - 0.68) / 0.18);
    const theta = mcpBend + pipBend * wPip + dipBend * wDip;
    axisX[k] = curX;
    axisY[k] = curY;
    axisAng[k] = theta;
    curX += -side * Math.sin(theta) * ds;
    curY += -Math.cos(theta) * ds;
  }

  function evalAxis(u) {
    if (u <= 0) {
      const ang0 = axisAng[0] * clamp(1.0 + u * 2.5, 0.2, 1.0);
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
    if (s < 0.16) {
      // สอดโคนนิ้วลึกเข้าไปในฝ่ามือพร้อมเรียวปลายซ่อนด้านใน ไม่บานทะลุหลังมือหรือฝ่ามือ
      const kt = s / 0.16;
      u = -0.16 * (1 - kt);
      capScale = 0.78 + 0.22 * smoothstep01(kt);
    } else if (s > 0.88) {
      const kt = (s - 0.88) / 0.12;
      u = 0.88 + 0.12 * kt;
      capScale = Math.sqrt(Math.max(0.02, 1 - kt * kt));
    } else {
      u = ((s - 0.16) / 0.72) * 0.88;
    }

    const uc = clamp(u, 0, 1);
    const { cx, cy, ang } = evalAxis(u);
    const nxAxis = Math.cos(ang);
    const nyAxis = -side * Math.sin(ang);

    const pipKnuckle = 1.0 + 0.040 * Math.exp(-Math.pow((uc - 0.46) / 0.09, 2));
    const baseRad = THREE.MathUtils.lerp(rBase, rTip, Math.pow(uc, 0.78)) * pipKnuckle * capScale;
    const nailBedFlat = smoothstep01((uc - 0.72) / 0.14);

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const isDorsal = side * ca > 0;
      const isPalmar = -side * ca > 0;

      let rxLocal = baseRad * 0.96;
      if (isDorsal) rxLocal *= (1.0 - 0.15 * nailBedFlat);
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

  const nailAnchor = evalAxis(0.77);
  return { geo, nailAnchor };
}

// สร้างนิ้วโป้ง 3 มิติจากเส้นโค้งกายวิภาคจริง กางออกอย่างผ่อนคลายตามธรรมชาติไม่เบ้หักเข้านิ้วชี้
function createAnatomicalThumbGeometry(side) {
  // โคนนิ้วโป้งฝังสนิทกลางเนินฝ่ามือ (Thenar) แล้วโค้งออกรับฝ่ามือตามกายวิภาคจริง ไม่ลอยหลุดจากข้อมือ
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.0012, -0.024, 0.0080),
    new THREE.Vector3(-side * 0.0055, -0.038, 0.0215),
    new THREE.Vector3(-side * 0.0086, -0.054, 0.0310),
    new THREE.Vector3(-side * 0.0094, -0.068, 0.0355),
    new THREE.Vector3(-side * 0.0088, -0.080, 0.0365)
  ]);

  const rings = 22;
  const segs = 16;
  const positions = [];
  const uvs = [];
  const indices = [];

  const rProfile = [0.0112, 0.0102, 0.0085, 0.0072, 0.0058];
  const dorsalRef = new THREE.Vector3(side * 0.56, 0.08, 0.82).normalize();
  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const nrmDorsal = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  let nailPos = new THREE.Vector3();
  let nailQuat = new THREE.Quaternion();

  for (let ir = 0; ir <= rings; ir++) {
    const s = ir / rings;
    let u = s;
    let capScale = 1.0;
    if (s < 0.12) {
      // ปิดโคนนิ้วโป้งซ่อนในเนื้อเนินฝ่ามืออย่างเนียนสนิท ไม่บานเป็นใบมีดยื่นข้างข้อมือ
      const kt = s / 0.12;
      capScale = 0.55 + 0.45 * smoothstep01(kt);
    } else if (s > 0.90) {
      const kt = (s - 0.90) / 0.10;
      capScale = Math.sqrt(Math.max(0.02, 1 - kt * kt));
    }

    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tang).normalize();
    binorm.crossVectors(dorsalRef, tang).normalize();
    nrmDorsal.crossVectors(tang, binorm).normalize();

    const segF = u * (rProfile.length - 1);
    const idx0 = Math.min(rProfile.length - 2, segF | 0);
    const baseR = THREE.MathUtils.lerp(rProfile[idx0], rProfile[idx0 + 1], segF - idx0) * capScale;
    const nailFlat = smoothstep01((u - 0.72) / 0.15);

    if (ir === 17) {
      const dR = baseR * 0.80;
      nailPos.copy(pt).addScaledVector(nrmDorsal, dR);
      const yAxis = tang.clone().negate();
      const xAxis = nrmDorsal.clone();
      const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
      const m4 = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
      nailQuat.setFromRotationMatrix(m4);
    }

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let rD = baseR * 0.95;
      if (ca > 0) rD *= (1.0 - 0.15 * nailFlat);
      else rD *= (1.0 + 0.08 * Math.exp(-Math.pow((u - 0.86) / 0.12, 2)));
      const rB = baseR * 1.05;

      positions.push(
        pt.x + nrmDorsal.x * (ca * rD) + binorm.x * (sa * rB),
        pt.y + nrmDorsal.y * (ca * rD) + binorm.y * (sa * rB),
        pt.z + nrmDorsal.z * (ca * rD) + binorm.z * (sa * rB)
      );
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
      // เฟรม (nrmDorsal, binorm, tang) เป็นมือขวา (det=+1) ทั้งสองข้าง จึงใช้ winding ออกด้านนอกเหมือนกันทั้งซ้ายและขวา (แก้บั๊กนิ้วโป้งซ้ายกลับด้าน!)
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  return { geo, nailPos, nailQuat, rT: 0.0062, len: 0.050 };
}

function buildHandFingersAndNails(side, fingerSkinMat, nailMat) {
  const handGroup = new THREE.Group();
  const nailGeo = getSharedAlmondNailGeometry();
  const nails = [];

  // 1. ฝ่ามือสัดส่วนสมจริงเชื่อมรับข้อมือไร้รอยหัก
  const palmMesh = new THREE.Mesh(createSculptedPalmGeometry(side), fingerSkinMat);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  handGroup.add(palmMesh);

  // 2. นิ้วทั้ง 4 ความยาวและขนาดข้อต่อสมส่วน โค้งพักผ่อนคลายไล่ระดับจากนิ้วชี้ไปนิ้วก้อย
  const fingerSpecs = [
    // นิ้วชี้ (Index)
    { x: -side * 0.0018, y: -0.0630, z: 0.0218, len: 0.0560, rB: 0.0074, rT: 0.0052, mcp: 0.14, pip: 0.28, dip: 0.16, rotX: -0.035 },
    // นิ้วกลาง (Middle — ยาวที่สุด)
    { x: -side * 0.0010, y: -0.0665, z: 0.0072, len: 0.0620, rB: 0.0078, rT: 0.0055, mcp: 0.17, pip: 0.32, dip: 0.19, rotX: -0.005 },
    // นิ้วนาง (Ring)
    { x: -side * 0.0016, y: -0.0642, z: -0.0074, len: 0.0580, rB: 0.0073, rT: 0.0051, mcp: 0.21, pip: 0.37, dip: 0.22, rotX: 0.025 },
    // นิ้วก้อย (Pinky — เรียวสั้นและโค้งพักมากที่สุด)
    { x: -side * 0.0028, y: -0.0598, z: -0.0208, len: 0.0465, rB: 0.0063, rT: 0.0045, mcp: 0.25, pip: 0.43, dip: 0.26, rotX: 0.058 }
  ];

  for (const sp of fingerSpecs) {
    const fHolder = new THREE.Group();
    fHolder.position.set(sp.x, sp.y, sp.z);
    fHolder.rotation.set(sp.rotX, 0, 0);

    const { geo: fGeo, nailAnchor } = createArticulatedFingerGeometry(
      sp.len, sp.rB, sp.rT, sp.mcp, sp.pip, sp.dip, side
    );
    const fMesh = new THREE.Mesh(fGeo, fingerSkinMat);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fHolder.add(fMesh);

    const dorsalR = THREE.MathUtils.lerp(sp.rB, sp.rT, Math.pow(0.77, 0.78)) * 0.80;
    const nxDorsal = Math.cos(nailAnchor.ang);
    const nyDorsal = -side * Math.sin(nailAnchor.ang);

    const nailPivot = new THREE.Group();
    nailPivot.position.set(
      nailAnchor.cx + side * dorsalR * nxDorsal,
      nailAnchor.cy + side * dorsalR * nyDorsal,
      0
    );
    nailPivot.rotation.z = -side * nailAnchor.ang;
    if (side < 0) nailPivot.scale.x = -1;

    const nailMesh = new THREE.Mesh(nailGeo, nailMat);
    nailMesh.castShadow = true;
    nailPivot.add(nailMesh);
    fHolder.add(nailPivot);

    nails.push({
      mesh: nailMesh,
      rT: sp.rT,
      shortLen: sp.len * 0.135,
      longLen: sp.len * 0.56
    });

    handGroup.add(fHolder);
  }

  // 3. นิ้วโป้งกายวิภาค 3 มิติพร้อมเล็บแนบสนิท
  const thumbData = createAnatomicalThumbGeometry(side);
  const thumbMesh = new THREE.Mesh(thumbData.geo, fingerSkinMat);
  thumbMesh.castShadow = true;
  thumbMesh.receiveShadow = true;
  handGroup.add(thumbMesh);

  const thumbNailPivot = new THREE.Group();
  thumbNailPivot.position.copy(thumbData.nailPos);
  thumbNailPivot.quaternion.copy(thumbData.nailQuat);
  const thumbNailMesh = new THREE.Mesh(nailGeo, nailMat);
  thumbNailMesh.castShadow = true;
  thumbNailPivot.add(thumbNailMesh);
  handGroup.add(thumbNailPivot);

  nails.push({
    mesh: thumbNailMesh,
    rT: thumbData.rT,
    shortLen: thumbData.len * 0.135,
    longLen: thumbData.len * 0.48
  });

  return { handGroup, nails };
}

// เกลี่ยรอยต่อ Normal รอบตะเข็บปิด 360° ของ Polar-Lofted Mesh เพื่อไม่ให้เกิดเส้นเงาตะเข็บ
function weldPeriodicGridNormals(geo, uSegs, vRows) {
  geo.computeVertexNormals();
  const nrm = geo.attributes.normal;
  const stride = uSegs + 1;
  for (let iv = 0; iv <= vRows; iv++) {
    const i0 = iv * stride;
    const i1 = i0 + uSegs;
    const nx = nrm.getX(i0) + nrm.getX(i1);
    const ny = nrm.getY(i0) + nrm.getY(i1);
    const nz = nrm.getZ(i0) + nrm.getZ(i1);
    const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
    nrm.setXYZ(i0, nx * inv, ny * inv, nz * inv);
    nrm.setXYZ(i1, nx * inv, ny * inv, nz * inv);
  }
  nrm.needsUpdate = true;
}

// แผ่นเล็บเท้าขนาดสั้นพอดีธรรมชาติ (Short Natural Toenail Plate — ห้ามยาวเหมือนเล็บมือ)
let _sharedToenailGeo = null;
function getSharedToenailGeometry() {
  if (_sharedToenailGeo) return _sharedToenailGeo;
  const uSegs = 12, vSegs = 8;
  const pos = [], idx = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = โคนเล็บ (cuticle), 1 = ขอบปลายเล็บสั้นมน
    const widthScale = v < 0.25
      ? 0.84 + 0.16 * Math.sin((v / 0.25) * Math.PI * 0.5)
      : (v > 0.78 ? 1.0 - 0.16 * Math.pow((v - 0.78) / 0.22, 2.0) : 1.0);
    const zLen = v; // 0..1 ตามแนวแกน +Z ของนิ้วเท้า
    const yDip = -0.08 * Math.pow(v, 2.0);
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2.0 - 1.0; // -1..+1 ด้านข้างเล็บ
      const x = u * widthScale;
      const archY = Math.cos(u * Math.PI * 0.44) * 0.32 + yDip;
      pos.push(x, archY, zLen);
    }
  }
  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  _sharedToenailGeo = geo;
  return geo;
}

// เกลี่ยพื้นผิวกริดเฉพาะช่วงรอยต่อ (Laplacian เฉพาะแถว v ในช่วงที่กำหนด แถวต้นทางตรึงไว้) ใช้ลบรอยพับหักมุมหน้าข้อเท้าให้กลมกลืนเป็นเนื้อเดียว
function smoothGridCreaseRegion(pos, uSegs, vSegs, vA, vB, iters, strength) {
  const stride = uSegs + 1;
  // เกลี่ยเฉพาะด้านหน้า/ด้านบน (sin θ > 0 = หน้าข้อเท้า-หลังเท้า) เพื่อไม่ให้ส้นเท้าด้านหลังแฟบ
  const wCol = new Float32Array(uSegs + 1);
  for (let iu = 0; iu <= uSegs; iu++) wCol[iu] = smoothstep01((Math.sin((iu / uSegs) * Math.PI * 2) + 0.15) / 0.55);
  const wRow = new Float32Array(vSegs + 1);
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    wRow[iv] = smoothstep01((v - vA) / 0.06) * (1.0 - smoothstep01((v - vB) / 0.10)) * strength;
  }
  let src = Float32Array.from(pos);
  let dst = Float32Array.from(pos);
  for (let it = 0; it < iters; it++) {
    for (let iv = 1; iv < vSegs; iv++) {
      const w = wRow[iv];
      if (w <= 0.0005) continue;
      for (let iu = 0; iu < uSegs; iu++) {
        const iL = (iu + uSegs - 1) % uSegs;
        const iR = (iu + 1) % uSegs;
        const wc = w * wCol[iu];
        if (wc <= 0.0005) continue;
        const c = (iv * stride + iu) * 3;
        const l = (iv * stride + iL) * 3;
        const r = (iv * stride + iR) * 3;
        const u = ((iv - 1) * stride + iu) * 3;
        const d = ((iv + 1) * stride + iu) * 3;
        for (let k = 0; k < 3; k++) {
          const avg = (src[l + k] + src[r + k] + src[u + k] + src[d + k]) * 0.25;
          dst[c + k] = src[c + k] + (avg - src[c + k]) * wc;
        }
      }
      const c0 = (iv * stride) * 3;
      const cN = (iv * stride + uSegs) * 3;
      dst[cN] = dst[c0]; dst[cN + 1] = dst[c0 + 1]; dst[cN + 2] = dst[c0 + 2];
    }
    const tmp = src; src = dst; dst = tmp;
    dst.set(src);
  }
  for (let i = 0; i < pos.length; i++) pos[i] = src[i];
}

// ปั้นรูปทรงเท้ามนุษย์ชิ้นเดียวต่อเนื่องจากหน้าแข้งล่าง -> ข้อเท้า -> ส้นเท้า -> อุ้งเท้า -> หลังเท้า -> หน้าเท้า (ต่อชนระนาบตัดข้อเท้า y=+0.012 แบบ 0.00 มม. ไร้รอยต่อ)
function createAnatomicalFootBodyGeometry(side, offset = 0, ankleProfile = null) {
  const medialSign = -side; // ฝั่งนิ้วโป้งและอุ้งเท้าด้านใน
  const uSegs = 36;
  const vSegs = 46;
  const soleY = -FOOT_SOLE_DROP;

  const ankRX = ankleProfile ? ankleProfile.rx : 0.0238;
  const ankRZ = ankleProfile ? ankleProfile.rz : 0.0256;
  const ankDX = ankleProfile && isFinite(ankleProfile.dx) ? side * ankleProfile.dx : 0.0;
  const ankDZ = ankleProfile && isFinite(ankleProfile.dz) ? ankleProfile.dz : 0.0;
  const topTuck = 0.0;

  // เส้นแกนกายวิภาคจากหน้าแข้งล่าง (v=0: y=+0.024 -> v=0.12: y=+0.012 ระนาบต่อชนเป๊ะ -> ข้อเท้า/ส้นเท้า/อุ้งเท้า -> หน้าเท้า)
  const knotsV = [0.00, 0.12, 0.22, 0.34, 0.48, 0.64, 0.80, 0.93, 1.00];
  const spY = createMonotoneSpline(knotsV, [
    0.024,  0.012,  0.000, -0.019, -0.030, -0.0355, -0.0385, -0.0405, -0.0415
  ]);
  const spZ = createMonotoneSpline(knotsV, [
    0.000,  0.000,  0.000,  0.002,  0.024,  0.056,   0.088,   0.108,   0.114
  ]);
  const spAlpha = createMonotoneSpline(knotsV, [
    0.000,  0.000,  0.000,  0.540,  1.280,  1.5708,  1.5708,  1.5708,  1.5708
  ]);
  // คงขนาดหน้าตัดข้อเท้าเท่ากับหน้าแข้งเป๊ะตลอดช่วง v=0.12..0.22 ไม่คอดเข้าให้เกิดเส้นขั้นหนาเหนือข้อเท้า
  const spRX = createMonotoneSpline(knotsV, [
    ankRX + topTuck, ankRX, ankRX, Math.max(ankRX * 0.98, 0.0242), 0.0248, 0.0276, 0.0348, 0.0360, 0.0315
  ]);
  const spRFront = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ, Math.max(ankRZ * 0.98, 0.0256), 0.0248, 0.0212, 0.0158, 0.0108, 0.0076
  ]);
  const spRBack = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ, 0.0405, 0.0260, 0.0155, 0.0110, 0.0085, 0.0062
  ]);

  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const cy = spY(v);
    const cz = spZ(v);
    const alpha = spAlpha(v);
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);

    const endCapFront = v > 0.92 ? Math.sqrt(Math.max(0.06, 1.0 - Math.pow((v - 0.92) / 0.08, 2.0))) : 1.0;
    const rx = (spRX(v) + offset) * (0.36 + 0.64 * endCapFront);
    const rF = (spRFront(v) + offset) * (0.30 + 0.70 * endCapFront);
    const rB = (spRBack(v) + offset) * (0.30 + 0.70 * endCapFront);

    // จัดศูนย์กลางคอข้อเท้าให้ตรงกับแกนหน้าแข้งจริง 0.00 มม. แล้วค่อยๆ เกลี่ยสู่แนวกลางหน้าเท้า
    const collarAlign = 1.0 - smoothstep01((v - 0.16) / 0.20);
    const centerX = ankDX * collarAlign + medialSign * (0.0022 * smoothstep01((v - 0.48) / 0.42));
    const centerZOff = ankDZ * collarAlign;
    const soleBlend = smoothstep01((v - 0.22) / 0.14);

    // เสริมโทนทึบอ่อนๆ ช่วงส้นเท้าและหน้าเท้า/ปลายนิ้วสำหรับถุงน่องไนลอน
    const heelReinf = Math.exp(-Math.pow((v - 0.36) / 0.10, 2)) * 0.80;
    const foreReinf = smoothstep01((v - 0.76) / 0.16) * 0.85;
    const rVal = clamp(Math.max(heelReinf, foreReinf), 0.0, 1.0);

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const su = Math.sin(th); // +1 = หน้าข้อเท้า/หลังเท้า, -1 = หลังข้อเท้า/ส้นเท้า/ฝ่าเท้า

      const px = centerX + cx * rx;
      const rLocal = su >= 0 ? rF : rB;
      const uDist = su * rLocal;

      // ยกอุ้งเท้าด้านในขึ้นตามกายวิภาคและกดฝ่าเท้าด้านนอก/ส้นเท้า/จมูกเท้าให้แบนแนบพื้น
      const isMedial = smoothstep01((cx * medialSign + 0.12) / 0.88);
      const archLift = (su < 0 && v > 0.42 && v < 0.78)
        ? Math.exp(-Math.pow((v - 0.60) / 0.13, 2)) * isMedial * (-su) * 0.0118
        : 0.0;

      let py = cy + sa * uDist + archLift;
      let pz = cz + centerZOff + ca * uDist;

      // ตรึงฝ่าเท้าด้านล่างให้แนบระนาบพื้นเวที y = soleY พอดี (ยกเว้นอุ้งเท้าด้านใน)
      const floorLimit = soleY - offset + archLift;
      if (soleBlend > 0.01 && su < 0 && py < floorLimit) {
        py = THREE.MathUtils.lerp(py, floorLimit, soleBlend);
      }

      // ฝ่าเท้าส่วนหน้า (ใต้โคนนิ้ว) ต้องแบนแนบพื้นเสมอ แม้ปลายเท้าจะหุบมน -> นิ้วเท้าไม่ดูเหมือนห้อยต่ำกว่าฝ่าเท้า
      if (su < 0 && v > 0.70) {
        const fwdSole = smoothstep01((v - 0.70) / 0.18);
        py = THREE.MathUtils.lerp(py, soleY - offset, fwdSole * 0.9);
      }

      // แนวหน้าเท้าเฉียงโค้งรับโคนนิ้วทั้ง 5 (นิ้วโป้งยื่นไป +11.8 ซม. นิ้วก้อยลู่กลับที่ +9.4 ซม. หุ้มโคนทุกนิ้วมิดชิดไม่ลอยขอบ)
      const obliqueZ = smoothstep01((v - 0.68) / 0.30) * (cx * medialSign) * 0.0115;
      pz += obliqueZ;

      pos.push(px, py, pz);
      reinf.push(rVal);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  // ลบรอยพับหน้าข้อเท้าแบบนุ่มนวลโดยเริ่มต่ำกว่าคอข้อเท้า (v >= 0.24) เพื่อคงรูปข้อเท้ากลมกลืนเป็นเนื้อเดียวกับหน้าแข้ง
  smoothGridCreaseRegion(pos, uSegs, vSegs, 0.24, 0.50, 12, 0.36);
  for (let i = 1; i < pos.length; i += 3) {
    if (pos[i] < soleY - offset) pos[i] = soleY - offset;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);
  return geo;
}

// ปั้นเท้าโค้งชิ้นเดียวต่อเนื่องสำหรับสวมรองเท้าส้นสูงร่างหน้ากาก (ต่อชนระนาบตัดข้อเท้า y=+0.012 แบบ 0.00 มม. + ส้นเท้าเต็มแนบพื้นรองเท้า)
function createShoePumpFootGeometry(side, ankleY, offset = 0, ankleProfile = null) {
  const yFloor = -ankleY;
  const heelHeight = 0.082;
  const soleTopPad = 0.0050; // แตะแนบสนิทบนพื้นซับในรองเท้าพอดี ไม่ลอยและไม่ทะลุพื้น
  const uSegs = 40;
  const vSegs = 48;

  const ankRX = ankleProfile ? ankleProfile.rx : 0.0235;
  const ankRZ = ankleProfile ? ankleProfile.rz : 0.0250;
  const ankDX = ankleProfile && isFinite(ankleProfile.dx) ? side * ankleProfile.dx : 0.0;
  const ankDZ = ankleProfile && isFinite(ankleProfile.dz) ? ankleProfile.dz : 0.0;
  const topTuck = 0.0;

  function evalPumpInsoleY(z) {
    const archT = smoothstep01((z - (-0.016)) / (0.054 - (-0.016)));
    const toeSpring = z > 0.090 ? 0.0010 * Math.pow(clamp((z - 0.090) / 0.018, 0, 1), 2.0) : 0.0;
    return THREE.MathUtils.lerp(yFloor + heelHeight, yFloor, archT) + toeSpring + soleTopPad;
  }

  // กันหลังเท้าช่วงกลางปากคัทชูไม่ให้ล้นขอบข้าง (ไม่แตะช่วงข้อเท้าด้านบนเพื่อไร้รอยคอด)
  function clampInstepInsideCollar(x, y, z, su) {
    if (y > -0.026 || su <= 0.15 || z < 0.012 || z > 0.058) return x;
    const ct = clamp((z - 0.011) / (z < 0.011 ? 0.0415 : 0.051), -1, 1);
    const w = 0.0286 - 0.0030 * Math.pow(Math.max(0, ct), 2.0);
    const hw = Math.sqrt(Math.max(0, 1 - ct * ct)) * w;
    const c = -side * 0.0016 * smoothstep01((ct + 0.10) / 1.10);
    const lim = Math.max(0.006, hw - 0.0016);
    const dx = x - c;
    if (Math.abs(dx) <= lim) return x;
    const t = Math.min(1, su / 0.5);
    return c + Math.sign(dx) * (Math.abs(dx) * (1 - t) + lim * t);
  }

  // สร้างรูปทรงข้อเท้า-หลังเท้า-ส้นเท้า-อุ้งเท้า-ปลายเท้าจากเส้นขอบหน้า (yFront, zFront) และเส้นขอบหลัง/ฝ่าเท้า (yBack, zBack) โดยตรง!
  // รับประกันว่า zFront(v) เพิ่มขึ้นทางเดียวต่อเนื่องจากหน้าแข้งสู่หลังเท้า 100% -> ไร้รอยพับ V-groove หน้าข้อเท้าและไร้ขั้นขาล้น
  const yHeelInsole = evalPumpInsoleY(-0.024);
  const yArchInsole = evalPumpInsoleY(0.014);
  const yBallInsole = evalPumpInsoleY(0.052);
  const yToeInsole  = evalPumpInsoleY(0.072);

  const knotsV = [0.00, 0.12, 0.22, 0.34, 0.48, 0.64, 0.80, 0.92, 1.00];
  // เส้นขอบหน้า (หน้าแข้ง -> หน้าข้อเท้า -> หลังเท้าโค้งเรียว -> ปากคัทชู -> ปลายเท้าใต้หัวรองเท้า): zFront เพิ่มขึ้นทางเดียวเสมอ!
  const spYF = createMonotoneSpline(knotsV, [
    0.024, 0.012, 0.000, -0.016, -0.036, -0.062, yBallInsole + 0.0195, yToeInsole + 0.0110, yToeInsole + 0.0055
  ]);
  const spZF = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ + 0.0008, ankRZ + 0.0042, ankRZ + 0.0125, 0.0485, 0.0620, 0.0705, 0.0745
  ]);
  // เส้นขอบหลัง/ฝ่าเท้า (เอ็นร้อยหวาย -> ส้นเท้าเต็มลูก -> อุ้งเท้าแนบพื้นซับใน -> ฝ่าเท้า -> ปลายเท้า)
  const spYB = createMonotoneSpline(knotsV, [
    0.024, 0.012, -0.002, yHeelInsole + 0.014, yHeelInsole, yArchInsole, yBallInsole, yToeInsole, yToeInsole + 0.0012
  ]);
  const spZB = createMonotoneSpline(knotsV, [
    -(ankRZ + topTuck), -ankRZ, -(ankRZ + 0.0015), -0.0315, -0.0220, 0.0140, 0.0460, 0.0650, 0.0735
  ]);
  // ความกว้างครึ่งซ้าย-ขวา: ต่อชนหน้าแข้ง 0.00 มม. แล้วอิ่มเต็มรับรองเท้าส้นสูงไม่โปร่งโหว่ข้าง
  const spRX = createMonotoneSpline(knotsV, [
    ankRX + topTuck, ankRX, ankRX * 0.99, Math.max(ankRX * 0.98, 0.0248), 0.0254, 0.0260, 0.0252, 0.0205, 0.0128
  ]);

  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const yF = spYF(v);
    const zF = spZF(v);
    const yB = spYB(v);
    const zB = spZB(v);

    const cy = 0.5 * (yF + yB);
    const cz = 0.5 * (zF + zB);
    const dyHalf = 0.5 * (yF - yB);
    const dzHalf = 0.5 * (zF - zB);
    const axisLen = Math.hypot(dyHalf, dzHalf) || 0.001;
    const nyAxis = dyHalf / axisLen;
    const nzAxis = dzHalf / axisLen;

    const endCapFront = v > 0.92 ? Math.sqrt(Math.max(0.05, 1.0 - Math.pow((v - 0.92) / 0.08, 2.0))) : 1.0;
    const rx = (spRX(v) + offset) * (0.30 + 0.70 * endCapFront);
    const rProfile = (axisLen + offset) * (0.30 + 0.70 * endCapFront);

    const collarAlign = 1.0 - smoothstep01((v - 0.16) / 0.22);
    const medialShift = -side * 0.0015 * smoothstep01((v - 0.45) / 0.45);
    const insoleBlend = smoothstep01((v - 0.36) / 0.12);

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const su = Math.sin(th); // +1 = หน้าข้อเท้า/หลังเท้า, -1 = หลังข้อเท้า/ส้นเท้า/ฝ่าเท้า

      let px = ankDX * collarAlign + medialShift + cx * rx;
      let py = cy + su * nyAxis * rProfile;
      const pz = cz + ankDZ * collarAlign + su * nzAxis * rProfile;
      // ไม่บีบข้างหลังเท้าด้วย clamp แข็ง เพื่อให้ผิวข้างหลังเท้าโค้งเนียนสนิทไร้เส้นแนวตั้งทั้ง 2 ฝั่ง

      // ตรึงพื้นฝ่าเท้าในรองเท้าให้วางแนบสนิทบนพื้นซับในโค้ง (Insole) พอดี ไม่ลอยและไม่ทะลุพื้น
      if (insoleBlend > 0.01) {
        const minInsoleY = evalPumpInsoleY(pz);
        if (py < minInsoleY) {
          py = THREE.MathUtils.lerp(py, minInsoleY, insoleBlend);
        }
      }

      // กดหลังเท้าและปลายเท้าช่วงหน้าปากคัทชู-หัวรองเท้า (z > 0.046) ให้อยู่ใต้หลังคาคัทชูอย่างน้อย 3.5 มม. ไม่มีส่วนใดโผล่ทะลุรองเท้า
      if (pz > 0.046) {
        const vampT = smoothstep01((pz - 0.046) / 0.016);
        const toeT = clamp((pz - 0.062) / (0.104 - 0.062), 0.0, 1.0);
        const yRoofSole = evalPumpInsoleY(pz) - soleTopPad + 0.0048;
        const maxRoofY = yRoofSole + THREE.MathUtils.lerp(0.0195, 0.0050, Math.pow(toeT, 0.85)) - 0.0050 + offset * 0.5;
        if (py > maxRoofY) {
          py = THREE.MathUtils.lerp(py, maxRoofY, vampT);
        }
      }

      pos.push(px, py, pz);
      reinf.push(0.0);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);

  // ปรับ Normal แถวบนสุด (v <= 0.14) ให้ตั้งฉากแนวราบตรงกับทรงกระบอกหน้าแข้ง 100% ลบรอยเงาตัดบริเวณข้อต่อ
  const nArr = geo.attributes.normal.array;
  for (let iv = 0; iv <= Math.round(vSegs * 0.14); iv++) {
    const blend = 1.0 - smoothstep01((iv / vSegs - 0.08) / 0.06);
    for (let iu = 0; iu <= uSegs; iu++) {
      const o = (iv * stride + iu) * 3;
      const nx = nArr[o], ny = nArr[o + 1] * (1.0 - blend), nz = nArr[o + 2];
      const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
      nArr[o] = nx * inv; nArr[o + 1] = ny * inv; nArr[o + 2] = nz * inv;
    }
  }
  geo.attributes.normal.needsUpdate = true;
  return geo;
}

// ปั้นนิ้วเท้าแต่ละนิ้วทรงออร์แกนิกมนุษย์จริง (โคนนิ้วฝังลึกผสานหน้าเท้า เรียงชิดธรรมชาติ ปลายนิ้วมนแนบพื้น)
function createAnatomicalToeGeometry(len, rW, rH, offset = 0) {
  const uSegs = 16;
  const vSegs = 14;
  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const z = -0.010 + v * (len + 0.010 + offset);
    const midPinch = 1.0 - 0.06 * Math.sin(v * Math.PI) + 0.06 * Math.exp(-Math.pow((v - 0.80) / 0.16, 2));
    const tipCap = v > 0.76 ? Math.sqrt(Math.max(0.0001, 1.0 - Math.pow((v - 0.76) / 0.24, 2.0))) : 1.0;
    // เรียวโคนนิ้วด้านในเก็บซ่อนในหน้าเท้า (ไม่บานออกข้างจนแทงทะลุขอบนิ้วก้อย)
    const baseFlare = v < 0.22 ? 0.72 + 0.28 * smoothstep01(v / 0.22) : 1.0;
    const rw = (rW + offset) * midPinch * tipCap * baseFlare;
    const rh = (rH + offset) * midPinch * tipCap * baseFlare;
    // โค้งลงเล็กน้อยช่วงกลางถึงปลายนิ้วให้เนื้ออุ้งนิ้วแตะแนบพื้นอย่างเป็นธรรมชาติ
    const archDrop = 0.0014 * Math.sin(v * Math.PI) * (1.0 - v * 0.6);
    const centerY = (rH + offset) * (0.88 - 0.10 * v) + archDrop;

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const sy = Math.sin(th);
      const px = cx * rw;
      const nailFlat = (sy > 0 && v > 0.54 && v < 0.94) ? 0.86 : 1.0;
      const padFlat = sy < 0 ? 0.84 : 1.0;
      const py = Math.max(-offset, centerY + sy * rh * nailFlat * padFlat);
      pos.push(px, py, z);
      reinf.push(0.88);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);
  return geo;
}

// ประกอบเท้า 3 มิติทั้งโหมดเท้าเปล่า (5 นิ้วเรียงชิดสมจริง + เล็บเท้าสั้นแนบนิ้ว) และโหมดส้นสูง (ส้นเท้าเต็มชิ้นเดียวต่อเนื่อง)
function buildAnatomicalFootAndToes(side, ankleY, footSkinMat, toeNailMat, footStockingMat, normAnkleProfile = null, maskAnkleProfile = null, shoeStockingMat = null) {
  const medialSign = -side; // ฝั่งนิ้วโป้ง
  const footArchPivot = new THREE.Group();
  footArchPivot.name = side < 0 ? 'footArchPivotL' : 'footArchPivotR';

  // 1. กลุ่มเท้าเปล่า (Flat 0° ชิ้นเดียวต่อเนื่องจากหน้าแข้งล่าง + นิ้วเท้า 5 นิ้วเรียงชิดสมส่วน + เล็บเท้าสั้นธรรมชาติ)
  const bareFootGroup = new THREE.Group();
  const footSkinGeo = createAnatomicalFootBodyGeometry(side, 0.0, normAnkleProfile);
  const footSkinMaskGeo = createAnatomicalFootBodyGeometry(side, 0.0, maskAnkleProfile || normAnkleProfile);
  footSkinGeo.morphAttributes.position = [footSkinMaskGeo.attributes.position.clone()];
  footSkinGeo.morphAttributes.normal = [footSkinMaskGeo.attributes.normal.clone()];
  const footSkinMesh = new THREE.Mesh(footSkinGeo, footSkinMat);
  footSkinMesh.morphTargetInfluences = [0];
  footSkinMesh.castShadow = true;
  footSkinMesh.receiveShadow = true;
  footSkinMesh.renderOrder = 1;
  bareFootGroup.add(footSkinMesh);

  // ชั้นถุงน่องไนลอนหุ้มตัวเท้าเปล่า (+0.65 มม. ตรงกับ HOSE_OFFSET ของเรียวขาเป๊ะ) + Morph รับข้อเท้าร่างหน้ากาก
  const footHoseGeo = createAnatomicalFootBodyGeometry(side, 0.00065, normAnkleProfile);
  const footHoseMaskGeo = createAnatomicalFootBodyGeometry(side, 0.00065, maskAnkleProfile || normAnkleProfile);
  footHoseGeo.morphAttributes.position = [footHoseMaskGeo.attributes.position.clone()];
  footHoseGeo.morphAttributes.normal = [footHoseMaskGeo.attributes.normal.clone()];
  const footHoseMesh = new THREE.Mesh(footHoseGeo, footStockingMat);
  footHoseMesh.morphTargetInfluences = [0];
  footHoseMesh.renderOrder = 2;
  bareFootGroup.add(footHoseMesh);

  const toesGroup = new THREE.Group();
  const toeStockingMeshes = [footHoseMesh];
  const toeNailMeshes = [];
  const toeNailGeo = getSharedToenailGeometry();
  const soleY = -FOOT_SOLE_DROP;

  // นิ้วเท้า 5 นิ้วเรียงชิดกันตามกายวิภาคจริง โคนนิ้วฝังลึกในแนวเฉียงของหน้าเท้า ไม่มีนิ้วใดลอยออกนอกขอบเท้า
  const toeSpecs = [
    { name: 'big',    mx:  0.0245, z: 0.110, len: 0.036, rW: 0.0098, rH: 0.0090, yaw:  0.01 },
    { name: 'second', mx:  0.0085, z: 0.111, len: 0.034, rW: 0.0068, rH: 0.0074, yaw:  0.00 },
    { name: 'third',  mx: -0.0042, z: 0.107, len: 0.029, rW: 0.0062, rH: 0.0068, yaw: -0.01 },
    { name: 'fourth', mx: -0.0146, z: 0.102, len: 0.024, rW: 0.0056, rH: 0.0059, yaw: -0.020 },
    { name: 'pinky',  mx: -0.0232, z: 0.095, len: 0.018, rW: 0.0050, rH: 0.0052, yaw: -0.032 }
  ];

  for (const sp of toeSpecs) {
    const toeHolder = new THREE.Group();
    toeHolder.position.set(medialSign * sp.mx, soleY, sp.z);
    toeHolder.rotation.y = medialSign * sp.yaw;

    const toeSkinMesh = new THREE.Mesh(createAnatomicalToeGeometry(sp.len, sp.rW, sp.rH, 0.0), footSkinMat);
    toeSkinMesh.castShadow = true;
    toeSkinMesh.receiveShadow = true;
    toeSkinMesh.renderOrder = 1;
    toeHolder.add(toeSkinMesh);

    const toeHoseMesh = new THREE.Mesh(createAnatomicalToeGeometry(sp.len, sp.rW, sp.rH, 0.00060), footStockingMat);
    toeHoseMesh.renderOrder = 2;
    toeHolder.add(toeHoseMesh);
    toeStockingMeshes.push(toeHoseMesh);

    const nailLen = sp.len * (sp.name === 'big' ? 0.30 : 0.26);
    const nailW = sp.rW * 0.68;
    const nailThick = sp.rH * 0.20;
    const nailMesh = new THREE.Mesh(toeNailGeo, toeNailMat);
    nailMesh.scale.set(nailW, nailThick, nailLen);
    nailMesh.position.set(0, sp.rH * 1.44, sp.len - nailLen - 0.0024);
    nailMesh.rotation.x = 0.05;
    nailMesh.castShadow = true;
    nailMesh.renderOrder = 1;
    toeHolder.add(nailMesh);
    toeNailMeshes.push(nailMesh);

    toesGroup.add(toeHolder);
  }
  bareFootGroup.add(toesGroup);
  footArchPivot.add(bareFootGroup);

  // 2. กลุ่มเท้าโค้งชิ้นเดียวต่อเนื่องสำหรับสวมรองเท้าส้นสูง (Full-Heel In-Shoe Foot — ส้นเท้าเต็มไม่หายไม่ลอยและแนบพื้นรองเท้า 100%)
  const shoeFootGroup = new THREE.Group();
  const shoeFootSkinMesh = new THREE.Mesh(createShoePumpFootGeometry(side, ankleY, 0.0, maskAnkleProfile), footSkinMat);
  shoeFootSkinMesh.castShadow = true;
  shoeFootSkinMesh.receiveShadow = true;
  shoeFootSkinMesh.renderOrder = 1;
  shoeFootGroup.add(shoeFootSkinMesh);

  const shoeFootHoseMesh = new THREE.Mesh(createShoePumpFootGeometry(side, ankleY, 0.00065, maskAnkleProfile), shoeStockingMat || footStockingMat);
  shoeFootHoseMesh.renderOrder = 2;
  shoeFootGroup.add(shoeFootHoseMesh);
  toeStockingMeshes.push(shoeFootHoseMesh);

  // จัดแกนหมุน Z ของเท้าในรองเท้าให้ตรงกับรองเท้าส้นสูงเป๊ะ (รองเท้า ±0.012 เทียบกับเท้า ±REST_LEG_Z) เท้าจึงไม่เบี้ยวทะลุผนังรองเท้า
  shoeFootGroup.rotation.z = side * (REST_LEG_Z - 0.012);
  shoeFootGroup.visible = false;
  footArchPivot.add(shoeFootGroup);

  return { footArchPivot, bareFootGroup, shoeFootGroup, toesGroup, toeStockingMeshes, toeNailMeshes, footSkinMesh, footHoseMesh };
}

// สร้างรองเท้าผ้าใบลำลอง (Casual Sneakers) สัดส่วนสมจริงสะอาดตาสำหรับร่างปกติ (155 ซม.):
// พื้นยางขอบขาวแนบพื้นเวที y = 0, หัวรองเท้าโค้งมนปิดนิ้วเท้ามิดชิด, ขอบนวมหุ้มข้อเท้าพอดี, ลิ้นรองเท้า และเชือกผูกรองเท้าสีขาว
function buildCasualSneaker(side, ankleY, upperMat, midsoleMat, outsoleMat, accentWhiteMat) {
  const sneakerGroup = new THREE.Group();
  const yFloor = -ankleY; // พิกัดพื้นเวที y = 0 ในปริภูมิกระดูก foot
  const soleH = SNEAKER_SOLE_H;

  function evalSolePerimeter(theta) {
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const zCenter = -0.004;
    const zRadius = ct >= 0
      ? 0.136 * (1.0 - 0.06 * st * st)
      : 0.040 * (1.0 + 0.06 * st * st);
    const z = zCenter + ct * zRadius;

    const foreSpread = smoothstep01((z - 0.005) / 0.072) * (1.0 - smoothstep01((z - 0.090) / 0.046));
    const waistPinch = Math.exp(-Math.pow((z + 0.005) / 0.028, 2)) * 0.0032;
    const xRadius = 0.0342 + 0.0076 * foreSpread - waistPinch;
    const medialShift = -side * 0.0030 * smoothstep01((z - 0.02) / 0.10);
    const x = st * xRadius + medialShift;
    return { x, z };
  }

  // 1. พื้นยางชั้นล่างกันลื่น (Outsole) แนบสนิทระนาบพื้นเวที y = 0 พอดี 100%
  const soleShape = new THREE.Shape();
  const soleSamples = 64;
  for (let i = 0; i < soleSamples; i++) {
    const th = (i / soleSamples) * Math.PI * 2;
    const { x, z } = evalSolePerimeter(th);
    if (i === 0) soleShape.moveTo(x, z);
    else soleShape.lineTo(x, z);
  }
  soleShape.closePath();

  const treadH = 0.0036;
  const treadGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: treadH,
    bevelEnabled: false,
    curveSegments: 32
  });
  treadGeo.rotateX(Math.PI / 2);
  const treadMesh = new THREE.Mesh(treadGeo, outsoleMat);
  treadMesh.position.y = yFloor + treadH;
  treadMesh.castShadow = true;
  treadMesh.receiveShadow = true;
  sneakerGroup.add(treadMesh);

  // 2. ขอบยางสีขาวรอบพื้นรองเท้า (Crisp White Midsole / Foxing)
  const midDepth = soleH - treadH;
  const midGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: midDepth,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 2,
    curveSegments: 32
  });
  midGeo.rotateX(Math.PI / 2);
  const midMesh = new THREE.Mesh(midGeo, midsoleMat);
  midMesh.position.y = yFloor + soleH - 0.0006;
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  sneakerGroup.add(midMesh);

  // 3. ตัวรองเท้าผ้าใบหุ้มข้อเท้าและหัวรองเท้าโค้งมนปิดมิดชิด (Seamless Polar Loft)
  const uSegs = 56;
  const vSegs = 20;
  const upPos = [];
  const upUvs = [];
  const upIdx = [];
  const collarPts = [];
  const ySoleTop = yFloor + soleH - 0.0012;

  function evalUpperPoint(th, v) {
    const ct = Math.cos(th);
    const st = Math.sin(th);
    // ปากรองเท้ากระชับรอบข้อเท้า/ส้นเท้า (ส้นถอยหลังสุด z ≈ -0.0315 แทน -0.036)
    const colX = st * 0.0292;
    const colZ = -0.003 + ct * (ct < 0 ? 0.0285 : 0.0332);
    const heelTab = Math.pow(Math.max(0, -ct), 2.0) * 0.0085;
    const sideDip = (st * st) * 0.0050;
    const colY = 0.0035 + heelTab - sideDip;

    const solePt = evalSolePerimeter(th);
    const frontWeight = smoothstep01((ct + 0.15) / 1.15);
    const rEase = THREE.MathUtils.lerp(Math.pow(v, 0.82), Math.pow(v, 0.90), frontWeight);
    const sidePuff = 0.0030 * Math.sin(v * Math.PI);
    const px = THREE.MathUtils.lerp(colX, solePt.x * 0.965, rEase) + st * sidePuff;
    const pz = THREE.MathUtils.lerp(colZ, solePt.z * 0.975, rEase) + ct * sidePuff * 0.8;

    const linearY = THREE.MathUtils.lerp(colY, ySoleTop, v);
    const instepDip = -0.009 * Math.sin(clamp(v / 0.68, 0, 1) * Math.PI) * frontWeight;
    const toeBoxDome = 0.020 * Math.pow(Math.sin(v * Math.PI), 0.62) * Math.pow(Math.max(0, ct), 1.35);
    const py = Math.max(ySoleTop, linearY + instepDip + toeBoxDome);
    return { px, py, pz, colX, colY, colZ };
  }

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const th = u * Math.PI * 2;
      const pt = evalUpperPoint(th, v);
      if (iv === 0 && iu < uSegs) {
        collarPts.push(new THREE.Vector3(pt.colX, pt.colY, pt.colZ));
      }
      upPos.push(pt.px, pt.py, pt.pz);
      upUvs.push(u, v);
    }
  }

  const stStride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stStride + iu;
      const b = a + 1;
      const c = a + stStride;
      const d = c + 1;
      upIdx.push(a, c, b, b, c, d);
    }
  }

  const upperGeo = new THREE.BufferGeometry();
  upperGeo.setAttribute('position', new THREE.Float32BufferAttribute(upPos, 3));
  upperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(upUvs, 2));
  upperGeo.setIndex(upIdx);
  weldPeriodicGridNormals(upperGeo, uSegs, vSegs);
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  sneakerGroup.add(upperMesh);

  // 4. หัวรองเท้ายางสีขาวโค้งมนสะอาดตา (Classic White Rounded Toe Cap)
  const capUSegs = 28, capVSegs = 10;
  const capPos = [], capIdx = [];
  for (let iv = 0; iv <= capVSegs; iv++) {
    const tv = iv / capVSegs;
    const v = THREE.MathUtils.lerp(0.68, 1.0, tv);
    const edgeFade = smoothstep01(tv / 0.18);
    const lift = 0.0009 * edgeFade;
    for (let iu = 0; iu <= capUSegs; iu++) {
      const tu = iu / capUSegs;
      const th = (tu - 0.5) * 1.42;
      const ct = Math.cos(th), st = Math.sin(th);
      const pt = evalUpperPoint(th, v);
      capPos.push(pt.px + st * lift, pt.py + lift * 0.8, pt.pz + ct * lift);
    }
  }
  const capSt = capUSegs + 1;
  for (let iv = 0; iv < capVSegs; iv++) {
    for (let iu = 0; iu < capUSegs; iu++) {
      const a = iv * capSt + iu, b = a + 1, c = a + capSt, d = c + 1;
      capIdx.push(a, c, b, b, c, d);
    }
  }
  const toeCapGeo = new THREE.BufferGeometry();
  toeCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
  toeCapGeo.setIndex(capIdx);
  toeCapGeo.computeVertexNormals();
  const toeCapMesh = new THREE.Mesh(toeCapGeo, accentWhiteMat);
  toeCapMesh.castShadow = true;
  toeCapMesh.receiveShadow = true;
  sneakerGroup.add(toeCapMesh);

  // 5. นวมขอบข้อเท้านุ่มเรียบร้อย (Padded Ankle Collar) รับกับข้อเท้าพอดี
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const collarGeo = new THREE.TubeGeometry(collarCurve, 44, 0.0036, 10, true);
  const collarMesh = new THREE.Mesh(collarGeo, accentWhiteMat);
  collarMesh.castShadow = true;
  sneakerGroup.add(collarMesh);

  // 6. ลิ้นรองเท้าผ้าใบด้านหน้า (Padded Sneaker Tongue)
  const tongueUSegs = 14, tongueVSegs = 10;
  const tgPos = [], tgIdx = [];
  for (let iv = 0; iv <= tongueVSegs; iv++) {
    const v = iv / tongueVSegs;
    const y = THREE.MathUtils.lerp(yFloor + soleH + 0.022, 0.016, v);
    const zBase = THREE.MathUtils.lerp(0.052, 0.026, Math.pow(v, 0.85));
    const topRound = v > 0.72 ? Math.sqrt(Math.max(0.08, 1.0 - Math.pow((v - 0.72) / 0.28, 2))) : 1.0;
    const halfW = 0.0175 * (0.45 + 0.55 * topRound);
    for (let iu = 0; iu <= tongueUSegs; iu++) {
      const s = (iu / tongueUSegs) * 2.0 - 1.0;
      const x = s * halfW;
      const z = zBase + 0.0052 * (1.0 - s * s);
      tgPos.push(x, y, z);
    }
  }
  const tgSt = tongueUSegs + 1;
  for (let iv = 0; iv < tongueVSegs; iv++) {
    for (let iu = 0; iu < tongueUSegs; iu++) {
      const a = iv * tgSt + iu, b = a + 1, c = a + tgSt, d = c + 1;
      tgIdx.push(a, b, c, b, d, c);
      tgIdx.push(a, c, b, b, c, d);
    }
  }
  const tongueGeo = new THREE.BufferGeometry();
  tongueGeo.setAttribute('position', new THREE.Float32BufferAttribute(tgPos, 3));
  tongueGeo.setIndex(tgIdx);
  tongueGeo.computeVertexNormals();
  const tongueMesh = new THREE.Mesh(tongueGeo, upperMat);
  tongueMesh.castShadow = true;
  sneakerGroup.add(tongueMesh);

  // 7. เชือกผูกรองเท้าสีขาว 4 เส้นเกาะแนบตามแนวลาดหน้าเท้าจริง
  for (const lv of [0.16, 0.30, 0.44, 0.58]) {
    const topMid = evalUpperPoint(0.0, lv);
    const w = THREE.MathUtils.lerp(0.0168, 0.0142, (lv - 0.16) / 0.42);
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w, topMid.py - 0.0015, topMid.pz - 0.0015),
      new THREE.Vector3(0.0, topMid.py + 0.0032, topMid.pz + 0.0020),
      new THREE.Vector3(w, topMid.py - 0.0015, topMid.pz - 0.0015)
    ]);
    const laceMesh = new THREE.Mesh(new THREE.TubeGeometry(lCurve, 12, 0.0020, 8, false), accentWhiteMat);
    laceMesh.castShadow = true;
    sneakerGroup.add(laceMesh);
  }

  return sneakerGroup;
}

// สร้างรองเท้าส้นสูงหัวโค้งมนสีทองเงาวาว (Smooth Rounded-Toe Gold High-Heel Pumps) สำหรับร่างหน้ากาก (165 ซม.):
// ทรงคัทชูหัวโค้งมนเรียบร้อยสมส่วน (Smooth Rounded-Toe) โอบปิดปลายเท้ามิดชิดไม่ทะลุรองเท้า พร้อมส้นเข็มเพรียวสูงแตะพื้น y = 0 เป๊ะ
function buildGoldHighHeelPump(side, ankleY, goldUpperMat, goldSoleMat, goldLiningMat) {
  const pumpGroup = new THREE.Group();
  const yFloor = -ankleY; // พิกัดพื้นเวที y = 0 ในปริภูมิกระดูก foot (ankleY ≈ 0.1145 ม.)
  const heelHeight = 0.082; // ส้นเข็มเพรียวสูง 8.2 ซม.
  const soleThick = 0.0048;

  // ขอบรูปทรงรองเท้าส้นสูงหัวโค้งมนสวยหรู (Solid Closed Classic Pump — ปิดหัว ปิดข้าง ปิดส้นเท้าเป็นเนื้อเดียวกัน 100%)
  function evalPumpPerimeter(theta) {
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const zCenter = 0.012;
    const z = ct >= 0
      ? zCenter + 0.092 * ct * (1.0 + 0.16 * st * st)
      : zCenter + 0.050 * ct * (1.0 + 0.05 * st * st);

    const foreBall = smoothstep01((z - 0.008) / 0.046) * (1.0 - smoothstep01((z - 0.068) / 0.036));
    const archPinch = Math.exp(-Math.pow((z - 0.008) / 0.025, 2)) * 0.0032;
    // ทรงหัวโค้งมนเรียบแบนรับปลายเท้าอย่างละมุน (ไม่บีบปลายเป็นกรวยแหลม)
    const roundedToeTaper = ct > 0 ? (1.0 - 0.06 * Math.pow(ct, 2.4)) : 1.0;
    const heelTaper = ct < 0 ? (1.0 - 0.10 * Math.pow(-ct, 1.8)) : 1.0;
    const xRadius = (0.0302 + 0.0062 * foreBall - archPinch) * roundedToeTaper * heelTaper;
    const medialShift = -side * 0.0016 * smoothstep01((z - 0.016) / 0.064) * (1.0 - smoothstep01((z - 0.084) / 0.020));
    const x = st * xRadius + medialShift;
    return { x, z };
  }

  // เส้นโค้งอุ้งเท้ารูปตัว S จากฐานส้นเข็ม (yFloor + 8.2 ซม.) โค้งลงแนบพื้นเวที y = yFloor ตลอดช่วงจมูกเท้าถึงหัวรองเท้า
  function evalSoleBottomY(z) {
    const archT = smoothstep01((z - (-0.016)) / (0.054 - (-0.016)));
    const toeSpring = z > 0.094 ? 0.0010 * Math.pow(clamp((z - 0.094) / 0.018, 0, 1), 2.0) : 0.0;
    return THREE.MathUtils.lerp(yFloor + heelHeight, yFloor, archT) + toeSpring;
  }

  // 1. พื้นรองเท้าโค้งรับอุ้งเท้า 3 มิติ + แผ่นพื้นซับในสีทองแชมเปญด้านบน (Luxury Gold Insole & Outsole)
  const sUSegs = 68;
  const solePos = [], outsoleIdx = [], insoleIdx = [];
  const soleProfile = [
    { rScale: 0.0, yOff: 0.0 },
    { rScale: 0.55, yOff: 0.0 },
    { rScale: 0.96, yOff: 0.0 },
    { rScale: 1.00, yOff: soleThick * 0.32 },
    { rScale: 1.00, yOff: soleThick * 0.88 },
    { rScale: 0.94, yOff: soleThick },
    { rScale: 0.0, yOff: soleThick }
  ];
  const sRows = soleProfile.length - 1;
  for (let iv = 0; iv <= sRows; iv++) {
    const { rScale, yOff } = soleProfile[iv];
    for (let iu = 0; iu <= sUSegs; iu++) {
      const th = (iu / sUSegs) * Math.PI * 2;
      const p = evalPumpPerimeter(th);
      const zMid = 0.020;
      const px = p.x * rScale;
      const pz = THREE.MathUtils.lerp(zMid, p.z, rScale);
      const py = evalSoleBottomY(pz) + yOff;
      solePos.push(px, py, pz);
    }
  }
  const sStride = sUSegs + 1;
  for (let iv = 0; iv < sRows; iv++) {
    const targetIdx = iv >= 4 ? insoleIdx : outsoleIdx;
    for (let iu = 0; iu < sUSegs; iu++) {
      const a = iv * sStride + iu, b = a + 1, c = a + sStride, d = c + 1;
      targetIdx.push(a, b, c, b, d, c);
    }
  }
  const soleGeo = new THREE.BufferGeometry();
  soleGeo.setAttribute('position', new THREE.Float32BufferAttribute(solePos, 3));
  soleGeo.setIndex([...outsoleIdx, ...insoleIdx]);
  soleGeo.addGroup(0, outsoleIdx.length, 0);
  soleGeo.addGroup(outsoleIdx.length, insoleIdx.length, 1);
  weldPeriodicGridNormals(soleGeo, sUSegs, sRows);
  const soleMesh = new THREE.Mesh(soleGeo, [goldSoleMat, goldLiningMat]);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  pumpGroup.add(soleMesh);

  // 2. ส้นเข็มเพรียวเรียวเล็กสีทองเงา (Slender High Stiletto Pin Heel) แตะระนาบพื้นเวที y = yFloor เป๊ะ
  const hUSegs = 28, hVSegs = 16;
  const heelTopY = yFloor + heelHeight + 0.0045;
  const heelTipTopY = yFloor + 0.0036;
  const heelPos = [], heelIdx = [];
  for (let iv = 0; iv <= hVSegs; iv++) {
    const v = iv / hVSegs;
    const py = THREE.MathUtils.lerp(heelTopY, heelTipTopY, v);
    const flare = Math.pow(1.0 - v, 2.85);
    const rx = 0.0036 + 0.0156 * flare;
    const rzFront = 0.0038 + 0.0126 * flare;
    const rzBack = 0.0038 + 0.0118 * flare;
    const zCenter = THREE.MathUtils.lerp(-0.0235, -0.0300, Math.pow(v, 0.72));
    for (let iu = 0; iu <= hUSegs; iu++) {
      const th = (iu / hUSegs) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      const flatFront = ct > 0 ? (1.0 - 0.22 * ct * flare) : 1.0;
      const px = st * rx;
      const pz = zCenter + ct * (ct >= 0 ? rzFront : rzBack) * flatFront;
      heelPos.push(px, py, pz);
    }
  }
  const hStride = hUSegs + 1;
  for (let iv = 0; iv < hVSegs; iv++) {
    for (let iu = 0; iu < hUSegs; iu++) {
      const a = iv * hStride + iu, b = a + 1, c = a + hStride, d = c + 1;
      heelIdx.push(a, c, b, b, c, d);
    }
  }
  const heelGeo = new THREE.BufferGeometry();
  heelGeo.setAttribute('position', new THREE.Float32BufferAttribute(heelPos, 3));
  heelGeo.setIndex(heelIdx);
  weldPeriodicGridNormals(heelGeo, hUSegs, hVSegs);
  const heelMesh = new THREE.Mesh(heelGeo, goldUpperMat);
  heelMesh.castShadow = true;
  heelMesh.receiveShadow = true;
  pumpGroup.add(heelMesh);

  // แป้นปลายส้นเข็มกันลื่น (Stiletto Heel Tip) แตะระนาบพื้นเวที y = yFloor พอดีเป๊ะ
  const tipGeo = new THREE.CylinderGeometry(0.0037, 0.0039, 0.0036, 24);
  const tipMesh = new THREE.Mesh(tipGeo, goldSoleMat);
  tipMesh.position.set(0, yFloor + 0.0018, -0.0300);
  tipMesh.castShadow = true;
  tipMesh.receiveShadow = true;
  pumpGroup.add(tipMesh);

  // 3. ตัวรองเท้าคัทชูชิ้นเดียวปิดหัว-ข้าง-ส้นเท้าสมบูรณ์ (Solid Full-Wrap Closed-Toe & Closed-Back Pump Upper — ไม่มีรอยแหว่งหรือโหว่ข้าง 100%)
  const uSegs = 68;
  const vOuterSegs = 22;
  const liningRings = 2;
  const totalV = liningRings + vOuterSegs;
  const upPos = [];
  const upUvs = [];
  const upIdx = [];
  const collarPts = [];

  function evalCollarRim(th) {
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const frontT = smoothstep01((ct + 0.10) / 1.10);
    const backT = smoothstep01((-ct - 0.05) / 0.95);

    // ส้นรองเท้ากระชับโอบส้นเท้า/เอ็นร้อยหวาย (ถอยหลังสุด z ≈ -0.0305) ไม่ปล่อยที่ว่างหลังส้น
    const colZ = 0.011 + (ct < 0 ? 0.0415 : 0.051) * ct;
    const widthProfile = 0.0288 - 0.0010 * backT - 0.0030 * Math.pow(Math.max(0, ct), 2.0);
    const medialShift = -side * 0.0016 * frontT;
    const colX = st * widthProfile + medialShift;

    // คำนวณความสูงขอบปากรองเท้าอ้างอิงเหนือระนาบพื้นซับในจริงเสมอ (ปิดส้น 4.6 ซม., ผนังข้างปิดทึบ 2.1 ซม., ปากคัทชูหน้า 2.5 ซม.)
    const yRimSole = evalSoleBottomY(colZ) + soleThick;
    // ทรงขอบคัทชูเรียวหรูรับข้อเท้าและอุ้งเท้าแบบภาพอ้างอิง (ส้นสูงกำลังดี 4.1 ซม., ขอบข้างเว้าโค้งละมุน 1.75 ซม., ปากหน้า 2.35 ซม.)
    const rimH = ct < 0
      ? THREE.MathUtils.lerp(0.0175, 0.0410, Math.pow(-ct, 1.18))
      : THREE.MathUtils.lerp(0.0175, 0.0235, Math.pow(ct, 1.28));
    const colY = yRimSole + rimH;
    return { colX, colY, colZ, yRimSole };
  }

  for (let ir = 0; ir <= totalV; ir++) {
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const rim = evalCollarRim(th);

      if (ir === liningRings && iu < uSegs) {
        collarPts.push(new THREE.Vector3(rim.colX, rim.colY, rim.colZ));
      }

      if (ir < liningRings) {
        const lt = (liningRings - ir) / liningRings;
        const shrinkX = 1.0 - 0.02 * lt;
        const insetZ = ct > 0 ? -0.0026 * lt * ct : 0.0024 * lt * (-ct);
        const liningY = Math.max(rim.yRimSole + 0.004, rim.colY - 0.0036 * lt);
        upPos.push(rim.colX * shrinkX, liningY, rim.colZ + insetZ);
        upUvs.push(u, 0.0);
      } else {
        const v = (ir - liningRings) / vOuterSegs;
        const solePt = evalPumpPerimeter(th);
        const ySoleTop = evalSoleBottomY(solePt.z) + soleThick - 0.0008;
        const frontWeight = smoothstep01((ct + 0.10) / 1.10);

        const rEase = THREE.MathUtils.lerp(Math.pow(v, 0.78), Math.pow(v, 0.86), frontWeight);
        const sideSculpt = 0.0018 * Math.sin(v * Math.PI) * (1.0 - 0.15 * Math.pow(Math.max(0, ct), 2.0));
        const px = THREE.MathUtils.lerp(rim.colX, solePt.x * 0.99, rEase) + st * sideSculpt;
        const pz = THREE.MathUtils.lerp(rim.colZ, solePt.z * 0.99, rEase) + Math.max(0, ct) * 0.0012 * Math.sin(v * Math.PI);

        const linearY = THREE.MathUtils.lerp(rim.colY, ySoleTop, v);
        // หัวรองเท้าแบนโค้งมนรับปลายเท้า + ส้นรองเท้าโอบกลมกระชับเต็มชิ้นเดียว
        const toeBoxArch = 0.0036 * Math.pow(Math.sin(v * Math.PI), 0.78) * Math.pow(Math.max(0, ct), 1.15) * (1.0 - 0.30 * v);
        const heelCupCurve = 0.0028 * Math.sin(v * Math.PI) * Math.pow(Math.max(0, -ct), 1.35);
        const py = Math.max(ySoleTop, linearY + toeBoxArch + heelCupCurve);

        upPos.push(px, py, pz);
        upUvs.push(u, v);
      }
    }
  }

  const upStride = uSegs + 1;
  const liningIdx = [];
  for (let ir = 0; ir < totalV; ir++) {
    const targetArr = ir < liningRings ? liningIdx : upIdx;
    for (let iu = 0; iu < uSegs; iu++) {
      const a = ir * upStride + iu;
      const b = a + 1;
      const c = a + upStride;
      const d = c + 1;
      targetArr.push(a, c, b, b, c, d);
    }
  }

  const pumpUpperGeo = new THREE.BufferGeometry();
  pumpUpperGeo.setAttribute('position', new THREE.Float32BufferAttribute(upPos, 3));
  pumpUpperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(upUvs, 2));
  pumpUpperGeo.setIndex([...liningIdx, ...upIdx]);
  pumpUpperGeo.addGroup(0, liningIdx.length, 0);
  pumpUpperGeo.addGroup(liningIdx.length, upIdx.length, 1);
  weldPeriodicGridNormals(pumpUpperGeo, uSegs, totalV);

  const pumpUpperMesh = new THREE.Mesh(pumpUpperGeo, [goldLiningMat, goldUpperMat]);
  pumpUpperMesh.castShadow = true;
  pumpUpperMesh.receiveShadow = true;
  pumpGroup.add(pumpUpperMesh);

  // 4. ขอบกุ๊นปากคัทชูสีทองเรียวประณีต (Sleek Gold Topline Piping)
  const rimCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const rimGeo = new THREE.TubeGeometry(rimCurve, 60, 0.0012, 8, true);
  const rimMesh = new THREE.Mesh(rimGeo, goldUpperMat);
  rimMesh.castShadow = true;
  pumpGroup.add(rimMesh);

  return pumpGroup;
}

// เส้นอายไลเนอร์ร่างหน้ากากที่ผูกติดบนขอบเปลือกตาบนด้านนอกเท่านั้น (Strictly on Outer Upper-Lid Margin)
// ไม่ล้ำลงบนพื้นที่ตาขาว (Sclera) เด็ดขาด และลอยพ้นผิวเปลือกตา +0.75 มม. พร้อม polygonOffset ป้องกัน Z-fighting 100%
function createWingedEyelinerOnLid(side, rLid, linerMat) {
  const group = new THREE.Group();
  const rLine = rLid + 0.00075;

  function lidRimPoint(azim, thetaFrac, extraR = 0) {
    const th = thetaFrac * Math.PI;
    const rr = rLine + extraR;
    const sinTh = Math.sin(th);
    return new THREE.Vector3(
      Math.sin(azim) * sinTh * rr,
      Math.cos(th) * rr,
      Math.cos(azim) * sinTh * rr
    );
  }

  // เส้นโค้งไต่ตามแนวขอบเปลือกตาบนด้านนอก (theta <= 0.458π อยู่เหนือขอบล่างเปลือกตา 0.492π เสมอ จึงไม่มีทางทับตาขาว!)
  const upperCurve = new THREE.CatmullRomCurve3([
    lidRimPoint(-side * 1.02, 0.462, 0.0001),
    lidRimPoint(-side * 0.52, 0.452, 0.0002),
    lidRimPoint(0.0, 0.448, 0.0002),
    lidRimPoint(side * 0.58, 0.450, 0.0003),
    lidRimPoint(side * 1.08, 0.454, 0.0005),
    new THREE.Vector3(side * 0.0238, 0.0068, -0.0062)
  ]);

  const segs = 32;
  const upperGeo = new THREE.TubeGeometry(upperCurve, segs, 0.00092, 8, false);
  const uPos = upperGeo.attributes.position;
  const ptOnCurve = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const ringStride = 9;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    upperCurve.getPointAt(t, ptOnCurve);
    let thick;
    if (t < 0.22) thick = 0.28 + 0.72 * (t / 0.22);
    else if (t < 0.78) thick = 1.0 + 0.28 * ((t - 0.22) / 0.56);
    else thick = Math.max(0.06, 1.28 * (1 - (t - 0.78) / 0.22));
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      vTmp.fromBufferAttribute(uPos, idx).sub(ptOnCurve).multiplyScalar(thick).add(ptOnCurve);
      uPos.setXYZ(idx, vTmp.x, vTmp.y, vTmp.z);
    }
  }
  upperGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upperGeo, linerMat);
  group.add(upperMesh);

  group.visible = false;
  return group;
}

// สร้าง Texture ม่านตาความละเอียดสูง (512x256): มีเส้นใยม่านตารัศมีหลายชั้น วง Collarette รอบรูม่านตา และวงขอบม่านตาเข้ม (Limbal Ring)
let _cachedIrisTex = null;
function getDetailedIrisTexture() {
  if (_cachedIrisTex) return _cachedIrisTex;
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // แถวบน (y=0 -> v=1) คือกลางรูม่านตาสีดำ, y~0.44H คือวงแสง Collarette สว่างมีมิติ, แถวล่าง (y=H -> v=0) คือขอบม่านตาเข้ม (Limbal Ring)
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.00, '#09090b');
  bg.addColorStop(0.32, '#222226');
  bg.addColorStop(0.42, '#a8a8b0');
  bg.addColorStop(0.50, '#ffffff');
  bg.addColorStop(0.68, '#ececef');
  bg.addColorStop(0.83, '#b8b8be');
  bg.addColorStop(0.91, '#3d3d44');
  bg.addColorStop(1.00, '#0d0d12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  let s = 31337;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // ร่องลึก Crypts และเส้นใยม่านตา Stroma Fibers ซ้อนหลายชั้นให้ดวงตาดูมีชีวิตชีวาไม่แบนทื่อ
  for (let i = 0; i < 380; i++) {
    const x = (i / 380) * W + (rnd() - 0.5) * 2.0;
    const bright = rnd() > 0.42;
    const yStart = H * (0.33 + rnd() * 0.10);
    const yEnd = H * (0.86 + rnd() * 0.08);
    const sway = (rnd() - 0.5) * 6.5;
    const lw = 0.7 + rnd() * 1.65;
    const col = bright
      ? `rgba(255, 255, 255, ${(0.28 + rnd() * 0.42).toFixed(3)})`
      : `rgba(16, 16, 20, ${(0.28 + rnd() * 0.38).toFixed(3)})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.quadraticCurveTo(x + ox + sway, (yStart + yEnd) * 0.52, x + ox + (rnd() - 0.5) * 3.5, yEnd);
      ctx.stroke();
    }
  }

  // วงแหวนหยัก Collarette รอบรูม่านตาเพิ่มประกายความลึกเหมือนอัญมณี
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let ix = 0; ix <= W; ix += 4) {
    const u = (ix / W) * Math.PI * 2;
    const jag = Math.sin(u * 26.0) * 3.5 + Math.cos(u * 13.0) * 2.2;
    const py = H * 0.48 + jag;
    if (ix === 0) ctx.moveTo(ix, py);
    else ctx.lineTo(ix, py);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedIrisTex = tex;
  return tex;
}

// สร้างเลนส์แว่นสายตาสั้นที่มีความหนาชัดเจน (Thick Concave Myopia Lens) + ขอบแก้วเจียระไนสะท้อนแสงมองเห็นชัดจากมุมเฉียงและด้านข้าง
function createThickMyopiaLensGroup(glassLensMat, glassEdgeMat) {
  const g = new THREE.Group();
  const R = 0.0242;

  // หน้าตัดเลนส์เว้าสายตาสั้น: กลางเลนส์บาง ขอบเลนส์หนายื่นพ้นกรอบแว่นด้านหลังสมส่วนกับใบหน้าเรียว
  const lathePts = [
    new THREE.Vector2(0.0, 0.0022),
    new THREE.Vector2(0.012, 0.0021),
    new THREE.Vector2(0.0224, 0.0018),
    new THREE.Vector2(R, 0.0011),
    new THREE.Vector2(R, -0.0052),
    new THREE.Vector2(0.0228, -0.0058),
    new THREE.Vector2(0.0176, -0.0038),
    new THREE.Vector2(0.0104, -0.0018),
    new THREE.Vector2(0.0, -0.0008)
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePts, 36);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, glassLensMat);
  g.add(bodyMesh);

  // ขอบสันเลนส์แก้วหนาและวงแหวนหักเหแสงด้านในขอบเลนส์สายตาสั้น
  const rimBandGeo = new THREE.CylinderGeometry(R * 0.992, R * 0.992, 0.0066, 36, 1, true);
  rimBandGeo.rotateX(Math.PI / 2);
  const rimBand = new THREE.Mesh(rimBandGeo, glassEdgeMat);
  rimBand.position.z = -0.0021;
  g.add(rimBand);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.91, 0.00055, 8, 36), glassEdgeMat);
  ring1.position.z = -0.0036;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.81, 0.00038, 8, 36), glassEdgeMat);
  ring2.position.z = -0.0021;
  g.add(ring1, ring2);

  return g;
}

// สร้าง Texture ผมสีเข้มรวบตึงพร้อมเส้นผมหงอกสีเทา-ขาวแซมเล็กน้อยอย่างเป็นธรรมชาติ (สำหรับร่างปกติ)
function createSlickedDarkGrayStreakHairTexture() {
  const W = 512, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#1d181b';
  ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 7719;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // เส้นผมสีเข้มหวีรวบตึงเป็นระเบียบ
  for (let i = 0; i < 480; i++) {
    const x = rnd() * W;
    const w = 0.9 + rnd() * 1.8;
    const sw = (rnd() - 0.5) * 6.0;
    const shade = rnd() > 0.48
      ? `rgba(46, 39, 43, ${0.30 + rnd() * 0.30})`
      : `rgba(14, 11, 13, ${0.35 + rnd() * 0.35})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = shade;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox + (rnd() - 0.5) * 3.0, H);
      ctx.stroke();

      bCtx.strokeStyle = rnd() > 0.5 ? 'rgba(205,205,205,0.36)' : 'rgba(50,50,50,0.36)';
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
      bCtx.stroke();
    }
  }

  // เส้นผมหงอกสีเทาเงินและขาวนวลแซมบางๆ อย่างเป็นธรรมชาติ (ไม่เป็นปื้น)
  for (let i = 0; i < 36; i++) {
    const x = rnd() * W;
    const yStart = rnd() * H * 0.22;
    const yEnd = H * (0.68 + rnd() * 0.32);
    const sw = (rnd() - 0.5) * 7.5;
    const isSilverWhite = rnd() > 0.42;
    const alpha = isSilverWhite ? (0.52 + rnd() * 0.30) : (0.40 + rnd() * 0.26);
    const stroke = isSilverWhite
      ? `rgba(218, 223, 230, ${alpha})`
      : `rgba(156, 162, 172, ${alpha})`;
    const lw = 1.0 + rnd() * 0.95;

    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.quadraticCurveTo(x + ox + sw, (yStart + yEnd) * 0.5, x + ox + sw * 0.35, yEnd);
      ctx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { colorMap, bumpMap };
}

// สร้าง Texture เส้นผมสีน้ำตาลเข้มเงางามมีมิติเส้นผมเรียงตัวสวย (สำหรับร่างหน้ากาก)
function createRichDarkBrownHairTexture() {
  const W = 512, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#3b2114');
  grad.addColorStop(0.48, '#4c2c1b');
  grad.addColorStop(1.0, '#311a0f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 5521;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 520; i++) {
    const x = rnd() * W;
    const w = 1.0 + rnd() * 2.0;
    const sw = (rnd() - 0.5) * 5.0;
    const hi = rnd() > 0.52;
    const col = hi
      ? `rgba(108, 66, 42, ${0.24 + rnd() * 0.28})`
      : `rgba(34, 17, 9, ${0.30 + rnd() * 0.34})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
      ctx.stroke();

      bCtx.strokeStyle = hi ? 'rgba(212,212,212,0.35)' : 'rgba(46,46,46,0.35)';
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
      bCtx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return { colorMap, bumpMap };
}

// สร้างโดมผมคลุมศีรษะแบบปิดจุดยอดสนิท 100% (Shared Closed Top Pole, theta = 0) พร้อมความหนาขอบผมแบบ Watertight
// ป้องกันจุดสีเขียวกลางกระหม่อม (Crown Clipping) และปิดคลุมท้ายทอยสนิท 360 องศา
function createClosedPoleHairCapGeometry(opts) {
  const {
    minNyFn,
    crownRadius = 0.1385,
    frontPuff = 0.004,
    backPuff = 0.005,
    earCoverWeight = 0.0
  } = opts;

  const azSegs = 72;
  const domeSegs = 32;
  const totalRings = domeSegs + 2; // +2 วงพับขอบโค้งมนเข้าหาหนังศีรษะ/ลำคอแบบมีมิติ

  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  // จุดยอดบนสุดของเส้นผม (Top Pole เดี่ยวที่ nx=0, ny=1, nz=0 — ปิดรูกลางกระหม่อมสนิท 100%!)
  sculptHeadSurfacePoint(0, 1, 0, crownRadius, pTmp, false);
  positions.push(pTmp.x, pTmp.y, pTmp.z);
  uvs.push(0.5, 1.0);
  const apexIdx = 0;

  for (let ir = 1; ir <= totalRings; ir++) {
    let domeT, rimReturnT = 0.0;
    if (ir <= domeSegs) {
      domeT = ir / domeSegs; // 0 -> 1 จากยอดกระหม่อมลงสู่ขอบไรผม
    } else {
      domeT = 1.0;
      rimReturnT = (ir - domeSegs) / 2.0; // 0.5, 1.0 พับขอบโค้งเข้าด้านในให้หน้าม้าและท้ายทอยมีความหนาจริง
    }

    for (let ia = 0; ia <= azSegs; ia++) {
      const u = ia / azSegs;
      const az = (u - 0.5) * Math.PI * 2; // -π .. +π (0 = หน้าผาก +Z, ±π = ท้ายทอย -Z)
      const minNy = minNyFn(az);

      // ไล่ค่า ny จากยอดบนสุด (1.0) ลงสู่ขอบไรผม (minNy) อย่างนุ่มนวล
      const baseNy = THREE.MathUtils.lerp(1.0, minNy, Math.pow(domeT, 0.92));
      const ny = clamp(baseNy - 0.008 * Math.sin(rimReturnT * Math.PI * 0.5), -0.985, 0.9999);
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      // คำนวณความพองและระยะห่างเหนือศีรษะ (ปลอดภัยไม่ทะลุหัวสีเขียวทุกมุมมองรวมถึง Top-down)
      const frontW = Math.max(0.0, Math.cos(az));
      const backW = Math.max(0.0, -Math.cos(az));
      const domeBell = Math.sin(clamp(domeT * 0.88 + 0.08, 0.0, 1.0) * Math.PI);
      let rOuter = crownRadius + (frontPuff * frontW + backPuff * backW) * domeBell;

      // เมื่อเป็นทรงปิดหู (ร่างหน้ากาก) ให้โอบแนบใบหูและปิดท้ายทอยเข้าหาลำคออย่างกระชับไม่พองลอย
      if (earCoverWeight > 0.001) {
        const earW = Math.exp(-Math.pow((Math.abs(az) - 1.56) / 0.34, 2))
          * Math.exp(-Math.pow((ny + 0.05) / 0.34, 2));
        rOuter += 0.007 * earW * earCoverWeight;
      }

      const rInner = ny < -0.78 ? 0.116 : 0.1275;
      const rFinal = rimReturnT <= 0.001
        ? rOuter
        : THREE.MathUtils.lerp(rOuter, rInner, smoothstep01(rimReturnT));

      sculptHeadSurfacePoint(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u * 2.0, 1.0 - domeT * 0.92 - rimReturnT * 0.08);
    }
  }

  const stride = azSegs + 1;
  // วงบนสุดเชื่อมกับจุดยอดเดี่ยว (apexIdx) หัน Normal พุ่งขึ้นด้านนอกสวยงามไร้รูเปิด
  for (let ia = 0; ia < azSegs; ia++) {
    const cur1 = 1 + ia;
    const next1 = 1 + ia + 1;
    indices.push(apexIdx, cur1, next1);
  }
  // วงถัดไปไล่ลงจนถึงขอบพับด้านใน (+Outward Winding รอบทิศทาง)
  for (let ir = 1; ir < totalRings; ir++) {
    const row0 = 1 + (ir - 1) * stride;
    const row1 = row0 + stride;
    for (let ia = 0; ia < azSegs; ia++) {
      const a = row0 + ia;
      const b = a + 1;
      const c = row1 + ia;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 1A. พื้นผมร่างปกติ + หน้าม้าตรงหนาเรียบร้อยเหนือกรอบแว่นตา (แนบสนิทรับศีรษะใหม่ไร้ช่องว่างและไม่ทะลุหน้าผาก)
function createNormalPonytailCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1390,
    frontPuff: 0.0054,
    backPuff: 0.0048,
    earCoverWeight: 0.0,
    minNyFn(az) {
      const a = Math.abs(az);
      // หน้าม้าตรงหนาเรียบร้อย ปิดหน้าผากเหนือกรอบแว่นตาสีแดงอย่างพอดี (y ≈ +0.050)
      if (a <= 0.64) {
        const t = a / 0.64;
        return 0.376 - 0.024 * t * t;
      }
      // จอนข้างขมับโค้งลงเล็กน้อยหน้าใบหู
      if (a <= 1.15) {
        const t = (a - 0.64) / 0.51;
        return THREE.MathUtils.lerp(0.352, 0.095, smoothstep01(t));
      }
      // โค้งเว้าพ้นขอบบนใบหู 3 มิติใหม่อย่างสะอาดตา
      if (a <= 1.66) {
        const earArch = Math.sin(((a - 1.15) / 0.51) * Math.PI);
        return 0.095 + 0.105 * earArch;
      }
      // หลังใบหูทิ้งตัวลงคลุมท้ายทอยเต็มพื้นที่ถึงโคนคอ (ny = -0.92) ไม่มีช่องว่าง
      if (a <= 1.92) {
        const t = (a - 1.66) / 0.26;
        return THREE.MathUtils.lerp(0.095, -0.92, smoothstep01(t));
      }
      return -0.92;
    }
  });
}

// 1B. ช่อผมหางม้าสูงทึบสนิท 3 มิติ (Watertight Capped High Ponytail Cascade — แก้ทิศ Normal ชี้ออกด้านนอกและปิดหัว-ท้ายทึบ 100%)
function createHighPonytailGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.082, -0.074),
    new THREE.Vector3(0.0, 0.102, -0.098),
    new THREE.Vector3(0.0, 0.138, -0.136),
    new THREE.Vector3(0.0, 0.134, -0.178),
    new THREE.Vector3(0.0, 0.058, -0.200),
    new THREE.Vector3(0.0, -0.044, -0.192),
    new THREE.Vector3(0.0, -0.136, -0.178),
    new THREE.Vector3(0.0, -0.196, -0.190),
    new THREE.Vector3(0.0, -0.224, -0.222)
  ]);

  const rings = 36;
  const segs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];

  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const sideRef = new THREE.Vector3(1, 0, 0);
  const nrm = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  // จุดยอดปิดโคนหางม้าด้านใน (ฝังลึกเข้าในโดมศีรษะ ป้องกันช่องกลวงจากมุมบนและมุมข้าง 100%)
  const pRoot = curve.getPointAt(0);
  positions.push(pRoot.x, pRoot.y, pRoot.z);
  uvs.push(0.5, 0.0);
  const rootPoleIdx = 0;

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tang).normalize();
    nrm.crossVectors(tang, sideRef).normalize();
    binorm.crossVectors(nrm, tang).normalize();

    // โคนรวบเข้ายางรัดผม (u ≈ 0.14) แล้วพองหนานุ่มช่วงกลางหางม้า ก่อนเรียวโค้งปิดทึบที่ปลาย (u -> 1)
    let rx, rz;
    if (u < 0.06) {
      const k = smoothstep01(u / 0.06);
      rx = THREE.MathUtils.lerp(0.010, 0.025, k);
      rz = THREE.MathUtils.lerp(0.010, 0.023, k);
    } else if (u < 0.18) {
      const k = smoothstep01((u - 0.06) / 0.12);
      rx = THREE.MathUtils.lerp(0.025, 0.036, k);
      rz = THREE.MathUtils.lerp(0.023, 0.034, k);
    } else {
      const t = (u - 0.18) / 0.82;
      const fullness = Math.sin(Math.pow(t, 0.62) * Math.PI);
      const tipCap = t > 0.86 ? Math.sqrt(Math.max(0.004, 1.0 - Math.pow((t - 0.86) / 0.14, 2))) : 1.0;
      rx = (0.012 + 0.046 * fullness) * tipCap;
      rz = (0.010 + 0.038 * fullness) * tipCap;
    }

    for (let is = 0; is <= segs; is++) {
      const v = is / segs;
      const a = v * Math.PI * 2;
      const strandWave = 1.0 + 0.032 * Math.sin(a * 7.0 + u * 5.0) * Math.sin(u * Math.PI);
      const lx = Math.cos(a) * rx * strandWave;
      const lz = Math.sin(a) * rz * strandWave;
      positions.push(
        pt.x + binorm.x * lx + nrm.x * lz,
        pt.y + binorm.y * lx + nrm.y * lz,
        pt.z + binorm.z * lx + nrm.z * lz
      );
      uvs.push(v * 1.5, u * 2.0);
    }
  }

  // จุดยอดปิดปลายหางม้า (Watertight Tip Pole)
  const pTip = curve.getPointAt(1);
  const tipPoleIdx = positions.length / 3;
  positions.push(pTip.x, pTip.y, pTip.z);
  uvs.push(0.5, 2.0);

  const st = segs + 1;
  // ปิดฝาโคนหางม้า (Outward Winding)
  for (let is = 0; is < segs; is++) {
    const r0a = 1 + is;
    const r0b = r0a + 1;
    indices.push(rootPoleIdx, r0b, r0a);
  }
  // ผิวนอกตลอดลำช่อผม: (b - a) x (c - a) = nrm x tang = +binorm (ชี้ออกด้านนอก 100% แก้ปัญหาด้านในกลวง!)
  for (let ir = 0; ir < rings; ir++) {
    const row0 = 1 + ir * st;
    const row1 = row0 + st;
    for (let is = 0; is < segs; is++) {
      const a = row0 + is, b = a + 1, c = row1 + is, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  // ปิดฝาปลายหางม้า (Outward Winding)
  const lastRow = 1 + rings * st;
  for (let is = 0; is < segs; is++) {
    const la = lastRow + is;
    const lb = la + 1;
    indices.push(la, lb, tipPoleIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 2A. พื้นผมร่างหน้ากากแบบคลุมมิดชิด 360 องศาถึงท้ายทอย แนบกระชับศีรษะใหม่ (ปิดกระหม่อมสนิท 100% ไร้สีเขียวทะลุบนผม)
function createMaskFullCoverageCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1404,
    frontPuff: 0.0040,
    backPuff: 0.0070,
    earCoverWeight: 1.0,
    minNyFn(az) {
      const a = Math.abs(az);
      // ช่วงหน้าผากเว้นรับหน้าม้าปัดข้างและมุมแสกอย่างสะอาดตา
      if (a <= 0.72) {
        return 0.50;
      }
      // ตั้งแต่ข้างขมับทิ้งตัวลงคลุมข้างแก้ม ใบหู และท้ายทอยรอบด้านถึงโคนคอ (ny = -0.94)
      if (a <= 1.05) {
        const t = (a - 0.72) / 0.33;
        return THREE.MathUtils.lerp(0.50, -0.94, smoothstep01(t));
      }
      return -0.94;
    }
  });
}

// 2B. หน้าม้าปัดข้างโค้งนุ่มนวลแนบกระชับหน้าผากสำหรับร่างหน้ากาก (ฝังขอบบน/ขอบข้างเข้าในโดมผมไร้สีเขียวทะลุ)
function createMaskSideSweptBangsGeometry() {
  const uSegs = 44;
  const vSegs = 18;
  const totalV = vSegs + 2; // พับขอบล่างให้หน้าม้าปัดข้างมีความหนานุ่มมีมิติ
  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  // มุมแสกผมด้านซ้ายบนของหน้าผาก (azPart = +0.44) กวาดโค้งปัดไปทางขวา (-1.02) และโอบขมับซ้าย (+1.02)
  const azMin = -1.02;
  const azMax = 1.02;
  const azPart = 0.44;

  function bangsBottomNy(az) {
    if (az <= azPart) {
      const s = (azPart - az) / (azPart - azMin);
      const arch = Math.sin(Math.min(1.0, s * 1.15) * Math.PI * 0.5);
      const cheekDrop = smoothstep01((s - 0.68) / 0.32) * 0.32;
      return 0.60 - 0.32 * arch - cheekDrop;
    }
    const s = (az - azPart) / (azMax - azPart);
    return THREE.MathUtils.lerp(0.60, -0.06, Math.pow(s, 1.25));
  }

  for (let iv = 0; iv <= totalV; iv++) {
    const v = Math.min(1.0, iv / vSegs);
    const rimT = iv > vSegs ? (iv - vSegs) / 2.0 : 0.0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const az = THREE.MathUtils.lerp(azMin, azMax, u);
      const nyTop = 0.94;
      const nyBot = bangsBottomNy(az);
      const ny = THREE.MathUtils.lerp(nyTop, nyBot, Math.pow(v, 0.90)) - 0.005 * rimT;
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const partNotch = 1.0 - 0.50 * Math.exp(-Math.pow((az - azPart) / 0.08, 2)) * smoothstep01((v - 0.45) / 0.55);
      const strandLocks = 0.0018 * Math.sin((az - azPart) * 9.5 + v * 2.2) * Math.sin(v * Math.PI);
      const topBlend = smoothstep01(v / 0.22);
      const sideFade = Math.sin(clamp(u, 0.02, 0.98) * Math.PI);
      const puff = (0.0056 * Math.sin(clamp(v * 0.85 + 0.10, 0, 1) * Math.PI) * partNotch + strandLocks)
        * topBlend * Math.pow(sideFade, 0.35);

      // ฝังขอบบน (v=0) และขอบด้านข้าง (u=0,1) ให้จมแนบเข้าไปใน maskCapMesh ไร้ช่องว่างและไร้สีเขียวทะลุ
      const topTuck = (1.0 - smoothstep01(v / 0.14)) * 0.0062;
      const sideTuck = (1.0 - smoothstep01(Math.min(u, 1.0 - u) / 0.08)) * 0.0052;
      const rOuter = 0.1404 + puff - topTuck - sideTuck;
      const rInner = 0.1292;
      const rFinal = rimT <= 0.001 ? rOuter : THREE.MathUtils.lerp(rOuter, rInner, smoothstep01(rimT));

      sculptMaskLatexHeadPoint(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u, v);
    }
  }

  const st = uSegs + 1;
  for (let iv = 0; iv < totalV; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 2C. ปั้นมวยผมต่ำทรงกลมป่องนุ่มละมุนที่ท้ายทอย (Voluminous Low Bun)
function createSculptedBunGeometry(radius, twistWaves = 5, twistAmp = 0.028) {
  const geo = new THREE.SphereGeometry(radius, 36, 28);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const ang = Math.atan2(x, z);
    const elev = y / r;
    const swirl = Math.sin(ang * twistWaves + elev * 3.8) * twistAmp * (1.0 - elev * elev * 0.6);
    const s = 1.0 + swirl;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

// 2D. ผมบ๊อบด้านข้างแนบกระชับโอบโหนกแก้มและโค้งงุ้มรับแนวกรามใหม่โดยไม่จมทะลุแก้มหรือแนวกราม (Sleek Jaw-Hugging Bob Side Locks)
function createMaskCurvedSideLockGeometry(side, opts) {
  const {
    zFrontTop, zFrontCheek, zFrontTip,
    zBackTop, zBackBot,
    yTop, yTip,
    puffMax, inwardCurl
  } = opts;

  const uSegs = 20;
  const vSegs = 26;
  const innerPts = [];
  const outerPts = [];
  const uvs = [];
  const pHead = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const yBotU = THREE.MathUtils.lerp(yTip, yTip + 0.015, smoothstep01(u));
      const y = THREE.MathUtils.lerp(yTop, yBotU, v);

      const zF = v < 0.52
        ? THREE.MathUtils.lerp(zFrontTop, zFrontCheek, smoothstep01(v / 0.52))
        : THREE.MathUtils.lerp(zFrontCheek, zFrontTip, smoothstep01((v - 0.52) / 0.48));
      const zB = THREE.MathUtils.lerp(zBackTop, zBackBot, v);
      const z = THREE.MathUtils.lerp(zF, zB, u);

      const nyApprox = clamp(y / 0.130, -0.98, 0.98);
      const nzApprox = clamp(z / 0.134, -0.96, 0.96);
      const nxMag = Math.sqrt(Math.max(0.02, 1.0 - nyApprox * nyApprox - nzApprox * nzApprox));
      sculptMaskLatexHeadPoint(side * nxMag, nyApprox, nzApprox, 0.1310, pHead, false);
      let baseAbsX = Math.abs(pHead.x) + 0.0032;

      // โอบพ้นตำแหน่งใบหูและโหนกแก้มของโครงหน้าใหม่อย่างพอดี ไม่จมทะลุแก้มหรือแนวกราม
      const earBulge = Math.exp(-Math.pow((y + 0.008) / 0.034, 2)) * Math.exp(-Math.pow((z + 0.008) / 0.030, 2));
      baseAbsX += 0.0042 * earBulge;

      const jawCurlT = Math.pow(smoothstep01((v - 0.50) / 0.50), 1.35);
      const minSafeHeadX = y > -0.104 ? (Math.abs(pHead.x) + 0.0032) : 0.044;
      const innerAbsX = Math.max(minSafeHeadX, baseAbsX - inwardCurl * jawCurlT * (1.0 - 0.55 * u));

      const uProfile = Math.pow(Math.sin(clamp(u, 0.02, 0.98) * Math.PI), 0.52)
        * (u > 0.68 ? smoothstep01((1.02 - u) / 0.34) : 1.0);
      const topMerge = smoothstep01(v / 0.18);
      const tipTaper = v > 0.72 ? Math.sqrt(Math.max(0.015, 1.0 - Math.pow((v - 0.72) / 0.28, 2))) : 1.0;
      const midPuff = 0.45 + 0.55 * Math.sin(clamp(v * 0.92 + 0.06, 0, 1) * Math.PI);
      const thick = puffMax * topMerge * midPuff * tipTaper * uProfile;

      innerPts.push(side * innerAbsX, y, z);
      outerPts.push(side * (innerAbsX + thick), y, z);
      uvs.push(u, v);
    }
  }

  const positions = [...outerPts, ...innerPts];
  const fullUvs = [...uvs, ...uvs];
  const indices = [];
  const layerOffset = (uSegs + 1) * (vSegs + 1);
  const st = uSegs + 1;

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      const ai = layerOffset + a, bi = layerOffset + b, ci = layerOffset + c, di = layerOffset + d;
      if (side > 0) {
        indices.push(a, c, b, b, c, d);
        indices.push(ai, bi, ci, bi, di, ci);
      } else {
        indices.push(a, b, c, b, d, c);
        indices.push(ai, ci, bi, bi, ci, di);
      }
    }
  }

  // เย็บปิดขอบหน้า ขอบหลัง และปลายผมให้เป็นชิ้นเนื้อปิดสนิทไร้รูรั่ว
  for (let iv = 0; iv < vSegs; iv++) {
    const f0 = iv * st, f1 = (iv + 1) * st;
    const fi0 = layerOffset + f0, fi1 = layerOffset + f1;
    const k0 = iv * st + uSegs, k1 = (iv + 1) * st + uSegs;
    const ki0 = layerOffset + k0, ki1 = layerOffset + k1;
    if (side > 0) {
      indices.push(f0, fi0, f1, f1, fi0, fi1);
      indices.push(k0, k1, ki0, k1, ki1, ki0);
    } else {
      indices.push(f0, f1, fi0, f1, fi1, fi0);
      indices.push(k0, ki0, k1, k1, ki0, ki1);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const b0 = vSegs * st + iu, b1 = b0 + 1;
    const bi0 = layerOffset + b0, bi1 = layerOffset + b1;
    if (side > 0) {
      indices.push(b0, bi0, b1, b1, bi0, bi1);
    } else {
      indices.push(b0, b1, bi0, b1, bi1, bi0);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(fullUvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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

// สร้างชุดช่องปาก 3 มิติสำหรับร่างหน้ากาก:
// 1) โพรงปากลึก 3 มิติ (Recessed 3D Oral Cavity)
// 2) ฟันบน-ล่างเรียงโค้งมนตามกายวิภาค ขอบฟันเรียบเนียน ไร้ซี่แหลมหยักและไร้ช่องดำฟันหลอ (Natural Smooth Teeth)
// 3) ลิ้น 3 มิติทรงออร์แกนิกสีชมพูธรรมชาติ PBR + SSS ขยับสัมพันธ์กับปาก/กราม (3D Organic Tongue)
// 4) ริมฝีปากอวบอิ่มมีหยักกระจับ Cupid's Bow ชัดเจน แยกวัสดุลิปสติกเงาฉ่ำ (Plump Glossy Lipstick Lips)
function buildExpressiveMaskGrinGroup(initialLipKey = 'red') {
  const grinGroup = new THREE.Group();
  const W_HALF = 0.0232;
  const HEAD_R = 0.128;
  const Z_FACE0 = evalMaskFaceSurfaceZ(0, -0.0496, HEAD_R);

  // ช่วยกลับทิศทางสามเหลี่ยมอัตโนมัติหาก Normal เฉลี่ยไม่ชี้ไปตามทิศเป้าหมาย
  function ensureOutwardWinding(geo, refDirX, refDirY, refDirZ) {
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    let dotSum = 0;
    for (let i = 0; i < nrm.count; i++) {
      dotSum += nrm.getX(i) * refDirX + nrm.getY(i) * refDirY + nrm.getZ(i) * refDirZ;
    }
    if (dotSum < 0) {
      const idx = geo.getIndex().array;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
      geo.getIndex().needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  }

  // 1. โพรงปากด้านในเว้าลึก 3 มิติ (Recessed 3D Oral Cavity Pocket) ซ่อนหลังขอบริมฝีปากมิดชิดไร้ช่องโหว่
  const cavUSegs = 36;
  const cavRSegs = 10;
  const cavPos = [];
  const cavIdx = [];

  // จุดก้นโพรงปากด้านในลึก -16.5 มม.
  cavPos.push(0.0, -0.0502, Z_FACE0 - 0.0175);
  for (let ir = 1; ir <= cavRSegs; ir++) {
    const rf = ir / cavRSegs;
    for (let iu = 0; iu <= cavUSegs; iu++) {
      const a = (iu / cavUSegs) * Math.PI * 2;
      const rx = 0.0218 * rf;
      const ry = 0.0088 * rf;
      const x = Math.cos(a) * rx;
      const smileLift = 0.0024 * Math.pow(x / 0.0195, 2);
      const y = -0.0498 + smileLift + Math.sin(a) * ry;
      const zSurf = evalMaskFaceSurfaceZ(x, y, HEAD_R);
      const depth = 0.0012 + 0.0163 * (1.0 - rf * rf);
      cavPos.push(x, y, zSurf - depth);
    }
  }
  const cavStride = cavUSegs + 1;
  for (let iu = 0; iu < cavUSegs; iu++) {
    cavIdx.push(0, 1 + iu, 1 + iu + 1);
  }
  for (let ir = 1; ir < cavRSegs; ir++) {
    const r0 = 1 + (ir - 1) * cavStride;
    const r1 = r0 + cavStride;
    for (let iu = 0; iu < cavUSegs; iu++) {
      const a = r0 + iu, b = a + 1, c = r1 + iu, d = c + 1;
      cavIdx.push(a, c, b, b, c, d);
    }
  }
  const cavityGeo = new THREE.BufferGeometry();
  cavityGeo.setAttribute('position', new THREE.Float32BufferAttribute(cavPos, 3));
  cavityGeo.setIndex(cavIdx);
  cavityGeo.computeVertexNormals();

  const oralInnerGroup = new THREE.Group();
  oralInnerGroup.position.set(0.0, -0.0498, Z_FACE0);
  grinGroup.add(oralInnerGroup);

  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x22090d,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const cavityMesh = new THREE.Mesh(cavityGeo, cavityMat);
  cavityMesh.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(cavityMesh);

  // 2. ฟันบนและฟันล่างรูปโค้งเกือกม้า 3 มิติ (Natural Smooth Teeth):
  // เรียงตัวเป็นแนวโค้งมนตามกายวิภาค ขอบฟันเรียบเนียนเป็นชิ้นเดียว ไร้ฟันแหลมหยักและไร้ช่องดำฟันหลอ สีขาวนวลสมจริง
  const teethSssUniform = { value: 0.45 };
  const teethMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.52,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.35
  });
  enhanceSkinMaterialWithSSS(teethMat, teethSssUniform, 'smooth-enamel-teeth-sss-v1');

  function buildSmoothDentalArchGeometry(isUpper) {
    const uSegs = 60;
    const vSegs = 16;
    const positions = [];
    const colors = [];
    const indices = [];

    const archRx = isUpper ? 0.0174 : 0.0163;
    const archDepth = 0.0096;
    const zFront = Z_FACE0 - (isUpper ? 0.0028 : 0.0035);
    const enamelCol = new THREE.Color(0xf6f1e7); // สีขาวนวลสมจริง (Warm Natural Ivory)
    const gumCol = new THREE.Color(0xd97580);    // ขอบเหงือกชมพูธรรมชาติซ่อนหลังริมฝีปาก
    const cTmp = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = -1.0 + (2.0 * iu) / uSegs;
      const ang = u * 1.15;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);

      const cx = sinA * archRx;
      const cz = zFront - (1.0 - cosA) * archDepth;

      // แนวขอบฟันโค้งมนเรียบเนียนตามรอยยิ้มธรรมชาติ (ไม่มีรอยหยักฟันปลาและไม่มีร่องเปิดทะลุสีดำ)
      const smileCurve = 0.0023 * u * u;
      const centralIncisorSoft = isUpper ? (-0.00022 * Math.exp(-Math.pow(u / 0.26, 2))) : 0.0;
      const yGum = isUpper ? (-0.0425 + 0.0016 * u * u) : (-0.0566 + 0.0014 * u * u);
      const yBite = isUpper
        ? (-0.0490 + smileCurve + centralIncisorSoft)
        : (-0.0517 + 0.0019 * u * u);

      const yMid = 0.5 * (yGum + yBite);
      const yHalf = 0.5 * Math.abs(yGum - yBite);
      const endTaper = 0.62 + 0.38 * (1.0 - 0.55 * u * u);
      const halfThick = (isUpper ? 0.00145 : 0.00130) * endTaper;

      // มิติลอนผิวเคลือบฟันตื้นระดับไมโคร (~0.12 มม.) เพื่อให้ดูเป็นซี่ฟันเรียงสวยธรรมชาติโดยเนื้อฟันชิดสนิท 100% ไร้ช่องดำ
      const subtleLabialWave = 0.00012 * Math.cos(u * Math.PI * 6.0) * (1.0 - u * u);

      for (let iv = 0; iv <= vSegs; iv++) {
        const a = (iv / vSegs) * Math.PI * 2;
        const sLab = Math.cos(a);  // +1 ด้านหน้าฟัน, -1 ด้านหลังฟัน
        const sBite = Math.sin(a); // +1 ขอบขบเคี้ยวโค้งมน, -1 โคนเหงือก

        // ขอบฟันโค้งมนกลมกลืนแบบ Superellipse นุ่มนวล
        const rLab = Math.sign(sLab) * Math.pow(Math.abs(sLab), 0.82);
        const rBite = Math.sign(sBite) * Math.pow(Math.abs(sBite), 0.78);
        const labialExtra = sLab > 0 ? subtleLabialWave * sLab * Math.max(0, 1.0 - Math.abs(sBite) * 0.65) : 0.0;

        const radOffset = rLab * halfThick + labialExtra;
        const px = cx + sinA * radOffset;
        const pz = cz + cosA * radOffset;
        const py = isUpper ? (yMid - rBite * yHalf) : (yMid + rBite * yHalf);

        positions.push(px, py, pz);

        const gumBlend = smoothstep01((-sBite - 0.52) / 0.38);
        cTmp.copy(enamelCol).lerp(gumCol, gumBlend);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }

    const st = vSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * st + iv;
        const b = a + 1;
        const c = (iu + 1) * st + iv;
        const d = c + 1;
        if (isUpper) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, isUpper ? -0.25 : 0.25, 1.0);
  }

  const upperTeethMesh = new THREE.Mesh(buildSmoothDentalArchGeometry(true), teethMat);
  upperTeethMesh.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(upperTeethMesh);

  // กลุ่มขากรรไกรล่างสำหรับขับเคลื่อนฟันล่างและลิ้น 3 มิติพร้อมกันอย่างเป็นธรรมชาติเมื่ออ้าปาก/พูด/ยิ้ม
  const lowerJawGroup = new THREE.Group();
  lowerJawGroup.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(lowerJawGroup);

  const lowerTeethMesh = new THREE.Mesh(buildSmoothDentalArchGeometry(false), teethMat);
  lowerJawGroup.add(lowerTeethMesh);

  // 3. โมเดลลิ้น 3 มิติทรงออร์แกนิกโค้งมนภายในช่องปากด้านล่าง (3D Organic Pink Tongue + PBR + Fake SSS)
  const tongueSssUniform = { value: 0.88 };
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xd96b78,
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.22,
    sheen: 0.28,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffa6b2),
    envMapIntensity: 0.38
  });
  enhanceSkinMaterialWithSSS(tongueMat, tongueSssUniform, 'organic-tongue-sss-v1');

  function buildOrganicTongueGeometry() {
    const uSegs = 26;
    const vSegs = 24;
    const positions = [];
    const indices = [];

    // จุดโคนลิ้นด้านในสุด (u = 0) และปลายลิ้นมนด้านหน้า (u = 1, อยู่หลังแนวฟันล่างเสมอ ไม่ทะลุริมฝีปากหรือคาง)
    const zRoot = Z_FACE0 - 0.0152;
    const zTip = Z_FACE0 - 0.0049;
    const yRoot = -0.0536;
    const yTip = -0.0525;

    positions.push(0.0, yRoot, zRoot); // index 0: root pole
    for (let iu = 1; iu < uSegs; iu++) {
      const u = iu / uSegs;
      const cz = THREE.MathUtils.lerp(zRoot, zTip, u);
      const dorsumArch = 0.00145 * Math.sin(Math.pow(u, 0.85) * Math.PI);
      const cy = THREE.MathUtils.lerp(yRoot, yTip, u) + dorsumArch;

      // รูปทรงกว้างอิ่มช่วงกลางลิ้นและเรียวโค้งมนกลมกลืนที่ปลายลิ้น
      const rootCap = smoothstep01(u / 0.16);
      const tipRound = u > 0.36
        ? Math.sqrt(Math.max(0.004, 1.0 - Math.pow((u - 0.36) / 0.64, 2)))
        : (0.86 + 0.14 * (u / 0.36));
      const rx = 0.0114 * rootCap * tipRound;
      const ry = 0.00235 * rootCap * (0.38 + 0.62 * tipRound);

      for (let iv = 0; iv <= vSegs; iv++) {
        const a = (iv / vSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // ร่องกลางลิ้นตื้นๆ แบบธรรมชาติบนแผ่นลิ้นด้านบน (Median Sulcus)
        const sulcus = sa > 0
          ? -0.00038 * sa * Math.exp(-Math.pow(ca / 0.28, 2)) * Math.sin(u * Math.PI)
          : 0.0;
        positions.push(ca * rx, cy + sa * ry + sulcus, cz);
      }
    }
    positions.push(0.0, yTip, zTip); // tip pole
    const tipIdx = positions.length / 3 - 1;
    const ringStride = vSegs + 1;

    for (let iv = 0; iv < vSegs; iv++) {
      indices.push(0, 1 + iv + 1, 1 + iv);
    }
    for (let iu = 1; iu < uSegs - 1; iu++) {
      const r0 = 1 + (iu - 1) * ringStride;
      const r1 = r0 + ringStride;
      for (let iv = 0; iv < vSegs; iv++) {
        const a = r0 + iv, b = a + 1, c = r1 + iv, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const lastRing = 1 + (uSegs - 2) * ringStride;
    for (let iv = 0; iv < vSegs; iv++) {
      indices.push(lastRing + iv, lastRing + iv + 1, tipIdx);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, 1.0, 0.35);
  }

  const tonguePivot = new THREE.Group();
  const tongueMesh = new THREE.Mesh(buildOrganicTongueGeometry(), tongueMat);
  tonguePivot.add(tongueMesh);
  lowerJawGroup.add(tonguePivot);

  // 4. ริมฝีปาก 3 มิติ Morph ต่อเนื่อง:
  // ร่างปกติ (lipMorph = 0) ริมฝีปากธรรมชาติละมุน -> ร่างหน้ากาก (lipMorph = 1) ริมฝีปากบน-ล่างหนาอวบอิ่มมีมิติชัดพร้อมหยักกระจับและลิปสติกเงาฉ่ำ
  const initPreset = LIPSTICK_PRESETS[initialLipKey] || LIPSTICK_PRESETS.red;
  const maskLipstickMat = new THREE.MeshPhysicalMaterial({
    color: initPreset.color,
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.055,
    reflectivity: 0.96,
    sheen: 0.22,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color(initPreset.sheen),
    envMapIntensity: 0.50
  });

  const lipUSegs = 56;
  const lipVSegs = 20;

  function computeLipRingPoint(isUpper, u, v, jawOpen, smileLiftExtra, lipMorph, outArr, offset) {
    const wHalf = THREE.MathUtils.lerp(0.0196, 0.0246, lipMorph);
    const x = u * wHalf * (1.0 + 0.05 * smileLiftExtra);
    const env = Math.max(0.0, 1.0 - u * u);
    const cornerLift = THREE.MathUtils.lerp(0.0014, 0.0023, lipMorph);
    const cornerY = -0.0496 + (cornerLift + 0.0010 * smileLiftExtra) * u * u;

    let yOuter, yInner, crestForward;
    if (isUpper) {
      // เพิ่มความหนาและความอวบอิ่มของริมฝีปากบนในร่างหน้ากาก พร้อมหยักกระจับ (Cupid's Bow) และติ่งกลางปาก (Tubercle) นูนอิ่มมีมิติ
      const cupidAmp = THREE.MathUtils.lerp(0.00125, 0.00265, lipMorph);
      const philtrumAmp = THREE.MathUtils.lerp(-0.00060, -0.00125, lipMorph);
      const tubercleAmp = THREE.MathUtils.lerp(-0.00035, -0.00095, lipMorph);
      const upThick = THREE.MathUtils.lerp(0.0052, 0.0096, lipMorph);
      const upInner = THREE.MathUtils.lerp(0.00140, 0.00195, lipMorph);
      const upPout = THREE.MathUtils.lerp(0.00215, 0.00495, lipMorph);

      const cupidPeaks = cupidAmp * Math.exp(-Math.pow((Math.abs(u) - 0.21) / 0.165, 2));
      const philtrumDip = philtrumAmp * Math.exp(-Math.pow(u / 0.082, 2));
      const tubercle = tubercleAmp * Math.exp(-Math.pow(u / 0.17, 2)) * env;

      yOuter = cornerY + upThick * Math.pow(env, 0.55) + (cupidPeaks + philtrumDip) * env;
      yInner = cornerY + upInner * Math.pow(env, 0.78) + tubercle + 0.0004 * jawOpen * env;
      crestForward = upPout * (0.20 + 0.80 * Math.pow(env, 0.48));
    } else {
      // เพิ่มความหนาและความอวบอิ่มโค้งมนของริมฝีปากล่างในร่างหน้ากาก ขยับเปิด-ปิดตาม jawOpen อย่างนุ่มนวล
      const pillowAmp = THREE.MathUtils.lerp(0.00032, 0.00095, lipMorph);
      const centerCleft = THREE.MathUtils.lerp(0.00012, 0.00030, lipMorph);
      const loThick = THREE.MathUtils.lerp(0.0054, 0.0099, lipMorph);
      const loInner = THREE.MathUtils.lerp(0.00148, 0.00205, lipMorph);
      const loPout = THREE.MathUtils.lerp(0.00245, 0.00555, lipMorph);

      const pillowFull = pillowAmp * Math.exp(-Math.pow((Math.abs(u) - 0.16) / 0.20, 2))
        - centerCleft * Math.exp(-Math.pow(u / 0.07, 2));
      yInner = cornerY - (loInner + jawOpen) * Math.pow(env, 0.82);
      yOuter = yInner - (loThick * Math.pow(env, 0.54) + pillowFull * env);
      crestForward = loPout * (0.20 + 0.80 * Math.pow(env, 0.46));
    }

    const yMid = 0.5 * (yOuter + yInner);
    const zSurfMid = evalMaskFaceSurfaceZ(x, yMid, HEAD_R, lipMorph);

    // หน้าตัด 3 มิติไร้รอยต่อ: ขอบนอกฝังแนบผิวหน้า -> สันริมฝีปากหนาอวบอิ่ม -> ขอบในม้วนเข้าโพรงปาก
    const a = v * Math.PI;
    const y = THREE.MathUtils.lerp(yOuter, yInner, 0.5 - 0.5 * Math.cos(a));
    const puffBell = Math.sin(a);
    const puffExp = THREE.MathUtils.lerp(0.78, 0.68, lipMorph);
    const innerTuck = smoothstep01((v - 0.62) / 0.38);
    const outerTuck = smoothstep01((0.18 - v) / 0.18);
    const z = zSurfMid + crestForward * Math.pow(puffBell, puffExp) - 0.0014 * outerTuck - 0.0044 * innerTuck;

    outArr[offset] = x;
    outArr[offset + 1] = y;
    outArr[offset + 2] = z;
  }

  function buildSculptedLipMesh(isUpper, dynamic = false) {
    const vertCount = (lipUSegs + 1) * (lipVSegs + 1);
    const posArr = new Float32Array(vertCount * 3);
    const indices = [];

    let ptr = 0;
    for (let iu = 0; iu <= lipUSegs; iu++) {
      const u = -1.0 + (2.0 * iu) / lipUSegs;
      for (let iv = 0; iv <= lipVSegs; iv++) {
        const v = iv / lipVSegs;
        computeLipRingPoint(isUpper, u, v, 0.0, 0.0, 0.0, posArr, ptr);
        ptr += 3;
      }
    }

    const st = lipVSegs + 1;
    for (let iu = 0; iu < lipUSegs; iu++) {
      for (let iv = 0; iv < lipVSegs; iv++) {
        const a = iu * st + iv;
        const b = a + 1;
        const c = (iu + 1) * st + iv;
        const d = c + 1;
        if (isUpper) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(posArr, 3);
    if (dynamic) attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    geo.setIndex(indices);
    ensureOutwardWinding(geo, 0, isUpper ? 0.15 : -0.15, 1.0);
    const mesh = new THREE.Mesh(geo, maskLipstickMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, geo, posArr };
  }

  const upperLipObj = buildSculptedLipMesh(true, true);
  const lowerLipObj = buildSculptedLipMesh(false, true);
  grinGroup.add(upperLipObj.mesh, lowerLipObj.mesh);

  let lastJawOpen = -999;
  let lastSmileExtra = -999;
  let lastLipMorph = -999;
  function updateMouthState(jawOpen = 0.0, smileExtra = 0.0, talkPulse = 0.0, lipMorph = 0.0) {
    const mLip = clamp(lipMorph, 0.0, 1.0);
    // ปรับขนาดโพรงปากและแนวฟันด้านในให้รับกับริมฝีปากร่างปกติและร่างหน้ากากโดยไม่ทะลุขอบปาก
    const zFaceCur = evalMaskFaceSurfaceZ(0.0, -0.0498, HEAD_R, mLip);
    oralInnerGroup.scale.set(
      THREE.MathUtils.lerp(0.80, 1.0, mLip),
      THREE.MathUtils.lerp(0.72, 1.0, mLip),
      1.0
    );
    oralInnerGroup.position.set(0.0, -0.0498, zFaceCur - 0.0005 * (1.0 - mLip));

    // ขยับขากรรไกรล่าง ฟันล่าง และลิ้น 3 มิติให้สัมพันธ์กันอย่างปลอดภัย ไม่ทะลุริมฝีปากหรือคางเมื่อหุบปาก
    const safeJaw = clamp(jawOpen, -0.0018, 0.0085);
    const openPos = Math.max(0.0, safeJaw);
    lowerJawGroup.position.y = 0.0498 - safeJaw * 0.92;
    lowerJawGroup.position.z = -Z_FACE0 - openPos * 0.18;

    // ลิ้นขยับยกและขยับปลายเบาๆ สัมพันธ์กับจังหวะอ้าปาก/พูด/ยิ้ม และหดเก็บในช่องปากเมื่อปิดปาก
    const openRatio = clamp((safeJaw + 0.0018) / 0.0095, 0.0, 1.0);
    tonguePivot.position.y = 0.0008 * openRatio + 0.00045 * talkPulse * openRatio;
    tonguePivot.position.z = -0.0008 * (1.0 - openRatio) + 0.0011 * openRatio * (0.4 + 0.6 * talkPulse);
    tonguePivot.rotation.x = -0.06 * openRatio * talkPulse;

    if (
      Math.abs(safeJaw - lastJawOpen) > 0.00008 ||
      Math.abs(smileExtra - lastSmileExtra) > 0.002 ||
      Math.abs(mLip - lastLipMorph) > 0.0015
    ) {
      lastJawOpen = safeJaw;
      lastSmileExtra = smileExtra;
      lastLipMorph = mLip;
      let p = 0;
      for (let iu = 0; iu <= lipUSegs; iu++) {
        const u = -1.0 + (2.0 * iu) / lipUSegs;
        for (let iv = 0; iv <= lipVSegs; iv++) {
          const v = iv / lipVSegs;
          computeLipRingPoint(true, u, v, safeJaw, smileExtra, mLip, upperLipObj.posArr, p);
          computeLipRingPoint(false, u, v, safeJaw, smileExtra, mLip, lowerLipObj.posArr, p);
          p += 3;
        }
      }
      upperLipObj.geo.attributes.position.needsUpdate = true;
      lowerLipObj.geo.attributes.position.needsUpdate = true;
      upperLipObj.geo.computeVertexNormals();
      lowerLipObj.geo.computeVertexNormals();
    }
  }

  return { group: grinGroup, maskLipstickMat, updateMouthState };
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
  const maskColorGreen = new THREE.Color(0x55cf28);
  const irisColorNormal = new THREE.Color(0x5c3826);
  const irisColorMask = new THREE.Color(0xff1e38);     // สีแดงสดใสมีมิติ (Vibrant Luminous Ruby-Red)
  const irisEmissiveNormal = new THREE.Color(0x000000);
  const irisEmissiveMask = new THREE.Color(0x960b1e);  // เรืองแสงเส้นใยม่านตาแดงทับทิมมีชีวิตชีวา
  const lipColorNormal = new THREE.Color(0xdf9f93);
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

  // เลเยอร์ถุงน่องเต็มตัวถึงเอวแยกชั้นเหนือผิวจริง (+0.65 มม., renderOrder = 2) ตัดจบพอดีข้อเท้า normAnkleY เพื่อเชื่อมไร้แถบซ้อนกับถุงน่องส่วนเท้า
  const stockingOverlayMat = createSheerStockingOverlayMaterial(def, bodyUniforms.uSuitMorph, bodyUniforms.uSuitOn, normAnkleY);
  const stockingOverlayMesh = new THREE.SkinnedMesh(bodyData.stockingOverlayGeo, stockingOverlayMat);
  stockingOverlayMesh.frustumCulled = false;
  stockingOverlayMesh.renderOrder = 2;
  stockingOverlayMesh.bind(skeleton);
  stockingOverlayMesh.morphTargetInfluences[0] = 0;
  root.add(stockingOverlayMesh);

  // เรขาคณิตหัวนม 3 มิติแนบสนิทกับทรงหน้าอก (แสดงเมื่อถอดชุด หรือขึ้นรูปรัดแนบใต้ชุด Full Catsuit และปิดซ่อนสนิทเมื่อใส่ชุดปกติ)
  const nippleMat = createMorphingNippleMaterial(def, bodyUniforms.uSuitMorph, bodyUniforms.uCatsuitOn);
  const nippleSkinnedMesh = new THREE.SkinnedMesh(bodyData.nippleGeo, nippleMat);
  nippleSkinnedMesh.frustumCulled = false;
  nippleSkinnedMesh.renderOrder = 2;
  nippleSkinnedMesh.visible = false;
  nippleSkinnedMesh.bind(skeleton);
  nippleSkinnedMesh.morphTargetInfluences[0] = 0;
  root.add(nippleSkinnedMesh);

  // เลเยอร์เส้นขนลับ 3D Curly Shell น้ำหนักเบาเฉพาะร่างปกติ (แสดงเฉพาะเมื่อถอดชุด และค่อยๆ จางหายเมื่อแปลงร่างเป็นหน้ากาก)
  const pubicHairShellMat = createPubicHairShellMaterial(bodyUniforms.uSuitMorph);
  const pubicHairShellMesh = new THREE.SkinnedMesh(bodyData.pubicHairShellGeo, pubicHairShellMat);
  pubicHairShellMesh.frustumCulled = false;
  pubicHairShellMesh.renderOrder = 3;
  pubicHairShellMesh.visible = false;
  pubicHairShellMesh.bind(skeleton);
  pubicHairShellMesh.morphTargetInfluences[0] = 0;
  root.add(pubicHairShellMesh);

  // 1B. มือและนิ้วทั้ง 5 ซ้าย-ขวา เชื่อมต่อผิวและแสง SSS / Full Catsuit กลมกลืนเป็นเนื้อเดียวกับข้อมือและข้อเท้า 100%
  const limbSkinMat = createBodyMatchedFootMaterial(def, bodyUniforms.uSuitMorph, bodyUniforms.uCatsuitOn);

  const nailMat = new THREE.MeshPhysicalMaterial({
    color: nailColorNormal.clone(),
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.18,
    side: THREE.DoubleSide
  });

  const leftHandDetail = buildHandFingersAndNails(-1, limbSkinMat, nailMat);
  const rightHandDetail = buildHandFingersAndNails(1, limbSkinMat, nailMat);
  rig.joints.armL.hand.add(leftHandDetail.handGroup);
  rig.joints.armR.hand.add(rightHandDetail.handGroup);
  const allNails = [...leftHandDetail.nails, ...rightHandDetail.nails];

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
  leftFootDetail.footArchPivot.rotation.z = REST_LEG_Z;
  rightFootDetail.footArchPivot.rotation.z = -REST_LEG_Z;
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
  leftSneakerGroup.rotation.z = 0.012;
  const rightSneakerGroup = buildCasualSneaker(
    1, normAnkleY, sneakerUpperMat, sneakerMidsoleMat, sneakerOutsoleMat, sneakerAccentWhiteMat
  );
  rightSneakerGroup.rotation.z = -0.012;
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
  leftPumpGroup.rotation.z = 0.012;
  leftPumpGroup.visible = false;
  const rightPumpGroup = buildGoldHighHeelPump(
    1, maskAnkleY, goldPumpUpperMat, goldPumpSoleMat, goldPumpLiningMat
  );
  rightPumpGroup.rotation.z = -0.012;
  rightPumpGroup.visible = false;
  rig.joints.legL.foot.add(leftPumpGroup);
  rig.joints.legR.foot.add(rightPumpGroup);

  // 2. ศีรษะและใบหน้ากายวิภาคความละเอียดสูง (160×112):
  // - ร่างปกติ: ผิวหนัง PBR + SSS + Procedural Anatomical AO / Rosy Blush / Roughness + รอยสิวธรรมชาติ
  // - ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness 1.0, specular 0, envMap 0) จบคมที่แนวกรามไม่ล้นลงลำคอ
  const faceUniforms = {
    uFaceMorph: { value: 0.0 },
    uMaskPeelPhi: { value: 1.25 },
    uMouthOpenCut: { value: 1.0 },
    uSkinCol: { value: skinColorNormal.clone() },
    uMaskCol: { value: maskColorGreen.clone() },
    uFacialAcneMap: { value: facialAcneTex },
    uFaceAnatomyMap: { value: faceAnatomyTex },
    uHeadCenterW: { value: new THREE.Vector3(0, 1.42, 0) },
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
    reflectivity: 0.48,
    specularIntensity: 1.0,
    // ปรับความสว่าง Environment และ Sheen ให้ตรงกับผิวลำคอ/ร่างกาย 100% (หน้ากากเขียวยังตัด specular/envMap เป็น 0 ใน shader)
    envMapIntensity: 1.0,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xffb494)
  });
  enhanceFaceMaterialWithPeelAndSSS(faceMat, faceUniforms, 'face-peel-ultramatte-anat-v10');

  const headAnchor = new THREE.Group();
  headAnchor.position.set(0, 0.018, 0.0);
  rig.joints.head.add(headAnchor);

  const headGeo = createSculptedHeadGeometry(0.128);
  const headMesh = tagHitZone(new THREE.Mesh(headGeo, faceMat), 'touch_head');
  headMesh.morphTargetInfluences[0] = 0;
  headAnchor.add(headMesh);

  // ใบหู 3 มิติมีมิติโค้งตามกายวิภาค (Helix / Concha / Tragus / Earlobe) แนบข้างศีรษะในตำแหน่งถูกต้อง ใช้ faceMat ร่วมกับศีรษะ
  const earL = new THREE.Mesh(createSculptedEarGeometry(-1), faceMat);
  earL.position.set(-0.0955, -0.008, -0.009);
  earL.castShadow = true;
  earL.receiveShadow = true;
  const earR = new THREE.Mesh(createSculptedEarGeometry(1), faceMat);
  earR.position.set(0.0955, -0.008, -0.009);
  earR.castShadow = true;
  earR.receiveShadow = true;
  headAnchor.add(earL, earR);

  // 2B. แว่นตากลมสีแดงเลนส์สายตาสั้นหนา: แป้นจมูกวางรับสันจมูกใหม่ ขาแว่นพาดรับใบหู 3 มิติใหม่ และกรอบไม่จมทะลุโหนกแก้มหรือคิ้ว
  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: def.glassesHex,
    roughness: 0.24,
    metalness: 0.22,
    transparent: true,
    opacity: 1
  });
  const glassLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6f8ff,
    roughness: 0.04,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.52,
    reflectivity: 0.95,
    transparent: true,
    opacity: 0.30,
    depthWrite: false
  });
  const glassEdgeMat = new THREE.MeshPhysicalMaterial({
    color: 0xdaf6ff,
    emissive: new THREE.Color(0x16343e),
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.06,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.0135, 0.1355);
  const frameGeo = new THREE.TorusGeometry(0.0250, 0.0032, 14, 36);
  const frameL = new THREE.Mesh(frameGeo, glassFrameMat);
  frameL.position.x = -0.0345;
  const frameR = new THREE.Mesh(frameGeo, glassFrameMat);
  frameR.position.x = 0.0345;

  const lensL = createThickMyopiaLensGroup(glassLensMat, glassEdgeMat);
  lensL.position.x = -0.0345;
  const lensR = createThickMyopiaLensGroup(glassLensMat, glassEdgeMat);
  lensR.position.x = 0.0345;

  const bridgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.0098, 0.0028, 0.0005),
    new THREE.Vector3(0.0, 0.0058, 0.0028),
    new THREE.Vector3(0.0098, 0.0028, 0.0005)
  ]);
  const bridge = new THREE.Mesh(new THREE.TubeGeometry(bridgeCurve, 10, 0.0023, 8, false), glassFrameMat);

  // แป้นรองจมูกซ้าย-ขวา (Nose Pads) วางแนบข้างสันจมูกใหม่อย่างพอดี
  const padGeo = new THREE.SphereGeometry(0.0030, 10, 8);
  const nosePadL = new THREE.Mesh(padGeo, glassFrameMat);
  nosePadL.scale.set(0.55, 1.35, 0.72);
  nosePadL.position.set(-0.0086, -0.0018, -0.0075);
  nosePadL.rotation.z = 0.28;
  const nosePadR = nosePadL.clone();
  nosePadR.position.x = 0.0086;
  nosePadR.rotation.z = -0.28;

  function buildTempleMesh(side) {
    // ขาแว่นโค้งรับขมับที่แคบลงและพาดเกี่ยวยอดใบหู 3 มิติใหม่อย่างแม่นยำ (ear top at x=±0.096, y=+0.015, z=-0.010 -> local z=-0.145)
    const tCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.0592, 0.0032, -0.0008),
      new THREE.Vector3(side * 0.0860, 0.0042, -0.048),
      new THREE.Vector3(side * 0.0955, 0.0045, -0.106),
      new THREE.Vector3(side * 0.0972, 0.0025, -0.140),
      new THREE.Vector3(side * 0.0955, -0.0135, -0.156)
    ]);
    return new THREE.Mesh(new THREE.TubeGeometry(tCurve, 22, 0.0021, 8, false), glassFrameMat);
  }
  const templeL = buildTempleMesh(-1);
  const templeR = buildTempleMesh(1);
  glassesGroup.add(frameL, lensL, frameR, lensR, bridge, nosePadL, nosePadR, templeL, templeR);
  glassesGroup.visible = def.hasGlasses;
  headAnchor.add(glassesGroup);

  // 2C. ทรงผมทั้ง 2 ร่าง:
  // - ร่างปกติ: หางม้าสูงเปิดหน้าม้าตรงเหนือกรอบแว่น ปิดคลุมกระหม่อมมิดชิด + รองรับการเผยผมตอนลอกหน้ากาก
  const normalHairTex = createSlickedDarkGrayStreakHairTexture();
  const normalHairUniforms = {
    uMinPhi: { value: 0.0 },
    uHeadCenterW: faceUniforms.uHeadCenterW,
    uHeadForwardW: faceUniforms.uHeadForwardW
  };
  const normalHairMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: normalHairTex.colorMap,
    bumpMap: normalHairTex.bumpMap,
    bumpScale: 0.0018,
    roughness: 0.48,
    metalness: 0.02
  });
  normalHairMat.onBeforeCompile = (shader) => {
    shader.uniforms.uMinPhi = normalHairUniforms.uMinPhi;
    shader.uniforms.uHeadCenterW = normalHairUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = normalHairUniforms.uHeadForwardW;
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
        varying vec3 vHairWPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        if (uMinPhi > 0.001) {
          vec3 hDir = normalize(vHairWPos - uHeadCenterW);
          float hPhi = acos(clamp(dot(hDir, normalize(uHeadForwardW)), -1.0, 1.0)) / 3.14159265;
          if (hPhi < uMinPhi) discard;
        }`
      );
  };
  normalHairMat.customProgramCacheKey = () => 'normal-slicked-hair-peel-v1';

  const normalHairGroup = new THREE.Group();
  const normalCapMesh = new THREE.Mesh(createNormalPonytailCapGeometry(), normalHairMat);
  normalCapMesh.castShadow = true;
  normalCapMesh.receiveShadow = true;
  normalHairGroup.add(normalCapMesh);

  const ponytailGroup = new THREE.Group();
  const ponytailMesh = new THREE.Mesh(createHighPonytailGeometry(), normalHairMat);
  ponytailMesh.castShadow = true;
  ponytailMesh.receiveShadow = true;

  // แกนชั้นในโคนหางม้าทึบสนิท (Solid Root Core) ปิดช่องว่างบริเวณโคนรัดผมและยอดหางม้าทุกมุมมอง
  const ponytailRootCore = new THREE.Mesh(new THREE.SphereGeometry(0.035, 22, 18), normalHairMat);
  ponytailRootCore.scale.set(1.06, 0.96, 1.12);
  ponytailRootCore.position.set(0.0, 0.118, -0.112);
  ponytailRootCore.castShadow = true;
  ponytailRootCore.receiveShadow = true;

  const ponytailCrownPlug = new THREE.Mesh(new THREE.SphereGeometry(0.030, 18, 14), normalHairMat);
  ponytailCrownPlug.scale.set(1.10, 0.88, 1.05);
  ponytailCrownPlug.position.set(0.0, 0.130, -0.136);
  ponytailCrownPlug.castShadow = true;
  ponytailCrownPlug.receiveShadow = true;

  const bunTieMat = new THREE.MeshStandardMaterial({ color: 0x151216, roughness: 0.72 });
  const ponytailTie = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0072, 12, 28), bunTieMat);
  ponytailTie.position.set(0.0, 0.114, -0.110);
  ponytailTie.rotation.x = Math.PI * 0.28;
  ponytailTie.castShadow = true;
  ponytailGroup.add(ponytailMesh, ponytailRootCore, ponytailCrownPlug, ponytailTie);
  normalHairGroup.add(ponytailGroup);
  headAnchor.add(normalHairGroup);

  // - ร่างหน้ากาก: ผมบ๊อบน้ำตาลเงางามรวบมวยบันต่ำ แนบกระชับศีรษะใหม่ ปิดคลุมกระหม่อมและโคนมวยทึบสนิท 100% ไร้สีเขียวทะลุ
  const maskHairTex = createRichDarkBrownHairTexture();
  const maskHairMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: maskHairTex.colorMap,
    bumpMap: maskHairTex.bumpMap,
    bumpScale: 0.0020,
    roughness: 0.33,
    metalness: 0.0,
    clearcoat: 0.30,
    clearcoatRoughness: 0.18,
    sheen: 0.50,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0x945a38)
  });

  const maskHairGroup = new THREE.Group();
  const maskCapMesh = new THREE.Mesh(createMaskFullCoverageCapGeometry(), maskHairMat);
  maskCapMesh.castShadow = true;
  maskCapMesh.receiveShadow = true;
  maskHairGroup.add(maskCapMesh);

  const maskBangsMesh = new THREE.Mesh(createMaskSideSweptBangsGeometry(), maskHairMat);
  maskBangsMesh.castShadow = true;
  maskBangsMesh.receiveShadow = true;
  maskHairGroup.add(maskBangsMesh);

  const lowBunGroup = new THREE.Group();
  lowBunGroup.position.set(0, -0.068, -0.114);
  const lowBunMesh = new THREE.Mesh(createSculptedBunGeometry(0.068, 5, 0.026), maskHairMat);
  lowBunMesh.scale.set(1.06, 0.94, 0.98);
  lowBunMesh.castShadow = true;
  lowBunMesh.receiveShadow = true;

  // แกนโคนมวยผมทึบสนิทเชื่อมเข้ากับท้ายทอยและปิดร่องด้านบนของวงผมรัดมวยไม่ให้เห็นช่องกลวงในทุกมุมกล้อง
  const lowBunRootCore = new THREE.Mesh(new THREE.SphereGeometry(0.056, 24, 18), maskHairMat);
  lowBunRootCore.scale.set(1.08, 0.92, 0.94);
  lowBunRootCore.position.set(0, 0.012, 0.032);
  lowBunRootCore.castShadow = true;
  lowBunRootCore.receiveShadow = true;

  const lowBunWrap = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.012, 12, 28), maskHairMat);
  lowBunWrap.scale.set(1.08, 0.88, 0.78);
  lowBunWrap.position.set(0, 0.007, 0.022);
  lowBunWrap.rotation.x = 0.28;
  lowBunGroup.add(lowBunMesh, lowBunRootCore, lowBunWrap);
  maskHairGroup.add(lowBunGroup);

  const maskSideHairGroup = new THREE.Group();
  const sideLockConfigs = [
    // ปอยหน้าโอบโหนกแก้มและแนวกรามใหม่อย่างกระชับ ไม่จมทะลุแก้มและไม่ลอย
    { zFrontTop: 0.048, zFrontCheek: 0.072, zFrontTip: 0.068, zBackTop: -0.012, zBackBot: 0.002, yTop: 0.104, yTip: -0.092, puffMax: 0.012, inwardCurl: 0.020 },
    // ปอยข้างปิดใบหูแนบกระชับ กลืนต่อเนื่องกับทรงผมบ๊อบด้านหลัง
    { zFrontTop: 0.018, zFrontCheek: 0.046, zFrontTip: 0.054, zBackTop: -0.086, zBackBot: -0.080, yTop: 0.106, yTip: -0.110, puffMax: 0.015, inwardCurl: 0.020 }
  ];
  for (const s of [-1, 1]) {
    for (const cfg of sideLockConfigs) {
      const lockMesh = new THREE.Mesh(createMaskCurvedSideLockGeometry(s, cfg), maskHairMat);
      lockMesh.castShadow = true;
      lockMesh.receiveShadow = true;
      maskSideHairGroup.add(lockMesh);
    }
  }
  maskHairGroup.add(maskSideHairGroup);
  maskHairGroup.visible = false;
  headAnchor.add(maskHairGroup);

  // 2D. ดวงตาทรงอัลมอนด์วางฝังในเบ้าตาลึกจริงและขอบตาโอบกระชับลูกตาเป็นธรรมชาติไม่แบนลอย:
  // ร่างปกติสีน้ำตาลธรรมชาติ -> ร่างหน้ากากสีแดงสดใสมีมิติ (Vibrant Luminous Red)
  const eyeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf9f8,
    roughness: 0.15,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06
  });
  const irisTex = getDetailedIrisTexture();
  const irisMat = new THREE.MeshPhysicalMaterial({
    color: irisColorNormal.clone(),
    map: irisTex,
    emissive: irisEmissiveNormal.clone(),
    emissiveMap: irisTex,
    roughness: 0.12,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    reflectivity: 0.96,
    ior: 1.38
  });
  const pupilCoreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const hiSoftMat = new THREE.MeshBasicMaterial({ color: 0xfff5f7, transparent: true, opacity: 0.68 });
  const linerMat = new THREE.MeshStandardMaterial({
    color: 0x06070a,
    roughness: 0.25,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
  const lashRimMat = new THREE.MeshBasicMaterial({
    color: 0x241917,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x241a18, roughness: 0.62 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    // วางลึกเข้าในเบ้าตาที่ปั้นยุบลึกจริง (z = 0.1112) เพื่อให้ลูกตาและขอบตาโอบรับเบ้าตามีมิติสมจริงไม่ลอยแบน
    eyeGroup.position.set(side * 0.0345, 0.0142, 0.1112);
    eyeGroup.rotation.y = side * 0.095;

    const eyeShapeGroup = new THREE.Group();
    eyeShapeGroup.scale.set(1.06, 0.88, 0.72);
    eyeGroup.add(eyeShapeGroup);

    const pupil = new THREE.Group();
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.0180, 28, 22), eyeWhiteMat);

    const irisCapGeo = new THREE.SphereGeometry(0.01825, 36, 18, 0, Math.PI * 2, 0, 0.48);
    irisCapGeo.rotateX(Math.PI / 2);
    const irisDisc = new THREE.Mesh(irisCapGeo, irisMat);

    const darkCoreGeo = new THREE.SphereGeometry(0.01846, 26, 12, 0, Math.PI * 2, 0, 0.205);
    darkCoreGeo.rotateX(Math.PI / 2);
    const darkCore = new THREE.Mesh(darkCoreGeo, pupilCoreMat);
    pupil.add(white, irisDisc, darkCore);

    const hiMain = new THREE.Mesh(new THREE.CircleGeometry(0.0026, 16), hiMat);
    hiMain.position.set(0.0035, 0.0037, 0.01875);
    const hiSub = new THREE.Mesh(new THREE.CircleGeometry(0.00125, 12), hiSoftMat);
    hiSub.position.set(-0.0030, -0.0024, 0.01872);

    const rLid = 0.0193;
    const lidGeo = new THREE.SphereGeometry(rLid, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.495);
    const lid = new THREE.Mesh(lidGeo, faceMat);
    lid.rotation.x = -0.50;

    const lashPts = [];
    for (let k = 0; k <= 14; k++) {
      const az = THREE.MathUtils.lerp(-side * 0.98, side * 1.02, k / 14);
      const th = 0.486 * Math.PI;
      const rr = rLid + 0.00035;
      lashPts.push(new THREE.Vector3(Math.sin(az) * Math.sin(th) * rr, Math.cos(th) * rr, Math.cos(az) * Math.sin(th) * rr));
    }
    const lashRim = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(lashPts), 18, 0.00044, 6, false),
      lashRimMat
    );
    lid.add(lashRim);

    const eyeliner = createWingedEyelinerOnLid(side, rLid, linerMat);
    lid.add(eyeliner);

    const lowerLidGeo = new THREE.SphereGeometry(0.0191, 28, 12, 0, Math.PI * 2, Math.PI * 0.530, Math.PI * 0.470);
    const lowerLid = new THREE.Mesh(lowerLidGeo, faceMat);
    lowerLid.rotation.x = 0.36;

    eyeShapeGroup.add(pupil, hiMain, hiSub, lid, lowerLid);
    return { eyeGroup, pupil, lid, lowerLid, eyeliner };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headAnchor.add(leftEye.eyeGroup, rightEye.eyeGroup);

  // คิ้วเรียวโค้งวางแนบรับสันคิ้วใหม่ (ซ่อนอัตโนมัติในร่างหน้ากาก)
  function makeBrowMesh(side) {
    const bCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.015, 0.0415, 0.1202),
      new THREE.Vector3(side * 0.0345, 0.0455, 0.1170),
      new THREE.Vector3(side * 0.051, 0.0405, 0.1072)
    ]);
    const bGeo = new THREE.TubeGeometry(bCurve, 14, 0.0028, 7, false);
    const bPos = bGeo.attributes.position;
    const pt = new THREE.Vector3(), vt = new THREE.Vector3();
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      bCurve.getPointAt(t, pt);
      const tap = t < 0.2 ? (0.55 + 0.45 * (t / 0.2)) : (1.0 - 0.65 * Math.pow((t - 0.2) / 0.8, 1.4));
      for (let j = 0; j < 8; j++) {
        const idx = i * 8 + j;
        vt.fromBufferAttribute(bPos, idx).sub(pt).multiplyScalar(tap).add(pt);
        bPos.setXYZ(idx, vt.x, vt.y, vt.z);
      }
    }
    bGeo.computeVertexNormals();
    return new THREE.Mesh(bGeo, browMat);
  }
  const browL = new THREE.Group();
  browL.position.set(-0.0345, 0.0435, 0.1165);
  const browMeshL = makeBrowMesh(-1);
  browMeshL.position.set(0.0345, -0.0435, -0.1165);
  browL.add(browMeshL);

  const browR = new THREE.Group();
  browR.position.set(0.0345, 0.0435, 0.1165);
  const browMeshR = makeBrowMesh(1);
  browMeshR.position.set(-0.0345, -0.0435, -0.1165);
  browR.add(browMeshR);
  headAnchor.add(browL, browR);

  // ริมฝีปาก 3 มิติชิ้นเดียว Morph ความหนา/ความอวบอิ่ม/สี/ความฉ่ำต่อเนื่องจากร่างปกติสู่ร่างหน้ากาก
  const maskMouthRig = buildExpressiveMaskGrinGroup(state.lipstick);
  const maskGrinGroup = maskMouthRig.group;
  maskGrinGroup.visible = true;
  maskMouthRig.updateMouthState(0.0, 0.12, 0.0, 0.0);
  headAnchor.add(maskGrinGroup);

  // 3. จุดยึดหน้ากากในมือขวา จุดจับหลังใบหู/หลังศีรษะซ้าย-ขวา และเปลือกหน้ากากหุ้มศีรษะชิ้นเดียว
  const handMaskSocket = new THREE.Group();
  handMaskSocket.position.set(-0.026, -0.088, 0.030);
  handMaskSocket.rotation.set(0.35, -1.15, 1.45);
  rig.joints.armR.hand.add(handMaskSocket);

  const leftGrabSocket = new THREE.Group();
  leftGrabSocket.position.set(0.014, -0.082, 0.008);
  rig.joints.armL.hand.add(leftGrabSocket);

  const rightGrabSocket = new THREE.Group();
  rightGrabSocket.position.set(-0.014, -0.082, 0.008);
  rig.joints.armR.hand.add(rightGrabSocket);

  const faceMaskSocket = new THREE.Group();
  faceMaskSocket.position.set(0, 0.004, 0.1312);
  headAnchor.add(faceMaskSocket);

  const chestHoldSocket = new THREE.Group();
  chestHoldSocket.position.set(0, 0.015, 0.30);
  headAnchor.add(chestHoldSocket);

  const { group: woodenMaskGroup, glowEyeMat } = buildAntiqueWoodenMask();
  root.add(woodenMaskGroup);

  const cranialShell = buildCranialMaskShell();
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

  mannequin = {
    def,
    root,
    rig,
    normAnkleY,
    maskAnkleY,
    bodySkinnedMesh,
    stockingOverlayMesh,
    nippleSkinnedMesh,
    pubicHairShellMesh,
    bodyUniforms,
    leftHandGroup: leftHandDetail.handGroup,
    rightHandGroup: rightHandDetail.handGroup,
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
    normalHairUniforms,
    ponytailGroup,
    maskHairGroup,
    maskBangsMesh,
    lowBunGroup,
    maskSideHairGroup,
    glassesGroup,
    glassFrameMat,
    glassLensMat,
    glassEdgeMat,
    leftEye,
    rightEye,
    browL,
    browR,
    maskGrinGroup,
    maskLipstickMat: maskMouthRig.maskLipstickMat,
    updateMaskMouthState: maskMouthRig.updateMouthState,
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
}

// ======================================================
// 7. ระบบ UI โปร่งโล่ง, คำพูดลอยเหนือหัวสลับซ้าย-ขวา, เมนูชุดแยกชิ้น/ทั้งหมด, หลอดอารมณ์แนวตั้งซ้าย, แผงท่าทางพับเก็บได้ และเสียงประกอบลอยด้านข้าง
// ======================================================
const ui = {
  sfxLayer: document.getElementById('sfx-layer'),
  speechLayer: document.getElementById('speech-layer'),
  leftMoodHud: document.getElementById('left-mood-hud'),
  bottomHud: document.getElementById('bottom-hud'),
  charSwitcher: document.getElementById('char-switcher'),
  formBadge: document.getElementById('form-badge'),
  moodText: document.getElementById('mood-text'),
  moodFill: document.getElementById('mood-bar-fill'),
  moodDelta: document.getElementById('mood-delta'),
  outfitDrawer: document.getElementById('outfit-drawer'),
  outfitBtnLabel: document.getElementById('outfit-btn-label'),
  outfitPiecesGrid: document.getElementById('outfit-pieces-grid'),
  btnOutfitAllOn: document.getElementById('btn-outfit-all-on'),
  btnOutfitAllOff: document.getElementById('btn-outfit-all-off'),
  actionsDrawer: document.getElementById('actions-drawer'),
  sceneDrawer: document.getElementById('scene-drawer'),
  sceneList: document.getElementById('scene-list'),
  lipstickPanel: document.getElementById('lipstick-panel'),
  btnMask: document.getElementById('btn-mask'),
  btnOutfit: document.getElementById('btn-outfit'),
  btnToggleActions: document.getElementById('btn-toggle-actions'),
  btnScene: document.getElementById('btn-scene'),
  actionBtns: document.querySelectorAll('.btn-action'),
  lipBtns: document.querySelectorAll('.lip-btn'),
  charBtns: document.querySelectorAll('.char-btn'),
  storyOverlay: document.getElementById('story-overlay'),
  storyTitle: document.getElementById('story-title'),
  storyActBadge: document.getElementById('story-act-badge'),
  btnStoryExit: document.getElementById('btn-story-exit'),
  storySpeakerBadge: document.getElementById('story-speaker-badge'),
  storyEndingTag: document.getElementById('story-ending-tag'),
  storyText: document.getElementById('story-text'),
  storyControls: document.getElementById('story-controls')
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

// แสดงคำพูดลอยเหนือหัว/ข้างศีรษะแบบสลับฝั่งซ้าย <-> ขวา ทุกครั้งที่มีประโยคใหม่
// ประโยคเก่าจะค่อยๆ ลอยขึ้นและจางหายอย่างนุ่มนวล ขณะที่ประโยคใหม่ปรากฏฝั่งตรงข้าม โดยไม่บังหน้า ผม ลำตัว หรือหลอดอารมณ์ซ้าย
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
  }, 640);
}

function showFloatingSpeech(speaker, text, delta = 0, formOverride = null) {
  if (!text || !ui.speechLayer) return;

  // ให้ข้อความเดิมที่ค้างอยู่ค่อยๆ ลอยขึ้นและจางหายอย่างนุ่มนวล
  const activeBubbles = ui.speechLayer.querySelectorAll('.speech-bubble:not(.is-exiting)');
  activeBubbles.forEach((oldEl) => dismissSpeechBubble(oldEl));

  // จำกัดไม่ให้มีบับเบิลที่กำลังจางออกสะสมเกิน 2 ชิ้น
  const allBubbles = ui.speechLayer.querySelectorAll('.speech-bubble');
  if (allBubbles.length >= 3) {
    allBubbles[0].remove();
  }

  // สลับฝั่ง ซ้าย <-> ขวา ทุกประโยคใหม่อย่างสม่ำเสมอ
  state.speechSideToggle *= -1;
  const isRight = state.speechSideToggle > 0;

  const isMaskStyle = formOverride
    ? formOverride === 'mask'
    : (speaker && speaker.includes('หน้ากาก')) || state.form === 'mask';

  const el = document.createElement('div');
  el.className = `speech-bubble ${isRight ? 'side-right' : 'side-left'}${isMaskStyle ? ' is-mask' : ''}`;

  const metaEl = document.createElement('div');
  metaEl.className = 'speech-bubble-meta';

  const speakerEl = document.createElement('span');
  speakerEl.className = 'speech-bubble-speaker';
  speakerEl.textContent = speaker || CHARACTERS[state.activeChar].label;
  metaEl.appendChild(speakerEl);

  if (delta !== 0) {
    const deltaEl = document.createElement('span');
    deltaEl.className = `speech-bubble-delta ${delta > 0 ? 'plus' : 'minus'}`;
    deltaEl.textContent = delta > 0 ? `+${delta}` : `${delta}`;
    metaEl.appendChild(deltaEl);
  }

  const textEl = document.createElement('div');
  textEl.className = 'speech-bubble-text';
  textEl.textContent = text;

  el.appendChild(metaEl);
  el.appendChild(textEl);
  ui.speechLayer.appendChild(el);

  // วัดขนาดจริงของบับเบิลหลังใส่ข้อความเพื่อคำนวณตำแหน่งไม่ให้ทับใบหน้า ทรงผม และ HUD
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const bw = el.offsetWidth || 180;
  const bh = el.offsetHeight || 64;

  const moodRect = ui.leftMoodHud
    ? ui.leftMoodHud.getBoundingClientRect()
    : { top: vh * 0.30, bottom: vh * 0.65, right: 54 };
  const topSafe = (ui.charSwitcher && ui.charSwitcher.style.display !== 'none') ? 54 : 12;
  const rightSafe = getRightHudSafeX(vw);

  const yGrowth = 0.10 * state.morphCurrent;
  const pTop = projectRootPointToScreen(0, 1.72 + yGrowth, 0, vw, vh);
  const pCenter = projectRootPointToScreen(0, 1.50 + yGrowth, 0, vw, vh);
  const pLeft = projectRootPointToScreen(-0.16, 1.52 + yGrowth, 0, vw, vh);
  const pRight = projectRootPointToScreen(0.16, 1.52 + yGrowth, 0, vw, vh);

  const headTopY = pTop ? clamp(pTop.y, topSafe + 8, vh * 0.42) : vh * 0.14;
  const headCenterY = pCenter ? clamp(pCenter.y, headTopY + 34, vh * 0.56) : vh * 0.24;
  const headLeftX = pLeft ? clamp(pLeft.x, vw * 0.22, vw * 0.48) : vw * 0.40;
  const headRightX = pRight ? clamp(pRight.x, vw * 0.52, vw * 0.78) : vw * 0.60;

  // วางด้านข้างเหนือศีรษะเมื่อมีพื้นที่ว่างพอ หรือวางชิดซ้าย/ขวาเหนือทรงผมบนจอแคบ (มือถือ)
  const besideTopY = clamp(headTopY - bh * 0.22, topSafe, Math.max(topSafe, headCenterY - bh * 0.48));
  const overlapsMoodBarY = (besideTopY + bh) > (moodRect.top - 10);
  const leftSafeBeside = overlapsMoodBarY ? Math.max(12, moodRect.right + 10) : 12;

  const leftSlotWidth = (headLeftX - 18) - leftSafeBeside;
  const rightSlotWidth = rightSafe - (headRightX + 18);

  let posX;
  let posY;

  if (!isRight && leftSlotWidth >= bw) {
    posX = clamp(headLeftX - 20 - bw, leftSafeBeside, headLeftX - 16 - bw);
    posY = besideTopY;
  } else if (isRight && rightSlotWidth >= bw) {
    posX = clamp(headRightX + 20, headRightX + 16, rightSafe - bw);
    posY = besideTopY;
  } else {
    // จอแคบหรือซูมใกล้: ยกบับเบิลลอยเหนือศีรษะและสลับชิดฝั่งซ้าย / ขวาชัดเจน ไม่บังหน้าและผม
    posY = clamp(headTopY - bh - 12, topSafe, Math.max(topSafe, Math.min(headTopY - bh - 6, moodRect.top - bh - 10)));
    const safeLeftTop = (posY + bh > moodRect.top - 8) ? Math.max(12, moodRect.right + 10) : 12;
    if (!isRight) {
      posX = clamp(Math.min(headLeftX - bw * 0.65, vw * 0.48 - bw), safeLeftTop, rightSafe - bw);
    } else {
      posX = clamp(Math.max(headRightX - bw * 0.35, vw * 0.52), safeLeftTop, rightSafe - bw);
    }
  }

  el.style.left = `${Math.round(clamp(posX, 10, Math.max(10, rightSafe - bw)))}px`;
  el.style.top = `${Math.round(clamp(posY, topSafe, Math.max(topSafe, vh - bh - 110)))}px`;

  requestAnimationFrame(() => {
    if (el.dataset.exiting !== '1') {
      el.classList.add('is-visible');
    }
  });

  const holdMs = clamp(3800 + text.length * 46, 4200, 7400);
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

function setOutfitDrawerOpen(open) {
  state.outfitDrawerOpen = !!open;
  if (state.outfitDrawerOpen) {
    if (state.actionsOpen) setActionsDrawerOpen(false);
    if (state.sceneDrawerOpen) setSceneDrawerOpen(false);
  }
  if (ui.outfitDrawer) {
    ui.outfitDrawer.classList.toggle('open', state.outfitDrawerOpen);
    ui.outfitDrawer.setAttribute('aria-hidden', state.outfitDrawerOpen ? 'false' : 'true');
  }
  if (ui.btnOutfit) {
    ui.btnOutfit.classList.toggle('open', state.outfitDrawerOpen);
    ui.btnOutfit.setAttribute('aria-expanded', state.outfitDrawerOpen ? 'true' : 'false');
  }
}

function setActionsDrawerOpen(open) {
  state.actionsOpen = !!open;
  if (state.actionsOpen) {
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (state.sceneDrawerOpen) setSceneDrawerOpen(false);
  }
  if (ui.actionsDrawer) {
    ui.actionsDrawer.classList.toggle('open', state.actionsOpen);
    ui.actionsDrawer.setAttribute('aria-hidden', state.actionsOpen ? 'false' : 'true');
  }
  if (ui.btnToggleActions) {
    ui.btnToggleActions.classList.toggle('open', state.actionsOpen);
    ui.btnToggleActions.setAttribute('aria-expanded', state.actionsOpen ? 'true' : 'false');
  }
}

function setSceneDrawerOpen(open) {
  state.sceneDrawerOpen = !!open;
  if (state.sceneDrawerOpen) {
    if (state.outfitDrawerOpen) setOutfitDrawerOpen(false);
    if (state.actionsOpen) setActionsDrawerOpen(false);
  }
  if (ui.sceneDrawer) {
    ui.sceneDrawer.classList.toggle('open', state.sceneDrawerOpen);
    ui.sceneDrawer.setAttribute('aria-hidden', state.sceneDrawerOpen ? 'false' : 'true');
  }
  if (ui.btnScene) {
    ui.btnScene.classList.toggle('open', state.sceneDrawerOpen);
    ui.btnScene.setAttribute('aria-expanded', state.sceneDrawerOpen ? 'true' : 'false');
  }
}

// รายการชิ้นส่วนชุดตามร่างปัจจุบัน (รองรับชุด Full Catsuit รัดแนบทุกสัดส่วนทั้งร่างปกติและร่างหน้ากาก)
function getActiveOutfitPieceDefs(formKey = state.form) {
  const charDef = CHARACTERS[state.activeChar];
  if (formKey === 'mask') {
    return [
      { key: 'suit', label: '🐆 บอดี้สูท' },
      { key: 'catsuit', label: '🖤 Full Catsuit' },
      { key: 'stockings', label: '🦵 ถุงน่องไนลอน' },
      { key: 'shoes', label: '👠 รองเท้าส้นสูง' }
    ];
  }
  const list = [
    { key: 'suit', label: '👙 ชุดวันพีซ' },
    { key: 'catsuit', label: '🖤 Full Catsuit' },
    { key: 'stockings', label: '🦵 ถุงน่องเต็มตัว' },
    { key: 'shoes', label: '👟 รองเท้าผ้าใบ' }
  ];
  if (charDef && charDef.hasGlasses) {
    list.push({ key: 'glasses', label: '👓 แว่นตา' });
  }
  return list;
}

function renderOutfitPiecesUI() {
  if (!ui.outfitPiecesGrid) return;
  const pieceDefs = getActiveOutfitPieceDefs(state.form);
  ui.outfitPiecesGrid.textContent = '';

  for (const item of pieceDefs) {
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
    btn.addEventListener('click', () => {
      setOutfitPiece(item.key, !state.outfitPieces[item.key], true);
    });
    ui.outfitPiecesGrid.appendChild(btn);
  }
}

function setOutfitPiece(pieceKey, isOn, emitReaction = true) {
  if (!(pieceKey in state.outfitPieces)) return;
  const nextVal = !!isOn;
  state.outfitPieces[pieceKey] = nextVal;
  // สลับชุดหลักแบบไม่ทับกันระหว่างชุดปกติ (suit) กับชุด Full Catsuit (catsuit)
  if (pieceKey === 'catsuit' && nextVal) {
    state.outfitPieces.suit = false;
  } else if (pieceKey === 'suit' && nextVal) {
    state.outfitPieces.catsuit = false;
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
    } else if (pieceKey === 'suit') {
      if (state.responses) {
        triggerInteraction(nextVal ? 'outfit_on' : 'outfit_off');
      } else {
        spawnFloatingSFX(nextVal ? 'สวบ~ ✨' : 'ฟึ่บ~!', sfxVariant);
      }
    } else if (pieceKey === 'stockings') {
      spawnFloatingSFX(nextVal ? 'สวมถุงน่อง~ ✨' : 'รูดถุงน่อง~', sfxVariant);
    } else if (pieceKey === 'shoes') {
      spawnFloatingSFX(nextVal ? 'สวมรองเท้า~ ✨' : 'ถอดรองเท้า~', sfxVariant);
    } else if (pieceKey === 'glasses') {
      spawnFloatingSFX(nextVal ? 'ใส่แว่น~ ✨' : 'ถอดแว่น~', sfxVariant);
    }
  }
}

// ถอดทั้งหมด / ใส่ทั้งหมดในปุ่มเดียว (คงสถานะต่อเนื่องข้ามการแปลงร่าง)
function setAllOutfitPieces(allOn, emitReaction = true) {
  const on = !!allOn;
  state.outfitPieces.suit = on;
  state.outfitPieces.catsuit = false;
  state.outfitPieces.stockings = on;
  state.outfitPieces.shoes = on;
  state.outfitPieces.glasses = on;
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

// เปลี่ยนสีลิปสติกฉ่ำบนโมเดลร่างหน้ากากทันทีโดยไม่รีเซ็ตท่าทาง แอนิเมชัน หรือระดับอารมณ์
function applyLipstickShade(lipKey, emitSfx = false) {
  const preset = LIPSTICK_PRESETS[lipKey];
  if (!preset) return;
  state.lipstick = lipKey;
  if (charStates[state.activeChar]) {
    charStates[state.activeChar].lipstick = lipKey;
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  ui.lipBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lip === lipKey);
  });
  if (emitSfx && state.form === 'mask' && !state.isTransforming) {
    spawnFloatingSFX('จุ๊บ~ 💋', 'sfx-mask');
  }
}

function setCustomSpeech(speaker, text, formOverride = null) {
  showFloatingSpeech(speaker, text, 0, formOverride);
  if (ui.moodDelta) ui.moodDelta.textContent = '';
}

const HELD_POSES = new Set([
  'pose_glam',
  'pose_shy',
  'pose_confident',
  'pose_tease',
  'story_plead',
  'story_cold'
]);

function updateHUD(delta = 0, customBadge = null) {
  const isMask = state.form === 'mask';

  if (customBadge) {
    ui.formBadge.textContent = customBadge;
    ui.formBadge.className = 'badge badge-transform';
  } else {
    ui.formBadge.textContent = isMask ? 'หน้ากาก' : 'ปกติ';
    ui.formBadge.className = isMask ? 'badge badge-mask' : 'badge badge-normal';
  }

  ui.btnMask.textContent = isMask ? '✨ ถอดหน้ากาก' : '🎭 สวมหน้ากาก';
  ui.btnMask.classList.toggle('active', isMask);
  ui.btnMask.disabled = state.isTransforming;

  // อัปเดตปุ่มเมนูชุดและสถานะชิ้นส่วนแต่ละชิ้นตามร่างปัจจุบัน
  const catsuitOn = !!state.outfitPieces.catsuit;
  const standardPieceDefs = getActiveOutfitPieceDefs(state.form).filter((p) => p.key !== 'catsuit');
  const totalPieces = standardPieceDefs.length;
  const onCount = standardPieceDefs.reduce((acc, item) => acc + (state.outfitPieces[item.key] ? 1 : 0), 0);
  if (ui.btnOutfit) {
    if (ui.outfitBtnLabel) {
      if (catsuitOn) ui.outfitBtnLabel.textContent = '🖤 Catsuit';
      else if (onCount === totalPieces) ui.outfitBtnLabel.textContent = '👗 ชุด';
      else if (onCount === 0) ui.outfitBtnLabel.textContent = '👗 ถอดหมด';
      else ui.outfitBtnLabel.textContent = `👗 ชุด (${onCount}/${totalPieces})`;
    }
    ui.btnOutfit.classList.toggle('catsuit-active', catsuitOn);
    ui.btnOutfit.classList.toggle('undressed', !catsuitOn && onCount < totalPieces);
  }
  renderOutfitPiecesUI();

  ui.actionBtns.forEach((b) => {
    b.disabled = state.isTransforming;
    b.classList.toggle('is-active', !!state.activePose && b.dataset.action === state.activePose);
  });
  if (ui.btnScene) {
    ui.btnScene.disabled = state.isTransforming;
  }

  // ซ่อนตัวเลือกสีลิปสติกเมื่อถอดหน้ากากกลับร่างปกติ และแสดงเฉพาะในร่างหน้ากาก
  if (ui.lipstickPanel) {
    ui.lipstickPanel.style.display = isMask && !state.isTransforming ? 'flex' : 'none';
  }
  ui.lipBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.lip === state.lipstick);
  });

  // หลอดอารมณ์แนวตั้งด้านซ้าย (0–100 เติมจากล่างขึ้นบน)
  ui.moodText.textContent = `${state.mood}`;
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

  if (ui.moodDelta) {
    if (delta > 0) {
      ui.moodDelta.textContent = `+${delta}`;
      ui.moodDelta.className = 'mood-delta plus';
    } else if (delta < 0) {
      ui.moodDelta.textContent = `${delta}`;
      ui.moodDelta.className = 'mood-delta minus';
    } else {
      ui.moodDelta.textContent = '';
    }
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

  const nextAnim = picked.animation || 'idle';
  state.currentAnim = nextAnim;
  state.activePose = HELD_POSES.has(nextAnim) ? nextAnim : null;
  state.animTimer = 0;
  state.animDuration = 2.6;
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
    outfitPieces: { ...state.outfitPieces }
  };

  state.activeChar = charId;
  const saved = charStates[charId] || {
    form: 'normal',
    mood: 50,
    lipstick: 'red',
    outfitPieces: createDefaultOutfitPieces()
  };
  state.form = saved.form;
  state.mood = saved.mood;
  state.lipstick = saved.lipstick || 'red';
  state.outfitPieces = saved.outfitPieces
    ? { ...createDefaultOutfitPieces(), ...saved.outfitPieces }
    : createDefaultOutfitPieces();
  state.morphCurrent = saved.form === 'mask' ? 1 : 0;
  state.faceMorphCurrent = saved.form === 'mask' ? 1 : 0;
  state.browsHidden = saved.form === 'mask';
  state.glassesOpacity = saved.form === 'mask' ? 0 : 1;
  state.maskBlendToFace = saved.form === 'mask' ? 1 : 0;
  state.shellPeelBackToFront = 0;
  state.shellSnapToFront = 0;
  state.maskPeelPhi = 1.25;
  state.activePose = null;
  state.currentAnim = 'idle';
  state.expression = saved.form === 'mask' ? 'smirk' : 'neutral';

  buildCharacter(charId);
  applyLipstickShade(state.lipstick, false);
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);

  ui.charBtns.forEach((b) => b.classList.toggle('active', b.dataset.char === charId));
  const formName = state.responses?.[charId]?.[state.form]?.name || CHARACTERS[charId].label;
  const greetText = state.form === 'mask'
    ? 'เรียกหาฉันเหรอจ๊ะ? พร้อมสนุกกันต่อแล้วล่ะ~'
    : 'สวัสดีค่ะ มีอะไรให้ฉันช่วยหรือเปล่าคะ?';
  showFloatingSpeech(formName, greetText, 0, state.form);
  updateHUD(0);
}

// ฟังก์ชันกลางสำหรับเริ่มแอนิเมชันสวม/ถอดหน้ากาก 3 มิติจริง (ใช้ร่วมกันทั้งโหมดปกติและโหมดฉากละคร)
function startMaskTransformation(dir, opts = {}) {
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
    state.transformMode = forceTransformMode || (state.mood <= 45 ? 'resist' : 'willing');
    const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
    const liftLine = startLine || (state.transformMode === 'resist'
      ? charDef.transformBeats.liftResist
      : charDef.transformBeats.liftWilling);
    setCustomSpeech(normalName, liftLine, 'normal');
    spawnFloatingSFX(startSfx || charDef.transformSfx.lift, 'sfx-accent');
    updateHUD(0, 'สวม');
  } else {
    const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;
    setCustomSpeech(maskName, startLine || charDef.transformBeats.peelStart, 'mask');
    spawnFloatingSFX(startSfx || charDef.transformSfx.peelStart, 'sfx-accent');
    updateHUD(0, 'ถอด');
  }
  return true;
}

// ======================================================
// 9. ระบบฉากละครแบบโต้ตอบ (Interactive Drama Story Engine)
// ======================================================
const STORY_SPEAKER_STYLES = {
  narrator: { label: '📖 ผู้บรรยาย', cls: 'speaker-narrator' },
  villain: { label: '🕶️ คนร้าย', cls: 'speaker-villain' },
  husband: { label: '💔 สามี', cls: 'speaker-husband' },
  friend: { label: '🧑 เพื่อนสนิทชาย', cls: 'speaker-friend' },
  normal: { label: '👓 เธอ (ร่างปกติ)', cls: 'speaker-normal' },
  mask: { label: '🎭 เธอ (ร่างหน้ากาก)', cls: 'speaker-mask' }
};

const STORY_SCENES = [
  {
    id: 'ep1_hostage_mask',
    title: 'ตอนที่ 1: ตัวประกันแลกหน้ากาก',
    description: 'คนร้ายจับสามีเป็นตัวประกัน แลกกับเธอต้องยอมเสียสละสวมหน้ากาก — เลือกเส้นทางของเหตุการณ์ได้เอง',
    initialForm: 'normal',
    startNode: 'n01_intro',
    nodes: {
      n01_intro: {
        act: 'องก์ 1 • วิกฤตตัวประกัน',
        speaker: 'narrator',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'กึก! 🔪',
        text: 'โกดังร้างกลางดึก... คนร้ายจับตัวสามีสุดที่รักของเธอมัดไว้เป็นตัวประกัน แล้วยื่นหน้ากากไม้ลึกลับสีหม่นมาตรงหน้าเธอ',
        next: 'n02_villain_demand'
      },
      n02_villain_demand: {
        act: 'องก์ 1 • วิกฤตตัวประกัน',
        speaker: 'villain',
        pose: 'story_plead',
        expression: 'plead',
        text: '“อยากให้สามีแกมีชีวิตรอดไหมล่ะ? แค่หยิบหน้ากากนั่นมาสวมซะ... ไม่อย่างนั้นหมอนี่ไม่รอดคืนนี้แน่!”',
        next: 'n03_husband_warn'
      },
      n03_husband_warn: {
        act: 'องก์ 1 • วิกฤตตัวประกัน',
        speaker: 'husband',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'อย่า!! 💔',
        text: '“อย่าสวมมันนะที่รัก! หนีไปเถอะ... ผมยอมตายดีกว่าเห็นคุณต้องตกเป็นเหยื่อของมัน!”',
        next: 'n04_choice_act1'
      },
      n04_choice_act1: {
        act: 'องก์ 1 • ทางเลือกที่ 1',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        text: 'เธอน้ำตาคลอ หัวใจแทบสลายเพราะรักสามีมากเกินกว่าจะปล่อยให้เขาเป็นอะไรไป... เธอจะทำอย่างไรดี?',
        choices: [
          { label: '🥺 อ้อนวอนคนร้าย ขอร้องให้ปล่อยสามีไปก่อน', target: 'n05a_plead' },
          { label: '💔 ยอมเสียสละทันที — "ปล่อยเขาไป ฉันจะสวมเอง!"', target: 'n05b_sacrifice' }
        ]
      },
      n05a_plead: {
        act: 'องก์ 1 • คำอ้อนวอน',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'ฮึก... 💧',
        text: '“ได้โปรดเถอะค่ะ... ปล่อยสามีฉันไปนะ ฉันยอมทำทุกอย่าง ขอแค่อย่าทำร้ายเขาเลย!”',
        next: 'n05a_villain_laugh'
      },
      n05a_villain_laugh: {
        act: 'องก์ 1 • คำขู่',
        speaker: 'villain',
        pose: 'pose_shy',
        expression: 'plead',
        sfx: 'หึ!! ⚡',
        text: '“หึ! ถ้ารักมันมากขนาดนั้นก็พิสูจน์สิ... สวมหน้ากากเดี๋ยวนี้ ก่อนที่ฉันจะหมดความอดทน!”',
        next: 'n06_before_mask'
      },
      n05b_sacrifice: {
        act: 'องก์ 1 • การเสียสละ',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'plead',
        sfx: 'ตึกตัก! 💔',
        text: '“อย่ายุ่งกับเขานะ! ฉันยอมทุกอย่างแล้ว... แค่รับปากว่าจะไว้ชีวิตเขา ฉันจะสวมหน้ากากให้คุณเดี๋ยวนี้!”',
        next: 'n06_before_mask'
      },
      n06_before_mask: {
        act: 'องก์ 2 • เสียสละสวมหน้ากาก',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'รักนะคะ... 💕',
        text: 'เธอหันไปมองสามีด้วยสายตาที่เปี่ยมด้วยความรักเป็นครั้งสุดท้าย “ไม่ว่าอะไรจะเกิดขึ้น ฉันรักคุณที่สุดนะคะ...” ก่อนยกหน้ากากขึ้นแนบใบหน้า',
        next: 'n07_transform_on'
      },
      n07_transform_on: {
        act: 'องก์ 2 • หน้ากากกลืนกินจิตใจ',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'resist',
        startLine: 'เพื่อคุณ... ฉันยอมสวมมันแล้วนะ... อึก!',
        startSfx: 'หมับ!! 🎭',
        text: 'พลังสีเขียวลึกลับระเบิดแผ่ซ่านกลืนกินสติสัมปชัญญะของเธอ... ความอ่อนโยนและความรักทั้งหมดค่อยๆ ถูกบิดเบือนจนเยือกเย็น!',
        next: 'n08_awakened'
      },
      n08_awakened: {
        act: 'องก์ 3 • หัวใจที่แปรเปลี่ยน',
        speaker: 'mask',
        pose: 'story_cold',
        expression: 'cold',
        sfx: 'หึ... ❄️',
        text: 'เธอลืมตาแดงก่ำขึ้นช้าๆ แววตาอ่อนโยนมลายหายไปสิ้น “น่าสมเพชจัง... เมื่อกี้ฉันร้องไห้ให้ผู้ชายอ่อนแอแบบนั้นจริงๆ เหรอ?”',
        next: 'n09_husband_shock'
      },
      n09_husband_shock: {
        act: 'องก์ 3 • หัวใจที่แปรเปลี่ยน',
        speaker: 'husband',
        pose: 'story_cold',
        expression: 'cold',
        sfx: 'ตะลึง!!',
        text: '“ทะ...ที่รัก?! สายตาเย็นชาแบบนั้นมันอะไรกัน... นี่ผมสามีของคุณนะ คุณจำผมไม่ได้เหรอ?!”',
        next: 'n10_choice_act3'
      },
      n10_choice_act3: {
        act: 'องก์ 3 • ทางเลือกที่ 2',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'cold',
        text: 'เธอปรายตามองสามีราวกับคนแปลกหน้าไร้ค่า แล้วหันไปสบตากับคนร้ายที่ยืนยิ้มเยาะอย่างพึงพอใจ... เธอจะทำอย่างไรต่อ?',
        choices: [
          { label: '❄️ พูดจาเย็นชาตัดเยื่อใยใส่สามีอย่างเลือดเย็น', target: 'n11a_cold_reject' },
          { label: '💋 หันไปอ้อนยั่วยวนคนร้าย ประกาศว่าอยากเป็นของเขา', target: 'n11b_seduce_villain' }
        ]
      },
      n11a_cold_reject: {
        act: 'องก์ 3 • ตัดเยื่อใย',
        speaker: 'mask',
        pose: 'story_cold',
        expression: 'cold',
        sfx: 'เชอะ! ❄️',
        text: '“หุบปากสักทีเถอะน่า เห็นแล้วรำคาญลูกตา... ชีวิตจืดชืดกับนายมันจบไปแล้ว ตอนนี้ฉันอยากเป็นของคนที่เหนือกว่าอย่างเขาต่างหาก”',
        next: 'n12_villain_pleased'
      },
      n11b_seduce_villain: {
        act: 'องก์ 3 • ยอมเป็นของคนร้าย',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 💋',
        text: 'เธอเอียงตัวเข้าไปชิดคนร้ายแล้วยิ้มเย้ายวน “ขอบคุณนะคะที่ปลดปล่อยฉัน... คืนนี้ฉันอยากเป็นของคุณแล้ว ส่วนผู้ชายคนนั้น ฉันไม่ต้องการอีกต่อไป~”',
        next: 'n12_villain_pleased'
      },
      n12_villain_pleased: {
        act: 'องก์ 3 • ผู้ชนะชั่วคราว',
        speaker: 'villain',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ฮ่าๆๆ! ⚡',
        text: '“ฮ่าๆๆ! ยอดเยี่ยม! ดูสิไอ้หน้าโง่... เมียแกรักแกนักหนา สุดท้ายก็ยอมทิ้งแกมาเป็นของฉันเอง!”',
        next: 'n13_choice_climax'
      },
      n13_choice_climax: {
        act: 'องก์ 4 • จุดพลิกผัน',
        speaker: 'husband',
        pose: 'pose_confident',
        expression: 'smirk',
        sfx: 'ตื่นสิ!! 💔',
        text: 'สามีดิ้นจนเชือกหลุดออกแล้วตะโกนสุดเสียง “ไม่จริง! ลึกๆ ข้างในคุณยังรักผมอยู่! ได้โปรดตื่นขึ้นมาเถอะที่รัก!” — เหตุการณ์จะพลิกผันอย่างไร?',
        choices: [
          { label: '⚡ สามีพุ่งฝ่าคนร้ายเข้ามากระชากหน้ากากออกจากหน้าเธอ', target: 'n14a_husband_pull', flag: { ending: 'A' } },
          { label: '✨ เสียงของสามีปลุกจิตใต้สำนึก เธอฝืนบังคับมือตัวเองลอกหน้ากากออก', target: 'n14b_self_break', flag: { ending: 'B' } },
          { label: '😈 เธอแกล้งคลอเคลียให้คนร้ายชะล่าใจ เปิดช่องให้สามีเข้าปลดหน้ากาก', target: 'n14c_lure_guard', flag: { ending: 'C' } }
        ]
      },
      n14a_husband_pull: {
        act: 'องก์ 4 • ช่วงชิงหน้ากาก',
        speaker: 'narrator',
        pose: 'story_cold',
        expression: 'cold',
        sfx: 'หมับ!! 💥',
        text: '“ผมจะไม่ยอมเสียคุณไปเด็ดขาด!” สามีพุ่งชนคนร้ายจนเสียหลัก ก่อนรีบคว้าขอบหน้ากากสีเขียวบนศีรษะเธอแล้วออกแรงดึง!',
        next: 'n15_transform_off'
      },
      n14b_self_break: {
        act: 'องก์ 4 • ฝืนคำสาปด้วยรัก',
        speaker: 'mask',
        pose: 'pose_shy',
        expression: 'plead',
        sfx: 'อึก...!! ✨',
        text: 'รอยยิ้มเย็นชาของเธอสั่นระริก เสียงเรียกของสามีดังก้องทะลุความมืดในใจ “มะ...ไม่... เสียงนั้น... ฉัน...ต้องถอดมันออกเดี๋ยวนี้!!”',
        next: 'n15_transform_off'
      },
      n14c_lure_guard: {
        act: 'องก์ 4 • จังหวะเผลอ',
        speaker: 'narrator',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'ผัวะ! 💥',
        text: 'คนร้ายหลงใหลจนเผลอวางอาวุธลง ทันใดนั้นสามีก็พุ่งเข้าผลักคนร้ายล้มคว่ำแล้วรีบเอื้อมมือมาลอกหน้ากากออกจากใบหน้าเธอทันที!',
        next: 'n15_transform_off'
      },
      n15_transform_off: {
        act: 'องก์ 5 • ปลดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'อ๊าา!! อย่าดึงนะ... มะ...ไม่... หยุด!!',
        startSfx: 'แคว่ก!! ✨',
        text: 'หน้ากากสีเขียวถูกดึงยืดลอกจากท้ายทอยข้ามใบหน้าจนดีดหลุดออกเป็นแผ่นไม้ร่วงลงพื้น แสงสว่างแห่งสติกลับคืนมา!',
        next: 'n16_return_normal'
      },
      n16_return_normal: {
        act: 'องก์ 5 • กลับมาเป็นคนเดิม',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'ฮึก... 💧',
        text: 'เธอกะพริบตาหอบหายใจ แววตาอ่อนโยนและอบอุ่นกลับคืนมาเต็มเปี่ยม “คะ...คุณคะ! เมื่อกี้ฉันพูดอะไรเย็นชาออกไปใช่ไหม... ฉันขอโทษ ฉันไม่ได้อยากเป็นของมันเลยนะ!”',
        nextByFlag: 'ending',
        nextMap: {
          A: 'n17_end_a',
          B: 'n17_end_b',
          C: 'n17_end_c'
        },
        next: 'n17_end_a'
      },
      n17_end_a: {
        act: 'จบบริบูรณ์',
        speaker: 'husband',
        pose: 'pose_shy',
        expression: 'neutral',
        sfx: 'กอดแน่น~ 💖',
        endingTitle: '💖 ตอนจบ A: อ้อมกอดที่ดึงเธอกลับมา',
        isEnding: true,
        text: 'สามีโผเข้ากอดเธอแน่น “ไม่เป็นไรเลยที่รัก ผมรู้ว่านั่นไม่ใช่ตัวคุณ... แค่คุณกลับมาเป็นคนเดิมอย่างปลอดภัยก็พอแล้ว” ทั้งสองจับมือกันหนีออกจากโกดังไปได้สำเร็จ',
      },
      n17_end_b: {
        act: 'จบบริบูรณ์',
        speaker: 'husband',
        pose: 'pose_shy',
        expression: 'smirk',
        sfx: 'วิ้งง~ 🌟',
        endingTitle: '🌟 ตอนจบ B: รักแท้เหนือคำสาป',
        isEnding: true,
        text: 'สามีประคองเธอขึ้นด้วยน้ำตาแห่งความดีใจ “แม้แต่พลังหน้ากากก็เอาชนะความรักของคุณไม่ได้... คุณกลับมาหาผมด้วยตัวเองเลยนะที่รัก!” ทั้งสองประคองกันกลับบ้านอย่างปลอดภัย',
      },
      n17_end_c: {
        act: 'จบบริบูรณ์',
        speaker: 'husband',
        pose: 'pose_shy',
        expression: 'smirk',
        sfx: 'รอดแล้ว! 🔥',
        endingTitle: '🔥 ตอนจบ C: พลิกวิกฤตคืนหัวใจ',
        isEnding: true,
        text: 'ขณะคนร้ายยังคงมึนงง สามีคว้ามือเธอแน่น “ผมเกือบคิดว่าเสียคุณไปแล้ว... ขอบคุณที่กลับมาเป็นคนเดิมนะที่รัก!” ทั้งสองรีบวิ่งหนีพ้นอันตรายไปด้วยกัน',
      }
    }
  },
  {
    id: 'ep2_bestfriend_secret',
    title: 'ตอนที่ 2: ความลับหลังเลิกงาน',
    description: 'เพื่อนสนิทชายหลอกให้ลองสวมหน้ากาก เธอโกหกสามีว่าทำงานอยู่ก่อนกลายร่างและหวั่นไหว — เลือกถอดหน้ากากตอนไหนก็ได้ (ไม่บังคับถอด)',
    initialForm: 'normal',
    startNode: 'e2_01_intro',
    nodes: {
      e2_01_intro: {
        act: 'องก์ 1 • คำชวนหลังเลิกงาน',
        speaker: 'narrator',
        pose: 'pose_shy',
        expression: 'neutral',
        text: 'ช่วงค่ำหลังเลิกงาน เพื่อนสนิทชายชวนเธอแวะมาที่ห้องพัก ก่อนหยิบหน้ากากไม้แปลกตาออกมาอ้างว่าเป็นของสะสมโบราณที่แค่ลองสวมจะช่วยให้หายเครียดและมั่นใจขึ้น',
        next: 'e2_02_friend_trick'
      },
      e2_02_friend_trick: {
        act: 'องก์ 1 • คำชวนหลังเลิกงาน',
        speaker: 'friend',
        pose: 'pose_shy',
        expression: 'neutral',
        sfx: 'ลองดูสิ~',
        text: '“จริงนะ! หน้ากากนี่มันพิเศษมาก แค่ลองสวมแป๊บเดียวจะรู้สึกเหมือนได้ปลดปล่อยความเหนื่อยล้าเลย เธอลองสวมให้ฉันดูหน่อยสิ รับรองไม่อันตรายหรอก”',
        next: 'e2_03_doubt'
      },
      e2_03_doubt: {
        act: 'องก์ 1 • ไม่เชื่อคำหลอกล่อ',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'neutral',
        sfx: 'หืมม? 🤔',
        text: '“ตลกน่า... หน้ากากไม้ธรรมดาแบบนี้จะมีพลังอะไรได้ยังไง ฉันไม่เชื่อนายหรอกนะ อย่ามาหลอกกันเล่นเป็นเด็กๆ เลย”',
        next: 'e2_04_phone_call'
      },
      e2_04_phone_call: {
        act: 'องก์ 1 • สายเรียกเข้าจากสามี',
        speaker: 'narrator',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ครืดด~ 📱',
        text: 'ระหว่างกำลังเถียงกัน มือถือของเธอก็ดังขึ้น — หน้าจอโชว์ชื่อสามีที่โทรมาถามว่าเธอจะกลับถึงบ้านกี่โมง เธอลังเลครู่หนึ่งก่อนกดรับสาย...',
        next: 'e2_05_lie_husband'
      },
      e2_05_lie_husband: {
        act: 'องก์ 1 • คำโกหกเล็กๆ',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'โกหก... 💧',
        text: '“ฮัลโหลคะที่รัก... คืนนี้ฉันน่าจะกลับบ้านช้าหน่อยนะคะ พอดีที่ออฟฟิศมีงานด่วนต้องนั่งเคลียร์ให้เสร็จ อย่าเพิ่งรอเลยนะคะ...” เธอวางสายลงทั้งที่ในใจแอบรู้สึกผิด',
        next: 'e2_06_choice_try'
      },
      e2_06_choice_try: {
        act: 'องก์ 1 • ทดลองสวมหน้ากาก',
        speaker: 'friend',
        pose: 'pose_shy',
        expression: 'shy',
        text: 'เพื่อนสนิทชายยิ้มมุมปากแล้วยื่นหน้ากากไม้เข้ามาใกล้อีกครั้ง “ไหนๆ ก็บอกสามีไปแล้วว่าจะกลับช้า... ลองสวมเล่นๆ ดูสักนาทีเถอะน่า แค่แป๊บเดียวเอง”',
        choices: [
          { label: '🙄 "ก็ได้ๆ สวมให้ดูแป๊บเดียวนะ จะได้เลิกตื๊อสักที"', target: 'e2_07_transform_on' },
          { label: '😳 "ถ้ารู้สึกแปลกๆ ฉันจะรีบถอดออกทันทีเลยนะ"', target: 'e2_07_transform_on' }
        ]
      },
      e2_07_transform_on: {
        act: 'องก์ 2 • กลายร่างเป็นสาวหน้ากาก',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'willing',
        startLine: 'แค่ลองแป๊บเดียวนะ... อ๊ะ! ทำไมหน้ากากมันอุ่นจัง...',
        startSfx: 'วูบบบ~ 🎭',
        transformBeats: {
          beat1: 'เดี๋ยวก่อนสิ! ทำไมมันดูดแนบเข้าหน้าฉันเองล่ะ...!',
          beat2: 'อ๊า... มันกำลังหุ้มไปทั่วหัวเลย... แต่ทำไมรู้สึกดีแปลกๆ ล่ะเนี่ย!',
          beat3: 'อึก... ใจเต้นแรงจนแทบระเบิดแล้ว... ร่างกายฉันกำลังเปลี่ยนไป!',
          beat4: 'ว้าว... นี่ฉันเปลี่ยนไปเป็นคนละคนเลยเหรอเนี่ย รู้สึกมั่นใจสุดๆ ไปเลย~'
        },
        text: 'ทันทีที่หน้ากากไม้แนบใบหน้า พลังสีเขียวลึกลับก็ห่อหุ้มร่างของเธอ... สาวเนิร์ดขี้อายแปรเปลี่ยนเป็นหญิงสาวร่างหน้ากากสุดเย้ายวนและเปี่ยมเสน่ห์!',
        next: 'e2_08_transformed'
      },
      e2_08_transformed: {
        act: 'องก์ 3 • ร่างหน้ากาก',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ปิ๊งง~ 💚',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เธอลูบแก้มสีเขียวด้านของตัวเองแล้วหัวเราะแผ่วๆ “ว้าว... นายไม่ได้โกหกแฮะ รู้สึกดีชะมัดเลย เหมือนปลดล็อกอีกตัวตนของฉันออกมาเลยนะเนี่ย~”',
        next: 'e2_09_confession'
      },
      e2_09_confession: {
        act: 'องก์ 3 • คำสารภาพรัก',
        speaker: 'friend',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ตึกตัก!! 💓',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เพื่อนสนิทชายจ้องเธอตาไม่กะพริบก่อนก้าวเข้ามาคว้ามือเธอไว้แน่น “ความจริงที่ฉันหลอกให้เธอลองสวม... เพราะฉันแอบรักเธอมานานแล้ว ตั้งแต่ก่อนเธอแต่งงานด้วยซ้ำ! คืนนี้อยู่กับฉันได้ไหม?”',
        next: 'e2_10_waver'
      },
      e2_10_waver: {
        act: 'องก์ 3 • หัวใจที่หวั่นไหว',
        speaker: 'mask',
        pose: 'pose_shy',
        expression: 'seductive',
        sfx: 'หวั่นไหว... 💘',
        canUnmaskNow: 'e2_unmask_early',
        text: 'หัวใจภายใต้หน้ากากเต้นรัวแรงกว่าที่เคย ความยับยั้งชั่งใจค่อยๆ เลือนหายไปกับความตื่นเต้น... สายตาจริงจังของเพื่อนสนิทตรงหน้าทำให้เธอหวั่นไหวอย่างหนัก',
        next: 'e2_11_choice_waver'
      },
      e2_11_choice_waver: {
        act: 'องก์ 3 • ทางเลือกในร่างหน้ากาก',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เธอจะตอบสนองต่อคำสารภาพรักของเพื่อนสนิทอย่างไร? (ระหว่างอยู่ในร่างหน้ากาก สามารถเลือกสวมต่อหรือกดถอดหน้ากากตอนไหนก็ได้)',
        choices: [
          { label: '💋 สวมหน้ากากต่อ — ยอมรับความหวั่นไหวและขยับเข้าไปใกล้เขา', target: 'e2_12a_closer' },
          { label: '😏 สวมหน้ากากต่อ — แกล้งหยอกล้อเล่นเกมหัวใจกับเขาต่อ', target: 'e2_12b_tease' },
          { label: '✨ ตัดสินใจถอดหน้ากากตอนนี้เลย เพื่อดึงสติกลับมา', target: 'e2_unmask_early' }
        ]
      },
      e2_12a_closer: {
        act: 'องก์ 4 • ปล่อยใจตามอารมณ์',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 💋',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เธอเอียงตัวเข้าไปชิดเขาแล้วกระซิบแผ่วๆ “ร้ายนักนะ... หลอกฉันมาเพื่อสารภาพรักแบบนี้ ถ้าเป็นฉันคนเดิมคงรีบหนีกลับไปแล้ว แต่ตอนนี้... ฉันไม่อยากหนีเลยล่ะ~”',
        next: 'e2_13_husband_ring'
      },
      e2_12b_tease: {
        act: 'องก์ 4 • เกมหัวใจ',
        speaker: 'mask',
        pose: 'pose_confident',
        expression: 'smirk',
        sfx: 'ฮิๆ~ 💚',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เธอยิ้มมุมปากอย่างมีเสน่ห์ “แอบรักฉันมานานขนาดนั้นเชียว? งั้นคืนนี้ลองพิสูจน์ให้ฉันเห็นหน่อยสิ ว่านายทำให้ฉันลืมคนทางบ้านได้จริงหรือเปล่า~”',
        next: 'e2_13_husband_ring'
      },
      e2_13_husband_ring: {
        act: 'องก์ 4 • ข้อความจากสามี',
        speaker: 'husband',
        pose: 'pose_glam',
        expression: 'cold',
        sfx: 'ติ๊ง~ 📱',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'ทันใดนั้นมือถือบนโต๊ะก็สว่างขึ้น — ข้อความจากสามีเด้งขึ้นมา: “ทำงานเหนื่อยไหมที่รัก? ผมอุ่นกับข้าวรออยู่นะ กลับถึงบ้านเมื่อไหร่บอกผมด้วย”',
        next: 'e2_14_choice_night'
      },
      e2_14_choice_night: {
        act: 'องก์ 4 • การตัดสินใจคืนนี้',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เพื่อนสนิทชายมองเธออย่างรอคอย ขณะหน้าจอมือถือจากสามียังสว่างอยู่... เธอจะเลือกสวมหน้ากากต่อไปหรือถอดออกในตอนนี้?',
        choices: [
          { label: '🖤 คว่ำหน้าจอมือถือและสวมหน้ากากต่อทั้งคืน — เลือกอยู่กับเพื่อนสนิท', target: 'e2_end_stay_mask' },
          { label: '🎭 สวมหน้ากากต่ออีกพัก แล้วค่อยกลับบ้านทั้งที่ยังสวมหน้ากาก', target: 'e2_end_mask_home' },
          { label: '✨ รู้สึกผิดต่อสามี — ตัดสินใจถอดหน้ากากออกเดี๋ยวนี้', target: 'e2_unmask_mid' }
        ]
      },
      e2_unmask_early: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'พอแล้ว... ฉันจะปล่อยให้ตัวเองหวั่นไหวไปมากกว่านี้ไม่ได้!',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'อึก... อย่าดึงรั้งสิ... ฉันต้องกลับเป็นคนเดิมเดี๋ยวนี้!',
          reveal: 'ฟู่วว... กลับมาเป็นตัวเองสักที ใจเต้นรัวไม่หายเลย!'
        },
        text: 'เธอตัดสินใจดึงขอบหน้ากากสีเขียวลอกออกจากท้ายทอยก่อนที่ความหวั่นไหวจะพาให้ทุกอย่างเลยเถิด...',
        next: 'e2_end_unmask_early'
      },
      e2_unmask_mid: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'อึก... ข้อความของสามี... ฉันต้องถอดมันออกเดี๋ยวนี้!',
        startSfx: 'แคว่ก!! 💧',
        transformBeats: {
          peelPull: 'อ๊า... รู้สึกผิดจัง... รีบหลุดออกไปสักทีสิ!',
          reveal: 'แฮ่ก... เกือบไปแล้ว... ฉันต้องรีบกลับบ้านหาสามี!'
        },
        text: 'เธอรีบลอกหน้ากากสีเขียวออกจากใบหน้า ความรู้สึกผิดชอบชั่วดีและความรักต่อสามีถาโถมกลับมาเต็มหัวใจ',
        next: 'e2_end_unmask_mid'
      },
      e2_end_stay_mask: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 🖤',
        endingTitle: '🖤 ตอนจบ A: ค่ำคืนต้องห้ามในร่างหน้ากาก',
        isEnding: true,
        text: 'เธอกดคว่ำหน้าจอมือถือลงแล้วหันมายิ้มเย้ายวนให้เพื่อนสนิทชาย “คืนนี้ฉันไม่รีบกลับหรอกจ้ะ... และฉันก็ยังไม่คิดจะถอดหน้ากากนี้ด้วย~” เธอปล่อยใจไปกับความหวั่นไหวในร่างหน้ากากจนสุดทาง'
      },
      e2_end_mask_home: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'วิ้งง~ 🎭',
        endingTitle: '🎭 ตอนจบ B: เสน่ห์ลับที่ยังไม่ยอมถอด',
        isEnding: true,
        text: 'เธอยิ้มขี้เล่นให้เพื่อนสนิท “คืนนี้สนุกมากเลยนะ แต่ฉันต้องแวะกลับไปหาสามีหน่อย... แต่ขอบอกไว้ก่อนว่าฉันยังไม่ถอดหน้ากากนี้หรอก ไว้เจอกันใหม่นะสุดหล่อ~”'
      },
      e2_end_unmask_early: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฉ่าา~ 💚',
        endingTitle: '💚 ตอนจบ C: ดึงสติกลับทันเวลา',
        isEnding: true,
        text: 'เมื่อหน้ากากหลุดออก เธอหน้าแดงก่ำและรีบถอยห่าง “มะ...เมื่อกี้ฉันเกือบเผลอใจไปแล้วนะ! ขอโทษด้วยนะ แต่ฉันรักสามีของฉัน... ฉันต้องรีบกลับบ้านแล้วล่ะ!”'
      },
      e2_end_unmask_mid: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        sfx: 'ฮึก... 💔',
        endingTitle: '💔 ตอนจบ D: ความลับที่เกือบเลยเถิด',
        isEnding: true,
        text: 'เธอกอดอกหอบหายใจด้วยหัวใจเต้นรัวหลังหน้ากากหลุดออก “เกือบไปแล้ว... ถ้าข้อความของสามีไม่เด้งขึ้นมา ฉันคงเผลอใจไปจริงๆ แน่... เรื่องคืนนี้เก็บเป็นความลับระหว่างเรานะ ฉันต้องรีบกลับไปหาเขาแล้ว!”'
      }
    }
  }
];

function renderSceneList() {
  if (!ui.sceneList) return;
  ui.sceneList.textContent = '';
  for (const sc of STORY_SCENES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scene-episode-btn';

    const info = document.createElement('div');
    info.className = 'scene-ep-info';

    const titleEl = document.createElement('span');
    titleEl.className = 'scene-ep-title';
    titleEl.textContent = `🎭 ${sc.title}`;

    const descEl = document.createElement('span');
    descEl.className = 'scene-ep-desc';
    descEl.textContent = sc.description;

    info.appendChild(titleEl);
    info.appendChild(descEl);

    const playEl = document.createElement('span');
    playEl.className = 'scene-ep-play';
    playEl.textContent = '▶ เริ่มแสดง';

    btn.appendChild(info);
    btn.appendChild(playEl);
    btn.addEventListener('click', () => startStoryScene(sc.id));
    ui.sceneList.appendChild(btn);
  }
}

function forceSetCharacterForm(targetForm) {
  const isMask = targetForm === 'mask';
  state.form = isMask ? 'mask' : 'normal';
  if (charStates[state.activeChar]) {
    charStates[state.activeChar].form = state.form;
  }
  state.morphCurrent = isMask ? 1 : 0;
  state.faceMorphCurrent = isMask ? 1 : 0;
  state.browsHidden = isMask;
  state.glassesOpacity = isMask ? 0 : 1;
  state.maskBlendToFace = isMask ? 1 : 0;
  state.shellVisible = false;
  state.shellWoodGrow = 0;
  state.shellRubberInfuse = 0;
  state.shellPeelBackToFront = 0;
  state.shellSnapToFront = 0;
  state.maskPeelPhi = 1.25;
  magicLight.intensity = 0;
  clearSwirlEffects();
  if (mannequin && mannequin.woodenMaskGroup) {
    mannequin.woodenMaskGroup.visible = !isMask;
    mannequin.woodenMaskGroup.scale.setScalar(1);
    mannequin.glowEyeMat.opacity = 0;
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  updateHUD(0);
}

function startStoryScene(sceneId) {
  if (state.isTransforming) return;
  const sc = STORY_SCENES.find((s) => s.id === sceneId);
  if (!sc) return;

  setOutfitDrawerOpen(false);
  setActionsDrawerOpen(false);
  setSceneDrawerOpen(false);

  // เคลียร์บับเบิลคำพูดเดิมเพื่อเปิดเวทีละครให้โปร่งโล่ง
  if (ui.speechLayer) {
    ui.speechLayer.querySelectorAll('.speech-bubble').forEach((el) => dismissSpeechBubble(el));
  }

  state.story.active = true;
  state.story.sceneId = sc.id;
  state.story.nodeId = sc.startNode;
  state.story.flags = {};

  if (sc.initialForm && state.form !== sc.initialForm) {
    forceSetCharacterForm(sc.initialForm);
  }

  if (ui.bottomHud) ui.bottomHud.classList.add('is-hidden-for-story');
  if (ui.storyOverlay) {
    ui.storyOverlay.classList.add('active');
    ui.storyOverlay.setAttribute('aria-hidden', 'false');
  }
  if (ui.storyTitle) ui.storyTitle.textContent = sc.title;

  renderStoryNode(sc.startNode);
}

function resolveStoryNextId(node) {
  if (node.nextByFlag && node.nextMap) {
    const val = state.story.flags[node.nextByFlag];
    if (val && node.nextMap[val]) return node.nextMap[val];
  }
  return node.next || null;
}

function renderStoryNode(nodeId) {
  if (!state.story.active) return;
  const sc = STORY_SCENES.find((s) => s.id === state.story.sceneId);
  if (!sc) return;
  const node = sc.nodes[nodeId];
  if (!node) {
    exitStoryScene();
    return;
  }

  state.story.nodeId = nodeId;

  // อัปเดตส่วนหัวองก์และผู้พูด
  if (ui.storyActBadge) ui.storyActBadge.textContent = node.act || '';
  const sp = STORY_SPEAKER_STYLES[node.speaker] || STORY_SPEAKER_STYLES.narrator;
  if (ui.storySpeakerBadge) {
    ui.storySpeakerBadge.textContent = sp.label;
    ui.storySpeakerBadge.className = `story-speaker-badge ${sp.cls}`;
  }
  if (ui.storyEndingTag) {
    if (node.endingTitle) {
      ui.storyEndingTag.textContent = node.endingTitle;
      ui.storyEndingTag.style.display = 'inline-flex';
    } else {
      ui.storyEndingTag.style.display = 'none';
    }
  }
  if (ui.storyText) ui.storyText.textContent = node.text || '';

  // สั่งท่าทางและสีหน้าตัวละคร 3 มิติให้ตรงกับจังหวะละคร
  if (node.pose) {
    state.currentAnim = node.pose;
    state.activePose = HELD_POSES.has(node.pose) ? node.pose : null;
    state.animTimer = 0;
    state.animDuration = 2.8;
  }
  if (node.expression) {
    state.expression = node.expression;
  }
  if (node.sfx && !node.action) {
    spawnFloatingSFX(node.sfx, state.form === 'mask' ? 'sfx-mask' : '');
  }

  // สร้างปุ่มควบคุม / ตัวเลือก / สถานะแปลงร่าง
  if (!ui.storyControls) return;
  ui.storyControls.textContent = '';

  if (node.action === 'transform_on' || node.action === 'transform_off') {
    const statusEl = document.createElement('div');
    statusEl.className = 'story-transform-status';
    statusEl.textContent = node.action === 'transform_on'
      ? '🎭 กำลังสวมหน้ากากและเปลี่ยนจิตใจ...'
      : '✨ กำลังลอกหน้ากากคืนสติ...';
    ui.storyControls.appendChild(statusEl);

    const dir = node.action === 'transform_on' ? 1 : -1;
    const nextTarget = resolveStoryNextId(node);

    // กรณีอยู่ในร่างเป้าหมายแล้วให้ข้ามไปจังหวะถัดไปทันที
    if ((dir === 1 && state.form === 'mask') || (dir === -1 && state.form === 'normal')) {
      setTimeout(() => {
        if (state.story.active && state.story.nodeId === nodeId && nextTarget) {
          renderStoryNode(nextTarget);
        }
      }, 650);
      return;
    }

    startMaskTransformation(dir, {
      storyMode: true,
      forceTransformMode: node.transformMode || 'resist',
      startLine: node.startLine || null,
      startSfx: node.startSfx || null,
      transformBeats: node.transformBeats || null,
      onComplete: () => {
        if (state.story.active && state.story.nodeId === nodeId && nextTarget) {
          renderStoryNode(nextTarget);
        }
      }
    });
    return;
  }

  if (node.isEnding) {
    const row = document.createElement('div');
    row.className = 'story-ending-actions';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'story-end-btn story-end-replay';
    replayBtn.textContent = '🔄 เล่นซ้ำ (ลองทางเลือกอื่น)';
    replayBtn.addEventListener('click', () => startStoryScene(sc.id));

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'story-end-btn story-end-exit';
    exitBtn.textContent = '🏠 กลับโหมดปกติ';
    exitBtn.addEventListener('click', () => exitStoryScene());

    row.appendChild(replayBtn);
    row.appendChild(exitBtn);
    ui.storyControls.appendChild(row);
    return;
  }

  if (Array.isArray(node.choices) && node.choices.length > 0) {
    for (const ch of node.choices) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'story-choice-btn';
      btn.textContent = ch.label;
      btn.addEventListener('click', () => {
        if (state.isTransforming) return;
        if (ch.flag) {
          Object.assign(state.story.flags, ch.flag);
        }
        renderStoryNode(ch.target);
      });
      ui.storyControls.appendChild(btn);
    }
    return;
  }

  const nextId = resolveStoryNextId(node);
  const canUnmask = node.canUnmaskNow && state.form === 'mask' && sc.nodes[node.canUnmaskNow];
  if (nextId || canUnmask) {
    const row = document.createElement('div');
    row.className = 'story-action-row';
    if (canUnmask) {
      const unmaskBtn = document.createElement('button');
      unmaskBtn.type = 'button';
      unmaskBtn.className = 'btn-story-unmask';
      unmaskBtn.textContent = '✨ ถอดหน้ากากตอนนี้';
      unmaskBtn.addEventListener('click', () => {
        if (!state.isTransforming) renderStoryNode(node.canUnmaskNow);
      });
      row.appendChild(unmaskBtn);
    }
    if (nextId) {
      const nextBtn = document.createElement('button');
      nextBtn.type = 'button';
      nextBtn.className = 'story-next-btn';
      nextBtn.textContent = 'ต่อไป ▶';
      nextBtn.addEventListener('click', () => {
        if (!state.isTransforming) renderStoryNode(nextId);
      });
      row.appendChild(nextBtn);
    }
    ui.storyControls.appendChild(row);
  }
}

function exitStoryScene() {
  state.story.active = false;
  state.story.sceneId = null;
  state.story.nodeId = null;
  state.story.flags = {};
  state.onTransformComplete = null;
  state.transformStoryMode = false;
  state.transformStoryBeats = null;

  if (!state.isTransforming) {
    state.activePose = null;
    state.currentAnim = 'idle';
    state.expression = state.form === 'mask' ? 'smirk' : 'neutral';
  }

  if (ui.storyOverlay) {
    ui.storyOverlay.classList.remove('active');
    ui.storyOverlay.setAttribute('aria-hidden', 'true');
  }
  if (ui.bottomHud) ui.bottomHud.classList.remove('is-hidden-for-story');
  updateHUD(0);
}

// เริ่มสร้างตัวละครหลักและตั้งค่าเริ่มต้นให้แผงเมนูทั้งหมดพับเก็บไว้เพื่อความโปร่งโล่ง
buildCharacter(state.activeChar);
renderSceneList();
setOutfitDrawerOpen(false);
setActionsDrawerOpen(false);
setSceneDrawerOpen(false);
updateHUD(0);

fetch('./responses.json')
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    const initChar = data[state.activeChar];
    const initSpeaker = initChar?.normal?.name || CHARACTERS[state.activeChar].label;
    showFloatingSpeech(initSpeaker, 'สวัสดีค่ะ... แวะมาคุยกับฉันวันนี้ ลองเลือกท่าโพสหรือเปิดฉากละครดูไหมคะ?', 0, 'normal');
    updateHUD(0);
  })
  .catch(() => {
    showFloatingSpeech(CHARACTERS[state.activeChar].label, 'ขอโทษนะคะ เหมือนตอนนี้ฉันยังรวบรวมคำพูดไม่ทันเลยค่ะ', 0, 'normal');
  });

ui.charBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchCharacter(btn.dataset.char));
});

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

if (ui.btnToggleActions) {
  ui.btnToggleActions.addEventListener('click', () => {
    setActionsDrawerOpen(!state.actionsOpen);
  });
}

if (ui.btnScene) {
  ui.btnScene.addEventListener('click', () => {
    setSceneDrawerOpen(!state.sceneDrawerOpen);
  });
}

if (ui.btnStoryExit) {
  ui.btnStoryExit.addEventListener('click', () => {
    exitStoryScene();
  });
}

ui.lipBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    applyLipstickShade(btn.dataset.lip, true);
  });
});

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
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ======================================================
// 8. อัปเดต Morph Target 60 FPS, ทรงผม 2 ร่าง, หน้ากากเขียวด้าน, ลิปสติกฉ่ำ และแอนิเมชันสวม-ถอดหน้ากาก
// ======================================================
const _tmpLipTargetCol = new THREE.Color();
const _tmpLipSheenNorm = new THREE.Color(0xe8a49c);
const _tmpLipSheenTarget = new THREE.Color();

function applyBodyAndAppearance(bodyM, faceM) {
  if (!mannequin) return;
  const {
    def,
    bodySkinnedMesh,
    stockingOverlayMesh,
    nippleSkinnedMesh,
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
  const stockingsOn = !!pieces.stockings;
  const shoesOn = !!pieces.shoes;
  const glassesOn = !!pieces.glasses;

  bodySkinnedMesh.morphTargetInfluences[0] = bodyM;
  stockingOverlayMesh.morphTargetInfluences[0] = bodyM;
  nippleSkinnedMesh.morphTargetInfluences[0] = bodyM;
  pubicHairShellMesh.morphTargetInfluences[0] = bodyM;

  bodyUniforms.uSuitMorph.value = bodyM;
  bodyUniforms.uSuitOn.value = suitOn ? 1.0 : 0.0;
  bodyUniforms.uCatsuitOn.value = catsuitOn ? 1.0 : 0.0;

  // ถุงน่องโปร่งแสงควบคุมแยกอิสระได้ทั้ง 2 ร่าง (ซ่อนอัตโนมัติเมื่อสวม Full Catsuit เพื่อไม่ให้บดบังความเงาของ Latex)
  const showStockings = stockingsOn && !catsuitOn;
  stockingOverlayMesh.visible = showStockings;
  for (const fm of mannequin.allFootStockingMeshes) {
    fm.visible = showStockings;
  }
  // หัวนม 3D แสดงเมื่อถอดชุด หรือขึ้นรูปเงารัดแนบใต้ชุด Full Catsuit (ปิดสนิทเมื่อใส่ชุดปกติ) ส่วนขนลับ 3D แสดงเฉพาะเมื่อเปลือยร่างปกติ
  nippleSkinnedMesh.visible = !suitOn || catsuitOn;
  pubicHairShellMesh.visible = !suitOn && !catsuitOn && bodyM < 0.78;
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

  // 3. จัดการทรงผมทั้ง 2 ร่าง (ปิดกระหม่อมและโคนผมสนิท 100% ไร้โพรงกลวงและไร้ผมลอย)
  if (!state.isTransforming) {
    const isMaskForm = state.form === 'mask';
    mannequin.normalHairGroup.visible = !isMaskForm;
    mannequin.normalHairUniforms.uMinPhi.value = 0.0;
    mannequin.ponytailGroup.scale.setScalar(1.0);

    mannequin.maskHairGroup.visible = isMaskForm;
    mannequin.maskHairGroup.scale.setScalar(1.0);
    mannequin.maskBangsMesh.scale.setScalar(1.0);
    mannequin.lowBunGroup.scale.setScalar(1.0);
    mannequin.maskSideHairGroup.scale.set(1, 1, 1);
  } else if (state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt < 1.9) {
      mannequin.normalHairGroup.visible = true;
      mannequin.normalHairUniforms.uMinPhi.value = 0.0;
      mannequin.ponytailGroup.scale.setScalar(1.0);
      mannequin.maskHairGroup.visible = false;
    } else if (tt < 3.9) {
      mannequin.normalHairGroup.visible = state.shellWoodGrow < 0.96;
      mannequin.normalHairUniforms.uMinPhi.value = 0.28 + state.shellWoodGrow * 0.82;
      const ponyHide = 1.0 - smoothstep01((state.shellWoodGrow - 0.16) / 0.36);
      mannequin.ponytailGroup.scale.setScalar(Math.max(0.001, ponyHide));
      mannequin.maskHairGroup.visible = false;
    } else if (tt < 5.8) {
      mannequin.normalHairGroup.visible = false;
      mannequin.maskHairGroup.visible = false;
    } else {
      mannequin.normalHairGroup.visible = false;
      const maskHairAppear = smoothstep01(clamp((bodyM - 0.15) / 0.45, 0, 1));
      mannequin.maskHairGroup.visible = maskHairAppear > 0.02;
      const hs = Math.max(0.001, maskHairAppear);
      mannequin.maskHairGroup.scale.setScalar(0.92 + 0.08 * hs);
      mannequin.maskBangsMesh.scale.set(1, hs, 1);
      mannequin.lowBunGroup.scale.setScalar(hs);
      mannequin.maskSideHairGroup.scale.set(1, hs, 1);
    }
  } else {
    const tt = state.transformTimer;
    if (tt < 1.25) {
      const maskRetract = 1.0 - smoothstep01(clamp((tt - 0.25) / 0.80, 0, 1));
      mannequin.maskHairGroup.visible = maskRetract > 0.02;
      const mr = Math.max(0.001, maskRetract);
      mannequin.maskBangsMesh.scale.set(1, mr, 1);
      mannequin.lowBunGroup.scale.setScalar(mr);
      mannequin.maskSideHairGroup.scale.set(1, mr, 1);
      mannequin.normalHairGroup.visible = false;
    } else if (tt < 3.75) {
      mannequin.maskHairGroup.visible = false;
      mannequin.normalHairGroup.visible = true;
      mannequin.normalHairUniforms.uMinPhi.value = state.maskPeelPhi + 0.015;
      const ponyPop = smoothstep01((0.64 - state.maskPeelPhi) / 0.22);
      mannequin.ponytailGroup.scale.setScalar(Math.max(0.001, ponyPop));
    } else {
      mannequin.maskHairGroup.visible = false;
      mannequin.normalHairGroup.visible = true;
      const fullHair = state.faceMorphCurrent < 0.5 ? 0.0 : (state.maskPeelPhi + 0.015);
      mannequin.normalHairUniforms.uMinPhi.value = fullHair;
      mannequin.ponytailGroup.scale.setScalar(1.0);
    }
  }

  const showEars = !mannequin.maskHairGroup.visible;
  mannequin.earL.visible = showEars;
  mannequin.earR.visible = showEars;

  // 4. อัปเดตโครงหน้ากายวิภาค จมูกโค้งมนไร้รอยต่อ ม่านตาสีแดงสดใสมีมิติ และริมฝีปาก 3D Morph ต่อเนื่อง
  // คุมวัสดุหน้ากากยางสีเขียวให้เป็นผิวด้านสนิทไม่สะท้อนแสง 100% (roughness=1.0, metalness=0, clearcoat=0, reflectivity=0, specularIntensity=0, envMapIntensity=0)
  mannequin.headMesh.morphTargetInfluences[0] = faceM;
  faceUniforms.uFaceMorph.value = faceM;
  faceUniforms.uMaskPeelPhi.value = state.maskPeelPhi;
  faceUniforms.uMouthOpenCut.value = 1.0;
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.56, 1.0, faceM);
  mannequin.faceMat.bumpScale = THREE.MathUtils.lerp(0.0008, 0.0, faceM);
  mannequin.faceMat.sheen = THREE.MathUtils.lerp(0.42, 0.0, faceM);
  mannequin.faceMat.reflectivity = THREE.MathUtils.lerp(0.48, 0.0, faceM);
  mannequin.faceMat.specularIntensity = THREE.MathUtils.lerp(1.0, 0.0, faceM);
  mannequin.faceMat.envMapIntensity = THREE.MathUtils.lerp(0.52, 0.0, faceM);

  mannequin.irisMat.color.lerpColors(colors.irisColorNormal, colors.irisColorMask, faceM);
  mannequin.irisMat.emissive.lerpColors(colors.irisEmissiveNormal, colors.irisEmissiveMask, faceM);
  mannequin.irisMat.emissiveIntensity = THREE.MathUtils.lerp(0.0, 1.08, faceM);

  // เกลี่ยสีและความฉ่ำวาวของริมฝีปากต่อเนื่องจากสีธรรมชาติร่างปกติ (faceM = 0) -> ลิปสติกฉ่ำอวบอิ่มร่างหน้ากาก (faceM = 1)
  const activeLipPreset = LIPSTICK_PRESETS[state.lipstick] || LIPSTICK_PRESETS.red;
  _tmpLipTargetCol.setHex(activeLipPreset.color);
  _tmpLipSheenTarget.setHex(activeLipPreset.sheen);
  mannequin.maskLipstickMat.color.lerpColors(colors.lipColorNormal, _tmpLipTargetCol, faceM);
  mannequin.maskLipstickMat.sheenColor.lerpColors(_tmpLipSheenNorm, _tmpLipSheenTarget, faceM);
  mannequin.maskLipstickMat.roughness = THREE.MathUtils.lerp(0.46, 0.14, faceM);
  mannequin.maskLipstickMat.clearcoat = THREE.MathUtils.lerp(0.08, 0.95, faceM);
  mannequin.maskLipstickMat.envMapIntensity = THREE.MathUtils.lerp(0.48, 1.18, faceM);
  mannequin.maskGrinGroup.visible = true;

  // 5. เปลือกหน้ากากหุ้มศีรษะชิ้นเดียว (Strict Ultra-Matte: envMapIntensity = 0.0, roughness = 1.0 เมื่อซึมเป็นหน้ากากยางสีเขียว)
  cranialShell.shellMesh.visible = state.shellVisible;
  cranialShell.shellUniforms.uWoodGrow.value = state.shellWoodGrow;
  cranialShell.shellUniforms.uRubberInfuse.value = state.shellRubberInfuse;
  cranialShell.shellMat.roughness = THREE.MathUtils.lerp(0.88, 1.0, state.shellRubberInfuse);
  cranialShell.shellMat.bumpScale = THREE.MathUtils.lerp(0.0065, 0.0, state.shellRubberInfuse);
  cranialShell.shellMat.envMapIntensity = THREE.MathUtils.lerp(0.28, 0.0, state.shellRubberInfuse);

  // 6. อายไลเนอร์ร่างหน้ากาก
  const linerT = smoothstep01(clamp((faceM - 0.10) / 0.55, 0, 1));
  const showLiner = linerT > 0.01;
  mannequin.leftEye.eyeliner.visible = showLiner;
  mannequin.rightEye.eyeliner.visible = showLiner;

  // 7. มือและเล็บทรงแอลมอนด์สีดำเงา (ปรับความกว้างข้อมือให้ตรงกับหน้าตัดปลายท่อนแขนจริงทั้งสองร่างอย่างไร้ขั้นขอบ)
  const handWidthScale = THREE.MathUtils.lerp(0.985, 1.065, bodyM);
  mannequin.leftHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);
  mannequin.rightHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);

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

  // 8. ซ่อนคิ้วในร่างหน้ากาก
  const showBrows = !state.browsHidden;
  mannequin.browL.visible = showBrows;
  mannequin.browR.visible = showBrows;

  // 9. แว่นสายตาสั้นเลนส์หนาสำหรับร่างปกติ (ถอด/ใส่แยกชิ้นได้จากเมนูชุด)
  if (def.hasGlasses) {
    const gOp = state.glassesOpacity;
    mannequin.glassesGroup.visible = glassesOn && gOp > 0.03;
    mannequin.glassFrameMat.opacity = gOp;
    mannequin.glassLensMat.opacity = gOp * 0.30;
    mannequin.glassEdgeMat.opacity = gOp * 0.68;
    mannequin.glassesGroup.scale.setScalar(0.88 + gOp * 0.12);
  } else {
    mannequin.glassesGroup.visible = false;
  }
}

function updateTransformation(dt) {
  if (!state.isTransforming) {
    const isMask = state.form === 'mask';
    mannequin.woodenMaskGroup.visible = !isMask;
    mannequin.woodenMaskGroup.scale.setScalar(1);
    mannequin.glowEyeMat.opacity = 0;
    state.browsHidden = isMask;
    state.shellVisible = false;
    state.shellWoodGrow = 0;
    state.shellRubberInfuse = isMask ? 1 : 0;
    state.shellPeelBackToFront = 0;
    state.shellSnapToFront = 0;
    state.maskPeelPhi = 1.25;
    state.maskBlendToFace = isMask ? 1 : 0;
    return;
  }

  state.transformTimer += dt;
  const t = state.transformTimer;
  const charDef = CHARACTERS[state.activeChar];
  const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
  const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;

  if (state.transformDir === 1) {
    // === สวมหน้ากาก 4 จังหวะ (กล่องคำพูดแสดงเฉพาะคำพูดตัวละคร + เสียงประกอบลอยแยกข้างลำตัว) ===
    if (t < 1.9) {
      const p = t / 1.9;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(1);
      state.shellVisible = false;
      state.shellWoodGrow = 0;
      state.shellRubberInfuse = 0;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.maskBlendToFace = smoothstep01(p);
      state.browsHidden = p >= 0.92;
      mannequin.glowEyeMat.opacity = smoothstep01((p - 0.25) / 0.75) * 0.85;
      state.glassesOpacity = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.35);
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
        updateHUD(0, 'สวม');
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
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = smoothstep01(p);
      state.shellRubberInfuse = 0;
      state.shellPeelBackToFront = 0;
      state.shellSnapToFront = 0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 0;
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
        updateHUD(0, 'หลอม');
      }
      state.browsHidden = true;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = smoothstep01(p);
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = smoothstep01(clamp((p - 0.12) / 0.76, 0, 1));
      state.morphCurrent = smoothstep01(p) * 0.14;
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
        updateHUD(0, 'แปลง');
      }
      state.browsHidden = true;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.maskPeelPhi = 1.25;
      state.faceMorphCurrent = 1.0;
      state.morphCurrent = THREE.MathUtils.lerp(0.14, 1.0, smoothstep01(p));
      magicLight.intensity = 2.2 + Math.sin(p * Math.PI) * 1.5;
      updateSwirlEffects(dt, 0.85 * Math.sin(p * Math.PI * 0.85 + 0.15));
    } else {
      const p = Math.min(1, (t - 9.2) / 1.0);
      state.browsHidden = true;
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.maskPeelPhi = 1.25;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = false;
      magicLight.intensity = (1 - p) * 2.2;
      updateSwirlEffects(dt, (1 - p) * 0.65);

      if (state.beatStep < 5) {
        state.beatStep = 5;
        state.form = 'mask';
        charStates[state.activeChar].form = 'mask';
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
        updateHUD(0, 'ลอก');
      }
      const peelP = smoothstep01(p);
      mannequin.woodenMaskGroup.visible = false;
      state.shellVisible = true;
      state.shellWoodGrow = 1.0;
      state.shellRubberInfuse = 1.0;
      state.shellPeelBackToFront = peelP;
      state.shellSnapToFront = 0.0;

      state.faceMorphCurrent = 1.0;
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
        updateHUD(0, 'คืนร่าง');
      }

      if (p < 0.48) {
        const sp = p / 0.48;
        state.shellVisible = true;
        mannequin.woodenMaskGroup.visible = false;
        state.shellPeelBackToFront = 1.0;
        state.shellSnapToFront = smoothstep01(sp);
        state.shellWoodGrow = Math.max(0.0, 1.0 - smoothstep01(sp / 0.46));
        state.shellRubberInfuse = 1.0 - smoothstep01(clamp((sp - 0.24) / 0.46, 0.0, 1.0));

        if (sp < 0.36) {
          state.faceMorphCurrent = 1.0;
          state.maskPeelPhi = 0.36;
          state.browsHidden = true;
        } else {
          const revealP = smoothstep01((sp - 0.36) / 0.22);
          state.faceMorphCurrent = 1.0 - revealP;
          state.maskPeelPhi = 1.25;
          state.browsHidden = sp < 0.48;
        }
      } else {
        const hp = smoothstep01((p - 0.48) / 0.52);
        state.shellVisible = false;
        mannequin.woodenMaskGroup.visible = true;
        mannequin.woodenMaskGroup.scale.setScalar(1);
        mannequin.glowEyeMat.opacity = Math.max(0, (1 - hp * 2.5) * 0.35);
        state.maskBlendToFace = (1.0 - hp) * 0.54;
        state.faceMorphCurrent = 0.0;
        state.maskPeelPhi = 1.25;
        state.browsHidden = false;
      }

      const eased = smoothstep01(p);
      state.morphCurrent = THREE.MathUtils.lerp(0.92, 0.0, eased);
      state.glassesOpacity = p > 0.48 ? smoothstep01((p - 0.48) / 0.52) : 0;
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
        state.browsHidden = false;
        state.glassesOpacity = 1;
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

function updateSwirlEffects(dt, intensity) {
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

function clearSwirlEffects() {
  mannequin.swirlGroup.visible = false;
  mannequin.swirlRings.forEach((r) => (r.material.opacity = 0));
  mannequin.pMat.opacity = 0;
}

let _smoothJawOpen = 0.0;
let _smoothSmileExtra = 0.0;

function applyExpression(t) {
  const { leftEye, rightEye, browL, browR, updateMaskMouthState } = mannequin;
  const fm = state.faceMorphCurrent;

  // สีหน้าพื้นฐานร่างหน้ากากดูสวย มีเสน่ห์ ขี้เล่น และละมุน ไม่ดุหรือเคร่งเครียด
  let lidRotX = THREE.MathUtils.lerp(-0.52, -0.45, fm);
  let lowerLidRotX = THREE.MathUtils.lerp(0.38, 0.34, fm);
  let browAngle = 0;
  let targetJawOpen = THREE.MathUtils.lerp(0.0, 0.0002, fm);
  let targetSmileExtra = THREE.MathUtils.lerp(0.03, 0.12, fm);
  let talkPulse = 0.0;

  // จังหวะขยับปากและลิ้น 3 มิติอย่างเป็นธรรมชาติขณะโต้ตอบบทพูดทั้งในร่างปกติและร่างหน้ากาก
  if (!state.isTransforming && state.currentAnim !== 'idle' && state.animTimer < state.animDuration * 0.75) {
    const syll = 0.5 + 0.5 * Math.sin(state.animTimer * 15.2) * Math.cos(state.animTimer * 6.4);
    talkPulse = syll;
    targetJawOpen += 0.0021 * syll;
  }

  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt >= 2.1 && tt < 5.5) {
      lidRotX = -0.04;
      lowerLidRotX = 0.30;
      browAngle = -0.16;
      targetJawOpen = 0.0046;
      targetSmileExtra = -0.05;
    } else if (tt >= 5.5 && tt < 8.9) {
      lidRotX = -0.32;
      lowerLidRotX = 0.32;
      browAngle = 0.12;
      targetJawOpen = 0.0038 + 0.0010 * Math.sin(t * 7.5);
      targetSmileExtra = 0.24;
      talkPulse = 0.5 + 0.5 * Math.sin(t * 7.5);
    }
  } else if (state.isTransforming && state.transformDir === -1 && state.transformTimer < 4.1) {
    lidRotX = -0.24;
    lowerLidRotX = 0.30;
    browAngle = -0.14;
    targetJawOpen = 0.0056;
    targetSmileExtra = 0.08;
    talkPulse = 0.6;
  } else if (state.expression === 'shy') {
    lidRotX = -0.32;
    browAngle = -0.12;
    targetJawOpen = -0.0014; // ปิดปากนุ่มนวล ลิ้นเก็บในโพรงปากไม่ทะลุริมฝีปากหรือคาง
    targetSmileExtra = -0.05;
  } else if (state.expression === 'smirk') {
    lidRotX = THREE.MathUtils.lerp(-0.46, -0.42, fm);
    lowerLidRotX = THREE.MathUtils.lerp(0.36, 0.33, fm);
    browAngle = 0.09;
    targetJawOpen += 0.0005;
    targetSmileExtra = 0.34;
  } else if (state.expression === 'seductive') {
    lidRotX = -0.34;
    lowerLidRotX = 0.32;
    browAngle = 0.12;
    targetJawOpen += 0.0015;
    targetSmileExtra = 0.28;
  } else if (state.expression === 'plead') {
    lidRotX = -0.58;
    lowerLidRotX = 0.30;
    browAngle = -0.22;
    targetJawOpen += 0.0009;
    targetSmileExtra = -0.18;
  } else if (state.expression === 'cold') {
    lidRotX = -0.22;
    lowerLidRotX = 0.28;
    browAngle = 0.14;
    targetJawOpen += 0.0002;
    targetSmileExtra = 0.16;
  }

  // แนวขอบตาละมุนมีเสน่ห์แทนมุมเฉียงดุดัน
  const playfulTilt = 0.032 * fm;
  leftEye.lid.rotation.x = THREE.MathUtils.lerp(leftEye.lid.rotation.x, lidRotX, 0.15);
  rightEye.lid.rotation.x = THREE.MathUtils.lerp(rightEye.lid.rotation.x, lidRotX, 0.15);
  leftEye.lowerLid.rotation.x = THREE.MathUtils.lerp(leftEye.lowerLid.rotation.x, lowerLidRotX, 0.15);
  rightEye.lowerLid.rotation.x = THREE.MathUtils.lerp(rightEye.lowerLid.rotation.x, lowerLidRotX, 0.15);
  leftEye.lid.rotation.z = THREE.MathUtils.lerp(leftEye.lid.rotation.z, -playfulTilt, 0.15);
  rightEye.lid.rotation.z = THREE.MathUtils.lerp(rightEye.lid.rotation.z, playfulTilt, 0.15);
  browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, browAngle, 0.15);
  browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, -browAngle, 0.15);

  if (updateMaskMouthState) {
    _smoothJawOpen = THREE.MathUtils.lerp(_smoothJawOpen, targetJawOpen, 0.22);
    _smoothSmileExtra = THREE.MathUtils.lerp(_smoothSmileExtra, targetSmileExtra, 0.18);
    updateMaskMouthState(_smoothJawOpen, _smoothSmileExtra, talkPulse, fm);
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
const _ikRestForeDir = new THREE.Vector3(0, -0.198, 0.010).normalize();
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
function solveTwoBoneArmGrabIK(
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

  _ikQUpperInv.copy(_ikQUpper).invert();
  _ikDir2Local.copy(_ikDir2).applyQuaternion(_ikQUpperInv).normalize();
  _ikQFore.setFromUnitVectors(_ikRestForeDir, _ikDir2Local);

  _ikQForeW.copy(_ikQShoulderW).multiply(_ikQUpper).multiply(_ikQFore);
  _ikQHandLocal.copy(_ikQForeW).invert().multiply(_ikQHandW);

  armChain.upperArm.quaternion.slerp(_ikQUpper, ikWeight);
  armChain.foreArm.quaternion.slerp(_ikQFore, ikWeight);
  armChain.hand.quaternion.slerp(_ikQHandLocal, ikWeight);
  armChain.shoulder.updateWorldMatrix(false, true);
}

function applySkeletonPoseAndMaskProp(t, dt) {
  const {
    root, rig, leftEye, rightEye, headAnchor, faceUniforms,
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

  // ท่าพักแขนทิ้งตัวแนบข้างลำตัวเป็นธรรมชาติ (ลดมุมกางแขน Idle Pose ลงตามสัดส่วนมนุษย์จริง โดยพ้นแนวซี่โครงและสะโพกไร้ Mesh Clipping)
  let lShZ = 0.0, lShY = 0.0, rShZ = 0.0, rShY = 0.0;
  // กางแขนพักและจัดมุมข้อมือให้พ้นแนวสะโพกและต้นขา (รวมปลายนิ้วที่โค้งงอและเล็บยาว) ไม่ให้ทะลุผิวหนัง
  let lUpX = 0.02, lUpY = 0.06, lUpZ = THREE.MathUtils.lerp(-0.225, -0.345, m);
  let lFoX = -0.14, lFoZ = 0.0;
  let lHandY = 0.05, lHandZ = -0.08;
  let rUpX = -0.04, rUpY = -0.05, rUpZ = THREE.MathUtils.lerp(0.235, 0.355, m);
  let rFoX = -0.18, rFoZ = 0.0;
  let rHandY = -0.05, rHandZ = 0.08;

  let lThZ = -0.012, rThZ = 0.012;
  let lThX = 0, rThX = 0, lCfX = 0, rCfX = 0;
  let lFootX = 0, rFootX = 0;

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
      // โพส 1 (โพสเซ็กซี่): ซ้ายเท้าเอวอย่างผ่อนคลาย ขวายกไหปลาร้าและพับศอกประคองข้างศีรษะอย่างเนียนลื่นไร้รอยหักต้นแขน
      hipsX = 0.022 + sway2 * 0.004;
      spineRoll = -0.038 - sway2 * 0.008;
      lShZ = -0.04; lShY = 0.0;
      lUpX = 0.10; lUpY = 1.08; lUpZ = -0.60; lFoX = -1.36; lFoZ = 0.0;
      lHandY = 0.22; lHandZ = -0.18;
      rShZ = 0.38; rShY = -0.06;
      rUpX = -0.34; rUpY = 0.58; rUpZ = 1.54 + sway * 0.025; rFoX = -1.60; rFoZ = 0.0;
      rHandY = -0.16; rHandZ = -0.12;
      rThX = -0.06; rCfX = 0.12; rFootX = -0.06;
      headPitchOffset = -0.04 + sway * 0.015;
    } else if (state.currentAnim === 'pose_shy') {
      // โพส 2 (โพสเขินอาย): กุมมือประสานนุ่มนวลช่วงอก ก้มหน้าเอียงน้อยๆ เข่าบิดเข้าด้านในเล็กน้อย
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
    } else if (state.currentAnim === 'pose_confident') {
      // โพส 3 (โพสมั่นใจ): สองมือเท้าเอวสง่างาม เปิดอก เชิดคาง ยืนมั่นคง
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
    } else if (state.currentAnim === 'pose_tease') {
      // โพส 4 (โพสยั่วเย้า): โน้มตัวเอียงสะโพกขี้เล่น ซ้ายเท้าสะโพก ขวายกมือแตะใกล้แก้ม/คางอย่างมีเสน่ห์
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
    } else if (state.currentAnim === 'story_plead') {
      // ท่าละคร 1 (อ้อนวอน/เป็นห่วงสามี): สองมือประสานยกแนบอก โน้มตัวขอร้องอย่างสะเทือนใจ
      spinePitch = 0.05;
      lShZ = -0.04; lShY = 0.10;
      rShZ = 0.04; rShY = -0.10;
      lUpX = -0.62; lUpY = 0.68; lUpZ = -0.22; lFoX = -1.34 + sway * 0.02; lFoZ = 0.0;
      rUpX = -0.62; rUpY = -0.68; rUpZ = 0.22; rFoX = -1.34 + sway * 0.02; rFoZ = 0.0;
      lHandY = 0.10; lHandZ = -0.10;
      rHandY = -0.10; rHandZ = 0.10;
      headPitchOffset = 0.10 + sway * 0.015;
      lThZ = 0.014; rThZ = -0.014;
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
    } else if (state.currentAnim === 'tease_spin') {
      const p = Math.min(state.animTimer / state.animDuration, 1);
      rootRotY = Math.sin(p * Math.PI) * Math.PI * 2;
      lShZ = -0.14; rShZ = 0.14;
      lUpX = -0.14; lUpY = 0.12; lUpZ = -0.72; lFoX = -0.42; lFoZ = 0.0;
      rUpX = -0.14; rUpY = -0.12; rUpZ = 0.72; rFoX = -0.42; rFoZ = 0.0;
    } else if (state.form === 'mask') {
      // ท่าพักร่างหน้ากาก: แขนทิ้งตัวแนบข้างลำตัวเป็นธรรมชาติรับแนวเอวและสะโพกโดยไม่กางออกเกินจริง
      hipsX = 0.008;
      spineRoll = -0.015;
      lUpX = -0.04; lUpY = 0.08; lUpZ = -0.185; lFoZ = 0.0; lFoX = -0.18;
      lHandY = 0.18; lHandZ = -0.03;
      rUpX = -0.05; rUpY = -0.08; rUpZ = 0.185; rFoZ = 0.0; rFoX = -0.18;
      rHandY = -0.18; rHandZ = 0.03;
    }
  }

  // บังคับขีดจำกัดกระดูกข้อศอกและไหปลาร้ามนุษย์จริงทุกเฟรม (1-DOF Hinge Elbow + Scapulohumeral Rhythm)
  const autoLShZ = -clamp(Math.max(0, (-lUpZ - 0.45) * 0.30) + Math.max(0, (-lUpX - 0.60) * 0.12), 0, 0.42);
  const autoRShZ = clamp(Math.max(0, (rUpZ - 0.45) * 0.30) + Math.max(0, (-rUpX - 0.60) * 0.12), 0, 0.42);
  lShZ = Math.min(lShZ, autoLShZ);
  rShZ = Math.max(rShZ, autoRShZ);
  lFoX = clamp(lFoX, -2.35, -0.04);
  rFoX = clamp(rFoX, -2.35, -0.04);
  lFoZ = clamp(lFoZ, -0.06, 0.06);
  rFoZ = clamp(rFoZ, -0.06, 0.06);

  // อัปเดตความยาวต้นขา น่อง และความสูงสะโพกตามค่า morph (155 ซม. -> 165 ซม.)
  const curThighLen = BASE_THIGH_LEN + MORPH_GROWTH.thighExtend * m;
  const curCalfLen = BASE_CALF_LEN + MORPH_GROWTH.calfExtend * m;
  legL.calf.position.y = -curThighLen;
  legR.calf.position.y = -curThighLen;
  legL.foot.position.y = -curCalfLen;
  legR.foot.position.y = -curCalfLen;

  swirlGroup.position.y = 0.92 + 0.07 * m;

  const kLerp = 1 - Math.exp(-10.5 * dt);
  const kBody = 1 - Math.exp(-8.0 * dt);
  hips.position.x = THREE.MathUtils.lerp(hips.position.x, hipsX, kBody);
  hips.position.z = THREE.MathUtils.lerp(hips.position.z, hipsZ, kBody);
  hips.position.y = HIPS_BASE_Y + TOTAL_HEIGHT_GROWTH * m;
  chest.position.y = 0.160 + breath * 0.0020;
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
  armL.hand.rotation.x = THREE.MathUtils.lerp(armL.hand.rotation.x, 0.0, kLerp);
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
  armR.hand.rotation.x = THREE.MathUtils.lerp(armR.hand.rotation.x, 0.0, kLerp);
  armR.hand.rotation.y = THREE.MathUtils.lerp(armR.hand.rotation.y, rHandY, kLerp);
  armR.hand.rotation.z = THREE.MathUtils.lerp(armR.hand.rotation.z, rHandZ, kLerp);

  // ระบบกันชนผิวหนังแบบ Real-time สำหรับฝ่ามือ นิ้วทั้ง 5 (ที่โค้งเข้าหาตัว) และเล็บยาว:
  // ตรวจจุดปลายนิ้ว/เล็บด้านในเทียบกับขอบเขตสะโพก-ต้นขา-ลำตัวจริง หากเข้าใกล้เกิน 1.6 ซม. จะดันแขนกางออกอัตโนมัติไม่ให้ทะลุเนื้อเด็ดขาด
  if (!state.isTransforming) {
    rig.joints.hips.updateMatrixWorld(true);
    const hipHalfW = THREE.MathUtils.lerp(0.156, 0.228, m);
    const waistHalfW = 0.118;
    const yOffBody = TOTAL_HEIGHT_GROWTH * m;
    const probePt = new THREE.Vector3();
    for (const [side, arm] of [[-1, armL], [1, armR]]) {
      let maxPen = 0.0;
      const samples = [
        [-side * 0.015, -0.045, -0.022],
        [-side * 0.036, -0.095, -0.022],
        [-side * 0.048, -0.118, -0.020],
        [-side * 0.048, -0.126,  0.002],
        [-side * 0.040, -0.116,  0.020]
      ];
      for (const [lx, ly, lz] of samples) {
        probePt.set(lx, ly, lz).applyMatrix4(arm.hand.matrixWorld);
        const ytP = probePt.y - yOffBody;
        if (ytP < 0.45 || ytP > 1.18) continue;
        const hipEnv = Math.exp(-Math.pow((ytP - 0.76) / 0.15, 2));
        const thighEnv = ytP < 0.72 ? smoothstep01((ytP - 0.44) / 0.26) * 0.86 : 0.0;
        const bodyR = Math.max(waistHalfW, hipHalfW * Math.max(hipEnv, thighEnv));
        const zFactor = Math.sqrt(Math.max(0.15, 1.0 - Math.pow(probePt.z / 0.165, 2)));
        const surfaceX = bodyR * zFactor + 0.016;
        const curSideX = side * probePt.x;
        if (curSideX > 0.02 && curSideX < surfaceX) {
          const pen = surfaceX - curSideX;
          if (pen > maxPen) maxPen = pen;
        }
      }
      if (maxPen > 0.0005) {
        const pushAng = Math.min(0.35, Math.asin(Math.min(0.95, maxPen / 0.42)));
        arm.upperArm.rotation.z += side * pushAng;
        arm.hand.rotation.z += side * Math.min(0.14, pushAng * 0.45);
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

  const targetYaw = headYawOverride !== null
    ? headYawOverride
    : clamp(state.mouseNDC.x * 0.38, -0.38, 0.38);
  const targetPitch = clamp(-state.mouseNDC.y * 0.20, -0.20, 0.20) + headPitchOffset;

  neck.rotation.y = THREE.MathUtils.lerp(neck.rotation.y, targetYaw * 0.35, kBody);
  neck.rotation.x = THREE.MathUtils.lerp(neck.rotation.x, targetPitch * 0.30, kBody);
  head.rotation.y = THREE.MathUtils.lerp(head.rotation.y, targetYaw * 0.65, kBody);
  head.rotation.x = THREE.MathUtils.lerp(head.rotation.x, targetPitch * 0.70, kBody);
  head.rotation.z = THREE.MathUtils.lerp(head.rotation.z, headRoll, kBody);

  // หมุนลูกตาร่วมศูนย์ตามเมาส์/สัมผัส
  leftEye.pupil.rotation.y = targetYaw * 0.22;
  rightEye.pupil.rotation.y = targetYaw * 0.22;
  leftEye.pupil.rotation.x = targetPitch * 0.14;
  rightEye.pupil.rotation.x = targetPitch * 0.14;

  // ตรึงพื้นรองเท้าหรือฝ่าเท้าเปล่าแบนราบ (0 องศา) ให้แตะระนาบเวที (y = 0) พอดีเป๊ะทุกเฟรม ไม่ลอยเหนือพื้นและเงาสัมผัสพื้นจริง
  root.updateWorldMatrix(true, true);

  const shoesOn = !!state.outfitPieces.shoes;
  let heelLocalY;
  let toeLocalY;
  let heelZ;
  let toeZ;
  if (shoesOn) {
    heelLocalY = -THREE.MathUtils.lerp(mannequin.normAnkleY, mannequin.maskAnkleY, m);
    toeLocalY = heelLocalY;
    heelZ = THREE.MathUtils.lerp(-0.046, -0.032, m);
    toeZ = THREE.MathUtils.lerp(0.118, 0.092, m);
  } else {
    heelLocalY = -FOOT_SOLE_DROP;
    toeLocalY = -FOOT_SOLE_DROP;
    heelZ = -0.042;
    toeZ = 0.148;
  }
  let minSoleY = Infinity;
  for (const footBone of [legL.foot, legR.foot]) {
    _footProbe.set(0, heelLocalY, heelZ).applyMatrix4(footBone.matrixWorld);
    if (_footProbe.y < minSoleY) minSoleY = _footProbe.y;
    _footProbe.set(0, toeLocalY, toeZ).applyMatrix4(footBone.matrixWorld);
    if (_footProbe.y < minSoleY) minSoleY = _footProbe.y;
  }
  if (Number.isFinite(minSoleY) && Math.abs(minSoleY) > 1e-6) {
    hips.position.y -= minSoleY;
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
    applyExpression(t);
    applySkeletonPoseAndMaskProp(t, dt);
  }

  renderer.render(scene, camera);
}

animate();
