# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: full foot stocking & seamless ankle/finger joints, contoured in-pump foot, flat curved gold pumps, silky smooth masked glutes, and remove invisible swirl ring depth occlusion on stockings`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขครบทั้ง 7 รายการจากภาพจริง (รอบปัจจุบัน)
1. **แก้ไขเท้าถุงน่องหาย (`Foot & Ankle Pantyhose Continuity`):**
   - เพิ่มระยะออฟเซ็ตถุงน่องส่วนเท้า (`+0.90 มม.` บนเท้า และ `+0.75 มม.` บนนิ้วเท้า) พร้อม `polygonOffsetFactor: -2, polygonOffsetUnits: -4` ใน `createFootStockingMaterial` (`~4246`) และจับคู่ Anisotropic/Fresnel Specular ให้ตรงกับ `createSheerStockingOverlayMaterial` 100%
   - สร้าง `shoeFootHoseMesh` (`createShoePumpFootGeometry` `~5168`) คลุมข้อเท้าและหลังเท้าภายในรองเท้าส้นสูงต่อเนื่องถึงหน้าแข้ง ไร้ช่องว่างสีเนื้อที่ข้อเท้า
2. **แก้ไขเท้าผิดปกติเมื่อสวมรองเท้า (`Dedicated In-Pump Arched Foot`):**
   - แยกโมเดลเท้าโหมดสวมส้นสูง (`shoeFootGroup` ใน `buildAnatomicalFootAndToes` `~5307`) ออกจากเท้าเปล่า (`bareFootGroup`) แล้วปิดการหมุนเท้าแบน 0.62 rad เดิมทั้งหมด ตัวเท้าโค้ง S-profile ใหม่หลบซ่อนภายในขอบรองเท้าส้นสูงพอดี (`9.75 มม.` ใต้หลังคาหัวรองเท้า, `5.45 มม.` ด้านข้าง) ไร้ชิ้นส่วนทะลุรองเท้าหรือแหลมยื่นที่ข้อเท้า
3. **ปรับรองเท้าส้นสูงหัวแบนโค้งมนไม่แหลม (`Flat Low-Profile Curved Rounded-Toe Pumps`):**
   - ปั้นขอบหน้า `evalPumpPerimeter` ใน `buildGoldHighHeelPump` (`~5613`) เป็นหัวโค้งมนละมุน (`1 + 0.16 * st^2`, `roundedToeTaper`) และลดระดับ `vampThroatY = yFloor + 0.026` + `toeBoxArch = 0.0028` ให้หัวรองเท้าแบนเพรียวแนบเท้าไม่เป็นกรวยแหลม
4. **ร่างหน้ากากผิวก้นเนียนสนิทไม่เป็นเปลือกส้ม (`Silky Smooth Masked Glutes`):**
   - เพิ่ม `smoothGluteRegionPasses` (5 รอบ Taubin) บนสะโพกและแก้มก้นใน `getOrBuildSeamlessBodyData` (`~3035`), ใช้ Pure C2 Analytical SDF Normals (`ana`) เต็ม 100% บนแก้มก้นใน `computeBlendedSmoothNormals` (ตัด SurfaceNets grid ripples ออกทั้งหมด) และเฟด `microGrain` สี/roughness ลง 90% ในร่างหน้ากาก (`grainMaskFade`) ใน `createSeamlessBodyMaterial`
5. **ลบเส้นแสง/แถบพาดผ่านถุงน่อง (`Swirl Ring Z-Buffer Fix`):**
   - แก้สาเหตุที่แท้จริงของแถบสีเนื้อพาดเฉียงบนต้นขาทั้งสองข้าง: วงแหวน `swirlRings` (`TorusGeometry` ที่ `opacity = 0`) เปิด `depthWrite: true` และ `swirlGroup.visible = true` ทิ้งไว้ ทำให้เขียนค่า Depth บัง `stockingOverlayMesh` (`renderOrder = 2`)
   - ตั้งค่า `depthWrite: false` ให้ทั้ง `swirlRings` และ `pMat`, ปิด `swirlGroup.visible = false` เมื่อไม่แปลงร่างใน `buildCharacter` (`~7710`), `updateSwirlEffects` (`~8996`) และ `clearSwirlEffects` (`~9014`)
