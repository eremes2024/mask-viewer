# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ท่า Idle ปกติของทั้ง 2 ร่าง, ดวงตาหลังแว่น, อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Anatomical Transform Pose Overlay (`src/rig-adapter.js`, `src/transform-controller.js`, `app.js`)**:
  - สร้างระบบ Pose Overlay แบบ Additive ทับบนท่า Idle เดิม (คืนค่า 100% Idle เมื่อจบหรือยกเลิก) คำนวณแกนหมุนใน local space จริงของแต่ละ `.glb` (`boneBasis` + `armCalib`) สำหรับ `cf_J_ArmUp00_L/R`, `cf_J_ArmLow01_L/R`, `cf_J_Hand_L/R`, `cf_J_Spine01/02/03`, `cf_J_Neck`, `cf_J_Head`.
  - ล็อกกระดูกนิ้วมือและกระดูก `*_s_*` / `*_dam_*` ที่ `restQuaternion` 100%, อนุญาตยกไหล่ `cf_J_Shoulder_L/R` ขึ้นตามธรรมชาติได้ไม่เกิน `3.6°` (`<= 4°`) เฉพาะช่วงยกแขน/ผายแขน, เพิ่ม Abduction กางต้นแขนหลบหน้าอก (`~18–22°`) ร่วมกับ True-Shoulder Pivot Compensation กันแขนทะลุหน้าอกและกันยอดไหล่พุ่ง.
  - **สวมหน้ากาก (Put On) 4 จังหวะ**: เฟส 1 หน้ากากไม้ผูกกับมือขวาจริง (`getRightHandWorldPosition` / `cf_J_Hand_R`) ยกเข้าหาหน้า + ก้มหัวรับ → เฟส 2 แนบ `cf_J_Head` + แอ่นกระดูกสันหลัง + เงยหัว `12°` + ผายแขนรับพายุแสงเขียว → เฟส 3 สลับเป็น `student_01_mask.glb` ต่อเนื่องกลางท่าแอ่นอก-ผายแขนโดยไม่ตัดฉับกลับ Idle → เฟส 4 คลายกลับ Idle 100%.
  - **ถอดหน้ากาก (Take Off) 4 จังหวะ**: เฟส 1 ยกมือขวา (กางหลบหน้าอก) แตะขอบหน้ากาก → เฟส 2 หน้ากากไม้ผูกมือขวา + เหยียดแขนดึงออกหน้า-ข้าง + หัวสะบัดรับแรง + พายุแสงเขียวหมุนย้อน → เฟส 3 สลับกลับ `student_01.glb` ขณะมือยื่นถือหน้ากากแล้วจางหน้ากากออก → เฟส 4 คลายกลับ Idle 100%.
  - ทำงานร่วมกับ `visibilitychange` + `dt` clamp (`<= 0.05s`) และอัดวิดีโอ 360° ได้ต่อเนื่องไม่ค้างท่ากลางคัน.
- **Idle Base, Normal Eyes, 360° Recorder, Wake Lock, Grounding, Clothing & HUD**: คงค่าที่ผ่านแล้วทั้งหมด 100%.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันแอนิเมชันสวม/ถอดหน้ากาก 4 จังหวะบนหน้าเว็บจริง (จังหวะยกมือหลบหน้าอก, การแนบหน้ากากไม้กับมือขวา/ศีรษะ, การส่งต่อท่าข้ามร่าง, และการคืนสู่ Idle 100%).
