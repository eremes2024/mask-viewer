# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat(head): replace quad control cage with 180x144 high-res smooth analytical sculpting, true 3D side profile & zero cheek creases`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.0 Decision Log & Key Points (ทำไมถึงปรับจุดนี้)
- **ทำไมเปลี่ยนจาก Quad Cage มาใช้ Analytical Sculpting:** โครงสร้าง Quad Cage เดิมใช้จุดควบคุมที่พาดผ่านแก้ม ทำให้เกิดรอยพับแนวนอนแบบ Low-Poly แข็งกระด้างและด้านข้างใบหน้าแบนราบ จึงต้องเปลี่ยนมาใช้สมการคณิตศาสตร์ C2 Analytical + Selective Taubin Smoothing เพื่อแยกเส้นโครงจมูก/ปากออกจากพวงแก้มเด็ดขาด ทำให้แก้มเนียนนุ่มและมีมิติ Side Profile โด่งพุ่งสมจริง
- **ทำไมปรับสัดส่วนกระหม่อม-กราม-เปลือกตา-ริมฝีปาก:** สัดส่วนเดิมมีกระหม่อมสูงเป็นรูปโดมมากเกินไปขัดกับกายวิภาคมนุษย์ คางเหลี่ยมทื่อตาโปน และปากแหลม จึงลดความสูง crownY ลง (ให้ทรงผมแนบสนิทกับกะโหลกใหม่ ความหนาผมเหนือผิวศีรษะ 1.2–1.8 ซม. ไม่พองเหมือนหมวกกันน็อก), บีบกรามให้เรียวลงสู่คางรูปไข่, กดเปลือกตาให้โอบครอบลูกตาไม่ให้โปน และปรับริมฝีปากให้มีมวลอิ่มเอิบ 3 มิติ
- **กฎเหล็กที่ล็อกไว้ห้ามแก้ทับ (Strict Preservation):** 
  * หน้ากากยางสีเขียวต้องเป็น **Strict Ultra-Matte** (ด้านสนิท ไร้เงาสะท้อน แสงตกกระทบนุ่ม) คลุมลงถึงแค่ใต้แนวกราม-ใต้คาง และจบคมก่อนถึงลำคอ ห้ามล้นลงคอเด็ดขาด
  * ห้ามมีคิ้วบนหน้ากาก (ซ่อนเมชคิ้ว 100% ทันทีที่สวมหน้ากาก)
  * รอยต่อคอกับลำตัวต้องแนบสนิทระดับ 0.00 มม. (Zero Neck Bleed)
  * โครงสร้าง SDF ลำตัว มือ เท้า (`src/body-sdf.js`, `src/limbs-shoes.js`) ถูกล็อกไว้ ห้ามแตะต้องในรอบนี้
- **งานคิวถัดไป (Next Queue):** พิกัดสำคัญของส่วนหัวที่ถูกแก้ทั้งหมดอัปเดตลงใน `src/head-sculpt.js` เรียบร้อยแล้ว (เช่น ขอบฐานคอ, crownY) คิวต่อไปคือการกลับไปเก็บรายละเอียดงานลำตัว (8 จุดที่พักไว้) เมื่อโครงสร้างหัวใหม่ทั้งหมดผ่านการอนุมัติ

