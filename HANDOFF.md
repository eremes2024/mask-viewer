# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Compact Non-Obstructing UI & Silent Mood Bar (`index.html`, `style.css`, `app.js`)**:
  - **Floating Speech (`showFloatingSpeech`)**: ไม่มีกรอบ, ไม่มี `.speech-bubble-delta` (`+N`/`-N`), บังคับวางเหนือศีรษะ (`headTopY - bh - 14`) และต่ำกว่า `#top-right-tools` อย่างน้อย 10px เสมอ (หากซูมใกล้มากตรึงไว้โซนบนสุดใต้แถบเครื่องมือ ไม่ทับหน้าผาก/ผม), `text-shadow` นุ่มลึก.
  - **Left Mood HUD (`#left-mood-hud`)**: แคปซูลกว้างพอดี (`min-width: 58px`, มือถือ `54px`), แสดง `ปกติ` / `หน้ากาก` / `อารมณ์` ครบทุกตัวอักษรไม่ตัดขอบไม่เกิด `...`, ซ่อน `#mood-delta` 100% ให้แถบหลอดอารมณ์ขยับขึ้นลงแบบเนียนๆ เอง.
  - **Bottom Compact Dock & Harmonized Drawers**: `#outfit-drawer` เป็น Bottom Compact Dock ทรงเตี้ยโปร่งแสง (`backdrop-filter: blur(12px)`), ปุ่ม `ใส่หมด`/`ถอดหมด` 2 คอลัมน์แถวบน, ชิ้นส่วนชุดกริด 3 คอลัมน์กะทัดรัด; บนจอแคบ (`<= 600px`) ย้าย `#outfit-drawer`, `#actions-drawer`, `#scene-drawer` ลง Bottom Dock ทั้งหมด + รองรับ `viewport-fit=cover` และ `env(safe-area-inset-*)`.
- **3D Thick-Lens Nerd Glasses (`src/config.js`, `src/head-hair.js`, `app.js`, `src/animation.js`)**:
  - `CHARACTERS.nerd.hasGlasses = true`, `glassesHex = 0x1a171c`, `createDefaultOutfitPieces().glasses = true`.
  - `createThickNerdFrameGeometry` (ทรง Squircle ขอบหนา `tube = 3.5 มม.`) + `createThickMyopiaLensGroup` (เลนส์เว้าสายตาสั้นหนา 8.4 มม. + ขอบสันแก้ว + วงแหวนหักเหแสง 3 ชั้น, กลางเลนส์ใสเห็นดวงตาชัด), สะพานจมูกและแป้นรองแนบ `HEAD_LANDMARKS.noseBridgeZ`, ขาแว่นโค้งรับขมับเกี่ยวโคนใบหู 3 มิติพอดี.
  - แสดง **เฉพาะร่างปกติเท่านั้น** (`!isMaskFormNow && faceM < 0.85`), ซ่อน 100% ในร่างหน้ากาก และไม่แสดงปุ่ม `แว่น` ในเมนูชุดร่างหน้ากาก.
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) + `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body, Seamless Neck/Wrist & Outfit Overlays (`src/config.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/head-geo.js`, `src/animation.js`, `app.js`)**:
  - รอยต่อลำคอและข้อมือไร้เส้นดำ 100%, สัดส่วน 2 ร่าง (ปกติ 155 ซม. / หน้ากาก ~173.6 ซม.), Full Catsuit สีดำชาร์โคลซาติน, แผ่นแปะจุก 3 มิติ (`pasties`, ซ่อนหัวนม 3D สนิท), กางเกงในลูกไม้ตาข่ายโปร่งใส (`panties`, `renderOrder = 4`).
- **Turnaround Head, Lips, Eyes, Brows, Green Ears, Hair & Unified Wooden Mask (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - Per-Pixel Lip SDF ไร้สีรั่วแก้ม, ปิดโพรงปากตอนพัก, ขอบหน้ากากสีเขียวจบคมใต้คาง + ใบหูสีเขียวชัด + ซ่อนคิ้ว 100% ในร่างหน้ากาก.
  - `buildAntiqueWoodenMask()` และ `buildCranialMaskShell()` เชื่อมต่อกัน 0.000 มม., ท่าถือหน้ากากจับขอบด้านข้างหันด้านในเว้าเข้าหาตัว, และถอดหน้ากากผมจางโปร่งแสงจากหลังไปหน้า.
- **ระบบเดิมที่คงไว้ 100%**:
  - ลายเสือดาว `vSuitPos`, ขนลับ/ขนร่างกายร่างปกติ, ลิปสติก Real-time, เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `index.html`, `style.css`, `app.js`, `src/config.js`, `src/head-hair.js`, `src/animation.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
