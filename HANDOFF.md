# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นกรณีผู้ใช้สั่ง `/browser` เอง) — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: UI/UX Glassmorphism ใหม่ (แคปภาพ/6 มุม/360°, เสื้อผ้าแบบหมุดชี้จุด, ท่าทางแบบลากจุดข้อต่อ, ตรวจ/มุม, สไลเดอร์อารมณ์ด้านบน, กล่องข้อความด้านล่าง), อัดวิดีโอ 360° (`src/video-recorder.js`), PBR/SSS, แสง Three-Point Studio, กล้อง 360°, Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Mood 1–100 (`responses.json`) และ Multi-Character Switcher.

## 2. สเปกปัจจุบัน
- **โมเดลหลักและสัดส่วนความสูงจริง (`characters.json`, `src/characters-config.js`, `src/glb-loader.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex) — สเกลอ้างอิงที่ `targetHeight = 1.65 m` (`uniformScale ≈ 11.94`).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`) — `loadCharacterBundle()` โหลดทั้ง 2 GLB พร้อมกันแบบขนานแล้วแชร์ `normal.uniformScale` เป็น `fixedScale` ให้ร่างหน้ากาก (ตรวจช่วงอัตราส่วน `[0.65, 1.55]`) เพื่อคงความสูงจริงตามไฟล์ Blender (~`1.81 m` ใส่ส้นสูง / ~`1.76 m` เท้าเปล่า เทียบกับร่างปกติ `1.65 m`) และขนาดศีรษะสมส่วนเท่ากันทั้ง 2 ร่าง.
- **เย็บรอยต่อ UV Seam + Skin Weights อัตโนมัติตอนโหลด GLB (`src/glb-loader.js`)**:
  - `stitchCoincidentSeamVertices()` ทำงานก่อน `normalizeScaleAndGround()` และ `createRigAdapter()` เพื่อรวมจุดยอดซ้ำตามแนว UV Seam บน `o_body_cf.001` ให้ใช้ rest position, smooth normal, Top-4 `(skinIndex, skinWeight)` และ morph delta (`Barefoot_Flat`) ชุดเดียวกัน 100% โดยไม่ทำลาย UV map.
- **ระบบกระดูกจริง 3D Socket Pivots + แขน/ศอก/ข้อมือ + ท่าหยิบหน้ากาก (`src/rig-adapter.js`, `src/transform-controller.js`, `app.js`)**:
  - คำนวณ 3D pivot จริงตรงกลางเมช (X/Y/Z) ให้ครบทั้งแนวแขนและลำตัว: ไหปลาร้า (`cf_J_Shoulder_L/R`), เบ้าหัวไหล่ (`cf_J_ArmUp00_L/R`), ศอก (`cf_J_ArmLow01_L/R`), ท่อนแขนกลาง (`cf_J_ArmLow02_dam_L/R`), ข้อมือ (`cf_J_Hand_L/R`), กระดูกสันหลัง (`hips`, `spine01..03`), คอ/ศีรษะ (`neck`, `head`) และขา/ข้อเท้า (`upperLeg`, `lowerLeg`, `foot`).
  - แก้ข้อมืองอเป็นตัว S/หลุดแนวและศอกหักแหลม: ใส่ `handPivotOffsetLocal` + `applyBonePivotCompensation` บน `cf_J_Hand_L/R`, ใช้แกนจริง (`localHandRollAxis`, `localHandFlexAxis`, `localHandUlnarAxis`) แทน `basis.right`, แบ่งการหมุนคว่ำ/หงายแขนท่อนล่าง (`55%` ที่ `cf_J_ArmLow01` + `45%` ที่ `cf_J_ArmLow02_dam` และ `cf_J_Hand`), และคุมมุมศอกไม่เกิน `92°` (และลากเองไม่เกิน `78°`).
  - แยกท่า `armMode: 'mask'` (ตอนหยิบหน้ากากใส่/ถอด: ยกมือขวาขึ้นหน้าใบหน้า หันฝ่ามือ `-Z` เข้าหาหน้า ศอกไม่ติดอก) ออกจาก `armMode: 'wave'` (`pose_wave`: โบกมือข้างศีรษะ หันฝ่ามือ `+Z` ออกหากล้อง) พร้อมผูกหน้ากากไม้ไว้ที่จุดกลางฝ่ามือจริง (`palmLocalAnchor` บน `cf_J_Hand_R`) และหมุนมุมหน้ากากให้ค่อยๆ รับแนวหน้าใน `src/transform-controller.js`.
  - โหมด `🦴 กระดูก AI` ใช้ `createSyncedSkeletonHelper()` ซิงก์ transform/scale ของกระดูกจริงตรงกับเมชจริงทุกเฟรม และดวงตาธรรมชาติร่างปกติซิงก์ `uHeadDeltaInv` ตาม `cf_J_Head`.
- **วัสดุร่างหน้ากาก (`src/material-tuner.js`)**:
  - `buildMaskHeadMaterial` (`glb-green-rubber-mask-jawcut-v3`) ใช้สี texture จริงของ `Mat_After_Head` (`uHasHeadMap = 1.0`) ใต้แนวกราม ปิด green `sheen` (`0.0`) ให้สีผิวคอ/ใต้คางกลืนกับ `Mat_After_Body` บน `o_body_cf.001`.
  - ดวงตาร่างหน้ากาก (`o_eyebase_L/R`, `Mat_After_Eye`) ใช้ตัวคูณสีขาว (`0xffffff`) เมื่อมี `cloned.map` เพื่อให้ตาขาวสะอาดและม่านตาแดงสดตรงตาม texture จริงใน Blender.
- **โหมดถอดส้นสูง/เดินเท้าเปล่าด้วย Morph Target (`src/glb-loader.js`, `src/clothing-manager.js`, `src/expression-controller.js`)**:
  - `normalizeScaleAndGround` วัดระดับพื้น `heeledGroundY` และ `barefootGroundY` (ตอน `"Barefoot_Flat" = 1.0`) จากจุดยอดต่ำสุดจริงโดยไม่หมุนกระดูกข้อเท้า และซิงก์กับปุ่มเสื้อผ้าทุกโหมด.
- **หมุดเสื้อผ้า 3D Callout ตรงชื่อเมชจริง (`src/clothing-manager.js`, `app.js`)**:
  - `kead_before.glb` (8 หมุด): แว่นตา, นาฬิกา/เครื่องประดับ, บรา, เสื้อตัวบน, กางเกงชั้นใน, กระโปรง/ท่อนล่าง, ถุงน่อง, รองเท้า.
  - `kead_after.glb` (5 หมุด): เสื้อตัวบน (เกาะอก), กระโปรง/ท่อนล่าง, เล็บยาว (`o_gloves_longnails`), ถุงน่อง, รองเท้า — ซ่อนหมุดที่ไม่มีเมชในร่างนั้นอัตโนมัติ.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริงหลัง Cloudflare Pages deploy: ข้อมือและข้อศอกงอเรียบเนียนไม่เป็นตัว S ทั้งในท่า Idle / โบกมือ / ลากข้อต่อ / แปลงร่าง, ส่วนสูงร่างหน้ากากสูงกว่าร่างปกติจริงตาม Blender ทั้งตอนใส่รองเท้าและเท้าเปล่า, และท่าหยิบหน้ากากไม้มาสวม/ถอดจับตรงกลางฝ่ามือและหันฝ่ามือเข้าหน้าเป็นธรรมชาติ.
