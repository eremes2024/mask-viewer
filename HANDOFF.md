# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Refined (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **หน้าอก (ยกตำแหน่งและปั้นทรงหยดน้ำอิ่มสวย + ซิงก์ขอบชุด/หัวนม/แปะจุก)**: ร่างปกติคัพ B+ (`bustSize=0.034`, `bustY=1.126`, `bustDroop=0.16`, `bCx=0.051`); ร่างหน้ากากคัพ C/D+ (`bustSize=0.053`, `bustY=1.142`, `bustDroop=0.11`, `bCx=0.055`, `dUpperPole` เนินอกบนลาดต่อเนื่อง, `cleavGap=0.0030+0.0062*...`); ซิงก์ `breastL`/`breastR` และแคปซูล `±0.055, +0.092`, `findBreastApexVertex` (`1.060..1.195`), และยกขอบเกาะอกชุดลายเสือดาว `SUIT_NECKLINE_GLSL` (`yTopNorm=1.162`, `yTopMask=1.134`).
  - **บ่า-หัวไหล่มนลาด & ลบโหนกหลังบน**: ปรับ `MORPH_GROWTH.shoulderExtend=0.007`, `upperArm.position=(±0.070, -0.034, 0)`, `dTrap`/`dDeltoid` มนลาดแบบผู้หญิง, `rxs[10..12]` (`0.104/0.090`, `0.050/0.045`, `0.036`), `rxs[3..4]` (`0.78`, `0.38/0.40`), และเกลี่ย `zBacks[8..11]` รับ `chestBackZ=0.078/0.082` ลบโหนกหลังบนใต้ท้ายทอย.
  - **สะโพก-ก้น-ต้นขา-น่อง-ข้อเท้าสมส่วน & แขนท่าพัก**: อัปเดต `normalBody` (`lowerHipX=0.153`, `waistX=0.099`, `thighOuter/Back=0.084/0.085`, `armScale=0.85`, `legScale=0.94`) และ `maskBody` (`lowerHipX=0.166`, `waistX=0.102`, `thighOuter/Back=0.088/0.093`, `armScale=0.94`, `legScale=0.99`), `dGlute` (`gCx=0.063/0.056`, `gCy=0.766/0.755`, `gRx/Ry/Rz`), `ankleS=1.00/0.92`, สไปลน์ขา `spROut/In/Front/Back` ช่วงน่อง-เข่า-ต้นขาบน, คงลำคอ (`dNeck r1=0.0402/r2=0.0368`, `HEAD_BONE_LOCAL_Y=0.126`), `dSolidCore`, `BIND_LEG_Z=0.074`, ข้อมือ 0.00 มม., และปรับกันชนมือ-สะโพก (`hipHalfW=0.155..0.178`, `waistHalfW=0.104..0.108`) กับมุมแขนพัก (`±0.330` ร่างปกติ / `±0.215` ร่างหน้ากาก) ใน `src/animation.js`.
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
