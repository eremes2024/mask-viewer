# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Added shared Natural Flexible anatomical joint limits (`src/joint-limits.js`), S-curve Knee/Ankle/Wrist skinWeight sharpening (`src/joint-skinning.js`), tight 0–2 mm hard-stop self-collision across ALL modes including preset poses (`src/self-collision.js`, `src/rig-adapter.js`), and a collapsible ROM / Joint Test Inspector UI (`src/rom-inspector.js`, `index.html`, `style.css`, `app.js`).

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`) + ROM / Joint Test Inspector (`#btn-rom-inspector`).
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
