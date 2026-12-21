# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Calibrated `kneeling_arch` torso/knee/ankle & dynamic forearm IK so knees, shins, shoes, elbows, forearms, and palms all rest flush on `stageTopY + 0.001` in both forms; fixed lazy `uKneelSkirtPush` radial-direction shader hook (surviving `tuneModelMaterials()`) for pleated buttocks coverage & tight-skirt 360° zero-notch clearance; replaced reactive hair bounce with smooth spine-aligned back ponytail drape & monotonic side locks; added De Casteljau untwisted arm corridor slerp for overhead (`model_stretch`) transitions.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`).
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
