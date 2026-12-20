# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิมทั้งหมด: งานส่วนหัว/หน้ากาก `kead_after` (`buildMaskHeadMaterial` ถูกล็อกห้ามแก้ทับ — ขอบหน้ากากใต้คาง, รอยเชื่อมด้านหลังท้ายทอย, วัสดุหน้ากากยางด้าน, ซ่อน `o_eyelashes`, สีผิวรอยต่อลำคอ `aBodyNeckColor`), ปุ่มสีหน้า 7 อารมณ์ + แอนิเมชันหัวเราะ, `Barefoot_Flat`, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect, Clothing Toggle, Mood 1–100 (`responses.json`), อัดวิดีโอ 360° (`src/video-recorder.js`), Responsive HUD และ Multi-Character Switcher.
- แยก `boneMap` / `restQuaternion` / `restScale` / `selfCollision` / corrective drivers ของแต่ละไฟล์ `.glb` ออกจากกันสมบูรณ์ และล็อกกระดูกนิ้วมือทั้งหมดที่ `restQuaternion` เสมอ.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและการทำความสะอาด Skinning ตอนโหลด (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, `targetHeight = 1.65 m`, `uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) ใช้ `normal.uniformScale` เป็น `fixedScale` คงความสูงจริง (~`1.81 m` ส้นสูง / ~`1.76 m` เท้าเปล่า).
  - `stitchCoincidentSeamVertices()` + `sanitizeCrossLegSkinWeights()` ทำความสะอาด UV Seam และน้ำหนักข้ามขาทั้ง 2 ร่างแล้ว.
- **วัสดุและ Shader หน้ากาก (`src/material-tuner.js`, `characters.json`)**:
  - `kead_after` (`mask`): `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกสมบูรณ์ (ยางด้าน `#6fa64a`, `roughness = 0.70`, U-curve ใต้คาง, รอยเชื่อมหลังท้ายทอย, ซ่อน `o_eyelashes`, สีผิวลำคอ `aBodyNeckColor`).
  - `kead_before` (`normal`): `buildNormalHeadTransformMaterial` (`uWrapProgress` 0→1 ไล่จากแนวหน้า→หน้าผาก→ขมับ/ใบหู→รอยเชื่อมท้ายทอย, `uWoodToRubber` 0→1 เปลี่ยนลายไม้เป็นยางสีเขียวมะนาวผิวด้าน), `uEyeRedMix` เปลี่ยนม่านตาเป็นสีแดงสด, `applyNormalHairTransformShader` ยุบ/เฟดผมส่วนหัวตาม `uWrapProgress` และเฟดหางม้า (`uPonytailFade`) นุ่มนวล.
  - `setClippingPlanes(planes)` ผูก/ล้าง Three.js Local Clipping Planes บนทุกเมชและทุก Material ของทั้ง 2 ร่าง (รวม `o_head`, `o_eyebase_L/R`, `o_tooth`, `o_tang`, ผม, เสื้อผ้า, รองเท้า) โดยคงเมชตัวละครหลักแบบทึบ 100% ตลอดการเปลี่ยนร่าง (ไม่มี Opacity Cross-Fade ที่ทำให้ลูกตาทะลุหรือเงาซ้อน).
- **ระบบสวมหน้ากากและแปลงร่างแบบหนัง The Mask (1994) (`index.html`, `style.css`, `app.js`, `src/transform-controller.js`, `src/rig-adapter.js`)**:
  - **ถามยืนยันในแชตก่อนสวม**: กดปุ่มหน้ากากในร่างปกติจะแสดงคำถามยืนยันใน `#speech-box` พร้อม 3 ปุ่มคลิกได้ (`สวม (ค่อย ๆ ขยายร่าง)`, `สวม (พายุแบบในหนัง)`, `ยังก่อน`).
  - **จังหวะที่ 1–4 (ใช้ร่วมกันทั้ง 2 โหมด)**: ยกสองมือถือหน้ากากไม้ลายตรง Shader เข้าชิดใบหน้า → ดูดติดใบหน้าพร้อมซ่อนแว่นตา + Zero-Pop Handoff เข้าสู่ `o_head` → สองมือจับชิดขอบแก้ม/แนวกรามของหน้ากากไม้พยายามแกะ 3 จังหวะพร้อมหัว/คอ/ลำตัวโยก และก้าวเซถอยหลังจริงตามแกน `-Z` (~`0.24 m` 2 ก้าว) พร้อม **Per-frame Ground Clamp (`y = 0`)** ล็อกฝ่าเท้าข้างรับน้ำหนักติดพื้นเวทีและซิงค์เงาพื้น `contactShadowMesh` ทุกเฟรม → หน้ากากไม้แผ่นเดียวงอกคลุมศีรษะบรรจบรอยเชื่อมท้ายทอยพร้อมผมหัวเฟดหลบและหางม้าเฟดจางนุ่มนวล.
  - **จังหวะที่ 5 โหมด A (`slow` — ค่อย ๆ ขยายร่าง)**: เฟดไม้→ยางเขียวมะนาว + ตาแดง + ขยายสัดส่วนกระดูกบน `kead_before` (`cf_J_Mune*`, `cf_J_Kosi*`/`cf_J_Siri*`/`cf_J_LegUp01_s*`, `modelRoot.scale.y`) พร้อมเคลื่อนกลับจุดกึ่งกลางเวทีและซิงค์ตำแหน่ง/ท่าโพสกับ `kead_after` 100% → **Solid Clipping-Plane Wipe** (`renderer.localClippingEnabled = true`) รูดแบบทึบ 100% จากบนลงล่าง (`1.96 m -> -0.04 m`) โดยมีวงแหวนแสงสีเขียวสว่างจ้า (`createWipeRingEffect`) วิ่งพาดระดับ `wipeY` ซ่อนรอยต่อ → เมื่อรูดพ้นพื้นจึงซ่อน `kead_before`, ล้าง `clippingPlanes` เป็น `null`, คืน `restScale` ของ `kead_before` และจบด้วยท่าโพส `kead_after` สมบูรณ์.
  - **จังหวะที่ 5 โหมด B (`tornado` — พายุแบบในหนัง)**: เฟดไม้→ยางเขียวมะนาว + ตาแดง → หมุนตัวความเร็วสูงรอบแกน Y (`5` รอบเต็ม) พร้อมกรวยพายุหมุนสีเขียว + วงแหวนลม + อนุภาค → สลับเป็น `kead_after` กลางจังหวะหมุนเร็วสุด → ชะลอหยุดเผยท่าโพสจบอย่างมั่นใจ.
  - **ถอดหน้ากาก**: คืนค่าร่าง `kead_before` (`resetAllTransformVisuals()`) สะอาด 100%.
- **ระบบลากจัดท่า 14 จุด + Self-Collision + Corrective Volume Preservation (`src/bone-manipulator.js`, `src/rig-adapter.js`, `src/self-collision.js`)**:
  - คงระบบเดิมครบ 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- แก้บั๊กโหมดที่ 1 (Slow Morph) ทั้ง 3 จุด (Grounded 2-step backward stagger + tight mask grip, ยกเลิก Opacity Cross-Fade, เปลี่ยนเป็น Solid Clipping-Plane Wipe แบบทึบพร้อมวงแหวนแสงสีเขียว) ผ่านการตรวจ Syntax (`node --check`) และ push ขึ้น `main` แล้ว รอผู้ใช้ทดสอบบนหน้าเว็บจริงหลัง Cloudflare Pages deploy.
