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
  { id: 'head',   label: 'ศีรษะ' },
  { id: 'chest',  label: 'ลำตัว/สะโพก' },
  { id: 'elbowL', label: 'แขนซ้าย' },
  { id: 'handL',  label: 'มือซ้าย' },
  { id: 'elbowR', label: 'แขนขวา' },
  { id: 'handR',  label: 'มือขวา' },
  { id: 'kneeL',  label: 'ขาซ้าย' },
  { id: 'footL',  label: 'เท้าซ้าย' },
  { id: 'kneeR',  label: 'ขาขวา' },
  { id: 'footR',  label: 'เท้าขวา' }
];

const _proj = new THREE.Vector3();
const _camDir = new THREE.Vector3();

export function createBoneManipulator({
  layerEl,
  svgEl,
  handlesEl,
  statusEl,
  camera,
  controls,
  getActiveFormObj,
  getPoseMode,
  isTransforming
}) {
  let active = false;
  let draggingId = null;
  let dragPointerId = null;
  let lastClientX = 0;
  let lastClientY = 0;

  const lineEls = [];
  const handleMap = new Map();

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
      btn.dataset.handleId = h.id;
      btn.setAttribute('aria-label', `ดึงขยับ${h.label}`);
      btn.title = `ลากเพื่อขยับ${h.label}`;

      const tip = document.createElement('span');
      tip.className = 'bone-handle-tip';
      tip.textContent = h.label;
      btn.appendChild(tip);

      btn.addEventListener('pointerdown', (e) => {
        if (!active || isTransforming?.()) return;
        e.stopPropagation();
        e.preventDefault();
        draggingId = h.id;
        dragPointerId = e.pointerId;
        lastClientX = e.clientX;
        lastClientY = e.clientY;
        controls.enabled = false;
        btn.classList.add('is-dragging');
        try { btn.setPointerCapture(e.pointerId); } catch (_) {}
        if (statusEl) statusEl.textContent = `กำลังดึง: ${h.label}`;
      });

      btn.addEventListener('pointermove', (e) => {
        if (draggingId !== h.id || e.pointerId !== dragPointerId) return;
        e.stopPropagation();
        e.preventDefault();
        const vw = Math.max(1, window.innerWidth);
        const vh = Math.max(1, window.innerHeight);
        const dxNorm = (e.clientX - lastClientX) / Math.min(vw, vh);
        const dyNorm = (e.clientY - lastClientY) / Math.min(vw, vh);
        lastClientX = e.clientX;
        lastClientY = e.clientY;

        const formObj = getActiveFormObj?.();
        if (formObj?.rig?.adjustUserPose) {
          _camDir.subVectors(camera.position, controls.target);
          const facingSign = _camDir.z >= 0 ? 1 : -1;
          formObj.rig.adjustUserPose(h.id, dxNorm, dyNorm, facingSign);
        }
      });

      const endDrag = (e) => {
        if (draggingId !== h.id || (dragPointerId !== null && e.pointerId !== dragPointerId)) return;
        draggingId = null;
        controls.enabled = true;
        btn.classList.remove('is-dragging');
        try {
          if (dragPointerId !== null && btn.hasPointerCapture(dragPointerId)) {
            btn.releasePointerCapture(dragPointerId);
          }
        } catch (_) {}
        dragPointerId = null;
        if (statusEl) statusEl.textContent = '🦴 ลากจุดข้อต่อเพื่อจัดท่า';
      };

      btn.addEventListener('pointerup', endDrag);
      btn.addEventListener('pointercancel', endDrag);

      handlesEl.appendChild(btn);
      handleMap.set(h.id, btn);
    }
  }

  function setActive(next) {
    active = !!next;
    if (!active && draggingId !== null) {
      draggingId = null;
      dragPointerId = null;
      controls.enabled = true;
      for (const btn of handleMap.values()) btn.classList.remove('is-dragging');
    }
    document.body.classList.toggle('bone-mode-active', active);
    layerEl?.classList.toggle('open', active);
    layerEl?.setAttribute('aria-hidden', active ? 'false' : 'true');
    if (statusEl && active) {
      statusEl.textContent = '🦴 ลากจุดข้อต่อเพื่อจัดท่า';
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

    const vw = window.innerWidth;
    const vh = window.innerHeight;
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
    isActive: () => active,
    isDragging: () => draggingId !== null,
    update
  };
}
