# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: UI/UX Glassmorphism ใหม่ (แคปภาพ/6 มุม/360°, เสื้อผ้าแบบหมุดชี้จุด, ท่าทางแบบลากจุดข้อต่อ, ตรวจ/มุม, สไลเดอร์อารมณ์ด้านบน, กล่องข้อความด้านล่าง), อัดวิดีโอ 360° (`src/video-recorder.js`), PBR/SSS, แสง Three-Point Studio, กล้อง 360°, Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Mood 1–100 (`responses.json`) และ Multi-Character Switcher.

## 2. สเปกปัจจุบัน
- **โมเดลหลักใหม่ (`characters.json`, `src/characters-config.js`)**:
  - ร่างปกติ (`normal`): `models/kead_before.glb` (393 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex).
  - ร่างหน้ากาก (`mask`): `models/kead_after.glb` (404 กระดูกจริง, Apply Scale = 1.0, 4 weights/vertex, มี Shape Key `"Barefoot_Flat"` บน `o_body_cf.001` และ `o_panst_a`).
- **ระบบกระดูกจริงแบบรวมศูนย์ + ซิงก์ SkeletonHelper (`src/rig-adapter.js`, `src/material-tuner.js`, `app.js`)**:
  - ทั้ง `kead_before.glb` และ `kead_after.glb` ใช้ไปป์ไลน์กระดูกจริงชุดเดียวกัน (ท่าเอาแขนลงธรรมชาติ, ยืนผ่อนคลาย, ท่าโพส 3 ท่า, แปลงร่าง 4 เฟส, และลากจุดข้อต่อ `✋ ดึงจัดท่า` + `🔄 รีเซ็ตท่า`) พร้อมวัดความสูงไหล่/ศีรษะจากเมชจริงอัตโนมัติ (`measureRestMeshLandmarks`) และชดเชยจุดหมุน (`applyBonePivotCompensation`) สำหรับไหล่ แขน คอ และศีรษะ.
  - แก้ `SkeletonHelper` โหมด `🦴 กระดูก AI` ด้วย `createSyncedSkeletonHelper()` ที่คำนวณ `localAlignedAnchors` ของกระดูกจริงทุกชิ้นเทียบสเกลเมชและอัปเดตสดทุกเฟรมใน `animate()` ทำให้เส้นแขนและศีรษะเกาะตรงกับตัวเมชจริงทั้ง 2 ร่าง (ไม่ลอยกว้างหรือสูงกว่าเมช).
  - ดวงตาธรรมชาติร่างปกติ (`src/material-tuner.js`) ซิงก์ `uHeadDeltaInv` ตามการหมุนกระดูก `cf_J_Head` จริงของ `kead_before.glb`.
- **โหมดถอดส้นสูง/เดินเท้าเปล่าด้วย Morph Target (`src/glb-loader.js`, `src/clothing-manager.js`, `src/expression-controller.js`)**:
  - `normalizeScaleAndGround` วัดระดับพื้นทั้งตอนใส่ส้นสูง (`heeledGroundY`) และตอนเปิด `"Barefoot_Flat" = 1.0` (`barefootGroundY`) จากจุดยอดต่ำสุดจริงของเมชโดยไม่หมุนกระดูกข้อเท้า.
  - เมื่อซ่อน `o_shoes_beasan1` (ทั้งจากการกดหมุด `รองเท้า` หรือปุ่ม `🔓 ถอดหมด`) จะตั้ง `"Barefoot_Flat" = 1.0` บนทั้ง `o_body_cf.001` และ `o_panst_a` พร้อมลด `modelRoot.position.y` ลงสู่ `barefootGroundY`; เมื่อเปิดแสดงรองเท้าหรือกด `✨ ใส่หมด` จะคืน `"Barefoot_Flat" = 0.0` และคืนระดับ `heeledGroundY` ทันที.
  - ป้องกัน `src/expression-controller.js` ไม่ให้จับหรือรีเซ็ตเมชตัว/ถุงน่องและ Shape Key `"Barefoot_Flat"` ทั้งในโหมด Idle และ Rest Pose.
- **หมุดเสื้อผ้า 3D Callout ตรงชื่อเมชจริง (`src/clothing-manager.js`, `app.js`)**:
  - `kead_before.glb` (8 หมุด): แว่นตา (`o_glasses_typeH_00_03`, `o_glasses_typeH_00_03_r`), นาฬิกา/เครื่องประดับ (`tokei2_de_tokei2`, `tokei2_re`), บรา (`o_bra_a`), เสื้อตัวบน (`o_top_yshirt1_a`), กางเกงชั้นใน (`o_shorts_a`), กระโปรง/ท่อนล่าง (`o_bot_skirt01_a_0`), ถุงน่อง (`o_panst_a`), รองเท้า (`o_shoes_cmsneak1`).
  - `kead_after.glb` (5 หมุด): เสื้อตัวบน (เกาะอก) (`o_bustier_a.1`–`o_bustier_a.5`), กระโปรง/ท่อนล่าง (`o_bot_skirt_tsk3_a`), เล็บยาว (`o_gloves_longnails`), ถุงน่อง (`o_panst_a`), รองเท้า (`o_shoes_beasan1`) — ซ่อนหมุดที่ไม่มีเมชในร่างนั้นอัตโนมัติ และใช้ `computeAccurateMeshWorldBox` ให้หมุดชี้ตรงตำแหน่งเมชหลัง Skinned.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/bone-manipulator.js`, `src/expression-controller.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/kead_before.glb`, `models/kead_after.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: โหลด `kead_before.glb` / `kead_after.glb`, ท่าแขนลง + ลากจุดข้อต่อทั้ง 2 ร่าง, `SkeletonHelper` ในโหมด `ตรวจ/มุม` ซิงก์ตรงเมช, และกดใส่/ถอดส้นสูง + ใส่หมด/ถอดหมด ใน `kead_after.glb` ว่าฝ่าเท้าแตะพื้นแท่นพอดี.
