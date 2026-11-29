import * as THREE from 'three';

// ======================================================
// 1. คลังข้อมูลตัวละครและบทพูดจังหวะสวม/ถอดหน้ากาก
// ======================================================
export const LIPSTICK_PRESETS = {
  red: { id: 'red', label: 'แดงฉ่ำ', color: 0xb80f28, sheen: 0xff3355 },
  black: { id: 'black', label: 'ดำฉ่ำ', color: 0x090a0e, sheen: 0x2a2e3d },
  green: { id: 'green', label: 'เขียวเข้มฉ่ำ', color: 0x0a4a25, sheen: 0x1f8a4c }
};

export const CHARACTERS = {
  // โครงสร้างแบบ Multi-Character: สามารถคัดลอกบล็อก 'nerd' เพื่อเพิ่มตัวละครใหม่ต่อท้ายได้ทันที
  nerd: {
    id: 'nerd',
    label: 'เกด',
    hasGlasses: false, // โดยปกติเกดไม่สวมแว่นตา
    skinHex: '#f2cfae', // ผิวขาวเหลือง นวลโทนอุ่น
    stockingHex: '#bf8860',
    hairHex: 0x24170f, // น้ำตาลเข้มเกือบดำ
    maskHairHex: 0x0a090c, // ดำเข้ม หนา เงางาม
    suitBaseHex: '#d39a52',
    glassesHex: 0xc92a3e,
    hairStyleNormal: 'ponytail',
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
      liftResist: 'เดี๋ยวสิ... ทำไมมือเกดขยับเองแบบนี้!',
      liftWilling: 'ทำไมรู้สึกเหมือนมันเรียกหาเกดเลย... ลองดูหน่อยคงไม่เป็นไรมั้ง',
      woodGrowResist: 'ไม่นะ! มันรัดแน่นไปหมดเลย ใครก็ได้ช่วยดึงออกที!',
      woodGrowWilling: 'เดี๋ยว... มันแน่นจนขยับไม่ได้เลย ถอดไม่ออกแล้ว!',
      pain: 'ร้อนวูบไปทั้งหน้าเลย... หัวหมุนไปหมด ทนไม่ไหวแล้วนะ!',
      moan: 'ความรู้สึกซู่ซ่านี่มันอะไรกัน... ดีชะมัดเลย~',
      peelStart: 'สนุกพอหอมปากหอมคอแล้ว... ได้เวลากลับไปพักก่อนดีกว่า~',
      peelPull: 'ติดแน่นชะมัด... ยอมหลุดออกมาดีๆ สักทีสิ!'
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

export function createDefaultOutfitPieces() {
  return { suit: true, catsuit: false, stockings: true, shoes: true, glasses: false };
}

// เก็บสถานะแยกตามตัวละครอัตโนมัติจาก CHARACTERS
export const charStates = Object.fromEntries(
  Object.keys(CHARACTERS).map((id) => [id, {
    form: 'normal',
    mood: 50,
    lipstick: 'red',
    outfitPieces: createDefaultOutfitPieces()
  }])
);

export const state = {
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
  lastSpeechAt: 0,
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

export function clamp(x, a, b) {
  return x < a ? a : (x > b ? b : x);
}

export function smoothstep01(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

// Smooth Weighted-Harmonic Monotone Cubic Spline (เกลี่ยความชันต่อเนื่องไร้ขั้นพักแข็งและไม่เกิดคลื่น Overshoot)
export function createMonotoneSpline(xs, ys) {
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

// ค่าคงที่สรีระ กระดูก และขนาดความสูง
export const REST_ARM_Z = 0.62;
export const REST_LEG_Z = 0.022;
export const HIPS_BASE_Y = 0.8065;
export const BASE_THIGH_LEN = 0.362;
export const BASE_CALF_LEN = 0.358;
export const MORPH_GROWTH = {
  thighExtend: 0.024,   // ยืดต้นขา +2.4 ซม.
  calfExtend: 0.024,    // ยืดน่อง +2.4 ซม.
  heelLift: 0.052       // ยกระดับข้อเท้ารองรับส้นสูงสีทอง +5.2 ซม. (รวมเพิ่มความสูง 155 -> 165 ซม. พอดีเป๊ะ)
};
export const TOTAL_HEIGHT_GROWTH = MORPH_GROWTH.thighExtend + MORPH_GROWTH.calfExtend + MORPH_GROWTH.heelLift;
export const FOOT_SOLE_DROP = 0.0485;   // ระยะดิ่งจากข้อเท้าลงสู่ฝ่าเท้าแบนราบ (0 องศา) ให้ฝ่าเท้าแตะ y = 0 พอดีเมื่อถอดรองเท้า
export const SNEAKER_SOLE_H = 0.020;
export const PUMP_INSTEP_DROP = 0.096;
export const ANKLE_STUB_DROP = 0.022;

export const TRANSFORM_SLOWDOWN = 1.75;

// แสงหลัก Key Light และเวกเตอร์ทิศทางแสงสำหรับ SSS Shaders
export const KEY_LIGHT_POS = new THREE.Vector3(2.2, 4.1, 3.1);
export const KEY_LIGHT_DIR_NORM = KEY_LIGHT_POS.clone().normalize();

// เกลี่ยรอยต่อ Normal รอบตะเข็บปิด 360° ของ Polar-Lofted Mesh เพื่อไม่ให้เกิดเส้นเงาตะเข็บ
export function weldPeriodicGridNormals(geo, uSegs, vRows) {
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

// Shared Mannequin Holder & Hit Targets
export const hitTargets = [];
export let mannequin = null;

export function setMannequin(val) {
  mannequin = val;
  return mannequin;
}

export function getMannequin() {
  return mannequin;
}

export function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hitTargets.push(mesh);
  return mesh;
}
