# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกเมื่อผู้ใช้ลากหมุนเอง.
  - ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) คำนวณ target จาก World Position จริงของ Skeleton พร้อมปุ่มมุมบนขวา `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body, Seamless Neck/Wrist & Deep Charcoal Satin Catsuit (`src/config.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/head-geo.js`, `src/animation.js`)**:
  - **รอยต่อลำคอไร้เส้นดำ 100%**: `bodySkinnedMesh` หดรัศมีท่อคอด้านในลง `0.8 มม.` เหนือ `neckBindSeamY = 1.334` ขึ้นไป `5 มม.` (discard ที่ `vNormPos.y > 1.339`), `aDqsWeight = 0.0` + `skinWeights` `(chest, neck, head)` ตรงกับ `headMesh`, `buildBodyNeckNormalSampler` ล็อก Vertex Normal ตรงกับ `bodyGeo` (`minNrmDot = 0.99903`), และ `bodyMat` เฟด `microGrain` บริเวณรอยต่อคอให้สี/roughness/SSS ตรงกับ `faceMat`.
  - **รอยต่อข้อมือ-ท่อนแขนไร้เส้นดำ 100%**: `mapMaskYToNormY`/`mapNormYToMaskY` ชดเชย `TOTAL_HEIGHT_GROWTH` ให้แขนร่างปกติ + `ARM_S_MAX = armTotalLen + 0.020`, `aWristH` วัดจาก `wrPos` จริง (`0.000 มม.`), `measureWristProfile` ตรงหน้าตัดข้อมือ `0.00–0.01 มม.`, ล็อก `skinWeights` ขอบตัดข้อมือสู่ `handL/handR = 1.0`, และ `createSculptedPalmGeometry` สอดโดมข้อมือขึ้นด้านในปลายแขน `+1.4 ซม.` หดรัศมี `0.75 มม.` เหนือ `y = -0.002`.
  - **แนวบ่า-หัวไหล่ หน้าอก สะโพก-ขา และ Full Catsuit**: `dTrap`/`dDeltoid`/`dArm` (`rTop = 0.68`) ลาดโค้งผู้หญิงไร้สันเหลี่ยม, หน้าอกทรงลูกแพร์/หยดน้ำ, สะโพก-ก้นพร้อม Subgluteal Fold + `dSolidCore`, และ Full Catsuit สีดำชาร์โคลซาติน `vec3(0.024, 0.026, 0.032)`.
- **Turnaround Head, Lips, Eyes, Brows, Green Ears & Hair (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - **Per-Pixel Lip SDF ไร้เส้นแดงพาดแก้ม & ปากเรียวอิ่มสมจริง**: จำกัดขอบข้างด้วย `dSide = axLip - mouthHalfW` + `xLipBound` (`cheekLeaks = 0`), ปิดโพรงปากตอนพัก (`uMouthOpenCut` เริ่มต้น `0.0`, ตัดเปิดเมื่อ `> 0.14`, ลดความคล้ำร่องกลางปาก), และปรับรูปปากเรียวสวย (`mouthHalfW = 0.0212..0.0242`, `maskLipMaxZ = 114.03 มม.` อยู่หลังปลายจมูก `119.11 มม.`).
  - **ขอบหน้ากากสีเขียวใต้คางคมสะอาด & ใบหูสีเขียว**: กระชับ `outZone[2]` (`frontChinTight`) ทั้งใน `evalAnalyticalHeadPoint` และ `buildCranialMaskShell` ให้จบคมใต้ปลายคาง (`frontNeckSpillVerts = 0`), แสดง `earL`/`earR` สีเขียวเต็มใบทุกมุม, และซ่อนคิ้ว 100% ในร่างหน้ากาก.
  - **ดวงตา คิ้ว และโครงหน้ารูปไข่**: ขยายช่องเปิดตาอัลมอนด์ ~13% (`eyeOpenH = 14.67 มม.`) + ม่านตา `0.53 rad` สดใส, คิ้วร่างปกติคมชัดโทน `#2c1e18` และเกลี่ยคาง-แก้มร่างปกติเป็นทรงรูปไข่ละมุน.
  - **ทรงผม 2 ร่างมีวอลุ่มธรรมชาติ**: ผมร่างปกติเพิ่มวอลุ่ม (`crownRadius = 0.1358`, `frontPuff = 0.0048`, `backPuff = 0.0062`, `sidePuff = 0.0046`), ไรผมหลังใบหูโค้งไล่ระดับลงท้ายทอยไร้ขั้นเหลี่ยม, เพิ่มปอยผมอ่อนข้างกรอบหน้า (`createNormalFaceFramingStrandGeometry`) และเก็บโคนหางม้าเรียบเนียน; ผมร่างหน้ากากเกลี่ยหน้าม้าปัดข้าง 6 รอบ (`topBlend` นุ่มไร้สันข้าง) คงการทัดผมเปิดหูสีเขียว มวยผมต่ำ และ Magic Hair Dissolve 100%.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ลายเสือดาว `vSuitPos`, ขนลับ/ขนร่างกายร่างปกติ, ลิปสติก Real-time, เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เสร็จสิ้น Batch 2/2 แก้เส้นแดงข้างแก้ม ติ่งสีเขียวใต้คาง รูปปาก ดวงตา คิ้ว และวอลุ่มทรงผมทั้ง 2 ร่าง ตรวจสอบครบใน Node และ push ขึ้น `main` แล้ว)
