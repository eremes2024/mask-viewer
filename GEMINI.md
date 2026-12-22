# Project Rules: eremes2024/mask-viewer (2-Account Shift-Swap Mode)

## 1. Repository Lock & Auto-Sync (STRICT)
- Active Repository ONLY: `https://github.com/eremes2024/mask-viewer` (Branch: `main`).
- NEVER touch, clone, reference, or push to `earosegarden/mask-viewer-3d` (FROZEN) or `earosegarden/house-planner-3d` (UNRELATED).
- Both accounts have FULL edit access (run 1 AGY at a time).
- **Mandatory Pre-flight:** Before editing ANY file, run `git remote -v` (confirm `eremes2024/mask-viewer`) and `git pull origin main`, then read `HANDOFF.md`.

## 2. Locked Code Policy (Anti-Forget Shield)
- NEVER modify code blocks marked with `// [LOCKED: TAG]` unless the user explicitly writes `[UNLOCK: TAG]` in the prompt.
- If a requested task strictly requires editing a `// [LOCKED: TAG]` block, DO NOT edit it silently—stop, explain which locked tag conflicts and why, and ask for `[UNLOCK: TAG]` approval first.
- When the user confirms a fix looks good, wrap that section with `// [LOCKED: TAG]` and a 1-line reason.

## 3. 3D Character, Rig & Mask Standards (Mode A — Draco GLB <= 25 MB)
- **Mandatory Skill Load:** Before editing `src/rig-adapter.js`, `src/material-tuner.js`, `src/self-collision.js`, `src/bone-manipulator.js`, `src/transform-controller.js`, or any pose/scene/prop logic, read `.agents/skills/mask-viewer-anatomy-rig/SKILL.md` first.
- Keep `boneMap`, `restQuaternion`, and `restPosition` strictly isolated per `.glb` file.
- Lock `cf_J_Shoulder_L/R` and all finger bones at `restQuaternion`. Lower arms from T-pose via verified axes on `cf_J_ArmUp00_L/R` only.
- Ground models at `y = 0` using multi-point contact probes (`heel/toe/knee` L/R + `pelvis` when seated) with 2-Bone Leg IK and foot-plane alignment (static `Box3` min Y is initial fallback only; see skill).
- Inspect camera targets real-time `cf_J_Head` world position of the active form.
- Mask Look: Glossy lime-green rubber covering the entire face and both ears with a crisp jawline/chin cutoff (zero green bleed onto the neck) and bright red irises.
- Preserve existing PBR/SSS shaders, 3-point lighting, 360 camera, Inspect mode, 4-stage transformation, Mood 1-100, Clothing Toggle, and Character Switcher unless explicitly told to change.

## 4. Token-Saving Execution Rules
- Edit code directly. NEVER launch a local browser preview, NEVER run test renders, and NEVER capture screenshots.
- Run internal syntax validation only (`node --check` for JS, JSON parse check for JSON), then commit and `git push origin main`. For rig, skinning, collision, or grounding changes, also run a temporary headless Node verification script against `models/*.glb` (joint limits, ground contact, 120-frame stability) and delete the temporary script before committing.
- Static Web App 100%: NEVER add Paid Runtime APIs or Backend servers.

## 5. Cross-Account Relay Protocol (`HANDOFF.md` + 5-Line Card)
- After every completed task, overwrite `HANDOFF.md` (max 25 lines, NO history/changelog) with ONLY:
  1. Last Commit & What Changed (1-2 lines)
  2. Active `[LOCKED: TAG]` List (file + tag name)
  3. Current Models & Approved Pose/Expression IDs
  4. Next Open Task (if any; write `None` if finished)
- **End-of-Run Output:** After `git push origin main`, always print a compact **5-line Relay Card** in chat so the user can paste it into Gemini Web if needed:
  - `Commit:` [short hash]
  - `Changed:` [files + 1-line summary]
  - `Locked:` [active LOCKED tags touched or added]
  - `Test on Web:` [1-2 things the user should visually check on Cloudflare Pages]
  - `Next:` [next step or None]
