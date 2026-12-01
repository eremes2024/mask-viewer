# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ, ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างตัวละคร/สัดส่วนที่โอเคแล้ว: รูปทรงกะโหลก ศีรษะ สัดส่วนใบหน้า โครงตาอัลมอนด์ หุ้มเปลือกตารอบเบ้าตา สันกรามมนุษย์ผู้หญิง ริมฝีปากอวบอิ่ม 3D, การเกลี่ยพื้นผิว Cranium Lookup Grid, ขนคิ้วธรรมชาติ Natural Eyebrow Texture & Ribbon Mesh (Transparent & DepthWrite Fix), โทนสีคิ้วธรรมชาติ (_browColNorm 0x3a2a24), การเกลี่ยความเนียนพื้นผิวหน้ากาก Taubin Smoothing 14 passes, Per-Pixel Lip SDF & Satin-Rubber Face Shader, ลิปสติกเชื่อมโยงสีและ Sheen สู่ Shader แบบ Real-time, Cranial Mask Cutouts & Satin-Rubber Material Sync, ทรงผมหมวกปิดกระหม่อมมิด (Closed Pole Hair Cap, Smooth Bangs & Side Locks)
- ระบบโต้ตอบที่ผ่านแล้ว: กล้อง 360°, ดวงตามองตาม, Mood 1-100 จาก `responses.json`, HUD, Character Switcher

## Active Files
- `src/animation.js`, `app.js`, `src/head-hair.js`, `src/head-sculpt.js`, `src/head-geo.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ปรับปรุงการจัดการ transparent และ depthWrite ของ browMat ใน src/animation.js ให้รองรับ alpha texture ของคิ้วธรรมชาติอย่างไร้ depth artifact
