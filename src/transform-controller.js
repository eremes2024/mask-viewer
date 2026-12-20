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
  const halfW = 0.074;
  const halfH = 0.098;
  const thickness = 0.010;

  // Test if normalized (u, v) in [-1, 1] x [-1, 1] is inside the solid carved mask body (excluding pierced eyes & mouth)
  function isMaskSolid(u, v) {
    // Top brow line: slightly flared at outer temples with subtle chipped carved edge
    const topEdge = 0.90 + 0.068 * u * u + 0.015 * Math.sin(u * 21.0) + 0.008 * Math.cos(u * 39.0);
    if (v > topEdge || v < -0.98) return false;

    // Outer cheek/jaw silhouette tapering smoothly to a rounded chin
    let maxU;
    if (v >= 0.05) {
      // Broad brow/temple sides with slight organic taper
      const tTop = (v - 0.05) / 0.95;
      maxU = 0.95 + 0.04 * tTop + 0.014 * Math.sin(v * 25.0);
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

    // Ellipsoidal facial wrap curving back around cheeks & forehead
    const wrapX = Math.cos(u * 0.94);
    const wrapY = Math.cos(v * 0.42);
    let z = 0.044 * wrapX * wrapY - 0.019;

    // Sculpted protruding vertical nose ridge (integrated organically into carved wood!)
    const noseV = clamp01(1.0 - Math.abs(v - 0.02) / 0.29);
    const noseBridge = Math.exp(-Math.pow(u / 0.115, 2.0)) * smoothstep01(noseV);
    const noseTip = Math.exp(-Math.pow(u / 0.135, 2.0)) * Math.exp(-Math.pow((v + 0.17) / 0.095, 2.0));
    z += noseBridge * 0.0135 + noseTip * 0.0055;

    // Subtle sculpted brow ridge & recessed eye socket bowls
    const brow = Math.exp(-Math.pow((v - 0.35) / 0.12, 2.0)) * Math.exp(-Math.pow((Math.abs(u) - 0.36) / 0.30, 2.0));
    const eyeBowl = Math.exp(-Math.pow((Math.abs(u) - 0.39) / 0.25, 2.0)) * Math.exp(-Math.pow((v - 0.16) / 0.16, 2.0));
    const cheekSwell = Math.exp(-Math.pow((Math.abs(u) - 0.56) / 0.26, 2.0)) * Math.exp(-Math.pow((v + 0.06) / 0.24, 2.0));
    z += brow * 0.0042 - eyeBowl * 0.0038 + cheekSwell * 0.0035;

    // Carved vertical wood grain surface displacement matching shared wood texture
    const warp = Math.sin(v * 6.2 + Math.cos(u * 3.1) * 0.8) * 0.22;
    const groove = Math.sin((u * 0.5 + 0.5) * Math.PI * 2 * 16.0 + warp * 6.0);
    z += groove * 0.0014;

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
    normalScale: new THREE.Vector2(1.45, 1.45),
    bumpMap: sharedWood.bumpMap,
    bumpScale: 0.0035,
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
      //   0.00 - 1.35s: 2-Bone Arm IK lifts sculpted wooden mask from chest to face (palms glued to rims)
      //   1.35 - 1.68s: Suction snap + hide glasses + zero-pop single-piece handoff (shared wood Diffuse+Bump)
      //   1.68 - 6.65s: Slow 5.0s Single-Piece Wood Creep (0.22 -> 1.00) + Full-Hair Engulfing +
      //                 Ponytail smooth fade (uWrapProgress 0.55 -> 0.95) +
      //                 Rim-Climbing 2-Bone Arm IK (head-local sockets) +
      //                 Zero-Float 3-Step Grounded Backward Stagger (0 -> -0.54m, stance foot pinned flat on y = 0) +
      //                 Progressive Body Growth (uWrapProgress 0.20 -> 1.00 reaches ~80%)
      //   6.65 - 7.55s: Wood -> Matte Lime-Green Rubber + Red Eyes + Final Body Expansion (80% -> 100%)
      //   7.55 - 10.65s: Roaming Lightning Tornado starting from (0, -0.54) looping figure-8 back to (0, 0)
      //   10.65 - 11.55s: Balanced Grounded Finishing Pose (y = 0) -> Mask Idle
      // ================================================================
      if (t < 1.68) {
        // Phase 1-2: Hold & Lift via 2-Bone Arm IK -> Suction Snap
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

        const shakeEnv = Math.sin(clamp01(t / 1.35) * Math.PI);
        overlay.headPitchRad = THREE.MathUtils.degToRad(5.0 * liftT);
        if (tx.moodTier === 'low') {
          overlay.headYawRad = THREE.MathUtils.degToRad(10.0) * shakeEnv * Math.sin(t * 11.0);
        } else if (tx.moodTier === 'mid') {
          overlay.headYawRad = THREE.MathUtils.degToRad(4.8) * shakeEnv * Math.sin(t * 8.5);
        } else {
          overlay.headYawRad = 0;
        }

        if (t < 1.35) {
          tx.maskMode = 'hand';
          tx.suctionT = 0;
          tx.maskAlpha = smoothstep01(t / 0.24);
          tx.maskScale = 1.0;
          tx.eyeGlow = smoothstep01((t - 0.85) / 0.50) * 0.50;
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
        } else {
          tx.maskMode = 'suction';
          tx.suctionT = smootherstep01((t - 1.35) / 0.16);
          const handoffT = smoothstep01((t - 1.48) / 0.20);
          tx.maskAlpha = 1.0 - handoffT;
          tx.maskScale = 1.0 + Math.sin(tx.suctionT * Math.PI) * 0.035;
          tx.eyeGlow = 0.50 + 0.42 * tx.suctionT;
          // Engage uWrapProgress smoothly up to 0.22 (exact footprint of handheld wooden mask) for zero-pop single-piece handoff!
          tx.wrapProgress = 0.22 * smoothstep01((t - 1.38) / 0.26);
          tx.glassesAlpha = 1.0 - smoothstep01((t - 1.36) / 0.18);
          tx.ponytailFade = 1.0;
          overlay.armIK = {
            mode: 'suction',
            weightL: 1.0,
            weightR: 1.0,
            liftT: 1.0,
            suctionT: tx.suctionT
          };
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
        // Phase 3 (1.68 - 6.65s):
        // Single-Piece Wood Creep (0.22 -> 1.00) + Full-Hair Engulfing + Ponytail Smooth Fade (0.55 -> 0.95)
        // + Rim-Climbing 2-Bone Arm IK (head-local sockets) + Zero-Float Grounded 3-Step Backward Stagger
        // + Progressive Body Growth (starts at uWrapProgress 0.20 -> reaches ~80% at 1.00)
        const sTime = t - 1.68;
        const woodU = clamp01(sTime / 4.97);
        const creepPulse = Math.sin(woodU * Math.PI * 5.0) * 0.010 * (1.0 - woodU);
        tx.wrapProgress = clamp01(0.22 + 0.78 * smoothstep01(woodU) + creepPulse);

        // Smooth ponytail fade strictly across uWrapProgress = 0.55 -> 0.95 (root already engulfed by lead margin!)
        tx.ponytailFade = 1.0 - smootherstep01((tx.wrapProgress - 0.55) / 0.40);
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

        // Progressive Body Growth: Smooth Ease-In-Out from uWrapProgress 0.20 -> reaches ~80% as wood closes nape!
        const growthWrapT = smootherstep01((tx.wrapProgress - 0.20) / 0.80);
        overlay.bodyMorph = growthWrapT * 0.80;

        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = 1.0;
        overlay.leftArmLift = 1.0;
        overlay.armBringClose = 1.0;
        overlay.armReachHigh = smootherstep01((woodU - 0.20) / 0.72);
        overlay.armReachBack = smootherstep01((woodU - 0.58) / 0.42) * 0.85;
        overlay.rightArmPull = 0;
        overlay.leftArmPull = 0;
        overlay.armSpread = 0;
        overlay.spinYawRad = 0;
        overlay.hipDropY = 0;
        overlay.staggerLegL = null;
        overlay.staggerLegR = null;

        // Continuous rhythmic pulling struggle synced with head rock
        const tugWave = Math.sin(sTime * Math.PI * 2.5);
        const tugDir = Math.sin(sTime * Math.PI * 1.25);
        const tugPeak = Math.max(0, tugWave);
        overlay.struggleTugR = clamp01(0.55 * tugPeak) + 0.36 * tugDir;
        overlay.struggleTugL = clamp01(0.55 * tugPeak) - 0.36 * tugDir;

        // 2-Bone Arm IK tracks exact head-local sockets climbing along uWrapProgress (0-0.35 cheeks -> 0.35-0.70 temples -> 0.70-1.00 ears/crown)
        overlay.armIK = {
          mode: 'creep',
          weightL: 1.0,
          weightR: 1.0,
          wrapProgress: tx.wrapProgress,
          tugL: overlay.struggleTugL,
          tugR: overlay.struggleTugR
        };

        // Head & neck jerk toward the pulling hands, tilting up slightly as wood climbs over forehead/crown
        const climbHeadTilt = -5.5 * smoothstep01((woodU - 0.45) / 0.55);
        overlay.headPitchRad = THREE.MathUtils.degToRad(climbHeadTilt - 7.5 * tugPeak + 4.2 * Math.min(0, tugWave));
        overlay.headYawRad = THREE.MathUtils.degToRad(13.0 * tugDir);
        overlay.headRollRad = THREE.MathUtils.degToRad(9.0 * tugDir);

        // Torso & hips rock organically with pulling effort
        overlay.spineArch = 0.26 * smoothstep01((woodU - 0.50) / 0.50);
        overlay.spinePitchRad = THREE.MathUtils.degToRad(5.8 * tugPeak - 2.0);
        overlay.spineRollRad = THREE.MathUtils.degToRad(6.0 * tugDir);
        overlay.spineYawRad = THREE.MathUtils.degToRad(7.5 * tugDir);
        overlay.hipRollRad = THREE.MathUtils.degToRad(-2.6 * tugDir);
        overlay.hipPitchRad = THREE.MathUtils.degToRad(3.2 * tugPeak);
        overlay.hipYawRad = THREE.MathUtils.degToRad(-3.8 * tugDir);

        // Zero-Float Grounded 3-Step Backward Stagger (strictly alternating Planted Foot vs low-skimming Swing Foot <= 0.028m):
        //   Step 1 (1.85 - 3.05s): L planted at 0.00m,    R steps 0.00 -> -0.18m (hips 0.00 -> -0.09m)
        //   Step 2 (3.20 - 4.45s): R planted at -0.18m,   L steps 0.00 -> -0.36m (hips -0.09 -> -0.27m)
        //   Step 3 (4.65 - 5.90s): L planted at -0.36m,   R steps -0.18 -> -0.54m (hips -0.27 -> -0.45m)
        //   Settle (6.00 - 6.55s): R planted at -0.54m,   L closes -0.36 -> -0.54m (hips -0.45 -> -0.54m)
        let zL = 0.0;
        let zR = 0.0;
        let hipZ = 0.0;
        let liftYL = 0.0;
        let liftYR = 0.0;

        if (t < 1.85) {
          zL = 0.0; zR = 0.0; hipZ = 0.0;
        } else if (t < 3.05) {
          const u = clamp01((t - 1.85) / 1.20);
          const su = smootherstep01(u);
          zL = 0.0;
          zR = -0.18 * su;
          hipZ = -0.09 * su;
          liftYR = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 3.20) {
          zL = 0.0; zR = -0.18; hipZ = -0.09;
        } else if (t < 4.45) {
          const u = clamp01((t - 3.20) / 1.25);
          const su = smootherstep01(u);
          zL = -0.36 * su;
          zR = -0.18;
          hipZ = -0.09 - 0.18 * su;
          liftYL = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 4.65) {
          zL = -0.36; zR = -0.18; hipZ = -0.27;
        } else if (t < 5.90) {
          const u = clamp01((t - 4.65) / 1.25);
          const su = smootherstep01(u);
          zL = -0.36;
          zR = -0.18 - 0.36 * su;
          hipZ = -0.27 - 0.18 * su;
          liftYR = 0.028 * Math.sin(u * Math.PI);
        } else if (t < 6.00) {
          zL = -0.36; zR = -0.54; hipZ = -0.45;
        } else {
          const u = clamp01((t - 6.00) / 0.55);
          const su = smootherstep01(u);
          zL = -0.36 - 0.18 * su;
          zR = -0.54;
          hipZ = -0.45 - 0.09 * su;
          liftYL = 0.022 * Math.sin(u * Math.PI);
        }

        const stepActiveEnv = smoothstep01((t - 1.72) / 0.22) * (1.0 - smoothstep01((t - 6.42) / 0.22));
        overlay.rootOffsetZ = hipZ;
        overlay.rootOffsetX = -0.020 * tugDir * stepActiveEnv;
        overlay.groundedSteps = {
          relZL: zL - hipZ,
          relZR: zR - hipZ,
          liftYL,
          liftYR,
          stanceRollDeg: 2.0,
          activeEnv: stepActiveEnv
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
        // Wood sealed -> Hands release smoothly out of IK into dramatic spread, Wood -> Matte Lime-Green Rubber + Red Eyes
        // + Final Body Expansion smoothly finishes 80% -> 100% right at z = -0.54m (ZERO sliding before tornado!)
        const u4 = smootherstep01((t - 6.65) / 0.90);
        const ikRelease = 1.0 - smootherstep01((t - 6.65) / 0.42);
        overlay.weight = 1.0;
        overlay.armMode = 'mask';
        overlay.rightArmLift = ikRelease;
        overlay.leftArmLift = ikRelease;
        overlay.armBringClose = ikRelease * 0.4;
        overlay.armReachHigh = ikRelease;
        overlay.armReachBack = ikRelease * 0.7;
        overlay.struggleTugL = 0;
        overlay.struggleTugR = 0;
        overlay.armIK = ikRelease > 0.01
          ? { mode: 'creep', weightL: ikRelease, weightR: ikRelease, wrapProgress: 1.0, tugL: 0, tugR: 0 }
          : null;
        overlay.groundedSteps = null;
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
        overlay.rootOffsetZ = -0.54;
        overlay.armSpread = u4 * 0.88;
        overlay.spineArch = 0.26 + 0.58 * u4;
        overlay.headPitchRad = THREE.MathUtils.degToRad(-5.5 - 6.5 * u4);
        overlay.bodyMorph = 0.80 + 0.20 * u4;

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
        // Phase 5 (7.55 - 10.65s): ROAMING LIGHTNING TORNADO starting directly from (0, -0.54) -> figure-8 -> (0, 0)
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

        // Roaming figure-8 curve over 7.55s..10.65s (3.10s): starts right at (0, -0.54), loops wide across stage, ends at (0, 0)
        const roamU = smootherstep01((t - 7.55) / 3.10);
        const roamEnv = Math.sin(roamU * Math.PI);
        overlay.rootOffsetX = 0.64 * Math.sin(roamU * Math.PI * 2.0) * roamEnv;
        overlay.rootOffsetZ = -0.54 * (1.0 - roamU) + 0.42 * Math.sin(roamU * Math.PI * 3.0) * roamEnv;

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

        overlay.bodyMorph = tx.swapped ? 0 : 1.0;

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
          // Balanced grounded finishing pose: BOTH heels flat on y = 0 (zero hipRoll so heels NEVER lift!)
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
