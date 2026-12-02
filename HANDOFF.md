# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - ปรับขีดจำกัดกล้องสำหรับ Close-up และมุมเสยล่าง: `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04` ป้องกันจมพื้นเวที, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกทันทีเมื่อผู้ใช้ลากหมุนเอง (`OrbitControls` `'start'`).
  - ระบบ 2 แกน (**7 องศา**: `front`, `angle`, `side`, `backAngle`, `back`, `top`, `low` × **12 จุดซูม**: `full`, `face`, `neck`, `head`, `upper`, `wrist`, `lower`, `intimate`, `glutes`, `thigh`, `legs`, `feet`) คำนวณพิกัด target จาก World Position จริงของกระดูก Skeleton (รองรับทั้ง 2 ร่างและทุกท่าโพส, ชดเชยระยะ `1.12x` บนจอแนวตั้งแคบ `aspect < 0.75`, และสลับมุมเป็น `backAngle` อัตโนมัติเมื่อกด `ตูด` จากด้านหน้า).
  - แถบเครื่องมือมุมบนขวา `.top-right-tools` รวมปุ่ม `✨ Ultra`, `📷 มุม` (`#btn-camera-drawer` เปิดลิ้นชัก `#camera-drawer` กว้าง `<= 230px` ไม่บังตัวละคร), และ `👁️` (`#btn-hide-ui` สลับ `body.ui-clean-mode` ซ่อน HUD ทั้งหมดเหลือเฉพาะปุ่มตาโปร่งแสง `opacity: 0.35`).
- **Batch 1/2 — Unified Skinned Head-Neck Seam & Anatomical Sloping Female Jawline**:
  - ตัดท่อคอส่วนบนของ `bodySkinnedMesh` เหนือเส้นรอยต่อคอ (`vNormPos.y > 1.335`) ด้วย `discard`, บังคับน้ำหนักเฉพาะ `chest (2)/neck (3)/head (4)` (`yNorm >= 1.314`) และลด `aDqsWeight` เป็น `0.0` (Standard LBS) ณ เส้นรอยต่อคอ (`maxDqsAtSeam = 0`, `maxStrayBoneAtSeam = 0`).
  - แปลง `headMesh` เป็น `THREE.SkinnedMesh` ผูก `skeleton` บน `root` พร้อม `aHeadLocalPos` (รองรับทั้ง `headMesh` และ `earL`/`earR`), ล็อกใบหน้า/กะโหลก/คางด้วย `head = 1.0` (`errMax = 0.00006 มม.`), และแมปรอยต่อคอ `iv = NV` 360° (`sampleSeamAtAngle`) ให้คลาดเคลื่อน `<= 0.009 มม.` ทุกท่าโพส; แนวกรามลาด `24.35°`, `evalNeckFoldSpan` `22.5–31.0 มม.`, `shellSpillCount = 0`.
- **Batch 2/2 — A-Pose Leg Bind Architecture, Watertight Zero-Hole Vulva & Gluteal Cleft, Natural Untrimmed Pubic Hair**:
  - `BIND_LEG_Z = 0.125` (~7.16°) ใน `createBodyRigHierarchy` (`foot.rotation.z = -side * BIND_LEG_Z`), ลบ `smax` ตัดกำแพงแนวตั้งระหว่างขา, หุบขาสู่ `idleLegZ = lerp(-0.048, -0.004, m)` พร้อมชดเชย `foot.rotation.z = -thigh.rotation.z` -> ร่างปกติผอมมีช่องว่างขาธรรมชาติ (`~8.5 มม.`), ร่างหน้ากากอวบต้นขาเบียดชิดกันพอดี (`overlap = 0.46 มม.`), `pose_sit` แยกขาดอิสระ (`bridgedTris = 0`), `footWorldRollDeg = 0°`.
  - แกนเชิงกรานทึบ `dSolidCore` (`d = smin(d, dSolidCore, 0.006)`) หลังขุดร่องก้น/ร่องรักปิดสนิท (`holes = 0`, `pelvicBoundaryEdges = 0`), และขนลับทรงสามเหลี่ยมคว่ำโค้งออร์แกนิกสีน้ำตาลดำธรรมชาติ (`createPubicHairTextures`, `pubUV 0.168 x 0.164`).
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ริมฝีปาก C2 Pillow Lips + Perioral Muzzle Slope, คิ้วธรรมชาติร่างปกติ (ซ่อนคิ้ว 100% ร่างหน้ากาก), ดวงตาอัลมอนด์และอายไลเนอร์, Back-to-Front Magical Hair Dissolve (`uMaxPhi`), รอยต่อข้อมือ Local Space 0.00 มม., เท้าเปล่าไร้รอยแยกข้อเท้า.
  - สัดส่วน 2 ร่าง (ปกติ 155.0 ซม. / หน้ากาก ~173.6 ซม.), เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด (รวม Full Catsuit), ฉากละคร และ Multi-Character Switcher.

## Active Files
- `index.html`, `style.css`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เพิ่ม Camera Inspection Presets 7×12 และ Clean Capture Mode พร้อมตรวจ syntax + DOM IDs และ push ขึ้น `main` แล้ว)
