import * as THREE from "three";
import { clamp, smoothstep01, LIPSTICK_PRESETS, KEY_LIGHT_DIR_NORM, weldPeriodicGridNormals } from "./config.js";
import { antiqueWoodTex } from "./textures.js";

// === 1. เปลือกหน้ากากไม้โบราณ ===
export function buildAntiqueWoodenMask() {
  const group = new THREE.Group();

  const shape = new THREE.Shape();
  const segs = 64;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const sy = Math.sin(a); // +1 = หน้าผากด้านบน, -1 = ปลายคางด้านล่าง
    // ส่วนบนรับหน้าผากและโหนกแก้ม ส่วนล่างเรียวโค้งมนรับคางที่ได้สัดส่วนศีรษะมนุษย์จริง
    const widthScale = sy >= 0
      ? 0.073 + 0.003 * Math.sin(sy * Math.PI * 0.5)
      : 0.073 - 0.025 * Math.pow(-sy, 1.18);
    const x = Math.cos(a) * widthScale;
    const y = sy * 0.105 - 0.004;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }

  // เจาะช่องตาซ้าย-ขวาพอดีระดับสายตาของใบหน้าที่เรียวขึ้น (y = +0.014, x = +-0.0345)
  for (const side of [-1, 1]) {
    const eyeHole = new THREE.Path();
    const cx = side * 0.0345;
    const cy = 0.014;
    const rx = 0.0178;
    const ry = 0.0098;
    const tilt = side * 0.055;
    for (let i = 0; i <= 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const px = cx + lx * Math.cos(tilt) - ly * Math.sin(tilt);
      const py = cy + lx * Math.sin(tilt) + ly * Math.cos(tilt);
      if (i === 0) eyeHole.moveTo(px, py);
      else eyeHole.lineTo(px, py);
    }
    shape.holes.push(eyeHole);
  }

  // เจาะช่องปากกลวงขนาดกะทัดรัด (y = -0.052)
  const mouthHole = new THREE.Path();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const px = Math.cos(a) * 0.0130;
    const py = -0.052 + Math.sin(a) * 0.0062;
    if (i === 0) mouthHole.moveTo(px, py);
    else mouthHole.lineTo(px, py);
  }
  shape.holes.push(mouthHole);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.010,
    bevelEnabled: true,
    bevelThickness: 0.0026,
    bevelSize: 0.0022,
    bevelSegments: 2,
    curveSegments: 48
  });

  // ดัดความโค้ง 3 มิติให้โอบรับรูปหน้าเรียว + สันจมูกและโหนกคิ้วละมุน + คำนวณ UV ลายไม้
  const pos = geom.attributes.position;
  const uvs = geom.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i) - 0.005;

    const noseBridge = Math.exp(-Math.pow(x / 0.0155, 2)) * Math.exp(-Math.pow((y + 0.010) / 0.034, 2)) * 0.0165;
    const browRidge = Math.exp(-Math.pow((y - 0.034) / 0.015, 2)) * Math.exp(-Math.pow(x / 0.058, 2)) * 0.0038;
    const dishCurve = -(x * x) * 3.85 - (y * y) * 0.72;

    pos.setXYZ(i, x, y, z + dishCurve + noseBridge + browRidge);
    uvs.setXY(i, x / 0.16 + 0.5, y / 0.23 + 0.5);
  }
  geom.computeVertexNormals();

  const woodMat = new THREE.MeshStandardMaterial({
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.007,
    roughness: 0.86,
    metalness: 0.04
  });

  const maskMesh = new THREE.Mesh(geom, woodMat);
  maskMesh.castShadow = true;
  maskMesh.receiveShadow = true;
  group.add(maskMesh);

  // แสงเรืองสีเขียวลึกลับด้านในช่องตา (สว่างขึ้นเฉพาะตอนยกสวมและตอนหลอมรวม)
  const glowEyeMat = new THREE.MeshBasicMaterial({
    color: 0x7dff38,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide
  });
  const glowEyeGeo = new THREE.PlaneGeometry(0.032, 0.017);
  const glowL = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowL.position.set(-0.0345, 0.014, -0.006);
  const glowR = new THREE.Mesh(glowEyeGeo, glowEyeMat);
  glowR.position.set(0.0345, 0.014, -0.006);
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
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFaceMorph = faceUniforms.uFaceMorph;
    shader.uniforms.uMaskPeelPhi = faceUniforms.uMaskPeelPhi;
    shader.uniforms.uMouthOpenCut = faceUniforms.uMouthOpenCut;
    shader.uniforms.uSkinCol = faceUniforms.uSkinCol;
    shader.uniforms.uMaskCol = faceUniforms.uMaskCol;
    shader.uniforms.uFacialAcneMap = faceUniforms.uFacialAcneMap;
    shader.uniforms.uFaceAnatomyMap = faceUniforms.uFaceAnatomyMap;
    shader.uniforms.uHeadCenterW = faceUniforms.uHeadCenterW;
    shader.uniforms.uHeadForwardW = faceUniforms.uHeadForwardW;
    shader.uniforms.uKeyDirWorld = { value: KEY_LIGHT_DIR_NORM };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vFaceLocalPos = transformed;
        vFaceWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uFaceMorph;
        uniform float uMaskPeelPhi;
        uniform float uMouthOpenCut;
        uniform vec3 uSkinCol;
        uniform vec3 uMaskCol;
        uniform sampler2D uFacialAcneMap;
        uniform sampler2D uFaceAnatomyMap;
        uniform vec3 uHeadCenterW;
        uniform vec3 uHeadForwardW;
        uniform vec3 uKeyDirWorld;
        varying vec3 vFaceWorldPos;
        varying vec3 vFaceLocalPos;
        float vLocalMaskFactor;
        float vAcneRoughBoost;
        float vFaceRoughTarget;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // แยกเมชกะโหลกหลัก (length > 0.075) ออกจากใบหู/เปลือกตาที่แชร์ faceMat ร่วมกัน เพื่อให้พิกัด UV ใบหน้าตรง 100%
        float isMainHeadMesh = smoothstep(0.050, 0.075, length(vFaceLocalPos));

        // เปิดช่องปากด้านในเฉพาะบริเวณที่ซ่อนอยู่หลังริมฝีปาก 3D เพื่อให้มองเห็นโพรงปาก ฟัน และลิ้น 3D มีมิติลึกจริง
        if (uMouthOpenCut > 0.5 && isMainHeadMesh > 0.5 && vFaceLocalPos.z > 0.068) {
          float cutRx = mix(0.0148, 0.0196, uFaceMorph);
          float cutRy = mix(0.0042, 0.0068, uFaceMorph);
          float mArcY = -0.0498 + 0.0022 * pow(vFaceLocalPos.x / max(0.014, cutRx), 2.0);
          vec2 mOpen = vec2(vFaceLocalPos.x / cutRx, (vFaceLocalPos.y - mArcY) / cutRy);
          if (dot(mOpen, mOpen) < 1.0) discard;
        }

        vec3 headDiff = vFaceWorldPos - uHeadCenterW;
        float headDiffLen = length(headDiff);
        vec3 relHeadDir = headDiffLen > 1e-5 ? headDiff / headDiffLen : vec3(0.0, 0.0, 1.0);
        float fwdLen = length(uHeadForwardW);
        vec3 fwdNorm = fwdLen > 1e-5 ? uHeadForwardW / fwdLen : vec3(0.0, 0.0, 1.0);
        float headPhi = acos(clamp(dot(relHeadDir, fwdNorm), -1.0, 1.0)) / 3.14159265;
        float frontKeep = smoothstep(uMaskPeelPhi + 0.035, uMaskPeelPhi - 0.035, headPhi);
        vLocalMaskFactor = uFaceMorph * frontKeep;

        // สุ่ม Procedural Facial Anatomy Map (AO ตามซอกกายวิภาค + แก้มชมพูระเรื่อ + Roughness Variation)
        float faceFrontCov = smoothstep(-0.025, 0.055, vFaceLocalPos.z) * isMainHeadMesh;
        vec2 anatUV = vec2(
          (vFaceLocalPos.x + 0.105) / 0.210,
          (vFaceLocalPos.y + 0.125) / 0.240
        );
        float inAnat = step(0.005, anatUV.x) * step(anatUV.x, 0.995) * step(0.005, anatUV.y) * step(anatUV.y, 0.995) * faceFrontCov;
        vec3 anatSample = texture2D(uFaceAnatomyMap, clamp(anatUV, 0.0, 1.0)).rgb;
        float anatAO = mix(1.0, anatSample.r, inAnat);
        float anatBlush = anatSample.g * inAnat;
        float anatRough = mix(0.54, anatSample.b, inAnat);

        // ร่างปกติ: ปล่อย AO บริเวณใต้คาง/แนวกรามให้โปร่งใส 100% เพื่อให้หัวกับคอเป็นสีผิวเดียวกันสนิท (คงมิติเงาใต้กรามในร่างหน้ากาก)
        float underChinShade = smoothstep(-0.092, -0.116, vFaceLocalPos.y) * smoothstep(-0.045, 0.065, vFaceLocalPos.z) * isMainHeadMesh;
        float normAnatAO = mix(anatAO, 1.0, smoothstep(-0.050, -0.092, vFaceLocalPos.y));
        anatAO = min(anatAO, 1.0 - 0.22 * underChinShade);

        // ร่างปกติ: ผิวหนังสีเดียวกับลำคอและร่างกาย 100% พร้อมเงาซอกกายวิภาคอ่อนละมุนและแก้มชมพูระเรื่อธรรมชาติ
        vAcneRoughBoost = 0.0;
        vec3 normalFaceSkin = mix(uSkinCol * vec3(0.88, 0.78, 0.75), uSkinCol, mix(1.0, normAnatAO, 0.32));
        normalFaceSkin = mix(normalFaceSkin, uSkinCol * vec3(1.02, 0.84, 0.82), anatBlush * 0.26);

        float faceFrontMask = smoothstep(0.035, 0.085, vFaceLocalPos.z)
                            * (1.0 - smoothstep(0.074, 0.086, abs(vFaceLocalPos.x))) * isMainHeadMesh;
        float acneFade = (1.0 - smoothstep(0.0, 0.80, uFaceMorph)) * (1.0 - vLocalMaskFactor) * faceFrontMask;
        if (acneFade > 0.005) {
          vec2 acneUV = vec2(
            (vFaceLocalPos.x + 0.088) / 0.176,
            (vFaceLocalPos.y + 0.106) / 0.192
          );
          if (acneUV.x > 0.01 && acneUV.x < 0.99 && acneUV.y > 0.01 && acneUV.y < 0.99) {
            float eyeExclL = exp(-pow((vFaceLocalPos.x + 0.0345) / 0.023, 2.0) - pow((vFaceLocalPos.y - 0.014) / 0.015, 2.0));
            float eyeExclR = exp(-pow((vFaceLocalPos.x - 0.0345) / 0.023, 2.0) - pow((vFaceLocalPos.y - 0.014) / 0.015, 2.0));
            float mouthNoseExcl = exp(-pow(vFaceLocalPos.x / 0.027, 2.0) - pow((vFaceLocalPos.y + 0.046) / 0.016, 2.0))
                                + exp(-pow(vFaceLocalPos.x / 0.012, 2.0) - pow((vFaceLocalPos.y + 0.016) / 0.012, 2.0));
            float safeSkinZone = clamp(1.0 - (eyeExclL + eyeExclR + mouthNoseExcl), 0.0, 1.0);
            vec4 blemish = texture2D(uFacialAcneMap, acneUV);
            float bW = blemish.a * acneFade * safeSkinZone;
            vec3 blemishTarget = mix(uSkinCol * vec3(0.72, 0.44, 0.42), blemish.rgb, 0.45);
            normalFaceSkin = mix(normalFaceSkin, blemishTarget, bW);
            vAcneRoughBoost = bW * 0.09;
          }
        }
        vFaceRoughTarget = clamp(anatRough + vAcneRoughBoost, 0.42, 0.78);

        // ร่างหน้ากาก: หน้ากากยางสีเขียวด้านสนิท + Procedural AO อ่อนๆ ตามร่องเบ้าตา ข้างปีกจมูก ใต้โหนกแก้ม และใต้กราม (ไร้เงาสะท้อน)
        vec3 maskAoShade = mix(uMaskCol * vec3(0.62, 0.72, 0.56), uMaskCol, mix(1.0, anatAO, 0.58));
        float fFront = smoothstep(0.04, 0.10, vFaceLocalPos.z) * isMainHeadMesh;
        float axF = abs(vFaceLocalPos.x);
        float yF = vFaceLocalPos.y;
        float cheekSoftLift = exp(-pow((yF - (-0.008 + 0.012 * smoothstep(0.024, 0.062, axF))) / 0.015, 2.0))
                            * smoothstep(0.024, 0.038, axF) * (1.0 - smoothstep(0.058, 0.076, axF));
        vec3 matteMaskCol = maskAoShade + vec3(0.022, 0.040, 0.012) * cheekSoftLift * fFront;

        diffuseColor.rgb = mix(normalFaceSkin, matteMaskCol, vLocalMaskFactor);`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        // Strict Ultra-Matte Non-Reflective Rubber: roughness = 1.0 สนิทในร่างหน้ากาก
        float normRoughFinal = clamp(mix(roughnessFactor, vFaceRoughTarget, 0.72), 0.42, 0.78);
        roughnessFactor = mix(normRoughFinal, 1.0, vLocalMaskFactor);`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        // เฉพาะร่างปกติ: ปรับทิศแสง Normal บริเวณใต้คาง/ฐานศีรษะที่เชื่อมลำคอให้เอนขนานลำคอ ลบเงาตัด 90 องศาให้หัวกับคอเป็นเนื้อเดียวกัน 100%
        float normalNeckBlend = smoothstep(-0.062, -0.108, vFaceLocalPos.y) * smoothstep(0.050, 0.075, length(vFaceLocalPos)) * (1.0 - vLocalMaskFactor);
        if (normalNeckBlend > 0.001) {
          vec3 upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec3 horizN = normalize(normal - upV * dot(normal, upV) * (0.78 * normalNeckBlend) + vec3(0.0001));
          normal = normalize(mix(normal, horizN, normalNeckBlend));
        }`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float localSss = 1.0 - vLocalMaskFactor;
        // เฉพาะร่างปกติ: ลดโทน SSS สีส้มแดงใต้แนวกราม/ใต้คางและชดเชยแสงสะท้อนอ่อนๆ ให้ผิวส่วนล่างของศีรษะกลมกลืนเป็นเนื้อเดียวกับลำคอ 100%
        float jawMerge = smoothstep(-0.042, -0.106, vFaceLocalPos.y) * smoothstep(0.050, 0.075, length(vFaceLocalPos)) * localSss;
        vec3 sssLightDir = normalize((viewMatrix * vec4(uKeyDirWorld, 0.0)).xyz);
        float sssNdl = dot(normal, sssLightDir);
        float sssWrap = clamp((sssNdl + 0.44) / 1.44, 0.0, 1.0) - max(sssNdl, 0.0);
        float sssTerm = exp(-(sssNdl + 0.06) * (sssNdl + 0.06) * 10.5);
        vec3 sssWarmTint = vec3(1.0, 0.37, 0.24) * diffuseColor.rgb;
        reflectedLight.directDiffuse += sssWarmTint * (0.34 * sssWrap + 0.24 * sssTerm) * localSss * (1.0 - 0.92 * jawMerge);
        reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.28 * jawMerge);

        // หน้ากากยางสีเขียวด้านสนิท: ใช้เฉพาะ Soft Diffuse Shading และตัด Direct/Indirect Specular เป็น 0.00 สนิท (Zero Specular / Zero EnvMap Glare)
        float maskSoftWrap = clamp((sssNdl + 0.34) / 1.34, 0.0, 1.0) - max(sssNdl, 0.0);
        reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.18, 0.24, 0.12) * maskSoftWrap * vLocalMaskFactor;
        float nonMaskSpecKeep = clamp(1.0 - vLocalMaskFactor, 0.0, 1.0);
        reflectedLight.directSpecular *= nonMaskSpecKeep;
        reflectedLight.indirectSpecular *= nonMaskSpecKeep;`
      );
  };
  mat.customProgramCacheKey = () => cacheTag;
}

