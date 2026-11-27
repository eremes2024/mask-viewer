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
    stockingHex: '#d5a889',
    hairHex: 0x1e191a,
    suitBaseHex: '#cf9a5a',
    glassesHex: 0xc92a3e,
    hairStyleNormal: 'bob',
    normalBody: {
      lowerHipX: 0.158, lowerHipZ: 0.100, pelvisBackZ: 0.078,
      waistX: 0.142, waistZ: 0.104,
      chestX: 0.132, chestZ: 0.085,
      bellyDepth: 0.032, bellyWidth: 0.015, bellyY: 1.00,
      bustSize: 0.005, bustY: 1.232, bustDroop: 0.14,
      gluteDepth: 0.005, backArch: 0.000,
      thighCurve: 0.08, armScale: 0.98, legScale: 1.00
    },
    maskBody: {
      lowerHipX: 0.194, lowerHipZ: 0.108, pelvisBackZ: 0.094,
      waistX: 0.106, waistZ: 0.080,
      chestX: 0.142, chestZ: 0.098,
      bellyDepth: 0.002, bellyWidth: 0.0, bellyY: 1.00,
      bustSize: 0.068, bustY: 1.244, bustDroop: 0.08,
      gluteDepth: 0.074, backArch: 0.022,
      thighCurve: 1.00, armScale: 0.90, legScale: 1.03
    },
    transformBeats: {
      lift: 'ค่อยๆ ยกหน้ากากไม้เก่าแก่ขึ้นมาตรงหน้า... ร่องตานั่นเหมือนมีแสงสีเขียวกำลังเต้นตุบๆ อยู่เลยค่ะ...',
      pain: 'อ๊าาา!! จ...เจ็บจังเลย! แรงกระชากทำเอาเซเกือบล้ม... หน้ากากมันรัดแน่นเหมือนร่างกายกำลังถูกบิดปั้นใหม่เลย อึก!!',
      moan: 'อื้อออ... อ่าาาห์~ ความเจ็บกลายเป็นเสียวซ่านไปทั้งตัวเลย... อื้มมห์~ สะโพกผายรับต้นขาอวบอิ่ม แถมเล็บก็งอกยาวขึ้นด้วย~',
      peelStart: 'อึ้บ...! ฮึบบ—! ยางสีเขียวมันดูดติดแน่นชะมัด ต้องเอื้อมมือแงะจากหลังหัวแล้วออกแรงดึง... อื้อออ!',
      peelPull: 'ฮื้ออออ—!! ตึงมือไปหมดแล้ว... ออกมาสิ... อึ้บบบ—เพี๊ยะ!! หลุดออกมาเป็นหน้ากากไม้สักที!'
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
  maskInHandPosOffset: new THREE.Vector3(),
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
// 2. เตรียมฉาก Three.js, กล้อง และแสงสตูดิโอ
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
renderer.toneMappingExposure = 1.05;
container.appendChild(renderer.domElement);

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

scene.add(new THREE.AmbientLight(0xffffff, 0.74));

const keyLight = new THREE.DirectionalLight(0xfff6ec, 1.72);
keyLight.position.set(2.3, 4.0, 3.0);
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

const fillLight = new THREE.DirectionalLight(0xa5c4f5, 0.75);
fillLight.position.set(-2.6, 2.0, 1.6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.85);
rimLight.position.set(-0.8, 3.0, -3.2);
scene.add(rimLight);

const magicLight = new THREE.PointLight(0x66ff33, 0, 5.8);
magicLight.position.set(0, 1.25, 0.85);
scene.add(magicLight);

const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.55, 1.68, 0.06, 64),
  new THREE.MeshStandardMaterial({ color: 0x161b25, roughness: 0.55, metalness: 0.15 })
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
  const thighCurve = p.thighCurve !== undefined ? p.thighCurve : 0.35;

  // โครงลำตัวส่วนกลาง: คอดกิ่วที่เอว แล้วผายลาดรับแนวขอบบิกินีรูปตัว V โดยปล่อยความผายสะโพกล่างให้ไหลต่อเนื่องไปกับลำต้นขาไร้รอยพับด้านหน้า
  const pelvHipX = THREE.MathUtils.lerp(lowHipX, 0.166, thighCurve * 0.85);
  const pelvHipZ = THREE.MathUtils.lerp(lowHipZ, 0.090, thighCurve * 0.85);
  const ys = [0.785, 0.845, 0.915, 0.995, 1.080, 1.175, 1.255, 1.335, 1.380, 1.408];
  const rxs = [
    0.052,
    pelvHipX,
    THREE.MathUtils.lerp(p.waistX, lowHipX, 0.74),
    THREE.MathUtils.lerp(p.waistX, lowHipX, 0.36),
    p.waistX,
    p.chestX * 0.93, p.chestX, p.chestX * 1.02,
    0.108, 0.064
  ];
  const rzf = [
    0.046,
    pelvHipZ,
    THREE.MathUtils.lerp(p.waistZ, pelvHipZ, 0.76),
    THREE.MathUtils.lerp(p.waistZ, pelvHipZ, 0.42),
    p.waistZ,
    p.chestZ * 0.95, p.chestZ, p.chestZ * 0.90,
    0.070, 0.050
  ];
  const rzb = [
    0.050,
    pelvisBackZ,
    pelvisBackZ * 0.94,
    THREE.MathUtils.lerp(p.waistZ * 0.84, pelvisBackZ, 0.45),
    p.waistZ * 0.82,
    0.088, 0.095, 0.090,
    0.068, 0.048
  ];
  const zOffs = [
    0.002, 0.003, 0.005,
    0.009 + p.backArch * 0.55,
    0.012 + p.backArch,
    0.004, -0.006, -0.008, -0.006, -0.005
  ];

  const spRx = createMonotoneSpline(ys, rxs);
  const spRzf = createMonotoneSpline(ys, rzf);
  const spRzb = createMonotoneSpline(ys, rzb);
  const spZ = createMonotoneSpline(ys, zOffs);

  const TAB_N = 660;
  const Y_MIN = 0.785, Y_MAX = 1.408, INV_DY = TAB_N / (Y_MAX - Y_MIN);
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
  const rWrist = 0.0200 * armS;

  const rThighBase = 0.084 * legS;
  const rKnee = 0.0505 * legS;
  const rAnkle = 0.0310 * legS;

  // เวกเตอร์แกนสะโพกล่าง-ต้นขาเริ่มจากด้านในเชิงกรานบน (yt ≈ 0.96) ไหลต่อเนื่องลงสู่หัวเข่าเป็นชิ้นเดียวไร้รอยพับหน้าขา
  const thAx = hpPos.x - 0.018, thAy = hpPos.y + 0.068, thAz = hpPos.z;
  const thBx = knPos.x, thBy = knPos.y, thBz = knPos.z;
  const thBax = thBx - thAx, thBay = thBy - thAy, thBaz = thBz - thAz;
  const thInvL2 = 1.0 / (thBax * thBax + thBay * thBay + thBaz * thBaz);

  const calfSpanY = Math.max(0.05, knPos.y - akPos.y);

  return function evalSDF(px, y, z) {
    const ax = px < 0 ? -px : px;
    const yt = y - yShift;

    // 1. ลำตัวหลักและสะโพกล่างทรงหัวใจคว่ำไร้รอยต่อ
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
    const dySigned = Math.abs(yt - Y_MID) - (Y_HALF - 0.016);
    const ox = Math.max(d2d + 0.016, 0.0), oy = Math.max(dySigned, 0.0);
    let d = Math.min(Math.max(d2d + 0.016, dySigned), 0.0) + Math.sqrt(ox * ox + oy * oy) - 0.016;

    // 2. ลำคอเรียวยาวสมส่วนด้วย sdRoundCone แบบต่อเนื่องชิ้นเดียวเชื่อมจากเนินอกขึ้นสู่ฐานกะโหลก
    if (yt > 1.30) {
      const dNeck = sdRoundCone(ax, yt, z, 0.0, 1.368, -0.006, 0.0, 1.598, -0.002, 0.055, 0.044);
      d = smin(d, dNeck, 0.034);
    }

    // 3. หน้าอก (แบนราบใน normalBody และอวบอิ่มทรงหยดน้ำใน maskBody)
    if (yt > 1.00 && yt < 1.46 && z > -0.10) {
      const bT = smoothstep01((p.bustSize - 0.004) / 0.064);
      const bCx = 0.064 + p.bustSize * 0.06;
      const bCy = p.bustY - p.bustSize * p.bustDroop;
      const bCz = 0.040 + p.bustSize * 0.63;
      const bRx = 0.058 + p.bustSize * 0.34;
      const bRy = 0.062 + p.bustSize * 0.32;
      const bRz = 0.042 + p.bustSize * 0.63;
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

    // 4. ก้นและสะโพกล่างทรงหัวใจคว่ำ (Inverted Heart-Shaped Buttocks & Lower Hips)
    // เน้นความอิ่มกลมต่ำลงมารับโคนขาด้านบน พร้อมแนวลาดเอว-สะโพกด้านบนและสะพานเชื่อมลงต้นขาด้านหลังแบบเนียนต่อเนื่อง
    if (yt > 0.60 && yt < 1.10 && z < 0.15) {
      const gT = smoothstep01((p.gluteDepth - 0.004) / 0.070);
      const gCx = 0.066 + 0.012 * gT;
      const gCy = 0.828;
      const gCz = -0.028 - p.gluteDepth * 0.48;
      const gRx = 0.064 + 0.030 * gT;
      const gRy = 0.096 + 0.018 * gT;
      const gRz = 0.050 + p.gluteDepth * 0.72;
      let dGlute = sdEllipsoid(ax, yt, z, gCx, gCy, gCz, gRx, gRy, gRz);

      if (gT > 0.02) {
        // แนวลาดทรงหัวใจคว่ำจากเอวด้านหลังผายลงสู่พูสะโพกล่าง ไม่หักเป็นขั้นบันไดด้านบน
        const dUpperHeart = sdRoundCone(
          ax, yt, z,
          0.034, 1.005, -0.022,
          gCx * 0.92, gCy + 0.018, gCz * 0.86,
          0.044, gRx * 0.80
        );
        // แนวรับใต้ก้นไหลกลืนลงสู่กล้ามเนื้อต้นขาด้านหลังส่วนบนอย่างเป็นธรรมชาติ
        const dUnderBridge = sdRoundCone(
          ax, yt, z,
          gCx + 0.010, gCy - 0.016, gCz * 0.74,
          hpPos.x + 0.008, 0.695, -0.022,
          0.062 + 0.018 * gT, 0.056 * legS
        );
        dGlute = smin(smin(dGlute, dUpperHeart, 0.030), dUnderBridge, 0.032);
      }
      d = smin(d, dGlute, 0.024 + 0.022 * gT);
    }

    // 5. ไหล่ ต้นแขน ท่อนแขน และฝ่ามือทรงแบนเรียว (สำหรับต่อนิ้วทั้ง 5 นิ้วและเล็บ)
    if (yt > 0.80 && yt < 1.56) {
      const dClav = sdRoundCone(ax, y, z, 0.038, shPos.y + 0.026, -0.006, shPos.x, shPos.y, shPos.z, 0.041, rShoulder);
      d = smin(d, dClav, 0.032);

      const dUpperArm = sdRoundCone(ax, y, z, shPos.x, shPos.y, shPos.z, elPos.x, elPos.y, elPos.z, rShoulder, rElbow);
      const dForeArm = sdRoundCone(ax, y, z, elPos.x, elPos.y, elPos.z, wrPos.x, wrPos.y, wrPos.z, rElbow, rWrist);
      let dArm = smin(dUpperArm, dForeArm, 0.005);

      const dPalmRad = sdRoundCone(ax, y, z, wrPos.x, wrPos.y, wrPos.z, palmRadPos.x, palmRadPos.y, palmRadPos.z, rWrist * 0.95, 0.0122 * armS);
      const dPalmUln = sdRoundCone(ax, y, z, wrPos.x, wrPos.y, wrPos.z, palmUlnPos.x, palmUlnPos.y, palmUlnPos.z, rWrist * 0.95, 0.0112 * armS);
      const dPalm = smin(dPalmRad, dPalmUln, 0.012);
      dArm = smin(dArm, dPalm, 0.008);

      d = smin(d, dArm, 0.020);
    }

    // 6. สะโพกล่าง-ต้นขาส่วนบนอวบผายไร้รอยพับ (Inverted-Heart Lower Hip & Upper Thigh Sweep) -> เรียวลงเข่า น่อง และรองเท้า
    if (yt < 1.08) {
      const pax = ax - thAx, pay = y - thAy, paz = z - thAz;
      const thH = clamp((pax * thBax + pay * thBay + paz * thBaz) * thInvL2, 0.0, 1.0);
      const u = 1.0 - thH;
      // โค้ง Beta ต่อเนื่อง: เริ่มแคบด้านในเอวบน (thH=0) พองอิ่มสุดตรงสะโพกล่างและต้นขาบน (thH≈0.26, yt≈0.83) แล้วเรียวเนียนเข้าหัวเข่า (thH=1)
      const flare = Math.pow(thH, 0.65) * Math.pow(u, 1.85) * 3.55;
      const topTaper = smoothstep01(thH / 0.16);

      const tCx = thAx + thBax * thH + thighCurve * 0.018 * flare;
      const tCy = thAy + thBay * thH;
      const tCz = thAz + thBaz * thH;

      const baseR = rKnee + (rThighBase - rKnee) * Math.pow(u, 0.85) * (0.82 + 0.18 * topTaper);
      const tRx = baseR + thighCurve * 0.027 * flare;
      const tRzf = baseR + thighCurve * 0.014 * flare;
      const tRzb = baseR + thighCurve * 0.026 * flare;

      const tdx = ax - tCx, tdy = y - tCy, tdz = z - tCz;
      const tRz = tdz >= 0 ? tRzf : tRzb;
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
      d = smin(d, dLeg, 0.036);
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
  const zMin = -0.27, zMax = 0.28;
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
    uSkinColor: { value: new THREE.Color(def.skinHex) },
    uStockingColor: { value: new THREE.Color(def.stockingHex) },
    uShoeColor: { value: new THREE.Color(0xd4af37) },
    uSuitMorph: { value: 0.0 }
  };

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.50,
    metalness: 0.0,
    clearcoat: 0.08,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xffbfa8)
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uLeopardMap = uniforms.uLeopardMap;
    shader.uniforms.uSkinColor = uniforms.uSkinColor;
    shader.uniforms.uStockingColor = uniforms.uStockingColor;
    shader.uniforms.uShoeColor = uniforms.uShoeColor;
    shader.uniforms.uSuitMorph = uniforms.uSuitMorph;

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
        uniform vec3 uSkinColor;
        uniform vec3 uStockingColor;
        uniform vec3 uShoeColor;
        uniform float uSuitMorph;
        varying vec3 vRestPos;
        varying vec3 vSuitPos;
        varying vec2 vPartMask;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float armNeckExcl = 1.0 - smoothstep(0.28, 0.52, vPartMask.x);
        float ang = atan(vSuitPos.x, vSuitPos.z);
        float dF = abs(ang) / 6.28318530718;

        // ขอบบนของชุดในพิกัดสรีระจริง: เกาะอกเรียบเนียนในร่างปกติ -> คอวีลึกโอบรับหน้าอกในร่างหน้ากาก
        float sweetNorm = exp(-pow((dF - 0.085) / 0.065, 2.0)) * 0.010
                        - exp(-pow(dF / 0.048, 2.0)) * 0.008;
        float yTopNorm = 1.292 + sweetNorm - 0.052 * pow(dF * 2.0, 2.0);

        float plunge = exp(-pow(dF / 0.044, 1.45)) * 0.155;
        float cupLift = exp(-pow((dF - 0.092) / 0.058, 2.0)) * 0.022;
        float sideBackT = smoothstep(0.105, 0.50, dF);
        float backDrop = pow(sideBackT, 1.15) * 0.175;
        float yTopMask = 1.280 + cupLift - plunge - backDrop;
        float yTop = mix(yTopNorm, yTopMask, uSuitMorph);

        // ขอบล่างของชุด: เว้าปกติ -> เว้าขาสูง (High-cut) เปิดโชว์ส่วนโค้งสะโพกล่างและต้นขาทรงหัวใจคว่ำเต็มตา
        float hipArchNorm = exp(-pow((dF - 0.24) / 0.11, 2.0)) * 0.105;
        float yBotNorm = 0.812 + hipArchNorm;
        float hipArchMask = exp(-pow((dF - 0.235) / 0.130, 2.0)) * 0.242;
        float backTaper = smoothstep(0.24, 0.50, dF) * 0.012;
        float yBotMask = 0.796 + hipArchMask + backTaper;
        float yBot = mix(yBotNorm, yBotMask, uSuitMorph);

        // ชั้นถุงน่องไร้รอยต่อตั้งแต่ใต้เอวคลุมสะโพก ต้นขา เข่า น่อง ลงไปถึงเท้า
        float yStockTop = min(1.065, yTop - 0.025);
        float stockMask = smoothstep(yStockTop + 0.006, yStockTop - 0.006, vSuitPos.y) * armNeckExcl;
        vec3 baseCol = mix(uSkinColor, uStockingColor, stockMask);

        // ชั้นบอดี้สูทลายเสือดาว เฉพาะบนลำตัว/สะโพก ไม่ไหลลงต้นขาด้านใน
        float legOnlyExcl = 1.0 - smoothstep(0.58, 0.84, vPartMask.y) * smoothstep(0.815, 0.775, vSuitPos.y);
        float torsoAllow = armNeckExcl * legOnlyExcl;
        float aaTop = max(fwidth(vSuitPos.y - yTop), 0.0022);
        float aaBot = max(fwidth(vSuitPos.y - yBot), 0.0022);
        float inTop = smoothstep(yTop + aaTop, yTop - aaTop, vSuitPos.y);
        float inBot = smoothstep(yBot - aaBot, yBot + aaBot, vSuitPos.y);
        float suitMask = inTop * inBot * torsoAllow;

        float leoAng = atan(vRestPos.x, vRestPos.z);
        vec2 leoUV = vec2(leoAng / 6.28318530718 + 0.5, (vRestPos.y - 0.80) * 1.62);
        vec3 leoCol = texture2D(uLeopardMap, leoUV).rgb;

        // ขอบเย็บกุ๊นผ้าสีน้ำตาลเข้มคมชัดตามแนวขอบชุด
        float seamDist = min(abs(vSuitPos.y - yTop), abs(vSuitPos.y - yBot));
        float seamLine = (1.0 - smoothstep(0.0018, 0.0048, seamDist)) * suitMask;
        leoCol = mix(leoCol, vec3(0.06, 0.03, 0.015), seamLine * 0.78);
        baseCol = mix(baseCol, leoCol, suitMask);

        // รองเท้าคัทชูส้นเตี้ย -> ส้นสูงหัวแหลมสีทองเมทัลลิกแนบสนิทเป็นเนื้อเดียวกับปลายเท้าและส้นเข็ม
        float heelCupBoost = uSuitMorph * 0.018 * smoothstep(0.008, -0.020, vRestPos.z);
        float shoeCut = 0.039 + 0.022 * clamp(-vRestPos.z * 8.5, -0.42, 1.0)
                      + 0.014 * smoothstep(0.055, 0.095, vRestPos.z) + heelCupBoost;
        float shoeMask = smoothstep(shoeCut + 0.003, shoeCut - 0.003, vRestPos.y) * armNeckExcl;
        baseCol = mix(baseCol, uShoeColor, shoeMask);

        diffuseColor.rgb = baseCol;`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.52, 0.40, stockMask);
        roughnessFactor = mix(roughnessFactor, 0.45, suitMask);
        roughnessFactor = mix(roughnessFactor, 0.24, shoeMask);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.0, 0.68, shoeMask);`
      );
  };

  mat.customProgramCacheKey = () => 'seamless-bodysuit-stocking-v6';
  return { mat, uniforms };
}

