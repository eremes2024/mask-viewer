# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - ร่างปกติ (`normalBody`) และหน้าอกร่างปกติ (`bT = 0`) คงเดิม 100%.
  - ร่างหน้ากาก Curvy Heavy Pear: `lowerHipX: 0.206`, `waistX: 0.116`, `bustSize: 0.068, bustY: 1.128, bustDroop: 0.22`, `gluteDepth: 0.068`, `armScale: 1.14`, `legScale: 1.18`, `shoulderExtend: 0.011`, `waistHalfW: 0.106..0.120`, `hipHalfW: 0.155..0.226`, `idleLegZ: -0.062..0.020`.
  - ถุงน่องขา+เท้า (`shiny-full-pantyhose-v13`, `shiny-foot-pantyhose-v10`, `aFootCutY`), ระบบซ้อนเลเยอร์เสื้อผ้า, แสง PBR/SSS, กล้อง 360°, Mood 1-100 (`responses.json`), PWA `LIFE 3D`, Multi-Character Switcher.
- **Head, Face, Mask Border, Hair, Eyes, Glasses, Mouth, Nostrils & Ears (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `src/config.js`, `app.js`)**:
  - **ขอบหน้ากากสีเขียว (เส้นเดียวรอบฐานกะโหลก ซิงก์ 3 จุด)**: `tSkull=clamp((0.082-z)/0.135,0,1)`, `borderY=-0.0910+0.0730*tSkull^0.88` (z 0.082→-0.0910, 0.04→-0.0649, -0.005→-0.0414, -0.025→-0.0315, -0.053→-0.0180); cacheKeys `face-peel-ultramatte-sculpt-v19`, `cranial-mask-shell-jawcut-v15`. Node verified: `z>=0.01` ใต้ `jawLineCurveFn` ทุกจุด (`max=-0.00280`), คอหลัง `z<=-0.025` สีเขียว `0` จุด.
  - **ทรงผม + Kajiya-Kay**: ปกติ High Ponytail เปิดหน้าผากเต็ม (`evalNormalCapMinNy` front `0.57`, `frontPuff 0.0022`, โคนหางม้าเรียบ `u<0.20`, Node forehead `minY=+0.0735`); หน้ากากแสกข้าง `azPart=0.48` ปัดเฉียงอสมมาตรเปิดสามเหลี่ยมหน้าผาก (`evalMaskCapMinNy` `0.58+0.024`, `frontPuff 0.0020`, `rSurf 0.1300`, `nyBot 0.60→0.14 / 0.60→0.28`, Node `partMinY=+0.0654` vs `opp=+0.0366`); Kajiya-Kay ลดแถบเงา (`kkSpec1/2 0.045/0.050` + attenuation ตาม `normal.y`), roughness ผม `0.72` ทั้ง 2 ร่าง (`normal-slicked-hair-peel-kk-v6`, `mask-hair-magic-dissolve-kk-v7`).
  - **โครงหน้า ใต้คาง ลำคอ**: ปกติ Soft Tapered Oval (`rxBase 0.0655`, `jawOvalTaper 0.0335·lowerT^1.42`, `frontCheekSlim 0.0040`, `sideJawRecess 0.0085`, `yChinTip chinY+0.0005`, `bodyRise 0.0340`, `labiomentalFold -0.0024`, `chinSculpt 0.0052` ที่ `chinY+0.0085`, `archW 0.48+0.28`, `submentalConcave 0.0020`, `rxMinFace 0.0218`); หน้ากาก Oval (`rxBase 0.0672`, `jawOvalTaper 0.0365·lowerT^1.32`, `cheekApple 0.0036`, `frontCheekSlim 0.0052`, `rxMinFace 0.0212`); `evalNeckFoldSpan(th, m)` (`0.0075..0.0145` ปกติ / `0.0195..0.0265` หน้ากาก, `0.0440` หลัง) + `applySelectiveTaubinSmoothing` (`submentalGuard` เฉพาะร่างปกติ) + `applyJawZoneSmoothing` (ปกติ `3` passes `frontChinGuard 0.05+0.95`, หน้ากาก `5` passes `0.35+0.65`) กันสันใต้คางย้วย; ลำคอ (`dNeck`/`evalBodyNeckSDF`: `az0 -0.0140, bz0 -0.0060, r1 0.0435, r2 0.0342, ax*0.94`, `smin 0.036`), รอยต่อคอ `neckBindSeamY=1.318` Node max delta `<0.0001 m` (`0.00` มม.).
  - **ดวงตา เปลือกตา คิ้ว แว่นตา**: อัลมอนด์ `yUpper lerp(0.0068,0.0080,m)`, `yLower lerp(0.0038,0.0046,m)`, ช่องตาลึก `eyeSurfZ-0.0068` (Node: `-0.00616`/`-0.00568`); หลับตา `blinkL/blinkR` ใช้ Monotone Vertical Compression + full-aperture Z-projection (`+0.0020`) + Laplacian 3 passes + `enforceEyeballClearance` (Node: `minClear=+0.00200`); คิ้วปกติโค้งเรียวละมุน (`+0.0023`); แว่นกรอบเหลี่ยมมนเพรียวสีเทาเข้ม (`0x383b40`, `tubeRadius 0.0024`, squircle `0.64`, ขาแว่น `side*0.0715..0.0725`).
  - **ริมฝีปาก ฟันบน ลิ้น**: ปกติธรรมชาติสมส่วน (`mouthHalfW 0.0210`, `yPartBase -0.0426` ซิงก์ด้วย `uFaceMorph`, `upperPow 0.68`, `lowerPow 0.64`, `cupidPeak 0.0052`, `lowerThick 0.0068`, `pillowExp 0.88`, `upperPuff 0.0019`, `lowerPuff 0.0023`, `lipBaseApron 0.0005`, `perioralMuzzle 0.0004`, `lipColorNormal 0xd07c76`, ซิงก์ GLSL 100%); หน้ากากทรงหมอนกว้าง Cupid's Bow คม (`mouthHalfW 0.0258`, `cupidPeak 0.0082`, `lowerThick 0.0102`, `bowDip 0.34`, `upperPow 0.58`, `lowerPow 0.56`, `pillowExp 0.56`, `upperPuff 0.0040`, `lowerPuff 0.0048`, `vermilionRoll 0.0010`, `lipBaseApron 0.0009`, `lipRough 0.05`, `clearcoat 1.0`, ซิงก์ GLSL 100%); ฟันบน `zFront Z_FACE0-0.0024, yGumBase -0.0430` (Node `toothBottomY=-0.0478` อยู่ในช่องเปิดปาก); ลิ้นอวบกว้าง (`rx 0.0156→0.0124`, `lenScale<=0.90`, `zPush<=0.0048`, `uDrape>0.28`, `yDrape -0.0145·uDrape^1.35`) ล็อกมุมก้มลงใน `playful`/`seductive`/`hungry` (Node: `40.5°–47.4°`).
  - **รูจมูก 3D และใบหู**: รูจมูกเว้าลึก `-0.0052 Z` + ยกโพรง `+0.0022 Y` ที่ `ax=0.0058, y=-0.0212` (`0.0028x0.0022`) + เร่ง `nostrilAO`/`nostrilDeep` ใน shader; ใบหู `earAoVal` min `0.16` ทั้งเมชและ shader.

