# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Overhaul (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **คอ & บ่าไหล่**: ลำคอเพรียวทรงกระบอก (`dNeck` `r1=0.0365`, `r2=0.0335`, `smin=0.023`, ไร้คอทรงกรวยบาน; รอยต่อคอ `neckBindSeamY=1.334` แนบสนิท `<= 0.02 มม.` + ปรับความยาวคอสมส่วน `head.position.y=0.128` ซิงก์ `headMesh`/`headAnchor` 0.00 มม.), `dTrap` ลาดเอียงนุ่มนวล ~19–22°, `dDeltoid` โค้งมนไร้เหลี่ยม 90°, ขยายไหล่ร่างหน้ากากด้วย `MORPH_GROWTH.shoulderExtend=0.008` ให้สมดุลสะโพก (~0.88–0.89x).
  - **ลำตัว เอวคอด & S-Curve**: ร่างปกติ (`waistX=0.100`, `lowerHipX=0.152`, `waistBackZ=0.062`, เว้าเอวหลัง `22 มม.`), ร่างหน้ากาก (`waistX=0.106`, `lowerHipX=0.190`, `waistBackZ=0.066`, เว้าเอวหลัง `26 มม.`) ลาดต่อเนื่องสู่สะโพกทรงลูกแพร์และแก้มก้นหัวใจคว่ำ (`dGlute`) พร้อม Subgluteal Fold นุ่มไม่ตัดขั้น, คง `dSolidCore` ไร้รูทะลุ และ A-Pose Leg Bind Pose 100%.
  - **ทรงหน้าอก & จุดยึด**: ร่างปกติคัพ B หยดน้ำโค้งมน (`bustSize=0.026`, `bustY=1.114`), ร่างหน้ากากยกฐานอกสูง-ชิด-หยดน้ำเต็มอิ่ม 60–65% ครึ่งล่าง (`bustSize=0.056`, `bustY=1.122`, `bustDroop=0.15`, `bCx=0.0545`), ซิงก์ `apexNormR`/`apexMaskR`/`nippleGeo`/`pastiesGeo` แนบสนิท 100%.
  - **ขา S-Curve & แขน**: น่องมุมข้างโค้ง Gastrocnemius ชัด (`28 มม.` ปกติ / `34 มม.` หน้ากาก) + โค้ง Quad/ข้อพับเข่า/เอ็นร้อยหวาย, ต้นแขน-ท่อนแขนบนมีมวลกล้ามเนื้ออ่อนๆ คงข้อมือ 0.00 มม. และกันชนมือ-สะโพกใน `src/animation.js`.
- **Top-Right 2-Tab Camera & Pose Drawer (`index.html`, `style.css`, `app.js`)**:
  - รวมเมนูโพสท่าไว้ใน `#camera-drawer` ด้านบนขวา (`width: min(248px, calc(100vw - 24px))`) แบ่ง 2 แท็บ: `📷 มุมมอง` และ `💃 โพสท่า` (4 ท่า + พักท่า), พร้อม clamp `#scene-drawer` ในกรอบจอ.
- **Right Rail Emoji-Only Mask Toggle & 3D Outfit Callout Pins (`index.html`, `style.css`, `app.js`, `src/config.js`, `src/head-hair.js`, `src/animation.js`)**:
  - แถบขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), `#outfit-callout-overlay` 7 จุด, ลิปสติกวงกลมสี 6 เฉดในจุด `lips` (`lipstickNormal: 'none'`, `lipstickMask: 'red'`) พร้อม Shader `uLipGloss` + `vLipGlossFactor`, และ `#left-mood-hud` ไร้พื้นหลัง.
- **Character Lore, Accessories & Core Systems (`responses.json`, `src/story.js`, `src/limbs-shoes.js`, `src/head-hair.js`)**:
  - สามี–ภรรยา **เกด × เอก** + ตัวร้าย **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, Per-Pixel Lip SDF, ใบหูสีเขียว, ซ่อนคิ้ว 100% ร่างหน้ากาก, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking, Mood 1-100 และ Multi-Character Switcher.

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/animation.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- รอบถัดไป (Prompt 2/2): ปรับปรุงโครงหน้าและทรงผมทั้ง 2 ร่างให้ตรงตามภาพต้นแบบ Turnaround
