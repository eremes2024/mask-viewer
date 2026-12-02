# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **ศีรษะ แนวกราม ริมฝีปาก เปลือกหน้ากากยาง และแอนิเมชันสลายผมตอนถอดหน้ากาก (Batch 2/2)**:
  - **แนวกรามชันผู้หญิง + ไร้ขั้นหลังคอ + ลบปอยผมแข็งข้างแก้ม (`src/head-sculpt.js`, `src/head-geo.js`, `app.js`)**: ปรับ `jawLineCurveFn` ให้ Mandibular Border ลาดจากปลายคาง (`-89.5 มม.`) สู่ Gonial Angle (`-50.5 มม.`) แล้ว Ascending Ramus เชิดชัน (`+26.0 มม.`) สู่แนวหน้าใบหูและฐานท้ายทอย (`-24.5 มม.`), ขยาย `jawTrans` และปรับ `submentalTight` ลบรอยพับดำใต้สันกราม, ขยาย `lockNeckRing` ครอบคลุมหลัง/ข้างคอช่วง `v = 0.78..1.00` เชื่อมเข้า `solveNeckRadiusAtAngle` ไร้ขั้นตัด (`max |dZ| = 0.085 มม.`), และลบปอยผมโค้งแข็งข้างแก้ม (`createNormalFaceFramingStrandGeometry`) ออกจาก `normalHairGroup` ใน `app.js`.
  - **ริมฝีปากสโลปกลมกลืนไม่เป็นตุ่มนูน (`src/head-sculpt.js`)**: เพิ่ม `perioralMuzzle` (Orbicularis Oris / Dental Barrel Slope รัศมีกว้าง) + `lipBaseApron` ให้ผิวแก้ม ร่องเหนือปาก และใต้ปากลาดโค้งเข้าหาขอบริมฝีปาก C2 Pillow Lips อย่างเป็นธรรมชาติทั้งมุมหน้าตรงและมุมข้าง 90°.
  - **หน้ากากยางตอนสวมไม่ล้นลงคอ & ท้ายทอยเขียวเต็ม 100% (`src/head-hair.js`)**: คำนวณ attribute `aNeckFactor` บนทุกจุดยอดของ `buildCranialMaskShell` ด้วย `jawLineCurveFn` + `neckColumnBlend` สูตรเดียวกับ `faceMat`, ใช้ `if (jawMaskGate < 0.5) discard;` แทน `maskEdgeY` (`neckSpillVerts = 0`), ปรับ `infuseFront = uRubberInfuse * 1.32 - 0.10` (`backPoleRubberBlend@1.0 = 1.0000` ไร้จุดน้ำตาลค้างท้ายทอย), และซิงก์ Satin-Rubber Wrap/Roughness กับ `faceMat` 100%.
  - **Back-to-Front Magical Hair Dissolve ตอนถอดหน้ากาก (`app.js`, `src/animation.js`)**: เพิ่ม Shader Hook (`mask-hair-magic-dissolve-v1`) บน `maskHairMat` ด้วย `uMaxPhi` + ขอบสลายสีเขียวมรกตฟุ้งละมุน, ยกเลิกการย่อ `scale.setScalar(mr)` ทั้งหมดช่วงถอดหน้ากาก (คง `scale = 1.0`), ช่วง `tt = 0.00..0.28` คงผมเต็มทรง (`uMaxPhi = 1.25`) แล้ว `tt = 0.28..1.22` ไล่ลด `uMaxPhi` จาก `1.06 -> -0.05` สลายผมจากด้านหลังศีรษะมาด้านหน้าเหมือนเวทมนตร์ ก่อนรีเซ็ต `uMaxPhi = 1.25` เมื่อไม่ได้ถอดหน้ากาก.
- **แยกต้นขาซ้าย-ขวาขาดจากกัน + คงกลีบร่องรัก 100%, ข้อมือ Local Space 0.00 มม. และเท้าเปล่าไร้รอยแยก (Batch 1/2)**:
  - **แยกต้นขาด้านใน + คงกลีบร่องรัก (`src/body-sdf.js`)**: ฐานลำตัวจบที่ `Y_MIN = 0.668`, เพิ่ม `6C` Medial Thigh Separation หลัง `smin(dLeg)` และ `smin(dGlute)` (`minDNorm = +5.93 มม.`, `minDMask = +4.69 มม.`, สามเหลี่ยมข้าม `x = 0` = `0` ทั้งตัวและถุงน่อง), คง `7B` เนินหัวหน่าวและกลีบร่องรักครบ 100% (`maxLabiaCleftDepth = 10.00 มม.`).
  - **รอยต่อข้อมือ Local Space 0.00 มม. (`src/body-sdf.js`, `src/limbs-shoes.js`)**: `ARM_S_MAX = armTotalLen + 0.014`, วัด `normWristProfile`/`maskWristProfile` ใน `hand.matrixWorld.clone().invert()` ณ `yLocal ≈ +0.004`, ตัดปลายแขนใน Shader ด้วย `aWristH < -0.002`, Rounded Carpal Wrist Dome `+0.016 ม.` คลาดเคลื่อน `0.0000 มม.`.
  - **เท้าเปล่าไร้ขอบหยักข้อเท้า & ไร้รอยแยกข้างหน้าเท้า (`src/limbs-shoes.js`)**: คอข้อเท้าทรงกระบอก `v = 0.14..0.24` + Normal แนวราบ `ny = 0`, เกลี่ย `fwdSole` ด้วย `smoothstep01((-su) / 0.38)` และขยายหน้าเท้าหุ้มโคนนิ้วทั้ง 5 มิดชิด.
  - **สัดส่วน 2 ร่างและระบบเดิมคงเดิม 100%**: ร่างปกติ 155.0 ซม., ร่างหน้ากาก ~173.6 ซม., เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เสร็จสิ้นทั้ง Batch 1/2 และ Batch 2/2 พร้อมยืนยันผลใน Node และ push ขึ้น `main` แล้ว รอผู้ใช้ตรวจภาพบน Cloudflare Pages)
