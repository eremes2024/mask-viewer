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
function normalizeScaleAndGround(modelRoot, targetHeight = 1.65, fixedScale = null) {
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
  const computedScale = rawHeight > 0.001 ? (targetHeight / rawHeight) : 1.0;
  // Use shared fixedScale when both forms share the same export unit scale (keeps real height difference)
  const useFixed = Number.isFinite(fixedScale) && fixedScale > 0 && rawHeight > 0.001 &&
    (rawHeight * fixedScale >= targetHeight * 0.65) &&
    (rawHeight * fixedScale <= targetHeight * 1.55);
  const uniformScale = useFixed ? fixedScale : computedScale;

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
    rawHeight,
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
 * Unify rest position, smooth normal, skin weights (top 4), and morph deltas across coincident
 * UV-seam vertices of SkinnedMeshes so split UV islands (e.g. HS2 o_body_cf.001 shoulder & neck
 * seams) can never rip open into visible cracks when bones rotate or pivot-compensate.
 */
function stitchCoincidentSeamVertices(modelRoot) {
  modelRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.geometry) return;
    const geo = obj.geometry;
    const posAttr = geo.attributes?.position;
    const skinIdxAttr = geo.attributes?.skinIndex;
    const skinWAttr = geo.attributes?.skinWeight;
    if (!posAttr || !skinIdxAttr || !skinWAttr || skinWAttr.normalized) return;

    const count = posAttr.count;
    if (count < 4) return;

    // Measure local geometry extent to derive a safe seam-coincidence tolerance (~0.7mm world)
    geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb || bb.isEmpty()) return;
    bb.getSize(_tmpSize);
    const extent = Math.max(_tmpSize.x, _tmpSize.y, _tmpSize.z);
    if (extent <= 1e-6) return;

    const tol = Math.max(1e-5, extent * 0.00045);
    const tolSq = tol * tol;
    const invCell = 1.0 / (tol * 2.0);

    // Spatial hash bucketing
    const grid = new Map();
    const keyOf = (ix, iy, iz) => `${ix},${iy},${iz}`;
    for (let i = 0; i < count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      const k = keyOf(Math.floor(x * invCell), Math.floor(y * invCell), Math.floor(z * invCell));
      let bucket = grid.get(k);
      if (!bucket) {
        bucket = [];
        grid.set(k, bucket);
      }
      bucket.push(i);
    }

    const normAttr = geo.attributes?.normal || null;
    const morphPosAttrs = Array.isArray(geo.morphAttributes?.position)
      ? geo.morphAttributes.position
      : [];

    const visited = new Uint8Array(count);
    const weightMap = new Map();
    let stitchedClusters = 0;

    for (let i = 0; i < count; i++) {
      if (visited[i]) continue;
      const x0 = posAttr.getX(i);
      const y0 = posAttr.getY(i);
      const z0 = posAttr.getZ(i);
      const cx = Math.floor(x0 * invCell);
      const cy = Math.floor(y0 * invCell);
      const cz = Math.floor(z0 * invCell);

      const cluster = [i];
      visited[i] = 1;

      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          for (let dz = -1; dz <= 1; dz++) {
            const bucket = grid.get(keyOf(cx + dx, cy + dy, cz + dz));
            if (!bucket) continue;
            const lowerHalfMaxY = bb.min.y + _tmpSize.y * 0.52;
            for (let bi = 0; bi < bucket.length; bi++) {
              const j = bucket[bi];
              if (visited[j]) continue;
              const xj = posAttr.getX(j);
              if (y0 < lowerHalfMaxY && x0 * xj < -1e-10) continue;
              const ddx = xj - x0;
              const ddy = posAttr.getY(j) - y0;
              const ddz = posAttr.getZ(j) - z0;
              if (ddx * ddx + ddy * ddy + ddz * ddz <= tolSq) {
                visited[j] = 1;
                cluster.push(j);
              }
            }
          }
        }
      }

      if (cluster.length < 2) continue;
      stitchedClusters++;

      const invN = 1.0 / cluster.length;

      // 1. Exact shared rest position (preserves distinct UVs on each vertex)
      let ax = 0, ay = 0, az = 0;
      for (let c = 0; c < cluster.length; c++) {
        const idx = cluster[c];
        ax += posAttr.getX(idx);
        ay += posAttr.getY(idx);
        az += posAttr.getZ(idx);
      }
      ax *= invN; ay *= invN; az *= invN;
      for (let c = 0; c < cluster.length; c++) {
        posAttr.setXYZ(cluster[c], ax, ay, az);
      }

      // 2. Smooth shared rest normal across genuine UV seams (skip sharp >70 deg edges)
      if (normAttr) {
        const nx0 = normAttr.getX(cluster[0]);
        const ny0 = normAttr.getY(cluster[0]);
        const nz0 = normAttr.getZ(cluster[0]);
        let smoothable = true;
        let anx = 0, any = 0, anz = 0;
        for (let c = 0; c < cluster.length; c++) {
          const idx = cluster[c];
          const nx = normAttr.getX(idx);
          const ny = normAttr.getY(idx);
          const nz = normAttr.getZ(idx);
          if (nx * nx0 + ny * ny0 + nz * nz0 < 0.35) {
            smoothable = false;
            break;
          }
          anx += nx; any += ny; anz += nz;
        }
        if (smoothable) {
          const nLen = Math.hypot(anx, any, anz);
          if (nLen > 1e-6) {
            anx /= nLen; any /= nLen; anz /= nLen;
            for (let c = 0; c < cluster.length; c++) {
              normAttr.setXYZ(cluster[c], anx, any, anz);
            }
          }
        }
      }

      // 3. Unify skin weights across all coincident seam vertices (merge top 4, renormalize to 1.0)
      weightMap.clear();
      for (let c = 0; c < cluster.length; c++) {
        const idx = cluster[c];
        const i0 = skinIdxAttr.getX(idx), w0 = skinWAttr.getX(idx);
        const i1 = skinIdxAttr.getY(idx), w1 = skinWAttr.getY(idx);
        const i2 = skinIdxAttr.getZ(idx), w2 = skinWAttr.getZ(idx);
        const i3 = skinIdxAttr.getW(idx), w3 = skinWAttr.getW(idx);
        if (w0 > 1e-6) weightMap.set(i0, (weightMap.get(i0) || 0) + w0);
        if (w1 > 1e-6) weightMap.set(i1, (weightMap.get(i1) || 0) + w1);
        if (w2 > 1e-6) weightMap.set(i2, (weightMap.get(i2) || 0) + w2);
        if (w3 > 1e-6) weightMap.set(i3, (weightMap.get(i3) || 0) + w3);
      }

      if (weightMap.size > 0) {
        const top = Array.from(weightMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4);
        let sumW = 0;
        for (let t = 0; t < top.length; t++) sumW += top[t][1];
        if (sumW > 1e-6) {
          const b0 = top[0] ? top[0][0] : 0, ww0 = top[0] ? top[0][1] / sumW : 0;
          const b1 = top[1] ? top[1][0] : 0, ww1 = top[1] ? top[1][1] / sumW : 0;
          const b2 = top[2] ? top[2][0] : 0, ww2 = top[2] ? top[2][1] / sumW : 0;
          const b3 = top[3] ? top[3][0] : 0, ww3 = top[3] ? top[3][1] / sumW : 0;
          for (let c = 0; c < cluster.length; c++) {
            const idx = cluster[c];
            skinIdxAttr.setXYZW(idx, b0, b1, b2, b3);
            skinWAttr.setXYZW(idx, ww0, ww1, ww2, ww3);
          }
        }
      }

      // 4. Unify morph target deltas (e.g. Barefoot_Flat) across coincident seam vertices
      for (let m = 0; m < morphPosAttrs.length; m++) {
        const mAttr = morphPosAttrs[m];
        let mx = 0, my = 0, mz = 0;
        for (let c = 0; c < cluster.length; c++) {
          const idx = cluster[c];
          mx += mAttr.getX(idx);
          my += mAttr.getY(idx);
          mz += mAttr.getZ(idx);
        }
        mx *= invN; my *= invN; mz *= invN;
        for (let c = 0; c < cluster.length; c++) {
          mAttr.setXYZ(cluster[c], mx, my, mz);
        }
      }
    }

    if (stitchedClusters > 0) {
      posAttr.needsUpdate = true;
      skinIdxAttr.needsUpdate = true;
      skinWAttr.needsUpdate = true;
      if (normAttr) normAttr.needsUpdate = true;
      for (let m = 0; m < morphPosAttrs.length; m++) {
        morphPosAttrs[m].needsUpdate = true;
      }
    }
  });
}

