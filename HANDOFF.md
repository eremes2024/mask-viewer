# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Curvy Heavy Pear Mask Body Proportions (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **สัดส่วน Curvy Heavy Pear เฉพาะร่างหน้ากาก (`maskBody` / `isMask`)**:
    * `lowerHipX: 0.206, lowerHipZ: 0.108, pelvisBackZ: 0.148` (สะโพกผายกว้าง ก้นกลมแน่น)
    * `waistX: 0.116, waistZ: 0.084, waistBackZ: 0.068, chestBackZ: 0.090` (เอวคอดนุ่ม แผ่นหลังบนอิ่ม)
    * `chestX: 0.130, chestZ: 0.083` (คง `chestZ` เดิม ล็อกฐานและระยะยื่นหน้าอก 100%)
    * `bellyDepth: 0.014, bellyWidth: 0.004, bellyY: 0.886` (ท้องน้อยละมุนเป็นธรรมชาติ)
    * `bustSize: 0.068, bustY: 1.128, bustDroop: 0.22` (Heavy Natural Teardrop; bT=(bustSize-0.034)/0.034; ร่างปกติ bT=0 คงเดิม)
    * `gluteDepth: 0.068, backArch: 0.036`
    * `thighOuter: 0.116, thighInner: 0.098, thighFront: 0.108, thighBack: 0.122`
    * `armScale: 1.14, legScale: 1.18`
    * `MORPH_GROWTH.shoulderExtend: 0.011`, `rxs[10]` mask 0.105, smin บ่า/ไหล่ 0.036/0.038
  - **SDF ก้นกลมใหญ่ โค้งใต้ก้น แขนอวบนุ่ม น่อง และข้อเท้า (`src/body-sdf.js`)**:
    * `6B. dGlute`: `gCx = 0.075, gCy = 0.750, gCz = -0.064, gRx = 0.106, gRy = 0.124, gRz = 0.116`
    * Subgluteal Fold: `ax < 0.170`, `foldLatSpan = 0.126`, `yFoldCenter = 0.648 + 0.022 * foldU * foldU`, `foldXEnv` ปลายนอก `0.122`, ความลึก `0.0054`
    * ต้นแขน-หัวไหล่: `upperArmPlush = isMask ? 1.07 : 1.0` คูณ knots 0..3 ของ `spArmRPerp`/`spArmRZ`, คง `rWristScale` รอยต่อข้อมือ 0.00 มม.
    * บ่าบนและหลัง: `rxs` ที่ `ys[10] = 0.112`, `zBacks[9..10] = scapulaBackZ * 0.93 / -0.058`
    * น่องและข้อเท้า: `ankleS = isMask ? 1.06 : 0.92`, จุดน่อง `s = 0.33` (`spROut: 0.0510*legS, spRIn: 0.0475*legS, spRBack: 0.0545*legS`)
    * ป้องกันกริดตัดขอบ: `halfNx = Math.ceil(0.45 / h)` ใน `getOrBuildSeamlessBodyData`
    * ตรวจสอบใน Node: `bridgedTris = 0` ที่ `yt < 0.664`, `pelvicBoundaryEdges = 0`, พิกัดยอดอกคลาดเคลื่อน `< 0.0014 มม.`
  - **กันชนมือ-สะโพก และท่ายืน (`src/animation.js`)**:
    * กันชนมือ-สะโพก: `hipHalfW = THREE.MathUtils.lerp(0.155, 0.226, m)`, `waistHalfW = THREE.MathUtils.lerp(0.104, 0.120, m)`
    * มุมแขนท่าพัก: `lUpZ = -0.315, rUpZ = 0.315, lHandZ = -0.07, rHandZ = 0.07` (ระยะห่างมือ-สะโพกและเล็บดำ > 4.5 ซม. ทุกเฟรม)
    * มุมแขนแปลงร่าง: `THREE.MathUtils.lerp(-0.330, -0.500, m)` / `THREE.MathUtils.lerp(0.330, 0.500, m)`
    * ท่ายืนพัก: `idleLegZ = THREE.MathUtils.lerp(-0.062, 0.020, m)` ร่างปกติคงค่าเดิม 100%, ร่างหน้ากากต้นขาด้านในแตะชิดพอดีไม่ซ้อนทะลุ (clearance -0.12 มม.)
- **Strict Preservation**:
  - หน้าอกร่างปกติ (bT=0) 100% เดิม
  - สัดส่วนร่างปกติ (`normalBody`) 100% เดิม
  - ศีรษะ/ลำคอ/คาง/ขอบหน้ากากสีเขียว/ริมฝีปากพอง/ลิ้น 3 มิติ 3 โหมด, ทรงผม Kajiya-Kay, รอยต่อข้อเท้าและข้อมือ 0.00 มม.
  - ระบบซ้อนเลเยอร์เสื้อผ้า (ชุดลายเสือดาว, Catsuit, เกาะอก/กกน.ลาเท็กซ์, แปะจุก, กกน.ใส, ถุงน่อง), แสง PBR/SSS, กล้อง 360°, แอนิเมชันแปลงร่าง/ถอดหน้ากาก, หลอดอารมณ์ซ้าย, PWA `LIFE 3D`, ปุ่มขวา 3 ปุ่มไอคอนล้วน และ Multi-Character Switcher.

## Fixes Applied (ตรวจ syntax + Node ผ่าน ยังไม่ได้ทดสอบภาพ)
- ศีรษะ/คอ: `HEAD_BONE_LOCAL_Y 0.118`, `HEAD_BIND_WORLD_Y 1.3965`, anchor 0.006, คอ ay0/by0 ใหม่ซิงก์ body-sdf; `jawLineCurveFn`/`evalNeckFoldSpan`/สไปลน์ใต้คาง-หน้าผาก/ขอบหน้ากาก `-0.0890+0.0725*sLine` (pow 2.00) ซิงก์ GLSL ทั้งสองที่
- หน้าอก/ชุด: dBust Heavy Teardrop, breast ±0.058/0.080, `yTopMask 1.128`, latex Lo 0.996, suit rough 0.25 / coat 0.44 (pasties ซิงก์), `waistHalfW 0.106..0.120`
- ลิ้น: LEN 0.036, กว้างครึ่ง 11.8→8.6 มม., yDrape/ชะลอม้วน u>0.35, สี/วัสดุใหม่, ท่า 3 โหมดตามสเปก
- ผม: rimSmoothFade, napeHug 0.1255, ปลายช่อ r=0.1290, ปอยกรอบหน้าสั้นลง
- ถุงน่องเท้า `foot-v10`/ขา `v13`, บทพูดลบเก่าทันที, แว่นหายที่ p=0.34

## Active Files
- `src/config.js`, `src/body-sdf.js`, `src/head-sculpt.js`, `src/head-hair.js`, `src/textures.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริง: โครงหน้า/คอ, หน้าอก, ลิ้น 3 โหมด, ผมท้ายทอย/ปอยกรอบหน้า
