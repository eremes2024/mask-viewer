// ======================================================
// Dynamic GLB Clothing & Accessory Scanner
// ======================================================
// Automatically scans real meshes of the currently active GLB form,
// excludes body skin / head / eyes / lashes / teeth / tongue / hair,
// groups multi-part items cleanly, and builds toggle controls.

const EXCLUDED_MESH_REGEX = /(o_body|body_cf|o_head|^head$|eyebase|eyelacrimal|eyelash|lash|o_tooth|tooth|teeth|o_tang|tongue|hair)/i;

const CLOTHING_RULES = [
  { key: 'glasses',   regex: /(glasses|megane)/i,                       label: 'แว่นตา',        icon: '👓', order: 10 },
  { key: 'top',       regex: /(o_top_|yshirt|shirt|camisole|blouse|jacket|coat)/i, label: 'เสื้อตัวบน', icon: '👚', order: 20 },
  { key: 'bustier',   regex: /(bustier|corset)/i,                       label: 'บอดี้สูท/บัสติเยร์', icon: '🖤', order: 22 },
  { key: 'bra',       regex: /(o_bra|bra)/i,                            label: 'บรา',          icon: '👙', order: 25 },
  { key: 'skirt',     regex: /(skirt|o_bot_|pants|trouser)/i,           label: 'กระโปรง/ท่อนล่าง', icon: '👗', order: 30 },
  { key: 'shorts',    regex: /(o_shorts|panties|brief|underwear)/i,     label: 'กางเกงชั้นใน',   icon: '🩲', order: 35 },
  { key: 'gloves',    regex: /(glove)/i,                                label: 'ถุงมือ',         icon: '🧤', order: 40 },
  { key: 'watch',     regex: /(tokei|watch|bracelet|ring)/i,            label: 'นาฬิกา/เครื่องประดับ', icon: '⌚', order: 45 },
  { key: 'stockings', regex: /(panst|stocking|socks|tights)/i,          label: 'ถุงน่อง',        icon: '🧦', order: 50 },
  { key: 'shoes',     regex: /(shoes|sneak|pump|boot|heel|sandal)/i,    label: 'รองเท้า',        icon: '👠', order: 60 }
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
 * Scan a loaded GLB root and return an array of toggleable clothing/accessory groups.
 */
export function scanClothingItems(modelRoot) {
  const groupMap = new Map();

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    const name = obj.name || '';
    if (!name || EXCLUDED_MESH_REGEX.test(name)) return;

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

  const items = Array.from(groupMap.values()).sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));

  function setItemVisible(key, visible) {
    const item = groupMap.get(key);
    if (!item) return false;
    item.visible = !!visible;
    for (const m of item.meshes) {
      m.visible = item.visible;
    }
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
  }

  return {
    items,
    setItemVisible,
    toggleItem,
    setAllVisible
  };
}
