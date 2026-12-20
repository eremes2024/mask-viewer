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
- **Hybrid DQS-LBS Skinning, Rig & Transformation Spec (`src/material-tuner.js`, `src/rig-adapter.js`, `src/transform-controller.js`, `app.js`):**
  - **Hybrid DQS-LBS (`dqs-hybrid-v2`, `uDqsWeight = 0.57`):** Applied identically to `o_body_cf.001`, `o_panst_a`, skinned garments, and Inspect clay (locked `kead_after` head/mask shader `glb-green-rubber-mask-jawcut-v12`, `o_head`, hair, eyes, eyelashes, glasses, `Barefoot_Flat` morphs, and Slow Morph clipping planes untouched). Uses pivot-safe scale separation (`lbsPos + dqsEffWeight * (dqsRigidPos - lbsRigidPos)`) with smooth Body Growth scale attenuation (`0.08–0.24`), normalized normal blending, and Gram-Schmidt re-orthogonalized `objectTangent`.
  - **Calibrated Elbow & Knee Correctives (`src/rig-adapter.js`):** Real-vertex verified on both GLBs (`90°` elbow: Lateral `0.999x`, Outer `0.979x` / `0.965x`, Inner crease non-bulging `0.945x` / `0.956x`, Reset residual `0.0000mm`). `elboDam`/`elboUraDam` 50% half-angle, `elboLowS` `0.6mm` outer contour only, `elboUraS` `0mm` (`<=70°`) with smoothstep `<=0.8mm` inward tuck (`70°–115°`), `low01S` pure rigid; knee cushions tuned for Hybrid DQS-LBS (`Patella 0.978x`, `Rear 1.029–1.034x`, `LatW 1.000x`). Pose-Drag elbow cap stays `~90°` (`USER_POSE_LIMITS.elbowL/R: [-10, 74]`).
  - **Fine-Grained Harmonious Shared Wood Mask (`getSharedWoodenMaskTextures()`, `glb-normal-head-woodwrap-v3`):** Single shared 512px procedural fine-grain (`2.75x` denser vertical striations) muted grey-brown & dusty-moss weathered wood Diffuse + Bump/Normal map (`roughness 0.85`, `metalness 0.0`) driving both the sculpted handheld mask prop and `o_head` wrap shader with carved raised bevel lip + subtle green rim glow.
  - **Tight Hair-to-Mask Seam (`glb-normal-hair-*-tx-v3`):** All 5 `kead_before` hair meshes cut flush/tucked (`-0.006`) directly beneath the advancing wood rim (zero bald scalp strip, zero poke-through); dangling ponytail fades smoothly across `uWrapProgress = 0.55 -> 0.95`.
  - **Extended Intense 3-Phase Struggle (`16.60s` total; `11.25s` suction → rubber):**
    - Phase A (`1.70–4.70s`): Snug cheek/jaw grab & 3 hard alternating yanks + grounded Steps 1–2.
    - Phase B (`4.70–8.70s`): Forehead/temple wood creep, alternating hand-over-hand prying, torso twist/head arch + grounded Steps 3–4.
    - Phase C (`8.70–11.40s`): Ears/nape closing hold-back, ~18 Hz struggle tremor, chest arch + continued body growth (`~1.48x` bust / `~1.36x` hips-glutes / `~1.22x` thighs / `~1.06x` height).
    - Phase D (`11.40–12.60s`): Wood → matte lime-green rubber + red eyes + final growth surge (`85% → 100%`), followed by Roaming Lightning Tornado (`12.60–15.70s`, swap `@ 14.15s`) and grounded finishing pose (`15.70–16.60s`).
  - **Direct Click-to-Wear Toggle (`app.js`):** `const SKIP_MASK_CONFIRM = true` skips chat confirmation on `#btn-mask` click (existing confirmation UI/code preserved for future re-enable).
  - **Strict Rig Locks:** Tight palm-contact 2-Bone Arm IK (`-0.046` / `-0.009` wrist-to-palm offset, outward-downward elbow poles), 64-sample per-frame skinned sole Ground-Lock (`y = 0.000`), 100% locked fingers, narrow-clamped `cf_J_Shoulder_L/R`, and Capsule/Sphere Self-Collision.
- **Protected `index.html` IDs (do NOT delete or rename):**
  - `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`, `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`, `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`, `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`, `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`, `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`, `#char-switcher`, `#companion-switcher`, `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of Hybrid DQS-LBS (`dqs-hybrid-v2`, `uDqsWeight=0.57`) elbow/knee silhouette, crease shading, and Body Growth accuracy alongside the 4-point transformation refinement.
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
