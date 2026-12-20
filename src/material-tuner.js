import * as THREE from 'three';
import { computeAccurateMeshWorldBox } from './rig-adapter.js';

// ======================================================
// GLB Material & Green Rubber Mask Shader Tuner
// ======================================================
// - Normal form: dark brown/black hair tint, transparent glasses lenses (opacity ~0.18, depthWrite: false),
//   clean alphaTest/transparent eyelashes & stockings with no black halo edges.
// - Mask form: dark brown-black hair, vivid red iris (0xe61919, roughness 0.08),
//   MeshPhysicalMaterial + onBeforeCompile green glossy rubber mask (roughness ~0.18, clearcoat ~0.85)
//   covering face + ears in green with a crisp jawline/chin cutoff so green NEVER bleeds onto the neck.

const _box = new THREE.Box3();
const _size = new THREE.Vector3();
const _center = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _headQuat = new THREE.Quaternion();
const _headScale = new THREE.Vector3();
const _restHeadQuatInv = new THREE.Quaternion();
const _deltaQuat = new THREE.Quaternion();
const _invDeltaMatrix = new THREE.Matrix4();
const _tmpMatA = new THREE.Matrix4();
const _tmpMatB = new THREE.Matrix4();

function isHairMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('hair');
}

function isGlassesMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('glasses') || s.includes('megane');
}

function isGlassesLensMesh(mesh, name, matName) {
  const lower = `${name} ${matName}`.toLowerCase();
  if (lower.includes('lens') || lower.includes('_r.') || lower.endsWith('_r')) return true;
  // In Honey Select 2, lens mesh has far fewer vertices than the frame
  const vCount = mesh?.geometry?.attributes?.position?.count || 0;
  return vCount > 0 && vCount < 600;
}

function isEyelashMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('eyelash') || s.includes('lash');
}

function isEyeIrisMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('eyebase') || s.includes('eyelacrimal') || s.includes('iris') || s.includes('cornea');
}

function isStockingMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('panst') || s.includes('stocking') || s.includes('tights');
}

function isHeadMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('o_head') || /(^|_)head(\.|$|_)/.test(name.toLowerCase());
}

function isBodySkinMesh(name, matName) {
  const s = `${name} ${matName}`.toLowerCase();
  return s.includes('o_body') || s.includes('body_cf');
}

const DQS_PARS_GLSL = `
#ifdef USE_SKINNING
void dqsMat4ToDQ( const in mat4 m, out vec4 qr, out vec4 qd, out vec3 sc ) {
  float sx = max( length( m[0].xyz ), 1e-6 );
  float sy = max( length( m[1].xyz ), 1e-6 );
  float sz = max( length( m[2].xyz ), 1e-6 );
  vec3 r0 = m[0].xyz / sx;
  vec3 r1 = m[1].xyz / sy;
  vec3 r2 = m[2].xyz / sz;
  if ( dot( cross( r0, r1 ), r2 ) < 0.0 ) {
    r2 = -r2;
    sz = -sz;
  }
  // Ensure exact orthonormal SO(3) rotation basis even under tiny numerical drift
  r1 = normalize( r1 - dot( r0, r1 ) * r0 );
  r2 = cross( r0, r1 );
  sc = vec3( sx, sy, sz );

  float m00 = r0.x, m10 = r0.y, m20 = r0.z;
  float m01 = r1.x, m11 = r1.y, m21 = r1.z;
  float m02 = r2.x, m12 = r2.y, m22 = r2.z;
  float tr = m00 + m11 + m22;
  if ( tr > 0.0 ) {
    float s = 2.0 * sqrt( max( tr + 1.0, 1e-8 ) );
    qr = vec4( ( m21 - m12 ) / s, ( m02 - m20 ) / s, ( m10 - m01 ) / s, 0.25 * s );
  } else if ( m00 > m11 && m00 > m22 ) {
    float s = 2.0 * sqrt( max( 1.0 + m00 - m11 - m22, 1e-8 ) );
    qr = vec4( 0.25 * s, ( m01 + m10 ) / s, ( m02 + m20 ) / s, ( m21 - m12 ) / s );
  } else if ( m11 > m22 ) {
    float s = 2.0 * sqrt( max( 1.0 + m11 - m00 - m22, 1e-8 ) );
    qr = vec4( ( m01 + m10 ) / s, 0.25 * s, ( m12 + m21 ) / s, ( m02 - m20 ) / s );
  } else {
    float s = 2.0 * sqrt( max( 1.0 + m22 - m00 - m11, 1e-8 ) );
    qr = vec4( ( m02 + m20 ) / s, ( m12 + m21 ) / s, 0.25 * s, ( m10 - m01 ) / s );
  }
  qr = normalize( qr );

  vec3 t = m[3].xyz;
  qd = vec4(
    0.5 * ( qr.w * t + cross( t, qr.xyz ) ),
    -0.5 * dot( t, qr.xyz )
  );
}

vec3 dqsRotate( const in vec4 q, const in vec3 v ) {
  return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
}
#endif
`;

const DQS_BASE_GLSL = `
#ifdef USE_SKINNING
  mat4 boneMatX = getBoneMatrix( skinIndex.x );
  mat4 boneMatY = getBoneMatrix( skinIndex.y );
  mat4 boneMatZ = getBoneMatrix( skinIndex.z );
  mat4 boneMatW = getBoneMatrix( skinIndex.w );

  vec4 dqsBr = vec4( 0.0 );
  vec4 dqsBd = vec4( 0.0 );
  vec3 dqsScale = vec3( 0.0 );
  vec4 dqsRef = vec4( 0.0 );
  float dqsWSum = 0.0;
  bool dqsHasRef = false;

  if ( skinWeight.x > 1e-5 ) {
    vec4 qr0, qd0; vec3 sc0;
    dqsMat4ToDQ( bindMatrixInverse * boneMatX * bindMatrix, qr0, qd0, sc0 );
    dqsRef = qr0;
    dqsHasRef = true;
    dqsBr += skinWeight.x * qr0;
    dqsBd += skinWeight.x * qd0;
    dqsScale += skinWeight.x * sc0;
    dqsWSum += skinWeight.x;
  }
  if ( skinWeight.y > 1e-5 ) {
    vec4 qr1, qd1; vec3 sc1;
    dqsMat4ToDQ( bindMatrixInverse * boneMatY * bindMatrix, qr1, qd1, sc1 );
    float sg1 = ( dqsHasRef && dot( qr1, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr1; dqsHasRef = true; }
    dqsBr += ( skinWeight.y * sg1 ) * qr1;
    dqsBd += ( skinWeight.y * sg1 ) * qd1;
    dqsScale += skinWeight.y * sc1;
    dqsWSum += skinWeight.y;
  }
  if ( skinWeight.z > 1e-5 ) {
    vec4 qr2, qd2; vec3 sc2;
    dqsMat4ToDQ( bindMatrixInverse * boneMatZ * bindMatrix, qr2, qd2, sc2 );
    float sg2 = ( dqsHasRef && dot( qr2, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr2; dqsHasRef = true; }
    dqsBr += ( skinWeight.z * sg2 ) * qr2;
    dqsBd += ( skinWeight.z * sg2 ) * qd2;
    dqsScale += skinWeight.z * sc2;
    dqsWSum += skinWeight.z;
  }
  if ( skinWeight.w > 1e-5 ) {
    vec4 qr3, qd3; vec3 sc3;
    dqsMat4ToDQ( bindMatrixInverse * boneMatW * bindMatrix, qr3, qd3, sc3 );
    float sg3 = ( dqsHasRef && dot( qr3, dqsRef ) < 0.0 ) ? -1.0 : 1.0;
    if ( !dqsHasRef ) { dqsRef = qr3; dqsHasRef = true; }
    dqsBr += ( skinWeight.w * sg3 ) * qr3;
    dqsBd += ( skinWeight.w * sg3 ) * qd3;
    dqsScale += skinWeight.w * sc3;
    dqsWSum += skinWeight.w;
  }

  float dqsLen = length( dqsBr );
  vec4 dqsQr = vec4( 0.0, 0.0, 0.0, 1.0 );
  vec3 dqsTrans = vec3( 0.0 );
  if ( dqsLen > 1e-5 ) {
    dqsQr = dqsBr / dqsLen;
    vec4 dqsQd = dqsBd / dqsLen;
    // Exact Plucker renormalization (dot(qr, qd) == 0)
    dqsQd -= dot( dqsQr, dqsQd ) * dqsQr;
    dqsTrans = 2.0 * ( dqsQr.w * dqsQd.xyz - dqsQd.w * dqsQr.xyz + cross( dqsQr.xyz, dqsQd.xyz ) );
    dqsScale = ( dqsWSum > 1e-5 ) ? ( dqsScale / dqsWSum ) : vec3( 1.0 );
  } else {
    dqsScale = vec3( 1.0 );
  }
#endif
`;

