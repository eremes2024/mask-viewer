# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Stacked left HUD rail vertically (`แคปภาพ -> อัดคลิป -> 6 มุม -> 360° -> กรอบจอ`), moved `✋ ดึงจัดท่า` (`#btn-inspect-skeleton`) into Pose bottom bar, and removed `ซ่อนตา` completely.
- Converted Inspect & Camera drawer into clothing-style 3D-to-2D projected callout pins with SVG leader lines (Focus left, Angles right, compact material tools + infinite continuous 360° orbit toggle `🔄 หมุน 360°` <-> `⏹️ หยุดหมุน` that never stops on drag/click/preset).

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`).
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
