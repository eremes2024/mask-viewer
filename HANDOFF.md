# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Body Proportions & Anatomy Refined (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **หน้าอก (ไร้การบีบและไม่ใหญ่เกิน)**: ร่างหน้ากากปรับเป็นคัพ C/D หยดน้ำกระชับ (`bustSize=0.046`, `bustY=1.124`, `bustDroop=0.14`, `bCx=0.060`, คลาย `smax`/`cleavGap` เป็น Soft Natural Sternum Valley + เพิ่ม `kRibBlend` เชื่อมซี่โครงเนียนคงรูปแม้ยกแขน `pose_glam`); ร่างปกติคัพ B หยดน้ำโค้งมน (`bustSize=0.028`, `bustY=1.116`, `bCx=0.053`); ซิงก์ `apexNormR`/`apexMaskR`/`nippleGeo`/`pastiesGeo` แนบสนิท 100%.
  - **น่องเรียวโค้งนุ่ม (ลดความปูด ~20–25%)**: ปรับ `spRBack` (`0.0525*legS`), `spROut`/`spRIn` และ `spLegCz` (`-0.0065/-0.0045`) ให้น่องเรียวโค้งต่อเนื่องจากข้อพับเข่าสู่เอ็นร้อยหวายและข้อเท้าไร้ก้อนปูดและไม่คอดหักมุม.
  - **สมดุลไหล่-เอว-สะโพก-ก้น**: คอทรงกระบอกเพรียว (`dNeck` `r1=0.0365`, `r2=0.0335`, รอยต่อ Head–Neck `0.013 มม.`), บ่าลาดเชื่อมโดมหัวไหล่มนไร้รอยบาก (`dTrap`/`dDeltoid`), ไหล่ร่างหน้ากาก `shoulderExtend=0.011`, เอว-สะโพก-ก้นไหลลื่น (`lowerHipX=0.148/0.178`, `dGlute` ลดความยื่นเป็นชั้น ~10%), คง `dSolidCore` ไร้รูทะลุ, A-Pose Leg Bind Pose, ข้อมือ 0.00 มม. และกันชนมือ-สะโพกใน `src/animation.js`.
- **Head, Skull, Jawline, Green Mask Border & Hair (`src/config.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`, `src/animation.js`)**:
  - `HEAD_SCALE_NORM=1.015` (~1:7.05) / `HEAD_SCALE_MASK=1.090` (~1:7.42), กะโหลกและท้ายทอยกระชับสมส่วน (`occiputBase=0.0890/0.0880`, โค้งเก็บเข้าท้ายทอยตั้งแต่ `y=0.010` ไร้สันขั้นหลังใบหู), กรอบหน้า-กราม-คางผู้หญิงทรง Oval-V ละมุน (`rxBase=0.0716/0.0708`, `jawOvalTaper` เรียวรับคางมน, มุมข้างลาด ~27° ใต้ติ่งหู, ใต้คางตึงกระชับ, รอยต่อ Head-Neck แนบสนิท).
  - **ขอบหน้ากากยางสีเขียว C2 เส้นเดียว (`evalMaskBorderDist` ซิงก์ Per-Pixel GLSL + `cranialShell` + `woodenMask`)**: คลุมถึงครึ่งใต้คาง (`z=0.058, y=-0.091`) ไม่ล้นถึงคอ 100%, เฉียงขึ้นเส้นเดียวคมเรียบตามแนวใต้กรามเข้าฐานใบหูสีเขียว (`visible=true`) และยกเก็บเข้าไรผมหลังใบหูไร้ติ่งสีเขียวห้อย.
  - **ทรงผมทั้ง 2 ร่างแนบกะโหลกกระชับ**: โดมผม `crownRadius=0.1328/0.1324` พร้อม `napeHug` แนบท้ายทอยทั้ง 2 ร่าง, หางม้าและปอยข้างหูร่างปกติเรียวสวย (ไม่ตัดเฉียงกลางแก้ม), หน้าม้าปัดข้าง + มวยผมต่ำร่างหน้ากากกระชับเรียบหรู (`lowBunMesh r=0.043` ที่ `z=-0.084`), คิ้วร่างปกติคมละมุน (ซ่อน 100% ร่างหน้ากาก), ดวงตาอัลมอนด์และริมฝีปาก Cupid's Bow ซิงก์ Per-Pixel Lip SDF.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