const DQS_NORMAL_GLSL = `
#ifdef USE_SKINNING
  objectNormal = dqsRotate( dqsQr, objectNormal );
  #ifdef USE_TANGENT
    objectTangent = dqsRotate( dqsQr, objectTangent );
  #endif
#endif
`;

const DQS_VERTEX_GLSL = `
#ifdef USE_SKINNING
  transformed = dqsRotate( dqsQr, transformed * dqsScale ) + dqsTrans;
#endif
`;

/**
 * Patch a Three.js SkinnedMesh material to use Dual-Quaternion Skinning (DQS, Blender "Preserve Volume")
 * instead of Linear Blend Skinning (LBS), eliminating 90-deg elbow/knee/shoulder volume collapse & twist pinch
 * while preserving Barefoot_Flat morph targets, PBR lighting, and Slow Morph clipping planes.
 */
function applyDualQuaternionSkinning(mat) {
  if (!mat || mat.userData?.__dqsApplied) return mat;
  mat.userData = mat.userData || {};
  mat.userData.__dqsApplied = true;

  const prevCacheKey = typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
  mat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() + '|' : ''}dqs-preserve-volume-v1`;

  const prevCompile = typeof mat.onBeforeCompile === 'function' ? mat.onBeforeCompile.bind(mat) : null;
  mat.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile(shader, renderer);
    if (
      shader.vertexShader.includes('#include <skinning_pars_vertex>') &&
      shader.vertexShader.includes('#include <skinbase_vertex>') &&
      shader.vertexShader.includes('#include <skinning_vertex>')
    ) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <skinning_pars_vertex>', `#include <skinning_pars_vertex>\n${DQS_PARS_GLSL}`)
        .replace('#include <skinbase_vertex>', DQS_BASE_GLSL)
        .replace('#include <skinnormal_vertex>', DQS_NORMAL_GLSL)
        .replace('#include <skinning_vertex>', DQS_VERTEX_GLSL);
    }
  };
  return mat;
}

const _weldPosA = new THREE.Vector3();
const _weldPosB = new THREE.Vector3();
const _weldNormA = new THREE.Vector3();
const _weldNormB = new THREE.Vector3();
const _weldNormMatH = new THREE.Matrix3();
const _weldNormMatB = new THREE.Matrix3();
const _weldNormMatHInv = new THREE.Matrix3();
const _weldNormMatBInv = new THREE.Matrix3();
const _sampleCol = new THREE.Color();

/**
 * Weld vertex normals across the coincident neck seam between o_head (bottom ring)
 * and o_body_cf.001 (top ring) in rest pose using a 7.5mm tolerance so every vertex
 * around the full 360-deg neck collar welds cleanly without missing pairs.
 * Returns { bodyRing, matchedBodyIndices } for exact per-vertex UV color sampling.
 */
function weldHeadBodyNeckSeamNormals(headMesh, bodyMesh) {
  const empty = { bodyRing: [], matchedBodyIndices: [] };
  if (!headMesh?.geometry || !bodyMesh?.geometry) return empty;

  const hPos = headMesh.geometry.attributes?.position;
  const hNorm = headMesh.geometry.attributes?.normal;
  const bPos = bodyMesh.geometry.attributes?.position;
  const bNorm = bodyMesh.geometry.attributes?.normal;
  if (!hPos || !hNorm || !bPos || !bNorm) return empty;

  headMesh.updateMatrixWorld(true);
  bodyMesh.updateMatrixWorld(true);
  _weldNormMatH.getNormalMatrix(headMesh.matrixWorld);
  _weldNormMatB.getNormalMatrix(bodyMesh.matrixWorld);
  _weldNormMatHInv.copy(_weldNormMatH).invert();
  _weldNormMatBInv.copy(_weldNormMatB).invert();

  // Measure world Y range of head bottom and body top to isolate only the neck boundary rings
  let headMinY = Infinity;
  for (let i = 0; i < hPos.count; i++) {
    _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
    if (_weldPosA.y < headMinY) headMinY = _weldPosA.y;
  }
  let bodyMaxY = -Infinity;
  for (let i = 0; i < bPos.count; i++) {
    _weldPosB.fromBufferAttribute(bPos, i).applyMatrix4(bodyMesh.matrixWorld);
    if (_weldPosB.y > bodyMaxY) bodyMaxY = _weldPosB.y;
  }
  if (!Number.isFinite(headMinY) || !Number.isFinite(bodyMaxY)) return empty;

  const bandY = 0.095;
  const headRing = [];
  for (let i = 0; i < hPos.count; i++) {
    _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
    if (_weldPosA.y <= headMinY + bandY) {
      headRing.push({ idx: i, x: _weldPosA.x, y: _weldPosA.y, z: _weldPosA.z });
    }
  }
  const bodyRing = [];
  for (let i = 0; i < bPos.count; i++) {
    _weldPosB.fromBufferAttribute(bPos, i).applyMatrix4(bodyMesh.matrixWorld);
    if (_weldPosB.y >= bodyMaxY - bandY) {
      bodyRing.push({ idx: i, x: _weldPosB.x, y: _weldPosB.y, z: _weldPosB.z });
    }
  }
  if (headRing.length === 0 || bodyRing.length === 0) return { bodyRing, matchedBodyIndices: [] };

  // Match coincident seam vertices with wider tolerance (~7.5mm in scaled world meters)
  const tolSq = 0.0075 * 0.0075;
  const matchedBodySet = new Set();
  let weldedCount = 0;

  for (let hi = 0; hi < headRing.length; hi++) {
    const hv = headRing[hi];
    let nearestB = null;
    let bestD2 = tolSq;
    const nearBs = [];
    for (let bi = 0; bi < bodyRing.length; bi++) {
      const bv = bodyRing[bi];
      const dx = hv.x - bv.x;
      const dy = hv.y - bv.y;
      const dz = hv.z - bv.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 <= tolSq) {
        nearBs.push(bv);
        if (d2 < bestD2) {
          bestD2 = d2;
          nearestB = bv;
        }
      }
    }
    if (!nearestB) continue;

    _weldNormA.fromBufferAttribute(hNorm, hv.idx).applyMatrix3(_weldNormMatH).normalize();
    let ax = _weldNormA.x;
    let ay = _weldNormA.y;
    let az = _weldNormA.z;
    for (let k = 0; k < nearBs.length; k++) {
      const bIdx = nearBs[k].idx;
      _weldNormB.fromBufferAttribute(bNorm, bIdx).applyMatrix3(_weldNormMatB).normalize();
      ax += _weldNormB.x;
      ay += _weldNormB.y;
      az += _weldNormB.z;
      matchedBodySet.add(bIdx);
    }
    const len = Math.hypot(ax, ay, az);
    if (len < 1e-6) continue;
    ax /= len; ay /= len; az /= len;

    // Write averaged world normal back to both o_head and matched o_body_cf.001 seam vertices
    _weldNormA.set(ax, ay, az).applyMatrix3(_weldNormMatHInv).normalize();
    hNorm.setXYZ(hv.idx, _weldNormA.x, _weldNormA.y, _weldNormA.z);

    _weldNormB.set(ax, ay, az).applyMatrix3(_weldNormMatBInv).normalize();
    for (let k = 0; k < nearBs.length; k++) {
      bNorm.setXYZ(nearBs[k].idx, _weldNormB.x, _weldNormB.y, _weldNormB.z);
    }
    weldedCount++;
  }

  if (weldedCount > 0) {
    hNorm.needsUpdate = true;
    bNorm.needsUpdate = true;
  }

  const matchedBodyIndices = Array.from(matchedBodySet);
  if (matchedBodyIndices.length === 0) {
    bodyRing.sort((a, b) => b.y - a.y);
    const take = Math.min(64, bodyRing.length);
    for (let i = 0; i < take; i++) matchedBodyIndices.push(bodyRing[i].idx);
  }
  return { bodyRing, matchedBodyIndices };
}

/**
 * Bake per-vertex Linear body neck skin colors from o_body_cf.001's actual texture map
 * onto o_head's `aBodyNeckColor` attribute (matched to the nearest body neck-seam vertices
 * around the full 360-deg collar), plus return exact body PBR parameters.
 */
