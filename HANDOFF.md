# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Latest Code Commit:** `e42bb22` (prior docs commit: `fae545d`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

ตัวละครหลัก (`nerd` — สาวเนิร์ด) และฟีเจอร์ทั้งหมดรวมถึงชุดอัปเกรด Procedural 6 รายการล่าสุดพัฒนาเสร็จสมบูรณ์ ผ่านการตรวจสอบ Syntax (`node --check app.js`) และ Visual/Console verification ด้วย Headless Chrome WebGL (`Console warnings/errors: []`)

### งานที่ทำเสร็จแล้วในรอบล่าสุด (6 Procedural Upgrades — Zero External Assets)
1. **ผิวตัวละคร PBR เนียนสมจริง + Studio Environment Light + Fake SSS (`app.js`)**
   - สร้าง Procedural Studio Softbox Environment Map ด้วยโค้ดล้วนผ่าน `THREE.PMREMGenerator` (`setupProceduralStudioEnvironment`) ผูกเข้ากับ `scene.environment`
   - ปรับวัสดุผิว (`createSeamlessBodyMaterial`, `enhanceSkinMaterialWithSSS`) เป็น `THREE.MeshPhysicalMaterial` ลดเงาแข็งพลาสติก (`roughness: 0.57`, `metalness: 0`, `clearcoat: 0` บนผิวปกติ) เพิ่ม `sheen` โทนพีชอุ่น (`sheenRoughness: 0.78`), Wrap Diffuse + Warm Peach-Coral Shadow Terminator Glow และ Tri-planar Micro-grain (`createSkinMicroGrainTexture`) สำหรับความหยาบและไมโครบั๊มพ์
2. **ลบเส้นรอยต่อตรงเอว-สะโพก & ปั้นทรวดทรง S-Curve Hourglass เนื้อเดียวไร้รอยต่อ**
   - ปรับ `makeBodySDFEvaluator` ให้เชื่อมอก–เอว–สะโพก–เชิงกรานด้วย 11-knot Monotone Spline ต่อเนื่องและซ่อนขอบบนถุงน่องไว้กึ่งกลางใต้บอดี้สูท (`ySuitCenter = 0.5 * (yTop + yBot)`) ครบ `360°` จนไม่เหลือเส้นตัดขวางบนผิวเปลือยด้านข้างสะโพก
3. **ฝ่ามือและนิ้วมือ 3 มิติสมจริง + สะโพกล่าง-ก้น-ต้นขาโค้งอิ่มทรง Inverted Heart**
   - สร้างฝ่ามือมีอุ้งมือและความหนา (`createSculptedPalmGeometry`), นิ้วโป้งหันเข้าด้านในตามกายวิภาค, นิ้วทั้ง 4 ยาวไล่ระดับสมจริงและงอข้อต่อ 3 ข้อ (`MCP/PIP/DIP` ใน `createArticulatedFingerGeometry`) พร้อมเล็บดำทรงแอลมอนด์แนบสนิทปลายนิ้ว (`getSharedAlmondNailGeometry`, `buildHandFingersAndNails`)
   - เน้นมวลความอิ่มช่วงสะโพกล่าง ก้น และต้นขาส่วนบน (`lowerHipX: 0.198`, `gluteDepth: 0.084`, asymmetric lateral/medial thigh curve) เป็นทรง **Inverted Heart-Shaped Silhouette** ที่โค้งมนกลมกลึงไม่เบียดช่องว่างขาหนีบด้านใน
4. **ชุดวันพีซ (Modest Closed Leotard) ร่างปกติปิดมิดชิดพร้อมเป้าชุด (Crotch/Gusset) ครบชิ้นเดียว**
   - เพิ่มมวลสะพานเป้า (`dGusset`) ใน SDF และปรับขอบชุดร่างปกติใน `createSeamlessBodyMaterial` (`groinCreaseNorm` + `yBotNorm = 0.718` ช่วงกลางเป้า) ให้ชุดวันพีซคลุมสะโพกบนเรียบร้อยและอ้อมปิดหว่างขาจากด้านหน้าไปด้านหลังเป็นชิ้นเดียวกัน
