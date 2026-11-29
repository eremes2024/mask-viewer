# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: resolve 11 visual and biomechanical issues (174cm mask height, feminine arms & elbow crease, monotonic V-leotard, cleft parity, squat groin & shadow fixes, seamless back UV/normals, multi-point grounding)`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขปัญหาทั้ง 11 จุดจากการตรวจภาพจริงบน Production (`https://mask-viewer.pages.dev`)
1. **เพิ่มความสูงร่างหน้ากากเป็น ~173–174 ซม. (`173.95 ซม.`) โดยคงร่างปกติไว้ที่ ~155 ซม. (`155.35 ซม.`):**
   - ใน `src/config.js` และ `src/body-sdf.js`: ขยายความยาวช่วงขาอย่างสมดุล (`MORPH_GROWTH.thighExtend = 0.056`, `calfExtend = 0.054`, `heelLift = 0.054`) คู่กับการยืดลำตัวช่วง `spineExtend = 0.011` และ `chestExtend = 0.011` (`+2.2 ซม.`) รวมเพิ่มความสูง `+18.6 ซม.` รับกับสัดส่วน Soft Pear / Heart Glutes ให้สูงเพรียวสง่างามแบบนางแบบอวบอิ่ม
   - ขยายขอบเขตบน Surface Nets (`yMax` จาก `1.65` เป็น `1.80`) พร้อมอัปเดต `mapMaskYToNormY` / `mapNormYToMaskY` แบบ C1 Bijection, `boneDelta`, พิกัดหัวนม 3D (`findBreastApexVertex`), พิกัดข้อเท้า (`normAnkleY` / `maskAnkleY`) และระยะกล้องเริ่มต้นใน `app.js` ให้เห็นเต็มตัวตั้งแต่ปลายส้นสูงถึงศีรษะไม่ตกเฟรม
2. **ปรับทรงแขนผู้หญิงเรียวเฟิร์ม + แก้ข้อพับศอกด้านในเว้าผิดหลักกายวิภาค (`pose_glam`):**
   - ลด `armScale` ลง ~10–12% (`normalBody: 1.00`, `maskBody: 1.06`) และปรับเส้นโค้ง `spArmRPerp` / `spArmRZ` รวมถึงหัวไหล่ `dDeltoid` / `dTrap` ให้มนนุ่มเรียวเฟิร์มแบบกล้ามเนื้อผู้หญิง ท้องแขนไม่ห้อยไม่ปูด เรียวสู่ข้อมือไร้ขั้นตัด
   - ปรับ `aDqsWeight` โซนข้อศอก (`0.75–0.80`) และเพิ่ม **Pose-Space Inner-Elbow Volume Support** ใน `HYBRID_DQS_VERTEX_GLSL` ดันเนื้อด้านในข้อพับศอก (Cubital Fossa) ออกตามมุมพับจริงเมื่อแขนงอมุมแคบ 90–125 องศา
   - ปรับมุมไหล่-ต้นแขน-ข้อศอกของแขนฝั่งเท้าเอวใน `pose_glam` ลดการบิดแกนท่อนแขน (`lUpY: 1.08 -> 0.56` ร่วมกับ `lShY: 0.16`) ไม่ให้เกิดอาการบิดเว้าแบบ Candy-Wrapper
3. **ลบ "ปีกผ้างอกข้างสะโพก" ให้ชุดเป็น Leotard ทรงตัว V สะอาดตาทั้ง 2 ร่าง:**
   - รื้อสมการ `yBot` ใน `SUIT_NECKLINE_GLSL` (ซิงก์ตรงกัน 100% ทั้ง `createSeamlessBodyMaterial` และ `createSheerStockingOverlayMaterial`) ลบพจน์ `lateralArch` ที่ตกหล่นบริเวณสะโพกด้านนอกออกทั้งหมด
   - ใช้สมการ **Monotonic Rising Curve** (`dyBot / d|x| >= 0` ทุกจุดตั้งแต่กลางเป้าถึงขอบสะโพกด้านนอก): ร่างหน้ากากเป็นทรง High-Cut V-Leotard พุ่งเฉียงคมสู่ข้างเอว และร่างปกติเป็นวันพีซโค้งตัว V/U เรียบร้อย ตรวจยืนยันบนเมชจริงพบจุดยอดปีกผ้าด้านข้างสะโพกเป็น `0` ทั้ง 2 ร่าง
4. **ยกระดับร่องรักและเนินหัวหน่าวร่างหน้ากากให้สูงเท่ากับระดับกายวิภาคร่างปกติ:**
   - ยกพิกัดแกน Y ของโครงสร้างกลีบรัก/ร่องรักและเนินหัวหน่าวในร่างหน้ากากขึ้น `+0.030 ม.` ทั้งในส่วนแกะ 3D SDF (`evalSDF`) และส่วนระบายสีผิว/ร่องชุด (`createSeamlessBodyMaterial`) พร้อมขยายขอบเขตหน้าท้องส่วนล่างด้านหน้า (`zLabiaFade`) ไม่ให้ถูกตัดขอบด้านหน้า ส่งผลให้จุดศูนย์กลางร่องบนผิว 3 มิติจริงยกสูงขึ้น `+2.42 ซม.` อยู่ในระดับกายวิภาคเดียวกับร่างปกติ ไม่ต่ำย้อยลงด้านล่าง
