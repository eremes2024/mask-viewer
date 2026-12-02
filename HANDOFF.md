# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกเมื่อผู้ใช้ลากหมุนเอง.
  - ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) คำนวณ target จาก World Position จริงของ Skeleton พร้อมปุ่มมุมบนขวา `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body, Seamless Neck/Wrist & Deep Charcoal Satin Catsuit (`src/config.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/head-geo.js`, `src/animation.js`)**:
  - **รอยต่อลำคอไร้เส้นดำ 100%**: `bodySkinnedMesh` หดรัศมีท่อคอด้านในลง `0.8 มม.` เหนือ `neckBindSeamY = 1.334` ขึ้นไป `5 มม.` (discard ที่ `vNormPos.y > 1.339`), ใช้ `aDqsWeight = 0.0` + `skinWeights` `(chest, neck, head)` ตรงกับ `headMesh`, `buildBodyNeckNormalSampler` ใน `src/head-geo.js` ล็อก Vertex Normal ตรงกับ `bodyGeo` (`minNrmDot = 0.99903`), และ `bodyMat` เฟด `microGrain` เป็น `0` บริเวณรอยต่อคอให้สี/roughness/SSS ตรงกับ `faceMat` 100%.
  - **รอยต่อข้อมือ-ท่อนแขนไร้เส้นดำ 100%**: แก้ `mapMaskYToNormY`/`mapNormYToMaskY` ชดเชย `TOTAL_HEIGHT_GROWTH` ให้แขนร่างปกติ + ขยาย `ARM_S_MAX = armTotalLen + 0.020`, `aWristH` วัดจาก `wrPos` จริง (`0.000 มม.`), `measureWristProfile` ตรงกับหน้าตัดข้อมือ `0.00–0.01 มม.` ทั้ง 2 ร่าง, ล็อก `skinWeights` ขอบตัดข้อมือสู่ `handL/handR = 1.0`, และ `createSculptedPalmGeometry` สอดโดมข้อมือขึ้นด้านในปลายแขน `+1.4 ซม.` โดยหดรัศมีเข้า `0.75 มม.` เหนือ `y = -0.002` ป้องกัน Z-fighting/Self-Shadow.
  - **แนวบ่า-หัวไหล่ลาดอ่อนช้อย**: ปรับ `dTrap`, `dDeltoid` และโดมบน `dArm` (`rTop = 0.68`) ให้บ่าลาดโค้งผู้หญิงต่อเนื่องไร้สันมุมเหลี่ยมด้านนอกทั้ง 2 ร่าง, แขนพักร่างหน้ากากพ้นสะโพก (`1.83–2.29 ซม.`).
  - **หน้าอกทรงหยดน้ำ/ลูกแพร์**: ร่างปกติ (`bustSize = 0.023`) เชื่อมซี่โครงนุ่ม; ร่างหน้ากาก (`bustSize = 0.058`) ครึ่งบนลาดสโลป 60–65% อิ่มถ่วงครึ่งล่างพร้อม Inframammary Fold และร่องอกธรรมชาติ.
  - **สะโพก-ก้น-ต้นขา-เข่า-น่องสมส่วน + ร่องใต้ก้น**: ร่างหน้ากาก (`lowerHipX = 0.182`, `thighOuter = 0.108`, `legScale = 1.15`, `maxHipX ≈ 204 มม.`) รับกับเข่า-น่องโค้ง, แก้มก้นกลมเด้งพร้อม Subgluteal Fold, `BIND_LEG_Z = 0.074` (`bridgedTris = 0`, `pelvicBoundaryEdges = 0`), `idleLegZ = lerp(-0.062, -0.022, m)`, `aDqsWeight ≈ 0.38` ข้างสะโพก, แกนเชิงกรานทึบ `dSolidCore`.
  - **Full Catsuit สีดำชาร์โคลซาติน**: `vec3(0.024, 0.026, 0.032)`, `roughness = 0.24`, `metalness = 0.06`, `clearcoat = 0.60`, `USE_SHEEN` โทนสเลตเย็น `vec3(0.26, 0.29, 0.36)` ครบทั้ง 3 วัสดุ Catsuit.
- **Turnaround Head, Green Rubber-Coated Ears & Hair (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - **ใบหูเคลือบยางสีเขียวเต็มใบและเห็นชัดทุกมุม**: แสดง `earL`/`earR` ตลอดทั้ง 2 ร่าง, `faceMat` ปล่อยผ่าน `jawMaskGate = 1.0` บนเมชใบหู, ซิงก์คลื่น `state.maskPeelPhi = infuseP * 1.32 - 0.10`, ไร้คิ้วในร่างหน้ากาก 100%, และจบคมใต้แนวกรามไร้สีเขียวล้นลงลำคอ.
  - **ผมร่างหน้ากากทัดโอบเหนือ/หลังใบหู**: `createMaskFullCoverageCapGeometry` และ `sideLockConfigs` เปิดเผยใบหูสีเขียวครบทุกมุม พร้อมคงหน้าม้าปัดข้าง มวยผมต่ำ กระหม่อมปิดทึบ และ Magic Hair Dissolve.
  - **โครงหน้า แนวกราม 90° และผมหางม้า**: `HEAD_SCALE_NORM = 0.955` / `HEAD_SCALE_MASK = 1.02`, แนวกรามลาด `31.82°`, มุมคอ-คาง ~115°, ตาอัลมอนด์, และผมหางม้าลอน S-Wave Cascade.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ลายเสือดาวใช้ `vSuitPos`, ขนลับ/ขนร่างกายร่างปกติ, C2 Pillow Lips + ลิปสติก Real-time, เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/body-sdf.js`, `src/limbs-shoes.js`, `src/head-geo.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (แก้ไขรอยแตกเส้นดำกลางลำคอ รอยแตกท่อนแขน/ข้อมือ และความลาดแนวบ่า-หัวไหล่ทั้ง 2 ร่าง ตรวจสอบครบใน Node และ push ขึ้น `main` แล้ว)
