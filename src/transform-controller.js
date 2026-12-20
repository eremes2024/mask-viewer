import * as THREE from 'three';

// ======================================================
// Cinematic The Mask (1994) Transformation Controller
// ======================================================
// Shared Put-On Phases 1-4 (both modes):
//   Phase 1: Both hands lift wooden mask close to the face (never hovering far away)
//   Phase 2: Suction snap flush onto face + smooth glasses hide + zero-pop handoff to o_head shader
//   Phase 3: 3-beat Struggle & Stagger (hands tug mask edges, head/neck jerk, torso leans, hips/legs stagger)
//   Phase 4: Single-piece wood wrap across forehead -> temples/ears -> back nape seam + smooth hair recede & ponytail fade
//
// Phase 5 — Mode A ('slow' — Slow Morph):
//   Wood -> matte lime-green latex rubber + red eyes -> continuous bone proportion growth (chest/hips/height)
//   -> soft emerald glow + smooth cross-fade into kead_after + new hair fade-in -> reset kead_before restScale
//
// Phase 5 — Mode B ('tornado' — Movie Tornado):
//   Wood -> matte lime-green rubber + red eyes -> explosive Y-axis tornado spin with green funnel & wind streaks
//   -> mid-spin swap at peak velocity to kead_after -> decelerate into confident finishing pose -> Mask Idle
//
// Take Off ('mask' -> 'normal'):
//   Right hand reaches & peels mask off -> reverse green swirl -> seamless swap back to clean kead_before

const _headWorld = new THREE.Vector3();
const _handRWorld = new THREE.Vector3();
const _handLWorld = new THREE.Vector3();
const _handsMidWorld = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();
const _headForward = new THREE.Vector3();
const _faceFrontPos = new THREE.Vector3();

function clamp01(t) {
  return t < 0 ? 0 : (t > 1 ? 1 : t);
}

