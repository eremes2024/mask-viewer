import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { createRigAdapter } from './rig-adapter.js';
import { tuneModelMaterials } from './material-tuner.js';
import { scanClothingItems } from './clothing-manager.js';
import { createExpressionController } from './expression-controller.js';

const SHOE_FOOT_REGEX = /(shoe|sneak|pump|boot|heel|sandal|slipper|foot|feet)/i;
const HEAD_ZONE_REGEX = /(head|hair|eye|lash|glasses|megane|tooth|tang|face|ear)/i;

const _tmpV = new THREE.Vector3();
const _tmpBox = new THREE.Box3();
const _tmpSize = new THREE.Vector3();
const _tmpCenter = new THREE.Vector3();

let _sharedLoader = null;
let _sharedDracoPath = null;

function getGltfLoader(dracoDecoderPath) {
  if (_sharedLoader && _sharedDracoPath === dracoDecoderPath) {
    return _sharedLoader;
  }
  const dracoLoader = new DRACOLoader();
  dracoLoader.setDecoderPath(dracoDecoderPath);
  dracoLoader.setDecoderConfig({ type: 'js' });

  const loader = new GLTFLoader();
  loader.setDRACOLoader(dracoLoader);

  _sharedLoader = loader;
  _sharedDracoPath = dracoDecoderPath;
  return loader;
}

/**
 * Compute exact world-space bounding box of a mesh using actual vertex positions
 * (handles SkinnedMesh + morph targets via getVertexPosition and regular Mesh via matrixWorld).
 */
function expandBoxFromMeshVertices(mesh, targetBox, exactStep = false) {
  const geo = mesh.geometry;
  if (!geo || !geo.attributes || !geo.attributes.position) return;
  const posAttr = geo.attributes.position;
  const count = posAttr.count;
  const step = exactStep ? 1 : (count > 24000 ? 2 : 1);

  if (typeof mesh.getVertexPosition === 'function') {
    if (mesh.isSkinnedMesh) mesh.skeleton?.update();
    for (let i = 0; i < count; i += step) {
      mesh.getVertexPosition(i, _tmpV);
      _tmpV.applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(_tmpV.x) && Number.isFinite(_tmpV.y) && Number.isFinite(_tmpV.z)) {
        targetBox.expandByPoint(_tmpV);
      }
    }
  } else {
    for (let i = 0; i < count; i += step) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(mesh.matrixWorld);
      if (Number.isFinite(_tmpV.x) && Number.isFinite(_tmpV.y) && Number.isFinite(_tmpV.z)) {
        targetBox.expandByPoint(_tmpV);
      }
    }
  }
}

/**
 * Normalize model height to targetHeight, ground exact lowest shoe/foot vertex to y = 0,
 * and pre-calibrate exact barefoot ground Y if the model provides the "Barefoot_Flat" morph target.
 */
function normalizeScaleAndGround(modelRoot, targetHeight = 1.65) {
  modelRoot.position.set(0, 0, 0);
  modelRoot.rotation.set(0, 0, 0);
  modelRoot.scale.setScalar(1);
  modelRoot.updateMatrixWorld(true);

  // Pass 1: Measure full character height from actual vertices
  const fullBox = new THREE.Box3();
  const shoeMeshes = [];
  const allMeshes = [];
  const barefootTargets = [];

  modelRoot.traverse((obj) => {
    if (!obj.isMesh || !obj.visible) return;
    allMeshes.push(obj);
    expandBoxFromMeshVertices(obj, fullBox);
    if (SHOE_FOOT_REGEX.test(obj.name || '')) {
      shoeMeshes.push(obj);
    }
    const bfIdx = obj.morphTargetDictionary?.Barefoot_Flat;
    if (bfIdx !== undefined && Array.isArray(obj.morphTargetInfluences)) {
      barefootTargets.push({ mesh: obj, index: bfIdx });
    }
  });

  if (fullBox.isEmpty()) {
    fullBox.setFromObject(modelRoot);
  }

  fullBox.getSize(_tmpSize);
  const rawHeight = _tmpSize.y;
  const uniformScale = rawHeight > 0.001 ? (targetHeight / rawHeight) : 1.0;

  modelRoot.scale.setScalar(uniformScale);
  modelRoot.updateMatrixWorld(true);

  // Pass 2: After scaling, compute exact lowest vertex Y from shoe/foot meshes (or all meshes fallback)
  const groundBox = new THREE.Box3();
  const groundTargets = shoeMeshes.length > 0 ? shoeMeshes : allMeshes;
  for (const m of groundTargets) {
    expandBoxFromMeshVertices(m, groundBox, true);
  }

  // Also compute X/Z center across full body after scaling
  const scaledFullBox = new THREE.Box3();
  for (const m of allMeshes) {
    expandBoxFromMeshVertices(m, scaledFullBox);
  }
  if (scaledFullBox.isEmpty()) {
    scaledFullBox.setFromObject(modelRoot);
  }
  scaledFullBox.getCenter(_tmpCenter);
  scaledFullBox.getSize(_tmpSize);

  const exactMinY = !groundBox.isEmpty() ? groundBox.min.y : scaledFullBox.min.y;

  // Shift so shoes/feet rest flush on y = 0 and model is centered at X=0, Z=0
  const heeledGroundY = -exactMinY;
  modelRoot.position.set(-_tmpCenter.x, heeledGroundY, -_tmpCenter.z);
  modelRoot.updateMatrixWorld(true);

  // Pass 3: Measure exact barefoot lowest vertex Y when "Barefoot_Flat" = 1.0 (zero ankle rotation)
  let barefootGroundY = heeledGroundY;
  if (barefootTargets.length > 0) {
    const saved = barefootTargets.map((entry) => entry.mesh.morphTargetInfluences[entry.index] || 0);
    for (const entry of barefootTargets) {
      entry.mesh.morphTargetInfluences[entry.index] = 1.0;
    }
    modelRoot.updateMatrixWorld(true);

    const barefootBox = new THREE.Box3();
    for (const entry of barefootTargets) {
      expandBoxFromMeshVertices(entry.mesh, barefootBox, true);
    }
    if (!barefootBox.isEmpty() && Number.isFinite(barefootBox.min.y)) {
      barefootGroundY = heeledGroundY - barefootBox.min.y;
    }

    // Restore initial morph state (shoes visible -> Barefoot_Flat = 0.0)
    for (let i = 0; i < barefootTargets.length; i++) {
      barefootTargets[i].mesh.morphTargetInfluences[barefootTargets[i].index] = saved[i];
    }
    modelRoot.updateMatrixWorld(true);
  }

  return {
    uniformScale,
    totalHeight: _tmpSize.y || targetHeight,
    minYAfterGround: 0,
    heeledGroundY,
    barefootGroundY,
    barefootDeltaY: barefootGroundY - heeledGroundY,
    hasBarefootMorph: barefootTargets.length > 0
  };
}

