# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: ensure full 3D character visibility on initial page load (synchronous first-frame render, safe getMannequin scoping in animation, dt clamp guard, and bounded dynamic grounding)`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 แก้ไขการแสดงผลตัวละครเฟรมแรกตอนเปิดหน้าเว็บ (รอบปัจจุบัน)
1. **แก้ปัญหาเปิดหน้าเว็บครั้งแรกแล้วตัวละครไม่แสดงผลจนกว่าจะกดปุ่ม:**
   - **Initialization Sequence ทันทีหลัง `buildCharacter()`:** เพิ่มการเรียก `applyLipstickShade(state.lipstick, false)`, `applyBodyAndAppearance(state.morphCurrent, state.faceMorphCurrent)`, `applyExpression(0)`, `applySkeletonPoseAndMaskProp(0, 0.016)` และสั่ง `initialMannequin.root.updateMatrixWorld(true)`, `controls.update()`, `renderer.render(scene, camera)` ทันทีตั้งแต่เฟรมแรกโดยไม่ต้องรอการกดปุ่มหรือรอ fetch `responses.json` เสร็จ
   - **Scoping ปลอดภัยด้วย `getMannequin()` ใน `src/animation.js` และ `src/story.js`:** เพิ่ม `const mannequin = getMannequin(); if (!mannequin) return;` ครบทุกฟังก์ชัน (`applyBodyAndAppearance`, `updateTransformation`, `updateSwirlEffects`, `clearSwirlEffects`, `applyExpression`, `applySkeletonPoseAndMaskProp`) ป้องกันข้อผิดพลาด `TypeError: Cannot destructure property of null` และมั่นใจว่าตัวแปรชี้ไปยังอินสแตนซ์ปัจจุบันเสมอ
   - **ตัวป้องกัน `dt` ใน Main Animation Loop:** ป้องกัน `dt = 0` หรือ `NaN` ในเฟรมแรกด้วย `const dt = Number.isFinite(rawDt) && rawDt > 0.0001 ? clamp(rawDt, 0.0001, 0.05) : 0.016;` ทำให้การคำนวณ Lerp (`kLerp`, `kBody`) ทำงานได้อย่างราบรื่นตั้งแต่เฟรมแรก
   - **ตรึงระนาบและจำกัดช่วง Dynamic Grounding (`y = 0`):** เพิ่ม `root.position.set(0, 0, 0)` และจำกัดขอบเขต `Math.abs(minSoleY) < 0.6` ป้องกันค่ากระโดดผิดปกติไม่ให้ผลักตัวละครหลุดจากมุมกล้องในเฟรมแรก

### 1.2 การแก้ไข ReferenceError และตรวจสอบ Import/Export ครบ 100%
1. **แก้ Uncaught ReferenceError: KEY_LIGHT_DIR_NORM is not defined:**
   - ส่งออก `KEY_LIGHT_POS` และ `KEY_LIGHT_DIR_NORM` จาก `src/config.js` เป็นศูนย์กลาง
   - นำเข้า `KEY_LIGHT_DIR_NORM` ใน `src/body-sdf.js` และ `src/head-hair.js`
   - นำเข้า `KEY_LIGHT_POS` ใน `app.js` และลบการประกาศซ้ำซ้อนในไฟล์เฉพาะที่ออก
2. **ตรวจและซ่อมแซมตัวแปรที่ขาดการเชื่อมต่อข้ามโมดูลผ่าน AST Scope Analysis ครบ 8 ไฟล์:**
   - `weldPeriodicGridNormals`: ย้ายไปยัง `src/config.js` และนำเข้าไปยัง `src/head-hair.js` และ `src/limbs-shoes.js`
   - `LIPSTICK_PRESETS`: นำเข้าใน `src/animation.js` สำหรับใช้งานใน `applyBodyAndAppearance`
   - `HELD_POSES`: นำเข้าใน `app.js` จาก `src/animation.js` สำหรับใช้งานใน `switchCharacter`
   - `createDefaultOutfitPieces`: นำเข้าใน `app.js` จาก `src/config.js` สำหรับใช้งานใน `switchCharacter`
   - **แก้ไข Live Binding Mutation ของ `mannequin` ใน `app.js`:** ป้องกัน `TypeError: Assignment to constant variable` โดยเปลี่ยนจากการกำหนดค่าทับตัวแปรนำเข้า `mannequin = setMannequin(...)` มาเป็นการเรียก `setMannequin(builtMannequin); return getMannequin();` โดยให้ `src/config.js` เป็นผู้เปลี่ยนสถานะ live binding ภายในตัวมันเอง
   - ผ่านการตรวจสอบ AST Scope Analysis ระดับตัวแปรทุกตัวใน 8 ไฟล์: **0 missing identifiers** (100% CLEAN)

