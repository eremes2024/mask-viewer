# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ (ยกเว้นเมื่อผู้ใช้เรียก `/browser` โดยตรง) — ตรวจ Syntax ภายในแล้ว commit + `git push origin main`.
- คงระบบเดิม: `responses.json` (Mood 1–100), แสง Three-Point Studio + PMREM Environment + เวทีทรงกลม, กล้อง 360° ซูมได้, Responsive HUD (PC + มือถือ).

## 2. สเปกที่ผ่านแล้ว
- **ล้างโค้ด Procedural เก่า 100% + Loading Progress Overlay (0–100%)**: ไม่มีหุ่นเก่าโผล่ค้างก่อน `.glb` โหลดเสร็จ.
- **Config-Driven Character Registry**: `characters.json` + `src/characters-config.js` (`student_01` -> `models/student_01.glb` & `models/student_01_mask.glb`).
- **GLB Loader & Exact Grounding (`src/glb-loader.js`)**: Draco decoder CDN ตรงรุ่น Three.js `0.187.0`, ความสูงมาตรฐาน `1.65m` เท่ากันทั้ง 2 ร่าง, คำนวณพื้น `y = 0` จาก Vertex ต่ำสุดจริงของรองเท้า/เท้า (ผ่านการตรวจบนเว็บจริงทั้งรองเท้าผ้าใบและส้นสูง แตะพื้นพอดีไม่จมไม่ลอย).
- **Material & Green Rubber Mask Shader (`src/material-tuner.js`)**:
  - ร่างปกติ: ผมน้ำตาลเข้ม/ดำ, เลนส์แว่นโปร่งใส (`opacity: 0.18`), `alphaTest`/`transparent` ขนตาและถุงน่อง.
  - ร่างหน้ากาก: ผมดำน้ำตาล, ม่านตาแดงสด (`0xe61919`, `roughness: 0.08`), หน้ากากยางเขียวมะนาวเงา (`MeshPhysicalMaterial`, `roughness: 0.18`, `clearcoat: 0.85`, cacheKey `glb-green-rubber-mask-jawcut-v2`) คำนวณ `headBounds` จาก Vertex ของ `SkinnedMesh` จริง (`computeAccurateMeshWorldBox`) พร้อมปรับแนวตัดคาง/ใต้หู/ท้ายทอย (`chinY: 0.03`, `earUnderY: 0.14`, `napeY: 0.22`) ให้คลุมใบหน้า คาง ริมฝีปาก และใบหูเต็มใบโดยไม่ลามลงลำคอ.
- **Isolated Safe Rig Adapter (`src/rig-adapter.js`)**:
  - แยก `boneMap`/`restQuaternion`/`restPosition` ต่อไฟล์ `.glb`, รองรับ `cf_J_*` + Blender/VRM/Mixamo, ล็อกกระดูกนิ้วมือทั้งหมดและกระดูกไหล่ (`cf_J_Shoulder_L/R`) ไว้ที่ `restQuaternion` 100%, ไม่มี `setFromUnitVectors`.
  - **ท่ายืนผ่อนคลาย (Idle)**: ลดต้นแขน (`cf_J_ArmUp00_L/R`) ลงตามแกน Z จริง `±1.16 rad` (~66.5°) เว้นระยะห่างสะโพก/บัสติเยร์ >10 ซม. กันแขนทะลุตัว + งอศอกเล็กน้อย (`±0.18 rad`), หายใจหน้าอก (`cf_J_Spine01/02/03`) และขยับศีรษะ/คอ (`cf_J_Neck/Head`) อย่างเป็นธรรมชาติ เทียบกับ **ท่า Rest Pose (T-Pose)** ได้ทันที.
  - Inspect Camera target ปรับจาก `cf_J_Head` ลงสู่กึ่งกลางใบหน้า (`headBoneToFaceOffsetY`) ให้ช็อต `ใบหน้า` และ `เสยใต้คาง-กราม` เห็นคางและแนวกรามครบไม่ตกขอบล่าง.
- **Clothing Toggle, 4-Stage Transform & Raycaster**: สแกนเสื้อผ้าจริงอัตโนมัติ (`src/clothing-manager.js`), แปลงร่าง 4 จังหวะ (`src/transform-controller.js`), Raycaster ผูกกับ Mesh จริงเชื่อม Mood 1–100.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บหลังอัปเดตท่ายืนผ่อนคลาย (Idle) และแนวตัดหน้ากากสีเขียว `v2`.
- หมายเหตุ: `models/student_01.glb` ปัจจุบันเป็น Static Mesh (ไม่มี Skin/Armature) หากอัปเดตไฟล์ `student_01.glb` ที่มีกระดูก `cf_J_*` เข้ามาแทน ระบบ `src/rig-adapter.js` จะลดแขนและขยับ Idle ให้อัตโนมัติทันที.
