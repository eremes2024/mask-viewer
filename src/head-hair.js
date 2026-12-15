import * as THREE from "three";
import { clamp, smoothstep01, LIPSTICK_PRESETS, KEY_LIGHT_DIR_NORM, weldPeriodicGridNormals } from "./config.js";
import { antiqueWoodTex, realisticTongueTex } from "./textures.js";
import {
  HEAD_MORPH_INDEX,
  HEAD_MORPH_ORDER,
  HEAD_LANDMARKS,
  buildHeadSubdivisionData,
  evalSubdivCraniumSurface,
  evalSubdivCraniumMaxSurface,
  evalSubdivFaceZ as baseEvalSubdivFaceZ,
  createSubdividedHeadGeometry,
  create3DEyelashStripMesh,
  createEyelashMaterial,
  createMorphingEyebrowGroup
} from "./head-geo.js";
import { jawLineCurveFn, evalNeckFoldSpan, evalMaskBorderDist, hermite01 } from "./head-sculpt.js";

export {
  HEAD_MORPH_INDEX,
  HEAD_MORPH_ORDER,
  HEAD_LANDMARKS,
  buildHeadSubdivisionData,
  create3DEyelashStripMesh,
  createEyelashMaterial,
  createMorphingEyebrowGroup
};

// ฟังก์ชันผิวหน้ากากร่วมกันระหว่าง buildAntiqueWoodenMask และ buildCranialMaskShell (แนบกะโหลกกระชับใหม่หนาเพียง ~1.2 มม. ไร้การพองเป็นลูกโป่ง)
function evalCranialShellSurface(nx, ny, nz, target) {
  evalSubdivCraniumMaxSurface(nx, ny, nz, 0.1292, target, true);
  if (nz > 0.25) {
    target.z += 0.0008 * nz;
  }
  return target;
}

function evalMaskFrontRimPhi(ny) {
  return ny >= 0 ? 0.335 : 0.335 - 0.040 * Math.pow(-ny, 1.15);
}

function evalShellNeckFactor(p) {
  const borderD = evalMaskBorderDist(Math.abs(p.x), p.y, p.z);
  return clamp(1.0 - hermite01((borderD + 0.008) / 0.016), 0.0, 1.0);
}

