# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: อัดวิดีโอ 360° อัตโนมัติ, Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, แปลงร่าง 4 จังหวะ + ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Isolated Safe Rig Adapter & Separate Form Arm Profiles (`src/rig-adapter.js`, `src/glb-loader.js`)**:
  - แยกพารามิเตอร์ `FORM_ARM_PROFILES.normal` และ `FORM_ARM_PROFILES.mask` ชัดเจน พร้อมแยก `boneMap`, `restQuaternions`, `restPositions`, `restScales` ต่อไฟล์ `.glb`.
  - **ร่างหน้ากาก (`student_01_mask.glb`)**: คงค่าไหล่ล็อก 100% + True-Shoulder Pivot Compensation (`f_t_shoulder_L/R(work)`) + มุมต้นแขนเดิมที่ผ่านแล้ว (ไร้ยอดแหลมบนบ่า ไม่ชนสะโพก) และเพิ่มงอข้อศอกไปด้านหน้าเบาๆ เป็น **13°** (เดิม 8° + 5°) จากแกน local จริง.
  - **ร่างปกติ (`student_01.glb`)**: แก้รอยปูดและคอดบุ๋มใต้หัวไหล่ (Deltoid Pinch) โดยลดมุมหุบลง **6°** (70° → **64°**), วาง `shoulderPivotX` ชิดด้านใน `blendStartX` ให้ `rx >= 0` ทุกจุด (ไร้รอยปูดด้านบน), ใช้ C² Quintic `smootherstep` โซนเกลี่ยหัวไหล่กว้าง ~16 ซม. + ลาดหัวไหล่นอกเบาๆ **3°**, และงอข้อศอกไปด้านหน้า **13°** (นิ้วมือล็อก 100% ที่ `restQuaternion`).
- **360° Auto Video Recording & Screen Wake Lock (`src/video-recorder.js`, `index.html`, `style.css`, `app.js`)**: ปุ่ม `🎥 360°` + `☀️/🌙`, `MediaRecorder` + `captureStream(30)`, `visibilitychange` + delta clamp `<= 0.05s` + `pause()`/`resume()`.
- **GLB Loader, Grounding, Material Shader, Clothing & Transform**: ผ่านการตรวจและใช้งานได้ครบ (`src/clothing-manager.js` ไม่ได้ซ่อน Mesh เสื้อชั้นนอก `o_top_yshirt1_a` หรือ `o_bra_a` แต่อย่างใด).

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยันบนหน้าเว็บจริง: ทรงหัวไหล่ร่างปกติ (`student_01.glb`) หลังแก้ Deltoid Pinch (64° + C² blend) และความผ่อนคลายข้อศอก (+5° → 13°) ของทั้ง 2 ร่าง.
