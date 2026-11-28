# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Previous Baseline Commit:** `64f94ba`
- **Latest Update Summary:** `feat: 13-item anatomy, skin, hair, footwear, stockings, nails, piece-wise outfit popover & alternating overhead floating speech bubbles`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุดครบทั้ง 13 รายการ (รอบปัจจุบัน)
1. **หัวไหล่โค้งมนไร้เส้นและเหลี่ยมทั้งสองร่าง (`Seamless Organic Shoulders`):**
   - เปลี่ยนฝาปิดปลายแขนด้านหัวไหล่ใน `makeBodySDFEvaluator` (`~1921`) จากระนาบตัดเป็นฝาโค้งทรงรีต่อเนื่อง C1 ผสานเนินบ่า-หัวไหล่ (Trapezius + Deltoid Dome) ลบรอยต่อและสันเหลี่ยมทั้งด้านหน้าและด้านหลัง
   - ขยายการเกลี่ยผิว (`smoothArmRegionPasses`) และผสม Vertex Normals 3 รอบ (`computeBlendedSmoothNormals`) ครอบคลุมตั้งแต่ฐานลำคอ บ่า หัวไหล่ จนถึงข้อมือใน `getOrBuildSeamlessBodyData` (`~2547`)
2. **ร่องก้นและแนวโค้งใต้แก้มก้นทั้งสองร่าง (`Gluteal Cleft & Infragluteal Fold`):**
   - ปั้นร่องก้นแนวกลางสะโพกด้านหลัง (`glutealCleft`) และแนวโค้งใต้แก้มก้น (`infraglutealFold`) ลงในเรขาคณิต SDF จริงทั้ง 2 ร่าง พร้อมคงความคมชัดบริเวณรอยเชื่อมต้นขา (`rearFoldGuard`)
   - เสริมเฉด Ambient Occlusion / Crevice Shading โทนอบอุ่นอย่างนุ่มนวลใน `createSeamlessBodyMaterial` (`~3515`) รับแสงเงาสมจริงจากด้านหลังและมุมเฉียง
3. **รายละเอียดร่องรักตามสรีระทั้งสองร่าง (`Anatomical Pelvic Cleft`):**
   - ปั้นร่องรักเชิงกรานจริงลงใน `makeBodySDFEvaluator` (`~1921`) และเฉดเงาใน `createSeamlessBodyMaterial` (`~3515`):
     - **ร่างปกติ (`morph = 0`):** รูปทรงนุ่มและผ่อนคลายกว่า ซ้อนกลมกลืนอยู่ใต้ชั้นขนธรรมชาติ
     - **ร่างหน้ากาก (`morph = 1`):** เนียนเรียบ ไร้ขน กระชับได้รูป พร้อมเฉดผิวอมชมพูอ่อนบริเวณร่องอย่างเป็นธรรมชาติ
4. **ลบกรอบสี่เหลี่ยมบริเวณเนินอวัยวะเพศร่างปกติ 100% (`Feathered Zero-Edge Pubic Layer`):**
   - ขยายขอบเมช `pubicHairShellGeo` ใน `getOrBuildSeamlessBodyData` (`~2547`) ให้ออกนอกโซนขน, เฟเธอร์ขอบทั้งใน `createPubicHairTextures` (`~891`) และ UV ภายนอกให้เป็น Alpha `0%` สนิท, ตั้ง `depthWrite: false`, `envMapIntensity: 0.05` และคูณ Specular ด้วย `diffuseColor.a * diffuseColor.a` ใน `createPubicHairShellMaterial` (`~4035`) เพื่อตัดกรอบสี่เหลี่ยมและแสงสะท้อนโปร่งใสในทุกมุมกล้อง
5. **ปรับขนาดและสีหัวนม/ลานนมในร่างหน้ากาก (`Enlarged Healthy Rose-Pink Mask Nipples & Areolae`):**
   - ขยายฐานหัวนม 3 มิติร่างหน้ากาก (`rSkirt1 = 0.0076, h1 = 0.0066`) ใน `getOrBuildSeamlessBodyData` (`~2547`) และขยายรัศมีลานนมใน `createSeamlessBodyMaterial` (`~3515`, `0.0178`)
   - ปรับโทนสีลานนมและหัวนมในร่างหน้ากากจากชมพูซีดเป็นสีชมพูระเรื่อสุขภาพดี (Healthy Rose-Pink) ใน `createMorphingNippleMaterial` (`~3963`) และ `buildCharacter` (`~6236`) พร้อม Fake SSS
