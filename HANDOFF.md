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
  - **กะโหลกและท้ายทอยสมส่วนมนุษย์จริง**: ลดความลึกท้ายทอย ~23% (`occiputBase=0.0735/0.0725`, `zC=-0.003`, `crownY=0.1245/0.1235`, หน้า:ลึก ≈ `1:1.18`), คงรอยต่อ Skinned Head-Neck (`neckBindSeamY=1.334`) แนบสนิท 0.00 มม.
  - **ขากรรไกร-กราม-คาง & ขอบหน้ากากสีเขียว C2**: กรอบหน้าทรงไข่-หัวใจสาวเอเชียละมุนทั้ง 2 ร่าง (`rxBase=0.0725/0.0715`, `jawOvalTaper=0.0360/0.0385`, `chinRoundTaper`), มุมข้างมุมกรามใต้ติ่งหู (`y≈-0.045`) ลาด ~30° ลงสู่ปลายคางมน (`chinY=-0.091`) พร้อมพื้นใต้คางยกกระชับไร้แนวตัดราบ; ขอบสีเขียว C2 เส้นเดียว (`evalMaskBorderDist` ซิงก์ `faceMat` + `cranialShell` + `woodenMask`) ปิดครึ่งใต้คาง (`z=0.058, y=-0.086`) เฉียงเข้าฐานใบหูสีเขียวไร้คิ้ว 100%.
  - **เครื่องหน้า (ตาอัลมอนด์ / จมูกมีมิติ / ปากกระจับ) & ใบหู 3 มิติ + ขาแว่น**: ดวงตาอัลมอนด์เอเชีย (`H/W≈0.32–0.34`, หางตาเชิด ~5°, สันเปลือกตาสองชั้นอ่อนๆ, `irisCapGeo=0.48`, แถบขนตา 3 มิติซิงก์ทั้ง 2 ร่าง), จมูกสันดั้งเรียว-ปลายมนเชิด-ปีกจมูก-ร่องข้างปีก-รูจมูกหยดน้ำ + Procedural AO ใน `faceMat`, ริมฝีปากกระจับ Cupid's Bow (`mouthHalfW=0.0205/0.0225`, ลดความพองร่างหน้ากาก ~22%, ซิงก์ Per-Pixel Lip SDF 100%), ใบหู 3 มิติขยับมาด้านหน้า (`earX=0.0685, earY=0.0005, earZ=-0.0045`, `rx=0.0058`, แนบกะโหลกเอียง ~11°, Rolled Helix/Antihelix/Concha/Tragus/Earlobe) และขาแว่นตาเด็กเนิร์ด (`templeL`/`templeR`) พาดยอดใบหูพอดี.
  - **ทรงผมทั้ง 2 ร่าง, เปลือก `cranialShell` และลำดับจางหางม้า (`src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`)**:
    * **ร่างหน้ากาก**: ยกเครื่อง `createMaskCurvedSideLockGeometry` เป็นผมทัดข้างขมับและช่อโอบหลังใบหูบน `evalSubdivCraniumSurface` ขอบทุกด้านกลืนเข้าโดมผมไร้สันเหลี่ยม 90° และเผยใบหูสีเขียวเต็มใบ, หน้าม้าปัดข้างแนบหน้าผากไร้สันขั้น, `lowBunGroup` ขยับแนบท้ายทอยกระชับ (`z=-0.072`), ลดเงาพลาสติก (`maskHairMat roughness=0.46, clearcoat=0.10, bumpScale=0.0032` + เส้นผมละเอียดใน `textures.js`).
    * **ร่างปกติ**: ลบติ่งดำแข็งหน้าหูเป็นปอยข้างขมับอ่อนนุ่มแนบผิวกะโหลกโค้งทัดหลังหู, ลดความเงาหมวกว่ายน้ำ (`normalHairMat roughness=0.54, clearcoat=0.08, bumpScale=0.0034`), ไรผมโค้งละมุน + โคนหางม้าซิงก์ท้ายทอยใหม่ (`z=-0.071/-0.077`).
    * **`cranialShell` & ลำดับสวมหน้ากากไม้-หางม้า**: ปรับ `evalCranialShellSurface` แนบกะโหลกจริง (`radius=0.1292` ไม่พองลูกโป่ง) พร้อมขอบท้ายทอย Per-Pixel C2 คลุมถึงไรผมหลัง (`y=-0.058`) ไร้ช่องสีเนื้อโผล่เหนือมวยผม; แยก `ponytailMat` + `uPonyFade` คง `ponytailGroup.scale=1.0` ตลอด โดยไม้งอกปิดท้ายทอยก่อนถึงหางม้า (`shellWoodGrow < 0.78`) แล้วค่อยๆ ไล่จางหางม้าโปร่งแสงพร้อมประกายเขียวมรกต (`tt: 3.45..4.85`) และปรากฏคืนแบบโปร่งแสงตอนถอดหน้ากาก.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/head-hair.js`, `src/textures.js`, `src/animation.js`, `app.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
