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
  - **รอยต่อลำคอไร้เงาซ้อน 100% (`neckBindSeamY=1.334`)**: เพิ่ม `aNeckSeamH` (`vec2`) ตัด `bodySkinnedMesh` สะอาดด้วย `discard > 0.0005` ทั้ง 2 ร่าง + ตัดสามเหลี่ยมตอคอ `bodyGeo` (`y > 1.3355`) ออกจาก index buffer, ลด `keyLight.shadow.normalBias` จาก `0.024` เหลือ `0.0055` (`radius=2.2`) กำจัดเงาปื้นหยักลอยบนลำคอด้านหน้า 100%, จูน `faceMat` neck `roughness=mix(0.56,0.52,uFaceMorph)` และ `reflectivity=0.50` ตรงกับ `bodyMat` 100%.
  - **กะโหลก-กราม-ใต้คางเรียบเนียน 100%**: ลดความลึกท้ายทอย ~23% (`occiputBase=0.0735/0.0725`, `zC=-0.003`, หน้า:ลึก ≈ `1:1.18`), คลาย `submentalTight` Z-tuck (`-0.0012`) + เพิ่ม `applySelectiveTaubinSmoothing` (`14/18` รอบ) กำจัดรอยพับจีบซอกคอใต้คาง 100%, ปรับ `jawOvalTaper`/`chinRoundTaper` ให้คางและกรอบหน้าร่างปกติเป็นรูปไข่อ่อนหวานไม่แหลม.
  - **หน้ากากยางสีเขียว Per-Pixel C2 ลาดเอียงขึ้นด้านเดียว (`evalMaskLineY` ซิงก์ `faceMat` + `cranialShell` + `head-sculpt`)**: เพิ่ม `centerChinLift` (`+0.0048`) ลบติ่งสีเขียวกลางใต้คางให้ขอบหน้าโค้งเรียบเสมอกัน แล้วลาดขึ้นแบบ Strictly Monotonic Upward ผ่านแนวกราม -> ใต้ติ่งหูสีเขียว -> โคนมวยผม (`z=-0.062 -> -0.0280`), คอด้านหลังสีเนื้อ 100% และไร้คิ้วบนหน้าผากสีเขียว.
  - **เครื่องหน้า, โพรงปากถอยลึก & ใบหู 3 มิติ + ขาแว่น**: เปิดความสูงดวงตาอัลมอนด์ +12–14% ทั้ง 2 ร่าง (`yUpper=0.0072/0.0073`, `yLower=0.0042/0.0043`), ริมฝีปากกระจับ Cupid's Bow อิ่มละมุน (`cupidPeak=0.0055/0.0057`, `lowerThick=0.0066/0.0069`) + ถอย `oralInnerGroup`/`cavityMesh`/`dentalArch`/`tongueMesh` ลึก 4.6–7.8 มม. ซ่อนเมื่อ `jawOpen <= 0.0018`, ใบหู 3 มิติกะทัดรัดตั้งตรง (`ry=0.0220`) และขาแว่นพาดยอดใบหูพอดี 100%.
  - **ทรงผมทั้ง 2 ร่างทิ้งตัวรับกรอบหน้าตรงต้นฉบับ (`src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`)**:
    * **ร่างหน้ากาก (ตรง 13145_7)**: `createMaskSideSweptBangsGeometry` ปัดเฉียงลงต่ำคลุมหน้าผากบน-กลาง (`0.37 -> 0.205 -> 0.125`) พร้อม `strandWave` และวอลุ่มนุ่ม; `evalMaskCapMinNy` ดึงขมับลงรับข้างหางตาและโอบชิดเหนือใบหูสีเขียว (`0.128..0.145`) ลบช่องเขียวโล่งกว้างเหนือหู ก่อนไหลเนียนเข้าสู่ `lowBunGroup` (`z=-0.072`).
    * **ร่างปกติ (ตรง 13144_7)**: `evalNormalCapMinNy` แสกกลางลดไรผมลงธรรมชาติ (`0.36`, `partGroove=0.0030`, `frontPuff=0.0042`), ขมับโอบชิดเหนือหู (`0.135..0.160`), ท้ายทอยโค้งมนไร้มุมแหลม (`-0.46` + `napeRound`), เพิ่มปอยผมกรอบหน้าข้างขมับ (`createNormalFaceFramingStrandGeometry`) อ่อนนุ่มรับหน้าหู, เงาซาตินธรรมชาติ (`normalHairMat roughness=0.54`, `maskHairMat roughness=0.50`, `clearcoat=0.08`).
    * **`cranialShell` & ลำดับสวมหน้ากากไม้-หางม้า**: คง `evalCranialShellSurface` แนบกะโหลก (`radius=0.1292`), แยก `ponytailMat` + `uPonyFade` จางหางม้าโปร่งแสงหลังเนื้อไม้งอกปิดท้ายทอย และ Back-to-Front Hair Dissolve ตอนถอดหน้ากาก 100%.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/body-sdf.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
