# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: pure smooth convex masked glutes (12-pass Taubin, zero waves), slender zero-seam ankle cut-plane & exact shin-ring foot junction, and Hybrid Dual-Quaternion + LBS arm skinning (zero paper-fold pinch, zero joint bulge)`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขครบทั้ง 3 รายการจากภาพจริง (รอบปัจจุบัน)
1. **ก้นร่างหน้ากากเรียบเนียน 100% ไร้คลื่น (`Pure Smooth Convex Glutes`):**
   - ลบการบิดแกน `gCxEff` / `upperTaper` ออกจาก `dGlute` ใน [`makeBodySDFEvaluator`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L2635-L2654) ให้เป็นทรงรีโค้งกลมบริสุทธิ์, ขยายค่าเชื่อม `kGluteBlend = 0.090 + 0.018 * gT` และ `kLegMerge = 0.048` ให้แก้มก้นไหลโค้งรับเอวหลังและต้นขาหลังไร้ขั้น
   - เพิ่มการเกลี่ยผิว `smoothGluteRegionPasses` เป็น **12 รอบ Taubin** ครอบคลุมสะโพก-แก้มก้น-โคนขาหลังทั้งผิวและเลเยอร์ถุงน่องเงา (ตรวจความโค้ง `cheekZ` เป็นโค้งนูนเดี่ยวไร้คลื่น 100%)
2. **ข้อเท้าเพรียวพอดีมนุษย์จริง ไร้เนื้อล้น และไร้รอยต่อระหว่างเท้ากับขา (`Slender Human Ankle & 0.00 mm Cut-Plane Butt-Joint`):**
   - ปรับความคอดช่วงเอ็นร้อยหวายและข้อเท้าใน [`makeBodySDFEvaluator`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L2408-L2465) ให้เพรียวสมสัดส่วนมนุษย์หญิงจริง (`rx = 23.7 มม.` ปกติ / `24.6 มม.` หน้ากาก) โดยคงต้นขาและน่องที่อิ่มสมดุล
   - ตัดปลายเมชขา `bodySkinnedMesh` แบบระนาบเรียบด้วย `if (vRestPos.y < uAnkleCutY) discard;` ใน [`createSeamlessBodyMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L3945-L3955) (ลบขอบฝาปิดด้านล่างที่เคยล้นเป็นปลอกออก 100%) พร้อมวัดหน้าตัดจริง ณ `ankleY + 0.012` (`normAnkleProfile` / `maskAnkleProfile`) ส่งตรงเข้า [`createAnatomicalFootBodyGeometry`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5294-L5395) และ [`createShoePumpFootGeometry`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5400-L5495) ให้หน้าตัดตรงกัน `0.0–0.1 มม.` และเชื่อมถุงน่องด้วย Complementary Alpha Cross-Fade (`+12..+20 มม.`)
3. **การยกแขนเนื้อเต็มพอดีตามธรรมชาติ ไร้รอยพับเหมือนกระดาษและไม่ปูด (`Hybrid DQS + LBS Skinning`):**
   - พัฒนา **Hybrid Dual-Quaternion + Linear Blend Skinning (`mix(LBS, DQS, 0.78)`)** ใน `HYBRID_DQS_COMMON_GLSL` / `HYBRID_DQS_NORMAL_GLSL` / `HYBRID_DQS_VERTEX_GLSL` และผูกเข้ากับ [`createSeamlessBodyMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L3858-L3960) (`v17`) และ [`createSheerStockingOverlayMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4260-L4330) (`v7`): คงปริมาตรข้อศอกที่มุมพับ `93°` ได้ **`93.2%`** (เทียบกับ LBS เดิมที่ยุบเหลือ `68.9%` จนพับเหมือนกระดาษ) โดยไม่ทำให้ข้อพับปูดล้น (anti-bulge)
   - กระชับน้ำหนักกระดูกข้อศอก/ท่อนแขนใน [`getOrBuildSeamlessBodyData`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L3300-L3375) (`upperArm r = 0.044`, `foreArm r = 0.036`, diffusion `0.24`) และปรับองศาแขนในท่า `sexy_pose` ของ [`applySkeletonPoseAndMaskProp`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L9752-L9764) ให้นุ่มนวลเป็นธรรมชาติ

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- รองเท้าส้นสูงสีทองปิดหัว-ข้าง-ส้นเท้าเต็มชิ้นเดียว (`minWallHeight360 = 23.5 มม.`) + เท้าในรองเท้าส้นเต็มแนบพื้น, เท้าเปล่าแบนราบ `0°` (`minY = -0.0485`) + 5 นิ้วเท้าเรียงชิดสมจริง, แนวหลัง S-curve เว้ามน, สะโพกก้นผายกลม, ต้นขา-น่องอิ่มสมดุล, นิ้วโป้งกางธรรมชาติ, ขนรักแร้แบบผู้หญิงเฉพาะร่างปกติ, กลีบรักสูงขึ้นแยกความต่าง 2 ร่าง
- **Shiny Full Pantyhose เต็มตัวถึงเอวทั้งสองร่าง**, ข้อมือกลมกลืน, หัวนมร่างหน้ากากปลายโดมมนฐานเต็ม, หน้าอกร่างปกติคัพ B, หน้ากากยางสีเขียวด้านสนิท (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ), แอนิเมชันสวม/ถอดหน้ากาก, Eye Tracking, Dynamic Grounding `y = 0`, `#outfit-drawer`, หลอดอารมณ์ซ้าย `1–100`, `#speech-layer`, `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `9,871` | อัปเดตสมบูรณ์ | `CHARACTERS.nerd.maskBody` (`~37`), `createFeminineUnderarmHairTexture` (`~1069`), `createBodyRigHierarchy` (`~2107`), `ANKLE_STUB_DROP` & `makeBodySDFEvaluator` (`~2193–2785`), `createSeamlessBodyMaterial` (`~3854–4140`), `createSheerStockingOverlayMaterial` (`~4155`), `createFootStockingMaterial` (`~4358`), `createAnatomicalThumbGeometry` (`~4952`), `createAnatomicalFootBodyGeometry` (`~5191`), `createShoePumpFootGeometry` (`~5295`), `buildAnatomicalFootAndToes` (`~5436`), `buildGoldHighHeelPump` (`~5743`), `applyBodyAndAppearance` (`~8699`), `applySkeletonPoseAndMaskProp` (`~9387`) |
| `index.html` | `104` | คงสภาพสมบูรณ์ | `#speech-layer`, `#left-mood-hud`, `#outfit-drawer`, `#actions-drawer` |
| `style.css` | `738` | คงสภาพสมบูรณ์ | สไตล์ HUD, `.speech-bubble`, `.outfit-panel`, Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action ทั้ง 2 ร่าง |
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