// สมการปั้นโครงสร้างศีรษะและกายวิภาคใบหน้ามนุษย์ (Semi-Realistic Stylized — ใช้ร่วมและ Morph ต่อเนื่องทั้ง 2 ร่าง):
// กะโหลกและขมับ (Cranium & Temples), โหนกแก้มและแก้มใต้โหนก (Zygomatic & Sub-Malar), แนวกราม คาง รอยเว้าใต้ปาก (Jawline/Chin/Mentolabial),
// เบ้าตาลึกจริง สันคิ้วโค้ง สันจมูก ปลายจมูก ปีกจมูก รูจมูก และร่องเหนือริมฝีปาก (Philtrum)
export function sculptHeadSurfacePoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  const axN = Math.abs(nx);
  const signX = nx < 0 ? -1 : 1;
  const frontFactor = Math.max(0, nz);
  const frontWeight = smoothstep01((nz + 0.22) / 0.84);
  const backWeight = smoothstep01((-nz - 0.12) / 0.68);
  const scaleR = radius / 0.128;

  // 1. กะโหลก (Cranium) ลดอาการกะโหลกหลังบวมเกินส่วน + เก็บฐานท้ายทอย (Sub-occipital Nape) เรียวรับโคนคอ + กดช่วงขมับตามกายวิภาค
  const craniumTopTaper = ny > 0.25 ? 0.030 * Math.pow((ny - 0.25) / 0.75, 1.7) : 0.0;
  const templePinch = Math.exp(-Math.pow((ny - 0.30) / 0.23, 2))
    * smoothstep01((axN - 0.50) / 0.30)
    * smoothstep01((nz + 0.05) / 0.42) * (1.0 - smoothstep01((nz - 0.56) / 0.30));
  const occipitalTrim = Math.exp(-Math.pow((ny - 0.06) / 0.50, 2)) * backWeight;
  const nuchalTaper = smoothstep01((-ny - 0.10) / 0.78) * backWeight;

  // 2. โหนกแก้ม (Zygomatic Cheekbones) นูนรับแสง + ยุบใต้โหนกแก้ม (Sub-malar Hollow) เกิดมิติแสงเงาชัดเจนในมุมเฉียง/ด้านข้าง
  const zygomaMask = Math.exp(-Math.pow((ny + 0.075) / 0.145, 2))
    * Math.exp(-Math.pow((axN - 0.52) / 0.20, 2))
    * smoothstep01((nz - 0.16) / 0.46);
  const subMalarMask = Math.exp(-Math.pow((ny + 0.31) / 0.155, 2))
    * Math.exp(-Math.pow((axN - 0.48) / 0.19, 2))
    * smoothstep01((nz - 0.14) / 0.44);

  // 3. แนวกราม มุมขากรรไกร (Mandibular Angle) คางได้สัดส่วนสมดุลกับลำตัว และรอยเว้าใต้ริมฝีปากล่าง (Mentolabial Crease)
  const jawT = smoothstep01((-ny - 0.06) / 0.88);
  const jawNarrow = jawT * (0.148 + 0.188 * frontWeight * Math.pow(jawT, 1.05));
  const jawAngleRidge = Math.exp(-Math.pow((ny + 0.44) / 0.14, 2))
    * Math.exp(-Math.pow((axN - 0.62) / 0.18, 2))
    * smoothstep01((nz + 0.28) / 0.40) * (1.0 - smoothstep01((nz - 0.36) / 0.32));

  // คางสมดุลกระชับรับแนวริมฝีปากล่างและปลายจมูก พร้อมสันใต้แนวกราม (Submental Shelf) เชื่อมสู่โคนคอเรียบเนียน
  const chinPad = Math.exp(-Math.pow((ny + 0.775) / 0.136, 2)) * Math.exp(-Math.pow(nx / 0.26, 2)) * frontFactor;
  const underLipDip = Math.exp(-Math.pow((ny + 0.545) / 0.088, 2)) * Math.exp(-Math.pow(nx / 0.22, 2)) * frontFactor;
  const chinDrop = 0.0022 * Math.pow(smoothstep01((-ny - 0.56) / 0.44), 1.35) * frontWeight;
  const submentalShelf = 0.0132 * Math.pow(smoothstep01((-ny - 0.76) / 0.24), 1.45) * (0.48 + 0.52 * (1.0 - frontWeight));

  // สันหน้าผากเรียบเนียนเชื่อมรับสันคิ้ว
  const foreheadPlane = Math.exp(-Math.pow((ny - 0.48) / 0.22, 2)) * Math.exp(-Math.pow(axN / 0.46, 2)) * frontFactor;

  const backDepthScale = nz < 0.0 ? (0.895 - 0.165 * nuchalTaper) : 1.0;
  let x = (nx * radius) * (0.782 - craniumTopTaper - jawNarrow - 0.055 * nuchalTaper)
    + signX * (-0.0046 * templePinch + 0.0044 * zygomaMask - 0.0036 * subMalarMask + 0.0024 * jawAngleRidge) * scaleR;
  let y = (ny * radius) * 0.986 - chinDrop * scaleR + submentalShelf * scaleR;
  let z = (nz * radius) * (1.0 - jawT * 0.036) * backDepthScale
    + (
      +0.0032 * occipitalTrim
      + 0.0018 * foreheadPlane
      + 0.0046 * zygomaMask
      - 0.0030 * subMalarMask
      + 0.0016 * jawAngleRidge
      + 0.0092 * chinPad
      - 0.0010 * underLipDip
    ) * scaleR;

  if (withEyeSockets && nz > 0.38) {
    const frontOrbit = smoothstep01((nz - 0.40) / 0.34);

    // 4) เบ้าตายุบลึกตามกายวิภาคจริง (Recessed Orbital Eye Sockets) + สันคิ้วโค้งรับด้านบน (Supraorbital Brow Ridge)
    const ex = (axN - 0.338) / 0.148;
    const ey = (ny - 0.112) / 0.104;
    const eyeSocket = Math.exp(-(ex * ex + ey * ey));
    const upperOrbitalTuck = Math.exp(-Math.pow((axN - 0.342) / 0.155, 2) - Math.pow((ny - 0.205) / 0.056, 2));

    const browCurveNy = 0.285 + 0.052 * Math.sin(clamp((axN - 0.06) / 0.48, 0.0, 1.0) * 2.55);
    const browEnv = smoothstep01((axN - 0.04) / 0.10) * (1.0 - smoothstep01((axN - 0.48) / 0.16));
    const browRidge = Math.exp(-Math.pow((ny - browCurveNy) / 0.062, 2)) * browEnv;
    const glabella = Math.exp(-Math.pow(axN / 0.11, 2) - Math.pow((ny - 0.255) / 0.070, 2));

    z += (-0.0074 * eyeSocket - 0.0018 * upperOrbitalTuck + 0.0034 * browRidge + 0.0014 * glabella) * frontOrbit * scaleR;

    // 5) จมูกเชื่อมจากหว่างคิ้ว: สันจมูกโค้งเรียว ปลายจมูกมน ปีกจมูกชัดเจน รูจมูก และร่องเหนือริมฝีปาก (Philtrum)
    const axL = Math.abs(x) / scaleR;
    const yL = y / scaleR;
    if (yL > -0.044 && yL < 0.036 && axL < 0.032) {
      const fNose = smoothstep01((nz - 0.46) / 0.32);
      const tNose = clamp((0.026 - yL) / 0.0415, 0.0, 1.0);
      const topEnv = smoothstep01((0.034 - yL) / 0.010);
      const botEnv = 1.0 - smoothstep01((-0.0155 - yL) / 0.0110);

      // ดั้งจมูกเชื่อมจากหว่างคิ้ว เว้าโค้งเรียวละมุนแล้วเชิดมนที่ปลายจมูก
      const nasionDip = -0.0008 * Math.exp(-Math.pow((yL - 0.0185) / 0.0072, 2));
      const bridgeScoop = 0.0022 + 0.0136 * Math.pow(tNose, 1.52) - 0.00105 * Math.sin(tNose * Math.PI) + nasionDip;
      const midPinch = Math.sin(tNose * Math.PI);
      const tipSpread = Math.exp(-Math.pow((tNose - 0.96) / 0.20, 2));
      const columellaTaper = smoothstep01((-0.0168 - yL) / 0.0082);
      const wBridge = (0.0061 - 0.0014 * midPinch + 0.0020 * tipSpread) * (1.0 - 0.40 * columellaTaper);

      const dorsumZ = bridgeScoop * topEnv * botEnv * Math.exp(-Math.pow(axL / wBridge, 2.08));
      const tipBell = Math.exp(-Math.pow((yL + 0.0152) / 0.0046, 2)) * Math.exp(-Math.pow(axL / 0.0056, 2));
      const alarWing = 0.0054 * Math.exp(-Math.pow((axL - 0.0086) / 0.0044, 2)) * Math.exp(-Math.pow((yL + 0.0188) / 0.0046, 2));
      const alarCrease = -0.00115 * Math.exp(-Math.pow((axL - 0.0138) / 0.0028, 2)) * Math.exp(-Math.pow((yL + 0.0186) / 0.0052, 2));
      const nostrilTuck = -0.00175 * Math.exp(-Math.pow((axL - 0.0052) / 0.0024, 2)) * Math.exp(-Math.pow((yL + 0.0226) / 0.0023, 2));

      // ร่องเหนือริมฝีปากบน (Philtrum) + สันขอบข้างร่องบางๆ เชื่อมสู่หยักกระจับ Cupid's Bow
      const philEnvY = smoothstep01((-0.0245 - yL) / 0.004) * (1.0 - smoothstep01((-0.0375 - yL) / 0.004));
      const philtrumDip = -0.00110 * Math.exp(-Math.pow(axL / 0.0026, 2)) * philEnvY;
      const philtrumColumns = 0.00048 * Math.exp(-Math.pow((axL - 0.0044) / 0.0020, 2)) * philEnvY;

      y += 0.00095 * tipBell * fNose * scaleR;
      z += (dorsumZ + 0.00145 * tipBell + alarWing + alarCrease + nostrilTuck + philtrumDip + philtrumColumns) * fNose * scaleR;
    }

    // 6) โหนกฐานริมฝีปาก (Muzzle / Mouth Barrel) เพื่อให้ริมฝีปาก 3 มิติแนบรับโครงกระดูกกรามบน-ล่างอย่างเป็นธรรมชาติ
    const axM = Math.abs(x) / scaleR;
    const yM = y / scaleR;
    if (yM > -0.072 && yM < -0.026 && axM < 0.044) {
      const mouthBarrel = 0.0020 * Math.exp(-Math.pow(axM / 0.028, 2)) * Math.exp(-Math.pow((yM + 0.048) / 0.015, 2));
      z += mouthBarrel * frontOrbit * scaleR;
    }
  }

  return outVec.set(x, y, z);
}

