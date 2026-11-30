# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix(head): repair SubD head manifold/outward normals, faceMat WebGL shader crash, green latex mask coverage & strict mask eyebrow hiding`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 ซ่อมแซมเรขาคณิตส่วนหัว Subdivision, ทิศทาง Outward Normal, Shader หน้ากากยางสีเขียว และกฎเหล็กซ่อนคิ้วร่างหน้ากาก
1. **ซ่อม Topology, Mirror Symmetry, Outward Winding Order และ Relative Morph Targets (`src/subdiv.js`, `src/head-geo.js`):**
   - เพิ่มระบบตรวจสอบความถูกต้อง `validateAllQuadManifold` ยืนยัน Control Cage (`496` quads) และเมชหลัง Catmull-Clark Level 2 (`7,936` quads / `8,062` vertices) เป็น Orientable All-Quad Manifold 100% (`nonManifoldEdges = 0`, `orientationConflicts = 0`, `degenerateQuads = 0`)
   - แก้ปัญหาการพับซ้อนกลับด้านของแถวใต้คาง–ลำคอ (`iv = 10..13`) ให้ไล่ระดับความสูง `Y` แบบ Monotonic รอบทิศทาง 360° พร้อมปรับฝาปิดก้นโพรงรูจมูก (`nostrilDeep`) และขอบในเบ้าตา/ช่องปาก (`r = 4`) ไม่ให้ยุบเป็นเส้นหรือหันเข้าด้านใน
   - เพิ่ม `computeQuadShellSignedVolume` และ `enforceOutwardQuadsAndNormals` ตรวจสอบและบังคับ Signed Volume เป็นบวกเสมอ (`+0.00508` ในร่างปกติ, `+0.004636` ในร่างหน้ากาก) และ Outward CCW Normals `100.0%` / `99.7%` ไร้การโดน Backface Culling
   - แก้ `quadsToTriangles` ให้แบ่งเส้นทแยงมุมสมมาตรซ้าย-ขวาเป๊ะตามเครื่องหมายแกน `X` (`3,954 / 3,954` คู่จุดยอดฝั่ง `-X` และ `+X` สมมาตรระดับ `1.86e-9`, ขอบกึ่งกลาง `x = 0` เชื่อมสนิท `maxMidlineAbsX = 0`, `maxMidlineAbsNx = 0`) และแก้ลำดับจุดยอดคิ้วขวา (`browR`) ไม่ให้หันกลับด้าน
   - เปลี่ยนระบบ Morph Targets ของ `headGeo` และ `lashStrip` เป็น `morphTargetsRelative = true` (Relative Position & Normal Deltas) ป้องกัน `morphTargetBaseInfluence` ติดลบเมื่อผสมหลายอารมณ์พร้อมร่างหน้ากาก
   - ปรับสัดส่วน Bounding Box ศีรษะจริงหลัง Subdivision ให้ตรงสัดส่วนกะโหลกมนุษย์ผู้หญิงเต็มใบ: ร่างปกติ `X = 0.1478 ม., Y = 0.2226 ม., Z = 0.1930 ม.` และร่างหน้ากาก `X = 0.1474 ม., Y = 0.2239 ม., Z = 0.1951 ม.` พร้อมล็อกฐานคอแนบ `dNeck` สนิท
