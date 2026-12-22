# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- `src/rig-adapter.js`: Fixed arm transition corridor IK pole/nape-arc (`confident_hips <-> model_stretch` both ways), aligned `kneeling_arch` feet/knees/shins/hands to floor (`y=0`), and fixed dead-code `kneelSkirtPushV3` vertex-shader guard + rear/side skirt clearance so buttocks/stockings/underwear do not clip through the skirt.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`).
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
