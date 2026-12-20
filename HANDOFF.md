# HANDOFF: eremes2024/mask-viewer
Last Push By: Account 2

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
- **Hybrid DQS-LBS Skinning, Unified Hair Coating, Symmetric Palm-Surface IK & Struggle Spec (`src/material-tuner.js`, `src/self-collision.js`, `src/rig-adapter.js`, `src/transform-controller.js`, `app.js`):**
  - **Hybrid DQS-LBS (`dqs-hybrid-v2`, `uDqsWeight = 0.57`):** Applied identically to `o_body_cf.001`, `o_panst_a`, skinned garments, and Inspect clay (locked `kead_after` head/mask shader `glb-green-rubber-mask-jawcut-v12`, `o_head`, hair, eyes, eyelashes, glasses, `Barefoot_Flat` morphs, and Slow Morph clipping planes untouched).
  - **Calibrated Elbow & Knee Correctives (`src/rig-adapter.js`):** Real-vertex verified on both GLBs; Pose-Drag elbow cap stays `~90°` (`USER_POSE_LIMITS.elbowL/R: [-10, 74]`).
  - **Zero-Pop Single-Piece Fit & Wrap (`glb-normal-head-woodwrap-v6`):** Sculpted wooden mask prop fitted 1:1 to `kead_before`'s face (`halfW 0.069`, `halfH 0.090`, snug concave wrap + nose ridge, `flushDistFwd 0.061 -> 0.051m`); 100% matched diffuse/roughness (`0.85`) with `o_head`; `0.55s` Z-thickness flatten (`scale.z: 1.0 -> 0.08`) + crossfade (`3.05–3.60s`) as `o_head`'s matching square-top wood contour bends into the curved skull wrap (`curveMorph 0.22 -> 0.54`). Fine shared wood grain (`2.75x`), zero lime rim glow, and organic 3D fBm + wave wood→rubber morph (`1.60s`).
  - **Zero-Gap Unified Head-Space Hair Coating (`glb-normal-hair-*-tx-v6`):** `o_head` and all 5 `kead_before` hair meshes share exact `computeMaskWrapField(vec3 p)` in `cf_J_Head` local space. Vertex tuck-in starts strictly at/behind `vEdge` (never ahead of wood) and fragment discard triggers strictly deep inside 100% solid wood (`woodEdge - 0.024`) -> 0% bald scalp strip, 0% hair poke-through; ponytail fades smoothly (`0.55 -> 0.95`).
  - **Symmetric Palm-Surface IK, Tendon Limits & Zero-Jitter Pipeline (`src/rig-adapter.js`, `src/self-collision.js`):**
    - Head Collider disabled 100% during mask transformation (torso/chest collider preserved; full self-collision restored immediately after transform for Pose Dragging).
    - Symmetric `+x`/`-x` targets derived from `o_head` face half-width (`faceHalfW ~ 0.075–0.080m`, excluding ears) + exact per-side `wristToPalmF/N/T` measured from real rest finger bones (`Index01`/`Middle01`/`Little01`) so both inner palms press flush onto the wooden & rubber mask.
    - Clean one-way per-frame pipeline (`Target Smooth Damping -> Single-Pass 2-Bone IK -> Soft Tendon Clamps -> One-Way Bone Quaternion Filter`): `146°` soft-tendon elbow hinge (cushioning above `128°`, exclusive to transform IK), `±55°` wrist twist (`50%` on `cf_J_ArmLow02_dam`, `76%` on `cf_J_Hand_Wrist_dam`), `±45°` wrist swing, `22.5%` clavicle auto-lift above `55°`, `ArmUp01–03_dam` twist coupling, and 100% locked fingers at `restQuaternion`.
  - **Full-Body Organic Struggle Timeline (`18.65s` total):**
    - Lift & Snap (`0.00–1.55s`) -> Beat 1 Suction Shock & Light Exploratory Pry (`1.55–3.05s`) -> `0.55s` Z-Flatten & Crossfade (`3.05–3.60s`) -> Beat 2 Heavy Two-Handed Yank & Breath (`3.60–5.90s`) -> Beat 3 Asymmetric Hand-Over-Hand Climb (`5.90–10.80s`: L pries upper temple/forehead while R pulls cheek/jaw -> brief breath/step -> swap, with full spine/hip/head counter-twist, dynamic elbow poles, grounded 4-step stagger `y = 0.000`, progressive body growth `~1.48x` bust / `~1.36x` hips-glutes / `~1.22x` thighs / `~1.06x` height) -> Beat 4 Final Heave & Organic Wood→Rubber Morph (`10.80–14.65s`) -> Roaming Lightning Tornado (`14.65–17.75s`, swap `@ 16.20s`) -> Grounded Finish (`17.75–18.65s`).
  - **Direct Click-to-Wear Toggle (`app.js`):** `const SKIP_MASK_CONFIRM = true` (confirmation UI preserved).
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of the 5 Round-5 mask-animation fixes (face-fitted `0.069×0.090m` prop + `0.55s` Z-flatten crossfade, unified `computeMaskWrapField` zero-gap hair coating, symmetric palm-surface IK with 100% Head Collider bypass & `146°` soft-tendon elbow, full-body asymmetric struggle choreography, and one-way damped zero-jitter pull cycles).
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
