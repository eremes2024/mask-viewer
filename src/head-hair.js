import * as THREE from "three";
import { clamp, smoothstep01, LIPSTICK_PRESETS, KEY_LIGHT_DIR_NORM, weldPeriodicGridNormals } from "./config.js";
import { antiqueWoodTex } from "./textures.js";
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

// ฟังก์ชันผิวหน้ากากร่วมกันระหว่าง buildAntiqueWoodenMask และ buildCranialMaskShell (ตรงกัน 0.000 มม.)
function evalCranialShellSurface(nx, ny, nz, target) {
  evalSubdivCraniumMaxSurface(nx, ny, nz, 0.1342, target, true);
  if (nz > 0.25) {
    target.z += 0.0028 * nz;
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
          vec2 mH = vec2(vBasePos.x / 0.0130, (vBasePos.y + 0.0492) / 0.0054);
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

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.uniforms.uMaskPeelPhi = faceUniforms.uMaskPeelPhi;
    shader.uniforms.uMouthOpenCut = faceUniforms.uMouthOpenCut;
    shader.uniforms.uLipReveal = defaultLipReveal;
    shader.uniforms.uLipGloss = defaultLipGloss;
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
        attribute vec3 aZone;
        attribute vec3 aHeadLocalPos;
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;
        varying vec3 vBaseFacePos;
        varying vec3 vZone;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vZone = aZone;
        vBaseFacePos = aHeadLocalPos;
        vFaceLocalPos = aHeadLocalPos;`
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
        uniform float uLipReveal;
        uniform float uLipGloss;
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
        float vFaceRoughTarget;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float isMainHeadMesh = smoothstep(0.042, 0.062, length(vBaseFacePos));

        // คำนวณขอบริมฝีปาก Per-Pixel Analytical C2 Cupid's Bow SDF (ซิงก์ 100% กับ evalLipContour ใน src/head-sculpt.js)
        float axLip = abs(vBaseFacePos.x);
        float lipRevealClamped = clamp(uLipReveal, 0.0, 1.0);
        float lipMorphW = clamp(uFaceMorph * lipRevealClamped, 0.0, 1.0);
        float mouthHalfW = mix(0.0205, 0.0225, lipMorphW);
        float uLip = clamp(axLip / mouthHalfW, 0.0, 1.35);
        float cornerLift = mix(0.0006, 0.0010, lipMorphW) * smoothstep(0.44, 1.0, uLip) * exp(-pow((uLip - 0.90) / 0.34, 2.0));
        float yPart = -0.0488 + cornerLift;
        float bowDip = mix(0.25, 0.28, lipMorphW);
        float bowLobe = mix(0.17, 0.20, lipMorphW);
        float lobeW = mix(0.0045, 0.0048, lipMorphW);
        float upperExp = mix(1.75, 1.82, lipMorphW);
        float lowerExp = mix(1.85, 1.92, lipMorphW);
        float upperPow = mix(0.76, 0.72, lipMorphW);
        float lowerPow = mix(0.72, 0.68, lipMorphW);
        float uLipC = min(1.0, uLip);
        float upperArch = pow(max(0.0, 1.0 - pow(uLipC, upperExp)), upperPow);
        float lowerArch = pow(max(0.0, 1.0 - pow(uLipC, lowerExp)), lowerPow);
        float upperShape = (1.0 - bowDip * exp(-pow(axLip / 0.0034, 2.0)) + bowLobe * exp(-pow((axLip - 0.0056) / lobeW, 2.0))) * upperArch;
        float lowerShape = (1.0 + mix(0.08, 0.11, lipMorphW) * exp(-pow((axLip - 0.0052) / 0.0062, 2.0))) * lowerArch;
        float cupidH = mix(0.0051, 0.0056, lipMorphW) * upperShape;
        float lowerH = mix(0.0061, 0.0067, lipMorphW) * lowerShape;
        float yRelLip = vBaseFacePos.y - yPart;
        float lipFrontGate = smoothstep(0.055, 0.085, vBaseFacePos.z) * isMainHeadMesh;

        // เจาะช่องเปิดปากคมเนียนเฉพาะเมื่ออ้าปากพูด/ยิ้มจริง (uMouthOpenCut > 0.14) เพื่อปิดรอยแยกกลางปากตอนพักแนบสนิทไร้โพรงดำ
        if (uMouthOpenCut > 0.14 && lipFrontGate > 0.5 && vBaseFacePos.z > 0.075) {
          float openW = mix(0.0145, 0.0172, lipMorphW) * smoothstep(0.14, 0.34, uMouthOpenCut);
          if (axLip < openW) {
            float uOpen = axLip / max(0.001, openW);
            float openArch = pow(max(0.0, 1.0 - uOpen * uOpen), 0.65);
            float openUp = 0.0018 * smoothstep(0.14, 0.68, uMouthOpenCut) * openArch;
            float openLo = 0.0026 * smoothstep(0.14, 0.68, uMouthOpenCut) * openArch;
            if (yRelLip < openUp && yRelLip > -openLo) discard;
          }
        }

        float dUpper = yRelLip - cupidH;
        float dLower = -lowerH - yRelLip;
        float dSide = axLip - mouthHalfW;
        float cornerSoft = smoothstep(0.76, 1.00, uLip);
        float dLipSDF = max(max(dUpper, dLower), dSide) + 0.0013 * cornerSoft * cornerSoft;
        float aaLip = clamp(fwidth(dLipSDF), 0.00028, 0.00095);
        float xLipBound = 1.0 - smoothstep(mouthHalfW - 0.0004, mouthHalfW + 0.0004, axLip);
        vLipMask = (1.0 - smoothstep(-aaLip, aaLip * 1.25, dLipSDF)) * xLipBound * lipFrontGate;
        vLipPartDepth = exp(-pow(yRelLip / 0.0014, 2.0)) * smoothstep(0.94, 0.22, uLip) * xLipBound;
        float tLipNorm = (yRelLip >= 0.0)
          ? (clamp(yRelLip / max(0.0012, cupidH), 0.0, 1.0) * 2.0 - 1.0)
          : (clamp(-yRelLip / max(0.0012, lowerH), 0.0, 1.0) * 2.0 - 1.0);
        vLipPlumpBell = pow(max(0.0, 1.0 - tLipNorm * tLipNorm), 1.16);

        vNeckFactor = clamp(vZone.z, 0.0, 1.0);
        // เส้นขอบหน้ากากยางสีเขียว C2 เส้นเดียว Per-Pixel (คลุมถึงครึ่งใต้คาง z ≈ 0.058 ไม่ถึงคอ เฉียงขึ้นตามแนวกรามลาดใหม่เชื่อมเข้าใบหูสีเขียวและยกเข้าหลังหู)
        float zMaskC = max(vBaseFacePos.z, -0.006);
        float rearFlatM = min(0.0, vBaseFacePos.z + 0.006);
        float maskBorderDist = (vBaseFacePos.y + 0.086) * 0.682 + (zMaskC - 0.058) * 0.731 + rearFlatM * 1.35;
        float aaBorder = clamp(fwidth(maskBorderDist), 0.00045, 0.0018);
        // ใบหู (isMainHeadMesh < 0.5) รับเนื้อยางสีเขียวเต็ม 100% ส่วนหัวหลักจบคมตามเส้นเดียว maskBorderDist = 0
        float jawMaskGate = mix(1.0, smoothstep(-aaBorder, aaBorder, maskBorderDist), isMainHeadMesh);

        vec3 headDiff = vFaceWorldPos - uHeadCenterW;
        float headDiffLen = length(headDiff);
        vec3 relHeadDir = headDiffLen > 1e-5 ? headDiff / headDiffLen : vec3(0.0, 0.0, 1.0);
        float fwdLen = length(uHeadForwardW);
        vec3 fwdNorm = fwdLen > 1e-5 ? uHeadForwardW / fwdLen : vec3(0.0, 0.0, 1.0);
        float headPhi = acos(clamp(dot(relHeadDir, fwdNorm), -1.0, 1.0)) / 3.14159265;
        vMaskFrontKeep = smoothstep(uMaskPeelPhi + 0.025, uMaskPeelPhi - 0.025, headPhi);

        // หน้ากากยางสีเขียวคลุมเต็มใบหน้า แนวกราม และใบหูเต็มใบ: ช่วง uLipReveal = 0 ยางเคลือบทับริมฝีปากเก่าเนียนสนิท ก่อนค่อยๆ แปรสภาพเป็นริมฝีปากใหม่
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
        float noseSideAO = exp(-pow((axF - 0.0092) / 0.0038, 2.0) - pow((yF - 0.0005) / 0.0135, 2.0)) * 0.16 * noseFrontGate;
        float alarCreaseAO = exp(-pow((axF - 0.0128) / 0.0028, 2.0) - pow((yF + 0.0192) / 0.0046, 2.0)) * 0.20 * noseFrontGate;
        float underTipAO = exp(-pow(axF / 0.0085, 2.0) - pow((yF + 0.0218) / 0.0036, 2.0)) * 0.16 * noseFrontGate;
        float nostrilAO = exp(-pow((axF - 0.0056) / 0.0024, 2.0) - pow((yF + 0.0228) / 0.0020, 2.0)) * 0.44 * noseFrontGate;
        float noseSculptShade = clamp(noseSideAO + alarCreaseAO + underTipAO + nostrilAO, 0.0, 0.56);

        float normAnatAO = mix(anatAO, 1.0, clamp(vNeckFactor * 1.25, 0.0, 1.0));
        vAcneRoughBoost = 0.0;
        vec3 normalFaceSkin = mix(uSkinCol * vec3(0.88, 0.78, 0.75), uSkinCol, mix(1.0, normAnatAO, 0.30 * (1.0 - vNeckFactor)));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(1.02, 0.84, 0.82), anatBlush * 0.24 * (1.0 - vNeckFactor));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(0.68, 0.48, 0.44), noseSculptShade * 0.55);

        // เงา AO ภายในแอ่งใบหู (Concha / Scapha / รูหู) เฉพาะเมชใบหู (isMainHeadMesh < 0.5)
        float earAo = mix(1.0, clamp(vZone.x, 0.22, 1.0), 1.0 - isMainHeadMesh);
        normalFaceSkin *= mix(vec3(0.76, 0.56, 0.50), vec3(1.0), earAo);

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
            float eyeExclL = exp(-pow((vFaceLocalPos.x + 0.0303) / 0.022, 2.0) - pow((vFaceLocalPos.y - 0.0146) / 0.014, 2.0));
            float eyeExclR = exp(-pow((vFaceLocalPos.x - 0.0303) / 0.022, 2.0) - pow((vFaceLocalPos.y - 0.0146) / 0.014, 2.0));
            float mouthNoseExcl = exp(-pow(vFaceLocalPos.x / 0.026, 2.0) - pow((vFaceLocalPos.y + 0.049) / 0.017, 2.0))
                                + exp(-pow(vFaceLocalPos.x / 0.015, 2.0) - pow((vFaceLocalPos.y + 0.017) / 0.014, 2.0));
            float safeSkinZone = clamp(1.0 - (eyeExclL + eyeExclR + mouthNoseExcl), 0.0, 1.0);
            vec4 blemish = texture2D(uFacialAcneMap, acneUV);
            float bW = blemish.a * acneFade * safeSkinZone;
            vec3 blemishTarget = mix(uSkinCol * vec3(0.72, 0.44, 0.42), blemish.rgb, 0.45);
            normalFaceSkin = mix(normalFaceSkin, blemishTarget, bW);
            vAcneRoughBoost = bW * 0.09;
          }
        }
        vFaceRoughTarget = mix(clamp(anatRough + vAcneRoughBoost, 0.44, 0.76), mix(0.56, 0.52, uFaceMorph), vNeckFactor);

        // ร่างหน้ากาก: หน้ากากยางสีเขียวเรียบเนียนโค้งกลมกลืน (Smooth Satin-Rubber) ไร้คิ้ว + คงมิติ AO จมูกและแอ่งใบหูสีเขียว
        float browZoneClean = exp(-pow((yF - 0.0320) / 0.0105, 2.0)) * smoothstep(0.008, 0.016, axF) * (1.0 - smoothstep(0.052, 0.064, axF));
        float cheekAoSmooth = exp(-pow((axF - 0.046) / 0.026, 2.0) - pow((yF + 0.020) / 0.028, 2.0)) * 0.72;
        float maskCleanAO = mix(anatAO, 1.0, clamp(browZoneClean + cheekAoSmooth, 0.0, 1.0));
        vec3 maskAoShade = mix(uMaskCol * vec3(0.74, 0.82, 0.68), uMaskCol, mix(1.0, maskCleanAO, 0.28));
        maskAoShade = mix(maskAoShade, uMaskCol * vec3(0.54, 0.68, 0.48), noseSculptShade * 0.52);
        float fFront = smoothstep(0.035, 0.095, vFaceLocalPos.z) * isMainHeadMesh;
        float cheekSoftLift = exp(-pow((yF + 0.006) / 0.024, 2.0)) * exp(-pow((axF - 0.036) / 0.024, 2.0));
        vec3 satinMaskCol = (maskAoShade + vec3(0.018, 0.030, 0.010) * cheekSoftLift * fFront)
                          * mix(vec3(0.62, 0.74, 0.56), vec3(1.0), earAo);

        vec3 skinOrMask = mix(normalFaceSkin, satinMaskCol, maskBaseFactor);

        // สีและมิติริมฝีปากสดใสฉ่ำวาว (ลดความหมองเมื่อทาลิปสติก uLipGloss > 0.5 และคงความละมุนธรรมชาติเมื่อเลือก none)
        float lipShadeCurve = mix(mix(0.84, 0.94, vLipGlossFactor), mix(1.08, 1.15, vLipGlossFactor), vLipPlumpBell)
                            * mix(1.0, mix(0.74, 0.86, vLipGlossFactor), vLipPartDepth * mix(0.45, 0.65, lipMorphW));
        vec3 lipShaded = uLipCol * lipShadeCurve;
        diffuseColor.rgb = mix(skinOrMask, lipShaded, vLipVisible);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        float normRoughFinal = clamp(mix(roughnessFactor, vFaceRoughTarget, 0.78), 0.44, 0.78);
        // หน้ากากยาง: เรียบเนียน Satin-Rubber (0.64) | ลิปสติก: ฉ่ำวาว 0.075 เมื่อทาสี / 0.46 เมื่อเป็นปากธรรมชาติ
        float skinMaskRough = mix(normRoughFinal, 0.64, vLocalMaskFactor);
        float lipRough = mix(0.46, 0.075, vLipGlossFactor);
        roughnessFactor = mix(skinMaskRough, lipRough, vLipVisible);`
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat = mix(0.08, 1.0, vLipGlossFactor) * vLipVisible;
          material.clearcoatRoughness = mix(0.22, 0.035, vLipGlossFactor);
        #endif
        material.specularColor *= mix(1.0, 0.28, vLocalMaskFactor);
        #ifdef USE_SHEEN
          material.sheenColor *= mix(1.0, 0.25, vLocalMaskFactor);
        #endif`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float localSss = (1.0 - vLocalMaskFactor) * (1.0 - vLipVisible * 0.55);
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
        reflectedLight.directSpecular *= specKeep;
        reflectedLight.indirectSpecular *= mix(1.0, 0.22, vLocalMaskFactor);

        // เงาฉ่ำวาวสดใสของลิปสติกอวบอิ่ม (Juicy Wet Dual-Lobe Glossy Lipstick Highlight)
        if (vLipVisible > 0.01) {
          vec3 lipViewDir = normalize(vViewPosition);
          vec3 lipHalfKey = normalize(sssLightDir + lipViewDir);
          float lipNh = max(dot(normal, lipHalfKey), 0.0);
          float lipNdl = max(sssNdl, 0.0);
          float glossAmt = mix(0.18, 1.15, vLipGlossFactor) * vLipVisible;
          float sharpGloss = pow(lipNh, 92.0) * lipNdl;
          float broadGloss = pow(lipNh, 16.0) * lipNdl * vLipPlumpBell;
          float rimSheen = pow(1.0 - clamp(dot(normal, lipViewDir), 0.0, 1.0), 2.2);
          reflectedLight.directSpecular += (vec3(1.0, 0.99, 0.98) * (1.05 * sharpGloss + 0.34 * broadGloss) + uLipSheenCol * 0.36 * rimSheen) * glossAmt;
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
  const uSegs = 56;
  const vSegs = 44;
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

      // โครงร่างใบหูมนุษย์ผู้หญิง: ส่วนบนโค้งมนเต็มรูป กลางหลังเรียวเล็กน้อย ติ่งหูมนอิ่มเชื่อมกลืนแก้ม (ลบลักษณะแผ่นบางแหลมแบบหูเอลฟ์)
      const upperSpread = 1.0 + 0.16 * Math.exp(-Math.pow((v - 0.25) / 0.22, 2));
      const midPinch = 1.0 - 0.06 * Math.exp(-Math.pow((v - 0.68) / 0.14, 2));
      const lobeNarrow = 1.0 - 0.18 * smoothstep01((v - 0.74) / 0.26);
      const ry = 0.0258;
      const rz = 0.0148 * upperSpread * midPinch * lobeNarrow;
      const rx = 0.0058;

      const py = cosP * ry;
      let pz = sinP * cosT * rz;
      // เฉียงแนวแกนใบหูไปด้านหลัง ~11 องศาตามกายวิภาคจริง
      pz -= py * 0.19;
      // กดด้านหน้าใบหูชิดโคนติดกะโหลกอย่างเป็นธรรมชาติ
      if (cosT > 0) pz *= 0.82;

      let px = sinP * sinT * rx;
      const outerW = smoothstep01((side * sinT + 0.05) / 0.35);
      const backFlare = smoothstep01((-cosT + 0.28) / 1.28);
      const midHeight = Math.sin(v * Math.PI);

      // 1. ขอบใบหูม้วนหนา (Rolled Helix) จากโคนหน้าอ้อมด้านบนและขอบหลังลงสู่ติ่งหูมน
      const helixOuter = Math.exp(-Math.pow((cosT + 0.86) / 0.24, 2)) * smoothstep01((0.86 - v) / 0.18) * midHeight;
      const helixTop = Math.exp(-Math.pow((v - 0.14) / 0.10, 2)) * smoothstep01((-cosT + 0.68) / 0.88);
      const helixCrus = Math.exp(-Math.pow((v - 0.43) / 0.070, 2)) * Math.exp(-Math.pow((cosT - 0.44) / 0.28, 2));

      // 2. ร่อง Scapha ระหว่างขอบ Helix กับสัน Antihelix
      const scaphaGroove = Math.exp(-Math.pow((cosT + 0.54) / 0.16, 2)) * Math.exp(-Math.pow((v - 0.42) / 0.24, 2));
      const triangularFossa = Math.exp(-Math.pow((v - 0.26) / 0.07, 2)) * Math.exp(-Math.pow((cosT - 0.04) / 0.22, 2));

      // 3. สันในรูปตัว Y (Antihelix stem + superior & inferior crura)
      const antiHelixStem = Math.exp(-Math.pow((cosT + 0.22) / 0.17, 2)) * Math.exp(-Math.pow((v - 0.50) / 0.20, 2));
      const antiHelixSup = Math.exp(-Math.pow((cosT + 0.20 - (0.36 - v) * 0.92) / 0.15, 2)) * Math.exp(-Math.pow((v - 0.25) / 0.11, 2));
      const antiHelixInf = Math.exp(-Math.pow((cosT - 0.02 - (0.38 - v) * 0.65) / 0.15, 2)) * Math.exp(-Math.pow((v - 0.35) / 0.08, 2));
      const antiHelix = Math.max(antiHelixStem, Math.max(antiHelixSup * 0.85, antiHelixInf * 0.85));

      // 4. แอ่งใบหู (Concha) + ช่องรูหู (Auditory Meatus)
      const conchaBowl = Math.exp(-Math.pow((v - 0.54) / 0.18, 2)) * Math.exp(-Math.pow((cosT - 0.22) / 0.30, 2));
      const earCanal = Math.exp(-Math.pow((v - 0.57) / 0.085, 2)) * Math.exp(-Math.pow((cosT - 0.46) / 0.17, 2));

      // 5. ติ่งหน้าหู (Tragus), Antitragus และติ่งหูมนอิ่ม (Earlobe) เชื่อมเนียนข้างแก้ม
      const tragusBump = Math.exp(-Math.pow((v - 0.58) / 0.090, 2)) * Math.exp(-Math.pow((cosT - 0.78) / 0.20, 2));
      const antiTragus = Math.exp(-Math.pow((v - 0.72) / 0.075, 2)) * Math.exp(-Math.pow((cosT - 0.08) / 0.19, 2));
      const lobePlump = Math.exp(-Math.pow((v - 0.86) / 0.13, 2)) * Math.exp(-Math.pow((cosT + 0.04) / 0.58, 2));

      const relief = 0.0056 * (helixOuter + 0.68 * helixTop)
        + 0.0024 * helixCrus
        - 0.0026 * scaphaGroove
        - 0.0022 * triangularFossa
        + 0.0040 * antiHelix
        - 0.0046 * conchaBowl
        - 0.0032 * earCanal
        + 0.0040 * tragusBump
        + 0.0024 * antiTragus
        + 0.0034 * lobePlump;

      // โคนหน้าฝังเข้ากะโหลกสนิทกันช่องโหว่ และแนบขอบหลังชิดกะโหลกอย่างเป็นธรรมชาติ (ลดการกางออกข้าง)
      const rootEmbed = smoothstep01((cosT - 0.28) / 0.72) * 0.0040;
      px += side * (0.0068 * backFlare * (0.34 + 0.66 * midHeight) - rootEmbed + outerW * relief);

      // เก็บค่า AO แอ่งใบหูลงใน aZone.x (faceMat นำไปสร้างเงาลึกตื้นใน Concha/Scapha/รูหูเมื่อ isMainHeadMesh < 0.5)
      const cavityShade = outerW * clamp(
        0.48 * conchaBowl + 0.64 * earCanal + 0.28 * scaphaGroove + 0.24 * triangularFossa,
        0.0,
        0.70
      );
      const earAoVal = clamp(1.0 - cavityShade, 0.30, 1.0);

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
            vec2 mH = vec2(vBasePos.x / mRx, (vBasePos.y + 0.0492) / mRy);
            if (dot(mH, mH) < 1.0) discard;
          }
        }
        // ใช้สมการแนวกราม/ใต้คาง jawMaskGate เดียวกับ faceMat เป๊ะ 100% ห้ามเนื้อไม้หรือยางสีเขียวล้นลงลำคอแม้แต่เฟรมเดียว
        float aaJaw = max(fwidth(vNeckFactor), 0.018);
        float jawMaskGate = 1.0 - smoothstep(0.46 - aaJaw, 0.54 + aaJaw, vNeckFactor);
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
  shellMat.customProgramCacheKey = () => 'cranial-mask-shell-jawcut-v10';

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

// ฟังก์ชันสร้างรูปทรงกรอบแว่นเด็กเนิร์ดทรงกลมมนอมเหลี่ยมเล็กน้อย (Squircle Nerd Frame)
function evalNerdFrameXY(angle, rx, ry, power = 0.74) {
  const ca = Math.cos(angle);
  const sa = Math.sin(angle);
  const sx = Math.sign(ca) * Math.pow(Math.abs(ca), power) * rx;
  const sy = Math.sign(sa) * Math.pow(Math.abs(sa), power) * ry;
  // ยกมุมบนนอกและทำขอบล่างโค้งละมุนเล็กน้อยแบบกรอบเด็กเรียนคลาสสิก
  return { x: sx, y: sy };
}

function warpBufferGeoToNerdSquircle(geo, rx, ry, power = 0.74) {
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

export function createThickNerdFrameGeometry(rx = 0.0218, ry = 0.0182, tubeRadius = 0.0035, segs = 48) {
  const pts = [];
  for (let i = 0; i < segs; i++) {
    const ang = (i / segs) * Math.PI * 2;
    const p = evalNerdFrameXY(ang, rx, ry, 0.74);
    // โค้งรับหน้าเล็กน้อย (Subtle face wrap)
    const zCurve = -0.0014 * Math.pow(p.x / rx, 2);
    pts.push(new THREE.Vector3(p.x, p.y, zCurve));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  return new THREE.TubeGeometry(curve, segs, tubeRadius, 14, true);
}

// สร้างเลนส์แว่นสายตาสั้นหนาสูง (High-Myopia Thick Concave Lenses) ทรงกลมมนอมเหลี่ยมพอดีกรอบเด็กเนิร์ด
// มองเห็นความหนาของขอบแก้วเลนส์และวงแหวนหักเหแสงซ้อนชั้นชัดในมุมเฉียงและด้านข้าง โดยกลางเลนส์ใสเห็นดวงตาชัดเจน
export function createThickMyopiaLensGroup(glassLensMat, glassEdgeMat, rx = 0.0214, ry = 0.0178) {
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
  warpBufferGeoToNerdSquircle(bodyGeo, rx, ry, 0.74);
  const bodyMesh = new THREE.Mesh(bodyGeo, glassLensMat);
  g.add(bodyMesh);

  // 2. แถบขอบสันเลนส์แก้วหนาด้านข้าง (มองเห็นความหนาแก้วสะท้อนแสงชัดจากมุมเฉียงและมุมด้านข้าง)
  const rimBandGeo = new THREE.CylinderGeometry(0.992, 0.992, 0.0078, 44, 1, true);
  rimBandGeo.rotateX(Math.PI / 2);
  warpBufferGeoToNerdSquircle(rimBandGeo, rx, ry, 0.74);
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
      const p = evalNerdFrameXY(ang, rx * rs.scale, ry * rs.scale, 0.74);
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


// โดมผมคลุมศีรษะเรียบเนียน (ขอบม้วนโค้ง Cosine 6 วง ไร้สันหัก 90° + เชื่อม Normal รอยต่อ)
export function createClosedPoleHairCapGeometry(opts) {
  const {
    minNyFn,
    crownRadius = 0.1322,
    frontPuff = 0.0024,
    backPuff = 0.0036,
    sidePuff = 0.0,
    partGroove = 0.0,
    earCoverWeight = 0.0,
    isMaskCap = false
  } = opts;
  const evalSurfFn = isMaskCap ? sculptMaskLatexHeadPoint : sculptHeadSurfacePoint;

  const azSegs = 112;
  const domeSegs = 52;
  const rimRings = 6;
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
      const ny = clamp(baseNy - 0.0045 * Math.sin(rimReturnT * Math.PI * 0.5), -0.985, 0.9999);
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const frontW = Math.max(0.0, Math.cos(az));
      const backW = Math.max(0.0, -Math.cos(az));
      const sideW = Math.abs(Math.sin(az));
      const domeBell = Math.sin(clamp(domeT * 0.92 + 0.04, 0.0, 1.0) * Math.PI);
      // เรียวความหนาลงอย่างนุ่มนวลช่วงขอบหน้าม้า ไม่ให้ป่องเป็นกันสาดเหลี่ยม
      const rimSoftTaper = 1.0 - 0.30 * smoothstep01((domeT - 0.74) / 0.26) * frontW;
      // เกลี่ยท้ายทอยให้แนบสนิทกับกะโหลกและโคนคอทั้งสองร่าง ห้ามยื่นเป็นติ่งเหลี่ยมหรือหมวกกันน็อก
      const napeHug = (ny < -0.20) ? smoothstep01((-0.20 - ny) / 0.48) * backW : 0.0;
      const sideTempleBell = sideW * Math.sin(clamp(domeT * 0.88 + 0.06, 0.0, 1.0) * Math.PI) * (1.0 - 0.72 * napeHug);
      // ร่องแสกกลางอ่อนๆ ด้านหน้ากระหม่อมเพื่อความสมจริงของผมหนานุ่ม
      const partDip = partGroove > 0.0001
        ? partGroove * Math.exp(-Math.pow(az / 0.16, 2)) * frontW * Math.sin(clamp(domeT * 0.95, 0.0, 1.0) * Math.PI)
        : 0.0;
      let rOuter = crownRadius
        + (frontPuff * frontW * rimSoftTaper + backPuff * backW * (1.0 - 0.88 * napeHug)) * domeBell
        + sidePuff * sideTempleBell
        - partDip
        - 0.0044 * napeHug;

      if (earCoverWeight > 0.001) {
        const earW = Math.exp(-Math.pow((Math.abs(az) - 1.50) / 0.36, 2))
          * Math.exp(-Math.pow((ny + 0.03) / 0.34, 2));
        rOuter += 0.0042 * earW * earCoverWeight;
      }

      const rInner = ny < -0.78 ? 0.116 : (napeHug > 0.01 ? THREE.MathUtils.lerp(0.1272, 0.1230, napeHug) : 0.1272);
      const rollEase = 0.5 - 0.5 * Math.cos(rimReturnT * Math.PI);
      const rFinal = rimReturnT <= 0.001
        ? rOuter
        : THREE.MathUtils.lerp(rOuter, rInner, rollEase);

      evalSurfFn(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u * 2.0, 1.0 - domeT * 0.94 - rimReturnT * 0.06);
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

// 1A. พื้นผมร่างปกติ: วอลุ่มหนานุ่มสมส่วนแนบรับกะโหลกและท้ายทอยที่กระชับขึ้น (พร้อมร่องแสกกลางอ่อนๆ)
export function createNormalPonytailCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1328,
    frontPuff: 0.0040,
    backPuff: 0.0030,
    sidePuff: 0.0036,
    partGroove: 0.0018,
    earCoverWeight: 0.0,
    minNyFn(az) {
      const a = Math.abs(az);
      // ไรผมหน้าผากโค้งอ่อนหวานรับหน้าผากและขมับอย่างเป็นธรรมชาติ
      if (a <= 0.84) {
        const t = a / 0.84;
        return 0.475 - 0.175 * smoothstep01(t);
      }
      if (a <= 1.36) {
        const t = (a - 0.84) / 0.52;
        return THREE.MathUtils.lerp(0.300, 0.145, smoothstep01(t));
      }
      // โค้งมนโอบเหนือใบหู 3 มิติ (ear az ≈ 1.54..2.02)
      if (a <= 1.98) {
        const earArch = Math.sin(((a - 1.36) / 0.62) * Math.PI);
        return 0.145 + 0.095 * earArch;
      }
      // โค้งรวบไล่ระดับลงจากหลังใบหูแนบท้ายทอยจนถึงต้นคออย่างนุ่มนวล ไร้ขอบตัดเหลี่ยมแนวนอน
      if (a <= 2.78) {
        const t = (a - 1.98) / 0.80;
        return THREE.MathUtils.lerp(0.145, -0.62, smoothstep01(t));
      }
      const napeT = (a - 2.78) / (Math.PI - 2.78);
      return THREE.MathUtils.lerp(-0.62, -0.66, smoothstep01(napeT));
    }
  });
}

// 1B. ช่อผมหางม้าผู้หญิงหนานุ่มพริ้วสวยแบบ S-Wave Cascade แนบรับท้ายทอยที่กระชับขึ้น
export function createHighPonytailGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.064, -0.072),
    new THREE.Vector3(0.0, 0.070, -0.092),
    new THREE.Vector3(0.002, 0.064, -0.126),
    new THREE.Vector3(0.006, 0.028, -0.150),
    new THREE.Vector3(0.003, -0.030, -0.162),
    new THREE.Vector3(-0.005, -0.096, -0.150),
    new THREE.Vector3(-0.003, -0.160, -0.164),
    new THREE.Vector3(0.005, -0.216, -0.152),
    new THREE.Vector3(0.002, -0.262, -0.166)
  ]);

  const rings = 60;
  const segs = 36;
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

  // จุดยอดปิดโคนหางม้าด้านใน (ฝังลึกเข้าในโดมศีรษะ ป้องกันช่องกลวงจากทุกมุมมอง)
  const pRoot = curve.getPointAt(0);
  positions.push(pRoot.x, pRoot.y, pRoot.z);
  uvs.push(0.5, 0.0);
  skinIndices.push(0, 0, 0, 0);
  skinWeights.push(1, 0, 0, 0);
  const rootPoleIdx = 0;

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tang).normalize();
    nrm.crossVectors(tang, sideRef).normalize();
    binorm.crossVectors(nrm, tang).normalize();

    // โคนรวบกระชับเข้ายางรัดผม (u ≈ 0.11) -> กลางช่อแผ่หนานุ่มเป็นลอน S-wave -> ปลายเรียวพริ้วเป็นธรรมชาติ
    let rx, rz;
    if (u < 0.11) {
      const k = smoothstep01(u / 0.11);
      rx = THREE.MathUtils.lerp(0.013, 0.0205, k);
      rz = THREE.MathUtils.lerp(0.013, 0.0190, k);
    } else if (u < 0.24) {
      const k = smoothstep01((u - 0.11) / 0.13);
      rx = THREE.MathUtils.lerp(0.0205, 0.042, k);
      rz = THREE.MathUtils.lerp(0.0190, 0.032, k);
    } else {
      const t = (u - 0.24) / 0.76;
      const waveFull = 1.0 + 0.14 * Math.sin(t * Math.PI * 3.0);
      const fullness = Math.sin(Math.pow(t, 0.66) * Math.PI) * waveFull;
      const taper = Math.pow(Math.max(0.0, 1.0 - t), 0.74);
      const tipCap = t > 0.88 ? Math.sqrt(Math.max(0.002, 1.0 - Math.pow((t - 0.88) / 0.12, 2))) : 1.0;
      rx = (0.007 + 0.034 * fullness + 0.009 * taper) * tipCap;
      rz = (0.006 + 0.025 * fullness + 0.007 * taper) * tipCap;
    }

    let w0 = Math.max(0, 1.0 - u * 3.0);
    let w1 = Math.max(0, 1.0 - Math.abs(u - 0.33) * 3.0);
    let w2 = Math.max(0, 1.0 - Math.abs(u - 0.66) * 3.0);
    let w3 = Math.max(0, 1.0 - (1.0 - u) * 3.0);
    const sum = w0 + w1 + w2 + w3;
    w0 /= sum; w1 /= sum; w2 /= sum; w3 /= sum;

    const waveEnv = smoothstep01((u - 0.11) / 0.16) * Math.sin(clamp(u, 0.0, 1.0) * Math.PI);
    for (let is = 0; is <= segs; is++) {
      const v = is / segs;
      const a = v * Math.PI * 2;
      const strandWave = 1.0 + (0.095 * Math.sin(a * 5.0 + u * 6.5) + 0.048 * Math.sin(a * 9.0 - u * 8.0)) * waveEnv;
      const lx = Math.cos(a) * rx * strandWave;
      const lz = Math.sin(a) * rz * strandWave;
      positions.push(
        pt.x + binorm.x * lx + nrm.x * lz,
        pt.y + binorm.y * lx + nrm.y * lz,
        pt.z + binorm.z * lx + nrm.z * lz
      );
      uvs.push(v * 1.5, u * 2.2);
      skinIndices.push(0, 1, 2, 3);
      skinWeights.push(w0, w1, w2, w3);
    }
  }

  // จุดยอดปิดปลายหางม้า (Watertight Tip Pole)
  const pTip = curve.getPointAt(1);
  const tipPoleIdx = positions.length / 3;
  positions.push(pTip.x, pTip.y, pTip.z);
  uvs.push(0.5, 2.0);
  skinIndices.push(0, 1, 2, 3);
  skinWeights.push(0, 0, 0, 1);

  const st = segs + 1;
  // ปิดฝาโคนหางม้า (Outward Winding)
  for (let is = 0; is < segs; is++) {
    const r0a = 1 + is;
    const r0b = r0a + 1;
    indices.push(rootPoleIdx, r0b, r0a);
  }
  // ผิวนอกตลอดลำช่อผม: (b - a) x (c - a) = nrm x tang = +binorm (ชี้ออกด้านนอก 100%)
  for (let ir = 0; ir < rings; ir++) {
    const row0 = 1 + ir * st;
    const row1 = row0 + st;
    for (let is = 0; is < segs; is++) {
      const a = row0 + is, b = a + 1, c = row1 + is, d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }
  // ปิดฝาปลายหางม้า (Outward Winding)
  const lastRow = 1 + rings * st;
  for (let is = 0; is < segs; is++) {
    const la = lastRow + is;
    const lb = la + 1;
    indices.push(la, lb, tipPoleIdx);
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
  b0.position.copy(pRoot);
  b0.add(b1); b1.add(b2); b2.add(b3);
  
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  curve.getPointAt(0.33, p1);
  curve.getPointAt(0.66, p2);
  curve.getPointAt(1.0, p3);
  b1.position.copy(p1).sub(b0.position);
  b2.position.copy(p2).sub(p1);
  b3.position.copy(p3).sub(p2);

  return { geo, bones: [b0, b1, b2, b3] };
}

// 1C. ปอยผมข้างขมับอ่อนนุ่มโค้งรับหน้าใบหู (ลบเส้นปอยแข็งที่ทิ่มเฉียงทับแก้มในมุมข้าง ให้โค้งนุ่มรับใบหูเหมือน 13144_2.jpg)
export function createNormalFaceFramingStrandGeometry(side) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.062, 0.058, 0.036),
    new THREE.Vector3(side * 0.071, 0.036, 0.020),
    new THREE.Vector3(side * 0.073, 0.014, 0.008),
    new THREE.Vector3(side * 0.071, -0.008, -0.002),
    new THREE.Vector3(side * 0.066, -0.026, -0.008)
  ]);

  const rings = 24, segs = 12;
  const positions = [], uvs = [], indices = [];
  const pt = new THREE.Vector3(), tang = new THREE.Vector3();
  const sideRef = new THREE.Vector3(0, 0, 1);
  const nrm = new THREE.Vector3(), binorm = new THREE.Vector3();

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tang).normalize();
    nrm.crossVectors(tang, sideRef).normalize();
    binorm.crossVectors(nrm, tang).normalize();

    const rootFade = smoothstep01(u / 0.20);
    const tipFade = Math.pow(Math.max(0.01, 1.0 - smoothstep01((u - 0.45) / 0.55)), 0.90);
    const rx = (0.0018 + 0.0022 * Math.sin(u * Math.PI * 0.85)) * rootFade * tipFade;
    const rz = (0.0011 + 0.0013 * Math.sin(u * Math.PI)) * rootFade * tipFade;

    for (let is = 0; is <= segs; is++) {
      const v = is / segs;
      const a = v * Math.PI * 2;
      const lx = Math.cos(a) * rz;
      const lz = Math.sin(a) * rx;
      positions.push(
        pt.x + nrm.x * lx + binorm.x * lz,
        pt.y + nrm.y * lx + binorm.y * lz,
        pt.z + nrm.z * lx + binorm.z * lz
      );
      uvs.push(v, u * 1.4);
    }
  }

  const st = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    const r0 = ir * st, r1 = r0 + st;
    for (let is = 0; is < segs; is++) {
      const a = r0 + is, b = a + 1, c = r1 + is, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 2A. พื้นผมร่างหน้ากากทัดโอบหลังใบหู: วอลุ่มสมส่วนแนบรับท้ายทอยกระชับ ปิดกระหม่อมทึบ 100% พร้อมเผยใบหูสีเขียวชัดทุกมุม
export function createMaskFullCoverageCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1324,
    frontPuff: 0.0038,
    backPuff: 0.0028,
    sidePuff: 0.0034,
    earCoverWeight: 0.0,
    isMaskCap: true,
    minNyFn(az) {
      const a = Math.abs(az);
      // ช่วงหน้าผากเว้นรับหน้าม้าปัดข้างและมุมแสกอย่างสะอาดตา
      if (a <= 0.78) {
        return 0.48;
      }
      // โค้งเรียวตามขมับเหนือหน้าใบหู
      if (a <= 1.32) {
        const t = (a - 0.78) / 0.54;
        return THREE.MathUtils.lerp(0.48, 0.24, smoothstep01(t));
      }
      // ทัดโค้งโอบเหนือขอบใบหู (ear az ≈ 1.54..2.02) เปิดเผยใบหูเคลือบยางสีเขียวชัดเจนทั้งมุมหน้า ข้าง 90° และหลัง
      if (a <= 2.04) {
        const earArch = Math.sin(((a - 1.32) / 0.72) * Math.PI);
        return 0.24 + 0.085 * earArch;
      }
      // โอบหลังใบหูลงสู่ท้ายทอยรับมวยผมต่ำทึบสนิท 100%
      if (a <= 2.46) {
        const t = (a - 2.04) / 0.42;
        return THREE.MathUtils.lerp(0.24, -0.70, smoothstep01(t));
      }
      return -0.70;
    }
  });
}

