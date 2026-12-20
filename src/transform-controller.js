import * as THREE from 'three';

// ======================================================
// Unified Cinematic The Mask (1994) Transformation Controller
// ======================================================
// Put On ('normal' -> 'mask', ~9.25s single unified sequence):
//   Phase 1 (0.00-1.45s): Both hands lift wooden mask close to the face
//   Phase 2 (1.45-1.85s): Suction snap flush onto face + smooth glasses hide + zero-pop handoff to o_head shader
//   Phase 3 (1.85-3.55s): Struggle & True Grounded 2-Step Backward Stagger (alternating low steps on y = 0,
//                         hands tightly gripping cheek/jaw edges, head/neck/torso rock, knee-coupled hip drop)
//   Phase 4 (3.55-4.90s): Single-piece wood wrap across forehead -> temples/ears -> back nape seam + hair/ponytail fade
//   Phase 5 (4.90-5.95s): Wood -> matte lime-green rubber + vivid red eyes + brief body proportion expansion (~1.0s)
//   Phase 6 (5.95-8.35s): Roaming Lightning Tornado (high-speed green vortex funnel + ground wind ring + 3D jagged
//                         lightning bolts + flashing PointLight) looping in a figure-8 across the stage (y = 0),
//                         swapping kead_before -> kead_after at peak spin + lightning flash, returning to (0, 0)
//   Phase 7 (8.35-9.25s): Confident finishing pose (~0.8s) -> smooth ease-out to 100% Mask Idle
//
// Take Off ('mask' -> 'normal', ~4.6s):
//   Right hand reaches & peels mask off -> reverse green swirl -> seamless swap back to clean kead_before at (0, 0)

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
  for (let i = 0; i < 30; i++) {
    const y0 = (i / 30) * h;
    const thick = 3 + (i % 4) * 2.5;
    const grad = ctx.createLinearGradient(0, y0, w, y0 + 26);
    grad.addColorStop(0.0, 'rgba(74, 222, 128, 0.0)');
    grad.addColorStop(0.25, 'rgba(110, 255, 92, 0.58)');
    grad.addColorStop(0.55, 'rgba(204, 255, 160, 0.88)');
    grad.addColorStop(0.85, 'rgba(74, 222, 128, 0.36)');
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

/**
 * 3D Procedural Jagged Lightning Bolts + Flashing PointLight crackling around the Roaming Tornado.
 */
function createLightningBoltsEffect() {
  const group = new THREE.Group();
  group.name = 'TransformLightningBolts';
  group.visible = false;

  const boltCount = 7;
  const segsPerBolt = 11;
  const bolts = [];

  const mainMat = new THREE.LineBasicMaterial({
    color: 0xeaffd6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const cyanMat = new THREE.LineBasicMaterial({
    color: 0x9cf7ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });

  for (let i = 0; i < boltCount; i++) {
    const posArr = new Float32Array((segsPerBolt + 1) * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    const line = new THREE.Line(geo, i % 3 === 0 ? cyanMat : mainMat);
    group.add(line);
    bolts.push({ geo, posArr, phaseOffset: i * 0.91 });
  }

  const flashLight = new THREE.PointLight(0xc8ffe8, 0, 7.5);
  flashLight.position.set(0, 1.15, 0.25);
  group.add(flashLight);

  let lastRebuildTick = -1;
  let flashPulse = 0;

  function rebuildBolts(strength) {
    for (let b = 0; b < bolts.length; b++) {
      const bolt = bolts[b];
      const arr = bolt.posArr;
      const startAng = Math.random() * Math.PI * 2;
      const sweepAng = (Math.random() > 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.9);
      const yBottom = 0.06 + Math.random() * 0.28;
      const yTop = 1.45 + Math.random() * 0.52;

      for (let s = 0; s <= segsPerBolt; s++) {
        const u = s / segsPerBolt;
        const y = THREE.MathUtils.lerp(yBottom, yTop, u);
        // Funnel radius widens from ~0.22m at floor to ~0.78m at top
        const baseR = THREE.MathUtils.lerp(0.24, 0.78, u) * (0.72 + 0.35 * strength);
        const jitterR = (s === 0 || s === segsPerBolt) ? 0 : (Math.random() - 0.5) * 0.22;
        const jitterY = (s === 0 || s === segsPerBolt) ? 0 : (Math.random() - 0.5) * 0.11;
        const ang = startAng + sweepAng * u + (Math.random() - 0.5) * 0.28;
        const r = Math.max(0.14, baseR + jitterR);
        arr[s * 3] = Math.cos(ang) * r;
        arr[s * 3 + 1] = Math.max(0.03, y + jitterY);
        arr[s * 3 + 2] = Math.sin(ang) * r;
      }
      bolt.geo.attributes.position.needsUpdate = true;
    }
  }

  function update(elapsed, strength, centerX = 0, centerZ = 0) {
    const active = strength > 0.04;
    group.visible = active;
    if (!active) {
      flashLight.intensity = 0;
      return;
    }
    group.position.set(centerX, 0, centerZ);

    // Crackle & re-arc every ~55ms with bright stroboscopic bursts
    const tick = Math.floor(elapsed * 18.0);
    if (tick !== lastRebuildTick) {
      lastRebuildTick = tick;
      rebuildBolts(strength);
      flashPulse = Math.random() > 0.28 ? (0.55 + Math.random() * 0.45) : 0.18;
    }

    const op = clamp01(strength * flashPulse * 1.15);
    mainMat.opacity = op;
    cyanMat.opacity = op * 0.90;
    flashLight.intensity = strength * flashPulse * 14.0;
    flashLight.position.set(Math.sin(elapsed * 23.0) * 0.35, 0.95 + Math.cos(elapsed * 17.0) * 0.45, Math.cos(elapsed * 23.0) * 0.35);
  }

  return { group, update };
}

function createGreenVortexEffect() {
  const group = new THREE.Group();
  group.name = 'TransformGreenVortex';
  group.visible = false;

  // 1. Spiraling emerald sparks & particles
  const count = 360;
  const positions = new Float32Array(count * 3);
  const baseAngles = new Float32Array(count);
  const baseHeights = new Float32Array(count);
  const baseRadii = new Float32Array(count);
  const speeds = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    baseAngles[i] = Math.random() * Math.PI * 2;
    baseHeights[i] = Math.random() * 1.92;
    baseRadii[i] = 0.22 + Math.random() * 0.48;
    speeds[i] = 3.0 + Math.random() * 4.8;
    positions[i * 3] = Math.cos(baseAngles[i]) * baseRadii[i];
    positions[i * 3 + 1] = baseHeights[i];
    positions[i * 3 + 2] = Math.sin(baseAngles[i]) * baseRadii[i];
  }

  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ptMat = new THREE.PointsMaterial({
    color: 0x7eff59,
    size: 0.046,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const points = new THREE.Points(ptGeo, ptMat);
  group.add(points);

  // 2. Dual-layer translucent green Vortex Funnel (tapered tight to stage floor y = 0)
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
  const outerFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.18, 1.98, 40, 1, true), outerFunnelMat);
  outerFunnel.position.y = 0.99;
  group.add(outerFunnel);

  const innerFunnelMat = new THREE.MeshBasicMaterial({
    color: 0xc2ff8a,
    map: funnelTex,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const innerFunnel = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.13, 1.90, 32, 1, true), innerFunnelMat);
  innerFunnel.position.y = 0.95;
  group.add(innerFunnel);

  // 3. Swirling Wind Ribbons / Rings + Ground Dust Vortex Ring at y = 0.03
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x6dff42,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const rings = [
    new THREE.Mesh(new THREE.TorusGeometry(0.30, 0.016, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.014, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.012, 10, 48), ringMat),
    new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.011, 10, 48), ringMat)
  ];
  for (const r of rings) {
    r.rotation.x = Math.PI * 0.5;
    group.add(r);
  }

  const groundDustMat = new THREE.MeshBasicMaterial({
    color: 0x8eff70,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const groundDustRing = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.62, 48), groundDustMat);
  groundDustRing.rotation.x = -Math.PI * 0.5;
  groundDustRing.position.y = 0.018;
  group.add(groundDustRing);

  function update(elapsed, intensity, spinDir = 1, tornadoStrength = 0, centerX = 0, centerZ = 0) {
    const active = intensity > 0.005 || tornadoStrength > 0.005;
    group.visible = active;
    if (!active) return;

    group.position.set(centerX, 0, centerZ);
    const eff = Math.max(intensity, tornadoStrength);
    const speedMult = 1.0 + tornadoStrength * 3.0;
    const pos = ptGeo.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const ang = baseAngles[i] + spinDir * elapsed * speeds[i] * (0.65 + eff * 1.45) * speedMult;
      const yShift = spinDir > 0
        ? (elapsed * (0.90 + tornadoStrength * 1.75) * (0.5 + eff))
        : (-elapsed * 0.75 * (0.5 + eff));
      const y = ((baseHeights[i] + yShift) % 1.94 + 1.94) % 1.94;
      const heightRatio = y / 1.94;
      const funnelShape = 1.0 + tornadoStrength * (heightRatio * 0.90 - 0.35);
      const r = baseRadii[i] * funnelShape * (0.76 + 0.30 * Math.sin(y * 3.4 + elapsed * 2.8));
      pos[i * 3] = Math.cos(ang) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(ang) * r;
    }
    ptGeo.attributes.position.needsUpdate = true;

    ptMat.opacity = clamp01(eff * 0.95);
    ringMat.opacity = clamp01(intensity * 0.45 + tornadoStrength * 0.58);

    for (let i = 0; i < rings.length; i++) {
      const ring = rings[i];
      const phase = (elapsed * (1.30 + tornadoStrength * 1.8) + i * 0.42) % 1.78;
      ring.position.y = 0.10 + phase;
      const scaleR = 0.72 + (phase / 1.78) * (0.38 + tornadoStrength * 0.58);
      ring.scale.set(scaleR, scaleR, 1);
      ring.rotation.x = Math.PI * 0.5 + Math.sin(elapsed * 5.5 + i) * (0.08 + tornadoStrength * 0.20);
      ring.rotation.z = spinDir * elapsed * (4.8 + i * 1.3) * (1 + tornadoStrength * 2.0);
    }

    const showFunnel = tornadoStrength > 0.01;
    outerFunnel.visible = showFunnel;
    innerFunnel.visible = showFunnel;
    groundDustRing.visible = showFunnel;
    if (showFunnel) {
      outerFunnelMat.opacity = clamp01(tornadoStrength * 0.56);
      innerFunnelMat.opacity = clamp01(tornadoStrength * 0.42);
      outerFunnel.rotation.y = spinDir * elapsed * 16.0;
      innerFunnel.rotation.y = -spinDir * elapsed * 21.0;
      const funnelS = 0.55 + 0.45 * tornadoStrength;
      outerFunnel.scale.set(funnelS, 1.0, funnelS);
      innerFunnel.scale.set(funnelS, 1.0, funnelS);

      groundDustMat.opacity = clamp01(tornadoStrength * 0.46);
      const dustPulse = 0.85 + 0.25 * Math.sin(elapsed * 18.0);
      groundDustRing.scale.set(dustPulse, dustPulse, 1);
      groundDustRing.rotation.z = spinDir * elapsed * 12.0;

      if (funnelTex) {
        funnelTex.offset.y = -(elapsed * 2.1) % 1;
        funnelTex.offset.x = (elapsed * 2.6) % 1;
      }
    }
  }

  return { group, update };
}

