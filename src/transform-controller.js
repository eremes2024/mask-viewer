import * as THREE from 'three';
import { getSharedWoodenMaskTextures } from './material-tuner.js';

// ======================================================
// Unified Cinematic The Mask (1994) Transformation Controller
// ======================================================
// Put On ('normal' -> 'mask', ~11.55s single unified sequence):
//   Phase 1 (0.00-1.35s): 2-Bone Arm IK holds sculpted wooden mask from chest up to face (palms locked to rims)
//   Phase 2 (1.35-1.68s): Suction snap flush onto face + smooth glasses hide + zero-pop single-piece handoff to o_head
//   Phase 3 (1.68-6.65s): Slow 5.0s Single-Piece Wood Creep (shared Diffuse+Bump) + Full-Hair Engulfing +
//                         Ponytail fade (0.55->0.95) + Rim-Climbing 2-Bone Arm IK (head-local sockets) +
//                         Zero-Float 3-Step Grounded Backward Stagger + Progressive Body Growth (0.20->1.00)
//   Phase 4 (6.65-7.55s): Wood -> matte lime-green rubber + vivid red eyes + final body expansion (80%->100%)
//   Phase 5 (7.55-10.65s): Roaming Lightning Tornado (figure-8 across stage, swap kead_before -> kead_after at 9.10s)
//   Phase 6 (10.65-11.55s): Balanced Grounded Finishing Pose (y = 0) -> smooth ease-out to 100% Mask Idle
//
// Take Off ('mask' -> 'normal', ~4.6s):
//   Right-hand 2-Bone Arm IK grabs & peels wooden mask off -> reverse green swirl -> seamless swap back to clean kead_before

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
 * Build a watertight 3D sculpted carved wooden mask BufferGeometry matching The_Wooden_Mask_23de8203_2.jpg:
 * - Irregular slightly flared flat-cut brow top, curved cheeks, and tapered rounded chin
 * - Sculpted protruding vertical nose ridge integrated into the wood slab
 * - Actual pierced oval eye cutouts & horizontal oval mouth cutout with solid carved inner rim walls
 * - Subtle vertical carved wood grain relief matching the shared procedural Diffuse + Normal/Bump texture
 */