/**
 * Tag real GLB meshes for Raycaster hit zones ('touch_head' | 'touch_body') and enable shadows.
 */
function configureMeshesAndHitZones(modelRoot) {
  const hitMeshes = [];
  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = true;
    obj.receiveShadow = true;
    obj.frustumCulled = false;

    const lower = (obj.name || '').toLowerCase();
    // Skip transparent lens/stocking overlay from raycasting if opaque body/head is right behind
    const isHitZoneHead = HEAD_ZONE_REGEX.test(lower);
    obj.userData.hitZone = isHitZoneHead ? 'touch_head' : 'touch_body';
    hitMeshes.push(obj);
  });
  return hitMeshes;
}

/**
 * Load a single GLB form ('normal' or 'mask') and construct its isolated bundle.
 */
export function loadGlbForm(url, formKey, charConfig, dracoDecoderPath, onProgress) {
  const loader = getGltfLoader(dracoDecoderPath);
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        const root = new THREE.Group();
        root.name = `${charConfig.id}_${formKey}_root`;
        const sceneObj = gltf.scene;
        root.add(sceneObj);

        const targetHeight = charConfig?.targetHeight || 1.65;
        const normInfo = normalizeScaleAndGround(root, targetHeight);
        const hitMeshes = configureMeshesAndHitZones(root);

        // Isolated per-GLB rig adapter (never shared between forms)
        const rig = createRigAdapter(root, {
          totalHeight: normInfo.totalHeight,
          formKey,
          rigTuning: charConfig?.rigTuning || {}
        });

        // Material & Green Mask Shader tuning
        const materials = tuneModelMaterials(root, rig, formKey, charConfig);

        // Isolated per-GLB HS2 58-blendshape facial expression controller
        const expressions = createExpressionController(root, formKey);

        // Auto-scanned clothing items + Barefoot_Flat morph & ground-Y sync for this GLB form
        const clothing = scanClothingItems(root, normInfo);

        resolve({
          formKey,
          url,
          root,
          gltf,
          rig,
          materials,
          expressions,
          clothing,
          hitMeshes,
          totalHeight: normInfo.totalHeight,
          uniformScale: normInfo.uniformScale,
          groundInfo: normInfo
        });
      },
      (xhr) => {
        if (onProgress) {
          const ratio = xhr.total > 0 ? Math.min(1, xhr.loaded / xhr.total) : 0.5;
          onProgress(ratio);
        }
      },
      (err) => reject(err)
    );
  });
}

/**
 * Load both normal and mask GLB models for a character with smooth 0–100% progress reporting.
 */
export async function loadCharacterBundle(charConfig, dracoDecoderPath, onProgress) {
  let pNormal = 0;
  let pMask = 0;
  const emit = () => {
    if (onProgress) {
      const pct = Math.round(((pNormal + pMask) * 0.5) * 100);
      onProgress(Math.max(0, Math.min(100, pct)));
    }
  };

  emit();
  const [normal, mask] = await Promise.all([
    loadGlbForm(charConfig.normalModel, 'normal', charConfig, dracoDecoderPath, (r) => {
      pNormal = r;
      emit();
    }),
    loadGlbForm(charConfig.maskModel, 'mask', charConfig, dracoDecoderPath, (r) => {
      pMask = r;
      emit();
    })
  ]);

  if (onProgress) onProgress(100);

  return {
    charId: charConfig.id,
    config: charConfig,
    forms: { normal, mask }
  };
}

/**
 * Cleanly dispose GPU geometries, materials, and textures when switching/unloading a character.
 */
export function disposeCharacterBundle(bundle) {
  if (!bundle || !bundle.forms) return;
  for (const form of Object.values(bundle.forms)) {
    if (!form?.root) continue;
    form.root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        for (const val of Object.values(m)) {
          if (val && val.isTexture) val.dispose();
        }
        m.dispose();
      }
    });
  }
}
