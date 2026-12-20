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
- **วัสดุและ Shader หน้ากาก + ตัดผมซิงก์กับหน้ากากไม้ (`src/material-tuner.js`, `characters.json`)**:
  - `kead_after` (`mask`): `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกสมบูรณ์.
  - `kead_before` (`normal`): `buildNormalHeadTransformMaterial` (`uWrapProgress` 0→1, `uWoodToRubber` 0→1), `uEyeRedMix` เปลี่ยนม่านตาเป็นสีแดงสด, และ `applyNormalHairTransformShader` ใช้พิกัด pre-skinned `position` (แก้บั๊ก double-skinning) ตัดผมหน้าม้าและผมคลุมศีรษะด้วย `discard` นำขอบหน้ากากไม้ตั้งแต่เฟรมแรกที่ดูดติดหน้า (ไม่ดีดโผล่กลับมา) และเฟดหางม้า (`uPonytailFade`) นุ่มนวลในช่วงครึ่งหลังของการคลุม.
- **ระบบสวมหน้ากากแบบเดียว + พายุหมุนฟ้าแลบวิ่งวนรอบเวที (`index.html`, `style.css`, `app.js`, `src/transform-controller.js`, `src/rig-adapter.js`)**:
  - **ถามยืนยันในแชต 2 ปุ่ม**: `🌿 สวมหน้ากาก` / `ยังก่อน`.
  - **ลำดับการสวมหน้ากากมาตรฐาน (~11.55 วินาที, กล้องอยู่นิ่ง, 100% Opaque)**:
    1. ยกสองมือถือหน้ากากไม้ชิดหน้า → ดูดติดใบหน้าพร้อมซ่อนแว่นตา + Zero-Pop Handoff (หน้าม้าถูกตัดหลบใต้ไม้ทันที).
    2. **Slow Wood Creep (5.0s) + Continuous High-Reach Struggle + Long 3-Step Grounded Stagger (`0 -> -0.66 m`)**: ห้ามปล่อยแขนตก A-Pose — สองมือยกค้างและไต่ระดับสูงขึ้นตามแนวขอบไม้ (`armReachHigh` / `armReachBack`: 0–30% แก้ม/กราม → 30–65% หน้าผาก/ขมับ/ใบหู → 65–100% กระหม่อม/หลังหู/ท้ายทอย, คุมไหล่ไม่ยุบและล็อกนิ้วมือ 100%) พร้อมก้าวเซถอยหลังสลับเท้า 3 ก้าว (`~0.66 m` ตาม `-Z`, เท้าหลักปักพื้น เท้าก้าวถอยเรี่ยพื้น, ลด `cf_J_Hips.position.y` ตามมุมเข่า) โดยไม่ไถลกลับกลางเวทีก่อนเข้าพายุ.
    3. เปลี่ยนเป็นยางสีเขียวมะนาวผิวด้าน + ตาแดง + ขยายสัดส่วนร่างสั้น ๆ (~`0.9s`) ณ จุดที่เซถอยหลัง (`z = -0.66 m`) แล้วระเบิด **Roaming Lightning Tornado** (กรวยพายุสีเขียว + วงแหวนลม + วงลมฝุ่นพื้น + สายฟ้า 3D Jagged Lightning Bolts + `PointLight` กะพริบ) หมุน `6` รอบโฉบวนเป็นเลข 8 จาก `(0, -0.66)` กลับมาหยุด `(0, 0)` สลับเป็น `kead_after.glb` กลางจุดหมุนเร็วสุดและแสงฟ้าแลบ.
    4. **Balanced Grounded Finishing Pose (~`0.9s`)**: จบด้วยท่าโพสสมดุลเท้าทั้งสองข้างติดพื้น `y = 0.000` แน่นสนิท (`hipRollRad = 0`) แล้วคลายเข้า Mask Idle.
- **ระบบวางเท้าติดพื้นทุกเฟรม (`groundModelToFloor` / `groundActiveModelToFloor` ใน `src/rig-adapter.js`, `app.js`)**:
  - วัดจุดยอดฝ่าเท้า/พื้นรองเท้าจริง (`collectSoleSamples` / `measureLowestFootWorldY`) ของเมชรองเท้าที่มองเห็น (`o_shoes_beasan1` / `o_shoes_cmsneak1`) หรือฝ่าเท้าเมื่อถอดรองเท้า (`Barefoot_Flat`) ล็อกจุดต่ำสุดแตะ `y = 0.000` ทุกเฟรมทั้ง Idle, ปุ่มท่าทาง, ท่าจบพายุ, ระหว่างเซถอยหลัง และตอนสลับเสื้อผ้า/รองเท้า พร้อมซิงค์เงาพื้น `contactShadowMesh`.
- **ระบบบันทึกภาพและวิดีโอ (`src/video-recorder.js`, `index.html`, `style.css`, `app.js`)**:
  - แถบซ้าย 4 ปุ่ม: `แคปภาพ`, `6 มุม`, `360°`, และ **`อัดคลิป`** (`createFreeCameraRecorder` อัดมุมกล้องปัจจุบันไม่หมุนกล้องอัตโนมัติ ซ้อนพื้นหลังสตูดิโอสีเข้ม จุดแดงกะพริบ + `MM:SS` ล็อกไม่ชน `360°` สูงสุด 60 วิ).
- **ระบบลากจัดท่า 14 จุด + Self-Collision + Corrective Volume Preservation (`src/bone-manipulator.js`, `src/rig-adapter.js`, `src/self-collision.js`)**:
  - คงระบบเดิมครบ 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- แก้ครบทั้ง 4 จุดจากคลิปผลลัพธ์ (แก้ผมหน้าม้าทะลุหน้ากากไม้ด้วย pre-skinned hair shader, ยืดไม้คลุมช้า 5.0 วิ + มือยกสูงไต่ยื้อตลอดช่วง, ก้าวเซถอยหลัง 3 ก้าว 0.66 ม. ติดพื้น + ระเบิดพายุจากจุดที่ถอยเลย, และ Universal Grounding `groundModelToFloor()` ติดพื้น `y = 0.000` ทั้ง `kead_before` และ `kead_after` ในทุกท่า) ตรวจ Syntax (`node --check`) ผ่านและ push ขึ้น `main` แล้ว รอผู้ใช้ทดสอบคลิปจริงบนหน้าเว็บ.
