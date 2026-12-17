# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check` + JSON) แล้ว commit + `git push origin main`.
- คงระบบเดิม: PBR/SSS, แสง Three-Point Studio + PMREM + เวทีทรงกลม, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, แปลงร่าง 4 จังหวะ + ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Isolated Safe Rig Adapter & True-Shoulder Pivot Compensation (`src/rig-adapter.js`)**:
  - แยก `boneMap`, `restQuaternions`, `restPositions`, `restScales` เป็นอิสระต่อแต่ละไฟล์ `.glb`.
  - ล็อกกระดูกนิ้วมือทั้งหมด + กระดูกไหล่/กระดูกเสริมหัวไหล่ (`cf_J_Shoulder_L/R`, `cf_J_Shoulder02*`, `cf_J_ShoulderIK*`, `cf_s_Shoulder*`, `cf_d_Shoulder*`, `cf_J_ArmUp01_dam_*`, `cf_J_ArmUp01_s_*`) ไว้ที่ Rest Pose 100%.
  - **แก้กระดูกไหล่พุ่งเป็นแหลมใน `student_01_mask.glb`**: ตรวจพบว่าในไฟล์ `.glb` ต้นฉบับ `cf_J_ArmUp00_L/R` อยู่สูงกว่าตำแหน่งไหล่จริง (`f_t_shoulder_L/R(work)`) ถึง `+14.8 ซม.` — เพิ่มการชดเชย Pivot (`pos = restPos + delta - R * delta`) ร่วมกับการคำนวณแกนหมุนลดแขนจากเวกเตอร์ทิศแขนจริงใน local space ของ `cf_J_ArmUp00_L/R` ให้แขนหมุนลงมาแนบข้างลำตัว (~20° ห่างสะโพก, ไร้ A-Pose, ไร้ยอดไหล่พุ่ง).
  - **ร่างปกติ (`student_01.glb` Static Mesh)**: ผ่อนคลายแขนลง `70°` (+ งอศอก `8°`) ให้ยืนท่า Idle แนบข้างลำตัวธรรมชาติเท่าเทียมกับร่างหน้ากาก และกดสลับ **Rest Pose (T-Pose)** ได้ทั้ง 2 ร่าง.
- **360° Auto Video Recording & Screen Wake Lock (`src/video-recorder.js`, `index.html`, `style.css`, `app.js`)**:
  - ปุ่ม `🎥 360°` และ `☀️/🌙` (กันพักจอ) วางมุมบนขวาชัดเจนทั้ง PC และมือถือ ไม่บังตัวละคร ใช้ `MediaRecorder` + `canvas.captureStream(30)` หมุนกล้อง 360° 1 รอบแล้วดาวน์โหลด `.mp4`/`.webm` อัตโนมัติ พร้อมแสดงเปอร์เซ็นต์และสถานะบน HUD.
  - รองรับ Screen Wake Lock API (`navigator.wakeLock.request('screen')`) อัตโนมัติตอนอัดวิดีโอและสลับเปิด-ปิดเองได้, ดัก `visibilitychange` เพื่อขอ Wake Lock ใหม่, รีเซ็ต/จำกัด `dt <= 0.05s`, และเรียก `mediaRecorder.pause()` / `resume()` เมื่อพักจอ/สลับแท็บ.
- **GLB Loader, Grounding, Material Shader, Clothing & Transform**: ครบและผ่านการตรวจสอบ syntax แล้ว.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: ทรงหัวไหล่ร่างหน้ากากหลังชดเชย Pivot (`f_t_shoulder_*(work)`), ท่าแขนลงธรรมชาติของทั้ง 2 ร่าง, ปุ่มอัดวิดีโอ `🎥 360°`, และระบบกันพักจอ `☀️` / พัก-อัดต่อเมื่อสลับแท็บ.
