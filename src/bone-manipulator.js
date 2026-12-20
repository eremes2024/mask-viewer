import * as THREE from 'three';

// ======================================================
// Interactive X-Ray Skeleton & Safe Joint Drag Manipulator
// ======================================================
// Works identically on BOTH rigged GLBs (mask form) and static FK GLBs (normal form).
// Draws crisp X-Ray SVG bone segments + touch-friendly draggable joint handles.
// Dragging a handle pauses OrbitControls and adjusts anatomically clamped joint angles;
// releasing holds the pose until the user clicks Reset or switches Pose.

const SVG_NS = 'http://www.w3.org/2000/svg';

const BONE_EDGES = [
  ['hips', 'spine'],
  ['spine', 'chest'],
  ['chest', 'neck'],
  ['neck', 'head'],
  ['chest', 'shoulderL'],
  ['shoulderL', 'elbowL'],
  ['elbowL', 'handL'],
  ['chest', 'shoulderR'],
  ['shoulderR', 'elbowR'],
  ['elbowR', 'handR'],
  ['hips', 'hipL'],
  ['hipL', 'kneeL'],
  ['kneeL', 'footL'],
  ['hips', 'hipR'],
  ['hipR', 'kneeR'],
  ['kneeR', 'footR']
];

const DRAGGABLE_HANDLES = [
  { id: 'head',      label: 'ศีรษะ',          tier: 'core' },
  { id: 'neck',      label: 'คอ',             tier: 'secondary' },
  { id: 'chest',     label: 'อก/ลำตัว',       tier: 'core' },
  { id: 'hips',      label: 'สะโพก/เชิงกราน', tier: 'secondary' },
  { id: 'shoulderL', label: 'ไหล่ซ้าย',        tier: 'shoulder' },
  { id: 'elbowL',    label: 'ศอกซ้าย',         tier: 'limb' },
  { id: 'handL',     label: 'ข้อมือซ้าย',      tier: 'extremity', twistLabel: 'หมุนข้อมือซ้าย' },
  { id: 'shoulderR', label: 'ไหล่ขวา',         tier: 'shoulder' },
  { id: 'elbowR',    label: 'ศอกขวา',          tier: 'limb' },
  { id: 'handR',     label: 'ข้อมือขวา',       tier: 'extremity', twistLabel: 'หมุนข้อมือขวา' },
  { id: 'kneeL',     label: 'เข่าซ้าย',         tier: 'limb' },
  { id: 'footL',     label: 'ข้อเท้าซ้าย',     tier: 'extremity', twistLabel: 'หันข้อเท้าซ้าย' },
  { id: 'kneeR',     label: 'เข่าขวา',          tier: 'limb' },
  { id: 'footR',     label: 'ข้อเท้าขวา',      tier: 'extremity', twistLabel: 'หันข้อเท้าขวา' }
];

const _proj = new THREE.Vector3();
const _camDir = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camFwd = new THREE.Vector3();
const _worldDelta = new THREE.Vector3();
const _dragOriginW = new THREE.Vector3();

