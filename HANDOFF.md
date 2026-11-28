# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Code Commit:** `b30eb48` (ต่อจาก `39d68fc` และ `64f94ba`)
- **Latest Update Summary:** `feat: stylized human head & 3D ears, facial AO/blush map, ultra-matte green rubber with jawline cutoff, close seamless glutes & 50A normal bust`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อมสลับไอดีและ `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุดครบทั้ง 6 รายการ (รอบปัจจุบัน)
1. **ปั้นโครงสร้างศีรษะและกายวิภาคใบหน้าใหม่ (`Semi-Realistic Stylized Human Head`, Morph ต่อเนื่องทั้ง 2 ร่าง):**
   - เพิ่มความละเอียดเมชศีรษะเป็น `160×112` ใน `createSculptedHeadGeometry` (`~1436`) พร้อมโฟกัสความหนาแน่นโซนใบหน้า (~1.5 มม.)
   - อัปเกรด `sculptHeadSurfacePoint` (`~1263`) และ `sculptMaskLatexHeadPoint` (`~1377`):
     - **กะโหลกและขมับ (Cranium & Temples):** คงความโค้งมนท้ายทอยและกดช่วงขมับให้แคบลงตามโครงกะโหลกมนุษย์แทนทรงไข่
     - **โหนกแก้มและใต้โหนกแก้ม (Zygomatic & Sub-Malar Hollow):** ดันโหนกแก้มรับแสงและยุบใต้โหนกแก้มเกิดมิติแสงเงาชัดเจนในมุมเฉียง/ด้านข้าง
     - **แนวกราม มุมขากรรไกร คาง และรอยเว้าใต้ปาก (Jawline / Chin / Mentolabial Crease):** เหลากรอบหน้าช่วงล่างเรียวคมพร้อมสันใต้คาง (`submentalShelf`) แยกจากลำคอชัดเจน ปลายคางมีมิติไม่ยาวเป็นทรงไข่ พร้อมรอยเว้าใต้ริมฝีปากล่าง
     - **เบ้าตาลึกจริง สันคิ้ว และขอบตา (Orbital Sockets & Brow Ridge):** กดเบ้าตายุบลึกจริง (`-0.0074`) พร้อมสันคิ้วโค้งรับด้านบน และวางลูกตาฝังเข้าในเบ้าตา (`z = 0.1112`) ให้ขอบตาบน-ล่างโอบกระชับไม่ลอยแบน
     - **จมูก ร่องเหนือปาก และใบหู 3 มิติ:** สันจมูกเชื่อมจากหว่างคิ้ว ปลายจมูกมน ปีกจมูก/ร่องปีกจมูก/รูจมูกชัดเจน ร่อง `Philtrum` + สันขอบรับหยัก `Cupid's Bow` ของริมฝีปาก 3 มิติ และสร้างใบหู 3 มิติตามกายวิภาค (`createSculptedEarGeometry` `~1511` มี Helix, Concha, Tragus, Earlobe) แนบข้างศีรษะในตำแหน่งถูกต้อง
2. **พื้นผิวและมิติของ "ร่างปกติ" (Normal Form):**
   - สร้าง `createFaceAnatomyTextures` (`~995`, 512×512 Procedural Canvas Texture: `R = Anatomical AO`, `G = Soft Rosy Blush`, `B = Facial Roughness Variation`) ผสมเข้ากับ PBR + Fake SSS + รอยสิวธรรมชาติใน `enhanceFaceMaterialWithPeelAndSSS` (`~1109`) พร้อมแยก `isMainHeadMesh` ไม่ให้ใบหู/เปลือกตาที่แชร์วัสดุไปดึง UV กลางใบหน้า
   - ปรับแว่นตากลมสีแดงใน `buildCharacter` (`~6450`) เพิ่มแป้นรองจมูก (`nosePadL`/`nosePadR`) วางรับสันจมูกใหม่ ขยับกรอบพ้นโหนกแก้มและคิ้ว และดัดขาแว่นรับขมับและพาดเกี่ยวยอดใบหู 3 มิติใหม่
   - ปรับ `createNormalPonytailCapGeometry` (`~5618`) ให้หน้าม้าและโดมผมคลุมกระหม่อมแนบสนิทรับศีรษะใหม่ไร้ช่องว่างและไม่ทะลุหน้าผาก
