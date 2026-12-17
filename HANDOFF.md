# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ตรวจ Syntax ภายในเท่านั้น แล้ว commit + `git push origin main`).
- คงระบบเดิม: `responses.json` (Mood 1–100), แสง Three-Point Studio + PMREM Environment + เวทีทรงกลม, กล้อง 360° ซูมได้, Responsive HUD (PC + มือถือ).

## 2. สเปกที่ผ่านแล้ว
- **ล้างโค้ด Procedural เก่า 100%**: ลบไฟล์ปั้นหุ่นเก่าทั้งหมด (`src/body-sdf.js`, `src/head-geo.js`, `src/head-hair.js`, `src/head-sculpt.js`, `src/limbs-shoes.js`, `src/subdiv.js`, `src/textures.js`, `src/animation.js`, `src/story.js`, `src/config.js`) และใช้หน้าจอ Loading Progress Bar (0–100%) พื้นหลังมืดสะอาด ไม่มีหุ่นเก่าโผล่ค้าง.
- **Config-Driven Character Registry**: `characters.json` + `src/characters-config.js` รองรับการเปลี่ยน/เพิ่มตัวละคร `.glb` โดยไม่ต้องรื้อโค้ดหลัก (ค่าเริ่มต้น `student_01` -> `models/student_01.glb` และ `models/student_01_mask.glb`, เชื่อม `responses.json`).
- **GLB Loader & Exact Grounding (`src/glb-loader.js`)**: โหลด `.glb` บีบอัด Draco (CDN ตรงรุ่น Three.js `0.187.0`), จัดความสูงมาตรฐานเท่ากันทั้ง 2 ร่าง (`1.65m`), และคำนวณระดับพื้น `y = 0` จากจุดต่ำสุดจริงของ Vertex ของ Mesh รองเท้า/เท้าหลังจัดสเกล (ไม่อิงเฉพาะกระดูกข้อเท้า).
- **Material & Green Rubber Mask Shader (`src/material-tuner.js`)**:
  - ร่างปกติ (`student_01.glb`): ย้อมผมน้ำตาลเข้ม/ดำ, ปรับเลนส์แว่นตาโปร่งใส (`opacity: 0.18`, `depthWrite: false`), ตั้งค่า `alphaTest`/`transparent` ขนตาและถุงน่องกันขอบดำ.
  - ร่างหน้ากาก (`student_01_mask.glb`): ย้อมผมดำน้ำตาล, ม่านตาสีแดงสด (`0xe61919`, `roughness: 0.08`), `MeshPhysicalMaterial` + `onBeforeCompile` หน้ากากยางเขียวมะนาวเงา (`roughness: 0.18`, `clearcoat: 0.85`) คลุมใบหน้า+ใบหู พร้อมตัดขอบคมแนวคาง/กรามไม่ให้สีเขียวลามลงลำคอ (ซิงก์การหมุนศีรษะทุกเฟรม).
- **Isolated Safe Rig Adapter (`src/rig-adapter.js`)**: แยก `boneMap`/`restQuaternion`/`restPosition` ต่อไฟล์ `.glb` อย่างสมบูรณ์, รองรับ `cf_J_*` + ตารางจับคู่ Blender/VRM/Mixamo, ล็อกกระดูกนิ้วมือทั้งหมดและไหล่ (`cf_J_Shoulder_L/R`) ไว้ที่ `restQuaternion`, ไม่มี `setFromUnitVectors`, มีปุ่มสลับ **ท่ายืนผ่อนคลาย (Idle)** กับ **ท่า Rest Pose (T-Pose)** ในเมนูท่าทาง.
- **Clothing Toggle, 4-Stage Transform, Inspect Camera & Raycaster**:
  - `src/clothing-manager.js`: สแกน Mesh เสื้อผ้า/เครื่องประดับจริงของร่างปัจจุบัน (ตัดผิว/หัว/ตา/ผมออก) สร้างปุ่มซ่อน-แสดงอัตโนมัติและรีเฟรชทันทีเมื่อสลับร่าง.
  - `src/transform-controller.js`: แปลงร่าง 4 จังหวะ (หน้ากากไม้แนบ `cf_J_Head` -> พายุแสงเขียว -> สลับร่าง `normal` <-> `mask` -> คืนร่าง/ซ่อนหน้ากากไม้ตอน Idle).
  - Inspect Camera ดึงตำแหน่งโลกจริงของ `cf_J_Head` (fallback 88% ความสูง) เป็น `controls.target` และ Raycaster ผูกกับ Mesh จริง (`touch_head`, `touch_body`) เชื่อม Mood 1–100.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผลตรวจสอบหน้างานจริงจากผู้ใช้บนเบราว์เซอร์ (ระดับพื้นรองเท้า, ขอบตัดหน้ากากสีเขียวแนวคาง-กราม-หู, ความใสเลนส์แว่น, ท่า Idle vs Rest Pose) เพื่อปรับจูนค่าคอนฟิกใน `characters.json` หากต้องการ.
- หมายเหตุไฟล์โมเดลปัจจุบัน: `models/student_01.glb` เป็น Static Mesh (ไม่มี Skin/Armature) ส่วน `models/student_01_mask.glb` มี Skin 384 กระดูก (`cf_J_*`) — ระบบรองรับทั้งสองแบบแล้ว และหากอัปเดต `student_01.glb` แบบมีกระดูกในอนาคตจะทำงานร่วมกับ `src/rig-adapter.js` ได้ทันที.