// 2B. หน้าม้าปัดข้างร่างหน้ากากหนานุ่มละมุน (ปัดเฉียงโค้งรับหน้าผากสีเขียวส่วนบน กลืนเข้าโดมผมไร้สันขอบแข็งในมุมข้าง)
export function createMaskSideSweptBangsGeometry() {
  const uSegs = 80;
  const vSegs = 36;
  const rimRings = 5;
  const totalV = vSegs + rimRings;
  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  const azMin = -1.06;
  const azMax = 1.06;
  const azPart = 0.46;

  function bangsBottomNy(az) {
    if (az <= azPart) {
      const s = (azPart - az) / (azPart - azMin);
      const arch = Math.sin(Math.min(1.0, s * 1.10) * Math.PI * 0.5);
      const cheekDrop = smoothstep01((s - 0.72) / 0.28) * 0.22;
      return 0.58 - 0.25 * arch - cheekDrop;
    }
    const s = (az - azPart) / (azMax - azPart);
    return THREE.MathUtils.lerp(0.58, 0.06, Math.pow(s, 1.30));
  }

  for (let iv = 0; iv <= totalV; iv++) {
    const v = Math.min(1.0, iv / vSegs);
    const rimT = iv > vSegs ? (iv - vSegs) / rimRings : 0.0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const az = THREE.MathUtils.lerp(azMin, azMax, u);
      const nyTop = 0.96;
      const nyBot = bangsBottomNy(az);
      const ny = THREE.MathUtils.lerp(nyTop, nyBot, Math.pow(v, 0.92)) - 0.0035 * Math.sin(rimT * Math.PI * 0.5);
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const partNotch = 1.0 - 0.40 * Math.exp(-Math.pow((az - azPart) / 0.09, 2)) * smoothstep01((v - 0.48) / 0.52);
      const topBlend = smoothstep01(v / 0.46);
      const sideFade = Math.sin(clamp(u, 0.0, 1.0) * Math.PI);
      const puff = (0.0032 * Math.sin(clamp(v * 0.88 + 0.06, 0, 1) * Math.PI) * partNotch)
        * topBlend * Math.pow(sideFade, 0.55);

      const topTuck = (1.0 - smoothstep01(v / 0.44)) * 0.0036;
      const sideTuck = (1.0 - smoothstep01(Math.min(u, 1.0 - u) / 0.18)) * 0.0046;
      const rOuter = 0.1334 + puff - topTuck - sideTuck;
      const rInner = 0.1280;
      const rollEase = 0.5 - 0.5 * Math.cos(rimT * Math.PI);
      const rFinal = rimT <= 0.001 ? rOuter : THREE.MathUtils.lerp(rOuter, rInner, rollEase);

      sculptMaskLatexHeadPoint(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u, v);
    }
  }

  // เกลี่ยพื้นผิวด้านใน 6 รอบให้หน้าม้าทิ้งตัวโค้งนุ่มไร้สันแข็งในมุมด้านข้าง
  const st = uSegs + 1;
  const posArr = Float32Array.from(positions);
  const tmpArr = Float32Array.from(positions);
  for (let pass = 0; pass < 6; pass++) {
    tmpArr.set(posArr);
    for (let iv = 1; iv < totalV; iv++) {
      for (let iu = 1; iu < uSegs; iu++) {
        const c = (iv * st + iu) * 3;
        const l = c - 3, r = c + 3, uIdx = c - st * 3, dIdx = c + st * 3;
        for (let k = 0; k < 3; k++) {
          tmpArr[c + k] = posArr[c + k] * 0.65 + (posArr[l + k] + posArr[r + k] + posArr[uIdx + k] + posArr[dIdx + k]) * 0.0875;
        }
      }
    }
    posArr.set(tmpArr);
  }

  for (let iv = 0; iv < totalV; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 2C. ปั้นมวยผมต่ำทรงกลมป่องนุ่มละมุนที่ท้ายทอย (Voluminous Low Bun)
export function createSculptedBunGeometry(radius, twistWaves = 5, twistAmp = 0.028) {
  const geo = new THREE.SphereGeometry(radius, 48, 36);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const ang = Math.atan2(x, z);
    const elev = y / r;
    const swirl = Math.sin(ang * twistWaves + elev * 3.8) * twistAmp * (1.0 - elev * elev * 0.6);
    const s = 1.0 + swirl;
    pos.setXYZ(i, x * s, y * s, z * s);
  }
  geo.computeVertexNormals();
  return geo;
}

