import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ======================================================
// 1. คลังข้อมูลตัวละคร (เพิ่มตัวละครใหม่ได้ในบล็อกนี้เลย)
// ======================================================
const CHARACTERS = {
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
      hipX: 0.191, hipZ: 0.120,
      waistX: 0.146, waistZ: 0.114,
      chestX: 0.138, chestZ: 0.106,
      bellyDepth: 0.042, bellyWidth: 0.02, bellyV: 0.37,
      bustSize: 0.030, bustV: 0.712, bustDroop: 0.10,
      gluteDepth: 0.036, backArch: 0.0,
      armScale: 1.02, legScale: 1.04
    },
    maskBody: {
      hipX: 0.195, hipZ: 0.120,
      waistX: 0.114, waistZ: 0.088,
      chestX: 0.144, chestZ: 0.112,
      bellyDepth: 0.004, bellyWidth: 0.0, bellyV: 0.37,
      bustSize: 0.074, bustV: 0.718, bustDroop: 0.05,
      gluteDepth: 0.074, backArch: 0.022,
      armScale: 0.88, legScale: 1.06
    }
  },
  mom: {
    id: 'mom',
    label: 'คุณแม่',
    hasGlasses: false,
    skinHex: '#f0c0a5',
    stockingHex: '#cfa081',
    hairHex: 0x261c18,
    suitBaseHex: '#c68d4b',
    glassesHex: 0x222222,
    hairStyleNormal: 'long',
    normalBody: {
      hipX: 0.197, hipZ: 0.128,
      waistX: 0.166, waistZ: 0.132,
      chestX: 0.146, chestZ: 0.114,
      bellyDepth: 0.115, bellyWidth: 0.038, bellyV: 0.36,
      bustSize: 0.048, bustV: 0.698, bustDroop: 0.16,
      gluteDepth: 0.048, backArch: 0.008,
      armScale: 1.08, legScale: 1.10
    },
    maskBody: {
      hipX: 0.199, hipZ: 0.124,
      waistX: 0.118, waistZ: 0.090,
      chestX: 0.148, chestZ: 0.116,
      bellyDepth: 0.004, bellyWidth: 0.0, bellyV: 0.36,
      bustSize: 0.084, bustV: 0.718, bustDroop: 0.06,
      gluteDepth: 0.080, backArch: 0.025,
      armScale: 0.90, legScale: 1.10
    }
  }
};

// เก็บสถานะแยกตามตัวละคร
const charStates = {
  nerd: { form: 'normal', mood: 50 },
  mom: { form: 'normal', mood: 50 }
};

const state = {
  activeChar: 'nerd',
  form: 'normal',
  mood: 50,
  morphCurrent: 0,       // 0 = ร่างปกติ, 1 = ร่างหน้ากาก
  faceMorphCurrent: 0,   // 0 = ผิวปกติ+คิ้ว, 1 = ยางเขียวไร้คิ้ว
  glassesOpacity: 1,
  isTransforming: false,
  transformDir: 1,       // 1 = สวมหน้ากาก, -1 = ถอดหน้ากาก
  transformTimer: 0,
  transformMode: 'willing', // 'resist' หรือ 'willing'
  revealTriggered: false,
  currentAnim: 'idle',
  animTimer: 0,
  animDuration: 2.4,
  expression: 'neutral',
  responses: null,
  lastPicked: {},
  mouseNDC: new THREE.Vector2(0, 0)
};

function smoothstep01(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

// ======================================================
// 2. เตรียมฉาก Three.js, กล้อง และแสงสตูดิโอ
// ======================================================
const container = document.getElementById('canvas-container');
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(35, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(0, 1.24, 3.35);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.target.set(0, 1.08, 0);
controls.minDistance = 1.15;
controls.maxDistance = 5.2;
controls.maxPolarAngle = Math.PI / 1.92;

scene.add(new THREE.AmbientLight(0xffffff, 0.72));

const keyLight = new THREE.DirectionalLight(0xfff6ec, 1.75);
keyLight.position.set(2.3, 4.0, 3.0);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.bias = -0.0008;
scene.add(keyLight);

const fillLight = new THREE.DirectionalLight(0xa5c4f5, 0.75);
fillLight.position.set(-2.6, 2.0, 1.6);
scene.add(fillLight);

const rimLight = new THREE.DirectionalLight(0xffffff, 0.9);
rimLight.position.set(-0.8, 3.0, -3.2);
scene.add(rimLight);

const magicLight = new THREE.PointLight(0x66ff33, 0, 5.5);
magicLight.position.set(0, 1.15, 0.85);
scene.add(magicLight);

// พื้นเวที
const floor = new THREE.Mesh(
  new THREE.CylinderGeometry(1.55, 1.68, 0.06, 64),
  new THREE.MeshStandardMaterial({ color: 0x161b25, roughness: 0.55, metalness: 0.15 })
);
floor.position.y = -0.03;
floor.receiveShadow = true;
scene.add(floor);

// ======================================================
// 3. ตัวสร้าง Texture (ลายเสือดาว + ชุดเว้าลึกแบบเรียลไทม์ + หน้ากากไม้)
// ======================================================
function createLeopardPatternCanvas(baseHex) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // ใช้ seed คงที่เพื่อให้ลายไม่กระโดดตอนรีเฟรช
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 230; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 4.5 + rand() * 6.5;
    const rot = rand() * Math.PI;
    ctx.fillStyle = '#23160f';
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.72 + rand() * 0.35), rot, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#854e23';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.52, r * 0.4, rot, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

// วาดผิวหนัง + ชั้นถุงน่องช่วงสะโพก + บอดี้สูทลงบนผืนผ้าใบเดียว (เปลี่ยนความเว้าคอและขอบขาตามค่า morph 0 -> 1)
function drawBodySuitTexture(canvas, skinHex, stockingHex, leopardCanvas, m) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, W, H);

  const steps = 180;
  const topPts = [];
  const botPts = [];
  const stockingTopPts = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0.5 = กลางอกด้านหน้า, 0.25/0.75 = ด้านข้าง, 0/1 = กลางหลัง
    const dFront = Math.abs(u - 0.5);

    // ขอบบนของชุด: ร่างปกติเป็นเกาะอกโค้งรับเนินอกเบาๆ -> ร่างหน้ากากเป็นคอวีลึกที่โอบประคองใต้และข้างหน้าอกอย่างสมจริง
    const sweetNormal = Math.exp(-Math.pow((dFront - 0.08) / 0.065, 2)) * 0.014
      - Math.exp(-Math.pow(dFront / 0.045, 2)) * 0.012;
    const vTopNormal = 0.785 + sweetNormal - 0.048 * Math.pow(dFront * 2, 2);

    const plunge = Math.exp(-Math.pow(dFront / 0.044, 1.45)) * 0.192;
    const cupLift = Math.exp(-Math.pow((dFront - 0.090) / 0.056, 2)) * 0.026;
    const sideBackT = smoothstep01((dFront - 0.105) / 0.395);
    const backDrop = Math.pow(sideBackT, 1.15) * 0.215;
    const vTopMask = 0.768 + cupLift - plunge - backDrop;
    const vTop = THREE.MathUtils.lerp(vTopNormal, vTopMask, m);

    // ขอบล่างของชุด: ปกติเว้าพอดี -> หลังสวมหน้ากากเว้าขาด้านข้างสูง (High-cut) รับเส้นสะโพก
    const hipArchNormal = Math.exp(-Math.pow((dFront - 0.24) / 0.105, 2)) * 0.19;
    const vBotNormal = 0.015 + hipArchNormal;
    const hipArchMask = Math.exp(-Math.pow((dFront - 0.23) / 0.135, 2)) * 0.405;
    const cheekyBack = Math.exp(-Math.pow((0.5 - dFront) / 0.10, 2)) * 0.165;
    const vBotMask = 0.01 + hipArchMask + cheekyBack;
    const vBot = THREE.MathUtils.lerp(vBotNormal, vBotMask, m);

    // ขอบบนของถุงน่องซ่อนอยู่ใต้ชุดบริเวณเอวเสมอ เพื่อให้ส่วนสะโพกที่เว้าสูงแสดงสีถุงน่องกลมกลืนกับต้นขา
    const vStockingTop = Math.min(0.49, vTop - 0.03);

    topPts.push({ x: u * W, y: (1 - vTop) * H });
    botPts.push({ x: u * W, y: (1 - Math.min(vBot, vTop - 0.06)) * H });
    stockingTopPts.push({ x: u * W, y: (1 - vStockingTop) * H });
  }

  // ระบายชั้นถุงน่องตั้งแต่ระดับเอว/สะโพกลงไปถึงปลายล่างสุดก่อนวาดชุดทับ
  ctx.fillStyle = stockingHex;
  ctx.beginPath();
  ctx.moveTo(stockingTopPts[0].x, stockingTopPts[0].y);
  for (let i = 1; i < stockingTopPts.length; i++) {
    ctx.lineTo(stockingTopPts[i].x, stockingTopPts[i].y);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
  for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i].x, botPts[i].y);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(leopardCanvas, 0, 0, W, H);
  ctx.restore();

  // ขอบเย็บชุดบางๆ ให้ดูคมชัด
  ctx.strokeStyle = 'rgba(38, 22, 12, 0.65)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i].x, topPts[i].y);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(botPts[0].x, botPts[0].y);
  for (let i = 1; i < botPts.length; i++) ctx.lineTo(botPts[i].x, botPts[i].y);
  ctx.stroke();
}

function createWoodenMaskTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#4e5f46';
  ctx.fillRect(0, 0, 256, 320);

  // ลายเสี้ยนไม้แนวตั้ง
  for (let x = 0; x < 256; x += 4) {
    ctx.strokeStyle = x % 8 === 0 ? 'rgba(32,40,28,0.45)' : 'rgba(110,136,92,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(x * 0.1) * 6, 110, x - Math.cos(x * 0.1) * 6, 220, x, 320);
    ctx.stroke();
  }

  // ช่องตาและช่องปากสีเข้ม
  ctx.fillStyle = '#121810';
  ctx.beginPath();
  ctx.ellipse(84, 126, 26, 15, -0.08, 0, Math.PI * 2);
  ctx.ellipse(172, 126, 26, 15, 0.08, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(128, 232, 24, 12, 0, 0, Math.PI * 2);
  ctx.fill();

  // สันจมูกไม้
  ctx.fillStyle = 'rgba(130, 155, 108, 0.35)';
  ctx.fillRect(118, 122, 20, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ======================================================
// 4. ตัวสร้างลำตัวและข้อต่อแบบปั้นเนียนไร้รอยต่อ
// ======================================================
const TORSO_RINGS = 56;
const TORSO_SEGS = 64;

// สร้างเส้นโค้ง Monotone Cubic Hermite Spline ไร้รอยหักมุมและไม่ปูดเป็นก้อนระหว่างจุดควบคุม
function createMonotoneSpline(xs, ys) {
  const n = xs.length;
  const d = new Array(n - 1);
  const m = new Array(n);

  for (let k = 0; k < n - 1; k++) {
    d[k] = (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  }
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
      const a = m[k] / d[k];
      const b = m[k + 1] / d[k];
      const s = a * a + b * b;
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
    const t = (v - xs[k]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[k] + h10 * h * m[k] + h01 * ys[k + 1] + h11 * h * m[k + 1];
  };
}

function sampleTorsoPositions(p) {
  const stride = TORSO_SEGS + 1;
  const positions = new Float32Array((TORSO_RINGS + 1) * stride * 3);

  // คำนวณรัศมีลำตัวตามระดับความสูง v (0 = เป้า/สะโพกล่าง, 1 = โคนคอ) ให้โค้งเป็นนาฬิกาทรายรับกับต้นขาแบบไร้รอยหยัก
  const ctrlPts = [
    { v: 0.00, rx: 0.032, rz: 0.038 },
    { v: 0.08, rx: p.hipX * 0.70, rz: p.hipZ * 0.74 },
    { v: 0.14, rx: p.hipX * 0.92, rz: p.hipZ * 0.92 },
    { v: 0.19, rx: p.hipX, rz: p.hipZ },
    { v: 0.28, rx: THREE.MathUtils.lerp(p.waistX, p.hipX, 0.88), rz: THREE.MathUtils.lerp(p.waistZ, p.hipZ, 0.88) },
    { v: 0.40, rx: THREE.MathUtils.lerp(p.waistX, p.hipX, 0.42), rz: THREE.MathUtils.lerp(p.waistZ, p.hipZ, 0.44) },
    { v: 0.53, rx: p.waistX, rz: p.waistZ },
    { v: 0.68, rx: p.chestX * 0.97, rz: p.chestZ * 0.98 },
    { v: 0.78, rx: p.chestX * 1.04, rz: p.chestZ * 0.96 },
    { v: 0.86, rx: p.chestX * 1.11, rz: p.chestZ * 0.84 },
    { v: 0.94, rx: 0.084, rz: 0.066 },
    { v: 1.00, rx: 0.047, rz: 0.047 }
  ];
  const vs = ctrlPts.map((pt) => pt.v);
  const evalRx = createMonotoneSpline(vs, ctrlPts.map((pt) => pt.rx));
  const evalRz = createMonotoneSpline(vs, ctrlPts.map((pt) => pt.rz));

  let idx = 0;
  for (let i = 0; i <= TORSO_RINGS; i++) {
    const v = i / TORSO_RINGS;
    const baseY = -0.11 + v * 0.67;
    const rx = evalRx(v);
    const rz = evalRz(v);

    for (let j = 0; j <= TORSO_SEGS; j++) {
      const u = j / TORSO_SEGS;
      const theta = u * Math.PI * 2 + Math.PI; // u=0.5 คือด้านหน้าตรง (+Z)
      const frontAngle = (u - 0.5) * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let x = rx * sinT;
      let z = rz * cosT;
      let y = baseY;

      // เกลี่ยช่วงขาหนีบด้านหน้าให้แนบเข้าในกระบอกต้นขาอย่างเรียบเนียน ไม่ปูดล้ำหน้าต้นขา
      if (v < 0.19 && cosT > 0) {
        const groinT = 1 - v / 0.19;
        const centerGusset = Math.exp(-Math.pow(sinT / 0.28, 2));
        z += 0.018 * groinT * centerGusset * cosT;
      }

      // หน้าท้องอวบ / ท้องคุณแม่ (ด้านหน้า +Z)
      if (cosT > 0) {
        const bellyGauss = Math.exp(-Math.pow((v - p.bellyV) / 0.145, 2));
        const frontFocus = Math.pow(cosT, 1.35);
        z += p.bellyDepth * bellyGauss * frontFocus;
        x += Math.sign(x) * p.bellyWidth * bellyGauss * Math.abs(sinT);
      }

      // บั้นท้ายโค้งมน (ด้านหลัง -Z) และแอ่นหลังส่วนล่าง
      if (cosT < 0) {
        const backFocus = Math.pow(-cosT, 1.5);
        const gluteGauss = Math.exp(-Math.pow((v - 0.18) / 0.115, 2));
        z -= p.gluteDepth * gluteGauss * backFocus;

        // ร่องกึ่งกลางสะโพกด้านหลังเบาๆ
        const backCenter = Math.exp(-Math.pow(sinT / 0.16, 2));
        z += 0.012 * gluteGauss * backCenter;

        // แอ่นเอวด้านหลัง
        const archGauss = Math.exp(-Math.pow((v - 0.50) / 0.125, 2));
        z += p.backArch * archGauss * backFocus;
      }

      // หน้าอกปั้นโค้งมนเป็นธรรมชาติ (ทรงโดมกึ่งหยดน้ำ อิ่มกลม ไม่แหลมเป็นกรวย + มีร่องอกละมุน)
      if (cosT > 0.05) {
        const frontBlend = smoothstep01((cosT - 0.05) / 0.25);
        for (const side of [-1, 1]) {
          const dAngle = frontAngle - side * 0.48;
          const radA = side * dAngle < 0 ? 0.46 : 0.54;
          const da = dAngle / radA;
          const radV = v >= p.bustV ? 0.135 : 0.098;
          const dv = (v - p.bustV) / radV;
          const dist2 = da * da + dv * dv;
          if (dist2 < 1.0) {
            const u2 = 1.0 - dist2;
            const dome = Math.pow(u2, 1.45) * (1.0 + 0.62 * dist2);
            const bump = p.bustSize * dome * frontBlend;
            z += bump;
            x += side * bump * 0.16;
            y -= bump * p.bustDroop;
          }
        }
      }

      positions[idx++] = x;
      positions[idx++] = y;
      positions[idx++] = z;
    }
  }
  return positions;
}

function buildSculptedTorsoGeometry(charDef) {
  const geom = new THREE.BufferGeometry();
  const normPos = sampleTorsoPositions(charDef.normalBody);
  const maskPos = sampleTorsoPositions(charDef.maskBody);
  const curPos = new Float32Array(normPos);

  const stride = TORSO_SEGS + 1;
  const uvs = new Float32Array((TORSO_RINGS + 1) * stride * 2);
  let uvIdx = 0;
  for (let i = 0; i <= TORSO_RINGS; i++) {
    const v = i / TORSO_RINGS;
    for (let j = 0; j <= TORSO_SEGS; j++) {
      uvs[uvIdx++] = j / TORSO_SEGS;
      uvs[uvIdx++] = v;
    }
  }

  const indices = [];
  for (let i = 0; i < TORSO_RINGS; i++) {
    for (let j = 0; j < TORSO_SEGS; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      if (j < TORSO_SEGS / 2) {
        indices.push(a, b, d, a, d, c);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  geom.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
  geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return { geom, normPos, maskPos };
}

// สร้างชิ้นส่วนแขน/ขาแบบโค้งมนด้วย LatheGeometry (เรียงจุดจากล่างขึ้นบนเพื่อให้แสงเงาถูกต้อง)
function makeLatheLimb(radiiPairs, segs = 24) {
  const pts = radiiPairs.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(pts, segs);
}

// ======================================================
// 5. สร้างตัวละคร 3D ทั้งตัวตาม Character Profile
// ======================================================
const hitTargets = [];
let mannequin = null;
const woodenMaskTex = createWoodenMaskTexture();

function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hitTargets.push(mesh);
  return mesh;
}

function buildCharacter(charId) {
  // ล้างตัวละครเก่าก่อนสร้างใหม่
  if (mannequin && mannequin.root) {
    scene.remove(mannequin.root);
  }
  hitTargets.length = 0;

  const def = CHARACTERS[charId];
  const root = new THREE.Group();
  scene.add(root);

  const skinColorNormal = new THREE.Color(def.skinHex);
  const maskColorGreen = new THREE.Color(0x74d932);
  const lipColorNormal = new THREE.Color(0xd97873);
  const lipColorMask = new THREE.Color(0x111113);

  const bodySkinMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.56,
    clearcoat: 0.05,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffb599)
  });

  const faceMat = new THREE.MeshPhysicalMaterial({
    color: skinColorNormal.clone(),
    roughness: 0.55,
    clearcoat: 0.05,
    clearcoatRoughness: 0.22,
    sheen: 0.25,
    sheenColor: new THREE.Color(0xffb599)
  });

  const lipMat = new THREE.MeshPhysicalMaterial({
    color: lipColorNormal.clone(),
    roughness: 0.35,
    clearcoat: 0.65
  });

  const stockingMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(def.stockingHex),
    roughness: 0.50,
    metalness: 0.0,
    clearcoat: 0.08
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

  // สร้างลำตัวปั้นชิ้นเดียว + ผ้าลายเสือดาวแบบเปลี่ยนความเว้าได้
  const suitCanvas = document.createElement('canvas');
  suitCanvas.width = 512;
  suitCanvas.height = 512;
  const leopardCanvas = createLeopardPatternCanvas(def.suitBaseHex);
  drawBodySuitTexture(suitCanvas, def.skinHex, def.stockingHex, leopardCanvas, 0);

  const suitTexture = new THREE.CanvasTexture(suitCanvas);
  suitTexture.colorSpace = THREE.SRGBColorSpace;
  const torsoMat = new THREE.MeshPhysicalMaterial({
    map: suitTexture,
    roughness: 0.50,
    clearcoat: 0.08
  });

  const pelvis = new THREE.Group();
  pelvis.position.y = 0.88;
  root.add(pelvis);

  const torsoGroup = new THREE.Group();
  pelvis.add(torsoGroup);

  const { geom: torsoGeo, normPos, maskPos } = buildSculptedTorsoGeometry(def);
  const torsoMesh = tagHitZone(new THREE.Mesh(torsoGeo, torsoMat), 'touch_body');
  torsoGroup.add(torsoMesh);

  // ขาแบบโค้งมนไร้รอยหักตรงโคนขา + ข้อต่อเข่า + รองเท้าที่เปลี่ยนเป็นส้นสูงได้
  function makeSmoothLeg(side) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * 0.098, -0.02, 0.004);

    const thighGeo = makeLatheLimb([
      [0.054, -0.42], [0.060, -0.35], [0.076, -0.24],
      [0.086, -0.14], [0.091, -0.05], [0.091, 0.02],
      [0.086, 0.055], [0.072, 0.09], [0.045, 0.12], [0.004, 0.14]
    ], 28);
    const thigh = tagHitZone(new THREE.Mesh(thighGeo, stockingMat), 'touch_body');
    legGroup.add(thigh);

    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.054, 18, 16), stockingMat);
    kneeCap.position.set(0, -0.42, 0.004);
    legGroup.add(kneeCap);

    const calfGeo = makeLatheLimb([
      [0.032, -0.81], [0.038, -0.74], [0.055, -0.60],
      [0.060, -0.52], [0.054, -0.42]
    ]);
    const calf = new THREE.Mesh(calfGeo, stockingMat);
    calf.castShadow = true;
    legGroup.add(calf);

    // เท้าและรองเท้าส้นสูง (ยืดส้นขึ้นตอนแปลงร่าง)
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.28, metalness: 0.65 });
    const footGroup = new THREE.Group();
    footGroup.position.set(0, -0.83, 0.02);
    const shoeBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.095, 10, 14), shoeMat);
    shoeBase.rotation.x = Math.PI / 2;
    shoeBase.scale.set(1.0, 1.0, 0.62);
    shoeBase.position.set(0, -0.02, 0.035);
    const heelSpike = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.005, 0.07, 10), shoeMat);
    heelSpike.position.set(0, -0.04, -0.022);
    heelSpike.scale.y = 0.2;
    footGroup.add(shoeBase, heelSpike);
    legGroup.add(footGroup);

    return { legGroup, heelSpike, footGroup };
  }
  const leftLeg = makeSmoothLeg(-1);
  const rightLeg = makeSmoothLeg(1);
  pelvis.add(leftLeg.legGroup, rightLeg.legGroup);

  // แขนแบบโค้งมน + หัวไหล่ + ศอก + มือและนิ้วมือ
  function makeSmoothArm(side) {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.set(side * 0.168, 0.455, -0.005);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 16), bodySkinMat);
    deltoid.castShadow = true;
    shoulderPivot.add(deltoid);

    const upperArmGeo = makeLatheLimb([
      [0.032, -0.25], [0.036, -0.17], [0.042, -0.07], [0.043, 0.0]
    ], 20);
    const upperArm = tagHitZone(new THREE.Mesh(upperArmGeo, bodySkinMat), 'touch_body');
    shoulderPivot.add(upperArm);

    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = -0.25;
    shoulderPivot.add(elbowPivot);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 14), bodySkinMat);
    elbowPivot.add(elbowBall);

    const foreArmGeo = makeLatheLimb([
      [0.021, -0.24], [0.026, -0.16], [0.033, -0.06], [0.032, 0.0]
    ], 20);
    const foreArm = new THREE.Mesh(foreArmGeo, bodySkinMat);
    foreArm.castShadow = true;
    elbowPivot.add(foreArm);

    // ข้อมือ ฝ่ามือ และนิ้วมือ
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.245;
    const wrist = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 12), bodySkinMat);
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.027, 14, 14), bodySkinMat);
    palm.scale.set(0.95, 1.18, 0.55);
    palm.position.y = -0.025;

    const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.036, 8, 10), bodySkinMat);
    fingers.scale.set(1.3, 1.0, 0.52);
    fingers.position.set(0, -0.062, 0.005);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.022, 6, 8), bodySkinMat);
    thumb.position.set(-side * 0.024, -0.032, 0.012);
    thumb.rotation.z = side * 0.48;

    handGroup.add(wrist, palm, fingers, thumb);
    elbowPivot.add(handGroup);

    return { shoulderPivot, elbowPivot, handGroup };
  }
  const leftArm = makeSmoothArm(-1);
  const rightArm = makeSmoothArm(1);
  torsoGroup.add(leftArm.shoulderPivot, rightArm.shoulderPivot);

  // ลำคอโค้งเชื่อมเข้ากับโคนคอและศีรษะ
  const neckGeo = makeLatheLimb([
    [0.052, 0.53], [0.044, 0.58], [0.045, 0.65]
  ], 20);
  const neck = new THREE.Mesh(neckGeo, bodySkinMat);
  neck.castShadow = true;
  torsoGroup.add(neck);

  // ศีรษะและใบหน้า (ทรงหน้ารูปไข่โค้งมน แก้มอิ่มละมุน และคางมนเป็นธรรมชาติ ไม่แหลมเป็นสามเหลี่ยม)
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.725;
  torsoGroup.add(headPivot);

  const headGeo = new THREE.SphereGeometry(0.132, 44, 40);
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    let x = hPos.getX(i);
    let y = hPos.getY(i);
    let z = hPos.getZ(i);
    const ny = y / 0.132;
    const nz = z / 0.132;
    const frontFactor = Math.max(0, nz);

    // ปรับสัดส่วนกว้าง-ยาวแบบต่อเนื่องทั่วทั้งใบหน้า (ไม่มีรอยหักตรง y = 0)
    const templeSoft = ny > 0 ? 0.025 * ny * ny : 0;
    const jawT = smoothstep01((-ny - 0.22) / 0.78);
    const cheekFull = Math.exp(-Math.pow((ny + 0.18) / 0.30, 2)) * frontFactor;
    const chinRound = Math.exp(-Math.pow((ny + 0.78) / 0.20, 2)) * frontFactor;

    x *= (0.935 - templeSoft - jawT * 0.075) * (1 + 0.038 * cheekFull);
    y = y * 1.015 + 0.0035 * smoothstep01((-ny - 0.78) / 0.22);
    z = z * (1 - jawT * 0.025) + 0.0032 * cheekFull + 0.0022 * chinRound;

    hPos.setXYZ(i, x, y, z);
  }
  headGeo.computeVertexNormals();

  const headMesh = tagHitZone(new THREE.Mesh(headGeo, faceMat), 'touch_head');
  headPivot.add(headMesh);

  // หูซ้าย-ขวา และสันจมูก
  const earGeo = new THREE.SphereGeometry(0.022, 12, 12);
  const earL = new THREE.Mesh(earGeo, bodySkinMat);
  earL.scale.set(0.45, 1.25, 0.8);
  earL.position.set(-0.121, -0.008, -0.005);
  const earR = earL.clone();
  earR.position.x = 0.121;

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 14), faceMat);
  nose.scale.set(0.85, 1.3, 1.15);
  nose.position.set(0, -0.015, 0.129);
  headPivot.add(earL, earR, nose);

  // แว่นตา (แสดงเฉพาะตัวละครที่ hasGlasses: true และซ่อนชั่วคราวตอนสวมหน้ากาก)
  const glassesGroup = new THREE.Group();
  glassesGroup.position.set(0, 0.014, 0.140);
  const frameGeo = new THREE.TorusGeometry(0.029, 0.0042, 12, 24);
  const lensGeo = new THREE.CircleGeometry(0.028, 20);
  const frameL = new THREE.Mesh(frameGeo, glassFrameMat);
  frameL.position.x = -0.041;
  const lensL = new THREE.Mesh(lensGeo, glassLensMat);
  lensL.position.x = -0.041;
  const frameR = new THREE.Mesh(frameGeo, glassFrameMat);
  frameR.position.x = 0.041;
  const lensR = new THREE.Mesh(lensGeo, glassLensMat);
  lensR.position.x = 0.041;
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.005, 0.006), glassFrameMat);
  const templeL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.005, 0.12), glassFrameMat);
  templeL.position.set(-0.072, 0.004, -0.06);
  const templeR = templeL.clone();
  templeR.position.x = 0.072;
  glassesGroup.add(frameL, lensL, frameR, lensR, bridge, templeL, templeR);
  glassesGroup.visible = def.hasGlasses;
  headPivot.add(glassesGroup);

  // ทรงผมร่างปกติ (แยกทรงผมระหว่างสาวเนิร์ดกับคุณแม่)
  const hairDown = new THREE.Group();
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.141, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.42),
    hairMat
  );
  hairCap.position.set(0, 0.014, -0.012);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.142, 24, 20), hairMat);
  hairBack.scale.set(1.02, 1.05, 0.72);
  hairBack.position.set(0, 0.0, -0.065);

  const hairLen = def.hairStyleNormal === 'long' ? 0.44 : 0.30;
  const hairStrands = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.155, hairLen, 22), hairMat);
  hairStrands.scale.set(1.02, 1, 0.48);
  hairStrands.position.set(0, -0.04 - hairLen * 0.35, -0.09);

  const lockLen = def.hairStyleNormal === 'long' ? 0.30 : 0.19;
  const sideLockL = new THREE.Mesh(new THREE.CapsuleGeometry(0.021, lockLen, 8, 12), hairMat);
  sideLockL.position.set(-0.125, -0.02 - lockLen * 0.25, 0.018);
  const sideLockR = sideLockL.clone();
  sideLockR.position.x = 0.125;

  const bangs = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.145, 8, 12), hairMat);
  bangs.rotation.z = Math.PI / 2;
  bangs.position.set(0, 0.092, 0.104);

  hairDown.add(hairCap, hairBack, hairStrands, sideLockL, sideLockR, bangs);
  headPivot.add(hairDown);

  // ทรงผมร่างสวมหน้ากาก (เกล้าสูงมีวอลลุ่ม + ปอยผมหวานข้างแก้ม)
  const hairUp = new THREE.Group();
  const hairCapUp = hairCap.clone();
  const hairBackUp = hairBack.clone();
  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.094, 22, 20), hairMat);
  hairBun.scale.set(1.05, 0.92, 1.0);
  hairBun.position.set(0, 0.188, -0.025);
  const wispL = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.16, 6, 8), hairMat);
  wispL.position.set(-0.112, -0.04, 0.065);
  wispL.rotation.z = 0.16;
  const wispR = wispL.clone();
  wispR.position.x = 0.112;
  wispR.rotation.z = -0.16;
  const glamBangs = bangs.clone();
  hairUp.add(hairCapUp, hairBackUp, hairBun, wispL, wispR, glamBangs);
  hairUp.scale.setScalar(0.001);
  headPivot.add(hairUp);

  // ดวงตาแบบมีไฮไลต์แววตา + เปลือกตา + คิ้ว (คิ้วจะหายเมื่อสวมหน้ากาก)
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x35221c, roughness: 0.1 });
  const hiMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x261b17, roughness: 0.65 });

  function makeEye(side) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.041, 0.014, 0.122);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 16), eyeWhiteMat);
    white.scale.set(1.18, 0.90, 0.52);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 14), irisMat);
    pupil.position.z = 0.009;
    pupil.scale.set(1.1, 1.1, 0.5);
    const hi = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 8, 8), hiMat);
    hi.position.set(0.004, 0.004, 0.014);
    const lash = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.0045, 0.012), lashMat);
    lash.position.set(0, 0.015, 0.008);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.018), faceMat);
    lid.position.set(0, 0.017, 0.006);
    eyeGroup.add(white, pupil, hi, lash, lid);
    return { eyeGroup, pupil, lid };
  }
  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);
  headPivot.add(leftEye.eyeGroup, rightEye.eyeGroup);

  const browL = new THREE.Mesh(new THREE.CapsuleGeometry(0.0042, 0.036, 6, 8), browMat);
  browL.rotation.z = Math.PI / 2;
  browL.position.set(-0.042, 0.046, 0.123);
  const browR = browL.clone();
  browR.position.x = 0.042;
  headPivot.add(browL, browR);

  // ริมฝีปากบน-ล่าง
  const mouthGroup = new THREE.Group();
  mouthGroup.position.set(0, -0.054, 0.123);
  const upperLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0065, 0.026, 6, 10), lipMat);
  upperLip.rotation.z = Math.PI / 2;
  upperLip.position.y = 0.003;
  const lowerLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.024, 6, 10), lipMat);
  lowerLip.rotation.z = Math.PI / 2;
  lowerLip.position.y = -0.004;
  mouthGroup.add(upperLip, lowerLip);
  headPivot.add(mouthGroup);

  // หน้ากากไม้แบบโค้งรับใบหน้า + แสงสีเขียวจากช่องตา
  const woodenMaskGroup = new THREE.Group();
  const maskPlane = new THREE.PlaneGeometry(0.165, 0.215, 16, 18);
  const mp = maskPlane.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const mx = mp.getX(i);
    const my = mp.getY(i);
    const mz = -(mx * mx) * 3.1 - (my * my) * 0.9;
    mp.setZ(i, mz);
  }
  maskPlane.computeVertexNormals();
  const woodenMaskMesh = new THREE.Mesh(
    maskPlane,
    new THREE.MeshStandardMaterial({ map: woodenMaskTex, roughness: 0.85, side: THREE.DoubleSide })
  );
  const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0x8dff45, transparent: true, opacity: 0 });
  const glowEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 10), glowEyeMat);
  glowEyeL.position.set(-0.032, 0.02, -0.005);
  const glowEyeR = glowEyeL.clone();
  glowEyeR.position.x = 0.032;
  woodenMaskGroup.add(woodenMaskMesh, glowEyeL, glowEyeR);
  woodenMaskGroup.visible = false;
  headPivot.add(woodenMaskGroup);

  // วงแสงสีเขียว + ละอองพลังลอยรอบตัวตอนแปลงร่าง
  const swirlGroup = new THREE.Group();
  swirlGroup.position.y = 1.08;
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

  const pCount = 65;
  const pPos = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 0.28 + Math.random() * 0.38;
    pPos[i * 3] = Math.cos(ang) * rad;
    pPos[i * 3 + 1] = (Math.random() - 0.5) * 1.4;
    pPos[i * 3 + 2] = Math.sin(ang) * rad;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({ color: 0x99ff55, size: 0.045, transparent: true, opacity: 0 });
  const particles = new THREE.Points(pGeo, pMat);
  swirlGroup.add(particles);

  mannequin = {
    def, root, pelvis, torsoGroup, torsoGeo, normPos, maskPos,
    suitCanvas, leopardCanvas, suitTexture,
    leftLeg, rightLeg, leftArm, rightArm, headPivot,
    hairDown, hairUp, glassesGroup, glassFrameMat, glassLensMat,
    leftEye, rightEye, browL, browR, mouthGroup,
    woodenMaskGroup, glowEyeMat,
    faceMat, lipMat, swirlGroup, swirlRings, particles, pMat,
    colors: { skinColorNormal, maskColorGreen, lipColorNormal, lipColorMask },
    lastMorphApplied: -1
  };
}

