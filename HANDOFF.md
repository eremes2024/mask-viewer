# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: resolve 9 anatomical, rigging, C2 leotard, joint-cap, mons/pubic, axillary, and head-proportion refinements`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขความสมจริงทางกายวิภาค ข้อต่อ ชุดบอดี้สูท และดีเทลพื้นผิวครบทั้ง 9 จุด
1. **แก้ข้อพับศอกบุ๋มและคงปริมาตรเนื้อข้อศอกเวลางอ 80–120 องศา (`src/body-sdf.js`, `src/animation.js`):**
   - จัดพิกัดจุดหมุน `foreArmL` / `foreArmR` ให้อยู่กึ่งกลางแกนท่อนแขน 3 มิติจริง (`elbowPivotOffset = 1.13 มม.`) พร้อมอัปเดตแกนอ้างอิงใน 2-Bone Arm IK
   - ขยายปลายแกนวัดระยะ `upperArm` / `foreArm` ซ้อนผ่านข้อศอก (`±5.8 ซม.`) คู่กับโซนเกลี่ย Skin Weights รอบข้อศอกกว้าง `±0.060 ม.` (`blendZoneVerts = 273`) และตั้ง `aDqsWeight` โซนด้านในข้อศอกที่ `0.86–0.92` (`[0.903, 0.920]`) ป้องกันสามเหลี่ยมพับจิกเข้าหากัน
   - ปรับ **Pose-Space Elbow Crease Support** ใน `HYBRID_DQS_VERTEX_GLSL` คำนวณในพิกัดแกนท่อนแขนจริง `(sElb, qElb)` พยุงเนื้อออกตามแนว Bisector ด้านหน้าเสมอ (`minSupportDot = +0.699`, `minCreaseRadius = 38.0 มม.` ที่มุมพับ 95°) ไม่ดันยุบเข้าด้านใน
2. **แก้ขอบชุด Leotard ไร้รอยหักด้วยสมการต่อเนื่องระดับ C2 เส้นเดียว และซิงก์ 100% (`src/body-sdf.js`):**
   - เขียนสูตร `yBot` ใน `SUIT_NECKLINE_GLSL` ใหม่ด้วยฟังก์ชันต่อเนื่องระดับ $C^2 / C^\infty$ เส้นเดียวตลอด 360° รอบสะโพก (Cosine + Smooth Hyperbolic-Polynomial ไร้ `if`, `clamp` หรือ `pow` เลขชี้กำลังทศนิยม; `maxD2JumpNorm = 0.00142`, `maxD2JumpMask = 0.00816`, `nonMonoCount = 0`)
   - รวมการคำนวณ `suitBaseMask` ไว้จุดเดียวใน `SUIT_NECKLINE_GLSL` และเพิ่มแอตทริบิวต์ `aNormPos` บน `stockingOverlayGeo` ซิงก์ `vSuitPos` และ `suitMask` ตรงกัน 100% (`maxSuitSyncDiff = 0.000000`) ระหว่างผิวกายและชั้นถุงน่องทั้งสองร่าง
3. **เกลี่ยผิวสะโพก-แก้มก้น-ต้นขาบนไร้ขั้นตัดและไร้คลื่นแนวนอน (`src/body-sdf.js`):**
   - เชื่อมสะโพกและต้นขาบนด้วย `smin` รัศมีกว้าง (`kHipThigh = 0.064` ร่างปกติ / `0.072` ร่างหน้ากาก `>= 0.058`) แล้วปั้นมวลแก้มก้นทรงหัวใจคว่ำด้วยปริมาตร **3D Ellipsoid แท้ (`dGlute`)** เบลนด์ด้วย `smin` (`kGlute = 0.070 / 0.078 >= 0.058`) หลังรวมสะโพกกับต้นขาแล้ว กำจัดรอยหัก `tSlope` ที่ฐานเชิงกรานลงอย่างเด็ดขาด (`gluteMaxStepDeg = 4.99°` ต่อระยะ 5 มม. ทั้ง 2 ร่าง)
   - ป้องกันกรณีจุดยอดขอบกริด Surface Nets ไร้เพื่อนบ้าน (`e <= s`) ไม่ให้เกิดการหารศูนย์เป็น `NaN` ในทุกขั้นตอนการเกลี่ยเมชและน้ำหนักกระดูก