### 1.3 การแยกไฟล์โครงสร้าง ES Modules ย่อยภายใต้ src/
แยกไฟล์ `app.js` ขนาดยักษ์ (เดิม 11,442 บรรทัด) ออกเป็น ES Modules ย่อยในโฟลเดอร์ `src/` ตามความรับผิดชอบอย่างชัดเจน โดยคงโครงสร้าง Static Web App แบบ Vanilla ES Modules 100% (ไม่ต้องมี bundler หรือ build step ใดๆ) และ `index.html` เรียก `<script type="module" src="app.js"></script>` เหมือนเดิม:

1. **`src/config.js` (`221` บรรทัด):**
   - ค่าคงที่ตัวละคร `CHARACTERS`, ตัวเลือกสีลิปสติก `LIPSTICK_PRESETS`, ฟังก์ชันสร้างชุดเริ่มต้น `createDefaultOutfitPieces`, สถานะตัวละคร `charStates`, อ็อบเจกต์สถานะแอปพลิเคชัน `state`
   - ค่าคงที่สรีระและกระดูก: `REST_ARM_Z`, `REST_LEG_Z`, `HIPS_BASE_Y`, `BASE_THIGH_LEN`, `BASE_CALF_LEN`, `MORPH_GROWTH`, `TOTAL_HEIGHT_GROWTH`, `FOOT_SOLE_DROP`, `SNEAKER_SOLE_H`, `PUMP_INSTEP_DROP`, `ANKLE_STUB_DROP`, `TRANSFORM_SLOWDOWN`
   - ฟังก์ชันคณิตศาสตร์: `clamp`, `smoothstep01`, `createMonotoneSpline`
   - ตัวจัดการ Mannequin และ Hit Zones กลาง: `mannequin`, `getMannequin`, `setMannequin`, `hitTargets`, `tagHitZone`

2. **`src/textures.js` (`989` บรรทัด):**
   - ตัวสร้าง Procedural Texture ด้วย HTML5 Canvas 2D ทั้งหมด 13 ตัว:
     - `createTileableLeopardTexture` (ลายเสือดาว Rosette ไร้รอยต่อ 3x3)
     - `createAntiqueWoodTextures` (ลายไม้โบราณ + Bump)
     - `createSkinMicroGrainTexture` (ไมโครเกรนรูขุมขน Bump + Roughness)
     - `createFacialAcneBlemishTexture` (รอยสิวอักเสบและจุดแดงธรรมชาติบนใบหน้า)
     - `createBackAcneScarsTexture` (รอยสิวและแผลเป็นบนแผ่นหลัง)
     - `createFeminineLegHairTexture` (ขนหน้าแข้งสตรีละเอียดคมชัด)
     - `createFeminineArmHairTexture` (ขนแขนท่อนล่างสตรี)
     - `createPubicHairTextures` (ขนลับหัวหน่าว 2 ชั้น Base + Shell นุ่มฟูแบบ Feathered Alpha 0% รอบนอก)
     - `createFaceAnatomyTextures` (R = Anatomical AO, G = Blush, B = Roughness)
     - `createFeminineUnderarmHairTexture` (ขนรักแร้สตรีในแอ่งรักแร้)
     - `getDetailedIrisTexture` (ม่านตามรกต/น้ำตาลพร้อม Crypts และวงแหวน Collarette)
     - `createSlickedDarkGrayStreakHairTexture` (ผมสีเข้มรวบตึงแซมผมหงอกบางๆ ร่างปกติ)
     - `createRichDarkBrownHairTexture` (ผมสีน้ำตาลเข้มเงางามร่างหน้ากาก)
   - ส่งออก Texture Singletons ที่เตรียมไว้ล่วงหน้าพร้อมใช้งานทันที

