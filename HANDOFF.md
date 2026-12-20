# HANDOFF: eremes2024/mask-viewer
Last Push By: Account 2 (3D transform upgrade authorized by user)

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
  - `normal` (ปกติ / ตามอารมณ์ Mood 1–100), `smile` (ยิ้ม), `laugh` (หัวเราะ), `tongue_tease` (แลบลิ้น หลอก), `tongue_hungry` (แลบลิ้น หิวมาก), `angry` (โกรธ), `pout` (งอน)
- **Internal Blendshape Presets (`PRESETS` in `src/expression-controller.js` — auto-driven, ref only):**
  - Mood base: `neutral`, `normal_low`, `normal_mid`, `normal_high`, `mask_low`, `mask_mid`, `mask_high`
  - Reactions: `react_head_shy`, `react_head_surprised`, `react_body_fluster`, `react_mask_tease`
  - Transform/Takeoff: `tx_low_start`, `tx_low_mid`, `tx_low_end`, `tx_mid_start`, `tx_mid_mid`, `tx_mid_end`, `tx_high_start`, `tx_high_mid`, `tx_high_end`, `tx_surprised`, `tx_suction`, `tx_mask_awaken`, `tx_takeoff_pull`, `tx_relief`
- **Dual-Quaternion Skinning, Rig & Transformation Spec (`src/material-tuner.js`, `src/rig-adapter.js`, `src/transform-controller.js`, `src/self-collision.js`):**
  - **Dual-Quaternion Skinning (DQS — `dqs-preserve-volume-v1`)** on body skin, stockings, skinned garments, and Inspect clay (locked `kead_after` head/mask shader `glb-green-rubber-mask-jawcut-v12` untouched).
  - **Shared Carved Wooden Mask & Single-Piece Continuity:** One shared procedural 512px weathered brown/moss-green carved wood Diffuse + Bump/Normal texture (`getSharedWoodenMaskTextures()`, roughness `0.85`, metalness `0.0`) drives both the sculpted handheld wooden mask prop (pierced oval eyes/mouth, sculpted nose bridge, chipped brow, tapered chin) and `o_head`'s `glb-normal-head-woodwrap-v2` shader (scale-safe `uHeadDeltaInv`, carved raised rim + subtle green rim glow).
  - **Full-Hair Synchronized Engulfing (`glb-normal-hair-*-tx-v2`):** All 5 `kead_before` hair meshes bind to `uWrapProgress` with unified spherical wrap coordinates and a `+0.125` lead margin ahead of wood; dangling ponytail fades smoothly across `uWrapProgress = 0.55 -> 0.95`.
  - **Progressive Body Growth (`kead_before` only):** Smooth ease-in-out starting at `uWrapProgress = 0.20` (~80% at `1.00`, 100% during wood→rubber): bust `~1.48x` cumulative across `cf_J_Mune00/01/02_s_L/R`, hips/glutes `~1.36x` (`cf_J_Siri_s_L/R`, `cf_J_Kosi02_s`, `cf_J_LegUpDam_s_L/R` X/Z only, slim waist), thighs `~1.22x` (`cf_J_LegUp01/02_s_L/R` X/Z only), height `~1.06x` with per-frame Ground-Lock; 100% restored on swap/take-off/reset.
  - **Zero-Float Grounded Backward Stagger:** 2-bone sagittal leg IK (`solveGroundedStepKinematics`) alternates planted flat foot (`y = 0.000`, pinned Z) vs low-skimming swing foot (`<= 0.028 m`), paired with per-frame 64-sample skinned sole Ground-Lock.
  - **2-Bone Arm IK (`solveTwoBoneArmIK`):** Exact palm-to-rim contact across Hold, Suction, Head-local rim-climbing Wood Creep (`0–0.35` cheeks → `0.35–0.70` temples → `0.70–1.00` ears/crown), and Take-Off Peel, with outward-downward elbow poles (zero X-crossing), clamped clavicles, and 100% locked fingers.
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
- **Account 1 Tasks (3D / Proportions / Fixes):** Pending user visual verification on Cloudflare Pages of the 5-point transformation upgrade (Full-Hair Engulfing, Progressive Body Growth, Zero-Float Grounded Stagger, 2-Bone Arm IK Hand-to-Mask Contact, and Sculpted Shared-Texture Wooden Mask) + DQS volume preservation.
- **Pose Requests (Account 2 → Account 1):** None
- **UI Hook Requests (Account 2 → Account 1):** None
- **Account 2 Tasks (UI / Story):** None