6. **เพิ่มความชัดขนหน้าแข้ง + เพิ่มขนแขนด้านนอกเฉพาะร่างปกติ (`Enhanced Leg Hair + Outer Forearm Hair`):**
   - ยกระดับ `createFeminineLegHairTexture` (`~777`, 620 เส้นขนเรียวละเอียด) และสร้าง `createFeminineArmHairTexture` (`~835`, 460 เส้นขนบางตามแนวท่อนแขนล่างด้านนอก) ผสมใน `createSeamlessBodyMaterial` (`~3515`) เฉพาะร่างปกติ และค่อยๆ จางหายจนเกลี้ยงเกลา 100% ในร่างหน้ากาก
7. **เพิ่มความชัดรอยสิวเก่าแผ่นหลังเฉพาะร่างปกติ (`Clearer Back Acne Marks`):**
   - ปรับ `createBackAcneScarsTexture` (`~711`, 54 จุดบนหลังส่วนบนและกลาง) พร้อมแรงคอนทราสต์ + micro-roughness/relief shading บนแผ่นหลังร่างปกติใน `createSeamlessBodyMaterial` (`~3515`) และค่อยๆ จางหายจนเนียนไร้ตำหนิ 100% ในร่างหน้ากาก
8. **อุดช่องโหว่/โพรงกลวงทรงผมหางม้าและมวยบันทั้งสองร่าง (`Watertight Ponytail & Bun Hair`):**
   - แก้ Winding Order ที่กลับด้านใน `createHighPonytailGeometry` (`~5437`) จาก `(a, c, b, b, c, d)` เป็น `(a, b, c, b, d, c)` เพื่อให้ Normal ชี้ออกด้านนอกครบ 100% พร้อมปิดหัว-ท้ายทรงหางม้าแบบ Watertight
   - เพิ่มแกนโคนผมด้านใน (`ponytailRootCore`, `bunRootCore`) ใน `buildCharacter` (`~6236`) และเก็บขอบผมหน้าม้าใน `createMaskSideSweptBangsGeometry` (`~5570`) ให้แนบสนิทไร้ช่องโหว่ทุกมุมกล้อง
9. **ปรับรองเท้าส้นสูงสีทองร่างหน้ากากให้เพรียวแนบเท้า (`Sleek Fitted Gold High-Heel Pumps`):**
   - ปรับหัวรองเท้าใน `buildGoldHighHeelPump` (`~4765`) ให้เรียวบาง แบนแนบหลังเท้า ปลายโค้งมนแอลมอนด์พอดีสัดส่วน ไม่บวมพอง ไม่ยื่นเกินจริง พร้อมปรับระยะหลังเท้าใน `makeBodySDFEvaluator` (`~1921`) ไม่ให้ปลายเท้าทะลุรองเท้า และคงส้นสูง + วัสดุทองเมทัลลิกเดิม
10. **ปรับถุงน่องร่างหน้ากากให้เห็นเด่นชัดมีมิติ (`Clearly Visible Satin-Sheen Mask Stockings`):**
    - อัปเกรด `createSheerStockingOverlayMaterial` (`~3798`) ด้วยโทนไนลอนน้ำตาลโกโก้เข้มโปร่งแสงชัดเจนกว่าสีผิว, Fresnel Satin Sheen + Specular Highlight และขอบเอว/Control-Top Band เหนือสะโพก (`HOSE_OFFSET = 0.00060`) โดยผูกกับ `bodyUniforms.uSuitOn` เพื่อแยกการถอด/ใส่ชุดกับถุงน่องได้อย่างอิสระไร้การทะลุ
11. **ปรับเล็บร่างหน้ากากให้เรียวยาวชัดเจน (`Longer Sleek Almond Mask Nails`):**
    - ขัดเกลาทรงแอลมอนด์ใน `getSharedAlmondNailGeometry` (`~4112`) และเพิ่มความยาวเล็บร่างหน้ากาก (`longLen: sp.len * 0.56` นิ้วมือ, `0.48` นิ้วโป้ง) ให้ยื่นพ้นปลายนิ้วชัดเจนและเงางาม ในขณะที่ร่างปกติยังคงเล็บสั้นธรรมชาติ
12. **ระบบเมนูถอด/ใส่ชุดแบบเลือกได้ทั้ง "ทั้งหมด" และ "แยกชิ้น" (`Collapsible Outfit Popover`):**
    - อัปเกรดปุ่ม `#btn-outfit` เป็นเมนูป๊อปโอเวอร์พับเก็บได้ `#outfit-drawer` (`index.html`, `style.css`) สไตล์เดียวกับ `#actions-drawer` พร้อมปุ่มด่วน **✨ ใส่ทั้งหมด / 🔓 ถอดทั้งหมด** และปุ่มแยกชิ้นตามจริงของแต่ละร่าง (`getActiveOutfitPieceDefs`, `renderOutfitPiecesUI`, `setOutfitPiece` `~7291`, `setAllOutfitPieces` `~7319`):
      - **ร่างปกติ:** `ชุดวันพีซ`, `ถุงน่อง`, `รองเท้าผ้าใบ`, `แว่นตา`
      - **ร่างหน้ากาก:** `บอดี้สูท`, `ถุงน่องไนลอน`, `รองเท้าส้นสูง`
    - คงสถานะชิ้นส่วนสม่ำเสมอข้ามการแปลงร่างใน `applyBodyAndAppearance` (`~7637`) และปรับการตรึงพื้นเวที `y = 0` ใน `applySkeletonPoseAndMaskProp` (`~8310`) ให้ทั้งตอนสวมรองเท้าและตอนเท้าเปล่าแตะพื้นพอดีเป๊ะไม่ลอยและไม่จม
