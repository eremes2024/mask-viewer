# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกเมื่อผู้ใช้ลากหมุนเอง.
  - ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) คำนวณ target จาก World Position จริงของ Skeleton พร้อมปุ่มมุมบนขวา `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body, Seamless Neck/Wrist & Outfit Overlays (`src/config.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/head-geo.js`, `src/animation.js`, `app.js`)**:
  - **รอยต่อลำคอและข้อมือไร้เส้นดำ 100%**: `bodySkinnedMesh` หดท่อคอใน `0.8 มม.` เหนือ `neckBindSeamY = 1.334` ขึ้นไป `5 มม.` (discard `> 1.339`), ล็อก Normal ตรง `headMesh` (`minNrmDot = 0.99903`), เฟด `microGrain` รอยต่อคอ; ปลายแขน `ARM_S_MAX = armTotalLen + 0.020` + `aWristH` ตรง `wrPos` (`0.000 มม.`), `measureWristProfile` ตรง `0.00–0.01 มม.`, ล็อก `handL/handR = 1.0`, และโคนข้อมือฝ่ามือหด `0.75 มม.` เหนือ `y = -0.002`.
  - **แนวบ่า-หัวไหล่ หน้าอก สะโพก-ขา และ Full Catsuit**: `dTrap`/`dDeltoid`/`dArm` (`rTop = 0.68`) ลาดโค้งผู้หญิง, หน้าอกทรงลูกแพร์/หยดน้ำ, สะโพก-ก้นพร้อม Subgluteal Fold + `dSolidCore`, และ Full Catsuit สีดำชาร์โคลซาติน `vec3(0.024, 0.026, 0.032)`.
  - **ชิ้นส่วนชุดใหม่ — แผ่นแปะจุก 3 มิติ (`pasties`) & กางเกงในโปร่งใส (`panties`)**:
    - เพิ่ม `pasties: false`, `panties: false` ใน `createDefaultOutfitPieces()` และปุ่ม `แปะจุก` / `กกน.ใส` ในเมนูชุดทั้ง 2 ร่าง พร้อมระบบสลับอัตโนมัติ (เปิด `pasties`/`panties` -> ปิด `suit`/`catsuit` และใส่คู่กับถุงน่อง/รองเท้า/แว่นได้อิสระ; เปิด `suit`/`catsuit` -> ซ่อน `pasties`/`panties` 100%).
    - `pastiesGeo` (Skinned+Morphing ดูดแนบผิวหน้าอกทั้ง 2 ร่าง, `r = 21.5 / 25.5 มม.`, ขอบดอกไม้ 8 กลีบ, หนา `1.4 -> 0.15 มม.`) + `createPastiesMaterial` (ซิลิโคน-ซาตินดำด้าน `renderOrder = 2`), บังคับซ่อน `nippleSkinnedMesh` 100% เมื่อติดแปะจุก.
    - `pantiesOverlayGeo` (Skinned Layered Overlay สกัดโซนเชิงกราน-สะโพก-ก้นจาก `bodyGeo`, offset `+1.4..2.0 มม.`, ใช้ Hybrid DQS เดียวกับ `bodyMat` 100%) + `createSheerPantiesMaterial` (กางเกงในลูกไม้ตาข่ายสีดำสโมกกี้โปร่งใส `alpha = 0.28..0.36`, ขอบเอว/ขา `0.80..0.82`, เป้า `0.50`, `renderOrder = 4` เหนือขนลับและถุงน่อง).
- **Turnaround Head, Lips, Eyes, Brows, Green Ears & Hair (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - Per-Pixel Lip SDF จำกัดขอบข้าง `dSide`/`xLipBound` (`cheekLeaks = 0`), ปิดโพรงปากตอนพัก (`uMouthOpenCut > 0.14`), ปากเรียวอิ่มอยู่หลังปลายจมูก; ขอบหน้ากากสีเขียวจบคมใต้ปลายคาง (`frontNeckSpillVerts = 0`), ใบหูสีเขียวชัดทุกมุม, ซ่อนคิ้ว 100% ในร่างหน้ากาก.
  - ตาอัลมอนด์เปิดสดใส (`eyeOpenH = 14.67 มม.`), คิ้วร่างปกติคมชัด `#2c1e18`, หน้ารูปไข่ละมุน; ผมร่างปกติมีวอลุ่ม (`sidePuff = 0.0046`) + ปอยกรอบหน้า + ไรผมหลังหูโค้งนุ่ม; ผมร่างหน้ากากหน้าม้าปัดข้างเรียบเนียน ทัดเปิดหูสีเขียว มวยผมต่ำ.
- **Unified Wooden Mask Prop, Natural Side-Edge Hold & Smooth Take-Off Hair Fade (`src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - `buildAntiqueWoodenMask()` และ `buildCranialMaskShell()` ใช้สมการผิวร่วมกัน (`evalCranialShellSurface`, `evalMaskFrontRimPhi`, `evalShellNeckFactor`), UV และช่องตา/ปากตรงกัน **0.000 มม.**, มีผนังด้านในเว้าลึก 6 มม. + ขอบข้างแกะสลักสีเข้ม, `faceMaskSocket` อยู่ที่ `(0, 0, 0)`, `cranialShell` ใช้ `radialScale = lerp(1.000, 1.004, rubberInfuse)` ทำให้ส่งต่อที่ `t = 1.9` ต่อเนื่องเป็นชิ้นเดียวไร้การกระตุก/หายวับ.
  - ท่าถือหน้ากากในมือขวา (`handMaskSocket` = `(-0.039, -0.094, 0.077)`, rot `(-0.08, 1.48, -0.12)` + `rGrip >= 0.50`, `rThumbFlex >= 0.55`): จับขอบด้านข้างหันด้านในเว้าเข้าหาลำตัว (`dotInward = 0.973`), เว้นระยะห่างต้นขา `~2.3 ซม.` (ไร้การทิ่มขา) และยกหมุนเข้าหาใบหน้าอย่างนุ่มนวลผ่าน `chestHoldSocket`.
  - ลำดับถอดหน้ากากยาง: ช่วงเอื้อมจับหลังหัว (`tt < 1.25`) คงผมร่างหน้ากากทึบเต็มทรง (`uMaxPhi = 1.25`, `transparent = false`), ช่วงดึงลอกยาง (`tt: 1.25..3.75`) จางโปร่งแสงจากด้านหลังไปด้านหน้าแบบ smoothstep (`uMaxPhi: 1.10 -> -0.12`, `transparent = true, depthWrite = false`, แสงขอบเขียวนุ่ม) แล้วคืนค่าทึบเมื่อจบ.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ลายเสือดาว `vSuitPos`, ขนลับ/ขนร่างกายร่างปกติ, ลิปสติก Real-time, เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/head-hair.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (อัปเกรดหน้ากากไม้โค้งเว้าเชื่อมเปลือกครอบหัว 0.000 มม., ท่าถือหน้ากากจากขอบด้านข้างหันด้านในเข้าหาตัว และลำดับจางโปร่งแสงผมร่างหน้ากากตอนดึงลอกยาง ตรวจสอบครบใน Node และ push ขึ้น `main` แล้ว)
