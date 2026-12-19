// ======================================================
// HS2 58-Blendshape Facial Expression Controller
// ======================================================
// Works automatically on any HS2 -> Blender GLB sharing standard target names:
//   Eyes:   e01_close, e04_warai, e05_damage, e08_odoroki, e09_wink_R, e12_wink_half, e13_ikari
//   Brows:  g01_warai1, g03_ikari1, g05_kanasimi1, g07_damage, g08_up
//   Mouth:  k01_warai1, k02_warai2, k04_ikari, k05_fukure, k06_damage, k06_damage_op, k07_rightup, k09_open1
//
// 3 integrated layers:
//   1. Natural auto-blink during Idle (2.6-5.2s interval, 150ms blink, suppressed when eyes already closed)
//   2. Transformation facial choreography (surprised -> suction wince -> sly mask smirk / relief)
//   3. Mood 1-100 baseline + temporary touch reaction pulses (head/body)

const PRESETS = {
  neutral: {},
  normal_low:  { g05_kanasimi1: 0.55, k05_fukure: 0.45 },
  normal_mid:  { k01_warai1: 0.14 },
  normal_high: { e04_warai: 0.32, g01_warai1: 0.40, k01_warai1: 0.55 },

  mask_low:    { e13_ikari: 0.48, g03_ikari1: 0.55, k04_ikari: 0.45 },
  mask_mid:    { e12_wink_half: 0.20, g01_warai1: 0.25, k07_rightup: 0.48 },
  mask_high:   { e12_wink_half: 0.34, g01_warai1: 0.45, k02_warai2: 0.48, k07_rightup: 0.42 },

  // Touch reaction pulses
  react_head_shy:      { e04_warai: 0.55, g01_warai1: 0.45, k01_warai1: 0.52 },
  react_head_surprised:{ e08_odoroki: 0.55, g08_up: 0.50, k09_open1: 0.28 },
  react_body_fluster:  { e08_odoroki: 0.72, g08_up: 0.55, k09_open1: 0.42 },
  react_mask_tease:    { e09_wink_R: 0.72, g01_warai1: 0.45, k07_rightup: 0.62, k01_warai1: 0.25 },

  // 4-stage transformation presets
  tx_surprised:   { e08_odoroki: 0.65, g08_up: 0.62, k09_open1: 0.38 },
  tx_suction:     { e05_damage: 0.85, g07_damage: 0.78, k06_damage_op: 0.62 },
  tx_mask_awaken: { e12_wink_half: 0.32, g01_warai1: 0.45, k07_rightup: 0.68, k01_warai1: 0.30 },
  tx_takeoff_pull:{ e05_damage: 0.65, g07_damage: 0.60, k06_damage: 0.52 },
  tx_relief:      { e04_warai: 0.30, g05_kanasimi1: 0.32, k09_open1: 0.22 }
};

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

const FACIAL_MORPH_MESH_REGEX = /(o_head|^head$|eyelash|eyelacrimal|o_tooth|tooth|o_tang|tongue)/i;
const PROTECTED_MORPH_TARGETS = new Set(['Barefoot_Flat']);

