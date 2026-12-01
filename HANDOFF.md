# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ, ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างตัวละคร/สัดส่วนที่โอเคแล้ว: รูปทรงกะโหลกและใบหน้าผู้หญิงตามกายวิภาคมนุษย์ (หน้าผากโค้งมนละมุน, ดวงตาอัลมอนด์เบิกกว้างสมส่วน, สันจมูกและปลายจมูกโค้งมนไม่แหลม, แก้มอิ่มและสันกรามรูปไข่รับคางมนกลมกลืน, ลำคอผู้หญิงเรียวแคบกว่าสันกรามไม่โผล่ข้างคาง, ขอบหน้ากากใต้คางเนียนไร้รอยหยัก), ริมฝีปากร่างปกติละมุนธรรมชาติและร่างหน้ากากอวบอิ่มพองเต็ม 3D (ซิงก์ตรงกับ Per-Pixel Lip SDF พร้อมกันการยุบระหว่าง Taubin Smoothing), การเกลี่ยพื้นผิว Cranium Lookup Grid แบบ Outer-Envelope Clamping, ขนคิ้วธรรมชาติ Natural Eyebrow Texture & Ribbon Mesh, โทนสีคิ้วธรรมชาติ (`_browColNorm 0x3a2a24`), ลิปสติกเชื่อมโยงสีและ Sheen สู่ Shader แบบ Real-time, ลำดับการสวมหน้ากากไม้ต่อเนื่องเป็นชิ้นเดียวไร้ช่วงหาย (`woodenMaskGroup` แนบ flush กับ `faceMaskSocket` และคงซ้อนกลืนเข้าสู่ `cranialShell` ขณะเนื้อไม้เริ่มขยายคลุมทันที), ลำดับการถอดหน้ากาก (หางม้าเก็บเข้าท้ายทอยเมื่อขอบไม้ลามถึง, ผมร่างหน้ากากค่อยๆ หดหายหลังเริ่มดึงลอกหน้ากากยาง, Pure Rubber Retraction then Wood Reversion), ฟัน 3 มิติแยกซี่ตามกายวิภาคพร้อมเหงือกและลิ้น 3 มิติชุ่มชื้น, ทรงผมหางม้าพร้อมปอยผมข้างแก้มบางๆ (`createNormalFaceFramingStrandGeometry`) และทรงบ๊อบร่างหน้ากากเนียนไร้สันบนกระหม่อม
- ระบบโต้ตอบที่ผ่านแล้ว: กล้อง 360°, ดวงตามองตาม, Mood 1-100 จาก `responses.json`, HUD, Character Switcher

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (รอผลการตรวจสอบจากผู้ใช้)
