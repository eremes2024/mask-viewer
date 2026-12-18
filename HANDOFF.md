# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ท่า Idle ปกติของทั้ง 2 ร่าง, เสื้อเชิ้ตขาว `student_01.glb`, ดวงตาหลังแว่น, อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Real 3D Right-Arm Lift & Mask-to-Hand Lock (`src/rig-adapter.js`, `src/transform-controller.js`, `app.js`)**:
  - **แก้บั๊กแขนขวาไม่ยกใน Put On เฟส 1 (`student_01.glb` Static Mesh)**: อัปเกรด `buildStaticTPoseRelaxer` ให้รองรับ Dynamic 3D FK (`applyTransform` + `getRightHandWorldPos`) ยกแขนขวาจริงพร้อมงอศอกและผายแขนสองข้างบน Mesh ของ `student_01.glb` (คืน `idleArray` เดิม 100% เมื่อ `weight = 0`) โดยหน้ากากไม้ล็อกติดตำแหน่งมือขวาจริงตลอดเฟส 1 และเฟส 3–4 ตอนถอด.
  - **แก้สูตร 3D FK สำหรับ Rig (`student_01_mask.glb`)**: เพิ่มแกนหมุนบิดหงายต้นแขน (`localArmAxis` จากเวกเตอร์ไหล่→ศอกจริง) ใน `qUp = R_fwd * R_drop * R_supin` ให้ตอนงอศอกปลายแขนพับ **ขึ้นสู่หน้าใบหน้า** (`Put On`: Flexion `74°`, Drop `22°`, Supination `+54°`, Elbow `108°`; `Take Off`: Flexion `68°`, Drop `20°` กางหลบหน้าอก, Supination `+52°`, Elbow `106°`; `Pull`: Flexion `46°`, Drop `32°`, Supination `+32°`, Elbow `32°`) พร้อมก้มศีรษะรับ `+7°` และถ่ายโอนหน้ากากไม้สู่ `cf_J_Head` เมื่อมือถึงใบหน้าจริง.
  - **กฎเหล็กกระดูก**: ล็อกนิ้วมือทั้งหมดและ `*_s_*`/`*_dam_*` ที่ `restQuaternion` 100%, `cf_J_Shoulder_R` ยกขึ้นได้ไม่เกิน `3.6°` (`<= 4°`) เฉพาะช่วงยกแขนสูง.
- **Idle Base, Normal Eyes, 360° Recorder, Wake Lock, Grounding, Clothing & HUD**: คงค่าที่ผ่านแล้วทั้งหมด 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: จังหวะยกแขนขวาถือหน้ากากไม้ขึ้นแนบหน้า (Put On เฟส 1) และจังหวะยกมือขวาหลบหน้าอกแล้วดึงหน้ากากออกตามมือจริง (Take Off เฟส 1–3) บนทั้ง 2 ร่าง.
