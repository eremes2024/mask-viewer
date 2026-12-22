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

export const EXPRESSION_OPTIONS = [
  { id: 'normal',        label: 'ปกติ',             icon: '🙂', side: 'left' },
  { id: 'smile',         label: 'ยิ้ม',             icon: '😊', side: 'left' },
  { id: 'laugh',         label: 'หัวเราะ',          icon: '😄', side: 'left' },
  { id: 'tongue_tease',  label: 'แลบลิ้น (หลอก)',   icon: '😜', side: 'left' },
  { id: 'tongue_hungry', label: 'แลบลิ้น (หิวมาก)', icon: '😋', side: 'right' },
  { id: 'angry',         label: 'โกรธ',             icon: '😠', side: 'right' },
  { id: 'pout',          label: 'งอน',              icon: '😤', side: 'right' }
];

const PRESETS = {
  neutral: {},
  normal_low:  { g05_kanasimi1: 0.55, k05_fukure: 0.45 },
  normal_mid:  { k01_warai1: 0.14 },
  normal_high: { e04_warai: 0.32, g01_warai1: 0.40, k01_warai1: 0.55 },

  mask_low:    { e13_ikari: 0.48, g03_ikari1: 0.55, k04_ikari: 0.45 },
  mask_mid:    { e12_wink_half: 0.20, g01_warai1: 0.25, k07_rightup: 0.48 },
  mask_high:   { e12_wink_half: 0.34, g01_warai1: 0.45, k02_warai2: 0.48, k07_rightup: 0.42 },

  // 7 User-selectable facial expression presets (synced across o_head, o_eyelashes, o_tang, o_tooth)
  expr_smile: {
    e04_warai: 0.42,
    g01_warai1: 0.48,
    k01_warai1: 0.78
  },
  expr_laugh: {
    e04_warai: 0.85,
    g02_warai2: 0.72,
    k02_warai2_op: 0.92,
    k09_open1: 0.30
  },
  expr_tongue_tease: {
    e09_wink_R: 0.88,
    g01_warai1: 0.55,
    g09_up_R: 0.35,
    k23_tehepero: 0.90,
    k13_sitadasi1: 0.25
  },
  expr_tongue_hungry: {
    e08_odoroki: 0.35,
    e12_wink_half: 0.28,
    g08_up: 0.52,
    k15_sitadasi3: 0.98,
    k10_open2: 0.42,
    k16_ahe1: 0.22
  },
  expr_angry: {
    e13_ikari: 0.92,
    g04_ikari2: 0.92,
    k04_ikari_op: 0.72,
    k04_ikari: 0.35
  },
  expr_pout: {
    e12_wink_half: 0.38,
    e13_ikari: 0.25,
    g05_kanasimi1: 0.68,
    g03_ikari1: 0.32,
    k05_fukure: 0.96
  },

  // Touch reaction pulses
  react_head_shy:      { e04_warai: 0.55, g01_warai1: 0.45, k01_warai1: 0.52 },
  react_head_surprised:{ e08_odoroki: 0.55, g08_up: 0.50, k09_open1: 0.28 },
  react_body_fluster:  { e08_odoroki: 0.72, g08_up: 0.55, k09_open1: 0.42 },
  react_mask_tease:    { e09_wink_R: 0.72, g01_warai1: 0.45, k07_rightup: 0.62, k01_warai1: 0.25 },

  // 3-Tier Mood Transformation presets
  // Tier 1: Low mood (0-30%) — displeased resisting -> moderate pain -> cold subtle smile
  tx_low_start:   { e13_ikari: 0.78, g04_ikari2: 0.85, k04_ikari: 0.72 },
  tx_low_mid:     { e05_damage: 0.62, g07_damage: 0.58, k06_damage_op: 0.48 },
  tx_low_end:     { e12_wink_half: 0.36, e13_ikari: 0.28, g03_ikari1: 0.32, k07_rightup: 0.44 },

  // Tier 2: Mid mood (30-80%) — surprised -> severe pain -> surprised sly grin
  tx_mid_start:   { e08_odoroki: 0.72, g08_up: 0.68, k09_open1: 0.40 },
  tx_mid_mid:     { e05_damage: 0.95, g07_damage: 0.90, k06_damage_op: 0.82 },
  tx_mid_end:     { e08_odoroki: 0.32, e12_wink_half: 0.28, g08_up: 0.35, k07_rightup: 0.74, k01_warai1: 0.34 },

  // Tier 3: High mood (80-100%) — calm bracing -> tense enduring pain -> seductive smile
  tx_high_start:  { e12_wink_half: 0.26, g05_kanasimi1: 0.22, k01_warai1: 0.16 },
  tx_high_mid:    { e05_damage: 0.72, e01_close: 0.35, g07_damage: 0.65, k06_damage: 0.62 },
  tx_high_end:    { e12_wink_half: 0.52, e04_warai: 0.24, g01_warai1: 0.48, k02_warai2: 0.52, k07_rightup: 0.56, k11_kiss: 0.24 },

  // Legacy/Takeoff presets
  tx_surprised:   { e08_odoroki: 0.65, g08_up: 0.62, k09_open1: 0.38 },
  tx_suction:     { e05_damage: 0.85, g07_damage: 0.78, k06_damage_op: 0.62 },
  tx_mask_awaken: { e12_wink_half: 0.32, g01_warai1: 0.45, k07_rightup: 0.68, k01_warai1: 0.30 },
  tx_takeoff_pull:{ e05_damage: 0.65, g07_damage: 0.60, k06_damage: 0.52 },
  tx_relief:      { e04_warai: 0.30, g05_kanasimi1: 0.32, k09_open1: 0.22 },

  // Story & Night Lab pose facial presets
  expr_skeptic:         { e12_wink_half: 0.24, g03_ikari1: 0.36, g05_kanasimi1: 0.16, k05_fukure: 0.18 },
  expr_gentle_smile:    { e04_warai: 0.24, g01_warai1: 0.30, k01_warai1: 0.44 },
  expr_tease_smile:     { e12_wink_half: 0.22, e04_warai: 0.20, g01_warai1: 0.36, k07_rightup: 0.52, k01_warai1: 0.26 },
  expr_shock:           { e08_odoroki: 0.85, g08_up: 0.82, k09_open1: 0.58, k06_damage_op: 0.22 },
  expr_confident_smirk: { e12_wink_half: 0.34, g01_warai1: 0.38, k07_rightup: 0.58, k02_warai2: 0.34 },
  expr_flustered:       { e08_odoroki: 0.50, e12_wink_half: 0.20, g08_up: 0.46, g05_kanasimi1: 0.28, k09_open1: 0.30, k05_fukure: 0.22 }
};

