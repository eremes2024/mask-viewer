# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Latest Code Commit:** `e42bb22` (prior docs commit: `fae545d`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

ตัวละครหลัก (`nerd` — สาวเนิร์ด) และฟีเจอร์ทั้งหมดในรอบล่าสุดพัฒนาเสร็จสมบูรณ์ ผ่านการตรวจสอบ Syntax (`node --check app.js`) และ Visual/Console verification ด้วย Headless Chrome WebGL (`Console logs: []`, `Page errors: []`) และ deploy ขึ้น `origin/main` แล้ว

### งานที่ทำเสร็จแล้วทั้งหมด
1. **ตัวละคร Seamless Single `SkinnedMesh` ผิวโค้งเนียนไร้คลื่น (`db1a975`)**
   - เปลี่ยนชิ้นส่วน SDF ของแขน ท่อนแขน คอ ต้นขา น่อง และรองเท้าเป็น `sdRoundCone` ต่อเนื่องแทนทรงกลมเรียงต่อกัน
   - เพิ่ม Taubin Smoothing (8 รอบ) + SDF Iso-surface Projection (2 รอบ) และคำนวณ Vertex Normals ด้วย Analytical SDF Gradient (`computeAnalyticalSDFNormals`)
   - อัปเกรดเงา `keyLight.shadow` (`2048x2048`, frustum แคบลง, `normalBias = 0.018`) แก้เงาแตกบนต้นขา
2. **คอเรียวยาวสมส่วน & ความสูงเพิ่ม ~10% ตอนแปลงร่าง (`db1a975`)**
   - ขยับกระดูก `head.position.y = 0.145` และเชื่อมคอด้วย `sdRoundCone` ชิ้นเดียวจากเนินอกถึงฐานกะโหลก
   - เพิ่มความสูงรวม `+17.6 cm` (`MORPH_GROWTH`: ต้นขา `+5.8 cm`, น่อง `+5.6 cm`, ส้นรองเท้า `+6.2 cm`) พร้อมคำนวณ `minSoleY` ทุกเฟรมให้รองเท้าแตะพื้นเวที `y = 0` พอดีตลอดช่วง Morph และตอนย่อเข่า
3. **สัดส่วนก่อนสวมหน้ากากแบนราบ vs หลังสวมทรง Inverted Heart (`db1a975`, `e42bb22`)**
   - ลดหน้าอกและก้นใน `CHARACTERS.nerd.normalBody` ให้แบนลงชัดเจน (คงพุงเนิร์ดเล็กน้อย)
   - ปั้นสะโพกล่าง ก้น และต้นขาส่วนบนของ `maskBody` เป็นทรง **Inverted Heart-Shaped Silhouette** (`lowerHipX: 0.194`, `gCy = 0.828`, `gluteDepth: 0.074`, `thighCurve: 1.0`) พร้อมแนวลาดเอว-สะโพก (`dUpperHeart`), แนวเชื่อมใต้ก้นลงหลังต้นขา (`dUnderBridge`) และโค้ง Beta ต่อเนื่องบน `dThigh` ไร้รอยพับด้านหน้า
4. **นิ้วมือ 5 นิ้ว + เล็บงอกยาวสีดำทรงแอลมอนด์ (`e42bb22`)**
   - ปั้นฝ่ามือแบนเรียวใน SDF และสร้างนิ้ว 5 นิ้วซ้าย-ขวา + เล็บทรงแอลมอนด์ผูกกับ `armL.hand` และ `armR.hand`
   - ก่อนสวมหน้ากาก: เล็บสั้นสีเนื้อธรรมชาติไม่มีสี (`shortLen = 0.23 * len`) → หลังสวมหน้ากาก: เล็บงอกยาวสีดำเงา (`0x0a0a0e`, `roughness = 0.06`, `clearcoat = 1.0`, `longLen = 0.55 * len`)
   - ปรับองศาแขน/ข้อมือซ้ายในท่า `mask` idle และ `sexy_pose` ให้มือท้าวสะโพกพอดีไม่จมเนื้อ
5. **แต่งหน้า: หน้าสดก่อนสวม → กรีดอายไลเนอร์คมดุดันหลังสวม (`e42bb22`)**
   - ร่างปกติ: ไม่แต่งหน้า (ซ่อนอายไลเนอร์, ริมฝีปากสีเนื้อแมตต์ธรรมชาติ `0xe1a598`)
   - ร่างหน้ากาก: กรีดอายไลเนอร์วิงแบบ Cat-Eye โอบแนบ 3 มิติ (`createWingedEyelinerGroup`), ปรับเปลือกตาเชิดคมเล็กน้อยใน `applyExpression`, ริมฝีปากแดงเงา (`0xdc1428`)
