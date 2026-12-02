# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Head, Face, Jawline & Hair Overhaul (`src/config.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`, `src/animation.js`)**:
  - **สัดส่วนศีรษะ & รอยต่อคอ**: `HEAD_SCALE_NORM=1.015` (~1:7.05) และ `HEAD_SCALE_MASK=1.090` (~1:7.42), ซิงก์ `evalBodyNeckSDF` กับลำคอทรงกระบอก (`r1=0.0365`, `r2=0.0335`), รอยต่อ Head–Neck แนบสนิท `0.013 มม.` (`<= 0.4 มม.`).
  - **กะโหลก & แนวกรามมุมข้าง**: เพิ่มความอิ่มกระหม่อม (`crownY=0.1270/0.1260`) และท้ายทอย (`occiputBase=0.1095/0.1080`), แนวกรามลาดเฉียง ~27° ไร้ขั้นตัดแนวนอนใต้ใบหู (`jawLineCurveFn` + `evalNeckFoldSpan`), พื้นใต้คางกระชับมุมคอ-คาง ~115°, ขอบยางสีเขียวจบคมใต้แนวกราม ไร้ติ่งหยดลงคอ, ใบหูสีเขียว `visible = true` และไร้คิ้ว 100% ในร่างหน้ากาก.
  - **เครื่องหน้า**: ดวงตาอัลมอนด์โตสดใสขึ้น ~16% (`16.9 × 28.2 มม.`, `makeEye` radius `0.0141`, ม่านตาใหญ่ขึ้น + dual catchlight, ปกติน้ำตาลเข้ม / หน้ากากเขียวมรกต), คิ้วร่างปกติชัดโค้งละมุน, สันจมูกเว้าอ่อนหวานปลายเชิดมน, ริมฝีปากกระจับ Cupid's Bow สมดุล (ซิงก์ `evalLipContour` กับ Per-Pixel Lip SDF 100% ไร้สีแดงรั่วข้างแก้ม).
  - **วอลุ่มทรงผม & ไอเทมใบหน้า**: ร่างปกติ (`crownRadius=0.1415`, `front/back/sidePuff`, ร่องแสกกลางอ่อนๆ, ปอยกรอบหน้า, หางม้า S-wave หนานุ่ม), ร่างหน้ากาก (`crownRadius=0.1410`, หน้าม้าปัดข้างหนานุ่ม, ผมข้างทัดเหนือ/หลังหูเผยใบหูสีเขียว, มวยผมต่ำอิ่ม `r=0.072`), ซิงก์ระยะแว่นตา (`glassesGroup`), หน้ากากราตรี, หน้ากากไม้ และ `cranialShell` ไร้การทะลุผิวหน้า.
- **Body Proportions & Anatomy Overhaul (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - คอเพรียวทรงกระบอก (`dNeck`), บ่าลาด ~19–22° (`dTrap`), หัวไหล่มน (`dDeltoid`), ไหล่ร่างหน้ากาก `shoulderExtend=0.008` (~0.88–0.89x สะโพก), เอวคอด-สะโพกแพร์-หลัง S-Curve Lumbar Lordosis (`22/26 มม.`), หน้าอกหยดน้ำคัพ B ปกติ / ยกชิดอิ่มเต็มหน้ากาก + ซิงก์ `nippleGeo`/`pastiesGeo`, ขา S-Curve น่อง Gastrocnemius (`28/34 มม.`), `dSolidCore` ไร้รูทะลุ, A-Pose Leg Bind Pose และข้อมือ 0.00 มม.
- **UI, Lore, Accessories & Core Systems (`index.html`, `style.css`, `app.js`, `responses.json`, `src/story.js`, `src/limbs-shoes.js`)**:
  - แผงมุมมอง+โพสท่า 2 แท็บด้านบนขวา, ปุ่มขวา 3 ปุ่ม (`#btn-mask` อิโมชันล้วน + `#btn-outfit` + `#btn-scene`), ปุ่มเสื้อผ้าลอย 7 จุด + ลิปสติกวงกลมสี 6 เฉด (`uLipGloss`), หลอดอารมณ์ไร้พื้นหลัง, Clean Capture Mode `👁️`, สามี–ภรรยา **เกด × เอก** + **ดร.ศิระ** (2 ตอน), แหวนแต่งงาน, หน้ากากราตรี, กฎแว่นตาข้าม 2 ร่าง, Full Catsuit, แปะจุก, กกน.ใส, ถุงน่อง, เฟส 3 (Ultra/Standard, Shadow 4096, PMREM), Multi-Point Grounding `y = 0`, Eye Tracking และ Mood 1-100.

## Active Files
- `src/config.js`, `src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `app.js`, `src/animation.js`, `HANDOFF.md`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง
