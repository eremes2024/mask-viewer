# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Refined (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **หน้าอก (ไร้การบีบและไม่ใหญ่เกิน)**: ร่างหน้ากากปรับเป็นคัพ C/D หยดน้ำกระชับ (`bustSize=0.046`, `bustY=1.124`, `bustDroop=0.14`, `bCx=0.060`, คลาย `smax`/`cleavGap` เป็น Soft Natural Sternum Valley + เพิ่ม `kRibBlend` เชื่อมซี่โครงเนียนคงรูปแม้ยกแขน `pose_glam`); ร่างปกติคัพ B หยดน้ำโค้งมน (`bustSize=0.028`, `bustY=1.116`, `bCx=0.053`); ซิงก์ `apexNormR`/`apexMaskR`/`nippleGeo`/`pastiesGeo` แนบสนิท 100%.
  - **น่องเรียวโค้งนุ่ม (ลดความปูด ~20–25%)**: ปรับ `spRBack` (`0.0525*legS`), `spROut`/`spRIn` และ `spLegCz` (`-0.0065/-0.0045`) ให้น่องเรียวโค้งต่อเนื่องจากข้อพับเข่าสู่เอ็นร้อยหวายและข้อเท้าไร้ก้อนปูดและไม่คอดหักมุม.
  - **สมดุลไหล่-เอว-สะโพก-ก้น-ลำคอ**: ลำคอมนุษย์หญิงสมดุลตามสัดส่วนร่างกาย (`dNeck` `r1=0.0402 -> r2=0.0368`, เอียงหน้านุ่ม ~1°, `HEAD_BONE_LOCAL_Y=0.126` ซิงก์ Bind Pose/Runtime 0.000 มม., `evalHeadAnchorOffsetY(scale)=0.008+(scale-1.0)*0.135` ให้ระยะคางถึงไหปลาร้า 6.82 ซม. [33.3%]/7.16 ซม. [32.6%] ไม่ยาวหรือสั้นเกิน), บ่าลาดเชื่อมโดมหัวไหล่มนไร้รอยบาก (`dTrap`/`dDeltoid`), ไหล่ร่างหน้ากาก `shoulderExtend=0.011`, เอว-สะโพก-ก้นไหลลื่น (`lowerHipX=0.148/0.178`, `dGlute` ลดความยื่นเป็นชั้น ~10%), คง `dSolidCore` ไร้รูทะลุ, A-Pose Leg Bind Pose, ข้อมือ 0.00 มม. และกันชนมือ-สะโพกใน `src/animation.js`.