5. **แอนิเมชันสวมหน้ากาก 3 จังหวะ (ไม้ลอยติดหน้า → เนื้อไม้งอกหุ้มกะโหลกหลัง → ซึมเปลี่ยนเป็นยางสีเขียวเงา)**
   - สร้างกะโหลกหน้ากากชิ้นเดียวไร้รอยต่อ (`buildCranialMaskShell`) ควบคุมด้วย `uWoodGrow` (เนื้อไม้งอกจากขอบหน้ากากอ้อมขมับและใบหูไปบรรจบด้านหลังศีรษะ) ตามด้วย `uRubberInfuse` (สีเขียวสดและความเงายางค่อยๆ ซึมกลืนจากด้านหน้าไปด้านหลังจนหลอมแนบหัวเป็นชิ้นเดียว) พร้อมคงจังหวะเซถอยหลังย่อเข่าและปฏิกิริยาตามค่าอารมณ์ (`<= 45` vs `> 45`)
6. **แอนิเมชันถอดหน้ากากแบบสองมือดึงยืดออกซ้าย-ขวาพร้อมกัน → หดตัวกลับเป็นหน้ากากไม้**
   - ลบแผ่นยางแยกชิ้นด้านหลัง (`rubberPeelMesh`) ออกทั้งหมด ให้หน้ากากยางเป็นชิ้นเดียวทั้งหัว เมื่อกดถอดจะยก **ทั้งสองมือ** จับด้านหลัง/ข้างศีรษะ ดึงยืดแผ่นยางออกซ้าย-ขวาพร้อมกัน (`Bilateral Elastic Stretch` ผ่าน `updateDeformation` และ `leftGrabSocket`/`rightGrabSocket`) ลอกหลุดออกจากใบหน้าแล้วหดตัวเปลี่ยนสภาพกลับเป็นหน้ากากไม้โบราณแข็งถือในมือขวา

### งานพื้นฐานก่อนหน้าที่ยังคงรักษาไว้ครบถ้วน
- ตัวละคร Seamless Single `SkinnedMesh` + Taubin Smoothing + Analytical SDF Normals (`computeAnalyticalSDFNormals`)
- คอเรียวยาวสมส่วน & ความสูงเพิ่ม ~10% ตอนแปลงร่าง (`MORPH_GROWTH`) พร้อม `minSoleY` ยึดพื้น `y = 0` ทุกเฟรม
- แต่งหน้า: หน้าสดก่อนสวม → กรีดอายไลเนอร์วิงคม (`createWingedEyelinerGroup`) + ปากแดงเงา + ตาสีเขียวสดหลังสวม (ซ่อนคิ้วและแว่นชั่วคราว และนำกลับมาครบเมื่อถอดหน้ากาก)
- คงโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`) และระบบอารมณ์ `1–100` + แตะหัว/ลำตัวครบ

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | แก้ไขในรอบนี้ (~3,761 บรรทัด) | `CHARACTERS` (~7), `setupProceduralStudioEnvironment` (~108), `createSkinMicroGrainTexture` (~462), `enhanceSkinMaterialWithSSS` (~524), `buildCranialMaskShell` (~567), `createMonotoneSpline` (~890), `createBodyRigHierarchy` (~938), `makeBodySDFEvaluator` (~1047), `computeAnalyticalSDFNormals` (~1318), `getOrBuildSeamlessBodyData` (~1338), `createSeamlessBodyMaterial` (~1774), `getSharedAlmondNailGeometry` (~1950), `createSculptedPalmGeometry` (~1999), `createArticulatedFingerGeometry` (~2067), `buildHandFingersAndNails` (~2178), `createWingedEyelinerGroup` (~2250), `buildCharacter` (~2311), `applyBodyAndAppearance` (~2906), `updateTransformation` (~3001), `applyExpression` (~3261), `applySkeletonPoseAndMaskProp` (~3328) |
| `index.html` | คงเดิม (`db1a975`) | inline SVG favicon, ซ่อน `#char-switcher` อัตโนมัติเมื่อมี 1 ตัวละคร, คง HUD และปุ่มทั้งหมด |
| `responses.json` | คงเดิม (`db1a975`) | บทพูดตัวละคร `"nerd"` ครบทุก action และช่วงอารมณ์ |
| `style.css` | คงเดิม | สไตล์ HUD, mood bar, speech box, responsive layout |
| `HANDOFF.md` | อัปเดตในรอบนี้ | เอกสารส่งต่อสถานะโปรเจกต์ฉบับนี้ |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Issues & Pending Items)

