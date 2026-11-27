# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step, 100% Procedural Code-only — no external texture/HDRI files)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

อัปเกรดโมเดลตัวละคร 3D ทั้งร่างปกติและร่างหน้ากากครบทั้ง **6 รายการล่าสุด** เรียบร้อยแล้ว โดยคงสีผมเดิมทั้งสองร่าง ระบบแสง/Shader (PBR + SSS), UI, ระบบอารมณ์ `1–100`, บทสนทนา และแอนิเมชันการสวม/ถอดหน้ากาก 3 จังหวะแบบ Jim Carrey ไว้ครบถ้วนทั้งหมด

### งานที่อัปเดตล่าสุด 6 รายการ (Hairstyles, Crown Fix, Sneakers, Smooth Normal Legs & Anatomical Pear Shape)
1. **ทรงผมร่างปกติ — หางม้าสูง (`High Ponytail` + หน้าม้าตรงเหนือกรอบแว่น)**
   - ใช้สีผมเดิม (`createSlickedDarkGrayStreakHairTexture`, `normalHairMat`)
   - สร้างโดมผมคลุมรอบศีรษะเต็มทรงไร้ช่องว่าง พร้อมหน้าม้าตรงหนาเรียบร้อยปิดหน้าผากเหนือกรอบแว่นตาพอดี (`createNormalPonytailCapGeometry`)
   - เพิ่มช่อหางม้าสูง 1 ช่อด้านหลังส่วนบนพร้อมยางรัดผม โค้งทิ้งตัวลงด้านหลังและปลายงอนออกเล็กน้อยอย่างเป็นธรรมชาติ (`createHighPonytailGeometry`, `ponytailGroup`)
2. **ทรงผมร่างหน้ากาก — มวยบันต่ำป่องๆ (`Voluminous Low Bun` + หน้าม้าปัดข้าง + ปิดท้ายทอย 360°)**
   - ใช้สีผมสีน้ำตาลเข้มเดิม (`createRichDarkBrownHairTexture`, `maskHairMat`)
   - เพิ่มหน้าม้าปัดข้างโค้งนุ่มนวลเหนือหน้าผาก (`createMaskSideSweptBangsGeometry`) และปอยผมด้านข้างพองนุ่มโอบกรอบหน้าโค้งงุ้มเข้าช่วงปลายกราม (`createMaskCurvedSideLockGeometry`)
   - ขยายโดมผมด้านหลัง (`createMaskFullCoverageCapGeometry`) ลงคลุมเต็มพื้นที่ถึงโคนคอ (`ny = -0.94`) ครบ 360 องศา เชื่อมต่อกับมวยผมต่ำทรงกลมป่อง (`lowBunGroup`) โดยไม่เห็นช่องว่างเนื้อหัวสีเขียวด้านหลัง
3. **แก้จุดสีเขียวกลมกลางศีรษะ (`Closed Crown Pole` + `Safe Radius Clearance`)**
   - ปิดจุดยอดบนสุดของโดมผมด้วยจุดยอดร่วมเดี่ยวที่ `theta = 0` (`nx=0, ny=1, nz=0`, `apexIdx` ใน `createClosedPoleHairCapGeometry`) พร้อมระยะห่างเหนือศีรษะ `+10.1 มม.` (ร่างปกติ) และ `+13.7 มม.` (ร่างหน้ากาก) ไม่เกิดรูเปิดหรือ Z-fighting เมื่อมองมุมกดด้านบน
4. **เปลี่ยนเป็นรองเท้าผ้าใบลำลองทั้งสองร่าง (`Casual Sneakers`)**
   - นำรองเท้าแตะเปิดนิ้วเท้าเดิมออก สร้างรองเท้าผ้าใบลำลอง (`buildCasualSneaker`) สวมใส่ทั้งร่างปกติและร่างหน้ากาก: หัวรองเท้าโค้งมนสีขาวปิดนิ้วเท้ามิดชิด, พื้นยางขอบขาว (`SNEAKER_SOLE_H = 0.021`) แนบพื้นเวที `y = 0`, ตัวรองเท้าหุ้มข้อเท้าพร้อมนวมขอบข้อเท้า ลิ้นรองเท้า และเชือกผูกรองเท้าสีขาว 4 เส้น
