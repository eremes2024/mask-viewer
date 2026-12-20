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
  - `idle` (ยืนผ่อนคลาย / Idle)
  - `pose_hip` (ยืนเท้าเอว)
  - `pose_wave` (ยกมือทักทาย)
  - `pose_sway` (ยืนเอียงสะโพก)
  - `rest` (Rest Pose / T-Pose — inspection only)
- **Touch Reactions (`triggerReaction(zone)`):** `touch_head`, `touch_body`
- **Approved Expressions (`EXPRESSION_OPTIONS` in `src/expression-controller.js`):**
  - `normal` (ปกติ / ตามอารมณ์ Mood 1–100)
  - `smile` (ยิ้ม)
  - `laugh` (หัวเราะ)
  - `tongue_tease` (แลบลิ้น หลอก)
  - `tongue_hungry` (แลบลิ้น หิวมาก)
  - `angry` (โกรธ)
  - `pout` (งอน)
- **Internal Blendshape Presets (`PRESETS` in `src/expression-controller.js` — auto-driven, ref only):**
  - Mood base: `neutral`, `normal_low`, `normal_mid`, `normal_high`, `mask_low`, `mask_mid`, `mask_high`
  - Reactions: `react_head_shy`, `react_head_surprised`, `react_body_fluster`, `react_mask_tease`
  - Transform/Takeoff: `tx_low_start`, `tx_low_mid`, `tx_low_end`, `tx_mid_start`, `tx_mid_mid`, `tx_mid_end`, `tx_high_start`, `tx_high_mid`, `tx_high_end`, `tx_surprised`, `tx_suction`, `tx_mask_awaken`, `tx_takeoff_pull`, `tx_relief`
- **Dual-Quaternion Skinning, Rig & Self-Collision Spec (`src/material-tuner.js`, `src/rig-adapter.js`, `src/self-collision.js`, `src/glb-loader.js`):**
  - **Dual-Quaternion Skinning (DQS — Blender Preserve Volume)** via `applyDualQuaternionSkinning()` (`dqs-preserve-volume-v1`) on body skin (`o_body_cf.001`), stockings (`o_panst_a`), skinned clothing garments, and Inspect `clayMaterial` (leaves locked head/mask shader `glb-green-rubber-mask-jawcut-v12`, hair, eyes, and glasses 100% untouched). Uses `bindMatrixInverse * boneMat * bindMatrix` column-normalized Shepperd quaternion conversion, shortest-path hemisphere alignment, Plücker renormalization, and pivot-safe scale preservation.
  - Cross-leg skin weight sanitization (`sanitizeCrossLegSkinWeights`) on both forms.
  - Skinned-mesh `getVertexPosition()` joint centroids for hips, knees, elbows, and corrective leaf bones; shoulder/clavicle pivots aligned to `armCenterZ` with `MAX_SHOULDER_LIFT_RAD = 10.5°`.
  - DQS-calibrated elbow (`50%` symmetric `elboDam`/`elboUraDam` + subtle 2–4 mm cushions, pure rigid forearm `low01S`, user bend capped at `90°`) and knee (`46%` `kneeDam`, `38%` `kneeBack`, subtle cushions) drivers.
  - Self-collision probes cover upper-arm shaft (`t = 0.46, 0.72`), elbow, forearm midpoint, palm, knees, and feet (including `sampleHandlePenetration`).
- **Protected `index.html` IDs (do NOT delete or rename):**
  - Mask / Speech: `#btn-mask`, `#btn-mask-confirm`, `#btn-mask-cancel`, `#btn-speech-hide`, `#btn-speech-show`
  - Right Rail: `#btn-outfit`, `#btn-expression`, `#btn-pose-drawer`, `#btn-inspect-drawer`
  - Left Capture Rail: `#btn-capture-snap`, `#btn-capture-6`, `#btn-record-360`, `#btn-record-clip`
  - Outfit / Expression Overlays: `#btn-outfit-all-on`, `#btn-outfit-all-off`, `#btn-outfit-close`, `#btn-expression-reset`, `#btn-expression-close`
  - Bone / AI Skeleton: `#btn-bone-twist`, `#btn-bone-reset`, `#btn-bone-close`, `#btn-ai-copy-rig`, `#btn-ai-skeleton-close`
  - Inspect Drawer: `#btn-camera-reset`, `#btn-inspect-turntable`, `#btn-inspect-hide-hair`, `#btn-inspect-hide-eyes`, `#btn-inspect-clay-mode`, `#btn-inspect-skeleton`, `#btn-inspect-ai-skeleton`
  - Key Containers / Switchers: `#char-switcher`, `#companion-switcher` (`data-companion`: `alone`, `husband`, `bestfriend`), `#mood-bar-track`, `#mood-bar-fill`, `#mood-bar-thumb`, `#top-mood-hud`, `#speech-box-wrap`, `#speech-box`, `#speech-text`, `#speech-choices`, `#canvas-container`, `#loading-overlay`, `#hud-status-toast`, `#pose-drawer`, `#inspect-drawer`, `#clothing-callout-layer`, `#expression-float-layer`, `#bone-manipulator-layer`, `#ai-skeleton-bar`, `#sfx-layer`, `#left-capture-hud`, `#right-action-hud`

## 3. Core File Map
- 3D/Core (Acc 1): `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `src/expression-controller.js`, `src/characters-config.js`, `src/clothing-manager.js`, `src/glb-loader.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/transform-controller.js`, `src/bone-manipulator.js`, `src/video-recorder.js`
- UI/Story (Acc 2): `index.html`, `style.css`, `responses.json`

## 4. Current Open Tasks
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification of Dual-Quaternion Skinning (Preserve Volume) on elbows, shoulders, knees, and wrists on Cloudflare Pages.
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
