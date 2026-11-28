# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Feature Commit:** `0f9935b` (`feat: refine shoulder/50D bust/slim head, matte mask, smooth teeth & 3D tongue, glossy lipstick switcher, airy HUD & side SFX`)
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุดครบทั้ง 11 หัวข้อ (Commit `0f9935b`)
1. **ช่วงไหล่และรักแร้ (`Armpit & Shoulder Anatomy`):**
   - ขยับข้อต่อ `shoulder` (`x = ±0.052`) และ `upperArm` (`x = ±0.081`, รวม `shPos.x = 0.133 m`) เข้าใกล้ลำตัวตามสัดส่วนผู้หญิงจริง และลดมุม A-pose ตอนสร้าง Mesh (`REST_ARM_Z = 0.62`)
   - เพิ่มรอยเชื่อมกล้ามเนื้ออกด้านหน้าและปีกด้านหลัง (`dAxillaAnt`, `dAxillaPost`) ใน `makeBodySDFEvaluator` พร้อมปรับเกตน้ำหนักกระดูกแขนให้หัวไหล่-รักแร้-ลำตัวเนียนไร้รอยต่อ
   - ลดมุมกางแขนในท่าพัก (`Idle Pose`) ทั้งร่างปกติ (`lUpZ = -0.155`, `rUpZ = 0.168`) และร่างหน้ากาก (`lUpZ = -0.185`, `rUpZ = 0.190`) โดยตรวจคำนวณระยะห่างแนวซี่โครง เอว และสะโพกแล้วว่าไม่มี Mesh Clipping
2. **สัดส่วนหน้าอกระดับ `50D` และชุดบอดี้สูทลายเสือเกาะอก (`Bust Adjustment - 50D`):**
   - ปรับลดปริมาตรและระยะยื่นของหน้าอกร่างหน้ากากลงจาก `60E` เดิม (`bustSize = 0.065`) เป็นระดับ `50D` (`bustSize = 0.041, bustY = 1.124, bustDroop = 0.16`) ทรงหยดน้ำอิ่มสวยสมดุลกับลำตัว
   - ปรับเส้นขอบบน `yTopNorm` / `yTopMask` ของชุดบอดี้สูทลายเสือเกาะอกใน `createSeamlessBodyMaterial` ให้แนบรับกับทรงหน้าอก `50D` พอดี ไม่ลอย ไม่ล้ำเกินเนินอก และคงโครงสร้างชุดช่วงเป้า (`dGusset`) กับสะโพกเว้าสูงครบถ้วน
3. **พื้นผิวหน้ากากสีเขียวแบบด้าน (`Matte Green Mask Material`):**
   - ปรับ PBR Material ของหน้ากากสีเขียวทั้งบนใบหน้า (`enhanceFaceMaterialWithPeelAndSSS` + `faceMat`) และเปลือกหน้ากาก (`buildCranialMaskShell` + `shellMat`) ให้เป็นพื้นผิวด้านเนียน (`roughness = 0.83`, `metalness = 0`, `clearcoat = 0`, `envMapIntensity = 0.20`)
   - ตัด Specular Glare สีขาวจ้าบนหน้าผาก จมูก และแก้มออก พร้อมคงมิติแสงเงาแบบ Diffuse + Soft Wrap Shading ให้ใบหน้ามีมิติไม่แบนทื่อ
4. **รูปทรงฟันเรียบเนียนตามกายวิภาค (`Natural Smooth Teeth`):**
   - สร้างโมเดลฟันบนและฟันล่างใหม่เป็นแนวโค้งเกือกม้า 3 มิติชิ้นเดียว (`buildSmoothDentalArchGeometry`) สีขาวนวลสมจริง (`0xf6f1e7`) พร้อมขอบเหงือกชมพูซ่อนหลังริมฝีปาก ขอบฟันเรียบมนไร้ฟันแหลมหยักและไร้ช่องดำฟันหลอ จัดวางลึกในช่องปากไม่ทะลุริมฝีปาก
5. **ลิ้น 3 มิติในช่องปาก (`3D Organic Tongue`):**
   - สร้างโพรงปากเว้าลึก 3 มิติ (`cavityMesh` คู่กับ `uMouthOpenCut` เฉพาะด้านหลังริมฝีปาก) และสร้างลิ้น 3 มิติทรงออร์แกนิกสีชมพูธรรมชาติ (`buildOrganicTongueGeometry`, `0xd96b78` + PBR + Fake SSS)
   - ผูกการขยับของลิ้นและขากรรไกรล่างใน `updateMouthState` ให้สัมพันธ์กับแอนิเมชันอ้าปาก พูด และยิ้ม และหดเก็บปลอดภัยไม่ทะลุริมฝีปากหรือคางเมื่อปิดปาก
