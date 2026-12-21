# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Rotation-only ponytail drape (`hairBone.position` locked 100%, `edgeRatio=1.000`, `torsoPen=0`), Human Corridor + Lateral-Arc Arm Transition Engine (0 head/torso clip, 0 reverse elbow flip), redesigned `model_stretch`, firm `-2mm` grounding + sharp contact shadow.
- Floating translucent bottom Pose Dock with Full-Body auto zoom-out, Left-Dock Aspect Ratio Frame Switcher (`full/16:9/9:16/4:3/1:1` + PWA `window.resizeTo`), removed Wake Lock, and `Date.now()` + `localStorage` wall-clock transformation persistence.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode.
- Expressions: 7 floating facial presets (`normal`, `happy`, `shy`, `tease`, `surprised`, `angry`, `sad`) + mood 1–100 (`responses.json`).

## 4. Next Open Task
- None
