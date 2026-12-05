# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - ร่างปกติ (`normalBody`) และหน้าอกร่างปกติ (`bT = 0`) คงเดิม 100%.
  - ร่างหน้ากาก Curvy Heavy Pear: `lowerHipX: 0.206`, `waistX: 0.116`, `bustSize: 0.068, bustY: 1.128, bustDroop: 0.22`, `gluteDepth: 0.068`, `armScale: 1.14`, `legScale: 1.18`, `shoulderExtend: 0.011`, `waistHalfW: 0.106..0.120`, `hipHalfW: 0.155..0.226`, `idleLegZ: -0.062..0.020`.
  - ถุงน่องขา+เท้า (`shiny-full-pantyhose-v13`, `shiny-foot-pantyhose-v10`, `aFootCutY`), ระบบซ้อนเลเยอร์เสื้อผ้า, แสง PBR/SSS, กล้อง 360°, Mood 1-100 (`responses.json`), PWA `LIFE 3D`, Multi-Character Switcher.
- **Mouth, Lips, Teeth, Tongue & Head Anatomy (`src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`)**:
  - **ปิดปากกลวง 100% + ฟันบนชัด + ลิ้นฉ่ำพาดปากล่าง**: `openMouth` (`+0.0030` บน / `-0.0115` ล่าง + `innerRimRoll -Z`), `uMouthOpenCut` เฉพาะร่องใน, ปลอกเนื้อ 360° **3D Inner Lip Mucosa Collar** (`zSurf - 0.0004` ม้วนเข้าโพรงปากลึก `-24 มม.`, `DoubleSide`, vertex-color ไล่เฉด), ฟันบนใกล้ปาก (`zFront = Z_FACE0 - 0.0032`, `yGumBase = -0.0418`), ลิ้นอวบกว้าง (`rx 0.0132→0.0102`, `ry 0.0058→0.0034`) สีชมพูพีชอมกุหลาบ (`#c85a6c→#ef99a8→#f7b4c0`) เงาเปียก (`roughness 0.14`, `clearcoat 1.0`, `v5`) โค้งห้อยพาดปากล่าง (`yDrape`) ใน `playful`/`seductive`/`hungry`.
  - **ริมฝีปาก 2 ร่าง**: ร่างปกติ (`m=0`) ธรรมชาติไม่พอง (`mouthHalfW 0.0202`, `cupidPeak 0.0052`, `lowerThick 0.0064`); ร่างหน้ากาก (`m=1`) ทรงหมอนอวบอิ่มเงาแล็กเกอร์ (`mouthHalfW 0.0230`, `cupidPeak 0.0088`, `lowerThick 0.0114`, `pillowExp 0.54`, `lipRough 0.06`, `clearcoat 1.0`, ซิงก์ `evalLipContour` 100%).
  - **โครงหน้า Oval → Heart & มุมข้าง Soft Jawline + ลำคอ**: `crownY 0.1215/0.1205`, `cranBlend y=0.056`, ร่างปกติรูปไข่ (`jawOvalTaper 0.0335`, `rxMinFace 0.0215`) → ร่างหน้ากากรูปหัวใจชัด (`cheekOval 0.0032`, `malarHigh 0.0038`, `jawOvalTaper 0.0435`, `rxMinFace 0.0168`); หน้าผากบนตั้งมน (+2.5..3.5 มม.), ถอยฐานปากล่าง-คาง (-3..4 มม.), ลำคอสมส่วน (`dNeck` / `evalBodyNeckSDF`: `r1 0.0442, r2 0.0392, az0 -0.0070, bz0 -0.0020`).
  - **ขอบหน้ากากสีเขียว C2**: สมการเส้นเดียวไร้หน้าผาตัดหน้าหู (`-0.0880 + 0.0840 * sJaw`) ซิงก์ 3 จุด (`evalMaskLineY`, `faceMat`, `cranialShell v12`).
  - **ทรงผม**: ร่างหน้ากากเปิดแสกข้างชัดเจนที่ `az=0.44` ปัดเฉียงอสมมาตรไร้ทรงกะลา (`mask-hair-magic-dissolve-kk-v6`), ลดแถบเงาแนวนอน Kajiya-Kay (`normal-slicked-hair-peel-kk-v5`), โคนหางม้าเกลี่ยเรียบรอบยางรัด.
  - **ดวงตา ใบหู แว่นตา**: ม่านตาใหญ่สมส่วน (`irisCapGeo 0.54`, `darkCoreGeo 0.25`), ตาปกติสีเอสเปรสโซ (`0x381c10`), ตาหน้ากากสีแดงทับทิม (`0xd41428`), ช่องตาอัลมอนด์ร่างหน้ากากโตสวย (`yUpper 0.0086`, `seductive` `wBlink 0.10`); ใบหู (`earX 0.0655, earZ -0.0045`, `rotY ±0.08`, `rx 0.0068`, `backFlare 0.0046`) และขาแว่นลดลง ~3 มม. พาดร่องเหนือใบหูพอดี.

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริงหลังปิดปากกลวงและอัปเกรดริมฝีปาก ฟัน ลิ้น โครงหน้า ลำคอ ขอบหน้ากาก ผม ตา หู และแว่นตา
