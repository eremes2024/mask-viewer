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
  - **ปากใน/ฟัน/ลิ้น**: `openMouth` (`-0.0145` ล่าง / `+0.0040` บน), `uMouthOpenCut` (`openW 0.0170..0.0205`, `openUp 0.0022..0.0046`, `openLo 0.0034..0.0072`), Mucosa Collar (`rx<=0.0210, ry<=0.0125`), ฟันบนขาวมุก `0xfbfaf8`, ฟันล่างถอย (`scale 0.92`), ลิ้นอวบยาว (`rx 0.0148→0.0114`, `lenScale<=1.04`, `zPush<=0.0078`, ชมพู `#e68ca0→#ffc4d2`, `v6`). ริมฝีปากหน้ากากทรงหมอน (`upperPuff 0.0050`, `lowerPuff 0.0060`, `pillowExp 0.44`, `lipBaseApron 0.0014`, `lipRough 0.05`).
  - **ริมฝีปากปกติบางเรียบ**: `mouthHalfW 0.0195`, `cupidPeak 0.0040`, `lowerThick 0.0048`, `upperPuff 0.0007`, `lowerPuff 0.0009`, `lipRough 0.52` (ซิงก์ shader SDF).
  - **โครงหน้า**: ปกติ Long (`rxBase 0.0662`, `jawOvalTaper 0.0225·pow(lowerT,2.25)`, `rxMinFace 0.0235`, `cheekApple 0.0030`); หน้ากาก Oval (`rxBase 0.0692`, `jawOvalTaper 0.0345·pow(lowerT,1.55)`, `frontCheekSlim 0.0042`, `rxMinFace 0.0205`); `gonionAngle 0` ทั้งคู่; `applyJawZoneSmoothing` falloff ถึง `z>-0.065`; คอ (`dNeck`/`evalBodyNeckSDF`: `az0 -0.0155, bz0 -0.0055, r1 0.0455, r2 0.0372, ax*0.96`, `smin 0.040`); รูจมูก (`ax 0.0054`, `pocket -0.0042` + shader AO); ผมหน้าผากถอยหน้า (`frontPuff` +0.0024, bangs `r 0.1312`).
  - **ขอบหน้ากากสีเขียว (เส้นเดียวรอบฐานกะโหลก)**: `tSkull=(0.082-z)/0.155`, `borderY=-0.0930+0.0530*tSkull^0.92` (z 0.082→-0.093, 0.04→-0.077, 0→-0.0635, -0.073→-0.040) ซิงก์ 3 จุด (`cranialShell v14`, `faceMat v18`).
  - **ทรงผม**: หน้ากาก `crownRadius 0.1298, frontPuff 0.0022, sidePuff 0.0020`, แสกเปิดข้างขวา/เฉียงซ้าย ลบ hugLocks ซ้าย; ปกติยกแนวผมหน้าผากกลาง (`foreheadClear 0.045`) กันผิวทะลุ.
  - **ดวงตา แว่น**: ช่องตาลึกหลังลูกตา `eyeSurfZ-0.0068` (Node: ลืมตา dz≈-0.0067), ขอบเปลือกตา `+0.0016..0.0018`, `head-geo.js` ล็อก vertex ช่องตา (`isEyeAperture`) จาก Taubin/RimSmoothing/Clearance, หลับตา `+0.0018` เหนือลูกตา; เลนส์แว่นใส (`opacity 0.13`); `smirk` ร่างหน้ากากไม่หรี่ตา.

## UI (`index.html`, `style.css`, `app.js`)
- `#btn-mask` อยู่บนสุดของ `#left-mood-hud`; `#btn-pose-drawer` (💃 ไอคอนล้วน) + `#pose-drawer` (ท่าโพส/ลิ้น/พักท่า) คู่ `#btn-outfit`; `#camera-drawer` เหลือเฉพาะมุมกล้อง.
- ถอดชั่วคราว: ระบบฉากละคร (`#btn-scene`, `#scene-drawer`, `#story-overlay`, import `src/story.js`) และปุ่มคุณภาพภาพ (ล็อก Shadow 2048, DPR<=2.0).

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริง: ตาไม่ถูกผิวทับ, ขอบเขียว, โครงหน้า, กราม-คอ, ผมหน้าผาก, ปาก-ฟัน-ลิ้น, รูจมูก (CSS เก่าปุ่มคุณภาพ/ฉากยังไม่ลบ)