### บั๊ก / จุดที่ต้องเฝ้าระวัง
- **ไม่มี Console Error หรือ Runtime Bug ที่ค้างอยู่** (ผ่านการตรวจ `Console logs: []`, `Page errors: []` ทั้งโหลดหน้า สวมหน้ากาก และถอดหน้ากาก)
- **ข้อควรระวังเมื่อปรับสัดส่วนเพิ่มเติม:**
  1. หากปรับความกว้างสะโพกล่าง (`lowerHipX`, `thighCurve`) ใน `CHARACTERS` หรือ `makeBodySDFEvaluator` ต้องตรวจตำแหน่งมือซ้ายในท่า `mask` idle / `sexy_pose` (ใน `applySkeletonPoseAndMaskProp`) และตำแหน่งถือหน้ากากไม้ (`handMaskSocket`) เพื่อป้องกันมือจมเข้าเนื้อสะโพกหรือลอยห่างเกินไป
  2. `getSharedAlmondNailGeometry()` มีสเกลหน่วยเป็น `1.0` ดังนั้น `nail.mesh.scale` ต้องถูกอัปเดตผ่าน `applyBodyAndAppearance` เสมอ (ปัจจุบันเรียกทุกเฟรมใน `animate()`)
  3. การสร้างเมช SDF + Surface Nets + Taubin + Projection ทำงาน 1 ครั้งต่อตัวละคร (cache ใน `getOrBuildSeamlessBodyData`) หากเพิ่มความละเอียดกริดมากเกินไปอาจทำให้หน้าเว็บค้างชั่วครู่ตอนโหลดครั้งแรกบนมือถือ

### งานที่ค้างอยู่ / ชะลอไว้ตามแผน
1. **รอผู้ใช้ตรวจสอบผลลัพธ์ล่าสุดบน `https://mask-viewer.pages.dev`** (เช็กความโค้งสะโพก-ก้น-ต้นขา, เล็บดำทรงแอลมอนด์, อายไลเนอร์ และจังหวะเซถอยหลังย่อเข่าบนอุปกรณ์จริง) เพื่อรับฟีดแบ็กสำหรับปรับละเอียดต่อ
2. **นำตัวละคร "คุณแม่" (`mom`) หรือตัวละครอื่นกลับเข้ามา** เมื่อรูปร่างและแอนิเมชันของตัวหลัก (`nerd`) นิ่งและตรงใจผู้ใช้แล้ว

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Constraints)

1. **ห้ามทำฟีเจอร์ล่าสุดหายหรือย้อนกลับ (Zero Regression):**
   - ร่างหน้ากากต้องมี: หน้ากากยางสีเขียวเงา, ม่านตาสีเขียวสดใส, ริมฝีปากสีแดงเงา, กรีดอายไลเนอร์วิงคม, ไม่มีคิ้ว, ซ่อนแว่นตาชั่วคราว (คิ้วและแว่นต้องกลับมาครบตอนถอด), เล็บงอกยาวสีดำทรงแอลมอนด์, ความสูงเพิ่ม ~10% พร้อมส้นสูง
   - หน้ากากไม้: ทรงวงรีด้านบนกว้างกว่าด้านล่างขนาดใกล้เคียงหน้าจริง, สีน้ำตาลหม่นเก่ามีลายไม้, ช่องตาระดับสายตา, ช่องปากกลวงเล็ก, ถือในมือขวาในร่างปกติ
   - แอนิเมชันสวมหน้ากาก 3 จังหวะ: หน้ากากไม้ลอยติดหน้าพร้อมจังหวะเซย่อเข่า → เนื้อไม้งอกอ้อมขมับหุ้มหลังศีรษะ → สีเขียวและความเงายางซึมไล่จากหน้าไปหลังหลอมรวมทั้งศีรษะ (อารมณ์ `<= 45` ขัดขืนดึงไม่ออก / `> 45` เกร็งยอมรับ)
   - แอนิเมชันถอดหน้ากาก: สองมือจับดึงยืดหน้ากากยางแยกซ้าย-ขวาพร้อมกัน (`Bilateral Elastic Stretch`) → ลอกหลุดแล้วหดตัวเปลี่ยนสภาพกลับเป็นหน้ากากไม้ถือในมือขวา
   - ระบบอารมณ์ 1–100, สุ่มคำพูดจาก `responses.json`, แตะหัว/ลำตัวได้
