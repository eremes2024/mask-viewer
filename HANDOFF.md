# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **ศีรษะ ลำคอ กราม ใบหู ทรงผม ริมฝีปาก และจังหวะแปลงร่างหน้ากากยาง**:
  - คงไฟล์ส่วนหัวเดิมทั้งหมด (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`) — ยังไม่แก้ไขในรอบนี้ (รอ Batch 2/2).
- **แยกต้นขาซ้าย-ขวาขาดจากกัน + คงกลีบร่องรัก 100%, ข้อมือ Local Space 0.00 มม. และเท้าเปล่าไร้รอยแยก (Batch 1/2)**:
  - **แยกต้นขาด้านใน + คงกลีบร่องรัก (`src/body-sdf.js`)**: ยกเลิกการยืดฐานลำตัวลงถึง `0.580` กลับมาจบสะอาดที่พื้นเชิงกราน `Y_MIN = 0.668`, เพิ่ม `6C` Medial Thigh Separation หลังรวม `smin(dLeg)` และ `smin(dGlute)` ด้วย `dThighVoid = smax(ax - thighGap, yt - 0.6635, 0.0030); d = smax(d, -dThighVoid, 0.0045)` (`minDNorm = +5.93 มม.`, `minDMask = +4.69 มม.` ที่ `x = 0, yt = 0.58..0.655`, สามเหลี่ยมข้าม `x = 0` = `0` ทั้ง `bodyGeo` และ `stockingOverlayGeo`), คงเนินหัวหน่าวและกลีบร่องรัก `7B` ครบ 100% (`labYMin = 0.664`, `maxLabiaCleftDepth = 10.00 มม.`), และกัน `smoothGluteRegionPasses` ไม่เกลี่ยข้าม `x = 0` ช่วง `yt < 0.672` และไม่เกลี่ยโซนกลีบร่องรัก.
  - **รอยต่อข้อมือ Local Space 0.00 มม. (`src/body-sdf.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`)**: ขยายปลายท่อนแขน SDF `ARM_S_MAX = armTotalLen + 0.014` แบบทรงกระบอกเรียบ, วัด `normWristProfile` / `maskWristProfile` ใน Local Space ของกระดูก `hand` จริง (`hand.matrixWorld.clone().invert()`) ณ `yLocal ≈ +0.004`, เพิ่ม attribute `aWristH` (`vec2`) พร้อมระนาบตัดคม `if (wristH < -0.002) discard;` ใน `createSeamlessBodyMaterial`, อัปเดต `createSculptedPalmGeometry` ให้มี Rounded Carpal Wrist Dome สอดลึก `+0.016 ม.` และ Normal คอข้อมือตั้งฉากแกนแขน 100% (คลาดเคลื่อน `0.0000 มม.` ทั้ง 2 ร่าง, ซิงก์ Morph กับ `bodyM` โดยไม่คูณ scale แข็ง, `limbSkinMat` ตรงสมการผิว/roughness/sheen/SSS กับ `bodyMat`).
  - **เท้าเปล่าไร้ขอบหยักข้อเท้า & ไร้รอยแยกข้างหน้าเท้า (`src/limbs-shoes.js`)**: ปรับ `createAnatomicalFootBodyGeometry` ให้คอข้อเท้า `v = 0.14..0.24` เป็นทรงกระบอกตรงเป๊ะกับ `normAnkleProfile` / `maskAnkleProfile` พร้อม Normal แถวบนสุดตั้งฉากแนวราบ `ny = 0` (`v <= 0.22` เฟดถึง `0.28`), เกลี่ย `fwdSole` ด้วย `smoothstep01((-su) / 0.38)` ขจัดรอยฉีกสามเหลี่ยมข้างนิ้วก้อย/นิ้วโป้ง และขยายหน้าเท้า (`X = [-40.0, +34.4] มม.`, `maxZ = 125.2 มม.`) หุ้มโคนนิ้วทั้ง 5 มิดชิดแนบพื้นเวที.
  - **สัดส่วน 2 ร่างและระบบเดิมคงเดิม 100%**: ร่างปกติ 155.0 ซม. (สาวเนิร์ดผอม + ขนแขน/ขา/รักแร้/ขนลับเชื่อมร่องรัก), ร่างหน้ากาก ~173.6 ซม. (อวบอึ๋มทรงแพร์, ก้น-สะโพกใหญ่เรียบไร้สันบวม), เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/body-sdf.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เสร็จสิ้น Batch 1/2 พร้อมยืนยันผลใน Node และ push ขึ้น `main` แล้ว รอผู้ใช้ตรวจภาพบน Cloudflare Pages และสั่ง Batch 2/2 ส่วนหัว)
