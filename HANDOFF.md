# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ค่าร่างหน้ากาก (`student_01_mask.glb`), อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, แปลงร่าง 4 จังหวะ + ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Isolated Safe Rig Adapter (`src/rig-adapter.js`)**:
  - **ร่างหน้ากาก (`student_01_mask.glb`, 1 Skin / 384 กระดูก `cf_J_*`)**: คงค่าเดิมที่ผ่านสมบูรณ์แล้ว 100% (ล็อกไหล่ + `*_s_*` + นิ้วมือ, True-Shoulder Pivot Compensation อ้างอิง `f_t_shoulder_L/R(work)`, แขนลงธรรมชาติ + งอศอก 13°).
  - **ร่างปกติ (`student_01.glb`, Static Mesh — 0 Skins)**:
    - ยกเลิกการหมุนกระดูกไหล่/กระดูกเสริมทั้งหมด (`shoulderShareDeg: 0.0`, ล็อก `cf_J_Shoulder*` และ `cf_J_ArmUp0[1-3]_s_*` ที่ `restQuaternion` 100%).
    - แก้ต้นแขนบิดคอดเว้าเป็นตัว S ใน `buildStaticTPoseRelaxer` โดยยกเลิกการลาดหัวไหล่ 3° และจำกัดโซนเกลี่ยหัวไหล่ให้อยู่เฉพาะข้อไหล่จริงกว้าง 5.6 ซม. (`0.0595..0.0935 * H`, `shoulderPivotX = 0.0765 * H`) เพื่อให้ตลอดช่วงต้นแขน (`x >= 0.0935 * H`) หมุนลงแบบตรงแข็ง (`w = 1.0`, มุม 66° + งอศอก 13° เฉพาะข้อศอก 4 ซม.) ไม่บิดโค้งเป็นตัว S.
- **360° Auto Video Recording, Wake Lock, GLB Loader, Grounding, Material Shader, Clothing & Transform**: ผ่านการตรวจและใช้งานได้ครบ.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันทรงต้นแขนของร่างปกติ (`student_01.glb`) หลังจำกัดโซนเกลี่ยเฉพาะข้อไหล่จริง (แก้ต้นแขนบิดตัว S).
