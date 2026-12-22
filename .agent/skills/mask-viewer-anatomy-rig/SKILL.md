---
name: mask-viewer-anatomy-rig
description: Core 3D anatomy, HS2 cf_J_* rigging, soft-tissue skinning, collision-vs-touch, multi-point grounding, and scene/prop readiness rules for eremes2024/mask-viewer. Load before editing rig-adapter.js, material-tuner.js, self-collision.js, bone-manipulator.js, transform-controller.js, or adding poses/scenes/props.
---

# Mask-Viewer 3D Anatomy, Rigging & Scene Architecture

## 1. Asset Origin & Pipeline
- **Source:** HoneySelect2 BetterRepack R17 (Hatano Miwa baseline) -> Grey MeshExporter -> Blender -> Draco-compressed `.glb` (<= 25 MB per file for Cloudflare Pages).
- **Character Pairs:** Every character has Before (plain/thin or chubby) and After (curvy pear-shaped, +2 to +3 cup teardrop bust, glossy lime-green rubber face & ears with crisp jaw cutoff, bright red irises) `.glb` forms. Proportions differ drastically across forms—NEVER hardcode absolute world-unit offsets across characters; scale relative to each model's measured `armRadius`, `legRadius`, or bind-space bone lengths.
- **Skeleton:** HS2 `cf_J_*` hierarchy (`cf_J_Hips`, `cf_J_Spine01..03`, `cf_J_Neck`, `cf_J_Head`, `cf_J_Shoulder_L/R`, `cf_J_ArmUp00_L/R`, `cf_J_ArmLow01_L/R`, `cf_J_Hand_L/R`, `cf_J_LegUp00_L/R`, `cf_J_LegLow01_L/R`, `cf_J_Foot01/02_L/R`).
- **Locked Bones & Locked Code:** Respect all `// [LOCKED: TAG]` blocks in `GEMINI.md`. Keep finger bones and `cf_J_Shoulder_L/R` locked at `restQuaternion` (lower arms from T-pose via verified axes on `cf_J_ArmUp00_L/R` only).

## 2. Soft-Tissue Deformation & Skinning (`src/material-tuner.js`, `src/rig-adapter.js`)
- **Hybrid DQS-LBS:** Use identical Hybrid DQS-LBS (~`0.55–0.60` DQS weight) across skin (`o_body_cf.001`), stockings, `SkinnedMesh` clothing/gloves, and `clayMaterial` to prevent clothing clipping. Never apply to head/mask, hair, eyes, eyelashes, glasses, `Barefoot_Flat` morph targets, or Slow Morph clipping planes.
- **Joint Crease Integrity:** Sharpen `skinWeight` transitions around real hinges (~2.5–3.5 cm at elbows/knees, weights sum = `1.0`), maintain olecranon peak + inner V-crease + lateral trim on deep bends (>85°), and drive Crease Micro-AO from actual bend angle (`0%` when straight).

## 3. Joint Rotation Limits & Anti-Flip Guardrail
- **Stateless Evaluation:** Compute poses, IK, and transitions from `restQuaternion` + target per frame (zero cross-frame feedback loops, zero post-IK Euler clamping) to eliminate jitter and gimbal flips.
- **Single Last-Mile Anatomical Filter:** Every bone driver (presets, drag manipulator, walk cycle, future story/cutscene scripts) must pass through one shared limit filter:
  - **Elbows:** 1-DOF hinge `0°–140°` (no backward hyperextension).
  - **Knees:** 1-DOF hinge `0°–138°`.
  - **Wrists:** Pitch `±70°`, Yaw `±25°`.
  - **Shoulders (`cf_J_ArmUp00_L/R`):** Chest-Space Reach Cone + Quaternion Swing-Twist derived from actual L/R rest axes (backward reach `<= 32°`, overhead backward `<= 15°`, axial twist `[-45°, +60°]`, block 180° wrap-around flips).

## 4. Balanced Collision vs. Intentional Touch (`src/self-collision.js`)
- **Minimal 2-Tier Colliders:** Avoid over-populating colliders. Use:
  1. **Hard Core Capsules:** Skull, ribcage, pelvis, upper thighs (strict non-penetration).
  2. **Soft Surface Margin (0.5–1.5 cm):** Allows natural close skin/clothing contact without bouncing.
- **Contact Allowlist (Touch Exception):** When a pose, drag action, or scene script specifies intentional contact (`contactIntent: { effector, targetZone }`, e.g. hand-to-chest, hand-to-hip, hand-to-mask, hand-to-prop), suppress push-out for that specific pair and clamp to surface contact instead.

## 5. Multi-Point Grounding & Floor Contact
- **No Single-Point Box3 Grounding for Animated Poses:** Use `Box3.min.y` only as an initial static bind fallback, never as the sole grounder during walking, kneeling, or asymmetric poses.
- **6 Core Contact Probes (+ Pelvis for Seated):** Track world-space contact points per character instance: `heel_L`, `toe_L`, `heel_R`, `toe_R`, `knee_L`, `knee_R` (plus `pelvis` when seated).
- **Floor Alignment:** Snap active weight-bearing probe(s) to floor height (`y = 0` or future scene surface height), then apply 2-Bone Leg IK and align `cf_J_Foot01/02` pitch/roll so planted feet rest flat without floating or sinking.

## 6. Future-Proofing for Stories, Scenes, Multi-Character & Props
- **Per-Instance Isolation:** Store `boneMap`, `restQuaternion`, `restPosition`, `colliders`, `probes`, and `sockets` strictly per character instance (never module-level singletons).
- **Prop & Scene Sockets:** Maintain standard attachment sockets (`hand_R`, `hand_L`, `head_mask`, `hips`) for future interactive objects and story props.
- **Modular Growth:** Avoid bloating `src/rig-adapter.js` further. Extract self-contained logic into focused modules (`src/joint-limits.js`, `src/ik-solver.js`, `src/grounding.js`, `src/pose-library.js`) when refactoring.

## 7. Headless Node Verification Protocol
Before committing any rig, skinning, collision, or grounding edit, run a temporary Node script against the actual `.glb` files in `models/` to verify:
1. Joint angles stay within anatomical limits across a 360° sweep (zero flips/hyperextension).
2. Active contact probes meet `y = 0` within `±0.005 m` without floating or sinking.
3. 120-frame pose/idle stability delta = `0.0000` (zero jitter).
Delete the temporary Node script before committing.
