# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Batch 1/2 — Unified Skinned Head-Neck Seam & Anatomical Sloping Female Jawline**:
  - **เหตุผลและพ้อยต์สำคัญ**:
    1. ลบคอ 2 ท่อซ้อนกันที่ทำให้คอหักแยกเวลาเอียง/ก้ม/เงยหน้า: ตัดท่อคอส่วนบนของ `bodySkinnedMesh` เหนือเส้นรอยต่อคอ (`vNormPos.y > 1.335`) ด้วย `discard` ใน `src/body-sdf.js`, บังคับน้ำหนักเฉพาะ `chest (2)/neck (3)/head (4)` (`yNorm >= 1.314 -> 1.326`) และลด `aDqsWeight` เป็น `0.0` (Standard LBS) ณ เส้นรอยต่อคอ (`yNorm >= 1.300 -> 1.324`, `maxDqsAtSeam = 0`, `maxStrayBoneAtSeam = 0`).
    2. แปลง `headMesh` เป็น `THREE.SkinnedMesh` ผูกกับ `skeleton` เดียวกับ `bodySkinnedMesh` บน `root` (`src/head-geo.js`, `app.js`, `src/head-hair.js`, `src/animation.js`): เก็บพิกัดท้องถิ่นดั้งเดิมใน `aHeadLocalPos` (รองรับทั้ง `headMesh` และ `earL`/`earR`) เพื่อให้ `faceMat` คำนวณ Lip SDF, Face Anatomy, Acne Map และ Green Mask (`uMaskPeelPhi`) แม่นยำ 100% ภายใต้ `USE_SKINNING`; กะโหลก/ใบหน้า/คาง/แนวกราม/ใต้คางส่วนหน้า (20,094 จุดยอด) บังคับ `head = 1.0` ล็อกตรงกับ `headAnchor` (`errMax = 0.00006 มม.`); ท่อคอไล่น้ำหนักจาก `head -> neck -> chest` จนถึงขอบล่างสุด `iv = NV` ซึ่งแมปจากหน้าตัดจริง 360° ของ `bodyGeo` (`sampleSeamAtAngle`) ทำให้ระยะห่างรอยต่อคอทุกท่า (`rest`, เอียง 25°, ก้ม 25°, `pose_puppy` เงย -55°, หัน 35°, ผสม) คลาดเคลื่อน `<= 0.009 มม.` ทั้ง 2 ร่าง; ซิงก์ `headAnchor` scale/Y ด้วย `headGeomM`.
    3. แนวกรามหญิงลาดเอียงและพื้นใต้คางสมจริง (`src/head-sculpt.js`, `src/head-hair.js`): ปรับ `jawLineCurveFn` ให้ Mandibular Border ลาดต่อเนื่องจากมุมกรามมนสู่ปลายคางมน (`jawSlope3D = 24.35°`), ใช้ `evalNeckFoldSpan` (`22.5–31.0 มม.`) แทน `jawTrans` แคบเพื่อได้พื้นใต้คางเชื่อมลำคอด้วยมุม Cervicomental ธรรมชาติ (`~120°`) ไร้ขอบกล่องแนวนอน, และซิงก์ `outZone[2]` กับ `buildCranialMaskShell` (`shellSpillCount = 0`).
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ริมฝีปาก C2 Pillow Lips + Perioral Muzzle Slope, คิ้วธรรมชาติร่างปกติ (ซ่อนคิ้ว 100% ร่างหน้ากาก), ดวงตาอัลมอนด์และอายไลเนอร์, Back-to-Front Magical Hair Dissolve (`uMaxPhi`), แยกต้นขาซ้าย-ขวา + คงกลีบร่องรัก, รอยต่อข้อมือ Local Space 0.00 มม., เท้าเปล่าไร้ขอบหยักข้อเท้า.
  - สัดส่วน 2 ร่าง (ปกติ 155.0 ซม. / หน้ากาก ~173.6 ซม.), เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- เสร็จสิ้น Batch 1/2 (Unified Skinned Head-Neck Seam & Anatomical Sloping Female Jawline) พร้อมยืนยันผลใน Node และ push ขึ้น `main` แล้ว รอเริ่ม Batch 2/2 (ส่วนล่าง) หลังผู้ใช้ตรวจสอบภาพบน Cloudflare Pages