function buildSculptedWoodenMaskGeometry() {
  const cols = 52;
  const rows = 60;
  // Face-fitted dimensions (~14% slimmer than before: hugs kead_before cheeks, temples & brow 1:1 without protruding!)
  const halfW = 0.069;
  const halfH = 0.090;
  const thickness = 0.009;

  // Test if normalized (u, v) in [-1, 1] x [-1, 1] is inside the solid carved mask body (excluding pierced eyes & mouth)
  function isMaskSolid(u, v) {
    // Top brow line: slightly flared at outer temples with subtle chipped carved edge
    const topEdge = 0.90 + 0.064 * u * u + 0.014 * Math.sin(u * 21.0) + 0.007 * Math.cos(u * 39.0);
    if (v > topEdge || v < -0.98) return false;

    // Outer cheek/jaw silhouette tapering smoothly to a rounded chin
    let maxU;
    if (v >= 0.05) {
      // Broad brow/temple sides with slight organic taper
      const tTop = (v - 0.05) / 0.95;
      maxU = 0.95 + 0.035 * tTop + 0.012 * Math.sin(v * 25.0);
    } else {
      // Cheek -> jawline -> rounded chin curve
      const tLow = clamp01((0.05 - v) / 1.03);
      maxU = 0.95 * Math.pow(Math.max(0, 1.0 - Math.pow(tLow, 2.05)), 0.56);
    }
    if (Math.abs(u) > maxU) return false;

    // Pierced oval eye cutouts (slightly almond-angled)
    const eyeU = Math.abs(u) - 0.39;
    const eyeV = v - 0.16 - 0.025 * Math.sign(eyeU) * Math.min(1, Math.abs(eyeU));
    if ((eyeU * eyeU) / (0.215 * 0.215) + (eyeV * eyeV) / (0.125 * 0.125) < 1.0) return false;

    // Pierced horizontal oval mouth cutout
    const mouthU = u;
    const mouthV = v + 0.44;
    if ((mouthU * mouthU) / (0.245 * 0.245) + (mouthV * mouthV) / (0.105 * 0.105) < 1.0) return false;

    return true;
  }

  // Evaluate 3D front surface position for normalized grid coordinate (u, v)
  function evalFrontPoint(u, v) {
    const x = u * halfW;
    const y = v * halfH;

    // Snug concave facial wrap calibrated to o_head nose, cheeks & forehead (zero skin clipping, zero overhang!)
    const wrapX = Math.cos(u * 0.96);
    const wrapY = Math.cos(v * 0.44);
    let z = 0.052 * wrapX * wrapY - 0.020;

    // Sculpted protruding vertical nose ridge with generous inner clearance for o_head nose tip
    const noseV = clamp01(1.0 - Math.abs(v - 0.02) / 0.30);
    const noseBridge = Math.exp(-Math.pow(u / 0.125, 2.0)) * smoothstep01(noseV);
    const noseTip = Math.exp(-Math.pow(u / 0.145, 2.0)) * Math.exp(-Math.pow((v + 0.17) / 0.100, 2.0));
    z += noseBridge * 0.0185 + noseTip * 0.0070;

    // Subtle sculpted brow ridge & recessed eye socket bowls
    const brow = Math.exp(-Math.pow((v - 0.36) / 0.13, 2.0)) * Math.exp(-Math.pow((Math.abs(u) - 0.36) / 0.32, 2.0));
    const eyeBowl = Math.exp(-Math.pow((Math.abs(u) - 0.39) / 0.24, 2.0)) * Math.exp(-Math.pow((v - 0.16) / 0.15, 2.0));
    const cheekSwell = Math.exp(-Math.pow((Math.abs(u) - 0.56) / 0.28, 2.0)) * Math.exp(-Math.pow((v + 0.06) / 0.26, 2.0));
    z += brow * 0.0048 - eyeBowl * 0.0030 + cheekSwell * 0.0042;

    // Fine carved vertical wood grain surface displacement matching the 2.75x finer shared wood texture
    const warp = Math.sin(v * 6.2 + Math.cos(u * 4.5) * 0.65) * 0.14;
    const groove = Math.sin((u * 0.5 + 0.5) * Math.PI * 2 * 44.0 + warp * 11.0);
    z += groove * 0.00085;

    return [x, y, z];
  }

  // Build vertex grid (front + back layer)
  const stride = cols + 1;
  const frontCount = (cols + 1) * (rows + 1);
  const positions = new Float32Array(frontCount * 2 * 3);
  const uvs = new Float32Array(frontCount * 2 * 2);

  for (let r = 0; r <= rows; r++) {
    const v = (r / rows) * 2 - 1;
    const tv = r / rows;
    for (let c = 0; c <= cols; c++) {
      const u = (c / cols) * 2 - 1;
      const tu = c / cols;
      const [x, y, z] = evalFrontPoint(u, v);

      const fi = r * stride + c;
      positions[fi * 3] = x;
      positions[fi * 3 + 1] = y;
      positions[fi * 3 + 2] = z;
      uvs[fi * 2] = tu;
      uvs[fi * 2 + 1] = tv;

      const bi = frontCount + fi;
      positions[bi * 3] = x * 0.985;
      positions[bi * 3 + 1] = y * 0.990;
      positions[bi * 3 + 2] = z - thickness;
      uvs[bi * 2] = tu;
      uvs[bi * 2 + 1] = tv;
    }
  }

  // Mark active cells whose center is inside the sculpted mask silhouette
  const cellSolid = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    const vc = ((r + 0.5) / rows) * 2 - 1;
    for (let c = 0; c < cols; c++) {
      const uc = ((c + 0.5) / cols) * 2 - 1;
      if (isMaskSolid(uc, vc)) {
        cellSolid[r * cols + c] = 1;
      }
    }
  }

  const indices = [];
  const isSolidCell = (r, c) => (r >= 0 && r < rows && c >= 0 && c < cols && cellSolid[r * cols + c] === 1);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!cellSolid[r * cols + c]) continue;
      const i00 = r * stride + c;
      const i10 = i00 + 1;
      const i01 = i00 + stride;
      const i11 = i01 + 1;

      // Front face (+Z)
      indices.push(i00, i10, i11, i00, i11, i01);

      // Back face (-Z)
      const b00 = frontCount + i00;
      const b10 = frontCount + i10;
      const b01 = frontCount + i01;
      const b11 = frontCount + i11;
      indices.push(b00, b11, b10, b00, b01, b11);

      // Stitch carved rim walls on EVERY boundary (outer silhouette + pierced eye & mouth walls!)
      if (!isSolidCell(r - 1, c)) {
        indices.push(i00, b00, b10, i00, b10, i10);
      }
      if (!isSolidCell(r + 1, c)) {
        indices.push(i01, i11, b11, i01, b11, b01);
      }
      if (!isSolidCell(r, c - 1)) {
        indices.push(i00, i01, b01, i00, b01, b00);
      }
      if (!isSolidCell(r, c + 1)) {
        indices.push(i10, b10, b11, i10, b11, i11);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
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

  const sharedWood = getSharedWoodenMaskTextures();
  const maskGeo = buildSculptedWoodenMaskGeometry();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sharedWood.diffuseMap,
    normalMap: sharedWood.normalMap,
    normalScale: new THREE.Vector2(1.15, 1.15),
    bumpMap: sharedWood.bumpMap,
    bumpScale: 0.0024,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 1.0,
    side: THREE.FrontSide
  });
  if (!sharedWood.diffuseMap) woodMat.color.setHex(0x556448);

  const shell = new THREE.Mesh(maskGeo, woodMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  group.add(shell);

  // Subtle green energy shimmer tucked behind the pierced eye cutouts right at suction snap
  const eyeGlowMat = new THREE.MeshBasicMaterial({
    color: 0x6dff47,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  const eyeGeo = new THREE.CircleGeometry(0.013, 18);
  eyeGeo.scale(1.25, 0.72, 1.0);
  const eyeL = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeL.position.set(0.029, 0.016, 0.014);
  const eyeR = new THREE.Mesh(eyeGeo, eyeGlowMat);
  eyeR.position.set(-0.029, 0.016, 0.014);
  group.add(eyeL, eyeR);

  function setFade(alpha) {
    const a = clamp01(alpha);
    woodMat.opacity = a;
    woodMat.transparent = a < 0.995;
    woodMat.depthWrite = a > 0.65;
  }

  return { group, woodMat, eyeGlowMat, setFade };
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
    maskScaleZ: 1,
    eyeGlow: 0,
    wrapProgress: 0,
    woodToRubber: 0,
    eyeRedMix: 0,
    ponytailFade: 1,
    glassesAlpha: 1,
    eyelashAlpha: 1,
    startTimestamp: 0,
    durationMs: 0,
    characterId: ''
  };

  const TX_STORAGE_KEY = 'maskViewer.transformState.v1';

  function saveTxState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.setItem(TX_STORAGE_KEY, JSON.stringify({
        active: true,
        direction: tx.dir,
        startTimestamp: tx.startTimestamp,
        durationMs: tx.durationMs,
        mood: tx.mood,
        characterId: tx.characterId
      }));
    } catch (_) { /* ignore quota/private mode */ }
  }

  function loadTxState() {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    try {
      const raw = window.localStorage.getItem(TX_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (_) {
      return null;
    }
  }

  function clearTxState() {
    if (typeof window === 'undefined' || !window.localStorage) return;
    try {
      window.localStorage.removeItem(TX_STORAGE_KEY);
    } catch (_) {}
  }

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
    armIK: null,
    groundedSteps: null,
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
    overlay.armIK = null;
    overlay.groundedSteps = null;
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
    tx.maskScaleZ = 1;
    tx.eyeGlow = 0;
    tx.wrapProgress = 0;
    tx.woodToRubber = 0;
    tx.eyeRedMix = 0;
    tx.ponytailFade = 1;
    tx.glassesAlpha = 1;
    tx.eyelashAlpha = 1;
  }

  function start(dir, charConfig, mood = 50, charId = '') {
    if (tx.active) return false;
    tx.active = true;
    tx.dir = dir >= 0 ? 1 : -1;
    tx.mood = mood;
    tx.moodTier = mood <= 30 ? 'low' : (mood >= 80 ? 'high' : 'mid');
    tx.elapsed = 0;
    tx.duration = tx.dir === 1
      ? 18.65
      : Math.max(3.8, charConfig?.rigTuning?.transformDurationSec || 4.6);
    tx.startTimestamp = Date.now();
    tx.durationMs = Math.round(tx.duration * 1000);
    tx.characterId = charId || charConfig?.id || '';
    tx.swapped = false;
    tx.beatStep = 0;
    resetOverlay();
    saveTxState();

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

    // Wall-clock elapsed time so minimizing, locking screen, or tab switching never stalls transformation
    if (tx.startTimestamp > 0) {
      tx.elapsed = Math.max(0, (Date.now() - tx.startTimestamp) / 1000);
    } else {
      tx.elapsed += dt;
    }
    const t = tx.elapsed;
    const p = clamp01(t / tx.duration);
    const beats = { ...(charConfig?.transformBeats || {}), ...(callbacks.getBeats?.() || {}) };
    const sfx = charConfig?.transformSfx || {};
    const startPreset = tx.moodTier === 'low' ? 'tx_low_start' : (tx.moodTier === 'high' ? 'tx_high_start' : 'tx_mid_start');
    const midPreset = tx.moodTier === 'low' ? 'tx_low_mid' : (tx.moodTier === 'high' ? 'tx_high_mid' : 'tx_mid_mid');
    const endPreset = tx.moodTier === 'low' ? 'tx_low_end' : (tx.moodTier === 'high' ? 'tx_high_end' : 'tx_mid_end');

    if (tx.dir === 1) {
      // ================================================================
      // UNIFIED CINEMATIC TRANSFORMATION (18.65s total):
      //   0.00 - 1.35s: 2-Bone Arm IK lifts sculpted square-top wooden mask from chest to face (palms glued to rims)
      //   1.35 - 1.55s: Suction snap flush onto face + hide glasses
      //   1.55 - 3.35s: 1.80s SUCTION SHOCK HOLD (square-top prop locked flush on cf_J_Head, head recoil + tremble,
      //                 2 frantic rim yanks; final 0.22s seamless square-top handoff to o_head shader!)
      //   3.35 - 6.35s: Phase A (3.0s) Cheek/Jaw Grab & 3 Hard Alternating Yanks + Grounded Steps 1-2 (square -> curved)
      //   6.35 - 10.35s: Phase B (4.0s) Forehead/Temple Wood Creep & Alternating Pry + Torso Twist + Steps 3-4
      //   10.35 - 13.05s: Phase C (2.7s) Ears/Nape Closing Hold-Back + Struggle Tremor + Chest Arch + Growth Climb
      //   13.05 - 14.65s: Phase D (1.6s) Organic 3D fBm + Wave Wood->Rubber Morph (palms grip first 50% then release!)
      //   14.65 - 17.75s: Phase E (3.1s) Roaming Lightning Tornado from (0, -0.60) -> figure-8 -> (0, 0) (swap @ 16.20s)
      //   17.75 - 18.65s: Phase F (0.9s) Balanced Grounded Finishing Pose (y = 0) -> Mask Idle
      // ================================================================
      if (t < 3.35) {
        // Hold & Lift -> Suction Snap -> 1.80s Suction Shock Hold (Zero premature expansion!)
        const liftT = smootherstep01(t / 1.32);
        const ikIn = smootherstep01(t / 0.30);
        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = liftT;
        overlay.leftArmLift = liftT;
        overlay.armBringClose = smootherstep01((t - 0.30) / 0.85);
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
        overlay.groundedSteps = null;
        overlay.rootOffsetX = 0;
        overlay.rootOffsetZ = 0;
        overlay.bodyMorph = 0;
        overlay.spinYawRad = 0;

        if (t < 1.35) {
          const shakeEnv = Math.sin(clamp01(t / 1.35) * Math.PI);
          overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 * liftT);
          if (tx.moodTier === 'low') {
            overlay.headYawRad = THREE.MathUtils.degToRad(10.0) * shakeEnv * Math.sin(t * 11.0);
          } else if (tx.moodTier === 'mid') {
            overlay.headYawRad = THREE.MathUtils.degToRad(4.8) * shakeEnv * Math.sin(t * 8.5);
          } else {
            overlay.headYawRad = 0;
          }

          tx.maskMode = 'hand';
          tx.suctionT = 0;
          tx.maskAlpha = smoothstep01(t / 0.24);
          tx.maskScale = 1.0;
          tx.maskScaleZ = 1.0;
          tx.eyeGlow = 0;
          tx.wrapProgress = 0;
          tx.glassesAlpha = 1.0;
          tx.ponytailFade = 1.0;
          overlay.armIK = {
            mode: 'hold',
            weightL: ikIn,
            weightR: ikIn,
            liftT
          };
          overlay.expressionPreset = startPreset;
          overlay.expressionWeight = smoothstep01(t / 0.60);
        } else if (t < 1.55) {
          // Suction Snap flush onto face (0.20s):
          // Immediately engage 1:1 matching square-top wood shader on o_head underneath (0 -> 0.20)
          // so bangs tuck cleanly beneath the prop and ZERO skin can ever poke through!
          const snapT = smootherstep01((t - 1.35) / 0.20);
          tx.maskMode = 'suction';
          tx.suctionT = snapT;
          tx.maskAlpha = 1.0;
          tx.maskScale = 1.0 + Math.sin(snapT * Math.PI) * 0.020;
          tx.maskScaleZ = 1.0;
          tx.eyeGlow = 0;
          tx.wrapProgress = 0.20 * smoothstep01((t - 1.38) / 0.17);
          tx.glassesAlpha = 1.0 - smoothstep01((t - 1.36) / 0.17);
          tx.ponytailFade = 1.0;

          // Instant startled recoil + hunch grab as mask slams onto face (smooth, zero jitter)
          overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 - 15.0 * snapT);
          overlay.headYawRad = THREE.MathUtils.degToRad(2.2 * Math.sin(snapT * Math.PI));
          overlay.spinePitchRad = THREE.MathUtils.degToRad(6.2 * snapT);
          overlay.armIK = {
            mode: 'suction',
            weightL: 1.0,
            weightR: 1.0,
            liftT: 1.0,
            suctionT: snapT,
            sinkT: 0,
            tugL: 0,
            tugR: 0
          };
          overlay.expressionPreset = midPreset;
          overlay.expressionWeight = 0.55 + 0.45 * snapT;
        } else {
          // BEAT 1 — 1.80s SUCTION SHOCK HOLD (1.55 - 3.35s):
          // Startled recoil + cautious light exploratory tug (realizes it won't budge!) -> starts 0.55s Z-flatten & crossfade at 3.05s
          const pullHoldPulse = (time, t0, tPeak, tHoldEnd, t1) => {
            if (time <= t0 || time >= t1) return 0;
            if (time < tPeak) return smootherstep01((time - t0) / Math.max(0.01, tPeak - t0));
            if (time <= tHoldEnd) return 1.0;
            return 1.0 - smootherstep01((time - tHoldEnd) / Math.max(0.01, t1 - tHoldEnd));
          };

          const impactRecoil = Math.exp(-(t - 1.55) * 4.2);
          // Exploratory Light Tug #1 (1.82-2.46s, right-biased) + Firmer Test Tug #2 (2.56-3.28s, left-biased)
          const lightTest1 = pullHoldPulse(t, 1.82, 2.06, 2.24, 2.46);
          const lightTest2 = pullHoldPulse(t, 2.56, 2.82, 3.04, 3.28);
          const lrBias = lightTest2 * 0.90 - lightTest1 * 0.72;
          const pullMag = Math.max(lightTest1 * 0.55, lightTest2 * 0.75);

          const tugL = clamp01(0.14 + 0.58 * lightTest2 + 0.16 * lightTest1);
          const tugR = clamp01(0.14 + 0.48 * lightTest1 + 0.22 * lightTest2);

          // 0.55s Zero-Pop Z-Thickness Flatten + Crossfade (3.05s -> 3.60s):
          // Hold 1:1 square-top o_head footprint through 3.30s, then smoothly curve & expand upward!
          const flattenT = smootherstep01((t - 3.05) / 0.55);
          tx.maskMode = 'suction';
          tx.suctionT = 1.0;
          tx.maskAlpha = 1.0 - flattenT;
          tx.maskScale = 1.0;
          tx.maskScaleZ = THREE.MathUtils.lerp(1.0, 0.08, flattenT);
          tx.eyeGlow = 0;
          tx.wrapProgress = 0.20 + 0.012 * smootherstep01((t - 3.25) / 0.10);
          tx.glassesAlpha = 0;
          tx.ponytailFade = 1.0;

          // Organic full-body shock hunch -> counter-twist as she tests pulling it off
          overlay.headPitchRad = THREE.MathUtils.degToRad(-12.0 * impactRecoil - 6.5 * pullMag - 2.0);
          overlay.headYawRad = THREE.MathUtils.degToRad(13.0 * lrBias);
          overlay.headRollRad = THREE.MathUtils.degToRad(9.0 * lrBias);
          overlay.spinePitchRad = THREE.MathUtils.degToRad(7.2 * impactRecoil + 5.0 * pullMag);
          overlay.spineYawRad = THREE.MathUtils.degToRad(9.0 * lrBias);
          overlay.spineRollRad = THREE.MathUtils.degToRad(6.0 * lrBias);
          overlay.hipYawRad = THREE.MathUtils.degToRad(-4.2 * lrBias);
          overlay.hipRollRad = THREE.MathUtils.degToRad(-2.6 * lrBias);
          overlay.hipPitchRad = THREE.MathUtils.degToRad(3.2 * pullMag);
          overlay.struggleTugL = tugL;
          overlay.struggleTugR = tugR;

          overlay.armIK = {
            mode: 'suction',
            weightL: 1.0,
            weightR: 1.0,
            liftT: 1.0,
            suctionT: 1.0,
            sinkT: flattenT,
            tugL,
            tugR
          };
          overlay.expressionPreset = midPreset;
          overlay.expressionWeight = 1.0;
        }

        tx.woodToRubber = 0;
        tx.eyeRedMix = 0;
        tx.eyelashAlpha = 1.0;
        tx.vortexIntensity = 0;
        tx.tornadoStrength = 0;
        tx.lightningStrength = 0;

        if (t >= 1.56 && tx.beatStep < 1) {
          tx.beatStep = 1;
          callbacks.onSpeech?.('', beats.woodGrowResist || 'ไม่นะ! มันดูดติดหน้าแน่นมาก แกะไม่ออกเลยค่ะ!', 'normal');
          callbacks.onSfx?.(sfx.woodGrow || 'ปึ้ก! ดูดแน่น~ 🪵', 'sfx-mask');
        }
      } else if (t < 13.05) {
        // ================================================================
        // FULL-BODY ORGANIC ASYMMETRIC STRUGGLE (3.35s - 13.05s = 9.70s)
        // Zero jitter (strictly < 1.2 Hz deliberate human pull-hold-breath cycles!):
        //   Beat 2 (3.35 - 6.35s): Finish 0.55s Z-flatten (3.35-3.60s) -> Heavy 1.2s Sustained Pull (4.05-5.30s) -> 0.45s Breath Pause
        //   Beat 3 (6.35 - 10.35s): Staggered Asymmetric Hand Climbing (Left pries forehead while Right pulls jaw -> Breath -> Swap!)
        //   Beat 4a (10.35 - 13.05s): Final Desperate Two-Handed Brace Behind Ears/Temples + Full Chest Arch + Body Growth
        // ================================================================
        const pullHoldPulse = (time, t0, tPeak, tHoldEnd, t1) => {
          if (time <= t0 || time >= t1) return 0;
          if (time < tPeak) return smootherstep01((time - t0) / Math.max(0.01, tPeak - t0));
          if (time <= tHoldEnd) return 1.0;
          return 1.0 - smootherstep01((time - tHoldEnd) / Math.max(0.01, t1 - tHoldEnd));
        };

        let wrapBase;
        let climbL;
        let climbR;
        let tugL = 0;
        let tugR = 0;
        let pryL = 0;
        let pryR = 0;
        let headPitchDeg = 0;
        let headYawDeg = 0;
        let headRollDeg = 0;
        let spineArch = 0;
        let spinePitchDeg = 0;
        let spineRollDeg = 0;
        let spineYawDeg = 0;
        let hipRollDeg = 0;
        let hipPitchDeg = 0;
        let hipYawDeg = 0;
        let bodyMorphVal = 0;

        // Finish 0.55s Zero-Pop Z-Thickness Flatten + Crossfade overlap (3.05s -> 3.60s)
        const flattenT = smootherstep01((t - 3.05) / 0.55);
        const propOverlapAlpha = t < 3.62 ? (1.0 - flattenT) : 0;

        if (t < 6.35) {
          // BEAT 2 (3.35 - 6.35s):
          // 3.35-3.95s: Hunch forward to re-grip firmly | 4.05-5.35s: HEAVY 1.2s sustained pull-back (asymmetric L higher, R lower!)
          // 5.35-5.85s: Distinct 0.45s exhaustion/breath release | 5.85-6.35s: Left hand starts climbing toward upper temple
          const uA = clamp01((t - 3.35) / 3.00);
          wrapBase = clamp01(0.212 + 0.148 * smootherstep01(uA));
          bodyMorphVal = smootherstep01(uA) * 0.18;

          const regripHunch = pullHoldPulse(t, 3.35, 3.60, 3.85, 4.10);
          const heavyPull = pullHoldPulse(t, 4.05, 4.35, 5.20, 5.55);
          const heavyTwist = Math.sin(clamp01((t - 4.05) / 1.50) * Math.PI * 1.5) * heavyPull;
          const climbPrepL = smootherstep01((t - 5.70) / 0.65);

          // Asymmetric hand heights: Left climbs up onto cheek/temple while Right anchors lower jaw/cheek!
          climbL = clamp01(0.24 + 0.14 * heavyPull + 0.24 * climbPrepL);
          climbR = clamp01(0.14 + 0.08 * heavyPull);
          tugL = clamp01(0.12 + 0.86 * heavyPull + 0.10 * heavyTwist);
          tugR = clamp01(0.12 + 0.78 * heavyPull - 0.10 * heavyTwist);
          pryL = 0.52 * heavyPull + 0.25 * climbPrepL;
          pryR = 0.34 * heavyPull;

          // Rich full-body kinetic motion: hunch to grab -> lean back & twist hard -> brief breath sag
          const lrPull = 0.85 * heavyTwist + 0.35 * climbPrepL;
          headYawDeg = 15.5 * lrPull;
          headRollDeg = 11.2 * lrPull;
          headPitchDeg = 5.5 * regripHunch - 13.5 * heavyPull + 1.5;
          spinePitchDeg = 7.5 * regripHunch - 5.5 * heavyPull + 1.0;
          spineArch = 0.22 * heavyPull;
          spineYawDeg = -12.5 * lrPull;
          spineRollDeg = 8.5 * lrPull;
          hipYawDeg = 5.2 * lrPull;
          hipRollDeg = -4.0 * lrPull;
          hipPitchDeg = -2.5 * regripHunch + 4.8 * heavyPull;
        } else if (t < 10.35) {
          // BEAT 3 (6.35 - 10.35s) — STAGGERED ASYMMETRIC HAND-OVER-HAND CLIMBING:
          // 6.35-7.65s: Left pries HIGH on forehead/temple while Right pulls LOW on cheek/jaw (heavy torso twist!)
          // 7.65-8.10s: Brief breath & grounded weight-shift pause
          // 8.10-9.90s: SWAP! Right climbs HIGH onto forehead/temple while Left pulls LOW on cheek/jaw (heavy opposite pull!)
          const uB = clamp01((t - 6.35) / 4.00);
          wrapBase = clamp01(0.36 + 0.36 * smootherstep01(uB));
          bodyMorphVal = 0.18 + smootherstep01(uB) * 0.40;

          const leftHighPull = pullHoldPulse(t, 6.38, 6.72, 7.28, 7.65);
          const rightHighPull = pullHoldPulse(t, 8.10, 8.48, 9.35, 9.88);
          const swapPhase = smootherstep01((t - 7.55) / 0.70);

          // Clear non-robotic vertical stagger (~0.30 separation between upper prying hand & lower pulling hand!)
          const baseHigh = 0.56 + 0.20 * smootherstep01(uB);
          const baseLow = 0.24 + 0.28 * smootherstep01(uB);
          climbL = clamp01(THREE.MathUtils.lerp(baseHigh, baseLow + 0.14 * smootherstep01((t - 9.45) / 0.90), swapPhase));
          climbR = clamp01(THREE.MathUtils.lerp(baseLow, baseHigh, swapPhase));

          tugL = clamp01(0.14 + 0.84 * leftHighPull + 0.56 * rightHighPull);
          tugR = clamp01(0.14 + 0.52 * leftHighPull + 0.88 * rightHighPull);
          pryL = 0.78 * leftHighPull + 0.25 * rightHighPull;
          pryR = 0.28 * leftHighPull + 0.82 * rightHighPull;

          const lrPull = 0.95 * leftHighPull - 1.00 * rightHighPull;
          const effort = Math.max(leftHighPull * 0.88, rightHighPull);

          // Full-body counter-twist: spine twists opposite to active hand pull, hips shift weight onto planted foot!
          headPitchDeg = -6.0 - 6.5 * smoothstep01(uB) - 6.0 * effort;
          headYawDeg = 16.0 * lrPull;
          headRollDeg = 12.0 * lrPull;
          spineArch = 0.14 + 0.26 * smoothstep01(uB) + 0.14 * effort;
          spinePitchDeg = 4.5 * (1.0 - effort) - 5.2 * effort;
          spineYawDeg = -14.0 * lrPull;
          spineRollDeg = 9.2 * lrPull;
          hipYawDeg = 5.8 * lrPull;
          hipRollDeg = -4.4 * lrPull;
          hipPitchDeg = 4.2 * effort;

          if (t >= 6.75 && tx.beatStep < 2) {
            tx.beatStep = 2;
            callbacks.onSpeech?.('', beats.woodGrowWilling || 'อ๊ะ... เนื้อไม้กำลังเลื้อยข้ามหน้าผากกับขมับไปแล้ว แงะไม่ออกเลยค่ะ!', 'normal');
            callbacks.onSfx?.('กร๊อบแกร๊บ~ ลามหน้าผาก! 🌿', 'sfx-mask');
          }
        } else {
          // BEAT 4a (10.35 - 13.05s) — FINAL DESPERATE TWO-HANDED STRUGGLE BEHIND EARS & TEMPLES:
          // Deep chest arch + powerful torso twist heave (10.50-12.75s) with brief dip (11.55-11.85s) as body expands!
          const uC = clamp01((t - 10.35) / 2.70);
          wrapBase = clamp01(0.72 + 0.28 * smootherstep01(uC));
          bodyMorphVal = 0.58 + smootherstep01(uC) * 0.27;

          const heave1 = pullHoldPulse(t, 10.45, 10.80, 11.30, 11.62);
          const heave2 = pullHoldPulse(t, 11.82, 12.18, 12.78, 13.05);
          const strain = Math.max(heave1 * 0.88, heave2);
          const slowTwist = Math.sin(uC * Math.PI * 1.65) * (0.45 + 0.55 * strain);

          climbL = clamp01(0.76 + 0.20 * smoothstep01(uC) + 0.04 * heave2);
          climbR = clamp01(0.74 + 0.22 * smoothstep01(uC) + 0.04 * heave1);
          tugL = clamp01(0.24 + 0.74 * strain + 0.12 * slowTwist);
          tugR = clamp01(0.24 + 0.74 * strain - 0.12 * slowTwist);
          pryL = 0.55 * strain;
          pryR = 0.55 * strain;

          headPitchDeg = -11.5 - 4.0 * smoothstep01(uC) - 3.0 * heave2;
          headYawDeg = 10.5 * slowTwist;
          headRollDeg = 7.5 * slowTwist;
          spineArch = 0.38 + 0.28 * smoothstep01(uC);
          spinePitchDeg = -4.2 * strain;
          spineYawDeg = -9.5 * slowTwist;
          spineRollDeg = 6.2 * slowTwist;
          hipYawDeg = 3.8 * slowTwist;
          hipRollDeg = -2.8 * slowTwist;
          hipPitchDeg = 2.6 * strain;

          if (t >= 10.65 && tx.beatStep < 3) {
            tx.beatStep = 3;
            callbacks.onSpeech?.('', 'ไม่ไหวแล้ว... มันโอบหลังหัวจนปิดสนิท ร่างกายเกดกำลังร้อนวูบขยายขึ้นหมดเลยค่ะ!', 'normal');
            callbacks.onSfx?.('กึกกัก!! ปิดท้ายทอย~ 🪵💚', 'sfx-mask');
          }
        }

        tx.wrapProgress = wrapBase;
        // Smooth ponytail fade strictly across second half of wood wrap (uWrapProgress = 0.55 -> 0.95)
        tx.ponytailFade = 1.0 - smootherstep01((tx.wrapProgress - 0.55) / 0.40);
        tx.maskMode = propOverlapAlpha > 0.01 ? 'suction' : 'hidden';
        tx.maskAlpha = propOverlapAlpha;
        tx.maskScaleZ = THREE.MathUtils.lerp(1.0, 0.08, flattenT);
        tx.eyeGlow = 0;
        tx.glassesAlpha = 0;
        tx.woodToRubber = 0;
        tx.eyeRedMix = 0;
        tx.eyelashAlpha = 1.0;
        tx.vortexIntensity = smoothstep01((tx.wrapProgress - 0.72) / 0.28) * 0.38;
        tx.tornadoStrength = 0;
        tx.lightningStrength = 0;

        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 1.0;
        overlay.leftArmLift = 1.0;
        overlay.armBringClose = 1.0;
        overlay.armReachHigh = smootherstep01((tx.wrapProgress - 0.25) / 0.70);
        overlay.armReachBack = smootherstep01((tx.wrapProgress - 0.65) / 0.35) * 0.85;
        overlay.rightArmPull = 0;
        overlay.leftArmPull = 0;
        overlay.armSpread = 0;
        overlay.spinYawRad = 0;
        overlay.hipDropY = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.bodyMorph = bodyMorphVal;
        overlay.struggleTugL = tugL;
        overlay.struggleTugR = tugR;

        overlay.armIK = {
          mode: 'creep',
          weightL: 1.0,
          weightR: 1.0,
          wrapProgress: tx.wrapProgress,
          climbL,
          climbR,
          tugL,
          tugR,
          pryL,
          pryR,
          showPropOverlap: propOverlapAlpha > 0.01,
          sinkT: flattenT
        };

        overlay.headPitchRad = THREE.MathUtils.degToRad(headPitchDeg);
        overlay.headYawRad = THREE.MathUtils.degToRad(headYawDeg);
        overlay.headRollRad = THREE.MathUtils.degToRad(headRollDeg);
        overlay.spineArch = spineArch;
        overlay.spinePitchRad = THREE.MathUtils.degToRad(spinePitchDeg);
        overlay.spineRollRad = THREE.MathUtils.degToRad(spineRollDeg);
        overlay.spineYawRad = THREE.MathUtils.degToRad(spineYawDeg);
        overlay.hipRollRad = THREE.MathUtils.degToRad(hipRollDeg);
        overlay.hipPitchRad = THREE.MathUtils.degToRad(hipPitchDeg);
        overlay.hipYawRad = THREE.MathUtils.degToRad(hipYawDeg);

        // Zero-Float Grounded 4-Step Backward Stagger + Square Settle (0.00 -> -0.60m, planted foot flat on y = 0 ALWAYS!):
        //   Step 1 (3.70 - 4.95s): L planted @ 0.00,  R steps 0.00 -> -0.16 (hips 0.00 -> -0.08)
        //   Step 2 (5.20 - 6.30s): R planted @ -0.16, L steps 0.00 -> -0.32 (hips -0.08 -> -0.24)
        //   Step 3 (6.80 - 8.10s): L planted @ -0.32, R steps -0.16 -> -0.46 (hips -0.24 -> -0.39)
        //   Step 4 (8.50 - 9.80s): R planted @ -0.46, L steps -0.32 -> -0.60 (hips -0.39 -> -0.53)
        //   Settle (10.10 - 11.00s): L planted @ -0.60, R closes -0.46 -> -0.60 (hips -0.53 -> -0.60)
        //   Hold   (11.00 - 13.05s): Both feet planted firmly at -0.60m while struggling with nape seal!
        let zL = 0.0;
        let zR = 0.0;
        let hipZ = 0.0;
        let liftYL = 0.0;
        let liftYR = 0.0;

        if (t < 3.70) {
          zL = 0.0; zR = 0.0; hipZ = 0.0;
        } else if (t < 4.95) {
          const u = clamp01((t - 3.70) / 1.25);
          const su = smootherstep01(u);
          zL = 0.0; zR = -0.16 * su; hipZ = -0.08 * su;
          liftYR = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 5.20) {
          zL = 0.0; zR = -0.16; hipZ = -0.08;
        } else if (t < 6.30) {
          const u = clamp01((t - 5.20) / 1.10);
          const su = smootherstep01(u);
          zL = -0.32 * su; zR = -0.16; hipZ = -0.08 - 0.16 * su;
          liftYL = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 6.80) {
          zL = -0.32; zR = -0.16; hipZ = -0.24;
        } else if (t < 8.10) {
          const u = clamp01((t - 6.80) / 1.30);
          const su = smootherstep01(u);
          zL = -0.32; zR = -0.16 - 0.30 * su; hipZ = -0.24 - 0.15 * su;
          liftYR = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 8.50) {
          zL = -0.32; zR = -0.46; hipZ = -0.39;
        } else if (t < 9.80) {
          const u = clamp01((t - 8.50) / 1.30);
          const su = smootherstep01(u);
          zL = -0.32 - 0.28 * su; zR = -0.46; hipZ = -0.39 - 0.14 * su;
          liftYL = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 10.10) {
          zL = -0.60; zR = -0.46; hipZ = -0.53;
        } else if (t < 11.00) {
          const u = clamp01((t - 10.10) / 0.90);
          const su = smootherstep01(u);
          zL = -0.60; zR = -0.46 - 0.14 * su; hipZ = -0.53 - 0.07 * su;
          liftYR = 0.022 * Math.sin(u * Math.PI);
        } else {
          zL = -0.60; zR = -0.60; hipZ = -0.60;
        }

        const stepActiveEnv = smoothstep01((t - 3.40) / 0.25) * (1.0 - smoothstep01((t - 11.00) / 0.45));
        overlay.rootOffsetZ = hipZ;
        overlay.rootOffsetX = -0.022 * Math.sin(t * 2.1) * stepActiveEnv;
        overlay.groundedSteps = stepActiveEnv > 0.005
          ? {
              relZL: zL - hipZ,
              relZR: zR - hipZ,
              liftYL,
              liftYR,
              stanceRollDeg: 2.2,
              activeEnv: stepActiveEnv
            }
          : null;

        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 1.0;
      } else if (t < 14.65) {
        // BEAT 4b — Phase D (13.05 - 14.65s, 1.60s):
        // Organic 3D fBm + Outward Wave Morph (Wood -> Matte Lime-Green Rubber) + Red Eyes + Final Growth (85% -> 100%)
        // Expressive final heave & chest arch while palms grip mask sides for FIRST 50% (13.05-13.85s), then fling open!
        const uDLin = clamp01((t - 13.05) / 1.60);
        const uD = smootherstep01(uDLin);
        const ikHold = 1.0 - smootherstep01((t - 13.85) / 0.45);
        const flingU = smootherstep01((t - 13.85) / 0.80);
        const finalSway = Math.sin(uDLin * Math.PI) * ikHold;

        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = ikHold;
        overlay.leftArmLift = ikHold;
        overlay.armBringClose = ikHold * 0.65;
        overlay.armReachHigh = ikHold;
        overlay.armReachBack = ikHold * 0.72;
        overlay.struggleTugL = 0.34 * ikHold;
        overlay.struggleTugR = 0.34 * ikHold;
        overlay.armIK = ikHold > 0.01
          ? {
              mode: 'creep',
              weightL: ikHold,
              weightR: ikHold,
              wrapProgress: 1.0,
              climbL: 0.90,
              climbR: 0.90,
              tugL: 0.34 * ikHold,
              tugR: 0.34 * ikHold,
              pryL: 0.25 * ikHold,
              pryR: 0.25 * ikHold
            }
          : null;
        overlay.groundedSteps = null;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;
        overlay.spinePitchRad = THREE.MathUtils.degToRad(-2.5 * finalSway);
        overlay.spineRollRad = THREE.MathUtils.degToRad(4.0 * finalSway);
        overlay.spineYawRad = THREE.MathUtils.degToRad(-6.0 * finalSway);
        overlay.hipRollRad = THREE.MathUtils.degToRad(-2.0 * finalSway);
        overlay.hipPitchRad = 0;
        overlay.hipYawRad = THREE.MathUtils.degToRad(2.5 * finalSway);
        overlay.hipDropY = 0;
        overlay.headRollRad = THREE.MathUtils.degToRad(4.5 * finalSway);
        overlay.headYawRad = THREE.MathUtils.degToRad(6.0 * finalSway);
        overlay.spinYawRad = 0;

        overlay.rootOffsetX = 0;
        overlay.rootOffsetZ = -0.60;
        overlay.armSpread = flingU * 0.90;
        overlay.spineArch = 0.66 + 0.22 * uD;
        overlay.headPitchRad = THREE.MathUtils.degToRad(-15.0 + 3.0 * flingU);
        overlay.bodyMorph = 0.85 + 0.15 * uD;

        tx.maskMode = 'hidden';
        tx.maskAlpha = 0;
        tx.maskScaleZ = 1.0;
        tx.glassesAlpha = 0;
        tx.ponytailFade = 0;
        tx.wrapProgress = 1.0;
        tx.woodToRubber = uDLin;
        tx.eyeRedMix = uD;
        tx.eyelashAlpha = 1.0 - smoothstep01((t - 13.15) / 0.70);
        tx.vortexIntensity = 0.38 + 0.52 * uD;
        tx.tornadoStrength = smoothstep01((t - 14.15) / 0.50) * 0.42;
        tx.lightningStrength = smoothstep01((t - 14.20) / 0.45) * 0.48;
        overlay.expressionPreset = midPreset;
        overlay.expressionWeight = 1.0;

        if (t >= 13.10 && tx.beatStep < 4) {
          tx.beatStep = 4;
          callbacks.onSpeech?.('', beats.pain || 'อุณหภูมิร่างกายพุ่งสูงขึ้น... หน้ากากกำลังเปลี่ยนเป็นสีเขียวแล้ว!', 'mask');
          callbacks.onSfx?.(sfx.pain || 'ซู่ห์ห์~ ขยายร่าง 💚', 'sfx-mask');
        }
      } else {
        // Phase E (14.65 - 17.75s): ROAMING LIGHTNING TORNADO starting directly from (0, -0.60) -> figure-8 -> (0, 0)
        // Phase F (17.75 - 18.65s): Balanced Grounded Finishing Pose (y = 0) -> Mask Idle
        const settleOut = 1.0 - smootherstep01((t - 17.85) / 0.80);
        overlay.weight = settleOut;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 0;
        overlay.leftArmLift = 0;
        overlay.armBringClose = 0;
        overlay.armReachHigh = 0;
        overlay.armReachBack = 0;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.armIK = null;
        overlay.groundedSteps = null;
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

        // Roaming figure-8 curve over 14.65s..17.75s (3.10s): starts right at (0, -0.60), loops wide across stage, ends at (0, 0)
        const roamU = smootherstep01((t - 14.65) / 3.10);
        const roamEnv = Math.sin(roamU * Math.PI);
        overlay.rootOffsetX = 0.64 * Math.sin(roamU * Math.PI * 2.0) * roamEnv;
        overlay.rootOffsetZ = -0.60 * (1.0 - roamU) + 0.42 * Math.sin(roamU * Math.PI * 3.0) * roamEnv;

        // 6 full high-speed revolutions (12*PI) -> lands facing straight forward (0 rad)!
        overlay.spinYawRad = roamU * Math.PI * 12.0;

        const tornadoBell = Math.sin(roamU * Math.PI);
        tx.tornadoStrength = t < 17.75 ? Math.max(0.42 * (1.0 - roamU), Math.pow(tornadoBell, 0.56)) : 0;
        tx.lightningStrength = t < 17.65 ? Math.pow(tornadoBell, 0.64) : 0;
        tx.vortexIntensity = Math.max(tx.tornadoStrength, 0.25 * (1.0 - smoothstep01((t - 17.50) / 0.55)));

        if (t >= 14.70 && tx.beatStep < 5) {
          tx.beatStep = 5;
          callbacks.onSpeech?.('', beats.storm || 'ว้ายยย!! พายุหมุนฟ้าแลบสีเขียวมาแล้ว!!', 'mask');
          callbacks.onSfx?.('เปรี้ยง!! ฟิ้วววว~ ⚡🌪️💚', 'sfx-mask');
        }

        // Instant seamless swap at peak spin velocity + peak lightning flash (t = 16.20s)
        if (t >= 16.20 && !tx.swapped) {
          tx.swapped = true;
          callbacks.onSwapForm?.('mask');
          callbacks.onSpeech?.('', beats.moan || 'อืมม~ สดชื่นสุด ๆ ไปเลยนะเอก~', 'mask');
          callbacks.onSfx?.(sfx.moan || 'วิ้งงง~ 💋', 'sfx-mask');
        }

        overlay.bodyMorph = tx.swapped ? 0 : 1.0;

        if (t < 16.25) {
          overlay.armSpread = 0.88 + 0.12 * tornadoBell;
          overlay.spineArch = 0.84;
          overlay.hipRollRad = 0;
          overlay.headPitchRad = THREE.MathUtils.degToRad(-12.0);
          overlay.headYawRad = 0;
          overlay.headRollRad = 0;
          overlay.expressionPreset = midPreset;
          overlay.expressionWeight = 1.0;
        } else {
          // Balanced grounded finishing pose: BOTH heels flat on y = 0 (zero hipRoll so heels NEVER lift!)
          const poseLand = smootherstep01((t - 16.55) / 1.05);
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
      // === TAKE OFF (~4.6s, Right-Hand 2-Bone Arm IK Grab & Peel) ===
      const reachIn = smootherstep01(p / 0.26);
      const reachOut = 1.0 - smootherstep01((p - 0.72) / 0.24);
      const peelT = smootherstep01((p - 0.28) / 0.36);
      const settleOut = 1.0 - smoothstep01((p - 0.78) / 0.22);

      overlay.weight = settleOut;
      overlay.armMode = 'mask';
      overlay.rightArmLift = reachIn * (1.0 - smoothstep01((p - 0.30) / 0.22));
      overlay.leftArmLift = 0;
      overlay.rightArmPull = peelT;
      overlay.leftArmPull = 0;
      overlay.armBringClose = reachIn * 0.6;
      overlay.armReachHigh = 0;
      overlay.armReachBack = 0;
      overlay.struggleTugL = 0;
      overlay.struggleTugR = 0;
      overlay.armSpread = 0;
      overlay.armIK = (reachIn * reachOut) > 0.01
        ? {
            mode: 'peel',
            weightL: 0,
            weightR: reachIn * reachOut,
            peelT
          }
        : null;
      overlay.groundedSteps = null;
      overlay.spineArch = peelT * 0.38 * (1.0 - smoothstep01((p - 0.64) / 0.20));
      overlay.headPitchRad = THREE.MathUtils.degToRad(4.5 * reachIn * (1.0 - peelT) - 7.0 * peelT * (1.0 - smoothstep01((p - 0.66) / 0.20)));
      overlay.headYawRad = THREE.MathUtils.degToRad(-6.0 * peelT * (1.0 - smoothstep01((p - 0.66) / 0.20)));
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
        tx.maskScale = 0.78 + 0.22 * fadeOut;
        tx.maskScaleZ = 1.0;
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
      tx.startTimestamp = 0;
      clearTxState();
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

    const solvedMaskPose = activeFormObj?.rig?.getSolvedMaskPose?.() || null;

    if ((tx.maskMode === 'hand' || tx.maskMode === 'suction') && tx.maskAlpha > 0.01) {
      woodenMask.group.visible = true;
      if (solvedMaskPose) {
        // Exact same world pose solved simultaneously with 2-Bone Arm IK (0.000mm palm-to-mask lag!)
        woodenMask.group.position.copy(solvedMaskPose.position);
        woodenMask.group.quaternion.copy(solvedMaskPose.quaternion);
      } else {
        // Fallback only for static unskinned GLBs without a rig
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

        if (tx.maskMode === 'suction') {
          const nearFaceStart = _faceFrontPos.clone().addScaledVector(_headForward, 0.036);
          woodenMask.group.position.lerpVectors(nearFaceStart, _faceFrontPos, tx.suctionT);
          woodenMask.group.quaternion.copy(_headQuat);
        } else {
          if (activeFormObj?.rig?.getRightHandWorldPosition) {
            activeFormObj.rig.getRightHandWorldPosition(_handRWorld, overlay);
          } else {
            _handRWorld.set(_headWorld.x - 0.14, _headWorld.y - 0.12, _headWorld.z + 0.16);
          }
          if (tx.dir === 1 && activeFormObj?.rig?.getLeftHandWorldPosition) {
            activeFormObj.rig.getLeftHandWorldPosition(_handLWorld);
            _handsMidWorld.copy(_handRWorld).lerp(_handLWorld, 0.5);
            woodenMask.group.position.copy(_handsMidWorld);
          } else {
            woodenMask.group.position.copy(_handRWorld);
          }
          const tiltScale = 1.0 - smoothstep01(Math.max(overlay.rightArmLift, overlay.armBringClose));
          _handMaskTiltEuler.set(THREE.MathUtils.degToRad(-18 * tiltScale), 0, 0);
          _handMaskTiltQuat.setFromEuler(_handMaskTiltEuler);
          _maskTargetQuat.copy(_headQuat).multiply(_handMaskTiltQuat);
          woodenMask.group.quaternion.copy(_maskTargetQuat);
        }
      }
      woodenMask.group.scale.set(tx.maskScale, tx.maskScale, tx.maskScale * (tx.maskScaleZ ?? 1));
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

  function syncFromWallClock(charConfig) {
    if (!tx.active) return false;
    stepPose(0, charConfig);
    return true;
  }

  function restorePersistedTransform(charId, charConfig) {
    const saved = loadTxState();
    if (!saved || !saved.active) return false;
    if (saved.characterId && charId && saved.characterId !== charId) return false;

    const startTs = Number(saved.startTimestamp) || 0;
    const durationMs = Math.max(1000, Number(saved.durationMs) || 4600);
    if (startTs <= 0) {
      clearTxState();
      return false;
    }

    const elapsedMs = Math.max(0, Date.now() - startTs);
    const progress = clamp01(elapsedMs / durationMs);
    const dir = saved.direction >= 0 ? 1 : -1;

    if (progress >= 1.0) {
      clearTxState();
      const finalForm = dir === 1 ? 'mask' : 'normal';
      tx.active = false;
      tx.startTimestamp = 0;
      resetOverlay();
      callbacks.onComplete?.(finalForm);
      return true;
    }

    tx.active = true;
    tx.dir = dir;
    tx.mood = Number.isFinite(saved.mood) ? saved.mood : 50;
    tx.moodTier = tx.mood <= 30 ? 'low' : (tx.mood >= 80 ? 'high' : 'mid');
    tx.duration = durationMs / 1000;
    tx.durationMs = durationMs;
    tx.startTimestamp = startTs;
    tx.elapsed = elapsedMs / 1000;
    tx.characterId = saved.characterId || charId || '';
    tx.swapped = false;
    tx.beatStep = 0;
    resetOverlay();

    // Ensure starting form matches current pre-swap phase when resuming mid-transform
    if (tx.dir === -1 && progress < 0.62) {
      callbacks.onSwapForm?.('mask');
    } else if (tx.dir === 1 && tx.elapsed < 16.20) {
      callbacks.onSwapForm?.('normal');
    }
    stepPose(0, charConfig);
    callbacks.onStateChange?.();
    return true;
  }

  function cancel({ clearStorage = true } = {}) {
    tx.active = false;
    tx.startTimestamp = 0;
    if (clearStorage) clearTxState();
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
    syncFromWallClock,
    restorePersistedTransform,
    cancel
  };
}