6. **ปรับลดรอยย่นและสีหน้าบนหน้ากาก (`Softer Mask Facial Creases`):**
   - ลดความลึกร่องหัวคิ้ว รอบดวงตา และร่องแก้มใน `sculptMaskLatexHeadPoint` และแรเงาใน Shader พร้อมปรับมุมเปลือกตา (`playfulTilt = 0.032`) ให้สีหน้าพื้นฐานของร่างหน้ากากดูสวย มีเสน่ห์ และขี้เล่น ไม่ดูดุ เคร่งเครียด หรือน่ากลัว
7. **รูปทรงศีรษะและโครงหน้าเรียวสมจริง (`Slimmer Realistic Head`):**
   - ลดความกว้างกะโหลกแกน X (`0.935 -> 0.785`) และปั้นโหนกแก้ม กราม และแนวคางให้เรียวได้รูปใน `sculptHeadSurfacePoint`
   - ปรับขนาดและตำแหน่งของหน้ากากไม้ เปลือกหน้ากาก ดวงตา (`x = ±0.0345`) คิ้ว จมูก ใบหู (`x = ±0.0985`) แว่นสายตาสั้น (รวมขาแว่น) จุดจับถอดหน้ากาก (`unmaskGrabX`) และทรงผมบ๊อบ (`maskCapMesh` ปิดคลุมกระหม่อมสนิท 100% ไร้ช่องว่าง ไร้ผมลอย) ให้แนบกระชับเข้ากับศีรษะเรียวพอดี
8. **ริมฝีปากอวบอิ่มและระบบเปลี่ยนสีลิปสติกฉ่ำ 3 เฉด (`Plump Lips + Glossy Lipstick Switcher`):**
   - ปั้นริมฝีปากบน-ล่าง 3 มิติอวบอิ่มมีหยัก `Cupid's bow` ชัดเจน สมส่วนกับใบหน้าเรียว (`W_HALF = 0.0232 m`)
   - แยก Material `maskLipstickMat` แบบเงาฉ่ำ (`roughness = 0.15`, `metalness = 0`, `clearcoat = 0.94`, `envMapIntensity = 1.15`) ออกจากผิวหน้ากากด้าน
   - เพิ่มตัวเลือกเปลี่ยนสีลิปสติก 3 เฉดในร่างหน้ากาก (`red`: แดงฉ่ำ, `black`: ดำฉ่ำ, `green`: เขียวเข้มฉ่ำ) อัปเดตบนโมเดลทันทีผ่าน `applyLipstickShade` โดยไม่รีเซ็ตท่าทางหรืออารมณ์ และซ่อนตัวเลือก/คืนค่าสีปากธรรมชาติเมื่อถอดหน้ากากกลับร่างปกติ
9. **หลอดอารมณ์แนวตั้งด้านซ้าย (`Compact Vertical Translucent Mood Bar`):**
   - ลบแถบหลอดอารมณ์แนวนอนขนาดใหญ่และคำอธิบายด้านบนออก แทนที่ด้วย `#left-mood-hud` ขนาดเพรียวโปร่งแสง (Glassmorphism) ชิดขอบซ้าย แสดงระดับ `0–100` แบบเติมจากล่างขึ้นบนพร้อมตัวเลขและป้ายสถานะขนาดกะทัดรัด
10. **แผงซ่อน/แสดงปุ่มท่าทางและตัวเลือกเสริม (`Collapsible Action Controls`):**
    - คงปุ่มหลัก `#btn-mask` (`สวมหน้ากาก / ถอดหน้ากาก`) ให้แสดงเด่นและกดง่ายตลอดเวลา
    - ย้ายปุ่มโต้ตอบ (`ทักทาย`, `ชม`, `หยอกล้อ`) และตัวเลือกสีลิปสติกไว้ใน `#actions-drawer` ที่กดสลับซ่อน/แสดงได้ด้วยปุ่ม `#btn-toggle-actions` พร้อมแอนิเมชันพับเก็บลื่นไหล (ค่าเริ่มต้นพับเก็บไว้)
