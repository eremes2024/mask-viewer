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
- **Hybrid DQS-LBS Skinning, Anatomical Tendons, Surface-Slide & Transformation Spec (`src/material-tuner.js`, `src/self-collision.js`, `src/rig-adapter.js`, `src/transform-controller.js`, `app.js`):**
  - **Hybrid DQS-LBS (`dqs-hybrid-v2`, `uDqsWeight = 0.57`):** Applied identically to `o_body_cf.001`, `o_panst_a`, skinned garments, and Inspect clay (locked `kead_after` head/mask shader `glb-green-rubber-mask-jawcut-v12`, `o_head`, hair, eyes, eyelashes, glasses, `Barefoot_Flat` morphs, and Slow Morph clipping planes untouched).
  - **Calibrated Elbow & Knee Correctives (`src/rig-adapter.js`):** Real-vertex verified on both GLBs; Pose-Drag elbow cap stays `~90°` (`USER_POSE_LIMITS.elbowL/R: [-10, 74]`).
  - **Zero-Clip Wood Prop + Zero-Pop Square-to-Curve Morph (`glb-normal-head-woodwrap-v5`):** Sculpted wooden mask prop (`halfW 0.080`, `halfH 0.104`, deep concave wrap + nose ridge, `flushDistFwd 0.068m`) clears `o_head` nose/cheeks/brow with 0% clipping; matching square-top `o_head` wood shader engages underneath on suction (`uWrapProgress = 0.20`), then prop smoothly sinks (`-0.015m`) & crossfades across `0.42s` (`3.15–3.57s`) as `o_head` bends its square brow corners into the curved skull wrap (`curveMorph 0.21 -> 0.52`). Fine shared wood texture (`2.75x`), zero lime rim glow, and organic 3D fBm + wave wood→rubber morph (`1.60s`).
  - **Zero-Gap Tight Hair Coating (`glb-normal-hair-*-tx-v5`):** All 5 `kead_before` hair meshes share `evalUnifiedWrapCoord` in `cf_J_Head` space; hair vertices smoothly tuck inward toward live skull center (`uLiveHeadCenterW`) across the advancing wood edge while fragment discard strictly trails INSIDE covered wood (`woodCov > 0.58`) — 0% bald scalp gap, 0% poke-through; ponytail fades smoothly (`0.55 -> 0.95`).
  - **Anatomical Tendon Constraints + Dynamic Palm Basis + Surface-Slide (`src/rig-adapter.js`, `src/self-collision.js`):**
    - Dynamic per-GLB `restFingerDir` & `restPalmNormal` measured from `cf_J_Hand` + `Index01`/`Middle01`/`Little01`/`Thumb01` (zero hardcoded Euler) + quaternion double-cover canonicalization + natural forward-down elbow poles -> palms ALWAYS face inward against mask.
    - Soft-clamped wrist (`±55°` pronation/supination with `50%` twist coupled to `cf_J_ArmLow02_dam`, `±45°` flex/swing), strict 1-axis elbow hinge (`0°–132°`), automatic clavicle elevation coupling (`22.5%` above `55°` lift) + upper-arm twist distribution (`cf_J_ArmUp01–03_dam`), and 100% locked fingers.
    - Analytical `projectPalmToHeadSurfaceSlide` in `src/self-collision.js` + exponential IK damping (zero jitter) during transform; normal sphere push-out preserved for Pose Dragging.
  - **Realistic Light/Heavy Struggle Timeline (`18.65s` total):**
    - Lift & Snap (`0.00–1.55s`) -> Suction Shock Hold (`1.55–3.35s`: smooth recoil + 2 pull-hold-release yanks) -> 3-Phase Light/Heavy Alternating Struggle (`3.35–13.05s`, `~0.8–1.2 Hz` pull-hold-breath cycles, grounded 4-step stagger `y = 0.000`, progressive body growth `~1.48x` bust / `~1.36x` hips-glutes / `~1.22x` thighs / `~1.06x` height) -> Organic Wood→Rubber Morph (`13.05–14.65s`, steady first-50% grip then release) -> Roaming Lightning Tornado (`14.65–17.75s`, swap `@ 16.20s`) -> Grounded Finish (`17.75–18.65s`).
  - **Direct Click-to-Wear Toggle (`app.js`):** `const SKIP_MASK_CONFIRM = true` (confirmation UI preserved).
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of the 5 `video_1.mp4` bug fixes (zero face clipping, Zero-Pop Square-to-Curve morph, vertex-tucked zero-gap hair coating, dynamic palm basis + Anatomical Tendon Constraints, and jitter-free light/heavy struggle with Surface-Slide head collider).
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
