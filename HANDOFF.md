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
- **Stateless Zero-Jitter 2-Bone Arm IK, Full-Limb Head+Hair+Neck Collision, Slender Elbow Sculpting & Authoritative Shoulder Reach Cone (`src/rig-adapter.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `style.css`):**
  - **Zero-Jitter Stateless Pose Solve (`src/rig-adapter.js`, `src/self-collision.js`):** `idleMix = 0` during custom poses; zero cross-frame `targetRootLocal` mutation; `resolveLimbCollisions` skips IK-solved arms (`skipArms`). Verified **`0.000000 rad`** 120-frame delta on both GLBs.
  - **Full-Limb Segment/Capsule Collision + Elbow Swivel Avoidance (`src/rig-adapter.js`):**
    - Per-GLB **Head+Hair Oriented Ellipsoid** (measured from real head + bangs + side-hair vertices on `cf_J_Head`) + **Neck Capsule** (`cf_J_Neck -> cf_J_Head`) + Chest/Torso Capsule, inflated by real `armClearR` (`armRadius + 1.4 cm ≈ 4.4 cm`) for `UpperArm`, `Elbow`, `Forearm` and `handClearR` (`3.0 cm`) for `Hand` (`Wrist -> Palm -> Fingertips`).
    - Continuous normalized-ellipsoid segment queries (`evaluateSegmentVsHeadAndTorso` / `evaluateFullArmCollision`) across all 4 segments.
    - **Step 1 (Elbow Swivel Avoidance):** sweeps forward-outward swivel around `Shoulder -> Wrist` to clear the head/hair naturally.
    - **Step 2 (Chord/Target Push-Out):** 4-pass stateless projection + final upper-arm overhead clearance nudge (`resolveFkArmHeadCollision` also protects direct FK elbow drag) -> verified `clearance >= 0` across all 6 cross-head poses on both GLBs.
  - **Final Authoritative Shoulder Anatomical Limit (`enforceShoulderAnatomicalLimit(side)`):** Runs across ALL drag modes & presets (transform IK preserved) in `cf_J_Spine03` `[chestOut, chestUp, chestForward]` frame with continuous Hemisphere Projection: Dynamic Backward Wall `<= 30°` low/mid / **`<= 13°`** above shoulder (`up >= 0.15`), `out >= 0` behind coronal plane, Cross-Chest `<= 34°`, Overhead `<= 148°`, Axial Swing-Twist **`[-45°, +60°]`**. Strict 1-DOF Hinges: Elbow `[0°, 140°]` (`0.000°` off-axis), Knee `[0°, 138°]`; Wrist `±70° / ±25°` + 4-stage forearm twist; Clavicle `0°..10°` upward only; Fingers 100% locked at `restQuaternion`.
  - **2-Layer Slender Anatomical Elbow Sculpting (`dqs-hybrid-elbow-sculpt-ao-v5`, `uDqsWeight = 0.57`):**
    - *Layer 1 (`sharpenElbowSkinWeightsOnMesh`):* Tightens elbow `skinWeight` transition to `~1.9–2.1 cm` on `o_body_cf.001` & sleeved garments (1:1 sync); zero `elboLowS` outward rounding push.
    - *Layer 2 (`dqsEvalElbowSculptSide` + Fragment Micro-AO):* Parameterized by real `armRadiusL/R` (`~25.5 mm`): Olecranon Peak (`0.155 * R`, `pow 5.5`), Lateral Side Trim (`0.095 * R` at `85°–135°` -> `0.90x–0.95x` width), Inner V-Crease (`0.195 * R`) + inner flanking compression (`0.068 * R > 85°`) + `>110°` contact separation, and `#ifdef USE_ELBOW_CREASE_AO` warm Crease Micro-AO (`28%–32%`, `0%` straight).
  - **Compact Aligned Pose Handles (`src/bone-manipulator.js`, `style.css`):** Live `gizmoJointAnchors` tracking + `15px / 13px / 12.5px` dots with `42×42px` invisible mobile touch area.
- **Mask Transformation & Struggle Pipeline (Preserved 100%):**
  - `glb-normal-head-woodwrap-v6` (`0.55s` Z-flatten & crossfade), `glb-normal-hair-*-tx-v6` unified head-space hair coating, symmetric palm-surface 2-Bone Arm IK (`Head Collider` bypassed during transform), `18.65s` grounded struggle timeline, and `SKIP_MASK_CONFIRM = true`.
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of Full-Limb Segment/Capsule Head+Hair+Neck Collision + Elbow Swivel Avoidance (zero forearm/elbow/upper-arm clipping across forehead/hair, `0.000000 rad` stability).
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
