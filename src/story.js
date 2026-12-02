import { state, charStates, CHARACTERS, mannequin, getMannequin } from "./config.js";
import {
  HELD_POSES,
  startMaskTransformation,
  clearSwirlEffects,
  applyBodyAndAppearance,
  setMagicLightIntensity
} from "./animation.js";

// Bridge for UI & Audio effects in story mode
let _storyUIBridge = {
  setOutfitDrawerOpen: () => {},
  setActionsDrawerOpen: () => {},
  setSceneDrawerOpen: () => {},
  dismissSpeechBubble: () => {},
  spawnFloatingSFX: () => {},
  updateHUD: () => {},
  applyLipstickShade: () => {}
};

export function setupStoryEngine(bridge) {
  Object.assign(_storyUIBridge, bridge);
}

function setOutfitDrawerOpen(...args) { _storyUIBridge.setOutfitDrawerOpen?.(...args); }
function setActionsDrawerOpen(...args) { _storyUIBridge.setActionsDrawerOpen?.(...args); }
function setSceneDrawerOpen(...args) { _storyUIBridge.setSceneDrawerOpen?.(...args); }
function dismissSpeechBubble(...args) { _storyUIBridge.dismissSpeechBubble?.(...args); }
function spawnFloatingSFX(...args) { _storyUIBridge.spawnFloatingSFX?.(...args); }
function updateHUD(...args) { _storyUIBridge.updateHUD?.(...args); }
function applyLipstickShade(...args) { _storyUIBridge.applyLipstickShade?.(...args); }

const magicLight = {
  set intensity(v) { setMagicLightIntensity(v); }
};

const ui = {
  get sceneList() { return document.getElementById("scene-list"); },
  get storyOverlay() { return document.getElementById("story-overlay"); },
  get storyTitle() { return document.getElementById("story-title"); },
  get storyActBadge() { return document.getElementById("story-act-badge"); },
  get storySpeakerBadge() { return document.getElementById("story-speaker-badge"); },
  get storyEndingTag() { return document.getElementById("story-ending-tag"); },
  get storyText() { return document.getElementById("story-text"); },
  get storyControls() { return document.getElementById("story-controls"); },
  get bottomHud() { return document.getElementById("bottom-hud"); },
  get speechLayer() { return document.getElementById("speech-layer"); }
};

// ======================================================
export const STORY_SPEAKER_STYLES = {
  narrator: { label: '📖 ผู้บรรยาย', cls: 'speaker-narrator' },
  ek: { label: '👨 เอก', cls: 'speaker-husband' },
  nurse: { label: '🩺 พยาบาลเวร', cls: 'speaker-friend' },
  normal: { label: '👓 หมอเกด (เด็กเนิร์ด)', cls: 'speaker-normal' },
  mask: { label: '💋 เกด (ดาวยั่วขั้นสุด)', cls: 'speaker-mask' }
};