4. **ฝาปิดข้อมือทรงกลมมน (Rounded Carpal Wrist Cap) และการวางฝ่ามือ-นิ้วแนบพื้นใน `pose_puppy` (`src/limbs-shoes.js`, `src/animation.js`):**
   - สร้างโดมข้อมือทรงรีกลมมนศูนย์กลางตรงจุดหมุน `handL` / `handR` เป๊ะ (`apexY = +15.8 มม.`) สอดเข้าปลายท่อนแขนล่างไร้รอยแหว่งเมื่อพับข้อมือ พร้อมเฉียงแนวแขนใน `pose_puppy` ให้มุมพับข้อมือเป็นธรรมชาติ (~72–75°)
   - ชดเชยความเรียวของความหนาฝ่ามือจากส้นมือสู่ข้อนิ้วและเหยียดข้อนิ้ว (`lGrip = rGrip = -0.31`, `_ikHandY.y = 0.098`) คู่กับการขยายช่วง Secant Solver ทำให้ทั้ง **ส้นฝ่ามือ + ข้อนิ้ว + ปลายนิ้ว + หัวเข่า + รองเท้า/หลังเท้า** แนบระนาบพื้น `y ≈ 0` พร้อมกันสนิททั้งสองร่าง
5. **โดมข้อเท้าทรงกลมมน (Rounded Talus Ankle Dome) และการเกลี่ย Skin Weights ปลายน่อง-ข้อเท้า (`src/limbs-shoes.js`, `src/body-sdf.js`):**
   - ต่อโดมข้อเท้าทรงกลมมน (`TALUS_DOME_H = 2.05 ซม.` อยู่ในช่วง `1.8–2.2 ซม.`) จากโปรไฟล์ `measureAnkleProfile` ทั้งเท้าเปล่าและเท้าในรองเท้าส้นสูง พร้อมปรับตัดปลายขา SDF และ Complementary Cross-Fade ถุงน่องรอบข้อเท้าจริง
   - เกลี่ย Skin Weights ช่วงปลายน่อง-ข้อเท้า (`~2.5 ซม.` ล่างสุด, `ankleFootBlendCount = 190`) ให้รับน้ำหนักผสมจาก `footL` / `footR` อย่างนุ่มนวล โค้งต่อเนื่องไร้รอยแยกตอนเหยียดปลายเท้าใน `pose_puppy`
6. **ปั้นมิติ 3D เนินหัวหน่าวและกลีบด้านนอก (`dMons` / `dLabia`) ซิงก์เฉดสีและเงา 100% (`src/body-sdf.js`):**
   - ปั้นเนินหัวหน่าวอิ่มโค้ง (`dMons`, `monsMaxZNorm = +10.31 ซม.`) มวลกลีบด้านนอกทรงโค้งอูม (`dLabia`) และร่องกลาง 3 มิติละมุน พร้อมซิงก์ตำแหน่งเงาและเฉดสีใน `createSeamlessBodyMaterial` ตรงกับพิกัด 3 มิติจริง 100% ทั้งสองร่าง (ซ่อนมิด 100% เมื่อสวมชุด)
7. **ปรับทรงและพิกัดขนรักร่างปกติ + จัดศูนย์กลางขนรักแร้ตรงกลางแอ่งรักแร้จริง (`src/textures.js`, `src/body-sdf.js`):**
   - วาด `createPubicHairTextures` เป็นทรงสามเหลี่ยมคว่ำโค้งธรรมชาติแบบผู้หญิง และวาง `pubicHairShellGeo` 3 ชั้นลอยแนบเหนือผิวเนินหัวหน่าวจริงตามแนว Normal (`+1.4 / +2.8 / +4.2 มม.`, `sunkenPubVerts = 0`)
   - ย้ายศูนย์กลาง `axZone` ใน `createSeamlessBodyMaterial` ลงมาตรงผิวแอ่งรักแร้ 3 มิติจริง (`x ≈ 0.146, y ≈ 1.141, z ≈ -0.005`, `axHitVerts = 167`, `maxAxVal = 1.0`, `shoulderBleedVerts = 0`) แสดงชัดเมื่อยกแขนในร่างปกติ และเฟดหายหมด 100% ในร่างหน้ากาก
