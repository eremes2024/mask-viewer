# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ, ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างตัวละคร/สัดส่วนที่โอเคแล้ว: รูปทรงกะโหลก ศีรษะ สัดส่วนใบหน้าผู้หญิงตามภาพต้นแบบ (`comp1_00000` / `comp1_00002`), โครงตาอัลมอนด์ หุ้มเปลือกตาเรียบเนียนไร้รอยนูนหางตา, สันกราม V-oval และใต้คาง/ใต้กรามเว้ากระชับรับลำคอ, ริมฝีปากอวบอิ่มโค้งมน 3D (ซิงก์ Per-Pixel Lip SDF), การเกลี่ยพื้นผิว Cranium Lookup Grid แบบ Outer-Envelope Clamping, ขนคิ้วธรรมชาติ Natural Eyebrow Texture & Ribbon Mesh, โทนสีคิ้วธรรมชาติ (`_browColNorm 0x3a2a24`), การเกลี่ยความเนียนพื้นผิวหน้ากาก Taubin Smoothing 14 passes + Eyelid Rim Fairing, ลิปสติกเชื่อมโยงสีและ Sheen สู่ Shader แบบ Real-time, ลำดับการสวม/ถอดหน้ากาก (หางม้าเก็บเข้าท้ายทอยเมื่อขอบไม้ลามถึง, ผมร่างหน้ากากค่อยๆ หดหายหลังเริ่มดึงลอกหน้ากากยาง, Pure Rubber Retraction then Wood Reversion), เปลือกหน้ากากไม้หุ้มเต็มศีรษะ (`evalSubdivCraniumMaxSurface`), ฟัน 3 มิติแยกซี่ตามกายวิภาคพร้อมเหงือกและลิ้น 3 มิติชุ่มชื้น, ทรงผมหางม้าพร้อมปอยผมข้างแก้มบางๆ (`createNormalFaceFramingStrandGeometry`) และทรงบ๊อบร่างหน้ากากเนียนไร้สันบนกระหม่อม
- ระบบโต้ตอบที่ผ่านแล้ว: กล้อง 360°, ดวงตามองตาม, Mood 1-100 จาก `responses.json`, HUD, Character Switcher

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (รอผลการตรวจสอบจากผู้ใช้)