function sampleAndBakePerVertexBodyNeckColor(headMesh, bodyMesh, matCfg, seamInfo) {
  const skinRough = matCfg?.neckSkinRoughness ?? matCfg?.skinRoughness ?? 0.56;
  const skinMetal = 0.02;
  const skinEnv = 1.0;
  const fallbackColor = new THREE.Color(matCfg?.neckSkinColor || '#e5b89e');

  const hPos = headMesh?.geometry?.attributes?.position || null;
  const ensureAttr = (r, g, b) => {
    if (!headMesh?.geometry || !hPos) return;
    const arr = new Float32Array(hPos.count * 3);
    for (let i = 0; i < hPos.count; i++) {
      arr[i * 3] = r;
      arr[i * 3 + 1] = g;
      arr[i * 3 + 2] = b;
    }
    headMesh.geometry.setAttribute('aBodyNeckColor', new THREE.BufferAttribute(arr, 3));
  };

  if (!bodyMesh || !headMesh || !hPos) {
    ensureAttr(fallbackColor.r, fallbackColor.g, fallbackColor.b);
    return { color: fallbackColor, roughness: skinRough, metalness: skinMetal, envMapIntensity: skinEnv, sampled: false };
  }

  const rawMat = Array.isArray(bodyMesh.material) ? bodyMesh.material[0] : bodyMesh.material;
  const matColor = rawMat?.color ? rawMat.color.clone() : new THREE.Color(0xffffff);
  const map = rawMat?.map || null;
  const uvAttr = bodyMesh.geometry?.attributes?.uv || null;
  const bodyRing = seamInfo?.bodyRing || [];
  const matchedSet = new Set(seamInfo?.matchedBodyIndices || []);

  if (map && map.image && uvAttr && bodyRing.length > 0 && typeof document !== 'undefined') {
    try {
      const img = map.image;
      const srcW = img.naturalWidth || img.videoWidth || img.width || 0;
      const srcH = img.naturalHeight || img.videoHeight || img.height || 0;
      if (srcW > 0 && srcH > 0) {
        const w = Math.min(512, srcW);
        const h = Math.min(512, srcH);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const data = ctx.getImageData(0, 0, w, h).data;
          const flipY = !!map.flipY;

          // Sample exact Linear RGB (texture * bodyMat.color) for every vertex on the body neck collar
          const seamSources = [];
          const preferMatched = matchedSet.size >= 8;
          let sumR = 0, sumG = 0, sumB = 0;

          for (let i = 0; i < bodyRing.length; i++) {
            const bv = bodyRing[i];
            if (preferMatched && !matchedSet.has(bv.idx)) continue;
            if (bv.idx < 0 || bv.idx >= uvAttr.count) continue;
            let u = uvAttr.getX(bv.idx);
            let v = uvAttr.getY(bv.idx);
            u = ((u % 1) + 1) % 1;
            v = ((v % 1) + 1) % 1;
            const px = Math.min(w - 1, Math.max(0, Math.floor(u * (w - 1))));
            const py = Math.min(h - 1, Math.max(0, Math.floor((flipY ? (1 - v) : v) * (h - 1))));
            const off = (py * w + px) * 4;
            if (data[off + 3] < 16) continue;

            _sampleCol.setRGB(data[off] / 255, data[off + 1] / 255, data[off + 2] / 255, THREE.SRGBColorSpace);
            _sampleCol.multiply(matColor);
            seamSources.push({ x: bv.x, y: bv.y, z: bv.z, r: _sampleCol.r, g: _sampleCol.g, b: _sampleCol.b });
            sumR += _sampleCol.r;
            sumG += _sampleCol.g;
            sumB += _sampleCol.b;
          }

          if (seamSources.length > 0) {
            const avgLinear = new THREE.Color(
              sumR / seamSources.length,
              sumG / seamSources.length,
              sumB / seamSources.length
            );

            // Bake per-vertex nearest-collar Linear color onto o_head geometry (IDW of top-3 closest seam vertices)
            const attrArr = new Float32Array(hPos.count * 3);
            headMesh.updateMatrixWorld(true);
            for (let i = 0; i < hPos.count; i++) {
              _weldPosA.fromBufferAttribute(hPos, i).applyMatrix4(headMesh.matrixWorld);
              let d0 = Infinity, d1 = Infinity, d2 = Infinity;
              let s0 = null, s1 = null, s2 = null;
              for (let j = 0; j < seamSources.length; j++) {
                const sv = seamSources[j];
                const dx = _weldPosA.x - sv.x;
                const dy = _weldPosA.y - sv.y;
                const dz = _weldPosA.z - sv.z;
                const d2Cur = dx * dx + dy * dy + dz * dz;
                if (d2Cur < d0) {
                  d2 = d1; s2 = s1;
                  d1 = d0; s1 = s0;
                  d0 = d2Cur; s0 = sv;
                } else if (d2Cur < d1) {
                  d2 = d1; s2 = s1;
                  d1 = d2Cur; s1 = sv;
                } else if (d2Cur < d2) {
                  d2 = d2Cur; s2 = sv;
                }
              }

              if (s0 && d0 < 1e-6) {
                attrArr[i * 3] = s0.r;
                attrArr[i * 3 + 1] = s0.g;
                attrArr[i * 3 + 2] = s0.b;
              } else if (s0) {
                const eps = 1e-5;
                const w0 = 1.0 / (d0 + eps);
                const w1 = s1 ? 1.0 / (d1 + eps) : 0;
                const w2 = s2 ? 1.0 / (d2 + eps) : 0;
                const wSum = w0 + w1 + w2;
                attrArr[i * 3] = (s0.r * w0 + (s1 ? s1.r * w1 : 0) + (s2 ? s2.r * w2 : 0)) / wSum;
                attrArr[i * 3 + 1] = (s0.g * w0 + (s1 ? s1.g * w1 : 0) + (s2 ? s2.g * w2 : 0)) / wSum;
                attrArr[i * 3 + 2] = (s0.b * w0 + (s1 ? s1.b * w1 : 0) + (s2 ? s2.b * w2 : 0)) / wSum;
              } else {
                attrArr[i * 3] = avgLinear.r;
                attrArr[i * 3 + 1] = avgLinear.g;
                attrArr[i * 3 + 2] = avgLinear.b;
              }
            }
            headMesh.geometry.setAttribute('aBodyNeckColor', new THREE.BufferAttribute(attrArr, 3));

            return {
              color: avgLinear,
              roughness: skinRough,
              metalness: skinMetal,
              envMapIntensity: rawMat?.envMapIntensity ?? skinEnv,
              sampled: true
            };
          }
        }
      }
    } catch (_) {
      // Fallback cleanly if canvas readback is unavailable
    }
  }

  ensureAttr(fallbackColor.r, fallbackColor.g, fallbackColor.b);
  return {
    color: fallbackColor,
    roughness: skinRough,
    metalness: skinMetal,
    envMapIntensity: rawMat?.envMapIntensity ?? skinEnv,
    sampled: false
  };
}

/**
 * Upgrade a standard/PBR material to MeshPhysicalMaterial preserving textures & skinning flags,
 * then inject crisp jawline cutoff shader for the matte latex green mask and seamless body-matched neck skin.
 */