export function createExpressionController(modelRoot, formKey = 'normal') {
  const morphMeshes = [];
  const allTargetNames = new Set();

  modelRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.morphTargetDictionary || !Array.isArray(obj.morphTargetInfluences)) return;
    const meshName = obj.name || '';
    if (!FACIAL_MORPH_MESH_REGEX.test(meshName)) return;
    const dict = obj.morphTargetDictionary;
    const keys = Object.keys(dict).filter((k) => !PROTECTED_MORPH_TARGETS.has(k));
    if (keys.length === 0) return;
    const facialIndices = keys.map((k) => dict[k]).filter((idx) => idx >= 0 && idx < obj.morphTargetInfluences.length);
    morphMeshes.push({ mesh: obj, dict, influences: obj.morphTargetInfluences, facialIndices });
    for (const k of keys) allTargetNames.add(k);
  });

  const currentWeights = new Map();
  const targetWeights = new Map();

  // Natural auto-blink state
  let blinkCooldown = 2.2 + Math.random() * 2.4;
  let blinkTimer = -1;
  const BLINK_DURATION = 0.15;

  // Temporary touch reaction pulse
  let reactionPreset = null;
  let reactionTimeLeft = 0;

  function triggerReaction(zone, mood = 50) {
    if (formKey === 'mask') {
      reactionPreset = (zone === 'touch_body') ? 'react_mask_tease' : 'react_head_shy';
    } else if (zone === 'touch_body') {
      reactionPreset = 'react_body_fluster';
    } else {
      reactionPreset = mood >= 45 ? 'react_head_shy' : 'react_head_surprised';
    }
    reactionTimeLeft = 2.1;
  }

  function clearAll() {
    for (const entry of morphMeshes) {
      for (const i of entry.facialIndices) {
        entry.influences[i] = 0;
      }
    }
    currentWeights.clear();
  }

  function addPreset(presetName, weight = 1.0) {
    const p = PRESETS[presetName];
    if (!p || weight <= 1e-4) return;
    for (const [k, v] of Object.entries(p)) {
      const prev = targetWeights.get(k) || 0;
      targetWeights.set(k, clamp01(Math.max(prev, v * weight)));
    }
  }

  function getMoodBasePreset(mood) {
    if (formKey === 'mask') {
      if (mood <= 30) return 'mask_low';
      if (mood <= 70) return 'mask_mid';
      return 'mask_high';
    }
    if (mood <= 30) return 'normal_low';
    if (mood <= 70) return 'normal_mid';
    return 'normal_high';
  }

  /**
   * Update facial blendshapes every frame.
   * @param {number} dt - clamped delta time
   * @param {object} opts - { poseMode, mood, txOverlay }
   */
  function update(dt, opts = {}) {
    if (morphMeshes.length === 0) return;

    const poseMode = opts.poseMode || 'idle';
    const mood = opts.mood ?? 50;
    const txOverlay = opts.txOverlay || null;
    const wTx = txOverlay ? clamp01(txOverlay.weight || 0) : 0;

    // Rest Pose (T-Pose): neutral zero blendshapes for clean inspection
    if (poseMode === 'rest' && wTx <= 1e-4) {
      clearAll();
      return;
    }

    targetWeights.clear();

    // 1. Mood baseline (fades out while transformation expression is driving face)
    const moodWeight = 1.0 - wTx * 0.85;
    if (moodWeight > 0.02) {
      addPreset(getMoodBasePreset(mood), moodWeight);
    }

    // 2. Temporary touch reaction pulse
    if (reactionTimeLeft > 0) {
      reactionTimeLeft = Math.max(0, reactionTimeLeft - dt);
      const fade = Math.min(1, reactionTimeLeft / 0.45);
      if (reactionPreset && wTx <= 0.05) {
        addPreset(reactionPreset, fade);
      }
      if (reactionTimeLeft <= 0) reactionPreset = null;
    }

    // 3. Transformation facial choreography (highest priority)
    if (wTx > 1e-4 && txOverlay?.expressionPreset) {
      addPreset(txOverlay.expressionPreset, clamp01(txOverlay.expressionWeight ?? wTx));
    }

    // 4. Natural auto-blink (suppressed if eyes are already squinting/wincing/winking)
    const eyeBusy = (targetWeights.get('e05_damage') || 0)
      + (targetWeights.get('e04_warai') || 0)
      + (targetWeights.get('e09_wink_R') || 0)
      + (targetWeights.get('e08_odoroki') || 0);

    if (blinkTimer >= 0) {
      blinkTimer += dt;
      if (blinkTimer >= BLINK_DURATION) {
        blinkTimer = -1;
        blinkCooldown = 2.6 + Math.random() * 2.6;
      } else if (eyeBusy < 0.35) {
        const half = BLINK_DURATION * 0.5;
        const bVal = blinkTimer < half ? (blinkTimer / half) : (1.0 - (blinkTimer - half) / half);
        targetWeights.set('e01_close', Math.max(targetWeights.get('e01_close') || 0, clamp01(bVal)));
      }
    } else {
      blinkCooldown -= dt;
      if (blinkCooldown <= 0) {
        if (eyeBusy < 0.35) {
          blinkTimer = 0;
        } else {
          blinkCooldown = 1.2;
        }
      }
    }

    // Smooth exponential interpolation for all active targets (fast for blink, smooth for expressions)
    const keysToUpdate = new Set([...currentWeights.keys(), ...targetWeights.keys()]);
    const smoothK = 1 - Math.exp(-9.5 * dt);
    const blinkK = 1 - Math.exp(-32.0 * dt);

    for (const key of keysToUpdate) {
      const cur = currentWeights.get(key) || 0;
      const tgt = targetWeights.get(key) || 0;
      const k = key === 'e01_close' ? blinkK : smoothK;
      const next = Math.abs(tgt - cur) < 0.002 ? tgt : (cur + (tgt - cur) * k);
      if (next <= 0.001 && tgt === 0) {
        currentWeights.delete(key);
      } else {
        currentWeights.set(key, clamp01(next));
      }
    }

    // Apply synchronized morph weights to o_head, o_eyelashes, o_eyelacrimal (never touches Barefoot_Flat)
    for (const entry of morphMeshes) {
      const { dict, influences, facialIndices } = entry;
      for (const i of facialIndices) influences[i] = 0;
      for (const [k, val] of currentWeights.entries()) {
        if (PROTECTED_MORPH_TARGETS.has(k)) continue;
        const idx = dict[k];
        if (idx !== undefined && idx >= 0 && idx < influences.length) {
          influences[idx] = val;
        }
      }
    }
  }

  return {
    hasMorphs: morphMeshes.length > 0,
    triggerReaction,
    clearAll,
    update
  };
}
