# HANDOFF: eremes2024/mask-viewer

## 1. Last Commit & What Changed
- Fixed 4 major pose bugs in `src/rig-adapter.js`: (1) `confident_hips` palms snug on waist (`1.1–1.7 cm`, elbows 12 cm below shoulders); (2) `model_stretch` right hand behind right-center of head (`7.5 cm` clear, never crossing midline) + flip-free geodesic outward-arc arm transition (`<= 30.9°/10%`); (3) `kneeling_arch` Forearm Puppy Arch + hair skinning sanitizer (eliminates 18 rogue `neutral_bone` hair-spike verts on `kead_after.glb`, `hairEdgeRatio = 1.000`) + auto sneaker/heel ankle pitch; (4) 2-phase Stand<->Kneel (`1.35s`) + Per-Frame Dynamic Floor Clamping (`minY >= +0.0017 m` across all transitions, 120-frame stability `0.000000`).

## 2. Active `[LOCKED: TAG]` List
- None yet (add `// [LOCKED: TAG]` around verified blocks once user confirms visually on Cloudflare Pages).

## 3. Current Models & Approved Pose/Expression IDs
- **Active (`characters.json`):** `student_01` — เกด (Student 01) | `responsesKey`: `nerd` | `targetHeight`: `1.65 m`
  - `normalModel`: `models/kead_before.glb` (14 MB, flat sneakers) | `maskModel`: `models/kead_after.glb` (22 MB, high heels)
- **Poses (`data-pose-mode`):** `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `walk_loop`, `rest` + Interactive Walk Mode (`#btn-walk-mode`)
- **Touch Reactions (`triggerReaction`):** `touch_head`, `touch_body`
- **Expressions (`EXPRESSION_OPTIONS`):** `normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`

## 4. Next Open Task
- Pending user visual verification on Cloudflare Pages of all 4 pose/grounding/hair-spike fixes (before & after forms); once confirmed, wrap approved blocks with `// [LOCKED: TAG]`.
