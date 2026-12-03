# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Refined (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **หน้าอก (ไร้การบีบและไม่ใหญ่เกิน)**: ร่างหน้ากากปรับเป็นคัพ C/D หยดน้ำกระชับ (`bustSize=0.046`, `bustY=1.124`, `bustDroop=0.14`, `bCx=0.060`, คลาย `smax`/`cleavGap` เป็น Soft Natural Sternum Valley + เพิ่ม `kRibBlend` เชื่อมซี่โครงเนียนคงรูปแม้ยกแขน `pose_glam`); ร่างปกติคัพ B หยดน้ำโค้งมน (`bustSize=0.028`, `bustY=1.116`, `bCx=0.053`); ซิงก์ `apexNormR`/`apexMaskR`/`nippleGeo`/`pastiesGeo` แนบสนิท 100%.
  - **น่องเรียวโค้งนุ่ม (ลดความปูด ~20–25%)**: ปรับ `spRBack` (`0.0525*legS`), `spROut`/`spRIn` และ `spLegCz` (`-0.0065/-0.0045`) ให้น่องเรียวโค้งต่อเนื่องจากข้อพับเข่าสู่เอ็นร้อยหวายและข้อเท้าไร้ก้อนปูดและไม่คอดหักมุม.
  - **สมดุลไหล่-เอว-สะโพก-ก้น**: คอทรงกระบอกเพรียว (`dNeck` `r1=0.0365`, `r2=0.0335`, รอยต่อ Head–Neck `0.013 มม.`), บ่าลาดเชื่อมโดมหัวไหล่มนไร้รอยบาก (`dTrap`/`dDeltoid`), ไหล่ร่างหน้ากาก `shoulderExtend=0.011`, เอว-สะโพก-ก้นไหลลื่น (`lowerHipX=0.148/0.178`, `dGlute` ลดความยื่นเป็นชั้น ~10%), คง `dSolidCore` ไร้รูทะลุ, A-Pose Leg Bind Pose, ข้อมือ 0.00 มม. และกันชนมือ-สะโพกใน `src/animation.js`.
- **Head, Skull, Neck Seam, Facial Anatomy & Ears (`src/body-sdf.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`)**:
  - **รอยต่อลำคอไร้เงาซ้อน 100% (`neckBindSeamY=1.334`)**: ตัดสามเหลี่ยมตอคอ `bodyGeo` ที่สูงกว่า `1.3355` ออกจาก index buffer ทั้งหมด (ป้องกันตอคอทอดเงาใน Shadow Map) พร้อมคงสามเหลี่ยมคร่อมระนาบ `1.334` ครบ 100%, ลด `bodyMat` discard เหลือ `1.3345`, จูน `faceMat` neck `roughness=mix(0.56,0.52,uFaceMorph)` และ `reflectivity=0.50` ตรงกับ `bodyMat` 100%.
  - **กะโหลก-กราม-ใต้คางเรียบเนียน 100%**: ลดความลึกท้ายทอย ~23% (`occiputBase=0.0735/0.0725`, `zC=-0.003`, หน้า:ลึก ≈ `1:1.18`), ปรับ `jawLineCurveFn` + `submentalTight` Z-tuck (`-0.0038`) ให้แนวใต้คาง-กรามไหลขึ้นเนียนต่อเนื่องไร้สันหัก, ขยาย `evalNeckFoldSpan` (`24–36 มม.`) และ `applySelectiveTaubinSmoothing` (`NV-4`) กำจัดรอยพับสามเหลี่ยมใต้คาง 100%.
  - **หน้ากากยางสีเขียว Per-Pixel C2 ลาดเอียงขึ้นด้านเดียว (`evalMaskLineY` ซิงก์ `faceMat` + `cranialShell` + `head-sculpt`)**: ลาดเอียงขึ้นแบบ Strictly Monotonic Upward จากกลางใต้คาง (`z=+0.076 -> -0.1020`) -> แนวกราม -> ใต้ติ่งหูสีเขียว -> พุ่งตรงเข้าสู่โคนมวยผม (`z=-0.062 -> -0.0280`) ห้ามตกกลับลงคอด้านหลัง (คอด้านหลังสีเนื้อ 100%) และไร้ติ่งหยดใต้คางด้วย `aaBorder = max(fwidth(...), 0.0007)`.
  - **เครื่องหน้า, โพรงปากถอยลึก & ใบหู 3 มิติ + ขาแว่น**: ปลายจมูกมนละมุน (`noseTipZ=0.1145/0.1142`), ริมฝีปากกระจับ Cupid's Bow รับ E-Line + `lowerH` เต็มขอบไร้ช่องเขียว, ถอย `oralInnerGroup`/`cavityMesh`/`dentalArch`/`tongueMesh` ลึกหลังผิวริมฝีปากจริง 4.6–7.8 มม. พร้อมซ่อนเมื่อ `jawOpen <= 0.0018` กำจัดโพรงดำและเหงือกล่างทะลุริมฝีปากล่าง 100%, ดวงตาอัลมอนด์สดใส (`upperH=0.0067/0.0064`), ใบหู 3 มิติกะทัดรัดตั้งตรง (`ry=0.0220`, `earY=0.0025`, `earZ=-0.0035`) และขาแว่นพาดยอดใบหูพอดี 100%.
  - **ทรงผมทั้ง 2 ร่างไร้ขั้นฟันปลา, เปลือก `cranialShell` และลำดับจางหางม้า (`src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`)**:
    * **ไรผม C2 เรียบลื่นทั้ง 2 ร่าง**: `evalMaskCapMinNy` ไหลโค้งเนียนอ้อมเหนือใบหูลงหลังใบหูสู่โคนมวยผมไร้ขั้น 90° และ `createMaskSideSweptBangsGeometry` (`az=±1.32`) เชื่อมขอบข้างเข้า `evalMaskCapMinNy` ไร้รอยหยักขมับ; `createNormalPonytailCapGeometry` + `createNormalFaceFramingStrandGeometry` เกลี่ยท้ายทอยโค้งมน (`-0.60` + `napeRound`), `lowBunGroup` (`z=-0.072`) แนบท้ายทอย, ลดเงาพลาสติกทั้ง 2 ร่าง (`normalHairMat roughness=0.54`, `maskHairMat roughness=0.46`).
    * **`cranialShell` & ลำดับสวมหน้ากากไม้-หางม้า**: `evalCranialShellSurface` แนบกะโหลกจริง (`radius=0.1292`), แยก `ponytailMat` + `uPonyFade` คง `ponytailGroup.scale=1.0` ตลอด โดยไม้งอกปิดท้ายทอยก่อนถึงหางม้า (`shellWoodGrow < 0.78`) แล้วไล่จางหางม้าโปร่งแสงพร้อมประกายเขียวมรกต (`tt: 3.45..4.85`) และปรากฏคืนแบบโปร่งแสงตอนถอดหน้ากาก.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/body-sdf.js`, `src/head-sculpt.js`, `src/head-hair.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
