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
- **Hybrid DQS-LBS Skinning, Rig & Transformation Spec (`src/material-tuner.js`, `src/self-collision.js`, `src/rig-adapter.js`, `src/transform-controller.js`, `app.js`):**
  - **Hybrid DQS-LBS (`dqs-hybrid-v2`, `uDqsWeight = 0.57`):** Applied identically to `o_body_cf.001`, `o_panst_a`, skinned garments, and Inspect clay (locked `kead_after` head/mask shader `glb-green-rubber-mask-jawcut-v12`, `o_head`, hair, eyes, eyelashes, glasses, `Barefoot_Flat` morphs, and Slow Morph clipping planes untouched). Uses pivot-safe scale separation (`lbsPos + dqsEffWeight * (dqsRigidPos - lbsRigidPos)`) with smooth Body Growth scale attenuation (`0.08–0.24`), normalized normal blending, and Gram-Schmidt re-orthogonalized `objectTangent`.
  - **Calibrated Elbow & Knee Correctives (`src/rig-adapter.js`):** Real-vertex verified on both GLBs (`90°` elbow: Lateral `0.999x`, Outer `0.979x` / `0.965x`, Inner crease non-bulging `0.945x` / `0.956x`, Reset residual `0.0000mm`). `elboDam`/`elboUraDam` 50% half-angle, `elboLowS` `0.6mm` outer contour only, `elboUraS` `0mm` (`<=70°`) with smoothstep `<=0.8mm` inward tuck (`70°–115°`), `low01S` pure rigid; knee cushions tuned for Hybrid DQS-LBS (`Patella 0.978x`, `Rear 1.029–1.034x`, `LatW 1.000x`). Pose-Drag elbow cap stays `~90°` (`USER_POSE_LIMITS.elbowL/R: [-10, 74]`).
  - **Square-Top -> Curved Shared Wood Mask & Organic Rubber Morph (`glb-normal-head-woodwrap-v4`):** Single shared 512px procedural fine-grain (`2.75x` denser) muted grey-brown & dusty-moss wood Diffuse + Bump/Normal map (`roughness 0.85`, `metalness 0.0`). Starts with rounded-square flat-brow contour matching handheld prop 1:1 (`uWrapProgress <= 0.24`), morphs smoothly into curved skull wrap (`0.24 -> 0.56`), ZERO lime-green rim glow (natural carved dark-wood bevel + subtle ambient shadow only), and dissolves from wood into matte lime-green rubber via 3D fBm organic patches + outward face wave front (`evalOrganicRubberFactor`) with per-patch local wood bump flattening.
  - **Tight Hair-to-Mask Seam (`glb-normal-hair-*-tx-v4`):** All 5 `kead_before` hair meshes share `evalUnifiedWrapCoord` and cut flush/tucked (`-0.006`) directly beneath the advancing wood rim (zero bald scalp strip, zero poke-through); dangling ponytail fades smoothly across `uWrapProgress = 0.55 -> 0.95`.
  - **Extended Transformation Sequence (`18.65s` total):**
    - Lift & Snap (`0.00–1.55s`): 2-Bone Arm IK lifts sculpted square-top wooden mask to face and snaps flush.
    - Suction Shock Hold (`1.55–3.35s`, `1.80s`): Sculpted square-top prop locked flush on `cf_J_Head` with head/neck recoil, shock tremble, and 2 frantic rim yanks before seamless square-top handoff (`3.13–3.35s`).
    - Phase A (`3.35–6.35s`): Cheek/jaw grab & 3 hard alternating yanks + grounded Steps 1–2 (`wrapProgress 0.20 -> 0.36`, square -> curved).
    - Phase B (`6.35–10.35s`): Forehead/temple wood creep, alternating prying, torso twist/head arch + grounded Steps 3–4 (`0.36 -> 0.72`).
    - Phase C (`10.35–13.05s`): Ears/nape closing hold-back, ~18 Hz struggle tremor, chest arch + continued body growth (`~1.48x` bust / `~1.36x` hips-glutes / `~1.22x` thighs / `~1.06x` height).
    - Phase D (`13.05–14.65s`, `1.60s`): Organic 3D fBm + wave wood→rubber morph + red eyes + final growth (`85% → 100%`); palms stay gripped on mask sides for first 50% (`13.05–13.85s`) before smoothly releasing into Roaming Lightning Tornado (`14.65–17.75s`, swap `@ 16.20s`) and grounded finishing pose (`17.75–18.65s`).
  - **Direct Click-to-Wear Toggle (`app.js`):** `const SKIP_MASK_CONFIRM = true` skips chat confirmation on `#btn-mask` click (existing confirmation UI/code preserved).
  - **True Hand-to-Mask Contact & Strict Rig Locks (`src/rig-adapter.js`, `src/self-collision.js`):** Head collider (`id: 'head'`) bypassed cleanly via `setHeadColliderEnabled(!(wTx > 1e-4))` during transform and restored immediately after; 2-Bone Arm IK upgraded to `152°` anatomical elbow flexion + `+9°` clavicle reach + `±108°` forearm roll / `46°` wrist swing + 2-pass closed-loop `palmInnerLocalAnchor` residual correction (`< 2mm` contact accuracy, palms strictly facing inward); 64-sample per-frame skinned sole Ground-Lock (`y = 0.000`), 100% locked fingers, and narrow-clamped `cf_J_Shoulder_L/R`.
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of Hybrid DQS-LBS (`dqs-hybrid-v2`) + the 5-point mask animation fixes (1.8s Suction Shock Hold, square-top->curved wood wrap, zero green rim glow, 1.6s organic 3D fBm wood->rubber morph, and closed-loop 152-deg 2-Bone Arm IK hand-to-mask contact).
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
