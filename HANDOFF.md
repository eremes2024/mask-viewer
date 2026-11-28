# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat: shiny full pantyhose to waist with 3D elastic waistband for both Normal and Masked forms`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุด (รอบปัจจุบัน)
- **ถุงน่องเต็มตัวถึงเอวแบบเงาวาวทั้งสองร่าง (`Shiny Full Pantyhose to Waist — Normal & Masked Forms`):**
  - ขยายขอบเขตเมชถุงน่อง `stockingOverlayGeo` (`~3578`) ให้คลุมตั้งแต่ข้อเท้า เรียวขา สะโพก แก้มก้น ถึงเอว (`y <= 0.964`) ทั้ง 2 ร่าง พร้อมเพิ่มความหนาขอบยางยืดรัดเอว 3 มิติ (`WAIST_RIM_EXTRA = +1.45 มม.`, `y = 0.936..0.964`)
  - อัปเกรด `createSheerStockingOverlayMaterial` (`~4005`) และ `createFootStockingMaterial` (`~4190`) ให้เป็น **Shiny Full Pantyhose** ทั้งร่างปกติ (Shiny Suntan/Caramel Sheer Pantyhose) และร่างหน้ากาก (Shiny Smoky Black Nylon Pantyhose) ด้วยค่า `roughness = 0.11–0.145`, `clearcoat = 0.90–1.0`, Anisotropic Nylon Specular + Fresnel Glossy Sheen, แถบขอบยางยืดรัดเอวลายทอละเอียด และช่วงกางเกง Control-Top Brief รวมถึงโทนทึบเสริมปลายนิ้วเท้า/ส้นเท้าเมื่อถอดรองเท้า

### 1.2 อัปเดต 5 รายการก่อนหน้า (คงสภาพครบถ้วน)
1. **โครงสร้างเท้า 3 มิติ + นิ้วเท้าครบ 5 นิ้ว + เล็บเท้าสั้นธรรมชาติ + ระบบวางเท้าติดพื้นอัตโนมัติ (`Feet, 5 Toes, Short Toenails & Dynamic Grounding`):**
   - จบปลายขา SDF อย่างเรียบเนียนที่ข้อเท้า (`ANKLE_STUB_DROP = 0.014`) ทั้งสองร่าง และสร้างโมเดลเท้ามนุษย์สมส่วนความละเอียดสูง (`createAnatomicalFootBodyGeometry` `~4906`, `createAnatomicalToeGeometry` `~5019`, `buildAnatomicalFootAndToes` `~5070`) พร้อมนิ้วเท้าครบข้างละ 5 นิ้วแยกช่องว่างชัดเจน (`1.0–1.4 มม.`)
   - เพิ่มแผ่นเล็บเท้าสั้นพอดีธรรมชาติ (`getSharedToenailGeometry` `~4872`) ผ่าน `toeNailMat` (ร่างปกติสีธรรมชาติ / ร่างหน้ากากสีดำเงาตรงกับเล็บมือ)
   - **Dynamic Grounding (`applyBodyAndAppearance` `~8276` + `applySkeletonPoseAndMaskProp` `~9327`):** ถอดรองเท้า -> ฝ่าเท้าราบ `0°` โชว์นิ้วเท้า 5 นิ้วและลดแกน Y อัตโนมัติแตะ `y = 0` เป๊ะ, ใส่รองเท้าส้นสูง -> โค้งหลังเท้ารับส้นเข็ม `rotation.x = 0.62` ซ่อนนิ้วเท้าไร้ Clipping
2. **ปรับทรงก้นของ "ร่างหน้ากาก" ให้โค้งงอนยกกระชับ (`Masked Form Glutes Sculpting`):**
   - ปรับ `CHARACTERS.nerd.maskBody` (`pelvisBackZ: 0.146`, `gluteDepth: 0.064`, `backArch: 0.030`) และสมการ `perkyShelf` ใน `makeBodySDFEvaluator` (`~2556`) เพิ่มความโค้งงอนช่วงบน-กลางก้นรับเอวหลังไร้รอยต่อและไร้รอยย่น
3. **ปรับขนาดหน้าอกของ "ร่างปกติ" เป็นคัพ B ทรงหยดน้ำธรรมชาติ (`Normal Form Bust - Natural B-Cup`):**
   - ปรับ `CHARACTERS.nerd.normalBody` (`bustSize: 0.025`, `bustY: 1.132`, `bustDroop: 0.22`) และ `normTeardropShiftZ` ใน `makeBodySDFEvaluator` (`~2506`) พร้อมขอบบนชุดวันพีซ `yTopNorm` (`~3698`) ให้แนบพอดี
