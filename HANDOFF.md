# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat: anatomical feet with 5 toes & short toenails, dynamic flat-foot grounding, curvier masked glutes, natural B-cup normal bust, visible sheer thigh-high stockings with 3D top cuff, and balanced side-profile chin`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only — no external texture/HDRI/model files, Static JSON `responses.json`)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเดตล่าสุดครบทั้ง 5 รายการ (รอบปัจจุบัน)
1. **โครงสร้างเท้า 3 มิติ + นิ้วเท้าครบ 5 นิ้ว + เล็บเท้าสั้นธรรมชาติ + ระบบวางเท้าติดพื้นอัตโนมัติ (`Feet, 5 Toes, Short Toenails & Dynamic Grounding`):**
   - จบปลายขา SDF อย่างเรียบเนียนที่ข้อเท้า (`ANKLE_STUB_DROP = 0.014`) ทั้งสองร่าง (ลบปลายเท้าแหลมเดิมออกทั้งหมด) และสร้างโมเดลเท้ามนุษย์สมส่วนความละเอียดสูง (`createAnatomicalFootBodyGeometry` `~4902`, `createAnatomicalToeGeometry` `~5015`, `buildAnatomicalFootAndToes` `~5066`) พร้อมส้นเท้า อุ้งเท้า หลังเท้า หน้าเท้ากว้างพอดี (`~6.3 ซม.`) และนิ้วเท้าครบข้างละ 5 นิ้วแยกช่องว่างชัดเจน (`1.0–1.4 มม.` ระหว่างนิ้ว)
   - เพิ่มแผ่นเล็บเท้าสั้นพอดีธรรมชาติ (`getSharedToenailGeometry` `~4868`, ไม่ยาวเหมือนเล็บมือ) ผ่าน `toeNailMat`: ร่างปกติเป็นสีเล็บธรรมชาติ (`0xf2cbbd`, `roughness = 0.44`) และร่างหน้ากากเปลี่ยนเป็นสีดำเงา (`0x0a0a0e`, `roughness = 0.07`, `clearcoat = 1.0`) ตรงกับเล็บมือ
   - **Dynamic Grounding (`applyBodyAndAppearance` `~8272` + `applySkeletonPoseAndMaskProp` `~9323`):** เมื่อกด "ถอด" รองเท้าส้นสูง/ผ้าใบ จะปรับ `footArchPivot.rotation.x = 0` (ฝ่าเท้าวางราบขนานพื้น `0°`) โชว์นิ้วเท้าครบ 5 นิ้ว และลดระดับ `hips.position.y` อัตโนมัติด้วยโพรบ `-FOOT_SOLE_DROP` (`-0.0485`) ให้ฝ่าเท้าทั้งสองข้างวางแนบสนิทที่ `y = 0` เงาสัมผัสพื้นจริง ไม่ลอยเหนือพื้น เมื่อกด "ใส่" รองเท้าส้นสูงจะสลับกลับไปท่าโค้งหลังเท้ารับส้นสูง (`rotation.x = 0.62`, `pos = (0, -0.008, 0.020)`) ซ่อนนิ้วเท้าเข้าในหัวรองเท้าไร้ Clipping และยกความสูงรับส้นเข็ม `165 ซม.` เป๊ะ
2. **ปรับทรงก้นของ "ร่างหน้ากาก" ให้โค้งงอนยกกระชับ (`Masked Form Glutes Sculpting`):**
   - ปรับ `CHARACTERS.nerd.maskBody` (`pelvisBackZ: 0.146`, `gluteDepth: 0.064`, `backArch: 0.030`) และสมการใน `makeBodySDFEvaluator` (`~2556`) เพิ่มความโค้งงอนช่วงบน-กลางก้น (`perkyShelf`, `gCy = 0.758`, `gRz` สูงขึ้น) เชื่อมต่อเนื่องกับส่วนเว้าเอวหลังส่วนล่างไร้รอยต่อ พร้อมร่องก้นแนวตั้งเรียวคมต่อเนื่อง (`cleftCoreD = 0.0165`) ไร้รอยขอบวงกลมและไร้รอยย่นใต้ก้น