- **Head, Skull, Neck Seam, Facial Anatomy & Ears (`src/body-sdf.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`)**:
  - **รอยต่อลำคอไร้รอยร้าวและไร้เงาซ้อน 100% (`neckBindSeamY=1.302`)**: ย้ายรอยต่อลงกลางลำคอ (ต่ำกว่าคาง 21–25 มม.), ใช้คอนทัวร์ `aNeckSeamH = posNorm.y - 1.302` ชุดเดียวกันทั้ง 2 ร่าง + ตัด `discard > 0.0014` แบบสอดหด 0.5 มม. กำจัดรอยร้าวเส้นดำในร่างหน้ากาก 100%, ตัดสามเหลี่ยมตอคอ `bodyGeo` (`y > 1.3045`) ออกจาก index buffer, คง `keyLight.shadow.normalBias=0.0055`, ปรับคอเต่า Catsuit `yCollar=1.294`.
  - **กะโหลก-ขากรรไกร-ใต้คางสัดส่วนมนุษย์จริง (`src/head-sculpt.js`)**: กะโหลกเต็มมนสมจริง (หน้าผากตั้งมน `cranBlend` เริ่มที่ `0.044`, ท้ายทอยโค้งเต็ม `occiputBase=0.0815/0.0805` ลึกหน้า-หลัง ~18.5 ซม. และเว้าเข้าคอหลังระดับติ่งหู `y=-0.018`), กรอบหน้าเรียวรูปไข่ V-Oval ไม่บวมไม่เหลี่ยม (`rxBase=0.0706/0.0698`, `jawOvalTaper=0.0365/0.0380`, `frontCheekSlim`, `gonionAngle` ละมุน, คางมนเรียว `4.3–4.4 ซม.`), แนวกราม `jawLineCurveFn` ลาดนุ่ม ~23° สู่ Gonion ใต้หู และพื้นใต้คางกระชับสะอาดมุม ~110° (`evalNeckFoldSpan=0.0175..0.0340` ไร้เหนียงและไร้รอยพับซอกคอ).
  - **หน้ากากยางสีเขียว Per-Pixel C2 ลาดเอียงขึ้นด้านเดียว (`evalMaskLineY` ซิงก์ `faceMat` + `cranialShell` + `head-sculpt`)**: `sLine = tBack^2 * (0.45 + 0.55*tBack)`, `borderY = -0.0940 + 0.0680 * sLine` โอบใต้คางและแนวกรามเรียบเนียนไร้ติ่งสีเขียวลงคอและไร้เนื้อสีผิวโผล่ใต้แก้ม ก่อนพุ่งขึ้นใต้ติ่งหูสีเขียวสู่โคนมวยผมท้ายทอย.
  - **เครื่องหน้า, โพรงปากถอยลึก & ใบหู 3 มิติ + ขาแว่น**: ดั้งและปลายจมูกเรียวคมมน, ดวงตาอัลมอนด์สดใส, ริมฝีปากกระจับ Cupid's Bow ซิงก์ `mouthY=-0.0462` + โพรงปากถอยลึกซ่อนเมื่อ `jawOpen <= 0.0018`, ใบหู 3 มิติ (`earX=0.0656`, `ry=0.0220`) และขาแว่นโค้งแนบยอดใบหูพอดี 100%.
  - **ทรงผมทั้ง 2 ร่างสมจริงด้วย Multi-Layered 3D Locks + Kajiya-Kay Anisotropic Sheen (`src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`)**:
    * **วัสดุและเท็กซ์เจอร์เส้นผม**: อัปเกรดเท็กซ์เจอร์ 4,200 เส้นละเอียดพร้อม Macro Clump Depth + ฉีด Kajiya-Kay Dual-Lobe Anisotropic Specular ลบเงากลมแบบพลาสติก/หมวกกันน็อก 100% (`clearcoat=0`, `normalHairMat roughness=0.62`, `maskHairMat roughness=0.56`).
    * **ร่างปกติ**: โดมผมมีมิติร่องช่อผมคลุมท้ายทอยเต็ม (`-0.60`), ช่อผมปัดหน้าแสกธรรมชาติและปอยกรอบหน้าเรียวอ่อนช้อย 12 ช่อ 3 มิติ (`createNormalSweptFrontLocksGeometries`) เคลียร์กรอบและขาแว่นตา 100%, หางม้าพริ้วซ้อนชั้นแกนหลัก+6 ช่อย่อย (`createHighPonytailGeometry`) ผูก `ponytailBones` และจางโปร่งแสงด้วย `uPonyFade`.
    * **ร่างหน้ากาก**: โดมผมแสกข้างลึก (`partAz=0.42`) คลุมท้ายทอยเข้ามวยต่ำ, ช่อหน้าม้าปัดข้างซาลอนและปอยกรอบหน้า 13 ช่อ 3 มิติ (`createMaskLayeredBangsGeometries`), มวยต่ำ Chignon เกลียวซาลอน 4 ชั้น (`createMaskChignonCoilGeometries` ใน `lowBunGroup` ที่ `z=-0.082`) รองรับ Back-to-Front Magic Dissolve (`uMaxPhi`) 100%.
- **UI, PWA (`LIFE 3D`), Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `manifest.webmanifest`, `icons/`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - **PWA ติดตั้งเป็นแอพจาก Chrome**: ตั้งชื่อแอพ `LIFE 3D` (`<title>`, `manifest.webmanifest`) พร้อมไอคอน Ultron (`icons/icon-192.png`, `icons/icon-512.png`, `icons/icon-512-maskable.png`, `icons/apple-touch-icon.png`).
  - **หลอดอารมณ์ซ้ายแบบลากขึ้นลงได้**: เอาอีโมชั่นเหนือหลอดอารมณ์ (`#form-badge`) ออก, คงอิโมชันอารมณ์ด้านล่าง (`#mood-emoji`), เพิ่มการลากขึ้นลงด้วยนิ้ว/เมาส์/คีย์บอร์ดบน `#mood-bar-track` (1–100) พร้อมพื้นที่สัมผัสกว้างและปุ่มจุดนำลากขนาดเล็ก.
  - **UI ฝั่งขวากะทัดรัดแบบไอคอนล้วนไม่มีข้อความ**: ปรับ `.bottom-hud` เป็น `width: auto` ชิดขวา, ปุ่ม 3 ปุ่ม (`#btn-mask`, `#btn-outfit`, `#btn-scene`) เป็นปุ่มไอคอนล้วนขนาดเท่ากัน `34×30px` (มือถือ `30×27px`) ไร้ข้อความและแถบมุมบนขวาเล็กพอดีไม่บังตัวละคร.
  - คงแผงมุมมอง+โพสท่า 2 แท็บ, ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/body-sdf.js`, `src/animation.js`, `src/textures.js`, `app.js`, `index.html`, `style.css`, `manifest.webmanifest`, `icons/`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
