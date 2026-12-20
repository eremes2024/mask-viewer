# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: UI/UX Glassmorphism (แคปภาพ/6 มุม/360°, เสื้อผ้าแบบหมุดชี้จุด, สีหน้า 7 อารมณ์ลอยข้างใบหน้า, ท่าทางแบบลากจุดข้อต่อ, ตรวจ/มุม, สไลเดอร์อารมณ์ด้านบน, กล่องข้อความด้านล่าง), อัดวิดีโอ 360° (`src/video-recorder.js`), PBR/SSS, แสง Three-Point Studio, กล้อง 360°, Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Mood 1–100 (`responses.json`) และ Multi-Character Switcher.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและสัดส่วนความสูงจริง (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex) — สเกลอ้างอิงที่ `targetHeight = 1.65 m` (`uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) — `loadCharacterBundle()` แชร์ `normal.uniformScale` เป็น `fixedScale` ให้ร่างหน้ากากเพื่อคงความสูงจริงตามไฟล์ Blender (~`1.81 m` ใส่ส้นสูง / ~`1.76 m` เท้าเปล่า เทียบกับร่างปกติ `1.65 m`).
- **เย็บรอยต่อ UV Seam + Skin Weights อัตโนมัติตอนโหลด GLB (`src/glb-loader.js`)**:
  - `stitchCoincidentSeamVertices()` รวมจุดยอดซ้ำตามแนว UV Seam บน `o_body_cf.001` ให้ใช้ rest position, smooth normal, Top-4 `(skinIndex, skinWeight)` และ morph delta (`Barefoot_Flat`) ชุดเดียวกัน 100%.
- **วัสดุและขอบหน้ากากยางโฟมลาเท็กซ์แบบ The Mask (1994) (`src/material-tuner.js`, `characters.json`)**:
  - `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v12`) ล็อกรูปทรงหน้ากาก (pre-morph stretch + เส้นโค้ง U-curve ใต้คาง + รอยเชื่อมแนวตั้งด้านหลังท้ายทอย `evalBackSeam` + `napeNotch`) และแยก PBR ตาม `maskFactor` (โซนหน้ากาก: `#6fa64a`, `roughness = 0.70`, `metalness = 0.0`, `clearcoat = 0.02`, `specular = 0.32`, `envMapIntensity = 0.30`; โซนผิวเนื้อใต้หน้ากาก: ใช้สี Linear รายจุดรอบวงลำคอ 360° ที่อ่านจาก `o_body_cf.001` UV เก็บเป็น vertex attribute `aBodyNeckColor` 100%, ปิดอิทธิพล `normalMap`/`aoMap`/`roughnessMap` เดิมของ `o_head` และใช้ PBR เดียวกับ `o_body_cf.001`) พร้อมขยายระยะเชื่อม vertex normal รอบรอยต่อลำคอเป็น `7.5 mm` (`weldHeadBodyNeckSeamNormals()`).
  - ซ่อนเมชขนตา `o_eyelashes` (`visible = false`) เฉพาะร่างหน้ากาก `kead_after.glb` โดยคงเมชไว้ในระบบ Morph Target (ร่างปกติ `kead_before.glb` ยังแสดงขนตาปกติ) และคงดวงตาร่างหน้ากาก (`o_eyebase_L/R`, `Mat_After_Eye`) สีแดงสดคมชัด (`roughness = 0.08`, `envMapIntensity = 1.25`).
- **ระบบสีหน้า 7 อารมณ์ + ปุ่มลอยข้างใบหน้าแบบไม่มีเส้นชี้ (`src/expression-controller.js`, `src/rig-adapter.js`, `index.html`, `style.css`, `app.js`)**:
  - ปุ่ม `😊 สีหน้า` ในแถบเมนูด้านขวา (ปิดแผงอื่นอัตโนมัติและซูมกล้องเข้าที่ใบหน้า `focus: 'face'` เมื่อเปิด) แสดงปุ่มลอย 7 ปุ่มซ้าย–ขวาข้างใบหน้าแบบไม่มีเส้นชี้ จำกัดพิกัดใน HUD Safe Area ไม่ซ้อนทับแถบเมนูซ้าย–ขวา: ปกติ, ยิ้ม, หัวเราะ, แลบลิ้น (หลอก), แลบลิ้น (หิวมาก), โกรธ, งอน.
  - สีหน้า `หัวเราะ` เล่นลูปแอนิเมชันจังหวะนุ่มนวล ~4.5 Hz ทั้งใบหน้า (ตาหยียิ้ม + ปาก/กรามขยับพอดี) และร่างกายแบบ Additive (`cf_J_Head`/`cf_J_Neck` และ `cf_J_Spine02`/`cf_J_Spine03`) พร้อม Smooth Lerp คืนท่าเดิมเมื่อเปลี่ยนสีหน้า ใช้ได้ทั้ง 2 ร่าง.
  - ซิงก์ Morph Target จริงข้ามเมช `o_head` (58), `o_eyelashes` (16), `o_tang` (11) และ `o_tooth` (7) ด้วย Smooth Lerp ทั้ง 2 ร่าง; ปุ่ม `ปกติ` หรือการเลื่อนสไลเดอร์ Mood จะคืนค่ากลับไปใช้สีหน้าตาม Mood 1–100.
- **ท่าแปลงร่าง + สีหน้าและส่ายหัวตาม 3 ช่วงอารมณ์ (`src/transform-controller.js`, `src/rig-adapter.js`, `src/expression-controller.js`)**:
  - อารมณ์ไม่ดี (`0–30%`): เริ่มไม่พอใจพร้อมส่ายหัวขัดขืนแรง (`headYawRad` ±15.5°) → กลางเจ็บปวดพอประมาณ → เสร็จยิ้มเบาๆ อย่างเย็นชา.
  - อารมณ์ปานกลาง (`30–80%`): เริ่มตกใจพร้อมส่ายหัวเล็กน้อย (±6.5°) → กลางเจ็บปวดมาก → เสร็จประหลาดใจยิ้มเจ้าเล่ห์.
  - อารมณ์ดีมาก (`80–100%`): เริ่มเฉยๆ เตรียมอดทน → กลางเจ็บปวดแต่เกร็งอดทน → เสร็จยิ้มอย่างยั่วยวน.
- **โหมดถอดส้นสูง/เดินเท้าเปล่าด้วย Morph Target (`src/glb-loader.js`, `src/clothing-manager.js`)**:
  - ซ่อน/แสดง `o_shoes_beasan1` สลับ `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a` ระหว่าง `0.0` / `1.0` พร้อมปรับ `modelRoot.position.y` ระหว่าง `heeledGroundY` และ `barefootGroundY` ให้ฝ่าเท้าแตะพื้น `y = 0` พอดี.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy: (1) ขอบหน้ากากยางสีเขียวมะนาวใต้คางปิดเนื้อสีชมพูมิดโดยไม่ลามลงลำคอ, (2) ปุ่ม `😊 สีหน้า` และปุ่มลอย 7 อารมณ์ข้างใบหน้า (รวมท่าแลบลิ้น 2 ระดับและสีหน้าแปลงร่าง 3 ช่วงอารมณ์), และ (3) โหมดถอดรองเท้าส้นสูง `Barefoot_Flat` + ระดับพื้น `y = 0`.
