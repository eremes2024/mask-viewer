# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step, 100% Procedural Code-only — no external texture/HDRI files)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

อัปเกรดสรีระและใบหน้าโมเดล 3D ทั้งสองร่าง วัสดุหน้ากากสีเขียวแบบด้าน (Matte) รายละเอียดช่องปาก (ฟันโค้งเรียบเนียน + ลิ้น 3D + ริมฝีปากอวบอิ่มพร้อมระบบเปลี่ยนสีลิปสติกฉ่ำ 3 เฉด) และยกเครื่อง UI HUD ให้โปร่งโล่งพร้อมระบบบทสนทนาล้วนและเสียงประกอบลอยข้างลำตัวครบทั้ง 11 หัวข้อ

### งานที่อัปเดตล่าสุด
1. **ช่วงไหล่และรักแร้ (`Armpit & Shoulder Anatomy`)**
   - ขยับข้อต่อ `shoulder` และ `upperArm` เข้าใกล้ลำตัวตามสัดส่วนมนุษย์จริง (`shPos.x = 0.133 m`, `REST_ARM_Z = 0.62`) พร้อมสร้างรอยเชื่อมกล้ามเนื้ออก-รักแร้-ปีกด้านหลัง (`dAxillaAnt`, `dAxillaPost`) ใน `makeBodySDFEvaluator` ให้เนียนเป็นเนื้อเดียวไร้รอยต่อ
   - ลดมุมกางแขนในท่าพัก (`Idle Pose`) ทั้งร่างปกติและร่างหน้ากากให้ทิ้งตัวแนบลำตัวอย่างเป็นธรรมชาติโดยไม่มีปัญหา Mesh Clipping
2. **สัดส่วนหน้าอก (`Bust Adjustment - 50D`) และขอบชุดบอดี้สูทเกาะอก**
   - ปรับลดปริมาตรและระยะยื่นของหน้าอกร่างหน้ากากเป็นระดับ `50D` (`bustSize = 0.041, bustDroop = 0.16`) ทรงหยดน้ำอิ่มสมดุลกับลำตัว
   - ปรับแนวขอบบน `yTopNorm` / `yTopMask` ของชุดบอดี้สูทลายเสือเกาะอกใน `createSeamlessBodyMaterial` ให้แนบกระชับรับทรงหน้าอก `50D` พอดี โดยคงโครงสร้างชุดช่วงเป้าและสะโพกเว้าสูงครบถ้วน
3. **พื้นผิวหน้ากากสีเขียวแบบไม่สะท้อนแสง (`Matte Green Mask Material`)**
   - ปรับ PBR Material ของหน้ากากสีเขียวทั้งบนใบหน้า (`enhanceFaceMaterialWithPeelAndSSS`) และเปลือกหน้ากาก (`buildCranialMaskShell`) เป็นพื้นผิวด้านเนียน (`roughness = 0.83`, `metalness = 0`, `clearcoat = 0`, `envMapIntensity = 0.20`) กำจัดจุดแสงสะท้อนสีขาวจ้าบนหน้าผาก จมูก และแก้ม พร้อมคงมิติ Diffuse + Soft Wrap Shading
4. **รูปทรงฟันเรียบเนียนตามกายวิภาค (`Natural Smooth Teeth`)**
   - สร้างฟันบนและฟันล่างเป็นแนวโค้งเกือกม้า 3 มิติชิ้นเดียว (`buildSmoothDentalArchGeometry`) สีขาวนวลสมจริง (`0xf6f1e7`) ขอบฟันโค้งมนเรียบเนียน ไร้ฟันแหลมหยักและไร้ช่องดำฟันหลอ จัดวางลึกในโพรงปากไม่ทะลุริมฝีปาก
