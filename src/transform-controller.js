import * as THREE from 'three';

// ======================================================
// 4-Stage Mask Transformation Controller
// ======================================================
// Stage 1: Wooden Loki-style mask snaps onto cf_J_Head (hidden during Idle)
// Stage 2: Swirling emerald-green magic vortex + green point light surge
// Stage 3: Seamless cross-swap student_01.glb <-> student_01_mask.glb at peak flash
// Stage 4: Vortex fades, wooden mask hides, new form settles (reversible for Unmask)

const _headWorld = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();

function clamp01(t) {
  return t < 0 ? 0 : (t > 1 ? 1 : t);
}

function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Lightweight wooden mask prop used strictly during the 4-stage transformation.
 * Hidden at all times when in Idle.
 */
function createWoodenMaskProp() {
  const group = new THREE.Group();
  group.name = 'TransformWoodenMaskProp';
  group.visible = false;

  // Curved face-plate oval carved wood
  const shellGeo = new THREE.SphereGeometry(0.092, 24, 20, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.24, Math.PI * 0.56);
  shellGeo.scale(0.84, 1.12, 0.72);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c422c,
    roughness: 0.68,
    metalness: 0.14,
    side: THREE.DoubleSide
  });
  const shell = new THREE.Mesh(shellGeo, woodMat);
  shell.rotation.y = Math.PI * 0.5;
  group.add(shell);

  // Subtle carved brow ridge & nose bridge accents
  const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x3b2819, roughness: 0.62, metalness: 0.22 });
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.018), ridgeMat);
  noseBridge.position.set(0, 0.004, 0.056);
  group.add(noseBridge);

  // Glowing emerald eye slits (intensify during Stage 2)
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x6dff47,
    transparent: true,
    opacity: 0.0
  });
  const eyeGeo = new THREE.PlaneGeometry(0.026, 0.011);
  const eyeL = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeL.position.set(-0.026, 0.018, 0.062);
  eyeL.rotation.z = 0.12;
  const eyeR = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeR.position.set(0.026, 0.018, 0.062);
  eyeR.rotation.z = -0.12;
  group.add(eyeL, eyeR);

  return { group, woodMat, eyeGlowMat };
}

/**
 * Swirling emerald magic vortex ring & particles around the character.
 */
function createGreenVortexEffect() {
  const group = new THREE.Group();
  group.name = 'TransformGreenVortex';
  group.visible = false;

  const count = 260;
  const positions = new Float32Array(count * 3);
  const baseAngles = new Float32Array(count);
  const baseHeights = new Float32Array(count);
  const baseRadii = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    baseAngles[i] = Math.random() * Math.PI * 2;
    baseHeights[i] = Math.random() * 1.78;
    baseRadii[i] = 0.28 + Math.random() * 0.42;
    speeds[i] = 2.6 + Math.random() * 3.8;
    positions[i * 3] = Math.cos(baseAngles[i]) * baseRadii[i];
    positions[i * 3 + 1] = baseHeights[i];
    positions[i * 3 + 2] = Math.sin(baseAngles[i]) * baseRadii[i];
  }

  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ptMat = new THREE.PointsMaterial({
    color: 0x66ff44,
    size: 0.042,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const points = new THREE.Points(ptGeo, ptMat);
  group.add(points);

  // Two glowing tornado rings
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x4dff38,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.016, 12, 48), ringMat);
  ring1.rotation.x = Math.PI * 0.5;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.012, 12, 48), ringMat);
  ring2.rotation.x = Math.PI * 0.5;
  group.add(ring1, ring2);

  function update(elapsed, intensity) {
    const active = intensity > 0.005;
    group.visible = active;
    if (!active) return;

    const pos = ptGeo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const ang = baseAngles[i] + elapsed * speeds[i] * (0.6 + intensity * 1.4);
      const y = (baseHeights[i] + elapsed * 0.85 * (0.5 + intensity)) % 1.82;
      const r = baseRadii[i] * (0.72 + 0.38 * Math.sin(y * 3.2 + elapsed * 2.0));
      pos[i * 3] = Math.cos(ang) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(ang) * r;
    }
    ptGeo.attributes.position.needsUpdate = true;

    ptMat.opacity = clamp01(intensity * 0.95);
    ringMat.opacity = clamp01(intensity * 0.65);
    ring1.position.y = 0.25 + ((elapsed * 1.45) % 1.45);
    ring2.position.y = 0.15 + (((elapsed * 1.25) + 0.72) % 1.55);
    ring1.rotation.z = elapsed * 5.0;
    ring2.rotation.z = -elapsed * 4.2;
  }

  return { group, update };
}