6. **จังหวะเซถอยหลังและย่อตัวคล้ายเกือบล้มตอนหน้ากากดูดติดหน้า (`e42bb22`)**
   - ช่วงสวมหน้ากาก (`t = 1.78s – 5.5s`): เพิ่มแรงกระชากสะโพกถอยหลัง (`hipsZ` สูงสุด `-0.152`), โครงเครงด้านข้าง, ย่อเข่าซ้าย-ขวาไม่เท่ากันพร้อมชดเชยมุมข้อเท้า (`lFootX`, `rFootX`) และยึดเท้าติดพื้น `y = 0` ก่อนค่อยๆ ยืดตัวขึ้นช่วงเปลี่ยนสรีระ (`5.5s – 8.9s`)
7. **ซ่อนตัวละคร "คุณแม่" ชั่วคราวโดยคงโครงสร้าง Multi-Character (`db1a975`)**
   - เหลือเฉพาะ `nerd` ใน `CHARACTERS` และ `responses.json`, ซ่อน `#char-switcher` อัตโนมัติเมื่อมีตัวละครเดียว และเพิ่ม inline SVG favicon แก้ 404 console error

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | แก้ไขล่าสุด (`e42bb22`) | ไฟล์หลักทั้งหมด (~3,045 บรรทัด): `CHARACTERS` (บรรทัด ~7), `MORPH_GROWTH` (~514), `createBodyRigHierarchy` (~521), `makeBodySDFEvaluator` (~630), `computeAnalyticalSDFNormals` (~889), `getOrBuildSeamlessBodyData` (~909), `createSeamlessBodyMaterial` (~1345), `getSharedAlmondNailGeometry` (~1485), `createCurvedFingerGeometry` (~1529), `buildHandFingersAndNails` (~1581), `createWingedEyelinerGroup` (~1638), `buildCharacter` (~1699), `applyBodyAndAppearance` (~2290), `applyExpression` (~2557), `applySkeletonPoseAndMaskProp` (~2624) |
| `index.html` | แก้ไขใน `db1a975` | เพิ่ม inline SVG favicon, ซ่อนปุ่ม `mom` เหลือเฉพาะ `nerd` ใน `#char-switcher` (`display: none` เมื่อมี 1 ตัวละคร), คง HUD และปุ่มทั้งหมด |
| `responses.json` | แก้ไขใน `db1a975` | ลบคีย์ `mom` ชั่วคราว เหลือเฉพาะคีย์ระดับบน `"nerd"` (โครงสร้าง Multi-Character เดิมครบทุก action/mood bucket) |
| `style.css` | ไม่ได้แก้ในรอบนี้ | สไตล์ HUD, mood bar, speech box, responsive layout |
| `HANDOFF.md` | อัปเดตล่าสุด | เอกสารส่งต่อสถานะโปรเจกต์ฉบับนี้ |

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
   - แอนิเมชันสวมหน้ากาก: ยกหน้ากากไม้ขึ้นสวม → เซถอยหลังย่อตัวคล้ายเกือบล้ม → อารมณ์ `<= 45` ขัดขืนดึงไม่ออก / `> 45` เกร็งยอมรับ → ช่วงเปลี่ยนร่างยาวพร้อมบทพูดเจ็บปวดก่อนคราง
   - แอนิเมชันถอดหน้ากาก: มือแกะจากหลังศีรษะดึงแผ่นยางยืดออกด้านข้าง → หลุดกลายเป็นหน้ากากไม้ถือในมือพร้อมบทพูดออกแรงดึง
   - ระบบอารมณ์ 1–100, สุ่มคำพูดจาก `responses.json`, แตะหัว/ลำตัวได้
2. **คงโครงสร้าง Multi-Character เสมอ:** ห้ามยุบอ็อบเจกต์ `CHARACTERS`, `charStates`, `switchCharacter` หรือโครงสร้าง top-level key ใน `responses.json` เพื่อให้ก๊อปปี้บล็อก `nerd` ไปเพิ่มตัวละครใหม่ได้ทันที
3. **เท้าต้องแตะพื้น `y = 0` ตลอดเวลา:** ห้ามตัดการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` เพื่อไม่ให้รองเท้าลอยหรือจมพื้นเวทีทั้งร่างปกติ ระหว่างเซย่อเข่า ระหว่างแปลงร่าง และร่างหน้ากาก
4. **Static Zero-Build Architecture:** โปรเจกต์ deploy ตรงจากไฟล์ static บน branch `main` ไปยัง Cloudflare Pages (`https://mask-viewer.pages.dev`) ไม่ต้องเพิ่ม bundler/build step โดยไม่จำเป็น และต้องไม่มี Console/Page Error ก่อน push
5. **การทดสอบใน Headless Chrome (SwiftShader):** เนื่องจาก `dt` ใน `animate()` ถูก clamp ที่ `0.05s` แอนิเมชันสวมหน้ากาก 9.9 วินาทีใช้ราว 200 เฟรม (~35–45 วินาทีบน software WebGL) ให้ตั้ง timeout อย่างน้อย `65000–70000 ms` ใน Playwright test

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