// === 1. เปลือกหน้ากากไม้โบราณ (ใช้สมการผิว UV และช่องตา/ปากเดียวกับ buildCranialMaskShell 100% + ผนังด้านในเว้าหนา 6 มม.) ===
export function buildAntiqueWoodenMask() {
  const group = new THREE.Group();

  const phiSegs = 28;
  const halfThetaSegs = 32;
  const wallThickness = 0.0060;

  const positions = [];
  const basePositions = [];
  const uvs = [];
  const neckFactors = [];
  const wallTypes = []; // 0 = ผิวหน้าด้านนอก, 1 = ผนังเว้าด้านใน, 2 = ขอบด้านข้าง
  const indices = [];

  const tmpOuter = new THREE.Vector3();
  const outerGrids = [];
  const innerGrids = [];

  const pushVertex = (px, py, pz, bx, by, bz, u, v, nf, wallType) => {
    const idx = positions.length / 3;
    positions.push(px, py, pz);
    basePositions.push(bx, by, bz);
    uvs.push(u, v);
    neckFactors.push(nf);
    wallTypes.push(wallType);
    return idx;
  };

  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const side = hIdx === 0 ? -1 : 1;
    const oGrid = [];
    const iGrid = [];

    // คำนวณขอบ frontRimPhi ต่อมุม theta ให้ตรงกับสมการของ buildCranialMaskShell เป๊ะ
    const rimPhiByTheta = [];
    for (let it = 0; it <= halfThetaSegs; it++) {
      const vT = it / halfThetaSegs;
      const theta = vT * Math.PI;
      const cuy = Math.cos(theta);
      let rPhi = 0.335;
      for (let iter = 0; iter < 4; iter++) {
        rPhi = evalMaskFrontRimPhi(Math.sin(rPhi * Math.PI) * cuy);
      }
      rimPhiByTheta.push(rPhi);
    }

    for (let ip = 0; ip <= phiSegs; ip++) {
      const sPhi = ip / phiSegs;
      const oRow = [];
      const iRow = [];

      for (let it = 0; it <= halfThetaSegs; it++) {
        const vT = it / halfThetaSegs;
        const theta = vT * Math.PI;
        const cux = side * Math.sin(theta);
        const cuy = Math.cos(theta);
        const uPhi = sPhi * rimPhiByTheta[it];
        const phi = uPhi * Math.PI;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        const nx = sinP * cux;
        const ny = sinP * cuy;
        const nz = cosP;

        evalCranialShellSurface(nx, ny, nz, tmpOuter);
        const nf = evalShellNeckFactor(tmpOuter);
        const u = 0.5 + side * (0.18 + 0.32 * uPhi) * Math.sin(theta);
        const v = 0.5 + 0.46 * ny;

        // ผิวด้านนอกตรงกับ buildCranialMaskShell 0.000 มม.
        const oIdx = pushVertex(
          tmpOuter.x, tmpOuter.y, tmpOuter.z,
          tmpOuter.x, tmpOuter.y, tmpOuter.z,
          u, v, nf, 0.0
        );

        // ผนังเว้าด้านในหดเข้าด้านใน 6 มม. ตามแนวรัศมีผิว
        const iIdx = pushVertex(
          tmpOuter.x - nx * wallThickness,
          tmpOuter.y - ny * wallThickness,
          tmpOuter.z - nz * wallThickness,
          tmpOuter.x, tmpOuter.y, tmpOuter.z,
          u, v, nf, 1.0
        );

        oRow.push(oIdx);
        iRow.push(iIdx);
      }
      oGrid.push(oRow);
      iGrid.push(iRow);
    }
    outerGrids.push({ side, grid: oGrid });
    innerGrids.push({ side, grid: iGrid });
  }

  // สามเหลี่ยมผิวด้านนอก (หัน normal ออกด้านหน้า +Z)
  for (const { side, grid } of outerGrids) {
    for (let ip = 0; ip < phiSegs; ip++) {
      for (let it = 0; it < halfThetaSegs; it++) {
        const a = grid[ip][it];
        const b = grid[ip][it + 1];
        const c = grid[ip + 1][it];
        const d = grid[ip + 1][it + 1];
        if (side > 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  // สามเหลี่ยมผนังเว้าด้านใน (กลับด้าน winding ให้ normal หันเข้าด้านใน -Z)
  for (const { side, grid } of innerGrids) {
    for (let ip = 0; ip < phiSegs; ip++) {
      for (let it = 0; it < halfThetaSegs; it++) {
        const a = grid[ip][it];
        const b = grid[ip][it + 1];
        const c = grid[ip + 1][it];
        const d = grid[ip + 1][it + 1];
        if (side > 0) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }
  }

  // ปิดขอบด้านข้างรอบวง (เชื่อมขอบนอก ip = phiSegs กับขอบใน ip = phiSegs)
  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const side = outerGrids[hIdx].side;
    const oRim = outerGrids[hIdx].grid[phiSegs];
    const iRim = innerGrids[hIdx].grid[phiSegs];
    const rimOuterVerts = [];
    const rimInnerVerts = [];

    for (let it = 0; it <= halfThetaSegs; it++) {
      const oi = oRim[it];
      const ii = iRim[it];
      rimOuterVerts.push(pushVertex(
        positions[oi * 3], positions[oi * 3 + 1], positions[oi * 3 + 2],
        basePositions[oi * 3], basePositions[oi * 3 + 1], basePositions[oi * 3 + 2],
        uvs[oi * 2], uvs[oi * 2 + 1], neckFactors[oi], 2.0
      ));
      rimInnerVerts.push(pushVertex(
        positions[ii * 3], positions[ii * 3 + 1], positions[ii * 3 + 2],
        basePositions[ii * 3], basePositions[ii * 3 + 1], basePositions[ii * 3 + 2],
        uvs[ii * 2], uvs[ii * 2 + 1], neckFactors[ii], 2.0
      ));
    }

    for (let it = 0; it < halfThetaSegs; it++) {
      const a = rimOuterVerts[it];
      const b = rimOuterVerts[it + 1];
      const c = rimInnerVerts[it];
      const d = rimInnerVerts[it + 1];
      if (side > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('aBasePos', new THREE.Float32BufferAttribute(basePositions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aNeckFactor', new THREE.Float32BufferAttribute(neckFactors, 1));
  geom.setAttribute('aWallType', new THREE.Float32BufferAttribute(wallTypes, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  // พารามิเตอร์วัสดุไม้ตรงกับ shellMat ใน buildCranialMaskShell 100% เพื่อจังหวะส่งต่อไร้รอยต่อ
  const woodMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.0065,
    roughness: 0.86,
    metalness: 0.0,
    clearcoat: 0.0,
    reflectivity: 0.0,
    specularIntensity: 0.0,
    envMapIntensity: 0.24,
    side: THREE.DoubleSide
  });

  woodMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aBasePos;
        attribute float aNeckFactor;
        attribute float aWallType;
        varying vec3 vBasePos;
        varying float vNeckFactor;
        varying float vWallType;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBasePos = aBasePos;
        vNeckFactor = aNeckFactor;
        vWallType = aWallType;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBasePos;
        varying float vNeckFactor;
        varying float vWallType;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // ช่องตาและช่องปากตรงกับ buildCranialMaskShell เป๊ะ 100%
        if (vBasePos.z > 0.045) {
          vec2 eL = vec2((vBasePos.x + 0.0304) / 0.0142, (vBasePos.y - 0.0146) / 0.0066);
          vec2 eR = vec2((vBasePos.x - 0.0304) / 0.0142, (vBasePos.y - 0.0146) / 0.0066);
          if (dot(eL, eL) < 1.0 || dot(eR, eR) < 1.0) discard;
          vec2 mH = vec2(vBasePos.x / 0.0130, (vBasePos.y + 0.0466) / 0.0054);
          if (dot(mH, mH) < 1.0) discard;
        }
        float aaJaw = max(fwidth(vNeckFactor), 0.018);
        float jawMaskGate = 1.0 - smoothstep(0.46 - aaJaw, 0.54 + aaJaw, vNeckFactor);
        if (jawMaskGate < 0.5) discard;

        // ผนังด้านในเว้าแกะสลักเข้มกว่าด้านนอกเล็กน้อย และขอบข้างสีไม้เข้มแบบงานแกะสลักจริง
        if (vWallType > 1.5) {
          diffuseColor.rgb *= 0.72;
        } else if (vWallType > 0.5) {
          diffuseColor.rgb *= 0.60;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        if (vWallType > 0.5) {
          roughnessFactor = 0.92;
        }`
      );
  };
  woodMat.customProgramCacheKey = () => 'antique-wooden-mask-hollow-v2';

  const maskMesh = new THREE.Mesh(geom, woodMat);
  maskMesh.castShadow = true;
  maskMesh.receiveShadow = true;
  group.add(maskMesh);

  // แสงเรืองสีเขียวลึกลับด้านในช่องตา (วางตรงพิกัดช่องตาของหน้ากากโค้งที่ศูนย์กลางศีรษะ)
  const glowEyeMat = new THREE.MeshBasicMaterial({
    color: 0x7dff38,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const glowEyeGeo = new THREE.PlaneGeometry(0.030, 0.0145);
  const glowL = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowL.position.set(-0.0304, 0.0146, 0.1115);
  glowL.rotation.y = -0.22;
  const glowR = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowR.position.set(0.0304, 0.0146, 0.1115);
  glowR.rotation.y = 0.22;
  group.add(glowL, glowR);

  return { group, glowEyeMat };
}

// === 2. ศีรษะและใบหน้ากายวิภาค + SSS + Cranial Shell ===
export function enhanceSkinMaterialWithSSS(mat, sssAmountUniform, cacheTag) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uSssAmount = sssAmountUniform;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uSssAmount;
        uniform vec3 uKeyDirWorld;`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        vec3 sssLightDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float sssNdl = dot(normal, sssLightDir);
        float sssWrap = clamp((sssNdl + 0.44) / 1.44, 0.0, 1.0) - max(sssNdl, 0.0);
        float sssTerm = exp(-(sssNdl + 0.06) * (sssNdl + 0.06) * 10.5);
        vec3 sssWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += sssWarmTint * (0.34 * sssWrap + 0.24 * sssTerm) * uSssAmount;`
      );
  };
  mat.customProgramCacheKey = () => cacheTag;
}

// วัสดุผิวศีรษะและใบหน้า:
// - ร่างปกติ: ผิวหนัง PBR + Fake SSS + Procedural Anatomical AO / Rosy Blush / Roughness Map + รอยสิวธรรมชาติ
// - ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness = 1.0, specular = 0, envMap = 0) + Soft Diffuse + Subtle AO
// - จบคมกริบบริเวณแนวกรามและใต้คาง (Zero Neck Bleed — ลำคอบน bodySkinnedMesh เป็นผิวมนุษย์พร้อม SSS 100%)
export function enhanceFaceMaterialWithPeelAndSSS(mat, faceUniforms, cacheTag) {
  const defaultLipCol = faceUniforms.uLipCol || { value: new THREE.Color(0xdfa298) };
  const defaultLipSheen = faceUniforms.uLipSheenCol || { value: new THREE.Color(0xf2c0b6) };
  const defaultLipReveal = faceUniforms.uLipReveal || { value: 1.0 };
  const defaultLipGloss = faceUniforms.uLipGloss || { value: 0.0 };
  const defaultBlinkL = faceUniforms.uBlinkL || { value: 0.0 };
  const defaultBlinkR = faceUniforms.uBlinkR || { value: 0.0 };
  const defaultHideNormalEyes = faceUniforms.uHideNormalEyes || { value: 0.0 };
  const defaultSocketClayMode = faceUniforms.uSocketClayMode || { value: 0.0 };

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.uniforms.uMaskPeelPhi = faceUniforms.uMaskPeelPhi;
    shader.uniforms.uMouthOpenCut = faceUniforms.uMouthOpenCut;
    shader.uniforms.uBlinkL = defaultBlinkL;
    shader.uniforms.uBlinkR = defaultBlinkR;
    shader.uniforms.uLipReveal = defaultLipReveal;
    shader.uniforms.uLipGloss = defaultLipGloss;
    shader.uniforms.uHideNormalEyes = defaultHideNormalEyes;
    shader.uniforms.uSocketClayMode = defaultSocketClayMode;
    shader.uniforms.uSkinCol = faceUniforms.uSkinCol;
    shader.uniforms.uMaskCol = faceUniforms.uMaskCol;
    shader.uniforms.uLipCol = defaultLipCol;
    shader.uniforms.uLipSheenCol = defaultLipSheen;
    shader.uniforms.uFacialAcneMap = faceUniforms.uFacialAcneMap;
    shader.uniforms.uFaceAnatomyMap = faceUniforms.uFaceAnatomyMap;
    shader.uniforms.uHeadCenterW = faceUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = faceUniforms.uHeadForwardW;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFaceMorph;
        uniform float uBlinkL;
        uniform float uBlinkR;
        attribute vec3 aZone;
        attribute vec3 aHeadLocalPos;
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;
        varying vec3 vBaseFacePos;
        varying vec3 vCurFacePos;
        varying vec3 vZone;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vZone = aZone;
        vBaseFacePos = aHeadLocalPos;
        vFaceLocalPos = aHeadLocalPos;
        vCurFacePos = aHeadLocalPos;`
      )
      .replace(
        '#include <morphtarget_vertex>',
        `#include <morphtarget_vertex>
        if (uFaceMorph > 0.05 && (uBlinkL > 0.01 || uBlinkR > 0.01) && vBaseFacePos.z > 0.060) {
          float bMaskEye = vBaseFacePos.x < 0.0 ? uBlinkL : uBlinkR;
          float axM = abs(vBaseFacePos.x);
          float dxM = (axM - 0.0303) / 0.0155;
          float dyM = (vBaseFacePos.y - 0.0146) / 0.0110;
          float eyeZoneM = exp(-(dxM * dxM + dyM * dyM) * 1.45)
                         * smoothstep(0.0145, 0.0175, axM)
                         * (1.0 - smoothstep(0.0435, 0.0465, axM));
          transformed.z += 0.0085 * eyeZoneM * clamp(bMaskEye, 0.0, 1.0) * smoothstep(0.05, 0.65, uFaceMorph) * 1.090;
        }
        vCurFacePos = vBaseFacePos + (transformed - position) / mix(1.015, 1.090, clamp(uFaceMorph, 0.0, 1.0));`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vFaceWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFaceMorph;
        uniform float uMaskPeelPhi;
        uniform float uMouthOpenCut;
        uniform float uBlinkL;
        uniform float uBlinkR;
        uniform float uLipReveal;
        uniform float uLipGloss;
        uniform float uHideNormalEyes;
        uniform float uSocketClayMode;
        uniform vec3 uSkinCol;
        uniform vec3 uMaskCol;
        uniform vec3 uLipCol;
        uniform vec3 uLipSheenCol;
        uniform sampler2D uFacialAcneMap;
        uniform sampler2D uFaceAnatomyMap;
        uniform vec3 uHeadCenterW;
        uniform vec3 uHeadForwardW;
        uniform vec3 uKeyDirWorld;
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;
        varying vec3 vBaseFacePos;
        varying vec3 vCurFacePos;
        varying vec3 vZone;
        float vLocalMaskFactor;
        float vMaskFrontKeep;
        float vLipMask;
        float vLipVisible;
        float vLipGlossFactor;
        float vLipPlumpBell;
        float vLipPartDepth;
        float vNeckFactor;
        float vAcneRoughBoost;
        float vFaceRoughTarget;
        float vEarCanalMatte;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isMainHeadMesh = smoothstep(0.042, 0.062, length(vBaseFacePos));

        // คำนวณขอบริมฝีปาก Per-Pixel Analytical C2 Cupid's Bow SDF (ซิงก์ 100% กับ evalLipContour ใน src/head-sculpt.js)
        float axLip = abs(vBaseFacePos.x);
        float lipRevealClamped = clamp(uLipReveal, 0.0, 1.0);
        float lipMorphW = clamp(uFaceMorph * lipRevealClamped, 0.0, 1.0);
        float mouthHalfW = mix(0.0226, 0.0258, lipMorphW);
        float uLip = clamp(axLip / mouthHalfW, 0.0, 1.35);
        float cornerLift = mix(0.00035, 0.0011, lipMorphW) * smoothstep(0.44, 1.0, uLip) * exp(-pow((uLip - 0.90) / 0.34, 2.0));
        float mWaveNorm = -0.00045 * exp(-pow(axLip / 0.0038, 2.0)) + 0.00028 * exp(-pow((axLip - 0.0078) / 0.0046, 2.0));
        float yPartBase = mix(-0.0382, -0.0462, clamp(uFaceMorph, 0.0, 1.0));
        float yPart = yPartBase + cornerLift + (1.0 - clamp(uFaceMorph, 0.0, 1.0)) * mWaveNorm;
        float bowDip = mix(0.24, 0.34, lipMorphW);
        float bowLobe = mix(0.22, 0.32, lipMorphW);
        float lobeW = mix(0.0040, 0.0056, lipMorphW);
        float upperExp = mix(1.74, 2.24, lipMorphW);
        float lowerExp = mix(1.92, 2.38, lipMorphW);
        float upperPow = mix(0.84, 0.58, lipMorphW);
        float lowerPow = mix(0.74, 0.56, lipMorphW);
        float uLipC = min(1.0, uLip);
        float upperArch = pow(max(0.0, 1.0 - pow(uLipC, upperExp)), upperPow);
        float lowerArch = pow(max(0.0, 1.0 - pow(uLipC, lowerExp)), lowerPow);
        float upperShape = (1.0 - bowDip * exp(-pow(axLip / 0.0032, 2.0)) + bowLobe * exp(-pow((axLip - mix(0.0048, 0.0066, lipMorphW)) / lobeW, 2.0))) * upperArch;
        float lowerShape = (1.0 + mix(0.11, 0.16, lipMorphW) * exp(-pow((axLip - mix(0.0054, 0.0062, lipMorphW)) / 0.0068, 2.0))) * lowerArch;
        float cupidH = mix(0.0057, 0.0082, lipMorphW) * upperShape;
        float lowerH = mix(0.0074, 0.0102, lipMorphW) * lowerShape;
        float yRelLip = vBaseFacePos.y - yPart;
        float lipFrontGate = smoothstep(0.055, 0.085, vBaseFacePos.z) * isMainHeadMesh;

        // จำกัดการเจาะช่องปากเฉพาะร่องกลางด้านในสุดไม่ตัดแหว่งเนื้อริมฝีปากแดง (ขอบในเชื่อมปลอกเนื้อ Mucosa Collar ปิดทึบ 100%)
        if (uMouthOpenCut > 0.16 && lipFrontGate > 0.5 && vBaseFacePos.z > 0.075) {
          float openW = mix(0.0185, 0.0205, lipMorphW) * smoothstep(0.16, 0.40, uMouthOpenCut);
          if (axLip < openW) {
            float uOpen = axLip / max(0.001, openW);
            float openArch = pow(max(0.0, 1.0 - uOpen * uOpen), 0.72);
            float openUp = mix(0.0022, 0.0046, smoothstep(0.32, 0.95, uMouthOpenCut)) * smoothstep(0.16, 0.42, uMouthOpenCut) * openArch;
            float openLo = mix(0.0034, 0.0072, smoothstep(0.32, 0.95, uMouthOpenCut)) * smoothstep(0.16, 0.42, uMouthOpenCut) * openArch;
            if (yRelLip < openUp && yRelLip > -openLo) discard;
          }
        }

        float dUpper = yRelLip - cupidH;
        float dLower = -lowerH - yRelLip;
        float dSide = axLip - mouthHalfW;
        float cornerSoft = smoothstep(0.78, 1.00, uLip);
        float dLipSDF = max(max(dUpper, dLower), dSide) + 0.0011 * cornerSoft * cornerSoft;
        float aaLip = clamp(fwidth(dLipSDF), 0.00028, 0.00090);
        float naturalSoftEdge = (1.0 - lipMorphW) * (1.0 - smoothstep(0.05, 0.40, uLipGloss));
        float aaLipEff = mix(aaLip, max(aaLip, 0.00145), naturalSoftEdge);
        float xLipBound = 1.0 - smoothstep(mouthHalfW - 0.0004, mouthHalfW + 0.0004, axLip);
        vLipMask = (1.0 - smoothstep(-aaLipEff * 0.85, aaLipEff * 1.25, dLipSDF)) * xLipBound * lipFrontGate;
        vLipPartDepth = exp(-pow(yRelLip / 0.00115, 2.0)) * smoothstep(0.98, 0.16, uLip) * xLipBound;
        float tLipNorm = (yRelLip >= 0.0)
          ? (clamp(yRelLip / max(0.0012, cupidH), 0.0, 1.0) * 2.0 - 1.0)
          : (clamp(-yRelLip / max(0.0012, lowerH), 0.0, 1.0) * 2.0 - 1.0);
        vLipPlumpBell = pow(max(0.0, 1.0 - tLipNorm * tLipNorm), mix(0.78, 0.56, lipMorphW));

        vNeckFactor = clamp(vZone.z, 0.0, 1.0);
        // เส้นขอบหน้ากากยางสีเขียว Per-Pixel C2 เส้นเดียวลาดขึ้นต่อเนื่องตามแนวสันกรามจริง ไร้หน้าผาตัดตรงหน้าหู (ซิงก์ 3 จุด 100%)
        float tJawM = clamp((0.082 - vBaseFacePos.z) / 0.135, 0.0, 1.0);
        float sJawM = pow(tJawM, 0.88);
        float borderYM = -0.0910 + 0.0730 * sJawM;
        float maskBorderDist = vBaseFacePos.y - borderYM;
        float aaBorder = max(fwidth(maskBorderDist), 0.0007);
        // ใบหู (isMainHeadMesh < 0.5) รับเนื้อยางสีเขียวเต็ม 100% ส่วนหัวหลักจบคมตามเส้นโค้ง maskBorderDist = 0
        float jawMaskGate = mix(1.0, smoothstep(-aaBorder, aaBorder, maskBorderDist), isMainHeadMesh);

        vec3 headDiff = vFaceWorldPos - uHeadCenterW;
        float headDiffLen = length(headDiff);
        vec3 relHeadDir = headDiffLen > 1e-5 ? headDiff / headDiffLen : vec3(0.0, 0.0, 1.0);
        float fwdLen = length(uHeadForwardW);
        vec3 fwdNorm = fwdLen > 1e-5 ? uHeadForwardW / fwdLen : vec3(0.0, 0.0, 1.0);
        float headPhi = acos(clamp(dot(relHeadDir, fwdNorm), -1.0, 1.0)) / 3.14159265;
        vMaskFrontKeep = smoothstep(uMaskPeelPhi + 0.025, uMaskPeelPhi - 0.025, headPhi);

        // หน้ากากยางสีเขียวคลุมเต็มทั้งศีรษะ 360° แนวกราม และใบหูเต็มใบ: ช่วง uLipReveal = 0 ยางเคลือบทับริมฝีปากเก่าเนียนสนิท ก่อนค่อยๆ แปรสภาพเป็นริมฝีปากใหม่
        float maskBaseFactor = clamp(uFaceMorph * vMaskFrontKeep * jawMaskGate, 0.0, 1.0);
        float effectiveLipShow = mix(1.0, lipRevealClamped, maskBaseFactor);
        vLipVisible = vLipMask * effectiveLipShow;
        vLipGlossFactor = clamp(uLipGloss * effectiveLipShow, 0.0, 1.0);
        vLocalMaskFactor = maskBaseFactor * (1.0 - vLipVisible);

        float faceFrontCov = smoothstep(-0.025, 0.055, vFaceLocalPos.z) * isMainHeadMesh * (1.0 - vNeckFactor);
        vec2 anatUV = vec2(
          (vFaceLocalPos.x + 0.105) / 0.210,
          (vFaceLocalPos.y + 0.125) / 0.240
        );
        float inAnat = step(0.005, anatUV.x) * step(anatUV.x, 0.995) * step(0.005, anatUV.y) * step(anatUV.y, 0.995) * faceFrontCov;
        vec3 anatSample = texture2D(uFaceAnatomyMap, clamp(anatUV, 0.0, 1.0)).rgb;
        float anatAO = mix(1.0, anatSample.r, inAnat);
        float anatBlush = anatSample.g * inAnat;
        float anatRough = mix(0.54, anatSample.b, inAnat);

        // Procedural Nose & Nostril AO อ่อนๆ ช่วยขับสันดั้ง ปีกจมูก และรูจมูกให้คมละมุนทั้ง 2 ร่าง
        float axF = abs(vFaceLocalPos.x);
        float yF = vFaceLocalPos.y;
        float noseFrontGate = smoothstep(0.088, 0.104, vFaceLocalPos.z) * isMainHeadMesh;
        float noseSideAO = exp(-pow((axF - 0.0092) / 0.0038, 2.0) - pow((yF - 0.0005) / 0.0135, 2.0)) * 0.15 * noseFrontGate;
        float alarCreaseAO = exp(-pow((axF - 0.0128) / 0.0028, 2.0) - pow((yF + 0.0192) / 0.0046, 2.0)) * 0.18 * noseFrontGate;
        float underTipAO = exp(-pow(axF / 0.0085, 2.0) - pow((yF + 0.0218) / 0.0036, 2.0)) * 0.15 * noseFrontGate;
        float nostrilAO = exp(-pow((axF - 0.0058) / 0.0028, 2.0) - pow((yF + 0.0212) / 0.0022, 2.0)) * 1.15 * noseFrontGate;
        float nostrilDeep = exp(-pow((axF - 0.0058) / 0.0018, 2.0) - pow((yF + 0.0212) / 0.0014, 2.0)) * 0.55 * noseFrontGate;
        float noseSculptShade = clamp(noseSideAO + alarCreaseAO + underTipAO + nostrilAO + nostrilDeep, 0.0, 0.92);

        float noseFrontGateNorm = smoothstep(0.084, 0.100, vFaceLocalPos.z) * isMainHeadMesh;
        float noseSideAONorm = exp(-pow((axF - 0.0094) / 0.0038, 2.0) - pow((yF - 0.0005) / 0.0145, 2.0)) * 0.18 * noseFrontGateNorm;
        float alarCreaseAONorm = exp(-pow((axF - 0.0138) / 0.0026, 2.0) - pow((yF + 0.0172) / 0.0042, 2.0)) * 0.26 * noseFrontGateNorm;
        float underTipAONorm = exp(-pow(axF / 0.0074, 2.0) - pow((yF + 0.0202) / 0.0024, 2.0)) * 0.16 * noseFrontGateNorm;
        float columellaGuard = smoothstep(0.0026, 0.0044, axF);
        float nostrilAONorm = exp(-pow((axF - 0.0060) / 0.0020, 2.0) - pow((yF + 0.0194) / 0.0013, 2.0)) * 0.70 * columellaGuard * noseFrontGateNorm;
        float nostrilDeepNorm = exp(-pow((axF - 0.0060) / 0.0012, 2.0) - pow((yF + 0.0194) / 0.0008, 2.0)) * 0.36 * columellaGuard * noseFrontGateNorm;
        float noseSculptShadeNorm = clamp(noseSideAONorm + alarCreaseAONorm + underTipAONorm + nostrilAONorm + nostrilDeepNorm, 0.0, 0.80);

        // เงาร่องมุมปากจิกนุ่ม (oral commissure AO) เฉพาะร่างปกติให้ริมฝีปากฝังกลืนกับแก้มเหมือนภาพปั้น 3D คนจริง
        float mouthCornerAO = exp(-pow((axF - 0.0226) / 0.0034, 2.0) - pow((yF + 0.0382) / 0.0028, 2.0)) * 0.26 * (1.0 - maskBaseFactor) * isMainHeadMesh;
        float upperLipShadow = smoothstep(-0.0005, 0.0035, yRelLip) * (1.0 - lipMorphW);

        float eyeSocketCleanNorm = exp(-pow((axF - 0.0271) / 0.0185, 2.0) - pow((yF - 0.0185) / 0.0135, 2.0)) * 0.64 * (1.0 - maskBaseFactor);
        float normAnatAO = mix(anatAO, 1.0, clamp(max(vNeckFactor * 1.25, eyeSocketCleanNorm), 0.0, 1.0));
        vAcneRoughBoost = 0.0;
        vec3 normalFaceSkin = mix(uSkinCol * vec3(0.88, 0.78, 0.75), uSkinCol, mix(1.0, normAnatAO, 0.28 * (1.0 - vNeckFactor)));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(1.02, 0.84, 0.82), anatBlush * 0.22 * (1.0 - vNeckFactor));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.64, 0.45, 0.41), noseSculptShadeNorm * 0.48);
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.60, 0.42, 0.38), mouthCornerAO);

        // เงา AO ภายในแอ่งใบหู (Concha / Scapha / โพรงรูหูลึก) เฉพาะเมชใบหู (isMainHeadMesh < 0.5)
        float earAo = mix(1.0, clamp(vZone.x, 0.02, 1.0), 1.0 - isMainHeadMesh);
        vEarCanalMatte = (1.0 - isMainHeadMesh) * (1.0 - smoothstep(0.08, 0.35, earAo));
        normalFaceSkin *= mix(vec3(0.04, 0.02, 0.018), vec3(1.0), pow(max(1e-4, earAo), 0.72));

        // Per-Pixel Smooth Almond Eye Cutout อ้างอิง vBaseFacePos (ซิงก์ evalEyeRimContour 0.0138..0.0406 100%) + Smooth Crease & Blink Fade
        // คงกรอบเงื่อนไขครอบบล็อกและ NaN Guard ของ v54 ไว้ทุกบรรทัด
        float vEyeNrmTiltY = 0.0;
        float vOrbitalCavityAO = 0.0;
        if (uFaceMorph < 0.35 && isMainHeadMesh > 0.5 && vBaseFacePos.z > 0.060 && abs(vBaseFacePos.x) < 0.049 && vBaseFacePos.y > -0.002 && vBaseFacePos.y < 0.041) {
          float axE = abs(vBaseFacePos.x);
          float yE = vBaseFacePos.y;
          float uEye = clamp((axE - 0.0138) / (0.0406 - 0.0138), 0.0001, 0.9999);
          float uTear = uEye / 0.16;
          float innerTearDip = -0.00050 * exp(-(uTear * uTear));
          float yBaseE = 0.0134 + 0.0022 * smoothstep(0.0, 1.0, uEye) + innerTearDip;
          float yUpE = yBaseE + 0.0049 * pow(max(1e-5, sin(3.14159265 * pow(uEye, 0.70))), 0.78);
          float yLoE = yBaseE - 0.0031 * pow(max(1e-5, sin(3.14159265 * pow(uEye, 1.06))), 0.86);
          float bEye = vBaseFacePos.x < 0.0 ? uBlinkL : uBlinkR;
          float blinkCloseT = smoothstep(0.0, 0.94, clamp(bEye, 0.0, 1.0));
          float uArch = max(1e-5, sin(3.14159265 * uEye));
          float blinkCurveT = pow(max(1e-5, blinkCloseT), 0.88);
          float midBlinkDip = -0.00075 * sin(3.14159265 * blinkCloseT) * pow(uArch, 0.85);
          float yUpCur = mix(yUpE, yLoE - 0.00035, blinkCurveT) + midBlinkDip;
          if (uHideNormalEyes <= 0.5 && axE > 0.0140 && axE < 0.0404 && yUpCur > yLoE + 0.00012 && yE < yUpCur && yE > yLoE) {
            discard;
          }
          float eyeDetailVis = clamp(1.0 - uHideNormalEyes, 0.0, 1.0);
          float xGateE = smoothstep(0.0128, 0.0152, axE) * (1.0 - smoothstep(0.0394, 0.0418, axE));
          float xGateCrease = smoothstep(0.0134, 0.0166, axE) * (1.0 - smoothstep(0.0400, 0.0440, axE));
          float normEyeW = (1.0 - maskBaseFactor) * (1.0 - smoothstep(0.18, 0.35, uFaceMorph));
          float openDetailW = 1.0 - smoothstep(0.10, 0.80, blinkCloseT);
          float orbSafeGate = smoothstep(0.062, 0.073, vBaseFacePos.z)
            * smoothstep(0.0065, 0.0135, axE)
            * (1.0 - smoothstep(0.0400, 0.0480, axE))
            * smoothstep(-0.0005, 0.0070, yE)
            * (1.0 - smoothstep(0.0295, 0.0375, yE));

          // ชั้นตาสองชั้นผู้หญิงเรียบเนียนคมละมุนไร้จุดด่างแข็ง + ขอบตาล่างโค้งอิ่มธรรมชาติ
          float creaseGap = mix(0.0016, 0.0030, smoothstep(0.06, 0.56, uEye));
          float yCreaseCur = mix(yUpE + creaseGap, yLoE + 0.0006, blinkCloseT);

          float dUpBev = max(0.0, yE - yUpCur) / 0.0011;
          float upperMarginBevel = ((yE >= yUpCur && yE < yUpCur + 0.0019)
            ? -0.36 * exp(-(dUpBev * dUpBev)) * xGateE * openDetailW
            : 0.0) * eyeDetailVis;
          float dLoBev = max(0.0, yLoE - yE) / 0.0010;
          float lowerMarginBevel = ((yE <= yLoE && yE > yLoE - 0.0016)
            ? 0.30 * exp(-(dLoBev * dLoBev)) * xGateE * openDetailW
            : 0.0) * eyeDetailVis;
          float dCreaseN = (yE - yCreaseCur) / 0.00105;
          float doubleLidFold = -0.72 * dCreaseN * exp(-(dCreaseN * dCreaseN)) * xGateCrease * openDetailW * eyeDetailVis;
          float dLoRoll = (yE - (yLoE - 0.0023)) / 0.0018;
          float lowerRollNorm = 0.36 * dLoRoll * exp(-(dLoRoll * dLoRoll)) * xGateE * openDetailW * eyeDetailVis;
          vEyeNrmTiltY = (upperMarginBevel + lowerMarginBevel + doubleLidFold + lowerRollNorm) * normEyeW;

          float dLash = (yE - (yUpCur + 0.00024)) / 0.00078;
          float lashBand = exp(-(dLash * dLash))
            * (0.38 + 0.62 * smoothstep(0.05, 0.28, uEye))
            * (0.90 + 0.28 * smoothstep(0.40, 0.92, uEye))
            * xGateE * normEyeW * eyeDetailVis;
          float dCrAO = (yE - yCreaseCur) / 0.00095;
          float creaseAO = exp(-(dCrAO * dCrAO)) * xGateCrease * normEyeW * openDetailW * eyeDetailVis;
          float dOrbFold = (yE - (yCreaseCur + 0.0018)) / 0.0024;
          float orbitalFoldSoft = exp(-(dOrbFold * dOrbFold)) * xGateCrease * normEyeW * openDetailW * 0.24 * eyeDetailVis;
          float dTarsal = (yE - (yCreaseCur - 0.0014)) / 0.00110;
          float tarsalLift = exp(-(dTarsal * dTarsal)) * xGateE * normEyeW * openDetailW * eyeDetailVis;
          float dEwX = (axE - 0.0271) / 0.0145;
          float dEwY = (yE - (yUpE + 0.0034)) / 0.0052;
          float eyelidWarmTint = exp(-(dEwX * dEwX + dEwY * dEwY)) * orbSafeGate * normEyeW * 0.12 * eyeDetailVis;

          // ซิงก์ vOrbitalCavityAO กับแอ่งเบ้าตาวงรีแนวนอนผู้หญิงลึกสมจริงตามภาพต้นแบบ
          float oxS = axE - 0.0271;
          float oyS = yE - 0.0200;
          float oRotXS = oxS * 0.996 - oyS * 0.087;
          float oRotYS = oxS * 0.087 + oyS * 0.996;
          float dCupX = oRotXS / 0.0200;
          float dCupY = oRotYS / 0.0110;
          float cupEnv = exp(-(dCupX * dCupX + dCupY * dCupY)) * orbSafeGate;
          float lowerCheekCutoff = smoothstep(0.0065, 0.0150, yE);
          float medialLowerCutoff = 1.0 - 0.55 * (1.0 - smoothstep(0.0105, 0.0205, axE)) * (1.0 - smoothstep(0.0095, 0.0180, yE));
          float upperCupWeight = (0.38 + 0.62 * smoothstep(0.0120, 0.0242, yE)) * lowerCheekCutoff * medialLowerCutoff;
          float dKsX = (axE - 0.0158) / 0.0080;
          float dKsY = (yE - 0.0240) / 0.0058;
          float keystoneShade = exp(-(dKsX * dKsX + dKsY * dKsY))
            * smoothstep(0.0165, 0.0230, yE) * orbSafeGate * 0.36;
          vOrbitalCavityAO = clamp(cupEnv * upperCupWeight + keystoneShade, 0.0, 1.0) * normEyeW * (1.0 - 0.25 * blinkCloseT * eyeDetailVis);

          float roofCurveY = (yE - 0.0242) / 0.0072;
          vEyeNrmTiltY += -0.22 * roofCurveY * exp(-(roofCurveY * roofCurveY)) * cupEnv * (1.0 - 0.40 * blinkCloseT * eyeDetailVis) * normEyeW * (1.0 - clamp(uSocketClayMode, 0.0, 1.0));
          vEyeNrmTiltY = clamp(vEyeNrmTiltY, -0.58, 0.58) * orbSafeGate;
          float orbitalWarmTone = vOrbitalCavityAO * 0.14;

          float dLoRim = (yE - (yLoE - 0.00042)) / 0.00080;
          float lowerLidRimAO = exp(-(dLoRim * dLoRim)) * smoothstep(0.16, 0.62, uEye) * openDetailW * xGateE * normEyeW * 0.22 * eyeDetailVis;
          float dLoRollAO = (yE - (yLoE - 0.0025)) / 0.0018;
          float lowerRollAO = exp(-(dLoRollAO * dLoRollAO)) * xGateE * normEyeW * openDetailW * 0.14 * eyeDetailVis;
          float dCo1X = (axE - 0.0404) / 0.0040;
          float dCo1Y = (yE - (yBaseE + 0.0005)) / 0.0034;
          float dCo2X = (axE - 0.0140) / 0.0032;
          float dCo2Y = (yE - yBaseE) / 0.0030;
          float cornerSocketAO = (
            exp(-(dCo1X * dCo1X + dCo1Y * dCo1Y)) * 0.08
            + exp(-(dCo2X * dCo2X + dCo2Y * dCo2Y)) * 0.07
          ) * orbSafeGate * normEyeW * eyeDetailVis;
          normalFaceSkin += uSkinCol * vec3(1.06, 1.03, 1.00) * (tarsalLift * 0.040);
          normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.88, 0.74, 0.70), clamp(eyelidWarmTint, 0.0, 0.15));
          normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.76, 0.60, 0.56), clamp(orbitalWarmTone, 0.0, 0.20));
          normalFaceSkin = mix(normalFaceSkin, vec3(0.025, 0.016, 0.014), clamp(lashBand * mix(0.92, 0.64, blinkCloseT), 0.0, 0.92));
          normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.42, 0.28, 0.24), clamp(creaseAO * 0.68, 0.0, 0.68));
          normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.62, 0.46, 0.42), clamp(orbitalFoldSoft + lowerLidRimAO + lowerRollAO + cornerSocketAO, 0.0, 0.48));
        }

        float faceFrontMask = smoothstep(0.035, 0.085, vFaceLocalPos.z)
                            * (1.0 - smoothstep(0.074, 0.086, abs(vFaceLocalPos.x)))
                            * isMainHeadMesh * (1.0 - vNeckFactor) * (1.0 - vLipMask);
        float acneFade = (1.0 - smoothstep(0.0, 0.80, uFaceMorph)) * (1.0 - vLocalMaskFactor) * faceFrontMask;
        if (acneFade > 0.005) {
          vec2 acneUV = vec2(
            (vFaceLocalPos.x + 0.088) / 0.176,
            (vFaceLocalPos.y + 0.106) / 0.192
          );
          if (acneUV.x > 0.01 && acneUV.x < 0.99 && acneUV.y > 0.01 && acneUV.y < 0.99) {
            float eyeExclL = exp(-pow((vFaceLocalPos.x + 0.0270) / 0.022, 2.0) - pow((vFaceLocalPos.y - 0.0146) / 0.014, 2.0));
            float eyeExclR = exp(-pow((vFaceLocalPos.x - 0.0270) / 0.022, 2.0) - pow((vFaceLocalPos.y - 0.0146) / 0.014, 2.0));
            float mouthNoseExcl = exp(-pow(vFaceLocalPos.x / 0.027, 2.0) - pow((vFaceLocalPos.y + 0.039) / 0.017, 2.0))
                                + exp(-pow(vFaceLocalPos.x / 0.015, 2.0) - pow((vFaceLocalPos.y + 0.016) / 0.014, 2.0));
            float safeSkinZone = clamp(1.0 - (eyeExclL + eyeExclR + mouthNoseExcl), 0.0, 1.0);
            vec4 blemish = texture2D(uFacialAcneMap, acneUV);
            float bW = blemish.a * acneFade * safeSkinZone;
            vec3 blemishTarget = mix(uSkinCol * vec3(0.72, 0.44, 0.42), blemish.rgb, 0.45);
            normalFaceSkin = mix(normalFaceSkin, blemishTarget, bW);
            vAcneRoughBoost = bW * 0.09;
          }
        }
        vFaceRoughTarget = mix(clamp(anatRough + vAcneRoughBoost, 0.44, 0.76), mix(0.56, 0.52, uFaceMorph), vNeckFactor);

        // ร่างหน้ากาก: หน้ากากยางสีเขียวเรียบเนียนโค้งกลมกลืน (Smooth Satin-Rubber) ไร้คิ้ว 100% + คงมิติ AO จมูกและแอ่งใบหูสีเขียว
        float browZoneClean = exp(-pow((yF - 0.0320) / 0.0105, 2.0)) * smoothstep(0.008, 0.016, axF) * (1.0 - smoothstep(0.052, 0.064, axF));
        float cheekAoSmooth = exp(-pow((axF - 0.046) / 0.026, 2.0) - pow((yF + 0.020) / 0.028, 2.0)) * 0.72;
        float maskCleanAO = mix(anatAO, 1.0, clamp(browZoneClean + cheekAoSmooth, 0.0, 1.0));
        vec3 maskAoShade = mix(uMaskCol * vec3(0.74, 0.82, 0.68), uMaskCol, mix(1.0, maskCleanAO, 0.28));
        maskAoShade = mix(maskAoShade, uMaskCol * vec3(0.42, 0.58, 0.36), noseSculptShade * 0.58);
        float fFront = smoothstep(0.035, 0.095, vFaceLocalPos.z) * isMainHeadMesh;
        float cheekSoftLift = exp(-pow((yF + 0.006) / 0.024, 2.0)) * exp(-pow((axF - 0.036) / 0.024, 2.0));
        vec3 satinMaskCol = (maskAoShade + vec3(0.018, 0.030, 0.010) * cheekSoftLift * fFront)
                          * mix(vec3(0.03, 0.08, 0.02), vec3(1.0), pow(max(1e-4, earAo), 0.72));

        vec3 skinOrMask = mix(normalFaceSkin, satinMaskCol, maskBaseFactor);

        // สีและมิติริมฝีปาก 3 มิติธรรมชาติ (ริมฝีปากบนคว่ำลงเข้มกว่าริมฝีปากล่าง + ร่องประกบปากคมสมจริง) -> ลิปแล็กเกอร์เงาฉ่ำอวบอิ่ม
        float upperPlaneDarken = 1.0 - 0.11 * upperLipShadow;
        float lipShadeCurve = mix(mix(0.89, 0.90, vLipGlossFactor), mix(1.03, 1.15, vLipGlossFactor), vLipPlumpBell)
                            * upperPlaneDarken
                            * mix(1.0, mix(0.58, 0.82, vLipGlossFactor), vLipPartDepth * mix(0.72, 0.65, max(lipMorphW, vLipGlossFactor)));
        vec3 lipShaded = uLipCol * lipShadeCurve;
        diffuseColor.rgb = mix(skinOrMask, lipShaded, vLipVisible);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76, 0.76, 0.78), clamp(uSocketClayMode, 0.0, 1.0));`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float normRoughFace = clamp(mix(roughnessFactor, vFaceRoughTarget, 0.78), 0.44, 0.78);
        float normRoughFinal = mix(normRoughFace, mix(0.56, 0.52, uFaceMorph), vNeckFactor);
        // หน้ากากยาง: เรียบเนียน Satin-Rubber (0.64) | ลิปสติก: แล็กเกอร์เงาฉ่ำ 0.05 เมื่อทาสี / 0.52 เมื่อเป็นปากธรรมชาติไม่เป็นปื้นเงาขาว
        float skinMaskRough = mix(normRoughFinal, 0.64, vLocalMaskFactor);
        float lipRough = mix(0.52, 0.05, vLipGlossFactor);
        roughnessFactor = mix(skinMaskRough, lipRough, vLipVisible);
        roughnessFactor = mix(roughnessFactor, 0.98, vEarCanalMatte);
        roughnessFactor = mix(roughnessFactor, 0.84, clamp(uSocketClayMode, 0.0, 1.0));`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (abs(vEyeNrmTiltY) > 0.0005) {
          vec3 eyeUpV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          normal = normalize(normal + eyeUpV * vEyeNrmTiltY);
        }`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        float clayKeep = 1.0 - clamp(uSocketClayMode, 0.0, 1.0);
        #ifdef USE_CLEARCOAT
          material.clearcoat = mix(0.03, 1.0, vLipGlossFactor) * vLipVisible * clayKeep;
          material.clearcoatRoughness = mix(0.34, 0.025, vLipGlossFactor);
        #endif
        material.specularColor *= mix(1.0, 0.28, vLocalMaskFactor) * (1.0 - vEarCanalMatte * 0.95);
        #ifdef USE_SHEEN
          material.sheenColor *= mix(1.0, 0.25, vLocalMaskFactor) * (1.0 - vEarCanalMatte * 0.95) * clayKeep;
        #endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        // Physically-Based Orbital Cavity Occlusion: ลดแสงอ้อมและ SSS ภายในหลุมเบ้าตาตามความเว้าและทิศ normal หลังคาเบ้าตาจริง
        float orbVis = clamp(vOrbitalCavityAO, 0.0, 1.0);
        vec3 viewUpAxis = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        float roofDownFacing = smoothstep(0.08, -0.32, dot(normal, viewUpAxis));
        float effOrbOcc = clamp(orbVis * (0.58 + 0.55 * roofDownFacing), 0.0, 1.0);
        float localSss = (1.0 - vLocalMaskFactor) * (1.0 - vLipVisible * 0.55) * (1.0 - vEarCanalMatte * 0.90) * (1.0 - 0.34 * effOrbOcc) * (1.0 - clamp(uSocketClayMode, 0.0, 1.0));
        vec3 sssLightDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float sssNdl = dot(normal, sssLightDir);
        float sssWrap = clamp((sssNdl + 0.44) / 1.44, 0.0, 1.0) - max(sssNdl, 0.0);
        float sssTerm = exp(-(sssNdl + 0.06) * (sssNdl + 0.06) * 10.5);
        vec3 sssWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += sssWarmTint * (0.34 * sssWrap + 0.24 * sssTerm) * localSss;

        // หน้ากากยางเรียบเนียน: Soft Rubber Wrap + นวลเงา Satin เบาๆ ตามส่วนโค้ง (ไม่มีเงาแข็ง)
        float maskSoftWrap = clamp((sssNdl + 0.36) / 1.36, 0.0, 1.0) - max(sssNdl, 0.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.16, 0.22, 0.12) * maskSoftWrap * vLocalMaskFactor;
        float specKeep = mix(1.0, 0.26, vLocalMaskFactor);
        reflectedLight.directSpecular *= specKeep * (1.0 - vEarCanalMatte * 0.95);
        reflectedLight.indirectSpecular *= mix(1.0, 0.22, vLocalMaskFactor) * (1.0 - vEarCanalMatte * 0.90);

        if (effOrbOcc > 0.001) {
          vec3 cavityBounce = mix(vec3(1.0), vec3(0.78, 0.70, 0.67), effOrbOcc * 0.74);
          reflectedLight.indirectDiffuse *= cavityBounce;
          reflectedLight.indirectSpecular *= (1.0 - 0.44 * effOrbOcc);
          reflectedLight.directDiffuse *= mix(vec3(1.0), vec3(0.88, 0.84, 0.82), effOrbOcc * 0.48);
        }

        // เงาแล็กเกอร์ฉ่ำวาวของริมฝีปาก (ร่างปกติเงาซาตินอ่อนธรรมชาติ 0.045 ไม่เกิดแถบขาวพาดปาก -> ร่างหน้ากากฉ่ำวาว 0.96)
        if (vLipVisible > 0.01) {
          vec3 lipViewDir = normalize(vViewPosition);
          vec3 lipHalfKey = normalize(sssLightDir + lipViewDir);
          float lipNh = max(dot(normal, lipHalfKey), 0.0);
          float lipNdl = max(sssNdl, 0.0);
          float glossAmt = mix(0.045, 0.96, vLipGlossFactor) * vLipVisible;
          float sharpGloss = pow(lipNh, 112.0) * lipNdl;
          float broadGloss = pow(lipNh, 22.0) * lipNdl * vLipPlumpBell;
          float rimSheen = pow(1.0 - clamp(dot(normal, lipViewDir), 0.0, 1.0), 2.2);
          reflectedLight.directSpecular += (vec3(1.0, 0.98, 0.97) * (0.85 * sharpGloss + 0.34 * broadGloss) + uLipSheenCol * 0.32 * rimSheen) * glossAmt;
        }`
      );
  };
  mat.customProgramCacheKey = () => cacheTag;
}

