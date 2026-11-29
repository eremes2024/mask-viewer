# Project Handoff — The Mask 3D Character Viewer

- **Repository:** `eremes2024/mask-viewer` (`https://github.com/eremes2024/mask-viewer`)
- **Branch:** `main`
- **Latest Update Summary:** `feat: upgrade visual fidelity to Phase 3 with 1024x512 Studio PMREM, 4K shadow maps, double-res procedural textures, physical sheen hair, soft ground contact AO, and Ultra/Standard real-time quality switcher`
- **Live URL (Cloudflare Pages):** `https://mask-viewer.pages.dev` (Auto-deploys on push to `main`)
- **Tech Stack:** Vanilla HTML / CSS / ES Modules + Three.js `0.187.0` (via CDN `importmap`, zero build step, 100% Procedural Code-only)
- **Working Tree Status:** สะอาด 100% พร้อม `git pull` เพื่อทำงานต่อได้ทันที

---

## 1. งานที่เสร็จแล้ว (Completed Work)

### 1.1 อัปเกรดความละเอียดภาพ แสงเงา พื้นผิว และวัสดุ PBR/SSS เข้าสู่เฟส 3 (รอบปัจจุบัน)
1. **ระบบสลับระดับคุณภาพภาพแบบเรียลไทม์ (Quality Preset: Ultra / Standard):**
   - เพิ่มปุ่มกระจกฝ้าโปร่งแสง (`.btn-quality-toggle`) ที่มุมบนขวาของหน้าจอ (`top: 12px; right: 14px`) ไม่ทับตัวละคร ไม่ทับหลอดอารมณ์ซ้าย ไม่ทับคำพูดลอย และไม่ทับเมนูด้านขวา
   - บันทึกสถานะลง `localStorage` (key: `maskViewerQuality`) เริ่มต้นที่ `"ultra"` พร้อมสลับค่าได้แบบเรียลไทม์ทันทีโดยไม่ต้องรีโหลด:
     * **โหมด Ultra:** `pixelRatio` สูงสุด 2.5, Shadow Map ขนาด 4096×4096, เปิด Anisotropic Filtering สูงสุดตามการ์ดจอ (16×) สำหรับทุก Texture, ความคมชัดแสงเงาสูงสุด
     * **โหมด Standard:** `pixelRatio` สูงสุด 1.5, Shadow Map ขนาด 1024×1024, ลด Anisotropic Filtering เหลือ 4× เพื่อประหยัดพลังงานบนโน้ตบุ๊กและการ์ดจอออนบอร์ด
     * เมื่อสลับโหมด มีการเรียก `keyLight.shadow.map.dispose()` เคลียร์หน่วยความจำเก่าทิ้งทันที
2. **ขยายความละเอียด Procedural Textures ขึ้น 2 เท่า + ระบบจัดการ Anisotropy รวมศูนย์ (`src/textures.js`):**
   - ลายเสือดาวบอดี้สูท (`createTileableLeopardTexture`): 1024×1024 พร้อม 820 rosettes และลายทอผ้ายืดระดับไมโคร (Micro-weave Elastic Grid)
   - ลายไม้หน้ากากโบราณ (`createAntiqueWoodTextures`): 1024×1024 เสี้ยนไม้ 400 เส้นและร่องแกะสลักลึกขึ้น
   - ม่านตาประกายอัญมณี (`getDetailedIrisTexture`): 1024×512 เส้นใย Crypts & Stroma 720 เส้น และวงแสง Collarette คมชัด
   - พื้นผิวเส้นผมทั้ง 2 ร่าง (`createSlickedDarkGrayStreakHairTexture` & `createRichDarkBrownHairTexture`): 1024×1024 เส้นผม 900+ เส้นพร้อม bumpMap มิติชัด
   - แผนที่กายวิภาคใบหน้า, รอยสิว, ขนแขน-ขา-รักแร้-ขนลับ: 1024×1024 ไล่เฉดสีนุ่มนวลไร้แถบสี (Zero Banding)
   - ผิวไมโครเกรน (`createSkinMicroGrainTexture`): 256×256 รูขุมขนละเอียด
   - แท่นเวทีด้านบน (`stageTopTex`): 1024×1024 ไล่เฉดสปอตไลต์นุ่มนวล
   - ฟังก์ชันรวมศูนย์ `registerProceduralTexture(tex)` และ `updateAllTexturesAnisotropy(aniso)` จัดการ Texture ทุกชิ้นในระบบอัตโนมัติ
