# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Frameless Emoji-Only Mood Bar (`index.html`, `style.css`, `app.js`, `src/animation.js`)**:
  - `#left-mood-hud` ไร้พื้นหลัง/ขอบ/เงา/blur (`background: transparent; border: none; box-shadow: none; backdrop-filter: none; padding: 0;`) เหลือเฉพาะแท่งหลอดแนวตั้ง (`9px`, มือถือ `8px`) + อิโมชันร่างด้านบน (`#form-badge`: `👓`/`🎭`, ขั้นตอนแปลงร่าง `🪵`/`🌀`/`✨`/`✋`/`🤏`/`💫` พร้อม pulse) + อิโมชันอารมณ์ด้านล่าง (`#mood-emoji`: ร่างปกติ `😣`/`😟`/`🙂`/`😊`/`🥰`, ร่างหน้ากาก `😒`/`🙄`/`😏`/`😈`/`🥵`), ไม่มีตัวเลขและคำว่า `อารมณ์`.
- **Interactive 3D-Anchored Outfit Callout Pins (`index.html`, `style.css`, `app.js`)**:
  - ยกเลิก `#outfit-drawer` เดิม เปลี่ยนเป็น `#outfit-callout-overlay` เต็มจอโปร่งใส (`#outfit-lines-layer` SVG เส้นหักศอก + จุดหัวหมุด `r="4.5"` เรืองแสง + `#outfit-pins-layer` 6 จุด: ซ้าย `face`/`hand`/`legs`, ขวา `upper`/`lower`/`feet` อัปเดต Real-time ใน `animate()`).
  - วางปุ่มนอกกรอบตัวละคร (`charMinX`/`charMaxX`) พร้อม Vertical De-overlap (`>= 44px`), มินิการ์ด `#outfit-slot-popover` บังคับ clamp ในกรอบจอ `[10..vw-w-10]`, `[54..vh-h-64]`, แถบปุ่มจิ๋ว `#outfit-quick-bar` (`✨ ใส่หมด` | `🔓 ถอดหมด` | `✕`), และซ่อนใน Clean Capture Mode (`👁️`).
- **3D Accessories & Cross-Form Glasses Rule (`src/config.js`, `src/limbs-shoes.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - แหวนแต่งงานเพชรนิ้วนางซ้าย (`weddingRing: true`, `buildWeddingRingMesh()` ผูก `leftHandDetail.fingerRig.ring[0]` ที่ `y = -0.0115`), หน้ากากราตรี 3 มิติ (`eveningMask: false`, `buildEveningMasqueradeMask()` พื้นกำมะหยี่ดำ-ขอบทอง-ริบบิ้นดำ ปลอดภัยหน้าผิว `2.1–4.3 มม.`), และกฎแว่นตาข้าม 2 ร่าง (`normalGlassesBeforeMask`, ซ่อนชั่วคราวเมื่อเข้าร่างหน้ากาก, สวมกลับในร่างหน้ากากได้, คืนค่าเมื่อถอดหน้ากาก, สลับปิดกับ `eveningMask`).
- **Character Persona, Dialogue & Story (`responses.json`, `src/story.js`, `src/config.js`)**:
  - **เกด** × **เอก** (ไร้ประวัติครอบครัวเดิม 100%): ร่างปกติ = `หมอเกด (เด็กเนิร์ด)`, ร่างหน้ากาก = `เกด (ดาวยั่วขั้นสุด)`; ฉากละคร 2 ตอนในคลินิกยามดึก (`ep1_late_night_clinic`, `ep2_after_hours_exam`).
- **ระบบเดิมที่คงไว้ 100%**:
  - Floating Speech เหนือศีรษะไม่มี `+N`/`-N`, Camera Inspection Presets (7 องศา × 12 จุดซูม) + Clean Capture Mode (`👁️`), รอยต่อคอ/ข้อมือไร้เส้นดำ, สรีระ 2 ร่าง, Full Catsuit, แปะจุก (`pasties`), กกน.ใส (`panties`), Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ในร่างหน้ากาก, หน้ากากไม้เชื่อมต่อเปลือก 0.000 มม. + ท่าถือขอบข้าง + ถอดหน้ากากผมจางจากหลังไปหน้า, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `index.html`, `style.css`, `app.js`, `src/animation.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