2. **ซ่อม WebGL Shader ของ `faceMat` และหน้ากากยางสีเขียว Strict Ultra-Matte 100% (`src/head-hair.js`):**
   - แก้บั๊ก GLSL Compilation Crash ใน `enhanceFaceMaterialWithPeelAndSSS` ที่อ้างอิง `material.clearcoat` โดยไม่มี `#ifdef USE_CLEARCOAT` เมื่อ `faceMat.clearcoat = 0.0` (ซึ่งเป็นต้นเหตุหลักที่ทำให้เมชหัวและหน้ากากสีเขียวไม่เรนเดอร์) พร้อมย้าย `vMaskFrontKeep` ขึ้นระดับ Fragment Top-level Scope และครอบ `#ifdef USE_SHEEN`
   - ปรับ `aZone` (`maskZone`) ให้คลุมใบหน้า โหนกแก้ม สันกราม และปลายคาง 100% (`iv <= 10`) แล้วตัดจบคมกริบตามแนวร่องใต้กราม/ใต้คาง (`iv = 11`) ก่อนเข้าลำคอ (`iv >= 12` บังคับ `maskZone = 0.000000` ไร้สีเขียวล้นลงลำคอ 100%)
   - รักษาคุณสมบัติ **Strict Ultra-Matte 100%** บนหน้ากากยางสีเขียว (`roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `directSpecular = 0`, `indirectSpecular = 0`) และเคลือบสีลิปสติกฉ่ำ (แดง/ดำ/เขียว) เฉพาะภายในแนวขอบริมฝีปาก `vLipMask` พอดี
3. **บังคับซ่อนคิ้ว 100% ในร่างหน้ากาก — Strict Mask Eyebrow Rule (`src/animation.js`, `src/head-geo.js`, `src/head-hair.js`):**
   - แสดงเมชคิ้ว 3 มิติทรงอ่อนโยนเฉพาะในร่างปกติ (`morph = 0`) และค่อยๆ ลด `opacity -> 0` พร้อมปิด `browL.visible = false` และ `browR.visible = false` ทันทีที่หน้ากากคลุมถึงแนวคิ้วหรืออยู่ในร่างหน้ากาก (`morph = 1`)
   - กลบเงา/ลายบริเวณคิ้วจาก `uFaceAnatomyMap` ในฝั่ง `matteMaskCol` สนิท 100% เพื่อไม่ให้มีรอยคิ้วใดๆ ปรากฏบนหน้ากากยางสีเขียว
4. **จัดวางดวงตา ขนตา ช่องปาก แว่นตา และทรงผมทั้ง 2 ร่าง (`src/head-hair.js`, `app.js`):**
   - ลูกตาซ้าย-ขวาฝังอยู่ในเบ้าตาหลังขอบเปลือกตาพอดี, โพรงปาก/ฟัน/ลิ้นเชื่อมสนิทหลังช่องปาก SubD, แป้นและขาแว่นพาดสันจมูกและขมับใหม่แนบสนิท และหมวกผม/หน้าม้า/โคนหางม้า/มวยผมต่ำทั้ง 2 ร่างครอบกะโหลกใหม่พอดีไม่ลอยและไม่กินพื้นที่หน้าผาก

### 1.2 ระบบเดิมที่คงไว้ครบถ้วน 100% (Strict Preservation)
- `src/body-sdf.js` ไม่ถูกแก้ไข 100% (คงสรีระลำตัว ท่าโพส และระบบเฟส 3 เดิมทั้งหมด)
- คงระบบแสง Three-Point Studio, สวิตเชอร์ Ultra / Standard, กล้อง 360°, Eye Tracking, กระดูกข้อนิ้วมือ 10 นิ้ว, กระดูกหางม้า/ปอยผม, ฟิสิกส์หน้าอก, ท่าโพสทั้ง 4 ท่า, ระบบ Mood 1–100 (`responses.json`), เมนูชุด (รวม Full Catsuit), เมนู UI แนวตั้ง, ฉากละครตอนที่ 1–2 และ Multi-Character Switcher เดิมครบ 100%

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/subdiv.js` | `1,047` | เครื่องยนต์ Catmull-Clark All-Quad Subdivision, Manifold/Volume Check, Mirror-Symmetric Triangulation & Outward Normals |
| `src/head-geo.js` | `1,487` | โครงตาข่ายหัว All-Quad Edge-Loop (`496` -> `7,936` quads), Relative Morph Targets 8 ช่อง, ล็อกฐานคอ, ขนตา 3D & คิ้วร่างปกติ |
| `src/head-hair.js` | `1,682` | Shader ใบหน้า/หน้ากากยางสีเขียว Strict Ultra-Matte/ลิปสติก `aZone`, หน้ากากไม้, Cranial Shell, ทรงผม 2 ร่าง, โพรงปาก 3D |
| `src/body-sdf.js` | `3,458` | โครงสร้างลำตัว SDF + Hybrid DQS, C2 Leotard, 3D Mons/Labia (ไม่แตะต้องในรอบนี้) |
| `src/limbs-shoes.js` | `1,461` | มือ 5 นิ้ว + เล็บ, Rounded Wrist/Ankle Domes, รองเท้าผ้าใบและส้นสูงทอง |
| `src/animation.js` | `2,127` | ระบบ Morph สีหน้า 8 ช่อง, Strict Mask Eyebrow Hiding, แอนิเมชันสวม/ถอดหน้ากาก, IK & Multi-Point Grounding |
| `src/textures.js` | `1,033` | Procedural Textures 1024px (ผิว, สิว, กายวิภาคใบหน้า, ม่านตา, เส้นผม, ลายไม้โบราณ) |
| `src/story.js` | `817` | ระบบเนื้อเรื่องละคร ตอนที่ 1–2 |
| `src/config.js` | `251` | ค่าคงที่สัดส่วนและสถานะตัวละคร |
| `app.js` | `1,934` | การประกอบร่างตัวละคร, แสง/กล้อง/Renderer, UI & Event Loop |
| `index.html` | `147` | โครงสร้างหน้าเว็บและ Import Map |
| `style.css` | `1,304` | สไตล์ UI แนวตั้งและ HUD |
| `responses.json` | `1,245` | บทพูดโต้ตอบตามระดับ Mood 1–100 |

---

## 3. ผลการตรวจสอบตัวเลขจริง 5 ข้อ (Node Verification Summary)
- ผ่าน `node --check` ครบทุกไฟล์ (`app.js` และ `src/*.js`) 100%
- ผลยืนยันตัวเลขจริงจากการรันตรวจสอบใน Node (ลบสคริปต์ชั่วคราวเรียบร้อยแล้ว):
  1. **Outward Normals & Signed Volume:** `normOutwardPct = 100.00%`, `maskOutwardPct = 99.70%` (> 99%), `signedVolumeNorm = +0.005080 > 0`, `signedVolumeMask = +0.004636 > 0`, `orientationConflicts = 0`, `nonManifoldEdges = 0`
  2. **Mirror Symmetry & Watertight Midline (`x = 0`):** จุดยอดฝั่ง `-X` และ `+X` จับคู่สมมาตรครบ `3,954 / 3,954` จุด (`maxMirrorPosErr = 1.86e-9`, `maxMirrorNrmErr = 1.37e-7`), เส้นกึ่งกลาง `154` จุดปิดสนิท `maxMidlineAbsX = 0`, `maxMidlineAbsNx = 0`
  3. **Full Human Female Skull Bounding Box:** ร่างปกติ `X = 0.1478 ม., Y = 0.2226 ม., Z = 0.1930 ม.` | ร่างหน้ากาก `X = 0.1474 ม., Y = 0.2239 ม., Z = 0.1951 ม.` (เต็มทรงกะโหลกมนุษย์ผู้หญิง ไม่ยุบเป็นแถบ)
  4. **Green Latex Mask Coverage & Shader Safety:** คลุมพื้นที่ใบหน้าฝั่งหน้า (`z > 0`) ครบ `100.00%` (`4,679 / 4,679` จุดยอดใบหน้า) ใน `morph = 1`, จบคมกริบก่อนลำคอ (`maxNeckMaskZone = 0`), และครอบ `#ifdef USE_CLEARCOAT` ปลอดภัย 100%
  5. **Strict Mask Eyebrow Rule:** ร่างปกติ `browsVisibleNormal = true` (`visible = true`), ร่างหน้ากาก `browsHiddenMask = true` (`browL.visible = false`, `browR.visible = false`, `browOpacity = 0`)
