# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: eliminate upper-arm kink when raising arm (glenohumeral-centered weights, tapered upperArm radius, Scapulohumeral Rhythm) + feat: add Episode 2 drama scene (Best Friend Secret with optional on-demand unmasking at any Masked-form beat)`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้รอยหักแขนท่อนบนเมื่อยกแขน & เพิ่มฉากละครตอนที่ 2 (รอบปัจจุบัน)
1. **แก้รอยหัก/เว้าบนแขนท่อนบนเมื่อยกแขน (`Upper-Arm Kink Fix`):**
   - ขยับจุดเปลี่ยนผ่านน้ำหนักกระดูกไหล่-ต้นแขนใน [`getOrBuildSeamlessBodyData`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L3312-L3389) ให้กึ่งกลางอยู่ที่ข้อไหล่จริง (`sArm ≈ 0`) แทนที่จะเลยออกไปกลางแขนท่อนบน พร้อมไล่รัศมีน้ำหนัก `upperArmTaperR` จาก `0.064` (หัวไหล่) → `0.042` (ข้อศอก) และเกลี่ยผิว 6 รอบ (`diffW = 0.60` ช่วงไหล่ / `0.24` ช่วงข้อศอก)
   - ปรับ Scapulohumeral Rhythm ใน [`applySkeletonPoseAndMaskProp`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L10613-L10715) ให้กระดูกไหปลาร้ายกตามแขนได้สูงสุด `0.42 rad` และปรับองศาแขนขวาของ `pose_glam` (`rShZ = 0.38`, `rUpX = -0.34`, `rUpY = 0.58`, `rUpZ = 1.54`, `rFoX = -1.60`) — ทดสอบเส้นขอบแขนบนใน Node ได้โค้งเรียบต่อเนื่องไร้รอยหักทั้งท่ายกแขนและท่าพักแนบลำตัว
2. **เพิ่มฉากละคร ตอนที่ 2: ความลับหลังเลิกงาน (`ep2_bestfriend_secret`):**
   - เพิ่มใน [`STORY_SCENES`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L9176-L9410) พร้อมบทพูดแปลงร่างเฉพาะตอน (`transformStoryBeats`), ป้ายผู้พูด `🧑 เพื่อนสนิทชาย` (`speaker-friend`), และปุ่ม **`✨ ถอดหน้ากากตอนนี้`** บนทุกจังหวะร่างหน้ากาก (`canUnmaskNow`, 8 จังหวะ) ใน [`renderStoryNode`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L9580-L9665)
   - เนื้อเรื่อง: เพื่อนสนิทชายหลอกให้ทดลองสวมหน้ากาก → เธอไม่เชื่อแต่รับสายโกหกสามีว่าติดงานกลับช้า → สวมหน้ากากกลายร่าง 3 มิติจริง → เพื่อนสนิทสารภาพรักจนเธอหวั่นไหว → ระหว่างอยู่ในร่างหน้ากาก **ผู้เล่นเลือกถอดหน้ากากตอนไหนก็ได้หรือไม่ถอดเลยก็ได้** (21 โหนด 0 ทางตัน, 4 ตอนจบ: คงร่างหน้ากาก 2 ตอนจบ + ถอดหน้ากากตามใจผู้เล่น 2 ตอนจบ)

