# HANDOFF: eremes2024/mask-viewer
Last Push By: Account 1

## 1. Active Rules & Ownership Lock
- Repo: `eremes2024/mask-viewer` (branch `main`, Static Web App, GLB <= 25 MB).
- Account 1 owns: `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`.
- Account 2 owns: `index.html` (keep existing IDs), `style.css`, `responses.json`.
- Option A Pose Flow: Account 2 uses existing IDs as fallback and logs new pose needs in Section 4.

## 2. Locked Specs & Approved Pose Catalog
- Active Characters: [ระบุชื่อ/ID ตัวละครที่ขึ้นเว็บแล้ว เช่น kead (Before/After 156cm)]
- Approved Poses (ใช้ใน responses.json ได้ทันที):
  - `idle_default` (ยืนพักธรรมชาติ)
  - [บัญชี 1 เพิ่มรหัสท่าที่ปั้นผ่านแล้วตรงนี้]
- Approved Expressions (ใช้ใน responses.json ได้ทันที):
  - `neutral`, `smile`, `smirk`
  - [บัญชี 1 เพิ่มรหัสสีหน้าที่ผ่านแล้วตรงนี้]

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):**
  - [รายการปรับแก้สัดส่วน/โมเดลที่ค้างอยู่]
- **Pose Requests (Account 2 ขอ → Account 1 ปั้น):**
  - ตัวอย่างรูปแบบ: `req_hand_chin` | ใช้กับร่าง: After | รายละเอียด: ยกมือขวาแตะคางเอียงคอเล็กน้อย | Fallback ปัจจุบัน: `idle_default`
- **UI Hook Requests (Account 2 วางปุ่มแล้ว → Account 1 ผูกคำสั่งใน app.js):**
  - ตัวอย่างรูปแบบ: `#btn-example` ใน `index.html` | หน้าที่ที่ต้องการ: [ระบุคำสั่ง 3D]
- **Account 2 Tasks (UI / Story):**
  - [รายการงาน UI หรือเนื้อเรื่องที่ค้างอยู่]
