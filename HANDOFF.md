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
- **Dynamic Bone-Axis Twist + Strict 1-Axis Hinge + Tuned Corrective Volume Preservation (`src/rig-adapter.js`, `src/self-collision.js`)**:
  - คำนวณ `localBoneAxis`, `localBendAxis` และ `localBendDepthAxis` แบบไดนามิกจากเวกเตอร์กระดูกแม่→ลูกใน rest pose ของแต่ละชิ้นทั้ง `_L` และ `_R` (ไม่ฮาร์ดโค้ดแกน X/Y/Z) พร้อมกลับขั้ว supination/limits ของแขนซ้าย–ขวาให้สมมาตร.
  - บังคับ `cf_J_ArmLow01_L/R` (ศอก `3°–102°`) และ `cf_J_LegLow01_L/R` (เข่า `0°–48°`) เป็นบานพับแกนเดียวแท้ (0° twist / 0° sideways tilt ทั้งระหว่างจัดท่าและระหว่าง Self-Collision push-out ผ่าน `applyHingePushOut`).
  - กระจายแรงบิดแบบไล่ระดับและจำกัดเพดานปลอดภัย: ต้นแขน (`cf_J_ArmUp01_dam` 58% คลิป ±20° → `ArmUp02_dam` 82% คลิป ±10° → `ArmUp03_dam` 100% ไร้รอยต่อเหนือศอก), แขนท่อนล่าง (`ArmLow01` 0% → `ArmLow02_dam` +45% คลิป ±32° → `Hand_Wrist_dam` +75% คลิป ±48° → `Hand` 100%), ต้นขา (`LegUp01/02/03` 42%/70%/90%→100%) และหน้าแข้ง (`LegLowRoll` 45% → `Foot01` 100%).
  - กระดูกเสริมข้อศอก (`cf_J_ArmElbo_dam_01` Half-Angle Follow 48% + leaf `cf_J_ArmElbo_low_s`, `cf_J_ArmElboura_s`, `cf_J_ArmLow01_s` สเกลเฉพาะแกนตั้งฉาก ≤ `1.062`, ไม่ดันตำแหน่งและไม่หมุน `ArmElboura_dam` รอบแกนศอก) ป้องกันอาการแขนบิดคอดแหว่ง.
  - กระดูกเสริมหัวเข่า: ลดการดันตำแหน่งและการขยายสเกลหน้าเข่า (`cf_J_LegKnee_low_s`: push `2.5 mm`, scale ≤ `1.024` ลดลง ~65%) ป้องกันลูกสะบ้าแหลมบน `kead_after.glb` และจูนหลังเข่า (`cf_J_LegKnee_back` 30% mid-pivot + `cf_J_LegKnee_back_s` / `cf_J_LegLow01_s` ปรับ `backFillMult` ตามร่าง `normal: 1.14` / `mask: 0.96`) เติมเนื้อหลังเข่า `kead_before.glb` ให้โค้งเต็มไม่ปูด; กดรีเซ็ตท่าคืน `restQuaternion` / `restPosition` / `restScale` ครบ 100%.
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
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy: (1) แขนและข้อศอกซ้าย–ขวาไม่บิดคอด/แหว่งเหนือศอกเมื่อจัดท่าและหันข้อมือ, (2) หน้าเข่า `kead_after.glb` โค้งมนไม่แหลม และหลังเข่า `kead_before.glb` เต็มขึ้นไม่บุ๋มเมื่อพับเข่า พร้อมคืนค่าปกติ 100% เมื่อกด `🔄 รีเซ็ตท่า`, และ (3) Self-Collision กับระบบเดิมทั้งหมด (หน้ากาก `kead_after`, 7 สีหน้า, `Barefoot_Flat`) ยังทำงานครบสมบูรณ์.
