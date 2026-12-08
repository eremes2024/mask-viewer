import * as THREE from 'three';

// ======================================================
// 1. คลังข้อมูลตัวละครและบทพูดจังหวะสวม/ถอดหน้ากาก
// ======================================================
export const LIPSTICK_PRESETS = {
  none:  { id: 'none',  label: 'ไม่มีสี',        color: 0xdfa298, sheen: 0xf2c0b6, gloss: 0.0, swatch: 'none' },
  red:   { id: 'red',   label: 'แดงสดฉ่ำ',      color: 0xe61438, sheen: 0xff6685, gloss: 1.0, swatch: '#e61438' },
  pink:  { id: 'pink',  label: 'ชมพูเบอร์รีฉ่ำ', color: 0xf23082, sheen: 0xff94c4, gloss: 1.0, swatch: '#f23082' },
  coral: { id: 'coral', label: 'ส้มพีชแดงฉ่ำ',   color: 0xff4b3a, sheen: 0xffa090, gloss: 1.0, swatch: '#ff4b3a' },
  black: { id: 'black', label: 'ดำเงาฉ่ำ',       color: 0x11131a, sheen: 0x525c78, gloss: 1.0, swatch: '#11131a' },
  green: { id: 'green', label: 'เขียวมรกตฉ่ำ',   color: 0x0c7d3f, sheen: 0x45eb8c, gloss: 1.0, swatch: '#0c7d3f' }
};

export const CHARACTERS = {
  // โครงสร้างแบบ Multi-Character: สามารถคัดลอกบล็อก 'nerd' เพื่อเพิ่มตัวละครใหม่ต่อท้ายได้ทันที
  nerd: {
    id: 'nerd',
    label: 'เกด',
    hasGlasses: true, // ร่างปกติสวมแว่นตาเด็กเนิร์ดเลนส์หนา (ซ่อน 100% ในร่างหน้ากาก)
    skinHex: '#f2cfae', // ผิวขาวเหลือง นวลโทนอุ่น
    stockingHex: '#bf8860',
    hairHex: 0x24170f, // น้ำตาลเข้มเกือบดำ
    maskHairHex: 0x0a090c, // ดำเข้ม หนา เงางาม
    suitBaseHex: '#d39a52',
    glassesHex: 0x383b40, // กรอบแว่นเพรียวสีเทาเข้มสุภาพ
    hairStyleNormal: 'ponytail',
    normalBody: {
      // สรีระสาวเอเชียผอมเพรียวสมส่วน สูง 155 ซม. (อกคัพ B+ หยดน้ำมน บ่าลาด เอวคอด สะโพก-ก้น-ต้นขาอิ่มสมส่วน)
      lowerHipX: 0.153, lowerHipZ: 0.090, pelvisBackZ: 0.106,
      waistX: 0.099, waistZ: 0.076, waistBackZ: 0.060, chestBackZ: 0.078,
      chestX: 0.111, chestZ: 0.081,
      bellyDepth: 0.008, bellyWidth: 0.002, bellyY: 0.892,
      bustSize: 0.034, bustY: 1.126, bustDroop: 0.16,
      gluteDepth: 0.029, backArch: 0.020,
      thighOuter: 0.084, thighInner: 0.076, thighFront: 0.079, thighBack: 0.085,
      armScale: 0.85, legScale: 0.94
    },
    maskBody: {
      // สรีระทรง Curvy Heavy Pear อวบอิ่ม สูง ~173.6 ซม. (อกคัพ C/D+ คงเดิม เอวคอด สะโพกผายกว้าง ก้นกลมใหญ่อวบแน่น ต้นขา-น่องอวบเต็ม แขน-หลังอิ่ม)
      lowerHipX: 0.206, lowerHipZ: 0.108, pelvisBackZ: 0.148,
      waistX: 0.116, waistZ: 0.084, waistBackZ: 0.068, chestBackZ: 0.090,
      chestX: 0.130, chestZ: 0.083,
      bellyDepth: 0.014, bellyWidth: 0.004, bellyY: 0.886,
      bustSize: 0.068, bustY: 1.128, bustDroop: 0.22,
      gluteDepth: 0.068, backArch: 0.036,
      thighOuter: 0.116, thighInner: 0.098, thighFront: 0.108, thighBack: 0.122,
      armScale: 1.14, legScale: 1.18
    },
    transformBeats: {
      liftResist: 'ดะ...เดี๋ยวสิคะเอก! ทำไมมือเกดยกหน้ากากขึ้นเองแบบนี้ ช่วยภรรยาคุณด้วยค่ะ!',
      liftWilling: 'เอกคะ... หน้ากากไม้นี่เหมือนเรียกหาเกดเลย คุณช่วยยืนข้างๆ คอยดูเกดหน่อยนะคะ',
      woodGrowResist: 'ไม่นะ! มันรัดแน่นเต็มหน้าไปหมดแล้ว เอกช่วยดึงออกให้เกดทีค่ะ!',
      woodGrowWilling: 'อ๊ะ... แรงดันรอบศีรษะเพิ่มขึ้นเร็วมาก ถอดไม่ออกแล้วค่ะคุณสามี!',
      pain: 'อุณหภูมิร่างกายพุ่งสูงขึ้นกะทันหันเลย... ชีพจรเต้นรัวจนเกดคุมสติไม่อยู่แล้ว!',
      moan: 'อืมม~ ความรู้สึกซู่ซ่าแบบนี้มันเร้าใจกว่าตอนเป็นเมียหมอเนิร์ดตั้งเยอะเลยนะเอก~',
      peelStart: 'ปั่นหัวคุณสามีจนใจเต้นรัวพอหอมปากหอมคอแล้ว... คืนร่างให้เมียหมอเนิร์ดก่อนดีกว่า~',
      peelPull: 'แหม... หน้ากากนี่ติดใจคุณสามีจนไม่อยากหลุดง่ายๆ ซะด้วยสิ ยอมออกดีๆ นะจ๊ะ!'
    },
    transformSfx: {
      lift: 'วูบบบ~ ✨',
      woodGrow: 'กึก! กร๊อบแกร๊บ~ 🪵',
      pain: 'ซู่ห์ห์~ 💚',
      moan: 'วิ้งงง~ 💋',
      peelStart: 'หมับ! กึก~',
      peelPull: 'ยืดดดด~!!',
      snapOff: 'เพี๊ยะ!! 💥'
    }
  }
};