const LEFT_LEG_BONE_REGEX = /(?:leg|knee|foot|toe|siri|thigh|calf|ankle|sk_).*(?:_L|\.L)$|^(?:left(?:up)?leg|mixamorigleft(?:up)?leg|j_bip_l_(?:upper|lower)leg|j_bip_l_foot)/i;
const RIGHT_LEG_BONE_REGEX = /(?:leg|knee|foot|toe|siri|thigh|calf|ankle|sk_).*(?:_R|\.R)$|^(?:right(?:up)?leg|mixamorigright(?:up)?leg|j_bip_r_(?:upper|lower)leg|j_bip_r_foot)/i;
const _tmpInvMat = new THREE.Matrix4();

/**
 * Clean cross-leg skin weight bleeding & rest-pose inner-thigh midline overlap on SkinnedMeshes
 * (o_body_cf.001, o_panst_a, etc.) for BOTH forms so raising/abducting a leg never creates a
 * flesh/fabric bridge or poking skin wedge between thighs.
 * Runs right after normalizeScaleAndGround when rest-pose world X=0 is exact midline and Y is world meters.
 */
function sanitizeCrossLegSkinWeights(modelRoot, totalHeight = 1.65) {
  modelRoot.updateMatrixWorld(true);
  const legZoneMaxY = totalHeight * 0.515;
  const innerTuckMaxY = totalHeight * 0.485;

  // Step 0: Measure o_panst_a inner-thigh surface X per 1cm height slice (when present)
  // so thick sculpted inner-thigh skin on o_body_cf.001 never pokes inward through o_panst_a.
  const sliceCount = 100;
  const panstLeftMinX = new Float32Array(sliceCount).fill(Infinity);
  const panstRightMaxX = new Float32Array(sliceCount).fill(-Infinity);
  let hasPanstBounds = false;

  modelRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.geometry) return;
    if (!/panst/i.test(obj.name || '')) return;
    const posAttr = obj.geometry.attributes?.position;
    if (!posAttr) return;
    for (let i = 0; i < posAttr.count; i++) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      if (_tmpV.y < 0.05 || _tmpV.y >= innerTuckMaxY) continue;
      const bi = Math.min(sliceCount - 1, Math.max(0, Math.floor((_tmpV.y / innerTuckMaxY) * sliceCount)));
      if (_tmpV.x > 0.001 && _tmpV.x < panstLeftMinX[bi]) {
        panstLeftMinX[bi] = _tmpV.x;
        hasPanstBounds = true;
      } else if (_tmpV.x < -0.001 && _tmpV.x > panstRightMaxX[bi]) {
        panstRightMaxX[bi] = _tmpV.x;
        hasPanstBounds = true;
      }
    }
  });

  modelRoot.traverse((obj) => {
    if (!obj.isSkinnedMesh || !obj.geometry || !obj.skeleton) return;
    // NEVER split L/R leg weights on skirt meshes (o_bot_skirt_tsk3_a / o_bot_skirt06_a_0) — skirts wrap continuously across X=0!
    if (/skirt/i.test(obj.name || '')) return;
    const bones = obj.skeleton.bones;
    if (!Array.isArray(bones) || bones.length === 0) return;

    const geo = obj.geometry;
    const posAttr = geo.attributes?.position;
    const skinIdxAttr = geo.attributes?.skinIndex;
    let skinWAttr = geo.attributes?.skinWeight;
    if (!posAttr || !skinIdxAttr || !skinWAttr) return;

    // Classify every bone as 'L', 'R', or '' using BOTH name regex AND parent-chain ancestry
    // (catches unnamed-side children like cf_J_Legsk_01_00..07_02 under cf_J_Legsk_root_L/R!).
    const numBones = bones.length;
    const boneSide = new Array(numBones).fill('');
    const nameToIdx = new Map();
    let fallbackLegL = -1;
    let fallbackLegR = -1;
    let hasAnyLegBone = false;

    for (let b = 0; b < numBones; b++) {
      const bone = bones[b];
      const nm = bone?.name || '';
      nameToIdx.set(nm, b);
      let side = '';
      if (LEFT_LEG_BONE_REGEX.test(nm)) side = 'L';
      else if (RIGHT_LEG_BONE_REGEX.test(nm)) side = 'R';
      else {
        let cur = bone?.parent;
        while (cur) {
          const pnm = cur.name || '';
          if (LEFT_LEG_BONE_REGEX.test(pnm)) { side = 'L'; break; }
          if (RIGHT_LEG_BONE_REGEX.test(pnm)) { side = 'R'; break; }
          cur = cur.parent;
        }
      }
      if (side) {
        boneSide[b] = side;
        hasAnyLegBone = true;
        if (side === 'L' && fallbackLegL < 0 && /LegUp0(0|1)_L$/i.test(nm)) fallbackLegL = b;
        if (side === 'R' && fallbackLegR < 0 && /LegUp0(0|1)_R$/i.test(nm)) fallbackLegR = b;
      }
    }
    if (!hasAnyLegBone) return;

    // Precompute mirrored bone index (_L <-> _R) for zero-sum fallback so no vertex ever collapses to origin
    const mirrorBoneIdx = new Int32Array(numBones).fill(-1);
    for (let b = 0; b < numBones; b++) {
      if (!boneSide[b]) continue;
      const nm = bones[b]?.name || '';
      let mirrored = '';
      if (nm.endsWith('_L')) mirrored = `${nm.slice(0, -2)}_R`;
      else if (nm.endsWith('_R')) mirrored = `${nm.slice(0, -2)}_L`;
      else if (nm.endsWith('.L')) mirrored = `${nm.slice(0, -2)}.R`;
      else if (nm.endsWith('.R')) mirrored = `${nm.slice(0, -2)}.L`;
      if (mirrored && nameToIdx.has(mirrored)) {
        mirrorBoneIdx[b] = nameToIdx.get(mirrored);
      }
    }

    const isBodyMesh = /o_body/i.test(obj.name || '');
    const count = posAttr.count;
    const isNormW = !!skinWAttr.normalized;
    const normDiv = isNormW
      ? (skinWAttr.array instanceof Uint16Array ? 65535 : (skinWAttr.array instanceof Uint8Array ? 255 : 1))
      : 1;
    const readW = (i, k) => {
      const raw = skinWAttr.array[i * 4 + k];
      return isNormW ? (raw / normDiv) : raw;
    };

    _tmpInvMat.copy(obj.matrixWorld).invert();
    let cleanedCount = 0;
    let tuckedCount = 0;
    let floatWeights = null;
    const idxs = [0, 0, 0, 0];
    const ws = [0, 0, 0, 0];

    for (let i = 0; i < count; i++) {
      _tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(obj.matrixWorld);
      if (_tmpV.y >= legZoneMaxY) continue;

      idxs[0] = skinIdxAttr.getX(i);
      idxs[1] = skinIdxAttr.getY(i);
      idxs[2] = skinIdxAttr.getZ(i);
      idxs[3] = skinIdxAttr.getW(i);
      ws[0] = readW(i, 0);
      ws[1] = readW(i, 1);
      ws[2] = readW(i, 2);
      ws[3] = readW(i, 3);

      let wL = 0;
      let wR = 0;
      for (let k = 0; k < 4; k++) {
        const bIdx = idxs[k];
        if (ws[k] > 1e-6 && bIdx >= 0 && bIdx < numBones) {
          if (boneSide[bIdx] === 'L') wL += ws[k];
          else if (boneSide[bIdx] === 'R') wR += ws[k];
        }
      }

      // 1. Determine if this vertex has forbidden cross-leg weight bleeding:
      //    - Clearly left (x > 0.015): strip all right-leg ('R') weights
      //    - Clearly right (x < -0.015): strip all left-leg ('L') weights
      //    - Midline inner-thigh band (|x| <= 0.015, below crotch): if blended between BOTH legs, keep dominant side only
      let badSide = '';
      if (_tmpV.x > 0.015 && wR > 1e-6) {
        badSide = 'R';
      } else if (_tmpV.x < -0.015 && wL > 1e-6) {
        badSide = 'L';
      } else if (_tmpV.y < innerTuckMaxY && wL > 1e-5 && wR > 1e-5) {
        badSide = (wL >= wR) ? 'R' : 'L';
      }

      if (badSide) {
        let bestBadSlot = -1;
        let bestBadW = 0;
        for (let k = 0; k < 4; k++) {
          const bIdx = idxs[k];
          if (ws[k] > 1e-6 && bIdx >= 0 && bIdx < numBones && boneSide[bIdx] === badSide) {
            if (ws[k] > bestBadW) {
              bestBadW = ws[k];
              bestBadSlot = k;
            }
            ws[k] = 0;
          }
        }

        const remSum = ws[0] + ws[1] + ws[2] + ws[3];
        if (remSum > 1e-5) {
          const inv = 1.0 / remSum;
          ws[0] *= inv;
          ws[1] *= inv;
          ws[2] *= inv;
          ws[3] *= inv;
        } else {
          const srcIdx = bestBadSlot >= 0 ? idxs[bestBadSlot] : 0;
          const mirrored = (srcIdx >= 0 && srcIdx < numBones) ? mirrorBoneIdx[srcIdx] : -1;
          const targetBone = mirrored >= 0
            ? mirrored
            : (badSide === 'R' ? fallbackLegL : fallbackLegR);
          if (targetBone >= 0) {
            idxs[0] = targetBone; idxs[1] = 0; idxs[2] = 0; idxs[3] = 0;
            ws[0] = 1.0; ws[1] = 0; ws[2] = 0; ws[3] = 0;
          }
        }

        if (isNormW && !floatWeights) {
          floatWeights = new Float32Array(count * 4);
          for (let v = 0; v < count * 4; v++) {
            floatWeights[v] = skinWAttr.array[v] / normDiv;
          }
        }

        skinIdxAttr.setXYZW(i, idxs[0], idxs[1], idxs[2], idxs[3]);
        if (floatWeights) {
          floatWeights[i * 4] = ws[0];
          floatWeights[i * 4 + 1] = ws[1];
          floatWeights[i * 4 + 2] = ws[2];
          floatWeights[i * 4 + 3] = ws[3];
        } else {
          skinWAttr.setXYZW(i, ws[0], ws[1], ws[2], ws[3]);
        }
        cleanedCount++;

        // Recompute wL/wR after cleanup
        wL = 0;
        wR = 0;
        for (let k = 0; k < 4; k++) {
          const bIdx = idxs[k];
          if (ws[k] > 1e-6 && bIdx >= 0 && bIdx < numBones) {
            if (boneSide[bIdx] === 'L') wL += ws[k];
            else if (boneSide[bIdx] === 'R') wR += ws[k];
          }
        }
      }

      // 2. Tuck rest-pose inner-thigh skin interpenetration on o_body_cf* (e.g. kead_after curvy thighs
      //    where left-leg skin crossed X=0 past o_panst_a into the right thigh and popped out when legs spread).
      if (isBodyMesh && _tmpV.y > 0.08 && _tmpV.y < innerTuckMaxY) {
        const bi = Math.min(sliceCount - 1, Math.max(0, Math.floor((_tmpV.y / innerTuckMaxY) * sliceCount)));
        if (wL > 0.35 && wR < 0.05) {
          let minAllowedX = 0.0045;
          if (hasPanstBounds && Number.isFinite(panstLeftMinX[bi]) && panstLeftMinX[bi] < 0.025) {
            minAllowedX = Math.max(minAllowedX, panstLeftMinX[bi] + 0.0025);
          }
          if (_tmpV.x < minAllowedX) {
            _tmpV.x = minAllowedX;
            _tmpV.applyMatrix4(_tmpInvMat);
            posAttr.setXYZ(i, _tmpV.x, _tmpV.y, _tmpV.z);
            tuckedCount++;
          }
        } else if (wR > 0.35 && wL < 0.05) {
          let maxAllowedX = -0.0045;
          if (hasPanstBounds && Number.isFinite(panstRightMaxX[bi]) && panstRightMaxX[bi] > -0.025) {
            maxAllowedX = Math.min(maxAllowedX, panstRightMaxX[bi] - 0.0025);
          }
          if (_tmpV.x > maxAllowedX) {
            _tmpV.x = maxAllowedX;
            _tmpV.applyMatrix4(_tmpInvMat);
            posAttr.setXYZ(i, _tmpV.x, _tmpV.y, _tmpV.z);
            tuckedCount++;
          }
        }
      }
    }

    if (cleanedCount > 0) {
      if (floatWeights) {
        skinWAttr = new THREE.BufferAttribute(floatWeights, 4, false);
        geo.setAttribute('skinWeight', skinWAttr);
      }
      skinIdxAttr.needsUpdate = true;
      skinWAttr.needsUpdate = true;
    }
    if (tuckedCount > 0) {
      posAttr.needsUpdate = true;
    }
  });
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

