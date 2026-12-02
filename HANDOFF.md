# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกเมื่อผู้ใช้ลากหมุนเอง.
  - ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) คำนวณ target จาก World Position จริงของ Skeleton พร้อมปุ่มมุมบนขวา `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body Proportions & Deep Charcoal Satin Catsuit (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **บ่า-หัวไหล่ลาดและแขนมีส่วนโค้งกล้ามเนื้อ**: ปรับตำแหน่งกระดูก `shoulder` (`±0.048, 0.148`) / `upperArm` (`±0.077, -0.030`), `dTrap`/`dDeltoid` ลาดเฉียงอ่อนช้อยไร้ทรงไม้แขวนเสื้อ, `spArmRPerp`/`spArmRZ` มีส่วนโค้งต้นแขน-ข้อศอก-ท่อนแขนเรียวสู่ข้อมือ 0.00 มม., และแขนพักร่างหน้ากาก (`lUpZ/rUpZ = ±0.255`, `hipHalfW = 0.204`) พ้นสะโพกชัดเจน (`1.83–2.29 ซม.`).
  - **หน้าอกทรงหยดน้ำ/ลูกแพร์ธรรมชาติทั้ง 2 ร่าง**: ร่างปกติ (`bustSize = 0.023`) เชื่อมซี่โครงกว้างนุ่ม; ร่างหน้ากาก (`bustSize = 0.058`) เต็มอวบอึ๋มขึ้นแต่ครึ่งบนลาดสโลปต่อเนื่องจากไหปลาร้า ถ่ายปริมาตร 60–65% ลงครึ่งล่างพร้อมร่องใต้ราวนม (Inframammary Fold) และร่องอกเชื่อมธรรมชาติ.
  - **สัดส่วนเอว-สะโพก-ก้น-ต้นขา-เข่า-น่องสมส่วน + ร่องใต้ก้น**: คุมสะโพกร่างหน้ากาก (`lowerHipX = 0.182`, `thighOuter = 0.108`, `maxHipX ≈ 204 มม.`) ให้โค้งรับต้นขา-เข่า-น่อง (`legScale = 1.15`, เพิ่มส่วนโค้งน่อง `spRBack` และเข่าสมดุล ไร้สะโพกลูกโป่ง/ขาตะเกียบ), ปั้นแก้มก้นกลมเด้งพร้อม **Subgluteal / Gluteal Fold** ชัดและนุ่ม, คง `BIND_LEG_Z = 0.074` (`bridgedTris = 0`, `pelvicBoundaryEdges = 0`), `idleLegZ = lerp(-0.062, -0.022, m)`, `aDqsWeight ≈ 0.38` ข้างสะโพก, และแกนเชิงกรานทึบ `dSolidCore`.
  - **สัดส่วนศีรษะและรอยต่อคอ**: `HEAD_SCALE_NORM = 0.955` (~1:7.0), `HEAD_SCALE_MASK = 1.02` (~1:7.4) ซิงก์รอยต่อ Skinned Head-Neck (`neckBindSeamY = 1.334`) แนบสนิททุกท่าโพส (`normSeamErr = 0.0076 มม.`).
  - **Full Catsuit สีดำชาร์โคลซาตินหรู**: ปรับสี `vec3(0.024, 0.026, 0.032)`, `roughness = 0.24`, `metalness = 0.06`, `clearcoat = 0.60` (`clearcoatRoughness = 0.22`), แก้ `USE_SHEEN` เป็นโทนสเลตเย็น `vec3(0.26, 0.29, 0.36)` ลบความอมน้ำตาลและเงาพลาสติกแข็ง ครบทั้ง `createSeamlessBodyMaterial`, `createBodyMatchedFootMaterial` และ `createMorphingNippleMaterial`.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - Unified Skinned Head-Neck Seam, แนวกรามล่างลาด ~30.5°, ลายเสือดาวใช้ `vSuitPos` ไร้รอยยืด, ขนลับ/ขนร่างกายร่างปกติ, หน้ากากยางสีเขียวไร้คิ้ว, C2 Pillow Lips, Back-to-Front Hair Dissolve (`uMaxPhi`), เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/animation.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- รอทำ Batch 2/2 (รายละเอียดใบหน้า หน้ากากเคลือบหู และทรงผมตามภาพต้นแบบ)
