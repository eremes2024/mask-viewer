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
- **Stateless Zero-Jitter 2-Bone Arm IK, Anatomical Elbow Sculpting & Head+Hair Collision (`src/rig-adapter.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `style.css`):**
  - **Zero-Jitter Stateless Pose Solve (`src/rig-adapter.js`, `src/self-collision.js`):** `idleMix = 0` when custom pose is active; zero cross-frame `targetRootLocal` mutation; `resolveLimbCollisions` skips IK-solved arms (`skipArms`). Verified **`0.000000 rad`** 120-frame delta near face/head on both GLBs.
  - **Chest-Local (`cf_J_Spine03`) Shoulder Swing-Twist & Singularity-Safe Pole Vector:** Hard backward extension cap **`<= 32°`** (`<= 35°` ceiling), forward `<= 135°`, cross-chest `<= 38°`, overhead `<= 152°`, axial twist `[-55°, +70°]`. Strict 1-DOF Hinges: Elbow `[0°, 140°]` (user drag `0°–135°`), Knee `[0°, 138°]`; Wrist `±70° / ±25°` + 4-stage forearm twist; Clavicle `0°..10°` upward only; Fingers 100% locked at `restQuaternion`.
  - **2-Layer Anatomical Elbow Sculpting (`dqs-hybrid-elbow-sculpt-ao-v4`, `uDqsWeight = 0.57`):**
    - *Layer 1 (`sharpenElbowSkinWeightsOnMesh`):* Tightens HS2's `~9 cm` elbow `skinWeight` transition down to `~1.9–2.1 cm` on `o_body_cf.001` & sleeved garments (1:1 sync) and removes `elboLowS` outward rounding push.
    - *Layer 2 (`dqsEvalElbowSculptSide` + Fragment Micro-AO):* Parameterized by per-GLB measured `armRadiusL/R` (`~25.5 mm`): Outer Olecranon Peak (`0.225 * R ≈ 5.5 mm`), Inner Cubital V-Crease (`0.195 * R ≈ 4.75 mm`), crisp normal gradients, `>110°` contact separation, and fixed `#ifdef USE_ELBOW_CREASE_AO` fragment warm Crease Micro-AO (`28%–32%` darkening at `100°–130°`, `0%` straight).
  - **One-Shot Head+Hair Ellipsoid & Multi-Point Hand Probe Collision:** Measures per-GLB Head+Hair bounding box (`+1.8 cm` margin) bound to `cf_J_Head` + Chest/Torso capsule; probes `wrist`, `palmCenter (+4.5 cm)`, `fingertips (+9.5 cm)`, and `forearmMid` statelessly before final bone write.
  - **Compact Aligned Pose Handles (`src/bone-manipulator.js`, `style.css`):** Live `gizmoJointAnchors` tracking + `15px / 13px / 12.5px` dots with `42×42px` invisible mobile touch area.
- **Mask Transformation & Struggle Pipeline (Preserved 100%):**
  - `glb-normal-head-woodwrap-v6` (`0.55s` Z-flatten & crossfade), `glb-normal-hair-*-tx-v6` unified head-space hair coating, symmetric palm-surface 2-Bone Arm IK (`Head Collider` bypassed during transform), `18.65s` grounded struggle timeline, and `SKIP_MASK_CONFIRM = true`.
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of the 4 Phase-1 fixes (0.0000 rad arm stability, 2-layer elbow sculpting + visible Crease Micro-AO, `<= 32°` backward shoulder Swing-Twist lock, and Head+Hair multi-point hand collision).
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