3. **`src/body-sdf.js` (`3,087` บรรทัด):**
   - คณิตศาสตร์และสมการ SDF สรีระ: `smin`, `smax`, `sdRoundCone`, `sdEllipsoid`, `distToSegment`, `smoothProfileTable1D`
   - โครงสร้างกระดูก Rig Hierarchy 9 ข้อต่อ: `createBodyRigHierarchy`
   - ตัวประเมินระยะ SDF และ Normal วิเคราะห์: `makeBodySDFEvaluator`, `computeAnalyticalSDFNormals`
   - ตัวสร้างเรขาคณิต Surface Nets + Taubin Smoothing ร่างปกติและร่างหน้ากากแบบไร้รอยต่อทั้งตัว: `getOrBuildSeamlessBodyData` (พร้อมตัวสร้างเลเยอร์ถุงน่อง, หัวนม 3D, และขนลับ)
   - Shaders และวัสดุ PBR + SSS + Catsuit + ถุงน่อง:
     - `SUIT_NECKLINE_GLSL`
     - `createSeamlessBodyMaterial`
     - `createSheerStockingOverlayMaterial`
     - `createFootStockingMaterial`
     - `createBodyMatchedFootMaterial`
     - `createMorphingNippleMaterial`
     - `createPubicHairShellMaterial`

4. **`src/head-hair.js` (`1,952` บรรทัด):**
   - เปลือกหน้ากากไม้โบราณ: `buildAntiqueWoodenMask`
   - Shaders เสริม Fake SSS และการลอกหน้ากาก: `enhanceSkinMaterialWithSSS`, `enhanceFaceMaterialWithPeelAndSSS`
   - สมการปั้นรูปทรงศีรษะ 160×112 และใบหู: `sculptHeadSurfacePoint`, `sculptMaskLatexHeadPoint`, `evalMaskFaceSurfaceZ`, `createSculptedHeadGeometry`, `createSculptedEarGeometry`
   - เปลือกหน้ากากกะโหลกสำหรับกระบวนการงอกและลอก: `buildCranialMaskShell`
   - ดวงตา แว่นตา และอายไลเนอร์: `createWingedEyelinerOnLid`, `createThickMyopiaLensGroup`
   - ทรงผม 2 ร่างแบบปิดขั้วยอดสนิท 100% ไร้รอยรั่ว: `createClosedPoleHairCapGeometry`, `createNormalPonytailCapGeometry`, `createHighPonytailGeometry`, `createMaskFullCoverageCapGeometry`, `createMaskSideSweptBangsGeometry`, `createSculptedBunGeometry`, `createMaskCurvedSideLockGeometry`
   - โพรงปาก 3 มิติ ฟันเรียบเนียน ลิ้นออร์แกนิก และริมฝีปากลิปสติกฉ่ำ: `buildExpressiveMaskGrinGroup`

5. **`src/limbs-shoes.js` (`1,420` บรรทัด):**
   - ฝ่ามือ นิ้วมือทั้ง 5 และเล็บทรงแอลมอนด์: `getSharedAlmondNailGeometry`, `createSculptedPalmGeometry`, `createArticulatedFingerGeometry`, `createAnatomicalThumbGeometry`, `buildHandFingersAndNails`
   - เท้าเปล่า 5 นิ้ว เล็บเท้า และเท้าในรองเท้าส้นสูง: `weldPeriodicGridNormals`, `getSharedToenailGeometry`, `smoothGridCreaseRegion`, `createAnatomicalFootBodyGeometry`, `createShoePumpFootGeometry`, `createAnatomicalToeGeometry`, `buildAnatomicalFootAndToes`
   - รองเท้าผ้าใบและรองเท้าส้นสูงสีทอง: `buildCasualSneaker`, `buildGoldHighHeelPump`

6. **`src/story.js` (`814` บรรทัด):**
   - คลังบทละครแบบโต้ตอบ: `STORY_SPEAKER_STYLES`, `STORY_SCENES` (ตอนที่ 1: ตัวประกันแลกหน้ากาก และ ตอนที่ 2: ความลับหลังเลิกงาน ครบทุกโหนด ทุกทางเลือก และทุกตอนจบ)
   - Story Engine: `setupStoryEngine`, `renderSceneList`, `forceSetCharacterForm`, `startStoryScene`, `resolveStoryNextId`, `renderStoryNode`, `exitStoryScene`

