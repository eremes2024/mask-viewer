# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN importmap, zero build step, 100% Procedural Code-only — no external texture/HDRI files)

---

## 1. สถานะล่าสุด & งานที่เสร็จแล้ว (Completed Work)

ตัวละครหลัก (`nerd` — สาวเนิร์ด) และชุดปรับปรุงโมเดล 3D, วัสดุ/เชดเดอร์ และแอนิเมชันครบทั้ง **13 รายการ** พัฒนาเสร็จสมบูรณ์และผ่านการตรวจ Syntax/AST (`node --check app.js`) โดยยังคงระบบ UI ปุ่มกด แถบอารมณ์ `1–100` และการโต้ตอบเดิมไว้ครบถ้วน

### งานที่อัปเดตล่าสุดครบ 13 รายการ (Body, Sandals, Face, Glasses, Hair & Jim Carrey 3-Beat Unmasking)
1. **มือและนิ้วทั้ง 5 นิ้วเป็นธรรมชาติ (`createSculptedPalmGeometry`, `createArticulatedFingerGeometry`, `createAnatomicalThumbGeometry`, `buildHandFingersAndNails`)**
   - ปรับฝ่ามือสอดรับข้อมือไร้ขอบหัก, นิ้วทั้ง 4 แบ่งข้อต่อ `MCP/PIP/DIP` โค้งพักตามธรรมชาติ และปั้นนิ้วโป้งด้วยเส้นโค้ง 3 มิติจากโคนเนิน `Thenar` โค้งเข้าหาด้านข้างนิ้วชี้ (ร่างปกติเล็บสั้นเรียบร้อย / ร่างหน้ากากเล็บดำทรงแอลมอนด์ยาวเงางาม)
2. **ขยายต้นขาและบั้นท้ายให้อวบใหญ่ชัดเจน (`CHARACTERS.nerd`, `makeBodySDFEvaluator`)**
   - เพิ่มปริมาตรต้นขาทั้งด้านหน้า ด้านข้าง ด้านใน และด้านหลัง (`thighRadius`, `thighInner`) พร้อมกันชนกลางเป้า (`smax`) ไม่ให้ต้นขาด้านในเชื่อมติดกัน และขยายสะโพกล่าง/บั้นท้าย (`lowerHipX: 0.224`, `gluteDepth: 0.114`) เกลี่ยไร้รอยต่อ
3. **แผ่นหลัง S-Curve ในร่างหน้ากาก (`makeBodySDFEvaluator`)**
   - กำหนดเส้นโค้ง `zBacks` แบบ Monotone Spline โดยตรง ให้แผ่นหลังบนลาดเอียงรับเอวคอดแล้วแอ่นโค้งต่อเนื่องเข้าสู่ความกลมมนของบั้นท้ายโดยไม่เกิดมุมหักหรือรอยบุ๋ม
4. **แผ่นหลังและลำตัวร่างปกติสมส่วนธรรมชาติ (`makeBodySDFEvaluator`)**
   - แผ่นหลัง เอว หน้าท้อง และสะโพกเชื่อมต่อกันเรียบเนียนตามสัดส่วนมนุษย์ปกติ ไม่แอ่นเว่อร์และไม่มีรอยบุ๋ม/เหลื่อมศูนย์
5. **รองเท้าแตะแบบสวมพื้นเรียบ + นิ้วเท้าครบ 5 นิ้วในร่างปกติ (`buildNormalSandalAndToes`, `createSeamlessBodyMaterial`)**
   - ร่างปกติสวมรองเท้าแตะพื้นแบน (`NORMAL_SANDAL_SOLE_H = 0.012`) แนบสนิทระนาบพื้นเวที `y = 0` พร้อมสายคาดหน้าเท้าโค้งรับหลังเท้าและนิ้วเท้าทั้ง 5 นิ้ว + เล็บเท้าชัดเจน ส่วนร่างหน้ากากยังคงเป็นรองเท้าส้นสูงสีทอง (`uSuitMorph`)