export function createTransformController(scene, magicLight, callbacks = {}) {
  const woodenMask = createWoodenMaskProp();
  const vortex = createGreenVortexEffect();
  const lightning = createLightningBoltsEffect();
  scene.add(woodenMask.group);
  scene.add(vortex.group);
  scene.add(lightning.group);

  const tx = {
    active: false,
    dir: 1,          // 1 = Put On (normal -> mask), -1 = Take Off (mask -> normal)
    mood: 50,
    moodTier: 'mid', // 'low' (0-30), 'mid' (30-80), 'high' (80-100)
    elapsed: 0,
    duration: 11.55,
    swapped: false,
    beatStep: 0,
    vortexIntensity: 0,
    tornadoStrength: 0,
    lightningStrength: 0,
    maskMode: 'hidden', // 'hidden' | 'hand' | 'suction'
    suctionT: 0,
    maskAlpha: 1,
    maskScale: 1,
    eyeGlow: 0,
    wrapProgress: 0,
    woodToRubber: 0,
    eyeRedMix: 0,
    ponytailFade: 1,
    glassesAlpha: 1,
    eyelashAlpha: 1
  };

  const overlay = {
    weight: 0,
    armMode: 'mask',
    rightArmLift: 0,
    leftArmLift: 0,
    rightArmPull: 0,
    leftArmPull: 0,
    armBringClose: 0,
    armReachHigh: 0,
    armReachBack: 0,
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
    hipDropY: 0,
    headPitchRad: 0,
    headYawRad: 0,
    headRollRad: 0,
    staggerLegL: null,
    staggerLegR: null,
    rootOffsetX: 0,
    rootOffsetZ: 0,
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
    overlay.armReachHigh = 0;
    overlay.armReachBack = 0;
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
    overlay.hipDropY = 0;
    overlay.headPitchRad = 0;
    overlay.headYawRad = 0;
    overlay.headRollRad = 0;
    overlay.staggerLegL = null;
    overlay.staggerLegR = null;
    overlay.rootOffsetX = 0;
    overlay.rootOffsetZ = 0;
    overlay.bodyMorph = 0;
    overlay.spinYawRad = 0;
    overlay.expressionPreset = null;
    overlay.expressionWeight = 0;

    tx.vortexIntensity = 0;
    tx.tornadoStrength = 0;
    tx.lightningStrength = 0;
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
  }

  function start(dir, charConfig, mood = 50) {
    if (tx.active) return false;
    tx.active = true;
    tx.dir = dir >= 0 ? 1 : -1;
    tx.mood = mood;
    tx.moodTier = mood <= 30 ? 'low' : (mood >= 80 ? 'high' : 'mid');
    tx.elapsed = 0;
    tx.duration = tx.dir === 1
      ? 11.55
      : Math.max(3.8, charConfig?.rigTuning?.transformDurationSec || 4.6);
    tx.swapped = false;
    tx.beatStep = 0;
    resetOverlay();

    const beats = { ...(charConfig?.transformBeats || {}), ...(callbacks.getBeats?.() || {}) };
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
    const t = tx.elapsed;
    const p = clamp01(t / tx.duration);
    const beats = { ...(charConfig?.transformBeats || {}), ...(callbacks.getBeats?.() || {}) };
    const sfx = charConfig?.transformSfx || {};
    const startPreset = tx.moodTier === 'low' ? 'tx_low_start' : (tx.moodTier === 'high' ? 'tx_high_start' : 'tx_mid_start');
    const midPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');
    const endPreset = tx.moodTier === 'low' ? 'tx_low_end' : (tx.moodTier === 'high' ? 'tx_high_end' : 'tx_mid_end');

    if (tx.dir === 1) {
      // ================================================================
      // UNIFIED CINEMATIC TRANSFORMATION (11.55s)
      //   0.00 - 1.35s: Hold wooden mask close to face
      //   1.35 - 1.65s: Suction snap + hide glasses + zero-pop handoff (bangs clipped frame 1)
      //   1.65 - 6.65s: Slow 5.0s Wood Creep + Continuous High-Reach Struggle (cheeks -> forehead/ears -> crown/nape)
      //                 + Long 3-Step Grounded Backward Stagger (0 -> -0.66m along -Z, y = 0 locked every frame)
      //   6.65 - 7.55s: Wood -> Matte Lime-Green Rubber + Red Eyes + Brief Body Expansion (~0.9s) right at z = -0.66m
      //   7.55 - 10.65s: Roaming Lightning Tornado starting from (0, -0.66) looping figure-8 back to (0, 0)
      //   10.65 - 11.55s: Balanced Grounded Finishing Pose (y = 0) -> Mask Idle
      // ================================================================
      if (t < 1.65) {
        // Phase 1-2: Hold close to face & Suction Snap
        const liftIn = smootherstep01(t / 1.05);
        const approachClose = smootherstep01((t - 0.30) / 0.85);
        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = liftIn;
        overlay.leftArmLift = liftIn * 0.96;
        overlay.armBringClose = approachClose;
        overlay.armReachHigh = 0;
        overlay.armReachBack = 0;
        overlay.rightArmPull = 0;
        overlay.leftArmPull = 0;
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
        overlay.hipDropY = 0;
        overlay.headRollRad = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.rootOffsetX = 0;
        overlay.rootOffsetZ = 0;
        overlay.bodyMorph = 0;
        overlay.spinYawRad = 0;

        const shakeEnv = Math.sin(clamp01(t / 1.35) * Math.PI);
        overlay.headPitchRad = THREE.MathUtils.degToRad(5.5 * liftIn);
        if (tx.moodTier === 'low') {
          overlay.headYawRad = THREE.MathUtils.degToRad(12.0) * shakeEnv * Math.sin(t * 12.0);
        } else if (tx.moodTier === 'mid') {
          overlay.headYawRad = THREE.MathUtils.degToRad(5.5) * shakeEnv * Math.sin(t * 9.0);
        } else {
          overlay.headYawRad = 0;
        }

        if (t < 1.35) {
          tx.maskMode = 'hand';
          tx.suctionT = 0;
          tx.maskAlpha = smoothstep01(t / 0.25);
          tx.maskScale = 1.0;
          tx.eyeGlow = smoothstep01((t - 0.85) / 0.50) * 0.55;
          tx.wrapProgress = 0;
          tx.glassesAlpha = 1.0;
          tx.ponytailFade = 1.0;
          overlay.expressionPreset = startPreset;
          overlay.expressionWeight = smoothstep01(t / 0.60);
        } else {
          tx.maskMode = 'suction';
          tx.suctionT = smootherstep01((t - 1.35) / 0.16);
          const handoffT = smoothstep01((t - 1.48) / 0.17);
          tx.maskAlpha = 1.0 - handoffT;
          tx.maskScale = 1.0 + Math.sin(tx.suctionT * Math.PI) * 0.04;
          tx.eyeGlow = 0.55 + 0.40 * tx.suctionT;
          // Engage uWrapProgress immediately on suction contact so bangs are swallowed from frame 1!
          tx.wrapProgress = 0.24 * smoothstep01((t - 1.40) / 0.22);
          tx.glassesAlpha = 1.0 - smoothstep01((t - 1.36) / 0.18);
          tx.ponytailFade = 1.0;
          overlay.expressionPreset = midPreset;
          overlay.expressionWeight = 0.55 + 0.45 * tx.suctionT;
        }
        tx.woodToRubber = 0;
        tx.eyeRedMix = 0;
        tx.eyelashAlpha = 1.0;
        tx.vortexIntensity = 0;
        tx.tornadoStrength = 0;
        tx.lightningStrength = 0;

        if (t >= 1.44 && tx.beatStep < 1) {
          tx.beatStep = 1;
          callbacks.onSpeech?.('', beats.woodGrowResist || 'ไม่นะ! มันดูดติดหน้าแน่นมาก แกะไม่ออกเลยค่ะ!', 'normal');
          callbacks.onSfx?.(sfx.woodGrow || 'ปึ้ก! ดูดแน่น~ 🪵', 'sfx-mask');
        }
      } else if (t < 6.65) {
        // Phase 3 (1.65 - 6.65s, 5.0 full seconds!):
        // Slow Wood Creep (0.24 -> 1.0) + Continuous High-Reach Struggle + 3-Step Grounded Backward Stagger (-0.66m)
        const sTime = t - 1.65;
        const woodU = clamp01(sTime / 5.00);
        // Organic creeping pulses as wood fights her hands and wraps around the head
        const creepPulse = Math.sin(woodU * Math.PI * 6.0) * 0.014 * (1.0 - woodU);
        tx.wrapProgress = clamp01(0.24 + 0.76 * smoothstep01(woodU) + creepPulse);

        // Ponytail fades smoothly across the second half of wood wrap (woodU 0.45 -> 1.0)
        tx.ponytailFade = 1.0 - smootherstep01((woodU - 0.45) / 0.55);
        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.eyeGlow = 0;
        tx.glassesAlpha = 0;
        tx.woodToRubber = 0;
        tx.eyeRedMix = 0;
        tx.eyelashAlpha = 1.0;
        tx.vortexIntensity = smoothstep01((woodU - 0.65) / 0.35) * 0.35;
        tx.tornadoStrength = 0;
        tx.lightningStrength = 0;

        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        // NEVER drop arms to A-pose! Both hands stay raised & climb along the creeping wood rim:
        //   0-30%: cheeks/jaw | 30-65%: forehead/temples/ears | 65-100%: crown & behind ears/nape
        overlay.rightArmLift = 1.0;
        overlay.leftArmLift = 1.0;
        overlay.armBringClose = 1.0 - smoothstep01((woodU - 0.62) / 0.38) * 0.25;
        overlay.armReachHigh = smootherstep01((woodU - 0.20) / 0.72);
        overlay.armReachBack = smootherstep01((woodU - 0.58) / 0.42) * 0.88;
        overlay.rightArmPull = 0;
        overlay.leftArmPull = 0;
        overlay.armSpread = 0;
        overlay.bodyMorph = 0;
        overlay.spinYawRad = 0;

        // Continuous rhythmic pulling struggle across all 5 seconds
        const tugWave = Math.sin(sTime * Math.PI * 2.6);
        const tugDir = Math.sin(sTime * Math.PI * 1.3);
        const tugPeak = Math.max(0, tugWave);
        overlay.struggleTugR = 0.58 * tugPeak + 0.36 * tugDir;
        overlay.struggleTugL = 0.58 * tugPeak - 0.36 * tugDir;

        // Head & neck jerk toward the pulling hands, tilting up slightly as wood climbs over forehead/crown
        const climbHeadTilt = -6.0 * smoothstep01((woodU - 0.45) / 0.55);
        overlay.headPitchRad = THREE.MathUtils.degToRad(climbHeadTilt - 8.5 * tugPeak + 5.0 * Math.min(0, tugWave));
        overlay.headYawRad = THREE.MathUtils.degToRad(14.5 * tugDir);
        overlay.headRollRad = THREE.MathUtils.degToRad(10.5 * tugDir);

        // Torso & hips rock with effort
        overlay.spineArch = 0.28 * smoothstep01((woodU - 0.50) / 0.50);
        overlay.spinePitchRad = THREE.MathUtils.degToRad(6.5 * tugPeak - 2.0);
        overlay.spineRollRad = THREE.MathUtils.degToRad(7.0 * tugDir);
        overlay.spineYawRad = THREE.MathUtils.degToRad(8.5 * tugDir);
        overlay.hipRollRad = THREE.MathUtils.degToRad(-4.2 * tugDir);
        overlay.hipPitchRad = THREE.MathUtils.degToRad(4.0 * tugPeak);
        overlay.hipYawRad = THREE.MathUtils.degToRad(-4.5 * tugDir);

        // Long 3-Step Grounded Backward Stagger (0 -> -0.66m along -Z; 3 clear alternating steps of 0.22m):
        //   Step 1 (1.80 - 3.00s): Left planted, Right steps back low -> -0.22m
        //   Step 2 (3.20 - 4.40s): Right planted, Left steps back low -> -0.44m
        //   Step 3 (4.65 - 5.95s): Left planted, Right steps back low -> -0.66m
        const s1T = clamp01((t - 1.80) / 1.20);
        const s2T = clamp01((t - 3.20) / 1.20);
        const s3T = clamp01((t - 4.65) / 1.30);
        const stepProgress = smootherstep01(s1T) * 0.22 + smootherstep01(s2T) * 0.22 + smootherstep01(s3T) * 0.22;
        overlay.rootOffsetZ = -stepProgress;
        overlay.rootOffsetX = -0.024 * tugDir * (1.0 - smoothstep01((t - 5.95) / 0.60));

        const swingR1 = Math.sin(s1T * Math.PI);
        const swingL2 = Math.sin(s2T * Math.PI);
        const swingR3 = Math.sin(s3T * Math.PI);
        const activeSwingR = Math.max(swingR1, swingR3);
        const activeSwingL = swingL2;
        const stepActiveEnv = 1.0 - smoothstep01((t - 5.95) / 0.55);

        overlay.hipDropY = (0.016 + 0.015 * Math.max(activeSwingR, activeSwingL)) * stepActiveEnv;

        // Low ground-skimming step arcs (stance leg flat & stable at y = 0, swing foot < 3-4cm above floor)
        overlay.staggerLegL = {
          pitchDeg: (-2.0 + 3.5 * activeSwingR - 8.5 * activeSwingL) * stepActiveEnv,
          kneeDeg: (6.0 + 4.5 * activeSwingR + 12.0 * activeSwingL) * stepActiveEnv,
          rollDeg: 2.2 * stepActiveEnv
        };
        overlay.staggerLegR = {
          pitchDeg: (-2.0 - 8.5 * activeSwingR + 3.5 * activeSwingL) * stepActiveEnv,
          kneeDeg: (6.0 + 12.0 * activeSwingR + 4.5 * activeSwingL) * stepActiveEnv,
          rollDeg: 2.2 * stepActiveEnv
        };

        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 1.0;

        if (t >= 3.30 && tx.beatStep < 2) {
          tx.beatStep = 2;
          callbacks.onSpeech?.('', beats.woodGrowWilling || 'อ๊ะ... เนื้อไม้กำลังเลื้อยข้ามหน้าผากกับใบหูไปแล้วค่ะ!', 'normal');
          callbacks.onSfx?.('กร๊อบแกร๊บ~ คลุมหัว! 🌿', 'sfx-mask');
        }
      } else if (t < 7.55) {
        // Phase 4 (6.65 - 7.55s, ~0.9s):
        // Wood sealed -> Hands fling outward, Wood -> Matte Lime-Green Rubber + Red Eyes + Brief Body Expansion
        // Stays right at staggered z = -0.66m (ZERO sliding back before tornado!)
        const u4 = smootherstep01((t - 6.65) / 0.90);
        const releaseHands = 1.0 - smootherstep01((t - 6.65) / 0.45);
        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = releaseHands;
        overlay.leftArmLift = releaseHands;
        overlay.armBringClose = releaseHands * 0.5;
        overlay.armReachHigh = releaseHands;
        overlay.armReachBack = releaseHands * 0.8;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.spinePitchRad = 0;
        overlay.spineRollRad = 0;
        overlay.spineYawRad = 0;
        overlay.hipRollRad = 0;
        overlay.hipPitchRad = 0;
        overlay.hipYawRad = 0;
        overlay.hipDropY = 0;
        overlay.headRollRad = 0;
        overlay.headYawRad = 0;
        overlay.spinYawRad = 0;

        overlay.rootOffsetX = 0;
        overlay.rootOffsetZ = -0.66;
        overlay.armSpread = u4 * 0.88;
        overlay.spineArch = 0.28 + 0.56 * u4;
        overlay.headPitchRad = THREE.MathUtils.degToRad(-6.0 - 6.0 * u4);
        overlay.bodyMorph = u4 * 0.85;

        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.glassesAlpha = 0;
        tx.ponytailFade = 0;
        tx.wrapProgress = 1.0;
        tx.woodToRubber = u4;
        tx.eyeRedMix = u4;
        tx.eyelashAlpha = 1.0 - smoothstep01((t - 6.75) / 0.55);
        tx.vortexIntensity = 0.35 + 0.50 * u4;
        tx.tornadoStrength = smoothstep01((t - 7.15) / 0.40) * 0.40;
        tx.lightningStrength = smoothstep01((t - 7.20) / 0.35) * 0.45;
        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 1.0;

        if (t >= 6.70 && tx.beatStep < 3) {
          tx.beatStep = 3;
          callbacks.onSpeech?.('', beats.pain || 'อุณหภูมิร่างกายพุ่งสูงขึ้น... หน้ากากกำลังเปลี่ยนเป็นสีเขียวแล้ว!', 'mask');
          callbacks.onSfx?.(sfx.pain || 'ซู่ห์ห์~ ขยายร่าง 💚', 'sfx-mask');
        }
      } else {
        // Phase 5 (7.55 - 10.65s): ROAMING LIGHTNING TORNADO starting directly from (0, -0.66) -> figure-8 -> (0, 0)
        // Phase 6 (10.65 - 11.55s): Balanced Grounded Finishing Pose (y = 0) -> Mask Idle
        const settleOut = 1.0 - smootherstep01((t - 10.75) / 0.80);
        overlay.weight = settleOut;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 0;
        overlay.leftArmLift = 0;
        overlay.armBringClose = 0;
        overlay.armReachHigh = 0;
        overlay.armReachBack = 0;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.spinePitchRad = 0;
        overlay.spineRollRad = 0;
        overlay.spineYawRad = 0;
        overlay.hipPitchRad = 0;
        overlay.hipYawRad = 0;
        overlay.hipDropY = 0;

        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.glassesAlpha = 0;
        tx.ponytailFade = 0;
        tx.wrapProgress = 1.0;
        tx.woodToRubber = 1.0;
        tx.eyeRedMix = 1.0;
        tx.eyelashAlpha = 0;

        // Roaming figure-8 curve over 7.55s..10.65s (3.10s): starts right at (0, -0.66), loops wide across stage, ends at (0, 0)
        const roamU = smootherstep01((t - 7.55) / 3.10);
        const roamEnv = Math.sin(roamU * Math.PI);
        overlay.rootOffsetX = 0.64 * Math.sin(roamU * Math.PI * 2.0) * roamEnv;
        overlay.rootOffsetZ = -0.66 * (1.0 - roamU) + 0.42 * Math.sin(roamU * Math.PI * 3.0) * roamEnv;

        // 6 full high-speed revolutions (12*PI) -> lands facing straight forward (0 rad)!
        overlay.spinYawRad = roamU * Math.PI * 12.0;

        const tornadoBell = Math.sin(roamU * Math.PI);
        tx.tornadoStrength = t < 10.65 ? Math.max(0.40 * (1.0 - roamU), Math.pow(tornadoBell, 0.56)) : 0;
        tx.lightningStrength = t < 10.55 ? Math.pow(tornadoBell, 0.64) : 0;
        tx.vortexIntensity = Math.max(tx.tornadoStrength, 0.25 * (1.0 - smoothstep01((t - 10.40) / 0.55)));

        if (t >= 7.60 && tx.beatStep < 4) {
          tx.beatStep = 4;
          callbacks.onSpeech?.('', beats.storm || 'ว้ายยย!! พายุหมุนฟ้าแลบสีเขียวมาแล้ว!!', 'mask');
          callbacks.onSfx?.('เปรี้ยง!! ฟิ้วววว~ ⚡🌪️💚', 'sfx-mask');
        }

        // Instant seamless swap at peak spin velocity + peak lightning flash (t = 9.10s)
        if (t >= 9.10 && !tx.swapped) {
          tx.swapped = true;
          callbacks.onSwapForm?.('mask');
          callbacks.onSpeech?.('', beats.moan || 'อืมม~ สดชื่นสุด ๆ ไปเลยนะเอก~', 'mask');
          callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
        }

        overlay.bodyMorph = tx.swapped ? 0 : 0.85;

        if (t < 9.15) {
          overlay.armSpread = 0.88 + 0.12 * tornadoBell;
          overlay.spineArch = 0.84;
          overlay.hipRollRad = 0;
          overlay.headPitchRad = THREE.MathUtils.degToRad(-12.0);
          overlay.headYawRad = 0;
          overlay.headRollRad = 0;
          overlay.expressionPreset = midPreset;
          overlay.expressionWeight = 1.0;
        } else {
          // Balanced grounded finishing pose: BOTH feet flat on y = 0 (zero hipRoll so heels NEVER lift!)
          const poseLand = smootherstep01((t - 9.45) / 1.05);
          overlay.armSpread = (1.0 - poseLand) * 0.85 + 0.14 * poseLand;
          overlay.spineArch = 0.22 * poseLand;
          overlay.hipRollRad = 0;
          overlay.headPitchRad = THREE.MathUtils.degToRad(-2.0 * poseLand);
          overlay.headYawRad = 0;
          overlay.headRollRad = THREE.MathUtils.degToRad(-4.2 * poseLand);
          overlay.expressionPreset = endPreset;
          overlay.expressionWeight = settleOut;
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
      overlay.armReachHigh = 0;
      overlay.armReachBack = 0;
      overlay.struggleTugL = 0;
      overlay.struggleTugR = 0;
      overlay.armSpread = 0;
      overlay.spineArch = pullIn * 0.40 * (1.0 - smoothstep01((p - 0.64) / 0.20));
      overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 * (reachIn * reachOut) - 7.5 * pullIn * (1.0 - smoothstep01((p - 0.66) / 0.20)));
      overlay.headYawRad = 0;
      overlay.headRollRad = 0;
      overlay.bodyMorph = 0;
      overlay.spinYawRad = 0;
      overlay.rootOffsetX = 0;
      overlay.rootOffsetZ = 0;
      overlay.hipDropY = 0;
      overlay.staggerLegL = null;
      overlay.staggerLegR = null;

      tx.tornadoStrength = 0;
      tx.lightningStrength = 0;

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
      lightning.group.visible = false;
      if (magicLight) magicLight.intensity = 0;
      return;
    }

    const rootX = activeFormObj?.root?.position?.x || 0;
    const rootZ = activeFormObj?.root?.position?.z || 0;

    // Push live shader parameters to normal form (100% opaque single-form rendering — ZERO ghosting!)
    if (bundle?.forms && tx.dir === 1 && !tx.swapped) {
      const normalForm = bundle.forms.normal;
      if (normalForm?.materials?.setTransformState) {
        normalForm.materials.setTransformState({
          wrapProgress: tx.wrapProgress,
          woodToRubber: tx.woodToRubber,
          eyeRedMix: tx.eyeRedMix,
          ponytailFade: tx.ponytailFade,
          glassesAlpha: tx.glassesAlpha,
          eyelashAlpha: tx.eyelashAlpha
        });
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
      _headWorld.set(rootX, 1.48, rootZ);
      _headQuat.identity();
    }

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
        const closeT = smootherstep01(overlay.armBringClose);
        const nearFacePos = _faceFrontPos.clone().addScaledVector(_headForward, 0.030);
        woodenMask.group.position.copy(_handsMidWorld).lerp(nearFacePos, closeT * 0.85);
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
      const nearFaceStart = _faceFrontPos.clone().addScaledVector(_headForward, 0.030);
      woodenMask.group.position.lerpVectors(nearFaceStart, _faceFrontPos, tx.suctionT);
      woodenMask.group.quaternion.copy(_headQuat);
      woodenMask.group.scale.setScalar(tx.maskScale);
      woodenMask.setFade(tx.maskAlpha);
      woodenMask.eyeGlowMat.opacity = tx.eyeGlow * tx.maskAlpha;
    } else {
      woodenMask.group.visible = false;
    }

    vortex.update(tx.elapsed, tx.vortexIntensity, tx.dir, tx.tornadoStrength, rootX, rootZ);
    lightning.update(tx.elapsed, tx.lightningStrength, rootX, rootZ);

    if (magicLight) {
      magicLight.position.set(rootX, 1.05, rootZ + 0.65);
      const lightAmp = tx.tornadoStrength > 0.05 ? 11.5 : (tx.dir === 1 ? 6.5 : 6.0);
      magicLight.intensity = Math.max(tx.vortexIntensity, tx.tornadoStrength) * lightAmp;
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
    lightning.group.visible = false;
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