// สมการปั้นใบหน้าร่างหน้ากากต่อยอดบนโครงศีรษะมนุษย์เดียวกันเพื่อให้ Morph 100% ลื่นไหล
export function sculptMaskLatexHeadPoint(nx, ny, nz, radius, outVec, withEyeSockets = false) {
  sculptHeadSurfacePoint(nx, ny, nz, radius, outVec, withEyeSockets);
  if (nz <= 0.12) return outVec;

  const fMask = smoothstep01((nz - 0.12) / 0.55);
  const signX = nx < 0 ? -1 : 1;
  const ax = Math.abs(outVec.x);
  const y = outVec.y;

  // เสริมความชัดเจนของโหนกคิ้ว โหนกแก้ม และแนวกรามในร่างหน้ากากให้สวยมีมิติ (ยังคงโครงหน้าเดียวกันเพื่อ Morph ไร้รอยต่อ)
  const browArchY = 0.036 + 0.0072 * Math.sin(clamp((ax - 0.007) / 0.046, 0.0, 1.0) * 2.52);
  const browEnvX = smoothstep01((ax - 0.006) / 0.012) * (1.0 - smoothstep01((ax - 0.048) / 0.018));
  const browRidge = 0.0015 * Math.exp(-Math.pow((y - browArchY) / 0.0085, 2)) * browEnvX;

  const cheekArchY = -0.009 + 0.014 * smoothstep01((ax - 0.024) / 0.036);
  const cheekEnvX = smoothstep01((ax - 0.022) / 0.014) * (1.0 - smoothstep01((ax - 0.058) / 0.020));
  const zygoma = Math.exp(-Math.pow((y - cheekArchY) / 0.0145, 2)) * cheekEnvX;
  const subMalarSculpt = Math.exp(-Math.pow((y - (cheekArchY - 0.023)) / 0.014, 2))
    * smoothstep01((ax - 0.032) / 0.016) * (1.0 - smoothstep01((ax - 0.062) / 0.018));

  const maskChinPad = Math.exp(-Math.pow((y + 0.094) / 0.016, 2)) * Math.exp(-Math.pow(ax / 0.022, 2));

  outVec.x += signX * (0.0016 * zygoma - 0.0010 * subMalarSculpt) * fMask;
  outVec.y += (0.0005 * browRidge) * fMask;
  outVec.z += (
    browRidge
    + 0.0020 * zygoma - 0.0012 * subMalarSculpt
    + 0.0018 * maskChinPad
  ) * fMask;

  return outVec;
}

