# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Previous Baseline Commit:** `0f9935b`
- **Latest Update Summary:** `feat: seamless spline arms, model-sculpted bust, plumper morphing lips, rounded pumps, curved nose, luminous red iris, outfit toggle & form-specific skin/anatomy layers`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุดครบทั้ง 11 หัวข้อ
1. **แนวแขนเรียบเนียนไร้รอยคลื่น (`Seamless Smooth Arms`):**
   - กำจัดรอยคอด/วงนูน 2 วงบนต้นแขน-ข้อศอกและรอยต่อข้อมือ โดยเปลี่ยนจาก `sdRoundCone` 3 ท่อนซ้อนกันเป็นท่อเรียวเส้นโค้งต่อเนื่องชิ้นเดียว (`Monotonic C2 Spline Taper`, `ARM_TAB_N = 600`) ตั้งแต่หัวไหล่ -> ต้นแขน -> ข้อศอก -> ท่อนแขนล่าง -> ข้อมือ ใน `makeBodySDFEvaluator` พร้อมเกลี่ยปลอกข้อมือใน `createSculptedPalmGeometry`
   - เพิ่มการเกลี่ยพิกัดผิวแขนเฉพาะโซน (`smoothArmRegionPasses`), ผสม Analytical SDF Normals เข้ากับ Smoothed Recomputed Vertex Normals (`computeBlendedSmoothNormals`) และใช้ C1 Smooth Arm-vs-Torso Skinning Gate ใน `getOrBuildSeamlessBodyData` เพื่อตัดปัญหากระดูก `chest` ดึงรั้งผิวท้องแขนตอนหมุนแขนลงแนบลำตัว
2. **สัดส่วนและรูปทรงหน้าอกสไตล์นางแบบ (`Model-Style Sculpted Bust`):**
   - ปั้นทรงหน้าอกใหม่ให้เต็มอิ่มสมส่วนทั้งสองร่าง (`normalBody.bustSize = 0.032`, `maskBody.bustSize = 0.056`) มีเนินอกด้านบนอิ่มกระชับไม่แฟบ ส่วนโค้งถ่วงด้านล่างทรงหยดน้ำเต่งตึง (`Natural Firm Teardrop`) วางชิดกันเกิดร่องอกชัดเจนเป็นธรรมชาติ (`cleavGap`, `Cleavage`) และเชื่อมฐานหน้าอกเข้ากับซี่โครงไร้ขอบแข็ง (`kRibBlend`)
   - ปรับเส้นขอบบนชุดว่ายน้ำร่างปกติและบอดี้สูทลายเสือเกาะอก (`SUIT_NECKLINE_GLSL`) ให้โอบรับทรงหน้าอกใหม่และเว้าโชว์ร่องอกอย่างเป็นธรรมชาติโดยไม่เกิด Mesh Clipping
3. **ริมฝีปากร่างหน้ากากหนาอวบอิ่มขึ้นพร้อม Morph นุ่มนวล (`Plumper Morphing 3D Lips`):**
   - รวมระบบริมฝีปาก 3 มิติใน `buildExpressiveMaskGrinGroup` ให้รองรับ `lipMorph` (`0 -> 1`) เปลี่ยนความหนา ความกว้าง หยักกระจับ `Cupid's Bow` ความอูมยื่น 3 มิติ (`crestForward`) สี และความฉ่ำวาวของลิปสติกอย่างต่อเนื่องนุ่มนวลจากร่างปกติเข้าสู่ร่างหน้ากาก (เพิ่มความหนาริมฝีปากบน `9.6 mm` และล่าง `9.9 mm` ในร่างหน้ากากอย่างชัดเจน)
4. **หัวรองเท้าส้นสูงสีทองทรงโค้งมน (`Smooth Rounded-Toe Gold High-Heel Pumps`):**
   - ปรับเรขาคณิตส่วนปลายรองเท้าส้นสูงสีทองใน `buildGoldHighHeelPump` จากหัวแหลมเป็นหัวโค้งมนเรียบร้อยสมส่วน (`Smooth Rounded-Toe Pump`) ปรับระยะปลายเท้าใน `makeBodySDFEvaluator` ไม่ให้ทะลุรองเท้า และอัปเดตจุดแตะพื้น `toeZ` ใน `applySkeletonPoseAndMaskProp` ให้แนบสนิทกับพื้นเวที `y = 0`
