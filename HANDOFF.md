# HANDOFF: eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Upgraded 6 core pose/grounding systems in `src/rig-adapter.js` (and tagged `// [LOCKED: ELBOW_STANDARD]` in `src/material-tuner.js` & `src/rig-adapter.js` untouched): (1) Exact visible-mesh stage grounding (`stageTopY = 0.000`, eliminated +11.4 cm toe-bone float); (2) `shy_cover` grazing clearance (`1.1–1.4 cm` bust & pelvis); (3) `confident_hips` true Spine01 waist contour contact (`0.4–0.8 cm`, elbows 13 cm below shoulders); (4) Shoulder-Centered Spherical Transition Engine (`r <= 0.95*armLen`, `>= 25°` pole separation, HS2 twist-chain) + graceful `model_stretch` (`elbL = 21.5°–21.7°`); (5) Pose-Aware Ponytail Drape & Torso Capsule Clamp (`0` penetration, `+14.1 cm` clear) + `+20°` kneeling head lift (`headFwdZ = 0.98`); (6) 120-frame stability `0.000000`.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js` — `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js` — `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- **Active (`characters.json`):** `student_01` — เกด (Student 01) | `responsesKey`: `nerd` | `targetHeight`: `1.65 m`
  - `normalModel`: `models/kead_before.glb` (14 MB, flat sneakers) | `maskModel`: `models/kead_after.glb` (22 MB, high heels)
- **Poses (`data-pose-mode`):** `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode (`#btn-walk-mode`)
- **Touch Reactions (`triggerReaction`):** `touch_head`, `touch_body`
- **Expressions (`EXPRESSION_OPTIONS`):** `normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`

## 4. Next Open Task
- Pending user visual verification on Cloudflare Pages of all 6 fixes (grounding, `shy_cover`, `confident_hips`, spherical arm transitions + `model_stretch`, ponytail drape + kneeling head lift) on both `before` and `after`.
