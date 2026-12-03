# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Refined (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **หน้าอก (ไร้การบีบและไม่ใหญ่เกิน)**: ร่างหน้ากากปรับเป็นคัพ C/D หยดน้ำกระชับ (`bustSize=0.046`, `bustY=1.124`, `bustDroop=0.14`, `bCx=0.060`, คลาย `smax`/`cleavGap` เป็น Soft Natural Sternum Valley + เพิ่ม `kRibBlend` เชื่อมซี่โครงเนียนคงรูปแม้ยกแขน `pose_glam`); ร่างปกติคัพ B หยดน้ำโค้งมน (`bustSize=0.028`, `bustY=1.116`, `bCx=0.053`); ซิงก์ `apexNormR`/`apexMaskR`/`nippleGeo`/`pastiesGeo` แนบสนิท 100%.
  - **น่องเรียวโค้งนุ่ม (ลดความปูด ~20–25%)**: ปรับ `spRBack` (`0.0525*legS`), `spROut`/`spRIn` และ `spLegCz` (`-0.0065/-0.0045`) ให้น่องเรียวโค้งต่อเนื่องจากข้อพับเข่าสู่เอ็นร้อยหวายและข้อเท้าไร้ก้อนปูดและไม่คอดหักมุม.
  - **สมดุลไหล่-เอว-สะโพก-ก้น**: คอทรงกระบอกเพรียว (`dNeck` `r1=0.0365`, `r2=0.0335`, รอยต่อ Head–Neck `0.013 มม.`), บ่าลาดเชื่อมโดมหัวไหล่มนไร้รอยบาก (`dTrap`/`dDeltoid`), ไหล่ร่างหน้ากาก `shoulderExtend=0.011`, เอว-สะโพก-ก้นไหลลื่น (`lowerHipX=0.148/0.178`, `dGlute` ลดความยื่นเป็นชั้น ~10%), คง `dSolidCore` ไร้รูทะลุ, A-Pose Leg Bind Pose, ข้อมือ 0.00 มม. และกันชนมือ-สะโพกใน `src/animation.js`.
- **Head, Skull, Facial Anatomy & Ears (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`)**:
  - **กะโหลก-ท้ายทอย-ใต้คางเรียบเนียน 100%**: ลดความลึกท้ายทอย ~23% (`occiputBase=0.0735/0.0725`, `zC=-0.003`, หน้า:ลึก ≈ `1:1.18`), ขยาย `evalNeckFoldSpan` (`24–36 มม.`) ลบการบิดแกน `y` ใต้คาง และขยาย `applySelectiveTaubinSmoothing` คลุมพื้นใต้คาง-ใต้กรามจนถึง `NV-4` กำจัดรอยพับสามเหลี่ยมใต้คาง 100% โดยคงรอยต่อ Skinned Head-Neck (`neckBindSeamY=1.334`) แนบสนิท 0.00 มม.
  - **หน้ากากยางสีเขียวคลุมทั้งศีรษะ 360° Per-Pixel C2 (`evalMaskBorderDist` ซิงก์ `faceMat` + `cranialShell` + `woodenMask`)**: คลุมใบหน้า + หน้าผากไร้คิ้ว 100% + ใบหู + กะโหลก + หลังใบหู + ท้ายทอยใต้ผมทั้งหมด ส่วนสีเนื้อคือท่อลำคอเท่านั้น, คำนวณขอบ Per-Pixel จาก `az = atan(abs(p.x), p.z)` + `rSub` พร้อม `aaBorder = max(fwidth(...), 0.0008)` คมเรียบไร้ฟันเลื่อยและไร้ติ่งหยดใต้คาง.
  - **เครื่องหน้า & ใบหู 3 มิติกะทัดรัดตั้งตรง + ขาแว่น**: ปลายจมูกมนละมุนไม่แหลม (`noseTipZ=0.1145/0.1142`, `tipDome=0.0021/0.0020`), ริมฝีปากกระจับ Cupid's Bow รับเส้น E-Line ธรรมชาติไม่ยื่นจะงอย (ซิงก์ Per-Pixel Lip SDF + ลดไฮไลต์พลาสติก), ดวงตาอัลมอนด์สาวเอเชียสดใสไม่ปรือง่วง (`upperH=0.0067/0.0064`, `irisCapGeo=0.48`), ใบหู 3 มิติกะทัดรัดตั้งตรง (`ry=0.0220`, `rx=0.0062`, เอียง ~8.5°, `earY=0.0025`, `earZ=-0.0035`) และขาแว่นตาเด็กเนิร์ด (`templeL`/`templeR`) พาดยอดใบหูพอดี 100%.
  - **ทรงผมทั้ง 2 ร่างไร้ขั้นฟันปลา, เปลือก `cranialShell` และลำดับจางหางม้า (`src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`)**:
    * **ไรผม C2 เส้นเดียวทั้ง 2 ร่าง**: `createNormalPonytailCapGeometry` + `createNormalFaceFramingStrandGeometry` และ `createMaskFullCoverageCapGeometry` + `createMaskSideSweptBangsGeometry` + `createMaskCurvedSideLockGeometry` เป็นเส้นโค้ง C2 เรียบลื่นไร้ขั้นเหลี่ยมเหนือขมับ ไร้แผ่นผมข้างแตกยื่น เผยใบหูสีเขียวเต็มใบ, `lowBunGroup` (`z=-0.072`) แนบท้ายทอย, ลดเงาพลาสติกทั้ง 2 ร่าง (`normalHairMat roughness=0.54`, `maskHairMat roughness=0.46`).
    * **`cranialShell` & ลำดับสวมหน้ากากไม้-หางม้า**: `evalCranialShellSurface` แนบกะโหลกจริง (`radius=0.1292`), แยก `ponytailMat` + `uPonyFade` คง `ponytailGroup.scale=1.0` ตลอด โดยไม้งอกปิดท้ายทอยก่อนถึงหางม้า (`shellWoodGrow < 0.78`) แล้วไล่จางหางม้าโปร่งแสงพร้อมประกายเขียวมรกต (`tt: 3.45..4.85`) และปรากฏคืนแบบโปร่งแสงตอนถอดหน้ากาก.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
