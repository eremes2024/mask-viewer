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

/**
 * Upgrade a standard/PBR material to MeshPhysicalMaterial preserving textures & skinning flags,
 * then inject crisp jawline cutoff shader for the glossy lime-green rubber mask.
 */
function buildMaskHeadMaterial(origMat, cfg, headBounds) {
  const greenCol = new THREE.Color(cfg.maskGreenColor || '#6fa64a');
  const skinCol = new THREE.Color(cfg.neckSkinColor || '#e5b89e');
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
    metalness: 0.0,
    clearcoat: cfg.maskClearcoat ?? 0.02,
    clearcoatRoughness: cfg.maskClearcoatRoughness ?? 0.65,
    specularIntensity: cfg.maskSpecularIntensity ?? 0.32,
    envMapIntensity: 1.0,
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
    uNeckSkin: { value: skinCol },
    uHasHeadMap: { value: origMat?.map ? 1.0 : 0.0 },
    uMaskRough: { value: cfg.maskRoughness ?? 0.70 },
    uSkinRough: { value: cfg.neckSkinRoughness ?? cfg.skinRoughness ?? 0.56 },
    uMaskClearcoat: { value: cfg.maskClearcoat ?? 0.02 },
    uMaskEnvIntensity: { value: cfg.maskEnvMapIntensity ?? 0.30 },
    uChinY: { value: jawCut.chinY ?? 0.008 },
    uEarUnderY: { value: jawCut.earUnderY ?? 0.195 },
    uNapeY: { value: jawCut.napeY ?? 0.268 },
    uEdgeSoft: { value: jawCut.edgeSoftness ?? 0.0075 }
  };

  physMat.userData.maskShaderUniforms = uniforms;
  physMat.customProgramCacheKey = () => 'glb-green-rubber-mask-jawcut-v10';

  physMat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform mat4 uHeadDeltaInv;
        varying vec3 vMaskWorldRestPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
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
        uniform vec3 uNeckSkin;
        uniform float uHasHeadMap;
        uniform float uMaskRough;
        uniform float uSkinRough;
        uniform float uMaskClearcoat;
        uniform float uMaskEnvIntensity;
        uniform float uChinY;
        uniform float uEarUnderY;
        uniform float uNapeY;
        uniform float uEdgeSoft;
        varying vec3 vMaskWorldRestPos;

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
        // Color-balance unmasked upper-neck skin on o_head (pinker/darker) to match warm cream o_body_cf.001
        float luma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
        float detail = mix(0.84, 1.12, clamp(luma, 0.0, 1.0));
        vec3 greenRubberRgb = uMaskGreen * detail;
        // Tightly sealed darker-green vertical crease on back of head (never exposes skin)
        greenRubberRgb *= (1.0 - backSeamCol.x * 0.30);
        vec3 fallbackNeckRgb = uNeckSkin * mix(0.88, 1.08, clamp(luma, 0.0, 1.0));
        vec3 rawHeadSkinRgb = mix(fallbackNeckRgb, diffuseColor.rgb, uHasHeadMap);
        // Warm cream lift matching o_body_cf.001 neck tone seamlessly
        vec3 neckSkinRgb = min(rawHeadSkinRgb * vec3(1.08, 1.24, 1.15), vec3(1.0));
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
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        float maskFNorm = evalGreenMaskFactor(vMaskWorldRestPos);
        vec2 backSeamNorm = evalBackSeam(vMaskWorldRestPos);
        if (abs(backSeamNorm.y) > 0.001 && maskFNorm > 0.05) {
          vec3 seamRightView = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
          normal = normalize(normal + seamRightView * (backSeamNorm.y * maskFNorm * 0.28));
        }`
      )
      .replace(
        '#include <lights_fragment_maps>',
        `#include <lights_fragment_maps>
        #ifdef USE_ENVMAP
          float maskFEnv = evalGreenMaskFactor(vMaskWorldRestPos);
          float envScale = mix(1.0, uMaskEnvIntensity, maskFEnv);
          radiance *= envScale;
          iblIrradiance *= envScale;
        #endif`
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

/**
 * Tune all materials on a loaded GLB form ('normal' or 'mask').
 * Returns a controller object for per-frame shader head-matrix updates & Inspect toggles.
 */
export function tuneModelMaterials(modelRoot, rigAdapter, formKey, charConfig) {
  const matCfg = charConfig?.materials?.[formKey] || {};
  const hairMeshes = [];
  const eyeMeshes = [];
  const allMeshes = [];
  const originalMaterials = new Map();
  let maskHeadShader = null;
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
            uEyeHalfSize: { value: new THREE.Vector2(eyeHalfW, eyeHalfH) }
          };
          normalEyeShaders.push(eyeUniforms);
          eyeMat.customProgramCacheKey = () => 'glb-normal-natural-iris-v2';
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
                vec3 irisInner = vec3(0.38, 0.22, 0.12);
                vec3 irisOuter = vec3(0.18, 0.10, 0.06);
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

      // 5. Stockings / Pantyhose (prevent black edge artifacts & z-fighting)
      if (isStockingMesh(meshName, matName)) {
        cloned.transparent = true;
        cloned.depthWrite = false;
        cloned.alphaTest = matCfg.stockingAlphaTest ?? 0.02;
        cloned.polygonOffset = true;
        cloned.polygonOffsetFactor = -1;
        cloned.polygonOffsetUnits = -1;
        if (cloned.roughness !== undefined) cloned.roughness = 0.38;
        obj.renderOrder = 2;
        cloned.needsUpdate = true;
        return cloned;
      }

      // 6. Head (Mask form gets Physical Green Rubber + Jawline Cutoff Shader)
      if (isHeadMesh(meshName, matName)) {
        if (formKey === 'mask') {
          const maskPhys = buildMaskHeadMaterial(cloned, matCfg, headBounds);
          maskHeadShader = maskPhys.userData.maskShaderUniforms;
          return maskPhys;
        } else {
          if (cloned.roughness !== undefined) cloned.roughness = matCfg.skinRoughness ?? 0.56;
          if (cloned.metalness !== undefined) cloned.metalness = 0.02;
          cloned.needsUpdate = true;
          return cloned;
        }
      }

      // 7. Body skin
      if (isBodySkinMesh(meshName, matName)) {
        if (cloned.roughness !== undefined) cloned.roughness = matCfg.skinRoughness ?? 0.56;
        if (cloned.metalness !== undefined) cloned.metalness = 0.02;
        cloned.needsUpdate = true;
        return cloned;
      }

      // Default PBR polish
      cloned.needsUpdate = true;
      return cloned;
    });

    obj.material = Array.isArray(obj.material) ? tunedMats : tunedMats[0];
    originalMaterials.set(obj, obj.material);
  });

  // Shared clay material for Inspect Clay Mode
  const clayMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8bdc6,
    roughness: 0.82,
    metalness: 0.02
  });

  function updateFrame() {
    if (!maskHeadShader && normalEyeShaders.length === 0) return;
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
      for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.copy(_invDeltaMatrix);
    } else {
      if (maskHeadShader) maskHeadShader.uHeadDeltaInv.value.identity();
      for (const eyeU of normalEyeShaders) eyeU.uHeadDeltaInv.value.identity();
    }
  }

  function setHairHidden(hidden) {
    for (const m of hairMeshes) {
      m.visible = !hidden;
    }
  }

  function setEyesHidden(hidden) {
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
    headBounds,
    updateFrame,
    setHairHidden,
    setEyesHidden,
    setClayMode
  };
}
