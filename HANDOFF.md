# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิมทั้งหมด: งานส่วนหัว/หน้ากาก `kead_after` (`buildMaskHeadMaterial` ถูกล็อกห้ามแก้ทับ — ขอบหน้ากากใต้คาง, รอยเชื่อมด้านหลังท้ายทอย, วัสดุหน้ากากยางด้าน, ซ่อน `o_eyelashes`, สีผิวรอยต่อลำคอ `aBodyNeckColor`), ปุ่มสีหน้า 7 อารมณ์ + แอนิเมชันหัวเราะ, `Barefoot_Flat`, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.
- แยก `boneMap` / `restQuaternion` / `restScale` / `selfCollision` / corrective drivers ของแต่ละไฟล์ `.glb` ออกจากกันสมบูรณ์ และล็อกกระดูกนิ้วมือทั้งหมดที่ `restQuaternion` เสมอ.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและการทำความสะอาด Skinning ตอนโหลด (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, `targetHeight = 1.65 m`, `uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) ใช้ `normal.uniformScale` เป็น `fixedScale` คงความสูงจริง (~`1.81 m` ส้นสูง / ~`1.76 m` เท้าเปล่า).
  - `stitchCoincidentSeamVertices()` + `sanitizeCrossLegSkinWeights()` ทำความสะอาด UV Seam และน้ำหนักข้ามขาทั้ง 2 ร่างแล้ว.
- **วัสดุและ Shader หน้ากาก (`src/material-tuner.js`, `characters.json`)**:
  - `kead_after` (`mask`): `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกสมบูรณ์ (ยางด้าน `#6fa64a`, `roughness = 0.70`, U-curve ใต้คาง, รอยเชื่อมหลังท้ายทอย, ซ่อน `o_eyelashes`, สีผิวลำคอ `aBodyNeckColor`).
  - `kead_before` (`normal`): `buildNormalHeadTransformMaterial` (`uWrapProgress` 0→1 ไล่จากแนวหน้า→หน้าผาก→ขมับ/ใบหู→รอยเชื่อมท้ายทอย, `uWoodToRubber` 0→1 เปลี่ยนลายไม้เป็นยางสีเขียวมะนาวผิวด้าน), `uEyeRedMix` เปลี่ยนม่านตาเป็นสีแดงสด, `applyNormalHairTransformShader` ยุบ/เฟดผมส่วนหัวตาม `uWrapProgress` และเฟดหางม้า (`uPonytailFade`) นุ่มนวล.
- **ระบบสวมหน้ากากแบบเดียว + พายุหมุนฟ้าแลบวิ่งวนรอบเวที (`index.html`, `style.css`, `app.js`, `src/transform-controller.js`, `src/rig-adapter.js`)**:
  - **ถามยืนยันในแชต 2 ปุ่ม**: กดปุ่มหน้ากากในร่างปกติจะแสดงคำถามยืนยันใน `#speech-box` พร้อม 2 ปุ่ม (`🌿 สวมหน้ากาก` / `ยังก่อน`) ไม่มีตัวเลือกแยกโหมด.
  - **ลำดับการสวมหน้ากากมาตรฐาน (~9.25 วินาที, 100% Opaque ไม่มีเงาซ้อน)**:
    1. ยกสองมือถือหน้ากากไม้ชิดหน้า → ดูดติดใบหน้าพร้อมซ่อนแว่นตา + Zero-Pop Handoff เข้าสู่ `o_head`.
    2. **True Grounded 2-Step Backward Stagger**: สองมือจับชิดขอบแก้ม/แนวกรามของหน้ากากไม้พยายามแกะ 3 จังหวะพร้อมหัว/คอ/ลำตัวโยก และก้าวเซถอยหลังสลับเท้า 2 ก้าว (`~0.23 m` ตาม `-Z`, ลด `cf_J_Hips.position.y` ตามมุมเข่า) + **Skinned Sole Ground-Lock** (`measureLowestFootWorldY()`) วัดจุดยอดฝ่าเท้า/พื้นรองเท้าจริงใน world space ล็อกติดพื้น `y = 0.000` และซิงค์ `contactShadowMesh` ทุกเฟรม.
    3. หน้ากากไม้แผ่นเดียวงอกคลุมศีรษะบรรจบรอยเชื่อมท้ายทอย (ผมหัวเฟดหลบ + หางม้าเฟดจางนุ่มนวล) → เฟดเปลี่ยนเป็นยางสีเขียวมะนาวผิวด้าน + ตาสีแดงสด + ขยายสัดส่วนร่างช่วงสั้น (~1.0s).
    4. **Roaming Lightning Tornado**: ระเบิดกรวยพายุหมุนสีเขียว + วงแหวนลม + วงลมฝุ่นฐานพื้น + อนุภาค + สายฟ้าแลบ 3D Jagged Lightning Bolts (`createLightningBoltsEffect`) และ `PointLight` กะพริบ หมุนความเร็วสูง (`6` รอบ) โฉบวนเป็นเลข 8 รอบแท่นเวที (รัศมี `~0.62 m`, ติดพื้น `y = 0`) สลับเป็น `kead_after.glb` กลางจุดหมุนเร็วสุดและแสงฟ้าแลบ แล้วโค้งกลับจุดศูนย์กลาง `(0, 0)` สลายพายุเผยท่าโพสจบมั่นใจ (~0.8s) ก่อนคลายเข้า Mask Idle.
  - **ถอดหน้ากาก**: คืนค่าร่าง `kead_before.glb` กลับ `(0, 0)` ติดพื้นสะอาด 100%.
- **ระบบบันทึกภาพและวิดีโอ (`src/video-recorder.js`, `index.html`, `style.css`, `app.js`)**:
  - แถบซ้ายมี 4 ปุ่มเท่ากันใน Safe Area: `แคปภาพ` (.png), `6 มุม` (ตาราง 3×2), `360°` (`createAuto360Recorder` หมุนอัตโนมัติ 1 รอบ), และ **`อัดคลิป`** (`createFreeCameraRecorder` อัดมุมกล้องปัจจุบันโดยไม่หมุนกล้องอัตโนมัติ ซ้อนพื้นหลังสตูดิโอสีเข้ม แสดงจุดแดงกะพริบ + เวลา `MM:SS` ล็อกไม่ชนกับปุ่ม `360°` สูงสุด 60 วินาที ดาวน์โหลด `*_clip_*.mp4/.webm`).
- **ระบบลากจัดท่า 14 จุด + Self-Collision + Corrective Volume Preservation (`src/bone-manipulator.js`, `src/rig-adapter.js`, `src/self-collision.js`)**:
  - คงระบบเดิมครบ 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- อัปเกรด True Grounded Backward Stagger (วัดฝ่าเท้า/พื้นรองเท้าจริงติด `y = 0.000`), รวมระบบสวมหน้ากากเหลือรูปแบบเดียวปิดท้ายด้วย Roaming Lightning Tornado วิ่งวนเลข 8 รอบเวที, และเพิ่มปุ่ม `อัดคลิป` แบบไม่หมุนกล้องพร้อมซ้อนพื้นหลังสตูดิโอ ผ่านการตรวจ Syntax (`node --check`) และ push ขึ้น `main` แล้ว รอผู้ใช้ทดสอบจริงบนหน้าเว็บ.