const _surfSolveV = new THREE.Vector3();
const _surfSolveNormV = new THREE.Vector3();
export function evalMaskFaceSurfaceZ(targetX, targetY, radius = 0.128, faceMorph = 1.0) {
  let nx = clamp(targetX / (radius * 0.76), -0.86, 0.86);
  let ny = clamp(targetY / radius, -0.92, 0.92);
  for (let it = 0; it < 7; it++) {
    const r2 = nx * nx + ny * ny;
    if (r2 > 0.96) {
      const s = Math.sqrt(0.96 / r2);
      nx *= s;
      ny *= s;
    }
    const nz = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
    sculptMaskLatexHeadPoint(nx, ny, nz, radius, _surfSolveV, true);
    nx = clamp(nx + (targetX - _surfSolveV.x) / (radius * 0.76), -0.88, 0.88);
    ny = clamp(ny + (targetY - _surfSolveV.y) / radius, -0.92, 0.92);
  }
  const nzFinal = Math.sqrt(Math.max(0.04, 1.0 - nx * nx - ny * ny));
  sculptMaskLatexHeadPoint(nx, ny, nzFinal, radius, _surfSolveV, true);
  if (faceMorph >= 0.999) return _surfSolveV.z;
  sculptHeadSurfacePoint(nx, ny, nzFinal, radius, _surfSolveNormV, true);
  return THREE.MathUtils.lerp(_surfSolveNormV.z, _surfSolveV.z, faceMorph);
}

// สร้างเมชศีรษะและใบหน้าความละเอียดสูง (192x136 High-Segment Subdivision โฟกัสโซนใบหน้า ~1.0 มม.)
// เพื่อให้เบ้าตา สันคิ้ว โหนกแก้ม สัน/ปีกจมูก ร่องเหนือปาก แนวกราม และคางเนียนละเอียดคมชัดไร้เหลี่ยม
export function createSculptedHeadGeometry(radius = 0.128) {
  const uSegs = 192;
  const vSegs = 136;
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const normPositions = new Float32Array(vertCount * 3);
  const maskPositions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices = [];

  const vNorm = new THREE.Vector3();
  const vMask = new THREE.Vector3();
  let p3 = 0, p2 = 0;

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const rawPhi = v * Math.PI;
    // เพิ่มความละเอียดแนวตั้งบริเวณสันคิ้ว เบ้าตา จมูก ปาก แนวกราม และคางอย่างต่อเนื่อง
    const phi = rawPhi + 0.28 * Math.sin(2.0 * rawPhi);
    const sinPhi = Math.sin(phi);
    const ny = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const rawAz = (u - 0.5) * Math.PI * 2.0; // -π .. +π (0 = กลางใบหน้าด้านหน้า +Z)
      const az = rawAz - 0.42 * Math.sin(rawAz);
      const nx = Math.sin(az) * sinPhi;
      const nz = Math.cos(az) * sinPhi;

      sculptHeadSurfacePoint(nx, ny, nz, radius, vNorm, true);
      sculptMaskLatexHeadPoint(nx, ny, nz, radius, vMask, true);

      normPositions[p3] = vNorm.x;
      normPositions[p3 + 1] = vNorm.y;
      normPositions[p3 + 2] = vNorm.z;

      maskPositions[p3] = vMask.x;
      maskPositions[p3 + 1] = vMask.y;
      maskPositions[p3 + 2] = vMask.z;
      p3 += 3;

      uvs[p2] = u;
      uvs[p2 + 1] = 1.0 - v;
      p2 += 2;
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (iv !== 0) indices.push(a, c, b);
      if (iv !== vSegs - 1) indices.push(b, c, d);
    }
  }

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute('position', new THREE.BufferAttribute(normPositions, 3));
  headGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  headGeo.setIndex(indices);
  weldPeriodicGridNormals(headGeo, uSegs, vSegs);

  const maskNormGeo = new THREE.BufferGeometry();
  maskNormGeo.setAttribute('position', new THREE.BufferAttribute(maskPositions, 3));
  maskNormGeo.setIndex(indices);
  weldPeriodicGridNormals(maskNormGeo, uSegs, vSegs);

  headGeo.morphAttributes.position = [new THREE.BufferAttribute(maskPositions, 3)];
  headGeo.morphAttributes.normal = [maskNormGeo.getAttribute('normal')];
  return headGeo;
}

// สร้างเรขาคณิตใบหู 3 มิติตามกายวิภาค (Sculpted Pinna: ขอบใบหู Helix, แอ่งใบหู Concha, สัน Antihelix, Tragus และติ่งหู Earlobe)
export function createSculptedEarGeometry(side) {
  const uSegs = 36;
  const vSegs = 28;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = บนสุดของใบหู -> 1 = ปลายติ่งหูด้านล่าง
    const phi = v * Math.PI;
    const sinP = Math.sin(phi);
    const cosP = Math.cos(phi);

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const theta = u * Math.PI * 2; // 0 = ด้านหน้าติดขมับ (+Z), π = ขอบหลังใบหู (-Z), ±π/2 = ผิวนอก/ผิวใน
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // รูปทรงใบหูรูปตัว C โค้งกว้างด้านบนแล้วเรียวลงสู่ติ่งหูมนด้านล่าง
      const upperSpread = 1.0 + 0.16 * Math.exp(-Math.pow((v - 0.30) / 0.24, 2));
      const lobeNarrow = 1.0 - 0.30 * smoothstep01((v - 0.62) / 0.36);
      const ry = 0.0255;
      const rz = 0.0145 * upperSpread * lobeNarrow;
      const rx = 0.0056;

      let py = cosP * ry;
      let pz = sinP * cosT * rz;
      // เอนใบหูไปด้านหลังเล็กน้อยตามธรรมชาติ (~12 องศา)
      pz -= py * 0.18;

      let px = sinP * sinT * rx;
      // ดัดความโค้งใบหูให้ขอบหลัง (cosT < 0) กางออกเล็กน้อยจากกะโหลกและสร้างแอ่งใบหู (Concha) ด้านนอก
      const isOuter = side * sinT > 0 ? 1.0 : 0.0;
      const backRim = smoothstep01((-cosT - 0.10) / 0.78);
      const midHeight = Math.sin(v * Math.PI);
      const helixRoll = Math.exp(-Math.pow((Math.abs(cosT + 0.35) - 0.55) / 0.22, 2)) * midHeight;
      const conchaBowl = Math.exp(-Math.pow((v - 0.52) / 0.24, 2)) * Math.exp(-Math.pow((cosT + 0.05) / 0.45, 2));
      const tragusBump = Math.exp(-Math.pow((v - 0.56) / 0.14, 2)) * Math.exp(-Math.pow((cosT - 0.68) / 0.24, 2));

      // พื้นหลังใบหูแนบหัว (side * sinT < 0), ขอบหลังกางออกนุ่มนวล, แอ่งกลางยุบเข้า
      px += side * (0.0044 * backRim * midHeight + isOuter * (0.0014 * helixRoll - 0.0024 * conchaBowl + 0.0012 * tragusBump));

      positions.push(px, py, pz);
      uvs.push(u, 1.0 - v);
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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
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

        // รับรูปทรงจมูกโค้งสวยอัตโนมัติพร้อมระยะคลุมปลอดภัยเหนือปลายจมูก
        sculptMaskLatexHeadPoint(nx, ny, nz, 0.1318, tmpP, true);
        if (nz > 0.35) {
          tmpP.z += 0.0015 * nz;
        }

        const sy = ny;
        const frontRimPhi = sy >= 0 ? 0.295 : 0.295 - 0.045 * Math.pow(-sy, 1.15);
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
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const shellUniforms = {
    uWoodGrow: { value: 0.0 },
    uRubberInfuse: { value: 0.0 },
    uRubberColor: { value: new THREE.Color(0x55cf28) }
  };

  // พื้นผิวหน้ากากสีเขียวด้านสนิทไม่สะท้อนแสง (Strict Ultra-Matte: roughness 1.0, metalness 0, clearcoat 0, reflectivity 0, specularIntensity 0)
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: antiqueWoodTex.colorMap,
    bumpMap: antiqueWoodTex.bumpMap,
    bumpScale: 0.0065,
    roughness: 0.90,
    metalness: 0.0,
    clearcoat: 0.0,
    reflectivity: 0.0,
    specularIntensity: 0.0,
    envMapIntensity: 0.16,
    side: THREE.DoubleSide
  });

  shellMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWoodGrow = shellUniforms.uWoodGrow;
    shader.uniforms.uRubberInfuse = shellUniforms.uRubberInfuse;
    shader.uniforms.uRubberColor = shellUniforms.uRubberColor;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aBasePos;
        attribute float aGrowCoord;
        attribute float aFrontBack;
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBasePos = aBasePos;
        vGrowCoord = aGrowCoord;
        vFrontBack = aFrontBack;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWoodGrow;
        uniform float uRubberInfuse;
        uniform vec3 uRubberColor;
        varying vec3 vBasePos;
        varying float vGrowCoord;
        varying float vFrontBack;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // ตัดขอบช่องดวงตา ช่องปากรองรับริมฝีปากอวบอิ่ม และแนวสันกราม/ใต้คางคมกริบไม่ล้นลงลำคอ
        if (vBasePos.z > 0.045) {
          vec2 eL = vec2((vBasePos.x + 0.0345) / 0.0182, (vBasePos.y - 0.014) / 0.0102);
          vec2 eR = vec2((vBasePos.x - 0.0345) / 0.0182, (vBasePos.y - 0.014) / 0.0102);
          float mRx = mix(0.0135, 0.0258, uRubberInfuse);
          float mRy = mix(0.0065, 0.0132, uRubberInfuse);
          float mCy = mix(-0.052, -0.049, uRubberInfuse) + 0.004 * pow(vBasePos.x / 0.025, 2.0) * uRubberInfuse;
          vec2 mH = vec2(vBasePos.x / mRx, (vBasePos.y - mCy) / mRy);
          if (dot(eL, eL) < 1.0 || dot(eR, eR) < 1.0 || dot(mH, mH) < 1.0) discard;
        }
        float neckCutY = -0.104 + 0.018 * smoothstep(0.04, -0.07, vBasePos.z);
        if (vBasePos.z < 0.050 && vBasePos.y < neckCutY) discard;

        // ตัดขอบการงอกของเนื้อไม้จากขอบหน้ากากอ้อมขมับและหลังใบหูไปปิดท้ายทอยอย่างเป็นธรรมชาติ
        float grainWave = (diffuseColor.r - 0.25) * 0.055;
        float growFrontier = uWoodGrow * 1.06 + grainWave;
        if (vGrowCoord > 0.001 && vGrowCoord > growFrontier) discard;

        // เอฟเฟกต์สีเขียวด้านสนิทซึมไล่จากด้านหน้า (vFrontBack = 0) ไปด้านหลังศีรษะ (vFrontBack = 1)
        float infuseFront = uRubberInfuse * 1.18 - 0.09;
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
        float infFrontR = uRubberInfuse * 1.18 - 0.09;
        float rubR = smoothstep(infFrontR + 0.085, infFrontR - 0.085, vFrontBack);
        roughnessFactor = mix(0.88, 1.0, rubR);`
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float infFrontS = uRubberInfuse * 1.18 - 0.09;
        float rubS = smoothstep(infFrontS + 0.085, infFrontS - 0.085, vFrontBack);
        reflectedLight.directSpecular *= clamp(1.0 - rubS, 0.0, 1.0);
        reflectedLight.indirectSpecular *= clamp(1.0 - rubS, 0.0, 1.0);`
      );
  };
  shellMat.customProgramCacheKey = () => 'cranial-mask-shell-ultramatte-v6';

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
    const radialScale = THREE.MathUtils.lerp(1.028, 1.004, rubberInfuse);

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