// ======================================================
// 6. สร้างนิ้วมือทั้ง 5 + เล็บทรงแอลมอนด์ + อายไลเนอร์คมดุดัน และประกอบตัวละคร 3D
// ======================================================
let _sharedAlmondNailGeo = null;
function getSharedAlmondNailGeometry() {
  if (_sharedAlmondNailGeo) return _sharedAlmondNailGeo;
  // แผ่นเล็บ 3 มิติทรงแอลมอนด์: โคนมนรับจมูกเล็บ (u=0) โค้งรับหน้าเล็บ แล้วเรียวแหลมมนแบบ Almond ที่ปลาย (u=1)
  const uSegs = 16;
  const vSegs = 10;
  const positions = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    let widthProfile;
    if (u < 0.18) {
      const t = u / 0.18;
      widthProfile = 0.55 + 0.45 * Math.sqrt(Math.max(0, 2 * t - t * t));
    } else {
      const t = (u - 0.18) / 0.82;
      widthProfile = Math.max(0.06, 1.0 - Math.pow(t, 1.35) * 0.94);
    }
    const y = -u;
    const tipDrop = -0.10 * u * u;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1; // -1 .. +1
      const z = v * widthProfile;
      const arch = Math.cos(v * 1.15) * 0.34 * widthProfile + tipDrop;
      positions.push(arch, y, z);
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  _sharedAlmondNailGeo = geo;
  return geo;
}

