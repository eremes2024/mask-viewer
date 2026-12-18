# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ท่า Idle ปกติของทั้ง 2 ร่าง, เสื้อเชิ้ตขาว `student_01.glb`, ดวงตาหลังแว่น, อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Hand/Mask Timing & Magnetic Suction Snap (`src/transform-controller.js`)**:
  - ปรับความยาวแอนิเมชันสวม/ถอดหน้ากากเป็น `4.8s` (ตั้งค่าได้ต่อโมเดลผ่าน `rigTuning.transformDurationSec` ใน `characters.json`) พร้อมจังหวะดูดติดใบหน้า (`maskMode: 'suction'`, `p = 0.27..0.36`) ปลายเฟส 1 และส่งออก `expressionPreset` / `expressionWeight` ทุกเฟส.
- **HS2 58-Blendshape Facial Expressions (`src/expression-controller.js`, `src/glb-loader.js`, `app.js`)**:
  - ซิงก์ Morph Target ข้าม `o_head_0.002`, `o_eyelashes`, `o_eyelacrimal_02` ครบ 3 ระบบ: กะพริบตาอัตโนมัติ (`e01_close` ทุก 2.6–5.2 วิ), สีหน้าตามจังหวะแปลงร่าง (`tx_surprised`, `tx_suction`, `tx_mask_awaken`, `tx_takeoff_pull`, `tx_relief`), และสีหน้าตาม Mood 1–100 + ปฏิกิริยาตอนแตะ (`triggerReaction`).
- **Livelier Idle, Touch Reactions & 3 Safe Standing Poses (`src/rig-adapter.js`, `index.html`, `app.js`)**:
  - เพิ่มการถ่ายน้ำหนักสะโพกเบาๆ ในท่า Idle (`±1.25° * idleHipShift` พร้อมชดเชย `spine01` โดยไม่ขยับ `hips.position` ให้เท้าติดพื้น `y = 0` เสมอ).
  - เพิ่มท่าโพสยืนปลอดภัย 3 ท่าในเมนูท่าทาง (`pose_hip` ยืนเท้าเอว, `pose_wave` ยกมือทักทาย, `pose_sway` ยืนเอียงสะโพก) พร้อม Smooth Blend บนทั้ง Rig (`student_01_mask.glb`) และ Static Mesh (`student_01.glb`) + ปฏิกิริยาขยับตัวตอนแตะ (`touch_head` / `touch_body`).
  - กฎเหล็กกระดูกยังคงเดิม 100%: ล็อกนิ้วมือทั้งหมดและ `*_s_*`/`*_dam_*` ที่ `restQuaternion`, `cf_J_Shoulder_L/R` ยกได้ `<= 4°` เฉพาะช่วงยกแขนสูง.
- **Config-Driven HS2 Proportion Knobs (`characters.json`, `src/characters-config.js`)**:
  - เพิ่ม `rigTuning` (`transformDurationSec`, `bustAbductionDeg`, `idleHipShift`) รองรับการเปลี่ยนโมเดล HS2→Blender สัดส่วนใหม่ในอนาคตโดยไม่ต้องแก้โค้ดหลัก.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: จังหวะสวม/ถอดหน้ากาก 4.8 วิ + suction snap, สีหน้า HS2 (กะพริบตา/แปลงร่าง/Mood/แตะ), Idle ถ่ายน้ำหนักสะโพก และท่าโพสยืนปลอดภัย 3 ท่าบนทั้ง 2 ร่าง.