function loadRawGltf(url, dracoDecoderPath, onProgress) {
  const loader = getGltfLoader(dracoDecoderPath);
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => resolve(gltf),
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

function buildGlbFormBundle(gltf, url, formKey, charConfig, fixedScale = null) {
  const root = new THREE.Group();
  root.name = `${charConfig.id}_${formKey}_root`;
  const sceneObj = gltf.scene;
  root.add(sceneObj);

  // Stitch split UV-seam vertices & skin weights BEFORE grounding and rig setup
  stitchCoincidentSeamVertices(root);

  const targetHeight = charConfig?.targetHeight || 1.65;
  const normInfo = normalizeScaleAndGround(root, targetHeight, fixedScale);

  // Clean cross-leg skin weight bleeding on o_body_cf.001, o_panst_a, etc. for BOTH forms
  sanitizeCrossLegSkinWeights(root, normInfo.totalHeight);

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

  return {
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
  };
}

/**
 * Load a single GLB form ('normal' or 'mask') and construct its isolated bundle.
 */
export async function loadGlbForm(url, formKey, charConfig, dracoDecoderPath, onProgress, fixedScale = null) {
  const gltf = await loadRawGltf(url, dracoDecoderPath, onProgress);
  return buildGlbFormBundle(gltf, url, formKey, charConfig, fixedScale);
}

/**
 * Load both normal and mask GLB models for a character in parallel, then apply the normal form's
 * reference uniformScale to the mask form so their true Blender height difference is preserved.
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
  const [normalGltf, maskGltf] = await Promise.all([
    loadRawGltf(charConfig.normalModel, dracoDecoderPath, (r) => {
      pNormal = r;
      emit();
    }),
    loadRawGltf(charConfig.maskModel, dracoDecoderPath, (r) => {
      pMask = r;
      emit();
    })
  ]);

  const normal = buildGlbFormBundle(normalGltf, charConfig.normalModel, 'normal', charConfig, null);
  const mask = buildGlbFormBundle(maskGltf, charConfig.maskModel, 'mask', charConfig, normal.uniformScale);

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
