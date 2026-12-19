// ======================================================
// Dynamic GLB Clothing & Accessory Scanner
// ======================================================
// Automatically scans real meshes of the currently active GLB form,
// excludes body skin / head / eyes / lashes / teeth / tongue / hair,
// groups multi-part items cleanly, and builds toggle controls.

const EXCLUDED_MESH_REGEX = /(o_body|body_cf|o_head|^head$|eyebase|eyelacrimal|eyelash|lash|o_tooth|tooth|teeth|o_tang|tongue|hair)/i;
const BAREFOOT_MORPH_NAME = 'Barefoot_Flat';
const BAREFOOT_TARGET_MESH_REGEX = /^(o_body_cf\.001|o_panst_a)$/i;
const HEEL_SHOE_MESH_REGEX = /^(o_shoes_beasan1)$/i;

const CLOTHING_RULES = [
  { key: 'glasses',   regex: /(o_glasses_typeH_00_03(_r)?|glasses|megane)/i,                 label: 'แว่นตา',               icon: '👓', order: 10 },
  { key: 'top',       regex: /(o_top_yshirt1_a|o_top_|yshirt|shirt|camisole|blouse|jacket|coat)/i, label: 'เสื้อตัวบน',      icon: '👚', order: 20 },
  { key: 'bustier',   regex: /(o_bustier_a\.\d+|bustier|corset)/i,                           label: 'เสื้อตัวบน (เกาะอก)', icon: '👚', order: 22 },
  { key: 'bra',       regex: /(o_bra_a|o_bra|bra)/i,                                         label: 'บรา',                  icon: '👙', order: 25 },
  { key: 'skirt',     regex: /(o_bot_skirt01_a_0|o_bot_skirt_tsk3_a|skirt|o_bot_|pants|trouser)/i, label: 'กระโปรง/ท่อนล่าง', icon: '👗', order: 30 },
  { key: 'shorts',    regex: /(o_shorts_a|o_shorts|panties|brief|underwear)/i,               label: 'กางเกงชั้นใน',         icon: '🩲', order: 35 },
  { key: 'nails',     regex: /(o_gloves_longnails|longnails|gloves_nails|nails)/i,           label: 'เล็บยาว',              icon: '💅', order: 38 },
  { key: 'gloves',    regex: /(glove)/i,                                                     label: 'ถุงมือ',               icon: '🧤', order: 40 },
  { key: 'watch',     regex: /(tokei2_de_tokei2|tokei2_re|tokei|watch|bracelet|ring)/i,      label: 'นาฬิกา/เครื่องประดับ', icon: '⌚', order: 45 },
  { key: 'stockings', regex: /(o_panst_a|panst|stocking|socks|tights)/i,                     label: 'ถุงน่อง',              icon: '🧦', order: 50 },
  { key: 'shoes',     regex: /(o_shoes_cmsneak1|o_shoes_beasan1|shoes|sneak|pump|boot|heel|sandal)/i, label: 'รองเท้า',      icon: '👠', order: 60 }
];

function prettifyMeshName(rawName) {
  const clean = (rawName || 'item')
    .replace(/^o_/i, '')
    .replace(/\.\d+$/, '')
    .replace(/_/g, ' ')
    .trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'เครื่องแต่งกาย';
}

/**
 * Scan a loaded GLB root and return toggleable clothing/accessory groups.
 * Automatically omits categories that have no matching meshes in the active GLB,
 * and binds "Barefoot_Flat" morph targets (o_body_cf.001 + o_panst_a) + root floor Y
 * to high-heel shoe visibility (o_shoes_beasan1) without rotating ankle bones.
 */
export function scanClothingItems(modelRoot, groundInfo = null) {
  const groupMap = new Map();
  const barefootMorphEntries = [];
  const heelShoeMeshes = [];

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = obj.name || '';
    if (!name) return;

    // Collect Barefoot_Flat morph targets (e.g. o_body_cf.001 and o_panst_a in kead_after.glb)
    const bfIdx = obj.morphTargetDictionary?.[BAREFOOT_MORPH_NAME];
    if (bfIdx !== undefined && Array.isArray(obj.morphTargetInfluences)) {
      if (BAREFOOT_TARGET_MESH_REGEX.test(name) || barefootMorphEntries.every((e) => e.mesh !== obj)) {
        barefootMorphEntries.push({ mesh: obj, name, index: bfIdx });
      }
    }

    if (HEEL_SHOE_MESH_REGEX.test(name)) {
      heelShoeMeshes.push(obj);
    }

    if (EXCLUDED_MESH_REGEX.test(name)) return;

    let matchedRule = null;
    for (const rule of CLOTHING_RULES) {
      if (rule.regex.test(name)) {
        matchedRule = rule;
        break;
      }
    }

    const groupKey = matchedRule ? matchedRule.key : `mesh_${name.replace(/\.\d+$/, '').toLowerCase()}`;
    if (!groupMap.has(groupKey)) {
      groupMap.set(groupKey, {
        key: groupKey,
        label: matchedRule ? matchedRule.label : prettifyMeshName(name),
        icon: matchedRule ? matchedRule.icon : '✨',
        order: matchedRule ? matchedRule.order : 90,
        meshes: [],
        visible: true
      });
    }
    const entry = groupMap.get(groupKey);
    entry.meshes.push(obj);
    entry.visible = entry.visible && obj.visible;
  });

  // Fallback to generic shoes group if model has Barefoot_Flat morph targets and another heel mesh name
  if (heelShoeMeshes.length === 0 && barefootMorphEntries.length > 0 && groupMap.has('shoes')) {
    heelShoeMeshes.push(...groupMap.get('shoes').meshes);
  }

  const heeledGroundY = groundInfo?.heeledGroundY ?? modelRoot.position.y;
  const barefootGroundY = groundInfo?.barefootGroundY ?? heeledGroundY;
  let barefootActive = false;

  function syncBarefootState() {
    if (barefootMorphEntries.length === 0 || heelShoeMeshes.length === 0) {
      barefootActive = false;
      return false;
    }
    const shoesVisible = heelShoeMeshes.some((m) => m.visible);
    const nextBarefoot = !shoesVisible;
    const morphVal = nextBarefoot ? 1.0 : 0.0;

    for (const entry of barefootMorphEntries) {
      entry.mesh.morphTargetInfluences[entry.index] = morphVal;
    }

    modelRoot.position.y = nextBarefoot ? barefootGroundY : heeledGroundY;
    modelRoot.updateMatrixWorld(true);
    barefootActive = nextBarefoot;
    return barefootActive;
  }

  const items = Array.from(groupMap.values()).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));

  function setItemVisible(key, visible) {
    const item = groupMap.get(key);
    if (!item) return false;
    item.visible = !!visible;
    for (const m of item.meshes) {
      m.visible = item.visible;
    }
    syncBarefootState();
    return true;
  }

  function toggleItem(key) {
    const item = groupMap.get(key);
    if (!item) return null;
    const next = !item.visible;
    setItemVisible(key, next);
    return next;
  }

  function setAllVisible(visible) {
    const v = !!visible;
    for (const item of items) {
      item.visible = v;
      for (const m of item.meshes) {
        m.visible = v;
      }
    }
    syncBarefootState();
  }

  // Ensure initial state matches initial shoe visibility (heels on -> Barefoot_Flat = 0.0)
  syncBarefootState();

  return {
    items,
    setItemVisible,
    toggleItem,
    setAllVisible,
    syncBarefootState,
    isBarefoot: () => barefootActive,
    hasBarefootMorph: barefootMorphEntries.length > 0 && heelShoeMeshes.length > 0
  };
}
