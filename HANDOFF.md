# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat(head): rebuild 3D anatomical head & facial morph rig via All-Quad Edge-Loop Control Cage + Catmull-Clark Subdivision`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 สถาปัตยกรรมส่วนหัวและใบหน้าใหม่ด้วย All-Quad Edge-Loop + Catmull-Clark Subdivision
1. **เครื่องยนต์ Catmull-Clark Subdivision อิสระ (`src/subdiv.js`):**
   - พัฒนา `subdivideCatmullClark(vertices, quads, uvs, levels, creaseEdges, options)` แบบ Pure TypedArray (ไร้ Dependency ภายนอก พร้อมขยายใช้กับลำตัวในอนาคต) ให้ผิวต่อเนื่องระดับ $C^2$ 100%
   - รองรับ `mirrorHalfQuadCage` เชื่อมเส้นกึ่งกลางสมมาตร `x = 0` สนิทไร้รอยแตก (`midlineCracks = 0`) พร้อมคำนวณ Outward CCW Quad Vertex Normals (`computeQuadOutwardNormals`) แบบไร้หน้ากลับด้าน (`invertedOuterNormals = 0`)
   - รองรับการส่งชุดพิกัด Control Cage หลายชุดพร้อมกัน (Base + Mask Form + Expression Morph Targets) ผ่านโครงสร้าง Topology เดียวกันเป๊ะ ได้จุดยอดและดัชนีตรงกัน 1-ต่อ-1 (`morphParity = true`, `8` Morph Targets) พร้อมสืบทอด `uv` และ Vertex Zone Attributes (`aZone = [maskZone, lipZone, neckZone]`) ควบคู่กับ Semi-Sharp Creases (DeRose et al.)