// ประเมินพิกัดผิวกะโหลกศีรษะและใบหน้าจากเมช Catmull-Clark Subdivision ใหม่โดยตรง (เพื่อให้ทรงผมและเปลือกหน้ากากแนบสนิท 100%)
export function sculptHeadSurfacePoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  return evalSubdivCraniumSurface(nx, ny, nz, radius, outVec, false, withEyeSockets);
}

export function sculptMaskLatexHeadPoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  return evalSubdivCraniumSurface(nx, ny, nz, radius, outVec, true, withEyeSockets);
}

export function evalSubdivFaceZ(targetX, targetY, radius = 0.128, faceMorph = 1.0) {
  const scaleR = radius / 0.128;
  return baseEvalSubdivFaceZ(targetX / scaleR, targetY / scaleR, faceMorph) * scaleR;
}

// สร้างเรขาคณิตส่วนหัวและใบหน้าด้วย Procedural All-Quad Edge-Loop Control Cage + Catmull-Clark Subdivision 2 ระดับ
export function createSculptedHeadGeometry(radius = 0.128, opts = {}) {
  return createSubdividedHeadGeometry(radius, opts);
}

// สร้างเรขาคณิตใบหู 3 มิติตามกายวิภาค (56x44 Sculpted Pinna: Helix, Antihelix รูปตัว Y, Scapha, แอ่ง Concha + รูหู, Tragus/Antitragus, Earlobe + AO)
export function createSculptedEarGeometry(side) {
  const uSegs = 48;
  const vSegs = 40;
  const positions = [];
  const uvs = [];
  const zones = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = ยอดใบหู -> 1 = ปลายติ่งหู
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = u * Math.PI * 2; // 0 = ด้านหน้า (+Z), π = ขอบหลัง (-Z)
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // โครงร่างใบหู C-shape สมส่วนรับแนวหางตา-ฐานจมูก พร้อมร่อง Intertragic Notch และติ่งหูมน
      const upperSpread = 1.0 + 0.18 * Math.exp(-Math.pow((v - 0.24) / 0.22, 2));
      const midPinch = 1.0 - 0.06 * Math.exp(-Math.pow((v - 0.68) / 0.14, 2));
      const intertragicNotch = 1.0 - 0.07 * Math.exp(-Math.pow((v - 0.72) / 0.065, 2)) * Math.exp(-Math.pow((cosT - 0.48) / 0.26, 2));
      const lobeNarrow = 1.0 - 0.14 * smoothstep01((v - 0.74) / 0.26);
      const ry = 0.0242;
      const rz = 0.0148 * upperSpread * midPinch * intertragicNotch * lobeNarrow;
      const rx = 0.0042;

      const py = cosP * ry;
      let pz = sinP * cosT * rz;
      // เฉียงแนวแกนใบหูไปด้านหลังเล็กน้อยรับกับการหมุนใน app.js
      pz -= py * 0.15;
      // กดด้านหน้าใบหูชิดโคนติดกะโหลกอย่างเป็นธรรมชาติ
      if (cosT > 0) pz *= 0.84;

      let px = sinP * sinT * rx;
      const outerW = smoothstep01((side * sinT + 0.05) / 0.35);
      const backFlare = smoothstep01((-cosT + 0.26) / 1.26);
      const midHeight = Math.sin(v * Math.PI);

      // 1. ขอบใบหูม้วนคมเนียน (Rolled Helix & Helix Crus)
      const helixOuter = Math.exp(-Math.pow((cosT + 0.86) / 0.25, 2)) * smoothstep01((0.86 - v) / 0.18) * midHeight;
      const helixTop = Math.exp(-Math.pow((v - 0.14) / 0.10, 2)) * smoothstep01((-cosT + 0.68) / 0.88);
      const helixCrus = Math.exp(-Math.pow((v - 0.43) / 0.070, 2)) * Math.exp(-Math.pow((cosT - 0.44) / 0.28, 2));

      // 2. ร่อง Scapha & Triangular Fossa
      const scaphaGroove = Math.exp(-Math.pow((cosT + 0.54) / 0.16, 2)) * Math.exp(-Math.pow((v - 0.42) / 0.24, 2));
      const triangularFossa = Math.exp(-Math.pow((v - 0.26) / 0.07, 2)) * Math.exp(-Math.pow((cosT - 0.04) / 0.22, 2));

      // 3. สันในรูปตัว Y (Antihelix)
      const antiHelixStem = Math.exp(-Math.pow((cosT + 0.22) / 0.17, 2)) * Math.exp(-Math.pow((v - 0.50) / 0.20, 2));
      const antiHelixSup = Math.exp(-Math.pow((cosT + 0.20 - (0.36 - v) * 0.92) / 0.15, 2)) * Math.exp(-Math.pow((v - 0.25) / 0.11, 2));
      const antiHelixInf = Math.exp(-Math.pow((cosT - 0.02 - (0.38 - v) * 0.65) / 0.15, 2)) * Math.exp(-Math.pow((v - 0.35) / 0.08, 2));
      const antiHelix = Math.max(antiHelixStem, Math.max(antiHelixSup * 0.85, antiHelixInf * 0.85));

      // 4. แอ่ง Concha เว้าชัดเจน + โพรงรูหูกลมลึกหลังติ่ง Tragus
      const conchaBowl = Math.exp(-Math.pow((v - 0.54) / 0.18, 2)) * Math.exp(-Math.pow((cosT - 0.22) / 0.30, 2));
      const earCanal = Math.exp(-Math.pow((v - 0.56) / 0.062, 2)) * Math.exp(-Math.pow((cosT - 0.44) / 0.13, 2));

      // 5. ติ่งหน้าหู (Tragus), Antitragus และติ่งหูมนละมุน (Earlobe)
      const tragusBump = Math.exp(-Math.pow((v - 0.56) / 0.075, 2)) * Math.exp(-Math.pow((cosT - 0.74) / 0.15, 2));
      const antiTragus = Math.exp(-Math.pow((v - 0.72) / 0.075, 2)) * Math.exp(-Math.pow((cosT - 0.08) / 0.19, 2));
      const lobePlump = Math.exp(-Math.pow((v - 0.86) / 0.14, 2)) * Math.exp(-Math.pow((cosT + 0.04) / 0.60, 2));

      const relief = 0.0031 * (helixOuter + 0.78 * helixTop)
        + 0.0016 * helixCrus
        - 0.0020 * scaphaGroove
        - 0.0016 * triangularFossa
        + 0.0022 * antiHelix
        - 0.0046 * conchaBowl
        - 0.0068 * earCanal
        + 0.0032 * tragusBump
        + 0.0018 * antiTragus
        + 0.0024 * lobePlump;

      // ยอมให้โพรงรูหูเว้าลึกเข้าด้านหน้ากะโหลกได้ และคลัมป์ผนังหลังใบหู >= 1.0 มม. เฉพาะโซนหลังหู (cosT < 0.15)
      const outerShift = 0.0014 * (1.0 - smoothstep01((cosT - 0.62) / 0.38));
      const rootEmbed = smoothstep01((cosT - 0.66) / 0.34) * 0.0038;
      const minOuterRelief = -2.0 * Math.abs(sinP * sinT) * rx + 0.0011;
      const rawOuterRelief = side * sinT > 0.0 ? (outerW * relief) : Math.max(0.0, outerW * relief);
      const safeRelief = cosT < 0.15 ? Math.max(minOuterRelief, rawOuterRelief) : rawOuterRelief;
      px += side * (outerShift + 0.0009 * backFlare * (0.36 + 0.64 * midHeight) - rootEmbed + safeRelief);

      // เก็บค่า AO แอ่ง Concha/Scapha เงานุ่ม (max 0.42) และโพรงรูหูเข้มลึกชัด (earAoVal min 0.02)
      const cavityShade = outerW * clamp(
        0.38 * conchaBowl + 0.24 * scaphaGroove + 0.20 * triangularFossa,
        0.0,
        0.42
      );
      const canalDark = outerW * clamp(1.35 * earCanal, 0.0, 0.98);
      const earAoVal = clamp(1.0 - Math.max(cavityShade, canalDark), 0.02, 1.0);

      positions.push(px, py, pz);
      uvs.push(u, 1.0 - v);
      zones.push(earAoVal, 0.0, 0.0);
    }
  }

  const st = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      if (iv !== 0) indices.push(a, c, b);
      if (iv !== vSegs - 1) indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aHeadLocalPos', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aZone', new THREE.Float32BufferAttribute(zones, 3));
  geo.setIndex(indices);
  weldPeriodicGridNormals(geo, uSegs, vSegs);
  return geo;
}

