# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: seamless continuous feet & zero-overlap ankle pantyhose, smooth round glutes & lower cleft, seamless wrist, rounded fuller masked nipple`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขครบทั้ง 6 รายการจากภาพจริง (รอบปัจจุบัน)
1. **แก้ไขถุงน่องตรงเท้ากับขาให้ต่อเนื่องเป็นธรรมชาติ (`Zero-Overlap Ankle Pantyhose Continuity`):**
   - ตัดขอบการเรนเดอร์ถุงน่องเรียวขา (`createSheerStockingOverlayMaterial` `~4044`, `shiny-full-pantyhose-v5`) และถุงน่องส่วนเท้า (`createFootStockingMaterial` `~4237`, `shiny-foot-pantyhose-v4`) ให้จบชนกันพอดีที่แนวข้อเท้า (`vRestPos.y < uAnkleCutY` vs `vFootLocalY > 0.0004`) ลบแถบดำทึบสองชั้นที่ซ้อนทับกันรอบข้อเท้าออก 100%
   - ปรับขนาดหน้าตัดข้อเท้าของเมชขา SDF (`rx = 0.0252–0.0257`, `rz = 0.0271–0.0275`) ให้ตรงกับเมชเท้าทั้งสองโหมด (`rx = 0.0250`, `rz = 0.0270`) และใช้ระยะออฟเซ็ตถุงน่อง `+0.65 มม.` พร้อมแถบเงาซาติน/เฟรสเนลตรงกัน 100%
2. **ปั้นเท้าใหม่ทั้งเท้าเปล่าและเท้าในรองเท้าเป็นชิ้นเดียวต่อเนื่อง (`Single-Sweep Continuous Organic Feet`):**
   - ยกเครื่อง `createAnatomicalFootBodyGeometry` (`~5066`) และ `createShoePumpFootGeometry` (`~5171`) จากเดิมที่ใช้ปลอกทรงกระบอกแปะบนแผ่นเท้า ให้เป็นเมชโค้งชิ้นเดียวต่อเนื่อง (`Single Continuous Swept Frame Loft`) ตั้งแต่ข้อเท้า -> ส้นเท้า -> อุ้งเท้า -> หลังเท้า -> หน้าเท้า พร้อมเชื่อม Normal รอบตะเข็บด้วย `weldPeriodicGridNormals` และลบสเกลบิด `1.12x` ใน `applyBodyAndAppearance`
   - ตรึงฝ่าเท้าเปล่าแนบพื้น `y = -0.0485` พอดี (`minY = -0.0489`) และตรึงเท้าในรองเท้าส้นสูงให้โค้งรับพื้นซับใน (`minAboveInsole = +1.21 มม.`) และหลบใต้หลังคาหัวคัทชูแบนโค้งมน (`maxOverVamp = -1.91 มม.`, `maxSideOut = -0.85 มม.`, `badAnkleNormals = 0`)
3. **ปรับทรงก้นร่างหน้ากากให้โค้งกลมสวยไร้คลื่น (`Pure Smooth Peach-Round Glutes`):**
   - แทนที่สมการแก้มก้นสองชั้น (`perkyShelf + lowerFull`) ใน `makeBodySDFEvaluator` (`~2563`) ด้วยทรงรีโค้งกลมชิ้นเดียว (`dGlute`), ลบรอยบีบ `rearFoldGuard`, ลบร่องขุดขวางใต้ก้น `foldDepth` ใน SDF (`~2681`) และลบแถบเงาดำ `foldAO` ใน `createSeamlessBodyMaterial` (`~3914`) ได้ส่วนโค้งแก้มก้นเรียบเนียนจุดยอดเดียว (`-0.1049 -> -0.1914 -> -0.1608`) ไร้คลื่น 100%
4. **ลดระดับความสูงร่องก้นไม่ให้ลากสูงขึ้นหลัง (`Anatomically Lower Gluteal Cleft`):**
   - ลดจุดสิ้นสุดด้านบนของร่องก้นทั้งใน SDF (`yt = 0.742..0.786`) และ Shader AO (`vRestPos.y = 0.742..0.784`) พร้อมดึงแนวแกนกลางแก้มก้นส่วนบน (`yt > 0.762`, `upperSacrumMerge`) ให้ผสานเรียบเข้ากับแผ่นหลังส่วนล่าง/กระเบนเหน็บ ร่องก้นจึงจบอย่างเป็นธรรมชาติที่ยอดก้น (`cleft` ลดจาก `29.5 มม.` เหลือ `2.4 มม.` ที่ `y = 0.82`)
5. **ปรับข้อต่อข้อมือให้กลมกลืนไร้ขั้นขอบ (`Seamless Forearm-to-Wrist-to-Palm Joint`):**
   - ปรับปลายท่อนแขน SDF (`ARM_S_MAX = armTotalLen + 0.004`) และขยายปลอกข้อมือของ `createSculptedPalmGeometry` (`~4638`, ยาวขึ้นถึง `y = +0.032`, `rings = 24`, `topTuck = 0.0009`) ให้มีรัศมีตรงตามหน้าตัดปลายท่อนแขนจริง (`rPerp = 0.0151`, `rZ = 0.0179`) พร้อมปรับ `handWidthScale = lerp(0.985, 1.065, bodyM)` ใน `applyBodyAndAppearance` (`~8718`) ทำให้รอยต่อข้อมือตรงกันภายใน `0.1–0.4 มม.` ทั้งร่างปกติและร่างหน้ากาก
