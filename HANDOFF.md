# Current Project State

## 1. เงื่อนไขโปรเจกต์
- Static Vanilla HTML/CSS/JS + Three.js (`0.187.0` + `GLTFLoader` + `DRACOLoader`, Cloudflare Pages, branch `main`, root directory).
- ไม่มี Backend และไม่มี Paid API.
- ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามเรนเดอร์ทดสอบ และห้ามแคปภาพ — ตรวจ Syntax ภายใน (`node --check`) แล้ว commit + `git push origin main`.
- คงระบบเดิม: ค่าร่างหน้ากาก (`student_01_mask.glb`), อัดวิดีโอ 360° อัตโนมัติ (`src/video-recorder.js`), Screen Wake Lock / `visibilitychange`, PBR/SSS, แสง Three-Point Studio, กล้อง 360°, โหมด Inspect (`cf_J_Head`), Grounding `y = 0`, แปลงร่าง 4 จังหวะ + ขอบหน้ากากเขียวคม + ตาแดง, Clothing Toggle, Mood 1–100 (`responses.json`), Responsive HUD และ Multi-Character Switcher.

## 2. สเปกที่ผ่านแล้ว
- **Isolated Safe Rig Adapter (`src/rig-adapter.js`)**:
  - **ร่างหน้ากาก (`student_01_mask.glb`, 1 Skin / 384 กระดูก `cf_J_*`)**: ล็อกค่าเดิมที่ผ่านสมบูรณ์แล้ว 100%.
  - **ร่างปกติ (`student_01.glb`, Static Mesh — 0 Skins)**:
    - เพิ่มความลาดแนวบ่าด้านบนจากฐานคอเป็น **12°** (`8° → 12°`) และผ่อนมุมหุบต้นแขนลงเหลือ **54°** (`58° → 54°`) คงมุมรวมห่างกระโปรง 66° + ดึงแขนหน้า 4° + งอศอก 13° (ล็อกกระดูก `*_s_*` และนิ้วมือ 100%).
    - แก้ช่วงเอว/ลำตัวด้านข้างเหนือกระโปรงป่องเป็นเหลี่ยม โดยแยก Vertical Mask (`shoulderTopYMin = 0.795 * H`) ให้แนวลาดบ่าทำงานเฉพาะสันบ่าเหนือรักแร้ ไม่แตะต้องซี่โครง/หน้าอก/เอว 100%.
- **Normal-Form Eyes & Glasses Render Order (`src/material-tuner.js`)**:
  - แก้บั๊กลูกตาดำหาย/เห็นเป็นสีขาวล้วนใน `student_01.glb` (ไฟล์ `.glb` ต้นฉบับผูก Texture `c_m_eyekage_cf2_MainTex` ซึ่งเป็นเงาตาขาวโดยไม่มีม่านตา) ด้วย `MeshPhysicalMaterial` + `onBeforeCompile` สร้างม่านตาน้ำตาลเข้ม + รูม่านตาดำ + จุดประกายตา 2 จุดบน `o_eyebase_L/R` (`transparent: false`, `depthWrite: true`, `renderOrder: 1`), `o_eyelacrimal` (`renderOrder: 2`), `o_eyelashes` (`renderOrder: 3`), เลนส์แว่นตา (`depthWrite: false`, `renderOrder: 6`), พร้อมรีเซ็ต `morphTargetInfluences = 0`.
- **360° Auto Video Recording, Wake Lock, GLB Loader, Grounding, Clothing & Transform**: ผ่านการตรวจและใช้งานได้ครบ.

## 3. โครงสร้างไฟล์หลัก
- `index.html`, `style.css`, `app.js`
- `characters.json`, `responses.json`
- `src/characters-config.js`, `src/glb-loader.js`, `src/rig-adapter.js`, `src/material-tuner.js`, `src/clothing-manager.js`, `src/transform-controller.js`, `src/video-recorder.js`
- `models/student_01.glb`, `models/student_01_mask.glb`

## 4. งานค้างปัจจุบัน
- รอผู้ใช้ตรวจยืนยัน 3 จุดบนหน้าเว็บจริงสำหรับร่างปกติ (`student_01.glb`): แนวบ่าลาดโค้งมน 12°, ข้างลำตัว/เอวเรียบไร้รอยเหลี่ยมเหนือกระโปรง, และดวงตาพร้อมม่านตาน้ำตาลชัดหลังแว่นตา.
