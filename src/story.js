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
  ek: { label: '💍 เอก (สามี)', cls: 'speaker-husband' },
  villain: { label: '🕶️ ดร.ศิระ', cls: 'speaker-villain is-villain' },
  normal: { label: '👓 หมอเกด (ภรรยาหมอเนิร์ด)', cls: 'speaker-normal' },
  mask: { label: '💋 เกด (ดาวยั่วขั้นสุด)', cls: 'speaker-mask' }
};

export const STORY_SCENES = [
  {
    id: 'ep1_dr_sira_threat',
    title: 'ตอน 1: คำขู่ของ ดร.ศิระ',
    shortDesc: 'บุกห้องตรวจแย่งหน้ากากโบราณ',
    description: 'ดร.ศิระ ผู้บริหารคลินิกสายมืดบุกมาข่มขู่หมอเกดและเอกถึงห้องพักแพทย์เพื่อแย่งชิงหน้ากากไม้โบราณ — เลือกปกป้องภรรยาหรือปล่อยดาวยั่วขั้นสุดตลบหลังตัวร้าย',
    initialForm: 'normal',
    startNode: 'n01_intro',
    nodes: {
      n01_intro: {
        act: 'องก์ 1 • แขกไม่ได้รับเชิญยามดึก',
        speaker: 'narrator',
        pose: 'pose_shy',
        expression: 'neutral',
        sfx: 'ปัง!! 🚪',
        text: 'ห้าทุ่มในห้องพักแพทย์... หมอเกดกำลังนั่งพักดื่มกาแฟข้างเอกผู้เป็นสามี จู่ๆ ประตูก็ถูกผลักเปิดออกอย่างถือวิสาสะ พร้อมการปรากฏตัวของ ดร.ศิระ ผู้บริหารคลินิกสายมืดที่จ้องตรงไปยังกล่องหน้ากากไม้บนโต๊ะ!',
        next: 'n02_sira_threat'
      },
      n02_sira_threat: {
        act: 'องก์ 1 • ข้อเสนอข่มขู่',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'pose_shy',
        expression: 'plead',
        sfx: 'หึ... 🕶️',
        text: '“ผมตามหาหน้ากากโลกิชิ้นนี้มาสิบปีแล้วหมอเกด... ส่งมันมาให้ผมซะดีๆ ไม่อย่างนั้นพรุ่งนี้ชื่อคุณจะหลุดจากทีมแพทย์ แถมคดีฟ้องร้องจะตามไปถึงสามีคุณด้วย!”',
        next: 'n03_ek_defend'
      },
      n03_ek_defend: {
        act: 'องก์ 1 • ปกป้องภรรยา',
        speaker: 'ek',
        pose: 'pose_confident',
        expression: 'cold',
        sfx: 'อย่ายุ่ง!! ⚡',
        text: 'เอกก้าวขึ้นมาบังหน้าหมอเกดทันที “อย่ามาขู่ภรรยาผมนะ ดร.ศิระ! ของอันตรายแบบนี้ผมไม่มีวันยกให้คนทะเยอทะยานอย่างคุณเด็ดขาด!”',
        next: 'n04_choice_act1'
      },
      n04_choice_act1: {
        act: 'องก์ 1 • ทางเลือกที่ 1',
        speaker: 'normal',
        pose: 'story_plead',
        expression: 'plead',
        text: 'หมอเกดกำมือซ้ายที่สวมแหวนแต่งงานแน่น ใบหน้าซีดเผือดด้วยความกังวล “เอกคะ... ลูกน้อง ดร.ศิระปิดทางออกไว้หมดแล้ว เกดจะทำยังไงดีคะ?” — เอกจะตัดสินใจอย่างไร?',
        choices: [
          { label: '🛡️ บอกให้หมอเกดสู้ด้วยไหวพริบ — "อย่ากลัวเกด ผมจะอยู่ข้างคุณเอง!"', target: 'n05a_stand_firm' },
          { label: '🎭 กระซิบแผนลับให้ภรรยา — "เกด... ใช้พลังหน้ากากจัดการหมอนี่เถอะ!"', target: 'n05b_plan_mask' }
        ]
      },
      n05a_stand_firm: {
        act: 'องก์ 1 • หักดิบตัวร้าย',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'pose_shy',
        expression: 'plead',
        sfx: 'คว้า!! 💥',
        text: 'ดร.ศิระหัวเราะเยาะก่อนส่งสัญญาณให้ลูกน้องพุ่งเข้ามา “รักกันดีนักนะ... งั้นผมขอแย่งหน้ากากไปเองเลยแล้วกัน!” ในจังหวะชุลมุน หน้ากากไม้กระเด็นมาแนบมือหมอเกดพอดี!',
        next: 'n06_transform_on'
      },
      n05b_plan_mask: {
        act: 'องก์ 1 • เดิมพันของสองสามีภรรยา',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'shy',
        sfx: 'ตึกตัก~ 💍',
        text: 'หมอเกดสบตาสามีแล้วพยักหน้าอย่างเด็ดเดี่ยว “ถ้าเพื่อปกป้องเอกกับชีวิตคู่ของเรา... เกดยอมค่ะ!” เธอคว้าหน้ากากไม้โบราณขึ้นแนบใบหน้าต่อหน้า ดร.ศิระทันที!',
        next: 'n06_transform_on'
      },
      n06_transform_on: {
        act: 'องก์ 2 • ดาวยั่วขั้นสุดตื่นขึ้น',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'willing',
        startLine: 'อย่ามายุ่งกับสามีเกดนะ ดร.ศิระ... อ๊ะ! พลังมันพุ่งขึ้นมาแล้ว!',
        startSfx: 'วูบบบ~ 🎭',
        transformBeats: {
          beat1: 'อึก... หน้ากากดูดแนบหน้าเกดแน่นเลยค่ะเอก!',
          beat2: 'อ๊า... ความกลัวหายไปหมดแล้ว ชีพจรพุ่งแรงจนตัวร้อนไปหมด!',
          beat3: 'อยากได้หน้ากากนักใช่ไหม ดร.ศิระ... เดี๋ยวเกดจัดให้สาสมเลย!',
          beat4: 'หึๆ~ เมียหมอเนิร์ดพักก่อนนะจ๊ะเอก... ถึงคิวดาวยั่วสั่งสอนตัวร้ายแล้ว~'
        },
        text: 'พายุแสงสีเขียวระเบิดซัดลูกน้อง ดร.ศิระกระเด็นถอยหลัง! แว่นหนาจางหายไป เผยร่างสาวแซ่บสุดเย้ายวนที่ยืนยิ้มเยาะพร้อมออร่าเหนือชั้น!',
        next: 'n07_awakened'
      },
      n07_awakened: {
        act: 'องก์ 3 • ปั่นหัว ดร.ศิระ',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        sfx: 'ปิ๊งงง~ 💋',
        text: 'เกดก้าวส้นสูงสีทองเดินเฉิดฉายตรงไปหา ดร.ศิระที่ยืนตะลึง “แหม~ อยากได้หน้ากากนักเหรอคะท่านผู้บริหาร? แต่เสียใจด้วยนะ... ตอนนี้มันหลอมรวมกับตัวแม่ความแซ่บอย่างเกดไปแล้วล่ะ~”',
        next: 'n08_sira_obsessed'
      },
      n08_sira_obsessed: {
        act: 'องก์ 3 • ความโลภของตัวร้าย',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ตะลึง!! 👁️',
        text: 'ดร.ศิระตาเบิกกว้างด้วยความคลั่งไคล้ “มหัศจรรย์... พลังเปลี่ยนโฉมระดับนี้มีอยู่จริง! ทิ้งไอ้สามีธรรมดาๆ นั่นแล้วมาร่วมมือกับผมเถอะเกด เราจะครองวงการนี้ไปด้วยกัน!”',
        next: 'n09_choice_act3'
      },
      n09_choice_act3: {
        act: 'องก์ 3 • ทางเลือกที่ 2',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        text: 'เกดชำเลืองมองแหวนแต่งงานบนนิ้วนางซ้ายแล้วส่งสายตาขี้เล่นให้เอก “ได้ยินไหมจ๊ะคุณสามี ตาแก่นี่กล้ามาชวนเมียเอกหนีตามด้วยแหละ~” — เกดจะตลบหลัง ดร.ศิระยังไงดี?',
        choices: [
          { label: '😈 แกล้งอ่อยหลอกให้ ดร.ศิระตายใจ แล้วฉกแฟ้มหลักฐานทุจริตของเขา', target: 'n10a_lure_steal' },
          { label: '💋 หันไปควงแขนเอกโชว์หวานยั่วโมโห แล้วไล่ตะเพิดตัวร้ายแบบตัวท็อป', target: 'n10b_flex_husband' }
        ]
      },
      n10a_lure_steal: {
        act: 'องก์ 3 • ตลบหลังสุดแสบ',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'ฉก!! ✨',
        text: 'เกดแกล้งโน้มตัวเข้าใกล้จน ดร.ศิระเคลิ้ม ก่อนฉวยแฟ้มลับและเครื่องอัดเสียงคำข่มขู่จากอกเสื้อเขาอย่างไว “ขอบคุณสำหรับหลักฐานนะคะ ดร.ศิระ~ ส่งให้สื่อพรุ่งนี้เช้าคงดังน่าดูเลยเนอะ!”',
        next: 'n11_sira_retreat'
      },
      n10b_flex_husband: {
        act: 'องก์ 3 • หวงสามีตัวจริง',
        speaker: 'mask',
        pose: 'pose_confident',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 💍',
        text: 'เกดหันมาโอบคอเอกแล้วหอมแก้มโชว์ต่อหน้าตัวร้าย “โทษทีนะจ๊ะ ดร.ศิระ... แค่สามีคนเดียวเกดก็แซ่บไม่ไหวแล้ว ส่วนคำขู่เมื่อกี้เอกอัดคลิปไว้หมดแล้วนะจ๊ะ รีบไสหัวไปก่อนตำรวจจะมาดีกว่า~”',
        next: 'n11_sira_retreat'
      },
      n11_sira_retreat: {
        act: 'องก์ 4 • ตัวร้ายล่าถอย',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'pose_confident',
        expression: 'smirk',
        sfx: 'กรอด!! 💢',
        text: 'ดร.ศิระหน้าถอดสีรีบถอยกรูดออกจากห้อง “ฝากไว้ก่อนเถอะทั้งคู่! เกมนี้มันเพิ่งเริ่มต้นเท่านั้น... งานเลี้ยงหน้ากากสัปดาห์หน้า ผมจะเอาคืนให้สาสม!”',
        next: 'n12_choice_climax'
      },
      n12_choice_climax: {
        act: 'องก์ 4 • เหลือเพียงสองสามีภรรยา',
        speaker: 'ek',
        pose: 'pose_glam',
        expression: 'seductive',
        sfx: 'ฟู่ว~ 💓',
        text: 'เมื่อห้องพักแพทย์กลับมาเงียบสงบ เอกถอนหายใจยิ้มอ่อนมองภรรยาร่างหน้ากาก “แสบไม่เบาเลยนะคุณภรรยา... ตกลงคืนนี้จะถอดหน้ากากกลับบ้านหรือยังครับ?”',
        choices: [
          { label: '🔥 ไม่ถอด! ให้ภรรยาดาวยั่วให้รางวัลสามีทั้งคืนในร่างหน้ากาก', target: 'n13_end_a', flag: { ending: 'A' } },
          { label: '✨ ลอกหน้ากากออกเพื่อกอดปลอบหมอเกดที่เพิ่งผ่านเรื่องตื่นเต้น', target: 'n13_transform_off', flag: { ending: 'B' } },
          { label: '💍 จูบแหวนแต่งงานแล้วยอมถอดหน้ากาก กลับบ้านไปวางแผนรับมือ ดร.ศิระด้วยกัน', target: 'n13_transform_off', flag: { ending: 'C' } }
        ]
      },
      n13_transform_off: {
        act: 'องก์ 5 • คืนร่างภรรยาหมอเนิร์ด',
        speaker: 'narrator',
        action: 'transform_off',
        startLine: 'ปราบตัวร้ายเสร็จแล้ว~ คืนเวทีให้เมียหมอเนิร์ดมาอ้อนสามีบ้างดีกว่า!',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'อื้ม~ ติดใจคุณสามีจนไม่อยากหลุดเลยนะเนี่ย!',
          reveal: 'แฮ่ก... เอกคะ! ดร.ศิระไปแล้วใช่ไหมคะ?!'
        },
        text: 'หน้ากากสีเขียวลอกออกจากใบหน้ากลับเป็นแผ่นไม้โบราณ พร้อมแว่นเลนส์หนาที่กลับมาสวมอยู่บนใบหน้าของหมอเกดอย่างปลอดภัย',
        nextByFlag: 'ending',
        nextMap: {
          B: 'n14_end_b',
          C: 'n14_end_c'
        },
        next: 'n14_end_b'
      },
      n13_end_a: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 🔥',
        endingTitle: '🔥 ตอนจบ A: รางวัลสุดแซ่บของคู่สามีภรรยา',
        isEnding: true,
        text: 'เกดล็อกกลอนประตูห้องพักแพทย์แล้วโผเข้าควงแขนสามี “ไล่ตัวร้ายไปแล้วก็ถึงเวลาฉลองชัยชนะสิจ๊ะเอก... คืนนี้เมียดาวยั่วจะดูแลคุณสามีแบบไม่ให้หลับเลยคอยดู~”'
      },
      n14_end_b: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'กอดแน่น~ 💖',
        endingTitle: '💖 ตอนจบ B: อ้อมกอดอุ่นของสามี',
        isEnding: true,
        text: 'หมอเกดโผเข้าซบอกเอกด้วยใบหน้าแดงก่ำ “ขอบคุณที่ปกป้องเกดนะคะเอก... เมื่อกี้เกดในร่างหน้ากากพูดจาแรงไปหน่อยแต่ก็สะใจดีนะคะ รีบกลับบ้านกันเถอะค่ะคุณสามี”'
      },
      n14_end_c: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'smirk',
        sfx: 'วิ้ง~ 💍',
        endingTitle: '💍 ตอนจบ C: คู่แท้พร้อมรับมือแผนร้าย',
        isEnding: true,
        text: 'หมอเกดขยับแว่นและจับมือสามีแน่น “ไม่ว่า ดร.ศิระจะวางแผนอะไรอีกต่อไป แค่เกดมีเอกอยู่ข้างๆ กับแหวนวงนี้ เราก็จะผ่านมันไปได้ด้วยกันค่ะ!”'
      }
    }
  },
  {
    id: 'ep2_masquerade_trap',
    title: 'ตอน 2: กับดักงานเลี้ยงหน้ากาก',
    shortDesc: 'สวมหน้ากากราตรีปะทะ ดร.ศิระ',
    description: 'ดร.ศิระจัดงานเลี้ยงหน้ากากราตรีเพื่อวางกับดักแยกเอกออกจากเกด — หมอเกดสวมหน้ากากราตรี 3 มิติเผชิญหน้าแผนร้าย และเลือกใช้พลังหน้ากากตลบหลังหรือถอดคืนร่างได้อิสระ',
    initialForm: 'normal',
    startNode: 'e2_01_intro',
    nodes: {
      e2_01_intro: {
        act: 'องก์ 1 • คืนงานเลี้ยงหน้ากากราตรี',
        speaker: 'narrator',
        pose: 'pose_shy',
        expression: 'neutral',
        outfitOverride: { eveningMask: true, glasses: false },
        sfx: 'วิ้งง~ 🎭',
        text: 'ห้องบอลรูมหรูหราของงานเลี้ยงการกุศลคลินิก... หมอเกดยอมถอดแว่นหนาแล้วสวมหน้ากากราตรีสีดำขอบทองตามธีมงาน เคียงข้างเอกผู้เป็นสามีอย่างเขินอาย',
        next: 'e2_02_ked_evening_mask'
      },
      e2_02_ked_evening_mask: {
        act: 'องก์ 1 • หมอเนิร์ดในหน้ากากราตรี',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        outfitOverride: { eveningMask: true, glasses: false },
        sfx: 'ฉ่าา~ ///',
        text: '“เอกคะ... พอถอดแว่นแล้วใส่หน้ากากราตรีแบบนี้ เกดมองทางไม่ค่อยชัดเลยค่ะ แถมรู้สึกเขินสายตาคนอื่นด้วย เอกจับมือเกดไว้แน่นๆ นะคะ”',
        next: 'e2_03_sira_trap'
      },
      e2_03_sira_trap: {
        act: 'องก์ 1 • กับดักของ ดร.ศิระ',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'story_plead',
        expression: 'plead',
        outfitOverride: { eveningMask: true, glasses: false },
        sfx: 'กึก!! 🕶️',
        text: 'ทันใดนั้นการ์ดของ ดร.ศิระก็เข้ามาเชิญเอกออกไปอ้างว่ามีสายด่วน ก่อนที่ ดร.ศิระจะเดินมาขวางหน้าหมอเกดที่ระเบียง “สวมหน้ากากราตรีแล้วดูดีขึ้นเยอะเลยนะหมอเกด... ตอนนี้สามีคุณไม่อยู่แล้ว ส่งหน้ากากไม้โลกิในกระเป๋าคุณมาให้ผมซะ!”',
        next: 'e2_04_choice_trap'
      },
      e2_04_choice_trap: {
        act: 'องก์ 1 • เผชิญหน้าตามลำพัง',
        speaker: 'normal',
        pose: 'pose_confident',
        expression: 'plead',
        outfitOverride: { eveningMask: true, glasses: false },
        text: 'หมอเกดถอยชิดราวระเบียง กอดกระเป๋าที่ซ่อนหน้ากากไม้โบราณไว้แน่น เธอเห็นเอกกำลังรีบวิ่งฝ่าฝูงชนกลับมาช่วย — เธอจะทำอย่างไรในวินาทีคับขันนี้?',
        choices: [
          { label: '🎭 ถอดหน้ากากราตรีแล้วสวมหน้ากากไม้โลกิทันที เพื่อพลิกเกมปราบ ดร.ศิระ!', target: 'e2_05_transform_on' },
          { label: '💍 ถ่วงเวลา ดร.ศิระด้วยความกล้า ก่อนตัดสินใจปลดปล่อยร่างดาวยั่ว!', target: 'e2_05_transform_on' }
        ]
      },
      e2_05_transform_on: {
        act: 'องก์ 2 • ปลดปล่อยดาวยั่วกลางงานเลี้ยง',
        speaker: 'narrator',
        action: 'transform_on',
        transformMode: 'willing',
        outfitOverride: { eveningMask: false, glasses: false },
        startLine: 'อย่านึกว่าเกดจะยอมจำนนง่ายๆ นะคะ ดร.ศิระ... เอกขา รอเมียแป๊บเดียวนะ!',
        startSfx: 'วูบบบ~ 🎭',
        transformBeats: {
          beat1: 'หน้ากากไม้แนบหน้าแล้ว... แสงสีเขียวสว่างไปทั่วระเบียงเลย!',
          beat2: 'อ๊า... พลังความมั่นใจพุ่งทะลักออกมาไม่หยุดแล้ว!',
          beat3: 'อยากเล่นเกมหน้ากากนักใช่ไหม ดร.ศิระ... งั้นมาดูของจริงกันหน่อย!',
          beat4: 'ฮิๆ~ งานเลี้ยงน่าเบื่อจะตาย ให้ดาวยั่วตัวท็อปอย่างเกดจุดไฟให้เองนะจ๊ะ~'
        },
        text: 'หมอเกดปลดหน้ากากราตรีออกแล้วสวมหน้ากากไม้โบราณ! แสงสีเขียวเจิดจ้าปลุกดาวยั่วขั้นสุดขึ้นมาท่ามกลางแสงจันทร์บนระเบียง!',
        next: 'e2_06_mask_counter'
      },
      e2_06_mask_counter: {
        act: 'องก์ 3 • ตลบหลังกลางระเบียง',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'seductive',
        sfx: 'ปิ๊งงง~ 💋',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เกดสะบัดผมยิ้มเย้ายวนจน ดร.ศิระชะงัก “แหม~ ลงทุนวางแผนแยกสามีฉันออกไปเพื่อจะมาจีบเมียชาวบ้านเหรอคะ ดร.ศิระ? เสียใจด้วยนะ... ฉันมีเจ้าของแล้ว!”',
        next: 'e2_07_ek_arrives'
      },
      e2_07_ek_arrives: {
        act: 'องก์ 3 • สามีมาถึงทันเวลา',
        speaker: 'ek',
        pose: 'pose_confident',
        expression: 'smirk',
        sfx: 'หมับ!! 💥',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เอกพุ่งเข้ามายืนเคียงข้างเกดพร้อมทีมรักษาความปลอดภัยของโรงแรม “จับตัวไว้เลยครับ! ดร.ศิระพยายามกรรโชกทรัพย์และข่มขู่ภรรยาผม หลักฐานทั้งหมดอยู่ในมือผมแล้ว!”',
        next: 'e2_08_sira_defeated'
      },
      e2_08_sira_defeated: {
        act: 'องก์ 3 • จุดจบแผนร้าย',
        speaker: 'villain',
        speakerType: 'villain',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'ไม่นะ!! ⚡',
        canUnmaskNow: 'e2_unmask_early',
        text: 'ดร.ศิระถูกคุมตัวออกไปอย่างหมดท่า “บ้าเอ๊ย! นี่พวกแกซ้อนแผนตลบหลังฉันงั้นเหรอ?! สักวันฉันจะกลับมาเอาหน้ากากนั่นให้ได้!”',
        next: 'e2_09_choice_after'
      },
      e2_09_choice_after: {
        act: 'องก์ 4 • หลังจบศึกกลางงานเลี้ยง',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_early',
        text: 'เมื่อระเบียงกลับมาเงียบสงบใต้แสงจันทร์ เกดหันมาควงแขนสามีพร้อมรอยยิ้มซุกซน (สามารถเลือกสวมหน้ากากต่อหรือกดถอดหน้ากากได้ทันที)',
        choices: [
          { label: '💋 สวมหน้ากากต่อ — แกล้งหยิบหน้ากากราตรีมาสวมทับโชว์ความแซ่บให้เอกดู', target: 'e2_10a_double_mask' },
          { label: '🔥 สวมหน้ากากต่อ — ชวนคุณสามีหนีงานเลี้ยงไปฉลองกันสองต่อสอง', target: 'e2_end_mask_escape' },
          { label: '✨ ถอดหน้ากากคืนร่างหมอเกด เพื่อกอดขอบคุณสามี', target: 'e2_unmask_early' }
        ]
      },
      e2_10a_double_mask: {
        act: 'องก์ 4 • ดาวยั่วใต้หน้ากากราตรี',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        outfitOverride: { eveningMask: true, glasses: false },
        sfx: 'วิ้งงง~ 🎭',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เกดหยิบหน้ากากราตรีสีดำขอบทองมาสวมทับบนใบหน้าสีเขียวอย่างเย้ายวน “เป็นไงจ๊ะเอก~ เมียดาวยั่วใส่หน้ากากราตรีแบบนี้ ลึกลับน่าค้นหาจนสามีอดใจไม่ไหวแล้วล่ะสิ~”',
        next: 'e2_11_choice_final'
      },
      e2_11_choice_final: {
        act: 'องก์ 4 • การตัดสินใจคืนนี้',
        speaker: 'ek',
        pose: 'pose_glam',
        expression: 'seductive',
        canUnmaskNow: 'e2_unmask_mid',
        text: 'เอกยิ้มขำพลางโอบเอวภรรยาไว้ “สวยอันตรายสุดๆ ไปเลยครับเกด... คืนนี้เราจะฉลองกันแบบไหนดี?”',
        choices: [
          { label: '🖤 ปล่อยให้ดาวยั่วในหน้ากากราตรีคุมเกมฉลองทั้งคืน', target: 'e2_end_stay_mask' },
          { label: '✨ ลอกหน้ากากคืนร่างหมอเกด ปิดท้ายค่ำคืนแสนหวาน', target: 'e2_unmask_mid' }
        ]
      },
      e2_unmask_early: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        outfitOverride: { eveningMask: false },
        startLine: 'จัดการ ดร.ศิระเรียบร้อยแล้ว~ คืนร่างให้ภรรยาหมอเนิร์ดดีกว่าจ้ะเอก!',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'อื้ม~ ยังอยากอ้อนคุณสามีต่ออีกนิดเลยนะเนี่ย!',
          reveal: 'เอกคะ! เราปลอดภัยแล้วใช่ไหมคะ?!'
        },
        text: 'หน้ากากสีเขียวลอกหลุดออกอย่างนุ่มนวล หมอเกดแว่นหนากลับคืนมาในอ้อมแขนของเอกอย่างปลอดภัย',
        next: 'e2_end_unmask_early'
      },
      e2_unmask_mid: {
        act: 'ถอดหน้ากากคืนสติ',
        speaker: 'narrator',
        action: 'transform_off',
        outfitOverride: { eveningMask: false },
        startLine: 'ยั่วคุณสามีจนพอใจแล้ว~ ได้เวลาถอดหน้ากากกลับไปอ้อนแบบหมอเกดบ้างแล้วนะ!',
        startSfx: 'แคว่ก!! ✨',
        transformBeats: {
          peelPull: 'แหม~ คืนนี้สนุกชะมัด ไว้เจอกันใหม่นะสุดหล่อ!',
          reveal: 'ฟู่วว... กลับมาแล้วค่ะเอก เขินจังเลยเมื่อกี้!'
        },
        text: 'เกดถอดหน้ากากราตรีและลอกหน้ากากสีเขียวออกจนหมด คืนร่างหมอเกดแว่นหนาผู้แสนน่ารัก',
        next: 'e2_end_unmask_mid'
      },
      e2_end_stay_mask: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_tease',
        expression: 'seductive',
        sfx: 'จุ๊บ~ 🖤',
        endingTitle: '🖤 ตอนจบ A: ราชินีหน้ากากราตรีของเอก',
        isEnding: true,
        text: 'เกดยิ้มหวานหยดใต้หน้ากากราตรีขอบทอง “ดร.ศิระแพ้ราบคาบแล้ว คืนนี้ทั้งฟลอร์เต้นรำและหัวใจคุณสามีเป็นของเกดคนเดียวเท่านั้นนะจ๊ะ~”'
      },
      e2_end_mask_escape: {
        act: 'จบบริบูรณ์ (คงร่างหน้ากาก)',
        speaker: 'mask',
        pose: 'pose_glam',
        expression: 'smirk',
        sfx: 'วิ้งง~ 🔥',
        endingTitle: '🔥 ตอนจบ B: หนีงานเลี้ยงไปฉลองสองต่อสอง',
        isEnding: true,
        text: 'เกดดึงมือเอกวิ่งลงบันไดข้างของโรงแรมด้วยเสียงหัวเราะสดใส “ปราบตัวร้ายเหนื่อยแล้ว... กลับไปให้เมียดาวยั่วจัดชุดใหญ่ให้คุณสามีที่บ้านดีกว่านะเอก~”'
      },
      e2_end_unmask_early: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'shy',
        sfx: 'กอดแน่น~ 💖',
        endingTitle: '💖 ตอนจบ C: คู่แท้พิชิตแผนร้าย',
        isEnding: true,
        text: 'หมอเกดซบไหล่สามีใต้แสงจันทร์อย่างโล่งใจ “ขอบคุณที่มาช่วยเกดทันเวลานะคะเอก... แหวนวงนี้พิสูจน์แล้วว่าไม่มีใครแยกเราสองคนออกจากกันได้หรอกค่ะ”'
      },
      e2_end_unmask_mid: {
        act: 'จบบริบูรณ์ (ถอดหน้ากาก)',
        speaker: 'normal',
        pose: 'pose_shy',
        expression: 'smirk',
        sfx: 'วิ้ง~ 💍',
        endingTitle: '💍 ตอนจบ D: ค่ำคืนแสนหวานหลังจบศึก',
        isEnding: true,
        text: 'หมอเกดดันแว่นแก้เขินพร้อมยิ้มอ่อนโยนให้สามี “ถึงตอนสวมหน้ากากเกดจะซนไปหน่อย แต่ความรู้สึกที่รักเอกที่สุดก็เป็นของจริงนะคะ... กลับบ้านกันเถอะค่ะคุณสามี”'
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
  state.glassesOpacity = state.outfitPieces.glasses ? 1 : 0;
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
  state.story._savedOutfit = { ...state.outfitPieces };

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

  // รองรับการเปลี่ยนชิ้นส่วนชุดอัตโนมัติในฉากละคร (เช่น สวมหน้ากากราตรีในงานเลี้ยง)
  if (node.outfitOverride && typeof node.outfitOverride === 'object') {
    Object.assign(state.outfitPieces, node.outfitOverride);
    if (state.outfitPieces.eveningMask) state.outfitPieces.glasses = false;
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
    updateHUD(0);
  }

  // อัปเดตส่วนหัวองก์และผู้พูด (รองรับ speakerType: 'villain' แสดงป้ายตัวร้ายสีแดงเข้มชัดเจน)
  if (ui.storyActBadge) ui.storyActBadge.textContent = node.act || '';
  const sp = STORY_SPEAKER_STYLES[node.speaker] || STORY_SPEAKER_STYLES.narrator;
  if (ui.storySpeakerBadge) {
    const hideBadge = node.speaker === 'normal' || node.speaker === 'mask';
    const isVillain = node.speakerType === 'villain' || node.speaker === 'villain';
    ui.storySpeakerBadge.textContent = hideBadge ? '' : sp.label;
    ui.storySpeakerBadge.style.display = hideBadge ? 'none' : '';
    ui.storySpeakerBadge.className = `story-speaker-badge ${sp.cls}${isVillain && !sp.cls.includes('is-villain') ? ' is-villain' : ''}`;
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

  // คืนสถานะหน้ากากราตรี/แว่นตาให้ไม่ค้างหลังออกจากฉากละคร
  if (state.story._savedOutfit) {
    state.outfitPieces.eveningMask = !!state.story._savedOutfit.eveningMask;
    if (state.form === 'normal') {
      state.outfitPieces.glasses = !!state.story._savedOutfit.glasses;
    }
    if (charStates[state.activeChar]?.outfitPieces) {
      charStates[state.activeChar].outfitPieces = { ...state.outfitPieces };
    }
    state.story._savedOutfit = null;
  }

  if (!state.isTransforming) {
    state.activePose = null;
    state.currentAnim = 'idle';
    state.expression = state.form === 'mask' ? 'smirk' : 'neutral';
    applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent);
  }

  if (ui.storyOverlay) {
    ui.storyOverlay.classList.remove('active');
    ui.storyOverlay.setAttribute('aria-hidden', 'true');
  }
  if (ui.bottomHud) ui.bottomHud.classList.remove('is-hidden-for-story');
  updateHUD(0);
}