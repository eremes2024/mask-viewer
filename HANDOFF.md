# HANDOFF: eremes2024/mask-viewer
Last Push By: Account 1

## 1. Active Rules & Ownership Lock
- Repo: `eremes2024/mask-viewer` (branch `main`, Static Web App, GLB <= 25 MB).
- Account 1 owns: `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `HANDOFF.md`.
- Account 2 owns: `index.html` (keep existing IDs), `style.css`, `responses.json`, `HANDOFF.md`.
- Option A Pose Flow: Account 2 uses existing IDs from Section 2 as fallback and logs new pose/hook needs in Section 4.

## 2. Locked Specs & Approved Pose Catalog
- **Active Character (`characters.json`):**
  - `student_01` — เกด (Student 01) | `responsesKey`: `nerd` | `targetHeight`: `1.65` m | `normalModel`: `models/kead_before.glb` (14 MB) | `maskModel`: `models/kead_after.glb` (22 MB)
  - Other GLBs in `models/` (unreferenced in `characters.json`): `models/student_01.glb` (14 MB), `models/student_01_mask.glb` (12 MB)
- **Approved Poses (`data-pose-mode` / `SAFE_POSE_PRESETS` in `src/rig-adapter.js`):**
  - `idle`, `pose_hip`, `pose_wave`, `pose_sway`, `rest` (inspection only)
- **Touch Reactions (`triggerReaction(zone)`):** `touch_head`, `touch_body`
- **Approved Expressions (`EXPRESSION_OPTIONS` in `src/expression-controller.js`):**
  - `normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`
- **Anatomical Elbow Sculpting, Joint Limits, 3D Hand IK & Compact Pose Handles (`src/material-tuner.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `style.css`):**
  - **Hybrid DQS-LBS + Anatomical Elbow Sculpting (`dqs-hybrid-v2`, `uDqsWeight = 0.57`):** Shared `elbowSculptUniforms` (`uElbowBendL/R`, per-GLB auto-computed bind-space pivots/axes, live post-skinning outer bisector & tangent axes) applied identically to `o_body_cf.001`, `o_panst_a`, skinned clothing, and Inspect clay (`o_head`, hair, eyes, eyelashes, glasses, `glb-green-rubber-mask-jawcut-v12`, `Barefoot_Flat` morphs, and Slow Morph clipping planes untouched).
    - **Outer Olecranon Tip:** Narrow cone (`pow 4.5`) activating past `~42°` for a soft-crisp bony ridge (`+2.6–3.3 mm` at `90°–120°`) with analytical normal gradient.
    - **Inner Cubital V-Crease + Warm Micro-AO:** Narrow V-fold (`pow 4.0`) + flanking fullness + `>112°` tangential soft-tissue anti-intersection (zero self-intersection up to `140°`); `o_body_cf.001` fragment warm Crease Micro-AO (`~13%` max at `120°+`).
  - **Master `ANATOMICAL_JOINT_LIMITS` & Auto-Follow Secondary Bones (`src/rig-adapter.js`, `src/self-collision.js`):**
    - Strict 1-DOF Hinges: Elbow `cf_J_ArmLow01_L/R` `[0°, 140°]` (user drag `0°–135°`, Self-Collision `[0°, 138°]`), Knee `cf_J_LegLow01_L/R` `[0°, 138°]`.
    - Wrist `cf_J_Hand_L/R`: `±70°` flex/ext, `±25°` ulnar/radial, `±85°` forearm twist distributed 4-stage (`0% ArmLow01_s -> 45% ArmLow02_dam -> 78% Hand_Wrist_dam -> 100% Hand`).
    - Clavicle `cf_J_Shoulder_L/R`: never depresses (`0°` when lowered, `<= 10°` max upward lift); all fingers 100% locked at `restQuaternion`.
    - **3D Camera-Plane 2-Bone Hand IK (`solveInteractiveHandIK`):** Dragging `handL/R` solves analytical 2-Bone Arm IK in camera plane with back-downward-outward Pole Vector + Upper-Arm Roll Coupling (`ArmUp01/02/03_dam` progressive twist).
  - **Accurate Compact Pose Handles (`src/rig-adapter.js`, `src/bone-manipulator.js`, `style.css`):** `getSkeletonJoints()` tracks live `gizmoJointAnchors` per frame; compact dots (`15px / 13px / 12.5px`) with `42×42px` invisible mobile touch target (`::before`).
- **Mask Transformation & Struggle Pipeline (Preserved 100%):**
  - `glb-normal-head-woodwrap-v6` (`0.55s` Z-flatten & crossfade), `glb-normal-hair-*-tx-v6` unified head-space hair coating, symmetric palm-surface 2-Bone Arm IK (`Head Collider` bypassed during transform, restored for Pose Dragging), `18.65s` grounded struggle timeline, and `SKIP_MASK_CONFIRM = true`.
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of Anatomical Elbow Sculpting (Olecranon Tip + V-Crease + warm Crease Micro-AO), `ANATOMICAL_JOINT_LIMITS`, 3D Camera-Plane 2-Bone Hand IK, and aligned compact Pose Handles.
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