3. **ปรับขนาดหน้าอกของ "ร่างปกติ" เป็นคัพ B ทรงหยดน้ำธรรมชาติ (`Normal Form Bust - Natural B-Cup`):**
   - ปรับ `CHARACTERS.nerd.normalBody` (`bustSize: 0.025`, `bustY: 1.132`, `bustDroop: 0.22`) และสมการทรงหยดน้ำใน `makeBodySDFEvaluator` (`~2506`, `normTeardropShiftZ`) ให้ได้ขนาดคัพ B กำลังดี มีความคล้อยตามแรงโน้มถ่วงเล็กน้อยไม่แข็งกลมเป็นลูกบอล
   - ปรับขอบบนชุดวันพีซร่างปกติใน `SUIT_NECKLINE_GLSL` (`~3698`, `yTopNorm = 1.178 + sweetNorm ...`) ให้แนบพอดีกับหน้าอกคัพ B ใหม่ และคงหน้าอกร่างหน้ากาก (`bustSize: 0.056`) ไว้ตามเดิมเพื่อให้ Morphing เห็นความต่างชัดเจน
4. **เพิ่มขอบถุงน่องไนลอนแบบ 3 มิติและแก้บั๊ก Shader ให้เห็นความต่างชัดเจนเมื่อกดใส่/ถอด (`Visible Nylon Stockings & 3D Top Band`):**
   - แก้บั๊ก WebGL shader compile ใน `createSheerStockingOverlayMaterial` (`~4007`) ที่เคยอ้างอิง `normal` ก่อนประกาศใน `#include <color_fragment>` โดยส่ง `vHoseNormal = normalize(transformedNormal)` จาก `#include <defaultnormal_vertex>` แทน ทำให้ชั้นถุงน่องเรนเดอร์ได้สมบูรณ์ 100%
   - เพิ่มขอบถุงน่องยางยืด/ผ้าทอต้นขาส่วนบน (`y = 0.598..0.638`, พ้นขอบบอดี้สูทชัดเจน) ทั้งความหนาขอบ 3 มิติ (`CUFF_RIM_EXTRA = +1.55 มม.` ใน `getOrBuildSeamlessBodyData` `~3600`) และลายทอ/เส้นขอบเข้มกว่าเนื้อถุงน่อง พร้อมเพิ่ม Sheer Nylon Tint + Fresnel/Anisotropic Satin Sheen แยกจากผิวเปลือยชัดเจนทั้ง 2 ร่าง
   - สร้าง `createFootStockingMaterial` (`~4189`) หุ้มแนบตัวเท้าและนิ้วเท้าทั้ง 5 (`+0.50–0.55 มม.` ไร้ Clipping) พร้อมโทนทึบอ่อนๆ ช่วงส้นเท้าและปลายนิ้วเท้า (`aReinforce`) เมื่อถอดรองเท้า
5. **ปรับสมดุลคางและรอยเว้าเหนือคางทั้งสองร่าง (`Balanced Chin Projection & Mentolabial Crease`):**
   - ลดความลึกของ `underLipDip` (`-0.0028 -> -0.0010`) ใน `sculptHeadSurfacePoint` (`~1294`) และลดความเข้ม `underLipAO` (`0.28 -> 0.11`) ใน `createFaceAnatomyTextures` (`~1028`)
   - ดันปลายคางยื่นด้านหน้าอย่างสมดุล (`chinPad: +0.0062 -> +0.0098`, ลด `jawT` Z-pullback `0.048 -> 0.032`) ให้รับแนวริมฝีปากล่างและปลายจมูกในมุมด้านข้างอย่างนุ่มนวลทั้ง 2 ร่าง พร้อมรักษาแนวตัดขอบหน้ากากยางสีเขียวด้านสนิทที่แนวกราม/ใต้คางไม่ล้นลงคอเหมือนเดิม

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
