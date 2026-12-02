# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **3D Accessories & Cross-Form Glasses Rule (`src/config.js`, `src/limbs-shoes.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - **แหวนแต่งงานเพชรนิ้วนางซ้าย (`weddingRing: true` เริ่มต้น)**: `buildWeddingRingMesh()` ตัวเรือนเงิน/แพลทินัม (`TorusGeometry(0.00725, 0.00105)`, scale Z `1.04`) + เพชรเจียระไนเม็ดพอดี (`r = 0.0022 ม.`) พร้อมหนามเตย 4 แฉกหันออกหลังมือ (`-X`), ผูกกับ `leftHandDetail.fingerRig.ring[0]` ที่ `y = -0.0115` สวมได้ทั้ง 2 ร่าง.
  - **หน้ากากราตรี 3 มิติ (`eveningMask: false` เริ่มต้น)**: `buildEveningMasqueradeMask()` ทรงผีเสื้อ/เวนิสแนบ `evalSubdivCraniumMaxSurface` ปลอดภัยหน้าผิว `2.1–4.3 มม.`, ช่องตาอัลมอนด์เฉียงตรง `HEAD_LANDMARKS.eyeX / eyeY`, พื้นซาติน-กำมะหยี่สีดำเข้ม `0x121018` + ขอบทองเมทัลลิก `0xe6c15a` + สายริบบิ้นดำโอบหลังหัว สวมได้ทั้ง 2 ร่าง (ซ่อนขณะแปลงร่าง).
  - **กฎแว่นตาข้าม 2 ร่าง**: `hasGlasses = true`, `glasses: true`, `normalGlassesBeforeMask: true`; บันทึกสถานะก่อนสวมหน้ากาก -> ซ่อนชั่วคราว (`glasses = false`) เมื่อเข้าร่างหน้ากาก -> ผู้ใช้เลือกสวมกลับในร่างหน้ากากได้ทันที (ปรับ `position.z` & `scale` ตาม `faceM`) -> คืนค่า `normalGlassesBeforeMask` อัตโนมัติเมื่อถอดหน้ากาก; สลับปิดกันอัตโนมัติระหว่าง `glasses` <-> `eveningMask`.
- **Character Persona, Dialogue & Story (`responses.json`, `src/story.js`, `src/config.js`)**:
  - **เกด** × **เอก** (ไร้ประวัติครอบครัวเดิม 100%): ร่างปกติ = `หมอเกด (เด็กเนิร์ด)` แพทย์หญิงแว่นหนาขี้อายจริงจัง, ร่างหน้ากาก = `เกด (ดาวยั่วขั้นสุด)` รุกเอกตรงๆ ไล่ระดับ Mood 1–100; ฉากละคร 2 ตอนในคลินิกยามดึก (`ep1_late_night_clinic`, `ep2_after_hours_exam`).
- **Compact Non-Obstructing UI & Silent Mood Bar (`index.html`, `style.css`, `app.js`)**:
  - Floating Speech ไม่มีกรอบ/ไม่มี `+N`/`-N`, วางเหนือศีรษะใต้ `#top-right-tools` >= 10px เสมอ; `#left-mood-hud` กว้างพอดีไม่ตัดขอบและซ่อน `#mood-delta`; `#outfit-drawer` เป็น Bottom Compact Dock รองรับ `viewport-fit=cover` และ `safe-area`.
- **ระบบเดิมที่คงไว้ 100%**:
  - Camera Inspection Presets (7 องศา × 12 จุดซูม) + Clean Capture Mode (`👁️`), รอยต่อคอ/ข้อมือไร้เส้นดำ, สรีระ 2 ร่าง, Full Catsuit, แผ่นแปะจุก (`pasties`), กกน.ใส (`panties`), Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ในร่างหน้ากาก, หน้ากากไม้เชื่อมต่อเปลือก 0.000 มม. + ท่าถือขอบข้าง + ถอดหน้ากากผมจางจากหลังไปหน้า, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Eye Tracking, ท่าโพส 4 ท่า, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `src/config.js`, `src/limbs-shoes.js`, `src/head-hair.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (รอบถัดไป: รื้อ UI หลอดอารมณ์และ UI เสื้อผ้าเต็มระบบใน Prompt 2/3)