// สร้างเปลือกหน้ากากหุ้มทั้งศีรษะชิ้นเดียว (Unified Cranial Shell):
// รองรับการสวมหน้ากาก 3 จังหวะ และการถอดหน้ากากแบบ Jim Carrey:
// จังหวะ 1 จับหลังหู/หลังหัว -> จังหวะ 2 ดึงลอกจากหลังศีรษะยืดรั้งไปด้านหน้า -> จังหวะ 3 ดีดรวบเข้าหาหน้าด้านหน้าแล้วหดกลับเป็นหน้ากากไม้
export function buildCranialMaskShell() {
  const phiSegs = 56;
  const halfThetaSegs = 32;
  const positions = [];
  const basePositions = [];
  const rimCircleDirs = [];
  const uvs = [];
  const growCoords = [];
  const frontBackCoords = [];
  const neckFactors = [];
  const rimPhiArr = [];
  const sideAttrs = [];
  const indices = [];

  const tmpP = new THREE.Vector3();
  const halfVertexGrid = [];

  for (let hIdx = 0; hIdx < 2; hIdx++) {
    const side = hIdx === 0 ? -1 : 1;
    const grid = [];
    for (let ip = 0; ip <= phiSegs; ip++) {
      const uPhi = ip / phiSegs; // 0 = กลางใบหน้า (+Z), 0.5 = ขมับ/ใบหู, 1.0 = กลางท้ายทอย (-Z)
      const phi = uPhi * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const row = [];

      for (let it = 0; it <= halfThetaSegs; it++) {
        const vT = it / halfThetaSegs; // 0 = บนสุด (+Y), 0.5 = ข้างแก้ม/ใบหู, 1 = ล่างสุด (-Y)
        const theta = vT * Math.PI;
        const cux = side * Math.sin(theta);
        const cuy = Math.cos(theta);
        const nx = sinP * cux;
        const ny = sinP * cuy;
        const nz = cosP;

        // หุ้มขอบนอกสุดของทั้งร่างปกติและร่างหน้ากากด้วยสมการเดียวกับ buildAntiqueWoodenMask 100%
        evalCranialShellSurface(nx, ny, nz, tmpP);
        const neckFactorVal = evalShellNeckFactor(tmpP);
        const frontRimPhi = evalMaskFrontRimPhi(ny);
        const growCoord = uPhi <= frontRimPhi
          ? 0.0
          : clamp((uPhi - frontRimPhi) / (1.0 - frontRimPhi), 0.004, 1.0);

        const vIdx = positions.length / 3;
        positions.push(tmpP.x, tmpP.y, tmpP.z);
        basePositions.push(tmpP.x, tmpP.y, tmpP.z);
        rimCircleDirs.push(cux, cuy);
        uvs.push(
          0.5 + side * (0.18 + 0.32 * uPhi) * Math.sin(theta),
          0.5 + 0.46 * ny
        );
        growCoords.push(growCoord);
        frontBackCoords.push(uPhi);
        neckFactors.push(neckFactorVal);
        rimPhiArr.push(frontRimPhi);
        sideAttrs.push(side);
        row.push(vIdx);
      }
      grid.push(row);
    }
    halfVertexGrid.push({ side, grid });
  }

  for (const { side, grid } of halfVertexGrid) {
    for (let ip = 0; ip < phiSegs; ip++) {
      for (let it = 0; it < halfThetaSegs; it++) {
        const a = grid[ip][it];
        const b = grid[ip][it + 1];
        const c = grid[ip + 1][it];
        const d = grid[ip + 1][it + 1];
        if (side > 0) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }
  }

  const geom = new THREE.BufferGeometry();
  const posAttr = new THREE.Float32BufferAttribute(positions, 3);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('position', posAttr);
  geom.setAttribute('aBasePos', new THREE.Float32BufferAttribute(basePositions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setAttribute('aGrowCoord', new THREE.Float32BufferAttribute(growCoords, 1));
  geom.setAttribute('aFrontBack', new THREE.Float32BufferAttribute(frontBackCoords, 1));
  geom.setAttribute('aNeckFactor', new THREE.Float32BufferAttribute(neckFactors, 1));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const shellUniforms = {
    uWoodGrow: { value: 0.0 },
    uRubberInfuse: { value: 0.0 },
    uRubberColor: { value: new THREE.Color(0x55cf28) },
    uKeyDirWorld: { value: KEY_LIGHT_DIR_NORM }
  };

  // พื้นผิวหน้ากากยาง Satin-Rubber ซิงก์สีและความด้านตรงกับ faceMat 100% เพื่อจังหวะส่งต่อที่ t = 5.8 เนียนเป็นชิ้นเดียวไร้ขอบเปลี่ยน
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.0065,
    roughness: 0.86,
    metalness: 0.0,
    clearcoat: 0.0,
    reflectivity: 0.0,
    specularIntensity: 0.0,
    envMapIntensity: 0.24,
    side: THREE.DoubleSide
  });

  shellMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWoodGrow = shellUniforms.uWoodGrow;
    shader.uniforms.uRubberInfuse = shellUniforms.uRubberInfuse;
    shader.uniforms.uRubberColor = shellUniforms.uRubberColor;
    shader.uniforms.uKeyDirWorld = shellUniforms.uKeyDirWorld;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aBasePos;
        attribute float aGrowCoord;
        attribute float aFrontBack;
        attribute float aNeckFactor;
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;
        varying float vNeckFactor;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBasePos = aBasePos;
        vGrowCoord = aGrowCoord;
        vFrontBack = aFrontBack;
        vNeckFactor = aNeckFactor;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWoodGrow;
        uniform float uRubberInfuse;
        uniform vec3 uRubberColor;
        uniform vec3 uKeyDirWorld;
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;
        varying float vNeckFactor;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // ตัดขอบช่องดวงตาตรงกับ HEAD_LANDMARKS ใหม่ ส่วนช่องปากมีเฉพาะตอนเป็นหน้ากากไม้และค่อยๆ ปิดผนึกเคลือบริมฝีปากเมื่อซึมเป็นยางสีเขียว
        if (vBasePos.z > 0.045) {
          vec2 eL = vec2((vBasePos.x + 0.0304) / 0.0142, (vBasePos.y - 0.0146) / 0.0066);
          vec2 eR = vec2((vBasePos.x - 0.0304) / 0.0142, (vBasePos.y - 0.0146) / 0.0066);
          if (dot(eL, eL) < 1.0 || dot(eR, eR) < 1.0) discard;
          float woodMouthOpen = 1.0 - smoothstep(0.05, 0.45, uRubberInfuse);
          if (woodMouthOpen > 0.01) {
            float mRx = max(0.0005, 0.0130 * woodMouthOpen);
            float mRy = max(0.0005, 0.0054 * woodMouthOpen);
            vec2 mH = vec2(vBasePos.x / mRx, (vBasePos.y + 0.0466) / mRy);
            if (dot(mH, mH) < 1.0) discard;
          }
        }
        // ใช้สมการขอบหน้ากาก Per-Pixel C2 เส้นเดียวลาดขึ้นต่อเนื่องตามแนวสันกรามจริง ไร้หน้าผาตัดตรงหน้าหู (ซิงก์ 3 จุด 100%)
        float tJawS = clamp((0.082 - vBasePos.z) / 0.135, 0.0, 1.0);
        float sJawS = pow(tJawS, 0.88);
        float borderYS = -0.0910 + 0.0730 * sJawS;
        float shellBorderD = vBasePos.y - borderYS;
        float aaJaw = max(fwidth(shellBorderD), 0.0007);
        float jawMaskGate = smoothstep(-aaJaw, aaJaw, shellBorderD);
        if (jawMaskGate < 0.5) discard;

        // ตัดขอบการงอกของเนื้อไม้จากขอบหน้ากากอ้อมขมับและหลังใบหูไปปิดท้ายทอยทั้งหัวอย่างสมบูรณ์
        float grainWave = (diffuseColor.r - 0.25) * 0.045;
        float growFrontier = uWoodGrow * 1.12 + grainWave;
        if (vGrowCoord > 0.001 && vGrowCoord > growFrontier) discard;

        // เอฟเฟกต์สีเขียวซึมไล่จากด้านหน้า (vFrontBack = 0) ไปปิดท้ายทอยครบ 100% ไร้จุดสีน้ำตาลค้างที่ uPhi = 1.0
        float infuseFront = uRubberInfuse * 1.32 - 0.10;
        float rubberBlend = smoothstep(infuseFront + 0.085, infuseFront - 0.085, vFrontBack);
        float infuseGlowBand = exp(-pow((vFrontBack - infuseFront) / 0.055, 2.0))
                             * step(0.01, uRubberInfuse) * step(uRubberInfuse, 0.99);
        float growRimGlow = (vGrowCoord > 0.002)
          ? exp(-pow((vGrowCoord - growFrontier) / 0.042, 2.0)) * step(0.01, uWoodGrow) * step(uWoodGrow, 0.98)
          : 0.0;

        diffuseColor.rgb = mix(diffuseColor.rgb, uRubberColor, rubberBlend);
        diffuseColor.rgb += vec3(0.42, 0.92, 0.20) * (infuseGlowBand * 0.55 + growRimGlow * 0.32);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float infFrontR = uRubberInfuse * 1.32 - 0.10;
        float rubR = smoothstep(infFrontR + 0.085, infFrontR - 0.085, vFrontBack);
        roughnessFactor = mix(0.86, 0.64, rubR);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float infFrontS = uRubberInfuse * 1.32 - 0.10;
        float rubS = smoothstep(infFrontS + 0.085, infFrontS - 0.085, vFrontBack);
        vec3 shKeyDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float shNdl = dot(normal, shKeyDir);
        float shSoftWrap = clamp((shNdl + 0.36) / 1.36, 0.0, 1.0) - max(shNdl, 0.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.16, 0.22, 0.12) * shSoftWrap * rubS;
        reflectedLight.directSpecular *= mix(1.0, 0.26, rubS);
        reflectedLight.indirectSpecular *= mix(1.0, 0.22, rubS);`
      );
  };
  shellMat.customProgramCacheKey = () => 'cranial-mask-shell-jawcut-v15';

  const shellMesh = new THREE.Mesh(geom, shellMat);
  shellMesh.castShadow = true;
  shellMesh.receiveShadow = true;
  shellMesh.visible = false;

  const baseArr = new Float32Array(basePositions);
  const rimDirArr = new Float32Array(rimCircleDirs);
  const growArr = new Float32Array(growCoords);
  const fbArr = new Float32Array(frontBackCoords);
  const rimArr = new Float32Array(rimPhiArr);
  const sideArr = new Float32Array(sideAttrs);
  const vCount = baseArr.length / 3;
  const deformTmp = new THREE.Vector3();

  // ดัดยืดเปลือกหน้ากากยางแบบลอกจากด้านหลังศีรษะมาด้านหน้า (Back-to-Front Rolled Peel) แล้วดีดรวบเข้าหาหน้าด้านหน้า (Snap & Pop-Off)
  let wasDeformed = false;
  function updateDeformation(leftLocal, rightLocal, peelBackToFrontP, snapToFrontP, rubberInfuse) {
    const needDeform = peelBackToFrontP > 0.0005 || snapToFrontP > 0.0005 || rubberInfuse < 0.999;
    if (!needDeform && !wasDeformed) return;
    wasDeformed = needDeform;

    const arr = posAttr.array;
    const radialScale = THREE.MathUtils.lerp(1.000, 1.004, rubberInfuse);

    // ขอบการลอกไล่จากท้ายทอย (1.02) ยืดรั้งมาถึงขมับหน้า/เหนือคิ้ว (0.36) โดยใบหน้าด้านหน้ายังคงแนบเขียวเต็มใบหน้า
    const snapCollapse = smoothstep01(Math.min(1.0, snapToFrontP / 0.44));
    const popOffP = smoothstep01(clamp((snapToFrontP - 0.34) / 0.66, 0.0, 1.0));
    const peelFrontier = THREE.MathUtils.lerp(1.02, 0.36, peelBackToFrontP);

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const i2 = i * 2;
      let bx = baseArr[i3] * radialScale;
      let by = baseArr[i3 + 1] * radialScale;
      let bz = baseArr[i3 + 2] * radialScale;

      if (peelBackToFrontP > 0.0005 || snapToFrontP > 0.0005) {
        const uPhi = fbArr[i];
        const rimPhi = rimArr[i];
        const s = sideArr[i];
        const ux = rimDirArr[i2];     // side * sin(theta), ต่อเนื่องสม่ำเสมอไม่กระโดดที่ขั้วท้ายทอย
        const uy = rimDirArr[i2 + 1]; // cos(theta): +1 = บนกระหม่อม, 0 = ระดับใบหู, -1 = ใต้คาง
        const upperCrownMask = smoothstep01((uy + 0.55) / 0.75);

        if (uPhi <= peelFrontier) {
          // 1) รอยย่นนูนตึงของเนื้อยางสีเขียวบริเวณหน้าผากและขมับขณะออกแรงรั้งจากด้านหลัง (แบบภาพอ้างอิง Jim Carrey)
          const bunch = Math.exp(-Math.pow((peelFrontier - uPhi) / 0.075, 2))
            * smoothstep01(peelBackToFrontP / 0.16) * (1.0 - snapCollapse) * (0.25 + 0.75 * upperCrownMask);
          const ripple = 1.0 + 0.32 * Math.sin((peelFrontier - uPhi) * 85.0);
          const lift = 0.0065 * bunch * ripple;
          bx += ux * lift;
          by += uy * lift;
          bz += 0.0038 * bunch;
        } else {
          // 2) เนื้อยางด้านหลังศีรษะที่ถูกลอกพ้นท้ายทอยแล้ว ม้วนรวบเป็นขอบยางตึง (Rolled Rubber Collar) ตามแนว peelFrontier
          //    เผยผมและท้ายทอยเดิมจากด้านหลัง โดยไม่ยื่นเป็นฮู้ดบังใบหน้าสีเขียวด้านหน้า!
          const over = (uPhi - peelFrontier) / Math.max(0.08, 1.0 - peelFrontier);
          const collarPhiU = Math.max(rimPhi * 0.96, peelFrontier - over * 0.046);
          const targetPhi = THREE.MathUtils.lerp(collarPhiU, rimPhi * 0.94, snapCollapse) * Math.PI;
          const sinTP = Math.sin(targetPhi);
          const cosTP = Math.cos(targetPhi);

          const rollArch = Math.sin(clamp(over, 0, 1) * Math.PI);
          const collarRadius = 0.1335 + (0.009 + 0.009 * rollArch) * upperCrownMask * (1.0 - 0.80 * snapCollapse);
          sculptHeadSurfacePoint(ux * sinTP, uy * sinTP, cosTP, collarRadius, deformTmp, false);

          // ดึงเฉพาะช่วงขอบยางข้างขมับ/ใบหูเข้าสู่นิ้วมือซ้าย-ขวาที่กำลังจับรั้งมาด้านหน้าอย่างพอดี
          const handTarget = s < 0 ? leftLocal : rightLocal;
          const templeGrip = Math.exp(-Math.pow((uy - 0.06) / 0.36, 2))
            * Math.pow(Math.abs(ux), 2.2)
            * smoothstep01(over / 0.24)
            * smoothstep01(peelBackToFrontP / 0.14)
            * (1.0 - snapCollapse);

          const pullDx = clamp(handTarget.x - deformTmp.x, -0.028, 0.028);
          const pullDy = clamp(handTarget.y - deformTmp.y, -0.024, 0.024);
          const pullDz = clamp(handTarget.z - deformTmp.z, -0.020, 0.032);
          bx = deformTmp.x + pullDx * templeGrip * 0.72;
          by = deformTmp.y + pullDy * templeGrip * 0.60;
          bz = deformTmp.z + pullDz * templeGrip * 0.72;
        }

        // 3) จังหวะที่ 3: หลังเนื้อยางดีดรวบเข้าหาใบหน้าด้านหน้าแล้ว ให้หลุดเด้งออกจากหน้า (+Z) หดเปลี่ยนกลับเป็นหน้ากากไม้
        if (popOffP > 0.0005) {
          const shrinkPlate = 1.0 - 0.05 * popOffP;
          bx *= shrinkPlate;
          by = by * shrinkPlate - 0.018 * popOffP;
          bz += 0.145 * popOffP;
        }
      }

      arr[i3] = bx;
      arr[i3 + 1] = by;
      arr[i3 + 2] = bz;
    }
    posAttr.needsUpdate = true;
    geom.computeVertexNormals();
  }

  return { shellMesh, shellUniforms, shellMat, updateDeformation, growArr };
}

// === 3. อายไลเนอร์, แว่นสายตาสั้น, ทรงผม 2 ร่าง, ช่องปาก 3D ===
export function createWingedEyelinerOnLid(side, rLid, linerMat) {
  const group = new THREE.Group();
  const rLine = rLid + 0.00075;

  function lidRimPoint(azim, thetaFrac, extraR = 0) {
    const th = thetaFrac * Math.PI;
    const rr = rLine + extraR;
    const sinTh = Math.sin(th);
    return new THREE.Vector3(
      Math.sin(azim) * sinTh * rr,
      Math.cos(th) * rr,
      Math.cos(azim) * sinTh * rr
    );
  }

  // เส้นโค้งไต่ตามแนวขอบเปลือกตาบนด้านนอก (theta <= 0.458π อยู่เหนือขอบล่างเปลือกตา 0.492π เสมอ จึงไม่มีทางทับตาขาว!)
  const upperCurve = new THREE.CatmullRomCurve3([
    lidRimPoint(-side * 1.02, 0.462, 0.0001),
    lidRimPoint(-side * 0.52, 0.452, 0.0002),
    lidRimPoint(0.0, 0.448, 0.0002),
    lidRimPoint(side * 0.58, 0.450, 0.0003),
    lidRimPoint(side * 1.08, 0.454, 0.0005),
    new THREE.Vector3(side * 0.0238, 0.0068, -0.0062)
  ]);

  const segs = 32;
  const upperGeo = new THREE.TubeGeometry(upperCurve, segs, 0.00092, 8, false);
  const uPos = upperGeo.attributes.position;
  const ptOnCurve = new THREE.Vector3();
  const vTmp = new THREE.Vector3();
  const ringStride = 9;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    upperCurve.getPointAt(t, ptOnCurve);
    let thick;
    if (t < 0.22) thick = 0.28 + 0.72 * (t / 0.22);
    else if (t < 0.78) thick = 1.0 + 0.28 * ((t - 0.22) / 0.56);
    else thick = Math.max(0.06, 1.28 * (1 - (t - 0.78) / 0.22));
    for (let j = 0; j < ringStride; j++) {
      const idx = i * ringStride + j;
      vTmp.fromBufferAttribute(uPos, idx).sub(ptOnCurve).multiplyScalar(thick).add(ptOnCurve);
      uPos.setXYZ(idx, vTmp.x, vTmp.y, vTmp.z);
    }
  }
  upperGeo.computeVertexNormals();
  const upperMesh = new THREE.Mesh(upperGeo, linerMat);
  group.add(upperMesh);

  group.visible = false;
  return group;
}

// ฟังก์ชันสร้างรูปทรงกรอบแว่นเหลี่ยมมนเพรียวสุภาพ (Rounded-Rectangle Squircle Frame)
function evalNerdFrameXY(angle, rx, ry, power = 0.64) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const sx = Math.sign(ca) * Math.pow(Math.abs(ca), power) * rx;
  const sy = Math.sign(sa) * Math.pow(Math.abs(sa), power) * ry;
  return { x: sx, y: sy };
}

function warpBufferGeoToNerdSquircle(geo, rx, ry, power = 0.64) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    if (r > 1e-6) {
      const ang = Math.atan2(y, x);
      const p = evalNerdFrameXY(ang, rx, ry, power);
      pos.setX(i, r * p.x);
      pos.setY(i, r * p.y);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

export function createThickNerdFrameGeometry(rx = 0.0222, ry = 0.0176, tubeRadius = 0.0024, segs = 48) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const p = evalNerdFrameXY(ang, rx, ry, 0.64);
    // โค้งรับหน้าเล็กน้อย (Subtle face wrap)
    const zCurve = -0.0014 * Math.pow(p.x / rx, 2);
    pts.push(new THREE.Vector3(p.x, p.y, zCurve));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, segs, tubeRadius, 14, true);
}

// สร้างเลนส์แว่นสายตาสั้นหนาสูง (High-Myopia Thick Concave Lenses) ทรงกลมมนอมเหลี่ยมพอดีกรอบเด็กเนิร์ด
// มองเห็นความหนาของขอบแก้วเลนส์และวงแหวนหักเหแสงซ้อนชั้นชัดในมุมเฉียงและด้านข้าง โดยกลางเลนส์ใสเห็นดวงตาชัดเจน
export function createThickMyopiaLensGroup(glassLensMat, glassEdgeMat, rx = 0.0218, ry = 0.0172) {
  const g = new THREE.Group();

  // 1. ตัวเลนส์เว้าสายตาสั้นหนา (Lathe รัศมี 0..1 แล้ว Warp เป็นทรง Squircle เดียวกับกรอบเป๊ะ 0.000 มม.)
  // กลางเลนส์บางใส (2.0 มม.) ขอบเลนส์หนายื่นด้านหลังชัดเจน (8.4 มม.) ให้มิติสายตาสั้นหนาสมจริง
  const lathePts = [
    new THREE.Vector2(0.00, 0.0014),
    new THREE.Vector2(0.32, 0.0015),
    new THREE.Vector2(0.68, 0.0018),
    new THREE.Vector2(0.92, 0.0021),
    new THREE.Vector2(1.00, 0.0017),
    new THREE.Vector2(1.00, -0.0064),
    new THREE.Vector2(0.93, -0.0067),
    new THREE.Vector2(0.76, -0.0046),
    new THREE.Vector2(0.50, -0.0023),
    new THREE.Vector2(0.24, -0.0010),
    new THREE.Vector2(0.00, -0.0006)
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePts, 44);
  bodyGeo.rotateX(Math.PI / 2);
  warpBufferGeoToNerdSquircle(bodyGeo, rx, ry, 0.64);
  const bodyMesh = new THREE.Mesh(bodyGeo, glassLensMat);
  g.add(bodyMesh);

  // 2. แถบขอบสันเลนส์แก้วหนาด้านข้าง (มองเห็นความหนาแก้วสะท้อนแสงชัดจากมุมเฉียงและมุมด้านข้าง)
  const rimBandGeo = new THREE.CylinderGeometry(0.992, 0.992, 0.0078, 44, 1, true);
  rimBandGeo.rotateX(Math.PI / 2);
  warpBufferGeoToNerdSquircle(rimBandGeo, rx, ry, 0.64);
  const rimBand = new THREE.Mesh(rimBandGeo, glassEdgeMat);
  rimBand.position.z = -0.0024;
  g.add(rimBand);

  // 3. วงแหวนหักเหแสงซ้อนชั้น 3 ชั้น (Myopia Power Rings) เอกลักษณ์แว่นเด็กเนิร์ดเลนส์หนา
  const ringSpecs = [
    { scale: 0.93, tube: 0.00058, z: -0.0048 },
    { scale: 0.85, tube: 0.00044, z: -0.0033 },
    { scale: 0.76, tube: 0.00032, z: -0.0019 }
  ];
  for (const rs of ringSpecs) {
    const rPts = [];
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const p = evalNerdFrameXY(ang, rx * rs.scale, ry * rs.scale, 0.64);
      rPts.push(new THREE.Vector3(p.x, p.y, rs.z));
    }
    const rCurve = new THREE.CatmullRomCurve3(rPts, true, 'centripetal');
    const ringMesh = new THREE.Mesh(new THREE.TubeGeometry(rCurve, segs, rs.tube, 8, true), glassEdgeMat);
    g.add(ringMesh);
  }

  return g;
}

// สร้างหน้ากากราตรี 3 มิติทรงผีเสื้อ/เวนิสหรูหรา (Masquerade Eye Mask):
// แนบรับโครงโหนกแก้ม-หน้าผากล่าง-สันจมูกจริงด้วย evalSubdivCraniumMaxSurface ปลอดภัยหน้าผิว 1.8–3.0 มม.
// พื้นกำมะหยี่-ซาตินดำเข้ม ตัดขอบคิ้ว/ช่องตาอัลมอนด์เฉียงและขอบนอกด้วยทองเมทัลลิกเงางาม พร้อมสายริบบิ้นดำโอบหลังศีรษะ
export function buildEveningMasqueradeMask() {
  const group = new THREE.Group();
  const eyeX = HEAD_LANDMARKS.eyeX;
  const eyeY = HEAD_LANDMARKS.eyeY;
  const eyeRx = 0.0172;
  const eyeRy = 0.0086;
  const eyeSlant = 0.16;

  // เส้นโครงร่างบน-ล่างทรงผีเสื้อ/เวนิส (u in [-1, 1], ax = |u|)
  const evalMaskContourY = (ax) => {
    const centerDip = Math.exp(-Math.pow(ax / 0.18, 2));
    const browArch = Math.exp(-Math.pow((ax - 0.44) / 0.28, 2));
    const wingLift = Math.exp(-Math.pow((ax - 0.84) / 0.20, 2));
    const tipTaper = smoothstep01((ax - 0.86) / 0.14);

    const yTopRaw = 0.0365 - 0.0045 * centerDip + 0.0095 * browArch + 0.0135 * wingLift;
    const yBotRaw = -0.0035 - 0.0095 * Math.exp(-Math.pow((ax - 0.46) / 0.30, 2))
      + 0.0145 * smoothstep01((ax - 0.62) / 0.38);

    const yTipMeet = 0.0205;
    return {
      yTop: THREE.MathUtils.lerp(yTopRaw, yTipMeet, tipTaper * 0.92),
      yBot: THREE.MathUtils.lerp(yBotRaw, yTipMeet - 0.0032, tipTaper * 0.92)
    };
  };

  // โปรเจกต์จุด (az, y) ลงบนผิวหน้ากากที่ลอยปลอดภัยหน้าผิวกะโหลกสูงสุด (Max ของร่างปกติและร่างหน้ากาก) 2.2 มม.
  const tmpSurf = new THREE.Vector3();
  const evalMaskSurfacePoint = (az, yTarget, extraClear = 0.0, outVec = new THREE.Vector3()) => {
    const nyApprox = clamp(yTarget / 0.128, -0.85, 0.85);
    const hRad = Math.sqrt(Math.max(0.01, 1.0 - nyApprox * nyApprox));
    const nx = Math.sin(az) * hRad;
    const ny = nyApprox;
    const nz = Math.cos(az) * hRad;
    evalSubdivCraniumMaxSurface(nx, ny, nz, 0.128, tmpSurf, false);
    const axWorld = Math.abs(tmpSurf.x);
    const eyeProximity = Math.exp(-Math.pow((axWorld - eyeX) / 0.021, 2) - Math.pow((yTarget - eyeY) / 0.014, 2));
    const noseProximity = Math.exp(-Math.pow(axWorld / 0.014, 2) - Math.pow((yTarget - 0.008) / 0.020, 2));
    const clearance = 0.0021 + 0.0014 * eyeProximity + 0.0008 * noseProximity + extraClear;
    outVec.set(
      tmpSurf.x + nx * clearance,
      yTarget,
      tmpSurf.z + nz * clearance
    );
    return outVec;
  };

  // 1. ตัวหน้ากากกำมะหยี่-ซาตินสีดำเข้ม (เจาะช่องตาอัลมอนด์เฉียงคมเนียน Per-Pixel)
  const uSegs = 76;
  const vSegs = 28;
  const maxAz = 1.04; // โอบถึงขมับซ้าย-ขวา (~±59.6°)
  const positions = [];
  const baseFacePos = [];
  const uvs = [];
  const indices = [];
  const pOut = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = ขอบล่าง -> 1 = ขอบบน
    for (let iu = 0; iu <= uSegs; iu++) {
      const uFrac = iu / uSegs;
      const u = uFrac * 2 - 1; // -1..1
      const ax = Math.abs(u);
      const az = u * maxAz;
      const { yTop, yBot } = evalMaskContourY(ax);
      const yCur = THREE.MathUtils.lerp(yBot, yTop, v);
      evalMaskSurfacePoint(az, yCur, 0.0, pOut);
      positions.push(pOut.x, pOut.y, pOut.z);
      baseFacePos.push(pOut.x, pOut.y, pOut.z);
      uvs.push(uFrac, v);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const maskGeo = new THREE.BufferGeometry();
  maskGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  maskGeo.setAttribute('aMaskPos', new THREE.Float32BufferAttribute(baseFacePos, 3));
  maskGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  maskGeo.setIndex(indices);
  maskGeo.computeVertexNormals();

  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: 0x121018,
    roughness: 0.36,
    metalness: 0.06,
    sheen: 0.65,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(0x3a3248),
    clearcoat: 0.14,
    clearcoatRoughness: 0.35,
    side: THREE.DoubleSide
  });

  velvetMat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aMaskPos;
        varying vec3 vMaskLocalPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vMaskLocalPos = aMaskPos;`
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vMaskLocalPos;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // เจาะช่องตาทรงอัลมอนด์เฉียงคมสวยตรง HEAD_LANDMARKS.eyeX / eyeY
        float axE = abs(vMaskLocalPos.x);
        float dxE = axE - ${eyeX.toFixed(4)};
        float dyE = (vMaskLocalPos.y - ${eyeY.toFixed(4)}) - dxE * ${eyeSlant.toFixed(3)};
        float nxE = dxE / ${eyeRx.toFixed(4)};
        float nyE = dyE / (${eyeRy.toFixed(4)} * (1.0 - 0.18 * clamp(abs(nxE), 0.0, 1.0)));
        if (nxE * nxE + nyE * nyE < 1.0) discard;`
      );
  };
  velvetMat.customProgramCacheKey = () => 'evening-masquerade-velvet-v1';

  const maskMesh = new THREE.Mesh(maskGeo, velvetMat);
  maskMesh.castShadow = true;
  maskMesh.receiveShadow = true;
  group.add(maskMesh);

  // 2. ขอบทองเมทัลลิกเงางาม (รอบช่องตาอัลมอนด์ซ้าย-ขวา + ขอบนอกทรงผีเสื้อ + ลวดลายกลางหน้าผาก)
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6c15a,
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.72,
    clearcoatRoughness: 0.10,
    reflectivity: 1.0
  });

  // 2A. ขอบทองรอบช่องตาอัลมอนด์ซ้าย-ขวา
  for (const side of [-1, 1]) {
    const eyeRimPts = [];
    const eSegs = 40;
    for (let i = 0; i < eSegs; i++) {
      const th = (i / eSegs) * Math.PI * 2;
      const cth = Math.cos(th);
      const sth = Math.sin(th);
      const dx = cth * eyeRx;
      const localRy = eyeRy * (1.0 - 0.18 * Math.abs(cth));
      const dy = sth * localRy + dx * eyeSlant;
      const wx = side * (eyeX + dx);
      const wy = eyeY + dy;
      const az = Math.atan2(wx, 0.104);
      const pt = evalMaskSurfacePoint(az, wy, 0.0005, new THREE.Vector3());
      eyeRimPts.push(pt);
    }
    const eyeRimCurve = new THREE.CatmullRomCurve3(eyeRimPts, true, 'centripetal');
    const eyeRimMesh = new THREE.Mesh(new THREE.TubeGeometry(eyeRimCurve, 44, 0.00125, 10, true), goldMat);
    eyeRimMesh.castShadow = true;
    group.add(eyeRimMesh);
  }

  // 2B. ขอบทองรอบนอกทรงผีเสื้อทั้งหมด
  const borderPts = [];
  const topSteps = 44;
  for (let i = 0; i <= topSteps; i++) {
    const u = -1 + (2 * i) / topSteps;
    const { yTop } = evalMaskContourY(Math.abs(u));
    borderPts.push(evalMaskSurfacePoint(u * maxAz, yTop, 0.0005, new THREE.Vector3()));
  }
  for (let i = topSteps - 1; i >= 1; i--) {
    const u = -1 + (2 * i) / topSteps;
    const { yBot } = evalMaskContourY(Math.abs(u));
    borderPts.push(evalMaskSurfacePoint(u * maxAz, yBot, 0.0005, new THREE.Vector3()));
  }
  const outerBorderCurve = new THREE.CatmullRomCurve3(borderPts, true, 'centripetal');
  const outerBorderMesh = new THREE.Mesh(new THREE.TubeGeometry(outerBorderCurve, 96, 0.00135, 10, true), goldMat);
  outerBorderMesh.castShadow = true;
  group.add(outerBorderMesh);

  // 2C. ลวดลายทองกลางหน้าผาก-สันจมูก (Central Venetian Filigree Crest)
  const crestPt = evalMaskSurfacePoint(0, 0.0285, 0.0014, new THREE.Vector3());
  const crestMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.0036, 0), goldMat);
  crestMesh.scale.set(0.62, 1.35, 0.32);
  crestMesh.position.copy(crestPt);
  group.add(crestMesh);

  // 3. สายริบบิ้นสีดำบางๆ โอบอ้อมขมับพ้นแก้มและผมไปผูกด้านหลังศีรษะ
  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e0d12,
    roughness: 0.42,
    metalness: 0.04,
    sheen: 0.55,
    sheenColor: new THREE.Color(0x2a2636)
  });
  for (const side of [-1, 1]) {
    const tipAnchor = evalMaskSurfacePoint(side * maxAz, 0.0190, 0.0002, new THREE.Vector3());
    const rCurve = new THREE.CatmullRomCurve3([
      tipAnchor,
      new THREE.Vector3(side * 0.0772, 0.0205, 0.024),
      new THREE.Vector3(side * 0.0796, 0.0215, -0.014),
      new THREE.Vector3(side * 0.0725, 0.0160, -0.068),
      new THREE.Vector3(side * 0.0420, 0.0105, -0.106),
      new THREE.Vector3(0.0, 0.0085, -0.118)
    ]);
    const ribbonGeo = new THREE.TubeGeometry(rCurve, 32, 0.0016, 8, false);
    const ribbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    ribbonMesh.scale.set(1.0, 1.35, 1.0);
    group.add(ribbonMesh);
  }

  group.userData.eyeLandmarks = { eyeX, eyeY, eyeRx, eyeRy };
  return group;
}


// ช่วยสร้างช่อผม 3 มิติทรงริบบิ้นโค้งตามธรรมชาติ (3D Sculpted Tapered Hair Lock with Outward Crescent Profile & Strand Flutes)
function buildSculptedRibbonLockGeometry(curvePts, opts = {}) {
  const {
    width = 0.014,
    thick = 0.0042,
    lengthSegs = 28,
    crossSegs = 12,
    rootTaper = 0.22,
    tipTaper = 0.30,
    fluteAmp = 0.14,
    outwardRef = new THREE.Vector3(0, 0.02, 0),
    uvScaleU = 0.55,
    uvScaleV = 1.4
  } = opts;

  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal');
  const positions = [];
  const uvs = [];
  const indices = [];

  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const outDir = new THREE.Vector3();
  const sideDir = new THREE.Vector3();
  const normDir = new THREE.Vector3();

  const pStart = curve.getPointAt(0);
  positions.push(pStart.x, pStart.y, pStart.z);
  uvs.push(0.5 * uvScaleU, 0.0);
  const startIdx = 0;

  for (let il = 0; il <= lengthSegs; il++) {
    const t = il / lengthSegs;
    curve.getPointAt(t, pt);
    curve.getTangentAt(t, tang).normalize();

    outDir.copy(pt).sub(outwardRef);
    if (outDir.lengthSq() < 1e-6) outDir.set(0, 0, 1);
    outDir.normalize();
    sideDir.crossVectors(tang, outDir);
    if (sideDir.lengthSq() < 1e-6) sideDir.set(1, 0, 0);
    sideDir.normalize();
    normDir.crossVectors(sideDir, tang).normalize();
    if (normDir.dot(outDir) < 0) {
      normDir.negate();
      sideDir.negate();
    }

    const rEnv = rootTaper > 0.001 ? smoothstep01(t / rootTaper) : 1.0;
    const tEnv = tipTaper > 0.001 ? smoothstep01((1.0 - t) / tipTaper) : 1.0;
    const wScale = Math.max(0.03, Math.pow(rEnv, 0.65) * Math.pow(tEnv, 0.72));
    const hScale = Math.max(0.03, Math.pow(rEnv, 0.75) * Math.pow(tEnv, 0.80));
    const wHalf = 0.5 * width * wScale;
    const hHalf = 0.5 * thick * hScale;

    for (let ic = 0; ic <= crossSegs; ic++) {
      const u = ic / crossSegs;
      const a = u * Math.PI * 2.0;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // ผิวนอก (sa > 0) นูนโค้งมีร่องช่อผมละเอียด ส่วนด้านใน (sa < 0) แบนแนบกะโหลก
      const flute = sa > 0 ? (1.0 + fluteAmp * Math.sin(ca * Math.PI * 3.0) * sa) : 0.42;
      const lx = ca * wHalf;
      const ln = sa * hHalf * flute;
      positions.push(
        pt.x + sideDir.x * lx + normDir.x * ln,
        pt.y + sideDir.y * lx + normDir.y * ln,
        pt.z + sideDir.z * lx + normDir.z * ln
      );
      uvs.push(u * uvScaleU, t * uvScaleV);
    }
  }

  const pEnd = curve.getPointAt(1);
  const endIdx = positions.length / 3;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  uvs.push(0.5 * uvScaleU, uvScaleV);

  const st = crossSegs + 1;
  for (let ic = 0; ic < crossSegs; ic++) {
    indices.push(startIdx, 1 + ic + 1, 1 + ic);
  }
  for (let il = 0; il < lengthSegs; il++) {
    const r0 = 1 + il * st;
    const r1 = r0 + st;
    for (let ic = 0; ic < crossSegs; ic++) {
      const a = r0 + ic, b = a + 1, c = r1 + ic, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  const lastRow = 1 + lengthSegs * st;
  for (let ic = 0; ic < crossSegs; ic++) {
    indices.push(lastRow + ic, lastRow + ic + 1, endIdx);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// โปรเจกต์จุดตามมุม (az, ny) ลงบนผิวกะโหลกพร้อมระยะห่างจากผิวที่กำหนด
function sampleHairPointOnHead(az, ny, rSurf, isMask = false) {
  const nyC = clamp(ny, -0.96, 0.995);
  const h = Math.sqrt(Math.max(0.0, 1.0 - nyC * nyC));
  const out = new THREE.Vector3();
  if (isMask) sculptMaskLatexHeadPoint(Math.sin(az) * h, nyC, Math.cos(az) * h, rSurf, out, false);
  else sculptHeadSurfacePoint(Math.sin(az) * h, nyC, Math.cos(az) * h, rSurf, out, false);
  return out;
}

// โดมผมคลุมศีรษะสมจริง (มีมิติร่องช่อผมตามแนวหวี ขอบไรผมเรียวบางแนบกะโหลกไร้ขอบยางหนา + เชื่อม Normal 360°)
export function createClosedPoleHairCapGeometry(opts) {
  const {
    minNyFn,
    crownRadius = 0.1304,
    frontPuff = 0.0032,
    backPuff = 0.0026,
    sidePuff = 0.0028,
    partGroove = 0.0024,
    partAz = 0.0,
    clumpAmp = 0.0011,
    earCoverWeight = 0.0,
    isMaskCap = false
  } = opts;
  const evalSurfFn = isMaskCap ? sculptMaskLatexHeadPoint : sculptHeadSurfacePoint;

  const azSegs = 128;
  const domeSegs = 56;
  const rimRings = 5;
  const totalRings = domeSegs + rimRings;

  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  evalSurfFn(0, 1, 0, crownRadius, pTmp, false);
  positions.push(pTmp.x, pTmp.y, pTmp.z);
  uvs.push(0.5, 1.0);
  const apexIdx = 0;

  for (let ir = 1; ir <= totalRings; ir++) {
    let domeT, rimReturnT = 0.0;
    if (ir <= domeSegs) {
      domeT = ir / domeSegs;
    } else {
      domeT = 1.0;
      rimReturnT = (ir - domeSegs) / rimRings;
    }

    for (let ia = 0; ia <= azSegs; ia++) {
      const u = ia / azSegs;
      const az = (u - 0.5) * Math.PI * 2;
      const minNy = minNyFn(az);

      const baseNy = THREE.MathUtils.lerp(1.0, minNy, Math.pow(domeT, 0.94));
      const ny = clamp(baseNy - 0.0032 * Math.sin(rimReturnT * Math.PI * 0.5), -0.985, 0.9999);
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const frontW = Math.max(0.0, Math.cos(az));
      const backW = Math.max(0.0, -Math.cos(az));
      const sideW = Math.abs(Math.sin(az));
      const domeBell = Math.sin(clamp(domeT * 0.92 + 0.04, 0.0, 1.0) * Math.PI);
      // เรียวบางขอบไรผมหน้าผากและขมับแนบผิวหนังจริง ไร้ขอบกันสาดหรือหมวกว่ายน้ำ
      const rimSoftTaper = 1.0 - 0.62 * smoothstep01((domeT - 0.68) / 0.32);
      const napeHug = (ny < -0.26) ? smoothstep01((-0.26 - ny) / 0.44) * backW : 0.0;
      const sideTempleBell = sideW * Math.sin(clamp(domeT * 0.88 + 0.06, 0.0, 1.0) * Math.PI) * (1.0 - 0.72 * napeHug);

      // ร่องแสกผมธรรมชาติและสันช่อผมบางๆ ช่วยกระจายแสงเงาเหมือนเส้นผมที่ถูกรวบหวีจริง
      let dPart = az - partAz;
      while (dPart > Math.PI) dPart -= Math.PI * 2.0;
      while (dPart < -Math.PI) dPart += Math.PI * 2.0;
      const partDip = partGroove > 0.0001
        ? partGroove * Math.exp(-Math.pow(dPart / 0.14, 2)) * (0.25 + 0.75 * frontW) * Math.sin(clamp(domeT * 0.96, 0.0, 1.0) * Math.PI)
        : 0.0;
      const rootLiftNearPart = partGroove > 0.0001
        ? 0.0014 * Math.exp(-Math.pow((Math.abs(dPart) - 0.24) / 0.16, 2)) * frontW * domeBell * rimSoftTaper
        : 0.0;

      // สันคลื่นช่อผมละเอียดตามแนวเส้นผมที่รวบไปด้านหลัง (ลบผิวเรียบเงาแบบพลาสติก)
      const clumpEnv = smoothstep01(domeT / 0.22) * (1.0 - 0.45 * smoothstep01((domeT - 0.80) / 0.20));
      const rimSmoothFade = 1.0 - smoothstep01((domeT - 0.72) / 0.22);
      const clumpWave = rimSmoothFade * clumpAmp * (
        0.55 * Math.sin(az * 16.0 + domeT * 2.4)
        + 0.30 * Math.sin(az * 28.0 - domeT * 3.1)
        + 0.15 * Math.cos(az * 42.0 + domeT * 1.8)
      ) * clumpEnv;

      let rOuter = crownRadius
        + ((frontPuff * frontW + backPuff * backW * (1.0 - 0.85 * napeHug)) * domeBell + sidePuff * sideTempleBell) * (0.45 + 0.55 * rimSoftTaper)
        + rootLiftNearPart
        + clumpWave
        - partDip
        - 0.0036 * napeHug;

      if (earCoverWeight > 0.001) {
        const earW = Math.exp(-Math.pow((Math.abs(az) - 1.50) / 0.36, 2))
          * Math.exp(-Math.pow((ny + 0.03) / 0.34, 2));
        rOuter += 0.0036 * earW * earCoverWeight;
      }

      const rInner = ny < -0.78 ? 0.118 : (napeHug > 0.01 ? THREE.MathUtils.lerp(0.1274, 0.1255, napeHug) : 0.1274);
      const rollEase = 0.5 - 0.5 * Math.cos(rimReturnT * Math.PI);
      const rFinal = rimReturnT <= 0.001
        ? rOuter
        : THREE.MathUtils.lerp(rOuter, rInner, rollEase);

      evalSurfFn(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u * 2.5, 1.0 - domeT * 0.94 - rimReturnT * 0.06);
    }
  }

  const stride = azSegs + 1;
  for (let ia = 0; ia < azSegs; ia++) {
    indices.push(apexIdx, 1 + ia, 1 + ia + 1);
  }
  for (let ir = 1; ir < totalRings; ir++) {
    const row0 = 1 + (ir - 1) * stride;
    const row1 = row0 + stride;
    for (let ia = 0; ia < azSegs; ia++) {
      const a = row0 + ia, b = a + 1, c = row1 + ia, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // เชื่อม Normal รอยต่อตะเข็บหลังศีรษะให้เรียบเนียน 360 องศา
  const nAttr = geo.attributes.normal;
  for (let ir = 1; ir <= totalRings; ir++) {
    const i0 = 1 + (ir - 1) * stride;
    const iN = i0 + azSegs;
    const nx = nAttr.getX(i0) + nAttr.getX(iN);
    const ny = nAttr.getY(i0) + nAttr.getY(iN);
    const nz = nAttr.getZ(i0) + nAttr.getZ(iN);
    const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
    nAttr.setXYZ(i0, nx * inv, ny * inv, nz * inv);
    nAttr.setXYZ(iN, nx * inv, ny * inv, nz * inv);
  }
  nAttr.needsUpdate = true;
  return geo;
}

// 1A. พื้นผมร่างปกติ: แสกกลางธรรมชาติคลุมท้ายทอยและหลังใบหูเต็มสนิทตามภาพต้นแบบ
function evalNormalCapMinNy(az) {
  const a = Math.abs(az);
  const partV = 0.018 * Math.exp(-Math.pow(az / 0.22, 2));
  const foreheadClear = 0.012 * Math.exp(-Math.pow(az / 0.58, 2));
  const frontToTemple = THREE.MathUtils.lerp(0.54, 0.22, hermite01(a / 1.15)) + partV + foreheadClear;
  const sideburnDip = -0.042 * Math.exp(-Math.pow((a - 1.24) / 0.19, 2));
  const earArch = 0.064 * Math.exp(-Math.pow((a - 1.56) / 0.22, 2));
  const backDrop = hermite01((a - 1.62) / 0.48);
  const napeRound = 0.042 * Math.exp(-Math.pow((a - Math.PI) / 0.66, 2));
  return THREE.MathUtils.lerp(frontToTemple + sideburnDip + earArch, -0.66, backDrop) + napeRound * backDrop;
}

export function createNormalPonytailCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1322,
    frontPuff: 0.0046,
    backPuff: 0.0040,
    sidePuff: 0.0048,
    partGroove: 0.0036,
    partAz: 0.0,
    clumpAmp: 0.0014,
    earCoverWeight: 0.0,
    minNyFn: evalNormalCapMinNy
  });
}

// 1A-2. ช่อผมแสกกลางปัดข้าง + ปอยกรอบหน้าพริ้วละมุนทั้ง 2 ฝั่ง (ตรงตามทรงผมภาพต้นแบบ 3D)
export function createNormalSweptFrontLocksGeometries() {
  const geos = [];
  const pAz = 0.0;

  // 1) ช่อผมแสกกลางปัดโอบขมับลงหลังหูอย่างเป็นธรรมชาติ
  const sweepSpecs = [
    // ฝั่งซ้าย (az ลบ)
    { azs: [pAz, -0.22, -0.58, -0.98, -1.38, -1.78], nys: [0.82, 0.66, 0.50, 0.26, 0.10, -0.02], w: 0.026, t: 0.0028, r: 0.1318 },
    { azs: [pAz - 0.04, -0.30, -0.68, -1.08, -1.48, -1.92], nys: [0.76, 0.62, 0.46, 0.20, 0.04, -0.08], w: 0.024, t: 0.0026, r: 0.1320 },
    { azs: [pAz - 0.02, -0.16, -0.44, -0.78, -1.12], nys: [0.70, 0.58, 0.44, 0.24, 0.08], w: 0.018, t: 0.0024, r: 0.1322 },
    { azs: [-0.40, -0.82, -1.26, -1.70, -2.18, -2.66], nys: [0.64, 0.48, 0.28, 0.08, -0.06, -0.14], w: 0.028, t: 0.0025, r: 0.1316 },
    // ฝั่งขวา (az บวก)
    { azs: [pAz, 0.22, 0.58, 0.98, 1.38, 1.78], nys: [0.82, 0.66, 0.50, 0.26, 0.10, -0.02], w: 0.026, t: 0.0028, r: 0.1318 },
    { azs: [pAz + 0.04, 0.30, 0.68, 1.08, 1.48, 1.92], nys: [0.76, 0.62, 0.46, 0.20, 0.04, -0.08], w: 0.024, t: 0.0026, r: 0.1320 },
    { azs: [pAz + 0.02, 0.16, 0.44, 0.78, 1.12], nys: [0.70, 0.58, 0.44, 0.24, 0.08], w: 0.018, t: 0.0024, r: 0.1322 },
    { azs: [0.40, 0.82, 1.26, 1.70, 2.18, 2.66], nys: [0.64, 0.48, 0.28, 0.08, -0.06, -0.14], w: 0.028, t: 0.0025, r: 0.1316 }
  ];

  for (const sp of sweepSpecs) {
    const pts = sp.azs.map((az, idx) => {
      if (idx === 0) return sampleHairPointOnHead(az, sp.nys[idx], 0.1304, false);
      if (idx === sp.azs.length - 1) return sampleHairPointOnHead(az, sp.nys[idx], 0.1302, false);
      const midBoost = Math.sin((idx / (sp.azs.length - 1)) * Math.PI) * 0.0014;
      return sampleHairPointOnHead(az, sp.nys[idx], sp.r + midBoost, false);
    });
    geos.push(buildSculptedRibbonLockGeometry(pts, {
      width: sp.w,
      thick: sp.t,
      lengthSegs: 26,
      crossSegs: 12,
      rootTaper: 0.24,
      tipTaper: 0.34,
      fluteAmp: 0.14,
      uvScaleU: 0.55,
      uvScaleV: 1.5
    }));
  }

  // 2) ปอยผมกรอบหน้าพริ้วอ่อนช้อยซ้าย-ขวา (Wispy Face-Framing Strands โค้งข้างหน้าผาก-โหนกแก้ม-ปลายกรามตามภาพต้นแบบ)
  for (const side of [-1, 1]) {
    const pRootOuter = sampleHairPointOnHead(side * 0.36, 0.62, 0.1312, false);
    geos.push(buildSculptedRibbonLockGeometry([
      pRootOuter,
      new THREE.Vector3(side * 0.056, 0.058, 0.072),
      new THREE.Vector3(side * 0.068, 0.022, 0.056),
      new THREE.Vector3(side * 0.070, -0.016, 0.044),
      new THREE.Vector3(side * 0.064, -0.052, 0.036),
      new THREE.Vector3(side * 0.056, -0.082, 0.030)
    ], { width: 0.0135, thick: 0.0024, lengthSegs: 28, crossSegs: 10, rootTaper: 0.32, tipTaper: 0.08, fluteAmp: 0.16 }));

    const pRootInner = sampleHairPointOnHead(side * 0.22, 0.66, 0.1315, false);
    geos.push(buildSculptedRibbonLockGeometry([
      pRootInner,
      new THREE.Vector3(side * 0.046, 0.062, 0.080),
      new THREE.Vector3(side * 0.060, 0.026, 0.066),
      new THREE.Vector3(side * 0.062, -0.012, 0.054),
      new THREE.Vector3(side * 0.054, -0.046, 0.046),
      new THREE.Vector3(side * 0.048, -0.072, 0.040)
    ], { width: 0.0085, thick: 0.0018, lengthSegs: 26, crossSegs: 8, rootTaper: 0.28, tipTaper: 0.06, fluteAmp: 0.18 }));
  }

  return geos;
}

// 1B. ช่อผมหางม้าต่ำหลวมที่ท้ายทอยผู้หญิงแบบ Multi-Layered Flowing Cascade (ตรงตามภาพต้นแบบ ผูกกระดูก ponytailBones ชุดเดิม 100%)
export function createHighPonytailGeometry() {
  const mainCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -0.018, -0.052),
    new THREE.Vector3(0.0, -0.026, -0.068),
    new THREE.Vector3(0.002, -0.044, -0.088),
    new THREE.Vector3(0.004, -0.078, -0.096),
    new THREE.Vector3(0.002, -0.118, -0.100),
    new THREE.Vector3(-0.004, -0.158, -0.096),
    new THREE.Vector3(-0.002, -0.194, -0.102),
    new THREE.Vector3(0.003, -0.222, -0.098),
    new THREE.Vector3(0.001, -0.246, -0.104)
  ]);

  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIndices = [];
  const skinWeights = [];

  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const sideRef = new THREE.Vector3(1, 0, 0);
  const nrm = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  function pushBoneWeights(u) {
    let w0 = Math.max(0, 1.0 - u * 3.0);
    let w1 = Math.max(0, 1.0 - Math.abs(u - 0.33) * 3.0);
    let w2 = Math.max(0, 1.0 - Math.abs(u - 0.66) * 3.0);
    let w3 = Math.max(0, 1.0 - (1.0 - u) * 3.0);
    const sum = w0 + w1 + w2 + w3 || 1.0;
    skinIndices.push(0, 1, 2, 3);
    skinWeights.push(w0 / sum, w1 / sum, w2 / sum, w3 / sum);
  }

  function addSkinnedStrand(curve, rings, segs, radiusFn, fluteFreq = 6.0, fluteAmp = 0.11, uMinWeight = 0.0, uMaxWeight = 1.0) {
    const baseVertexOffset = positions.length / 3;
    const pRoot = curve.getPointAt(0);
    positions.push(pRoot.x, pRoot.y, pRoot.z);
    uvs.push(0.5, uMinWeight * 2.2);
    pushBoneWeights(uMinWeight);
    const rootPoleIdx = baseVertexOffset;

    for (let ir = 0; ir <= rings; ir++) {
      const u = ir / rings;
      const uBone = THREE.MathUtils.lerp(uMinWeight, uMaxWeight, u);
      curve.getPointAt(u, pt);
      curve.getTangentAt(u, tang).normalize();
      nrm.crossVectors(tang, sideRef);
      if (nrm.lengthSq() < 1e-6) nrm.set(0, 1, 0);
      nrm.normalize();
      binorm.crossVectors(nrm, tang).normalize();

      const { rx, rz } = radiusFn(u);
      // เกลาช่อโคนหางม้ารอบยางรัดผมให้เรียบกลมก่อนค่อยแยกคลื่นช่อผมหลังพ้นยางรัด (u > 0.14)
      const waveEnv = smoothstep01((u - 0.20) / 0.18) * Math.sin(clamp(u, 0.0, 1.0) * Math.PI);
      for (let is = 0; is <= segs; is++) {
        const v = is / segs;
        const a = v * Math.PI * 2.0;
        const strandWave = 1.0 + (fluteAmp * Math.sin(a * fluteFreq + u * 6.5) + fluteAmp * 0.48 * Math.sin(a * (fluteFreq * 1.8) - u * 7.5)) * waveEnv;
        const lx = Math.cos(a) * rx * strandWave;
        const lz = Math.sin(a) * rz * strandWave;
        positions.push(
          pt.x + binorm.x * lx + nrm.x * lz,
          pt.y + binorm.y * lx + nrm.y * lz,
          pt.z + binorm.z * lx + nrm.z * lz
        );
        uvs.push(v * 1.4, uBone * 2.2);
        pushBoneWeights(uBone);
      }
    }

    const pTip = curve.getPointAt(1);
    const tipPoleIdx = positions.length / 3;
    positions.push(pTip.x, pTip.y, pTip.z);
    uvs.push(0.5, uMaxWeight * 2.2);
    pushBoneWeights(uMaxWeight);

    const st = segs + 1;
    for (let is = 0; is < segs; is++) {
      const r0a = baseVertexOffset + 1 + is;
      indices.push(rootPoleIdx, r0a + 1, r0a);
    }
    for (let ir = 0; ir < rings; ir++) {
      const row0 = baseVertexOffset + 1 + ir * st;
      const row1 = row0 + st;
      for (let is = 0; is < segs; is++) {
        const a = row0 + is, b = a + 1, c = row1 + is, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const lastRow = baseVertexOffset + 1 + rings * st;
    for (let is = 0; is < segs; is++) {
      indices.push(lastRow + is, lastRow + is + 1, tipPoleIdx);
    }
  }

  // แกนหางม้าหลัก
  addSkinnedStrand(mainCurve, 56, 32, (u) => {
    if (u < 0.11) {
      const k = smoothstep01(u / 0.11);
      return { rx: THREE.MathUtils.lerp(0.013, 0.0195, k), rz: THREE.MathUtils.lerp(0.013, 0.0185, k) };
    }
    if (u < 0.24) {
      const k = smoothstep01((u - 0.11) / 0.13);
      return { rx: THREE.MathUtils.lerp(0.0195, 0.036, k), rz: THREE.MathUtils.lerp(0.0185, 0.027, k) };
    }
    const t = (u - 0.24) / 0.76;
    const waveFull = 1.0 + 0.14 * Math.sin(t * Math.PI * 3.0);
    const fullness = Math.sin(Math.pow(t, 0.66) * Math.PI) * waveFull;
    const taper = Math.pow(Math.max(0.0, 1.0 - t), 0.78);
    const tipCap = t > 0.88 ? Math.sqrt(Math.max(0.002, 1.0 - Math.pow((t - 0.88) / 0.12, 2))) : 1.0;
    return {
      rx: (0.005 + 0.029 * fullness + 0.008 * taper) * tipCap,
      rz: (0.0045 + 0.021 * fullness + 0.006 * taper) * tipCap
    };
  }, 7.0, 0.12, 0.0, 1.0);

  // ช่อผมพริ้วซ้อนชั้นรอบหางม้า 6 ช่อ สร้างมิติผมจริงแยกเลเยอร์ไม่เป็นท่อดินน้ำมันชิ้นเดียว
  const layerSpecs = [
    { dx: -0.022, dz: 0.010, twist: 0.6, lenEnd: 0.86, rxMax: 0.014, rzMax: 0.0085 },
    { dx: 0.022, dz: 0.010, twist: -0.6, lenEnd: 0.88, rxMax: 0.014, rzMax: 0.0085 },
    { dx: -0.016, dz: -0.014, twist: -0.9, lenEnd: 0.96, rxMax: 0.015, rzMax: 0.0095 },
    { dx: 0.016, dz: -0.014, twist: 0.9, lenEnd: 0.94, rxMax: 0.015, rzMax: 0.0095 },
    { dx: -0.008, dz: -0.020, twist: 1.2, lenEnd: 0.74, rxMax: 0.012, rzMax: 0.0075 },
    { dx: 0.009, dz: -0.018, twist: -1.1, lenEnd: 0.78, rxMax: 0.012, rzMax: 0.0075 }
  ];

  for (const ls of layerSpecs) {
    const subPts = [];
    const nPts = 8;
    for (let k = 0; k < nPts; k++) {
      const f = k / (nPts - 1);
      const uMain = THREE.MathUtils.lerp(0.08, ls.lenEnd, f);
      const baseP = mainCurve.getPointAt(uMain);
      const spread = Math.sin(Math.pow(f, 0.70) * Math.PI);
      const swayX = ls.dx * spread + Math.sin(f * Math.PI * 2.5 + ls.twist) * 0.006 * spread;
      const swayZ = ls.dz * spread + Math.cos(f * Math.PI * 2.0 + ls.twist) * 0.004 * spread;
      subPts.push(new THREE.Vector3(baseP.x + swayX, baseP.y, baseP.z + swayZ));
    }
    const subCurve = new THREE.CatmullRomCurve3(subPts);
    addSkinnedStrand(subCurve, 34, 16, (u) => {
      const rEnv = smoothstep01(u / 0.18) * Math.pow(Math.max(0.0, 1.0 - u), 0.72);
      const tipCap = u > 0.85 ? Math.sqrt(Math.max(0.002, 1.0 - Math.pow((u - 0.85) / 0.15, 2))) : 1.0;
      return {
        rx: (0.003 + ls.rxMax * rEnv) * tipCap,
        rz: (0.0025 + ls.rzMax * rEnv) * tipCap
      };
    }, 4.0, 0.10, 0.08, ls.lenEnd);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const b0 = new THREE.Bone();
  const b1 = new THREE.Bone();
  const b2 = new THREE.Bone();
  const b3 = new THREE.Bone();
  const pRoot0 = mainCurve.getPointAt(0);
  b0.position.copy(pRoot0);
  b0.add(b1); b1.add(b2); b2.add(b3);

  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  mainCurve.getPointAt(0.33, p1);
  mainCurve.getPointAt(0.66, p2);
  mainCurve.getPointAt(1.0, p3);
  b1.position.copy(p1).sub(b0.position);
  b2.position.copy(p2).sub(p1);
  b3.position.copy(p3).sub(p2);

  return { geo, bones: [b0, b1, b2, b3] };
}

// ปอยผมกรอบหน้าเดิม (คง export ไว้เพื่อความเข้ากันได้ย้อนหลัง)
export function createNormalFaceFramingStrandGeometry(side) {
  const pRoot = sampleHairPointOnHead(side * 1.14, 0.26, 0.1312, false);
  return buildSculptedRibbonLockGeometry([
    pRoot,
    new THREE.Vector3(side * 0.0725, 0.018, 0.032),
    new THREE.Vector3(side * 0.0710, -0.014, 0.029),
    new THREE.Vector3(side * 0.0640, -0.044, 0.026),
    new THREE.Vector3(side * 0.0565, -0.066, 0.020)
  ], { width: 0.0095, thick: 0.0028, lengthSegs: 22, crossSegs: 10 });
}

// 2A. พื้นผมร่างหน้ากากทัดโอบหลังใบหู: แสกข้างลึกละมุน โค้งเหนือใบหูสีเขียวและคลุมหลังใบหู-ท้ายทอยเต็มสนิท 100%
function evalMaskCapMinNy(az) {
  const a = Math.abs(az);
  const partV = 0.024 * Math.exp(-Math.pow((az - 0.48) / 0.26, 2));
  const frontToTemple = THREE.MathUtils.lerp(0.58, 0.28, hermite01((a - 0.16) / 0.98)) + partV;
  const earArch = 0.048 * Math.exp(-Math.pow((a - 1.54) / 0.20, 2));
  const backDrop = hermite01((a - 1.66) / 0.42);
  return THREE.MathUtils.lerp(frontToTemple + earArch, -0.72, backDrop);
}

export function createMaskFullCoverageCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1298,
    frontPuff: 0.0020,
    backPuff: 0.0032,
    sidePuff: 0.0020,
    partGroove: 0.0028,
    partAz: 0.48,
    clumpAmp: 0.0012,
    earCoverWeight: 0.0,
    isMaskCap: true,
    minNyFn: evalMaskCapMinNy
  });
}

// 2B. หน้าม้าปัดข้างซาลอนร่างหน้ากากแบบเปิดแสกข้างชัดเจนที่ az = +0.44 ปัดเฉียงอสมมาตรไร้ขอบตัดตรงทรงกะลา 100%
export function createMaskLayeredBangsGeometries() {
  const geos = [];
  const azPart = 0.48;

  // 1) แผ่นหน้าม้าปัดข้างโค้งต่อเนื่องแนบหน้าผาก (Continuous Sculpted Side-Swept Curtain) พร้อมร่องช่อผมละเอียด
  function buildContinuousBangsCurtain(azFrom, azTo, nyTopFrom, nyTopTo, nyBotFn, maxThick = 0.0022) {
    const uSegs = 44;
    const vSegs = 22;
    const positions = [];
    const uvs = [];
    const indices = [];
    const pTmp = new THREE.Vector3();
    const flipWinding = azTo < azFrom;

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs; // 0 = โคนผมด้านบน, 1 = ขอบหน้าม้าด้านล่าง
      for (let iu = 0; iu <= uSegs; iu++) {
        const u = iu / uSegs; // 0 = จุดแสก, 1 = ขมับ/เหนือใบหู
        const az = THREE.MathUtils.lerp(azFrom, azTo, u);
        const nyTop = THREE.MathUtils.lerp(nyTopFrom, nyTopTo, u);
        const nyBot = nyBotFn(u);
        const ny = THREE.MathUtils.lerp(nyTop, nyBot, v);

        const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
        const nx = Math.sin(az) * horiz;
        const nz = Math.cos(az) * horiz;

        // บางเรียบฝังแนบโดมผมที่โคน (v=0), ขอบล่าง (v=1), และปลายข้าง (u=0,1) ป้องกันยื่นเป็นปีกหมวกในมุมข้าง 100%
        const envU = Math.pow(Math.sin(clamp(u, 0.0, 1.0) * Math.PI), 0.65);
        const envV = Math.pow(Math.sin(clamp(v, 0.0, 1.0) * Math.PI), 0.72);
        const strandFlute = 1.0 + 0.16 * Math.sin(u * Math.PI * 10.0 + v * 2.2) * envV;
        const rSurf = 0.1300 + maxThick * envU * envV * strandFlute;

        sculptMaskLatexHeadPoint(nx, ny, nz, rSurf, pTmp, false);
        positions.push(pTmp.x, pTmp.y, pTmp.z);
        uvs.push(u * 1.4, v * 1.2);
      }
    }

    const st = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
        if (flipWinding) indices.push(a, b, c, b, d, c);
        else indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // แผ่นหลักปัดเฉียงอสมมาตรจากจุดแสกเปิดขวา (az=0.44, ny=0.45) โค้งเรียวลงรับขมับซ้ายข้างหางตา (ny=0.06) ไร้ขอบตัดตรงทรงกะลา
  geos.push(buildContinuousBangsCurtain(
    azPart, -1.65, 0.80, 0.40,
    (u) => {
      const diag = THREE.MathUtils.lerp(0.60, 0.14, Math.pow(u, 0.76));
      const earLift = 0.0;
      const softFeather = 0.007 * Math.sin(u * Math.PI * 4.0) * Math.sin(u * Math.PI);
      return diag + earLift + softFeather;
    },
    0.0022
  ));

  // แผ่นรองฝั่งขวาเปิดหน้าผากเฉียงสวยจากจุดแสก (az=0.44, ny=0.46) โค้งทัดเหนือใบหูขวา (az=1.78)
  geos.push(buildContinuousBangsCurtain(
    azPart, 1.75, 0.80, 0.40,
    (u) => {
      const diag = THREE.MathUtils.lerp(0.60, 0.28, Math.pow(u, 0.90));
      const earLift = 0.0;
      return diag + earLift;
    },
    0.0019
  ));

  // 2) ช่อทัดผมแนบเหนือใบหูซ้าย-ขวา (ฝังโคน-ปลายแนบกะโหลก ไร้ช่องว่างลอย)
  const hugLocks = [
    { azs: [azPart + 0.04, 0.82, 1.28, 1.72], nys: [0.68, 0.40, 0.24, 0.18], w: 0.020, t: 0.0018, r: 0.1301 }
  ];
  for (const sp of hugLocks) {
    const pts = sp.azs.map((az, idx) => {
      if (idx === 0) return sampleHairPointOnHead(az, sp.nys[idx], 0.1292, true);
      if (idx === sp.azs.length - 1) return sampleHairPointOnHead(az, sp.nys[idx], 0.1290, true);
      const f = idx / (sp.azs.length - 1);
      return sampleHairPointOnHead(az, sp.nys[idx], sp.r + Math.sin(f * Math.PI) * 0.0004, true);
    });
    geos.push(buildSculptedRibbonLockGeometry(pts, {
      width: sp.w,
      thick: sp.t,
      lengthSegs: 24,
      crossSegs: 10,
      rootTaper: 0.24,
      tipTaper: 0.36,
      fluteAmp: 0.12,
      uvScaleU: 0.50,
      uvScaleV: 1.4
    }));
  }

  // 3) ปอยกรอบหน้าข้างหูบางสั้นโค้งแนบขมับ-โหนกแก้มละมุน (ไม่ห้อยตรงเป็นเส้นดำแข็งขวางแก้มเขียว)
  for (const s of [-1, 1]) {
    const pRoot = sampleHairPointOnHead(s * 1.20, 0.20, 0.1290, true);
    const pts = [
      pRoot,
      new THREE.Vector3(s * 0.0645, 0.010, 0.028),
      new THREE.Vector3(s * 0.0628, -0.008, 0.023),
      new THREE.Vector3(s * 0.0595, -0.024, 0.017)
    ];
    geos.push(buildSculptedRibbonLockGeometry(pts, {
      width: 0.0046,
      thick: 0.0015,
      lengthSegs: 18,
      crossSegs: 8,
      rootTaper: 0.22,
      tipTaper: 0.48,
      fluteAmp: 0.10,
      uvScaleU: 0.35,
      uvScaleV: 1.0
    }));
  }

  return geos;
}

// คง export เดิมไว้ให้ปลอดภัยหากมีไฟล์อื่นเรียก
export function createMaskSideSweptBangsGeometry() {
  return createMaskLayeredBangsGeometries()[0];
}

// 2C. ปั้นมวยผมต่ำทรงซาลอนแบบเกลียวซ้อนชั้น (Multi-Coil Sculpted Low Chignon Bun แทนทรงลูกกลมหัวหอม)
export function createSculptedBunGeometry(radius, twistWaves = 6, twistAmp = 0.034) {
  const geo = new THREE.SphereGeometry(radius, 52, 40);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const ang = Math.atan2(x, z);
    const elev = y / r;
    const swirl = Math.sin(ang * twistWaves + elev * 4.6) * twistAmp * (1.0 - elev * elev * 0.55)
      + Math.sin(ang * (twistWaves * 2.0) - elev * 3.2) * (twistAmp * 0.38);
    // ปั้นทรงมวยต่ำรีแนวนอนเล็กน้อยแบบ Chignon จริง ไม่กลมดิกเหมือนลูกบอล
    const s = 1.0 + swirl;
    pos.setXYZ(i, x * s * 1.12, y * s * 0.90, z * s * 0.86);
  }
  geo.computeVertexNormals();
  return geo;
}

export function createMaskChignonCoilGeometries() {
  const geos = [];
  const coilSpecs = [
    { rx: 0.044, ry: 0.035, rz: 0.034, yOff: 0.004, zOff: -0.002, tiltX: 0.24, tiltZ: 0.18, phase: 0.0, w: 0.022, t: 0.0095 },
    { rx: 0.042, ry: 0.033, rz: 0.033, yOff: -0.005, zOff: -0.004, tiltX: -0.22, tiltZ: -0.24, phase: 1.55, w: 0.020, t: 0.0090 },
    { rx: 0.039, ry: 0.031, rz: 0.031, yOff: 0.009, zOff: 0.006, tiltX: 0.36, tiltZ: -0.14, phase: 3.10, w: 0.018, t: 0.0082 },
    { rx: 0.036, ry: 0.029, rz: 0.028, yOff: -0.008, zOff: 0.009, tiltX: -0.16, tiltZ: 0.30, phase: 4.50, w: 0.017, t: 0.0078 }
  ];

  const rotEuler = new THREE.Euler();
  const rotMat = new THREE.Matrix4();
  for (const cs of coilSpecs) {
    rotEuler.set(cs.tiltX, 0.0, cs.tiltZ);
    rotMat.makeRotationFromEuler(rotEuler);
    const pts = [];
    const nPts = 14;
    for (let k = 0; k < nPts; k++) {
      const f = k / (nPts - 1);
      const a = cs.phase + f * Math.PI * 1.85;
      const p = new THREE.Vector3(
        Math.cos(a) * cs.rx,
        Math.sin(a) * cs.ry + cs.yOff,
        Math.sin(a * 0.5) * cs.rz * 0.45 + Math.cos(a) * cs.rz * 0.25 + cs.zOff - 0.010 * Math.sin(f * Math.PI)
      );
      p.applyMatrix4(rotMat);
      pts.push(p);
    }
    geos.push(buildSculptedRibbonLockGeometry(pts, {
      width: cs.w,
      thick: cs.t,
      lengthSegs: 34,
      crossSegs: 12,
      rootTaper: 0.22,
      tipTaper: 0.28,
      fluteAmp: 0.18,
      outwardRef: new THREE.Vector3(0, 0, 0.025),
      uvScaleU: 0.65,
      uvScaleV: 2.0
    }));
  }

  return geos;
}

// 2D. ผมทัดข้างขมับและช่อโอบหลังหูร่างหน้ากาก (ปั้นตรงบนผิว evalSubdivCraniumSurface ของกะโหลกใหม่ ขอบทุกด้านฝังกลืนเข้าโดมผม 100%)
export function createMaskCurvedSideLockGeometry(side, opts) {
  const {
    azStart = 0.86,
    azEnd = 1.88,
    nyTopStart = 0.56,
    nyTopEnd = 0.42,
    nyBotStart = 0.20,
    nyBotEnd = 0.24,
    earArchAmp = 0.08,
    thickMax = 0.0024
  } = opts;

  const uSegs = 36;
  const vSegs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const az = side * THREE.MathUtils.lerp(azStart, azEnd, u);
      const nyTop = THREE.MathUtils.lerp(nyTopStart, nyTopEnd, u);
      const arch = earArchAmp * Math.sin(u * Math.PI);
      const nyBot = THREE.MathUtils.lerp(nyBotStart, nyBotEnd, u) + arch;
      const ny = THREE.MathUtils.lerp(nyTop, nyBot, v);

      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const envU = Math.pow(Math.sin(clamp(u, 0.0, 1.0) * Math.PI), 0.72);
      const envV = Math.pow(Math.sin(clamp(v, 0.0, 1.0) * Math.PI), 0.78);
      const wave = 1.0 + 0.12 * Math.sin(u * Math.PI * 4.0 + v * 1.4);
      const rSurf = 0.1290 + thickMax * envU * envV * wave;

      sculptMaskLatexHeadPoint(nx, ny, nz, rSurf, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u, v);
    }
  }

  const st = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const hitTargets = [];
let mannequin = null;

function tagHitZone(mesh, zoneName) {
  mesh.userData.hitZone = zoneName;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  hitTargets.push(mesh);
  return mesh;
}

// สร้างชุดช่องปาก 3 มิติสำหรับร่างหน้ากาก:
// 1) โพรงปากลึก 3 มิติ (Recessed 3D Oral Cavity)
// 2) ฟันบน-ล่างเรียงโค้งมนตามกายวิภาค ขอบฟันเรียบเนียน ไร้ซี่แหลมหยักและไร้ช่องดำฟันหลอ (Natural Smooth Teeth)
// 3) ลิ้น 3 มิติทรงออร์แกนิกสีชมพูธรรมชาติ PBR + SSS ขยับสัมพันธ์กับปาก/กราม (3D Organic Tongue)
// 4) ริมฝีปากอวบอิ่มมีหยักกระจับ Cupid's Bow ชัดเจน แยกวัสดุลิปสติกเงาฉ่ำ (Plump Glossy Lipstick Lips)
export function buildExpressiveMaskGrinGroup(initialLipKey = 'red') {
  const grinGroup = new THREE.Group();
  const W_HALF = 0.0232;
  const Z_FACE0_NORM = baseEvalSubdivFaceZ(0, -0.0462, 0.0);
  const Z_FACE0_MASK = baseEvalSubdivFaceZ(0, -0.0462, 1.0);
  const Z_FACE0 = Z_FACE0_MASK;

  // ช่วยกลับทิศทางสามเหลี่ยมอัตโนมัติหาก Normal เฉลี่ยไม่ชี้ไปตามทิศเป้าหมาย
  function ensureOutwardWinding(geo, refDirX, refDirY, refDirZ) {
    geo.computeVertexNormals();
    const nrm = geo.attributes.normal;
    let dotSum = 0;
    for (let i = 0; i < nrm.count; i++) {
      dotSum += nrm.getX(i) * refDirX + nrm.getY(i) * refDirY + nrm.getZ(i) * refDirZ;
    }
    if (dotSum < 0) {
      const idx = geo.getIndex().array;
      for (let i = 0; i < idx.length; i += 3) {
        const tmp = idx[i + 1];
        idx[i + 1] = idx[i + 2];
        idx[i + 2] = tmp;
      }
      geo.getIndex().needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  }

  // 1. ปลอกเนื้อด้านในริมฝีปาก 360° (3D Inner Lip Mucosa Collar) เชื่อมปิดทึบเป็นชิ้นเดียวกับโพรงปากลึก (ปิดช่องกลวง 100% ทุกมุม)
  const cavUSegs = 48;
  const cavVSegs = 28;
  const cavPos = [];
  const cavCols = [];
  const cavIdx = [];
  const cCollarLip = new THREE.Color(0x6e1828); // แดงเข้มชุ่มชื้นขอบในริมฝีปาก
  const cCollarMid = new THREE.Color(0x3a0a14); // แดงอมดำผนังปากด้านใน
  const cCavityDeep = new THREE.Color(0x160307); // ลึกคล้ำในโพรงปาก
  const cCavTmp = new THREE.Color();

  // จุดก้นโพรงปากด้านในลึก -24.0 มม.
  cavPos.push(0.0, -0.0466, Z_FACE0 - 0.0240);
  cavCols.push(cCavityDeep.r, cCavityDeep.g, cCavityDeep.b);
  for (let ir = 1; ir <= cavVSegs; ir++) {
    const rf = ir / cavVSegs; // 0 = ก้นโพรงปากลึก -> 0.68 = คอปลอกใน -> 1.0 = ขอบด้านหน้าแนบชิดหลังผิวริมฝีปาก (zSurf - 0.0004)
    for (let iu = 0; iu <= cavUSegs; iu++) {
      const a = (iu / cavUSegs) * Math.PI * 2;
      let rx, ry, depth, colT;
      if (rf <= 0.65) {
        const t = rf / 0.65;
        rx = 0.0200 * t;
        ry = 0.0115 * t;
        // ลึกจาก -24 มม. ที่ก้นโพรง -> -12 มม. ที่ฐานปลอกเนื้อด้านใน
        depth = 0.0120 + 0.0120 * (1.0 - t * t);
        colT = t * 0.45;
      } else {
        // ปลอกเนื้อด้านในริมฝีปาก 360° ม้วนโค้งหนาจากลึก -12 มม. มาปิดแนบชิดหลังผิวริมฝีปากจริง (zSurf - 0.0004)
        const tc = (rf - 0.65) / 0.35;
        const easeOut = Math.sin(tc * Math.PI * 0.5);
        rx = THREE.MathUtils.lerp(0.0200, 0.0210, easeOut);
        ry = THREE.MathUtils.lerp(0.0115, 0.0125, easeOut);
        depth = THREE.MathUtils.lerp(0.0120, 0.0020, Math.pow(tc, 0.82));
        colT = 0.45 + 0.55 * tc;
      }
      const x = Math.cos(a) * rx;
      const smileLift = 0.0014 * Math.pow(x / 0.025, 2);
      const y = -0.0466 + smileLift + Math.sin(a) * ry;
      const zSurf = baseEvalSubdivFaceZ(x, y, 1.0);
      cavPos.push(x, y, zSurf - depth);

      if (colT < 0.5) cCavTmp.copy(cCavityDeep).lerp(cCollarMid, colT * 2.0);
      else cCavTmp.copy(cCollarMid).lerp(cCollarLip, (colT - 0.5) * 2.0);
      cavCols.push(cCavTmp.r, cCavTmp.g, cCavTmp.b);
    }
  }
  const cavStride = cavUSegs + 1;
  for (let iu = 0; iu < cavUSegs; iu++) {
    cavIdx.push(0, 1 + iu, 1 + iu + 1);
  }
  for (let ir = 1; ir < cavVSegs; ir++) {
    const r0 = 1 + (ir - 1) * cavStride;
    const r1 = r0 + cavStride;
    for (let iu = 0; iu < cavUSegs; iu++) {
      const a = r0 + iu, b = a + 1, c = r1 + iu, d = c + 1;
      cavIdx.push(a, c, b, b, c, d);
    }
  }
  const cavityGeo = new THREE.BufferGeometry();
  cavityGeo.setAttribute('position', new THREE.Float32BufferAttribute(cavPos, 3));
  cavityGeo.setAttribute('color', new THREE.Float32BufferAttribute(cavCols, 3));
  cavityGeo.setIndex(cavIdx);
  cavityGeo.computeVertexNormals();

  const oralInnerGroup = new THREE.Group();
  oralInnerGroup.position.set(0.0, -0.0462, Z_FACE0);
  oralInnerGroup.visible = false;
  grinGroup.add(oralInnerGroup);

  const cavityMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.48,
    metalness: 0.0,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
    side: THREE.DoubleSide
  });
  const cavityMesh = new THREE.Mesh(cavityGeo, cavityMat);
  cavityMesh.frustumCulled = false;
  cavityMesh.position.set(0.0, 0.0466, -Z_FACE0);
  oralInnerGroup.add(cavityMesh);

  // 2. ชุดฟันบน-ล่าง 3 มิติแยกซี่ตามกายวิภาคพร้อมเหงือกชมพูโค้ง (Individual Anatomical 3D Teeth + Gingiva):
  // ฟันตัดกลาง ฟันตัดข้าง ฟันเขี้ยว และฟันกรามน้อยแยกซี่มนสวย เคลือบฟันขาวนวลพร้อมเงาซอกฟันสมจริงแบบภาพต้นแบบ
  const teethSssUniform = { value: 0.48 };
  const teethMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.16,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.10,
    envMapIntensity: 0.45
  });
  enhanceSkinMaterialWithSSS(teethMat, teethSssUniform, 'smooth-enamel-teeth-sss-v2');

  const gumSssUniform = { value: 0.75 };
  const gumMat = new THREE.MeshPhysicalMaterial({
    color: 0xc96270,
    roughness: 0.34,
    metalness: 0.0,
    clearcoat: 0.42,
    clearcoatRoughness: 0.18,
    envMapIntensity: 0.32
  });
  enhanceSkinMaterialWithSSS(gumMat, gumSssUniform, 'gingiva-gum-sss-v1');

  function buildToothCrownGeometry(wHalf, hFull, dHalf, isUpper, cuspAmp, depthAO) {
    const uSegs = 14, vSegs = 12;
    const positions = [], colors = [], indices = [];
    const enamelCenter = new THREE.Color(0xfbfaf8);
    const enamelNeck = new THREE.Color(0xe6d8c3);
    const enamelTip = new THREE.Color(0xfbfaf8);
    const cTmp = new THREE.Color();

    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs; // 0 = โคนฟันติดเหงือก, 1 = ขอบกัดฟัน (incisal edge)
      const phi = v * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      // ทรงฟันหน้ามนุษย์: โคนเรียวเล็กน้อย กลางซี่อิ่มโค้ง ขอบกัดแบนมนรับกัน
      const widthProfile = Math.pow(sinP, 0.52) * (0.86 + 0.14 * Math.sin(v * Math.PI * 0.85));
      const thickProfile = Math.pow(sinP, 0.60) * (1.0 - 0.38 * smoothstep01((v - 0.55) / 0.45));

      for (let iu = 0; iu <= uSegs; iu++) {
        const a = (iu / uSegs) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        // หน้าตัดสี่เหลี่ยมมุมมน (Superellipse) สำหรับผิวหน้าฟันเรียบโค้งและมุมฟันมนสวย
        const sx = Math.sign(ca) * Math.pow(Math.abs(ca), 0.72);
        const sz = Math.sign(sa) * Math.pow(Math.abs(sa), 0.78);

        const lx = sx * wHalf * widthProfile;
        const lz = sz * dHalf * thickProfile + (sa > 0 ? 0.00025 * Math.sin(v * Math.PI) * (1.0 - sx * sx) : 0.0);
        const cusp = cuspAmp * Math.exp(-Math.pow(sx / 0.45, 2)) * smoothstep01((v - 0.50) / 0.50);
        const lyNorm = (0.5 - 0.5 * cosP); // 0 ที่โคน -> 1 ที่ขอบกัด
        const ly = isUpper ? -(lyNorm * hFull + cusp) : (lyNorm * hFull + cusp);

        positions.push(lx, ly, lz);

        // ไล่สีเคลือบฟันธรรมชาติ: โคนติดเหงือกอุ่นเข้ม -> กลางซี่ขาวนวล -> ปลายฟันใสเล็กน้อย + เงาซอกข้างฟัน
        const neckW = Math.pow(1.0 - v, 1.8);
        const tipW = smoothstep01((v - 0.72) / 0.28);
        const sideAO = 1.0 - 0.16 * Math.pow(Math.abs(sx), 2.4);
        cTmp.copy(enamelCenter).lerp(enamelNeck, neckW * 0.65).lerp(enamelTip, tipW * 0.35);
        cTmp.multiplyScalar(sideAO * depthAO);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }

    const st = uSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      for (let iu = 0; iu < uSegs; iu++) {
        const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
        if (isUpper) indices.push(a, b, c, b, d, c);
        else indices.push(a, c, b, b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, 0, 1.0);
  }

  function buildAnatomicalDentalArchGroup(isUpper) {
    const archGroup = new THREE.Group();
    const archRx = isUpper ? 0.0154 : 0.0140;
    const archDepth = 0.0102;
    // ขยับฟันบนมาชิดหลังริมฝีปากบน (Z_FACE0 - 0.0024) และลดระดับขอบฟันบน (-0.0430) ให้เห็นแนวฟันมุกชัดเจนเมื่ออ้าปาก/แลบลิ้น
    const zFront = Z_FACE0 - (isUpper ? 0.0024 : 0.0062);
    const yGumBase = isUpper ? -0.0430 : -0.0522;

    // 2A. สันเหงือกโค้งรูปเกือกม้ารองรับโคนฟันทุกซี่ ปิดช่องว่างด้านหลังสนิท 100%
    const gUSegs = 44, gVSegs = 12;
    const gPos = [], gIdx = [];
    for (let iu = 0; iu <= gUSegs; iu++) {
      const u = -1.0 + (2.0 * iu) / gUSegs;
      const ang = u * 1.18;
      const sinA = Math.sin(ang), cosA = Math.cos(ang);
      const cx = sinA * (archRx * 0.985);
      const cz = zFront - 0.0005 - (1.0 - cosA) * archDepth;
      const cy = yGumBase + (isUpper ? 0.0014 : 0.0012) * u * u + (isUpper ? 0.0006 : -0.0006);
      for (let iv = 0; iv <= gVSegs; iv++) {
        const a = (iv / gVSegs) * Math.PI * 2;
        const rRad = Math.cos(a) * 0.0015;
        const rY = Math.sin(a) * 0.0016;
        gPos.push(cx + sinA * rRad, cy + rY, cz + cosA * rRad);
      }
    }
    const gSt = gVSegs + 1;
    for (let iu = 0; iu < gUSegs; iu++) {
      for (let iv = 0; iv < gVSegs; iv++) {
        const a = iu * gSt + iv, b = a + 1, c = (iu + 1) * gSt + iv, d = c + 1;
        gIdx.push(a, c, b, b, c, d);
      }
    }
    const gumGeo = new THREE.BufferGeometry();
    gumGeo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
    gumGeo.setIndex(gIdx);
    ensureOutwardWinding(gumGeo, 0, isUpper ? -0.2 : 0.2, 1.0);
    archGroup.add(new THREE.Mesh(gumGeo, gumMat));

    // 2B. เรียงซี่ฟัน 10 ซี่ต่อแถว (ฟันตัดกลาง 2 + ฟันตัดข้าง 2 + ฟันเขี้ยว 2 + ฟันกรามน้อย 4)
    const toothSpecs = isUpper
      ? [
          { ang: 0.125, w: 0.00215, h: 0.0053, d: 0.00155, cusp: 0.00008, ao: 1.00 }, // Central Incisor
          { ang: 0.345, w: 0.00178, h: 0.0047, d: 0.00145, cusp: 0.00010, ao: 0.96 }, // Lateral Incisor
          { ang: 0.555, w: 0.00188, h: 0.0050, d: 0.00155, cusp: 0.00048, ao: 0.91 }, // Canine
          { ang: 0.765, w: 0.00175, h: 0.0045, d: 0.00160, cusp: 0.00024, ao: 0.84 }, // First Premolar
          { ang: 0.965, w: 0.00170, h: 0.0042, d: 0.00160, cusp: 0.00018, ao: 0.76 }  // Second Premolar
        ]
      : [
          { ang: 0.105, w: 0.00155, h: 0.0044, d: 0.00130, cusp: 0.00005, ao: 0.96 }, // Lower Central
          { ang: 0.295, w: 0.00162, h: 0.0045, d: 0.00132, cusp: 0.00008, ao: 0.93 }, // Lower Lateral
          { ang: 0.500, w: 0.00178, h: 0.0047, d: 0.00142, cusp: 0.00038, ao: 0.88 }, // Lower Canine
          { ang: 0.715, w: 0.00170, h: 0.0043, d: 0.00148, cusp: 0.00020, ao: 0.82 }, // Lower Premolar 1
          { ang: 0.925, w: 0.00165, h: 0.0040, d: 0.00148, cusp: 0.00016, ao: 0.74 }  // Lower Premolar 2
        ];

    for (const sp of toothSpecs) {
      const crownGeo = buildToothCrownGeometry(sp.w, sp.h, sp.d, isUpper, sp.cusp, sp.ao);
      for (const side of [-1, 1]) {
        const ang = side * sp.ang;
        const sinA = Math.sin(ang), cosA = Math.cos(ang);
        const uNorm = sp.ang / 1.15;
        const tx = sinA * archRx;
        const tz = zFront - (1.0 - cosA) * archDepth;
        const ty = yGumBase + (isUpper ? 0.0014 : 0.0012) * uNorm * uNorm;
        const tooth = new THREE.Mesh(crownGeo, teethMat);
        tooth.position.set(tx, ty, tz);
        tooth.rotation.y = ang * 0.92;
        tooth.rotation.x = isUpper ? 0.05 : -0.04;
        archGroup.add(tooth);
      }
    }
    return archGroup;
  }

  const upperTeethMesh = buildAnatomicalDentalArchGroup(true);
  upperTeethMesh.position.set(0.0, 0.0466, -Z_FACE0);
  oralInnerGroup.add(upperTeethMesh);

  // กลุ่มขากรรไกรล่างสำหรับขับเคลื่อนฟันล่างและลิ้น 3 มิติพร้อมกันอย่างเป็นธรรมชาติเมื่ออ้าปาก/พูด/ยิ้ม
  const lowerJawGroup = new THREE.Group();
  lowerJawGroup.position.set(0.0, 0.0466, -Z_FACE0);
  oralInnerGroup.add(lowerJawGroup);

  const lowerTeethMesh = buildAnatomicalDentalArchGroup(false);
  lowerTeethMesh.position.z -= 0.0018;
  lowerTeethMesh.scale.setScalar(0.92);
  lowerJawGroup.add(lowerTeethMesh);

  // 3. โมเดลลิ้น 3 มิติแบบโค้งงอได้สมจริง (Articulated Deformable 3D Wet Tongue: uSegs=28, vSegs=20, length=46mm, ติดบน grinGroup โดยตรงไม่โดนย่อ/จมคาง)
  const tongueSssUniform = { value: 0.92 };
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: realisticTongueTex.colorMap,
    bumpMap: realisticTongueTex.bumpMap,
    bumpScale: 0.00048,
    vertexColors: false,
    side: THREE.DoubleSide,
    roughness: 0.10,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    sheen: 0.32,
    sheenRoughness: 0.36,
    sheenColor: new THREE.Color(0xffc6d2),
    envMapIntensity: 0.65
  });
  enhanceSkinMaterialWithSSS(tongueMat, tongueSssUniform, 'organic-tongue-sss-v6');

  const TONGUE_U_SEGS = 28;
  const TONGUE_V_SEGS = 20;
  const TONGUE_LEN = 0.036; // ลิ้นมนุษย์จริงแผ่กว้างอวบสั้น แลบพ้นปาก 8-15 มม.
  const TONGUE_Z_ROOT = Z_FACE0 - 0.022;
  const TONGUE_Y_ROOT = -0.0022; // relative to tonguePivot (y = -0.0472 -> y = -0.0494 กลางช่องปาก)

  function buildArticulatedTongueGeometry() {
    const uSegs = TONGUE_U_SEGS;
    const vSegs = TONGUE_V_SEGS;
    const positions = [];
    const uvs = [];
    const uFracArr = [];
    const localRelArr = []; // [lx, ly, u] relative to spine centerline for clean real-time bending
    const indices = [];

    // Root cap center vertex
    positions.push(0.0, TONGUE_Y_ROOT, TONGUE_Z_ROOT);
    uvs.push(0.5, 0.0);
    uFracArr.push(0.0);
    localRelArr.push(0.0, 0.0, 0.0);

    for (let iu = 1; iu < uSegs; iu++) {
      const u = iu / uSegs;
      const cz = TONGUE_Z_ROOT + TONGUE_LEN * u;
      const dorsumArch = 0.0014 * Math.sin(Math.pow(u, 0.85) * Math.PI);
      const cy = TONGUE_Y_ROOT + dorsumArch;

      // ขยายหน้าตัดลิ้นให้อวบกว้างและปลายมนหนาเหมือนลิ้นจริง (กว้าง 26.4 -> 20.4 มม., หนา 11.6 -> 6.8 มม.)
      const rootCap = smoothstep01(u / 0.10);
      const tipCap = u > 0.78 ? Math.sqrt(Math.max(0.05, 1.0 - Math.pow((u - 0.78) / 0.22, 2))) : 1.0;
      const rxBase = THREE.MathUtils.lerp(0.0156, 0.0124, Math.pow(u, 0.85));
      const ryBase = THREE.MathUtils.lerp(0.0064, 0.0038, Math.pow(u, 0.80));
      const rx = rxBase * rootCap * tipCap;
      const ry = ryBase * rootCap * (0.48 + 0.52 * tipCap);

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        const a = v * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // ร่องกลางลิ้นชัดบนผิวด้านบน (Median Sulcus)
        const sulcusMask = sa > 0 ? sa * Math.exp(-Math.pow(ca / 0.24, 2)) * Math.sin(Math.min(1.0, u * 1.15) * Math.PI) : 0.0;
        const sulcus = -0.00095 * sulcusMask;
        const sy = sa > 0 ? Math.pow(sa, 0.86) : sa * 0.82;
        const lx = ca * rx;
        const ly = sy * ry + sulcus;

        positions.push(lx, cy + ly, cz);
        uvs.push(v, u);
        uFracArr.push(u);
        localRelArr.push(lx, ly, u);
      }
    }

    // Rounded tip vertex
    positions.push(0.0, TONGUE_Y_ROOT, TONGUE_Z_ROOT + TONGUE_LEN);
    uvs.push(0.5, 1.0);
    uFracArr.push(1.0);
    localRelArr.push(0.0, 0.0, 1.0);

    const tipIdx = positions.length / 3 - 1;
    const ringStride = vSegs + 1;
    for (let iv = 0; iv < vSegs; iv++) {
      indices.push(0, 1 + iv + 1, 1 + iv);
    }
    for (let iu = 1; iu < uSegs - 1; iu++) {
      const r0 = 1 + (iu - 1) * ringStride;
      const r1 = r0 + ringStride;
      for (let iv = 0; iv < vSegs; iv++) {
        const a = r0 + iv, b = a + 1, c = r1 + iv, d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
    const lastRing = 1 + (uSegs - 2) * ringStride;
    for (let iv = 0; iv < vSegs; iv++) {
      indices.push(lastRing + iv, lastRing + iv + 1, tipIdx);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    ensureOutwardWinding(geo, 0, 1.0, 0.35);
    return {
      geo,
      restPos: new Float32Array(geo.attributes.position.array),
      localRel: new Float32Array(localRelArr)
    };
  }

  const tongueBuilt = buildArticulatedTongueGeometry();
  const tongueGeo = tongueBuilt.geo;
  const tongueLocalRel = tongueBuilt.localRel;
  const tonguePivot = new THREE.Group();
  tonguePivot.position.set(0.0, -0.0472, 0.0);
  const tongueMesh = new THREE.Mesh(tongueGeo, tongueMat);
  tongueMesh.frustumCulled = false;
  tongueMesh.visible = false;
  tonguePivot.add(tongueMesh);
  grinGroup.add(tonguePivot);

  let _curTongueExt = 0.0;
  let _curTonguePitch = 0.0;
  let _curTongueYaw = 0.0;
  let _curTongueTipLift = 0.0;
  let _curTongueRoll = 0.0;
  let _curTongueFlat = 0.0;
  let _curTongueLipMorph = 0.0;
  let _curJawOpen = 0.0;
  let _tongueDirty = true;

  // ดัดแกนกระดูกสันหลังลิ้นแบบ Real-time (โค้งห้อยพาดแนบลงบนริมฝีปากล่างอย่างเป็นธรรมชาติ พร้อมตวัดซ้าย-ขวา)
  function updateTonguePose(ext = 0.0, pitchCurl = 0.0, yawSweep = 0.0, tipLift = 0.0, rollTwist = 0.0, widthFlatten = 0.0, lipMorph = _curTongueLipMorph) {
    const k = 0.26;
    _curTongueExt = THREE.MathUtils.lerp(_curTongueExt, clamp(ext, 0.0, 1.0), k);
    _curTonguePitch = THREE.MathUtils.lerp(_curTonguePitch, clamp(pitchCurl, -1.0, 1.0), k);
    _curTongueYaw = THREE.MathUtils.lerp(_curTongueYaw, clamp(yawSweep, -1.0, 1.0), k);
    _curTongueTipLift = THREE.MathUtils.lerp(_curTongueTipLift, clamp(tipLift, -1.0, 1.0), k);
    _curTongueRoll = THREE.MathUtils.lerp(_curTongueRoll, clamp(rollTwist, -1.0, 1.0), k);
    _curTongueFlat = THREE.MathUtils.lerp(_curTongueFlat, clamp(widthFlatten, 0.0, 1.0), k);
    _curTongueLipMorph = THREE.MathUtils.lerp(_curTongueLipMorph, clamp(lipMorph, 0.0, 1.0), k);

    tongueMesh.visible = _curTongueExt > 0.015 || _curJawOpen > 0.0018;

    const isResting = _curTongueExt < 0.005 && Math.abs(_curTonguePitch) < 0.005 && Math.abs(_curTongueYaw) < 0.005;
    if (isResting && !_tongueDirty) return;
    _tongueDirty = !isResting;

    const posAttr = tongueGeo.attributes.position;
    const arr = posAttr.array;
    const nV = posAttr.count;
    const lenScale = THREE.MathUtils.lerp(0.42, 0.90, _curTongueExt);
    const zPush = THREE.MathUtils.lerp(0.0, 0.0048, _curTongueExt) + 0.0014 * _curTongueLipMorph * _curTongueExt;
    const yLiftBase = THREE.MathUtils.lerp(0.0, 0.0010, _curTongueExt);
    const wScale = 1.0 + 0.16 * _curTongueFlat;
    const hScale = 1.0 - 0.16 * _curTongueFlat;

    for (let i = 0; i < nV; i++) {
      const i3 = i * 3;
      const lx0 = tongueLocalRel[i3] * wScale;
      const ly0 = tongueLocalRel[i3 + 1] * hScale;
      const u = tongueLocalRel[i3 + 2];
      const u2 = u * u;
      const u3 = u2 * u;

      const sLen = TONGUE_LEN * lenScale * u;
      // ชะลอการม้วนปลายขึ้น: เริ่มโค้งหลัง u > 0.35 กันลิ้นทะลุริมฝีปากบน
      const ub = Math.max(0.0, (u - 0.35) / 0.65);
      const ub2 = ub * ub, ub3 = ub2 * ub;
      const bendPitch = _curTonguePitch * (0.0052 * ub2 + 0.0028 * ub3) + _curTongueTipLift * 0.0042 * ub3;
      const bendYaw = _curTongueYaw * (0.0072 * u2 + 0.0036 * u3);
      const dorsumArch = 0.0014 * Math.sin(Math.pow(u, 0.85) * Math.PI) * (1.0 - 0.35 * _curTongueExt);

      const cx = bendYaw;
      // แรงโน้มถ่วงโค้งห้อยพาดแนบลงบนริมฝีปากล่าง 35-48° อย่างเป็นธรรมชาติ ไม่ชี้ตรงแข็งกลางอากาศ
      const uDrape = Math.max(0.0, (u - 0.28) / 0.72);
      const drapeWeight = smoothstep01((0.35 - _curTonguePitch) / 0.65);
      const yDrape = -0.0145 * Math.pow(uDrape, 1.35) * _curTongueExt * (0.45 + 0.55 * drapeWeight);
      const totalVertBend = bendPitch + yDrape;
      const arcShorten = 0.24 * (totalVertBend * totalVertBend + bendYaw * bendYaw) / Math.max(0.012, TONGUE_LEN * lenScale);
      const yBase = -0.18 * Math.max(0.0, _curJawOpen);
      const cy = TONGUE_Y_ROOT + yBase + yLiftBase * u + dorsumArch + bendPitch + yDrape;
      const cz = TONGUE_Z_ROOT + zPush * u + sLen - arcShorten;

      // หมุนหน้าตัดตาม Roll Twist ของปลายลิ้น
      const rollA = _curTongueRoll * 0.42 * u2;
      const cr = Math.cos(rollA);
      const sr = Math.sin(rollA);
      const rx = lx0 * cr - ly0 * sr;
      const ry = lx0 * sr + ly0 * cr;

      arr[i3] = cx + rx;
      arr[i3 + 1] = cy + ry;
      arr[i3 + 2] = cz;
    }
    posAttr.needsUpdate = true;
    tongueGeo.computeVertexNormals();
  }

  // 4. วัสดุลิปสติกเงาฉ่ำ (ซิงก์สีและประกาย Sheen เข้ากับ Vermilion Lip Loop บนเมชหัว SubD โดยตรง 100% ไร้แถบลอยซ้อน)
  const initPreset = LIPSTICK_PRESETS[initialLipKey] || LIPSTICK_PRESETS.red;
  const maskLipstickMat = new THREE.MeshPhysicalMaterial({
    color: initPreset.color,
    roughness: 0.46,
    metalness: 0.0,
    clearcoat: 0.08,
    clearcoatRoughness: 0.055,
    reflectivity: 0.96,
    sheen: 0.22,
    sheenRoughness: 0.32,
    sheenColor: new THREE.Color(initPreset.sheen),
    envMapIntensity: 0.50
  });

  function updateMouthState(jawOpen = 0.0, smileExtra = 0.0, talkPulse = 0.0, lipMorph = 0.0) {
    const mLip = clamp(lipMorph, 0.0, 1.0);
    _curTongueLipMorph = mLip;
    // ถอยชุดโพรงปาก ฟันบน-ล่าง และลิ้น 3 มิติอ้างอิงผิวริมฝีปากจริง และซ่อนสนิทเมื่อปากปิดและไม่ได้แลบลิ้น
    const zMouthRef = THREE.MathUtils.lerp(Z_FACE0_NORM, Z_FACE0_MASK, mLip);
    const safeJaw = clamp(jawOpen, -0.0018, 0.0135);
    const openPos = Math.max(0.0, safeJaw);
    _curJawOpen = openPos;

    oralInnerGroup.visible = openPos > 0.0018 || _curTongueExt > 0.015;
    tongueMesh.visible = _curTongueExt > 0.015 || _curJawOpen > 0.0018;

    oralInnerGroup.scale.set(
      THREE.MathUtils.lerp(0.82, 0.96, mLip) * (1.0 + 0.04 * smileExtra),
      THREE.MathUtils.lerp(0.80, 0.96, mLip),
      1.0
    );
    oralInnerGroup.position.set(0.0, THREE.MathUtils.lerp(-0.0394, -0.0462, mLip), zMouthRef);

    // ขยับขากรรไกรล่างและฟันล่างรองรับ jawOpen สูงสุด 0.0135 เมื่อแลบลิ้น
    lowerJawGroup.position.y = 0.0466 - safeJaw * 0.85;
    lowerJawGroup.position.z = -Z_FACE0 - openPos * 0.24;

    const openRatio = clamp((safeJaw + 0.0015) / 0.0120, 0.0, 1.0);
    tonguePivot.position.set(
      0.0,
      -0.0472 + 0.0004 * openRatio + 0.0005 * talkPulse * openRatio + 0.0008 * _curTongueExt,
      (zMouthRef - Z_FACE0) + 0.0008 * openRatio * (0.4 + 0.6 * talkPulse)
    );
    tonguePivot.rotation.x = -0.05 * openRatio * talkPulse * (1.0 - _curTongueExt);
  }

  updateTonguePose(0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
  updateMouthState(0.0, 0.0, 0.0, 0.0);
  return { group: grinGroup, maskLipstickMat, updateMouthState, updateTonguePose };
}