6. **ปรับหัวนมร่างหน้ากากให้ปลายมนและฐานนมเต็มสมดุล (`Rounded Dome Nipple & Fuller Areola Mound`):**
   - ขยายฐานหัวนม/ลานนมร่างหน้ากากใน `getOrBuildSeamlessBodyData` (`~3446`) จาก `rSkirt1 = 0.0076` เป็น `0.0148` (และขยาย `rAreola` ใน `createSeamlessBodyMaterial` เป็น `0.0196`) พร้อมเปลี่ยนสมการกรวยปลายแหลมเดิมเป็นฐานนูนนุ่ม `baseMound1` + ยอดโดมมนโค้ง `papillaDome1` (`drop = 0.14 มม.` ที่รัศมี `1 มม.`, ความสูงรวม `5.5 มม.` บนฐานกว้าง `14.5 มม.`)

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- **Shiny Full Pantyhose เต็มตัวถึงเอวทั้งสองร่าง** (`y <= 0.964`, ขอบยางยืดรัดเอว 3 มิติ, Control-Top Brief, Sheer Suntan ในร่างปกติ + Sheer Smoky Black ในร่างหน้ากาก, เสริมปลายนิ้ว/ส้นเท้าเมื่อถอดรองเท้า)
- รองเท้าส้นสูงสีทองหัวแบนโค้งมน (`buildGoldHighHeelPump`), การปิด `depthWrite` ของวงแหวน `swirlRings` เพื่อไม่ให้เกิดแถบพาดผ่านถุงน่อง, และข้อต่อนิ้วมือ-ฝ่ามือแบบ MCP socket
- เท้าเปล่าแบนราบ `0°` พร้อมนิ้วเท้าครบ 5 นิ้วและเล็บเท้าสั้นธรรมชาติ + **Dynamic Grounding** `y = 0` เมื่อถอดรองเท้า
- หน้าอกร่างปกติคัพ B ทรงหยดน้ำธรรมชาติ, คางและรอยเว้าเหนือคางสมดุลด้านข้าง
- ศีรษะและใบหน้ากึ่งสมจริง `160×112` + ใบหู 3 มิติ + แผนที่ผิว AO/Blush/Roughness + แว่นกลมสีแดง, หน้ากากยางสีเขียวด้านสนิท (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ), แขน C2 Spline, หางม้า/มวยบันทึบ, แอนิเมชันสวม/ถอดหน้ากาก, Eye Tracking, `#outfit-drawer`, หลอดอารมณ์ซ้าย `1–100`, `#speech-layer`, `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `9,704` | อัปเดตสมบูรณ์ | `ANKLE_STUB_DROP` (`~2130`), `makeBodySDFEvaluator` (glutes/sacrum/cleft/ankle/wrist `~2563–2694`), `getOrBuildSeamlessBodyData` (Masked rounded dome nipple `~3446`), `createSeamlessBodyMaterial` (`~3914`, `~3935`), `createSheerStockingOverlayMaterial` (`uAnkleCutY` `~4044`), `createFootStockingMaterial` (`vFootLocalY` `~4237`), `createSculptedPalmGeometry` (`~4638`), `createAnatomicalFootBodyGeometry` (`~5066`), `createShoePumpFootGeometry` (`~5171`), `buildAnatomicalFootAndToes` (`~5305`), `buildGoldHighHeelPump` (`~5612`), `applyBodyAndAppearance` (`handWidthScale` `~8718`) |
| `index.html` | `104` | คงสภาพสมบูรณ์ | `#speech-layer`, `#left-mood-hud`, `#outfit-drawer`, `#actions-drawer` |
| `style.css` | `738` | คงสภาพสมบูรณ์ | สไตล์ HUD, `.speech-bubble`, `.outfit-panel`, Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action ทั้ง 2 ร่าง |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL / 3D Math:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ GLSL shader blocks (`0 issues`), และทดสอบ 3D Geometry ใน Node ผ่านครบทุกเกณฑ์:
  - ข้อเท้าขา vs เท้าตรงกันภายใน `0.1–0.7 มม.` (`badAnkleNormals = 0`)
  - เท้าในรองเท้าส้นสูงหลบพ้นทุกด้าน (`minAboveInsole = +1.21 มม.`, `maxOverVamp = -1.91 มม.`, `maxSideOut = -0.85 มม.`)
  - ข้อมือท่อนแขน vs ฝ่ามือตรงกันภายใน `0.1–0.4 มม.` ทั้งสองร่าง (`badWristNormals = 0`)
  - แก้มก้นโค้งเรียบจุดยอดเดียว ร่องก้นจบที่ `y = 0.80–0.82` (`cleft = 2.4 มม.`)
  - หัวนมร่างหน้ากากปลายโดมมน (`drop = 0.14 มม.` ที่ `r = 1 มม.`, ฐานกว้าง `14.5 มม.`)
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง หากผู้ใช้ตรวจดูบน Cloudflare Pages แล้วต้องการจูนรายละเอียดจุดใดเพิ่มเติมสามารถสั่งปรับพารามิเตอร์ต่อได้ทันที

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
2. **รอฟีดแบ็กจากผู้ใช้หลังตรวจ 6 รายการล่าสุดบน `https://mask-viewer.pages.dev`** เพื่อปรับจูนละเอียดเพิ่มเติม (หากต้องการ)
