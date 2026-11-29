# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `fix: resolve WebGL shader compilation failure for body and stocking meshes, and correct wrist/palm anatomical orientation in pose_puppy`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 ซ่อม GLSL Shader ลำตัว/ถุงน่อง และแก้การวางมือท่าแอ่นโค้ง (pose_puppy) ให้ถูกต้องตามกายวิภาค (รอบปัจจุบัน)
1. **ซ่อม GLSL Shader ใน `src/body-sdf.js` ให้ลำตัวและถุงน่องกลับมาแสดงผล 100%:**
   - **แก้ไขขอบเขตตัวแปร GLSL (Scope Fix):** ย้ายการประกาศ `vec4 dqsR, dqsD;` ไปไว้ที่ Global Scope ภายใน `HYBRID_DQS_COMMON_GLSL` (ใน `#include <common>`) และลบคำสั่งประกาศ `attribute float aDqsWeight;` ที่ซ้ำซ้อนภายใน `HYBRID_DQS_NORMAL_GLSL` และ `HYBRID_DQS_VERTEX_GLSL` ซึ่งอยู่ใน `void main()` ออกทั้งหมด ขจัดข้อผิดพลาดการคอมไพล์ GLSL ใน WebGL2 (`illegal storage qualifier inside function`) 100%
   - **ลำดับ Shader Chunks:** `#include <skinnormal_vertex>` และ `#include <skinning_vertex>` เรียกใช้ `aDqsWeight` ผ่าน `clamp(aDqsWeight, 0.0, 1.0)` โดยตรงจาก attribute ที่ประกาศไว้ใน `<common>`
   - **ตรวจสอบ Attribute ครบถ้วน:** ทั้ง `geom` (bodySkinnedMesh) และ `stockingOverlayGeo` (stockingOverlayMesh) มีการตั้ง `setAttribute('aDqsWeight', ...)` ด้วยขนาดจุดยอดตรงกัน 100% ปราศจากค่า NaN
   - **อัปเดต Custom Cache Keys:** อัปเกรดเป็น `seamless-skin-bodysuit-v20` และ `shiny-full-pantyhose-v10` เพื่อบังคับ WebGL คอมไพล์โปรแกรมใหม่ที่ถูกต้องทันที
2. **แก้การวางมือ ข้อมือ และแขนในท่าแอ่นโค้ง (`pose_puppy`):**
   - **วางแขนกว้างเท่าช่วงไหล่:** ปรับมุมหัวไหล่และต้นแขน (`lUpX = puppyUpX; lUpY = 0.15; lUpZ = -0.06; rUpX = puppyUpX; rUpY = -0.15; rUpZ = 0.06`) ให้มือทั้งสองข้างยันลงพื้นเวทีในระยะความกว้างเท่าช่วงไหล่ (~0.25–0.27 ม.) ไม่หุบชิดกันตรงกลาง
   - **ปรับการหมุนข้อมือตามแกน Local ฝ่ามือ:** ในโครงสร้างฝ่ามือ `palmar` คือ `-side * X` และปลายนิ้วคือ `-Y`:
     * ตั้งค่า `lHandX = 0.06; lHandY = 1.34; lHandZ = -1.42` สำหรับมือซ้าย
     * ตั้งค่า `rHandX = 0.06; rHandY = -1.34; rHandZ = 1.42` สำหรับมือขวา
     * เวกเตอร์ทิศทางจริงใน World Space: ฝ่ามือทั้งสองข้างคว่ำราบแนบพื้นเวทีตรงๆ (`Normal.y ≈ -0.99`), ปลายนิ้วทั้ง 4 นิ้วชี้ตรงไปด้านหน้า (`Fingers.z ≈ +0.99`), และนิ้วโป้งหันเข้าหากันตรงกลาง (`Thumb.x ≈ +1.0` ซ้าย, `-1.0` ขวา)
     * นิ้วมือเหยียดตรงแนบพื้นอย่างเป็นธรรมชาติ (`lGrip = -0.02; rGrip = -0.02; lSplay = 0.15; rSplay = 0.15`)
   - **Dynamic Grounding สมดุล:** ปรับโพรบสัมผัสฝ่ามือ `(±0.008, -0.040, 0.010)` ให้แตะระนาบพื้นเวที `y = 0` พร้อมกับหัวเข่าและหน้าแข้งอย่างพอดี ไม่ลอยและไม่จมพื้น

