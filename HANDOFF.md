# HANDOFF: eremes2024/mask-viewer

## 1. Last Commit & What Changed
- `2701062` + HANDOFF sync: Enabled 2-Account Shift-Swap Mode in `GEMINI.md` (full edit access, 1 AGY at a time, `// [LOCKED: TAG]` shield, 5-Line Relay Card) and compacted `HANDOFF.md` to <= 25 lines.
- Latest code commit (`2c2644a`): Full-Limb Segment/Capsule Head+Hair+Neck collision + Elbow Swivel Avoidance (`src/rig-adapter.js`, stateless zero-jitter).

## 2. Active `[LOCKED: TAG]` List
- None yet (add `// [LOCKED: TAG]` around verified blocks once user confirms visually on Cloudflare Pages).

## 3. Current Models & Approved Pose/Expression IDs
- **Active (`characters.json`):** `student_01` — เกด (Student 01) | `responsesKey`: `nerd` | `targetHeight`: `1.65 m`
  - `normalModel`: `models/kead_before.glb` (14 MB) | `maskModel`: `models/kead_after.glb` (22 MB)
- **Other GLBs in `models/` (unreferenced):** `models/student_01.glb` (14 MB), `models/student_01_mask.glb` (12 MB)
- **Poses (`data-pose-mode` / `SAFE_POSE_PRESETS`):** `idle`, `pose_hip`, `pose_wave`, `pose_sway`, `rest` (inspection only)
- **Touch Reactions (`triggerReaction`):** `touch_head`, `touch_body`
- **Expressions (`EXPRESSION_OPTIONS`):** `normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`

## 4. Next Open Task
- Pending user visual verification on Cloudflare Pages of Full-Limb Segment/Capsule Head+Hair+Neck Collision + Elbow Swivel Avoidance (`2c2644a`); once confirmed, wrap approved blocks with `// [LOCKED: TAG]`.