export function createTransformController(scene, magicLight, callbacks = {}) {
  const woodenMask = createWoodenMaskProp();
  const vortex = createGreenVortexEffect();
  scene.add(woodenMask.group);
  scene.add(vortex.group);

  const tx = {
    active: false,
    dir: 1,         // 1 = normal -> mask, -1 = mask -> normal
    elapsed: 0,
    duration: 3.4,
    swapped: false,
    beatStep: 0
  };

  function start(dir, charConfig, mood = 50) {
    if (tx.active) return false;
    tx.active = true;
    tx.dir = dir >= 0 ? 1 : -1;
    tx.elapsed = 0;
    tx.duration = 3.4;
    tx.swapped = false;
    tx.beatStep = 0;

    const beats = charConfig?.transformBeats || {};
    const sfx = charConfig?.transformSfx || {};
    const willing = mood >= 55;

    if (tx.dir === 1) {
      callbacks.onSpeech?.('', willing ? beats.liftWilling : beats.liftResist, 'normal');
      callbacks.onSfx?.(sfx.lift || 'วูบบบ~ ✨', '');
    } else {
      callbacks.onSpeech?.('', beats.peelStart || 'คืนร่างเดิมก่อนดีกว่า~', 'mask');
      callbacks.onSfx?.(sfx.peelStart || 'หมับ! กึก~', 'sfx-mask');
    }
    callbacks.onStateChange?.();
    return true;
  }

  function update(dt, activeFormObj, charConfig) {
    if (!tx.active) {
      woodenMask.group.visible = false;
      vortex.group.visible = false;
      if (magicLight) magicLight.intensity = 0;
      return;
    }

    tx.elapsed += dt;
    const p = clamp01(tx.elapsed / tx.duration);
    const beats = charConfig?.transformBeats || {};
    const sfx = charConfig?.transformSfx || {};

    // Locate current head world position & orientation for wooden mask prop
    if (activeFormObj?.rig) {
      activeFormObj.rig.getHeadWorldPosition(_headWorld);
      if (activeFormObj.rig.bones.head) {
        activeFormObj.rig.bones.head.getWorldQuaternion(_headQuat);
      } else {
        _headQuat.identity();
      }
    } else {
      _headWorld.set(0, 1.48, 0);
      _headQuat.identity();
    }

    if (tx.dir === 1) {
      // === NORMAL -> MASK (4 Stages) ===
      // Stage 1 (0.00 - 0.30): Wooden mask flies in and snaps onto cf_J_Head
      // Stage 2 (0.30 - 0.62): Green vortex spins up + emerald glow
      // Stage 3 (0.62): Swap normal -> mask at peak green flash
      // Stage 4 (0.62 - 1.00): Vortex dissipates, mask form revealed
      if (p < 0.62) {
        woodenMask.group.visible = true;
        const approach = smoothstep01(p / 0.28);
        const zOff = THREE.MathUtils.lerp(0.42, 0.055, approach);
        const yOff = THREE.MathUtils.lerp(-0.14, 0.0, approach);
        woodenMask.group.position.set(_headWorld.x, _headWorld.y + yOff, _headWorld.z + zOff);
        woodenMask.group.quaternion.copy(_headQuat);
        woodenMask.eyeGlowMat.opacity = smoothstep01((p - 0.24) / 0.22);
      } else {
        woodenMask.group.visible = false;
      }

      if (p >= 0.28 && tx.beatStep < 1) {
        tx.beatStep = 1;
        callbacks.onSpeech?.('', beats.woodGrowWilling || beats.woodGrowResist, 'normal');
        callbacks.onSfx?.(sfx.woodGrow || 'กึก! กร๊อบแกร๊บ~ 🪵', 'sfx-mask');
      }
      if (p >= 0.50 && tx.beatStep < 2) {
        tx.beatStep = 2;
        callbacks.onSpeech?.('', beats.pain || 'แสงสีเขียวกำลังเปลี่ยนเกดแล้ว!', 'mask');
        callbacks.onSfx?.(sfx.pain || 'ซู่ห์ห์~ 💚', 'sfx-mask');
      }

      const vortexIntensity = p < 0.24
        ? 0
        : (p < 0.62 ? smoothstep01((p - 0.24) / 0.36) : 1.0 - smoothstep01((p - 0.64) / 0.36));

      vortex.update(tx.elapsed, vortexIntensity);
      if (magicLight) {
        magicLight.position.set(_headWorld.x, _headWorld.y - 0.25, _headWorld.z + 0.65);
        magicLight.intensity = vortexIntensity * 7.5;
      }

      if (p >= 0.62 && !tx.swapped) {
        tx.swapped = true;
        callbacks.onSwapForm?.('mask');
        callbacks.onSpeech?.('', beats.moan || 'อืมม~ ร่างหน้ากากพร้อมแล้วนะ~', 'mask');
        callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
      }
    } else {
      // === MASK -> NORMAL (Reverse 4 Stages) ===
      if (p >= 0.32 && tx.beatStep < 1) {
        tx.beatStep = 1;
        callbacks.onSpeech?.('', beats.peelPull || 'ยอมออกดีๆ นะจ๊ะ!', 'mask');
        callbacks.onSfx?.(sfx.peelPull || 'ยืดดดด~!!', 'sfx-mask');
      }

      const vortexIntensity = p < 0.58
        ? smoothstep01(p / 0.45)
        : 1.0 - smoothstep01((p - 0.58) / 0.42);
      vortex.update(tx.elapsed, vortexIntensity);
      if (magicLight) {
        magicLight.position.set(_headWorld.x, _headWorld.y - 0.25, _headWorld.z + 0.65);
        magicLight.intensity = vortexIntensity * 6.5;
      }

      if (p >= 0.56 && !tx.swapped) {
        tx.swapped = true;
        callbacks.onSwapForm?.('normal');
        callbacks.onSfx?.(sfx.snapOff || 'เพี๊ยะ!! 💥', '');
      }

      // Wooden mask peels off away from face after swap
      if (p >= 0.52 && p < 0.92) {
        woodenMask.group.visible = true;
        const peelT = smoothstep01((p - 0.52) / 0.40);
        const zOff = THREE.MathUtils.lerp(0.055, 0.46, peelT);
        const yOff = THREE.MathUtils.lerp(0.0, -0.18, peelT);
        woodenMask.group.position.set(_headWorld.x, _headWorld.y + yOff, _headWorld.z + zOff);
        woodenMask.group.quaternion.copy(_headQuat);
        woodenMask.eyeGlowMat.opacity = 1.0 - peelT;
      } else {
        woodenMask.group.visible = false;
      }
    }

    if (p >= 1.0) {
      tx.active = false;
      woodenMask.group.visible = false;
      vortex.group.visible = false;
      if (magicLight) magicLight.intensity = 0;
      callbacks.onComplete?.(tx.dir === 1 ? 'mask' : 'normal');
    }
  }

  function isTransforming() {
    return tx.active;
  }

  function cancel() {
    tx.active = false;
    woodenMask.group.visible = false;
    vortex.group.visible = false;
    if (magicLight) magicLight.intensity = 0;
  }

  return {
    start,
    update,
    isTransforming,
    cancel
  };
}