5. **แก้ไขรูปร่างและขาร่างปกติให้เรียบเนียนตามสัดส่วนมนุษย์ (`Continuous Leg Spline`)**
   - เปลี่ยนโครงสร้างขาใน `makeBodySDFEvaluator` เป็นเส้นโค้ง `Monotone Cubic Spline` ต่อเนื่องชิ้นเดียวตั้งแต่ข้อเท้า → น่อง → เข่า → ต้นขา → สะโพก (`LEG_TAB_N = 560`) พร้อมหน้าตัดวงรีต่อเนื่อง $C^\infty$ และเพิ่มความละเอียดกริด Surface Nets (`h = 0.0105`) + Taubin Smoothing 10 รอบ ขจัดคลื่นและก้อนนูนบริเวณต้นขาด้านหลังและหัวเข่า
6. **ปรับสัดส่วนร่างหน้ากากเป็นทรงลูกแพร์ (`Smooth Anatomical Pear Shape`) + ชุดลายเสือแนบเนียน**
   - ปรับ `CHARACTERS.nerd.maskBody` และเส้นโค้งลำตัว 13 สถานีใน `makeBodySDFEvaluator` ให้ไหล่และอกเพรียวสมส่วน เอวเว้าโค้งรูปตัว S นุ่มนวลไร้สันคม ผายออกสู่สะโพกและบั้นท้ายกลมมนที่หลอมรวมลงสู่ต้นขาด้านบนเป็นเนื้อเดียวกัน พร้อมชุดลายเสือใน `createSeamlessBodyMaterial` แนบผิวไร้การทะลุซ้อนและเปลี่ยนผ่านระหว่างสองร่างอย่างลื่นไหล

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | อัปเดตสมบูรณ์ (~5,434 บรรทัด) | `CHARACTERS` (~7), `MORPH_GROWTH` (~1064), `SNEAKER_SOLE_H` & `makeBodySDFEvaluator` (~1181), `getOrBuildSeamlessBodyData` (~1525), `createSeamlessBodyMaterial` (~1965), `buildCasualSneaker` (~2546), `createClosedPoleHairCapGeometry` (~3072), `createNormalPonytailCapGeometry` (~3168), `createHighPonytailGeometry` (~3202), `createMaskFullCoverageCapGeometry` (~3280), `createMaskSideSweptBangsGeometry` (~3303), `createSculptedBunGeometry` (~3380), `createMaskCurvedSideLockGeometry` (~3398), `buildCharacter` (~3518), `applyBodyAndAppearance` (~4357), `applySkeletonPoseAndMaskProp` (~4970) |
| `index.html` | คงเดิม | โครงสร้าง HUD, ปุ่มควบคุม, แถบอารมณ์ และ `#char-switcher` |
| `responses.json` | คงเดิม | บทพูดตัวละคร `"nerd"` ครบทุก action และช่วงอารมณ์ |
| `style.css` | คงเดิม | สไตล์ UI ทั้งหมด |
| `HANDOFF.md` | อัปเดตในรอบนี้ | เอกสารส่งต่อสถานะโปรเจกต์ฉบับปัจจุบัน |

---

## 3. กฎสำคัญของโปรเจกต์ (Project Rules & Constraints)

1. **คงฟีเจอร์ สีผม แสง PBR+SSS และระบบ UI เดิมทั้งหมด:** ปุ่มกดสวม/ถอดหน้ากาก, ทักทาย/ชม/หยอกล้อ, แถบอารมณ์ `1–100`, การสุ่มคำพูดจาก `responses.json`, การแตะหัว/ลำตัว, แอนิเมชันสวมหน้ากากและถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะ และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)
2. **พื้นรองเท้าผ้าใบต้องแตะระนาบ `y = 0` เสมอ:** คงการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` ทุกเฟรม
3. **100% Procedural Zero-Build:** ไม่พึ่งไฟล์ texture/HDRI ภายนอก และไม่มีขั้นตอน build สามารถ deploy ตรงขึ้น Cloudflare Pages (`https://mask-viewer.pages.dev`) ทันทีเมื่อ push เข้า `main`
