import { ROM_JOINT_CATALOG } from './joint-limits.js';

// ======================================================
// Collapsible ROM / Joint Test Inspector UI Controller
// ======================================================
// Lets the user test every anatomical joint (head, neck, waist, pelvis, shoulders,
// elbows, wrists, thighs, knees, ankles) across its exact clamped Natural Flexible ROM,
// run smooth Auto-Sweep across all axes, inspect live 0-2 mm hard-stop collision distance,
// and reset individual joints or the entire pose.

export function createRomInspector({
  panelEl,
  toggleBtnEl,
  closeBtnEl,
  jointSelectEl,
  axesContainerEl,
  sweepBtnEl,
  resetJointBtnEl,
  resetAllBtnEl,
  collisionStatusEl,
  getActiveFormObj,
  isTransforming
}) {
  let open = false;
  let sweeping = false;
  let sweepPhase = 0;
  let activeJointId = ROM_JOINT_CATALOG[0]?.id || 'head';
  const sliderRows = new Map(); // axisKey -> { input, valEl, axis }

  function getJointEntry(id) {
    return ROM_JOINT_CATALOG.find((j) => j.id === id) || ROM_JOINT_CATALOG[0];
  }

  function populateSelect() {
    if (!jointSelectEl) return;
    jointSelectEl.textContent = '';
    for (const j of ROM_JOINT_CATALOG) {
      const opt = document.createElement('option');
      opt.value = j.id;
      opt.textContent = j.label;
      jointSelectEl.appendChild(opt);
    }
    jointSelectEl.value = activeJointId;
  }

  function renderAxesForActiveJoint() {
    if (!axesContainerEl) return;
    axesContainerEl.textContent = '';
    sliderRows.clear();

    const entry = getJointEntry(activeJointId);
    const rig = getActiveFormObj?.()?.rig;
    const curVals = rig?.getUserPoseValues?.() || {};

    for (const ax of entry.axes) {
      const row = document.createElement('div');
      row.className = 'rom-axis-row';

      const head = document.createElement('div');
      head.className = 'rom-axis-head';

      const lbl = document.createElement('span');
      lbl.className = 'rom-axis-label';
      lbl.textContent = ax.label;

      const offset = ax.displayOffset || 0;
      const rawVal = Number(curVals[ax.key] || 0);
      const valEl = document.createElement('span');
      valEl.className = 'rom-axis-val';
      valEl.textContent = `${Math.round(rawVal + offset)}° (${Math.round(ax.min + offset)}°..${Math.round(ax.max + offset)}°)`;

      head.appendChild(lbl);
      head.appendChild(valEl);

      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'rom-axis-slider';
      input.min = String(ax.min);
      input.max = String(ax.max);
      input.step = '0.5';
      input.value = String(rawVal);

      input.addEventListener('input', () => {
        if (isTransforming?.()) return;
        sweeping = false;
        syncSweepButton();
        const v = parseFloat(input.value);
        const activeRig = getActiveFormObj?.()?.rig;
        activeRig?.setUserPoseValue?.(ax.key, v);
        valEl.textContent = `${Math.round(v + offset)}° (${Math.round(ax.min + offset)}°..${Math.round(ax.max + offset)}°)`;
      });

      row.appendChild(head);
      row.appendChild(input);
      axesContainerEl.appendChild(row);
      sliderRows.set(ax.key, { input, valEl, axis: ax });
    }
  }

  function syncSlidersFromRig() {
    const rig = getActiveFormObj?.()?.rig;
    if (!rig?.getUserPoseValues) return;
    const curVals = rig.getUserPoseValues();
    for (const [key, item] of sliderRows.entries()) {
      const rawVal = Number(curVals[key] || 0);
      const offset = item.axis.displayOffset || 0;
      item.input.value = String(rawVal);
      item.valEl.textContent = `${Math.round(rawVal + offset)}° (${Math.round(item.axis.min + offset)}°..${Math.round(item.axis.max + offset)}°)`;
    }
  }

  function syncSweepButton() {
    if (!sweepBtnEl) return;
    sweepBtnEl.classList.toggle('active', sweeping);
    sweepBtnEl.setAttribute('aria-pressed', sweeping ? 'true' : 'false');
    sweepBtnEl.textContent = sweeping ? '⏸ หยุด Sweep' : '▶ Auto-Sweep';
  }

  function setOpen(next) {
    open = !!next;
    if (!open && sweeping) {
      sweeping = false;
      syncSweepButton();
    }
    panelEl?.classList.toggle('open', open);
    panelEl?.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (toggleBtnEl) {
      toggleBtnEl.classList.toggle('active', open);
      toggleBtnEl.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    if (open) {
      renderAxesForActiveJoint();
      updateCollisionReadout();
    }
  }

  function updateCollisionReadout() {
    if (!collisionStatusEl) return;
    const rig = getActiveFormObj?.()?.rig;
    const st = rig?.getLastCollisionStats?.();
    if (!st) {
      collisionStatusEl.textContent = '🛡️ ระยะชิด: —';
      collisionStatusEl.dataset.state = 'clear';
      return;
    }
    const mm = Number.isFinite(st.minClearanceMm) ? st.minClearanceMm : 999;
    const pair = st.hitPair && st.hitPair !== 'none' ? ` (${st.hitPair})` : '';
    if (st.resolvedCount > 0 || mm <= 0.5) {
      collisionStatusEl.textContent = `🛑 Hard-Stop: ${mm.toFixed(1)} มม.${pair}`;
      collisionStatusEl.dataset.state = 'hit';
    } else if (mm <= 4.0) {
      collisionStatusEl.textContent = `🟡 ชิดผิว: ${mm.toFixed(1)} มม.${pair}`;
      collisionStatusEl.dataset.state = 'close';
    } else {
      collisionStatusEl.textContent = `🟢 ปกติ: ${mm > 200 ? '>200' : mm.toFixed(1)} มม.${pair}`;
      collisionStatusEl.dataset.state = 'clear';
    }
  }

  function update(dt) {
    if (!open) return;
    const rig = getActiveFormObj?.()?.rig;
    if (sweeping && rig && !isTransforming?.()) {
      const entry = getJointEntry(activeJointId);
      const axes = entry.axes || [];
      if (axes.length > 0) {
        // 3.6 seconds per axis cycle: 0 -> max -> min -> 0 smoothly
        sweepPhase += Math.min(Math.max(dt || 0.016, 0.001), 0.05) * 1.75;
        const cycleLen = Math.PI * 2;
        const axisIdx = Math.floor(sweepPhase / cycleLen) % axes.length;
        const localPhase = sweepPhase % cycleLen;
        const s = Math.sin(localPhase);

        for (let i = 0; i < axes.length; i++) {
          const ax = axes[i];
          if (i === axisIdx) {
            const target = s >= 0 ? s * ax.max : -s * ax.min;
            rig.setUserPoseValue?.(ax.key, target);
          } else {
            rig.setUserPoseValue?.(ax.key, 0);
          }
        }
        syncSlidersFromRig();
      }
    }
    updateCollisionReadout();
  }

  // Wire UI events
  populateSelect();
  renderAxesForActiveJoint();
  syncSweepButton();

  toggleBtnEl?.addEventListener('click', () => {
    setOpen(!open);
  });

  closeBtnEl?.addEventListener('click', () => {
    setOpen(false);
  });

  jointSelectEl?.addEventListener('change', () => {
    activeJointId = jointSelectEl.value;
    sweepPhase = 0;
    renderAxesForActiveJoint();
  });

  sweepBtnEl?.addEventListener('click', () => {
    if (isTransforming?.()) return;
    sweeping = !sweeping;
    if (sweeping) sweepPhase = 0;
    syncSweepButton();
  });

  resetJointBtnEl?.addEventListener('click', () => {
    sweeping = false;
    syncSweepButton();
    const rig = getActiveFormObj?.()?.rig;
    rig?.resetJointGroup?.(activeJointId);
    syncSlidersFromRig();
    updateCollisionReadout();
  });

  resetAllBtnEl?.addEventListener('click', () => {
    sweeping = false;
    syncSweepButton();
    const rig = getActiveFormObj?.()?.rig;
    rig?.resetUserPose?.();
    syncSlidersFromRig();
    updateCollisionReadout();
  });

  return {
    setOpen,
    isOpen: () => open,
    isSweeping: () => sweeping,
    syncSlidersFromRig,
    update
  };
}
