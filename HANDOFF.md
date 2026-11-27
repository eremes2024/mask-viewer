# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step, 100% Procedural Code-only — no external texture/HDRI files)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

อัปเกรดโมเดลตัวละคร 3D ตามภาพอ้างอิง 3D Reference ล่าสุดครบทุกรายการ โดยคงสีผมเดิม ระบบแสง/Shader (PBR + Studio Env + Fake SSS), UI, ระบบอารมณ์ `1–100`, บทสนทนา และแอนิเมชันสวม/ถอดหน้ากาก 3 จังหวะแบบ Jim Carrey ไว้ครบถ้วนทั้งหมด

### งานที่อัปเดตล่าสุด
1. **เปลี่ยนรองเท้าร่างหน้ากากเป็นรองเท้าส้นสูงสีทองแบบเรียบ (`Sleek Gold High-Heel Pumps`)**
   - คงรองเท้าผ้าใบลำลอง (`buildCasualSneaker`, `leftSneakerGroup` / `rightSneakerGroup`) สำหรับร่างปกติ (`155 ซม.`)
   - สร้างรองเท้าส้นสูงคัทชูสีทองแบบเรียบหรู (`buildGoldHighHeelPump`, `leftPumpGroup` / `rightPumpGroup`) สำหรับร่างหน้ากาก (`165 ซม.`): หัวรองเท้าทรงอัลมอนด์ปิดนิ้วเท้ามิดชิด 100%, ส้นสูงเพรียวแตะระนาบพื้นเวที `y = 0` เป๊ะ, ขอบปากรองเท้าพร้อมซับในงุ้มเข้าและกุ๊นขอบสีทองโอบรับข้อเท้าเนียนกริบ ไม่จมและไม่ทะลุขา (`min clearance +1.81 mm`)
   - เกลี่ยระดับข้อเท้าและพื้นรองเท้าระหว่างแปลงร่างใน `applyBodyAndAppearance` และ `applySkeletonPoseAndMaskProp` ให้แนบสนิท `y = 0` ทุกเฟรม
2. **แก้ไขรูปร่างและขาของร่างปกติ (`Normal Form — 155 cm Smooth Natural Human Legs & Body`)**
   - ปรับเทียบโครงกระดูกใน `createBodyRigHierarchy(0)` ให้มีความสูงรวม `155.0 ซม.` พอดีตามสัดส่วนมนุษย์เพศหญิงธรรมชาติ
   - อัปเกรด `createMonotoneSpline` (Weighted-Harmonic Tangent) ร่วมกับ `smoothProfileTable1D` (`TAB_N = 900`, `LEG_TAB_N = 800`), เพิ่มความละเอียดกริด Surface Nets (`h = 0.0092`) และทำ Taubin Smoothing 12 รอบ + Tangential Iso-surface Relaxation เพื่อให้ขาและลำตัวร่างปกติเรียบเนียนไร้คลื่น
3. **ปรับรูปร่างร่างหน้ากากเป็นทรง `Pear-Hourglass` (`Mask Form — 165 cm, 60E Bust, 66 cm Waist, 112 cm Hips, 62 cm Thigh`)**
   - ปรับเทียบโครงกระดูกและ `MORPH_GROWTH` (`thighExtend: 0.024, calfExtend: 0.024, heelLift: 0.052`) ให้ความสูงร่างหน้ากากอยู่ที่ `165.0 ซม.` พอดี
   - ปั้นสรีระ `CHARACTERS.nerd.maskBody` และ `makeBodySDFEvaluator` ให้ตรงตามขนาดจริง: ช่วงไหล่และลำตัวบนเพรียวรับกับหน้าอกเต็มทรงขนาดใหญ่ `EU 60E`, เส้นโค้งตัว S เว้าลงสู่เอวคอด `66 ซม.`, ผายออกอย่างนุ่มนวลสู่สะโพกและบั้นท้ายกลมมน `112 ซม.` เชื่อมเป็นเนื้อเดียวไร้รอยต่อลงสู่ต้นขาอวบแน่น `62 ซม.` แล้วเรียวลงผ่านเข่า น่อง จนถึงข้อเท้า
   - ปรับพิกัดชุดบอดี้สูทลายเสือใน `createSeamlessBodyMaterial` (`seamless-bodysuit-sss-v10`) ให้แนบไปกับสัดส่วน `155 ซม. / 165 ซม.` อย่างเรียบเนียน ไม่ทะลุผิว (Zero Z-fighting) และเปลี่ยนผ่านระหว่างสองร่างอย่างลื่นไหล

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | อัปเดตสมบูรณ์ (~5,795 บรรทัด) | `CHARACTERS` (~7), `setInitialCameraFraming` (~167), `createMonotoneSpline` & `smoothProfileTable1D` (~1026), `MORPH_GROWTH` & `createBodyRigHierarchy` (~1074), `makeBodySDFEvaluator` (~1188), `getOrBuildSeamlessBodyData` (~1534), `createSeamlessBodyMaterial` (~2063), `weldPeriodicGridNormals` & `buildCasualSneaker` (~2640), `buildGoldHighHeelPump` (~2869), `buildCharacter` (~3856), `applyBodyAndAppearance` (~4710), `solveTwoBoneArmGrabIK` (~5234), `applySkeletonPoseAndMaskProp` (~5326) |
| `index.html` | คงเดิม | โครงสร้าง HUD, ปุ่มควบคุม, แถบอารมณ์ และ `#char-switcher` |
| `responses.json` | คงเดิม | บทพูดตัวละคร `"nerd"` ครบทุก action และช่วงอารมณ์ |
| `style.css` | คงเดิม | สไตล์ UI ทั้งหมด |
| `HANDOFF.md` | อัปเดตในรอบนี้ | เอกสารส่งต่อสถานะโปรเจกต์ฉบับปัจจุบัน |

---

## 3. กฎสำคัญของโปรเจกต์ (Project Rules & Constraints)

1. **คงฟีเจอร์ สีผม แสง PBR+SSS และระบบ UI เดิมทั้งหมด:** ปุ่มกดสวม/ถอดหน้ากาก, ทักทาย/ชม/หยอกล้อ, แถบอารมณ์ `1–100`, การสุ่มคำพูดจาก `responses.json`, การแตะหัว/ลำตัว, แอนิเมชันสวมหน้ากากและถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะ และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)
2. **พื้นรองเท้าต้องแตะระนาบ `y = 0` เสมอ:** คงการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` ทุกเฟรมทั้งรองเท้าผ้าใบร่างปกติและรองเท้าส้นสูงสีทองร่างหน้ากาก
3. **100% Procedural Zero-Build:** ไม่พึ่งไฟล์ texture/HDRI ภายนอก และไม่มีขั้นตอน build สามารถ deploy ตรงขึ้น Cloudflare Pages (`https://mask-viewer.pages.dev`) ทันทีเมื่อ push เข้า `main`