function buildMaskHeadMaterial(origMat, cfg, headBounds, bodyNeckRef = null) {
  const greenCol = new THREE.Color(cfg.maskGreenColor || '#6fa64a');
  const bodyNeckCol = bodyNeckRef?.color
    ? bodyNeckRef.color.clone()
    : new THREE.Color(cfg.neckSkinColor || '#e5b89e');
  const skinRough = bodyNeckRef?.roughness ?? (cfg.neckSkinRoughness ?? cfg.skinRoughness ?? 0.56);
  const skinMetal = bodyNeckRef?.metalness ?? 0.02;
  const skinEnv = bodyNeckRef?.envMapIntensity ?? 1.0;
  const hasSampledBodyNeck = bodyNeckRef?.sampled ? 1.0 : 0.0;
  const jawCut = cfg.jawCut || {};

  const physMat = new THREE.MeshPhysicalMaterial({
    name: `${origMat?.name || 'Mat_o_head'}_GreenMask`,
    color: new THREE.Color(0xffffff),
    map: origMat?.map || null,
    normalMap: origMat?.normalMap || null,
    normalScale: origMat?.normalScale ? origMat.normalScale.clone() : new THREE.Vector2(1, 1),
    roughnessMap: origMat?.roughnessMap || null,
    aoMap: origMat?.aoMap || null,
    roughness: cfg.maskRoughness ?? 0.70,
    metalness: skinMetal,
    clearcoat: cfg.maskClearcoat ?? 0.02,
    clearcoatRoughness: cfg.maskClearcoatRoughness ?? 0.65,
    specularIntensity: 1.0,
    envMapIntensity: skinEnv,
    sheen: 0.0,
    side: origMat?.side ?? THREE.FrontSide
  });

  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uMaskGreen: { value: greenCol },
    uBodyNeckColor: { value: bodyNeckCol },
    uHasSampledBodyNeck: { value: hasSampledBodyNeck },
    uHasHeadMap: { value: origMat?.map ? 1.0 : 0.0 },
    uMaskRough: { value: cfg.maskRoughness ?? 0.70 },
    uSkinRough: { value: skinRough },
    uSkinMetal: { value: skinMetal },
    uMaskClearcoat: { value: cfg.maskClearcoat ?? 0.02 },
    uMaskSpecular: { value: cfg.maskSpecularIntensity ?? 0.32 },
    uSkinEnvIntensity: { value: skinEnv },
    uMaskEnvIntensity: { value: cfg.maskEnvMapIntensity ?? 0.30 },
    uChinY: { value: jawCut.chinY ?? 0.008 },
    uEarUnderY: { value: jawCut.earUnderY ?? 0.195 },
    uNapeY: { value: jawCut.napeY ?? 0.268 },
    uEdgeSoft: { value: jawCut.edgeSoftness ?? 0.0075 }
  };

  physMat.userData.maskShaderUniforms = uniforms;
  physMat.customProgramCacheKey = () => 'glb-green-rubber-mask-jawcut-v12';

  physMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        attribute vec3 aBodyNeckColor;
        varying vec3 vMaskWorldRestPos;
        varying vec3 vBodyNeckColor;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vBodyNeckColor = aBodyNeckColor;
        // Evaluate mask cutoff from PRE-MORPH vertex position (skinned with same bones)
        // so opening the mouth wide stretches the green latex down with the chin instead of exposing pink skin.
        vec4 mWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 mSkinV = bindMatrix * mWp;
          vec4 mSkinned = vec4(0.0);
          mSkinned += boneMatX * mSkinV * skinWeight.x;
          mSkinned += boneMatY * mSkinV * skinWeight.y;
          mSkinned += boneMatZ * mSkinV * skinWeight.z;
          mSkinned += boneMatW * mSkinV * skinWeight.w;
          mWp = bindMatrixInverse * mSkinned;
        #endif
        #ifdef USE_INSTANCING
          mWp = instanceMatrix * mWp;
        #endif
        mWp = modelMatrix * mWp;
        vMaskWorldRestPos = (uHeadDeltaInv * mWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform vec3 uMaskGreen;
        uniform vec3 uBodyNeckColor;
        uniform float uHasSampledBodyNeck;
        uniform float uHasHeadMap;
        uniform float uMaskRough;
        uniform float uSkinRough;
        uniform float uSkinMetal;
        uniform float uMaskClearcoat;
        uniform float uMaskSpecular;
        uniform float uSkinEnvIntensity;
        uniform float uMaskEnvIntensity;
        uniform float uChinY;
        uniform float uEarUnderY;
        uniform float uNapeY;
        uniform float uEdgeSoft;
        varying vec3 vMaskWorldRestPos;
        varying vec3 vBodyNeckColor;

        float evalGreenMaskFactor(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float nx = abs(p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;

          // Single continuous smooth curve along chin & lower jawline,
          // sweeping smoothly under the ear into the nape.
          float u = clamp((0.50 - nz) / 1.08, 0.0, 1.0);
          float s = smoothstep(0.0, 1.0, u);
          float curve = 1.0 - pow(1.0 - s, 1.55);
          float jawCutY = mix(uChinY, uNapeY, curve);

          // Gentle U-curve continuation at front chin center (x near 0) so bottom edge flows
          // evenly with both jaw sides without any center dip.
          float chinCenterU = exp(-pow(nx / 0.34, 2.0)) * smoothstep(0.10, 0.42, nz);
          jawCutY -= chinCenterU * 0.022;

          // Tiny soft upward notch at bottom center of back nape where the sealed seam meets
          float napeNotchX = exp(-pow(nx / 0.095, 2.0));
          float napeNotchZ = smoothstep(-0.20, -0.52, nz);
          jawCutY += napeNotchX * napeNotchZ * 0.026;

          // Keep protruding ear geometry solidly green without denting the neck line below it
          float earKeep = smoothstep(0.78, 0.93, nx) * smoothstep(-0.24, 0.14, nz) * (1.0 - smoothstep(0.28, 0.62, nz));
          jawCutY -= earKeep * 0.085;

          // Balanced natural feather: smooth latex edge without hard step or wide pink smudge
          return smoothstep(jawCutY - uEdgeSoft, jawCutY + uEdgeSoft, ny);
        }

        // Sealed back-of-head vertical seam (The Mask 1994):
        // returns vec2(seamDepth, seamSlope) for darker-green crease + subtle normal micro-bump
        vec2 evalBackSeam(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float dx = (p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;

          float backZone = smoothstep(-0.18, -0.45, nz);
          // Starts at nape center and rises ~45-50% up the back of the head, fading out smoothly below crown
          float heightEnv = smoothstep(uNapeY - 0.01, uNapeY + 0.04, ny) * (1.0 - smoothstep(0.46, 0.66, ny));
          float env = backZone * heightEnv;

          float groove = exp(-pow(dx / 0.018, 2.0));
          float softShadow = exp(-pow(dx / 0.055, 2.0));
          float seamDepth = env * (groove * 0.72 + softShadow * 0.28);

          // Signed derivative of recessed groove for subtle left/right lip normal shading
          float slopeNorm = dx / 0.028;
          float seamSlope = -slopeNorm * exp(-slopeNorm * slopeNorm) * env;
          return vec2(seamDepth, seamSlope);
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float maskF = evalGreenMaskFactor(vMaskWorldRestPos);
        vec2 backSeamCol = evalBackSeam(vMaskWorldRestPos);
        float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float detail = mix(0.84, 1.12, clamp(luma, 0.0, 1.0));
        vec3 greenRubberRgb = uMaskGreen * detail;
        // Tightly sealed darker-green vertical crease on back of head (never exposes skin)
        greenRubberRgb *= (1.0 - backSeamCol.x * 0.30);
        // Unmasked neck skin uses 100% per-vertex Linear body neck color sampled around the 360-deg seam
        vec3 fallbackHeadSkin = mix(uBodyNeckColor, diffuseColor.rgb, uHasHeadMap);
        vec3 neckSkinRgb = mix(fallbackHeadSkin, vBodyNeckColor, uHasSampledBodyNeck);
        diffuseColor.rgb = mix(neckSkinRgb, greenRubberRgb, maskF);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float maskFRough = evalGreenMaskFactor(vMaskWorldRestPos);
        vec2 backSeamRough = evalBackSeam(vMaskWorldRestPos);
        roughnessFactor = mix(uSkinRough, uMaskRough, maskFRough);
        roughnessFactor = mix(roughnessFactor, 0.88, backSeamRough.x * maskFRough);`
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
        float maskFMetal = evalGreenMaskFactor(vMaskWorldRestPos);
        metalnessFactor = mix(uSkinMetal, 0.0, maskFMetal);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 preMapVertexNormal = normal;
        #include <normal_fragment_maps>
        float maskFNorm = evalGreenMaskFactor(vMaskWorldRestPos);
        // Neutralize o_head normalMap on unmasked neck skin so welded vertex normal matches o_body_cf.001 1:1
        normal = normalize(mix(preMapVertexNormal, normal, maskFNorm));
        vec2 backSeamNorm = evalBackSeam(vMaskWorldRestPos);
        if (abs(backSeamNorm.y) > 0.001 && maskFNorm > 0.05) {
          vec3 seamRightView = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          normal = normalize(normal + seamRightView * (backSeamNorm.y * maskFNorm * 0.28));
        }`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float maskFSpec = evalGreenMaskFactor(vMaskWorldRestPos);
        float specScale = mix(1.0, uMaskSpecular, maskFSpec);
        material.specularColor *= specScale;
        material.specularF90 *= specScale;`
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        #ifdef USE_ENVMAP
          float maskFEnv = evalGreenMaskFactor(vMaskWorldRestPos);
          float envScale = mix(uSkinEnvIntensity, uMaskEnvIntensity, maskFEnv) / max(0.001, uSkinEnvIntensity);
          radiance *= envScale;
          iblIrradiance *= envScale;
        #endif`
      )
      .replace(
        '#include <aomap_fragment>',
        `vec3 preAoIndirectDiff = reflectedLight.indirectDiffuse;
        vec3 preAoIndirectSpec = reflectedLight.indirectSpecular;
        #include <aomap_fragment>
        float maskFAo = evalGreenMaskFactor(vMaskWorldRestPos);
        // Neutralize o_head aoMap on unmasked neck skin so lighting matches o_body_cf.001 cleanly
        reflectedLight.indirectDiffuse = mix(preAoIndirectDiff, reflectedLight.indirectDiffuse, maskFAo);
        reflectedLight.indirectSpecular = mix(preAoIndirectSpec, reflectedLight.indirectSpecular, maskFAo);`
      )
      .replace(
        '#include <clearcoat_roughness_fragment>',
        `#include <clearcoat_roughness_fragment>
        float maskFCc = evalGreenMaskFactor(vMaskWorldRestPos);
        clearcoat *= maskFCc;`
      );
  };

  return physMat;
}

function isPonytailHairMesh(name) {
  const s = (name || '').toLowerCase();
  return s.includes('ponytail') || s.includes('03_01') || s.includes('03_02') || s.includes('_acs') || s.includes('_acc');
}

/**
 * Inject seamless single-piece wood-growth + wood-to-matte-lime-rubber shader onto normal form's o_head.
 * When uWrapProgress == 0, renders 100% identical to original normal skin.
 * NEVER touches kead_after's locked buildMaskHeadMaterial.
 */
function buildNormalHeadTransformMaterial(origMat, cfg, maskMatCfg, headBounds) {
  const greenCol = new THREE.Color(maskMatCfg?.maskGreenColor || '#6fa64a');
  const jawCut = maskMatCfg?.jawCut || {};
  const skinRough = cfg?.skinRoughness ?? 0.56;
  const maskRough = maskMatCfg?.maskRoughness ?? 0.70;

  if (origMat.roughness !== undefined) origMat.roughness = skinRough;
  if (origMat.metalness !== undefined) origMat.metalness = 0.02;

  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uWrapProgress: { value: 0.0 },
    uWoodToRubber: { value: 0.0 },
    uMaskGreen: { value: greenCol },
    uMaskRough: { value: maskRough },
    uSkinRough: { value: skinRough },
    uChinY: { value: jawCut.chinY ?? 0.008 },
    uNapeY: { value: jawCut.napeY ?? 0.268 },
    uEdgeSoft: { value: jawCut.edgeSoftness ?? 0.0075 }
  };

  origMat.userData.normalHeadTxUniforms = uniforms;
  origMat.customProgramCacheKey = () => 'glb-normal-head-woodwrap-v1';

  origMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        varying vec3 vTxHeadRestPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 txWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 txSkinV = bindMatrix * txWp;
          vec4 txSkinned = vec4(0.0);
          txSkinned += boneMatX * txSkinV * skinWeight.x;
          txSkinned += boneMatY * txSkinV * skinWeight.y;
          txSkinned += boneMatZ * txSkinV * skinWeight.z;
          txSkinned += boneMatW * txSkinV * skinWeight.w;
          txWp = bindMatrixInverse * txSkinned;
        #endif
        #ifdef USE_INSTANCING
          txWp = instanceMatrix * txWp;
        #endif
        txWp = modelMatrix * txWp;
        vTxHeadRestPos = (uHeadDeltaInv * txWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uWrapProgress;
        uniform float uWoodToRubber;
        uniform vec3 uMaskGreen;
        uniform float uMaskRough;
        uniform float uSkinRough;
        uniform float uChinY;
        uniform float uNapeY;
        uniform float uEdgeSoft;
        varying vec3 vTxHeadRestPos;

        float evalTxJawFactor(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float nx = abs(p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float u = clamp((0.50 - nz) / 1.08, 0.0, 1.0);
          float s = smoothstep(0.0, 1.0, u);
          float curve = 1.0 - pow(1.0 - s, 1.55);
          float jawCutY = mix(uChinY, uNapeY, curve);
          float chinCenterU = exp(-pow(nx / 0.34, 2.0)) * smoothstep(0.10, 0.42, nz);
          jawCutY -= chinCenterU * 0.022;
          float napeNotchX = exp(-pow(nx / 0.095, 2.0));
          float napeNotchZ = smoothstep(-0.20, -0.52, nz);
          jawCutY += napeNotchX * napeNotchZ * 0.026;
          float earKeep = smoothstep(0.78, 0.93, nx) * smoothstep(-0.24, 0.14, nz) * (1.0 - smoothstep(0.28, 0.62, nz));
          jawCutY -= earKeep * 0.085;
          return smoothstep(jawCutY - uEdgeSoft, jawCutY + uEdgeSoft, ny);
        }

        // Returns vec2(wrapMask, activeRimGlow)
        vec2 evalTxWrap(vec3 p) {
          if (uWrapProgress <= 0.001) return vec2(0.0);
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float nx = abs(p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float jawF = evalTxJawFactor(p);

          // Front face (nz = +1) -> forehead -> temples/ears -> wraps around to back nape seam (nz = -1, nx = 0)
          float frontToBack = clamp((1.0 - nz) * 0.5, 0.0, 1.0);
          float foreheadDelay = clamp((ny - 0.46) / 0.54, 0.0, 1.0) * 0.10;
          float sideSpread = nx * 0.14;
          float backSeamFinal = smoothstep(-0.22, -0.78, nz) * (1.0 - smoothstep(0.0, 0.42, nx)) * 0.09;
          float wrapCoord = clamp(frontToBack * 0.80 + sideSpread + foreheadDelay + backSeamFinal, 0.0, 1.0);

          float edge = uWrapProgress * 1.12 - 0.04;
          float cov = smoothstep(edge + 0.032, edge - 0.022, wrapCoord) * jawF;
          float rim = smoothstep(0.055, 0.0, abs(wrapCoord - edge)) * jawF
            * smoothstep(0.02, 0.14, uWrapProgress)
            * (1.0 - smoothstep(0.92, 1.0, uWrapProgress));
          return vec2(cov, rim);
        }

        float evalTxBackSeam(vec3 p) {
          float ny = (p.y - uHeadMinY) / uHeadHeight;
          float dx = (p.x - uHeadCenterX) / uHeadHalfW;
          float nz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float backZone = smoothstep(-0.18, -0.45, nz);
          float heightEnv = smoothstep(uNapeY - 0.01, uNapeY + 0.04, ny) * (1.0 - smoothstep(0.46, 0.66, ny));
          float groove = exp(-pow(dx / 0.020, 2.0));
          float softShadow = exp(-pow(dx / 0.055, 2.0));
          return backZone * heightEnv * (groove * 0.72 + softShadow * 0.28);
        }

        vec3 evalWoodGrainRgb(vec3 p) {
          float px = (p.x - uHeadCenterX) / uHeadHalfW;
          float py = (p.y - uHeadMinY) / uHeadHeight;
          float pz = (p.z - uHeadCenterZ) / uHeadHalfD;
          float warp = sin(py * 16.0 + pz * 5.0) * 0.35 + sin(py * 34.0) * 0.12;
          float grain = 0.5 + 0.5 * sin((px * 26.0 + warp * 4.0) + pz * 9.0);
          float fine = 0.5 + 0.5 * sin(px * 64.0 + py * 11.0);
          vec3 woodDark = vec3(0.11, 0.055, 0.022);
          vec3 woodMid  = vec3(0.24, 0.135, 0.062);
          vec3 woodHi   = vec3(0.36, 0.220, 0.105);
          vec3 col = mix(woodDark, woodMid, smoothstep(0.18, 0.78, grain));
          col = mix(col, woodHi, fine * 0.24);
          return col;
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        if (uWrapProgress > 0.001) {
          vec2 txW = evalTxWrap(vTxHeadRestPos);
          float seamD = evalTxBackSeam(vTxHeadRestPos);
          float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          float detail = mix(0.84, 1.12, clamp(luma, 0.0, 1.0));
          vec3 woodRgb = evalWoodGrainRgb(vTxHeadRestPos) * mix(0.82, 1.10, clamp(luma, 0.0, 1.0));
          woodRgb *= (1.0 - seamD * 0.42);
          vec3 rubberRgb = uMaskGreen * detail * (1.0 - seamD * 0.30);
          vec3 activeMaskRgb = mix(woodRgb, rubberRgb, smoothstep(0.0, 1.0, uWoodToRubber));
          diffuseColor.rgb = mix(diffuseColor.rgb, activeMaskRgb, txW.x);
          diffuseColor.rgb += vec3(0.24, 0.85, 0.18) * txW.y * 0.65;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (uWrapProgress > 0.001) {
          vec2 txWR = evalTxWrap(vTxHeadRestPos);
          float targetMaskR = mix(0.66, uMaskRough, uWoodToRubber);
          roughnessFactor = mix(uSkinRough, targetMaskR, txWR.x);
        }`
      );
  };

  origMat.needsUpdate = true;
  return origMat;
}

/**
 * Inject progressive hair recede/fade shader onto normal form's hair meshes so hair smoothly
 * tucks & fades beneath the advancing wooden mask without rigid clipping, while ponytails fade softly.
 */
function applyNormalHairTransformShader(mat, headBounds, isPonytail) {
  const uniforms = {
    uHeadDeltaInv: { value: new THREE.Matrix4() },
    uHeadMinY: { value: headBounds.minY },
    uHeadHeight: { value: Math.max(0.05, headBounds.height) },
    uHeadCenterX: { value: headBounds.centerX },
    uHeadHalfW: { value: Math.max(0.03, headBounds.halfW) },
    uHeadCenterZ: { value: headBounds.centerZ },
    uHeadHalfD: { value: Math.max(0.03, headBounds.halfD) },
    uHairWrapProgress: { value: 0.0 },
    uPonytailFade: { value: 1.0 },
    uIsPonytail: { value: isPonytail ? 1.0 : 0.0 }
  };

  mat.userData.normalHairTxUniforms = uniforms;
  mat.customProgramCacheKey = () => (isPonytail ? 'glb-normal-hair-ponytail-tx-v1' : 'glb-normal-hair-scalp-tx-v1');

  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uHairWrapProgress;
        uniform float uIsPonytail;
        varying vec3 vHairTxRestPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        // Use pre-skinned position (matching buildNormalHeadTransformMaterial) so hair rest coords NEVER double-skin!
        vec4 hTxWp = vec4(position, 1.0);
        #ifdef USE_SKINNING
          vec4 hSkinV = bindMatrix * hTxWp;
          vec4 hSkinned = vec4(0.0);
          hSkinned += boneMatX * hSkinV * skinWeight.x;
          hSkinned += boneMatY * hSkinV * skinWeight.y;
          hSkinned += boneMatZ * hSkinV * skinWeight.z;
          hSkinned += boneMatW * hSkinV * skinWeight.w;
          hTxWp = bindMatrixInverse * hSkinned;
        #endif
        #ifdef USE_INSTANCING
          hTxWp = instanceMatrix * hTxWp;
        #endif
        hTxWp = modelMatrix * hTxWp;
        vHairTxRestPos = (uHeadDeltaInv * hTxWp).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHeadMinY;
        uniform float uHeadHeight;
        uniform float uHeadCenterX;
        uniform float uHeadHalfW;
        uniform float uHeadCenterZ;
        uniform float uHeadHalfD;
        uniform float uHairWrapProgress;
        uniform float uPonytailFade;
        uniform float uIsPonytail;
        varying vec3 vHairTxRestPos;`
      )
      .replace(
        '#include <alphatest_fragment>',
        `if (uIsPonytail > 0.5) {
          diffuseColor.a *= uPonytailFade;
          if (uPonytailFade < 0.015) discard;
        } else if (uHairWrapProgress > 0.005) {
          float hNy = (vHairTxRestPos.y - uHeadMinY) / uHeadHeight;
          float hNx = abs(vHairTxRestPos.x - uHeadCenterX) / uHeadHalfW;
          float hNz = (vHairTxRestPos.z - uHeadCenterZ) / uHeadHalfD;
          float hFrontToBack = clamp((1.0 - hNz) * 0.5, 0.0, 1.0);
          float hForehead = clamp((hNy - 0.46) / 0.54, 0.0, 1.0) * 0.10;
          float hBackSeam = smoothstep(-0.22, -0.78, hNz) * (1.0 - smoothstep(0.0, 0.42, hNx)) * 0.09;
          float hCoord = clamp(hFrontToBack * 0.80 + hNx * 0.14 + hForehead + hBackSeam, 0.0, 1.0);
          // Slightly lead the wood edge (+0.045) so bangs & scalp hair are cleanly swallowed under wood with zero poke-through
          float hEdge = uHairWrapProgress * 1.14 + 0.045;
          if (hCoord < hEdge) discard;
          float keepHair = smoothstep(hEdge, hEdge + 0.045, hCoord);
          keepHair *= (1.0 - smoothstep(0.92, 1.0, uHairWrapProgress));
          diffuseColor.a *= keepHair;
          if (keepHair < 0.05) discard;
        }
        #include <alphatest_fragment>`
      );
  };

  mat.needsUpdate = true;
  return uniforms;
}

/**
 * Tune all materials on a loaded GLB form ('normal' or 'mask').
 * Returns a controller object for per-frame shader head-matrix updates, transform shaders & Inspect toggles.
 */
export function tuneModelMaterials(modelRoot, rigAdapter, formKey, charConfig) {
  const matCfg = charConfig?.materials?.[formKey] || {};
  const maskMatCfg = charConfig?.materials?.mask || {};
  const hairMeshes = [];
  const eyeMeshes = [];
  const glassesMeshes = [];
  const eyelashMeshes = [];
  const allMeshes = [];
  const originalMaterials = new Map();
  const baseMatFlags = new Map();
  let maskHeadShader = null;
  let normalHeadTxShader = null;
  const normalHairTxShaders = [];
  const normalEyeShaders = [];

  modelRoot.updateMatrixWorld(true);

  // Measure o_head rest world bounds for accurate normalized jawline cut
  let headBounds = {
    minY: 1.43,
    height: 0.21,
    centerX: 0,
    halfW: 0.075,
    centerZ: 0,
    halfD: 0.085
  };
  if (rigAdapter.headMesh) {
    computeAccurateMeshWorldBox(rigAdapter.headMesh, _box);
    if (!_box.isEmpty()) {
      _box.getSize(_size);
      _box.getCenter(_center);
      headBounds = {
        minY: _box.min.y,
        height: Math.max(0.06, _size.y),
        centerX: _center.x,
        halfW: Math.max(0.03, _size.x * 0.5),
        centerZ: _center.z,
        halfD: Math.max(0.03, _size.z * 0.5)
      };
    }
  }

  // Snapshot head bone rest world transform so mask shader tracks head rotation cleanly
  const headBone = rigAdapter.bones.head || null;
  const restHeadBonePos = new THREE.Vector3();
  const restHeadBoneQuat = new THREE.Quaternion();
  if (headBone) {
    headBone.getWorldPosition(restHeadBonePos);
    headBone.getWorldQuaternion(restHeadBoneQuat);
    _restHeadQuatInv.copy(restHeadBoneQuat).invert();
  }

  // Pre-pass for mask form: weld o_head <-> o_body_cf.001 neck seam normals & sample exact body neck color
  let bodyNeckRef = null;
  if (formKey === 'mask') {
    let headMeshForSeam = rigAdapter.headMesh || null;
    let bodyMeshForSeam = null;
    modelRoot.traverse((obj) => {
      if (!obj.isMesh) return;
      const n = obj.name || '';
      if (!headMeshForSeam && isHeadMesh(n, '')) headMeshForSeam = obj;
      if (!bodyMeshForSeam && isBodySkinMesh(n, '')) bodyMeshForSeam = obj;
    });
    const seamInfo = weldHeadBodyNeckSeamNormals(headMeshForSeam, bodyMeshForSeam);
    bodyNeckRef = sampleAndBakePerVertexBodyNeckColor(headMeshForSeam, bodyMeshForSeam, matCfg, seamInfo);
  }

  modelRoot.traverse((obj) => {
    if (!obj.isMesh) return;
    allMeshes.push(obj);

    const meshName = obj.name || '';
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const tunedMats = mats.map((m) => {
      if (!m) return m;
      const matName = m.name || '';
      const cloned = m.clone();

      // 1. Hair tuning (both forms)
      if (isHairMesh(meshName, matName)) {
        hairMeshes.push(obj);
        const hairHex = matCfg.hairColor || (formKey === 'mask' ? '#140d09' : '#1e130d');
        cloned.color = new THREE.Color(hairHex);
        if (cloned.roughness !== undefined) cloned.roughness = matCfg.hairRoughness ?? 0.60;
        if (cloned.metalness !== undefined) cloned.metalness = 0.05;
        cloned.side = THREE.DoubleSide;
        cloned.alphaTest = 0.35;
        cloned.transparent = false;
        cloned.depthWrite = true;
        if (formKey === 'normal') {
          const hUni = applyNormalHairTransformShader(cloned, headBounds, isPonytailHairMesh(meshName));
          normalHairTxShaders.push({ mesh: obj, mat: cloned, uniforms: hUni, isPonytail: isPonytailHairMesh(meshName) });
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // Zero any stuck eyelid/blink morph targets on head/eye meshes (never touches Barefoot_Flat)
      if (Array.isArray(obj.morphTargetInfluences) && obj.morphTargetInfluences.length > 0) {
        const bfIdx = obj.morphTargetDictionary?.Barefoot_Flat;
        for (let mi = 0; mi < obj.morphTargetInfluences.length; mi++) {
          if (mi === bfIdx) continue;
          obj.morphTargetInfluences[mi] = 0;
        }
      }

      // 2. Eyelashes (hidden in mask form for authentic The Mask 1994 look, preserved in scene for morph targets)
      if (isEyelashMesh(meshName, matName)) {
        if (formKey === 'mask') {
          obj.visible = false;
        } else {
          eyeMeshes.push(obj);
          eyelashMeshes.push(obj);
        }
        cloned.alphaTest = matCfg.eyelashAlphaTest ?? 0.34;
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.side = THREE.DoubleSide;
        obj.renderOrder = 3;
        cloned.needsUpdate = true;
        return cloned;
      }

      // 3. Eyes / Iris
      if (isEyeIrisMesh(meshName, matName)) {
        eyeMeshes.push(obj);
        const lowerEye = meshName.toLowerCase();
        if (formKey === 'mask') {
          // Keep white multiplier when GLB carries its own eye texture (white sclera + red iris)
          // so sclera never turns red; only tint red if the eye mesh has no texture map.
          cloned.color = cloned.map
            ? new THREE.Color(0xffffff)
            : new THREE.Color(matCfg.irisColor || '#e61919');
          if (cloned.roughness !== undefined) cloned.roughness = matCfg.irisRoughness ?? 0.08;
          if (cloned.metalness !== undefined) cloned.metalness = 0.04;
          cloned.envMapIntensity = 1.25;
          cloned.transparent = false;
          cloned.depthWrite = true;
          obj.renderOrder = 1;
        } else if (lowerEye.includes('lacrimal')) {
          // Tear-line highlight only — never obscure iris/pupil behind it
          cloned.transparent = true;
          cloned.opacity = 0.25;
          cloned.depthWrite = false;
          obj.renderOrder = 2;
        } else {
          // Normal form o_eyebase_L/R: synthesize crisp dark-brown iris + black pupil + twin catchlights
          // mapped back into rest eyeball space via uHeadDeltaInv so iris tracks real cf_J_Head rotations
          // + uEyeRedMix (0 -> 1) for seamless Slow Morph red-eye transition
          const eyeBox = computeAccurateMeshWorldBox(obj, new THREE.Box3());
          const eyeCenter = new THREE.Vector3();
          const eyeSize = new THREE.Vector3();
          if (!eyeBox.isEmpty()) {
            eyeBox.getCenter(eyeCenter);
            eyeBox.getSize(eyeSize);
          }
          const eyeHalfW = Math.max(0.006, eyeSize.x * 0.5);
          const eyeHalfH = Math.max(0.005, eyeSize.y * 0.5);

          const eyeMat = new THREE.MeshPhysicalMaterial({
            name: `${matName}_NaturalIris`,
            color: new THREE.Color(0xffffff),
            roughness: 0.10,
            metalness: 0.02,
            clearcoat: 0.90,
            clearcoatRoughness: 0.06,
            transparent: false,
            depthWrite: true
          });
          const eyeUniforms = {
            uHeadDeltaInv: { value: new THREE.Matrix4() },
            uEyeCenter: { value: eyeCenter },
            uEyeHalfSize: { value: new THREE.Vector2(eyeHalfW, eyeHalfH) },
            uEyeRedMix: { value: 0.0 }
          };
          normalEyeShaders.push(eyeUniforms);
          eyeMat.customProgramCacheKey = () => 'glb-normal-natural-iris-v3';
          eyeMat.onBeforeCompile = (shader) => {
            Object.assign(shader.uniforms, eyeUniforms);
            shader.vertexShader = shader.vertexShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform mat4 uHeadDeltaInv;
                varying vec3 vEyeWorldPos;`
              )
              .replace(
                '#include <worldpos_vertex>',
                `#include <worldpos_vertex>
                vec4 eyeWp = modelMatrix * vec4(transformed, 1.0);
                vEyeWorldPos = (uHeadDeltaInv * eyeWp).xyz;`
              );
            shader.fragmentShader = shader.fragmentShader
              .replace(
                '#include <common>',
                `#include <common>
                uniform vec3 uEyeCenter;
                uniform vec2 uEyeHalfSize;
                uniform float uEyeRedMix;
                varying vec3 vEyeWorldPos;`
              )
              .replace(
                '#include <color_fragment>',
                `#include <color_fragment>
                vec2 ep = (vEyeWorldPos.xy - uEyeCenter.xy) / uEyeHalfSize;
                float r = length(vec2(ep.x * 0.92, ep.y * 1.08));
                float pupilF = 1.0 - smoothstep(0.20, 0.25, r);
                float irisF = 1.0 - smoothstep(0.49, 0.55, r);
                float limbalF = smoothstep(0.40, 0.50, r) * irisF;
                float upperShade = smoothstep(0.10, 0.85, ep.y);

                vec3 scleraCol = mix(vec3(0.95, 0.93, 0.91), vec3(0.76, 0.72, 0.72), upperShade * 0.48);
                vec3 irisInner = mix(vec3(0.38, 0.22, 0.12), vec3(0.92, 0.09, 0.09), uEyeRedMix);
                vec3 irisOuter = mix(vec3(0.18, 0.10, 0.06), vec3(0.54, 0.03, 0.03), uEyeRedMix);
                vec3 irisCol = mix(irisInner, irisOuter, smoothstep(0.20, 0.48, r));
                irisCol = mix(irisCol, vec3(0.08, 0.05, 0.04), limbalF * 0.75);
                vec3 eyeCol = mix(scleraCol, irisCol, irisF);
                eyeCol = mix(eyeCol, vec3(0.03, 0.025, 0.025), pupilF);

                // Twin crisp white catchlights
                float hl1 = 1.0 - smoothstep(0.05, 0.11, length(ep - vec2(0.15, 0.18)));
                float hl2 = 1.0 - smoothstep(0.03, 0.07, length(ep - vec2(-0.14, -0.10)));
                eyeCol = mix(eyeCol, vec3(1.0), clamp(hl1 * 0.92 + hl2 * 0.45, 0.0, 1.0));
                diffuseColor.rgb = eyeCol;`
              );
          };
          obj.renderOrder = 1;
          return eyeMat;
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // 4. Glasses (Normal form — lens strictly renders AFTER eyes & lashes with depthWrite: false)
      if (isGlassesMesh(meshName, matName)) {
        glassesMeshes.push(obj);
        if (isGlassesLensMesh(obj, meshName, matName)) {
          cloned.color = new THREE.Color(matCfg.glassesLensColor || '#eef6ff');
          cloned.opacity = matCfg.glassesLensOpacity ?? 0.18;
          cloned.transparent = true;
          cloned.depthWrite = false;
          if (cloned.roughness !== undefined) cloned.roughness = 0.06;
          if (cloned.metalness !== undefined) cloned.metalness = 0.1;
          obj.renderOrder = 6;
        } else {
          cloned.color = new THREE.Color(matCfg.glassesFrameColor || '#23262e');
          cloned.opacity = 1.0;
          cloned.transparent = false;
          cloned.depthWrite = true;
          if (cloned.roughness !== undefined) cloned.roughness = 0.32;
          if (cloned.metalness !== undefined) cloned.metalness = 0.45;
          obj.renderOrder = 5;
        }
        cloned.needsUpdate = true;
        return cloned;
      }

      // 5. Stockings / Pantyhose (prevent black edge artifacts & z-fighting; DQS matches body skin 1:1)
      if (isStockingMesh(meshName, matName)) {
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.alphaTest = matCfg.stockingAlphaTest ?? 0.02;
        cloned.polygonOffset = true;
        cloned.polygonOffsetFactor = -1;
        cloned.polygonOffsetUnits = -1;
        if (cloned.roughness !== undefined) cloned.roughness = 0.38;
        obj.renderOrder = 2;
        if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned);
        cloned.needsUpdate = true;
        return cloned;
      }

      // 6. Head (Mask form gets locked Physical Matte Latex; Normal form gets wood-wrap transform shader)
      if (isHeadMesh(meshName, matName)) {
        if (formKey === 'mask') {
          const maskPhys = buildMaskHeadMaterial(cloned, matCfg, headBounds, bodyNeckRef);
          maskHeadShader = maskPhys.userData.maskShaderUniforms;
          return maskPhys;
        } else {
          const normHeadMat = buildNormalHeadTransformMaterial(cloned, matCfg, maskMatCfg, headBounds);
          normalHeadTxShader = normHeadMat.userData.normalHeadTxUniforms;
          return normHeadMat;
        }
      }

      // 7. Body skin (Dual-Quaternion Skinning preserves elbow/shoulder/knee/wrist volume natively!)
      if (isBodySkinMesh(meshName, matName)) {
        if (cloned.roughness !== undefined) cloned.roughness = matCfg.skinRoughness ?? 0.56;
        if (cloned.metalness !== undefined) cloned.metalness = 0.02;
        if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned);
        cloned.needsUpdate = true;
        return cloned;
      }

      // Default PBR polish (apply DQS to skinned clothing sleeves/gloves/shorts so garments follow skin 1:1)
      if (obj.isSkinnedMesh) applyDualQuaternionSkinning(cloned);
      cloned.needsUpdate = true;
      return cloned;
    });

    obj.material = Array.isArray(obj.material) ? tunedMats : tunedMats[0];
    originalMaterials.set(obj, obj.material);

    const finalMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const fm of finalMats) {
      if (!fm) continue;
      baseMatFlags.set(fm, {
        transparent: !!fm.transparent,
        depthWrite: fm.depthWrite !== false,
        opacity: fm.opacity ?? 1.0,
        alphaTest: fm.alphaTest ?? 0
      });
    }
  });

  // Shared clay material for Inspect Clay Mode (with DQS so Clay inspection matches live skinning)
  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8bdc6,
    roughness: 0.82,
    metalness: 0.02
  });
  applyDualQuaternionSkinning(clayMaterial);

  const hairMeshSet = new Set(hairMeshes);
  const glassesMeshSet = new Set(glassesMeshes);
  const eyelashMeshSet = new Set(eyelashMeshes);
  let inspectHideHairFlag = false;
  let inspectHideEyesFlag = false;

  function updateFrame() {
    if (!maskHeadShader && !normalHeadTxShader && normalEyeShaders.length === 0 && normalHairTxShaders.length === 0) return;
    if (headBone) {
      modelRoot.updateMatrixWorld(true);
      headBone.getWorldPosition(_headPos);
      headBone.getWorldQuaternion(_headQuat);
      // Compute inverse delta from animated head bone back to rest head world space
      _deltaQuat.copy(_headQuat).multiply(_restHeadQuatInv);
      _tmpMatA.makeTranslation(-_headPos.x, -_headPos.y, -_headPos.z);
      _tmpMatB.makeRotationFromQuaternion(_deltaQuat.invert());
      _invDeltaMatrix.makeTranslation(restHeadBonePos.x, restHeadBonePos.y, restHeadBonePos.z);
      _invDeltaMatrix.multiply(_tmpMatB).multiply(_tmpMatA);
      if (maskHeadShader) maskHeadShader.uHeadDeltaInv.value.copy(_invDeltaMatrix);
      if (normalHeadTxShader) normalHeadTxShader.uHeadDeltaInv.value.copy(_invDeltaMatrix);
      for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.copy(_invDeltaMatrix);
      for (const hairE of normalHairTxShaders) hairE.uniforms.uHeadDeltaInv.value.copy(_invDeltaMatrix);
    } else {
      if (maskHeadShader) maskHeadShader.uHeadDeltaInv.value.identity();
      if (normalHeadTxShader) normalHeadTxShader.uHeadDeltaInv.value.identity();
      for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.identity();
      for (const hairE of normalHairTxShaders) hairE.uniforms.uHeadDeltaInv.value.identity();
    }
  }

  function applyMeshAlpha(mesh, alphaScale) {
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const fading = alphaScale < 0.995;
    for (const m of mats) {
      if (!m) continue;
      const base = baseMatFlags.get(m);
      if (!base) continue;
      if (fading) {
        m.transparent = true;
        m.depthWrite = alphaScale > 0.72 ? base.depthWrite : false;
        m.opacity = base.opacity * Math.max(0, Math.min(1, alphaScale));
      } else {
        m.transparent = base.transparent;
        m.depthWrite = base.depthWrite;
        m.opacity = base.opacity;
      }
    }
  }

  /**
   * Apply or clear Three.js local clipping planes on EVERY child mesh & material
   * (including o_head, o_eyebase_L/R, o_tooth, o_tang, hair, clothing, shoes)
   * so solid top-to-bottom transformation wipe never leaks eyes or parts.
   */
  function setClippingPlanes(planes) {
    const activePlanes = (Array.isArray(planes) && planes.length > 0) ? planes : null;
    const hasClip = !!activePlanes;
    for (const m of allMeshes) {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        mat.clippingPlanes = activePlanes;
        mat.clipShadows = hasClip;
      }
    }
    clayMaterial.clippingPlanes = activePlanes;
  }

  /**
   * Drive transformation visual effects (wood growth wrap, wood->rubber, red eyes,
   * hair recede/ponytail fade, glasses/eyelash hide). Whole-body meshes stay 100% opaque!
   */
  function setTransformState({
    wrapProgress = 0,
    woodToRubber = 0,
    eyeRedMix = 0,
    ponytailFade = 1,
    glassesAlpha = 1,
    eyelashAlpha = 1
  } = {}) {
    if (normalHeadTxShader) {
      normalHeadTxShader.uWrapProgress.value = wrapProgress;
      normalHeadTxShader.uWoodToRubber.value = woodToRubber;
    }
    for (const eyeU of normalEyeShaders) {
      eyeU.uEyeRedMix.value = eyeRedMix;
    }
    for (const hairE of normalHairTxShaders) {
      hairE.uniforms.uHairWrapProgress.value = wrapProgress;
      hairE.uniforms.uPonytailFade.value = ponytailFade;
      const base = baseMatFlags.get(hairE.mat);
      if (hairE.isPonytail) {
        if (ponytailFade < 0.995) {
          hairE.mat.transparent = true;
          hairE.mat.depthWrite = false;
          hairE.mat.alphaTest = 0.02;
        } else if (base) {
          hairE.mat.transparent = base.transparent;
          hairE.mat.depthWrite = base.depthWrite;
          hairE.mat.alphaTest = base.alphaTest;
        }
      }
      if (!inspectHideHairFlag) {
        const shouldHide = (hairE.isPonytail && ponytailFade <= 0.015) || (!hairE.isPonytail && wrapProgress >= 0.995);
        hairE.mesh.visible = !shouldHide;
      }
    }

    if (formKey === 'normal') {
      for (const gm of glassesMeshes) {
        if (gm.userData._txGlassesSavedVis === undefined) {
          gm.userData._txGlassesSavedVis = gm.visible;
        }
        const visAllowed = gm.userData._txGlassesSavedVis !== false;
        if (!visAllowed) continue;
        gm.visible = glassesAlpha > 0.02;
        applyMeshAlpha(gm, glassesAlpha);
      }
      for (const em of eyelashMeshes) {
        if (!inspectHideEyesFlag) {
          em.visible = eyelashAlpha > 0.02;
        }
        applyMeshAlpha(em, eyelashAlpha);
      }
    }
  }

  function resetTransformState() {
    setClippingPlanes(null);
    if (normalHeadTxShader) {
      normalHeadTxShader.uWrapProgress.value = 0;
      normalHeadTxShader.uWoodToRubber.value = 0;
    }
    for (const eyeU of normalEyeShaders) {
      eyeU.uEyeRedMix.value = 0;
    }
    for (const hairE of normalHairTxShaders) {
      hairE.uniforms.uHairWrapProgress.value = 0;
      hairE.uniforms.uPonytailFade.value = 1;
      const base = baseMatFlags.get(hairE.mat);
      if (base) {
        hairE.mat.transparent = base.transparent;
        hairE.mat.depthWrite = base.depthWrite;
        hairE.mat.opacity = base.opacity;
        hairE.mat.alphaTest = base.alphaTest;
      }
      hairE.mesh.visible = !inspectHideHairFlag;
    }
    for (const gm of glassesMeshes) {
      if (gm.userData._txGlassesSavedVis !== undefined) {
        gm.visible = gm.userData._txGlassesSavedVis;
        delete gm.userData._txGlassesSavedVis;
      }
      applyMeshAlpha(gm, 1);
    }
    for (const em of eyelashMeshes) {
      em.visible = !inspectHideEyesFlag;
      applyMeshAlpha(em, 1);
    }
    for (const m of allMeshes) {
      if (formKey === 'mask' && isEyelashMesh(m.name || '', '')) {
        m.visible = false;
        continue;
      }
      if (hairMeshSet.has(m)) {
        m.visible = !inspectHideHairFlag;
      }
      applyMeshAlpha(m, 1);
    }
  }

  function setHairHidden(hidden) {
    inspectHideHairFlag = !!hidden;
    for (const m of hairMeshes) {
      m.visible = !hidden;
    }
  }

  function setEyesHidden(hidden) {
    inspectHideEyesFlag = !!hidden;
    for (const m of eyeMeshes) {
      m.visible = !hidden;
    }
  }

  function setClayMode(enabled) {
    for (const m of allMeshes) {
      m.material = enabled ? clayMaterial : originalMaterials.get(m);
    }
  }

  return {
    hairMeshes,
    eyeMeshes,
    glassesMeshes,
    headBounds,
    updateFrame,
    setClippingPlanes,
    setTransformState,
    resetTransformState,
    setHairHidden,
    setEyesHidden,
    setClayMode
  };
}