### 1.1 รื้อ Quad Cage เดิม เปลี่ยนเป็น High-Res Smooth Analytical Sculpting (ไร้รอยพับกลางแก้ม & มีมิติมุมข้างสมจริง)
1. **แกนสมการปั้นใบหน้าและกะโหลก C2 Analytical Sculpting (`src/head-sculpt.js` — 342 บรรทัด):**
   - แยกฐานกะโหลกและผิวแก้ม (`_spCheekBaseZNorm` / `_spCheekBaseZMask`) ออกจากเส้นโครงจมูก–ริมฝีปากกึ่งกลาง (`_spMidZNorm` / `_spMidZMask`) อย่างเด็ดขาด ป้องกันไม่ให้คลื่นสันจมูกและร่องปากวิ่งพาดขวางแก้มเหมือนโครง Quad Cage เดิม
   - ปั้นรูปหน้าสาวเอเชียทรงไข่อมหัวใจ (`Soft Oval-to-Heart`) สไตล์ 3D Semi-Realistic Clay Sculpt: หน้าผากโค้งมนสมดุล (~1/3 ของหน้า), ขมับเรียวรับพวงแก้มอิ่มนุ่มละมุน (`Soft Youthful Cheek Apples`), แนวกรามโค้งเรียวเฉียงขึ้นสู่ใต้ใบหู และคางมนกลมกลืน
   - ปั้นโครงสร้างด้านข้าง (`True 3D Side Profile` ที่ `x = 0`): หน้าผากโค้งสู่ร่องหว่างคิ้วตื้น (`Nasion`), สันจมูกโด่งเรียวพุ่งชัดเจน (`noseTipZ` ยื่นล้ำหน้าผาก `+0.0230 ม.`), ปลายจมูกกลมมนเชิดอ่อนๆ พร้อมปีกจมูกรับแนวหัวตาและร่องรูจมูก 3 มิติ, ร่องเหนือปากตื้นนุ่ม, ปากบนกระจับ (`Cupid's Bow`) + ปากล่างอิ่มกลมมุมปากยกอ่อนๆ, ร่องใต้ปากละมุน และคางมนสมดุลแนวเดียวกับริมฝีปากล่าง
   - ปั้นดวงตาทรงอัลมอนด์ระยะห่างหัวตาซ้าย-ขวาเท่ากับความกว้าง 1 ดวงตา (`eyeInnerX = 0.0156`, `eyeOuterX = 0.0468`), มีชั้นตาบนคมชัด หางตายกอ่อนๆ และขอบตาล่างอิ่มละมุนไร้ถุงใต้ตา
   - ปั้นลำคอสมส่วนความกว้าง `~0.0950 ม.` พร้อมแนวเอ็นคอ `SCM` อ่อนๆ และเชื่อมวงฐานคอเข้ากับ `bodySkinnedMesh` (`dNeck`) แนบสนิทระดับ `0.00000 มม.`
2. **ตาข่ายความละเอียดสูง `180 x 144` + Selective Taubin Smoothing (`src/head-geo.js` — 348 บรรทัด):**
   - สร้างเมชศีรษะต่อเนื่องความละเอียดสูง `180 x 144` (`51,660` สามเหลี่ยม / `26,245` จุดยอด, ปิดยอดกระหม่อมไร้สามเหลี่ยมเสื่อม, รอยต่ออยู่เฉพาะแนวหลังท้ายทอยพร้อมเชื่อม Normal สมบูรณ์)
   - ทำ **Volume-Preserving Selective Taubin Smoothing** (`λ = +0.45, μ = -0.472`, 10 รอบ) เฉพาะโซนพวงแก้มถึงแนวกราม รักษาความอิ่มของแก้มพร้อมลดค่าความแปรปรวนความชัน Normal จนเรียบเนียนไร้รอยพับแนวนอน (`horizontalCreases = 0`, `maxNormalStepDeg = 3.521°`)
   - สร้าง Relative Morph Targets + Morph Normals ครบ 8 ช่อง (`maskForm`, `blinkL`, `blinkR`, `smile`, `smirk`, `shy`, `angry`, `openMouth`) ซิงก์ครบทั้ง 6 อารมณ์ (`neutral`, `shy`, `smirk`, `seductive`, `plead`, `cold`), แถบขนตา 3 มิติ (`create3DEyelashStripMesh`) และคิ้ว 3 มิติสำหรับร่างปกติ (`createMorphingEyebrowGroup`)
