# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิมทั้งหมด: งานส่วนหัว/หน้ากาก `kead_after` (ขอบหน้ากากใต้คาง, รอยเชื่อมด้านหลังท้ายทอย, วัสดุหน้ากากยางด้าน, ซ่อน `o_eyelashes`, สีผิวรอยต่อลำคอ `aBodyNeckColor`), ปุ่มสีหน้า 7 อารมณ์ + แอนิเมชันหัวเราะ, `Barefoot_Flat`, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect, แอนิเมชันแปลงร่าง/ถอดหน้ากาก 3 ช่วงอารมณ์, Clothing Toggle, Mood 1–100 (`responses.json`), อัดวิดีโอ 360° (`src/video-recorder.js`), Responsive HUD และ Multi-Character Switcher.
- แยก `boneMap` / `restQuaternion` / `selfCollision` / corrective drivers ของแต่ละไฟล์ `.glb` ออกจากกันสมบูรณ์ และล็อกกระดูกนิ้วมือทั้งหมดที่ `restQuaternion` เสมอ.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและการทำความสะอาด Skinning ตอนโหลด (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, `targetHeight = 1.65 m`, `uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) ใช้ `normal.uniformScale` เป็น `fixedScale` คงความสูงจริง (~`1.81 m` ส้นสูง / ~`1.76 m` เท้าเปล่า).
  - `stitchCoincidentSeamVertices()` เย็บรอยต่อ UV Seam + Skin Weights โดยกันไม่ให้เชื่อมข้ามเส้นกลาง `X = 0` ในโซนขา.
  - `sanitizeCrossLegSkinWeights()` ทำงานกับทั้ง 2 ร่างหลัง grounding: จำแนกกระดูกขา/สะโพกซ้าย–ขวาจากทั้งชื่อและสายกระดูกแม่ (รวม `cf_J_Legsk_01..07`), ลบน้ำหนักข้ามขาและเก็บจุดยอดผิวโคนขาด้านในของ `o_body_cf*` ที่ล้ำเส้นกลาง `X = 0` / `o_panst_a` (ผ่านการยืนยันแล้ว).
- **วัสดุและขอบหน้ากากยางโฟมลาเท็กซ์ (`src/material-tuner.js`, `characters.json`)**:
  - `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกรูปทรงหน้ากาก + U-curve ใต้คาง + รอยเชื่อมด้านหลังท้ายทอย + ผิวด้าน `#6fa64a` (`roughness = 0.70`) และผิวลำคอ `aBodyNeckColor` 360° + เชื่อม normal รอบรอยต่อ `7.5 mm`, ซ่อน `o_eyelashes` เฉพาะร่างหน้ากาก.
- **ระบบลากจัดท่า 14 จุด + หันข้อมือ/ข้อเท้า + SkeletonHelper ซิงก์ตามสัดส่วนเมช (`src/bone-manipulator.js`, `src/rig-adapter.js`, `index.html`, `style.css`, `app.js`)**:
  - จุดลากจัดท่า 14 จุด: ศีรษะ (`head`), คอ (`neck`), อก/ลำตัว (`chest`), สะโพก/เชิงกราน (`hips` → `cf_J_Hips` + `cf_J_Kosi01`), ไหล่ซ้าย–ขวา (`shoulderL/R` ล็อกองศาแคบกันไหล่ยุบ), ศอกซ้าย–ขวา, ข้อมือซ้าย–ขวา, เข่าซ้าย–ขวา, ข้อเท้าซ้าย–ขวา พร้อมปุ่ม `🔄 หันข้อมือ/ข้อเท้า` (และคีย์ลัด `Shift`/คลิกขวา).
  - `measureSkinnedJointCenter()` และ `measureSkinnedBoneCentroid()` ใช้ `mesh.getVertexPosition()` (หลัง `skeleton.update()`) วัดพิกัดจุดศูนย์กลางรอยต่อผิวเมชจริงของสะโพก (`upperLegL/R`), เข่า (`lowerLegL/R`), ศอก (`lowerArmL/R` กึ่งกลางลำแขนจริง) และกระดูกใบประคองเนื้อ (`*_s`) ทุกชิ้นอย่างแม่นยำ.
- **Dynamic Bone-Axis Twist + Strict 1-Axis Hinge + Tuned Corrective Volume Preservation (`src/rig-adapter.js`, `src/self-collision.js`)**:
  - คำนวณ `localBoneAxis`, `localBendAxis`, `localBendDepthAxis`, `worldElbowInsideDir` (`+Z`) และ `worldElbowOutsideDir` (`-Z`) แบบไดนามิกจากเวกเตอร์กระดูกแม่→ลูกจริงทั้ง `_L` และ `_R` พร้อมกลับขั้ว supination/limits ของแขนซ้าย–ขวาให้สมมาตร.
  - บังคับ `cf_J_ArmLow01_L/R` (ศอก `3°–102°`) และ `cf_J_LegLow01_L/R` (เข่า `0°–48°`) เป็นบานพับแกนเดียวแท้ทั้งขณะจัดท่าและขณะ Self-Collision push-out (`applyHingePushOut`).
  - กระจายแรงบิดแบบไล่ระดับและจำกัดเพดานปลอดภัยบนต้นแขน (`ArmUp01_dam` 58% คลิป ±20° → `ArmUp02_dam` 82% คลิป ±10° → `ArmUp03_dam` 100%), แขนท่อนล่าง (`ArmLow01` 0% → `ArmLow02_dam` +45% → `Hand_Wrist_dam` +75% → `Hand` 100%, auto-roll ตามศอกสูงสุด 6°), ต้นขา (`LegUp01/02/03` 42%/70%/90%→100%) และหน้าแข้ง (`LegLowRoll` 45% → `Foot01` 100%).
  - กระดูกเสริมข้อศอก (ผ่านการตรวจภาพมุมบน 90° บน Local Preview ทั้ง 2 ร่างแล้ว): `elboDam` Half-Angle 50% + `elboLowS` (push นอก `4 mm`, scale `0.06/0.12`), `elboUraDam` Half-Angle 35% รอบ `elbowPivot` ที่วัดจริง + `elboUraS` (push หน้าข้อพับ `+Z` `18 mm` ชดเชยน้ำหนักเฉลี่ย `0.09`, scale `0.06/0.16`), และ `low01S` (`wSum ≈ 101`, `push = 0` ไม่บวมปูด, scale เบาๆ `0.04/0.08`).
  - กระดูกเสริมหัวเข่า (ผ่านการยืนยันแล้ว): หน้าเข่า `kneeLowS` push `2.2 mm` scale `0.03/0.05`; หลังเข่า/น่อง `kneeBack` 38% + `kneeBackS` push `4.0 mm` scale `0.05/0.10` + `low01S` push `1.5 mm` scale `0.03/0.06`; รีเซ็ตท่าคืน `restQuaternion` / `restPosition` / `restScale` 100%.
- **ระบบกันทะลุผิว Self-Collision ล่องหน (`src/self-collision.js`, `src/rig-adapter.js`)**:
  - เกราะ Capsule/Sphere ล่องหนผูกติดกระดูกหลักปรับขนาดอัตโนมัติตามสัดส่วนเมชของทั้ง 2 ร่าง พร้อม Push-out ตามแนว Normal ทันทีขณะจัดท่า (ไม่กระทบ Idle/Transform).
- **สีหน้า 7 อารมณ์ + แปลงร่าง + ถอดส้นสูง (`src/expression-controller.js`, `src/transform-controller.js`, `src/clothing-manager.js`)**:
  - คงระบบเดิมครบ 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- ผ่านการตรวจมุมบน/ซูมใกล้ข้อศอก 90° บน Local Preview ทั้ง `kead_before.glb` และ `kead_after.glb` แล้ว (โคนแขนล่างไม่ปูดบวม ข้อพับและต้นแขนล่างเรียบมน) รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy.