### 1.2 ปรับเมนูแนวตั้งแคบ, แก้สกินนิ่งไหล่/รักแร้/สะโพก, ปรับท่านั่งพื้นชันเข่า, ท่าแอ่นโค้งแบบนางแบบ, และยกเลิกการหมุนตัว 360 องศา
1. **ปรับเมนู UI Drawer เป็นแถวแนวตั้งแคบชิดข้าง + คำสั้นกระชับ (Non-Obstructing Vertical Strip):**
   - ปรับ `#outfit-drawer`, `#actions-drawer`, `#scene-drawer` เป็นแถบแนวตั้งคอลัมน์เดียวกว้าง 124px (มือถือ 118px) ตรึงตำแหน่ง `position: fixed; right: 110px; top: 50%; transform: translateY(-50%)` (มือถือ `right: 86px`)
   - ปรับคีย์เวิร์ดสั้นกระชับอ่านครบในบรรทัดเดียว: "ใส่หมด", "ถอดหมด", "บอดี้สูท", "Catsuit", "ถุงน่อง", "รองเท้า", "แว่น", "ยกแขน", "นั่งพื้น", "แอ่นโค้ง", "เดิน", "แดง", "ดำ", "เขียว", "ตอน 1: ตัวประกัน", "ตอน 2: ความลับ"
2. **แก้ไหล่บุ๋มและรักแร้บวม + แก้สัดส่วนเนื้อและชุดเพี้ยนทุกท่าโพส (Skinning & Anti-Bulge Overhaul):**
   - เพิ่ม vertex attribute `aDqsWeight`: ลดเหลือ `0.24` ที่หัวไหล่/รักแร้ และสะโพก/ขาหนีบ/ต้นขาบน (กำจัดอาการรักแร้บวมและต้นขาพองเวลางอมุมกว้าง 90–115 องศา), คงค่า `0.68–0.72` ที่ข้อศอกและหัวเข่า
   - ปรับลดขนาดโคนเชื่อมรักแร้ใน SDF (`dAxillaWeb`), จำกัดอิทธิพล `upperArm` ด้วย `outFromRibT`, Scapulohumeral Rhythm ~38%, และ Inguinal Crease + Gluteal Fold Rigging
3. **ปรับท่านั่ง (`pose_sit`) เป็นท่านั่งพื้นชันเข่าตามแบบกายวิภาค (Floor Sit with Knees Up):**
   - ก้นและสะโพกแนบลงบนพื้นเวที `y ≈ 0` จริง, ต้นขาชี้ไปข้างหน้าเฉียงขึ้น, เข่าชันขึ้นด้านหน้าระดับหน้าอกล่าง, น่องเฉียงลงฝ่าเท้าวางแนบบนพื้นเวที `y ≈ 0`, ท่อนแขนพาดพักบนหัวเข่า
4. **ยกเลิกการหมุนรอบตัวเมื่อคลิกลำตัวร่างหน้ากาก (Stationary Body Tap Reaction):**
   - `nerd.mask.touch_body` ใช้ท่า `"sexy_pose"` อยู่กับที่ และ `tease_spin` ไม่หมุน `rootRotY` 360 องศา

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `243` | ค่าคงที่ตัวละคร, สรีระ, state, `getMannequin()` |
| `src/textures.js` | `989` | Procedural 2D Textures 13 ชิ้น |
| `src/body-sdf.js` | `3,173` | High-Res SDF, Taubin, aDqsWeight, GLSL Fixed Shaders, ชุด |
| `src/head-hair.js` | `1,985` | ศีรษะ `192x136`, โพรงปาก, ผมสวิงฟิสิกส์, หน้ากาก |
| `src/limbs-shoes.js` | `1,442` | โครงกระดูก 5 นิ้ว (`SkinnedMesh`), รองเท้าอัปเกรดเซ็กเมนต์ |
| `src/story.js` | `817` | ฉากละครตอนที่ 1-2 พร้อม UI รายการฉาก |
| `src/animation.js` | `1,804` | Poses (glam, sit, puppy, walk), Grounding, Palm Orientation |
| `app.js` | `1,868` | จัดฉาก, UI, Synchronous First Frame Render, Drawers |
| `index.html` | `141` | โครงสร้างหน้าเว็บ, Collapsible Drawers, ข้อความกระชับ |
| `style.css` | `1,256` | Drawer แถวแนวตั้งแคบชิดขวา, ลิปสติกแนวตั้ง, Responsive HUD |
| `responses.json` | `1,245` | คลังบทพูดโต้ตอบทุกอารมณ์ 1..100 |

---

## 3. ขั้นตอนการตรวจสอบและพัฒนาต่อ (Next Steps)

1. ทุกไฟล์ผ่านการตรวจสอบ語法ด้วย `node --check app.js src/*.js` ครบถ้วน 100%
2. ผ่านการตรวจสอบ GLSL Vertex Shader Compilation (ไม่มี attribute ใน main(), สอดคล้อง WebGL2 / GLSL ES 3.00)
3. ผ่านการทดสอบคณิตศาสตร์ 3D Kinematics: ฝ่ามือคว่ำลง (-Y), นิ้วมือชี้ไปข้างหน้า (+Z), นิ้วโป้งหันเข้าหากัน, ระยะห่างเท่าช่วงไหล่ (~0.25–0.27 ม.) และสัมผัสระดับพื้น y ≈ 0 สมดุล
4. ระบบพร้อม Deploy ไปยัง Cloudflare Pages โดยอัตโนมัติเมื่อ push ขึ้น branch `main`