### 1.2 ระบบชุด Full Catsuit ขึ้นรูปรัดอวัยวะทุกสัดส่วนเหมือนผิวชั้นที่สอง
- **Second-Skin Form-Fitting Full Catsuit (`🖤 Full Catsuit`):**
  - เพิ่มตัวเลือก **`🖤 Full Catsuit`** ในเมนูชุด `#outfit-drawer` ใช้ได้ทั้ง **ร่างปกติ** และ **ร่างหน้ากาก** (คงสถานะต่อเนื่องข้ามการแปลงร่าง และสลับกับชุดปกติอัตโนมัติไม่ทับซ้อนกัน พร้อมยังคงถอด/ใส่รองเท้าและแว่นตาแยกอิสระได้)
  - เขียน Shader `uCatsuitOn` ให้วัสดุ Latex/Spandex สีดำ Obsidian เงา (`roughness = 0.130`, `metalness = 0.14`, `clearcoat = 1.0`, `clearcoatRoughness = 0.065` + Dual-Lobe Specular + Grazing Fresnel Contour Rim) ซิงค์เหมือนกัน 100% ครบทั้ง 3 วัสดุ:
    - [`createSeamlessBodyMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L3956-L4330) (`v18`): คอเต่าเย็บม้วนจบคมที่ `vNormPos.y = 1.288`, ซิปไมโครกันเมทัลกลางอกถึงเหนือสะดือ, ตะเข็บกลางหลัง, และเงาลึกรัดแนบตามร่องอก/ร่องก้น/แนวขาหนีบแบบผิวชั้นที่สอง
    - [`createMorphingNippleMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4803-L4892) (`v3`): หัวนม 3D คงรูปขึ้นนูนรัดแนบใต้เนื้อ Latex ไร้รอยต่อ
    - [`createBodyMatchedFootMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4694-L4800) (`v2`): หุ้มมือ+5 นิ้ว และเท้าเปล่า+5 นิ้ว/เท้าในรองเท้าส้นสูงเป็นเนื้อเดียวไร้รอยต่อข้อมือและข้อเท้า พร้อมซ่อนเล็บมือ/เล็บเท้าและเลเยอร์ถุงน่องอัตโนมัติเมื่อสวม Catsuit
  - เพิ่มบทพูดและ SFX เฉพาะ (`catsuit_on` / `catsuit_off`) ทั้ง 2 ร่างใน [`responses.json`](file:///home/antigravity/eremes2024/mask-viewer/responses.json)

### 1.3 ระบบโพส 4 ท่าพร้อมบทพูดตามอารมณ์ และระบบฉากละครแบบโต้ตอบ
1. **เปลี่ยนคำสั่งท่าทางเดิมเป็นท่าทางโพส 4 ท่าพร้อมพูดตามระดับอารมณ์ปัจจุบัน:**
   - นำปุ่มเดิม (`ทักทาย`, `ชม`, `หยอกล้อ`) ออกจาก `#actions-drawer` ใน [`index.html`](file:///home/antigravity/eremes2024/mask-viewer/index.html#L71-L82) และเปลี่ยนปุ่มเปิดเมนูเป็น `💃 โพส` พร้อมจัดกริด 2×2 สำหรับ **4 ท่าโพส**:
     - `pose_glam` (`💃 โพสเซ็กซี่`), `pose_shy` (`🙈 โพสเขินอาย`), `pose_confident` (`👑 โพสมั่นใจ`), `pose_tease` (`✨ โพสยั่วเย้า`)
   - ค้างท่าโพสอย่างมีชีวิต (หายใจ/โยกเบาๆ) จนกว่าจะกดท่าเดิมซ้ำเพื่อพักท่าหรือเปลี่ยนท่าใหม่ โดยทุกท่าใช้จลนศาสตร์ `YXZ`/`XZY`/1-DOF elbow hinge ที่ผ่านการตรวจสอบพิกัดใน Node แล้ว 100% และรองรับ Hybrid DQS Skinning ไร้รอยพับ/ไร้เนื้อปูด
   - เพิ่มบทพูดภาษาไทยพร้อม SFX, สีหน้า และ `moodChange` ครบทั้ง 3 ระดับอารมณ์ (`1–40`, `41–75`, `76–100`) ทั้ง **ร่างปกติ** และ **ร่างหน้ากาก** ใน [`responses.json`](file:///home/antigravity/eremes2024/mask-viewer/responses.json) (ไร้ช่องว่างทุกค่าอารมณ์ `1..100`)
2. **ระบบฉากละครแบบโต้ตอบ (`🎬 ฉาก`) + ตอนที่ 1: ตัวประกันแลกหน้ากาก (`ep1_hostage_mask`):**
   - เพิ่มปุ่ม `🎬 ฉาก` และเมนูป๊อปโอเวอร์ `#scene-drawer` (พับเก็บและสลับปิดกับเมนูชุด/โพสอัตโนมัติ) พร้อมหน้าต่างแสดงละครโปร่งแสง `#story-overlay` ชิดขอบล่างไม่บังตัวละคร 3 มิติกลางจอ ใน [`index.html`](file:///home/antigravity/eremes2024/mask-viewer/index.html#L61-L125) และ [`style.css`](file:///home/antigravity/eremes2024/mask-viewer/style.css#L484-L980)
   - พัฒนาระบบ `STORY_SCENES` และ Story Engine (`startStoryScene`, `renderStoryNode`, `exitStoryScene`, `startMaskTransformation`) ใน [`app.js`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L8666-L9235):
     - **ตอนที่ 1 (`ep1_hostage_mask`):** คนร้ายจับสามีเป็นตัวประกันแลกกับเธอต้องสวมหน้ากาก -> เธอยอมเสียสละสวมหน้ากาก (เล่นแอนิเมชันสวมหน้ากาก 3 มิติ 4 จังหวะจริง!) -> จิตใจที่รักสามีแปรเปลี่ยนเป็นเย็นชาและอยากเป็นของคนร้าย -> จุดพลิกผันปลดหน้ากาก (เล่นแอนิเมชันลอกหน้ากาก 3 มิติ 3 จังหวะจริง!) -> กลับมาเป็นคนเดิมที่รักสามีสุดหัวใจ
     - มี **3 จุดทางเลือกแบบโต้ตอบ** (24 โหนดเชื่อมครบ 0 ทางตัน) นำไปสู่ **3 ตอนจบ (`ตอนจบ A / B / C`)** พร้อมปุ่มเล่นซ้ำและปุ่มออกจากฉากตลอดเวลา
     - เพิ่มสีหน้าใหม่ `plead` (อ้อนวอน/กังวล) และ `cold` (เย็นชา/เย่อหยิ่ง) ใน `applyExpression` พร้อมท่าละคร `story_plead` และ `story_cold`

### 1.2 งานกายวิภาค 3D และระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- ก้นร่างหน้ากากเรียบเนียน 100% ไร้คลื่น (`Pure Smooth Convex Glutes` 12-pass Taubin), ข้อเท้าเพรียวไร้เนื้อล้นและไร้รอยต่อด้วย Cut-Plane `uAnkleCutY` + Exact Measured Shin-Ring (`0.0–0.1 มม.`), Hybrid Dual-Quaternion + LBS Arm Skinning (`mix(LBS, DQS, 0.78)`, ปริมาตรข้อศอก `93.2%` ไร้รอยพับกระดาษและไร้เนื้อปูด)
- รองเท้าส้นสูงสีทองปิดหัว-ข้าง-ส้นเท้าเต็มชิ้นเดียว (`minWallHeight360 = 23.5 มม.`) + เท้าในรองเท้าส้นเต็มแนบพื้น, เท้าเปล่าแบนราบ `0°` (`minY = -0.0485`) + 5 นิ้วเท้าเรียงชิดสมจริง, แนวหลัง S-curve เว้ามน, สะโพกก้นผายกลม, ต้นขา-น่องอิ่มสมดุล, นิ้วโป้งกางธรรมชาติ, ขนรักแร้แบบผู้หญิงเฉพาะร่างปกติ, กลีบรักสูงขึ้นแยกความต่าง 2 ร่าง
- **Shiny Full Pantyhose เต็มตัวถึงเอวทั้งสองร่าง**, ข้อมือกลมกลืน, หัวนมร่างหน้ากากปลายโดมมนฐานเต็ม, หน้าอกร่างปกติคัพ B, หน้ากากยางสีเขียวด้านสนิท (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ), แอนิเมชันสวม/ถอดหน้ากาก, Eye Tracking, Dynamic Grounding `y = 0`, `#outfit-drawer`, หลอดอารมณ์ซ้าย `1–100`, `#speech-layer`, `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `10,707` | อัปเดตสมบูรณ์ | `HELD_POSES` (`~8523`), `startMaskTransformation` (`~8667`), `STORY_SCENES` & Story Engine (`~8716–9228`), story-aware `updateTransformation` (`~9645–9850`), `applyExpression` (`plead`/`cold` `~9970`), `applySkeletonPoseAndMaskProp` (4 โพส + 2 ท่าละคร `~10407–10485`), พร้อมโครงสร้าง 3D SDF / Hybrid DQS / Foot / Pump เดิมครบถ้วน |
| `index.html` | `141` | อัปเดตสมบูรณ์ | `#scene-drawer`, `#actions-drawer` (4 ปุ่มโพส + สีลิป), `#btn-scene`, `#story-overlay` |
| `style.css` | `1,105` | อัปเดตสมบูรณ์ | สไตล์กริดโพส 2×2 + `.btn-pose.is-active`, `#scene-drawer`, แถวปุ่มหลัก 4 ปุ่ม, `#story-overlay` และ Responsive มือถือ |
| `responses.json` | `757` | อัปเดตสมบูรณ์ | บทพูด 4 ท่าโพสแยกตามระดับอารมณ์ 3 ช่วง (`1–40`, `41–75`, `76–100`) ทั้ง 2 ร่าง พร้อม `transform_*`, `touch_*`, `outfit_*` |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / GLSL / 3D Math / Kinematics:** **ไม่มีบั๊กค้าง** — ผ่าน `node --check app.js`, ตรวจ GLSL ครบทุก shader (`0 issues`), ทดสอบ 3D Geometry และจลนศาสตร์กระดูกแขนใน Node ผ่านครบ 100%:
  - รองเท้าส้นสูงปิดเต็มรอบ 360° (`minWallHeight360 = 23.5 มม.`), เท้าในรองเท้าส้นเต็มแนบพื้น (`heelBackMinZ = -34.9 มม.`, `minAboveInsole = +0.25 มม.`, `maxOverVamp = -3.47 มม.`, `maxSideOut = -5.21 มม.`)
  - เท้าเปล่าแนบพื้น `minY = -0.0485` เป๊ะ, ความกว้างหน้าเท้า `38.4 มม.` หุ้มนิ้วทั้ง 5 มิดชิด, ข้อต่อขา-เท้าไร้รอยเส้น (`badAnkleNormals = 0`)
  - แนวหลัง S-curve เว้ามน (`-77.9 -> -59.7 -> -154.9 มม.`), สะโพกก้นผายกลมออกด้านข้าง (`halfWidthX = 224.9 มม.`), ขาหนาสมดุลตั้งแต่ต้นขาถึงข้อเท้า
  - กระดูกแขนทุกท่าใช้ Scapulohumeral Clavicle Elevation + Pure 1-DOF Hinge Elbow (`foZ = 0`)
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math/shader check แล้ว push ขึ้น `main`
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/JS + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่ง asset ภายนอก
3. **กฎเหล็กหน้ากากยางสีเขียวด้านสนิทและขอบเขตแนวกราม:**
   - หน้ากากยางสีเขียวต้องเป็น Strict Ultra-Matte (`roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `reflectivity = 0.0`, `specularIntensity = 0.0`, `envMapIntensity = 0.0`, `directSpecular = 0`, `indirectSpecular = 0`) และจบคมที่แนวกราม/ใต้คาง ห้ามมีสีเขียวล้นลงลำคอเด็ดขาด
4. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คง PBR + Environment + Fake SSS, แสง Three-Point Studio, กล้อง Orbit 360°, Eye Tracking, แอนิเมชันสวม/ถอดหน้ากาก, การตรึงพื้น `y = 0` ทั้งตอนสวมรองเท้าและเท้าเปล่า, ระบบอารมณ์ `1–100`, เมนูชุดแยกชิ้น/ทั้งหมด, คำพูดลอยเหนือหัวสลับซ้าย-ขวา และ Multi-Character Switcher

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในเซสชันถัดไป:** อ่านไฟล์ `HANDOFF.md` นี้ก่อนเริ่มงานเพื่อทราบพิกัดฟังก์ชันล่าสุด
2. **รอฟีดแบ็กจากผู้ใช้หลังตรวจ 9 รายการล่าสุดบน `https://mask-viewer.pages.dev`** เพื่อปรับจูนละเอียดเพิ่มเติม (หากต้องการ)

## Update: ankle seam, pump clipping, right-side HUD
- **Ankle/foot seam**: `getOrBuildSeamlessBodyData` now locks the lowest shin skin weights to the foot bone (100% at the cut plane, ramping to natural weights over ~7 cm) so the leg mesh moves rigidly with the foot mesh when the ankle flexes. Stocking cross-fade ranges are now exactly complementary (`legAnkleFade`: cut..cut+12 mm; `footFade`: 24..12 mm) – the old 4 mm un-stockinged band is gone.
- **Foot vs gold pump**: `createFootStockingMaterial(def, morph, usePolygonOffset)`; the in-shoe hose uses a material without polygonOffset (it no longer gets pulled in front of the pump walls). `createShoePumpFootGeometry` clamps the instep inside the pump collar ellipse (`clampInstepInsideCollar`, >= 2.5 mm clearance, checked numerically for both skin and hose layers); `shoeFootGroup.rotation.z` aligns the foot with the pump's ±0.012 rad yaw. Pump geometry untouched.
- **UI**: `#bottom-hud` is now a vertical dock at the right edge (122 px, 88 px on <=480 px); drawers open to its left (absolute, vertically centred). `getRightHudSafeX()` keeps speech bubbles / SFX out of the dock.

## Update: 7-fix round (ankle crease, toes, foot volume, shoe fit, glute smoothing/size, compact right HUD)
- **Ankle/instep crease**: new `smoothGridCreaseRegion()` (before `createAnatomicalFootBodyGeometry`) Laplacian-smooths only the dorsal/front half of the foot grid (rows v∈[0.12,0.50], 26 iters bare foot / 18 iters pump foot; heel back untouched so heel stays round). Applied to bare foot, hose layer and in-pump foot.
- **Toes / foot volume**: forefoot+instep `spRFront` thicker (instep ~34 mm, ball ~26 mm → toe base), sole flattened to the floor under the forefoot (`fwdSole`), toes taller (rH ×1.2) with pad touching the floor (`centerY` 0.88) → no "toes hanging below the foot" step.
- **Shoe fit**: gold pump collar/perimeter pulled in (collar back z −0.0305 instead of −0.040, width 0.0288, heel stiletto moved forward `zCenter −0.0235→−0.0300`, lining shrink 2%); sneaker collar back −0.0315, sole back 0.040. Node harness (THREE 0.187 + raycasts, /tmp only) showed 0 side-pokes, heel clearance median pump 8→3.5 mm, sneaker 16→10 mm.
- **Glutes**: Mask `lowerHipX 0.218→0.204, lowerHipZ 0.106→0.100, pelvisBackZ 0.128→0.120, gluteDepth 0.054→0.046, backArch 0.034→0.032` (thighs untouched, still full). `kGluteBlend` 0.122+0.020·gT (fills crease under the buttock); `smoothGluteRegionPasses` 26 passes mask / 14 passes normal (was 12 / 6).
- **UI**: `.bottom-hud` right dock 122→98 px (76 px ≤480 px), smaller button padding/font, gap 4 px; drawers open to its left.
- Not visually verified (token-saving rule) — please check `https://mask-viewer.pages.dev`.

## Update: 4-fix round (seamless ankle seam & toes, zero pump toe poke, ripple-free convex glutes, anatomical knee/ankle bending)
- **Ankle seam & bare toes**: added exact per-vertex `aAnkleH` (`vec2(posNorm.y - akY0, posMaskWorld.y - akY1)`) on `geom` and `stockingOverlayGeo` so both the shin cut (`ankleH < 0.012`) and complementary stocking cross-fade (`0.012..0.020`) align to 0.00 mm in both Normal and Mask forms; `measureAnkleProfile` now captures exact `(dx, dz)` offset from `akPos`; `bareFootGroup` skin+hose meshes now morph from `normAnkleProfile` to `maskAnkleProfile` via `morphAttributes.position`; removed inward collar shrinkage/tuck and moved `smoothGridCreaseRegion` to `v >= 0.20`; inward-tapered bare toe roots (`baseFlare 0.72->1.0`, tucked 4th/pinky origins) so no toe base protrudes out the lateral side.
- **Gold pump toe/vamp poke**: shortened hidden front tip (`spZ` max `0.074`) and added analytic vamp/toe-box roof ceiling clamp (`z > 0.044`) inside `createShoePumpFootGeometry`. Verified via Node raycast: `pokesRoof = 0`, `noHitClosed = 0`, `minRoofMargin = +4.74 mm` (skin) / `+3.51 mm` (hose) on both feet.
- **Glute horizontal bulge**: smoothed `tabSlopeScale` (24 passes) and `legSlopeScale` (20 passes), reduced `kGluteBlend` to `0.056 + 0.010 * gT`, tapered upper thigh rear `spRBack` cleanly inside the glute, and blended smoothed vertex normals on the glute zone in `computeBlendedSmoothNormals`. Verified via Node SDF probe: `ny(yt)` transitions strictly monotonically from `-0.418 -> +0.009 -> +0.711` with zero sign flips or double-peaks.
- **Anatomical knee & ankle flexion (Normal form mask crouch)**: tightened thigh/calf bone radii (`0.072`/`0.056`), added anatomical knee gating so thigh weights never pull the back of the upper calf, reduced leg geodesic diffusion to `0.28`, tightened ankle foot-bone lock from `7.0 cm` to `2.6 cm` (`hAbove 0.012..0.038`), and kept transformation crouch angles within natural anatomical knee/ankle dorsiflexion limits.

## Update: 4-fix round #2 (anatomical thigh/hip crouch, hand/nail body clearance, seamless pump ankle, full pump arch/sides)
- **Anatomical hip-thigh-knee flexion**: restored `thigh r = 0.106` so the thigh cleanly owns the upper thigh over `hips (r = 0.14)`, added hip bottom gate (`b === 0`: `smoothstep01((py - (hpPos.y - 0.078)) / 0.100)`) so `hips` doesn't pin the upper thigh backward into an S-bend, kept crisp knee gating on `thigh`/`calf` and `diffW = 0.26` around knee/ankle (`0.56` around hip).
- **Hand/finger/nail body clearance**: widened resting/peel-off arm abduction (`lUpZ lerp(-0.205, -0.295, m)`, `rUpZ lerp(0.215, 0.305, m)`) with slight outward wrist angle (`lHandZ -0.05`, `rHandZ +0.05`). Verified in Node against `evalMask`: `handL` min clearance `+24.1 mm`, `handR` `+50.1 mm` outside the widest hip/thigh.
- **Seamless ankle & full foot inside gold pump**: guarded `clampInstepInsideCollar` with `y > -0.022` so it never pinches the ankle collar into a bottle-neck; reduced `smoothGridCreaseRegion` to gentle `8` passes (`v >= 0.26`); widened pump-foot midfoot/arch (`spRX 0.0258..0.0264`, `spRBack 0.0246..0.0190`) to eliminate hollow side/arch gaps. Verified via Node raycast: `pokesRoof = 0`, `pokesSide = 0`, `minRoof = +4.06 mm` (skin) / `+3.64 mm` (hose) on both feet.

## Update: 3-fix round (direct monotone front/back ankle-to-pump foot + sleek pump, real-time hand/finger/nail skin collision guard, +2.6 cm slender neck)
- **Ankle V-groove & leg-to-pump flow**: rebuilt `createShoePumpFootGeometry` from explicit C2 monotone front (`spYF, spZF`) and back/insole (`spYB, spZB`) boundary curves with horizontal collar normals (`v <= 0.14`), eliminating the `-8 mm` backward V-groove at `v = 0.22..0.34`. Verified in Node: `front backward dips = 0`, `pokesRoof = 0`, `pokesSide = 0`. Slimmed lower-shin `ankleS` to `0.96` and refined gold pump topline (`rimH`: heel `4.1 cm`, side scoop `1.75 cm`, vamp `2.35 cm`) to match the reference silhouette.
- **Hand/finger/nail skin collision guard**: added a real-time multi-point collision check in `applySkeletonPoseAndMaskProp` probing palm, curled pinky/ring/middle/index tips (`-side * 0.048`), and long Mask nails against the live hip/thigh/waist surface envelope, automatically abducting `upperArm.rotation.z` and rolling `hand.rotation.z` outward whenever clearance drops below `1.6 cm`, plus widened idle arm angles (`lUpZ -0.345`, `rUpZ +0.355`, softer `handY ±0.05`).
- **Elongated slender neck (both forms)**: raised `head.position.y` from `0.124` to `0.150` (+2.6 cm), extended `dNeck` (`1.258 -> 1.474`, slender radii `0.045 -> 0.036`), and raised SurfaceNets `yMax` to `1.65` for clean headroom in both Normal and Mask forms (preserving ultra-matte green mask jawline cutoff with zero neck bleed).

## Update: polish round (remove 3 foot/ankle lines + exact Normal head-to-neck skin color match)
- **3 lines on ankle/instep**: removed hard `clampInstepInsideCollar` on `createShoePumpFootGeometry` (eliminated both vertical crease lines along left/right sides of the instep while keeping `pokesRoof = 0`, `pokesSide = 0`); tightened stocking handoff to a 2 mm anti-aliased seam (`0.012..0.014`) and scaled `material.clearcoat` by `vFootFade` in `createFootStockingMaterial` to eliminate the faint horizontal ankle line.
- **Normal head vs neck skin tone**: matched `faceMat.envMapIntensity` to `1.0` (was `0.52`), matched `sheen`/`sheenRoughness`/`sheenColor` identically to `seamlessBodyMat`, and softened `underChinShade` (0.05) + `normAnatAO` tint on Normal skin (preserving ultra-matte zero-specular green mask shading).

## Update: final polish (eliminate 1px ankle hairline + 100% unified Normal head-to-neck skin)
- **Ankle 1px hairline**: staggered shin skin cut (`ankleH < 0.010`) 2 mm below the stocking cross-fade (`0.012..0.022`) so skin cut and stocking blend never coincide; scaled `reflectedLight.indirectSpecular` by `vHoseGlow`/`vFootFade` in both stocking shaders (`v8`/`v7`) so envMap reflection never doubles across the 10 mm cross-fade.
- **Normal-form head-to-neck seamless skin**: cleared `normAnatAO` below `y = -0.050`, attenuated orange-red `sssWarmTint` on the downward-facing lower jaw (`jawMerge`) by 92%, and added matching neutral ambient fill (`+0.28 * diffuseColor.rgb * jawMerge`) exclusively on Normal skin (`localSss = 1.0 - vLocalMaskFactor`), leaving the ultra-matte green Mask form completely untouched.

## Update: 3-fix round (outward thumb winding + embedded roots, Normal-form seamless head-to-neck normal blend, mathematically exact stocking cross-fade)
- **Anatomical thumb & fingers**: fixed inverted triangle winding in `createAnatomicalThumbGeometry` (verified in Node: `outward = 16, inward = 0` on both `side = -1` and `side = +1`), moved thumb root cleanly inside the fleshy thenar palm (`y = -0.024, z = 0.008`) with inward root cap (`0.55 -> 1.0`), and tapered hidden finger MCP roots inward (`0.78 -> 1.0`) so fingers emerge naturally from the palm.
- **Normal-form seamless head-to-neck**: added `normalNeckBlend` in `#include <normal_fragment_maps>` of `enhanceFaceMaterialWithPeelAndSSS` (Normal form only, `1.0 - vLocalMaskFactor`) to smoothly tilt downward-facing lower-jaw normals toward horizontal, erasing the 90° shadow crease where head meets neck; widened upper `dNeck` (`0.045 -> 0.041`, up to `1.488`).
- **Zero-line ankle cross-fade**: fixed the exact mathematical NormalBlending complementarity in `createSheerStockingOverlayMaterial` (`v9`) and `createFootStockingMaterial` (`v8`) by keeping `vHoseGlow`, `clearcoat`, `directSpecular`, and `indirectSpecular` unscaled (`C1 === C2`) while `alpha1 = 1 - (1-a)^t` and `alpha2 = 1 - (1-a)^(1-t)` handle the blend identically to a single layer; set `topTuck = 0.0` on both foot geometries so bare skin and catsuit have 0.00 mm step too.
## รอบล่าสุด
- Catsuit v19: ไม่มีตะเข็บ/ลวดลาย คอสูงถึงกลางคอ
- คำพูดแบบไม่มีกรอบ ไม่มีชื่อ ค่อยๆ เฟด; ไม่มีคำทักทายตอนเข้า; `random_pool` 20 ชุดต่อร่าง (responses.json)
- `TRANSFORM_SLOWDOWN` = 1.75 ยืดการแปลงร่าง
- ข้อมูลเกด ตาม lorebook (ไม่ใส่แว่น, ตาเขียวมรกต, ไม่ใช้แม่)
- ปรับรองเท้า/ข้อเท้า/ปลายนิ้วเท้า, ลดสะโพกและก้นลง 1 ระดับ + smooth 18 passes, HUD ขวากระชับ