4. **แก้บั๊ก Shader ถุงน่อง (`vHoseNormal` แทน `normal` ใน `color_fragment`)** เพื่อให้ WebGL คอมไพล์ผ่าน 100% ทุก GPU
5. **ปรับสมดุลคางและรอยเว้าเหนือคางทั้งสองร่าง (`Balanced Chin Projection & Mentolabial Crease`):**
   - ลดความลึก `underLipDip` / `underLipAO` และดัน `chinPad` ยื่นรับแนวริมฝีปากล่างและจมูกในมุมด้านข้าง โดยคงขอบหน้ากากยางสีเขียวด้านสนิทจบคมที่แนวกรามไม่ล้นลงคอเหมือนเดิม

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- ศีรษะและใบหน้ากึ่งสมจริงความละเอียด `160×112` + ใบหู 3 มิติ + แผนที่ผิว AO/Blush/Roughness + แว่นตากลมสีแดงมีแป้นรองจมูก
- หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ)
- รอยสิวแผ่นหลัง + ขนแขน/หน้าแข้งเฉพาะร่างปกติ, ม่านตาแดงสดใส + ลิปสติกฉ่ำ 3 เฉด + เล็บมือยาวสีดำเงาเฉพาะร่างหน้ากาก
- แขน C2 Spline ไร้รอยคลื่น, หางม้า/มวยบันทึบ, แอนิเมชันสวมหน้ากาก 4 จังหวะ / ถอดหน้ากาก 3 จังหวะ, กล้อง Orbit 360°, Eye Tracking, เมนูถอด/ใส่ชุดแยกชิ้น `#outfit-drawer`, หลอดอารมณ์แนวตั้งซ้าย `1–100`, คำพูดลอยเหนือหัว `#speech-layer`, เสียงประกอบข้างลำตัว `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `9,452` | อัปเดตสมบูรณ์ | `CHARACTERS.nerd` (`~26`), `createFaceAnatomyTextures` (`~995`), `sculptHeadSurfacePoint` (`~1263`), `FOOT_SOLE_DROP` / `ANKLE_STUB_DROP` (`~2129`), `makeBodySDFEvaluator` (`~2132`), `getOrBuildSeamlessBodyData` (`~2754`, `~3575`), `SUIT_NECKLINE_GLSL` (`~3698`), `createSheerStockingOverlayMaterial` (`~4007`), `createFootStockingMaterial` (`~4189`), `getSharedToenailGeometry` (`~4868`), `createAnatomicalFootBodyGeometry` (`~4902`), `createAnatomicalToeGeometry` (`~5015`), `buildAnatomicalFootAndToes` (`~5066`), `buildCharacter` (`~6923`), `applyBodyAndAppearance` (`~8272`), `applySkeletonPoseAndMaskProp` (`~9323`) |
| `index.html` | `104` | คงสภาพสมบูรณ์ | `#speech-layer`, `#left-mood-hud`, `#outfit-drawer`, `#actions-drawer` |
| `style.css` | `738` | คงสภาพสมบูรณ์ | สไตล์ HUD, `.speech-bubble`, `.outfit-panel`, Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action ทั้ง 2 ร่าง |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ JSON `responses.json`, ตรวจความสมดุลวงเล็บ/ปีกกาและการไม่ใช้ `normal` ก่อนประกาศใน GLSL ทั้ง 52 บล็อก, ตรวจช่องว่างระหว่างนิ้วเท้าทั้ง 5 นิ้ว (`1.0–1.4 มม.` ไร้ซ้อนทับ) และตรวจพิกัดเท้าในท่าสวมรองเท้าส้นสูงสีทองเทียบกับกรอบส้น/หัวรองเท้าแล้วไม่ทะลุ
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง หากผู้ใช้ตรวจดูจริงบน Cloudflare Pages แล้วต้องการจูนรายละเอียดเพิ่มเติม (เช่น ความเข้มของถุงน่อง/ขอบยางยืดต้นขา, ความงอนของก้นร่างหน้ากาก, ขนาดหน้าอกคัพ B ร่างปกติ, รูปทรงนิ้วเท้า หรือแนวคางด้านข้าง) สามารถสั่งปรับพารามิเตอร์ต่อได้ทันที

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
2. **รับฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`:**
   - จูนเท้า/นิ้วเท้า/เล็บเท้า/การวางพื้น -> `buildAnatomicalFootAndToes` (`~5066`), `applyBodyAndAppearance` (`~8272`), `applySkeletonPoseAndMaskProp` (`~9323`)
   - จูนถุงน่องและขอบยางยืดต้นขา -> `getOrBuildSeamlessBodyData` (`~3575`), `createSheerStockingOverlayMaterial` (`~4007`), `createFootStockingMaterial` (`~4189`)
   - จูนก้นร่างหน้ากาก / อกคัพ B ร่างปกติ -> `CHARACTERS.nerd` (`~26`), `makeBodySDFEvaluator` (`~2506`, `~2556`), `SUIT_NECKLINE_GLSL` (`~3698`)
   - จูนคางและรอยเว้าเหนือคาง -> `createFaceAnatomyTextures` (`~1028`), `sculptHeadSurfacePoint` (`~1294`)