function smoothstep01(t) {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function smootherstep01(t) {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

/**
 * Procedural ancient carved wood texture matching evalWoodGrainRgb() in src/material-tuner.js
 * so the held wooden mask prop hands off seamlessly to o_head's uWrapProgress shader.
 */
function createMatchingWoodTexture() {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const py = y / h;
    for (let x = 0; x < w; x++) {
      const px = (x / w) * 2 - 1;
      const warp = Math.sin(py * 16.0) * 0.35 + Math.sin(py * 34.0) * 0.12;
      const grain = 0.5 + 0.5 * Math.sin(px * 26.0 + warp * 4.0);
      const fine = 0.5 + 0.5 * Math.sin(px * 64.0 + py * 11.0);
      const t = smoothstep01((grain - 0.18) / 0.60);
      // Matches linear woodDark(0.11,0.055,0.022), woodMid(0.24,0.135,0.062), woodHi(0.36,0.22,0.105) in sRGB
      const lr = (0.11 + (0.24 - 0.11) * t) * (1 - fine * 0.24) + 0.36 * (fine * 0.24);
      const lg = (0.055 + (0.135 - 0.055) * t) * (1 - fine * 0.24) + 0.22 * (fine * 0.24);
      const lb = (0.022 + (0.062 - 0.022) * t) * (1 - fine * 0.24) + 0.105 * (fine * 0.24);
      const off = (y * w + x) * 4;
      d[off] = Math.min(255, Math.round(Math.pow(lr, 1 / 2.2) * 255));
      d[off + 1] = Math.min(255, Math.round(Math.pow(lg, 1 / 2.2) * 255));
      d[off + 2] = Math.min(255, Math.round(Math.pow(lb, 1 / 2.2) * 255));
      d[off + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Procedural spiral wind-streak texture for the Movie Tornado green vortex funnel.
 */
function createTornadoFunnelTexture() {
  if (typeof document === 'undefined') return null;
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);
  for (let i = 0; i < 28; i++) {
    const y0 = (i / 28) * h;
    const thick = 3 + (i % 4) * 2.5;
    const grad = ctx.createLinearGradient(0, y0, w, y0 + 26);
    grad.addColorStop(0.0, 'rgba(74, 222, 128, 0.0)');
    grad.addColorStop(0.25, 'rgba(110, 255, 92, 0.55)');
    grad.addColorStop(0.55, 'rgba(190, 255, 145, 0.85)');
    grad.addColorStop(0.85, 'rgba(74, 222, 128, 0.35)');
    grad.addColorStop(1.0, 'rgba(74, 222, 128, 0.0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = thick;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.bezierCurveTo(w * 0.35, y0 + 18, w * 0.65, y0 - 12, w, y0 + 24);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createWoodenMaskProp() {
  const group = new THREE.Group();
  group.name = 'TransformWoodenMaskProp';
  group.visible = false;

  const woodTex = createMatchingWoodTexture();
  // Contoured front-face wooden mask shell matching o_head's front face silhouette
  const shellGeo = new THREE.SphereGeometry(0.088, 28, 22, -Math.PI * 0.40, Math.PI * 0.80, Math.PI * 0.24, Math.PI * 0.54);
  shellGeo.scale(0.84, 1.10, 0.68);
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTex,
    roughness: 0.66,
    metalness: 0.08,
    transparent: true,
    opacity: 1.0,
    side: THREE.DoubleSide
  });
  if (!woodTex) woodMat.color.setHex(0x6b4a2e);

  const shell = new THREE.Mesh(shellGeo, woodMat);
  shell.rotation.y = Math.PI * 0.5;
  group.add(shell);

  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x3b2615,
    roughness: 0.64,
    metalness: 0.12,
    transparent: true,
    opacity: 1.0
  });
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.050, 0.015), ridgeMat);
  noseBridge.position.set(0, 0.004, 0.052);
  group.add(noseBridge);

  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x6dff47,
    transparent: true,
    opacity: 0.0
  });
  const eyeGeo = new THREE.PlaneGeometry(0.025, 0.010);
  const eyeL = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeL.position.set(-0.025, 0.017, 0.058);
  eyeL.rotation.z = 0.12;
  const eyeR = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeR.position.set(0.025, 0.017, 0.058);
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

  // 1. Spiraling emerald particles (works for both soft aura and full Movie Tornado)
  const count = 340;
  const positions = new Float32Array(count * 3);
  const baseAngles = new Float32Array(count);
  const baseHeights = new Float32Array(count);
  const baseRadii = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    baseAngles[i] = Math.random() * Math.PI * 2;
    baseHeights[i] = Math.random() * 1.88;
    baseRadii[i] = 0.24 + Math.random() * 0.44;
    speeds[i] = 2.8 + Math.random() * 4.5;
    positions[i * 3] = Math.cos(baseAngles[i]) * baseRadii[i];
    positions[i * 3 + 1] = baseHeights[i];
    positions[i * 3 + 2] = Math.sin(baseAngles[i]) * baseRadii[i];
  }

  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ptMat = new THREE.PointsMaterial({
    color: 0x72ff4d,
    size: 0.044,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const points = new THREE.Points(ptGeo, ptMat);
  group.add(points);

  // 2. Movie Tornado Funnel Cone (inner + outer counter-scrolling emerald wind layers)
  const funnelTex = createTornadoFunnelTexture();
  const outerFunnelMat = new THREE.MeshBasicMaterial({
    color: 0x5eff3b,
    map: funnelTex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const outerFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.20, 1.95, 36, 1, true), outerFunnelMat);
  outerFunnel.position.y = 0.98;
  group.add(outerFunnel);

  const innerFunnelMat = new THREE.MeshBasicMaterial({
    color: 0xb4ff78,
    map: funnelTex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.50, 0.14, 1.88, 32, 1, true), innerFunnelMat);
  innerFunnel.position.y = 0.94;
  group.add(innerFunnel);

  // 3. Swirling Wind Streak Rings (rising & tilting along the funnel)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x6dff42,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const rings = [
    new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.016, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.012, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.010, 10, 48), ringMat)
  ];
  for (const r of rings) {
    r.rotation.x = Math.PI * 0.5;
    group.add(r);
  }

  function update(elapsed, intensity, spinDir = 1, tornadoStrength = 0) {
    const active = intensity > 0.005 || tornadoStrength > 0.005;
    group.visible = active;
    if (!active) return;

    const eff = Math.max(intensity, tornadoStrength);
    const speedMult = 1.0 + tornadoStrength * 2.8;
    const pos = ptGeo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const ang = baseAngles[i] + spinDir * elapsed * speeds[i] * (0.65 + eff * 1.4) * speedMult;
      const yShift = spinDir > 0
        ? (elapsed * (0.85 + tornadoStrength * 1.55) * (0.5 + eff))
        : (-elapsed * 0.75 * (0.5 + eff));
      const y = ((baseHeights[i] + yShift) % 1.90 + 1.90) % 1.90;
      const heightRatio = y / 1.90;
      const funnelShape = 1.0 + tornadoStrength * (heightRatio * 0.85 - 0.35);
      const r = baseRadii[i] * funnelShape * (0.76 + 0.30 * Math.sin(y * 3.4 + elapsed * 2.6));
      pos[i * 3] = Math.cos(ang) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(ang) * r;
    }
    ptGeo.attributes.position.needsUpdate = true;

    ptMat.opacity = clamp01(eff * 0.92);
    ringMat.opacity = clamp01(intensity * 0.45 + tornadoStrength * 0.55);

    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const phase = (elapsed * (1.25 + tornadoStrength * 1.6) + i * 0.42) % 1.72;
      ring.position.y = 0.14 + phase;
      const scaleR = 0.75 + (phase / 1.72) * (0.35 + tornadoStrength * 0.55);
      ring.scale.set(scaleR, scaleR, 1);
      ring.rotation.x = Math.PI * 0.5 + Math.sin(elapsed * 5.0 + i) * (0.08 + tornadoStrength * 0.18);
      ring.rotation.z = spinDir * elapsed * (4.5 + i * 1.2) * (1 + tornadoStrength * 1.8);
    }

    const showFunnel = tornadoStrength > 0.01;
    outerFunnel.visible = showFunnel;
    innerFunnel.visible = showFunnel;
    if (showFunnel) {
      outerFunnelMat.opacity = clamp01(tornadoStrength * 0.52);
      innerFunnelMat.opacity = clamp01(tornadoStrength * 0.38);
      outerFunnel.rotation.y = spinDir * elapsed * 14.0;
      innerFunnel.rotation.y = -spinDir * elapsed * 18.5;
      const funnelS = 0.55 + 0.45 * tornadoStrength;
      outerFunnel.scale.set(funnelS, 1.0, funnelS);
      innerFunnel.scale.set(funnelS, 1.0, funnelS);
      if (funnelTex) {
        funnelTex.offset.y = -(elapsed * 1.8) % 1;
        funnelTex.offset.x = (elapsed * 2.2) % 1;
      }
    }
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
    dir: 1,          // 1 = Put On (normal -> mask), -1 = Take Off (mask -> normal)
    mode: 'slow',    // 'slow' | 'tornado'
    mood: 50,
    moodTier: 'mid', // 'low' (0-30), 'mid' (30-80), 'high' (80-100)
    elapsed: 0,
    duration: 8.2,
    swapped: false,
    beatStep: 0,
    vortexIntensity: 0,
    tornadoStrength: 0,
    maskMode: 'hidden', // 'hidden' | 'hand' | 'suction' | 'head'
    suctionT: 0,
    maskAlpha: 1,
    maskScale: 1,
    eyeGlow: 0,
    // Material & Cross-fade state pushed to bundle forms every frame
    wrapProgress: 0,
    woodToRubber: 0,
    eyeRedMix: 0,
    ponytailFade: 1,
    glassesAlpha: 1,
    eyelashAlpha: 1,
    crossFadeActive: false,
    normalFormAlpha: 1,
    maskFormAlpha: 0,
    maskHairAlpha: 0
  };

  // Live additive pose + expression overlay passed to rig.update() & expressions.update()
  const overlay = {
    weight: 0,
    armMode: 'mask',
    rightArmLift: 0,
    leftArmLift: 0,
    rightArmPull: 0,
    leftArmPull: 0,
    armBringClose: 0,
    struggleTugL: 0,
    struggleTugR: 0,
    armSpread: 0,
    spineArch: 0,
    spinePitchRad: 0,
    spineRollRad: 0,
    spineYawRad: 0,
    hipRollRad: 0,
    hipPitchRad: 0,
    hipYawRad: 0,
    headPitchRad: 0,
    headYawRad: 0,
    headRollRad: 0,
    staggerLegL: null,
    staggerLegR: null,
    bodyMorph: 0,
    spinYawRad: 0,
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
    overlay.leftArmLift = 0;
    overlay.rightArmPull = 0;
    overlay.leftArmPull = 0;
    overlay.armBringClose = 0;
    overlay.struggleTugL = 0;
    overlay.struggleTugR = 0;
    overlay.armSpread = 0;
    overlay.spineArch = 0;
    overlay.spinePitchRad = 0;
    overlay.spineRollRad = 0;
    overlay.spineYawRad = 0;
    overlay.hipRollRad = 0;
    overlay.hipPitchRad = 0;
    overlay.hipYawRad = 0;
    overlay.headPitchRad = 0;
    overlay.headYawRad = 0;
    overlay.headRollRad = 0;
    overlay.staggerLegL = null;
    overlay.staggerLegR = null;
    overlay.bodyMorph = 0;
    overlay.spinYawRad = 0;
    overlay.expressionPreset = null;
    overlay.expressionWeight = 0;

    tx.vortexIntensity = 0;
    tx.tornadoStrength = 0;
    tx.maskMode = 'hidden';
    tx.suctionT = 0;
    tx.maskAlpha = 1;
    tx.maskScale = 1;
    tx.eyeGlow = 0;
    tx.wrapProgress = 0;
    tx.woodToRubber = 0;
    tx.eyeRedMix = 0;
    tx.ponytailFade = 1;
    tx.glassesAlpha = 1;
    tx.eyelashAlpha = 1;
    tx.crossFadeActive = false;
    tx.normalFormAlpha = 1;
    tx.maskFormAlpha = 0;
    tx.maskHairAlpha = 0;
  }

  function start(dir, charConfig, mood = 50, mode = 'slow') {
    if (tx.active) return false;
    tx.active = true;
    tx.dir = dir >= 0 ? 1 : -1;
    tx.mode = mode === 'tornado' ? 'tornado' : 'slow';
    tx.mood = mood;
    tx.moodTier = mood <= 30 ? 'low' : (mood >= 80 ? 'high' : 'mid');
    tx.elapsed = 0;
    tx.duration = tx.dir === 1
      ? (tx.mode === 'tornado' ? 7.4 : 8.2)
      : Math.max(3.8, charConfig?.rigTuning?.transformDurationSec || 4.6);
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

  function stepPutOnSharedPhases(t, charConfig) {
    const beats = charConfig?.transformBeats || {};
    const sfx = charConfig?.transformSfx || {};
    const startPreset = tx.moodTier === 'low' ? 'tx_low_start' : (tx.moodTier === 'high' ? 'tx_high_start' : 'tx_mid_start');
    const midPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');

    // Phase 1 (0.00 - 1.45s): Hold wooden mask with both hands and bring it right up to face
    // Phase 2 (1.45 - 1.85s): Suction snap flush onto face + hide glasses + zero-pop handoff to o_head shader
    // Phase 3 (1.85 - 3.55s): Struggle & Stagger (3 distinct tugs pulling head/neck/torso/hips/legs)
    // Phase 4 (3.55 - 4.90s): Single-piece wood wrap across forehead -> temples/ears -> back nape seam + hair recede

    const liftIn = smootherstep01(t / 1.15);
    const approachClose = smootherstep01((t - 0.35) / 0.95);
    const releaseHandsOut = 1.0 - smootherstep01((t - 3.45) / 0.75);

    overlay.weight = 1.0;
    overlay.armMode = 'mask';
    overlay.rightArmLift = liftIn * releaseHandsOut;
    overlay.leftArmLift = liftIn * 0.94 * releaseHandsOut;
    overlay.armBringClose = approachClose * releaseHandsOut;
    overlay.rightArmPull = 0;
    overlay.leftArmPull = 0;

    // Struggle & Stagger envelope (1.85s - 3.55s): 3 forceful tug beats
    const struggleEnv = smoothstep01((t - 1.82) / 0.16) * (1.0 - smoothstep01((t - 3.35) / 0.24));
    if (struggleEnv > 0.001) {
      const sTime = t - 1.85;
      // 3 distinct yanks over 1.7s (~1.75 Hz)
      const tugWave = Math.sin(sTime * Math.PI * 3.4);
      const tugDir = Math.sin(sTime * Math.PI * 1.7);
      const tugPeak = Math.max(0, tugWave);

      overlay.struggleTugR = struggleEnv * (0.65 * tugPeak + 0.35 * tugDir);
      overlay.struggleTugL = struggleEnv * (0.65 * tugPeak - 0.35 * tugDir);

      // Head & neck jerk toward the pulling hands then snap back
      overlay.headPitchRad = THREE.MathUtils.degToRad(-9.0 * tugPeak + 5.5 * Math.min(0, tugWave)) * struggleEnv;
      overlay.headYawRad = THREE.MathUtils.degToRad(14.5 * tugDir) * struggleEnv;
      overlay.headRollRad = THREE.MathUtils.degToRad(11.0 * tugDir) * struggleEnv;

      // Torso & hips rock and lean off-balance
      overlay.spinePitchRad = THREE.MathUtils.degToRad(7.5 * tugPeak - 3.5) * struggleEnv;
      overlay.spineRollRad = THREE.MathUtils.degToRad(8.5 * tugDir) * struggleEnv;
      overlay.spineYawRad = THREE.MathUtils.degToRad(10.0 * tugDir) * struggleEnv;
      overlay.hipRollRad = THREE.MathUtils.degToRad(-6.5 * tugDir) * struggleEnv;
      overlay.hipPitchRad = THREE.MathUtils.degToRad(4.5 * tugPeak) * struggleEnv;
      overlay.hipYawRad = THREE.MathUtils.degToRad(-6.0 * tugDir) * struggleEnv;

      // Legs stagger/bend slightly to catch balance
      const stepL = Math.max(0, tugDir) * struggleEnv;
      const stepR = Math.max(0, -tugDir) * struggleEnv;
      overlay.staggerLegL = {
        pitchDeg: -5.0 * struggleEnv + 8.5 * stepL,
        kneeDeg: 10.0 * struggleEnv + 9.0 * stepL,
        rollDeg: 4.5 * struggleEnv
      };
      overlay.staggerLegR = {
        pitchDeg: -5.0 * struggleEnv + 8.5 * stepR,
        kneeDeg: 10.0 * struggleEnv + 9.0 * stepR,
        rollDeg: 4.5 * struggleEnv
      };
    } else {
      overlay.struggleTugL = 0;
      overlay.struggleTugR = 0;
      overlay.spinePitchRad = 0;
      overlay.spineRollRad = 0;
      overlay.spineYawRad = 0;
      overlay.hipRollRad = 0;
      overlay.hipPitchRad = 0;
      overlay.hipYawRad = 0;
      overlay.headRollRad = 0;
      overlay.staggerLegL = null;
      overlay.staggerLegR = null;

      // Pre-suction head nod / mood-tier slight shake
      if (t < 1.85) {
        const shakeEnv = Math.sin(clamp01(t / 1.45) * Math.PI);
        overlay.headPitchRad = THREE.MathUtils.degToRad(5.5 * liftIn);
        if (tx.moodTier === 'low') {
          overlay.headYawRad = THREE.MathUtils.degToRad(12.0) * shakeEnv * Math.sin(t * 12.0);
        } else if (tx.moodTier === 'mid') {
          overlay.headYawRad = THREE.MathUtils.degToRad(5.5) * shakeEnv * Math.sin(t * 9.0);
        } else {
          overlay.headYawRad = 0;
        }
      }
    }

    // Phase 4 surge (3.55 - 4.90s): arms open slightly, spine arches as wood finishes sealing back of head
    const wrapSurge = smoothstep01((t - 3.55) / 0.85);
    overlay.armSpread = wrapSurge * 0.58;
    overlay.spineArch = wrapSurge * 0.65;
    if (t >= 3.55) {
      overlay.headPitchRad = THREE.MathUtils.degToRad(-9.5 * wrapSurge);
      overlay.headYawRad = 0;
    }

    // Wooden mask prop -> Zero-pop handoff -> Single-piece o_head wood wrap
    if (t < 1.45) {
      tx.maskMode = 'hand';
      tx.suctionT = 0;
      tx.maskAlpha = smoothstep01(t / 0.25);
      tx.maskScale = 1.0;
      tx.eyeGlow = smoothstep01((t - 0.95) / 0.50) * 0.55;
      tx.wrapProgress = 0;
      tx.glassesAlpha = 1.0;
      tx.ponytailFade = 1.0;
      overlay.expressionPreset = startPreset;
      overlay.expressionWeight = smoothstep01(t / 0.65);
    } else if (t < 1.85) {
      // Suction snap directly onto face + smooth glasses hide + zero-pop handoff to o_head shader
      tx.maskMode = 'suction';
      tx.suctionT = smootherstep01((t - 1.45) / 0.22);
      const handoffT = smoothstep01((t - 1.66) / 0.19);
      tx.maskAlpha = 1.0 - handoffT;
      tx.maskScale = 1.0 + Math.sin(tx.suctionT * Math.PI) * 0.04;
      tx.eyeGlow = 0.55 + 0.40 * tx.suctionT;
      tx.wrapProgress = 0.23 * smoothstep01((t - 1.60) / 0.22);
      tx.glassesAlpha = 1.0 - smoothstep01((t - 1.46) / 0.22);
      tx.ponytailFade = 1.0;
      overlay.expressionPreset = midPreset;
      overlay.expressionWeight = 0.55 + 0.45 * tx.suctionT;
    } else {
      // Single-piece wood growth living directly on o_head (zero-pop)
      tx.maskMode = 'hidden';
      tx.maskAlpha = 0;
      tx.eyeGlow = 0;
      tx.glassesAlpha = 0;
      // Steady creep during struggle (0.23 -> 0.48), then rapid full wrap to nape seam (0.48 -> 1.0)
      if (t < 3.55) {
        tx.wrapProgress = 0.23 + 0.25 * smoothstep01((t - 1.85) / 1.70);
      } else {
        tx.wrapProgress = 0.48 + 0.52 * smootherstep01((t - 3.55) / 1.35);
      }
      // Ponytail fades smoothly across the whole wrap period (never abrupt)
      tx.ponytailFade = 1.0 - smootherstep01((t - 2.05) / 2.75);
      overlay.expressionPreset = midPreset;
      overlay.expressionWeight = 1.0;
    }

    tx.woodToRubber = 0;
    tx.eyeRedMix = 0;
    tx.eyelashAlpha = 1.0;
    tx.vortexIntensity = smoothstep01((t - 3.40) / 1.40) * 0.35;
    tx.tornadoStrength = 0;
    overlay.bodyMorph = 0;
    overlay.spinYawRad = 0;

    if (t >= 1.55 && tx.beatStep < 1) {
      tx.beatStep = 1;
      callbacks.onSpeech?.('', beats.woodGrowResist || 'ไม่นะ! มันดูดติดหน้าแน่นมาก แกะไม่ออกเลยค่ะ!', 'normal');
      callbacks.onSfx?.(sfx.woodGrow || 'ปึ้ก! ดูดแน่น~ 🪵', 'sfx-mask');
    }
    if (t >= 3.60 && tx.beatStep < 2) {
      tx.beatStep = 2;
      callbacks.onSpeech?.('', beats.woodGrowWilling || 'อ๊ะ... เนื้อไม้กำลังงอกคลุมไปรอบหัวแล้วค่ะ!', 'normal');
      callbacks.onSfx?.('กร๊อบแกร๊บ~ คลุมรอบหัว! 🌿', 'sfx-mask');
    }
  }

  function stepPose(dt, charConfig) {
    if (!tx.active) {
      resetOverlay();
      return;
    }

    tx.elapsed += dt;
    const t = tx.elapsed;
    const p = clamp01(t / tx.duration);
    const beats = charConfig?.transformBeats || {};
    const sfx = charConfig?.transformSfx || {};
    const endPreset = tx.moodTier === 'low' ? 'tx_low_end' : (tx.moodTier === 'high' ? 'tx_high_end' : 'tx_mid_end');

    if (tx.dir === 1) {
      if (t < 4.90) {
        stepPutOnSharedPhases(t, charConfig);
      } else if (tx.mode === 'slow') {
        // === MODE A: SLOW MORPH (4.90s - 8.20s) ===
        // 4.90 - 6.35s: Wood -> Matte Lime-Green Rubber + Vivid Red Eyes + Continuous Body Proportion Growth
        // 6.30 - 7.55s: Soft green aura + Smooth Cross-Fade kead_before -> kead_after + New Hair Fade-In
        // 7.55 - 8.20s: Settle cleanly into confident Mask Idle
        const settleOut = 1.0 - smootherstep01((t - 7.45) / 0.75);
        overlay.weight = settleOut;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 0;
        overlay.leftArmLift = 0;
        overlay.armBringClose = 0;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.spinePitchRad = 0;
        overlay.spineRollRad = 0;
        overlay.spineYawRad = 0;
        overlay.hipPitchRad = 0;
        overlay.hipYawRad = 0;
        overlay.spinYawRad = 0;

        const morphCurve = smootherstep01((t - 4.90) / 1.45);
        const bodyGrowthCurve = smootherstep01((t - 5.10) / 1.65);
        const crossFadeT = smootherstep01((t - 6.30) / 1.20);
        const newHairFadeT = smootherstep01((t - 6.65) / 1.15);

        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.glassesAlpha = 0;
        tx.ponytailFade = 0;
        tx.wrapProgress = 1.0;
        tx.woodToRubber = morphCurve;
        tx.eyeRedMix = morphCurve;
        tx.eyelashAlpha = 1.0 - smoothstep01((t - 5.15) / 0.90);

        // Pose flows smoothly through body growth into confident mask reveal
        overlay.armSpread = 0.58 * (1.0 - smoothstep01((t - 6.40) / 1.25));
        overlay.spineArch = 0.65 * (1.0 - smoothstep01((t - 6.60) / 1.25)) + 0.18 * crossFadeT;
        overlay.hipRollRad = THREE.MathUtils.degToRad(3.2 * crossFadeT);
        overlay.headPitchRad = THREE.MathUtils.degToRad(-9.5 * (1.0 - crossFadeT) - 2.0 * crossFadeT);
        overlay.headYawRad = 0;
        overlay.headRollRad = THREE.MathUtils.degToRad(-4.0 * crossFadeT);

        // Continuous chest/hips/height bone growth on kead_before (reset after swap!)
        overlay.bodyMorph = tx.swapped ? 0 : bodyGrowthCurve;

        // Soft emerald glow aura (no harsh tornado)
        const auraIn = smoothstep01((t - 4.90) / 0.90);
        const auraOut = 1.0 - smoothstep01((t - 7.15) / 0.95);
        tx.vortexIntensity = (0.35 + 0.30 * auraIn) * auraOut;
        tx.tornadoStrength = 0;

        if (t >= 4.95 && tx.beatStep < 3) {
          tx.beatStep = 3;
          callbacks.onSpeech?.('', beats.pain || 'อุณหภูมิร่างกายพุ่งสูงขึ้น... หน้ากากกำลังเปลี่ยนเป็นสีเขียวแล้ว!', 'mask');
          callbacks.onSfx?.(sfx.pain || 'ซู่ห์ห์~ ขยายร่าง 💚', 'sfx-mask');
        }

        if (t >= 6.30 && t < 7.55) {
          tx.crossFadeActive = true;
          tx.normalFormAlpha = 1.0 - crossFadeT;
          tx.maskFormAlpha = crossFadeT;
          tx.maskHairAlpha = newHairFadeT;
          overlay.expressionPreset = endPreset;
          overlay.expressionWeight = 0.65 + 0.35 * crossFadeT;
        } else if (t >= 7.55) {
          tx.crossFadeActive = false;
          tx.normalFormAlpha = 0;
          tx.maskFormAlpha = 1.0;
          tx.maskHairAlpha = newHairFadeT;
          if (!tx.swapped) {
            tx.swapped = true;
            callbacks.onSwapForm?.('mask');
            callbacks.onSpeech?.('', beats.moan || 'อืมม~ ร่างหน้ากากพร้อมแล้วนะ~', 'mask');
            callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
          }
          overlay.expressionPreset = endPreset;
          overlay.expressionWeight = settleOut;
        } else {
          tx.crossFadeActive = false;
          tx.normalFormAlpha = 1.0;
          tx.maskFormAlpha = 0;
          tx.maskHairAlpha = 0;
          overlay.expressionPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');
          overlay.expressionWeight = 1.0;
        }
      } else {
        // === MODE B: MOVIE TORNADO (4.90s - 7.40s) ===
        // 4.90 - 5.30s: Rapid wood -> lime-green rubber + red eyes as emerald vortex erupts
        // 5.15 - 6.75s: Explosive Y-axis tornado spin (5 full rotations = 10*PI) + Movie Funnel
        // 6.00s: Seamless mid-spin swap at peak velocity kead_before -> kead_after
        // 6.75 - 7.40s: Confident finishing pose -> ease cleanly into Mask Idle
        const settleOut = 1.0 - smootherstep01((t - 6.75) / 0.65);
        overlay.weight = settleOut;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 0;
        overlay.leftArmLift = 0;
        overlay.armBringClose = 0;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.spinePitchRad = 0;
        overlay.spineRollRad = 0;
        overlay.spineYawRad = 0;
        overlay.hipPitchRad = 0;
        overlay.hipYawRad = 0;
        overlay.bodyMorph = 0;

        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.glassesAlpha = 0;
        tx.ponytailFade = 0;
        tx.wrapProgress = 1.0;
        tx.woodToRubber = smootherstep01((t - 4.90) / 0.45);
        tx.eyeRedMix = tx.woodToRubber;
        tx.eyelashAlpha = 1.0 - smoothstep01((t - 4.95) / 0.35);
        tx.crossFadeActive = false;
        tx.normalFormAlpha = tx.swapped ? 0 : 1;
        tx.maskFormAlpha = tx.swapped ? 1 : 0;
        tx.maskHairAlpha = 1;

        // Smooth S-curve spin progress from 0 -> 1 over 5.10s..6.75s => 5 full 360-deg turns (lands at 0 rad!)
        const spinU = smootherstep01((t - 5.10) / 1.65);
        overlay.spinYawRad = spinU * Math.PI * 10.0;

        // Tornado intensity peaks right at mid-spin swap (t ~ 5.95s)
        const tornadoBell = Math.sin(spinU * Math.PI);
        tx.tornadoStrength = Math.pow(tornadoBell, 0.72);
        tx.vortexIntensity = Math.max(0.35 * (1.0 - spinU), tx.tornadoStrength);

        if (t < 6.00) {
          overlay.armSpread = 0.58 + 0.42 * smoothstep01((t - 4.90) / 0.55);
          overlay.spineArch = 0.65 + 0.25 * tornadoBell;
          overlay.hipRollRad = 0;
          overlay.headPitchRad = THREE.MathUtils.degToRad(-11.0);
          overlay.headYawRad = 0;
          overlay.headRollRad = 0;
          overlay.expressionPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');
          overlay.expressionWeight = 1.0;
        } else {
          // Post-swap confident finishing pose as tornado slows to a stop
          const poseLand = smoothstep01((t - 6.00) / 0.55);
          overlay.armSpread = (1.0 - poseLand) * 0.85 + 0.16 * poseLand;
          overlay.spineArch = 0.28 * poseLand;
          overlay.hipRollRad = THREE.MathUtils.degToRad(4.2 * poseLand);
          overlay.headPitchRad = THREE.MathUtils.degToRad(-2.5 * poseLand);
          overlay.headYawRad = 0;
          overlay.headRollRad = THREE.MathUtils.degToRad(-5.0 * poseLand);
          overlay.expressionPreset = endPreset;
          overlay.expressionWeight = settleOut;
        }

        if (t >= 5.05 && tx.beatStep < 3) {
          tx.beatStep = 3;
          callbacks.onSpeech?.('', beats.pain || 'ว้ายยย! พายุหมุนสีเขียวมาแล้ว!!', 'mask');
          callbacks.onSfx?.('ฟิ้ววววว!! 🌪️💚', 'sfx-mask');
        }
        if (t >= 5.98 && !tx.swapped) {
          tx.swapped = true;
          callbacks.onSwapForm?.('mask');
          callbacks.onSpeech?.('', beats.moan || 'อืมม~ สดชื่นสุด ๆ ไปเลยนะเอก~', 'mask');
          callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
        }
      }
    } else {
      // === TAKE OFF (~4.6s, 4 Clear Anatomical Phases) ===
      const reachIn = smoothstep01(p / 0.25);
      const reachOut = 1.0 - smoothstep01((p - 0.30) / 0.22);
      const pullIn = smoothstep01((p - 0.30) / 0.24);
      const settleOut = 1.0 - smoothstep01((p - 0.78) / 0.22);

      overlay.weight = settleOut;
      overlay.armMode = 'mask';
      overlay.rightArmLift = reachIn * reachOut;
      overlay.leftArmLift = 0;
      overlay.rightArmPull = pullIn;
      overlay.leftArmPull = 0;
      overlay.armBringClose = reachIn * reachOut * 0.6;
      overlay.struggleTugL = 0;
      overlay.struggleTugR = 0;
      overlay.armSpread = 0;
      overlay.spineArch = pullIn * 0.40 * (1.0 - smoothstep01((p - 0.64) / 0.20));
      overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 * (reachIn * reachOut) - 7.5 * pullIn * (1.0 - smoothstep01((p - 0.66) / 0.20)));
      overlay.headYawRad = 0;
      overlay.headRollRad = 0;
      overlay.bodyMorph = 0;
      overlay.spinYawRad = 0;
      overlay.staggerLegL = null;
      overlay.staggerLegR = null;

      tx.crossFadeActive = false;
      tx.tornadoStrength = 0;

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
      const finalForm = tx.dir === 1 ? 'mask' : 'normal';
      tx.active = false;
      resetOverlay();
      callbacks.onComplete?.(finalForm);
    }
  }

  function syncVisuals(activeFormObj, bundle = null) {
    if (!tx.active) {
      woodenMask.group.visible = false;
      vortex.group.visible = false;
      if (magicLight) magicLight.intensity = 0;
      return;
    }

    // Push live shader/cross-fade parameters to normal & mask forms
    if (bundle?.forms) {
      const normalForm = bundle.forms.normal;
      const maskForm = bundle.forms.mask;

      if (tx.dir === 1) {
        if (tx.crossFadeActive) {
          if (normalForm?.root) normalForm.root.visible = tx.normalFormAlpha > 0.01;
          if (maskForm?.root) maskForm.root.visible = tx.maskFormAlpha > 0.01;
        }
        if (normalForm?.materials?.setTransformState && (!tx.swapped || tx.crossFadeActive)) {
          normalForm.materials.setTransformState({
            wrapProgress: tx.wrapProgress,
            woodToRubber: tx.woodToRubber,
            eyeRedMix: tx.eyeRedMix,
            ponytailFade: tx.ponytailFade,
            glassesAlpha: tx.glassesAlpha,
            eyelashAlpha: tx.eyelashAlpha,
            formAlpha: tx.crossFadeActive ? tx.normalFormAlpha : 1.0,
            hairAlpha: 1.0
          });
        }
        if (maskForm?.materials?.setTransformState && (tx.crossFadeActive || (tx.mode === 'slow' && tx.swapped))) {
          maskForm.materials.setTransformState({
            formAlpha: tx.crossFadeActive ? tx.maskFormAlpha : 1.0,
            hairAlpha: tx.maskHairAlpha
          });
        }
      }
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

    // Face-front flush target using real head forward vector
    _headForward.set(0, 0, 1).applyQuaternion(_headQuat).normalize();
    _faceFrontPos.copy(_headWorld).addScaledVector(_headForward, 0.044);

    if (tx.maskMode === 'hand' && tx.maskAlpha > 0.01) {
      woodenMask.group.visible = true;
      if (activeFormObj?.rig?.getRightHandWorldPosition) {
        activeFormObj.rig.getRightHandWorldPosition(_handRWorld, overlay);
      } else {
        _handRWorld.set(_headWorld.x - 0.14, _headWorld.y - 0.12, _headWorld.z + 0.16);
      }

      if (tx.dir === 1 && activeFormObj?.rig?.getLeftHandWorldPosition) {
        activeFormObj.rig.getLeftHandWorldPosition(_handLWorld);
        _handsMidWorld.copy(_handRWorld).lerp(_handLWorld, 0.48);
        // Smoothly pull the held wooden mask right up to ~3.2cm in front of her face as arms lift close
        const closeT = smootherstep01(overlay.armBringClose);
        const nearFacePos = _faceFrontPos.clone().addScaledVector(_headForward, 0.032);
        woodenMask.group.position.copy(_handsMidWorld).lerp(nearFacePos, closeT * 0.82);
      } else {
        woodenMask.group.position.copy(_handRWorld);
      }

      const alignToFace = tx.dir === 1
        ? smoothstep01(Math.max(overlay.rightArmLift, overlay.armBringClose))
        : (1.0 - smoothstep01(overlay.rightArmPull) * 0.65);
      const tiltScale = 1.0 - alignToFace;
      _handMaskTiltEuler.set(
        THREE.MathUtils.degToRad(-20 * tiltScale),
        THREE.MathUtils.degToRad(26 * tiltScale),
        THREE.MathUtils.degToRad(-10 * tiltScale)
      );
      _handMaskTiltQuat.setFromEuler(_handMaskTiltEuler);
      _maskTargetQuat.copy(_headQuat).multiply(_handMaskTiltQuat);
      woodenMask.group.quaternion.copy(_maskTargetQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow * tx.maskAlpha;
    } else if (tx.maskMode === 'suction' && tx.maskAlpha > 0.01) {
      woodenMask.group.visible = true;
      const nearFaceStart = _faceFrontPos.clone().addScaledVector(_headForward, 0.032);
      woodenMask.group.position.lerpVectors(nearFaceStart, _faceFrontPos, tx.suctionT);
      woodenMask.group.quaternion.copy(_headQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow * tx.maskAlpha;
    } else {
      woodenMask.group.visible = false;
    }

    vortex.update(tx.elapsed, tx.vortexIntensity, tx.dir, tx.tornadoStrength);
    if (magicLight) {
      magicLight.position.set(_headWorld.x, _headWorld.y - 0.22, _headWorld.z + 0.65);
      const lightAmp = tx.tornadoStrength > 0.05 ? 11.0 : (tx.dir === 1 ? 6.5 : 6.0);
      magicLight.intensity = Math.max(tx.vortexIntensity, tx.tornadoStrength) * lightAmp;
    }
  }

  function getPoseOverlay() {
    return tx.active ? overlay : null;
  }

  function isTransforming() {
    return tx.active;
  }

  function isCrossFading() {
    return tx.active && tx.crossFadeActive;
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
    isCrossFading,
    cancel
  };
}
