# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างศีรษะและใบหน้า (ห้ามแก้ย้อนหลัง): รูปทรงกะโหลกและใบหน้าผู้หญิงตามกายวิภาคมนุษย์, ริมฝีปากร่างปกติละมุนธรรมชาติและร่างหน้ากากอวบอิ่มพองเต็ม 3D, การเกลี่ยพื้นผิว Cranium Lookup Grid แบบ Outer-Envelope Clamping, ขนคิ้วธรรมชาติ (`_browColNorm 0x3a2a24`), ลิปสติกเชื่อมโยงสีและ Sheen สู่ Shader แบบ Real-time, ลำดับการสวมหน้ากากไม้ต่อเนื่องเป็นชิ้นเดียวไร้ช่วงหาย, ลำดับการถอดหน้ากาก (Pure Rubber Retraction then Wood Reversion), ฟัน 3 มิติแยกซี่พร้อมเหงือกและลิ้น 3 มิติ, ทรงผมหางม้าพร้อมปอยผมข้างแก้มบางๆ และทรงบ๊อบร่างหน้ากากเนียนไร้สันบนกระหม่อม
- โครงสร้างลำตัว แขน ขา และเชิงกราน (ผ่านการตรวจภาพ Capped Visual Audit 2 รอบในโหมด Standard):
  - **ร่างปกติ (155.0 ซม. — สาวเอเชียเนิร์ดผอม ไม่ค่อยดูแลตัวเอง)**: ปรับ `normalBody` ใน `src/config.js` (`lowerHipX: 0.142`, `waistX: 0.106`, `chestX: 0.112`, `thighOuter: 0.080`, `armScale: 0.89`, `legScale: 0.93`, `bustSize: 0.022`, `bustDroop: 0.26`, `bellyDepth: 0.009`), ข้อเท้าเพรียว (`ankleS = 0.98`), ไหปลาร้าและสะบักชัดขึ้นเล็กน้อย, คงรอยสิวแผ่นหลังอ่อนๆ และขนร่างกายผู้หญิงเส้นละเอียด (ขนแขน ขนหน้าแข้งไล่จางขึ้นต้นขา ขนรักแร้กะทัดรัด และขนลับทรงสามเหลี่ยมคว่ำบนเนินหัวหน่าว — แก้บั๊ก `THREE.MathUtils.smoothstep(cy, 0.89, 0.72)` กลับด้านใน `src/textures.js` ที่เคยทำให้ขนลับโปร่งใสทั้งหมด)
  - **ร่างหน้ากาก (~173.6 ซม. — อวบอึ๋ม รูปแพร์)**: คงสัดส่วนหลักของ `maskBody` 100% (`lowerHipX: 0.208`, `waistX: 0.122`, `gluteDepth: 0.056`, `thighOuter: 0.132`, `bustSize: 0.054`, `legScale: 1.16`, `ankleS: 1.14`), แก้บั๊กซี่โครงหลังหน้าอกป่อง (`zFronts[8]` จาก `p.chestX * 0.88` เป็น `p.chestZ * 0.98`), ปั้นหน้าอกทรงลูกแพร์/หยดน้ำ (Upper Pole ลาดนุ่มต่อเนื่องจากไหปลาร้า ไร้ขอบกลมแข็งด้านบน 60–65% อิ่มเต็มครึ่งล่าง), เพิ่มการเกลี่ย Taubin 360° (36 passes) + ขยาย `kHipThigh`/`kGlute` และเกลี่ยปลายล่างร่องก้นลดรอยจีบ/แถบเงาคาดกลางก้น, จัดตำแหน่งร่องรักและเนินหัวหน่าว C2 ชุดเดียวซิงก์กับ Shader 100%, 0.00mm Wrist Seam Calibration และ `pose_sit` / `pose_puppy` ไร้เป้าแหลม
- ระบบโต้ตอบและคุณภาพที่ผ่านแล้ว: เฟส 3 (ค่าเริ่มต้น `ultra` + ปุ่มสลับ `standard`), กล้อง 360°, ดวงตามองตาม, ท่าโพส 4 ท่า, Mood 1-100 จาก `responses.json`, เมนูชุด (รวม Full Catsuit), ฉากละคร, HUD, Character Switcher

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/textures.js`, `src/limbs-shoes.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (ผ่านการตรวจภาพ Capped Visual Audit 2 รอบและ push ขึ้น `main` แล้ว)
