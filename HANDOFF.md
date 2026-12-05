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
  - **ปากใน/ลิ้น**: ปลอกเนื้อ Mucosa Collar เล็กลง (`rx<=0.0185, ry<=0.0105`, ขอบหน้า `zSurf - 0.0020` ไม่ล้นริมฝีปาก), `uMouthOpenCut` กว้างขึ้น (`openW 0.0145..0.0175`, `openUp 0.0018..0.0040`, `openLo 0.0024..0.0050`) เห็นฟันบน, ลิ้นสั้นลง (`lenScale<=0.86`, `zPush<=0.0045`) พาดริมฝีปากล่างแรงขึ้น ไม่ยกปลายแข็ง.
  - **ริมฝีปาก 2 ร่าง**: ปกติ (`mouthHalfW 0.0200`, `cupidPeak 0.0052`, `lowerThick 0.0064`, `lipColorNormal 0xd98a82`); หน้ากาก (`mouthHalfW 0.0226`, `cupidPeak 0.0080`, `lowerThick 0.0098`, แล็กเกอร์เงา).
  - **โครงหน้า Oval → Heart + คอ**: `crownY 0.1180/0.1175`, `yC 0.024`, `cranBlend y=0.046`, `rxBase 0.0705/0.0700`; ปกติ (`jawOvalTaper 0.0255`, `rxMinFace 0.0265`) → หน้ากาก (`jawOvalTaper 0.0305`, `rxMinFace 0.0225`); หน้าผากบนถอยใต้ผม (`rzCranFront 0.1012/0.1008`); คอ `dNeck`/`evalBodyNeckSDF`: `r1 0.0415, r2 0.0352, az0 -0.0095, bz0 -0.0065`.
  - **ขอบหน้ากากสีเขียว C2**: `tJaw=(0.078-z)/0.118`, `sJaw=1-(1-tJaw)^2.35`, `borderY=-0.0870+0.0820*sJaw` ซิงก์ 3 จุด (`cranialShell v13`).
  - **ทรงผม**: หน้ากาก `crownRadius 0.1298, frontPuff 0.0022, sidePuff 0.0020`, แสกเปิดข้างขวา/เฉียงซ้าย ลบ hugLocks ซ้าย; ปกติยกแนวผมหน้าผากกลาง (`foreheadClear 0.045`) กันผิวทะลุ.
  - **ดวงตา แว่น**: ช่องตา `yUpper 0.0082/0.0088`, `yLower 0.0046/0.0050`, ช่องลึก `eyeSurfZ-0.0055`, `enforceEyeballClearance` ข้ามเมื่อ `apertureMask>0.15`; เลนส์แว่นใส (`opacity 0.13`, `clearcoat 0.30`); `smirk` ร่างหน้ากากไม่หรี่ตา.

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริง: โครงหน้า คอ ตา/แว่น ปากใน-ฟัน-ลิ้น ขอบเขียว และทรงผม
