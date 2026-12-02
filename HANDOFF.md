# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - ปรับขีดจำกัดกล้องสำหรับ Close-up และมุมเสยล่าง: `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04` ป้องกันจมพื้นเวที, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกทันทีเมื่อผู้ใช้ลากหมุนเอง (`OrbitControls` `'start'`).
  - ระบบ 2 แกน (**7 องศา**: `front`, `angle`, `side`, `backAngle`, `back`, `top`, `low` × **12 จุดซูม**: `full`, `face`, `neck`, `head`, `upper`, `wrist`, `lower`, `intimate`, `glutes`, `thigh`, `legs`, `feet`) คำนวณพิกัด target จาก World Position จริงของกระดูก Skeleton (รองรับทั้ง 2 ร่างและทุกท่าโพส, ชดเชยระยะ `1.12x` บนจอแนวตั้งแคบ `aspect < 0.75`, และสลับมุมเป็น `backAngle` อัตโนมัติเมื่อกด `ตูด` จากด้านหน้า).
  - แถบเครื่องมือมุมบนขวา `.top-right-tools` รวมปุ่ม `✨ Ultra`, `📷 มุม` (`#btn-camera-drawer` เปิดลิ้นชัก `#camera-drawer` กว้าง `<= 230px` ไม่บังตัวละคร), และ `👁️` (`#btn-hide-ui` สลับ `body.ui-clean-mode` ซ่อน HUD ทั้งหมดเหลือเฉพาะปุ่มตาโปร่งแสง `opacity: 0.35`).
- **Turnaround 10-Angle Proportions & Seam Polish (6 Fixes — `src/config.js`, `src/body-sdf.js`, `src/animation.js`, `src/head-sculpt.js`)**:
  1. **ลบติ่งปูดเหลี่ยมข้างสะโพกทั้ง 2 ร่าง**: ลด `BIND_LEG_Z` จาก `0.125` (~7.16°) เหลือ `0.074` (~4.24°) เพื่อลดแรงบีบเนื้อด้านข้างสะโพกเมื่อหุบขามายืนตรงโดยยังแยกต้นขาซ้าย-ขวาใน Bind Pose ขาดจากกัน 100% (`bridgedTris = 0`, `pelvicBoundaryEdges = 0`), ปรับ `rxs` และ `spROut` ช่วงสะโพก-ต้นขาให้โค้ง C2 ต่อเนื่อง (คงสะโพก/ก้นอวบอิ่มร่างหน้ากากและความผอมเพรียวร่างปกติ), ขยายช่วงเกลี่ย Skin Weights (`hips` -> `thigh`) โซนสะโพกด้านนอก (`absX > hpPos.x * 0.65`) พร้อมคุม `aDqsWeight` ~`0.38`.
  2. **สัดส่วนศีรษะและแนวบ่า-หัวไหล่ลาดละมุน**: เพิ่ม `HEAD_SCALE_NORM = 0.935` และ `HEAD_SCALE_MASK = 0.985` ให้สัดส่วนศีรษะต่อความสูงสมจริง (~1:7.2–7.4) โดยรอยต่อ Skinned Head-Neck (`neckBindSeamY = 1.334`) ยังแนบสนิททุกท่าโพส, และปรับ `dTrap`/`dDeltoid` ให้แนวบ่าลาดเฉียงจากโคนคอสู่หัวไหล่มนแบบผู้หญิง ลดความแบนตรงคล้ายไม้แขวนเสื้อ.
  3. **กันมือและเล็บดำร่างหน้ากากไม่ให้จมทะลุสะโพก**: ปรับมุมกางแขนท่าพักร่างหน้ากาก `lUpZ / rUpZ` จาก `±0.185` เป็น `±0.295` (`lHandZ / rHandZ = ±0.06`), อ้างอิง `hipsPosX` ในระบบกันชนผิวหนัง, เพิ่มระยะเผื่อ `surfaceX` เป็น `+0.026` และเพิ่มจุดตรวจปลายเล็บยาว (ระยะห่างจริงจากผิวสะโพก `2.25–2.79 ซม.`, zero clipping).
  4. **หน้าอกร่างหน้ากากมุมด้านข้างทรงลูกแพร์/หยดน้ำแท้**: ปรับ `bCy`, `bRyDown`, `maskTeardropShiftZ` และลดความยื่น/รัศมีของ `dUpperPole` ให้ครึ่งบนลาดสโลปนุ่มจากไหปลาร้าแล้วถ่ายปริมาตร 60–65% ไปอิ่มเต็มโค้งมนที่ครึ่งล่างโดยคงขนาดคัพเดิม.
  5. **ลายเสือดาวบนหน้าอกร่างปกติคมสวยไร้รอยยืด**: เปลี่ยนพิกัด `leoV`, `leoUVFront`, `leoUVBack`, `backProjW` ใน `createSeamlessBodyMaterial` จาก `vRestPos` มาใช้ `vSuitPos` (`mix(position, aRestPos, uSuitMorph)`) เพื่อให้แต่ละร่างแมปลายตามพิกัดจริงของตัวเอง 100%.
  6. **แนวใต้กรามด้านข้างร่างปกติลาดเอียงธรรมชาติ**: ปรับ `jawLineCurveFn` (`uFront = th / 1.42`, ช่วง `curveRamus`) และ `evalNeckFoldSpan` (`24.0–34.5 มม.`) ให้ขอบกรามล่างเฉียงลาดลงจากใต้ใบหูสู่ปลายคางมนอย่างต่อเนื่องในมุมด้านข้าง 90° (`~30.5°`).
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - Unified Skinned Head-Neck Seam (คอไม่หักเวลาเอียงหน้า), แกนเชิงกรานทึบ `dSolidCore` ไร้รูทะลุร่องรัก/ร่องก้น, ขนลับและขนร่างกายร่างปกติ, หน้ากากยางสีเขียวจบคมแนวกรามไร้คิ้ว, ริมฝีปาก C2 Pillow Lips, ดวงตาอัลมอนด์และอายไลเนอร์, Back-to-Front Magical Hair Dissolve (`uMaxPhi`), รอยต่อข้อมือ Local Space 0.00 มม., เท้าเปล่าไร้รอยแยกข้อเท้า.
  - สัดส่วน 2 ร่าง (ปกติ 155.0 ซม. / หน้ากาก ~173.6 ซม.), เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/animation.js`, `src/head-sculpt.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (แก้ปัญหาสัดส่วนและรอยต่อภาพรวม 6 จุดจาก Turnaround 10 มุม ตรวจสอบครบทุกเงื่อนไขใน Node และ push ขึ้น `main` แล้ว)
