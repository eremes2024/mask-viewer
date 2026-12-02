# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Top-Right 2-Tab Camera & Pose Drawer (`index.html`, `style.css`, `app.js`)**:
  - รวมเมนูโพสท่าไว้ใน `#camera-drawer` ด้านบนขวา (`width: min(248px, calc(100vw - 24px))`, ลบ `#actions-drawer` และ `#btn-toggle-actions` ออก) แบ่ง 2 แท็บ: `📷 มุมมอง` (7 องศา × 12 จุดซูม + รีเซ็ต) และ `💃 โพสท่า` (4 ท่า: ยกแขน/นั่งยอง/แอ่นโค้ง/เดิน + ปุ่ม `🧍 พักท่า`), พร้อม clamp `#scene-drawer` (`max-width: calc(100vw - 24px)`) ไม่ให้ล้นขอบจอทุกขนาด.
- **Right Rail Emoji-Only Mask Toggle (`index.html`, `style.css`, `app.js`)**:
  - แถบควบคุมขวาเหลือ 3 ปุ่มกระชับ (`#btn-mask` อิโมชันล้วน `🎭`/`✨` พร้อม `aria-label`/`title` + `#btn-outfit` + `#btn-scene`).
- **3D-Anchored Outfit Callout Pins + Swatch-Only Juicy Lipstick (`index.html`, `style.css`, `app.js`, `src/config.js`, `src/head-hair.js`, `src/animation.js`)**:
  - `#outfit-callout-overlay` เต็มจอโปร่งใส 7 จุด: ซ้าย `face`/`lips` (`💋`)/`hand`/`legs`, ขวา `upper`/`lower`/`feet` (Vertical De-overlap `>= 42px`, มินิการ์ด `#outfit-slot-popover` clamp ในกรอบจอ, `#outfit-quick-bar` และซ่อนใน Clean Capture Mode `👁️`).
  - ลิปสติกย้ายเข้าจุด `lips` (`💋`) แสดงเฉพาะวงกลมสีเงา 6 เฉด (`none`, `red`, `pink`, `coral`, `black`, `green` ไม่มีตัวหนังสือ; `none` มีขีดทับ), แยกค่าเริ่มต้นตามร่าง (`lipstickNormal: 'none'`, `lipstickMask: 'red'`) พร้อม Shader `uLipGloss` + `vLipGlossFactor` (`face-peel-ultramatte-sculpt-v17`) ไล่สี-ความฉ่ำวาว (`roughness`/`clearcoat`/dual-lobe specular) เนียนตามการแปลงร่าง.
- **Character Lore, Dialogue & Villain Story (`responses.json`, `src/story.js`, `src/config.js`, `style.css`)**:
  - **สามี–ภรรยา**: **เกด** × **เอก** (ร่างปกติ = `หมอเกด (ภรรยาหมอเนิร์ด)` แว่นหนาขี้อายสวมแหวนแต่งงาน; ร่างหน้ากาก = `เกด (ดาวยั่วขั้นสุด)` รุกปั่นหัวสามี) + ตัวร้าย **ดร.ศิระ** (`.story-speaker-badge.is-villain`) + ฉากละคร 2 ตอน (`ep1_dr_sira_threat`, `ep2_masquerade_trap`).
- **Frameless Emoji-Only Mood Bar (`index.html`, `style.css`, `app.js`, `src/animation.js`)**:
  - `#left-mood-hud` ไร้พื้นหลัง/ขอบ/เงา/blur เหลือเฉพาะหลอดแนวตั้ง + อิโมชันร่างด้านบน (`👓`/`🎭`, ขั้นตอนแปลงร่าง `🪵`/`🌀`/`✨`/`✋`/`🤏`/`💫`) + อิโมชันอารมณ์ด้านล่าง ไม่มีตัวเลข.
- **3D Accessories & Cross-Form Glasses Rule (`src/config.js`, `src/limbs-shoes.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - แหวนแต่งงานเพชรนิ้วนางซ้าย (`weddingRing: true`), หน้ากากราตรี 3 มิติ (`eveningMask: false`), และกฎแว่นตาข้าม 2 ร่าง (`normalGlassesBeforeMask`, สลับปิดกับ `eveningMask`).
- **ระบบเดิมที่คงไว้ 100%**:
  - Floating Speech เหนือศีรษะไม่มี `+N`/`-N`, รอยต่อคอ/ข้อมือไร้เส้นดำ, สรีระ 2 ร่าง, Full Catsuit, แปะจุก (`pasties`), กกน.ใส (`panties`), Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ในร่างหน้ากาก, หน้ากากไม้เชื่อมต่อเปลือก 0.000 มม. + ท่าถือขอบข้าง + ถอดหน้ากากผมจางจากหลังไปหน้า, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Eye Tracking, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `index.html`, `style.css`, `app.js`, `src/config.js`, `src/head-hair.js`, `src/animation.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