6. **ซ่อนคิ้วทันทีตั้งแต่หน้ากากไม้ประกบติดหน้า (`updateTransformation`, `applyBodyAndAppearance`)**
   - ตั้ง `state.browsHidden = true` (`browL.visible = false`, `browR.visible = false`) ทันทีที่หน้ากากไม้เข้าประกบใบหน้า ตลอดช่วงเปลี่ยนเป็นสีเขียว ร่างหน้ากาก และช่วงดึงลอกหน้ากาก คิ้วจะกลับมาเฉพาะเมื่อถอดหน้ากากพ้นใบหน้าแล้วเท่านั้น
7. **แว่นสายตาสั้นเลนส์หนาเห็นขอบกระจกและแสงสะท้อนด้านข้าง (`createThickMyopiaLensGroup`)**
   - สร้างเลนส์เว้าสายตาสั้น (`LatheGeometry`) พร้อมสันขอบกระจกหนาฝ้าสะท้อนแสง (`glassEdgeMat`) และวงแหวนหักเหขอบเลนส์ + ขาแว่นโค้งอ้อมใบหูไม่จมขมับ
8. **ดวงตาสวยมีมิติทั้งสองร่าง (`getDetailedIrisTexture`, `makeEye`)**
   - ลูกตาร่วมศูนย์ (`Concentric Eyeball`) พร้อมเส้นใยม่านตา `Radial Iris`, วงขอบตาดำ `Limbal Ring`, รูม่านตา, แสงสะท้อนในตาคู่ (`Dual Catchlights`) และขอบเปลือกตาบน-ล่างโค้งโอบลูกตา
9. **ปลายคางมนเรียวเล็กน้อยเป็นธรรมชาติ (`sculptHeadSurfacePoint`)**
   - ปรับโครงกรามและคางให้เรียวโค้งมนสมดุล ไม่กลมป้านและไม่ตัดเหลี่ยม
10. **อายไลเนอร์ร่างหน้ากากติดขอบเปลือกตาบน 100% (`createWingedEyelinerOnLid`)**
    - ผูกเป็นลูกของ `upperLid` ที่รัศมี `rLid + 0.00075` เหนือแนวขอบขนตาบนเท่านั้น ไม่ทับเนื้อลูกตาขาวและไม่เกิด Z-fighting ทุกมุมมอง
11. **ทรงผมร่างปกติ: เปิดหน้าผากเกล้ารวบมวยบันสูง + เส้นผมขาวเทาแซมธรรมชาติ (`createSlickedDarkGrayStreakHairTexture`, `createOpenForeheadHairCapGeometry`, `highBunGroup`)**
    - เปิดหน้าผากกว้างไร้ผมหน้าม้า เกล้ารวบตึงไปมวยบันสูงด้านบนค่อนหลัง พร้อมเชดเดอร์ `uMinPhi` ค่อยๆ เผยผมและมวยผมจากด้านหลังขณะถอดหน้ากาก
12. **ทรงผมร่างหน้ากาก: สีน้ำตาลเข้ม มวยบันต่ำป่องที่ท้ายทอย + ปอยผมข้างพองหนาตัดตรงไล่ระดับ (`createRichDarkBrownHairTexture`, `lowBunGroup`, `createGraduatedSideHairLayerGeometry`)**
    - ไร้ผมหน้าม้า ด้านหลังเป็น `Voluminous Low Bun` ที่ท้ายทอย ด้านข้างเป็นชั้นผมพองหนาตัดตรงไล่ระดับ 3 ชั้น ปิดบังใบหูและกรอบแก้มมิดชิดโดยไม่บังดวงตาและอายไลเนอร์
