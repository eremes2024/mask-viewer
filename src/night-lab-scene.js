import * as THREE from 'three';

// ======================================================
// Night Lab Scene Preset & 1-Shot Camera Flash Controller
// ======================================================
// Lightweight procedural Three.js scene (zero external asset downloads):
// - Faint-reflective rubber-tile floor flush at y = 0 (preserves exact foot grounding)
// - Warm-white overhead neon strip + cool dim ambient/rim lighting preserving PBR/SSS
// - Side/back stainless steel lab counter + tall polished mirror (auto-hidden in Inspect mode)
// - 1-shot Camera Flash (white screen overlay + brief front light burst with rapid exponential decay)

function createRubberTileTexture(renderer) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Deep slate rubber base
  ctx.fillStyle = '#1b222c';
  ctx.fillRect(0, 0, size, size);

  // Subtle tile checkerboard tonal variation (2x2 tiles per repeat)
  const half = size / 2;
  ctx.fillStyle = '#1f2733';
  ctx.fillRect(0, 0, half, half);
  ctx.fillRect(half, half, half, half);

  // Subtle speckle grain for rubber floor realism
  ctx.fillStyle = 'rgba(205, 224, 245, 0.032)';
  for (let i = 0; i < 420; i++) {
    const x = (i * 73) % size;
    const y = (i * 137) % size;
    ctx.fillRect(x, y, 2, 2);
  }

  // Fine tile seam lines
  ctx.strokeStyle = 'rgba(8, 12, 18, 0.72)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, half - 3, half - 3);
  ctx.strokeRect(half + 1.5, 1.5, half - 3, half - 3);
  ctx.strokeRect(1.5, half + 1.5, half - 3, half - 3);
  ctx.strokeRect(half + 1.5, half + 1.5, half - 3, half - 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  return tex;
}