3. **เชื่อมหน้ากากยางสีเขียว Strict Ultra-Matte, ทรงผม 2 ร่าง, แว่นตา และหน้ากากไม้ (`src/head-hair.js`, `src/animation.js`, `app.js`):**
   - หน้ากากยางสีเขียว (`faceMat`) คลุมเต็มใบหน้าใน `morph = 1` (`100.0%`) ด้วยพื้นผิว **Strict Ultra-Matte 100%** (`roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `directSpecular = 0`, `indirectSpecular = 0`), กลบรอยเงาคิ้วและร่องแก้มเท็กซ์เจอร์ให้เนียนกริบ จบคมตามแนวกรามและใต้คางจริง (`neckBaseGreenLeakVertices = 0`) พร้อมตั้ง `frustumCulled = false`
   - **กฎเหล็กซ่อนคิ้วร่างหน้ากาก (Strict Mask Eyebrow Rule):** แสดงคิ้วโค้งธรรมชาติเฉพาะในร่างปกติ (`morph = 0`) และบังคับซ่อนเมชคิ้วสนิท 100% (`browL.visible = false`, `browR.visible = false`, `opacity = 0`) ทันทีที่อยู่ในร่างหน้ากาก (`morph = 1`)
   - ปรับหมวกผม/หน้าม้า/โคนหางม้า/มวยผมต่ำทั้ง 2 ร่าง (`isMaskCap: true` สำหรับร่างหน้ากาก), แว่นตาสายตาสั้น (กรอบ แป้นจมูก ขาแว่น), หน้ากากไม้โบราณ และระยะกลอกตาตามเมาส์ให้สอดรับกับโครงหน้าและสันจมูกใหม่พอดี

### 1.2 ระบบเดิมที่คงไว้ครบถ้วน 100% (Strict Preservation)
- `src/body-sdf.js` และ `src/limbs-shoes.js` ไม่ถูกแก้ไข 100% (คงสรีระลำตัว ท่าโพส และระบบเฟส 3 เดิมทั้งหมด)
- คงระบบแสง Three-Point Studio, สวิตเชอร์ Ultra / Standard, กล้อง 360°, Eye Tracking, กระดูกข้อนิ้วมือ 10 นิ้ว, กระดูกหางม้า/ปอยผม, ฟิสิกส์หน้าอก, ท่าโพสทั้ง 4 ท่า, แอนิเมชันสวม/ถอดหน้ากาก, ระบบ Mood 1–100 (`responses.json`), เมนูชุด (รวม Full Catsuit), เมนู UI แนวตั้ง, ฉากละครตอนที่ 1–2 และ Multi-Character Switcher เดิมครบ 100%

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/head-sculpt.js` | `342` | สมการ C2 High-Res Analytical Sculpting, Side Profile, Almond Eyes, SCM Neck Calibration & Expression Deltas |
| `src/head-geo.js` | `348` | สร้างเมชหัวต่อเนื่อง `180x144`, Selective Taubin Cheek/Jaw Smoothing, 8 Morph Targets, ขนตา 3D & คิ้วร่างปกติ |
| `src/head-hair.js` | `1,685` | Shader ใบหน้า/หน้ากากยางสีเขียว Strict Ultra-Matte, หน้ากากไม้, Cranial Shell, ทรงผม 2 ร่าง, โพรงปาก/ฟัน/ลิ้น 3D |
| `src/body-sdf.js` | `3,458` | โครงสร้างลำตัว SDF + Hybrid DQS, C2 Leotard, 3D Mons/Labia (ไม่แตะต้องในรอบนี้) |
| `src/limbs-shoes.js` | `1,461` | มือ 5 นิ้ว + เล็บ, Rounded Wrist/Ankle Domes, รองเท้าผ้าใบและส้นสูงทอง (ไม่แตะต้องในรอบนี้) |
| `src/animation.js` | `2,132` | ระบบ Morph สีหน้า 8 ช่อง, Strict Mask Eyebrow Hiding, Eye Tracking Clamp, แอนิเมชันสวม/ถอดหน้ากาก & IK |
| `src/textures.js` | `1,033` | Procedural Textures 1024px (ผิว, สิว, กายวิภาคใบหน้า, ม่านตา, เส้นผม, ลายไม้โบราณ) |
| `src/story.js` | `817` | ระบบเนื้อเรื่องละคร ตอนที่ 1–2 |
| `src/subdiv.js` | `1,047` | โมดูลยูทิลิตี้ Subdivision เดิม (คงไว้ในโปรเจกต์) |
| `src/config.js` | `251` | ค่าคงที่สัดส่วนและสถานะตัวละคร |
| `app.js` | `1,935` | การประกอบร่างตัวละคร, แว่นตา/โคนผมรับกะโหลกใหม่, แสง/กล้อง/Renderer, UI & Event Loop |
| `index.html` | `147` | โครงสร้างหน้าเว็บและ Import Map |
| `style.css` | `1,304` | สไตล์ UI แนวตั้งและ HUD |
| `responses.json` | `1,245` | บทพูดโต้ตอบตามระดับ Mood 1–100 |

---

## 3. ผลการตรวจสอบตัวเลขจริง 5 ข้อ (Node Verification Summary)
- ผ่าน `node --check` ครบทุกไฟล์ (`app.js` และ `src/*.js`) 100%
- ผลยืนยันตัวเลขจริงจากการรันตรวจสอบใน Node (ลบสคริปต์ชั่วคราวเรียบร้อยแล้ว):
  1. **100% Outward Normals & Watertight Topology:** สามเหลี่ยมทั้งหมด `51,660` หน้า ทั้งร่างปกติ (`morph = 0`) และร่างหน้ากาก (`morph = 1`) มี `outwardPct = 100.00%`, `flipped = 0`, `degenerate = 0`, `nonManifold = 0`, `interiorHoles = 0`
  2. **Cheek Smoothness (ไร้รอยพับแนวนอนกลางแก้ม):** ตรวจสอบจุดบนผิวพวงแก้มถึงแนวกราม `450` จุด ได้ `horizontalCreases = 0`, `maxNormalStepDeg = 3.521°` (`< 5.0°`), `normalSecondDiffVariance = 3.843e-5`
  3. **True 3D Side Profile (`x = 0`, World Meters):** `foreheadZ = 0.0965 ม.`, `nasionZ = 0.0930 ม.`, `noseTipZ = 0.1195 ม.` (`noseTipZ - foreheadZ = +0.0230 ม. >= 0.018 ม.`), `upperLipZ = 0.1029 ม. > nasionZ`, `lowerLipZ = 0.1032 ม.`, `mentolabialZ = 0.0954 ม.`, `chinZ = 0.1023 ม.` (สมดุลกับริมฝีปากล่าง ไม่แบนราบ)
  4. **Head/Neck Proportions & 0.00 mm Body Seam:** `faceWidth = 0.1413 ม.` (เกณฑ์ `0.138–0.144`), `headHeight = 0.2156 ม.` (เกณฑ์ `0.212–0.218`), `cranialDepth = 0.1912 ม.` (เกณฑ์ `0.186–0.194`), `upperNeckWidth = 0.0950 ม.` (เกณฑ์ `0.092–0.098`), คลาดเคลื่อนรอยต่อฐานคอกับ `bodySkinnedMesh`: `maxSeamErrNormMM = 0.00000 มม.`, `maxSeamErrMaskMM = 0.00000 มม.`
  5. **Strict Ultra-Matte Green Mask & 100% Hidden Eyebrows:** หน้ากากสีเขียวคลุมใบหน้า `100.0%`, ไร้สีเขียวรั่วลงฐานคอ (`neckBaseGreenLeakVertices = 0`), Shader บังคับ `roughness = 1.0` และ `directSpecular = indirectSpecular = 0`, คิ้วร่างปกติแสดงปกติ (`visible = true`) และคิ้วร่างหน้ากากถูกซ่อนสนิท `100%` (`browL.visible = false`, `browR.visible = false`, `opacity = 0`, `headMesh.frustumCulled = false`)