function createCurvedFingerGeometry(len, rBase, rTip, curl, side) {
  const rings = 18;
  const segs = 14;
  const positions = [];
  const indices = [];
  for (let ir = 0; ir <= rings; ir++) {
    const s = ir / rings;
    // s: 0..0.15 = โคนมนฝังในฝ่ามือ, 0.15..0.88 = ลำนิ้วเรียวโค้ง, 0.88..1.0 = ปลายนิ้วมน
    let u, capScale = 1.0;
    if (s < 0.14) {
      const kt = s / 0.14;
      u = -0.14 * (1 - kt);
      capScale = Math.sqrt(Math.max(0.02, 2 * kt - kt * kt));
    } else if (s > 0.88) {
      const kt = (s - 0.88) / 0.12;
      u = 0.88 + 0.12 * kt;
      capScale = Math.sqrt(Math.max(0.01, 1 - kt * kt));
    } else {
      u = (s - 0.14) / 0.74 * 0.88;
    }
    const uc = clamp(u, 0, 1);
    const radius = THREE.MathUtils.lerp(rBase, rTip, Math.pow(uc, 0.78)) * capScale;
    const cy = -u * len;
    const cx = -side * curl * len * uc * uc;
    const slope = -side * 2 * curl * uc;
    const invT = 1 / Math.sqrt(1 + slope * slope);
    const nxAxis = invT, nyAxis = slope * invT;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a) * radius;
      const sa = Math.sin(a) * radius;
      positions.push(cx + ca * nxAxis, cy + ca * nyAxis, sa);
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
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildHandFingersAndNails(side, fingerSkinMat, nailMat) {
  const handGroup = new THREE.Group();
  const nailGeo = getSharedAlmondNailGeometry();
  const nails = [];

  // ข้อมูลนิ้วทั้ง 5 (4 นิ้วเรียงตามแนวสันหมัด + นิ้วโป้งด้านหน้า)
  const specs = [
    { z: 0.0152, y: -0.036, x: 0, len: 0.042, rB: 0.0056, rT: 0.0040, curl: 0.15, rotX: -0.05, rotZ: 0 },
    { z: 0.0052, y: -0.038, x: 0, len: 0.047, rB: 0.0059, rT: 0.0041, curl: 0.16, rotX: 0.00, rotZ: 0 },
    { z: -0.0050, y: -0.037, x: 0, len: 0.043, rB: 0.0055, rT: 0.0039, curl: 0.17, rotX: 0.04, rotZ: 0 },
    { z: -0.0145, y: -0.035, x: 0, len: 0.035, rB: 0.0048, rT: 0.0035, curl: 0.19, rotX: 0.09, rotZ: 0 },
    // นิ้วโป้งแยกออกจากโคนฝ่ามือด้านหน้าอย่างเป็นธรรมชาติ
    { z: 0.0165, y: -0.017, x: -side * 0.003, len: 0.035, rB: 0.0068, rT: 0.0047, curl: 0.13, rotX: -0.46, rotZ: -side * 0.16 }
  ];

  for (const sp of specs) {
    const fHolder = new THREE.Group();
    fHolder.position.set(sp.x, sp.y, sp.z);
    fHolder.rotation.set(sp.rotX, 0, sp.rotZ);

    const fGeo = createCurvedFingerGeometry(sp.len, sp.rB, sp.rT, sp.curl, side);
    const fMesh = new THREE.Mesh(fGeo, fingerSkinMat);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fHolder.add(fMesh);

    // จุดยึดโคนเล็บด้านหลังปลายนิ้ว (Dorsal Nail Bed: +side * X)
    const uCut = 0.72;
    const cutY = -uCut * sp.len;
    const cutR = THREE.MathUtils.lerp(sp.rB, sp.rT, Math.pow(uCut, 0.78));
    const cutX = -side * sp.curl * sp.len * uCut * uCut + side * cutR * 0.82;

    const nailPivot = new THREE.Group();
    nailPivot.position.set(cutX, cutY, 0);
    nailPivot.rotation.z = -side * (2 * sp.curl * uCut);
    if (side < 0) {
      nailPivot.scale.x = -1; // พลิกโค้งหลังเล็บออกฝั่งหลังมือซ้าย (-X)
    }

    const nailMesh = new THREE.Mesh(nailGeo, nailMat);
    nailMesh.castShadow = true;
    nailPivot.add(nailMesh);
    fHolder.add(nailPivot);

    nails.push({
      mesh: nailMesh,
      rT: sp.rT,
      shortLen: sp.len * 0.23, // เล็บสั้นพอดีปลายนิ้วก่อนสวมหน้ากาก
      longLen: sp.len * 0.55   // เล็บงอกยาวทรงแอลมอนด์สีดำเงาพ้นปลายนิ้วชัดเจนหลังสวมหน้ากาก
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

  // 1B. นิ้วมือทั้ง 5 ซ้าย-ขวา พร้อมเล็บที่งอกยาวเป็นเล็บสีดำทรงแอลมอนด์เมื่อสวมหน้ากาก
  const fingerSkinMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.52,
    metalness: 0.0,
    clearcoat: 0.08,
    sheen: 0.18,
    sheenColor: new THREE.Color(0xffbfa8)
  });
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

  // 2. ศีรษะและใบหน้าผูกเข้ากับกระดูก head (ขยับสูงขึ้นสมส่วนกับลำคอใหม่)
  const faceMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.52,
    clearcoat: 0.05,
    clearcoatRoughness: 0.18,
    sheen: 0.20,
    sheenColor: new THREE.Color(0xffb599)
  });

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColorNormal.clone(),
    roughness: 0.56,
    clearcoat: 0.04
  });

  const hairMat = new THREE.MeshStandardMaterial({ color: def.hairHex, roughness: 0.50 });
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
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);
    const ny = y / 0.128;
    const nz = z / 0.128;
    const frontFactor = Math.max(0, nz);

    const templeSoft = ny > 0 ? 0.024 * ny * ny : 0;
    const jawT = smoothstep01((-ny - 0.22) / 0.78);
    const cheekFull = Math.exp(-Math.pow((ny + 0.18) / 0.30, 2)) * frontFactor;
    const chinRound = Math.exp(-Math.pow((ny + 0.78) / 0.20, 2)) * frontFactor;

    x *= (0.935 - templeSoft - jawT * 0.075) * (1 + 0.036 * cheekFull);
    y = y * 1.015 + 0.0034 * smoothstep01((-ny - 0.78) / 0.22);
    z = z * (1 - jawT * 0.025) + 0.0030 * cheekFull + 0.0020 * chinRound;
    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();

  const headMesh = tagHitZone(new THREE.Mesh(headGeo, faceMat), 'touch_head');
  headAnchor.add(headMesh);

  // หูและจมูกใช้ faceMat เพื่อให้เปลี่ยนเป็นหน้ากากยางสีเขียวกลืนกันทั้งศีรษะไม่มีติ่งสีเนื้อโผล่ด้านข้าง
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

  // พื้นผมคลุมศีรษะคงที่ตลอดเวลา (ไม่หดหายระหว่างกำลังเปลี่ยนทรงผม) + ส่วนปอยปล่อยและมวยเกล้าสูง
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

  // ดวงตา: ก่อนสวมหน้ากากไม่แต่งหน้า (ซ่อนอายไลเนอร์) / หลังสวมกรีดอายไลเนอร์วิงคมดุดัน + ม่านตาเขียวสด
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

    // เปลือกตาเป็นฝาโค้งบางหุ้มลูกตา
    const lidGeo = new THREE.SphereGeometry(0.0196, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48);
    const lid = new THREE.Mesh(lidGeo, faceMat);
    lid.scale.set(1.20, 0.94, 0.54);
    lid.rotation.x = -0.55;

    // อายไลเนอร์วิงคมดุดัน (แสดงเฉพาะตอนสวมหน้ากาก)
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

  // ริมฝีปากบน-ล่าง (หน้าสดสีธรรมชาติก่อนสวม -> แดงสดอิ่มเงาเมื่อสวมหน้ากาก)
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

  // 3. จุดยึดหน้ากากในมือขวา (handMaskSocket) และจุดยึดหน้ากากบนใบหน้า (faceMaskSocket)
  const handMaskSocket = new THREE.Group();
  handMaskSocket.position.set(-0.035, -0.075, 0.035);
  handMaskSocket.rotation.set(0.35, -1.15, 1.45);
  rig.joints.armR.hand.add(handMaskSocket);

  const faceMaskSocket = new THREE.Group();
  faceMaskSocket.position.set(0, 0.004, 0.132);
  headAnchor.add(faceMaskSocket);

  const chestHoldSocket = new THREE.Group();
  chestHoldSocket.position.set(0, 0.015, 0.30);
  headAnchor.add(chestHoldSocket);

  const { group: woodenMaskGroup, glowEyeMat } = buildAntiqueWoodenMask();
  root.add(woodenMaskGroup);

  // แผ่นยางสีเขียวเงายืดหยุ่นตอนใช้มือแกะจากหลังศีรษะแล้วดึงออกด้านข้าง
  const rubberPeelGeo = new THREE.SphereGeometry(0.095, 22, 16, 0, Math.PI, 0, Math.PI);
  const rubberPeelMat = new THREE.MeshPhysicalMaterial({
    color: 0x5ed62c,
    roughness: 0.14,
    clearcoat: 0.92,
    side: THREE.DoubleSide
  });
  const rubberPeelMesh = new THREE.Mesh(rubberPeelGeo, rubberPeelMat);
  rubberPeelMesh.visible = false;
  root.add(rubberPeelMesh);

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
    faceMaskSocket,
    chestHoldSocket,
    woodenMaskGroup,
    glowEyeMat,
    rubberPeelMesh,
    faceMat,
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
  const { def, bodySkinnedMesh, bodyUniforms, colors } = mannequin;

  // Morph Target บน GPU 60 FPS + อัปเดตความเว้าชุดบอดี้สูทใน Procedural Shader
  bodySkinnedMesh.morphTargetInfluences[0] = bodyM;
  bodyUniforms.uSuitMorph.value = bodyM;

  // สลับทรงผม ปล่อย -> เกล้าสูง (พื้นผมคลุมศีรษะคงที่ตลอดเวลา ไม่แหว่งระหว่างเปลี่ยนร่าง)
  mannequin.hairDown.scale.set(1, Math.max(0.001, 1 - bodyM), 1);
  mannequin.hairDown.visible = bodyM < 0.98;
  mannequin.hairUp.scale.setScalar(Math.max(0.001, bodyM));
  mannequin.hairUp.visible = bodyM > 0.02;

  // หน้ากากยางสีเขียวเงา + ม่านตาสีเขียวสดใส + ก่อนสวมหน้าสดปากแมตต์ธรรมชาติ -> หลังสวมปากแดงอิ่มเงา
  mannequin.faceMat.color.lerpColors(colors.skinColorNormal, colors.maskColorGreen, faceM);
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.54, 0.12, faceM);
  mannequin.faceMat.clearcoat = THREE.MathUtils.lerp(0.03, 0.94, faceM);

  mannequin.irisMat.color.lerpColors(colors.irisColorNormal, colors.irisColorMask, faceM);
  mannequin.irisMat.emissive.lerpColors(colors.irisEmissiveNormal, colors.irisEmissiveMask, faceM);

  mannequin.lipMat.color.lerpColors(colors.lipColorNormal, colors.lipColorMask, faceM);
  mannequin.lipMat.roughness = THREE.MathUtils.lerp(0.56, 0.14, faceM);
  mannequin.lipMat.clearcoat = THREE.MathUtils.lerp(0.04, 0.94, faceM);

  // ก่อนสวมหน้ากาก: หน้าสดไม่แต่งหน้า (ซ่อนอายไลเนอร์) / หลังสวม: กรีดอายไลเนอร์วิงคมเล็กน้อยดูดุดัน
  const linerT = smoothstep01(clamp((faceM - 0.05) / 0.65, 0, 1));
  const showLiner = linerT > 0.01;
  mannequin.leftEye.eyeliner.visible = showLiner;
  mannequin.rightEye.eyeliner.visible = showLiner;
  if (showLiner) {
    const ls = 0.86 + 0.14 * linerT;
    mannequin.leftEye.eyeliner.scale.set(ls, ls, 1);
    mannequin.rightEye.eyeliner.scale.set(ls, ls, 1);
  }

  // นิ้วมือเรียวขึ้นเล็กน้อย + ก่อนสวมเล็บสั้นไม่มีสี -> หลังสวมเล็บงอกยาวเป็นสีดำเงาทรงแอลมอนด์
  const handWidthScale = THREE.MathUtils.lerp(1.0, 0.93, bodyM);
  mannequin.leftHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);
  mannequin.rightHandGroup.scale.set(handWidthScale, 1.0, handWidthScale);

  mannequin.nailMat.color.lerpColors(colors.nailColorNormal, colors.nailColorMask, bodyM);
  mannequin.nailMat.roughness = THREE.MathUtils.lerp(0.48, 0.06, bodyM);
  mannequin.nailMat.clearcoat = THREE.MathUtils.lerp(0.14, 1.0, bodyM);

  for (const nail of mannequin.allNails) {
    const nailLen = THREE.MathUtils.lerp(nail.shortLen, nail.longLen, bodyM);
    const nailWidth = nail.rT * THREE.MathUtils.lerp(0.84, 0.92, bodyM);
    const nailArch = nail.rT * THREE.MathUtils.lerp(0.72, 1.05, bodyM);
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
    mannequin.rubberPeelMesh.visible = false;
    state.maskBlendToFace = state.form === 'mask' ? 1 : 0;
    return;
  }

  state.transformTimer += dt;
  const t = state.transformTimer;
  const charDef = CHARACTERS[state.activeChar];
  const normalName = state.responses?.[state.activeChar]?.normal?.name || `${charDef.label} (ร่างปกติ)`;
  const maskName = state.responses?.[state.activeChar]?.mask?.name || `${charDef.label} (ร่างหน้ากาก)`;

  if (state.transformDir === 1) {
    // === กระบวนการสวมหน้ากากแบบขยายเวลา (รวม 9.8 วินาที) ===
    // จังหวะที่ 1 (0.0 - 2.1 วิ): ยกหน้ากากไม้จากมือขวาขึ้นประคองสองมือแล้วทาบเข้ากับใบหน้า
    if (t < 2.1) {
      const p = t / 2.1;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(1);
      state.maskBlendToFace = smoothstep01(p);
      mannequin.glowEyeMat.opacity = smoothstep01((p - 0.25) / 0.75) * 0.85;
      state.glassesOpacity = p < 0.55 ? 1 : Math.max(0, 1 - (p - 0.55) / 0.35);
      magicLight.intensity = p * 0.75;
    }
    // จังหวะที่ 2A (2.1 - 3.8 วิ): หน้ากากดูดติดหน้า! เซถอยหลังและย่อตัวคล้ายเกือบล้ม + ขัดขืนดึงไม่ออก (<=45) หรือเกร็งรับ (>45)
    else if (t < 3.8) {
      const p = (t - 2.1) / 1.7;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        triggerInteraction(
          state.transformMode === 'resist' ? 'transform_start_resist' : 'transform_start_willing',
          'normal'
        );
        updateHUD(0, state.transformMode === 'resist' ? '⚡ หน้ากากดูดติดหน้า! เซเกือบล้มขณะดึงขัดขืน...' : '⚡ หน้ากากดูดติดหน้าจนเซถอยหลังเกือบล้ม...');
      }
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.glowEyeMat.opacity = 0.82 + Math.sin(t * 16) * 0.18;
      state.faceMorphCurrent = smoothstep01(p * 0.35);
      magicLight.intensity = 0.85 + p * 0.9;
      updateSwirlEffects(dt, p * 0.35);
    }
    // จังหวะที่ 2B (3.8 - 5.5 วิ): ร้องเจ็บปวดขณะหน้ากากหลอมรวมเป็นยางสีเขียวเงาแนบเนื้อ
    else if (t < 5.5) {
      const p = (t - 3.8) / 1.7;
      if (state.beatStep < 2) {
        state.beatStep = 2;
        setCustomSpeech(normalName, charDef.transformBeats.pain);
        updateHUD(0, '🔥 หน้ากากกำลังหลอมรวมเข้ากับร่างกาย...');
      }
      state.glassesOpacity = 0;
      state.maskBlendToFace = 1;
      state.faceMorphCurrent = THREE.MathUtils.lerp(0.35, 1.0, smoothstep01(p));
      state.morphCurrent = smoothstep01(p) * 0.15;

      // หน้ากากไม้ละลายกลายเป็นผิวหน้ากากยางสีเขียวเงา
      mannequin.woodenMaskGroup.visible = p < 0.55;
      mannequin.woodenMaskGroup.scale.set(1 + p * 0.08, 1 + p * 0.08, Math.max(0.05, 1 - p * 1.6));
      magicLight.intensity = 1.6 + Math.sin(p * Math.PI) * 1.4;
      updateSwirlEffects(dt, 0.45 + p * 0.40);
    }
    // จังหวะที่ 3 (5.5 - 8.9 วิ): ครางออกเสียงเมื่อความเจ็บเปลี่ยนเป็นความซ่าน + เปลี่ยนสรีระและชุดช้าๆ
    else if (t < 8.9) {
      const p = (t - 5.5) / 3.4;
      if (state.beatStep < 3) {
        state.beatStep = 3;
        setCustomSpeech(maskName, charDef.transformBeats.moan);
        updateHUD(0, '✨ กำลังปรับสรีระและชุดช้าๆ...');
      }
      state.glassesOpacity = 0;
      state.faceMorphCurrent = 1.0;
      mannequin.woodenMaskGroup.visible = false;
      state.morphCurrent = THREE.MathUtils.lerp(0.15, 1.0, smoothstep01(p));
      magicLight.intensity = 2.2 + Math.sin(p * Math.PI) * 1.6;
      updateSwirlEffects(dt, 0.85 * Math.sin(p * Math.PI * 0.85 + 0.15));
    }
    // จังหวะที่ 4 (8.9 - 9.9 วิ): แปลงร่างเสร็จสมบูรณ์ & โพสท่ามั่นใจ
    else {
      const p = Math.min(1, (t - 8.9) / 1.0);
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      magicLight.intensity = (1 - p) * 2.2;
      updateSwirlEffects(dt, (1 - p) * 0.65);

      if (state.beatStep < 4) {
        state.beatStep = 4;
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
    // === กระบวนการถอดหน้ากาก: แกะจากหลังศีรษะ -> ออกแรงดึงออกด้านข้าง -> กลายเป็นหน้ากากไม้ถือในมือ (รวม 5.4 วินาที) ===
    // ช่วงที่ 1 (0.0 - 1.5 วิ): เอื้อมมือไปด้านหลังศีรษะเพื่อแงะขอบหน้ากากยาง
    if (t < 1.5) {
      const p = t / 1.5;
      mannequin.woodenMaskGroup.visible = false;
      mannequin.rubberPeelMesh.visible = p > 0.65;
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.glassesOpacity = 0;
      magicLight.intensity = p * 0.6;
    }
    // ช่วงที่ 2 (1.5 - 3.3 วิ): ออกแรงดึงหน้ากากยางยืดออกด้านข้างอย่างตึงมือจนหลุดเพี๊ยะ!
    else if (t < 3.3) {
      const p = (t - 1.5) / 1.8;
      if (state.beatStep < 1) {
        state.beatStep = 1;
        setCustomSpeech(maskName, charDef.transformBeats.peelPull);
        updateHUD(0, '💥 กำลังออกแรงดึงหน้ากากออกด้านข้าง...');
      }
      mannequin.woodenMaskGroup.visible = false;
      mannequin.rubberPeelMesh.visible = true;
      state.faceMorphCurrent = Math.max(0.25, 1 - smoothstep01(p) * 0.65);
      state.morphCurrent = 1 - smoothstep01(p) * 0.12;
      magicLight.intensity = 0.7 + p * 1.1;
      updateSwirlEffects(dt, p * 0.40);
    }
    // ช่วงที่ 3 (3.3 - 5.4 วิ): หน้ากากยางหลุดกลายเป็นหน้ากากไม้ในมือขวา + คืนสรีระเดิม + แว่นและคิ้วกลับมา
    else {
      const p = Math.min(1, (t - 3.3) / 2.1);
      if (state.beatStep < 2) {
        state.beatStep = 2;
        state.form = 'normal';
        charStates[state.activeChar].form = 'normal';
        updateHUD(0, '✨ หน้ากากกลายเป็นไม้และกำลังคืนร่างเดิม...');
      }
      mannequin.rubberPeelMesh.visible = false;
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.scale.setScalar(1);
      mannequin.glowEyeMat.opacity = Math.max(0, (1 - p * 2.5) * 0.5);
      state.maskBlendToFace = 0; // ถืออยู่ในมือขวา!

      const eased = smoothstep01(p);
      state.faceMorphCurrent = Math.max(0, 0.35 * (1 - Math.min(1, p * 3.5)));
      state.morphCurrent = THREE.MathUtils.lerp(0.88, 0.0, eased);
      state.glassesOpacity = p > 0.45 ? smoothstep01((p - 0.45) / 0.55) : 0;
      magicLight.intensity = (1 - p) * 1.6;
      updateSwirlEffects(dt, (1 - p) * 0.40);

      if (p > 0.55 && state.beatStep < 3) {
        state.beatStep = 3;
        triggerInteraction('transform_off', 'normal');
      }

      if (p >= 1) {
        state.isTransforming = false;
        state.morphCurrent = 0;
        state.faceMorphCurrent = 0;
        state.glassesOpacity = 1;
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

// ตัวแปรช่วยคำนวณตำแหน่งหน้ากากไม้ แผ่นยางดึงหน้ากาก และจุดแตะพื้นรองเท้าแบบไร้ GC
const _handPos = new THREE.Vector3();
const _handQuat = new THREE.Quaternion();
const _midPos = new THREE.Vector3();
const _midQuat = new THREE.Quaternion();
const _facePos = new THREE.Vector3();
const _faceQuat = new THREE.Quaternion();
const _pullDir = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _footProbe = new THREE.Vector3();

function applySkeletonPoseAndMaskProp(t, dt) {
  const { root, rig, leftEye, rightEye, handMaskSocket, faceMaskSocket, chestHoldSocket, woodenMaskGroup, rubberPeelMesh, swirlGroup } = mannequin;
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
    // 1. ยกหน้ากากไม้จากมือขวาขึ้นประคองสองมือแล้วสวมเข้าใบหน้า + ช่วงท้าย (1.80-2.1 วิ) เริ่มแรงกระชากเซถอยหลัง
    if (tt < 2.1) {
      const p = smoothstep01(tt / 2.1);
      const liftArc = Math.sin(p * Math.PI);
      const latchImpact = tt > 1.78 ? smoothstep01((tt - 1.78) / 0.32) : 0;

      lUpX = THREE.MathUtils.lerp(0.02, -1.42, p);
      rUpX = THREE.MathUtils.lerp(-0.08, -1.42, p);
      lUpZ = THREE.MathUtils.lerp(-0.14, -0.28 - liftArc * 0.06, p);
      rUpZ = THREE.MathUtils.lerp(0.18, 0.28 + liftArc * 0.06, p);
      lFoX = THREE.MathUtils.lerp(-0.16, -1.90, p);
      rFoX = THREE.MathUtils.lerp(-0.28, -1.90, p);
      lFoZ = THREE.MathUtils.lerp(0.08, 0.54, p);
      rFoZ = THREE.MathUtils.lerp(-0.10, -0.54, p);

      headPitchOffset = THREE.MathUtils.lerp(0.14, -0.18, p);
      spinePitch = THREE.MathUtils.lerp(0.04, -0.15, latchImpact);
      chestPitch = -0.09 * latchImpact;

      // เริ่มเซถอยหลังและทรุดเข่าตั้งแต่จังหวะหน้ากากดูดประกบหน้า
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
    // 2A. หน้ากากยึดติดหน้า: เซถอยหลังและย่อตัวคล้ายจะเกือบล้ม! (2.1 - 3.8 วิ)
    else if (tt < 3.8) {
      const p = (tt - 2.1) / 1.7;
      // แรงเซถอยหลังพุ่งสุดช่วงต้นแล้วย่อเข่าประคองตัวไม่ให้หงายหลังล้ม
      const joltBack = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5);
      const balanceCatch = smoothstep01(clamp((p - 0.38) / 0.62, 0, 1));
      const wobble = Math.sin(tt * 7.2) * 0.024 * (1 - p * 0.25);

      hipsZ = THREE.MathUtils.lerp(-0.152, -0.118, balanceCatch);
      hipsX = 0.022 + wobble;
      spineRoll = -wobble * 1.4;

      // ขาซ้าย-ขวาย่อเข่าไม่เท่ากันแบบก้าวถอยสกัดกั้นไม่ให้หงายหลังล้ม (เท้ายังวางแนบพื้น y = 0)
      lThZ = -0.052;
      rThZ = 0.064;
      lThX = THREE.MathUtils.lerp(-0.58, -0.48, balanceCatch) + Math.sin(tt * 9.5) * 0.025;
      lCfX = THREE.MathUtils.lerp(0.96, 0.82, balanceCatch);
      rThX = THREE.MathUtils.lerp(-0.38, -0.32, balanceCatch) - Math.sin(tt * 9.5) * 0.020;
      rCfX = THREE.MathUtils.lerp(0.90, 0.78, balanceCatch);
      lFootX = -(lThX + lCfX);
      rFootX = -(rThX + rCfX);

      if (state.transformMode === 'resist') {
        const pull = Math.sin(tt * 22);
        lUpX = -1.46 + pull * 0.14;
        rUpX = -1.46 - pull * 0.14;
        lUpZ = -0.30;
        rUpZ = 0.30;
        lFoX = -1.84 + pull * 0.16;
        rFoX = -1.84 - pull * 0.16;
        lFoZ = 0.54;
        rFoZ = -0.54;
        spinePitch = THREE.MathUtils.lerp(-0.18 * joltBack, 0.06, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.11, 0.04, balanceCatch);
        headYawOverride = Math.sin(tt * 15) * 0.34;
        headPitchOffset = THREE.MathUtils.lerp(-0.20, -0.06, balanceCatch);
      } else {
        const shiver = Math.sin(tt * 26) * 0.03;
        lUpX = -1.38;
        rUpX = -1.38;
        lUpZ = -0.34 + shiver;
        rUpZ = 0.34 - shiver;
        lFoX = -1.86;
        rFoX = -1.86;
        lFoZ = 0.52;
        rFoZ = -0.52;
        spinePitch = THREE.MathUtils.lerp(-0.16 * joltBack, 0.05, balanceCatch);
        chestPitch = THREE.MathUtils.lerp(-0.10, 0.03, balanceCatch);
        headPitchOffset = THREE.MathUtils.lerp(-0.22, -0.10, balanceCatch);
      }
    }
    // 2B. ร้องเจ็บปวด กุมขมับ/งอตัวเกร็งสะท้านในท่าย่อเข่าก่อนจะค่อยๆ ยืดตัวคราง (3.8 - 5.5 วิ)
    else if (tt < 5.5) {
      const p = (tt - 3.8) / 1.7;
      const easeP = smoothstep01(p);
      const spasm = Math.sin(tt * 24) * 0.05;
      lUpX = -1.42 + spasm;
      rUpX = -1.42 - spasm;
      lUpZ = -0.42;
      rUpZ = 0.42;
      lFoX = -1.90;
      rFoX = -1.90;
      lFoZ = 0.58;
      rFoZ = -0.58;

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

      spinePitch = 0.18 * Math.sin(p * Math.PI) + 0.04 * (1 - easeP);
      chestPitch = 0.14 * Math.sin(p * Math.PI);
      headPitchOffset = 0.24 * Math.sin(p * Math.PI);
      headYawOverride = Math.sin(tt * 12) * 0.18;
    }
    // 3. ยืดตัวขึ้นจากท่าย่อ แอ่นอกครางรับพลังอย่างเย้ายวนขณะสรีระ ความสูง และชุดค่อยๆ เปลี่ยน (5.5 - 8.9 วิ)
    else if (tt < 8.9) {
      const p = smoothstep01((tt - 5.5) / 3.4);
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

      lUpZ = THREE.MathUtils.lerp(-0.42, -0.95, wave);
      rUpZ = THREE.MathUtils.lerp(0.42, 0.95, wave);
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
    // 1. ยกสองมืออ้อมไปด้านหลังศีรษะเพื่อแกะขอบหน้ากากยางจากท้ายทอย (0.0 - 1.5 วิ)
    if (tt < 1.5) {
      const p = smoothstep01(tt / 1.5);
      lUpX = THREE.MathUtils.lerp(0.08, -0.54, p);
      rUpX = THREE.MathUtils.lerp(-0.04, -0.54, p);
      lUpZ = THREE.MathUtils.lerp(-0.62, -2.34, p);
      rUpZ = THREE.MathUtils.lerp(0.22, 2.34, p);
      lFoX = THREE.MathUtils.lerp(-0.24, 0.55, p);
      rFoX = THREE.MathUtils.lerp(-0.16, 0.55, p);
      lFoZ = THREE.MathUtils.lerp(0.96, -2.04, p);
      rFoZ = THREE.MathUtils.lerp(-0.14, 2.04, p);
      lHandY = THREE.MathUtils.lerp(0.38, 0.0, p);
      lHandZ = THREE.MathUtils.lerp(-0.52, 0.0, p);
      headPitchOffset = 0.16 * p;
      spinePitch = 0.06 * p;
    }
    // 2. ออกแรงดึงหน้ากากยางกระชากยืดออกด้านข้างขวาอย่างสุดแรง! (1.5 - 3.3 วิ)
    else if (tt < 3.3) {
      const p = smoothstep01((tt - 1.5) / 1.8);
      const tug = Math.sin(tt * 22) * 0.06 * (1 - p * 0.3);
      // มือซ้ายประคองหลังศีรษะฝั่งซ้าย มือขวากางออกด้านข้างขวา (+X) สุดแขนเพื่อดึงหน้ากากยางยืดออก
      lUpX = -0.48;
      lUpZ = -2.20;
      lFoX = 0.44;
      lFoZ = -1.94;

      rUpX = THREE.MathUtils.lerp(-0.54, -0.20, p) + tug * 0.5;
      rUpZ = THREE.MathUtils.lerp(2.34, 1.66, p) - Math.abs(tug);
      rFoX = THREE.MathUtils.lerp(0.55, -0.24, p);
      rFoZ = THREE.MathUtils.lerp(2.04, 0.20, p);

      // ศีรษะและลำตัวเอียงต้านแรงดึงไปฝั่งซ้ายอย่างชัดเจน
      headYawOverride = -0.46 * p - tug * 0.5;
      headRoll = 0.26 * p;
      headPitchOffset = 0.06;
      spineRoll = 0.10 * p;
      hipsX = -0.032 * p;
    }
    // 3. หน้ากากหลุดติดมือขวากลายเป็นหน้ากากไม้ แล้วค่อยๆ ลดมือลงมาถือข้างลำตัว (3.3 - 5.4 วิ)
    else {
      const p = smoothstep01((tt - 3.3) / 2.1);
      rUpX = THREE.MathUtils.lerp(-0.20, -0.08, p);
      rUpZ = THREE.MathUtils.lerp(1.66, 0.18, p);
      rFoX = THREE.MathUtils.lerp(-0.24, -0.28, p);
      rFoZ = THREE.MathUtils.lerp(0.20, -0.10, p);
      lUpX = THREE.MathUtils.lerp(-0.48, 0.02, p);
      lUpZ = THREE.MathUtils.lerp(-2.20, -0.14, p);
      lFoX = THREE.MathUtils.lerp(0.44, -0.16, p);
      lFoZ = THREE.MathUtils.lerp(-1.94, 0.08, p);
      headYawOverride = THREE.MathUtils.lerp(-0.32, 0.0, p);
      headPitchOffset = THREE.MathUtils.lerp(0.10, 0.0, p);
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
      // มือซ้ายท้าวสะโพกทรง Inverted Heart แบบวางแนบโค้งสะโพกพร้อมโชว์เล็บดำทรงแอลมอนด์ไม่จมเนื้อ
      lUpX = 0.08; lUpZ = -0.60; lFoZ = 1.02; lFoX = -0.24;
      lHandY = 0.38; lHandZ = -0.46;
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
      lUpX = 0.08; lUpZ = -0.58; lFoZ = 1.02; lFoX = -0.24;
      lHandY = 0.38; lHandZ = -0.46;
      rUpX = -0.06; rUpZ = 0.24; rFoZ = -0.16; rFoX = -0.20;
      rHandY = -0.32; rHandZ = 0.08;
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

  // อัปเดตการหมุนของกระดูกทุกชิ้นแบบ Frame-rate Independent (ซิงค์ตรงกันทั้งจอ 30Hz/60Hz/144Hz)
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
      const jitter = (state.isTransforming && state.transformMode === 'resist' && state.transformTimer < 3.8)
        ? Math.sin(state.transformTimer * 30) * 0.004
        : 0;
      woodenMaskGroup.position.copy(_facePos);
      woodenMaskGroup.position.z += jitter;
      woodenMaskGroup.quaternion.copy(_faceQuat);
    }
  }

  // อัปเดตแผ่นหน้ากากยางสีเขียวที่ยืดตามมือขวาตอนออกแรงแกะดึงออกด้านข้าง
  if (rubberPeelMesh.visible) {
    faceMaskSocket.getWorldPosition(_facePos);
    handMaskSocket.getWorldPosition(_handPos);
    root.worldToLocal(_facePos);
    root.worldToLocal(_handPos);

    _pullDir.subVectors(_handPos, _facePos);
    const stretchDist = _pullDir.length();
    rubberPeelMesh.position.lerpVectors(_facePos, _handPos, 0.50);
    if (stretchDist > 0.001) {
      _pullDir.normalize();
      rubberPeelMesh.quaternion.setFromUnitVectors(_upVec, _pullDir);
    }
    const stretchScale = 0.65 + stretchDist * 2.6;
    const thinScale = Math.max(0.35, 0.88 - stretchDist * 0.85);
    rubberPeelMesh.scale.set(thinScale, stretchScale, thinScale * 0.52);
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