6. **ทำให้ข้อต่อระหว่างขากับเท้ากลมกลืน (`Seamless Ankle-to-Foot Blend`):**
   - ลบการบีบข้อเท้าแบบขั้นเงา (`dAnkleCap`) ใน `makeBodySDFEvaluator` (`~2678`), วัด `normAnkleProfile` / `maskAnkleProfile` จริงจาก SDF เพื่อปรับปลอกข้อเท้าให้สอดรับหน้าแข้งสนิท, เกลี่ยรอยพับหน้าเท้าหลังโคนนิ้วให้เรียบเนียน และสร้าง `createBodyMatchedFootMaterial` (`~4355`) ใช้โทนผิว + SSS + Roughness เดียวกับ `bodySkinnedMesh` 100%
7. **ทำให้ข้อต่อระหว่างนิ้วมือกับมือกลมกลืน (`Seamless Finger-to-Palm Sockets`):**
   - ปรับ `createSculptedPalmGeometry` (`~4630`) ให้คงความกว้างสันหมัดจนสุดง่ามนิ้วและปั้นสันข้อนิ้ว MCP รับฐานนิ้วทั้ง 4 พร้อมปรับ `createArticulatedFingerGeometry` (`~4707`) และ `createAnatomicalThumbGeometry` (`~4796`) ให้ผายโคน (`1.14x–1.18x`) สอดลึกเข้าฝ่ามือไร้รอยคอดหรือช่องว่าง

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- **Shiny Full Pantyhose เต็มตัวถึงเอวทั้งสองร่าง** (`y <= 0.964`, ขอบยางยืดรัดเอว 3 มิติ, Control-Top Brief, Sheer Suntan ในร่างปกติ + Sheer Smoky Black ในร่างหน้ากาก, เสริมปลายนิ้ว/ส้นเท้าเมื่อถอดรองเท้า)
- เท้าเปล่าแบนราบ `0°` พร้อมนิ้วเท้าครบ 5 นิ้วและเล็บเท้าสั้นธรรมชาติ + **Dynamic Grounding** `y = 0` เมื่อถอดรองเท้า
- ทรงก้นร่างหน้ากากโค้งงอนยกกระชับ, หน้าอกร่างปกติคัพ B ทรงหยดน้ำธรรมชาติ, คางและรอยเว้าเหนือคางสมดุลด้านข้าง
- ศีรษะและใบหน้ากึ่งสมจริง `160×112` + ใบหู 3 มิติ + แผนที่ผิว AO/Blush/Roughness + แว่นกลมสีแดง, หน้ากากยางสีเขียวด้านสนิท (`Strict Ultra-Matte`, จบคมที่แนวกรามไม่ล้นลงคอ), แขน C2 Spline, หางม้า/มวยบันทึบ, แอนิเมชันสวม/ถอดหน้ากาก, Eye Tracking, `#outfit-drawer`, หลอดอารมณ์ซ้าย `1–100`, `#speech-layer`, `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `9,705` | อัปเดตสมบูรณ์ | `ANKLE_STUB_DROP` (`~2130`), `makeBodySDFEvaluator` (`~2678`), `smoothGluteRegionPasses` & `measureAnkleProfile` (`~3035`), `createSeamlessBodyMaterial` (`~3855`, `~4020`), `createSheerStockingOverlayMaterial` (`~4005`), `createFootStockingMaterial` (`~4246`), `createBodyMatchedFootMaterial` (`~4355`), `createSculptedPalmGeometry` (`~4630`), `createArticulatedFingerGeometry` (`~4707`), `createAnatomicalFootBodyGeometry` (`~5054`), `createShoePumpFootGeometry` (`~5168`), `buildAnatomicalFootAndToes` (`~5307`), `buildGoldHighHeelPump` (`~5613`), `swirlGroup` & `limbSkinMat` (`~7150`, `~7710`), `applyBodyAndAppearance` (`~8555`), `updateSwirlEffects` (`~8996`) |
| `index.html` | `104` | คงสภาพสมบูรณ์ | `#speech-layer`, `#left-mood-hud`, `#outfit-drawer`, `#actions-drawer` |
| `style.css` | `738` | คงสภาพสมบูรณ์ | สไตล์ HUD, `.speech-bubble`, `.outfit-panel`, Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action ทั้ง 2 ร่าง |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ GLSL ทั้ง 59 บล็อก (`0 issues`), และตรวจระยะห่าง `shoeFootGroup` ภายในรองเท้าส้นสูงหัวแบนโค้งมน (`9.75 มม.` ใต้หลังคา, `5.45 มม.` ด้านข้าง) ผ่าน 100%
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
2. **รอฟีดแบ็กจากผู้ใช้หลังตรวจ 7 รายการล่าสุดบน `https://mask-viewer.pages.dev`** เพื่อปรับจูนละเอียดเพิ่มเติม (หากต้องการ)
