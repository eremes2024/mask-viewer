# Project Rules: eremes2024/mask-viewer (Option A Workflow)

## 1. Repository Lock & Pre-flight (STRICT)
- Active Repository ONLY: `https://github.com/eremes2024/mask-viewer` (Branch: `main`).
- NEVER touch, clone, reference, or push to `earosegarden/mask-viewer-3d` (FROZEN) or `earosegarden/house-planner-3d` (UNRELATED).
- Before editing ANY file, run `git remote -v` to confirm `eremes2024/mask-viewer` and run `git pull origin main`.

## 2. Strict File Ownership (Option A — 1 File = 1 Owner)
- **Account 1 (`eremes2024` — 3D, Proportions, Poses & Core Logic):**
  - Allowed to edit: `models/*.glb`, `characters.json`, `app.js`, `src/rig-adapter.js`, `HANDOFF.md`.
  - Responsibilities: HS2/Blender `.glb` integration, bone rigging, shaders/lighting/camera, building new poses/expressions from `Pose Requests`, wiring new UI button IDs from `UI Hook Requests` into `app.js`.
  - Do NOT redesign layout/CSS or rewrite story text in `responses.json`.
- **Account 2 (`earosegarden` — UI, Buttons & Story/Dialogue):**
  - Allowed to edit: `index.html`, `style.css`, `responses.json` (and `data/dialogue-*.json` if split), `HANDOFF.md`.
  - Responsibilities: UI layout, buttons, responsive styling, dialogue, moods, contexts, and touch-zone responses.
  - **CRITICAL UI Rule:** NEVER delete or rename existing `id` attributes in `index.html`. For brand-new buttons that trigger 3D actions, create the HTML/CSS button with a clear `id` and log it under `UI Hook Requests` in `HANDOFF.md`.
  - **CRITICAL Pose Rule:** NEVER edit `app.js`, `src/rig-adapter.js`, or `.glb` files. Use existing pose/expression IDs from `Approved Pose Catalog` in `HANDOFF.md` as active fallbacks, and log desired new poses under `Pose Requests` in `HANDOFF.md`.

## 3. 3D Character, Rig & Mask Standards (Mode A — Draco GLB <= 25 MB)
- Keep `boneMap`, `restQuaternion`, and `restPosition` strictly isolated per `.glb` file.
- Lock `cf_J_Shoulder_L/R` and all finger bones at `restQuaternion`. Lower arms from T-pose via verified axes on `cf_J_ArmUp00_L/R` only.
- Ground models at `y = 0` using actual shoe/foot mesh `Box3` min Y after scaling.
- Inspect camera targets real-time `cf_J_Head` world position of the active form.
- Mask Look: Glossy lime-green rubber covering the entire face and both ears with a crisp jawline/chin cutoff (zero green bleed onto the neck) and bright red irises.
- Preserve existing PBR/SSS shaders, 3-point lighting, 360 camera, Inspect mode, 4-stage transformation, Mood 1-100, Clothing Toggle, and Character Switcher unless explicitly told to change.

## 4. Token-Saving Execution Rules
- Edit code directly. NEVER launch a local browser preview, NEVER run test renders, and NEVER capture screenshots.
- Run internal syntax validation only (e.g., `node --check` for JS, JSON parse check for JSON), then commit and `git push origin main`.
- Static Web App 100%: NEVER add Paid Runtime APIs or Backend servers.

## 5. Lean HANDOFF.md Protocol
- Overwrite `HANDOFF.md` with ONLY 4 concise sections (NO changelog or history):
  1. Active Rules & Ownership Lock
  2. Locked Specs & Approved Pose Catalog
  3. Core File Map
  4. Current Open Tasks (including `Pose Requests` and `UI Hook Requests` — delete completed items immediately)