5. **โมเดลลิ้น 3 มิติในช่องปาก (`3D Organic Tongue`)**
   - เพิ่มโพรงปากลึก 3 มิติ (`cavityMesh` + `uMouthOpenCut`) และสร้างลิ้น 3 มิติทรงออร์แกนิกสีชมพูธรรมชาติ (`buildOrganicTongueGeometry`, PBR + Fake SSS) ขยับสัมพันธ์กับการอ้าปาก พูด และยิ้มผ่าน `updateMouthState` โดยไม่ทะลุริมฝีปากหรือคางเมื่อปิดปาก
6. **ปรับลดรอยย่นและสีหน้าบนหน้ากาก (`Softer Mask Facial Creases`)**
   - ลดความลึกและความเข้มของร่องเงาหัวคิ้ว รอบดวงตา และร่องแก้มใน `sculptMaskLatexHeadPoint` และ Shader พร้อมปรับมุมขอบตา (`playfulTilt`) ให้สีหน้าพื้นฐานของร่างหน้ากากดูสวย มีเสน่ห์ และขี้เล่น ไม่ดูดุหรือเคร่งเครียด
7. **รูปทรงศีรษะและโครงหน้าเรียวสมจริง (`Slimmer Realistic Head`)**
   - ลดความกว้างกะโหลกแกน X และปั้นโหนกแก้ม-กราม-ปลายคางให้เรียวได้รูปใน `sculptHeadSurfacePoint` พร้อมปรับตำแหน่งและขนาดของหน้ากากไม้ เปลือกหน้ากาก แว่นตา ดวงตา คิ้ว จมูก ใบหู และทรงผมบ๊อบ (`maskCapMesh` ปิดคลุมกระหม่อมมิดชิด 100% ไร้ผมลอย) ให้แนบกระชับพอดี
8. **ริมฝีปากอวบอิ่มและระบบเปลี่ยนสีลิปสติกฉ่ำ 3 เฉด (`Plump Lips + Glossy Lipstick Switcher`)**
   - ปั้นริมฝีปากบน-ล่าง 3 มิติมีหยักกระจับ `Cupid's bow` ชัดเจน แยกวัสดุ `maskLipstickMat` แบบเงาฉ่ำ (`roughness = 0.15`, `clearcoat = 0.94`) ออกจากผิวหน้ากากด้าน
   - เพิ่มตัวเลือกเปลี่ยนสีลิปสติก 3 เฉดในร่างหน้ากาก (`แดงฉ่ำ`, `ดำฉ่ำ`, `เขียวเข้มฉ่ำ`) อัปเดตทันทีโดยไม่รีเซ็ตท่าทางหรืออารมณ์ และซ่อน/คืนค่าสีปากธรรมชาติเมื่อถอดหน้ากากกลับร่างปกติ
9. **หลอดอารมณ์แนวตั้งโปร่งแสงด้านซ้าย (`Compact Vertical Translucent Mood Bar`)**
   - ลบแถบหลอดอารมณ์แนวนอนและคำอธิบายยาวด้านบนออก แทนที่ด้วยหลอดอารมณ์แนวตั้งโปร่งแสง (`#left-mood-hud`) ชิดขอบซ้าย เติมระดับ `0–100` จากล่างขึ้นบน ไม่บังตัวละครทั้งบน PC และมือถือ
10. **แผงปุ่มท่าทางและตัวเลือกเสริมแบบซ่อน/แสดงได้ (`Collapsible Action Controls`)**
    - คงปุ่มหลัก `สวมหน้ากาก / ถอดหน้ากาก` (`#btn-mask`) แสดงตลอดเวลา และรวมปุ่มโต้ตอบ (`ทักทาย`, `ชม`, `หยอกล้อ`) กับตัวเลือกสีลิปสติกไว้ใน `#actions-drawer` ที่พับเก็บเป็นค่าเริ่มต้นและกดเปิด-ปิดด้วยปุ่ม `#btn-toggle-actions` อย่างลื่นไหล
