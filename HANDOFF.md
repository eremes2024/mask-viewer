# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Converted Pose menu to floating left/right translucent pills (4 left + 3 right) with compact 2-button bottom bar (`🚶 เดินอิสระ` + `✕ ปิด`), Auto Zoom-Out Full-Body, and removed bottom rig status text.
- Paired `[แคปภาพ | อัดคลิป]` horizontally at top of left HUD rail (4 rows total) with per-row clearance for floating pills on ~500px windows; removed `9:16` & `window.resizeTo()`; removed wall-clock/localStorage transform persistence and cleared legacy key on startup.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode.
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