8. **เพิ่มความคมชัดเส้นขนแขนและขนหน้าแข้งร่างปกติบนเท็กซ์เจอร์ 1024px (`src/textures.js`, `src/body-sdf.js`):**
   - เพิ่มความหนาเส้นขนหน้าแข้งและขนแขนขึ้น `~1.98–1.99 เท่า` (ค่าเฉลี่ย `3.44 px` และ `3.03 px` บนแคนวาส `1024×1024`) เห็นเส้นขนเรียวละมุนคมชัดไม่จางหายเมื่อผ่าน Mipmapping และเฟดหายเกลี้ยง 100% ในร่างหน้ากาก
9. **ปรับสัดส่วนศีรษะ กะโหลก คาง และทรงผมให้สมดุลกับลำตัวทั้ง 2 ร่าง (`src/config.js`, `src/head-hair.js`, `app.js`, `src/animation.js`):**
   - เพิ่ม `HEAD_SCALE_NORM = 0.89` (~7.0 ช่วงศีรษะ ที่ความสูง ~155 ซม.) และ `HEAD_SCALE_MASK = 0.92` (~7.5 ช่วงศีรษะ ที่ความสูง ~174 ซม.) พร้อมชดเชยตำแหน่ง `headAnchor` และขนาดหน้ากากไม้ให้สอดคล้องกัน
   - ลดอาการกะโหลกหลังบวม เก็บฐานท้ายทอยและแนวกราม/คางให้กระชับสมส่วน พร้อมเลื่อนโคนผมหางม้าและมวยผมต่ำแนบสนิทรับกะโหลกใหม่

### 1.2 ระบบเดิมที่คงไว้ครบถ้วน 100% (Strict Preservation)
- ความสูงร่างปกติ ~155 ซม. และร่างหน้ากาก ~174 ซม., สวิตเชอร์คุณภาพ Ultra / Standard แบบเรียลไทม์, Procedural Textures 1024px, Studio PMREM 1024×512, Shadow Map 4096, Ground Contact AO
- ระบบ PBR + SSS Skin Shader, หน้ากากยางสีเขียว Strict Ultra-Matte จบคมที่แนวกราม, หัวไม่กระพริบหายตอนถอดหน้ากาก, Dual-Projection Seamless Cylindrical UV ไร้เส้นตัดกลางหลัง
- กระดูกข้อนิ้วมือ 10 นิ้วในองศามนุษย์, ฟิสิกส์หางม้า/ปอยผม/หน้าอก, Eye Tracking, ระบบอารมณ์ Mood 1–100 (`responses.json`), ชุดว่ายน้ำ/บอดี้สูท/Full Catsuit, ฉากละครตอนที่ 1–2 และ Multi-Character Switcher

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `251` | สัดส่วน Soft Pear / Heart Glutes, `HEAD_SCALE_NORM` / `HEAD_SCALE_MASK`, ค่าคงที่ตัวละคร |
| `src/textures.js` | `1,033` | Procedural Textures 1024px, ขนสามเหลี่ยมคว่ำธรรมชาติ, เส้นขนแขน/ขาความละเอียดคมชัด |
| `src/body-sdf.js` | `3,458` | SDF แก้มก้น 3D Ellipsoid, ข้อศอก `±60 มม.` + Bisector Support, `yBot` C2 Leotard, 3D Mons/Labia, `axZone` |
| `src/head-hair.js` | `1,991` | กะโหลกและแนวกรามสมดุล, ช่อหางม้า/มวยผมแนบกะโหลก, SSS Face Shader & Ultra-Matte Mask |
| `src/limbs-shoes.js` | `1,461` | Rounded Carpal Wrist Cap, Rounded Talus Ankle Dome (`2.05 ซม.`), มือ 5 นิ้ว & รองเท้า |
| `src/story.js` | `817` | ฉากละครตอนที่ 1–2 พร้อม UI |
| `src/animation.js` | `2,050` | Multi-Point Grounding (`pose_puppy` ส้นมือ+นิ้วแนบพื้น `y=0`), สัดส่วนศีรษะและ IK |
| `app.js` | `1,977` | โครงสร้างตัวละคร, การประกอบมวยผม/ศีรษะ/หน้ากากไม้, Scene & UI Orchestration |
| `index.html` | `147` | โครงสร้างหน้าเว็บ, Drawers แคบ, ปุ่ม Ultra/Standard |
| `style.css` | `1,304` | HUD Responsive, ปุ่ม Ultra/Standard |
| `responses.json` | `1,245` | คลังบทพูดโต้ตอบทุกอารมณ์ |

