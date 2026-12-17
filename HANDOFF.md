# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ค่าร่างหน้ากาก (`student_01_mask.glb`), อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, แปลงร่าง 4 จังหวะ + ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Isolated Safe Rig Adapter (`src/rig-adapter.js`)**:
  - **ร่างหน้ากาก (`student_01_mask.glb`, 1 Skin / 384 กระดูก `cf_J_*`)**: ล็อกค่าเดิมที่ผ่านสมบูรณ์แล้ว 100% (`shoulderShareDeg: 0°`, `armForwardDeg: 0°`, `targetAngleFromDownDeg: 20°`, True-Shoulder Pivot Compensation, งอศอก `13°`, ล็อกไหล่/`*_s_*`/นิ้วมือ).
  - **ร่างปกติ (`student_01.glb`)**:
    - แบ่งมุมกดไหล่ลาดลงจากฐานคอ **8°** (`shoulderShareDeg` / `staticShoulderSlopeDeg: 0° → 8°`) เพื่อลบเหลี่ยมไม้แขวนเสื้อ โดยยังคงล็อกกระดูก `*_s_*` และนิ้วมือไว้ที่ `restQuaternion` 100%.
    - ลดมุมหักลงที่ต้นแขนลง **8°** (`66° → 58°`) คงมุมรวมห่างกระโปรงเท่าเดิม (66°) และต้นแขนตรงแข็งไม่เป็นตัว S.
    - เพิ่มมุมขยับต้นแขนมาด้านหน้า **+4°** (`armForwardDeg: 0° → 4°`) เพื่อลดรอยเว้ารักแร้ด้านหน้าและแนวหัวไหล่ที่ค่อนไปด้านหลังในมุม 3/4.
- **360° Auto Video Recording, Wake Lock, GLB Loader, Grounding, Material Shader, Clothing & Transform**: ผ่านการตรวจและใช้งานได้ครบ.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันแนวบ่าลาด 8° + ต้นแขน 58° + ดึงแขนมาหน้า 4° ของร่างปกติ (`student_01.glb`) บนหน้าเว็บจริง.