11. **ทำความสะอาดบทสนทนาและแยกเสียงประกอบลอยข้างตัวละคร (`Dialogue Cleanup & Floating Side SFX`)**
    - ปรับข้อความใน `responses.json` และ `app.js` ให้แสดงเฉพาะคำพูดธรรมชาติของตัวละครล้วนๆ ไร้คำบรรยายขั้นตอนการแปลงร่างหรือสเปกโมเดล
    - สร้างระบบ `spawnFloatingSFX` แยกเสียงประกอบออกเป็นป๊อปอัปลอยขึ้นและจางหายในโซนว่างด้านซ้าย/ขวาของลำตัว โดยคำนวณขอบเขตไม่ให้ทับตัวละครและไม่ทับหลอดอารมณ์ด้านซ้ายทั้งบน PC และมือถือ

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | อัปเดตสมบูรณ์ (~6,750 บรรทัด) | `LIPSTICK_PRESETS` & `CHARACTERS` (~7), `buildAntiqueWoodenMask` (~428), `enhanceFaceMaterialWithPeelAndSSS` (~623), `sculptHeadSurfacePoint` & `sculptMaskLatexHeadPoint` (~726), `buildCranialMaskShell` (~828), `createBodyRigHierarchy` (~1266), `makeBodySDFEvaluator` (~1377), `createSeamlessBodyMaterial` (~2295), `createThickMyopiaLensGroup` (~3509), `createMaskFullCoverageCapGeometry` & `createMaskCurvedSideLockGeometry` (~3901), `buildExpressiveMaskGrinGroup` (~4138), `buildCharacter` (~4547), `spawnFloatingSFX` & `applyLipstickShade` & `updateHUD` (~5264), `applyBodyAndAppearance` (~5627), `updateTransformation` (~5792), `applyExpression` (~6067), `applySkeletonPoseAndMaskProp` (~6290) |
| `index.html` | อัปเดตสมบูรณ์ | `#sfx-layer`, `#left-mood-hud` แนวตั้งซ้าย, `#actions-drawer` พับเก็บได้, `#lipstick-panel` 3 เฉดสี และแถวปุ่มหลัก `#btn-mask` + `#btn-toggle-actions` |
| `style.css` | อัปเดตสมบูรณ์ | Glassmorphism HUD โปร่งโล่ง, หลอดอารมณ์แนวตั้งซ้าย, แอนิเมชันพับเก็บเมนู, สวอตช์สีลิปสติกฉ่ำ และแอนิเมชัน `.sfx-pop` รองรับ PC และมือถือ |
| `responses.json` | อัปเดตสมบูรณ์ | บทพูดตัวละครธรรมชาติล้วนครบทุกอารมณ์และท่าทาง พร้อมฟิลด์ `sfx` แยกสำหรับระบบเสียงประกอบลอยข้างลำตัว |
| `HANDOFF.md` | อัปเดตในรอบนี้ | เอกสารส่งต่อสถานะโปรเจกต์ฉบับปัจจุบัน |

---

## 3. กฎสำคัญของโปรเจกต์ (Project Rules & Constraints)

1. **คงฟีเจอร์ แสง PBR+SSS และระบบหลักครบถ้วน:** ระบบแสง Three-Point Studio + PMREM Environment, Fake SSS บนผิวหนัง, พื้นเวที, กล้อง Orbit 360°, ดวงตามองตามเมาส์/สัมผัส, ลำดับแอนิเมชันสวมหน้ากาก 4 จังหวะ / ถอดหน้ากาก 3 จังหวะแบบลอกจากหลังศีรษะด้วย 2-Bone IK, ระบบอารมณ์ `1–100` และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)
2. **พื้นรองเท้าแตะระนาบ `y = 0` เสมอ:** คงการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` ทุกเฟรมทั้งรองเท้าผ้าใบร่างปกติและรองเท้าส้นสูงสีทองร่างหน้ากาก
3. **100% Procedural Zero-Build:** ใช้เฉพาะ Static JSON (`responses.json`) ไม่มี Paid API/Backend ไม่พึ่งไฟล์ texture/HDRI ภายนอก และ deploy ตรงขึ้น Cloudflare Pages (`https://mask-viewer.pages.dev`) ทันทีเมื่อ push เข้า `main`