export function createBoneManipulator({
  layerEl,
  svgEl,
  handlesEl,
  statusEl,
  twistBtnEl,
  camera,
  controls,
  getActiveFormObj,
  getPoseMode,
  isTransforming
}) {
  let active = false;
  let twistMode = false;
  let draggingId = null;
  let dragPointerId = null;
  let dragUseTwist = false;
  let dragDepthM = 2.0;
  let lastClientX = 0;
  let lastClientY = 0;

  const lineEls = [];
  const handleMap = new Map();

  function getLayerSize() {
    if (layerEl) {
      const rect = layerEl.getBoundingClientRect();
      if (rect.width > 1 && rect.height > 1) {
        return { vw: rect.width, vh: rect.height };
      }
    }
    return {
      vw: Math.max(1, window.innerWidth),
      vh: Math.max(1, window.innerHeight)
    };
  }

  function getIdleStatusText() {
    return twistMode
      ? '🔄 โหมดหันข้อมือ/ข้อเท้า (ลากจุดสีส้มเพื่อหมุน)'
      : '✋ ลากจุดข้อต่อเพื่อจัดท่า (กันทะลุผิวอัตโนมัติ)';
  }

  function syncTwistUI() {
    layerEl?.classList.toggle('is-twist-mode', twistMode);
    if (twistBtnEl) {
      twistBtnEl.classList.toggle('active', twistMode);
      twistBtnEl.setAttribute('aria-pressed', twistMode ? 'true' : 'false');
      twistBtnEl.textContent = twistMode ? '🔄 หันข้อมือ/ข้อเท้า (เปิด)' : '🔄 หันข้อมือ/ข้อเท้า';
    }
    for (const h of DRAGGABLE_HANDLES) {
      const btn = handleMap.get(h.id);
      if (!btn) continue;
      const tip = btn.querySelector('.bone-handle-tip');
      if (tip) {
        tip.textContent = (twistMode && h.twistLabel) ? h.twistLabel : h.label;
      }
      if (h.tier === 'extremity') {
        btn.classList.toggle('is-twist-active', twistMode);
      }
    }
    if (statusEl && active && draggingId === null) {
      statusEl.textContent = getIdleStatusText();
    }
  }

  if (twistBtnEl) {
    twistBtnEl.addEventListener('click', () => {
      twistMode = !twistMode;
      syncTwistUI();
    });
  }

  // Build SVG bone lines once
  if (svgEl) {
    svgEl.textContent = '';
    for (const [a, b] of BONE_EDGES) {
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('class', 'bone-edge-line');
      svgEl.appendChild(line);
      lineEls.push({ a, b, el: line });
    }
  }

  // Build interactive joint handle buttons once
  if (handlesEl) {
    handlesEl.textContent = '';
    for (const h of DRAGGABLE_HANDLES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bone-handle-dot';
      if (h.tier === 'secondary') btn.classList.add('is-secondary');
      else if (h.tier === 'shoulder') btn.classList.add('is-shoulder');
      else if (h.tier === 'extremity') btn.classList.add('is-extremity');
      btn.dataset.handleId = h.id;
      btn.setAttribute('aria-label', `ดึงขยับ${h.label}`);
      btn.title = h.twistLabel
        ? `ลากเพื่อขยับ${h.label} (กด Shift/คลิกขวา หรือเปิดปุ่มหันเพื่อ${h.twistLabel})`
        : `ลากเพื่อขยับ${h.label}`;

      const tip = document.createElement('span');
      tip.className = 'bone-handle-tip';
      tip.textContent = h.label;
      btn.appendChild(tip);

      if (h.tier === 'extremity') {
        btn.addEventListener('contextmenu', (e) => {
          if (active) e.preventDefault();
        });
      }

      btn.addEventListener('pointerdown', (e) => {
        if (!active || isTransforming?.()) return;
        e.stopPropagation();
        e.preventDefault();
        draggingId = h.id;
        dragPointerId = e.pointerId;
        dragUseTwist = h.tier === 'extremity' && (twistMode || e.shiftKey || e.button === 2);
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        controls.enabled = false;
        btn.classList.add('is-dragging');
        if (dragUseTwist) btn.classList.add('is-twisting');
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}

        const formObj = getActiveFormObj?.();
        if (formObj?.rig) {
          formObj.rig.beginUserHandleDrag?.(h.id, { twistMode: dragUseTwist });
          const joints = formObj.rig.getSkeletonJoints?.(getPoseMode?.() || 'idle');
          const pt = joints?.[h.id];
          if (pt) {
            camera.updateMatrixWorld();
            camera.getWorldDirection(_camFwd);
            _dragOriginW.subVectors(pt, camera.position);
            dragDepthM = Math.max(0.25, _dragOriginW.dot(_camFwd));
          } else {
            dragDepthM = Math.max(0.5, camera.position.distanceTo(controls.target));
          }
        }

        if (statusEl) {
          statusEl.textContent = dragUseTwist && h.twistLabel
            ? `กำลัง${h.twistLabel}`
            : `กำลังดึง: ${h.label}`;
        }
      });

      btn.addEventListener('pointermove', (e) => {
        if (draggingId !== h.id || e.pointerId !== dragPointerId) return;
        e.stopPropagation();
        e.preventDefault();
        const { vw, vh } = getLayerSize();
        const dxPx = e.clientX - lastClientX;
        const dyPx = e.clientY - lastClientY;
        const dxNorm = dxPx / Math.min(vw, vh);
        const dyNorm = dyPx / Math.min(vw, vh);
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        const formObj = getActiveFormObj?.();
        if (formObj?.rig?.adjustUserPose) {
          camera.updateMatrixWorld();
          _camDir.subVectors(camera.position, controls.target);
          const facingSign = _camDir.z >= 0 ? 1 : -1;

          // Compute exact 3D camera-plane worldDelta at the dragged joint's camera depth
          const vFovRad = THREE.MathUtils.degToRad(camera.fov || 45);
          const visibleH = 2.0 * Math.tan(vFovRad * 0.5) * dragDepthM;
          const metersPerPx = visibleH / Math.max(1, vh);
          _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
          _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
          _worldDelta.copy(_camRight).multiplyScalar(dxPx * metersPerPx)
            .addScaledVector(_camUp, -dyPx * metersPerPx);

          formObj.rig.adjustUserPose(h.id, dxNorm, dyNorm, facingSign, {
            twistMode: dragUseTwist,
            worldDelta: _worldDelta
          });
        }
      });

      const endDrag = (e) => {
        if (draggingId !== h.id || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
        draggingId = null;
        dragUseTwist = false;
        controls.enabled = true;
        btn.classList.remove('is-dragging', 'is-twisting');
        try {
          if (dragPointerId !== null && btn.hasPointerCapture(dragPointerId)) {
            btn.releasePointerCapture(dragPointerId);
          }
        } catch (_) {}
        dragPointerId = null;
        if (statusEl) statusEl.textContent = getIdleStatusText();
      };

      btn.addEventListener('pointerup', endDrag);
      btn.addEventListener('pointercancel', endDrag);

      handlesEl.appendChild(btn);
      handleMap.set(h.id, btn);
    }
  }

  function setActive(next) {
    active = !!next;
    if (!active) {
      if (draggingId !== null) {
        draggingId = null;
        dragPointerId = null;
        dragUseTwist = false;
        controls.enabled = true;
        for (const btn of handleMap.values()) btn.classList.remove('is-dragging', 'is-twisting');
      }
      if (twistMode) {
        twistMode = false;
      }
    }
    document.body.classList.toggle('bone-mode-active', active);
    layerEl?.classList.toggle('open', active);
    layerEl?.setAttribute('aria-hidden', active ? 'false' : 'true');
    syncTwistUI();
    if (statusEl && active) {
      statusEl.textContent = getIdleStatusText();
    }
    if (active) update();
  }

  function projectPt(worldVec, vw, vh) {
    if (!worldVec) return null;
    _proj.copy(worldVec).project(camera);
    if (_proj.z >= 1.0) return null;
    return {
      x: (_proj.x * 0.5 + 0.5) * vw,
      y: (-_proj.y * 0.5 + 0.5) * vh
    };
  }

  function update() {
    if (!active) return;
    const formObj = getActiveFormObj?.();
    if (!formObj?.rig?.getSkeletonJoints) return;

    const { vw, vh } = getLayerSize();
    const joints = formObj.rig.getSkeletonJoints(getPoseMode?.() || 'idle');
    const projected = {};
    for (const [k, vec] of Object.entries(joints)) {
      projected[k] = projectPt(vec, vw, vh);
    }

    for (const edge of lineEls) {
      const pa = projected[edge.a];
      const pb = projected[edge.b];
      if (!pa || !pb) {
        edge.el.style.display = 'none';
      } else {
        edge.el.style.display = '';
        edge.el.setAttribute('x1', pa.x.toFixed(1));
        edge.el.setAttribute('y1', pa.y.toFixed(1));
        edge.el.setAttribute('x2', pb.x.toFixed(1));
        edge.el.setAttribute('y2', pb.y.toFixed(1));
      }
    }

    for (const [id, btn] of handleMap.entries()) {
      const p = projected[id];
      if (!p) {
        btn.style.display = 'none';
      } else {
        btn.style.display = 'flex';
        btn.style.left = `${p.x.toFixed(1)}px`;
        btn.style.top = `${p.y.toFixed(1)}px`;
      }
    }
  }

  return {
    setActive,
    setTwistMode: (v) => {
      twistMode = !!v;
      syncTwistUI();
    },
    isTwistMode: () => twistMode,
    isActive: () => active,
    isDragging: () => draggingId !== null,
    update
  };
}