export function createNightLabController({
  scene,
  renderer,
  studioFloor,
  studioLights,
  flashOverlayEl
}) {
  let activePreset = 'studio'; // 'studio' | 'night_lab'
  let inspectMode = false;
  let softDim = false;
  let flashEnergy = 0;

  // Snapshot original Studio lighting so switching back restores 100% faithfully
  const studioSnapshot = {
    envIntensity: scene.environmentIntensity,
    exposure: renderer.toneMappingExposure,
    ambientColor: studioLights.ambient.color.clone(),
    ambientIntensity: studioLights.ambient.intensity,
    keyColor: studioLights.key.color.clone(),
    keyIntensity: studioLights.key.intensity,
    fillColor: studioLights.fill.color.clone(),
    fillIntensity: studioLights.fill.intensity,
    rimColor: studioLights.rim.color.clone(),
    rimIntensity: studioLights.rim.intensity,
    kickerColor: studioLights.kicker.color.clone(),
    kickerIntensity: studioLights.kicker.intensity
  };

  // Root group for Night Lab geometry & lights
  const labGroup = new THREE.Group();
  labGroup.name = 'NightLabScene';
  labGroup.visible = false;
  scene.add(labGroup);

  // 1. Rubber-tile floor flush at y = 0.0 (top surface at y = 0 so character feet sit cleanly)
  const tileTex = createRubberTileTexture(renderer);
  const labFloorMat = new THREE.MeshStandardMaterial({
    map: tileTex,
    color: 0xdce6f2,
    roughness: 0.27,
    metalness: 0.14,
    envMapIntensity: 0.95
  });
  const labFloor = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 11.0), labFloorMat);
  labFloor.rotation.x = -Math.PI / 2;
  labFloor.position.y = 0.0;
  labFloor.receiveShadow = true;
  labGroup.add(labFloor);

  // 2. Overhead warm-white neon strip lights + cool night-lab fill
  const neonLight = new THREE.PointLight(0xfff3df, 2.35, 9.5, 1.55);
  neonLight.position.set(0, 2.85, 0.35);
  labGroup.add(neonLight);

  const coolSideLight = new THREE.PointLight(0x6fa8dc, 0.72, 8.5, 1.6);
  coolSideLight.position.set(-2.2, 1.75, -1.2);
  labGroup.add(coolSideLight);

  // 1-shot Camera Flash light (always in scene so flash works in both Studio & Night Lab)
  const flashLight = new THREE.PointLight(0xffffff, 0, 12.0, 1.2);
  flashLight.position.set(0.15, 1.45, 2.6);
  scene.add(flashLight);

  // 3. Props group (side/back only, out of front camera line, auto-hidden in Inspect mode)
  const propsGroup = new THREE.Group();
  propsGroup.name = 'NightLabProps';
  labGroup.add(propsGroup);

  // Subtle dark matte lab back wall + baseboard far behind the character
  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x121923,
    roughness: 0.86,
    metalness: 0.06
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 4.2), wallMat);
  backWall.position.set(0, 2.1, -2.55);
  backWall.receiveShadow = true;
  propsGroup.add(backWall);

  const baseboardMat = new THREE.MeshStandardMaterial({
    color: 0x0b1017,
    roughness: 0.55,
    metalness: 0.2
  });
  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 0.04), baseboardMat);
  baseboard.position.set(0, 0.07, -2.53);
  propsGroup.add(baseboard);

  // Overhead ceiling neon tube fixture (warm-white emissive strip)
  const fixtureHousingMat = new THREE.MeshStandardMaterial({
    color: 0x26303d,
    roughness: 0.45,
    metalness: 0.6
  });
  const neonTubeMat = new THREE.MeshBasicMaterial({ color: 0xfff6e8 });
  const neonFixture = new THREE.Group();
  neonFixture.position.set(0, 3.05, -0.35);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.18), fixtureHousingMat);
  const tube = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.032, 0.09), neonTubeMat);
  tube.position.y = -0.035;
  neonFixture.add(housing, tube);
  propsGroup.add(neonFixture);

  // Stainless steel lab counter (left-back, well outside front camera line)
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.24,
    metalness: 0.86,
    envMapIntensity: 1.15
  });
  const cabinetMat = new THREE.MeshStandardMaterial({
    color: 0x1e2936,
    roughness: 0.52,
    metalness: 0.35
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa5f3fc,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42
  });

  const counterGroup = new THREE.Group();
  counterGroup.position.set(-1.72, 0, -1.62);
  counterGroup.rotation.y = 0.28;

  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.86, 0.62), cabinetMat);
  counterBase.position.y = 0.43;
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.05, 0.68), steelMat);
  counterTop.position.y = 0.885;
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;

  const backsplash = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.16, 0.035), steelMat);
  backsplash.position.set(0, 0.99, -0.32);

  // Minimalist lab glassware silhouettes on the counter
  const beaker1 = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.046, 0.13, 16), glassMat);
  beaker1.position.set(-0.32, 0.975, 0.04);
  const beaker2 = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.048, 0.16, 16), glassMat);
  beaker2.position.set(-0.18, 0.99, -0.05);

  counterGroup.add(counterBase, counterTop, backsplash, beaker1, beaker2);
  propsGroup.add(counterGroup);

  // Tall standing mirror frame (right-back, angled subtly inward)
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(1.62, 0, -1.72);
  mirrorGroup.rotation.y = -0.32;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x1f2733,
    roughness: 0.35,
    metalness: 0.72
  });
  const mirrorSurfaceMat = new THREE.MeshStandardMaterial({
    color: 0xd0e2f2,
    roughness: 0.06,
    metalness: 0.94,
    envMapIntensity: 1.45
  });
  const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.92, 0.045), frameMat);
  mirrorFrame.position.y = 0.98;
  mirrorFrame.castShadow = true;
  const mirrorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 1.82), mirrorSurfaceMat);
  mirrorPane.position.set(0, 0.98, 0.025);
  const mirrorFoot = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.04, 0.26), frameMat);
  mirrorFoot.position.y = 0.02;

  mirrorGroup.add(mirrorFrame, mirrorPane, mirrorFoot);
  propsGroup.add(mirrorGroup);

  function applyLightingState() {
    if (activePreset === 'night_lab') {
      const dimMul = softDim ? 0.80 : 1.0;
      scene.environmentIntensity = softDim ? 0.56 : 0.64;
      renderer.toneMappingExposure = softDim ? 0.96 : 1.02;

      studioLights.ambient.color.setHex(0x8aa8c8);
      studioLights.ambient.intensity = 0.24 * dimMul;

      studioLights.key.color.setHex(softDim ? 0xfff0d8 : 0xf4f7ff);
      studioLights.key.intensity = 1.18 * dimMul;

      studioLights.fill.color.setHex(0x7aa4d4);
      studioLights.fill.intensity = 0.42 * dimMul;

      studioLights.rim.color.setHex(0x9ac8f5);
      studioLights.rim.intensity = 0.78 * dimMul;

      studioLights.kicker.color.setHex(0xd8e8ff);
      studioLights.kicker.intensity = 0.38 * dimMul;

      neonLight.intensity = 2.35 * dimMul;
      coolSideLight.intensity = 0.72 * dimMul;
      neonTubeMat.color.setHex(softDim ? 0xffe8c2 : 0xfff6e8);
    } else {
      scene.environmentIntensity = studioSnapshot.envIntensity;
      renderer.toneMappingExposure = studioSnapshot.exposure;

      studioLights.ambient.color.copy(studioSnapshot.ambientColor);
      studioLights.ambient.intensity = studioSnapshot.ambientIntensity;

      studioLights.key.color.copy(studioSnapshot.keyColor);
      studioLights.key.intensity = studioSnapshot.keyIntensity;

      studioLights.fill.color.copy(studioSnapshot.fillColor);
      studioLights.fill.intensity = studioSnapshot.fillIntensity;

      studioLights.rim.color.copy(studioSnapshot.rimColor);
      studioLights.rim.intensity = studioSnapshot.rimIntensity;

      studioLights.kicker.color.copy(studioSnapshot.kickerColor);
      studioLights.kicker.intensity = studioSnapshot.kickerIntensity;
    }
  }

  function syncVisibility() {
    const isLab = activePreset === 'night_lab';
    labGroup.visible = isLab;
    if (studioFloor) studioFloor.visible = !isLab;
    propsGroup.visible = isLab && !inspectMode;
    document.body.classList.toggle('scene-night-lab', isLab);
  }

  function setPreset(presetName, opts = {}) {
    const next = presetName === 'night_lab' ? 'night_lab' : 'studio';
    activePreset = next;
    if (typeof opts.softDim === 'boolean') {
      softDim = opts.softDim;
    } else if (next === 'studio') {
      softDim = false;
    }
    syncVisibility();
    applyLightingState();
    return activePreset;
  }

  function setSoftDim(enabled) {
    softDim = !!enabled;
    if (activePreset === 'night_lab') {
      applyLightingState();
    }
  }

  function setInspectMode(isInspecting) {
    inspectMode = !!isInspecting;
    syncVisibility();
  }

  function triggerCameraFlash() {
    flashEnergy = 1.0;
    flashLight.intensity = 9.5;
    if (flashOverlayEl) {
      flashOverlayEl.style.opacity = '0.92';
    }
  }

  function update(dt) {
    if (flashEnergy > 0.001) {
      flashEnergy *= Math.exp(-8.5 * Math.max(0, dt));
      if (flashEnergy < 0.004) flashEnergy = 0;
      flashLight.intensity = flashEnergy * 9.5;
      if (flashOverlayEl) {
        flashOverlayEl.style.opacity = flashEnergy > 0 ? (flashEnergy * 0.92).toFixed(3) : '0';
      }
    }
  }

  return {
    getPreset: () => activePreset,
    setPreset,
    setSoftDim,
    setInspectMode,
    triggerCameraFlash,
    update
  };
}