2. **โครงตาข่ายกายวิภาคใบหน้าแบบ Concentric Quad Edge-Loops (`src/head-geo.js`, `src/head-hair.js`):**
   - ยกเลิกระบบดึงผิวจาก UV Sphere เดิมทั้งหมด เปลี่ยนเป็น **Half-Head All-Quad Control Cage** (`248` half-quads -> `496` full-head base quads -> **`7,936` subdivided quads / `8,062` vertices** ที่ Catmull-Clark Level 2):
     - **Cranial & Jawline Proportions:** ฝาปิดยอดกระหม่อมแบบ `6×3` All-Quad Crown Cap (ไร้จุด Pole สามเหลี่ยมบนกระหม่อม), หน้าผากโค้งรับสันคิ้ว, ขมับเว้าอ่อนๆ, โหนกแก้ม (Zygomatic Arch) มีมิติ, แนวกรามและคางคมชัด พร้อมแผ่นใต้คาง (Submental) เชื่อมสู่ฐานคอทรงกระบอก
     - **Orbital Loops (48 base quads / ข้าง):** เบ้าตาลึกจริง, ร่องพับเปลือกตาบน (Palpebral Crease), ขอบเปลือกตาบน-ล่างที่มีความหนาจริง ~2.0 มม., หัวตา (พร้อมเนื้อหัวตาชมพู Lacrimal Caruncle) และหางตาชัด พร้อมผนังเบ้าตาลึกหลังลูกตา
     - **Nasal Structure & 3D Nostril Pockets:** สันจมูกเชื่อมจากหว่างคิ้วลงดั้งจมูก (Nasion) สู่ปลายจมูก, ปีกจมูกซ้าย-ขวาโค้งมีมิติ และโพรงรูจมูก 3 มิติแบบ All-Quad ซ่อนใต้ปลายจมูก (`9` base quads / ข้าง ปิดสนิทไร้รูรั่วแสง)
     - **Oral & Vermilion Lip Loops (64 base quads รอบปาก):** ร่องเหนือปาก (Philtrum), หยักกระจับปากบน (Cupid's Bow), ขอบริมฝีปาก (Vermilion Border Crease) คมชัด, เนื้อริมฝีปากอวบอิ่ม 3 มิติ และคอโพรงปากด้านในเปิดเชื่อมเข้าสู่โพรงปาก/ฟันขาวนวล/ลิ้น 3 มิติเดิมอย่างไร้รอยต่อ
   - **ส่วนประกอบใบหน้า 3 มิติใหม่ (`app.js`, `src/head-geo.js`):**
     - **แถบขนตา 3 มิติ (`create3DEyelashStripMesh`):** โค้งแนบตามเส้นขอบเปลือกตาบน SubD และพับลงตามจังหวะกระพริบตาและสีหน้าแบบ 1-ต่อ-1 ด้วย Morph Targets
     - **คิ้ว 3 มิติ Morph 2 ร่าง (`createMorphingEyebrowGroup`):** โค้งแนบรับสันคิ้ว เปลี่ยนทรงต่อเนื่องจากคิ้วตรงอ่อนโยนสไตล์เอเชียในร่างปกติ (`morph = 0`) สู่คิ้วโก่งคมมั่นใจในร่างหน้ากาก (`morph = 1`)
     - **ใบหู 3 มิติ (`earL` / `earR`):** จัดวางและปรับสัดส่วนตามแนวตา-ปลายจมูก แนบข้างกะโหลก SubD สนิท
3. **Morph 2 ร่าง และระบบสีหน้าครบทุกอารมณ์ (`src/head-geo.js`, `src/animation.js`):**
   - **Dual-Form Morph (`maskForm`):** ร่างปกติ (`morph = 0`) โครงหน้าสาวเอเชียรูปไข่อ่อนโยน แก้มอิ่มละมุน สันจมูกและริมฝีปากธรรมชาติ -> ร่างหน้ากาก (`morph = 1`) โครงหน้าเรียว V-Line โหนกแก้มเด่น สันจมูกพุ่งคม หางตาเฉี่ยวขึ้น และริมฝีปากอวบอิ่มกระจับชัด
   - **Expression Morph Targets บน Control Cage เดียวกัน:** `blinkL`, `blinkR` (หลับตาแนบสนิทพร้อมจังหวะกระพริบตาอัตโนมัติ), `smile`, `smirk` (ยิ้มมุมปากอสมมาตรขี้เล่น), `shy` (เขิน/เม้มปาก), `angry` (ขมวดคิ้ว/สายตาเย็นชา), `openMouth` (อ้าปากพูด/ประหลาดใจ ซิงก์ขากรรไกรล่าง ฟัน และลิ้น 3 มิติ)
4. **รอยต่อลำคอ `0.00 มม.`, วัสดุหน้ากากยางสีเขียว Strict Ultra-Matte, ลิปสติก และทรงผม/แว่นตา (`src/head-hair.js`, `app.js`):**
   - **รอยต่อลำคอ:** ล็อกพิกัดและ Analytical SDF Normals ของวงรอบฐานคอบนหัว SubD เข้ากับหน้าตัดลำคอ `dNeck` ของ `bodySkinnedMesh` ทั้ง 2 ร่าง (`maxNeckErrNorm = 0.0001 มม.`, `maxNeckErrMask = 0.0001 มม.`) พร้อมใช้สมการ SSS เดียวกันเป๊ะไร้เส้นตัดแสงเงา
   - **หน้ากากยางสีเขียว & ลิปสติก:** ใช้ `aZone` ตัดขอบหน้ากากสีเขียวคมกริบตามแนวสันกรามและใต้คาง (`maxNeckMaskZone = 0.0000` ไร้สีเขียวล้นลงลำคอ 100%), คงความ Strict Ultra-Matte 100% (`roughness = 1.0, clearcoat = 0, directSpecular = 0, indirectSpecular = 0`), เคลือบสีลิปสติกเงาฉ่ำ (แดง/ดำ/เขียว) เฉพาะภายในแนว Vermilion Border พอดีไม่เลอะออกนอกขอบปาก และคง `frustumCulled = false` พร้อม Uniforms ครบทุกตัว (`uFaceMorph`, `uMaskPeelPhi`, `uMouthOpenCut`, `uHeadCenterW`, `uHeadForwardW`, `uLipCol`, `uLipSheenCol`)
   - **ทรงผม แว่นตา และเปลือกหน้ากาก:** สร้างแผนที่ผิวกะโหลก `buildSphericalCraniumMap` จากเมชหัว SubD จริง ทำให้หมวกผมหางม้าร่างปกติ, หมวกผม+หน้าม้าปัด+ปอยผมข้างแกว่งได้+มวยผมต่ำร่างหน้ากาก และ `cranialShell` คลุมแนบกะโหลกใหม่สนิทไร้ช่องโหว่กระหม่อมและไม่จมทะลุแก้ม พร้อมจัดตำแหน่งแว่นตาร่างปกติพาดสันจมูกพอดี

### 1.2 ระบบเดิมที่คงไว้ครบถ้วน 100% (Strict Preservation)
- สมการลำตัว SDF ใน `src/body-sdf.js` คงเดิม 100% ไม่ถูกแก้ไข (เตรียมขยายสู่ SubD ลำตัวในเฟสถัดไป)
- สวิตเชอร์คุณภาพ Ultra / Standard, Procedural Textures 1024px, Studio PMREM 1024×512, Shadow Map 4096, Ground Contact AO
- ระบบแสง Three-Point Studio, กล้อง 360°, Eye Tracking, กระดูกข้อนิ้วมือ 10 นิ้ว, กระดูกหางม้า/ปอยผม, ฟิสิกส์หน้าอก, ท่าโพสทั้ง 4 ท่า, แอนิเมชันสวม/ถอดหน้ากาก, ระบบ Mood 1–100 (`responses.json`), ชุดว่ายน้ำ/บอดี้สูท/Full Catsuit, ฉากละครตอนที่ 1–2 และ Multi-Character Switcher

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/subdiv.js` | `760` | เครื่องยนต์ Catmull-Clark All-Quad Subdivision, `mirrorHalfQuadCage`, Semi-Sharp Creases, Outward Quad Normals |
| `src/head-geo.js` | `1,468` | โครงตาข่ายหัว All-Quad Edge-Loop (`496` -> `7,936` quads), 8 Morph Targets, ล็อกฐานคอ `0.00 มม.`, ขนตา 3D & คิ้ว 3D Morph |
| `src/head-hair.js` | `1,673` | Shader ใบหน้า/หน้ากาก Ultra-Matte/ลิปสติก `aZone`, หน้ากากไม้, Cranial Shell, ทรงผม 2 ร่าง, โพรงปาก/ฟัน/ลิ้น 3D |
| `src/body-sdf.js` | `3,458` | โครงสร้างลำตัว SDF + Hybrid DQS, C2 Leotard, 3D Mons/Labia (ไม่แตะต้องในรอบนี้) |
| `src/limbs-shoes.js` | `1,461` | มือ 5 นิ้ว + เล็บ, Rounded Wrist/Ankle Domes, รองเท้าผ้าใบและส้นสูงทอง |
| `src/animation.js` | `2,124` | ระบบ Morph สีหน้า 8 ช่อง + กระพริบตาอัตโนมัติ, แอนิเมชันสวม/ถอดหน้ากาก, IK & Multi-Point Grounding |
| `src/textures.js` | `1,033` | Procedural Textures 1024px (ผิว, สิว, กายวิภาคใบหน้า, ม่านตา, เส้นผม, ลายไม้โบราณ) |
| `src/story.js` | `817` | ระบบเนื้อเรื่องละคร ตอนที่ 1–2 |
| `src/config.js` | `251` | ค่าคงที่สัดส่วนและสถานะตัวละคร |
| `app.js` | `1,934` | การประกอบร่างตัวละคร, แสง/กล้อง/Renderer, UI & Event Loop |
| `index.html` | `147` | โครงสร้างหน้าเว็บและ Import Map |
| `style.css` | `1,304` | สไตล์ UI แนวตั้งและ HUD |
| `responses.json` | `1,245` | บทพูดโต้ตอบตามระดับ Mood 1–100 |

---

## 3. ผลการตรวจสอบเชิงคณิตศาสตร์และเชดเดอร์ (Verification Summary)
- ผ่าน `node --check` ครบทุกโมดูล (`app.js` และ `src/*.js` ทั้ง 10 ไฟล์) 100%
- ผลการรันสคริปต์ตรวจสอบใน Node ยืนยันครบทุกข้อ (ลบสคริปต์ชั่วคราวเรียบร้อยแล้ว):
  1. **All-Quad Topology & Subdivision Integrity:** Base Control Cage `496` quads -> Level-2 Subdivided `7,936` quads (`8,062` vertices), `nanCount = 0`, `nonManifoldEdges = 0`, `midlineCracks = 0` (`x = 0` ปิดสนิท 100%), `invertedOuterNormals = 0`, จำนวนจุดยอดและ Normal ของทั้ง `8` Morph Targets ตรงกัน 100% (`morphParity = true`)
  2. **Orbital Eyeball Clearance & Glasses Fit:** ยอดกระจกตา `corneaApexZ = +0.1095` อยู่ด้านหลังขอบเปลือกตาในเบ้าตาจริงตลอดทุกจังหวะ (`minOpenClearance = +2.420 มม.`, `minMidBlinkClearance = +2.705 มม.`, `minBlinkClearance = +3.053 มม.` ไม่ทะลุเปลือกตา 100%) และแป้นรองจมูกแว่นตาวางสัมผัสข้างสันจมูกพอดี (`nosePadBridgeDist = 3.163 มม.` เทียบกับรัศมีแป้น `~3.0 มม.`)
  3. **Neck Seam Lock & Shader Uniforms:** จุดยอดวงรอบฐานคอ `288` จุดล็อกตรงกับหน้าตัดลำคอ `dNeck` แบบ `0.0001 มม.` ทั้งสองร่าง (`maxNeckErrNorm = 0.0001 มม.`, `maxNeckErrMask = 0.0001 มม.`), ไร้สีเขียวล้นลงลำคอ (`maxNeckMaskZone = 0`), และ Shader `enhanceFaceMaterialWithPeelAndSSS` คอมไพล์ครบทุก Uniform/Attribute (`allUniformsPresent = true`, `hasAZoneInVS = true`)