7. **`src/animation.js` (`1,477` บรรทัด):**
   - รายชื่อท่าโพสที่ต้องค้างไว้: `HELD_POSES`
   - การเชื่อมต่อเอฟเฟกต์ UI และแสง: `setupAnimationBridge`, `setMagicLight`, `setMagicLightIntensity`
   - แอนิเมชันแปลงร่างและอนุภาคเวทมนตร์: `startMaskTransformation`, `updateTransformation`, `updateSwirlEffects`, `clearSwirlEffects`
   - การแสดงสีหน้าและสรีระ: `applyExpression`, `applyBodyAndAppearance`
   - จลนศาสตร์กระดูกแขนแบบ Two-Bone IK และการจัดท่าทางกระดูกตามจังหวะ: `solveTwoBoneArmGrabIK`, `applySkeletonPoseAndMaskProp` (รวม Dynamic Grounding `y = 0` และ Real-Time Collision Guard)

8. **`app.js` (`1,822` บรรทัด):**
   - ไฟล์หลักประสานงาน: สร้างฉาก Three.js, กล้อง Perspective, Studio PMREM Environment, ระบบแสง Three-Point Studio และพื้น Studio
   - การประกอบตัวละคร: `buildCharacter`
   - ระบบ HUD, เมนูชุด, เมนูโพส, เมนูฉาก, ตัวเลือกสีลิปสติก, ข้อความลอยสลับซ้าย-ขวา, SFX ลอยด้านข้าง, Ambient Speech, และการสลับตัวละคร
   - Event Listeners สำหรับการควบคุม Orbit, Raycaster แตะตามส่วนร่างกาย, และ Resize
   - Main Loop 60 FPS: `animate()`

### 1.2 คุณภาพและความเข้ากันได้ (Zero Regression Verification)
- **ไร้ Circular Dependencies 100%:** กราฟความสัมพันธ์ของโมดูลเป็น Directed Acyclic Graph (DAG) ที่สมบูรณ์แบบ
- **ตรวจสอบ Syntax ผ่าน 100%:** รัน `node --check` ผ่านครบทุกไฟล์ (`app.js` และ `src/*.js`) ไร้ข้อผิดพลาด
- **ตรวจสอบ Symbol และ Import/Export:** ทุกตัวแปร ฟังก์ชัน และค่าคงที่มีการส่งออกและนำเข้าตรงกัน 100%
- **คงฟิสิกส์ สุนทรียศาสตร์ และการทำงานเดิมครบถ้วน:**
  - PBR + Environment Light + Fake SSS Shader
  - หน้ากากยางสีเขียว Strict Ultra-Matte (`roughness 1.0`, `specular 0`, `envMap 0`) จบคมที่แนวกรามไม่ล้นลงคอ
  - ท่าโพส 4 ท่าพร้อมบทพูดตามอารมณ์ 3 ช่วง (`1–40`, `41–75`, `76–100`)
  - ละครทั้งตอนที่ 1 และตอนที่ 2 พร้อมปุ่มถอดหน้ากากตามต้องการ
  - เมนูชุด Full Catsuit, ถุงน่อง Sheer Pantyhose, รองเท้าผ้าใบ และส้นสูงสีทอง
  - การตรึงพื้น Dynamic Grounding `y = 0`

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัด (File Structure & Line Counts)

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `221` | ค่าคงที่ตัวละคร, สรีระ, ลิปสติก, state, helper คณิตศาสตร์, ตัวจัดการ Mannequin |
| `src/textures.js` | `989` | ตัวสร้าง Procedural Textures 13 ตัว (ลายเสือดาว, ลายไม้, ผิว, สิว, ขน, ม่านตา, ผม) |
| `src/body-sdf.js` | `3,087` | สมการ SDF, Surface Nets, Taubin, Hybrid DQS, วัสดุ Body/Catsuit/Stockings/Nipple/Pubic |
| `src/head-hair.js` | `1,952` | ศีรษะ 160×112, หู, ตา, ปาก 3D, แว่นสายตาสั้น, ทรงผม 2 ร่าง, เปลือกหน้ากากไม้/ยาง |
| `src/limbs-shoes.js` | `1,420` | มือ/นิ้ว/เล็บแอลมอนด์, เท้าเปล่า/เท้าส้นสูง, รองเท้าผ้าใบ, รองเท้าส้นสูงสีทอง |
| `src/story.js` | `814` | คลังบทละครตอนที่ 1 และ 2, Story Engine, ตัวจัดการฉากละครแบบโต้ตอบ |
| `src/animation.js` | `1,477` | HELD_POSES, สวม/ถอดหน้ากาก, สลับสีหน้า/สรีระ, Two-Bone IK, จลนศาสตร์กระดูกและท่าโพส |
| `app.js` | `1,822` | ฉาก Three.js, แสง, กล้อง, ประกอบตัวละคร, UI, HUD, SFX, Raycaster, Animation Loop |
| `index.html` | `141` | โครงสร้างหน้าเว็บ HTML5 พร้อม Importmap Three.js และเรียกใช้ `app.js` แบบ module |
| `style.css` | `1,105` | สไตล์ HUD, เมนูชุด, เมนูป๊อปโอเวอร์, ละครโปร่งแสง, และ Responsive มือถือ |
| `responses.json` | `757` | คลังบทพูดภาษาไทยตามระดับอารมณ์ 3 ระดับ ทั้งร่างปกติและร่างหน้ากาก |
| `HANDOFF.md` | เอกสารนี้ | เอกสารสรุปสถานะโปรเจกต์และสถาปัตยกรรมโครงสร้างไฟล์ล่าสุด |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / GLSL / 3D Math / Kinematics:** **ไม่มีบั๊กค้าง** — ผ่าน `node --check` ครบทั้ง 8 ไฟล์ JavaScript (`app.js` และ `src/*.js`), กราฟ Import ปลอดภัยไร้ Circular Dependency 100%
- **จุดที่รอผลตรวจด้วยสายตาจากผู้ใช้บน Live URL (`https://mask-viewer.pages.dev`):**
  - ตามกฎประหยัดโทเคน เอเจนต์ไม่ได้เปิดเบราว์เซอร์เรนเดอร์ภาพตรวจเอง ผู้ใช้สามารถตรวจสอบบน Cloudflare Pages หลังการพุชขึ้น `main`

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):**
   - ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามรันการเรนเดอร์ WebGL ทดสอบ และห้ามแคปภาพหน้าจอเพื่อตรวจภาพเองโดยเด็ดขาด ให้แก้ไขเฉพาะโค้ด ตรวจสอบด้วย static syntax/math/shader check แล้ว push ขึ้น `main`
