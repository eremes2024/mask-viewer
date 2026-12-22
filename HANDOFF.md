# HANDOFF — eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Upgraded Put-On Hand IK with Dynamic Surface-Tangent head-ellipsoid contact (0.012–0.018m clearance, 3-point wrist/palm/fingertip anti-penetration + post-damp guard), prying micro-oscillation, behind-ear chasing, and strict `cf_J_Shoulder_L/R` rest lock (`src/rig-adapter.js`, `src/transform-controller.js`).
- Redesigned Take-Off (~10.5s, zero spin) into 5-phase Orange-Peel Dual-Flap peel: nape reach -> organic asymmetric dual-flap rubber peel (`DualRubberPeelProp`) + back-to-front skin/eye reveal & After-hair fade (`src/material-tuner.js`) -> front single-sheet merge -> Rubber-to-Wood morph + gentle sparkle revert -> Before Idle.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `lab_skeptic`, `lab_phone`, `lab_tease`, `mask_shock`, `mask_reveal`, `flash_startled`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`) + ROM Inspector (`#btn-rom-inspector`).
- Expressions: 7 floating facial presets (`normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`) + 6 story pose expressions + mood 1–100 (`responses.json`).
- Scenes & Story: `studio` (default) / `night_lab` + 1-shot Camera Flash + 4-scene Story Player (`#btn-story-drawer`).

## 4. Next Open Task
- None
