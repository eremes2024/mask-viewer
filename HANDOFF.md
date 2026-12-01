# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ, ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างศีรษะและใบหน้า (ห้ามแก้ย้อนหลัง): รูปทรงกะโหลกและใบหน้าผู้หญิงตามกายวิภาคมนุษย์ (หน้าผากโค้งมนละมุน, ดวงตาอัลมอนด์เบิกกว้างสมส่วน, สันจมูกและปลายจมูกโค้งมนไม่แหลม, แก้มอิ่มและสันกรามรูปไข่รับคางมนกลมกลืน, ลำคอผู้หญิงเรียวแคบกว่าสันกรามไม่โผล่ข้างคาง, ขอบหน้ากากใต้คางเนียนไร้รอยหยัก), ริมฝีปากร่างปกติละมุนธรรมชาติและร่างหน้ากากอวบอิ่มพองเต็ม 3D (ซิงก์ตรงกับ Per-Pixel Lip SDF พร้อมกันการยุบระหว่าง Taubin Smoothing), การเกลี่ยพื้นผิว Cranium Lookup Grid แบบ Outer-Envelope Clamping, ขนคิ้วธรรมชาติ Natural Eyebrow Texture & Ribbon Mesh, โทนสีคิ้วธรรมชาติ (`_browColNorm 0x3a2a24`), ลิปสติกเชื่อมโยงสีและ Sheen สู่ Shader แบบ Real-time, ลำดับการสวมหน้ากากไม้ต่อเนื่องเป็นชิ้นเดียวไร้ช่วงหาย (`woodenMaskGroup` แนบ flush กับ `faceMaskSocket` และคงซ้อนกลืนเข้าสู่ `cranialShell` ขณะเนื้อไม้เริ่มขยายคลุมทันที), ลำดับการถอดหน้ากาก (หางม้าเก็บเข้าท้ายทอยเมื่อขอบไม้ลามถึง, ผมร่างหน้ากากค่อยๆ หดหายหลังเริ่มดึงลอกหน้ากากยาง, Pure Rubber Retraction then Wood Reversion), ฟัน 3 มิติแยกซี่ตามกายวิภาคพร้อมเหงือกและลิ้น 3 มิติชุ่มชื้น, ทรงผมหางม้าพร้อมปอยผมข้างแก้มบางๆ (`createNormalFaceFramingStrandGeometry`) และทรงบ๊อบร่างหน้ากากเนียนไร้สันบนกระหม่อม
- โครงสร้างลำตัว แขน ขา และเชิงกรานที่อัปเกรดแล้ว: 0.00mm Wrist Seam Calibration (`measureWristProfile` ส่ง `normWristProfile`/`maskWristProfile` เข้า `createSculptedPalmGeometry` พร้อม Morph Target และเกลี่ย Skin Weights + Normal ปลายแขน ~2.2 ซม. ก่อนข้อมือ), C2 Unified Glute-Hip-Thigh Sculpt + 360° Volume-Preserving Selective Taubin Smoothing (`lambda = 0.45, mu = -0.472`) ขจัดแนวบวมคาดกลางก้น-ข้างต้นขา, แก้เป้าแหลมท่านั่งยอง `pose_sit` (จำกัด `medialPelvis` เหลือ `absX < 0.024` และแนบชั้นถุงน่องขาหนีบ 0.55 มม.), รวมสมการปั้นเนินหัวหน่าวและกลีบด้านนอกเป็น C2 ชุดเดียวทรงหยดน้ำกระชับซิงก์กับ Shader 100%, คืนขนลับร่างปกติบนผิวหน้าเนินหัวหน่าวเหนือร่องรัก (`y ≈ 0.715..0.840, z > 0.015`), ปรับขนรักแร้ (กะทัดรัดตรงแอ่งรักแร้จริง รัศมี Y = 0.014 ม.), ขนแขน และขนหน้าแข้ง-ขาอ่อนแบบผู้หญิงเส้นละเอียดนุ่มไล่จางขึ้นต้นขา, และ Sub-pixel AA ขอบชุด Leotard (`SUIT_NECKLINE_GLSL`)
- ระบบโต้ตอบที่ผ่านแล้ว: กล้อง 360°, ดวงตามองตาม, Mood 1-100 จาก `responses.json`, HUD, Character Switcher

## Active Files
- `src/body-sdf.js`, `src/limbs-shoes.js`, `src/textures.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (รอผลการตรวจสอบคุณภาพลำตัว-แขน-ขา-เชิงกรานจากผู้ใช้บน Cloudflare Pages)
