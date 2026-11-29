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
  villain: { label: '🕶️ คนร้าย', cls: 'speaker-villain' },
  husband: { label: '💔 สามี', cls: 'speaker-husband' },
  friend: { label: '🧑 เพื่อนสนิทชาย', cls: 'speaker-friend' },
  normal: { label: '👓 เธอ (ร่างปกติ)', cls: 'speaker-normal' },
  mask: { label: '🎭 เธอ (ร่างหน้ากาก)', cls: 'speaker-mask' }
};

export const STORY_SCENES = [
  {
    id: 'ep1_hostage_mask',
    title: 'ตอน 1: ตัวประกัน',
    shortDesc: 'สลับตัวประกันแลกหน้ากาก',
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
    title: 'ตอน 2: ความลับ',
    shortDesc: 'ความลับหลังเลิกงาน',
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
        text: 'ทันทีที่หน้ากากไม้แนบใบหน้า พลังสีเขียวลึกลับก็ห่อหุ้มร่างของเธอ... หญิงสาวผู้ปากหนักแปรเปลี่ยนเป็นหญิงสาวร่างหน้ากากสุดเย้ายวนและเปี่ยมเสน่ห์!',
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
    titleEl.textContent = `🎭 ${sc.title}`;

    const descEl = document.createElement('span');
    descEl.className = 'scene-ep-desc';
    descEl.textContent = sc.shortDesc || sc.description;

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