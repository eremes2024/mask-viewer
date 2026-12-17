# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นเมื่อผู้ใช้สั่ง) — ตรวจ Syntax ภายในแล้ว commit + `git push origin main`.
- คงระบบเดิม: `responses.json` (Mood 1–100), แสง Three-Point Studio + PMREM Environment + เวทีทรงกลม, กล้อง 360° ซูมได้, Responsive HUD (PC + มือถือ).

## 2. สเปกที่ผ่านแล้ว
- **ล้างโค้ด Procedural เก่า 100% + Loading Progress Overlay (0–100%)**: ไม่มีหุ่นเก่าโผล่ค้างก่อน `.glb` โหลดเสร็จ.
- **Config-Driven Character Registry**: `characters.json` + `src/characters-config.js` (`student_01` -> `models/student_01.glb` & `models/student_01_mask.glb`).
- **GLB Loader & Exact Grounding (`src/glb-loader.js`)**: Draco decoder CDN ตรงรุ่น Three.js `0.187.0`, ความสูงมาตรฐาน `1.65m` เท่ากันทั้ง 2 ร่าง, คำนวณพื้น `y = 0` จาก Vertex ต่ำสุดจริงของรองเท้า/เท้า (รองเท้าผ้าใบและส้นสูงแตะพื้นพอดีไม่จมไม่ลอย).
- **Material & Green Rubber Mask Shader (`src/material-tuner.js`)**:
  - ร่างปกติ: ผมน้ำตาลเข้ม/ดำ, เลนส์แว่นโปร่งใส (`opacity: 0.18`), `alphaTest`/`transparent` ขนตาและถุงน่อง.
  - ร่างหน้ากาก: ผมดำน้ำตาล, ม่านตาแดงสด (`0xe61919`, `roughness: 0.08`), หน้ากากยางเขียวมะนาวเงา (`MeshPhysicalMaterial`, `roughness: 0.18`, `clearcoat: 0.85`, `glb-green-rubber-mask-jawcut-v2`) คลุมใบหน้า คาง ริมฝีปาก และใบหูเต็มใบ ตัดคมใต้แนวคาง/กรามไม่ลามลงลำคอ.
- **Isolated Safe Rig Adapter & Anti-Shoulder-Collapse (`src/rig-adapter.js`)**:
  - **ล็อกไหล่ & นิ้วมือ 100%**: `cf_J_Shoulder_L/R`, `cf_J_ShoulderIK_*`, `cf_J_Shoulder02_s_*`, `cf_s_Shoulder*`, `cf_d_Shoulder*` และกระดูกนิ้วมือทั้งหมดล็อกไว้ที่ `restQuaternion` (0° ในท่า Idle).
  - **แก้หัวไหล่ยุบ/ก้อนนูน (Deltoid Pinch)**: หุบต้นแขน `cf_J_ArmUp00_L/R` ลง **58°** (ช่วงปลอดภัย 55–62°, ไร้ Twist `rx = 0`), ชดเชยกระดูกกระจายน้ำหนักหัวไหล่ `cf_J_ArmUp01_dam_L/R` ย้อนกลับ ~46% ให้หัวไหล่โค้งกลมเรียบไม่เกิดขั้นหรือก้อนนูน, งอข้อศอก `cf_J_ArmLow01_L/R` ไปด้านหน้า 8° (ช่วง 6–10°).
  - **เปิดใช้ Idle หุบแขนผ่อนคลายกับทั้ง 2 ร่างทันทีตั้งแต่โหลด**: ทั้ง `student_01.glb` (Static Mesh ที่มีตัวผ่อนคลายแขน 58° + แขนเสื้อ + นาฬิกาข้อมือแบบ Smooth Deltoid Blend) และ `student_01_mask.glb` (Rig 384 กระดูก) เปิดมาในท่า Idle ทันที และกดสลับเทียบ **"ท่า Rest Pose (T-Pose)"** ได้ทั้ง 2 ร่าง.
- **Clothing Toggle, 4-Stage Transform, Inspect Camera & Raycaster**: สแกนเสื้อผ้าจริงอัตโนมัติ (`src/clothing-manager.js`), แปลงร่าง 4 จังหวะ (`src/transform-controller.js`), Inspect Camera เล็งกลางใบหน้าจาก `cf_J_Head`, Raycaster ผูกกับ Mesh จริงเชื่อม Mood 1–100.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง (ทรงหัวไหล่ร่างหน้ากากหลังชดเชย `cf_J_ArmUp01_dam` + หุบแขน 58° และท่า Idle หุบแขนของร่างปกติ `student_01.glb`).