// 2D. ผมบ๊อบข้างร่างหน้ากากเรียบเนียน (ฝังโคนบนกลืนเข้าโดมผมไร้สันตั้งเหลี่ยมตรงขมับ + ปลายโค้งงุ้มละมุน)
export function createMaskCurvedSideLockGeometry(side, opts) {
  const {
    zFrontTop, zFrontCheek, zFrontTip,
    zBackTop, zBackBot,
    yTop, yTip,
    puffMax, inwardCurl
  } = opts;

  const uSegs = 40;
  const vSegs = 44;
  const innerPts = [];
  const outerPts = [];
  const uvs = [];
  const pHead = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const topMerge = smoothstep01(v / 0.34);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const yBotU = THREE.MathUtils.lerp(yTip, yTip + 0.014, smoothstep01(u));
      const y = THREE.MathUtils.lerp(yTop, yBotU, v);

      const zF = v < 0.52
        ? THREE.MathUtils.lerp(zFrontTop, zFrontCheek, smoothstep01(v / 0.52))
        : THREE.MathUtils.lerp(zFrontCheek, zFrontTip, smoothstep01((v - 0.52) / 0.48));
      const zB = THREE.MathUtils.lerp(zBackTop, zBackBot, v);
      const z = THREE.MathUtils.lerp(zF, zB, u);

      const nyApprox = clamp(y / 0.130, -0.98, 0.98);
      const nzApprox = clamp(z / 0.134, -0.96, 0.96);
      const nxMag = Math.sqrt(Math.max(0.02, 1.0 - nyApprox * nyApprox - nzApprox * nzApprox));
      sculptMaskLatexHeadPoint(side * nxMag, nyApprox, nzApprox, 0.1310, pHead, false);

      // จมโคนผมด้านบน (v < 0.34) เข้าในโดมผมอย่างเนียนสนิท ลบขอบแผ่นตั้งเหลี่ยมตรงขมับ 100%
      const topTuckIn = (1.0 - topMerge) * 0.0072;
      let baseAbsX = Math.abs(pHead.x) + 0.0022 * topMerge - topTuckIn;

      const jawCurlT = Math.pow(smoothstep01((v - 0.48) / 0.52), 1.35);
      const minSafeHeadX = y > -0.102 ? (Math.abs(pHead.x) + 0.0026 * topMerge - topTuckIn) : 0.044;
      const innerAbsX = Math.max(minSafeHeadX, baseAbsX - inwardCurl * jawCurlT * (1.0 - 0.55 * u));

      const uProfile = Math.pow(Math.sin(clamp(u, 0.01, 0.99) * Math.PI), 0.65)
        * (u > 0.66 ? smoothstep01((1.02 - u) / 0.36) : 1.0);
      const tipTaper = v > 0.68 ? Math.sqrt(Math.max(0.01, 1.0 - Math.pow((v - 0.68) / 0.32, 2))) : 1.0;
      const midPuff = 0.42 + 0.58 * Math.sin(clamp(v * 0.92 + 0.05, 0, 1) * Math.PI);
      const thick = puffMax * Math.pow(topMerge, 1.45) * midPuff * tipTaper * uProfile;

      innerPts.push(side * innerAbsX, y, z);
      outerPts.push(side * (innerAbsX + thick), y, z);
      uvs.push(u, v);
    }
  }

  // เกลี่ยผิวชั้นนอก 4 รอบให้ปอยผมบ๊อบโค้งนุ่มละมุน
  const st = uSegs + 1;
  const outArr = Float32Array.from(outerPts);
  const tmpArr = Float32Array.from(outerPts);
  for (let pass = 0; pass < 4; pass++) {
    tmpArr.set(outArr);
    for (let iv = 1; iv < vSegs; iv++) {
      for (let iu = 1; iu < uSegs; iu++) {
        const c = (iv * st + iu) * 3;
        const l = c - 3, r = c + 3, uIdx = c - st * 3, dIdx = c + st * 3;
        for (let k = 0; k < 3; k++) {
          tmpArr[c + k] = outArr[c + k] * 0.64 + (outArr[l + k] + outArr[r + k] + outArr[uIdx + k] + outArr[dIdx + k]) * 0.09;
        }
      }
    }
    outArr.set(tmpArr);
  }

  const positions = [...outArr, ...innerPts];
  const fullUvs = [...uvs, ...uvs];
  const indices = [];
  const layerOffset = (uSegs + 1) * (vSegs + 1);

  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
      const ai = layerOffset + a, bi = layerOffset + b, ci = layerOffset + c, di = layerOffset + d;
      if (side > 0) {
        indices.push(a, c, b, b, c, d);
        indices.push(ai, bi, ci, bi, di, ci);
      } else {
        indices.push(a, b, c, b, d, c);
        indices.push(ai, ci, bi, bi, ci, di);
      }
    }
  }

  for (let iv = 0; iv < vSegs; iv++) {
    const f0 = iv * st, f1 = (iv + 1) * st;
    const fi0 = layerOffset + f0, fi1 = layerOffset + f1;
    const k0 = iv * st + uSegs, k1 = (iv + 1) * st + uSegs;
    const ki0 = layerOffset + k0, ki1 = layerOffset + k1;
    if (side > 0) {
      indices.push(f0, fi0, f1, f1, fi0, fi1);
      indices.push(k0, k1, ki0, k1, ki1, ki0);
    } else {
      indices.push(f0, f1, fi0, f1, fi1, fi0);
      indices.push(k0, ki0, k1, k1, ki0, ki1);
    }
  }
  for (let iu = 0; iu < uSegs; iu++) {
    const b0 = vSegs * st + iu, b1 = b0 + 1;
    const bi0 = layerOffset + b0, bi1 = layerOffset + b1;
    if (side > 0) indices.push(b0, bi0, b1, b1, bi0, bi1);
    else indices.push(b0, b1, bi0, b1, bi1, bi0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(fullUvs, 2));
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
  const HEAD_R = 0.128;
  const Z_FACE0 = evalSubdivFaceZ(0, -0.0496, HEAD_R);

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

  // 1. โพรงปากด้านในเว้าลึก 3 มิติ (Recessed 3D Oral Cavity Pocket) ซ่อนหลังขอบริมฝีปากมิดชิดไร้ช่องโหว่
  const cavUSegs = 48;
  const cavVSegs = 24;
  const cavPos = [];
  const cavIdx = [];

  // จุดก้นโพรงปากด้านในลึก -16.5 มม.
  cavPos.push(0.0, -0.0502, Z_FACE0 - 0.0175);
  for (let ir = 1; ir <= cavVSegs; ir++) {
    const rf = ir / cavVSegs;
    for (let iu = 0; iu <= cavUSegs; iu++) {
      const a = (iu / cavUSegs) * Math.PI * 2;
      const rx = 0.0218 * rf;
      const ry = 0.0088 * rf;
      const x = Math.cos(a) * rx;
      const smileLift = 0.0024 * Math.pow(x / 0.0195, 2);
      const y = -0.0498 + smileLift + Math.sin(a) * ry;
      const zSurf = evalSubdivFaceZ(x, y, HEAD_R);
      const depth = 0.0012 + 0.0163 * (1.0 - rf * rf);
      cavPos.push(x, y, zSurf - depth);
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
  cavityGeo.setIndex(cavIdx);
  cavityGeo.computeVertexNormals();

  const oralInnerGroup = new THREE.Group();
  oralInnerGroup.position.set(0.0, -0.0498, Z_FACE0);
  grinGroup.add(oralInnerGroup);

  const cavityMat = new THREE.MeshStandardMaterial({
    color: 0x22090d,
    roughness: 0.88,
    metalness: 0.0,
    side: THREE.DoubleSide
  });
  const cavityMesh = new THREE.Mesh(cavityGeo, cavityMat);
  cavityMesh.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(cavityMesh);

  // 2. ชุดฟันบน-ล่าง 3 มิติแยกซี่ตามกายวิภาคพร้อมเหงือกชมพูโค้ง (Individual Anatomical 3D Teeth + Gingiva):
  // ฟันตัดกลาง ฟันตัดข้าง ฟันเขี้ยว และฟันกรามน้อยแยกซี่มนสวย เคลือบฟันขาวนวลพร้อมเงาซอกฟันสมจริงแบบภาพต้นแบบ
  const teethSssUniform = { value: 0.48 };
  const teethMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.17,
    metalness: 0.0,
    clearcoat: 0.72,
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
    const enamelCenter = new THREE.Color(0xf7f2e8);
    const enamelNeck = new THREE.Color(0xe6d8c3);
    const enamelTip = new THREE.Color(0xf0eee8);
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
    const archRx = isUpper ? 0.0172 : 0.0156;
    const archDepth = 0.0102;
    const zFront = Z_FACE0 - (isUpper ? 0.0024 : 0.0036);
    const yGumBase = isUpper ? -0.0434 : -0.0560;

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
        const rRad = Math.cos(a) * 0.0020;
        const rY = Math.sin(a) * 0.0022;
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
  upperTeethMesh.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(upperTeethMesh);

  // กลุ่มขากรรไกรล่างสำหรับขับเคลื่อนฟันล่างและลิ้น 3 มิติพร้อมกันอย่างเป็นธรรมชาติเมื่ออ้าปาก/พูด/ยิ้ม
  const lowerJawGroup = new THREE.Group();
  lowerJawGroup.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(lowerJawGroup);

  const lowerTeethMesh = buildAnatomicalDentalArchGroup(false);
  lowerJawGroup.add(lowerTeethMesh);

  // 3. โมเดลลิ้น 3 มิติทรงออร์แกนิกสมจริง (3D Organic Moist Tongue + Papillae Micro-Bump + Anatomical Depth Shading + SSS)
  let tongueBumpTex = null;
  if (typeof document !== 'undefined') {
    const tw = 128, th = 128;
    const tCvs = document.createElement('canvas');
    tCvs.width = tw; tCvs.height = th;
    const tCtx = tCvs.getContext('2d');
    tCtx.fillStyle = '#808080';
    tCtx.fillRect(0, 0, tw, th);
    let tSeed = 4242;
    const tRand = () => { tSeed = (tSeed * 16807) % 2147483647; return (tSeed - 1) / 2147483646; };
    for (let i = 0; i < 650; i++) {
      const px = tRand() * tw, py = tRand() * th;
      const r = 0.8 + tRand() * 1.6;
      const v = Math.round(110 + tRand() * 75);
      tCtx.fillStyle = `rgb(${v},${v},${v})`;
      tCtx.beginPath();
      tCtx.arc(px, py, r, 0, Math.PI * 2);
      tCtx.fill();
    }
    tongueBumpTex = new THREE.CanvasTexture(tCvs);
    tongueBumpTex.wrapS = tongueBumpTex.wrapT = THREE.RepeatWrapping;
    tongueBumpTex.repeat.set(3, 3);
  }

  const tongueSssUniform = { value: 0.90 };
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    bumpMap: tongueBumpTex,
    bumpScale: 0.00045,
    roughness: 0.28,
    metalness: 0.0,
    clearcoat: 0.56,
    clearcoatRoughness: 0.16,
    sheen: 0.30,
    sheenRoughness: 0.48,
    sheenColor: new THREE.Color(0xffadb8),
    envMapIntensity: 0.42
  });
  enhanceSkinMaterialWithSSS(tongueMat, tongueSssUniform, 'organic-tongue-sss-v2');

  function buildOrganicTongueGeometry() {
    const uSegs = 40;
    const vSegs = 36;
    const positions = [];
    const colors = [];
    const uvs = [];
    const indices = [];

    const colRoot = new THREE.Color(0x872f3d);   // โคนลิ้นด้านในโพรงปากเข้มตามเงาลึก
    const colMid = new THREE.Color(0xd96676);    // กลางลิ้นสีชมพูเนื้อธรรมชาติ
    const colTip = new THREE.Color(0xe88390);    // ปลายลิ้นและขอบลิ้นชมพูระเรื่อชุ่มชื้น
    const colSulcus = new THREE.Color(0xb24a59); // ร่องกลางลิ้นเข้มขึ้นเล็กน้อย
    const cTmp = new THREE.Color();

    // จุดโคนลิ้นด้านในสุด (u = 0) และปลายลิ้นมนด้านหน้า (u = 1, อยู่หลังแนวฟันล่างเสมอ ไม่ทะลุริมฝีปากหรือคาง)
    const zRoot = Z_FACE0 - 0.0158;
    const zTip = Z_FACE0 - 0.0046;
    const yRoot = -0.0532;
    const yTip = -0.0522;

    positions.push(0.0, yRoot, zRoot);
    colors.push(colRoot.r, colRoot.g, colRoot.b);
    uvs.push(0.5, 0.0);

    for (let iu = 1; iu < uSegs; iu++) {
      const u = iu / uSegs;
      const cz = THREE.MathUtils.lerp(zRoot, zTip, u);
      const dorsumArch = 0.0021 * Math.sin(Math.pow(u, 0.80) * Math.PI);
      const tipLift = 0.0005 * smoothstep01((u - 0.65) / 0.35);
      const cy = THREE.MathUtils.lerp(yRoot, yTip, u) + dorsumArch + tipLift;

      // รูปทรงกว้างอิ่มช่วงกลางลิ้นและเรียวโค้งมนกลมกลืนที่ปลายลิ้น
      const rootCap = smoothstep01(u / 0.14);
      const tipRound = u > 0.34
        ? Math.sqrt(Math.max(0.004, 1.0 - Math.pow((u - 0.34) / 0.66, 2)))
        : (0.88 + 0.12 * (u / 0.34));
      const rx = 0.0128 * rootCap * tipRound;
      const ry = 0.0036 * rootCap * (0.40 + 0.60 * tipRound);

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs;
        const a = v * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // ร่องกลางลิ้นธรรมชาติบนแผ่นลิ้นด้านบน (Median Sulcus)
        const sulcusMask = sa > 0 ? sa * Math.exp(-Math.pow(ca / 0.26, 2)) * Math.sin(u * Math.PI) : 0.0;
        const sulcus = -0.00062 * sulcusMask;
        // แผ่นลิ้นด้านบนแบนโค้งอ่อน ด้านล่างนูนกลม
        const sy = sa > 0 ? Math.pow(sa, 0.88) : sa * 0.85;
        positions.push(ca * rx, cy + sy * ry + sulcus, cz);
        uvs.push(v, u);

        const frontT = smoothstep01(u / 0.72);
        const tipT = smoothstep01((u - 0.52) / 0.48);
        cTmp.copy(colRoot).lerp(colMid, frontT).lerp(colTip, tipT * 0.65);
        if (sulcusMask > 0.01) cTmp.lerp(colSulcus, sulcusMask * 0.45);
        if (sa < 0) cTmp.multiplyScalar(0.76);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }
    positions.push(0.0, yTip + 0.0005, zTip);
    colors.push(colTip.r, colTip.g, colTip.b);
    uvs.push(0.5, 1.0);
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
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, 1.0, 0.35);
  }

  const tonguePivot = new THREE.Group();
  const tongueMesh = new THREE.Mesh(buildOrganicTongueGeometry(), tongueMat);
  tonguePivot.add(tongueMesh);
  lowerJawGroup.add(tonguePivot);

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
    // ถอยชุดโพรงปาก ฟันบน-ล่าง และลิ้น 3 มิติให้อยู่หลังริมฝีปากที่ปิดสนิท และเผยชัดเจนเมื่อเปิดปาก
    const zMouthRef = THREE.MathUtils.lerp(0.1008, 0.1038, mLip);
    oralInnerGroup.visible = jawOpen > 0.0003;
    oralInnerGroup.scale.set(
      THREE.MathUtils.lerp(0.78, 0.92, mLip) * (1.0 + 0.05 * smileExtra),
      THREE.MathUtils.lerp(0.78, 0.94, mLip),
      1.0
    );
    oralInnerGroup.position.set(0.0, -0.0488, zMouthRef);

    // ขยับขากรรไกรล่าง ฟันล่าง และลิ้น 3 มิติสัมพันธ์กับ openMouth Morph Target ของใบหน้าโดยไม่ทะลุคางหรือริมฝีปาก
    const safeJaw = clamp(jawOpen, -0.0018, 0.0088);
    const openPos = Math.max(0.0, safeJaw);
    lowerJawGroup.position.y = 0.0498 - safeJaw * 0.92;
    lowerJawGroup.position.z = -Z_FACE0 - openPos * 0.20;

    const openRatio = clamp((safeJaw + 0.0015) / 0.0095, 0.0, 1.0);
    tonguePivot.position.y = 0.0006 * openRatio + 0.0005 * talkPulse * openRatio;
    tonguePivot.position.z = -0.0010 * (1.0 - openRatio) + 0.0010 * openRatio * (0.4 + 0.6 * talkPulse);
    tonguePivot.rotation.x = -0.07 * openRatio * talkPulse;
  }

  updateMouthState(0.0, 0.0, 0.0, 0.0);
  return { group: grinGroup, maskLipstickMat, updateMouthState };
}
