# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิมทั้งหมด: งานส่วนหัว/หน้ากาก `kead_after` (ขอบหน้ากากใต้คาง, รอยเชื่อมด้านหลังท้ายทอย, วัสดุหน้ากากยางด้าน, ซ่อน `o_eyelashes`, สีผิวรอยต่อลำคอ `aBodyNeckColor`), ปุ่มสีหน้า 7 อารมณ์ + แอนิเมชันหัวเราะ, `Barefoot_Flat`, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect, แอนิเมชันแปลงร่าง/ถอดหน้ากาก 3 ช่วงอารมณ์, Clothing Toggle, Mood 1–100 (`responses.json`), อัดวิดีโอ 360° (`src/video-recorder.js`), Responsive HUD และ Multi-Character Switcher.
- แยก `boneMap` / `restQuaternion` / `selfCollision` / corrective drivers ของแต่ละไฟล์ `.glb` ออกจากกันสมบูรณ์ และล็อกกระดูกนิ้วมือทั้งหมดที่ `restQuaternion` เสมอ.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและสัดส่วนความสูงจริง (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, `targetHeight = 1.65 m`, `uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) ใช้ `normal.uniformScale` เป็น `fixedScale` คงความสูงจริง (~`1.81 m` ส้นสูง / ~`1.76 m` เท้าเปล่า) พร้อม `stitchCoincidentSeamVertices()` เย็บรอยต่อ UV Seam + Skin Weights อัตโนมัติตอนโหลด.
- **วัสดุและขอบหน้ากากยางโฟมลาเท็กซ์ (`src/material-tuner.js`, `characters.json`)**:
  - `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกรูปทรงหน้ากาก + U-curve ใต้คาง + รอยเชื่อมด้านหลังท้ายทอย + ผิวด้าน `#6fa64a` (`roughness = 0.70`) และผิวลำคอ `aBodyNeckColor` 360° + เชื่อม normal รอบรอยต่อ `7.5 mm`, ซ่อน `o_eyelashes` เฉพาะร่างหน้ากาก.
- **ระบบลากจัดท่า 14 จุด + หันข้อมือ/ข้อเท้า + SkeletonHelper ซิงก์ตามสัดส่วนเมช (`src/bone-manipulator.js`, `src/rig-adapter.js`, `index.html`, `style.css`, `app.js`)**:
  - จุดลากจัดท่า 14 จุด: ศีรษะ (`head`), คอ (`neck`), อก/ลำตัว (`chest`), สะโพก/เชิงกราน (`hips` → `cf_J_Hips` + `cf_J_Kosi01`), ไหล่ซ้าย–ขวา (`shoulderL/R` ล็อกองศาแคบกันไหล่ยุบ), ศอกซ้าย–ขวา, ข้อมือซ้าย–ขวา, เข่าซ้าย–ขวา, ข้อเท้าซ้าย–ขวา พร้อมปุ่ม `🔄 หันข้อมือ/ข้อเท้า` (และคีย์ลัด `Shift`/คลิกขวา).
  - `localAlignedAnchors` จัดแนวแยกโซนตามสัดส่วนเมชจริง และ `createSyncedSkeletonHelper()` กรองกระดูกเคจกระโปรง/ฟิสิกส์ออก เส้นกระดูกของทั้ง 2 ร่างแนบอยู่ในตัวเมชไม่ลอยกว้าง.
- **Strict 1-Axis Hinge + Progressive Twist Distribution + Corrective Joint Volume Preservation (`src/rig-adapter.js`, `src/self-collision.js`)**:
  - บังคับ `cf_J_ArmLow01_L/R` (ศอก `3°–102°`) และ `cf_J_LegLow01_L/R` (เข่า `0°–48°`) เป็นบานพับแกนเดียวแท้ (0° twist / 0° sideways tilt ทั้งระหว่างจัดท่าและระหว่าง Self-Collision push-out ผ่าน `applyHingePushOut`).
  - กระจายแรงบิดแบบไล่ระดับ (Progressive Twist Distribution) บนกระดูกต้นแขน (`cf_J_ArmUp01/02/03_dam_L/R` → 40%/68%/90%→100%), แขนท่อนล่าง (`cf_J_ArmLow02_dam` 50% → `cf_J_Hand_Wrist_dam` 80% → `cf_J_Hand` 100%), ต้นขา (`cf_J_LegUp01/02/03_L/R` → 42%/70%/90%→100%) และหน้าแข้ง (`cf_J_LegLowRoll_L/R` 45% → `cf_J_Foot01` 100%).
  - ขับเคลื่อนกระดูกเสริมประคองเนื้อ HS2 ตามมุมงอจริงหลังชนทุกเฟรม (59/59 alias ครบทั้ง 2 ร่าง) ด้วย **Half-Angle Follow** (`cf_J_ArmElbo_dam_01` 50%, `cf_J_ArmElboura_dam` 38%, `cf_J_LegKnee_dam` 50%, `cf_J_LegKnee_back` 48%) + **True-Leaf Volume Compensation** (ดันตำแหน่งและขยายสเกลตาม `sin(θ/2)` รอบ 3D pivot จริง เฉพาะกระดูกใบที่ `children.length === 0` ทั้ง 12 ชิ้น: `cf_J_ArmElbo_low_s`, `cf_J_ArmElboura_s`, `cf_J_ArmLow01_s`, `cf_J_LegKnee_low_s`, `cf_J_LegKnee_back_s`, `cf_J_LegLow01_s` ซ้าย–ขวา) และคืนค่า `restQuaternion` / `restPosition` / `restScale` 100% เมื่อกดรีเซ็ตท่า.
- **ระบบกันทะลุผิว Self-Collision ล่องหน (`src/self-collision.js`, `src/rig-adapter.js`)**:
  - เกราะ Capsule/Sphere ล่องหนผูกติดกระดูกหลัก (ศีรษะ, ลำคอ, หน้าอกซ้าย–ขวา, ลำตัว/เอว/ซี่โครง, สะโพก, ต้นขาซ้าย–ขวา, น่องซ้าย–ขวา) ปรับขนาดอัตโนมัติตามสัดส่วนเมชของทั้ง 2 ร่าง พร้อม Push-out ตามแนว Normal ทันทีขณะจัดท่า (ไม่กระทบ Idle/Transform).
- **สีหน้า 7 อารมณ์ + แปลงร่าง + ถอดส้นสูง (`src/expression-controller.js`, `src/transform-controller.js`, `src/clothing-manager.js`)**:
  - คงระบบปุ่มลอย 7 สีหน้า + หัวเราะ ~4.5 Hz, แปลงร่าง/ถอดหน้ากาก 3 ช่วงอารมณ์ และสลับ `Barefoot_Flat` พร้อม `y = 0` เดิมครบถ้วน.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy: (1) ข้อพับศอก/ต้นแขนและหลังเข่า/โคนน่องไม่ยุบหรือคอดแหว่งเมื่อพับงอในโหมดจัดท่าทั้ง `kead_before.glb` และ `kead_after.glb` และคืนรูปปกติเมื่อกด `🔄 รีเซ็ตท่า`, (2) ระบบ Self-Collision ยังคงกันแขนขาทะลุผิวลำตัวได้ลื่นไหลโดยข้อศอกและหัวเข่าไม่บิดผิดแกน, และ (3) งานเดิมส่วนหัว/หน้ากาก `kead_after`, สีหน้า 7 อารมณ์ และ `Barefoot_Flat` ยังคงสมบูรณ์ 100%.