// ======================================================
// 6. ระบบ UI, อารมณ์ 1–100 และคลังคำพูดหลายตัวละคร
// ======================================================
const ui = {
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
  state.animDuration = 2.4;
  state.expression = picked.expression || 'neutral';

  ui.speakerName.textContent = formData.name;
  ui.speechText.textContent = picked.text;
  updateHUD(delta);
}

function switchCharacter(charId) {
  if (state.isTransforming || !CHARACTERS[charId]) return;
  // บันทึกสถานะตัวเดิมไว้ก่อนสลับ
  charStates[state.activeChar] = { form: state.form, mood: state.mood };

  state.activeChar = charId;
  const saved = charStates[charId];
  state.form = saved.form;
  state.mood = saved.mood;
  state.morphCurrent = saved.form === 'mask' ? 1 : 0;
  state.faceMorphCurrent = saved.form === 'mask' ? 1 : 0;
  state.glassesOpacity = saved.form === 'mask' ? 0 : 1;
  state.currentAnim = 'idle';
  state.expression = saved.form === 'mask' ? 'smirk' : 'neutral';

  buildCharacter(charId);
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);

  ui.charBtns.forEach((b) => b.classList.toggle('active', b.dataset.char === charId));
  const formName = state.responses?.[charId]?.[state.form]?.name || CHARACTERS[charId].label;
  ui.speakerName.textContent = formName;
  ui.speechText.textContent = `สลับมาที่ "${CHARACTERS[charId].label}" แล้ว ลองกดปุ่มคำสั่งหรือสวมหน้ากากได้เลย`;
  updateHUD(0);
}

