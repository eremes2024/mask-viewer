# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions, Ankle Seam & Multi-Layer Outfit (`src/config.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`)**:
  - **สัดส่วนลำตัว หน้าอก บ่า สะโพก ก้น ขา แขน**: คงสัดส่วนล่าสุดทั้งหมด (commit `663c408`), กันชนมือ-สะโพก, แขนท่าพัก (`±0.330`/`±0.230`), แหวนแต่งงาน, หน้ากากราตรี, แว่นตา, ข้อมือ 0.00 มม.
  - **ลบรอยต่อข้อเท้า–เท้า 100%**: `measureAnkleProfile` วัด ณ ระนาบตัดจริง `akPt.y - 0.002`, ล็อก `bodyGeo` ankle `skinWeights` (`ankleH <= 0.010`, เฟดจาก `0.028`) เป็น `100% footL/footR`, เฟด `aDqsWeight -> 0` ที่ `ankleH <= 0.014`, หดโดมข้อเท้าเหนือ `cy > -0.001` เข้า 0.5 มม. ใน `createAnatomicalFootBodyGeometry`, และตัดถุงน่อง Edge-to-Edge (`ankleH < -0.002` ชน `vFootStockLocalY > -0.0018`) ไร้ Double-Alpha 100%.
  - **ระบบซ้อนเลเยอร์เสื้อผ้าตามจริง**: `setOutfitPiece` สลับเฉพาะชิ้นชั้นเดียวกัน (`suit <-> catsuit`, `panties <-> latexPanties`, `eveningMask <-> glasses`); `pasties` เปลี่ยนผิวอัตโนมัติตามชั้นนอก (เปลือย/เกาะอกลาเท็กซ์/ลายเสือดาว/Catsuit พร้อมซ่อนหัวนมแหลม), `latexTop`/`latexPanties`/`panties` แพลมขอบนอก `suit` ตามจริงและสร้าง Underlayer Ridge / Vacuum-Molded Panty Line ใต้ `suit`/`catsuit`, และอัปเดต `updateHUD` สรุปชื่อชั้นที่ใส่อยู่ครบทุกชิ้น.
- **Head, Skull, Neck Seam, Hair, Plump Mask Lips, Mask Border & 3D Tongue (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `app.js`)**:
  - **ลำคอเรียวสมส่วน ไร้คอพอง/คอหัก และลบรอยยับใต้คาง 100%**: ย้ายรอยต่อคอขึ้นกลางคอ `neckBindSeamY=1.318` (`HEAD_BONE_LOCAL_Y=0.120`, `HEAD_BIND_WORLD_Y=1.3985`, `evalHeadAnchorOffsetY=0.007+(scale-1)*0.125`), `dNeck`/`evalBodyNeckSDF` (`1.248,-0.0085 -> 1.448,-0.0038`, `r1=0.0405`, `r2=0.0342`, `smin=0.028`), คลัมป์ `radScaleNorm [0.96..1.03]`/`radScaleMask [0.96..1.04]`, `yCollar=1.304`, `y > 1.3205`, `yNormDqs >= 1.284`, `neckGrainFade 1.288..1.317`, `lockNeckRing` (`ivStart=0.66`, `bottomLock` 14 แถว), ถ่ายน้ำหนัก `bodyGeo` (`y=1.255..1.318` -> `neck 0.62 / chest 0.34 / head 0.04`), เกลี่ย `headGeo` ข้าม `yJawLocal+0.008` ช่วง 18 มม., แบ่งหมุน `neck 45% / head 55%`, ปรับสไปลน์ใต้คาง + `evalNeckFoldSpan` + `submentalConcave=-0.0018`.
  - **ใบหน้ารูปไข่ละมุน กะโหลกมนุษย์จริง และทรงผมไร้ช่องโล้น/ช่อหน้าลอย**: `rxBase=0.0714/0.0706`, `rxFace >= 0.0285`, `crownY=0.1155/0.1148`, `domeSin=sqrt(1-u^2)`, `occiputBase=0.0745/0.0738` พีคที่ `y=+0.028` (`napeIn` จาก `y=+0.020`), ปรับตำแหน่ง `lowBunGroup`/`ponytailRootCore`/`ponytailTie`/`mainCurve` แนบท้ายทอยใหม่, เร่ง `backDrop` คลุมหลังใบหูเต็ม (`-0.66`/`-0.72`), ฝังโคนช่อหน้าม้า `r=0.1292` ลดความหนา `0.0026..0.0032` และปอยกรอบหน้าเรียวโค้งแนบแก้ม (`width=0.0065`).
  - **ขอบหน้ากากยางสีเขียว C2 & ริมฝีปากยางพองโค้งนูนชันอวบอิ่ม**: ซิงก์ 3 จุด (`evalMaskLineY`, `faceMat`, `buildCranialMaskShell`): `tBack=clamp((0.082-z)/0.135,0,1)`, `sLine=1-pow(1-tBack,2.05)`, `borderY=-0.0905+0.0745*sLine`; ร่างหน้ากาก `mouthHalfW=0.0246`, `cupidPeak=0.0082`, `lowerThick=0.0102`, `pillowExp=0.52`, `upperPuff=0.0046`, `lowerPuff=0.0054`, `vermilionRoll=0.0009`, จำกัด `uMouthOpenCut` ไม่ให้ตัดแหว่งริมฝีปาก, ซิงก์ `vLipPlumpBell` power `0.58`.
  - **ลิ้น 3 มิติชัดเจนทั้ง 3 โหมด & โพรงปากปิดทึบ**: ขยาย `cavityGeo` (`rx=0.025`, `ry=0.015`, ลึก `-0.024`, สี `0x2a080e`, `DoubleSide`), ย้าย `tonguePivot` ติดตรงบน `grinGroup` `(0,-0.0472,0)`, `TONGUE_LEN=0.046`, `TONGUE_Z_ROOT=Z_FACE0-0.018`, `vertexColors=false`, แลบพ้นริมฝีปากพองใหญ่ชัดเจน (`z≈0.147..0.150` ที่ `ext=1.0`) พร้อมชดเชย `lipMorph` (`fm`) ทั้ง 3 โหมด (`playful`, `seductive`, `hungry`).
- **UI, PWA (`LIFE 3D`), Lore & Core Systems**: คง PWA `LIFE 3D`, หลอดอารมณ์ซ้ายลากขึ้นลง 1–100, ปุ่มขวา 3 ปุ่มไอคอนล้วน, แผงมุมมอง+โพสท่า 2 แท็บ, ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติก 6 เฉด, Clean Capture Mode `👁️`, เนื้อเรื่องเกด×เอก + ดร.ศิระ, Multi-Character Switcher, Kajiya-Kay Hair, PBR/SSS, Shadow 4096, PMREM, Multi-Point Grounding `y = 0`, Eye Tracking.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/limbs-shoes.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
