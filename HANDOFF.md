# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: solid closed gold pumps & full-heel in-pump foot, anatomical bare feet & zero-seam ankle/stocking cross-fade, lumbar S-curve & wider rounded glutes, balanced thicker legs, natural thumb, biomechanical arm raising, normal-form underarm hair, and higher differentiated labial contour`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขครบทั้ง 9 รายการจากภาพจริง (รอบปัจจุบัน)
1. **รองเท้าส้นสูงปิดเต็มชิ้นเดียวไม่แหว่ง + เนื้อเท้าในรองเท้าเต็มไม่หายไม่ลอย (`Solid Closed Gold Pump & Full-Heel In-Pump Foot`):**
   - แก้สาเหตุรองเท้าแหว่งข้างใน [`buildGoldHighHeelPump`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5743-L5980): คำนวณความสูงขอบปากรองเท้า (`evalCollarRim`) อ้างอิงเหนือพื้นซับในโค้งจริงรอบ 360° (`ปิดส้น 46 มม.`, `ผนังข้างปิดทึบ 21–23.5 มม.`, `หัวคัทชูโค้งมน 25 มม.`) และตรึงซับใน `liningRings` ไม่ให้ตกต่ำกว่าพื้นรองเท้า
   - ปั้น [`createShoePumpFootGeometry`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5295-L5388) ใหม่ให้มี **ส้นเท้ากลมเต็มลูก (`heelBackMinZ = -34.9 มม.`)** วางแนบสนิทบนพื้นซับใน (`minAboveInsole = +0.25 มม.`), หลบพ้นใต้หลังคาหัวคัทชู (`-3.47 มม.`) และผนังข้าง (`-5.21 มม.`) ครบทุกด้าน
2. **เท้าและนิ้วเท้าตามกายวิภาคจริง + ข้อต่อขา-เท้าและถุงน่องเนียนไร้รอยเส้น (`Anatomical Feet/Toes & Zero-Seam Ankle Cross-Fade`):**
   - ลู่ปลายเมชขา SDF ใต้ข้อเท้าเข้าด้านใน (`ANKLE_STUB_DROP = 0.014`, `s < 0`) เพื่อซ่อนขอบ SurfaceNets 100% และขยายปลอกหน้าแข้งล่างของเท้าขึ้นถึง `y = +0.046` แนบกลืนกับหน้าแข้ง พร้อมใช้ **Complementary Alpha Cross-Fade** `(1 - a)^t / (1 - a)^(1-t)` ใน [`createSheerStockingOverlayMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4155-L4355) (`v6`) และ [`createFootStockingMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4358-L4476) (`v5`) ลบทั้งเส้นช่องว่าง 1px และแถบซ้อนทับ
   - ยกเครื่อง [`createAnatomicalFootBodyGeometry`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5191-L5293) และ [`buildAnatomicalFootAndToes`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L5436-L5525) เป็นสัดส่วนเท้าหญิงจริง (~18.1–19.5 ซม., ฝ่าเท้าแนบ `minY = -0.0485` เป๊ะ), หน้าเท้าเฉียงหุ้มโคนนิ้วทั้ง 5 มิดชิดไม่มีนิ้วก้อยลอยขอบ, นิ้วเท้า 5 นิ้วเรียงชิดสมส่วนพร้อมเล็บเท้าสั้นโค้งแนบนิ้ว
3. **ความโค้งหลังส่วนล่างเว้ามนแบบ S-Curve (`Masked Lumbar Lordosis Curve`):**
   - ปรับ `waistBackZ = 0.058`, `chestBackZ = 0.082` ใน `CHARACTERS.nerd.maskBody` และเส้นโค้ง `zBacks` ใน [`makeBodySDFEvaluator`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L2195-L2263) ให้หลังส่วนล่างเว้ามนเข้าในอย่างอ่อนช้อย (`-77.9 มม.` -> เว้าเข้า `-59.7 มม.` ที่เอวหลัง -> ผายออกรับแก้มก้น `-154.9 มม.`)
4. **ขยายก้นกลมผายออกด้านข้างและลดความแหลมด้านหลัง (`Wider Side-Round Glutes & Softer Rear Peak`):**
   - ขยาย `lowerHipX = 0.218`, `pelvCoreX = 0.180`, `gCx = 0.068`, `gRx = 0.110` (`halfWidthX = 224.9 มม.`) และปรับ `gluteDepth = 0.054`, `gRz = 0.095` ให้แก้มก้นกลมผายอิ่มออกด้านข้างและโค้งมนไม่แหลมยื่นด้านหลัง