5. **กำจัดปลายแหลมสองฝั่งช่วงขาหนีบในท่านั่งยอง (`pose_sit`) และกำจัดลายขีดสีดำใต้ต้นขา/ก้น:**
   - ยึดพื้นที่กึ่งกลางฝีเย็บและเชิงกรานล่าง (`absX < 0.060`) เข้ากับกระดูก `hips` อย่างต่อเนื่อง เกลี่ยขอบต้นขาด้านในเข้าหา `hips` รอบทิศทาง และล็อกไม่ให้น้ำหนักกระดูกขาฝั่งตรงข้ามรั่วข้ามกึ่งกลาง `x = 0` ในทุกเที่ยวของ Geodesic Diffusion (`crossLeakCount = 0`)
   - ปิด `castShadow = false` บนเมชโปร่งแสงทุกชิ้น (`stockingOverlayMesh`, `pubicHairShellMesh`, `nippleSkinnedMesh` และเมชถุงน่องส่วนเท้า/นิ้วเท้าทั้งหมด) เพื่อไม่ให้ชั้นถุงน่องทอดเงาเส้นแตกใส่ผิวกายด้านใน
   - เพิ่มระยะห่างถุงน่องโซนต้นขาหลัง/ใต้ก้น/ข้อพับเข่าเป็น `~1.15 มม.` คู่กับ `polygonOffsetFactor = -2, polygonOffsetUnits = -4`, ปรับ `keyLight.shadow.bias = -0.0004` และ `normalBias = 0.024` สำหรับ Shadow Map 4096 และจำกัด `legHairBand` ให้หยุดต่ำกว่าเข่าอย่างเคร่งครัด (`vNormPos.y <= 0.408`)
6. **ลบเส้นตัดแนวตั้งกลางหลังทั้ง 2 ร่าง:**
   - แก้รอยต่อ UV กระโดด `-pi -> +pi` ของ `atan(x, z)` ที่กลางหลัง (`x = 0, z < 0`) ด้วย **Dual-Projection Seamless Cylindrical UV** เบลนด์ระหว่างโปรเจกชันด้านหน้าและด้านหลังแบบไร้รอยต่อ กำจัดเส้นดำ Mipmap กลางหลังบนชุดลายเสือดาว 100%
   - ปรับร่องสันหลัง (Spine Furrow) ใน `evalSDF` ให้ตื้นและกว้างละมุนขึ้น (ความลึก `0.0014 ม. <= 0.0018 ม.` ด้วย Gaussian กว้าง `18.5 มม.`) พร้อมเกลี่ยทั้ง Mesh Smoothing และ Vertex/Analytical Normals ข้ามแนว `x = 0` บนแผ่นหลังอย่างต่อเนื่องไร้สันคม
7. **ระบบลงน้ำหนักพื้นจริงหลายจุด (Multi-Point Grounding) ในท่าแอ่นโค้ง (`pose_puppy`) ท่านั่งยอง (`pose_sit`) และทุกท่า (ข้อ 7, 8, 9):**
   - เหยียดข้อเท้า (Plantarflexion) ใน `pose_puppy` ให้หลังเท้าและปลายรองเท้าผ้าใบ/ส้นสูงสีทองทอดราบไปด้านหลังขนานพื้น ไม่ทิ่มจมใต้พื้นจนดันตัวละครลอย
   - สร้าง **Two-Point + Exact 3D Footwear Hull Ground Alignment Solver** ใน `src/animation.js`: สกัดจุดยอดขอบเขต 3 มิติจริงของรองเท้าผ้าใบ รองเท้าส้นสูง และเท้าเปล่าในปริภูมิข้อเท้า (Cache ครั้งเดียวไร้ GC) ปรับมุมสะโพกและมุมน่องแบบ 2–3 Step Secant คู่กับการคว่ำระนาบฝ่ามือและนิ้วทั้ง 5 ขนานพื้นเวที ทำให้ **เข่าทั้ง 2 ข้าง + ฝ่ามือทั้ง 2 ข้าง + ส่วนต่ำสุดจริงของรองเท้า/เท้า** แตะระดับ `y ≈ 0.000 ม.` พร้อมกันเป๊ะทั้ง 2 ร่าง (คลาดเคลื่อน `< 0.8 มม.`)
   - ปรับระนาบฝ่าเท้าและส้นรองเท้าใน `pose_sit` ให้ขนานแนบพื้น `y = 0.000 ม.` สนิททั้งส้นและปลายเท้าในทั้ง 2 ร่าง