export const STORY_SCENES = [
  {
    id: 'ep1_late_night_clinic',
    title: 'ตอน 1: เวรดึกในห้องตรวจ',
    shortDesc: 'หน้ากากไม้ลึกลับในห้องพักแพทย์',
    description: 'กลางดึกหลังออกเวร เอกนำหน้ากากไม้โบราณมาให้หมอเกดช่วยตรวจพิสูจน์ แต่ทันทีที่ลองสวม หมอเนิร์ดแว่นหนาก็พลิกโฉมเป็นดาวยั่วขั้นสุดที่รุกเอกแบบไม่ทันตั้งตัว',
    initialForm: 'normal',
    startNode: 'n01_intro',
    nodes: {
      n01_intro: {
        act: 'องก์ 1 • ห้องตรวจยามดึก',
        speaker: 'narrator',
        pose: 'pose_shy',
        expression: 'neutral',
        sfx: 'ก๊อกๆ~ 🩺',
        text: 'เวลาห้าทุ่มในห้องพักแพทย์ที่เงียบสงัด... หมอเกดกำลังนั่งสวมแว่นเลนส์หนาก้มหน้าอ่านแฟ้มคนไข้พร้อมแก้วกาแฟดำ ก่อนที่เอกจะเปิดประตูเข้ามาพร้อมกล่องไม้เก่าใบหนึ่ง',
        next: 'n02_ek_bring_mask'
      },
      n02_ek_bring_mask: {
        act: 'องก์ 1 • หน้ากากไม้ปริศนา',
        speaker: 'ek',
        pose: 'pose_shy',
        expression: 'neutral',
        sfx: 'วางกล่อง~ 🪵',
        text: '“ยังไม่เลิกอ่านตำราอีกเหรอครับหมอเกด? ผมไปเจอหน้ากากไม้โบราณนี่จากห้องเก็บของเก่า เห็นเขาว่าพอสวมแล้วจะเปลี่ยนบุคลิกได้จริง... หมอสายวิทย์อย่างเกดช่วยพิสูจน์หน่อยสิ”',
        next: 'n03_ked_analyze'
      },
      n03_ked_analyze: {
        act: 'องก์ 1 • ทฤษฎีของคุณหมอเนิร์ด',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'neutral',
        sfx: 'ดันแว่น~ 👓',
        text: 'หมอเกดขยับแว่นหนาขึ้นอย่างจริงจัง “ไม่มีหลักฐานทางการแพทย์รองรับเลยนะคะเอก การเปลี่ยนบุคลิกกะทันหันมีแต่ในตำราจิตเวช... แต่เนื้อไม้นี่แปลกจัง ทำไมมีอุณหภูมิอุ่นๆ ล่ะคะ?”',
        next: 'n04_choice_act1'
      },
      n04_choice_act1: {
        act: 'องก์ 1 • ทางเลือกที่ 1',
        speaker: 'ek',
        pose: 'pose_shy',
        expression: 'shy',
        text: 'เอกยิ้มมุมปากขยับเข้ามาใกล้จนหมอเกดหน้าแดง “ถ้างั้นหมอเกดลองสวมทดสอบดูสักสิบวินาทีสิครับ เดี๋ยวผมเป็นคนช่วยจับเวลาให้เอง” — หมอเกดจะตอบยังไงดี?',
        choices: [
          { label: '🩺 ยอมทดสอบตามหลักวิทยาศาสตร์ — "ก็ได้ค่ะ แค่สิบวินาทีเพื่อเก็บข้อมูลนะคะ!"', target: 'n05a_science_test' },
          { label: '😳 เขินที่เอกท้าใกล้ๆ — "อย่าจ้องเกดใกล้ขนาดนั้นสิคะ! เดี๋ยวเกดลองให้ดูก็ได้!"', target: 'n05b_flustered_try' }
        ]
      },
      n05a_science_test: {
        act: 'องก์ 1 • การทดลองสุดประมาท',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'shy',
        sfx: 'ตึกตัก~ 🩺',
        text: '“ตกลงค่ะเอก เกดจะทดสอบให้เห็นชัดๆ ว่ามันก็แค่แผ่นไม้ธรรมดา... เอกช่วยบันทึกอัตราการเต้นหัวใจเกดไว้ด้วยนะคะ” เธอหยิบหน้ากากขึ้นแนบใบหน้าอย่างตั้งใจ',
        next: 'n06_transform_on'
      },
      n05b_flustered_try: {
        act: 'องก์ 1 • แพ้ทางสายตาเอก',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฉ่าา~ ///',
        text: '“กะ...เกดไม่ได้กลัวนะคะ แค่เห็นว่ามันไม่ถูกสุขอนามัย... แต่ถ้าเอกอยากเห็นขนาดนั้น เกดจะลองสวมแป๊บเดียวก็ได้ค่ะ!” เธอรีบยกหน้ากากขึ้นบังหน้าแดงๆ ของตัวเอง',
        next: 'n06_transform_on'
      },
      n06_transform_on: {
        act: 'องก์ 2 • พลิกขั้ว 180 องศา',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'willing',
        startLine: 'อ๊ะ! ทำไมมันดูดติดหน้าเกดแน่นเลยคะเอก... แว่นเกดหายไปไหนแล้ว?!',
        startSfx: 'วูบบบ~ 🎭',
        transformBeats: {
          beat1: 'ดะ...เดี๋ยวสิคะเอก! หน้ากากมันขยับครอบหน้าเกดเองแล้ว!',
          beat2: 'อ๊า... ชีพจรพุ่งทะลุเพดานเลยค่ะเอก แต่ทำไมมันซู่ซ่าแปลกๆ ล่ะเนี่ย!',
          beat3: 'อุณหภูมิในตัวร้อนวูบไปหมด... ความเขินอายหายไปไหนหมดแล้วนะ!',
          beat4: 'หึๆ~ ลาก่อนนะจ๊ะยัยหมอเนิร์ด... ถึงเวลาของดาวยั่วตัวท็อปแล้ว~'
        },
        text: 'แสงสีเขียวลึกลับสว่างวาบทั่วห้องตรวจ แว่นตาเลนส์หนาจางหายไปพร้อมบุคลิกขี้อาย... ตรงหน้าเอกตอนนี้คือสาวสวยหุ่นแซ่บสุดเย้ายวนที่ยิ้มมุมปากอย่างเจ้าเล่ห์!',
        next: 'n07_awakened'
      },
      n07_awakened: {
        act: 'องก์ 3 • ดาวยั่วขั้นสุดถือกำเนิด',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        sfx: 'ปิ๊งงง~ 💋',
        text: 'เธอก้าวส้นสูงสีทองเข้ามาใกล้เอกช้าๆ ก่อนเอียงคอส่งสายตาหวานเยิ้ม “เป็นไงจ๊ะเอก? ผลทดลองนี้แซ่บพอจะทำให้เอกลืมยัยหมอเนิร์ดคนเมื่อกี้หรือยังล่ะ~”',
        next: 'n08_ek_stunned'
      },
      n08_ek_stunned: {
        act: 'องก์ 3 • เอกเสียอาการ',
        speaker: 'ek',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ตะลึง!! 💓',
        text: '“ดะ...เดี๋ยวก่อน! นี่หมอเกดจริงๆ เหรอครับ?! ทั้งท่าทางทั้งสายตาเปลี่ยนไปเป็นคนละคนเลย... หัวใจผมเต้นแรงจนจะหลุดออกมานอกอกแล้ว!”',
        next: 'n09_choice_act3'
      },
      n09_choice_act3: {
        act: 'องก์ 3 • ทางเลือกที่ 2',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        text: 'เกดหัวเราะคิกคักพลางใช้นิ้วแตะปลายคางเอกเบาๆ “ไหนบอกจะจับเวลาไงจ๊ะ ทำไมตอนนี้เอกถึงยืนตัวแข็งหน้าแดงซะเองล่ะ~” — เธอจะรุกเอกแบบไหนต่อดี?',
        choices: [
          { label: '💋 ล้อเลียนโหมดหมอ — "เดี๋ยวเกดเช็กชีพจรให้เอกแบบใกล้ชิดสุดๆ เองนะจ๊ะ~"', target: 'n10a_tease_pulse' },
          { label: '🔥 โพสอวดหุ่นแซ่บ — "ดูส่วนโค้งของเกดให้เต็มตาสิเอก ยังอยากให้ใส่แว่นอยู่ไหม~"', target: 'n10b_flaunt_curves' }
        ]
      },
      n10a_tease_pulse: {
        act: 'องก์ 3 • ตรวจชีพจรระยะประชิด',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 💋',
        text: 'เธอโน้มตัวเข้าใกล้จนได้กลิ่นหอมอ่อนๆ “อืมม~ ชีพจรเอกพุ่งเกินร้อยสี่สิบแล้วนะจ๊ะ อาการแบบนี้ยาตัวไหนก็รักษาไม่หายหรอก นอกจากต้องให้เกดดูแลทั้งคืน~”',
        next: 'n11_choice_climax'
      },
      n10b_flaunt_curves: {
        act: 'องก์ 3 • เสน่ห์เกินต้าน',
        speaker: 'mask',
        pose: 'pose_puppy',
        expression: 'seductive',
        sfx: 'วิ้งงง~ 🔥',
        text: 'เธอแอ่นตัวโพสท่าสุดเย้ายวนตรงหน้าเอก “ยัยหมอเกดมัวแต่อายจนไม่กล้าเข้าใกล้เอกสักที... ให้เกดจัดเต็มแทนให้เลยดีกว่า ชอบมุมนี้ไหมจ๊ะสุดหล่อ~”',
        next: 'n11_choice_climax'
      },
      n11_choice_climax: {
        act: 'องก์ 4 • จุดตัดสินใจยามดึก',
        speaker: 'ek',
        pose: 'pose_confident',
        expression: 'seductive',
        sfx: 'ตึกตัก~ 💘',
        text: 'เอกกลืนน้ำลายแทบไม่ลงขณะสบตาสีมรกตสุดเย้ายวนตรงหน้า “เกด... ถ้าไม่รีบถอดหน้ากากตอนนี้ ผมว่าคืนนี้ผมคงห้ามใจตัวเองไม่ไหวแน่ๆ นะ...” — คืนนี้จะจบลงอย่างไร?',
        choices: [
          { label: '🔥 ไม่ถอด! รุกเอกต่อทั้งคืนในร่างดาวยั่วขั้นสุด', target: 'n12_end_a', flag: { ending: 'A' } },
          { label: '✨ ลอกหน้ากากออกเพื่อแกล้งดูอาการเขินของหมอเกด', target: 'n12_transform_off', flag: { ending: 'B' } },
          { label: '💋 แกล้งกระซิบนัดตรวจพิเศษรอบหน้า แล้วค่อยลอกหน้ากากคืนร่าง', target: 'n12_transform_off', flag: { ending: 'C' } }
        ]
      },
      n12_transform_off: {
        act: 'องก์ 5 • คืนร่างหมอเนิร์ด',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'ฮิๆ~ แกล้งเอกจนใจละลายพอแล้ว คืนเวทีให้คุณหมอขี้อายรับช่วงต่อดีกว่า~',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'อื้ม~ ติดใจเอกจนไม่อยากหลุดเลยนะเนี่ย ไว้เจอกันใหม่จ้ะ!',
          reveal: 'ว้าย!! มะ...เมื่อกี้เกดทำอะไรลงไปคะเอก?!'
        },
        text: 'หน้ากากสีเขียวถูกลอกออกจากท้ายทอยจนดีดกลับเป็นแผ่นไม้โบราณ พร้อมกับแว่นตาเลนส์หนาที่กลับมาสวมอยู่บนใบหน้าแดงก่ำของหมอเกด!',
        nextByFlag: 'ending',
        nextMap: {
          B: 'n13_end_b',
          C: 'n13_end_c'
        },
        next: 'n13_end_b'
      },
      n12_end_a: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 🔥',
        endingTitle: '🔥 ตอนจบ A: ดาวยั่วคุมเกมทั้งคืน',
        isEnding: true,
        text: 'เกดยิ้มเจ้าเล่ห์แล้วล็อกประตูห้องพักแพทย์เบาๆ “ใครบอกให้เอกห้ามใจล่ะจ๊ะ? คืนนี้ไม่มีเคสคนไข้ มีแต่เคสของเกดกับเอกสองคนเท่านั้นแหละ~” เธอยังคงสวมหน้ากากและปั่นหัวเอกต่อไปอย่างเพลิดเพลิน'
      },
      n13_end_b: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฉ่าา~ ///',
        endingTitle: '👓 ตอนจบ B: หมอเนิร์ดเขินจนพูดไม่ออก',
        isEnding: true,
        text: 'หมอเกดยกมือปิดหน้าแดงก่ำหลังแว่นหนา “ฮืออ... เกดจำได้หมดเลยค่ะว่าเมื่อกี้ไปอ่อยเอกหนักขนาดไหน! เอกห้ามเอาเรื่องคืนนี้ไปล้อเกดเด็ดขาดเลยนะคะ... แต่ว่า... เอกชอบเหรอคะ?”'
      },
      n13_end_c: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'smirk',
        sfx: 'วิ้ง~ 💕',
        endingTitle: '💕 ตอนจบ C: นัดตรวจพิเศษรอบหน้า',
        isEnding: true,
        text: 'หมอเกดขยับแว่นแก้เขินพร้อมรอยยิ้มอ่อนๆ “เมื่อกี้มันเป็นผลข้างเคียงของหน้ากากนะคะเอก ไม่ใช่เกดสักหน่อย... แต่ถ้าเอกอยากมาช่วยเกดทดลองซ้ำคืนพรุ่งนี้ เกดก็จะเคลียร์ตารางเวรรอไว้ให้ค่ะ”'
      }
    }
  },
  {
    id: 'ep2_after_hours_exam',
    title: 'ตอน 2: เคสพิเศษหลังเลิกเวร',
    shortDesc: 'ตรวจชีพจรกับดาวยั่วขั้นสุด',
    description: 'หมอเกดชวนเอกมาเป็นอาสาสมัครทดลองผลของหน้ากากต่ออัตราการเต้นหัวใจ แต่พอแปลงร่างแล้วดาวยั่วกลับรุกเอกหนักกว่าเดิม — เลือกถอดหน้ากากตอนไหนก็ได้',
    initialForm: 'normal',
    startNode: 'e2_01_intro',
    nodes: {
      e2_01_intro: {
        act: 'องก์ 1 • อาสาสมัครคนพิเศษ',
        speaker: 'narrator',
        pose: 'pose_confident',
        expression: 'neutral',
        text: 'หลังคลินิกปิดไฟเงียบ หมอเกดเตรียมเครื่องวัดชีพจรกับสมุดบันทึกวิจัยวางเรียงบนโต๊ะ โดยมีเอกนั่งรอเป็นอาสาสมัครเพียงคนเดียวในห้องตรวจ',
        next: 'e2_02_ked_brief'
      },
      e2_02_ked_brief: {
        act: 'องก์ 1 • แผนการทดลองของหมอเกด',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'neutral',
        sfx: 'จดยิกๆ~ 📋',
        text: '“ขอบคุณที่มาช่วยเกดเก็บข้อมูลนะคะเอก เกดอยากรู้ว่าทำไมเวลาเกดสวมหน้ากากแล้วสารอะดรีนาลีนกับความมั่นใจถึงพุ่งสูงผิดปกติ เอกแค่นั่งสังเกตการณ์เฉยๆ ก็พอค่ะ”',
        next: 'e2_03_ek_tease'
      },
      e2_03_ek_tease: {
        act: 'องก์ 1 • คำแซวของเอก',
        speaker: 'ek',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฮิๆ~ 😏',
        text: '“ผมว่าคนที่ต้องระวังหัวใจเต้นแรงน่ะคือผมมากกว่านะหมอเกด... คราวที่แล้วพอเกดสวมหน้ากากปุ๊บ ก็รุกผมซะจนเกือบตั้งตัวไม่ทันเลยนี่นา”',
        next: 'e2_04_ked_blush'
      },
      e2_04_ked_blush: {
        act: 'องก์ 1 • คุณหมอเสียอาการ',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฉ่าา~ ///',
        text: 'หมอเกดหน้าแดงวาบรีบดันแว่นขึ้น “ดะ...เดี๋ยวสิคะเอก! คราวนี้เกดเตรียมใจมาดีแล้วค่ะ จะพยายามคุมสติไม่ให้พูดจาแปลกๆ ใส่เอกแน่นอน... เอาล่ะ เริ่มการทดลองนะคะ!”',
        next: 'e2_05_choice_start'
      },
      e2_05_choice_start: {
        act: 'องก์ 1 • ก่อนสวมหน้ากาก',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        text: 'หมอเกดหยิบหน้ากากไม้ขึ้นมาถือไว้แน่น เธอหันมามองเอกด้วยสายตาขี้อายก่อนเริ่มทดสอบ — เอกจะพูดกระตุ้นเธออย่างไร?',
        choices: [
          { label: '😏 "ผมรอเจอดาวยั่วคนสวยอยู่เลยครับ เต็มที่เลยนะเกด"', target: 'e2_06_transform_on' },
          { label: '🩺 "ไม่ต้องเกร็งนะหมอเกด ผมอยู่ข้างๆ เสมอครับ"', target: 'e2_06_transform_on' }
        ]
      },
      e2_06_transform_on: {
        act: 'องก์ 2 • ดาวยั่วออกโรง',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'willing',
        startLine: 'เกดจะพยายามคุมสติไว้นะคะเอก... อ๊ะ! มันอุ่นวาบอีกแล้ว!',
        startSfx: 'วูบบบ~ 🎭',
        transformBeats: {
          beat1: 'เดี๋ยวค่ะเอก... สติเกดเริ่มลอยอีกแล้วค่ะ!',
          beat2: 'อ๊า... ร่างกายมันขยับเองหมดเลย รู้สึกดีจนหยุดยิ้มไม่ได้แล้ว!',
          beat3: 'ความเขินอายหายเกลี้ยงเลย... แทนที่ด้วยความอยากแกล้งเอกเต็มพิกัด!',
          beat4: 'ฮิๆ~ บอกแล้วว่ายัยหมอเนิร์ดคุมเกดไม่อยู่หรอกจ้ะเอก~'
        },
        text: 'พลังสีเขียวโอบล้อมหมอเกดอีกครั้ง... แว่นหนาและท่าทางเกร็งๆ หายวับไปในพริบตา เหลือเพียงดาวยั่วขั้นสุดที่ยิ้มพราวเสน่ห์ตรงหน้าเอก!',
        next: 'e2_07_transformed'
      },
      e2_07_transformed: {
        act: 'องก์ 3 • ปั่นหัวอาสาสมัคร',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        sfx: 'ปิ๊งง~ 💋',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เกดโยนสมุดบันทึกวิจัยทิ้งลงโต๊ะแล้วเดินส่ายสะโพกเข้ามาหาเอก “วิจัยอะไรกันจ๊ะน่าเบื่อจะตาย... คืนนี้มาทดลองดูดีกว่าว่าเอกจะทนเสน่ห์เกดได้กี่นาที~”',
        next: 'e2_08_ek_flustered'
      },
      e2_08_ek_flustered: {
        act: 'องก์ 3 • อาสาสมัครโดนรุกกลับ',
        speaker: 'ek',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'ตึกตัก!! 💓',
        canUnmaskNow: 'e2_unmask_early',
        text: '“เฮ้ เกด! ไหนบอกว่าจะคุมสติไง... ขยับเข้ามาใกล้ขนาดนี้เครื่องวัดชีพจรผมร้องเตือนแล้วนะ!”',
        next: 'e2_09_choice_waver'
      },
      e2_09_choice_waver: {
        act: 'องก์ 3 • ทางเลือกในร่างหน้ากาก',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เกดหัวเราะเสียงหวานพลางมองหน้าจอวัดชีพจรของเอกที่พุ่งสูงลิ่ว (เลือกเล่นต่อในร่างหน้ากาก หรือกดถอดหน้ากากตอนไหนก็ได้)',
        choices: [
          { label: '💋 สวมหน้ากากต่อ — แกล้งขยับเข้าไปกระซิบหยอดเอกใกล้ๆ', target: 'e2_10a_whisper' },
          { label: '🔥 สวมหน้ากากต่อ — โพสท่าแซ่บยั่วจนเอกทำตัวไม่ถูก', target: 'e2_10b_pose_attack' },
          { label: '✨ ตัดสินใจถอดหน้ากากตอนนี้เลย ก่อนเอกจะหัวใจวาย', target: 'e2_unmask_early' }
        ]
      },
      e2_10a_whisper: {
        act: 'องก์ 4 • กระซิบปั่นประสาท',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 💋',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เธอเอียงหน้าเข้าไปใกล้ใบหูเอก “เสียงหัวใจเอกเต้นดังชัดเจนขนาดนี้... สารภาพมาเถอะว่าเอกแอบรอให้เกดสวมหน้ากากมาอ่อยอยู่ทุกคืนใช่ไหมล่ะจ๊ะ~”',
        next: 'e2_11_nurse_knock'
      },
      e2_10b_pose_attack: {
        act: 'องก์ 4 • รุกเต็มกำลัง',
        speaker: 'mask',
        pose: 'pose_puppy',
        expression: 'seductive',
        sfx: 'วิ้งงง~ 🔥',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เธอโพสท่าแอ่นโค้งสุดร้อนแรงพร้อมส่งสายตายั่วยวน “ดูสิเอก... ยัยหมอเกดไม่มีวันกล้าทำท่านี้ให้ดูหรอกนะ มีแต่เกดคนเดียวเท่านั้นแหละที่เอาใจเอกเก่งขนาดนี้~”',
        next: 'e2_11_nurse_knock'
      },
      e2_11_nurse_knock: {
        act: 'องก์ 4 • เสียงเคาะประตู',
        speaker: 'nurse',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ก๊อกๆ! 🚪',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'ทันใดนั้นเสียงพยาบาลเวรดังขึ้นจากหน้าห้องตรวจ “หมอเกดคะ ยังอยู่ในห้องไหมคะ? เคสคืนนี้เรียบร้อยหมดแล้ว พยาบาลจะล็อกประตูฝั่งทางเดินแล้วนะคะ”',
        next: 'e2_12_choice_night'
      },
      e2_12_choice_night: {
        act: 'องก์ 4 • บทสรุปคืนนี้',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เกดหันมายิ้มเจ้าเล่ห์ให้เอก “ได้ยินไหมจ๊ะ? อีกเดี๋ยวทั้งชั้นนี้ก็จะเหลือแค่เราสองคนแล้วนะ~” — เธอจะสวมหน้ากากต่อไปหรือถอดออกตอนนี้?',
        choices: [
          { label: '🖤 สวมหน้ากากต่อทั้งคืน — ปล่อยให้ดาวยั่วดูแลเอกแบบส่วนตัว', target: 'e2_end_stay_mask' },
          { label: '🎭 สวมหน้ากากต่อ — แกล้งตะโกนตอบพยาบาลแล้วชวนเอกไปเดตยามดึก', target: 'e2_end_mask_date' },
          { label: '✨ รีบถอดหน้ากากคืนร่างหมอเกดก่อนใครจะมาเห็น', target: 'e2_unmask_mid' }
        ]
      },
      e2_unmask_early: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'แหม~ เอกใจสั่นเร็วเกินไปแล้วนะ คืนร่างให้คุณหมอเนิร์ดมาปลอบดีกว่า~',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'อื้ม~ ยังอ่อยไม่จุใจเลยนะเนี่ย หลุดดีๆ สิ!',
          reveal: 'แฮ่ก... เอกคะ ชีพจรเอกพุ่งสูงมากเลย เป็นอะไรไหมคะ?!'
        },
        text: 'เกดดึงขอบหน้ากากสีเขียวลอกออกจากใบหน้าอย่างนุ่มนวล คืนร่างกลับเป็นหมอเกดแว่นหนาผู้แสนสุภาพ',
        next: 'e2_end_unmask_early'
      },
      e2_unmask_mid: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'อุ๊ย เดี๋ยวพยาบาลเห็นเข้าจะตกใจแย่... ขอถอดหน้ากากแป๊บนะจ๊ะเอก~',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'แหม... กำลังสนุกเลยเชียว รีบหลุดออกไปก่อนนะ!',
          reveal: 'ฟู่วว... ทันพอดีเลยค่ะเอก หัวใจเกดแทบวาย!'
        },
        text: 'หน้ากากสีเขียวดีดหลุดออกเป็นแผ่นไม้ทันเวลาพอดี หมอเกดรีบขยับแว่นหนาให้เข้าที่ด้วยใบหน้าแดงก่ำ',
        next: 'e2_end_unmask_mid'
      },
      e2_end_stay_mask: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 🖤',
        endingTitle: '🖤 ตอนจบ A: เคสพิเศษส่วนตัวของดาวยั่ว',
        isEnding: true,
        text: 'เกดเอียงตัวมาควงแขนเอกแน่นพร้อมรอยยิ้มหวานหยด “คืนนี้เกดไม่ถอดหน้ากากหรอกจ้ะ... อยู่เล่นเกมวัดชีพจรกับเกดจนถึงเช้าเลยนะเอก~”'
      },
      e2_end_mask_date: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'วิ้งง~ 🎭',
        endingTitle: '🎭 ตอนจบ B: ดาวยั่วชวนเอกหนีเวรไปเดต',
        isEnding: true,
        text: 'เกดยิ้มซนแล้วดึงมือเอกเดินออกทางประตูข้าง “อยู่ในห้องตรวจมันแคบไปหน่อย... ออกไปหาอะไรสนุกๆ ทำข้างนอกกับดาวยั่วอย่างเกดดีกว่านะเอก~”'
      },
      e2_end_unmask_early: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'ฉ่าา~ 🩺',
        endingTitle: '🩺 ตอนจบ C: คุณหมอเนิร์ดรีบกลับมาดูแล',
        isEnding: true,
        text: 'หมอเกดหน้าแดงก่ำขณะรีบหยิบน้ำมาให้เอกดื่ม “ขอโทษนะคะเอก เมื่อกี้ร่างหน้ากากเกดแกล้งเอกหนักเกินไปใช่ไหมคะ... คราวหน้าเกดจะจดข้อควรระวังเพิ่มไว้ในเปเปอร์เลยค่ะ!”'
      },
      e2_end_unmask_mid: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'smirk',
        sfx: 'วิ้ง~ 💕',
        endingTitle: '💕 ตอนจบ D: ความลับสองคนหลังคลินิกปิด',
        isEnding: true,
        text: 'หลังพยาบาลเดินจากไป หมอเกดถอนหายใจโล่งอกแล้วแอบยิ้มให้เอก “เกือบความแตกแล้วนะคะเอก... เรื่องหน้ากากนี่เก็บเป็นความลับวิจัยของเราสองคนพอนะคะ”'
      }
    }
  }
];