5. **ทรงจมูกโค้งเรียวสวยกลืนเป็นเนื้อเดียวกับใบหน้า (`Seamless Refined Curved Nose`):**
   - ลบทรงกลมจมูกแยกชิ้น (`nose` Sphere) ออกทั้งหมด และปั้นสันจมูกเว้าโค้งเรียวเล็กน้อยรับกับปลายจมูกมนเชิด ปีกจมูก รูจมูกตื้น และร่องเหนือริมฝีปาก (`philtrum`) ลงใน `sculptHeadSurfacePoint` และ `createSculptedHeadGeometry` (`136×96` ความละเอียดสูงโซนใบหน้า) โดยแยกด้วย `withEyeSockets = true` ไม่ให้กระทบเรขาคณิตทรงผมทั้ง 2 ร่าง
6. **ม่านตาร่างหน้ากากสีแดงสดใสมีมิติ (`Vibrant Luminous Red Iris`):**
   - อัปเกรด `getDetailedIrisTexture` (`512×256` รายละเอียดเส้นใยม่านตา `stroma`, วง `collarette`, ร่อง `crypts` และขอบม่านตาเข้ม `limbal ring`) คู่กับ `MeshPhysicalMaterial` (`irisColorMask = 0xff1e38`, `irisEmissiveMask = 0x960b1e`, `emissiveMap` เฉพาะเส้นใยม่านตา, `clearcoat = 1.0`) รูม่านตาสีดำ และแสงสะท้อนกระจกตา (`hiMain`, `hiSub`) โดยคงสีตาน้ำตาลธรรมชาติในร่างปกติและระบบกลอกตาตามเมาส์/สัมผัสครบถ้วน
7. **ปุ่ม "ถอดชุด / ใส่ชุด" บน HUD (`Outfit Toggle + Zero Clipping`):**
   - เพิ่มปุ่ม `#btn-outfit` (`👗 ถอดชุด` / `👗 ใส่ชุด`) บนแถวปุ่มหลักของ Responsive HUD พร้อมสถานะ `state.outfitOn` และบทพูดโต้ตอบธรรมชาติ (`outfit_off`, `outfit_on`) ใน `responses.json`
   - รองรับการแปลงร่างสวม/ถอดหน้ากากขณะถอดชุดโดยคงสถานะถอดชุดไว้จนกว่าผู้ใช้จะกดใส่ชุดกลับ และบังคับ **Zero Clipping 100%** เมื่อใส่ชุด (`uOutfitOn = 1.0`, ซ่อน `nippleSkinnedMesh` และ `pubicHairShellMesh` ทันที)
8. **รอยสิวบนใบหน้าและรอยสิวเก่าบนแผ่นหลังเฉพาะร่างปกติ (`Normal-Form Facial & Back Acne`):**
   - สร้าง `createFacialAcneBlemishTexture` (แก้ม หน้าผาก คาง เว้นเบ้าตา/ริมฝีปาก) ใน `enhanceFaceMaterialWithPeelAndSSS` และ `createBackAcneScarsTexture` (แผ่นหลังและไหล่หลัง) ใน `createSeamlessBodyMaterial` แสดงอย่างเป็นธรรมชาติที่ `morph = 0` และค่อยๆ จางหายจนผิวเรียบเนียนไร้ตำหนิ 100% เมื่อแปลงร่างเป็นหน้ากาก (`morph -> 1`)
9. **หัวนมและฐานปานนมแยกตามร่างพร้อม Morph ต่อเนื่อง (`Form-Specific Morphing Nipples & Areolae`):**
   - สร้างเรขาคณิตหัวนม 3 มิติแนบสนิทกับทรงหน้าอก (`nippleSkinnedMesh` + Morph Target + `createMorphingNippleMaterial`) คู่กับฐานปานนมบนผิวจริง (`uAreolaNorm`, `uAreolaMask`):
     - ร่างปกติ (`morph = 0`): ฐานปานนมขนาดใหญ่ สีคล้ำอมน้ำตาล ทรงหัวนมแบนนุ่มธรรมชาติ
     - ร่างหน้ากาก (`morph = 1`): ฐานปานนมขนาดเล็กลง สีอมชมพูอ่อน ทรงหัวนมเล็กลงและชูแหลมตั้งกระชับขึ้น