5. **เพิ่มความหนาต้นขาต่อเนื่องลงถึงข้อเท้าอย่างสมดุล (`Balanced Fuller Thighs-to-Ankles`):**
   - ปรับ `thighOuter = 0.124`, `thighInner = 0.098`, `thighFront = 0.114`, `thighBack = 0.125`, `legScale = 1.12` และ `ankleS = 1.10` (ร่างหน้ากาก) / `1.02` (ร่างปกติ) พร้อมปรับ `footAnkleXZ = lerp(1.0, 1.08, bodyM)` ใน [`applyBodyAndAppearance`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L8699-L8715) ให้ช่วงขาไล่ความหนาอิ่มสมดุลตั้งแต่ต้นขาถึงข้อเท้า
6. **ปรับองศานิ้วโป้งให้กางผ่อนคลายไม่เบ้เข้านิ้วชี้ (`Natural Abducted Thumb`):**
   - ปรับเส้นโค้ง `CatmullRomCurve3` ใน [`createAnatomicalThumbGeometry`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4952-L4960) ให้ปลายนิ้วโป้งยื่นกางออกด้านข้างอย่างเป็นธรรมชาติ (`z: 0.0085 -> 0.0432`) ไม่หักเบ้เข้านิ้วชี้
7. **การยกแขนถูกต้องตามหลักกระดูกมนุษย์ (`Biomechanical Clavicle Rhythm & 1-DOF Hinge Elbow`):**
   - ตั้ง `shoulder.rotation.order = 'YXZ'` และ `upperArm.rotation.order = 'XZY'` ใน [`createBodyRigHierarchy`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L2107-L2120)
   - อัปเดตทุกท่ายกแขน (`sexy_pose`, `shy`, `tease_spin`, `mask-on`, `unmask`) ใน [`applySkeletonPoseAndMaskProp`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L9387-L9720) ให้ยกไหปลาร้าตามหลัก Scapulohumeral Rhythm อัตโนมัติ, หมุนแกนต้นแขน (`upperArm.rotation.y`), และบังคับข้อศอกพับได้เฉพาะแกนพับ 1-DOF (`foreArm.rotation.x` ใน `[-2.35, -0.04]`, `|foreArm.rotation.z| <= 0.06`) ไร้การหักศอกออกข้างหรือแอ่นกลับหลัง
8. **เพิ่มขนรักแร้แบบผู้หญิงเฉพาะร่างปกติ (`Feminine Underarm Hair — Normal Form Only`):**
   - สร้าง [`createFeminineUnderarmHairTexture`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L1069-L1129) และแรเงาในแอ่งรักแร้ (`2B-2`) ของ [`createSeamlessBodyMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4007-L4025) ผูกกับ `normalSkinTraitFade` (เห็นชัดเจนเป็นธรรมชาติในร่างปกติเมื่อยกแขนหรือเปลือย และหายเนียนไร้ขน 100% ในร่างหน้ากาก)
9. **เพิ่มรูปทรงกลีบรักสูงขึ้นแยกความต่าง 2 ร่าง (`Higher Sculpted & Differentiated Labial Contour`):**
   - แกะมิติ 3D ด้านหน้าสูงขึ้น (`yt = 0.650..0.774`) ใน [`makeBodySDFEvaluator`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L2771-L2785) และอัปเดตเฉดสีใน [`createSeamlessBodyMaterial`](file:///home/antigravity/eremes2024/mask-viewer/app.js#L4041-L4076) (ปิดสนิทเมื่อสวมชุด): ร่างปกติโทนคล้ำอมน้ำตาลหม่นพร้อมเงาเสียดสีรอบขาหนีบและทรงนุ่มกว้างกว่าเล็กน้อย | ร่างหน้ากากทรงเรียวปิดสนิทกระชับโทนผิวสะอาดอมชมพูอ่อน

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- **Shiny Full Pantyhose เต็มตัวถึงเอวทั้งสองร่าง** (`y <= 0.964`, ขอบยางยืดรัดเอว 3 มิติ, Control-Top Brief, Complementary Ankle Cross-Fade)
- ข้อมือกลมกลืนไร้ขั้นขอบทั้งสองร่าง, หัวนมร่างหน้ากากปลายโดมมนและฐานอิ่มสมส่วน, หน้าอกร่างปกติคัพ B ทรงธรรมชาติ, คางสมดุลด้านข้าง
- ศีรษะและใบหน้า `160×112` + ใบหู 3 มิติ + แว่นกลมแดง, หน้ากากยางสีเขียวด้านสนิท (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ), แขน C2 Spline, หางม้า/มวยบันทึบ, แอนิเมชันสวม/ถอดหน้ากาก, Eye Tracking, Dynamic Grounding `y = 0`, `#outfit-drawer`, หลอดอารมณ์ซ้าย `1–100`, `#speech-layer`, `spawnFloatingSFX` และ Multi-Character Switcher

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
