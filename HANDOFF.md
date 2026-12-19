# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: UI/UX Glassmorphism ใหม่ (แคปภาพ/6 มุม/360°, เสื้อผ้าแบบหมุดชี้จุด, ท่าทางแบบลากจุดข้อต่อ, ตรวจ/มุม, สไลเดอร์อารมณ์ด้านบน, กล่องข้อความด้านล่าง), อัดวิดีโอ 360° (`src/video-recorder.js`), PBR/SSS, แสง Three-Point Studio, กล้อง 360°, Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Mood 1–100 (`responses.json`) และ Multi-Character Switcher.

## 2. สเปกปัจจุบัน
- **โมเดลหลักใหม่ (`characters.json`, `src/characters-config.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`).
- **ระบบกระดูกจริง 3D Socket Pivots + ท่า Idle ธรรมชาติ (`src/rig-adapter.js`, `src/material-tuner.js`, `app.js`)**:
  - แก้ปัญหารอยขาด/ร่องเว้าที่หัวไหล่และรักแร้ของทั้ง `kead_before.glb` และ `kead_after.glb`:
    - วัดช่วงเบ้าไหล่จริง (`shoulderSocketY`, `shoulderSocketAbsX`) จากแถบหัวไหล่ของเมชตัวละคร (`measureRestMeshLandmarks`) และใช้ `computeBone3DPivotLocal` ชดเชยจุดหมุนแบบ 3 มิติ (ทั้งแกน X และ Y) ให้กระดูกไหปลาร้า (`cf_J_Shoulder_L/R`), ต้นแขน (`cf_J_ArmUp00_L/R`), ข้อศอก (`cf_J_ArmLow01_L/R`), กระดูกสันหลัง (`hips`, `spine01..03`), คอ/ศีรษะ (`neck`, `head`) และสะโพก/เข่า (`upperLeg`, `lowerLeg`).
    - แบ่งมุมเอาแขนลงอย่างสมดุล (`shoulderShareDeg: 11°` บนไหปลาร้า + `~62.5°` บนต้นแขน, รวม `targetAngleFromDownDeg: 16.5°`) พร้อม `armForwardDeg: 3.5°`, `elbowForwardBendDeg: 16°`, `forearmInwardDeg: 4.5°` และ `wristRelaxDeg: 5°` (ล็อกนิ้วมือและ `*_s_*`/`*_dam_*` 100%) ให้ท่า Idle ดูผ่อนคลายธรรมชาติและลดแรงดึงผิวหัวไหล่กว่า 2 เท่า.
    - ปรับขอบเขตการลากข้อต่อ (`USER_POSE_LIMITS`) ให้ปลอดภัยไม่เกิดรอยพับเว้าที่รักแร้ สะโพก เอว และคอ.
  - โหมด `🦴 กระดูก AI` ใช้ `createSyncedSkeletonHelper()` ซิงก์ transform/scale ของกระดูกจริงทุกชิ้นตรงกับเมชจริงทุกเฟรม และดวงตาธรรมชาติร่างปกติซิงก์ `uHeadDeltaInv` ตาม `cf_J_Head`.
- **โหมดถอดส้นสูง/เดินเท้าเปล่าด้วย Morph Target (`src/glb-loader.js`, `src/clothing-manager.js`, `src/expression-controller.js`)**:
  - `normalizeScaleAndGround` วัดระดับพื้น `heeledGroundY` และ `barefootGroundY` (ตอน `"Barefoot_Flat" = 1.0`) จากจุดยอดต่ำสุดจริงโดยไม่หมุนกระดูกข้อเท้า.
  - การสลับรองเท้า `o_shoes_beasan1` (ทั้งหมุดเดี่ยว, `✨ ใส่หมด`, `🔓 ถอดหมด`) ซิงก์ `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a` พร้อมปรับ `modelRoot.position.y` ทันที และ `src/expression-controller.js` เว้นไม่แตะ `"Barefoot_Flat"`.
- **หมุดเสื้อผ้า 3D Callout ตรงชื่อเมชจริง (`src/clothing-manager.js`, `app.js`)**:
  - `kead_before.glb` (8 หมุด): แว่นตา, นาฬิกา/เครื่องประดับ, บรา, เสื้อตัวบน, กางเกงชั้นใน, กระโปรง/ท่อนล่าง, ถุงน่อง, รองเท้า.
  - `kead_after.glb` (5 หมุด): เสื้อตัวบน (เกาะอก), กระโปรง/ท่อนล่าง, เล็บยาว (`o_gloves_longnails`), ถุงน่อง, รองเท้า — ซ่อนหมุดที่ไม่มีเมชในร่างนั้นอัตโนมัติ.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันหลัง Cloudflare Pages deploy: รอยขาด/ร่องดำที่หัวไหล่และรักแร้หายไปในทั้ง `kead_before.glb` และ `kead_after.glb`, ท่า Idle บ่าลาดและแขนผ่อนคลายธรรมชาติขึ้น, และการลากจุดข้อต่อทุกจุด (แขน/มือ/ศีรษะ/ลำตัว/ขา) ไม่เกิดเนื้อเว้าแหว่ง.