// เริ่มสร้างตัวละครแรกและโหลดคำพูด
buildCharacter('nerd');

fetch('./responses.json')
  .then((res) => res.json())
  .then((data) => {
    state.responses = data;
    ui.speakerName.textContent = data.nerd.normal.name;
    ui.speechText.textContent = 'พร้อมใช้งานแล้วค่ะ ลองกดปุ่มด้านบนเพื่อสลับตัวละคร หรือลองลดอารมณ์ให้ ≤ 45 แล้วกดสวมหน้ากากดูนะคะ';
    updateHUD(0);
  })
  .catch(() => {
    ui.speechText.textContent = 'โหลด responses.json ไม่สำเร็จ กรุณาตรวจสอบไฟล์ responses.json บน GitHub';
  });

// ปุ่มสลับตัวละคร
ui.charBtns.forEach((btn) => {
  btn.addEventListener('click', () => switchCharacter(btn.dataset.char));
});

// ปุ่มสวม / ถอดหน้ากาก
ui.btnMask.addEventListener('click', () => {
  if (state.isTransforming) return;
  state.isTransforming = true;
  state.transformTimer = 0;
  state.revealTriggered = false;

  if (state.form === 'normal') {
    state.transformDir = 1;
    state.transformMode = state.mood <= 45 ? 'resist' : 'willing';
    triggerInteraction(
      state.transformMode === 'resist' ? 'transform_start_resist' : 'transform_start_willing',
      'normal'
    );
    updateHUD(0, state.transformMode === 'resist' ? '⚡ กำลังขัดขืนหน้ากาก...' : '⚡ กำลังเปลี่ยนร่าง...');
  } else {
    state.transformDir = -1;
    state.form = 'normal';
    charStates[state.activeChar].form = 'normal';
    triggerInteraction('transform_off', 'normal');
    updateHUD(0, '✨ กำลังถอดหน้ากาก...');
  }
});