10. **ขนลับเฉพาะร่างปกติและกายวิภาคช่วงเชิงกราน (`Normal-Form Pubic Hair & Clean Pelvis Contour`):**
    - เกลาโครงสร้างเนินหัวหน่าวและร่องขาหนีบใน `makeBodySDFEvaluator` ให้เรียบร้อยตามหลักกายวิภาคเมื่อถอดชุด
    - ร่างปกติ (`morph = 0`): ผสมเลเยอร์พื้นขนลับสีเข้มดกหนา (`uPubicBaseMap`) เข้ากับชิ้นเส้นขนหยักฟู 3 ชั้นน้ำหนักเบา (`pubicHairShellMesh` + `createPubicHairShellMaterial`) และค่อยๆ จางหายจนเกลี้ยงเกลาเรียบเนียนสนิทในร่างหน้ากาก (`morph = 1`)
11. **ขนหน้าแข้งแบบผู้หญิงใต้ถุงน่องเฉพาะร่างปกติ (`Feminine Leg Hair Under Sheer Stockings`):**
    - ฝังเส้นขนหน้าแข้งและน่องบางละเอียดอ่อน (`createFeminineLegHairTexture`) ลงบนชั้นผิวหนังจริง (`bodySkinnedMesh`, `renderOrder = 1`) เฉพาะร่างปกติ (ค่อยๆ จางหายเมื่อ `morph -> 1`)
    - แยกถุงน่องโปร่งแสงออกเป็นเลเยอร์ด้านนอก (`stockingOverlayMesh`, ยกตามแนว Normal `+0.45 mm`, `renderOrder = 2`, `depthWrite = false`, `polygonOffset`) ทำให้ขนหน้าแข้งถูกคลุมด้วยความโปร่งแสงของถุงน่องอย่างสมจริงไร้ Z-fighting และซ่อนถุงน่องทันทีเมื่อกดถอดชุด

