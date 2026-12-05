# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - ร่างปกติ (`normalBody`) และหน้าอกร่างปกติ (`bT = 0`) คงเดิม 100%.
  - ร่างหน้ากาก Curvy Heavy Pear: `lowerHipX: 0.206`, `waistX: 0.116`, `bustSize: 0.068, bustY: 1.128, bustDroop: 0.22` (Heavy Natural Teardrop), `gluteDepth: 0.068`, `armScale: 1.14`, `legScale: 1.18`, `shoulderExtend: 0.011`, `waistHalfW: 0.106..0.120`, `hipHalfW: 0.155..0.226`, `idleLegZ: -0.062..0.020`.
  - ลิ้น 3 มิติ 3 โหมด (`playful`/`seductive`/`hungry`), ถุงน่องขา+เท้า (`shiny-full-pantyhose-v13`, `shiny-foot-pantyhose-v10`, `aFootCutY`), ระบบซ้อนเลเยอร์เสื้อผ้า, แสง PBR/SSS, กล้อง 360°, Mood 1-100 (`responses.json`), PWA `LIFE 3D`, Multi-Character Switcher.
- **Head, Eyes, Ears, Glasses, Hair & Neck Overhaul (`src/head-sculpt.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`)**:
  - โครงกะโหลก-หน้าผากตั้งมน (`crownY: 0.1195`, `yC: 0.026`), ร่างปกติรูปไข่ Oval (`m=0`) → ร่างหน้ากากทรงหัวใจกระชับ Skin-Tight Heart (`m=1`, โหนกแก้มชัดขึ้น, รัดแก้มล่าง-กราม-คาง, `rxMinFace: 0.0258→0.0222`).
  - แนวกราม Soft Jawline (`gonionAngle` ละมุน), พื้นใต้คางเรียบ (`submentalConcave: -0.0016`), ท้ายทอยกลืนลงลำคอเพรียว (`dNeck` / `evalBodyNeckSDF`: `r1 = 0.0398, r2 = 0.0314`, ซิงก์ `neckBindSeamY = 1.318`).
  - จมูกมีร่องหัวตา Nasion เว้าอ่อน; ริมฝีปากร่างหน้ากากรับ E-Line (`pillowExp: 0.72`, `upperPuff: 0.0033`, `lowerPuff: 0.0038`, ซิงก์ `vLipPlumpBell`).
  - ดวงตา: แก้ตาขาวโพลน — ม่านตาร่างหน้ากากสีแดงทับทิม (`0xc81828`, `emissive: 0x520610`, `emissiveIntensity: 0.42`), ร่างปกติสีน้ำตาลเข้ม (`0x4a2818`), ลด `clearcoat`/`envMapIntensity` กันแสงจ้า, รูม่านตาดำ `0.23`, ช่องตาอัลมอนด์เปิดชัด (`yUpper: 0.0076/0.0078`, ลด `upperLidFold` และลด `wBlink` ท่าหน้ากาก).
  - ขอบหน้ากากสีเขียว C2 อิงทั้ง `ax` และ `z` ซิงก์ 100% ทั้ง 3 จุด (`evalMaskLineY`, `faceMat`, `cranialShell v11`) โอบใต้คาง→สันกราม→ใต้ติ่งหู→ยกเก็บมิดเข้าไรผมหลังหู ไร้ติ่งลงคอ/หลังหู.
  - ทรงผม: ร่างปกติลดเงาเทาเงิน Kajiya-Kay (`normal-slicked-hair-peel-kk-v4`), ช่อปัดหน้าแนบโดม + ปอยขมับสั้นพ้นขาแว่น; ร่างหน้ากากใช้แผ่นหน้าม้าปัดข้างโค้งต่อเนื่องไร้ฟันเลื่อย/ปีกหมวก (`mask-hair-magic-dissolve-kk-v5`) + ช่อข้างเหนือใบหูแนบกระชับ + ปอยข้างหูบางสั้น.
  - ใบหูแนบศีรษะ (`earX: 0.0636, earY: 0.0015, earZ: -0.0065`, `rotY: ±0.14`, `backFlare: 0.0036`, ร่อง Helix/Antihelix/Concha + AO ชัด); แว่นแนบสันจมูกและขาแว่นพาดร่องเหนือใบหูพอดี.

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus
- รอผู้ใช้ตรวจภาพจริงหลังยกเครื่องศีรษะ ใบหน้า ดวงตา ใบหู แว่นตา ทรงผม ขอบหน้ากาก แนวกราม และลำคอ