13. **เปลี่ยนกล่องคำพูดล่างเป็นคำพูดลอยเหนือหัวสลับซ้าย-ขวา (`Alternating Overhead Floating Speech Bubbles`):**
    - ลบกล่อง `#speech-box` ด้านล่างออกทั้งหมด ย้าย `#mood-delta` ไปไว้ใน `#left-mood-hud` และสร้างเลเยอร์ `#speech-layer` (`index.html`, `style.css`)
    - สร้าง `showFloatingSpeech` (`~6999`) ที่สลับฝั่ง **ซ้าย <-> ขวา** ทุกครั้งที่มีประโยคใหม่ (ข้อความเก่าค่อยๆ ลอยขึ้นและจางหายอัตโนมัติพร้อม Auto-Dismiss), คำนวณพิกัดศีรษะตัวละครแบบ Real-time ผ่านกล้องเพื่อไม่ให้ทับใบหน้า ทรงผม ลำตัว เสียงประกอบข้างลำตัว (`spawnFloatingSFX`) หรือ `#left-mood-hud` ทั้งบน PC และมือถือ

### 1.2 ระบบพื้นฐานเดิมที่คงไว้ครบถ้วน
- แขนเรียบเนียนไร้รอยคลื่น (`Monotonic C2 Spline Taper`), หน้าอกทรงนางแบบ + ร่องอก, ริมฝีปากร่างหน้ากากอวบอิ่ม Morph ต่อเนื่อง + ลิปสติกฉ่ำ 3 เฉด (`red`, `black`, `green`), จมูกโค้งมนไร้รอยต่อ, ม่านตาร่างหน้ากากสีแดงสดใสมีมิติ, รอยสิวบนใบหน้าร่างปกติ
- PBR + Studio PMREM + Fake SSS ผิวหนัง, หน้ากากสีเขียวด้าน (`roughness = 0.83`, `clearcoat = 0`), แสง Three-Point Studio, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, แอนิเมชันสวมหน้ากาก 4 จังหวะ และถอดหน้ากาก 3 จังหวะด้วย `solveTwoBoneArmGrabIK`, การตรึงพื้น `y = 0` ทุกเฟรม, หลอดอารมณ์แนวตั้งซ้าย `1–100` และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `8,785` | อัปเดตสมบูรณ์ | `createDefaultOutfitPieces` (`~70`), `createBackAcneScarsTexture` (`~711`), `createFeminineLegHairTexture` (`~777`), `createFeminineArmHairTexture` (`~835`), `createPubicHairTextures` (`~891`), `makeBodySDFEvaluator` (`~1921`), `getOrBuildSeamlessBodyData` (`~2547`), `createSeamlessBodyMaterial` (`~3515`), `createSheerStockingOverlayMaterial` (`~3798`), `createMorphingNippleMaterial` (`~3963`), `createPubicHairShellMaterial` (`~4035`), `getSharedAlmondNailGeometry` (`~4112`), `buildGoldHighHeelPump` (`~4765`), `createHighPonytailGeometry` (`~5437`), `createMaskSideSweptBangsGeometry` (`~5570`), `buildCharacter` (`~6236`), `showFloatingSpeech` (`~6999`), `setOutfitPiece` (`~7291`), `setAllOutfitPieces` (`~7319`), `applyBodyAndAppearance` (`~7637`), `applySkeletonPoseAndMaskProp` (`~8310`) |
| `index.html` | `104` | อัปเดตสมบูรณ์ | ลบ `#speech-box`, เพิ่ม `#speech-layer`, ย้าย `#mood-delta` เข้า `#left-mood-hud`, เพิ่ม `#outfit-drawer` (`#btn-outfit-all-on`, `#btn-outfit-all-off`, `#outfit-pieces-grid`) และอัปเกรดปุ่ม `#btn-outfit` พร้อม `#outfit-btn-label` |
| `style.css` | `738` | อัปเดตสมบูรณ์ | เพิ่ม `.speech-layer` / `.speech-bubble` (`.side-left`, `.side-right`, `.is-mask`, `.is-visible`, `.is-exiting`), `.collapsible-drawer`, `.outfit-panel`, `.outfit-quick-row`, `.outfit-pieces-grid`, `.piece-btn` (`.is-on`, `.is-off`) และ Responsive มือถือ |
| `responses.json` | `484` | คงสภาพสมบูรณ์ | บทพูดโต้ตอบและ `"sfx"` ครบทุก action (`greet`, `praise`, `tease`, `outfit_off`, `outfit_on`, hit zones) ทั้งร่าง `"normal"` และ `"mask"` |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับสมบูรณ์ครบทั้ง 13 รายการสำหรับเซสชันถัดไป |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema / GLSL:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ JSON `responses.json`, ตรวจความตรงกันของ DOM IDs ทั้งหมดระหว่าง `app.js` และ `index.html`, ตรวจไม่พบตัวแปรเก่าค้าง (`uOutfitOn`, `state.outfitOn`, `ui.speakerName`, `ui.speechText`, `speech-box`), ตรวจความสมดุลวงเล็บ/ปีกกาของ GLSL ทั้ง 44 บล็อก + Uniform bindings ครบ 100% และตรวจสมดุลปีกกา CSS ครบถ้วน
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง หากผู้ใช้ดูผลจริงบน Cloudflare Pages แล้วต้องการจูนรายละเอียดเพิ่มเติม (เช่น ความลึกของร่องก้น/ร่องรัก, ความชัดของขนแขน/ขา/รอยสิว, ความทึบของถุงน่องร่างหน้ากาก, ความยาวเล็บ หรือระยะตำแหน่งบับเบิลคำพูด) สามารถสั่งปรับจูนต่อได้ทันที

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math check แล้ว push ขึ้น `main` เพื่อให้ผู้ใช้ดูผลบน Cloudflare Pages เอง
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/JS + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่งไฟล์ texture/HDRI/3D asset ภายนอก
3. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คงระบบ PBR + Studio Environment + Fake SSS ผิวหนัง, หน้ากากสีเขียวแบบด้าน (`roughness 0.83, clearcoat 0`), ลิปสติกฉ่ำ 3 เฉด, ระบบแสง Three-Point Studio, พื้นเวที, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, แอนิเมชันสวมหน้ากาก 4 จังหวะ / ถอดหน้ากาก 3 จังหวะ, การตรึงพื้น `y = 0` ทุกเฟรม (ทั้งสวมรองเท้าและเท้าเปล่า), ระบบอารมณ์ `1–100`, ระบบถอดชุดแยกชิ้น/ทั้งหมดแบบ Zero Clipping และโครงสร้าง Multi-Character
4. **กฎระบบบทพูดและเสียงประกอบ:**
   - คำพูดของตัวละครแสดงผ่านบับเบิลลอยเหนือหัว `#speech-layer` (`showFloatingSpeech`) สลับฝั่งซ้าย <-> ขวา พร้อม Auto-Dismiss โดยห้ามใส่คำบรรยายสเปกโมเดลหรือขั้นตอนเทคนิค
   - เสียงประกอบ/อุทานเอฟเฟกต์แสดงผ่าน `spawnFloatingSFX` ในโซนว่างด้านข้างลำตัว ห้ามทับศีรษะ/ลำตัว/บับเบิลคำพูด และห้ามทับ `#left-mood-hud` ด้านซ้าย

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในเซสชันใหม่:** อ่านไฟล์ `HANDOFF.md` นี้ก่อนเริ่มงานเพื่อทราบพิกัดบรรทัดและโครงสร้างล่าสุด
2. **รับฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`:**
   - ปรับสรีระไหล่/ร่องก้น/ร่องรัก/เท้า -> `makeBodySDFEvaluator` (`~1921`) และ `getOrBuildSeamlessBodyData` (`~2547`)
   - ปรับหัวนม/ลานนม/ขนแขน-ขา/รอยสิวหลัง/ถุงน่อง/ขนลับไร้ขอบ -> `createSeamlessBodyMaterial` (`~3515`), `createSheerStockingOverlayMaterial` (`~3798`), `createMorphingNippleMaterial` (`~3963`), `createPubicHairShellMaterial` (`~4035`)
   - ปรับทรงผม/รองเท้าส้นสูง/เล็บ -> `createHighPonytailGeometry` (`~5437`), `buildGoldHighHeelPump` (`~4765`), `getSharedAlmondNailGeometry` (`~4112`)
   - ปรับเมนูชุดแยกชิ้นหรือคำพูดลอยเหนือหัว -> `showFloatingSpeech` (`~6999`), `setOutfitPiece` (`~7291`), `applyBodyAndAppearance` (`~7637`), `applySkeletonPoseAndMaskProp` (`~8310`)
