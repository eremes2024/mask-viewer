// Config-Driven Character Registry Loader
// Supports drop-in replacement or adding new GLB characters via characters.json

export const DEFAULT_CHARACTERS_CONFIG = {
  defaultCharacter: 'student_01',
  dracoDecoderPath: 'https://cdn.jsdelivr.net/npm/three@0.187.0/examples/jsm/libs/draco/gltf/',
  characters: [
    {
      id: 'student_01',
      label: 'เกด (Student 01)',
      responsesKey: 'nerd',
      responsesFile: 'responses.json',
      targetHeight: 1.65,
      normalModel: 'models/student_01.glb',
      maskModel: 'models/student_01_mask.glb',
      rigTuning: {
        transformDurationSec: 4.8,
        bustAbductionDeg: {
          normal: 18,
          mask: 22
        },
        idleHipShift: 1.0
      },
      materials: {
        normal: {
          hairColor: '#1e130d',
          hairRoughness: 0.62,
          glassesFrameColor: '#23262e',
          glassesLensColor: '#eef6ff',
          glassesLensOpacity: 0.18,
          eyelashAlphaTest: 0.34,
          stockingAlphaTest: 0.04,
          skinRoughness: 0.56
        },
        mask: {
          hairColor: '#140d09',
          hairRoughness: 0.58,
          irisColor: '#e61919',
          irisRoughness: 0.08,
          maskGreenColor: '#46d835',
          maskRoughness: 0.18,
          maskClearcoat: 0.85,
          maskClearcoatRoughness: 0.14,
          neckSkinColor: '#e5b89e',
          neckSkinRoughness: 0.56,
          jawCut: {
            chinY: 0.03,
            earUnderY: 0.14,
            napeY: 0.22,
            edgeSoftness: 0.014
          }
        }
      },
      transformBeats: {
        liftResist: 'ดะ...เดี๋ยวสิคะเอก! ทำไมหน้ากากไม้ลอยเข้ามาหาเกดแบบนี้ ช่วยด้วยค่ะ!',
        liftWilling: 'เอกคะ... หน้ากากไม้นี่เหมือนเรียกหาเกดเลย คุณช่วยยืนดูอยู่ใกล้ๆ นะคะ',
        woodGrowResist: 'ไม่นะ! มันแนบแน่นเข้ากับใบหน้าเกดแล้ว ถอดไม่ออกเลยค่ะ!',
        woodGrowWilling: 'อ๊ะ... พลังสีเขียวหมุนวนรอบตัวเกดเร็วมากเลยค่ะคุณสามี!',
        pain: 'อุณหภูมิร่างกายพุ่งสูงขึ้นกะทันหันเลย... แสงสีเขียวกำลังเปลี่ยนเกดแล้ว!',
        moan: 'อืมม~ ความรู้สึกซู่ซ่าแบบนี้มันเร้าใจกว่าตอนเป็นร่างปกติตั้งเยอะเลยนะเอก~',
        peelStart: 'ปั่นหัวคุณสามีจนใจเต้นรัวพอหอมปากหอมคอแล้ว... คืนร่างเดิมก่อนดีกว่า~',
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
  ]
};

let _loadedConfig = null;
let _charMap = new Map();

function indexConfig(cfg) {
  _loadedConfig = cfg;
  _charMap = new Map();
  const list = Array.isArray(cfg?.characters) ? cfg.characters : [];
  for (const ch of list) {
    if (ch && ch.id) _charMap.set(ch.id, ch);
  }
}

indexConfig(DEFAULT_CHARACTERS_CONFIG);

export async function loadCharactersConfig(url = './characters.json') {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data && Array.isArray(data.characters) && data.characters.length > 0) {
      indexConfig(data);
    }
  } catch (err) {
    console.warn('[characters-config] Falling back to default config:', err?.message || err);
    indexConfig(DEFAULT_CHARACTERS_CONFIG);
  }
  return _loadedConfig;
}

export function getCharactersConfig() {
  return _loadedConfig || DEFAULT_CHARACTERS_CONFIG;
}

export function getCharacterList() {
  return Array.from(_charMap.values());
}

export function getCharacterConfig(charId) {
  return _charMap.get(charId) || _charMap.get(_loadedConfig?.defaultCharacter) || getCharacterList()[0];
}