const POSE_DEFAULT_EXPRESSION = {
  lab_skeptic:    'expr_skeptic',
  lab_phone:      'expr_gentle_smile',
  lab_tease:      'expr_tease_smile',
  mask_shock:     'expr_shock',
  mask_reveal:    'expr_confident_smirk',
  flash_startled: 'expr_flustered'
};

// Cross-mesh semantic mapping because HS2 GLBs number o_head, o_tang, and o_tooth morphs differently:
//   o_head:  k13_sitadasi1, k14_sitadasi2, k15_sitadasi3, k23_tehepero, k16_ahe1, k17_ahe2, k09_open1, k10_open2
//   o_tang:  k05_sitadasi1, k06_sitadasi2, k07_sitadasi3, k10_tehepero, k08_ahe1, k09_ahe2, k02_open1, k03_open2
//   o_tooth: k05_sitadasi,  k06_ahe1,      k02_open1,     k03_open2
const TONGUE_ALIAS_RULES = {
  k23_tehepero:  [{ match: /tehepero/i, scale: 1.0 }, { match: /sitadasi1/i, scale: 0.35 }],
  k13_sitadasi1: [{ match: /sitadasi1/i, scale: 1.0 }],
  k14_sitadasi2: [{ match: /sitadasi2/i, scale: 1.0 }],
  k15_sitadasi3: [{ match: /sitadasi3/i, scale: 1.0 }, { match: /open2/i, scale: 0.35 }],
  k16_ahe1:      [{ match: /ahe1/i, scale: 0.85 }],
  k17_ahe2:      [{ match: /ahe2/i, scale: 0.85 }],
  k09_open1:     [{ match: /open1/i, scale: 0.85 }],
  k10_open2:     [{ match: /open2/i, scale: 0.85 }],
  k02_warai2_op: [{ match: /open1/i, scale: 0.60 }]
};