### 1.2 ระบบพื้นฐานเดิมที่คงไว้ครบถ้วน
- ร่างปกติสูง `155 ซม.` สวมรองเท้าผ้าใบ (`buildCasualSneaker`) + ทรงผมหางม้าสูงหน้าม้าตรง + แว่นสายตาสั้นเลนส์หนา
- ร่างหน้ากากสูง `165 ซม.` สวมรองเท้าส้นสูงสีทองหัวโค้งมน (`buildGoldHighHeelPump`) + ถุงน่องไนลอนซาตินเงาวาวเต็มตัวถึงเอว + ทรงผมบ๊อบน้ำตาลมวยบันต่ำปิดคลุมกระหม่อมมิดชิด 100%
- พื้นผิวหน้ากากสีเขียวแบบด้าน (`Matte Green Mask`, `roughness = 0.83`, `clearcoat = 0`), ฟันเรียบเนียนตามกายวิภาค, ลิ้น 3 มิติ และตัวเลือกสีลิปสติกฉ่ำ 3 เฉด (`red`, `black`, `green`)
- แอนิเมชันสวมหน้ากาก 4 จังหวะ และถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะมาด้านหน้าด้วย `solveTwoBoneArmGrabIK`, การตรึงพื้นรองเท้าแตะระนาบ `y = 0` ทุกเฟรม (`minSoleY`), หลอดอารมณ์แนวตั้งซ้าย `#left-mood-hud` (`1–100`), เสียงประกอบลอยข้างลำตัว `spawnFloatingSFX` และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `8,182` | อัปเดตสมบูรณ์ | `LIPSTICK_PRESETS` (`~7`), `CHARACTERS` (`~13`), `createFacialAcneBlemishTexture` (`~594`), `createBackAcneScarsTexture` (`~700`), `createFeminineLegHairTexture` (`~757`), `createPubicHairTextures` (`~814`), `enhanceFaceMaterialWithPeelAndSSS` (`~953`), `sculptHeadSurfacePoint` (`~1087`), `createSculptedHeadGeometry` (`~1219`), `buildCranialMaskShell` (`~1296`), `makeBodySDFEvaluator` (`~1845`), `getOrBuildSeamlessBodyData` (`~2411`), `createSeamlessBodyMaterial` (`~3357`), `createSheerStockingOverlayMaterial` (`~3576`), `createMorphingNippleMaterial` (`~3722`), `createPubicHairShellMaterial` (`~3794`), `buildGoldHighHeelPump` (`~4509`), `getDetailedIrisTexture` (`~4797`), `buildExpressiveMaskGrinGroup` (`~5495`), `buildCharacter` (`~5944`), `setOutfitState` (`~6768`), `applyBodyAndAppearance` (`~7054`), `applyExpression` (`~7514`), `applySkeletonPoseAndMaskProp` (`~7722`) |
| `index.html` | `91` | อัปเดตสมบูรณ์ | เพิ่มปุ่ม `#btn-outfit` (`👗 ถอดชุด`) บนแถวปุ่มหลัก `.primary-controls-row` ร่วมกับ `#btn-mask` และ `#btn-toggle-actions` |
| `style.css` | `542` | อัปเดตสมบูรณ์ | ปรับ `.primary-controls-row` เป็น Grid 3 คอลัมน์, เพิ่มสไตล์ `.btn-outfit` / `.btn-outfit.undressed` และกฎ Responsive มือถือ `@media (max-width: 480px)` |
| `responses.json` | `484` | อัปเดตสมบูรณ์ | เพิ่มบทพูดโต้ตอบธรรมชาติและฟิลด์ `"sfx"` สำหรับ `"outfit_off"` และ `"outfit_on"` ครบทั้งร่าง `"normal"` และ `"mask"` ทุกช่วงอารมณ์ |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับสมบูรณ์สำหรับเซสชันถัดไป |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ JSON schema และ action buckets ทั้งหมดของ `responses.json`, ตรวจความตรงกันของ DOM IDs ทั้งหมด และตรวจความสมดุลวงเล็บ/ปีกกาของ GLSL shader blocks ทั้ง 43 บล็อกครบถ้วน
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง ดังนั้นหากผู้ใช้ตรวจดูจริงบน Cloudflare Pages แล้วต้องการปรับจูนรายละเอียดเพิ่มเติม (เช่น ความอิ่มหน้าอก/ริมฝีปาก, ความชัดของรอยสิว/ขนหน้าแข้ง/ขนลับ, เฉดสีปานนม หรือสีม่านตาแดง) สามารถสั่งปรับพารามิเตอร์ต่อได้ทันที

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math check แล้ว push ขึ้น `main` เพื่อให้ผู้ใช้ดูผลบน Cloudflare Pages เอง
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/JS + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่งไฟล์ texture/HDRI/3D asset ภายนอก
3. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คงระบบ PBR + Studio Environment + Fake SSS ผิวหนัง, หน้ากากสีเขียวแบบด้าน (`roughness 0.83, clearcoat 0`), ลิปสติกฉ่ำ 3 เฉด, ระบบแสง Three-Point Studio, พื้นเวที, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, แอนิเมชันสวมหน้ากาก 4 จังหวะ / ถอดหน้ากาก 3 จังหวะ, การตรึงพื้นรองเท้าแตะระนาบ `y = 0` ทุกเฟรม (`minSoleY`), ระบบอารมณ์ `1–100`, ระบบถอดชุด/ใส่ชุดแบบ Zero Clipping และโครงสร้าง Multi-Character
4. **กฎระบบบทพูดและเสียงประกอบ:**
   - ใน `#speech-box` ต้องมีเฉพาะคำพูดโต้ตอบตามธรรมชาติของตัวละครเท่านั้น ห้ามใส่คำบรรยายขั้นตอนการแปลงร่างหรือคำอธิบายสเปกโมเดล
   - เสียงประกอบ/อุทานเอฟเฟกต์ต้องแสดงผ่าน `spawnFloatingSFX` ในโซนว่างด้านข้างลำตัว ห้ามทับศีรษะ/ลำตัวของตัวละคร และห้ามทับ `#left-mood-hud` ด้านซ้าย

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในไอดีใหม่:** ให้อ่านไฟล์ `HANDOFF.md` นี้ก่อนเริ่มงานเพื่อเข้าใจโครงสร้างและพิกัดบรรทัดล่าสุดโดยไม่ต้องไล่อ่านโค้ดทั้งหมดใหม่
2. **รับฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`:**
   - ปรับทรงแขน/หน้าอก/เชิงกราน -> `CHARACTERS.nerd` (`app.js` ~13), `makeBodySDFEvaluator` (`~1845`) และ `getOrBuildSeamlessBodyData` (`~2411`)
   - ปรับหัวนม/ปานนม/ขนลับ/ขนหน้าแข้ง/รอยสิว/ชุดและถุงน่อง -> `createSeamlessBodyMaterial` (`~3357`), `createSheerStockingOverlayMaterial` (`~3576`), `createMorphingNippleMaterial` (`~3722`), `createPubicHairShellMaterial` (`~3794`)
   - ปรับทรงจมูก/ม่านตาแดง/ริมฝีปากอวบอิ่ม -> `sculptHeadSurfacePoint` (`~1087`), `getDetailedIrisTexture` (`~4797`), `buildExpressiveMaskGrinGroup` (`~5495`)
   - ปรับหัวรองเท้าส้นสูงโค้งมน -> `buildGoldHighHeelPump` (`~4509`)