export function createDefaultOutfitPieces() {
  return {
    suit: true,
    catsuit: false,
    latexTop: false,
    latexPanties: false,
    pasties: false,
    panties: false,
    stockings: true,
    shoes: true,
    glasses: false,
    weddingRing: true,
    eveningMask: false
  };
}

// เก็บสถานะแยกตามตัวละครอัตโนมัติจาก CHARACTERS
export const charStates = Object.fromEntries(
  Object.keys(CHARACTERS).map((id) => [id, {
    form: 'normal',
    mood: 50,
    lipstick: 'red',
    lipstickNormal: 'none',
    lipstickMask: 'red',
    tongueMode: 'none',
    outfitPieces: createDefaultOutfitPieces()
  }])
);

export const state = {
  activeChar: 'nerd',
  form: 'normal',
  mood: 50,
  lipstick: 'red',          // ค่า fallback เดิม (ซิงก์กับสีลิปสติกของร่างปัจจุบัน)
  lipstickNormal: 'none',   // สีลิปสติกร่างปกติ (ค่าเริ่มต้น = ไม่มีสี)
  lipstickMask: 'red',      // สีลิปสติกร่างหน้ากาก (ค่าเริ่มต้น = แดงสดฉ่ำ)
  outfitPieces: createDefaultOutfitPieces(), // ควบคุมการถอด/ใส่ชุดแยกชิ้นและทั้งหมด
  normalGlassesBeforeMask: false, // จำสถานะแว่นตาก่อนสวมหน้ากากเพื่อคืนค่าเมื่อถอดหน้ากาก
  inspectHideHair: true,    // ซ่อนผมชั่วคราวสำหรับตรวจโครงหน้า-ใบหูในแผง Inspect
  hideNormalEyes: false,    // ซ่อนตาชั่วคราวเฉพาะร่างปกติ (m=0) เพื่อตรวจทรงหลุมเบ้าตาเปล่าๆ (ค่าเริ่มต้นปิด = แสดงตา)
  socketClayMode: false,    // สลับผิวปูนเทาด้านไร้ SSS เฉพาะร่างปกติ (m=0) เพื่อตรวจแสง-เงาเมช 3 มิติ
  outfitDrawerOpen: false,  // สถานะเปิด/ปิดเมนูป๊อปโอเวอร์ชุด
  actionsOpen: false,       // สถานะพับเก็บ/กางออกของแผงปุ่มโพสและตัวเลือกเสริม
  sceneDrawerOpen: false,   // สถานะเปิด/ปิดเมนูเลือกฉากละคร
  activePose: null,         // ท่าโพสที่กำลังค้างไว้ (null = ท่าพัก idle)
  tongueMode: 'none',       // โหมดแลบลิ้น 3 มิติ ('none' | 'playful' | 'seductive' | 'hungry')
  morphCurrent: 0,          // 0 = ร่างปกติ, 1 = ร่างหน้ากาก
  faceMorphCurrent: 0,      // 0 = ผิวปกติ+ตาน้ำตาล, 1 = หน้ากากเขียวด้านเนียน+ลิปฉ่ำ+ตาแดงสดใส
  browsHidden: false,       // true ทันทีที่หน้ากากไม้ประกบและเข้าช่วงหน้าเขียว จนกว่าจะถอดกลับหน้าปกติเสร็จ
  glassesOpacity: 0,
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
export const BIND_LEG_Z = 0.074;        // มุมกางขา A-Pose Bind Pose (~4.24° ต่อข้าง) แยกต้นขาอวบซ้าย-ขวาขาด 100% พร้อมลดแรงบีบเนื้อข้างสะโพกตอนหุบขา
export const REST_LEG_Z = 0.022;
export const HIPS_BASE_Y = 0.8065;
export const BASE_SPINE_Y = 0.134;
export const BASE_CHEST_Y = 0.160;
export const BASE_THIGH_LEN = 0.362;
export const BASE_CALF_LEN = 0.358;
export const MORPH_GROWTH = {
  thighExtend: 0.056,    // ยืดต้นขา +5.6 ซม.
  calfExtend: 0.054,     // ยืดน่อง +5.4 ซม.
  heelLift: 0.054,       // ยกระดับข้อเท้ารองรับส้นสูงสีทอง +5.4 ซม.
  spineExtend: 0.011,    // ยืดลำตัวช่วงเอว +1.1 ซม.
  chestExtend: 0.011,    // ยืดลำตัวช่วงอก +1.1 ซม. (รวมเพิ่มความสูง 155.0 -> 173.6 ซม.)
  shoulderExtend: 0.011  // ขยายความกว้างไหล่ร่างหน้ากาก +1.5 ซม./ข้าง ให้สมดุลกับสะโพกและก้นอิ่มกลมทรงลูกแพร์
};
export const LEG_HEIGHT_GROWTH = MORPH_GROWTH.thighExtend + MORPH_GROWTH.calfExtend + MORPH_GROWTH.heelLift;
export const TORSO_HEIGHT_GROWTH = MORPH_GROWTH.spineExtend + MORPH_GROWTH.chestExtend;
export const TOTAL_HEIGHT_GROWTH = LEG_HEIGHT_GROWTH + TORSO_HEIGHT_GROWTH;
export const FOOT_SOLE_DROP = 0.0485;   // ระยะดิ่งจากข้อเท้าลงสู่ฝ่าเท้าแบนราบ (0 องศา) ให้ฝ่าเท้าแตะ y = 0 พอดีเมื่อถอดรองเท้า
export const SNEAKER_SOLE_H = 0.020;
export const PUMP_INSTEP_DROP = 0.096;
export const ANKLE_STUB_DROP = 0.022;
export const HEAD_SCALE_NORM = 1.015;   // สัดส่วนศีรษะสมดุลกับร่างปกติ 155 ซม. (~1:7.0 ตรงภาพต้นแบบ)
export const HEAD_SCALE_MASK = 1.090;   // สัดส่วนศีรษะสมดุลกับร่างหน้ากาก ~173.6 ซม. (~1:7.35 ตรงภาพต้นแบบ)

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