export function renderSceneList() {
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
    titleEl.textContent = sc.title;

    const descEl = document.createElement('span');
    descEl.className = 'scene-ep-desc';
    descEl.textContent = sc.shortDesc || sc.description;

    info.appendChild(titleEl);
    info.appendChild(descEl);

    const playEl = document.createElement('span');
    playEl.className = 'scene-ep-play';
    playEl.textContent = '▶ เริ่ม';

    btn.appendChild(info);
    btn.appendChild(playEl);
    btn.addEventListener('click', () => startStoryScene(sc.id));
    ui.sceneList.appendChild(btn);
  }
}

export function forceSetCharacterForm(targetForm) {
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
  const curM = getMannequin() || mannequin;
  if (curM && curM.woodenMaskGroup) {
    curM.woodenMaskGroup.visible = !isMask;
    curM.woodenMaskGroup.scale.setScalar(1);
    curM.glowEyeMat.opacity = 0;
  }
  applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  updateHUD(0);
}

export function startStoryScene(sceneId) {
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

export function resolveStoryNextId(node) {
  if (node.nextByFlag && node.nextMap) {
    const val = state.story.flags[node.nextByFlag];
    if (val && node.nextMap[val]) return node.nextMap[val];
  }
  return node.next || null;
}

export function renderStoryNode(nodeId) {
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
    // ไม่บอกชื่อ/ป้ายตัวละครหลัก (ร่างปกติ/ร่างหน้ากาก)
    const hideBadge = node.speaker === 'normal' || node.speaker === 'mask';
    ui.storySpeakerBadge.textContent = hideBadge ? '' : sp.label;
    ui.storySpeakerBadge.style.display = hideBadge ? 'none' : '';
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
    state.animDuration = 4.6;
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

export function exitStoryScene() {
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