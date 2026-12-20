import * as THREE from 'three';

// ======================================================
// 4-Stage Anatomical Mask Transformation Controller
// ======================================================
// Put On (normal -> mask):
//   Phase 1 (0.00-0.30): Wooden mask attached to right hand (cf_J_Hand_R + palm offset),
//                        right arm lifts with outward abduction (clears chest) + head nods down slightly
//   Phase 2 (0.30-0.62): Mask snaps to cf_J_Head, spine arches back, head tilts up (12 deg),
//                        both arms spread wide welcoming swirling emerald vortex
//   Phase 3 (0.62-0.78): Seamless swap to student_01_mask.glb mid-pose (arch + spread carry over!), mask hides
//   Phase 4 (0.78-1.00): Smooth ease-out back to 100% Mask Idle
//
// Take Off (mask -> normal):
//   Phase 1 (0.00-0.25): Right hand raises (abducted clear of chest) to grip edge of green mask, slight head nod
//   Phase 2 (0.25-0.58): Wooden mask appears attached to right hand, arm pulls mask forward-outward,
//                        head recoils slightly back + reverse swirling emerald vortex
//   Phase 3 (0.58-0.78): Seamless swap to student_01.glb while hand holds mask out, mask fades/scales out
//   Phase 4 (0.78-1.00): Smooth ease-out back to 100% Normal Idle

const _headWorld = new THREE.Vector3();
const _handWorld = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();

function clamp01(t) {
  return t < 0 ? 0 : (t > 1 ? 1 : t);
}