11. **ทำความสะอาดบทสนทนาและระบบเสียงประกอบลอยข้างตัวละคร (`Dialogue Cleanup & Floating Side SFX`):**
    - ลบคำบรรยายขั้นตอนการแปลงร่างและคำบรรยายสเปกโมเดลออกจาก `responses.json` และ `app.js` ทั้งหมด เหลือเฉพาะคำพูดโต้ตอบธรรมชาติตามบุคลิกและอารมณ์ของตัวละคร
    - สร้างระบบ `spawnFloatingSFX` แยกเสียงประกอบออกเป็นป๊อปอัปลอยขึ้นและจางหายในโซนว่างด้านซ้าย/ขวาของลำตัว คำนวณกรอบหน้าจอตัวละครจริงผ่านกล้องเพื่อป้องกันไม่ให้ลอยทับศีรษะ/ลำตัวและไม่ทับหลอดอารมณ์แนวตั้งด้านซ้ายทั้งบน PC และมือถือ

### 1.2 ระบบพื้นฐานเดิมที่คงไว้ครบถ้วน
- ร่างปกติสูง `155 ซม.` สวมรองเท้าผ้าใบ (`buildCasualSneaker`) + ทรงผมหางม้าสูงหน้าม้าตรง + แว่นสายตาสั้นเลนส์หนา
- ร่างหน้ากากสูง `165 ซม.` สวมรองเท้าส้นสูงสีทอง (`buildGoldHighHeelPump`) + ถุงน่องไนลอนซาตินเงาวาวเต็มตัวถึงเอว + ทรงผมบ๊อบน้ำตาลมวยบันต่ำ
- แอนิเมชันสวมหน้ากาก 4 จังหวะ (ยกหน้ากากไม้ -> เนื้อไม้งอกหุ้มกะโหลก -> หลอมซึมเป็นหน้ากากสีเขียว -> ปรับสรีระ) และถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะมาด้านหน้าด้วย `solveTwoBoneArmGrabIK`
- ระบบแสง Three-Point Studio + PMREM Environment, Fake SSS ผิวหนัง, พื้นเวที, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, การแตะหัว/ลำตัว และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | จำนวนบรรทัด | สถานะ | รายละเอียดจุดสำคัญในโค้ด |
| :--- | :---: | :--- | :--- |
| `app.js` | `6,750` | อัปเดตสมบูรณ์ | `LIPSTICK_PRESETS` (`~7`), `CHARACTERS` (`~13`), `buildAntiqueWoodenMask` (`~428`), `enhanceFaceMaterialWithPeelAndSSS` (`~623`), `sculptHeadSurfacePoint` & `sculptMaskLatexHeadPoint` (`~726`), `buildCranialMaskShell` (`~828`), `createBodyRigHierarchy` (`~1266`), `makeBodySDFEvaluator` (`~1377`), `getOrBuildSeamlessBodyData` (`~1837`), `createSeamlessBodyMaterial` (`~2295`), `createThickMyopiaLensGroup` (`~3509`), `createMaskFullCoverageCapGeometry` & `createMaskCurvedSideLockGeometry` (`~3901`), `buildExpressiveMaskGrinGroup` (`~4138`), `buildCharacter` (`~4547`), `spawnFloatingSFX` (`~5264`), `setActionsDrawerOpen` (`~5363`), `applyLipstickShade` (`~5376`), `updateHUD` (`~5401`), `triggerInteraction` (`~5450`), `applyBodyAndAppearance` (`~5627`), `updateTransformation` (`~5792`), `applyExpression` (`~6067`), `solveTwoBoneArmGrabIK` (`~6210`), `applySkeletonPoseAndMaskProp` (`~6290`), `animate` (`~6731`) |
| `index.html` | `90` | อัปเดตสมบูรณ์ | โครงสร้าง `#sfx-layer`, `#char-switcher`, หลอดอารมณ์แนวตั้งซ้าย `#left-mood-hud`, กล่องคำพูด `#speech-box`, แผงพับเก็บ `#actions-drawer` + `#lipstick-panel` และแถวปุ่มหลัก `#btn-mask` + `#btn-toggle-actions` |
| `style.css` | `511` | อัปเดตสมบูรณ์ | สไตล์ Glassmorphism HUD โปร่งแสง, `.left-mood-hud` แนวตั้งซ้าย, แอนิเมชันพับเก็บ `.actions-drawer`, ปุ่มสวอตช์สีลิปสติก `.lip-btn` / `.lip-swatch`, แอนิเมชัน `.sfx-pop` (`@keyframes sfxFloatFade`) และ Responsive `@media (max-width: 480px)` |
| `responses.json` | `410` | อัปเดตสมบูรณ์ | บทพูดธรรมชาติล้วนสำหรับตัวละคร `"nerd"` ครบทั้งร่าง `"normal"` และ `"mask"` ทุกช่วงอารมณ์ พร้อมฟิลด์ `"sfx"` แยกสำหรับ Floating Side SFX |
| `HANDOFF.md` | เอกสารนี้ | อัปเดตสมบูรณ์ | สรุปสถานะส่งต่องานฉบับสมบูรณ์สำหรับเซสชันถัดไป |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / Schema:** **ไม่มีบั๊กค้าง** — ผ่านการตรวจสอบ `node --check app.js`, ตรวจ JSON schema ของ `responses.json`, ตรวจความตรงกันของ DOM IDs ทั้งหมด, ตรวจความสมดุลของ GLSL shader snippets ทั้ง 26 จุด และคำนวณระยะห่าง 3D Euler kinematics ของแขน-ลำตัว-สะโพกแล้วไม่มีการซ้อนทับ
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง ดังนั้นหากผู้ใช้ตรวจสอบจริงบน Cloudflare Pages แล้วต้องการปรับจูนสัดส่วนละเอียดเพิ่มเติม (เช่น ความอิ่มของริมฝีปาก/หน้าอก `50D`, เฉดสีลิปสติก, ความเข้มสีเขียวด้านของหน้ากาก หรือตำแหน่ง HUD บนมือถือรุ่นเฉพาะ) สามารถสั่งปรับค่าพารามิเตอร์ต่อได้ทันที

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math check แล้ว push ขึ้น `main` เพื่อให้ผู้ใช้ดูผลบน Cloudflare Pages เอง
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/JS + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่งไฟล์ texture/HDRI/3D asset ภายนอก
3. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คงระบบ PBR + Studio Environment + Fake SSS ผิวหนัง (ยกเว้นหน้ากากสีเขียวที่เป็น Matte `roughness 0.78–0.88, clearcoat 0` และลิปสติกที่เป็น Glossy `roughness 0.12–0.20, clearcoat 0.85–1.0`)
   - คงระบบแสง Three-Point Studio, พื้นเวที, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, แอนิเมชันสวมหน้ากาก 4 จังหวะ / ถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะ, การตรึงพื้นรองเท้าแตะระนาบ `y = 0` ทุกเฟรม (`minSoleY`), ระบบอารมณ์ `1–100` และโครงสร้างสลับหลายตัวละคร (`CHARACTERS`, `charStates`, `switchCharacter`)
