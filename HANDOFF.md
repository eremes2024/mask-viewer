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
  - **ปากใน/ลิ้น**: ปลอกเนื้อ Mucosa Collar เล็กลง (`rx<=0.0185, ry<=0.0105`, ขอบหน้า `zSurf - 0.0020` ไม่ล้นริมฝีปาก), `uMouthOpenCut` กว้างขึ้น (`openW 0.0145..0.0175`, `openUp 0.0018..0.0040`, `openLo 0.0024..0.0050`) เห็นฟันบน, ลิ้นสั้นลง (`lenScale<=0.86`, `zPush<=0.0045`) พาดริมฝีปากล่างแรงขึ้น ไม่ยกปลายแข็ง. ริมฝีปากหน้ากากพองอวบ (`mouthHalfW 0.0262`, `cupidPeak 0.0102`, `lowerThick 0.0130`, `pillowExp 0.46`, `upperPuff 0.0063`, `lowerPuff 0.0076`, `vermilionRoll 0.0014`, `lipRough 0.05`).
  - **ริมฝีปากปกติบางเรียบ**: `mouthHalfW 0.0195`, `cupidPeak 0.0040`, `lowerThick 0.0048`, `upperPuff 0.0007`, `lowerPuff 0.0009`, `vermilionRoll 0`, `lipRough 0.52`, `lipColorNormal 0xd98a82` (ซิงก์ shader SDF).
  - **โครงหน้า**: ปกติ = Long (`rxBase 0.0671`, `jawOvalTaper 0.0245·pow(lowerT,2.25)`, `cheekOval 0.0008`); หน้ากาก = Oval (`rxBase 0.0690`, `jawOvalTaper 0.0285·pow(lowerT,1.75)`, `gonionAngle 0.0002`, `rxMinFace 0.0242`); เกลี่ยโซนกราม-ใต้คาง `applyJawZoneSmoothing` (`head-geo.js`), `neckFoldSpan` กว้างขึ้น; คอตั้งตรงวงรี (`dNeck`/`evalBodyNeckSDF`: `az0=bz0=-0.0100, r1 0.0420, r2 0.0358, ax*0.95`); รูจมูกลึก (`nostrilPocket -0.0046` + shader AO).
  - **ขอบหน้ากากสีเขียว C2**: `tJaw=(0.078-z)/0.118`, `sJaw=1-(1-tJaw)^2.35`, `borderY=-0.0870+0.0820*sJaw` ซิงก์ 3 จุด (`cranialShell v13`).
  - **ทรงผม**: หน้ากาก `crownRadius 0.1298, frontPuff 0.0022, sidePuff 0.0020`, แสกเปิดข้างขวา/เฉียงซ้าย ลบ hugLocks ซ้าย; ปกติยกแนวผมหน้าผากกลาง (`foreheadClear 0.045`) กันผิวทะลุ.
  - **ดวงตา แว่น**: เปลือกตาหนา (`tarsal 1.2–1.4 มม.`), แนบลูกตา `+0.0017..0.0019`, ช่องตา `eyeSurfZ-0.0022`, blink หลับเป็นเส้นโค้งเดียว (`clearance 0.0017/0.0020`); เลนส์แว่นใส (`opacity 0.13`); `smirk` ร่างหน้ากากไม่หรี่ตา.

## UI (`index.html`, `style.css`, `app.js`)
- `#btn-mask` อยู่บนสุดของ `#left-mood-hud`; `#btn-pose-drawer` (💃 ไอคอนล้วน) + `#pose-drawer` (ท่าโพส/ลิ้น/พักท่า) คู่ `#btn-outfit`; `#camera-drawer` เหลือเฉพาะมุมกล้อง.
- ถอดชั่วคราว: ระบบฉากละคร (`#btn-scene`, `#scene-drawer`, `#story-overlay`, import `src/story.js`) และปุ่มคุณภาพภาพ (ล็อก Shadow 2048, DPR<=2.0).

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริง: โครงหน้า Long/Oval, ริมฝีปาก, กราม-คอ, เปลือกตา, รูจมูก และ UI ใหม่ (ยังไม่ได้ลบ CSS เก่าของปุ่มคุณภาพ/ฉากละคร)
