# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Character Persona, Dialogue & Story (`responses.json`, `src/story.js`, `src/config.js`)**:
  - **ตัวละคร**: **เกด** (ตัวละคร 3D) × **เอก** (ผู้เล่น) — **ลบประวัติครอบครัว/คู่สมรส/ญาติ/รถตู้ 100%**.
  - **ร่างปกติ — `หมอเกด (เด็กเนิร์ด)`**: แพทย์หญิงเด็กเนิร์ดแว่นหนา จริงจังกับวอร์ด/ห้องตรวจ/เคสคนไข้/ตำราแพทย์/กาแฟดำ พูดจาสุภาพ ขี้อาย เกร็งง่ายเมื่อเอกเข้าใกล้หรือแซว ชอบเผลอพูดศัพท์แพทย์หรือชวนเช็กชีพจรกลบเขิน.
  - **ร่างหน้ากาก — `เกด (ดาวยั่วขั้นสุด)`**: พลิกขั้ว 180° เป็นสาวแซ่บเย้ายวนมั่นใจในเรือนร่าง รุกเอกตรงๆ ชอบล้อหมอเนิร์ดของตัวเอง ไล่ระดับตาม Mood 1–100 (ต่ำ: หยิ่งเชิดท้าทาย -> กลาง: ขี้อ่อยปั่นประสาท -> สูง: ยั่วยวนอ้อนรุกเต็มกำลัง).
  - **ฉากละคร (`src/story.js`)**: 2 ตอนใหม่ในคลินิก/ห้องพักแพทย์ยามดึก (`ep1_late_night_clinic` 3 ตอนจบ และ `ep2_after_hours_exam` 4 ตอนจบ + ปุ่มถอดหน้ากากอิสระ `canUnmaskNow`), คง Story Engine เดิมครบ 100%.
- **Compact Non-Obstructing UI & Silent Mood Bar (`index.html`, `style.css`, `app.js`)**:
  - Floating Speech ไม่มีกรอบ/ไม่มี `+N`/`-N`, วางเหนือศีรษะ (`headTopY - bh - 14`) ใต้ `#top-right-tools` >= 10px เสมอ; `#left-mood-hud` กว้างพอดีไม่ตัดขอบและซ่อน `#mood-delta`; `#outfit-drawer` เป็น Bottom Compact Dock (2 คอลัมน์ `ใส่หมด`/`ถอดหมด` + กริดชิ้นส่วน 3 คอลัมน์), รองรับ `viewport-fit=cover` และ `safe-area`.
- **3D Thick-Lens Nerd Glasses (`src/config.js`, `src/head-hair.js`, `app.js`, `src/animation.js`)**:
  - `hasGlasses = true`, `glassesHex = 0x1a171c`, ค่าเริ่มต้น `glasses: true`; กรอบ Squircle หนา `3.5 มม.` + เลนส์เว้าสายตาสั้นหนา 3 วงแหวนหักเหแสง (กลางใสเห็นดวงตาชัด) แสดงเฉพาะร่างปกติและซ่อน 100% ในร่างหน้ากาก.
- **ระบบเดิมที่คงไว้ 100%**:
  - Camera Inspection Presets (7 องศา × 12 จุดซูม) + Clean Capture Mode (`👁️`), รอยต่อคอ/ข้อมือไร้เส้นดำ, สรีระ 2 ร่าง, Full Catsuit, แผ่นแปะจุก (`pasties`), กกน.ใส (`panties`), Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ในร่างหน้ากาก, หน้ากากไม้เชื่อมต่อเปลือก 0.000 มม. + ท่าถือขอบข้าง + ถอดหน้ากากผมจางจากหลังไปหน้า, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `responses.json`, `src/story.js`, `src/config.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
