# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **ศีรษะ ลำคอ กราม ใบหู ทรงผม ริมฝีปาก และจังหวะแปลงร่างหน้ากากยาง (Batch 1/2)**:
  - **ความยาวคอ & รอยต่อคอ 0.00 มม.**: ลด `head.position.y` จาก `0.150` -> `0.134` และ `dNeck` top จาก `1.484` -> `1.466` ใน `src/body-sdf.js`, ซิงก์ `anchorBindRefY`/`anchorY`/`refY = 1.4125`, `neckBindSeamY = 1.334`, คำนวณรัศมีท่อคอบนหัวโดยตรงจาก `solveNeckRadiusAtAngle` ตลอดความสูงคอแทนค่าตายตัวเพื่อลบรอยบวมใต้คาง (คลาดเคลื่อนรอยต่อ `0.0000 มม.`, ท่อคอ `0.0215 มม.`)
  - **แนวกรามสโลปผู้หญิง & ใบหู 3 มิติ**: ยก Gonial Angle ใต้หู (`-0.0519`) ลาดสโลปลงสู่ปลายคางมน (`-0.0895`) พร้อมเกลี่ยใต้คางกระชับเข้าคอ; ยกระดับ `createSculptedEarGeometry` เป็น `56x44` ปั้น Helix/Antihelix ตัว Y/Scapha/Concha+รูหู/Tragus/Antitragus/Earlobe พร้อมส่งเงา AO ผ่าน `aZone.x` ให้ `faceMat` (เมื่อ `isMainHeadMesh < 0.5`)
  - **ทรงผมร่างปกติธรรมชาติ**: ลบ `ponytailCrownPlug` และฝัง `ponytailRootCore` แนบใน `ponytailTie`, ปรับแนวไรผมและท้ายทอย `createNormalPonytailCapGeometry` (`minNy = -0.68`, `napeHug`) ไม่ให้เป็นติ่งเหลี่ยม, ปั้น `createHighPonytailGeometry` ให้โคนรวบกระชับ กลางช่อมีลอนเลเยอร์พลิ้วปลายเรียว, ปรับปอยข้างแก้มให้โค้งสั้นนุ่มนวล และลดลายเส้นตรงแข็งใน `createSlickedDarkGrayStreakHairTexture`
  - **ริมฝีปาก C2 Pillow Lips ทั้ง 2 ร่าง**: เกลี่ยช่วงปากใน `_spMidZNorm/_spMidZMask` เป็นฐานฟันเรียบ (`0.1045–0.1055`) ปั้นชั้นเดียวด้วย `pow(1 - t^2, 1.12)` (`mouthHalfW` ปกติ `0.0218` / หน้ากาก `0.0258`, ไม่มีจะงอยแหลม), ปรับ Per-Pixel `dLipSDF` ใน `faceMat` ให้มุมปากโค้งมนไร้ขอบตัด `dSide` พร้อม Dual-Lobe Gloss และจัด `oralInnerGroup` ไม่ให้ทะลุปากปิด
  - **จังหวะยางเคลือบริมฝีปาก (`uLipReveal` + `headGeomMorph`)**: ปิดผนึกช่องปากบน `cranialShell` เมื่อ `uRubberInfuse` เพิ่ม (`woodMouthOpen = 1 - smoothstep(0.05, 0.45, uRubberInfuse)`), ช่วง `t: 3.9..5.8` ยางสีเขียวเคลือบทับริมฝีปากเก่าเนียนสนิท (`uLipReveal = 0`, `headGeomMorph = 0`) แล้วช่วง `t: 5.8..9.2` ค่อยๆ morph โครงปากพองอิ่ม (`0 -> 1`) พร้อมแปรสีและความฉ่ำวาวเป็นริมฝีปากใหม่ของร่างหน้ากาก; คงลำดับถอดหน้ากาก Pure Rubber Retraction, คิ้วธรรมชาติ (`_browColNorm`), และซ่อนคิ้ว 100% ในร่างหน้ากาก
- **โครงสร้างลำตัว แขน ขา และเชิงกราน (ผ่านการตรวจภาพ Capped Visual Audit 2 รอบในโหมด Standard)**:
  - **ร่างปกติ (155.0 ซม. — สาวเอเชียเนิร์ดผอม ไม่ค่อยดูแลตัวเอง)**: ปรับ `normalBody` ใน `src/config.js` (`lowerHipX: 0.142`, `waistX: 0.106`, `chestX: 0.112`, `thighOuter: 0.080`, `armScale: 0.89`, `legScale: 0.93`, `bustSize: 0.022`, `bustDroop: 0.26`, `bellyDepth: 0.009`), ข้อเท้าเพรียว (`ankleS = 0.98`), ไหปลาร้าและสะบักชัดขึ้นเล็กน้อย, คงรอยสิวแผ่นหลังอ่อนๆ และขนร่างกายผู้หญิงเส้นละเอียด
  - **ร่างหน้ากาก (~173.6 ซม. — อวบอึ๋ม รูปแพร์)**: คงสัดส่วนหลักของ `maskBody` 100% (`lowerHipX: 0.208`, `waistX: 0.122`, `gluteDepth: 0.056`, `thighOuter: 0.132`, `bustSize: 0.054`, `legScale: 1.16`, `ankleS: 1.14`), หน้าอกทรงลูกแพร์/หยดน้ำ, Taubin 360°, ร่องรักและเนินหัวหน่าว C2, 0.00mm Wrist Seam Calibration และ `pose_sit` / `pose_puppy` ไร้เป้าแหลม
- ระบบโต้ตอบและคุณภาพที่ผ่านแล้ว: เฟส 3 (ค่าเริ่มต้น `ultra` + ปุ่มสลับ `standard`), กล้อง 360°, ดวงตามองตาม, ท่าโพส 4 ท่า, Mood 1-100 จาก `responses.json`, เมนูชุด (รวม Full Catsuit), ฉากละคร, HUD, Character Switcher

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `src/textures.js`, `src/body-sdf.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- รอผู้ใช้ตรวจภาพ Batch 1/2 บน Cloudflare Pages ก่อนเริ่ม Batch 2/2 (สะโพก ก้น ข้อมือ ขนร่างกาย และร่องรักใน `src/body-sdf.js`)