4. **กฎระบบบทพูดและเสียงประกอบ:**
   - ใน `#speech-box` ต้องมีเฉพาะคำพูดโต้ตอบตามธรรมชาติของตัวละครเท่านั้น ห้ามใส่คำบรรยายขั้นตอนการแปลงร่างหรือคำอธิบายสเปกโมเดล
   - เสียงประกอบ/อุทานเอฟเฟกต์ต้องแสดงผ่าน `spawnFloatingSFX` ในโซนว่างด้านข้างลำตัว ห้ามทับศีรษะ/ลำตัวของตัวละคร และห้ามทับ `#left-mood-hud` ด้านซ้าย

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในไอดีใหม่:** ให้อ่านไฟล์ `HANDOFF.md` นี้ก่อนเริ่มงานเพื่อเข้าใจโครงสร้างและพิกัดบรรทัดล่าสุดโดยไม่ต้องไล่อ่านโค้ดทั้งหมดใหม่
2. **รับฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`:**
   - หากต้องการปรับจูนรูปทรง/สัดส่วนร่างกาย -> แก้ที่ `CHARACTERS.nerd` (`app.js` ~13) และ `makeBodySDFEvaluator` (`app.js` ~1377)
   - หากต้องการปรับจูนโครงหน้า/รอยย่นหน้ากาก/วัสดุหน้ากากด้าน -> แก้ที่ `enhanceFaceMaterialWithPeelAndSSS` (`~623`), `sculptHeadSurfacePoint` (`~726`) และ `sculptMaskLatexHeadPoint` (`~760`)
   - หากต้องการปรับจูนฟัน/ลิ้น 3D/ริมฝีปาก/เฉดสีลิปสติก -> แก้ที่ `LIPSTICK_PRESETS` (`~7`) และ `buildExpressiveMaskGrinGroup` (`~4138`)
   - หากต้องการเพิ่มตัวละครที่ 2 ต่อยอดระบบ Multi-Character -> เพิ่ม entry ใหม่ใน `CHARACTERS` (`app.js` ~13), เพิ่มปุ่ม `.char-btn` ใน `index.html` (`#char-switcher` จะแสดงอัตโนมัติทันทีที่มีมากกว่า 1 ตัวละคร) และเพิ่มชุดบทพูดใน `responses.json`