13. **แอนิเมชันถอดหน้ากาก 3 จังหวะแบบ Jim Carrey (`enhanceFaceMaterialWithPeelAndSSS`, `buildCranialMaskShell`, `solveTwoBoneArmGrabIK`, `updateTransformation`)**
    - ยกเลิกการดึงฉีกออกซ้าย-ขวาแบบเดิม เปลี่ยนเป็น:
      - **จังหวะที่ 1:** ยกสองมือด้วย `solveTwoBoneArmGrabIK` ขึ้นอ้อมจับขอบหน้ากากยางหลังใบหู/หลังศีรษะ (ศอกยกเฉียงหน้า-ข้าง)
      - **จังหวะที่ 2:** ออกแรงดึงลอกยางสีเขียวจากด้านหลังศีรษะม้วนรั้งมาด้านหน้า (`peelFrontier` ไล่จากท้ายทอยมาขมับหน้า) เผยผมและท้ายทอยเดิมจากด้านหลัง ขณะที่ **ใบหน้าด้านหน้ายังคงเป็นสีเขียวเงาเต็มใบหน้า 100%**
      - **จังหวะที่ 3:** เนื้อยางดีดรวบเข้าหาใบหน้าสีเขียวด้านหน้า หลุดเด้งออกจากหน้าและหดเปลี่ยนสภาพกลับเป็นหน้ากากไม้โบราณในมือขวา พร้อมเผยใบหน้าปกติและคืนคิ้ว/แว่น/รองเท้าแตะกลับมาครบ

---

## 2. ไฟล์ที่แก้ไขและจุดสำคัญในโค้ด (Modified Files)

| ไฟล์ | สถานะล่าสุด | รายละเอียดจุดที่แก้ไข / หน้าที่หลัก |
| :--- | :--- | :--- |
| `app.js` | อัปเดตสมบูรณ์ (~5,076 บรรทัด) | `CHARACTERS` (~7), `enhanceFaceMaterialWithPeelAndSSS` (~556), `sculptHeadSurfacePoint` (~627), `buildCranialMaskShell` (~663), `makeBodySDFEvaluator` (~1182), `getOrBuildSeamlessBodyData` (~1479), `createSeamlessBodyMaterial` (~1916), `createSculptedPalmGeometry` (~2143), `createArticulatedFingerGeometry` (~2211), `createAnatomicalThumbGeometry` (~2319), `buildHandFingersAndNails` (~2415), `buildNormalSandalAndToes` (~2506), `createWingedEyelinerOnLid` (~2676), `getDetailedIrisTexture` (~2730), `createThickMyopiaLensGroup` (~2776), `createSlickedDarkGrayStreakHairTexture` (~2814), `createRichDarkBrownHairTexture` (~2895), `createOpenForeheadHairCapGeometry` (~2958), `createSculptedBunGeometry` (~3028), `createGraduatedSideHairLayerGeometry` (~3046), `buildCharacter` (~3167), `applyBodyAndAppearance` (~4006), `updateTransformation` (~4149), `solveTwoBoneArmGrabIK` (~4526), `applySkeletonPoseAndMaskProp` (~4610) |
| `index.html` | คงเดิม | โครงสร้าง HUD, ปุ่มควบคุม, แถบอารมณ์ และ `#char-switcher` |
| `responses.json` | คงเดิม | บทพูดตัวละคร `"nerd"` ครบทุก action และช่วงอารมณ์ |
| `style.css` | คงเดิม | สไตล์ UI ทั้งหมด |
| `HANDOFF.md` | อัปเดตในรอบนี้ | เอกสารส่งต่อสถานะโปรเจกต์ฉบับปัจจุบัน |

---

## 3. กฎสำคัญของโปรเจกต์ (Project Rules & Constraints)

1. **คงระบบ UI และการโต้ตอบเดิมทั้งหมด:** ปุ่มกดสวม/ถอดหน้ากาก, ทักทาย/ชม/หยอกล้อ, แถบอารมณ์ `1–100`, การสุ่มคำพูดจาก `responses.json`, การแตะหัว/ลำตัว และโครงสร้าง Multi-Character (`CHARACTERS`, `charStates`, `switchCharacter`)
2. **เท้าและพื้นรองเท้าต้องแตะระนาบ `y = 0` เสมอ:** คงการคำนวณ `minSoleY` ใน `applySkeletonPoseAndMaskProp` ทั้งร่างปกติ (รองเท้าแตะพื้นแบน) ระหว่างแปลงร่าง และร่างหน้ากาก (รองเท้าส้นสูงสีทอง)
3. **100% Procedural Zero-Build:** ไม่พึ่งไฟล์ texture/HDRI ภายนอก และไม่มีขั้นตอน build สามารถ deploy ตรงขึ้น Cloudflare Pages (`https://mask-viewer.pages.dev`) ทันทีเมื่อ push เข้า `main`
