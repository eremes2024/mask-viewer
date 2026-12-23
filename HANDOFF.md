# HANDOFF — eremes2024/mask-viewer (Mood Studio)

## 1. Last Commit & What Changed
- Secondary/backup repo rebranded to **Mood Studio** (Minimalist Emotion): updated `index.html` (`<title>`, meta titles, `theme-color: #2f3b52`, `?v=mood1`), `manifest.webmanifest` (`name`/`short_name`: `Mood Studio`, `id: "./?app=mood-studio"`, `#2f3b52`), and replaced all 4 icons in `icons/` with minimalist smiling emotion PNGs.
- Existing 3D system, UI (`LIFE 3D` loading screen), Put-On/Take-Off logic, and models remain completely untouched.

## 2. Active `[LOCKED: TAG]` List
- `src/material-tuner.js`: `// [LOCKED: ELBOW_STANDARD]` (Hybrid DQS-LBS ~0.55–0.60, Anatomical Elbow Sculpting, Crease Micro-AO)
- `src/rig-adapter.js`: `// [LOCKED: ELBOW_STANDARD]` (S-Curve elbow skinWeight sharpening, 1-DOF Elbow Hinge)

## 3. Current Models & Approved Pose/Expression IDs
- Models (`student_01`): `models/kead_before.glb` (`normal` / sneakers), `models/kead_after.glb` (`mask` / high heels).
- Approved Poses: `idle`, `shy_cover`, `confident_hips`, `model_stretch`, `kneeling_arch`, `lab_skeptic`, `lab_phone`, `lab_tease`, `mask_shock`, `mask_reveal`, `flash_startled`, `walk_loop`, `rest` + Interactive Walk Mode + Drag-Pose (`#btn-inspect-skeleton`) + ROM Inspector (`#btn-rom-inspector`).
- Expressions: 7 floating facial presets (`normal`, `smile`, `laugh`, `tongue_tease`, `tongue_hungry`, `angry`, `pout`) + 6 story pose expressions + mood 1–100 (`responses.json`).
- Scenes & Story: `studio` (default) / `night_lab` + 1-shot Camera Flash + 4-scene Story Player (`#btn-story-drawer`).

## 4. Next Open Task
- None
