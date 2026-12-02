# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Character Lore, Dialogue & Villain Story (`responses.json`, `src/story.js`, `src/config.js`, `style.css`)**:
  - **สามี–ภรรยา**: **เกด** × **เอก** (สามี/ผู้เล่น) — ร่างปกติ = `หมอเกด (ภรรยาหมอเนิร์ด)` แพทย์หญิงแว่นหนาขี้อายที่รักสามีและสวมแหวนแต่งงานเพชรติดนิ้วนางซ้ายเสมอ; ร่างหน้ากาก = `เกด (ดาวยั่วขั้นสุด)` ภรรยาสายแซ่บขี้อ่อยรุกปั่นหัวสามีและหวงสามีเก่ง (ไล่ระดับ Mood 1–100 + พูดถึงแหวนแต่งงาน/หน้ากากราตรี/แว่นในร่างหน้ากาก).
  - **ตัวร้ายคนใหม่**: **ดร.ศิระ** (ผู้บริหารคลินิกเอกชน/นักสะสมของโบราณสายมืด) พร้อมป้ายผู้พูด `.story-speaker-badge.is-villain` โทนแดงเข้ม-ดำดุดัน.
  - **ฉากละคร (`src/story.js`)**: 2 ตอนเข้มข้น (`ep1_dr_sira_threat` บุกห้องพักแพทย์แย่งหน้ากาก 3 ตอนจบ, `ep2_masquerade_trap` กับดักงานเลี้ยงหน้ากากราตรีพร้อม `outfitOverride: { eveningMask: true }` และปุ่มถอดหน้ากากอิสระ 4 ตอนจบ) + คืนสถานะชุดสะอาดใน `exitStoryScene()`.
- **Frameless Emoji-Only Mood Bar (`index.html`, `style.css`, `app.js`, `src/animation.js`)**:
  - `#left-mood-hud` ไร้พื้นหลัง/ขอบ/เงา/blur เหลือเฉพาะแท่งหลอดแนวตั้ง + อิโมชันร่างด้านบน (`👓`/`🎭`, ขั้นตอนแปลงร่าง `🪵`/`🌀`/`✨`/`✋`/`🤏`/`💫` พร้อม pulse) + อิโมชันอารมณ์ด้านล่าง (`😣`/`😟`/`🙂`/`😊`/`🥰` และ `😒`/`🙄`/`😏`/`😈`/`🥵`), ไม่มีตัวเลขและคำว่า `อารมณ์`.
- **Interactive 3D-Anchored Outfit Callout Pins (`index.html`, `style.css`, `app.js`)**:
  - `#outfit-callout-overlay` เต็มจอโปร่งใส (`#outfit-lines-layer` SVG เส้นหักศอก + จุดหัวหมุด `r="4.5"` เรืองแสง + `#outfit-pins-layer` 6 จุด: ซ้าย `face`/`hand`/`legs`, ขวา `upper`/`lower`/`feet` อัปเดต Real-time ใน `animate()`), วางนอกกรอบตัวละคร + Vertical De-overlap (`>= 44px`), มินิการ์ด `#outfit-slot-popover` clamp ในกรอบจอ, แถบ `#outfit-quick-bar` (`✨ ใส่หมด` | `🔓 ถอดหมด` | `✕`), และซ่อนใน Clean Capture Mode (`👁️`).
- **3D Accessories & Cross-Form Glasses Rule (`src/config.js`, `src/limbs-shoes.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - แหวนแต่งงานเพชรนิ้วนางซ้าย (`weddingRing: true`, `buildWeddingRingMesh()` ผูก `leftHandDetail.fingerRig.ring[0]` ที่ `y = -0.0115`), หน้ากากราตรี 3 มิติ (`eveningMask: false`, `buildEveningMasqueradeMask()` พื้นกำมะหยี่ดำ-ขอบทอง-ริบบิ้นดำ ปลอดภัยหน้าผิว `2.1–4.3 มม.`), และกฎแว่นตาข้าม 2 ร่าง (`normalGlassesBeforeMask`, ซ่อนชั่วคราวเมื่อเข้าร่างหน้ากาก, สวมกลับในร่างหน้ากากได้, คืนค่าเมื่อถอดหน้ากาก, สลับปิดกับ `eveningMask`).
- **ระบบเดิมที่คงไว้ 100%**:
  - Floating Speech เหนือศีรษะไม่มี `+N`/`-N`, Camera Inspection Presets (7 องศา × 12 จุดซูม) + Clean Capture Mode (`👁️`), รอยต่อคอ/ข้อมือไร้เส้นดำ, สรีระ 2 ร่าง, Full Catsuit, แปะจุก (`pasties`), กกน.ใส (`panties`), Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ในร่างหน้ากาก, หน้ากากไม้เชื่อมต่อเปลือก 0.000 มม. + ท่าถือขอบข้าง + ถอดหน้ากากผมจางจากหลังไปหน้า, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `responses.json`, `src/story.js`, `src/config.js`, `style.css`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
