# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิมทั้งหมด: งานส่วนหัว/หน้ากาก `kead_after` (ขอบหน้ากากใต้คาง, รอยเชื่อมด้านหลังท้ายทอย, วัสดุหน้ากากยางด้าน, ซ่อน `o_eyelashes`, สีผิวรอยต่อลำคอ `aBodyNeckColor`), ปุ่มสีหน้า 7 อารมณ์ + แอนิเมชันหัวเราะ, `Barefoot_Flat`, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect, แอนิเมชันแปลงร่าง/ถอดหน้ากาก 3 ช่วงอารมณ์, Clothing Toggle, Mood 1–100 (`responses.json`), อัดวิดีโอ 360° (`src/video-recorder.js`), Responsive HUD และ Multi-Character Switcher.
- แยก `boneMap` / `restQuaternion` / `selfCollision` ของแต่ละไฟล์ `.glb` ออกจากกันสมบูรณ์ และล็อกกระดูกนิ้วมือทั้งหมดที่ `restQuaternion` เสมอ.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและสัดส่วนความสูงจริง (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, `targetHeight = 1.65 m`, `uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) ใช้ `normal.uniformScale` เป็น `fixedScale` คงความสูงจริง (~`1.81 m` ส้นสูง / ~`1.76 m` เท้าเปล่า) พร้อม `stitchCoincidentSeamVertices()` เย็บรอยต่อ UV Seam + Skin Weights อัตโนมัติตอนโหลด.
- **วัสดุและขอบหน้ากากยางโฟมลาเท็กซ์ (`src/material-tuner.js`, `characters.json`)**:
  - `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกรูปทรงหน้ากาก + U-curve ใต้คาง + รอยเชื่อมด้านหลังท้ายทอย + ผิวด้าน `#6fa64a` (`roughness = 0.70`) และผิวลำคอ `aBodyNeckColor` 360° + เชื่อม normal รอบรอยต่อ `7.5 mm`, ซ่อน `o_eyelashes` เฉพาะร่างหน้ากาก.
- **ระบบลากจัดท่า 14 จุด + หันข้อมือ/ข้อเท้า + SkeletonHelper ซิงก์ตามสัดส่วนเมช (`src/bone-manipulator.js`, `src/rig-adapter.js`, `index.html`, `style.css`, `app.js`)**:
  - ขยายจุดลากจัดท่าจาก 10 เป็น **14 จุด**: ศีรษะ (`head`), คอ (`neck` → `cf_J_Neck`), อก/ลำตัว (`chest`), สะโพก/เชิงกราน (`hips` → `cf_J_Hips` + `cf_J_Kosi01`), ไหล่ซ้าย–ขวา (`shoulderL/R` → `cf_J_Shoulder_L/R` ล็อกองศาแคบ `[-2.5°, +14.5°]` แนวตั้ง / `[-7°, +8°]` หน้า–หลัง กันไหล่ยุบ), ศอกซ้าย–ขวา, ข้อมือซ้าย–ขวา, เข่าซ้าย–ขวา, ข้อเท้าซ้าย–ขวา.
  - เพิ่มปุ่ม `🔄 หันข้อมือ/ข้อเท้า` ในแถบโหมดจัดท่า (พร้อมคีย์ลัด `Shift`/คลิกขวาบนเดสก์ท็อป) สำหรับหมุนบิด/กระดกข้อมือและหัน/เอียงข้อเท้าโดยตรง.
  - แก้ `localAlignedAnchors` ให้วัดสัดส่วนเมชแยกโซนจริง (แขน, ลำตัว/อก/เอว/สะโพก, ต้นขา, น่อง) และกรองกระดูกเคจกระโปรง/ฟิสิกส์ (`cf_J_Legsk_*`, `cf_J_sk_*`, `cf_J_Vagina_*`, `cf_J_Belly_*`, `cf_J_Siri*`, `cf_J_Mune*`, `neutral_bone`, `*_dam`, `*_s_*`) ออกจาก `createSyncedSkeletonHelper()` เพื่อให้เส้น SkeletonHelper ของทั้ง `kead_before.glb` และ `kead_after.glb` แนบอยู่ในตัวเมชไม่ลอยกว้าง.
- **Anatomical Limits + Twist Distribution (`src/rig-adapter.js`)**:
  - กำหนดเพดานองศากายวิภาคปลอดภัยครบทุกข้อต่อ (คอ, หัว, ลำตัว, สะโพก, ไหล่, ต้นแขน, ศอก `3°–102°`, ข้อมือ, ต้นขา, เข่า `0°–48°`, ข้อเท้า) พร้อม 3D pivot compensation กันเนื้อพับเว้าหรือรอยต่อฉีก.
  - กระจายแรงบิด (Twist Distribution ~42–46%) ไปยังกระดูก Roll จริงในริก: แขนท่อนล่าง (`cf_J_ArmLow01_Roll` / `cf_J_ArmLow02_dam_L/R` + `cf_J_Hand_Wrist_dam_L/R`), ต้นแขน (`cf_J_ArmUp01_Roll` / `cf_J_ArmUp01_dam_L/R` + `cf_J_ArmUp02_dam_L/R`) และหน้าแข้ง/ข้อเท้า (`cf_J_LegLowRoll_L/R`) ลดอาการเนื้อบิดเกลียวคอดแหว่ง.
- **ระบบกันทะลุผิว Self-Collision ล่องหน (`src/self-collision.js`, `src/rig-adapter.js`)**:
  - สร้างเกราะ Collider ล่องหน (Capsule/Sphere) ผูกติดกับกระดูกจริงของแต่ละร่าง: ศีรษะ (`head`), ลำคอ (`neck`), หน้าอกซ้าย–ขวา (`chestL/R`), ลำตัว/เอว/ซี่โครง (`torso`, `ribL/R`), สะโพก (`pelvis`), ต้นขาซ้าย–ขวา (`thighL/R`) และน่องซ้าย–ขวา (`calfL/R`) ปรับขนาดอัตโนมัติตามสัดส่วนเมชของ `kead_before.glb` และ `kead_after.glb`.
  - ขณะลากจัดท่า เช็กชนจุดศอก กึ่งกลางแขนท่อนล่าง ฝ่ามือ/ข้อมือ เข่า และข้อเท้า พร้อมดันออก (Push-out) ตามแนว Normal ของผิว Collider ทันที + ชะลอแรงลากเข้าในตัว เพื่อให้มือ/แขนวางแนบผิวได้โดยไม่จมทะลุ (ทำงานเฉพาะโหมดจัดท่า ไม่กระทบ Idle/Transform).
- **สีหน้า 7 อารมณ์ + แปลงร่าง + ถอดส้นสูง (`src/expression-controller.js`, `src/transform-controller.js`, `src/clothing-manager.js`)**:
  - คงระบบปุ่มลอย 7 สีหน้า + หัวเราะ ~4.5 Hz, แปลงร่าง/ถอดหน้ากาก 3 ช่วงอารมณ์ และสลับ `Barefoot_Flat` พร้อม `y = 0` เดิมครบถ้วน.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy: (1) โหมดลากจัดท่า 14 จุด + ปุ่ม `🔄 หันข้อมือ/ข้อเท้า` พร้อมการกระจายแรงบิด Roll และระบบกันแขนขาทะลุผิวลำตัวทั้ง `kead_before.glb` และ `kead_after.glb`, (2) เส้น `🦴 กระดูก AI` (SkeletonHelper) ของ `kead_after.glb` แนบอยู่ในสัดส่วนเมชไม่ลอยกว้าง, และ (3) งานเดิมส่วนหัว/หน้ากาก `kead_after`, สีหน้า 7 อารมณ์ และ `Barefoot_Flat` ยังคงสมบูรณ์ 100%.