---

## 3. ผลการตรวจสอบเชิงคณิตศาสตร์และเชดเดอร์ (Verification Summary)
- ผ่าน `node --check` ครบทุกโมดูล (`app.js` และ `src/*.js`) 100%
- ผลตรวจสอบเชิงตัวเลขทั้ง 5 เงื่อนไขจากสคริปต์ตรวจสอบใน Node (ลบสคริปต์ชั่วคราวออกเรียบร้อยแล้ว):
  1. **GLSL & Geometry Attributes:** ทุก Material คอมไพล์สะอาด ไร้ `undefined`/`NaN` จุดยอดและแอตทริบิวต์เป็นค่าจำกัด (Finite) 100% และไม่มี `if` / `clamp` / `pow` ในบล็อก `yBot`
  2. **ความต่อเนื่องระดับ C2 ของ `yBot` และการซิงก์ `suitMask`:** `maxD2JumpNorm = 0.00142`, `maxD2JumpMask = 0.00816`, `nonMonoCount = 0` และซิงก์ตรงกัน 100% ระหว่างผิวกายกับถุงน่อง (`maxSuitSyncDiff = 0`)
  3. **ความเรียบเนียน Normal แก้มก้น (`smin k >= 0.058`):** `kHipThigh = 0.064 / 0.072`, `kGlute = 0.070 / 0.078` การเปลี่ยนมุม Normal สูงสุดตลอดแนวแก้มก้นเพียง `4.99°` ต่อระยะ 5 มม. ทั้งสองร่าง ไร้คลื่นแนวนอนและไร้ขั้นตัดใต้ก้น
  4. **ข้อศอกงอ 95° + ข้อมือ/ข้อเท้า และการแตะพื้นใน `pose_puppy`:**
     - ศูนย์กลาง `foreArm` คลาดเคลื่อนจากจุดศูนย์ถ่วงหน้าตัดเมชเพียง `1.13 มม.`, โซนเกลี่ย `±0.060 ม.` (`273` จุดยอด), `aDqsWeight = 0.903–0.920`, ทิศพยุงข้อพับชี้ด้านหน้า `minSupportDot = +0.699`, รัศมีข้อพับ `38.0 มม.` ไม่บุ๋มยุบ
     - โดมข้อเท้าสูง `2.05 ซม.` (`ankleFootBlendCount = 190`) และใน `pose_puppy`: เข่า (`0.0000..+0.0012 ม.`), ส้นมือ (`+0.0011..+0.0024 ม.`), ข้อนิ้ว (`+0.0009..+0.0021 ม.`) และปลายนิ้ว (`+0.0023..+0.0036 ม.`) วางราบแนบพื้นเวทีพร้อมกันทั้งสองร่าง
  5. **มิติเนินหัวหน่าว ขนรัก ขนรักแร้ และขนแขน/ขา 1024px:** ยอดเนินหัวหน่าวร่างปกติ `z = +0.1031 ม.`, Shell ขนรักลอยพ้นผิวจริงทุกจุด (`minShellLift = +1.40 มม.`, `sunkenPubVerts = 0`), `axZone` ครอบคลุมจุดยอดแอ่งรักแร้จริง `167` จุด (`maxAxVal = 1.0`, `shoulderBleed = 0`, เฟดเป็น `0` ในร่างหน้ากาก) และความหนาเส้นขนบนแคนวาส 1024px เฉลี่ย `3.44 px` / `3.03 px` (`~1.99×`)