// สร้างเลนส์แว่นสายตาสั้นที่มีความหนาชัดเจน (Thick Concave Myopia Lens) + ขอบแก้วเจียระไนสะท้อนแสงมองเห็นชัดจากมุมเฉียงและด้านข้าง
export function createThickMyopiaLensGroup(glassLensMat, glassEdgeMat) {
  const g = new THREE.Group();
  const R = 0.0242;

  // หน้าตัดเลนส์เว้าสายตาสั้น: กลางเลนส์บาง ขอบเลนส์หนายื่นพ้นกรอบแว่นด้านหลังสมส่วนกับใบหน้าเรียว
  const lathePts = [
    new THREE.Vector2(0.0, 0.0022),
    new THREE.Vector2(0.012, 0.0021),
    new THREE.Vector2(0.0224, 0.0018),
    new THREE.Vector2(R, 0.0011),
    new THREE.Vector2(R, -0.0052),
    new THREE.Vector2(0.0228, -0.0058),
    new THREE.Vector2(0.0176, -0.0038),
    new THREE.Vector2(0.0104, -0.0018),
    new THREE.Vector2(0.0, -0.0008)
  ];
  const bodyGeo = new THREE.LatheGeometry(lathePts, 36);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, glassLensMat);
  g.add(bodyMesh);

  // ขอบสันเลนส์แก้วหนาและวงแหวนหักเหแสงด้านในขอบเลนส์สายตาสั้น
  const rimBandGeo = new THREE.CylinderGeometry(R * 0.992, R * 0.992, 0.0066, 36, 1, true);
  rimBandGeo.rotateX(Math.PI / 2);
  const rimBand = new THREE.Mesh(rimBandGeo, glassEdgeMat);
  rimBand.position.z = -0.0021;
  g.add(rimBand);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.91, 0.00055, 8, 36), glassEdgeMat);
  ring1.position.z = -0.0036;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.81, 0.00038, 8, 36), glassEdgeMat);
  ring2.position.z = -0.0021;
  g.add(ring1, ring2);

  return g;
}


// สร้างโดมผมคลุมศีรษะแบบปิดจุดยอดสนิท 100% (Shared Closed Top Pole, theta = 0) พร้อมความหนาขอบผมแบบ Watertight
// ป้องกันจุดสีเขียวกลางกระหม่อม (Crown Clipping) และปิดคลุมท้ายทอยสนิท 360 องศา
export function createClosedPoleHairCapGeometry(opts) {
  const {
    minNyFn,
    crownRadius = 0.1385,
    frontPuff = 0.004,
    backPuff = 0.005,
    earCoverWeight = 0.0
  } = opts;

  const azSegs = 88;
  const domeSegs = 44;
  const totalRings = domeSegs + 2; // +2 วงพับขอบโค้งมนเข้าหาหนังศีรษะ/ลำคอแบบมีมิติ

  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  // จุดยอดบนสุดของเส้นผม (Top Pole เดี่ยวที่ nx=0, ny=1, nz=0 — ปิดรูกลางกระหม่อมสนิท 100%!)
  sculptHeadSurfacePoint(0, 1, 0, crownRadius, pTmp, false);
  positions.push(pTmp.x, pTmp.y, pTmp.z);
  uvs.push(0.5, 1.0);
  const apexIdx = 0;

  for (let ir = 1; ir <= totalRings; ir++) {
    let domeT, rimReturnT = 0.0;
    if (ir <= domeSegs) {
      domeT = ir / domeSegs; // 0 -> 1 จากยอดกระหม่อมลงสู่ขอบไรผม
    } else {
      domeT = 1.0;
      rimReturnT = (ir - domeSegs) / 2.0; // 0.5, 1.0 พับขอบโค้งเข้าด้านในให้หน้าม้าและท้ายทอยมีความหนาจริง
    }

    for (let ia = 0; ia <= azSegs; ia++) {
      const u = ia / azSegs;
      const az = (u - 0.5) * Math.PI * 2; // -π .. +π (0 = หน้าผาก +Z, ±π = ท้ายทอย -Z)
      const minNy = minNyFn(az);

      // ไล่ค่า ny จากยอดบนสุด (1.0) ลงสู่ขอบไรผม (minNy) อย่างนุ่มนวล
      const baseNy = THREE.MathUtils.lerp(1.0, minNy, Math.pow(domeT, 0.92));
      const ny = clamp(baseNy - 0.008 * Math.sin(rimReturnT * Math.PI * 0.5), -0.985, 0.9999);
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      // คำนวณความพองและระยะห่างเหนือศีรษะ (ปลอดภัยไม่ทะลุหัวสีเขียวทุกมุมมองรวมถึง Top-down)
      const frontW = Math.max(0.0, Math.cos(az));
      const backW = Math.max(0.0, -Math.cos(az));
      const domeBell = Math.sin(clamp(domeT * 0.88 + 0.08, 0.0, 1.0) * Math.PI);
      let rOuter = crownRadius + (frontPuff * frontW + backPuff * backW) * domeBell;

      // เมื่อเป็นทรงปิดหู (ร่างหน้ากาก) ให้โอบแนบใบหูและปิดท้ายทอยเข้าหาลำคออย่างกระชับไม่พองลอย
      if (earCoverWeight > 0.001) {
        const earW = Math.exp(-Math.pow((Math.abs(az) - 1.56) / 0.34, 2))
          * Math.exp(-Math.pow((ny + 0.05) / 0.34, 2));
        rOuter += 0.007 * earW * earCoverWeight;
      }

      const rInner = ny < -0.78 ? 0.116 : 0.1275;
      const rFinal = rimReturnT <= 0.001
        ? rOuter
        : THREE.MathUtils.lerp(rOuter, rInner, smoothstep01(rimReturnT));

      sculptHeadSurfacePoint(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u * 2.0, 1.0 - domeT * 0.92 - rimReturnT * 0.08);
    }
  }

  const stride = azSegs + 1;
  // วงบนสุดเชื่อมกับจุดยอดเดี่ยว (apexIdx) หัน Normal พุ่งขึ้นด้านนอกสวยงามไร้รูเปิด
  for (let ia = 0; ia < azSegs; ia++) {
    const cur1 = 1 + ia;
    const next1 = 1 + ia + 1;
    indices.push(apexIdx, cur1, next1);
  }
  // วงถัดไปไล่ลงจนถึงขอบพับด้านใน (+Outward Winding รอบทิศทาง)
  for (let ir = 1; ir < totalRings; ir++) {
    const row0 = 1 + (ir - 1) * stride;
    const row1 = row0 + stride;
    for (let ia = 0; ia < azSegs; ia++) {
      const a = row0 + ia;
      const b = a + 1;
      const c = row1 + ia;
      const d = c + 1;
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

// 1A. พื้นผมร่างปกติ + หน้าม้าตรงหนาเรียบร้อยเหนือกรอบแว่นตา (แนบสนิทรับศีรษะใหม่ไร้ช่องว่างและไม่ทะลุหน้าผาก)
export function createNormalPonytailCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1390,
    frontPuff: 0.0054,
    backPuff: 0.0048,
    earCoverWeight: 0.0,
    minNyFn(az) {
      const a = Math.abs(az);
      // หน้าม้าตรงหนาเรียบร้อย ปิดหน้าผากเหนือกรอบแว่นตาสีแดงอย่างพอดี (y ≈ +0.050)
      if (a <= 0.64) {
        const t = a / 0.64;
        return 0.376 - 0.024 * t * t;
      }
      // จอนข้างขมับโค้งลงเล็กน้อยหน้าใบหู
      if (a <= 1.15) {
        const t = (a - 0.64) / 0.51;
        return THREE.MathUtils.lerp(0.352, 0.095, smoothstep01(t));
      }
      // โค้งเว้าพ้นขอบบนใบหู 3 มิติใหม่อย่างสะอาดตา
      if (a <= 1.66) {
        const earArch = Math.sin(((a - 1.15) / 0.51) * Math.PI);
        return 0.095 + 0.105 * earArch;
      }
      // หลังใบหูทิ้งตัวลงคลุมท้ายทอยเต็มพื้นที่ถึงโคนคอ (ny = -0.92) ไม่มีช่องว่าง
      if (a <= 1.92) {
        const t = (a - 1.66) / 0.26;
        return THREE.MathUtils.lerp(0.095, -0.92, smoothstep01(t));
      }
      return -0.92;
    }
  });
}

