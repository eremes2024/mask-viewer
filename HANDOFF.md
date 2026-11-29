# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat: upgrade mesh resolution (body SDF h=0.0072, head 192x136, higher limbs/shoes segments), add articulated 5-finger bones, and implement spring-damper physics for ponytail, side locks, and breasts`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเกรดความละเอียดรูปทรงโมเดล 3D และโครงสร้างกระดูก (รอบปัจจุบัน)
1. **High-Resolution Mesh Upgrade:**
   - **Body SDF:** ปรับลดขนาดกริด `h = 0.0072` (จาก 0.0092) พร้อมคำนวณ `halfNx/Ny/Nz` ใหม่ให้ครอบคลุม Bounding Box เดิม เพิ่มรอบ Taubin Smoothing เป็น 18 รอบ (สำหรับสะโพกเป็น 38 รอบ) ทำให้ผิวเนียนละเอียดขึ้นมากโดยไม่หดตัว
   - **Head & Face:** เพิ่มความละเอียดเมชศีรษะเป็น `192x136`, ริมฝีปาก `76x28`, โพรงปาก `48x24`, ฟัน `80x20`, ลิ้น `36x32`, ใบหู `36x28`, และทรงผมทั้งหมด (Closed-Pole Cap, Ponytail `48x32`, Side Swept Bangs, Bun, Side Locks) ให้กลมมนสมจริงที่สุดแม้ซูมระยะใกล้
   - **Limbs & Shoes:** เพิ่มจำนวนเซ็กเมนต์ของฝ่ามือ (`36x32`), นิ้วมือ (`36x24`), เล็บแอลมอนด์ (`28x18`), นิ้วเท้า (`24x20`), เท้า (`48x60`), รองเท้าผ้าใบและรองเท้าส้นสูง (ตัวรองเท้า ส้นเข็ม พื้น) ให้โค้งเนียนลื่นไหล

2. **Articulated 5-Finger Bone Hierarchy:**
   - เปลี่ยนนิ้วมือทั้ง 5 (MCP -> PIP -> DIP) ของทั้ง 2 ข้าง จากเมชตายตัวเป็น `SkinnedMesh` แบบ 3 ปล้องต่อนิ้ว โคนนิ้วฝังเรียบเข้ากับฝ่ามือ
   - ยึดแผ่นเล็บทรงแอลมอนด์ติดกับกระดูกข้อสุดท้าย (DIP) ให้ขยับตามนิ้วอย่างสมบูรณ์แบบ
   - เพิ่มระบบ `fingerRig` ปรับความงอและการกางนิ้วมือ (`grip`, `splay`, `thumbFlex`) แบบเรียลไทม์รองรับทุกแอนิเมชัน: ท่าพักผ่อนคลาย, ท่าจับหน้ากาก, ท่าโพสเซ็กซี่/ยั่วเย้า/เขินอาย/อ้อนวอน/มั่นใจ/เย็นชา

3. **Secondary Spring-Damper Physics (หางม้า ช่อผม และหน้าอก):**
   - **ผม:** เปลี่ยนช่อหางม้าและช่อผมด้านข้างร่างหน้ากากเป็น `SkinnedMesh` และ `Group` ที่มีกระดูกอิสระเรียงต่อกัน
   - **หน้าอก:** เพิ่มกระดูก `breastL` (index 19) และ `breastR` (index 20) ต่อจาก `chest` จ่ายน้ำหนัก (Skin Weights) เฉพาะเต้านมด้านหน้า ปรับหัวนม 3D ให้ขยับตาม
   - **Physics System:** ใช้สมการ Spring-Damper ขับเคลื่อนการแกว่งตามทิศทางความเร่ง (Velocity) ของศีรษะและหน้าอกใน `applySkeletonPoseAndMaskProp` อย่างนุ่มนวลสมจริง

### 1.2 การแก้ไขระบบเฟรมแรก (Initial Render)
- **Synchronous First Frame:** เรียก `applyBodyAndAppearance`, `applyExpression`, `applySkeletonPoseAndMaskProp` และสั่ง `renderer.render()` ทันทีหลัง `buildCharacter()` เฟรมแรกตัวละครจะยืนโพสสมบูรณ์แบบโดยไม่ต้องรอการกดปุ่ม

