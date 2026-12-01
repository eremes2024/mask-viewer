# Current Project State

## Locked Rules
- Static Web App (Cloudflare Pages, branch `main`, root directory).
- ห้ามเปิดพรีวิว/แคปภาพ, ห้ามเพิ่ม Paid API, คงระบบเดิมทั้งหมด.

## Approved Specs & Preferences (ห้ามแก้ย้อนหลัง)
- โครงสร้างตัวละคร/สัดส่วนที่โอเคแล้ว: รูปทรงกะโหลก ศีรษะ สัดส่วนใบหน้า โครงตาอัลมอนด์ หุ้มเปลือกตารอบเบ้าตา สันกรามมนุษย์ผู้หญิง ริมฝีปากอวบอิ่ม 3D, การเกลี่ยพื้นผิว Cranium Lookup Grid, ขนคิ้วธรรมชาติ Natural Eyebrow Texture & Ribbon Mesh, การเกลี่ยความเนียนพื้นผิวหน้ากาก Taubin Smoothing 14 passes, Per-Pixel Lip SDF & Satin-Rubber Face Shader, Cranial Mask Cutouts ตรงกับแลนด์มาร์ก
- ระบบโต้ตอบที่ผ่านแล้ว: กล้อง 360°, ดวงตามองตาม, Mood 1-100 จาก `responses.json`, HUD, Character Switcher

## Active Files
- `src/head-hair.js`, `src/head-sculpt.js`, `src/head-geo.js`, `app.js`

## Current Focus (แก้จบแล้วลบทิ้ง)
- ปรับแต่งช่องตัดดวงตาและช่องปากบนเปลือกหน้ากาก Cranial Mask Shell ให้ตรงกับ HEAD_LANDMARKS (eyeX 0.0312 / eyeY 0.0142 / mouthY -0.0494) ป้องกันขอบเปลือกตาโผล่เหลื่อมสี
