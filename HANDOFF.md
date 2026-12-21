# HANDOFF: eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Overhauled pose system with 5 stateless anatomical poses (`shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`), Continuous Pose-to-Pose Blending (quintic ease + shortest-path slerp, 0.0000 jitter), expanded 168° overhead Reach Cone, and Interactive Walk Mode (floor click/tap raycasting + WASD/Arrow camera-relative walk + boundary clamp + smooth return to center).
- Verified via Node on real `kead_before.glb` & `kead_after.glb` (clearances, floor contact, 120-frame stability = `0.000000`, `walk_loop` return).

## 2. Active `[LOCKED: TAG]` List
- None yet (add `// [LOCKED: TAG]` around verified blocks once user confirms visually on Cloudflare Pages).

## 3. Current Models & Approved Pose/Expression IDs
- **Active (`characters.json`):** `student_01` — เกด (Student 01) | `responsesKey`: `nerd` | `targetHeight`: `1.65 m`
  - `normalModel`: `models/kead_before.glb` (14 MB) | `maskModel`: `models/kead_after.glb` (22 MB)
- **Poses (`data-pose-mode`):** `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode (`#btn-walk-mode`)
- **Touch Reactions (`triggerReaction`):** `touch_head`, `touch_body`
- **Expressions (`EXPRESSION_OPTIONS`):** `normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`

## 4. Next Open Task
- Pending user visual verification on Cloudflare Pages of the 5 new poses, Continuous Pose-to-Pose Blending, and Interactive Walk Mode (before & after forms); once confirmed, wrap approved blocks with `// [LOCKED: TAG]`.