## UI (`index.html`, `style.css`, `app.js`)
- `#btn-mask` อยู่บนสุดของ `#left-mood-hud`; `#btn-pose-drawer` (💃 ไอคอนล้วน) + `#pose-drawer` (ท่าโพส/ลิ้น/พักท่า) คู่ `#btn-outfit`; `#camera-drawer` เหลือเฉพาะมุมกล้อง.
- แผงตรวจโมเดลแบบพับเก็บได้ (`#btn-inspect-drawer` "🔬 Inspect" + `#inspect-drawer`): Focus Mode (Head/Neck, Full Body), มุมกล้องล็อกมาตรฐาน 6 มุม, Turntable หมุนช้า 360° (12/18 วิ/รอบ, หยุดเมื่อลากเอง), จับภาพ 6 มุมรวม PNG 1920x1280 (`3x2`, ช่องละ `640x640`), และ Morph Scrubber 0–100% + คืนค่า Live.
- ถอดชั่วคราว: ระบบฉากละคร (`#btn-scene`, `#scene-drawer`, `#story-overlay`, import `src/story.js`) และปุ่มคุณภาพภาพ (ล็อก Shadow 2048, DPR<=2.0).

## Active Files
- `index.html`, `style.css`, `app.js`, `src/animation.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/config.js`, `HANDOFF.md`

## Current Focus
- ปรับสัดส่วนโครงกราม-แก้มล่าง-คาง-ใต้คาง และริมฝีปาก-E-Line เฉพาะร่างปกติ (`m = 0`) พร้อมซิงก์ Lip SDF GLSL และคงร่างหน้ากาก (`m = 1`) เดิม 100% เรียบร้อย.
