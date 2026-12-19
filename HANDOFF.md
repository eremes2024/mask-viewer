# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ท่า Idle ปกติของทั้ง 2 ร่าง, เสื้อเชิ้ตขาว `student_01.glb`, ดวงตาหลังแว่น, อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), PBR/SSS, แสง Three-Point Studio, กล้อง 360°, Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`) และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Unified Glassmorphism UI/UX & HUD (`index.html`, `style.css`, `app.js`)**:
  - **แถบอารมณ์แนวนอนด้านบน (`#top-mood-hud`)**: กรอบกึ่งโปร่งแสงธีมเดียวกับกรอบข้อความด้านล่าง (ขอบเขียวอ่อนตอนเป็นร่างหน้ากาก), เลื่อนปรับอารมณ์ 1–100 ได้แบบเดิม (ไม่มีอิโมจิ), ปุ่มไอคอนวงกลมด้านขวา (`#btn-mask`) กดสวม/ถอดหน้ากาก — ร่างปกติเป็น SVG ผมเนิร์ดเปียคู่แสกกลางใส่แว่น, ร่างหน้ากากเป็น SVG หัวคนสีเขียว ผมบ๊อบเท ริมฝีปากแดง (ไม่มีคิ้ว).
  - **กรอบคำพูดพื้นกึ่งโปร่งแสงด้านล่าง (`#speech-box-wrap`)**: แสดงประโยคล่าสุดค้างไว้ตลอดเวลา (ไม่มีป้ายชื่อ/ร่าง) พร้อมปุ่มซ่อน (`▾`) และปุ่มเปิดกลับ (`💬 คำพูด`).
  - **โหมดเสื้อผ้าแบบชี้ไปที่ตัวละคร (`#clothing-callout-layer`)**: กดปุ่ม `👗` เพื่อแสดงป้ายชื่อพร้อมเส้นชี้ SVG จากตำแหน่ง 3D จริงของชิ้นส่วนเสื้อผ้าบนตัวละคร (เรียงสลับซ้าย-ขวาอัตโนมัติไม่ทับกันและขยับตามกล้องเรียลไทม์) กดที่ป้ายเพื่อถอด/ใส่ทันที พร้อมแถบลัด `✨ ใส่หมด / 🔓 ถอดหมด / ✕ ปิด`.
  - **แถบปุ่ม 2 ข้างสมดุล 3 ต่อ 3**: ด้านซ้าย (`#left-capture-hud`) = `📷 แคปภาพ` (บันทึกภาพนิ่งมุมปัจจุบันแบบคลีนไม่มี UI พร้อมพื้นหลังสตูดิโอ .png) + `📸 6 มุม` (ถ่ายภาพ 6 มุมอัตโนมัติตามจุดโฟกัสปัจจุบันรวมเป็นตาราง 3×2 .png) + `🎥 360°` (อัดวิดีโอหมุนรอบตัว); ด้านขวา (`#right-action-hud`) = `👗 เสื้อผ้า` + `💃 ท่าทาง` + `🔬 ตรวจ/มุม`.
  - **แผงตรวจ/มุมกล้องรวมเป็นชุดเดียว (`#inspect-drawer`)**: จุดโฟกัส 5 จุด + มุมกล้อง 7 มุมไม่ซ้ำ + รีเซ็ตมุม + หมุนช้า 360° (12/18 วิ) + ตรวจวัสดุ & โครงกระดูก 2×2 (`💇 ซ่อนผม`, `👁️ ซ่อนตา`, `🗿 ผิวปูน`, `🦴 กระดูก`).
- **Unified X-Ray Skeleton & Interactive Safe Joint Dragging (`src/bone-manipulator.js`, `src/rig-adapter.js`, `index.html`, `style.css`, `app.js`)**:
  - รองรับโหมดโครงกระดูก X-Ray และดึงขยับร่างกายได้ **ทั้ง 2 ร่าง** (ร่างหน้ากากใช้ Rig จริง + ร่างปกติใช้โครงกระดูกจำลองซิงก์กับระบบ FK แขน/ลำตัว).
  - จุดข้อต่อสำหรับดึง 10 จุด (`ศีรษะ`, `ลำตัว/สะโพก`, `แขนซ้าย`, `มือซ้าย`, `แขนขวา`, `มือขวา`, `ขาซ้าย`, `เท้าซ้าย`, `ขาขวา`, `เท้าขวา`) ล็อกขอบเขตองศาตามสรีระ (`USER_POSE_LIMITS`) เพื่อไม่ให้บิดผิดรูปและรักษาเท้าติดพื้นเสมอ.
  - ปล่อยมือแล้วค้างท่าที่จัดไว้เลย (แคปภาพ/อัด 360° ต่อได้) พร้อมแถบด้านล่างมีปุ่ม `🔄 รีเซ็ตท่า` และ `✕ ปิด` (ลากที่ว่างยังคงหมุนกล้อง 360° ได้ปกติ).
- **Hand/Mask Timing & Magnetic Suction Snap (`src/transform-controller.js`)**:
  - ความยาวแอนิเมชันสวม/ถอดหน้ากาก `4.8s` พร้อมจังหวะดูดติดใบหน้า (`maskMode: 'suction'`, `p = 0.27..0.36`) และส่งออก `expressionPreset` / `expressionWeight` ทุกเฟส.
- **HS2 58-Blendshape Facial Expressions (`src/expression-controller.js`, `src/glb-loader.js`, `app.js`)**:
  - ซิงก์ Morph Target ข้าม `o_head_0.002`, `o_eyelashes`, `o_eyelacrimal_02` ครบ 3 ระบบ: กะพริบตาอัตโนมัติ, สีหน้าตามจังหวะแปลงร่าง, และสีหน้าตาม Mood 1–100 + ปฏิกิริยาตอนแตะ.
- **Livelier Idle, Touch Reactions & 3 Safe Standing Poses (`src/rig-adapter.js`, `index.html`, `app.js`)**:
  - ท่า Idle ถ่ายน้ำหนักสะโพกเบาๆ และท่าโพสยืนปลอดภัย 3 ท่า (`pose_hip`, `pose_wave`, `pose_sway`) โดยล็อกนิ้วมือทั้งหมดและ `*_s_*`/`*_dam_*` ที่ `restQuaternion`.
- **Config-Driven HS2 Proportion Knobs (`characters.json`, `src/characters-config.js`)**:
  - `rigTuning` (`transformDurationSec`, `bustAbductionDeg`, `idleHipShift`).

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: โหมดโครงกระดูก X-Ray + การดึงขยับข้อต่อทั้ง 2 ร่าง (มือ/แขน/ศีรษะ/ลำตัว/ขา/เท้า), การล็อกองศาไม่ให้บิดผิดรูป, การค้างท่าหลังปล่อยมือ, และปุ่มรีเซ็ตท่า.