const TEETH_ALIAS_RULES = {
  k23_tehepero:  [{ match: /sitadasi/i, scale: 0.78 }],
  k13_sitadasi1: [{ match: /sitadasi/i, scale: 0.85 }],
  k14_sitadasi2: [{ match: /sitadasi/i, scale: 0.92 }],
  k15_sitadasi3: [{ match: /sitadasi/i, scale: 1.0 }, { match: /open2/i, scale: 0.45 }],
  k16_ahe1:      [{ match: /ahe1/i, scale: 0.85 }],
  k17_ahe2:      [{ match: /ahe1/i, scale: 0.85 }],
  k09_open1:     [{ match: /open1/i, scale: 0.90 }],
  k10_open2:     [{ match: /open2/i, scale: 0.95 }],
  k02_warai2_op: [{ match: /open1/i, scale: 0.75 }],
  k04_ikari_op:  [{ match: /open1/i, scale: 0.48 }],
  k06_damage_op: [{ match: /open1/i, scale: 0.65 }]
};

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

const FACIAL_MORPH_MESH_REGEX = /(o_head|^head$|eyelash|eyelacrimal|o_tooth|tooth|o_tang|tongue)/i;
const PROTECTED_MORPH_TARGETS = new Set(['Barefoot_Flat']);

function classifyFacialRole(meshName) {
  const n = (meshName || '').toLowerCase();
  if (n.includes('tang') || n.includes('tongue')) return 'tongue';
  if (n.includes('tooth') || n.includes('teeth')) return 'teeth';
  if (n.includes('lash')) return 'eyelashes';
  return 'head';
}