ui.actionBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (!state.isTransforming) triggerInteraction(btn.dataset.action);
  });
});

// มองตามเมาส์/นิ้ว และแตะตัวละคร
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
// 7. อัปเดตสรีระ, ชุดเว้าลึก, คิ้ว, แว่นตา และลำดับแปลงร่าง 4 จังหวะ
// ======================================================
function applyBodyAndAppearance(bodyM, faceM) {
  if (!mannequin) return;
  const { def, torsoGeo, normPos, maskPos, suitCanvas, leopardCanvas, suitTexture } = mannequin;

  // อัปเดตจุดยอดของลำตัวและลายชุดเว้าลึกเฉพาะเมื่อค่า morph เปลี่ยน
  if (Math.abs(bodyM - mannequin.lastMorphApplied) > 0.002) {
    mannequin.lastMorphApplied = bodyM;
    const posAttr = torsoGeo.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < arr.length; i++) {
      arr[i] = normPos[i] + (maskPos[i] - normPos[i]) * bodyM;
    }
    posAttr.needsUpdate = true;
    torsoGeo.computeVertexNormals();

    drawBodySuitTexture(suitCanvas, def.skinHex, def.stockingHex, leopardCanvas, bodyM);
    suitTexture.needsUpdate = true;

    // ปรับความเรียวของแขน-ขา และความสูงของส้นรองเท้า
    const armS = THREE.MathUtils.lerp(def.normalBody.armScale, def.maskBody.armScale, bodyM);
    const legS = THREE.MathUtils.lerp(def.normalBody.legScale, def.maskBody.legScale, bodyM);
    mannequin.leftArm.shoulderPivot.scale.set(armS, 1, armS);
    mannequin.rightArm.shoulderPivot.scale.set(armS, 1, armS);
    mannequin.leftLeg.legGroup.scale.set(legS, 1, legS);
    mannequin.rightLeg.legGroup.scale.set(legS, 1, legS);

    const heelY = THREE.MathUtils.lerp(0.2, 1.05, bodyM);
    mannequin.leftLeg.heelSpike.scale.y = heelY;
    mannequin.rightLeg.heelSpike.scale.y = heelY;
    mannequin.pelvis.position.y = THREE.MathUtils.lerp(0.88, 0.915, bodyM);
  }

  // สลับทรงผม ปล่อย -> เกล้าสูง
  mannequin.hairDown.scale.setScalar(Math.max(0.001, 1 - bodyM));
  mannequin.hairDown.visible = bodyM < 0.98;
  mannequin.hairUp.scale.setScalar(Math.max(0.001, bodyM));
  mannequin.hairUp.visible = bodyM > 0.02;

  // เปลี่ยนผิวหน้าเป็นหน้ากากยางสีเขียวเงา + ปากดำ
  mannequin.faceMat.color.lerpColors(mannequin.colors.skinColorNormal, mannequin.colors.maskColorGreen, faceM);
  mannequin.faceMat.roughness = THREE.MathUtils.lerp(0.55, 0.14, faceM);
  mannequin.faceMat.clearcoat = THREE.MathUtils.lerp(0.05, 0.92, faceM);
  mannequin.lipMat.color.lerpColors(mannequin.colors.lipColorNormal, mannequin.colors.lipColorMask, faceM);

  // หลังสวมหน้ากากจะ "ไม่มีคิ้ว" (ซ่อนคิ้วเมื่อ faceM เพิ่มขึ้น และกลับมาตอนถอดหน้ากาก)
  const browS = Math.max(0, 1 - faceM * 2.2);
  mannequin.browL.visible = browS > 0.02;
  mannequin.browR.visible = browS > 0.02;
  mannequin.browL.scale.setScalar(Math.max(0.001, browS));
  mannequin.browR.scale.setScalar(Math.max(0.001, browS));

  // ซ่อนแว่นตาชั่วคราวตอนสวมหน้ากาก (เฉพาะตัวละครที่มีแว่น)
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
  if (!state.isTransforming) return;
  state.transformTimer += dt;
  const t = state.transformTimer;

  if (state.transformDir === 1) {
    // === สวมหน้ากาก (รวม 5.4 วินาที) ===
    // ช่วงที่ 1 (0.0 - 0.8 วิ): หน้ากากไม้ลอยแนบหน้า + ซ่อนแว่น
    if (t < 0.8) {
      const p = smoothstep01(t / 0.8);
      mannequin.woodenMaskGroup.visible = true;
      mannequin.woodenMaskGroup.position.set(0, 0.005, THREE.MathUtils.lerp(0.46, 0.136, p));
      mannequin.woodenMaskGroup.scale.setScalar(1);
      mannequin.glowEyeMat.opacity = p * 0.7;
      state.glassesOpacity = Math.max(0, 1 - p * 1.8);
      magicLight.intensity = p * 1.6;
    }
    // ช่วงที่ 2 (0.8 - 2.6 วิ): ขัดขืนดึงออก (อารมณ์ไม่ดี) หรือ เกร็งตัวเล็กน้อย (อารมณ์ดี)
    else if (t < 2.6) {
      const p = (t - 0.8) / 1.8;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = true;
      // ถ้าขัดขืน หน้ากากสั่นเล็กน้อยแต่ติดแน่นดึงไม่ออก!
      const jitterZ = state.transformMode === 'resist' ? Math.sin(t * 28) * 0.003 : 0;
      mannequin.woodenMaskGroup.position.set(0, 0.005, 0.136 + jitterZ);
      mannequin.glowEyeMat.opacity = 0.75 + Math.sin(t * 14) * 0.25;
      state.faceMorphCurrent = smoothstep01(p * 0.75);
      magicLight.intensity = 1.8 + p * 2.5;
      updateSwirlEffects(dt, p * 0.55);
    }
    // ช่วงที่ 3 (2.6 - 4.7 วิ): ช่วงเปลี่ยนสรีระและชุดเว้าลึกแบบช้าๆ (2.1 วินาทีเต็ม)
    else if (t < 4.7) {
      const p = (t - 2.6) / 2.1;
      const eased = smoothstep01(p);
      state.glassesOpacity = 0;
      state.faceMorphCurrent = THREE.MathUtils.lerp(0.75, 1.0, Math.min(1, p * 2.5));
      state.morphCurrent = eased;

      // หน้ากากไม้ละลายกลายเป็นผิวหน้ากากยางสีเขียว
      mannequin.woodenMaskGroup.visible = p < 0.25;
      mannequin.woodenMaskGroup.scale.setScalar(Math.max(0.01, 1 - p * 4));
      magicLight.intensity = 4.5 + Math.sin(p * Math.PI) * 2.0;
      updateSwirlEffects(dt, 0.7 + Math.sin(p * Math.PI) * 0.3);

      if (p > 0.1 && ui.formBadge.textContent !== '✨ กำลังปรับสรีระและชุด...') {
        updateHUD(0, '✨ กำลังปรับสรีระและชุด...');
      }
    }
    // ช่วงที่ 4 (4.7 - 5.4 วิ): จบการแปลงร่าง & โพสท่ามั่นใจ
    else {
      const p = Math.min(1, (t - 4.7) / 0.7);
      state.morphCurrent = 1;
      state.faceMorphCurrent = 1;
      state.glassesOpacity = 0;
      mannequin.woodenMaskGroup.visible = false;
      magicLight.intensity = (1 - p) * 4.0;
      updateSwirlEffects(dt, (1 - p) * 0.75);

      if (!state.revealTriggered) {
        state.revealTriggered = true;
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
    // === ถอดหน้ากาก (2.4 วินาที คืนร่าง+คิ้ว+แว่นตา) ===
    const p = Math.min(1, t / 2.4);
    const eased = smoothstep01(p);
    state.morphCurrent = 1 - eased;
    state.faceMorphCurrent = 1 - smoothstep01(Math.min(1, p * 1.2));
    state.glassesOpacity = p > 0.65 ? smoothstep01((p - 0.65) / 0.35) : 0;
    magicLight.intensity = Math.sin(p * Math.PI) * 2.2;
    updateSwirlEffects(dt, Math.sin(p * Math.PI) * 0.45);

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

function updateSwirlEffects(dt, intensity) {
  mannequin.swirlGroup.rotation.y += dt * 5.8;
  mannequin.swirlRings.forEach((ring, i) => {
    ring.material.opacity = intensity * 0.85;
    const s = 0.88 + intensity * 0.42;
    ring.scale.set(s, s, s);
    ring.rotation.z += dt * (i % 2 === 0 ? 3.2 : -3.2);
  });
  mannequin.pMat.opacity = intensity * 0.9;
  const pAttr = mannequin.particles.geometry.attributes.position;
  for (let i = 0; i < pAttr.count; i++) {
    let py = pAttr.getY(i) + dt * 0.9;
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
  let lidY = 0.017;
  let browAngle = 0;
  let mouthScaleX = 1.0;
  let mouthScaleY = 1.0;

  if (state.isTransforming && state.transformDir === 1 && state.transformTimer > 0.8 && state.transformTimer < 2.8) {
    // หลับตาปี๋ตอนขัดขืนหรือเกร็ง
    lidY = state.transformMode === 'resist' ? 0.004 : 0.009;
    browAngle = -0.25;
    mouthScaleX = 0.75;
    mouthScaleY = 1.25;
  } else if (state.expression === 'shy') {
    lidY = 0.012;
    browAngle = -0.20;
    mouthScaleX = 0.78;
  } else if (state.expression === 'smirk') {
    lidY = 0.014;
    browAngle = 0.14;
    mouthScaleX = 1.15;
  } else if (state.expression === 'seductive') {
    lidY = 0.0085;
    browAngle = 0.22;
    mouthScaleX = 1.25;
    mouthScaleY = 1.22;
  }

  leftEye.lid.position.y = THREE.MathUtils.lerp(leftEye.lid.position.y, lidY, 0.14);
  rightEye.lid.position.y = THREE.MathUtils.lerp(rightEye.lid.position.y, lidY, 0.14);
  browL.rotation.z = THREE.MathUtils.lerp(browL.rotation.z, Math.PI / 2 + browAngle, 0.14);
  browR.rotation.z = THREE.MathUtils.lerp(browR.rotation.z, Math.PI / 2 - browAngle, 0.14);
  mouthGroup.scale.x = THREE.MathUtils.lerp(mouthGroup.scale.x, mouthScaleX, 0.14);
  mouthGroup.scale.y = THREE.MathUtils.lerp(mouthGroup.scale.y, mouthScaleY, 0.14);
}

function applyPoseAnimation(t, dt) {
  const { root, pelvis, torsoGroup, leftArm, rightArm, headPivot, leftEye, rightEye } = mannequin;

  // ลมหายใจ
  torsoGroup.position.y = Math.sin(t * 2.1) * 0.005;

  let lShZ = -0.14, rShZ = 0.14, lShX = 0, rShX = 0;
  let lElbZ = 0.12, rElbZ = -0.12, lElbX = -0.12, rElbX = -0.12;
  let hipX = 0, rootRotY = 0, torsoPitch = 0;
  let headPitchOffset = 0, headYawOverride = null;

  // ท่าทางพิเศษระหว่างกำลังสวมหน้ากาก
  if (state.isTransforming && state.transformDir === 1) {
    const tt = state.transformTimer;
    if (tt >= 0.8 && tt < 2.6) {
      if (state.transformMode === 'resist') {
        // ขัดขืน: ยกสองมือจับข้างหน้ากาก ดึงสั่นไปมาและส่ายหน้าหนี
        const pull = Math.sin(tt * 22);
        lShX = -1.65 + pull * 0.16;
        rShX = -1.65 - pull * 0.16;
        lShZ = -0.22;
        rShZ = 0.22;
        lElbX = -1.35 + pull * 0.18;
        rElbX = -1.35 - pull * 0.18;
        lElbZ = 0.55;
        rElbZ = -0.55;
        torsoPitch = -0.10;
        headYawOverride = Math.sin(tt * 14) * 0.32;
        headPitchOffset = -0.08;
      } else {
        // อารมณ์ดี: เกร็งตัวเล็กน้อย ยกไหล่ แอ่นอกเบาๆ แขนสั่นระริก
        const shiver = Math.sin(tt * 28) * 0.03;
        lShZ = -0.42 + shiver;
        rShZ = 0.42 - shiver;
        lShX = -0.35;
        rShX = -0.35;
        lElbX = -0.95;
        rElbX = -0.95;
        lElbZ = 0.35;
        rElbZ = -0.35;
        torsoPitch = -0.07;
        headPitchOffset = -0.18;
      }
    } else if (tt >= 2.6 && tt < 4.7) {
      // ช่วงสรีระกำลังเปลี่ยน: กางแขนรับพลัง แอ่นอกอย่างสง่างาม
      const p = smoothstep01((tt - 2.6) / 2.1);
      lShZ = THREE.MathUtils.lerp(-0.4, -1.15, p);
      rShZ = THREE.MathUtils.lerp(0.4, 1.15, p);
      lShX = THREE.MathUtils.lerp(-0.6, 0.1, p);
      rShX = THREE.MathUtils.lerp(-0.6, 0.1, p);
      lElbX = -0.45;
      rElbX = -0.45;
      torsoPitch = -0.09 * Math.sin(p * Math.PI);
      headPitchOffset = -0.16 * Math.sin(p * Math.PI);
    }
  } else {
    if (state.currentAnim !== 'idle') {
      state.animTimer += dt;
      if (state.animTimer >= state.animDuration) state.currentAnim = 'idle';
    }

    if (state.currentAnim === 'shy') {
      lShZ = 0.08; rShZ = -0.08;
      lShX = -0.42; rShX = -0.42;
      lElbX = -0.65; rElbX = -0.65;
      lElbZ = 0.45; rElbZ = -0.45;
      headPitchOffset = 0.18;
    } else if (state.currentAnim === 'nod') {
      headPitchOffset = Math.sin(state.animTimer * 10) * 0.15;
    } else if (state.currentAnim === 'sexy_pose') {
      hipX = 0.042;
      lShZ = -0.70; lElbZ = 1.32; lElbX = -0.25;
      rShZ = 2.15; rElbZ = -1.52; rElbX = -0.35;
    } else if (state.currentAnim === 'tease_spin') {
      const p = Math.min(state.animTimer / state.animDuration, 1);
      rootRotY = Math.sin(p * Math.PI) * Math.PI * 2;
      lShZ = -0.78; rShZ = 0.78;
      lElbX = -0.35; rElbX = -0.35;
    } else if (state.form === 'mask') {
      hipX = 0.032;
      lShZ = -0.38; lElbZ = 0.68; lElbX = -0.18;
      rShZ = 0.22; rElbZ = -0.22;
    }
  }

  pelvis.position.x = THREE.MathUtils.lerp(pelvis.position.x, hipX, 0.1);
  torsoGroup.rotation.x = THREE.MathUtils.lerp(torsoGroup.rotation.x, torsoPitch, 0.1);
  root.rotation.y = THREE.MathUtils.lerp(root.rotation.y, rootRotY, 0.1);

  leftArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.z, lShZ, 0.14);
  rightArm.shoulderPivot.rotation.z = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.z, rShZ, 0.14);
  leftArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(leftArm.shoulderPivot.rotation.x, lShX, 0.14);
  rightArm.shoulderPivot.rotation.x = THREE.MathUtils.lerp(rightArm.shoulderPivot.rotation.x, rShX, 0.14);
  leftArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(leftArm.elbowPivot.rotation.z, lElbZ, 0.14);
  rightArm.elbowPivot.rotation.z = THREE.MathUtils.lerp(rightArm.elbowPivot.rotation.z, rElbZ, 0.14);
  leftArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(leftArm.elbowPivot.rotation.x, lElbX, 0.14);
  rightArm.elbowPivot.rotation.x = THREE.MathUtils.lerp(rightArm.elbowPivot.rotation.x, rElbX, 0.14);

  const targetYaw = headYawOverride !== null
    ? headYawOverride
    : THREE.MathUtils.clamp(state.mouseNDC.x * 0.40, -0.40, 0.40);
  const targetPitch = THREE.MathUtils.clamp(-state.mouseNDC.y * 0.22, -0.22, 0.22) + headPitchOffset;

  headPivot.rotation.y = THREE.MathUtils.lerp(headPivot.rotation.y, targetYaw, 0.12);
  headPivot.rotation.x = THREE.MathUtils.lerp(headPivot.rotation.x, targetPitch, 0.12);

  leftEye.pupil.position.x = targetYaw * 0.011;
  rightEye.pupil.position.x = targetYaw * 0.011;
}

// ======================================================
// 8. ลูปแสดงผล 60 FPS
// ======================================================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  controls.update();

  if (mannequin) {
    updateTransformation(dt);
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    applyExpression();
    applyPoseAnimation(t, dt);
  }

  renderer.render(scene, camera);
}

animate();
