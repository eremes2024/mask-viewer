# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ (ยกเว้นเมื่อผู้ใช้สั่งอนุญาตเฉพาะงาน), ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- **Camera Inspection Presets & Clean Capture Mode (`index.html`, `style.css`, `app.js`)**:
  - `camera.near = 0.03`, `controls.minDistance = 0.22`, `controls.maxPolarAngle = Math.PI * 0.72`, คลัมป์ `camera.position.y >= 0.04`, เคลื่อนกล้องนุ่มนวล (`camPresetAnim`) และยกเลิกเมื่อผู้ใช้ลากหมุนเอง.
  - ระบบ 2 แกน (**7 องศา** × **12 จุดซูม**) คำนวณ target จาก World Position จริงของ Skeleton พร้อมปุ่มมุมบนขวา `.top-right-tools` (`✨ Ultra`, `📷 มุม`, `👁️` Clean Capture Mode).
- **Turnaround Reference Body Proportions & Deep Charcoal Satin Catsuit (`src/config.js`, `src/body-sdf.js`, `src/animation.js`)**:
  - **บ่า-หัวไหล่ลาดและแขนมีส่วนโค้งกล้ามเนื้อ**: `shoulder` (`±0.048, 0.148`), `upperArm` (`±0.077, -0.030`), `dTrap`/`dDeltoid` ลาดเฉียง, `spArmRPerp`/`spArmRZ` โค้งกล้ามเนื้อธรรมชาติสู่ข้อมือ 0.00 มม., แขนพักร่างหน้ากากพ้นสะโพก (`1.83–2.29 ซม.`).
  - **หน้าอกทรงหยดน้ำ/ลูกแพร์**: ร่างปกติ (`bustSize = 0.023`) เชื่อมซี่โครงนุ่ม; ร่างหน้ากาก (`bustSize = 0.058`) ครึ่งบนลาดสโลป 60–65% อิ่มถ่วงครึ่งล่างพร้อม Inframammary Fold และร่องอกธรรมชาติ.
  - **สะโพก-ก้น-ต้นขา-เข่า-น่องสมส่วน + ร่องใต้ก้น**: ร่างหน้ากาก (`lowerHipX = 0.182`, `thighOuter = 0.108`, `legScale = 1.15`, `maxHipX ≈ 204 มม.`) รับกับเข่า-น่องโค้ง, แก้มก้นกลมเด้งพร้อม Subgluteal Fold, `BIND_LEG_Z = 0.074` (`bridgedTris = 0`, `pelvicBoundaryEdges = 0`), `idleLegZ = lerp(-0.062, -0.022, m)`, `aDqsWeight ≈ 0.38` ข้างสะโพก, แกนเชิงกรานทึบ `dSolidCore`.
  - **Full Catsuit สีดำชาร์โคลซาติน**: `vec3(0.024, 0.026, 0.032)`, `roughness = 0.24`, `metalness = 0.06`, `clearcoat = 0.60`, `USE_SHEEN` โทนสเลตเย็น `vec3(0.26, 0.29, 0.36)` ครบทั้ง 3 วัสดุ Catsuit.
- **Turnaround Head, Green Rubber-Coated Ears & Hair (`src/head-sculpt.js`, `src/head-geo.js`, `src/head-hair.js`, `src/animation.js`, `app.js`)**:
  - **ใบหูเคลือบยางสีเขียวเต็มใบและเห็นชัดทุกมุม**: แสดง `earL`/`earR` ตลอดทั้ง 2 ร่าง, `faceMat` ปล่อยผ่าน `jawMaskGate = 1.0` บนเมชใบหู (`isMainHeadMesh < 0.5`, `vLocalMaskFactor = 1.0`) พร้อมเงา AO สีเขียวในแอ่ง Concha/Helix, ซิงก์คลื่น `state.maskPeelPhi = infuseP * 1.32 - 0.10` กับ `cranialShell` ตอนสวมหน้ากาก, ไร้คิ้วในร่างหน้ากาก 100%, และจบคมใต้แนวกรามไร้สีเขียวล้นลงลำคอ (`neckGreenSpillVerts = 0`, `shellSpillCount = 0`).
  - **ผมร่างหน้ากากทัดโอบเหนือ/หลังใบหู**: `createMaskFullCoverageCapGeometry` (`earCoverWeight = 0.0`, โค้งเหนือหู `az = 1.32..2.04`) และ `sideLockConfigs` (อยู่เหนือ `y >= 0.018` และหลัง `z <= -0.036`) เปิดเผยใบหูสีเขียวครบทุกมุม (`capVertsCoveringEar = 0`, `lockVertsCoveringEarCenter = 0`) พร้อมคงหน้าม้าปัดข้าง มวยผมต่ำ กระหม่อมปิดทึบ และ Magic Hair Dissolve.
  - **โครงหน้า แนวกราม 90° และสัดส่วนกะโหลก**: `HEAD_SCALE_NORM = 0.955` / `HEAD_SCALE_MASK = 1.02`, `jawLineCurveFn` ลาดชัด `31.82°` + `evalNeckFoldSpan` กระชับ (`17.5–22.5 มม.`, มุมคอ-คาง ~115°), เพิ่มความลึกท้ายทอย `occiputBase`, โหนกแก้มรูปไข่-หัวใจ, จมูกโค้งมน, ตาอัลมอนด์เปิดสดใส (น้ำตาล -> เขียวมรกต), และ Skinned Head-Neck Seam แนบสนิททุกการหมุนหัว (`maxSeamErrAcrossRotations = 0.0076 มม.`).
  - **ผมหางม้าร่างปกติพริ้วธรรมชาติ**: ไรผมโค้งรับขมับ-ใบหู-ท้ายทอย (`createNormalPonytailCapGeometry`), ช่อหางม้าลอน S-Wave Cascade (`createHighPonytailGeometry`) พร้อมยางรัดและโคนกระชับแนบเนียน.
- **ระบบเดิมที่ผ่านการอนุมัติและคงไว้ 100%**:
  - ลายเสือดาวใช้ `vSuitPos`, ขนลับ/ขนร่างกายร่างปกติ, C2 Pillow Lips + ลิปสติก Real-time, เท้าเปล่า 5 นิ้ว, เฟส 3 (Ultra/Standard, Textures 1024px, PMREM, Shadow 4096), กล้อง 360°, Eye Tracking, ท่าโพส 4 ท่า (Multi-Point Grounding y = 0), Mood 1-100, เมนูชุด, ฉากละคร และ Multi-Character Switcher.

## Active Files
- `src/head-sculpt.js`, `src/head-hair.js`, `src/animation.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ว่าง (เสร็จสิ้น Batch 2/2 ปรับโครงหน้า แนวกราม 90° ใบหูเคลือบหน้ากากสีเขียว และทรงผมทั้ง 2 ร่างตรงภาพต้นแบบ ตรวจสอบครบใน Node และ push ขึ้น `main` แล้ว)