function resolveMeshAliases(dict, role) {
  const rules = role === 'tongue' ? TONGUE_ALIAS_RULES : (role === 'teeth' ? TEETH_ALIAS_RULES : null);
  if (!rules) return null;
  const dictKeys = Object.keys(dict);
  const resolved = new Map();
  for (const [srcKey, targets] of Object.entries(rules)) {
    const matched = [];
    for (const rule of targets) {
      const foundKey = dictKeys.find((k) => rule.match.test(k));
      if (foundKey !== undefined && dict[foundKey] !== undefined) {
        matched.push({ index: dict[foundKey], scale: rule.scale });
      }
    }
    if (matched.length > 0) {
      resolved.set(srcKey, matched);
    }
  }
  return resolved;
}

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
    const role = classifyFacialRole(meshName);
    const aliasMap = resolveMeshAliases(dict, role);
    morphMeshes.push({ mesh: obj, role, dict, aliasMap, influences: obj.morphTargetInfluences, facialIndices });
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

  // Dynamic laugh loop clock
  let laughTime = 0;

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
   * @param {object} opts - { poseMode, mood, txOverlay, manualExpression }
   */
  function update(dt, opts = {}) {
    if (morphMeshes.length === 0) return;

    const poseMode = opts.poseMode || 'idle';
    const mood = opts.mood ?? 50;
    const txOverlay = opts.txOverlay || null;
    const manualExpression = opts.manualExpression || 'normal';
    const wTx = txOverlay ? clamp01(txOverlay.weight || 0) : 0;

    // Rest Pose (T-Pose): neutral zero blendshapes for clean inspection
    if (poseMode === 'rest' && wTx <= 1e-4) {
      laughTime = 0;
      clearAll();
      return;
    }

    const isLaughing = manualExpression === 'laugh' && wTx <= 0.05;
    if (isLaughing) {
      laughTime += dt;
    } else {
      laughTime = 0;
    }

    targetWeights.clear();

    // 1. Base expression: user-selected manual expression overrides Mood baseline
    //    ('normal' returns to Mood 1-100 baseline)
    const baseWeight = 1.0 - wTx * 0.88;
    if (baseWeight > 0.02) {
      if (isLaughing) {
        // Gentle natural laugh: happy squinting eyes + softer ~4.5Hz cadence on mouth/jaw
        const breathEnv = 0.60 + 0.40 * Math.sin(laughTime * 1.75);
        const chuckle = 0.5 + 0.5 * Math.sin(laughTime * 4.5 * Math.PI * 2);
        const burst = chuckle * breathEnv;
        targetWeights.set('e04_warai', clamp01(0.88 * baseWeight));
        targetWeights.set('e04_warai_cl', clamp01(0.22 * baseWeight));
        targetWeights.set('g02_warai2', clamp01(0.72 * baseWeight));
        targetWeights.set('g01_warai1', clamp01(0.30 * baseWeight));
        targetWeights.set('k01_warai1', clamp01(0.36 * baseWeight));
        targetWeights.set('k02_warai2_op', clamp01((0.62 + 0.16 * burst) * baseWeight));
        targetWeights.set('k09_open1', clamp01((0.08 + 0.15 * burst) * baseWeight));
      } else {
        const manualPresetName = manualExpression && manualExpression !== 'normal'
          ? `expr_${manualExpression}`
          : null;
        if (manualPresetName && PRESETS[manualPresetName]) {
          addPreset(manualPresetName, baseWeight);
        } else if (POSE_DEFAULT_EXPRESSION[poseMode] && PRESETS[POSE_DEFAULT_EXPRESSION[poseMode]]) {
          addPreset(POSE_DEFAULT_EXPRESSION[poseMode], baseWeight);
        } else {
          addPreset(getMoodBasePreset(mood), baseWeight);
        }
      }
    }

    // 2. Temporary touch reaction pulse (only when no manual expression lock is active)
    if (reactionTimeLeft > 0) {
      reactionTimeLeft = Math.max(0, reactionTimeLeft - dt);
      const fade = Math.min(1, reactionTimeLeft / 0.45);
      if (reactionPreset && wTx <= 0.05 && (!manualExpression || manualExpression === 'normal')) {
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
      + (targetWeights.get('e08_odoroki') || 0)
      + (targetWeights.get('e01_close') || 0);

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

    // Smooth exponential interpolation for all active targets (fast for blink & gentle laugh mouth bounce)
    const keysToUpdate = new Set([...currentWeights.keys(), ...targetWeights.keys()]);
    const smoothK = 1 - Math.exp(-9.5 * dt);
    const laughMouthK = 1 - Math.exp(-15.0 * dt);
    const blinkK = 1 - Math.exp(-32.0 * dt);

    for (const key of keysToUpdate) {
      const cur = currentWeights.get(key) || 0;
      const tgt = targetWeights.get(key) || 0;
      const k = key === 'e01_close'
        ? blinkK
        : (isLaughing && (key === 'k02_warai2_op' || key === 'k09_open1') ? laughMouthK : smoothK);
      const next = Math.abs(tgt - cur) < 0.002 ? tgt : (cur + (tgt - cur) * k);
      if (next <= 0.001 && tgt === 0) {
        currentWeights.delete(key);
      } else {
        currentWeights.set(key, clamp01(next));
      }
    }

    // Apply synchronized morph weights to o_head, o_eyelashes, o_tang, o_tooth (never touches Barefoot_Flat)
    for (const entry of morphMeshes) {
      const { dict, aliasMap, influences, facialIndices } = entry;
      for (const i of facialIndices) influences[i] = 0;
      for (const [k, val] of currentWeights.entries()) {
        if (PROTECTED_MORPH_TARGETS.has(k) || val <= 1e-4) continue;
        const directIdx = dict[k];
        if (directIdx !== undefined && directIdx >= 0 && directIdx < influences.length) {
          influences[directIdx] = Math.max(influences[directIdx], val);
        }
        if (aliasMap) {
          const mapped = aliasMap.get(k);
          if (mapped) {
            for (const m of mapped) {
              if (m.index >= 0 && m.index < influences.length) {
                influences[m.index] = Math.max(influences[m.index], clamp01(val * m.scale));
              }
            }
          }
        }
      }
    }
  }

  return {
    hasMorphs: morphMeshes.length > 0,
    availableMorphs: Array.from(allTargetNames),
    triggerReaction,
    clearAll,
    update
  };
}
