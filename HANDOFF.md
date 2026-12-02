# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Batch 1/2 — Unified Skinned Head-Neck Seam & Anatomical Sloping Female Jawline**:
  - ตัดท่อคอส่วนบนของ `bodySkinnedMesh` เหนือเส้นรอยต่อคอ (`vNormPos.y > 1.335`) ด้วย `discard`, บังคับน้ำหนักเฉพาะ `chest (2)/neck (3)/head (4)` (`yNorm >= 1.314`) และลด `aDqsWeight` เป็น `0.0` (Standard LBS) ณ เส้นรอยต่อคอ (`maxDqsAtSeam = 0`, `maxStrayBoneAtSeam = 0`).
  - แปลง `headMesh` เป็น `THREE.SkinnedMesh` ผูก `skeleton` บน `root` พร้อม `aHeadLocalPos` (รองรับทั้ง `headMesh` และ `earL`/`earR`), ล็อกใบหน้า/กะโหลก/คางด้วย `head = 1.0` (`errMax = 0.00006 มม.`), และแมปรอยต่อคอ `iv = NV` 360° (`sampleSeamAtAngle`) ให้คลาดเคลื่อน `<= 0.009 มม.` ทุกท่าโพส; แนวกรามลาด `24.35°`, `evalNeckFoldSpan` `22.5–31.0 มม.`, `shellSpillCount = 0`.
- **Batch 2/2 — A-Pose Leg Bind Architecture, Watertight Zero-Hole Vulva & Gluteal Cleft, Natural Untrimmed Pubic Hair**:
  - **เหตุผลและพ้อยต์สำคัญ**:
    1. **A-Pose Leg Bind Architecture (`src/config.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`)**: เพิ่ม `BIND_LEG_Z = 0.125` (~7.16°) ใน `createBodyRigHierarchy` (`thigh.rotation.z = side * BIND_LEG_Z`, `calf.rotation.z = 0`, `foot.rotation.z = -side * BIND_LEG_Z`) และลบ `smax` ตัดกำแพงแนวตั้งระหว่างขา (`6C` / `dLeg smax`) ออกทั้งหมด พร้อมลดเฉพาะรัศมี `smin` ตรงกึ่งกลางใต้ฝีเย็บ -> ใน Bind Pose ต้นขาซ้าย-ขวาแยกสะอาด `evalSDF(0,y,z) >= +8.09 มม.` (mask) / `+11+ มม.` (norm), `crossXTrisBelowCrotch = 0`.
    2. **ท่ายืนจริง + ท่าอ้าขา + เท้าขนานพื้น (`src/animation.js`, `app.js`)**: หุบขาสู่ `idleLegZ = lerp(-0.048, -0.004, m)` พร้อมชดเชย `legL/R.foot.rotation.z = -legL/R.thigh.rotation.z` (และตั้ง `footArchPivot`/`Sneaker`/`Pump` `rotation.z = 0.0`) -> ร่างปกติผอมมีช่องว่างต้นขาธรรมชาติ (`~8.5 มม.`), ร่างหน้ากากอวบต้นขาเบียดชิดกันพอดี (`overlap = 0.46 มม.`), ท่านั่งยอง `pose_sit` แยกขาดอิสระ (`minSep = 94.56–126.91 มม.`, `bridgedTris = 0`), และ `footWorldRollDeg = 0°`.
    3. **แกนเชิงกรานทึบ `dSolidCore` + ร่องก้นและร่องรักปิดแนบสนิทไร้รูทะลุ (`src/body-sdf.js`)**: เพิ่ม `7C` `dSolidCore` (`d = smin(d, dSolidCore, 0.006)`) หลังขุดร่องก้น (`cleftCoreD <= 5.2 มม.`) และร่องรัก (`slitDepth <= 4.0 มม.`) -> ความหนาทึบแนวกลาง `x = 0` `>= 154 มม.` (norm) / `212 มม.` (mask), `holes = 0`, `pelvicBoundaryEdges = 0` (watertight 100%).
    4. **ขนลับผู้หญิงธรรมชาติไม่ได้เล็ม (`src/textures.js`, `src/body-sdf.js`)**: ปรับ `createPubicHairTextures` เป็นทรงสามเหลี่ยมคว่ำโค้งออร์แกนิกสีน้ำตาลดำธรรมชาติหลายระดับความโปร่งแสงพร้อมเส้นฟุ้งขอบนุ่ม และปรับ `pubUV` (`0.168 x 0.164`) ทั้งบนผิวกายและ `pubicHairShellMaterial`.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ริมฝีปาก C2 Pillow Lips + Perioral Muzzle Slope, คิ้วธรรมชาติร่างปกติ (ซ่อนคิ้ว 100% ร่างหน้ากาก), ดวงตาอัลมอนด์และอายไลเนอร์, Back-to-Front Magical Hair Dissolve (`uMaxPhi`), รอยต่อข้อมือ Local Space 0.00 มม., เท้าเปล่าไร้รอยแยกข้อเท้า.
  - สัดส่วน 2 ร่าง (ปกติ 155.0 ซม. / หน้ากาก ~173.6 ซม.), เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/animation.js`, `src/textures.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เสร็จสิ้นทั้ง Batch 1/2 และ Batch 2/2 พร้อมยืนยันผลทางคณิตศาสตร์ใน Node และ push ขึ้น `main` แล้ว รอผู้ใช้ตรวจสอบภาพบน Cloudflare Pages)