2. **คงโครงสร้าง Multi-Character เสมอ:** ห้ามยุบอ็อบเจกต์ `CHARACTERS`, `charStates`, `switchCharacter` หรือโครงสร้าง top-level key ใน `responses.json` เพื่อให้ก๊อปปี้บล็อก `nerd` ไปเพิ่มตัวละครใหม่ได้ทันที
3. **เท้าต้องแตะพื้น `y = 0` ตลอดเวลา:** ห้ามตัดการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` เพื่อไม่ให้รองเท้าลอยหรือจมพื้นเวทีทั้งร่างปกติ ระหว่างเซย่อเข่า ระหว่างแปลงร่าง และร่างหน้ากาก
4. **Static Zero-Build Architecture:** โปรเจกต์ deploy ตรงจากไฟล์ static บน branch `main` ไปยัง Cloudflare Pages (`https://mask-viewer.pages.dev`) ไม่ต้องเพิ่ม bundler/build step โดยไม่จำเป็น และต้องไม่มี Console/Page Error ก่อน push
5. **การทดสอบใน Headless Chrome (SwiftShader):** เนื่องจาก `dt` ใน `animate()` ถูก clamp ที่ `0.05s` แอนิเมชันสวมหน้ากาก ~10.8 วินาทีใช้ราว 220 เฟรม (~40–55 วินาทีบน software WebGL) ให้ตั้ง timeout อย่างน้อย `65000–95000 ms` ใน Playwright test
6. **Auto-Deploy เมื่อตรวจผ่านปกติ:** เมื่อตรวจสอบ Syntax และภาพเรนเดอร์/Console เรียบร้อยโดยไม่มีสิ่งผิดปกติ ให้ `git commit` และ `git push origin main` ได้ทันทีโดยไม่ต้องรอถามยืนยันซ้ำ

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **เปิดเว็บจริงตรวจสอบ:** ทดสอบ `https://mask-viewer.pages.dev` บนมือถือและเดสก์ท็อป ทั้งตอนอารมณ์ `<= 45` และ `> 45`, หมุนดู 360° (หน้า/ข้าง/หลัง/ใกล้ใบหน้าและมือ)
2. **ปรับจูนตามฟีดแบ็กรอบถัดไป** (หากผู้ใช้ต้องการแก้จุดใดเพิ่มเติม เช่น ความคม/ความหนาอายไลเนอร์, ความยาวเล็บ, ระดับความโค้งของสะโพก/ต้นขา หรือความลึกของท่าย่อเข่าตอนเซ)
3. **เพิ่มตัวละครใหม่กลับเข้ามาเมื่อตัวหลักลงตัวแล้ว:**
   - คัดลอกบล็อก `nerd` ใน `CHARACTERS` (`app.js`) และใน `responses.json` แล้วปรับพารามิเตอร์รูปร่าง/ทรงผม/สีชุด/คำพูด
   - เพิ่ม `<button class="char-btn" data-char="...">` ใน `#char-switcher` ของ `index.html` (โค้ดจะแสดงปุ่มสลับตัวละครให้อัตโนมัติเมื่อ `Object.keys(CHARACTERS).length > 1`)
4. **คำสั่งตรวจเช็กก่อน Commit & Push ทุกครั้ง:**
   ```bash
   node --check app.js
   python3 -m http.server 8080 --bind 127.0.0.1
   ```
   ตรวจสอบภาพเรนเดอร์และยืนยันว่าไม่มี Console/Page errors ก่อน `git push origin main`