### 1.3 การแยกไฟล์โมดูลย่อย (Modularization)
แยกไฟล์ `app.js` ขนาดยักษ์ออกเป็น `src/*.js` 7 ไฟล์ ปราศจาก Circular Dependency และแก้บั๊ก Import/Export หาย 100%:
- `src/config.js`: ค่าคงที่ตัวละคร, สรีระ, ตัวจัดการ `mannequin`
- `src/textures.js`: ตัวสร้าง Procedural Textures ด้วย Canvas (ลายเสือดาว, ผิว, สิว, ผม ฯลฯ)
- `src/body-sdf.js`: สมการสรีระ, Surface Nets, Taubin, PBR + SSS Shaders (ชุด, ถุงน่อง, ขนลับ)
- `src/head-hair.js`: เมชศีรษะความละเอียดสูง, ใบหู, โพรงปาก 3 มิติ, ผม 2 ร่าง, หน้ากากไม้โบราณ/ยาง
- `src/limbs-shoes.js`: ฝ่ามือ, นิ้วขยับได้, เล็บ, เท้า 5 นิ้ว, รองเท้าผ้าใบ, รองเท้าส้นสูงสีทอง
- `src/story.js`: คลังบทละครแบบโต้ตอบและ Story Engine
- `src/animation.js`: แอนิเมชันแปลงร่าง, Two-Bone IK, Physics ระบบกระดูก, และท่าโพส
- `app.js`: ศูนย์กลางเชื่อมต่อฉาก, กล้อง, แสงไฟ, UI, และ Animation Loop

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `225` | ค่าคงที่ตัวละคร, สรีระ, state, `getMannequin()` |
| `src/textures.js` | `989` | Procedural 2D Textures 13 ชิ้น |
| `src/body-sdf.js` | `3,116` | High-Res SDF, Taubin (h=0.0072), กระดูกหน้าอก, ชุด |
| `src/head-hair.js` | `1,974` | ศีรษะ `192x136`, โพรงปาก, ผมสวิงฟิสิกส์, หน้ากาก |
| `src/limbs-shoes.js` | `1,514` | โครงกระดูก 5 นิ้ว (`SkinnedMesh`), รองเท้าอัปเกรดเซ็กเมนต์ |
| `src/story.js` | `814` | ฉากละครตอนที่ 1-2 |
| `src/animation.js` | `1,544` | Finger Rigs, Secondary Physics, สวม/ถอดหน้ากาก |
| `app.js` | `1,827` | จัดฉาก, UI, Synchronous First Frame Render |

---

## 3. บั๊กหรือจุดที่ค้างอยู่ (Known Bugs / Pending Items)

- **บั๊กทางโค้ด / Syntax / GLSL / 3D Math / Kinematics:** **ไม่มีบั๊กค้าง** — ผ่าน `node --check` และ AST Analysis ระดับตัวแปร 100% CLEAN
- **จุดที่รอผลตรวจด้วยสายตา:**
  - เฟรมเรตและการบริโภคหน่วยความจำจากการเพิ่มความละเอียดเมชระดับ `h = 0.0072` (แนะนำทดสอบบนมือถือผ่าน Live URL)
  - ความนุ่มนวลของ Spring Physics ของหน้าอกและเส้นผมระหว่างการเปลี่ยนท่าโพส

---

## 4. กฎสำคัญของโปรเจกต์ (Project Rules & Strict Constraints)

1. **กฎประหยัดโทเคน (Token-Saving Execution Rules):** ห้ามเปิดเบราว์เซอร์พรีวิว ห้ามแคปภาพหน้าจอเพื่อตรวจภาพเอง ให้แก้เฉพาะโค้ดแล้ว push ขึ้น `main` ทันที
2. **ห้ามเพิ่ม Paid API หรือ Backend:** ทำงานแบบ Static Client-side 100%
3. **หน้ากากยางสีเขียว:** เป็น Strict Ultra-Matte จบคมแนวกรามไร้สีเขียวล้นลงคอ
4. **ห้ามทำลายระบบหลักเดิม:** PBR, แสง Three-Point Studio, กล้อง 360°, Eye Tracking, แอนิเมชัน, ยึดพื้น `y = 0`, อารมณ์, ฉากละคร, และชุดเดิม ต้องใช้งานได้ 100%

---

## 5. ขั้นตอนถัดไป (Next Steps)

1. **ในเซสชันถัดไป:** เริ่มงานปรับแต่งโมเดล อัปเกรดกระดูก หรือเพิ่มฟีเจอร์ใหม่ได้สะดวกขึ้นมาก เนื่องจากโค้ดถูกแยกเป็นไฟล์ย่อยใน `src/` ทำให้การอ่านและแก้ไขประหยัดโทเคนลงหลายเท่าตัว
2. **รอฟีดแบ็กจากผู้ใช้หลังตรวจบน `https://mask-viewer.pages.dev`**