3. **อัปเกรด Studio PMREM Environment, แสงเงา และเงาสัมผัสพื้น (Soft Ground Contact AO, `app.js`):**
   - ขยาย Procedural Studio Environment Map จาก 512×256 เป็น 1024×512 พร้อมแถบไฟ Softbox และ Specular Strip Cards สำหรับไฮไลต์ส้นสูงทอง ลิปสติก และชุด
   - จูนค่าแสงเงา `keyLight`: `shadow.bias = -0.0001`, `shadow.normalBias = 0.015`, `shadow.radius = 1.6` ขจัด Shadow Acne และรอยต่อลอย
   - เพิ่มแผ่นเงาสัมผัสพื้นนุ่มนวล (`contactShadowMesh`, $y = 0.0012$, `renderOrder: 1`, `depthWrite: false`) วิ่งตามตำแหน่ง XZ ของตัวละคร ช่วยให้เท้าและรองเท้าดูมีน้ำหนักแนบพื้นเวที
4. **ขัดเกลาวัสดุเส้นผม PBR/SSS และคงความด้านสนิทของหน้ากากยางเขียว:**
   - อัปเกรด `normalHairMat` ให้เป็น `MeshPhysicalMaterial` พร้อม Sheen สีเทาเงิน (`sheen: 0.45`, `clearcoat: 0.22`) และ `maskHairMat` มี Sheen สีน้ำตาลทองอบอุ่น (`sheen: 0.55`, `clearcoat: 0.28`) ไม่สะท้อนแข็งแบบพลาสติก
   - คงความ Strict Ultra-Matte 100% ของหน้ากากยางสีเขียว (ตัด Direct & Indirect Specular เป็น 0.00 สนิท) คมชัดที่แนวกรามไม่มีสีเขียวล้นลงคอ

### 1.2 โครงสร้างการเคลื่อนไหว ท่าทาง และทรงผมจากรอบก่อน (คงไว้ 100%)
- ท่าเดิน Forward Catwalk (`pose_walk`) เดินไปข้างหน้าตามหลักชีวกลศาสตร์ ไม่ Moonwalk
- ท่านั่งยองเต็มรูปแบบ (`pose_sit` - Deep Squat) เท้าแนบพื้น $y = 0$ พร้อมป้ายและบทพูด "นั่งยอง"
- เป้าชุด Leotard Crotch Gusset เชื่อมต่อเป็นชิ้นเดียวไม่แยกกลาง
- การตรึงก้นกบ (Coccyx Rigging) ขจัดติ่งเนื้อ/หางในท่า `pose_puppy`
- ท่าแอ่นโค้งแบบนางแบบ (`pose_puppy`) ฝ่ามือคว่ำราบพื้น $y = 0$ ปลายนิ้วชี้ตรงไปข้างหน้า เงยหน้ามองตรง
- การเติบโต/หดเก็บของทรงผมร่างหน้ากากแบบ Synchronized พร้อมกันเป็นชุดเดียว

---

## 2. โครงสร้างไฟล์และจำนวนบรรทัดล่าสุด

| ไฟล์ | จำนวนบรรทัด | หน้าที่หลัก |
| :--- | :---: | :--- |
| `src/config.js` | `243` | ค่าคงที่ตัวละคร, สรีระ, state, `getMannequin()` |
| `src/textures.js` | `1,028` | Procedural Textures 2X Resolution (1024x1024), Anisotropy Manager |
| `src/body-sdf.js` | `3,195` | High-Res SDF, Crotch Gusset, Coccyx Rigging, aDqsWeight |
| `src/head-hair.js` | `1,985` | ศีรษะ `192x136`, โพรงปาก, ผมสวิงฟิสิกส์, หน้ากาก Ultra-Matte |
| `src/limbs-shoes.js` | `1,442` | โครงกระดูก 5 นิ้ว (`SkinnedMesh`), รองเท้าอัปเกรดเซ็กเมนต์ |
| `src/story.js` | `817` | ฉากละครตอนที่ 1-2 พร้อม UI รายการฉาก |
| `src/animation.js` | `1,820` | Poses, Walk Gait Cycle, Deep Squat, Hair Sync |
| `app.js` | `1,961` | 1024x512 PMREM, 4K Shadow, Contact AO, Quality Presets, Stage |
| `index.html` | `147` | โครงสร้างหน้าเว็บ, Drawers, ปุ่มสลับคุณภาพ Ultra/Standard |
| `style.css` | `1,304` | HUD Responsive, ปุ่ม Ultra/Standard, Drawers แคบชิดขวา |
| `responses.json` | `1,245` | คลังบทพูดโต้ตอบทุกอารมณ์ |

---

## 3. ขั้นตอนการตรวจสอบและพัฒนาต่อ (Next Steps)

1. ทุกไฟล์ผ่านการตรวจสอบ語法ด้วย `node --check app.js src/*.js` ครบถ้วน 100%
2. ผ่านการตรวจสอบความละเอียด Texture ทุกชิ้น (1024×1024 / 1024×512 / 256×256) และ Anisotropy Registry
3. ผ่านการตรวจสอบการทำงานของสลับโหมด Ultra / Standard และการจัดการ Shadow Map
4. ระบบพร้อม Deploy ไปยัง Cloudflare Pages โดยอัตโนมัติเมื่อ push ขึ้น branch `main`