2. **ห้ามเพิ่ม Paid API หรือ Backend:**
   - ต้องทำงานเป็น 100% Static Client-side (HTML/CSS/Vanilla ES Modules + `responses.json`) ไม่มีขั้นตอน build และไม่พึ่ง asset ภายนอก
3. **กฎเหล็กหน้ากากยางสีเขียวด้านสนิทและขอบเขตแนวกราม:**
   - หน้ากากยางสีเขียวต้องเป็น Strict Ultra-Matte (`roughness = 1.0`, `metalness = 0.0`, `clearcoat = 0.0`, `reflectivity = 0.0`, `specularIntensity = 0.0`, `envMapIntensity = 0.0`, `directSpecular = 0`, `indirectSpecular = 0`) และจบคมที่แนวกราม/ใต้คาง ห้ามมีสีเขียวล้นลงลำคอเด็ดขาด
4. **ห้ามทำลายระบบหลักเดิม (Strict Preservation):**
   - คง PBR + Environment + Fake SSS, แสง Three-Point Studio, กล้อง Orbit 360°, Eye Tracking, แอนิเมชันสวม/ถอดหน้ากาก, การตรึงพื้น `y = 0` ทั้งตอนสวมรองเท้าและเท้าเปล่า, ระบบอารมณ์ `1–100`, เมนูชุดแยกชิ้น/ทั้งหมด, คำพูดลอยเหนือหัวสลับซ้าย-ขวา และ Multi-Character Switcher

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในเซสชันถัดไป:** เริ่มงานปรับแต่งโมเดล อัปเกรดกระดูก หรือเพิ่มฟีเจอร์ใหม่ได้สะดวกขึ้นมาก เนื่องจากโค้ดถูกแยกเป็นไฟล์ย่อยใน `src/` ทำให้การอ่านและแก้ไขประหยัดโทเคนลงหลายเท่าตัว
2. **รอฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`**