### 1.2 ระบบเดิมที่คงไว้ครบถ้วน 100% (Strict Preservation)
- สวิตเชอร์คุณภาพ Ultra / Standard แบบเรียลไทม์, Procedural Textures 1024px, Studio PMREM 1024×512, Shadow Map 4096, Ground Contact AO
- ระบบ PBR + SSS Skin Shader, หน้ากากยางสีเขียว Strict Ultra-Matte จบคมที่แนวกราม, หัวไม่กระพริบหายตอนถอดหน้ากาก
- กระดูกข้อนิ้วมือ 10 นิ้วในองศามนุษย์, ฟิสิกส์หางม้า/ปอยผม/หน้าอก, Eye Tracking, ระบบอารมณ์ Mood 1–100 (`responses.json`), ชุดว่ายน้ำ/บอดี้สูท/Full Catsuit, ฉากละครตอนที่ 1–2 และ Multi-Character Switcher

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `249` | สัดส่วน Soft Pear / Heart Glutes, ความสูง `155 -> ~174 ซม.`, ค่าคงที่ตัวละคร |
| `src/textures.js` | `1,028` | Procedural Textures 1024px, Anisotropy Registry |
| `src/body-sdf.js` | `3,356` | SDF 174cm, แขนผู้หญิง + Elbow Support, Monotonic V-Leotard, Cleft Parity, Seamless Back UV |
| `src/head-hair.js` | `1,989` | SSS Face Shader (NaN Guard), Head Anatomy, Ultra-Matte Mask |
| `src/limbs-shoes.js` | `1,448` | Ankle Profile Sync, 5-finger bones, Sneakers & Gold Pumps (`castShadow=false` บนถุงน่อง) |
| `src/story.js` | `817` | ฉากละครตอนที่ 1–2 พร้อม UI |
| `src/animation.js` | `2,029` | Multi-Point Grounding Solver (`pose_puppy` / `pose_sit`), Untwisted `pose_glam` Elbow |
| `app.js` | `1,975` | Camera Framing สำหรับ 174cm, Shadow Bias 4096, Scene & UI Orchestration |
| `index.html` | `147` | โครงสร้างหน้าเว็บ, Drawers แคบ, ปุ่ม Ultra/Standard |
| `style.css` | `1,304` | HUD Responsive, ปุ่ม Ultra/Standard |
| `responses.json` | `1,245` | คลังบทพูดโต้ตอบทุกอารมณ์ |

---

## 3. ผลการตรวจสอบเชิงคณิตศาสตร์และเชดเดอร์ (Verification Summary)
- ผ่าน `node --check` ครบทุกโมดูล (`app.js` และ `src/*.js`) 100%
- ผลตรวจสอบเชิงตัวเลขจากสคริปต์ตรวจสอบ (ลบสคริปต์ชั่วคราวออกเรียบร้อยแล้ว):
  1. **Shaders & Back UV:** ทุก Material คอมไพล์โครงสร้าง GLSL ครบทุก Attribute ไร้ `undefined`/`NaN` และไม่มีการกระโดด UV ตรงกลางหลัง (`x = 0, z < 0`)
  2. **Monotonic V-Leotard:** `yBot` เพิ่มขึ้นทางเดียวตลอดช่วงสะโพกทั้ง 2 ร่าง (`wingVerts.norm = 0`, `wingVerts.mask = 0`)
  3. **Height & Cleft Parity:** ความสูงร่างปกติ `155.35 ซม.` และความสูงร่างหน้ากาก `173.95 ซม.` (อยู่ในเกณฑ์ `~173–174 ซม.`) ตำแหน่งร่องรักบนผิว 3 มิติจริงของร่างหน้ากากยกสูงขึ้น `+2.42 ซม.` และไม่มีน้ำหนักกระดูกขารั่วข้ามฝั่ง (`crossLeakCount = 0`)
  4. **Multi-Point Grounding (`y ≈ 0.000 ม.` ทุกจุดรับน้ำหนัก):**
     - `pose_puppy` (ร่างปกติ + รองเท้าผ้าใบ): `kneeY = 0.0000 ม.`, `palmY = 0.0000 ม.`, `shoeActualMeshMinY = -0.0003 ม.`
     - `pose_puppy` (ร่างหน้ากาก + ส้นสูงสีทอง): `kneeY = +0.0007 ม.`, `palmY = +0.0008 ม.`, `shoeActualMeshMinY = +0.0006 ม.`
     - `pose_puppy` (เท้าเปล่าทั้ง 2 ร่าง): `kneeY = 0.0000 ม.`, `palmY = 0.0000 ม.`, `bareFootMinY = -0.0005..-0.0007 ม.`
     - `pose_sit` (ทั้ง 2 ร่าง): ส้นและปลายรองเท้าแตะระนาบ `y = 0.0000..+0.0003 ม.` ขนานพื้นสนิท