function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function createWoodenMaskProp() {
  const group = new THREE.Group();
  group.name = 'TransformWoodenMaskProp';
  group.visible = false;

  const shellGeo = new THREE.SphereGeometry(0.092, 24, 20, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.24, Math.PI * 0.56);
  shellGeo.scale(0.84, 1.12, 0.72);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x5c422c,
    roughness: 0.68,
    metalness: 0.14,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide
  });
  const shell = new THREE.Mesh(shellGeo, woodMat);
  shell.rotation.y = Math.PI * 0.5;
  group.add(shell);

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2819,
    roughness: 0.62,
    metalness: 0.22,
    transparent: true,
    opacity: 1.0
  });
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.056, 0.018), ridgeMat);
  noseBridge.position.set(0, 0.004, 0.056);
  group.add(noseBridge);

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

  function setFade(alpha) {
    const a = clamp01(alpha);
    woodMat.opacity = a;
    ridgeMat.opacity = a;
  }

  return { group, woodMat, ridgeMat, eyeGlowMat, setFade };
}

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

  function update(elapsed, intensity, spinDir = 1) {
    const active = intensity > 0.005;
    group.visible = active;
    if (!active) return;

    const pos = ptGeo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const ang = baseAngles[i] + spinDir * elapsed * speeds[i] * (0.6 + intensity * 1.4);
      const yShift = spinDir > 0 ? (elapsed * 0.85 * (0.5 + intensity)) : (-elapsed * 0.75 * (0.5 + intensity));
      const y = ((baseHeights[i] + yShift) % 1.82 + 1.82) % 1.82;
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
    ring1.rotation.z = spinDir * elapsed * 5.0;
    ring2.rotation.z = -spinDir * elapsed * 4.2;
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
    dir: 1,         // 1 = Put On (normal -> mask), -1 = Take Off (mask -> normal)
    mood: 50,
    moodTier: 'mid', // 'low' (0-30), 'mid' (30-80), 'high' (80-100)
    elapsed: 0,
    duration: 4.8,
    swapped: false,
    beatStep: 0,
    vortexIntensity: 0,
    maskMode: 'hidden', // 'hidden' | 'hand' | 'suction' | 'head'
    suctionT: 0,
    maskAlpha: 1,
    maskScale: 1,
    eyeGlow: 0
  };

  // Live additive pose + expression overlay passed directly to rig.update() & expressions.update()
  const overlay = {
    weight: 0,
    armMode: 'mask',
    rightArmLift: 0,
    rightArmPull: 0,
    armSpread: 0,
    spineArch: 0,
    headPitchRad: 0,
    headYawRad: 0,
    expressionPreset: null,
    expressionWeight: 0
  };

  const _handMaskTiltEuler = new THREE.Euler(0, 0, 0, 'XYZ');
  const _handMaskTiltQuat = new THREE.Quaternion();
  const _maskTargetQuat = new THREE.Quaternion();

  function resetOverlay() {
    overlay.weight = 0;
    overlay.armMode = 'mask';
    overlay.rightArmLift = 0;
    overlay.rightArmPull = 0;
    overlay.armSpread = 0;
    overlay.spineArch = 0;
    overlay.headPitchRad = 0;
    overlay.headYawRad = 0;
    overlay.expressionPreset = null;
    overlay.expressionWeight = 0;
    tx.vortexIntensity = 0;
    tx.maskMode = 'hidden';
    tx.suctionT = 0;
    tx.maskAlpha = 1;
    tx.maskScale = 1;
    tx.eyeGlow = 0;
  }

  function start(dir, charConfig, mood = 50) {
    if (tx.active) return false;
    tx.active = true;
    tx.dir = dir >= 0 ? 1 : -1;
    tx.mood = mood;
    tx.moodTier = mood <= 30 ? 'low' : (mood >= 80 ? 'high' : 'mid');
    tx.elapsed = 0;
    tx.duration = Math.max(3.2, charConfig?.rigTuning?.transformDurationSec || 4.8);
    tx.swapped = false;
    tx.beatStep = 0;
    resetOverlay();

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

  function stepPose(dt, charConfig) {
    if (!tx.active) {
      resetOverlay();
      return;
    }

    tx.elapsed += dt;
    const p = clamp01(tx.elapsed / tx.duration);
    const beats = charConfig?.transformBeats || {};
    const sfx = charConfig?.transformSfx || {};

    if (tx.dir === 1) {
      // === PUT ON (~4.8s, 4 Clear Anatomical Phases + 3-Tier Mood Expressions & Head Shake) ===
      const p1In = smoothstep01(p / 0.26);
      const p1Out = 1.0 - smoothstep01((p - 0.36) / 0.14);
      const p2In = smoothstep01((p - 0.36) / 0.18);
      const p4Out = 1.0 - smoothstep01((p - 0.78) / 0.22);

      overlay.weight = p4Out;
      overlay.armMode = 'mask';
      overlay.rightArmLift = p1In * p1Out;
      overlay.rightArmPull = 0;
      overlay.armSpread = p2In;
      overlay.spineArch = p2In;
      overlay.headPitchRad = THREE.MathUtils.degToRad(5.5 * (p1In * p1Out) - 10.5 * p2In);

      // Head-shake resisting motion during start phase based on mood tier:
      // low (0-30): strong rapid shake; mid (30-80): gentle surprised shake; high (80-100): calm/steady
      const shakeEnv = p < 0.34 ? Math.sin(clamp01(p / 0.34) * Math.PI) : 0;
      if (tx.moodTier === 'low') {
        overlay.headYawRad = THREE.MathUtils.degToRad(15.5) * shakeEnv * Math.sin(tx.elapsed * 14.5);
      } else if (tx.moodTier === 'mid') {
        overlay.headYawRad = THREE.MathUtils.degToRad(6.5) * shakeEnv * Math.sin(tx.elapsed * 10.0);
      } else {
        overlay.headYawRad = 0;
      }

      const startPreset = tx.moodTier === 'low' ? 'tx_low_start' : (tx.moodTier === 'high' ? 'tx_high_start' : 'tx_mid_start');
      const midPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');
      const endPreset = tx.moodTier === 'low' ? 'tx_low_end' : (tx.moodTier === 'high' ? 'tx_high_end' : 'tx_mid_end');

      if (p < 0.27) {
        tx.maskMode = 'hand';
        tx.suctionT = 0;
        tx.maskAlpha = smoothstep01(p / 0.06);
        tx.maskScale = 1.0;
        tx.eyeGlow = smoothstep01((p - 0.18) / 0.09) * 0.45;
        overlay.expressionPreset = startPreset;
        overlay.expressionWeight = smoothstep01(p / 0.14);
      } else if (p < 0.36) {
        // Magnetic suction pull from right palm directly onto face
        tx.maskMode = 'suction';
        tx.suctionT = smoothstep01((p - 0.27) / 0.09);
        tx.maskAlpha = 1.0;
        tx.maskScale = 1.0 + Math.sin(tx.suctionT * Math.PI) * 0.055;
        tx.eyeGlow = 0.45 + 0.35 * tx.suctionT;
        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 0.45 + 0.55 * tx.suctionT;
      } else if (p < 0.66) {
        tx.maskMode = 'head';
        tx.suctionT = 1;
        tx.maskAlpha = 1.0;
        tx.maskScale = 1.0 + Math.sin(tx.elapsed * 18.0) * 0.015;
        tx.eyeGlow = 0.80 + 0.20 * smoothstep01((p - 0.36) / 0.16);
        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 1.0;
      } else {
        tx.maskMode = 'hidden';
        tx.suctionT = 0;
        tx.maskAlpha = 0;
        tx.eyeGlow = 0;
        overlay.expressionPreset = endPreset;
        overlay.expressionWeight = p4Out;
      }

      tx.vortexIntensity = p < 0.32
        ? 0
        : (p < 0.66 ? smoothstep01((p - 0.32) / 0.28) : 1.0 - smoothstep01((p - 0.68) / 0.30));

      if (p >= 0.34 && tx.beatStep < 1) {
        tx.beatStep = 1;
        callbacks.onSpeech?.('', beats.woodGrowWilling || beats.woodGrowResist, 'normal');
        callbacks.onSfx?.(sfx.woodGrow || 'กึก! ดูดแนบ~ 🪵', 'sfx-mask');
      }
      if (p >= 0.52 && tx.beatStep < 2) {
        tx.beatStep = 2;
        callbacks.onSpeech?.('', beats.pain || 'แสงสีเขียวกำลังเปลี่ยนเกดแล้ว!', 'mask');
        callbacks.onSfx?.(sfx.pain || 'ซู่ห์ห์~ 💚', 'sfx-mask');
      }
      if (p >= 0.66 && !tx.swapped) {
        tx.swapped = true;
        callbacks.onSwapForm?.('mask');
        callbacks.onSpeech?.('', beats.moan || 'อืมม~ ร่างหน้ากากพร้อมแล้วนะ~', 'mask');
        callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
      }
    } else {
      // === TAKE OFF (~4.8s, 4 Clear Anatomical Phases) ===
      const reachIn = smoothstep01(p / 0.25);
      const reachOut = 1.0 - smoothstep01((p - 0.30) / 0.22);
      const pullIn = smoothstep01((p - 0.30) / 0.24);
      const settleOut = 1.0 - smoothstep01((p - 0.78) / 0.22);

      overlay.weight = settleOut;
      overlay.armMode = 'mask';
      overlay.rightArmLift = reachIn * reachOut;
      overlay.rightArmPull = pullIn;
      overlay.armSpread = 0;
      overlay.spineArch = pullIn * 0.40 * (1.0 - smoothstep01((p - 0.64) / 0.20));
      overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 * (reachIn * reachOut) - 7.5 * pullIn * (1.0 - smoothstep01((p - 0.66) / 0.20)));

      if (p < 0.28) {
        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.eyeGlow = 0;
        overlay.expressionPreset = 'tx_takeoff_pull';
        overlay.expressionWeight = reachIn * 0.65;
      } else if (p < 0.80) {
        tx.maskMode = 'hand';
        const fadeOut = 1.0 - smoothstep01((p - 0.64) / 0.16);
        tx.maskAlpha = fadeOut;
        tx.maskScale = 0.74 + 0.26 * fadeOut;
        tx.eyeGlow = (1.0 - smoothstep01((p - 0.32) / 0.28)) * 0.85;
        overlay.expressionPreset = p < 0.62 ? 'tx_takeoff_pull' : 'tx_relief';
        overlay.expressionWeight = p < 0.62 ? 0.90 : settleOut;
      } else {
        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.eyeGlow = 0;
        overlay.expressionPreset = 'tx_relief';
        overlay.expressionWeight = settleOut;
      }

      tx.vortexIntensity = p < 0.26
        ? 0
        : (p < 0.62 ? smoothstep01((p - 0.26) / 0.28) : 1.0 - smoothstep01((p - 0.62) / 0.34));

      if (p >= 0.32 && tx.beatStep < 1) {
        tx.beatStep = 1;
        callbacks.onSpeech?.('', beats.peelPull || 'ยอมออกดีๆ นะจ๊ะ!', 'mask');
        callbacks.onSfx?.(sfx.peelPull || 'ยืดดดด~!!', 'sfx-mask');
      }
      if (p >= 0.62 && !tx.swapped) {
        tx.swapped = true;
        callbacks.onSwapForm?.('normal');
        callbacks.onSfx?.(sfx.snapOff || 'เพี๊ยะ!! 💥', '');
      }
    }

    if (p >= 1.0) {
      tx.active = false;
      resetOverlay();
      callbacks.onComplete?.(tx.dir === 1 ? 'mask' : 'normal');
    }
  }

  function syncVisuals(activeFormObj) {
    if (!tx.active) {
      woodenMask.group.visible = false;
      vortex.group.visible = false;
      if (magicLight) magicLight.intensity = 0;
      return;
    }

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

    const headFaceTargetZ = _headWorld.z + 0.056;

    if (tx.maskMode === 'hand' && tx.maskAlpha > 0.01) {
      woodenMask.group.visible = true;
      if (activeFormObj?.rig?.getRightHandWorldPosition) {
        activeFormObj.rig.getRightHandWorldPosition(_handWorld, overlay);
      } else {
        _handWorld.set(_headWorld.x - 0.22, _headWorld.y - 0.12, _headWorld.z + 0.16);
      }
      woodenMask.group.position.copy(_handWorld);
      // Smoothly rotate mask from natural side-held tilt into face-aligned _headQuat as arm raises to face
      const alignToFace = tx.dir === 1
        ? smoothstep01(overlay.rightArmLift)
        : (1.0 - smoothstep01(overlay.rightArmPull) * 0.65);
      const tiltScale = 1.0 - alignToFace;
      _handMaskTiltEuler.set(
        THREE.MathUtils.degToRad(-24 * tiltScale),
        THREE.MathUtils.degToRad(32 * tiltScale),
        THREE.MathUtils.degToRad(-12 * tiltScale)
      );
      _handMaskTiltQuat.setFromEuler(_handMaskTiltEuler);
      _maskTargetQuat.copy(_headQuat).multiply(_handMaskTiltQuat);
      woodenMask.group.quaternion.copy(_maskTargetQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow * tx.maskAlpha;
    } else if (tx.maskMode === 'suction' && tx.maskAlpha > 0.01) {
      // Smooth magnetic suction glide from right palm directly onto the face
      woodenMask.group.visible = true;
      if (activeFormObj?.rig?.getRightHandWorldPosition) {
        activeFormObj.rig.getRightHandWorldPosition(_handWorld, overlay);
      } else {
        _handWorld.set(_headWorld.x - 0.06, _headWorld.y, _headWorld.z + 0.16);
      }
      woodenMask.group.position.set(
        THREE.MathUtils.lerp(_handWorld.x, _headWorld.x, tx.suctionT),
        THREE.MathUtils.lerp(_handWorld.y, _headWorld.y, tx.suctionT),
        THREE.MathUtils.lerp(_handWorld.z, headFaceTargetZ, tx.suctionT)
      );
      woodenMask.group.quaternion.copy(_headQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow;
    } else if (tx.maskMode === 'head' && tx.maskAlpha > 0.01) {
      woodenMask.group.visible = true;
      woodenMask.group.position.set(_headWorld.x, _headWorld.y, headFaceTargetZ);
      woodenMask.group.quaternion.copy(_headQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow;
    } else {
      woodenMask.group.visible = false;
    }

    vortex.update(tx.elapsed, tx.vortexIntensity, tx.dir);
    if (magicLight) {
      magicLight.position.set(_headWorld.x, _headWorld.y - 0.25, _headWorld.z + 0.65);
      magicLight.intensity = tx.vortexIntensity * (tx.dir === 1 ? 7.5 : 6.5);
    }
  }

  function getPoseOverlay() {
    return tx.active ? overlay : null;
  }

  function isTransforming() {
    return tx.active;
  }

  function cancel() {
    tx.active = false;
    resetOverlay();
    woodenMask.group.visible = false;
    vortex.group.visible = false;
    if (magicLight) magicLight.intensity = 0;
  }

  return {
    start,
    stepPose,
    syncVisuals,
    getPoseOverlay,
    isTransforming,
    cancel
  };
}