// 1B. ช่อผมหางม้าสูงทึบสนิท 3 มิติ (Watertight Capped High Ponytail Cascade — แก้ทิศ Normal ชี้ออกด้านนอกและปิดหัว-ท้ายทึบ 100%)
export function createHighPonytailGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, 0.082, -0.062),
    new THREE.Vector3(0.0, 0.102, -0.086),
    new THREE.Vector3(0.0, 0.136, -0.122),
    new THREE.Vector3(0.0, 0.132, -0.164),
    new THREE.Vector3(0.0, 0.058, -0.186),
    new THREE.Vector3(0.0, -0.044, -0.178),
    new THREE.Vector3(0.0, -0.136, -0.165),
    new THREE.Vector3(0.0, -0.196, -0.176),
    new THREE.Vector3(0.0, -0.224, -0.208)
  ]);

  const rings = 48;
  const segs = 32;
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

  // จุดยอดปิดโคนหางม้าด้านใน (ฝังลึกเข้าในโดมศีรษะ ป้องกันช่องกลวงจากมุมบนและมุมข้าง 100%)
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

    // โคนรวบเข้ายางรัดผม (u ≈ 0.14) แล้วพองหนานุ่มช่วงกลางหางม้า ก่อนเรียวโค้งปิดทึบที่ปลาย (u -> 1)
    let rx, rz;
    if (u < 0.06) {
      const k = smoothstep01(u / 0.06);
      rx = THREE.MathUtils.lerp(0.010, 0.025, k);
      rz = THREE.MathUtils.lerp(0.010, 0.023, k);
    } else if (u < 0.18) {
      const k = smoothstep01((u - 0.06) / 0.12);
      rx = THREE.MathUtils.lerp(0.025, 0.036, k);
      rz = THREE.MathUtils.lerp(0.023, 0.034, k);
    } else {
      const t = (u - 0.18) / 0.82;
      const fullness = Math.sin(Math.pow(t, 0.62) * Math.PI);
      const tipCap = t > 0.86 ? Math.sqrt(Math.max(0.004, 1.0 - Math.pow((t - 0.86) / 0.14, 2))) : 1.0;
      rx = (0.012 + 0.046 * fullness) * tipCap;
      rz = (0.010 + 0.038 * fullness) * tipCap;
    }

    let w0 = Math.max(0, 1.0 - u * 3.0);
    let w1 = Math.max(0, 1.0 - Math.abs(u - 0.33) * 3.0);
    let w2 = Math.max(0, 1.0 - Math.abs(u - 0.66) * 3.0);
    let w3 = Math.max(0, 1.0 - (1.0 - u) * 3.0);
    const sum = w0 + w1 + w2 + w3;
    w0 /= sum; w1 /= sum; w2 /= sum; w3 /= sum;

    for (let is = 0; is <= segs; is++) {
      const v = is / segs;
      const a = v * Math.PI * 2;
      const strandWave = 1.0 + 0.032 * Math.sin(a * 7.0 + u * 5.0) * Math.sin(u * Math.PI);
      const lx = Math.cos(a) * rx * strandWave;
      const lz = Math.sin(a) * rz * strandWave;
      positions.push(
        pt.x + binorm.x * lx + nrm.x * lz,
        pt.y + binorm.y * lx + nrm.y * lz,
        pt.z + binorm.z * lx + nrm.z * lz
      );
      uvs.push(v * 1.5, u * 2.0);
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
  // ผิวนอกตลอดลำช่อผม: (b - a) x (c - a) = nrm x tang = +binorm (ชี้ออกด้านนอก 100% แก้ปัญหาด้านในกลวง!)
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

// 2A. พื้นผมร่างหน้ากากแบบคลุมมิดชิด 360 องศาถึงท้ายทอย แนบกระชับศีรษะใหม่ (ปิดกระหม่อมสนิท 100% ไร้สีเขียวทะลุบนผม)
export function createMaskFullCoverageCapGeometry() {
  return createClosedPoleHairCapGeometry({
    crownRadius: 0.1404,
    frontPuff: 0.0040,
    backPuff: 0.0070,
    earCoverWeight: 1.0,
    minNyFn(az) {
      const a = Math.abs(az);
      // ช่วงหน้าผากเว้นรับหน้าม้าปัดข้างและมุมแสกอย่างสะอาดตา
      if (a <= 0.72) {
        return 0.50;
      }
      // ตั้งแต่ข้างขมับทิ้งตัวลงคลุมข้างแก้ม ใบหู และท้ายทอยรอบด้านถึงโคนคอ (ny = -0.94)
      if (a <= 1.05) {
        const t = (a - 0.72) / 0.33;
        return THREE.MathUtils.lerp(0.50, -0.94, smoothstep01(t));
      }
      return -0.94;
    }
  });
}

// 2B. หน้าม้าปัดข้างโค้งนุ่มนวลแนบกระชับหน้าผากสำหรับร่างหน้ากาก (ฝังขอบบน/ขอบข้างเข้าในโดมผมไร้สีเขียวทะลุ)
export function createMaskSideSweptBangsGeometry() {
  const uSegs = 64;
  const vSegs = 28;
  const totalV = vSegs + 2; // พับขอบล่างให้หน้าม้าปัดข้างมีความหนานุ่มมีมิติ
  const positions = [];
  const uvs = [];
  const indices = [];
  const pTmp = new THREE.Vector3();

  // มุมแสกผมด้านซ้ายบนของหน้าผาก (azPart = +0.44) กวาดโค้งปัดไปทางขวา (-1.02) และโอบขมับซ้าย (+1.02)
  const azMin = -1.02;
  const azMax = 1.02;
  const azPart = 0.44;

  function bangsBottomNy(az) {
    if (az <= azPart) {
      const s = (azPart - az) / (azPart - azMin);
      const arch = Math.sin(Math.min(1.0, s * 1.15) * Math.PI * 0.5);
      const cheekDrop = smoothstep01((s - 0.68) / 0.32) * 0.32;
      return 0.60 - 0.32 * arch - cheekDrop;
    }
    const s = (az - azPart) / (azMax - azPart);
    return THREE.MathUtils.lerp(0.60, -0.06, Math.pow(s, 1.25));
  }

  for (let iv = 0; iv <= totalV; iv++) {
    const v = Math.min(1.0, iv / vSegs);
    const rimT = iv > vSegs ? (iv - vSegs) / 2.0 : 0.0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const az = THREE.MathUtils.lerp(azMin, azMax, u);
      const nyTop = 0.94;
      const nyBot = bangsBottomNy(az);
      const ny = THREE.MathUtils.lerp(nyTop, nyBot, Math.pow(v, 0.90)) - 0.005 * rimT;
      const horiz = Math.sqrt(Math.max(0.0, 1.0 - ny * ny));
      const nx = Math.sin(az) * horiz;
      const nz = Math.cos(az) * horiz;

      const partNotch = 1.0 - 0.50 * Math.exp(-Math.pow((az - azPart) / 0.08, 2)) * smoothstep01((v - 0.45) / 0.55);
      const strandLocks = 0.0018 * Math.sin((az - azPart) * 9.5 + v * 2.2) * Math.sin(v * Math.PI);
      const topBlend = smoothstep01(v / 0.22);
      const sideFade = Math.sin(clamp(u, 0.02, 0.98) * Math.PI);
      const puff = (0.0056 * Math.sin(clamp(v * 0.85 + 0.10, 0, 1) * Math.PI) * partNotch + strandLocks)
        * topBlend * Math.pow(sideFade, 0.35);

      // ฝังขอบบน (v=0) และขอบด้านข้าง (u=0,1) ให้จมแนบเข้าไปใน maskCapMesh ไร้ช่องว่างและไร้สีเขียวทะลุ
      const topTuck = (1.0 - smoothstep01(v / 0.14)) * 0.0062;
      const sideTuck = (1.0 - smoothstep01(Math.min(u, 1.0 - u) / 0.08)) * 0.0052;
      const rOuter = 0.1404 + puff - topTuck - sideTuck;
      const rInner = 0.1292;
      const rFinal = rimT <= 0.001 ? rOuter : THREE.MathUtils.lerp(rOuter, rInner, smoothstep01(rimT));

      sculptMaskLatexHeadPoint(nx, ny, nz, rFinal, pTmp, false);
      positions.push(pTmp.x, pTmp.y, pTmp.z);
      uvs.push(u, v);
    }
  }

  const st = uSegs + 1;
  for (let iv = 0; iv < totalV; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * st + iu, b = a + 1, c = a + st, d = c + 1;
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

// 2D. ผมบ๊อบด้านข้างแนบกระชับโอบโหนกแก้มและโค้งงุ้มรับแนวกรามใหม่โดยไม่จมทะลุแก้มหรือแนวกราม (Sleek Jaw-Hugging Bob Side Locks)
export function createMaskCurvedSideLockGeometry(side, opts) {
  const {
    zFrontTop, zFrontCheek, zFrontTip,
    zBackTop, zBackBot,
    yTop, yTip,
    puffMax, inwardCurl
  } = opts;

  const uSegs = 32;
  const vSegs = 36;
  const innerPts = [];
  const outerPts = [];
  const uvs = [];
  const pHead = new THREE.Vector3();

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const yBotU = THREE.MathUtils.lerp(yTip, yTip + 0.015, smoothstep01(u));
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
      let baseAbsX = Math.abs(pHead.x) + 0.0032;

      // โอบพ้นตำแหน่งใบหูและโหนกแก้มของโครงหน้าใหม่อย่างพอดี ไม่จมทะลุแก้มหรือแนวกราม
      const earBulge = Math.exp(-Math.pow((y + 0.008) / 0.034, 2)) * Math.exp(-Math.pow((z + 0.008) / 0.030, 2));
      baseAbsX += 0.0042 * earBulge;

      const jawCurlT = Math.pow(smoothstep01((v - 0.50) / 0.50), 1.35);
      const minSafeHeadX = y > -0.104 ? (Math.abs(pHead.x) + 0.0032) : 0.044;
      const innerAbsX = Math.max(minSafeHeadX, baseAbsX - inwardCurl * jawCurlT * (1.0 - 0.55 * u));

      const uProfile = Math.pow(Math.sin(clamp(u, 0.02, 0.98) * Math.PI), 0.52)
        * (u > 0.68 ? smoothstep01((1.02 - u) / 0.34) : 1.0);
      const topMerge = smoothstep01(v / 0.18);
      const tipTaper = v > 0.72 ? Math.sqrt(Math.max(0.015, 1.0 - Math.pow((v - 0.72) / 0.28, 2))) : 1.0;
      const midPuff = 0.45 + 0.55 * Math.sin(clamp(v * 0.92 + 0.06, 0, 1) * Math.PI);
      const thick = puffMax * topMerge * midPuff * tipTaper * uProfile;

      innerPts.push(side * innerAbsX, y, z);
      outerPts.push(side * (innerAbsX + thick), y, z);
      uvs.push(u, v);
    }
  }

  const positions = [...outerPts, ...innerPts];
  const fullUvs = [...uvs, ...uvs];
  const indices = [];
  const layerOffset = (uSegs + 1) * (vSegs + 1);
  const st = uSegs + 1;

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

  // เย็บปิดขอบหน้า ขอบหลัง และปลายผมให้เป็นชิ้นเนื้อปิดสนิทไร้รูรั่ว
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
    if (side > 0) {
      indices.push(b0, bi0, b1, b1, bi0, bi1);
    } else {
      indices.push(b0, b1, bi0, b1, bi1, bi0);
    }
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
  const Z_FACE0 = evalMaskFaceSurfaceZ(0, -0.0496, HEAD_R);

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
      const zSurf = evalMaskFaceSurfaceZ(x, y, HEAD_R);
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

  // 2. ฟันบนและฟันล่างรูปโค้งเกือกม้า 3 มิติ (Natural Smooth Teeth):
  // เรียงตัวเป็นแนวโค้งมนตามกายวิภาค ขอบฟันเรียบเนียนเป็นชิ้นเดียว ไร้ฟันแหลมหยักและไร้ช่องดำฟันหลอ สีขาวนวลสมจริง
  const teethSssUniform = { value: 0.45 };
  const teethMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.52,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.35
  });
  enhanceSkinMaterialWithSSS(teethMat, teethSssUniform, 'smooth-enamel-teeth-sss-v1');

  function buildSmoothDentalArchGeometry(isUpper) {
    const uSegs = 80;
    const vSegs = 20;
    const positions = [];
    const colors = [];
    const indices = [];

    const archRx = isUpper ? 0.0174 : 0.0163;
    const archDepth = 0.0096;
    const zFront = Z_FACE0 - (isUpper ? 0.0028 : 0.0035);
    const enamelCol = new THREE.Color(0xf6f1e7); // สีขาวนวลสมจริง (Warm Natural Ivory)
    const gumCol = new THREE.Color(0xd97580);    // ขอบเหงือกชมพูธรรมชาติซ่อนหลังริมฝีปาก
    const cTmp = new THREE.Color();

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = -1.0 + (2.0 * iu) / uSegs;
      const ang = u * 1.15;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);

      const cx = sinA * archRx;
      const cz = zFront - (1.0 - cosA) * archDepth;

      // แนวขอบฟันโค้งมนเรียบเนียนตามรอยยิ้มธรรมชาติ (ไม่มีรอยหยักฟันปลาและไม่มีร่องเปิดทะลุสีดำ)
      const smileCurve = 0.0023 * u * u;
      const centralIncisorSoft = isUpper ? (-0.00022 * Math.exp(-Math.pow(u / 0.26, 2))) : 0.0;
      const yGum = isUpper ? (-0.0425 + 0.0016 * u * u) : (-0.0566 + 0.0014 * u * u);
      const yBite = isUpper
        ? (-0.0490 + smileCurve + centralIncisorSoft)
        : (-0.0517 + 0.0019 * u * u);

      const yMid = 0.5 * (yGum + yBite);
      const yHalf = 0.5 * Math.abs(yGum - yBite);
      const endTaper = 0.62 + 0.38 * (1.0 - 0.55 * u * u);
      const halfThick = (isUpper ? 0.00145 : 0.00130) * endTaper;

      // มิติลอนผิวเคลือบฟันตื้นระดับไมโคร (~0.12 มม.) เพื่อให้ดูเป็นซี่ฟันเรียงสวยธรรมชาติโดยเนื้อฟันชิดสนิท 100% ไร้ช่องดำ
      const subtleLabialWave = 0.00012 * Math.cos(u * Math.PI * 6.0) * (1.0 - u * u);

      for (let iv = 0; iv <= vSegs; iv++) {
        const a = (iv / vSegs) * Math.PI * 2;
        const sLab = Math.cos(a);  // +1 ด้านหน้าฟัน, -1 ด้านหลังฟัน
        const sBite = Math.sin(a); // +1 ขอบขบเคี้ยวโค้งมน, -1 โคนเหงือก

        // ขอบฟันโค้งมนกลมกลืนแบบ Superellipse นุ่มนวล
        const rLab = Math.sign(sLab) * Math.pow(Math.abs(sLab), 0.82);
        const rBite = Math.sign(sBite) * Math.pow(Math.abs(sBite), 0.78);
        const labialExtra = sLab > 0 ? subtleLabialWave * sLab * Math.max(0, 1.0 - Math.abs(sBite) * 0.65) : 0.0;

        const radOffset = rLab * halfThick + labialExtra;
        const px = cx + sinA * radOffset;
        const pz = cz + cosA * radOffset;
        const py = isUpper ? (yMid - rBite * yHalf) : (yMid + rBite * yHalf);

        positions.push(px, py, pz);

        const gumBlend = smoothstep01((-sBite - 0.52) / 0.38);
        cTmp.copy(enamelCol).lerp(gumCol, gumBlend);
        colors.push(cTmp.r, cTmp.g, cTmp.b);
      }
    }

    const st = vSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * st + iv;
        const b = a + 1;
        const c = (iu + 1) * st + iv;
        const d = c + 1;
        if (isUpper) {
          indices.push(a, c, b, b, c, d);
        } else {
          indices.push(a, b, c, b, d, c);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, isUpper ? -0.25 : 0.25, 1.0);
  }

  const upperTeethMesh = new THREE.Mesh(buildSmoothDentalArchGeometry(true), teethMat);
  upperTeethMesh.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(upperTeethMesh);

  // กลุ่มขากรรไกรล่างสำหรับขับเคลื่อนฟันล่างและลิ้น 3 มิติพร้อมกันอย่างเป็นธรรมชาติเมื่ออ้าปาก/พูด/ยิ้ม
  const lowerJawGroup = new THREE.Group();
  lowerJawGroup.position.set(0.0, 0.0498, -Z_FACE0);
  oralInnerGroup.add(lowerJawGroup);

  const lowerTeethMesh = new THREE.Mesh(buildSmoothDentalArchGeometry(false), teethMat);
  lowerJawGroup.add(lowerTeethMesh);

  // 3. โมเดลลิ้น 3 มิติทรงออร์แกนิกโค้งมนภายในช่องปากด้านล่าง (3D Organic Pink Tongue + PBR + Fake SSS)
  const tongueSssUniform = { value: 0.88 };
  const tongueMat = new THREE.MeshPhysicalMaterial({
    color: 0xd96b78,
    roughness: 0.35,
    metalness: 0.0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.22,
    sheen: 0.28,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xffa6b2),
    envMapIntensity: 0.38
  });
  enhanceSkinMaterialWithSSS(tongueMat, tongueSssUniform, 'organic-tongue-sss-v1');

  function buildOrganicTongueGeometry() {
    const uSegs = 36;
    const vSegs = 32;
    const positions = [];
    const indices = [];

    // จุดโคนลิ้นด้านในสุด (u = 0) และปลายลิ้นมนด้านหน้า (u = 1, อยู่หลังแนวฟันล่างเสมอ ไม่ทะลุริมฝีปากหรือคาง)
    const zRoot = Z_FACE0 - 0.0152;
    const zTip = Z_FACE0 - 0.0049;
    const yRoot = -0.0536;
    const yTip = -0.0525;

    positions.push(0.0, yRoot, zRoot); // index 0: root pole
    for (let iu = 1; iu < uSegs; iu++) {
      const u = iu / uSegs;
      const cz = THREE.MathUtils.lerp(zRoot, zTip, u);
      const dorsumArch = 0.00145 * Math.sin(Math.pow(u, 0.85) * Math.PI);
      const cy = THREE.MathUtils.lerp(yRoot, yTip, u) + dorsumArch;

      // รูปทรงกว้างอิ่มช่วงกลางลิ้นและเรียวโค้งมนกลมกลืนที่ปลายลิ้น
      const rootCap = smoothstep01(u / 0.16);
      const tipRound = u > 0.36
        ? Math.sqrt(Math.max(0.004, 1.0 - Math.pow((u - 0.36) / 0.64, 2)))
        : (0.86 + 0.14 * (u / 0.36));
      const rx = 0.0114 * rootCap * tipRound;
      const ry = 0.00235 * rootCap * (0.38 + 0.62 * tipRound);

      for (let iv = 0; iv <= vSegs; iv++) {
        const a = (iv / vSegs) * Math.PI * 2;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        // ร่องกลางลิ้นตื้นๆ แบบธรรมชาติบนแผ่นลิ้นด้านบน (Median Sulcus)
        const sulcus = sa > 0
          ? -0.00038 * sa * Math.exp(-Math.pow(ca / 0.28, 2)) * Math.sin(u * Math.PI)
          : 0.0;
        positions.push(ca * rx, cy + sa * ry + sulcus, cz);
      }
    }
    positions.push(0.0, yTip, zTip); // tip pole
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
    geo.setIndex(indices);
    return ensureOutwardWinding(geo, 0, 1.0, 0.35);
  }

  const tonguePivot = new THREE.Group();
  const tongueMesh = new THREE.Mesh(buildOrganicTongueGeometry(), tongueMat);
  tonguePivot.add(tongueMesh);
  lowerJawGroup.add(tonguePivot);

  // 4. ริมฝีปาก 3 มิติ Morph ต่อเนื่อง:
  // ร่างปกติ (lipMorph = 0) ริมฝีปากธรรมชาติละมุน -> ร่างหน้ากาก (lipMorph = 1) ริมฝีปากบน-ล่างหนาอวบอิ่มมีมิติชัดพร้อมหยักกระจับและลิปสติกเงาฉ่ำ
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

  const lipUSegs = 76;
  const lipVSegs = 28;

  function computeLipRingPoint(isUpper, u, v, jawOpen, smileLiftExtra, lipMorph, outArr, offset) {
    const wHalf = THREE.MathUtils.lerp(0.0196, 0.0246, lipMorph);
    const x = u * wHalf * (1.0 + 0.05 * smileLiftExtra);
    const env = Math.max(0.0, 1.0 - u * u);
    const cornerLift = THREE.MathUtils.lerp(0.0014, 0.0023, lipMorph);
    const cornerY = -0.0496 + (cornerLift + 0.0010 * smileLiftExtra) * u * u;

    let yOuter, yInner, crestForward;
    if (isUpper) {
      // เพิ่มความหนาและความอวบอิ่มของริมฝีปากบนในร่างหน้ากาก พร้อมหยักกระจับ (Cupid's Bow) และติ่งกลางปาก (Tubercle) นูนอิ่มมีมิติ
      const cupidAmp = THREE.MathUtils.lerp(0.00125, 0.00265, lipMorph);
      const philtrumAmp = THREE.MathUtils.lerp(-0.00060, -0.00125, lipMorph);
      const tubercleAmp = THREE.MathUtils.lerp(-0.00035, -0.00095, lipMorph);
      const upThick = THREE.MathUtils.lerp(0.0052, 0.0096, lipMorph);
      const upInner = THREE.MathUtils.lerp(0.00140, 0.00195, lipMorph);
      const upPout = THREE.MathUtils.lerp(0.00215, 0.00495, lipMorph);

      const cupidPeaks = cupidAmp * Math.exp(-Math.pow((Math.abs(u) - 0.21) / 0.165, 2));
      const philtrumDip = philtrumAmp * Math.exp(-Math.pow(u / 0.082, 2));
      const tubercle = tubercleAmp * Math.exp(-Math.pow(u / 0.17, 2)) * env;

      yOuter = cornerY + upThick * Math.pow(env, 0.55) + (cupidPeaks + philtrumDip) * env;
      yInner = cornerY + upInner * Math.pow(env, 0.78) + tubercle + 0.0004 * jawOpen * env;
      crestForward = upPout * (0.20 + 0.80 * Math.pow(env, 0.48));
    } else {
      // เพิ่มความหนาและความอวบอิ่มโค้งมนของริมฝีปากล่างในร่างหน้ากาก ขยับเปิด-ปิดตาม jawOpen อย่างนุ่มนวล
      const pillowAmp = THREE.MathUtils.lerp(0.00032, 0.00095, lipMorph);
      const centerCleft = THREE.MathUtils.lerp(0.00012, 0.00030, lipMorph);
      const loThick = THREE.MathUtils.lerp(0.0054, 0.0099, lipMorph);
      const loInner = THREE.MathUtils.lerp(0.00148, 0.00205, lipMorph);
      const loPout = THREE.MathUtils.lerp(0.00245, 0.00555, lipMorph);

      const pillowFull = pillowAmp * Math.exp(-Math.pow((Math.abs(u) - 0.16) / 0.20, 2))
        - centerCleft * Math.exp(-Math.pow(u / 0.07, 2));
      yInner = cornerY - (loInner + jawOpen) * Math.pow(env, 0.82);
      yOuter = yInner - (loThick * Math.pow(env, 0.54) + pillowFull * env);
      crestForward = loPout * (0.20 + 0.80 * Math.pow(env, 0.46));
    }

    const yMid = 0.5 * (yOuter + yInner);
    const zSurfMid = evalMaskFaceSurfaceZ(x, yMid, HEAD_R, lipMorph);

    // หน้าตัด 3 มิติไร้รอยต่อ: ขอบนอกฝังแนบผิวหน้า -> สันริมฝีปากหนาอวบอิ่ม -> ขอบในม้วนเข้าโพรงปาก
    const a = v * Math.PI;
    const y = THREE.MathUtils.lerp(yOuter, yInner, 0.5 - 0.5 * Math.cos(a));
    const puffBell = Math.sin(a);
    const puffExp = THREE.MathUtils.lerp(0.78, 0.68, lipMorph);
    const innerTuck = smoothstep01((v - 0.62) / 0.38);
    const outerTuck = smoothstep01((0.18 - v) / 0.18);
    const z = zSurfMid + crestForward * Math.pow(puffBell, puffExp) - 0.0014 * outerTuck - 0.0044 * innerTuck;

    outArr[offset] = x;
    outArr[offset + 1] = y;
    outArr[offset + 2] = z;
  }

  function buildSculptedLipMesh(isUpper, dynamic = false) {
    const vertCount = (lipUSegs + 1) * (lipVSegs + 1);
    const posArr = new Float32Array(vertCount * 3);
    const indices = [];

    let ptr = 0;
    for (let iu = 0; iu <= lipUSegs; iu++) {
      const u = -1.0 + (2.0 * iu) / lipUSegs;
      for (let iv = 0; iv <= lipVSegs; iv++) {
        const v = iv / lipVSegs;
        computeLipRingPoint(isUpper, u, v, 0.0, 0.0, 0.0, posArr, ptr);
        ptr += 3;
      }
    }

    const st = lipVSegs + 1;
    for (let iu = 0; iu < lipUSegs; iu++) {
      for (let iv = 0; iv < lipVSegs; iv++) {
        const a = iu * st + iv;
        const b = a + 1;
        const c = (iu + 1) * st + iv;
        const d = c + 1;
        if (isUpper) {
          indices.push(a, b, c, b, d, c);
        } else {
          indices.push(a, c, b, b, c, d);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(posArr, 3);
    if (dynamic) attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('position', attr);
    geo.setIndex(indices);
    ensureOutwardWinding(geo, 0, isUpper ? 0.15 : -0.15, 1.0);
    const mesh = new THREE.Mesh(geo, maskLipstickMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return { mesh, geo, posArr };
  }

  const upperLipObj = buildSculptedLipMesh(true, true);
  const lowerLipObj = buildSculptedLipMesh(false, true);
  grinGroup.add(upperLipObj.mesh, lowerLipObj.mesh);

  let lastJawOpen = -999;
  let lastSmileExtra = -999;
  let lastLipMorph = -999;
  function updateMouthState(jawOpen = 0.0, smileExtra = 0.0, talkPulse = 0.0, lipMorph = 0.0) {
    const mLip = clamp(lipMorph, 0.0, 1.0);
    // ปรับขนาดโพรงปากและแนวฟันด้านในให้รับกับริมฝีปากร่างปกติและร่างหน้ากากโดยไม่ทะลุขอบปาก
    const zFaceCur = evalMaskFaceSurfaceZ(0.0, -0.0498, HEAD_R, mLip);
    oralInnerGroup.scale.set(
      THREE.MathUtils.lerp(0.80, 1.0, mLip),
      THREE.MathUtils.lerp(0.72, 1.0, mLip),
      1.0
    );
    oralInnerGroup.position.set(0.0, -0.0498, zFaceCur - 0.0005 * (1.0 - mLip));

    // ขยับขากรรไกรล่าง ฟันล่าง และลิ้น 3 มิติให้สัมพันธ์กันอย่างปลอดภัย ไม่ทะลุริมฝีปากหรือคางเมื่อหุบปาก
    const safeJaw = clamp(jawOpen, -0.0018, 0.0085);
    const openPos = Math.max(0.0, safeJaw);
    lowerJawGroup.position.y = 0.0498 - safeJaw * 0.92;
    lowerJawGroup.position.z = -Z_FACE0 - openPos * 0.18;

    // ลิ้นขยับยกและขยับปลายเบาๆ สัมพันธ์กับจังหวะอ้าปาก/พูด/ยิ้ม และหดเก็บในช่องปากเมื่อปิดปาก
    const openRatio = clamp((safeJaw + 0.0018) / 0.0095, 0.0, 1.0);
    tonguePivot.position.y = 0.0008 * openRatio + 0.00045 * talkPulse * openRatio;
    tonguePivot.position.z = -0.0008 * (1.0 - openRatio) + 0.0011 * openRatio * (0.4 + 0.6 * talkPulse);
    tonguePivot.rotation.x = -0.06 * openRatio * talkPulse;

    if (
      Math.abs(safeJaw - lastJawOpen) > 0.00008 ||
      Math.abs(smileExtra - lastSmileExtra) > 0.002 ||
      Math.abs(mLip - lastLipMorph) > 0.0015
    ) {
      lastJawOpen = safeJaw;
      lastSmileExtra = smileExtra;
      lastLipMorph = mLip;
      let p = 0;
      for (let iu = 0; iu <= lipUSegs; iu++) {
        const u = -1.0 + (2.0 * iu) / lipUSegs;
        for (let iv = 0; iv <= lipVSegs; iv++) {
          const v = iv / lipVSegs;
          computeLipRingPoint(true, u, v, safeJaw, smileExtra, mLip, upperLipObj.posArr, p);
          computeLipRingPoint(false, u, v, safeJaw, smileExtra, mLip, lowerLipObj.posArr, p);
          p += 3;
        }
      }
      upperLipObj.geo.attributes.position.needsUpdate = true;
      lowerLipObj.geo.attributes.position.needsUpdate = true;
      upperLipObj.geo.computeVertexNormals();
      lowerLipObj.geo.computeVertexNormals();
    }
  }

  return { group: grinGroup, maskLipstickMat, updateMouthState };
}