3. **หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง + จบคมที่แนวกรามไม่ล้นลงคอ (`Strict Ultra-Matte Green Rubber + Zero Neck Bleed`):**
   - บังคับ `roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `reflectivity = 0.0`, `specularIntensity = 0.0`, `envMapIntensity = 0.0`, `sheen = 0.0` และ `bumpScale = 0.0` ทั้งบน `faceMat` และ `cranialShell.shellMat` ใน `applyBodyAndAppearance` (`~7871`) ร่วมกับ `directSpecular *= (1.0 - vLocalMaskFactor)` และ `indirectSpecular *= (1.0 - vLocalMaskFactor)` ใน Shader (ใช้เฉพาะ Soft Diffuse Shading + Procedural AO Map)
   - เคลือบหน้ากากยางสีเขียวด้านสนิทเต็มศีรษะรวมใบหูและหนังศีรษะใต้ผม และจบคมกริบที่แนวสันกรามและสันใต้คาง (`submentalShelf` + `neckCutY`) โดยลำคอทั้งหมดบน `bodySkinnedMesh` เป็นสีผิวมนุษย์ปกติพร้อม SSS 100% ไร้สีเขียวล้นลงลำคอ
   - ปรับ `createMaskFullCoverageCapGeometry` (`~5762`), `createMaskSideSweptBangsGeometry` (`~5785`) และ `createMaskCurvedSideLockGeometry` (`~5877`) ให้คลุมกระหม่อมสนิทไร้สีเขียวทะลุ และปลายผมบ๊อบไม่จมทะลุโหนกแก้มหรือแนวกรามใหม่
4. **แก้ไขโครงสร้างสะโพก แก้มก้น และร่องก้นทั้งสองร่าง (`Seamless Close Glutes & Crisp Vertical Gluteal Cleft`):**
   - ขยับจุดศูนย์กลางแก้มก้นซ้าย-ขวาให้ชิดกัน (`gCx = 0.047 + 0.012 * gT`) ใน `makeBodySDFEvaluator` (`~2130`) และหดปลายหลังของ `dPerineum` ไม่ให้ป่องคั่นช่วงล่างของร่องก้น
   - แกะร่องก้นแนวตั้งเรียวคม (`cleftCoreW = 0.0072..0.0078`) ต่อเนื่องลงไปถึงใต้ก้นหลังจากรวมขา (ไม่แผ่เป็นรูปตัว U และไม่บวมคั่นด้านล่าง) คู่กับ AO แนวตั้งเรียวคมใน `createSeamlessBodyMaterial` (`~3730`)
   - กำจัดรอยโค้งกลมบนสะโพกด้านบน-ข้างและรอยบุ๋มย่นใต้ก้นด้วย `kGluteBlend = 0.066..0.082`, แนวโค้งใต้ก้นนุ่มนวล (`sigma = 0.022`) และขยาย `computeBlendedSmoothNormals` ใน `getOrBuildSeamlessBodyData` (`~2755`) ให้เกลี่ย Normal ช่วงต่อเอว-สะโพก-แก้มก้น-ต้นขาหลัง (โดยเว้นแนวร่องก้นตรงกลางไว้ให้คมชัด)
5. **ปรับลดขนาดหน้าอก "ร่างปกติ" เป็นขนาดเล็ก 50A (`Petite Small A-Cup`):**
   - ลด `CHARACTERS.nerd.normalBody.bustSize` เหลือ `0.008` (`bustY: 1.142`, `bustDroop: 0.04`) และสเกลเรขาคณิตหน้าอกใน `makeBodySDFEvaluator` (`~2130`) ผ่าน `bT` ให้ร่างปกติเป็นอกเล็กกระชับ 50A ขณะคงสเปกหน้าอกนางแบบของร่างหน้ากาก (`bustSize: 0.056`, `bT = 1.0`) ไว้ครบถ้วน 100%
   - ปรับขอบบนชุดวันพีซร่างปกติใน `SUIT_NECKLINE_GLSL` (`~3701`), พิกัดยอดอก `apexNormR` (`~3342`) และขนาดลานนมร่างปกติ (`0.0172`) ให้แนบพอดีกับอก 50A ไม่ลอยพองและไม่ทะลุผิว
6. **ความต่อเนื่องของแอนิเมชันแปลงร่าง 4 จังหวะ / ถอดหน้ากาก 3 จังหวะ & Eye Tracking:**
   - ปรับ `faceMaskSocket` (`z = 0.1312`) และ `buildCranialMaskShell` (`~1579`) ให้หน้ากากไม้และเปลือกยางแนบรับสันจมูกและสันคิ้วใหม่ได้ลื่นไหลไม่ลอยไม่ค้าง พร้อมคง Eye Tracking และการขยับสีหน้า/ริมฝีปาก 3 มิติครบทั้งสองร่าง

### 1.2 ระบบก่อนหน้าทั้งหมดที่คงไว้ครบถ้วน
- อัปเกรด 13 รายการก่อนหน้า (หัวไหล่โค้งมนไร้เส้นเหลี่ยม, ร่องรักแยก 2 ร่าง, ลบกรอบสี่เหลี่ยมเนินอวัยวะเพศ, หัวนม/ลานนมร่างหน้ากากสีชมพูระเรื่อสุขภาพดี, ขนหน้าแข้ง + ขนแขนด้านนอกเฉพาะร่างปกติ, รอยสิวแผ่นหลังชัดเจนเฉพาะร่างปกติ, หางม้า/มวยบันทึบไร้โพรงกลวง, รองเท้าส้นสูงสีทองทรงเพรียวแนบเท้า, ถุงน่องร่างหน้ากากเด่นชัดพร้อมขอบเอว, เล็บร่างหน้ากากเรียวยาว, เมนูถอด/ใส่ชุดแบบทั้งหมด+แยกชิ้น `#outfit-drawer`, และคำพูดลอยเหนือหัวสลับซ้าย-ขวา `#speech-layer`)
- แขน C2 Spline ไร้รอยคลื่น, ม่านตาร่างหน้ากากสีแดงสดใส, ลิปสติกฉ่ำ 3 เฉด (`red`, `black`, `green`), แสง Three-Point Studio, กล้อง Orbit 360°, การตรึงพื้น `y = 0` ทั้งตอนสวมรองเท้าและเท้าเปล่า, หลอดอารมณ์ซ้าย `1–100`, เสียงประกอบข้างลำตัว `spawnFloatingSFX` และ Multi-Character Switcher

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `9,024` | อัปเดตสมบูรณ์ | `CHARACTERS.nerd.normalBody` (`~26`), `createFaceAnatomyTextures` (`~995`), `enhanceFaceMaterialWithPeelAndSSS` (`~1109`), `sculptHeadSurfacePoint` (`~1263`), `sculptMaskLatexHeadPoint` (`~1377`), `createSculptedHeadGeometry` (`~1436`), `createSculptedEarGeometry` (`~1511`), `buildCranialMaskShell` (`~1579`), `makeBodySDFEvaluator` (`~2130`), `getOrBuildSeamlessBodyData` (`~2755`), `SUIT_NECKLINE_GLSL` (`~3701`), `createSeamlessBodyMaterial` (`~3730`), `createNormalPonytailCapGeometry` (`~5618`), `createMaskFullCoverageCapGeometry` (`~5762`), `createMaskSideSweptBangsGeometry` (`~5785`), `createMaskCurvedSideLockGeometry` (`~5877`), `buildCharacter` (`~6450`), `applyBodyAndAppearance` (`~7871`) |
| `index.html` | `104` | คงสภาพสมบูรณ์ | `#speech-layer`, `#left-mood-hud`, `#outfit-drawer`, `#actions-drawer` |
| `style.css` | `738` | คงสภาพสมบูรณ์ | สไตล์ HUD, `.speech-bubble`, `.outfit-panel`, Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action ทั้ง 2 ร่าง |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ JSON `responses.json`, ตรวจความตรงกันของทุก DOM ID ระหว่าง `app.js` และ `index.html`, ตรวจความสมดุลวงเล็บ/ปีกกาของ GLSL ทั้ง 44 บล็อก + Uniform bindings ของ `enhanceFaceMaterialWithPeelAndSSS`, `buildCranialMaskShell` และ `createSeamlessBodyMaterial` ครบ 100%
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง หากผู้ใช้ตรวจดูบน Cloudflare Pages แล้วต้องการจูนรายละเอียดจุดใดเพิ่มเติม (เช่น ความลึกเบ้าตา/โหนกแก้ม/แนวกราม, ความเข้ม AO ใบหน้า, ความชิด/ลึกของร่องก้น หรือทรงหน้าอก 50A) สามารถสั่งปรับพารามิเตอร์ต่อได้ทันที

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math check แล้ว push ขึ้น `main`
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/JS + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่ง asset ภายนอก
3. **กฎเหล็กหน้ากากยางสีเขียวด้านสนิทและขอบเขตแนวกราม:**
   - หน้ากากยางสีเขียวต้องเป็น Strict Ultra-Matte (`roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `reflectivity = 0.0`, `specularIntensity = 0.0`, `envMapIntensity = 0.0`, `directSpecular = 0`, `indirectSpecular = 0`) และจบคมที่แนวกราม/ใต้คาง ห้ามมีสีเขียวล้นลงลำคอเด็ดขาด
4. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คง PBR + Environment + Fake SSS (สำหรับผิวร่างกายและใบหน้าร่างปกติ), แสง Three-Point Studio, กล้อง Orbit 360°, Eye Tracking, แอนิเมชันสวม/ถอดหน้ากาก, การตรึงพื้น `y = 0`, ระบบอารมณ์ `1–100`, เมนูชุดแยกชิ้น/ทั้งหมด, คำพูดลอยเหนือหัวสลับซ้าย-ขวา และ Multi-Character Switcher

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในเซสชันใหม่:** อ่านไฟล์ `HANDOFF.md` นี้ก่อนเริ่มงานเพื่อทราบพิกัดบรรทัดล่าสุด
2. **รับฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`:**
   - จูนโครงหน้า/เบ้าตา/โหนกแก้ม/แนวกราม/ใบหู -> `sculptHeadSurfacePoint` (`~1263`), `sculptMaskLatexHeadPoint` (`~1377`), `createSculptedEarGeometry` (`~1511`), `createFaceAnatomyTextures` (`~995`)
   - จูนหน้ากากยางด้านสนิท/ขอบกราม -> `enhanceFaceMaterialWithPeelAndSSS` (`~1109`), `buildCranialMaskShell` (`~1579`), `applyBodyAndAppearance` (`~7871`)
   - จูนสะโพก/แก้มก้น/ร่องก้น/อก 50A -> `CHARACTERS.nerd.normalBody` (`~26`), `makeBodySDFEvaluator` (`~2130`), `getOrBuildSeamlessBodyData` (`~2755`), `createSeamlessBodyMaterial` (`~3730`)
