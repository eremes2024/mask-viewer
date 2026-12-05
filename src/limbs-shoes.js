import * as THREE from "three";
import {
  clamp,
  smoothstep01,
  createMonotoneSpline,
  FOOT_SOLE_DROP,
  REST_LEG_Z,
  SNEAKER_SOLE_H,
  weldPeriodicGridNormals
} from "./config.js";

// ======================================================
// 6. สร้างนิ้วมือทั้ง 5 + เล็บทรงแอลมอนด์ + อายไลเนอร์คมดุดัน และประกอบตัวละคร 3D
// ======================================================
let _sharedAlmondNailGeo = null;
export function getSharedAlmondNailGeometry() {
  if (_sharedAlmondNailGeo) return _sharedAlmondNailGeo;
  // แผ่นเล็บทรงแอลมอนด์เรียวสวยโค้งรับปลายนิ้วและยื่นพ้นปลายนิ้วชัดเจนในร่างหน้ากาก
  const uSegs = 28;
  const vSegs = 18;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    let widthProfile;
    if (u < 0.18) {
      const t = u / 0.18;
      widthProfile = 0.62 + 0.38 * Math.sqrt(Math.max(0, 2 * t - t * t));
    } else if (u < 0.48) {
      widthProfile = 1.0 - 0.08 * ((u - 0.18) / 0.30);
    } else {
      const t = (u - 0.48) / 0.52;
      widthProfile = Math.max(0.12, 0.92 * (1.0 - Math.pow(t, 1.48) * 0.87));
    }
    const y = -u;
    // โค้งสันเล็บนุ่มนวลและปลายเล็บยื่นเรียวสวยไม่ม้วนจมเข้าเนื้อนิ้ว
    const apexArch = 0.055 * Math.sin(clamp(u * 1.15, 0, 1) * Math.PI);
    const longitudinalCurve = apexArch - 0.11 * u * u;
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = (iv / vSegs) * 2 - 1;
      const z = v * widthProfile;
      const cArch = (Math.cos(v * 1.24) - 0.26) * 0.34 * widthProfile + longitudinalCurve;
      positions.push(cArch, y, z);
      uvs.push(iv / vSegs, u);
    }
  }
  const stride = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  _sharedAlmondNailGeo = geo;
  return geo;
}

// ปั้นฝ่ามือ 3 มิติสัดส่วนกายวิภาคจริง เชื่อมต่อข้อมือแบบ 0.00 มม. ด้วย wristProfile จริงจากปลายแขน SDF + โคนนิ้วโค้งมนรับนิ้วทั้ง 4
export function createSculptedPalmGeometry(side, wristProfile = null) {
  const rings = 40;
  const segs = 36;
  const positions = [];
  const uvs = [];
  const indices = [];

  const wrRX = wristProfile && isFinite(wristProfile.rx) ? wristProfile.rx : 0.0156;
  const wrRZ = wristProfile && isFinite(wristProfile.rz) ? wristProfile.rz : 0.0188;
  const wrDX = wristProfile && isFinite(wristProfile.dx) ? side * wristProfile.dx : 0.0;
  const wrDZ = wristProfile && isFinite(wristProfile.dz) ? wristProfile.dz : 0.0;

  // พิกัด Z ของโคนนิ้วทั้ง 4 (ชี้, กลาง, นาง, ก้อย) สำหรับปั้นสันข้อนิ้ว (MCP) และพังผืดโคนนิ้วโค้งรับ
  const fingerZs = [0.0218, 0.0072, -0.0074, -0.0208];

  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings;
    // 0..0.18 = โคนข้อมือทรงโดมโค้งมน (Rounded Carpal Wrist Dome สอดลึกขึ้นไปด้านในปลายแขน +1.4 ซม., y = +0.014 -> -0.002 โดยหดรัศมีเข้าด้านใน ~0.75 มม. เหนือระนาบตัด y = -0.002 ป้องกัน Z-fighting และเงาดำ 100%)
    // 0.18..0.30 = วงคอข้อมือตรงเป๊ะ 0.00 มม. กับ normWristProfile / maskWristProfile ณ ระนาบตัด (y = -0.002 -> -0.007)
    // 0.30..0.92 = ตัวฝ่ามือขยายสู่โคนนิ้ว (y = -0.007 -> -0.062)
    // 0.92..1.00 = ขอบปลายฝ่ามือโค้งมนปิดรับโคนนิ้วทั้ง 4 ไร้สันตัดเหลี่ยมแบน
    let yBase, palmT, wristHalfX, wristHalfZ, collarAlign, distalClose;
    if (u <= 0.18) {
      const capT = u / 0.18;
      const capLat = (1.0 - capT) * (Math.PI * 0.5);
      const capCos = Math.max(0.0006, Math.cos(capLat));
      yBase = -0.002 + 0.016 * Math.sin(capLat);
      // หดรัศมีเข้าด้านในอย่างนุ่มนวลทันทีเหนือระนาบตัด y = -0.002 (~0.75 มม.) เพื่อให้โคนโดมซ้อนอยู่ด้านในท่อนแขนโดยไม่เกิด Z-fighting หรือขอบเงาดำ
      const innerTuck = 0.00075 * smoothstep01((yBase + 0.002) / 0.0032);
      palmT = 0.0;
      wristHalfX = Math.max(0.0004, (wrRX - innerTuck) * capCos);
      wristHalfZ = Math.max(0.0004, (wrRZ - innerTuck) * capCos);
      collarAlign = 1.0;
      distalClose = 1.0;
    } else if (u <= 0.30) {
      const colT = (u - 0.18) / 0.12;
      yBase = THREE.MathUtils.lerp(-0.002, -0.007, colT);
      palmT = 0.0;
      wristHalfX = wrRX;
      wristHalfZ = wrRZ;
      collarAlign = 1.0;
      distalClose = 1.0;
    } else {
      const palmU = (u - 0.30) / 0.70;
      yBase = -0.007 - 0.0595 * palmU;
      palmT = smoothstep01(Math.min(1.0, palmU / 0.88));
      wristHalfX = wrRX;
      wristHalfZ = wrRZ;
      collarAlign = 1.0 - smoothstep01((palmU - 0.04) / 0.38);
      const capU = clamp((palmU - 0.84) / 0.16, 0.0, 1.0);
      distalClose = Math.sqrt(Math.max(0.06, 1.0 - capU * capU * 0.88));
    }

    const wristBlend = smoothstep01((u - 0.32) / 0.30);
    const knuckleZone = smoothstep01((u - 0.68) / 0.24);
    const halfThickX = THREE.MathUtils.lerp(wristHalfX, 0.0092, palmT) * (0.36 + 0.64 * distalClose);
    const halfWidthZ = THREE.MathUtils.lerp(wristHalfZ, 0.0294, Math.pow(palmT, 0.84)) * (0.76 + 0.24 * distalClose);
    const palmCupShiftX = -side * 0.0016 * palmT * palmT;
    const centerOffX = wrDX * collarAlign;
    const centerOffZ = wrDZ * collarAlign;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);

      const palmar = Math.max(0, -side * ca);
      const dorsal = Math.max(0, side * ca);
      const radial = Math.max(0, sa);
      const ulnar = Math.max(0, -sa);
      const midBelly = Math.sin(clamp(palmT, 0, 1) * Math.PI);

      const thenarPad = radial * palmar * midBelly * 0.0054;
      const hypothenarPad = ulnar * palmar * midBelly * 0.0032;
      const centerHollow = (1.0 - Math.min(1.0, sa * sa * 2.4)) * palmar * wristBlend * 0.0018;
      const metacarpalArch = -side * (sa * sa) * wristBlend * 0.0020;

      const zCur = sa * halfWidthZ;
      // ปั้นสันข้อนิ้ว (MCP Knuckles) บนหลังมือและเนื้อพังผืดรับโคนนิ้วทั้ง 4
      let mcpKnuckle = 0.0;
      for (let fi = 0; fi < fingerZs.length; fi++) {
        mcpKnuckle += Math.exp(-Math.pow((zCur - fingerZs[fi]) / 0.0052, 2));
      }
      const webDip = (Math.exp(-Math.pow((zCur - 0.0145) / 0.0038, 2))
        + Math.exp(-Math.pow((zCur - 0.0000) / 0.0038, 2))
        + Math.exp(-Math.pow((zCur + 0.0142) / 0.0038, 2))) * knuckleZone;

      const mcpRelief = dorsal * knuckleZone * 0.0016 * mcpKnuckle - 0.0008 * webDip;

      const x = centerOffX
        + palmCupShiftX
        + ca * halfThickX
        - side * (thenarPad + hypothenarPad - centerHollow - mcpRelief)
        + metacarpalArch;
      const z = centerOffZ + zCur + radial * midBelly * 0.0028 - ulnar * palmT * 0.0010;

      // แนวโค้งโคนนิ้ว (กลางต่ำสุด -> ชี้/นาง -> ก้อยสูงกว่า) พร้อมร่องพังผืดระหว่างนิ้วให้โค้งรับโคนนิ้วทั้ง 4 ไร้ขอบสี่เหลี่ยมตัด
      const knuckleArchY = -0.0038 * (1.0 - Math.pow(sa - 0.16, 2)) * wristBlend;
      const webYShift = 0.0028 * webDip;
      const y = yBase + knuckleArchY + webYShift;

      positions.push(x, y, z);
      uvs.push(is / segs, u);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  weldPeriodicGridNormals(geo, segs, rings);

  // เกลี่ย Normal วงคอข้อมือ (u <= 0.30 ตั้งฉากแนวแกนท่อนแขน 100%, เฟดนุ่มนวลถึง u = 0.40) เพื่อลบรอยขีดเงาตรงรอยต่อข้อมือ
  const nAttr = geo.attributes.normal;
  const invRx2 = 1.0 / Math.max(1e-6, wrRX * wrRX);
  const invRz2 = 1.0 / Math.max(1e-6, wrRZ * wrRZ);
  for (let ir = 0; ir <= rings; ir++) {
    const u = ir / rings;
    if (u > 0.40) break;
    const alignW = u <= 0.30 ? 1.0 : (1.0 - smoothstep01((u - 0.30) / 0.10));
    for (let is = 0; is <= segs; is++) {
      const idx = ir * stride + is;
      const a = (is / segs) * Math.PI * 2;
      const rxN = Math.cos(a) * invRx2;
      const rzN = Math.sin(a) * invRz2;
      const rLen = Math.hypot(rxN, rzN) || 1.0;
      const tx = rxN / rLen, ty = 0.0, tz = rzN / rLen;
      const nx = THREE.MathUtils.lerp(nAttr.getX(idx), tx, alignW);
      const ny = THREE.MathUtils.lerp(nAttr.getY(idx), ty, alignW);
      const nz = THREE.MathUtils.lerp(nAttr.getZ(idx), tz, alignW);
      const len = Math.hypot(nx, ny, nz) || 1.0;
      nAttr.setXYZ(idx, nx / len, ny / len, nz / len);
    }
  }
  nAttr.needsUpdate = true;
  return geo;
}

// สร้างนิ้วมือทั้ง 4 แบ่ง 3 ข้อนิ้วจริง (MCP -> PIP -> DIP) และรองรับ SkinnedMesh
export function createArticulatedFingerGeometry(len, rBase, rTip, side) {
  const rings = 36;
  const segs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIndices = [];
  const skinWeights = [];

  for (let ir = 0; ir <= rings; ir++) {
    const s = ir / rings;
    let u, capScale = 1.0;
    if (s < 0.16) {
      const kt = s / 0.16;
      u = -0.16 * (1 - kt);
      capScale = 0.78 + 0.22 * smoothstep01(kt);
    } else if (s > 0.88) {
      const kt = (s - 0.88) / 0.12;
      u = 0.88 + 0.12 * kt;
      capScale = Math.sqrt(Math.max(0.02, 1 - kt * kt));
    } else {
      u = ((s - 0.16) / 0.72) * 0.88;
    }

    const uc = clamp(u, 0, 1);
    const cy = -u * len;

    const pipKnuckle = 1.0 + 0.040 * Math.exp(-Math.pow((uc - 0.46) / 0.09, 2));
    const baseRad = THREE.MathUtils.lerp(rBase, rTip, Math.pow(uc, 0.78)) * pipKnuckle * capScale;
    const nailBedFlat = smoothstep01((uc - 0.72) / 0.14);

    // Calculate skin weights
    // mcp = 0, pip = 1, dip = 2
    let wPip = smoothstep01((u - 0.36) / 0.20);
    let wDip = smoothstep01((u - 0.68) / 0.18);
    let w1 = wPip - wDip;
    let w2 = wDip;
    let w0 = 1.0 - wPip;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const isDorsal = side * ca > 0;
      const isPalmar = -side * ca > 0;

      let rxLocal = baseRad * 0.96;
      if (isDorsal) rxLocal *= (1.0 - 0.15 * nailBedFlat);
      if (isPalmar) rxLocal *= (1.0 + 0.08 * Math.exp(-Math.pow((uc - 0.86) / 0.12, 2)));
      const rzLocal = baseRad * 1.04;

      positions.push(ca * rxLocal, cy, sa * rzLocal);
      uvs.push(is / segs, s);
      skinIndices.push(0, 1, 2, 0);
      skinWeights.push(w0, w1, w2, 0);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mcp = new THREE.Bone();
  const pip = new THREE.Bone();
  const dip = new THREE.Bone();
  mcp.add(pip);
  pip.add(dip);
  pip.position.y = -len * 0.46;
  dip.position.y = -len * 0.31; // 0.77 - 0.46

  return { geo, bones: [mcp, pip, dip], dip };
}

// สร้างนิ้วโป้ง 3 มิติจากเส้นโค้งกายวิภาคจริง กางออกอย่างผ่อนคลายตามธรรมชาติไม่เบ้หักเข้านิ้วชี้
export function createAnatomicalThumbGeometry(side) {
  // โคนนิ้วโป้งฝังสนิทกลางเนินฝ่ามือ (Thenar) แล้วโค้งออกรับฝ่ามือตามกายวิภาคจริง ไม่ลอยหลุดจากข้อมือ
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-side * 0.0012, -0.024, 0.0080),
    new THREE.Vector3(-side * 0.0055, -0.038, 0.0215),
    new THREE.Vector3(-side * 0.0086, -0.054, 0.0310),
    new THREE.Vector3(-side * 0.0094, -0.068, 0.0355),
    new THREE.Vector3(-side * 0.0088, -0.080, 0.0365)
  ]);

  const rings = 32;
  const segs = 24;
  const positions = [];
  const uvs = [];
  const indices = [];
  const skinIndices = [];
  const skinWeights = [];

  const rProfile = [0.0112, 0.0102, 0.0085, 0.0072, 0.0058];
  const dorsalRef = new THREE.Vector3(side * 0.56, 0.08, 0.82).normalize();
  const pt = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const nrmDorsal = new THREE.Vector3();
  const binorm = new THREE.Vector3();

  let nailPos = new THREE.Vector3();
  let nailQuat = new THREE.Quaternion();

  for (let ir = 0; ir <= rings; ir++) {
    const s = ir / rings;
    let u = s;
    let capScale = 1.0;
    if (s < 0.12) {
      const kt = s / 0.12;
      capScale = 0.55 + 0.45 * smoothstep01(kt);
    } else if (s > 0.90) {
      const kt = (s - 0.90) / 0.10;
      capScale = Math.sqrt(Math.max(0.02, 1 - kt * kt));
    }

    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tang).normalize();
    binorm.crossVectors(dorsalRef, tang).normalize();
    nrmDorsal.crossVectors(tang, binorm).normalize();

    const segF = u * (rProfile.length - 1);
    const idx0 = Math.min(rProfile.length - 2, segF | 0);
    const baseR = THREE.MathUtils.lerp(rProfile[idx0], rProfile[idx0 + 1], segF - idx0) * capScale;
    const nailFlat = smoothstep01((u - 0.72) / 0.15);

    let wPip = smoothstep01((u - 0.3) / 0.3);
    let wDip = smoothstep01((u - 0.7) / 0.2);
    let w1 = wPip - wDip;
    let w2 = wDip;
    let w0 = 1.0 - wPip;

    for (let is = 0; is <= segs; is++) {
      const a = (is / segs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      let rD = baseR * 0.95;
      if (ca > 0) rD *= (1.0 - 0.15 * nailFlat);
      else rD *= (1.0 + 0.08 * Math.exp(-Math.pow((u - 0.86) / 0.12, 2)));
      const rB = baseR * 1.05;

      positions.push(
        pt.x + nrmDorsal.x * (ca * rD) + binorm.x * (sa * rB),
        pt.y + nrmDorsal.y * (ca * rD) + binorm.y * (sa * rB),
        pt.z + nrmDorsal.z * (ca * rD) + binorm.z * (sa * rB)
      );
      uvs.push(is / segs, s);
      skinIndices.push(0, 1, 2, 0);
      skinWeights.push(w0, w1, w2, 0);
    }
  }

  const stride = segs + 1;
  for (let ir = 0; ir < rings; ir++) {
    for (let is = 0; is < segs; is++) {
      const a = ir * stride + is;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mcp = new THREE.Bone();
  const pip = new THREE.Bone();
  const dip = new THREE.Bone();
  curve.getPointAt(0, mcp.position);
  mcp.add(pip);
  pip.add(dip);
  
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  curve.getPointAt(0.45, p1);
  curve.getPointAt(0.85, p2);
  pip.position.copy(p1).sub(mcp.position);
  dip.position.copy(p2).sub(p1);

  // คำนวณตำแหน่งและทิศทางแผ่นเล็บนิ้วโป้งที่ข้อปลายสุด (u = 0.82) บนด้านหลังนิ้ว (Dorsal)
  const uNail = 0.82;
  const pNail = new THREE.Vector3();
  const tangNail = new THREE.Vector3();
  const binormNail = new THREE.Vector3();
  const nrmDorsalNail = new THREE.Vector3();
  curve.getPointAt(uNail, pNail);
  curve.getTangentAt(uNail, tangNail).normalize();
  binormNail.crossVectors(dorsalRef, tangNail).normalize();
  nrmDorsalNail.crossVectors(tangNail, binormNail).normalize();

  const segFNail = uNail * (rProfile.length - 1);
  const idx0Nail = Math.min(rProfile.length - 2, segFNail | 0);
  const baseRNail = THREE.MathUtils.lerp(rProfile[idx0Nail], rProfile[idx0Nail + 1], segFNail - idx0Nail);
  const dRNail = baseRNail * 0.82;
  nailPos.copy(pNail).addScaledVector(nrmDorsalNail, dRNail);
  const yAxis = tangNail.clone().negate();
  const xAxis = nrmDorsalNail.clone();
  const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
  const m4 = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
  nailQuat.setFromRotationMatrix(m4);

  return { geo, bones: [mcp, pip, dip], dip, nailPos, nailQuat, rT: 0.0062, len: 0.050 };
}

export function buildHandFingersAndNails(side, fingerSkinMat, nailMat, normWristProfile = null, maskWristProfile = null) {
  const handGroup = new THREE.Group();
  const nailGeo = getSharedAlmondNailGeometry();
  const nails = [];
  const fingerRig = {
    index: null,
    middle: null,
    ring: null,
    pinky: null,
    thumb: null
  };

  // 1. ฝ่ามือสัดส่วนสมจริงเชื่อมรับข้อมือแบบ 0.00 มม. และรองรับ Morph ระหว่างร่างปกติกับร่างหน้ากาก
  const palmGeo = createSculptedPalmGeometry(side, normWristProfile);
  const palmMaskGeo = createSculptedPalmGeometry(side, maskWristProfile || normWristProfile);
  palmGeo.morphAttributes.position = [palmMaskGeo.attributes.position.clone()];
  palmGeo.morphAttributes.normal = [palmMaskGeo.attributes.normal.clone()];
  const palmMesh = new THREE.Mesh(palmGeo, fingerSkinMat);
  palmMesh.morphTargetInfluences = [0];
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  handGroup.add(palmMesh);

  // 2. นิ้วทั้ง 4 ความยาวและขนาดข้อต่อสมส่วน
  const fingerSpecs = [
    { key: 'index', x: -side * 0.0018, y: -0.0630, z: 0.0218, len: 0.0560, rB: 0.0074, rT: 0.0052, rotX: -0.035 },
    { key: 'middle', x: -side * 0.0010, y: -0.0665, z: 0.0072, len: 0.0620, rB: 0.0078, rT: 0.0055, rotX: -0.005 },
    { key: 'ring', x: -side * 0.0016, y: -0.0642, z: -0.0074, len: 0.0580, rB: 0.0073, rT: 0.0051, rotX: 0.025 },
    { key: 'pinky', x: -side * 0.0028, y: -0.0598, z: -0.0208, len: 0.0465, rB: 0.0063, rT: 0.0045, rotX: 0.058 }
  ];

  for (const sp of fingerSpecs) {
    const fHolder = new THREE.Group();
    fHolder.position.set(sp.x, sp.y, sp.z);
    fHolder.rotation.set(sp.rotX, 0, 0);

    const { geo: fGeo, bones, dip } = createArticulatedFingerGeometry(
      sp.len, sp.rB, sp.rT, side
    );
    const skeleton = new THREE.Skeleton(bones);
    const fMesh = new THREE.SkinnedMesh(fGeo, fingerSkinMat);
    fMesh.add(bones[0]);
    fMesh.bind(skeleton);
    fMesh.castShadow = true;
    fMesh.receiveShadow = true;
    fHolder.add(fMesh);

    fingerRig[sp.key] = bones;

    const dorsalR = THREE.MathUtils.lerp(sp.rB, sp.rT, Math.pow(0.77, 0.78)) * 0.80;

    const nailPivot = new THREE.Group();
    nailPivot.position.set(side * dorsalR, 0, 0);
    if (side < 0) nailPivot.scale.x = -1;

    const nailMesh = new THREE.Mesh(nailGeo, nailMat);
    nailMesh.castShadow = true;
    nailPivot.add(nailMesh);
    dip.add(nailPivot);

    nails.push({
      mesh: nailMesh,
      rT: sp.rT,
      shortLen: sp.len * 0.135,
      longLen: sp.len * 0.56
    });

    handGroup.add(fHolder);
  }

  // 3. นิ้วโป้งกายวิภาค 3 มิติพร้อมเล็บแนบสนิท
  const thumbData = createAnatomicalThumbGeometry(side);
  const skeletonT = new THREE.Skeleton(thumbData.bones);
  const thumbMesh = new THREE.SkinnedMesh(thumbData.geo, fingerSkinMat);
  thumbMesh.add(thumbData.bones[0]);
  thumbMesh.bind(skeletonT);
  thumbMesh.castShadow = true;
  thumbMesh.receiveShadow = true;
  handGroup.add(thumbMesh);

  fingerRig.thumb = thumbData.bones;

  const thumbNailPivot = new THREE.Group();
  thumbNailPivot.position.copy(thumbData.nailPos);
  thumbNailPivot.quaternion.copy(thumbData.nailQuat);
  const thumbNailMesh = new THREE.Mesh(nailGeo, nailMat);
  thumbNailMesh.castShadow = true;
  thumbNailPivot.add(thumbNailMesh);
  
  // แนบเล็บกับกระดูกข้อสุดท้ายของนิ้วโป้ง
  const dipT = thumbData.dip;
  thumbData.bones[0].updateWorldMatrix(true, true);
  const mInv = new THREE.Matrix4().copy(dipT.matrixWorld).invert();
  thumbNailPivot.applyMatrix4(mInv);
  dipT.add(thumbNailPivot);

  nails.push({
    mesh: thumbNailMesh,
    rT: thumbData.rT,
    shortLen: thumbData.len * 0.135,
    longLen: thumbData.len * 0.48
  });

  return { handGroup, nails, fingerRig, palmMesh };
}

// สร้างแหวนแต่งงานสีเงิน/แพลทินัมประดับเพชรเม็ดพอดี (Solitaire Brilliant-Cut Diamond) สำหรับสวมโคนนิ้วนางซ้าย (Dorsal = แกน -X)
export function buildWeddingRingMesh() {
  const ringGroup = new THREE.Group();

  const silverMat = new THREE.MeshPhysicalMaterial({
    color: 0xf0f4f8,
    metalness: 0.96,
    roughness: 0.09,
    clearcoat: 0.85,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0
  });

  const diamondMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.02,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    emissive: new THREE.Color(0x3b4a5c),
    emissiveIntensity: 0.25
  });

  // 1. ตัวเรือนแหวนเงินเงาหรูสวมรอบแกนนิ้ว Y พอดี (ขยายแกน Z เล็กน้อยตามหน้าตัดนิ้ว rzLocal = 1.04 ไม่จมเนื้อ)
  const bandGeo = new THREE.TorusGeometry(0.00725, 0.00105, 16, 40);
  bandGeo.rotateX(Math.PI / 2);
  const bandMesh = new THREE.Mesh(bandGeo, silverMat);
  bandMesh.scale.set(1.0, 1.0, 1.04);
  bandMesh.castShadow = true;
  bandMesh.receiveShadow = true;
  ringGroup.add(bandMesh);

  // 2. หัวแหวนเพชรเม็ดพอดีหันออกด้านหลังมือซ้าย (Dorsal = -X)
  const settingGroup = new THREE.Group();
  settingGroup.position.set(-0.0086, 0, 0);
  settingGroup.rotation.z = Math.PI / 2; // หันแกน +Y ของหัวแหวนออกไปทาง -X

  // ฐานกระเปาะรับเพชรขนาดจิ๋ว
  const basketGeo = new THREE.CylinderGeometry(0.0020, 0.0012, 0.0013, 12);
  const basketMesh = new THREE.Mesh(basketGeo, silverMat);
  basketMesh.position.y = 0.0005;
  settingGroup.add(basketMesh);

  // เพชรเจียระไนเม็ดพอดี (รัศมี 0.0022 ม.)
  const diamondGeo = new THREE.OctahedronGeometry(0.0022, 1);
  const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
  diamondMesh.scale.set(1.0, 0.78, 1.0);
  diamondMesh.position.y = 0.0018;
  diamondMesh.castShadow = true;
  settingGroup.add(diamondMesh);

  // หนามเตยสีเงิน 4 แฉกขนาดจิ๋วประคองเม็ดเพชร
  const prongGeo = new THREE.CylinderGeometry(0.00028, 0.00036, 0.0022, 8);
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const prong = new THREE.Mesh(prongGeo, silverMat);
    prong.position.set(Math.cos(ang) * 0.00185, 0.00155, Math.sin(ang) * 0.00185);
    prong.rotation.z = -Math.cos(ang) * 0.18;
    prong.rotation.x = Math.sin(ang) * 0.18;
    settingGroup.add(prong);
  }

  ringGroup.add(settingGroup);
  return ringGroup;
}

// เกลี่ยรอยต่อ Normal รอบตะเข็บปิด 360° ของ Polar-Lofted Mesh (นำเข้าและส่งออกจาก src/config.js)
export { weldPeriodicGridNormals };

// แผ่นเล็บเท้าขนาดสั้นพอดีธรรมชาติ (Short Natural Toenail Plate — ห้ามยาวเหมือนเล็บมือ)
let _sharedToenailGeo = null;
export function getSharedToenailGeometry() {
  if (_sharedToenailGeo) return _sharedToenailGeo;
  const uSegs = 18, vSegs = 12;
  const pos = [], idx = [];
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs; // 0 = โคนเล็บ (cuticle), 1 = ขอบปลายเล็บสั้นมน
    const widthScale = v < 0.25
      ? 0.84 + 0.16 * Math.sin((v / 0.25) * Math.PI * 0.5)
      : (v > 0.78 ? 1.0 - 0.16 * Math.pow((v - 0.78) / 0.22, 2.0) : 1.0);
    const zLen = v; // 0..1 ตามแนวแกน +Z ของนิ้วเท้า
    const yDip = -0.08 * Math.pow(v, 2.0);
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = (iu / uSegs) * 2.0 - 1.0; // -1..+1 ด้านข้างเล็บ
      const x = u * widthScale;
      const archY = Math.cos(u * Math.PI * 0.44) * 0.32 + yDip;
      pos.push(x, archY, zLen);
    }
  }
  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  _sharedToenailGeo = geo;
  return geo;
}

// เกลี่ยพื้นผิวกริดเฉพาะช่วงรอยต่อ (Laplacian เฉพาะแถว v ในช่วงที่กำหนด แถวต้นทางตรึงไว้) ใช้ลบรอยพับหักมุมหน้าข้อเท้าให้กลมกลืนเป็นเนื้อเดียว
export function smoothGridCreaseRegion(pos, uSegs, vSegs, vA, vB, iters, strength) {
  const stride = uSegs + 1;
  // เกลี่ยเฉพาะด้านหน้า/ด้านบน (sin θ > 0 = หน้าข้อเท้า-หลังเท้า) เพื่อไม่ให้ส้นเท้าด้านหลังแฟบ
  const wCol = new Float32Array(uSegs + 1);
  for (let iu = 0; iu <= uSegs; iu++) wCol[iu] = smoothstep01((Math.sin((iu / uSegs) * Math.PI * 2) + 0.15) / 0.55);
  const wRow = new Float32Array(vSegs + 1);
  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    wRow[iv] = smoothstep01((v - vA) / 0.06) * (1.0 - smoothstep01((v - vB) / 0.10)) * strength;
  }
  let src = Float32Array.from(pos);
  let dst = Float32Array.from(pos);
  for (let it = 0; it < iters; it++) {
    for (let iv = 1; iv < vSegs; iv++) {
      const w = wRow[iv];
      if (w <= 0.0005) continue;
      for (let iu = 0; iu < uSegs; iu++) {
        const iL = (iu + uSegs - 1) % uSegs;
        const iR = (iu + 1) % uSegs;
        const wc = w * wCol[iu];
        if (wc <= 0.0005) continue;
        const c = (iv * stride + iu) * 3;
        const l = (iv * stride + iL) * 3;
        const r = (iv * stride + iR) * 3;
        const u = ((iv - 1) * stride + iu) * 3;
        const d = ((iv + 1) * stride + iu) * 3;
        for (let k = 0; k < 3; k++) {
          const avg = (src[l + k] + src[r + k] + src[u + k] + src[d + k]) * 0.25;
          dst[c + k] = src[c + k] + (avg - src[c + k]) * wc;
        }
      }
      const c0 = (iv * stride) * 3;
      const cN = (iv * stride + uSegs) * 3;
      dst[cN] = dst[c0]; dst[cN + 1] = dst[c0 + 1]; dst[cN + 2] = dst[c0 + 2];
    }
    const tmp = src; src = dst; dst = tmp;
    dst.set(src);
  }
  for (let i = 0; i < pos.length; i++) pos[i] = src[i];
}

// ปั้นรูปทรงเท้ามนุษย์ชิ้นเดียวต่อเนื่องจากหน้าแข้งล่าง -> ข้อเท้า -> ส้นเท้า -> อุ้งเท้า -> หลังเท้า -> หน้าเท้า (ต่อชนระนาบตัดข้อเท้า y=+0.012 แบบ 0.00 มม. ไร้รอยต่อ)
export function createAnatomicalFootBodyGeometry(side, offset = 0, ankleProfile = null) {
  const medialSign = -side; // ฝั่งนิ้วโป้งและอุ้งเท้าด้านใน
  const uSegs = 48;
  const vSegs = 60;
  const soleY = -FOOT_SOLE_DROP;

  const ankRX = ankleProfile ? ankleProfile.rx : 0.0238;
  const ankRZ = ankleProfile ? ankleProfile.rz : 0.0256;
  const ankDX = ankleProfile && isFinite(ankleProfile.dx) ? side * ankleProfile.dx : 0.0;
  const ankDZ = ankleProfile && isFinite(ankleProfile.dz) ? ankleProfile.dz : 0.0;
  const topTuck = 0.0;

  // เส้นแกนกายวิภาค:
  // v = 0.00..0.14 = โดมข้อเท้าทรงกลมมน (Rounded Talus Ankle Dome สอดลึก +2.05 ซม. ในปลายน่อง)
  // v = 0.14..0.24 = วงคอข้อเท้าทรงกระบอกตรงเป๊ะ 0.00 มม. กับ normAnkleProfile / maskAnkleProfile (y = +0.005 -> -0.004 ครอบระนาบตัด y = -0.002 ไร้ขอบหยัก)
  // v = 0.24..1.00 = ส้นเท้า -> อุ้งเท้า -> หลังเท้า -> หน้าเท้าหุ้มโคนนิ้วทั้ง 5 มิดชิด
  const TALUS_DOME_H = 0.0205;
  const COLLAR_TOP_Y = 0.005;
  const knotsV = [0.00, 0.14, 0.24, 0.36, 0.50, 0.66, 0.80, 0.93, 1.00];
  const spY = createMonotoneSpline(knotsV, [
    TALUS_DOME_H, COLLAR_TOP_Y, -0.004, -0.021, -0.032, -0.0375, -0.0415, -0.0440, -0.0455
  ]);
  const spZ = createMonotoneSpline(knotsV, [
    0.000,  0.000,  0.000,  0.004,  0.026,  0.058,   0.089,   0.110,   0.117
  ]);
  const spAlpha = createMonotoneSpline(knotsV, [
    0.000,  0.000,  0.000,  0.560,  1.280,  1.5708,  1.5708,  1.5708,  1.5708
  ]);
  const spRX = createMonotoneSpline(knotsV, [
    ankRX + topTuck, ankRX, ankRX, Math.max(ankRX * 0.99, 0.0244), 0.0254, 0.0290, 0.0358, 0.0372, 0.0345
  ]);
  const spRFront = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ, Math.max(ankRZ * 0.99, 0.0256), 0.0248, 0.0214, 0.0168, 0.0124, 0.0094
  ]);
  const spRBack = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ, 0.0405, 0.0260, 0.0162, 0.0122, 0.0098, 0.0080
  ]);

  const knotsD = [0.00, 0.14, 0.24, 0.30, 0.38, 0.48, 0.54, 0.62, 0.68, 0.74, 0.82, 0.93, 1.00];
  const dorsumDz = createMonotoneSpline(knotsD, [0.0, 0.0, 0.0, 0.0042, 0.0102, 0.0105, 0.0074, 0.0014, 0.0, 0.0, 0.0, 0.0, 0.0]);
  const dorsumDy = createMonotoneSpline(knotsD, [0.0, 0.0, 0.0, 0.0048, 0.0036, 0.0020, 0.0034, 0.0054, 0.0062, 0.0064, 0.0046, 0.0038, 0.0022]);

  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const isDome = v <= 0.14;
    const isCollar = v > 0.14 && v <= 0.24;
    const domeLat = isDome ? (1.0 - v / 0.14) * (Math.PI * 0.5) : 0.0;
    const domeCos = isDome ? Math.max(0.0008, Math.cos(domeLat)) : 1.0;
    const cy = isDome
      ? COLLAR_TOP_Y + (TALUS_DOME_H - COLLAR_TOP_Y) * Math.sin(domeLat)
      : (isCollar ? THREE.MathUtils.lerp(COLLAR_TOP_Y, -0.004, (v - 0.14) / 0.10) : spY(v));
    const cz = (isDome || isCollar) ? 0.0 : spZ(v);
    const alpha = (isDome || isCollar) ? 0.0 : spAlpha(v);
    const sa = Math.sin(alpha);
    const ca = Math.cos(alpha);

    const endCapFront = v > 0.94 ? Math.sqrt(Math.max(0.08, 1.0 - Math.pow((v - 0.94) / 0.06, 2.0))) : 1.0;
    // หดรัศมีส่วนโดมข้อเท้าที่สอดอยู่เหนือระนาบตัด (cy > -0.001) เข้าด้านใน 0.5 มม. ป้องกัน Z-fighting และเงาตัดขอบข้อเท้า (ทั้งผิวเปล่าและ Catsuit)
    const domeTuck = (v < 0.22 && cy > -0.001) ? -0.0005 * smoothstep01((cy + 0.001) / 0.0035) : 0.0;
    const rx = Math.max(0.0005, spRX(v) * domeCos + offset + domeTuck) * (0.58 + 0.42 * endCapFront);
    const rF = Math.max(0.0005, spRFront(v) * domeCos + offset + domeTuck) * (0.42 + 0.58 * endCapFront);
    const rB = Math.max(0.0005, spRBack(v) * domeCos + offset + domeTuck) * (0.42 + 0.58 * endCapFront);

    // จัดศูนย์กลางคอข้อเท้าให้ตรงกับแกนหน้าแข้งจริง 0.00 มม. แล้วค่อยๆ เกลี่ยสู่แนวกลางหน้าเท้า (หุ้มโคนนิ้วโป้ง-นิ้วก้อยครบทั้ง 5 นิ้ว)
    const collarAlign = 1.0 - smoothstep01((v - 0.22) / 0.20);
    const centerX = ankDX * collarAlign + medialSign * (0.0028 * smoothstep01((v - 0.46) / 0.42));
    const centerZOff = ankDZ * collarAlign;
    const soleBlend = smoothstep01((v - 0.25) / 0.14);

    // เสริมโทนทึบอ่อนๆ ช่วงส้นเท้าและหน้าเท้า/ปลายนิ้วสำหรับถุงน่องไนลอน
    const heelReinf = Math.exp(-Math.pow((v - 0.36) / 0.10, 2)) * 0.80;
    const foreReinf = smoothstep01((v - 0.76) / 0.16) * 0.85;
    const rVal = clamp(Math.max(heelReinf, foreReinf), 0.0, 1.0);

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const su = Math.sin(th); // +1 = หน้าข้อเท้า/หลังเท้า, -1 = หลังข้อเท้า/ส้นเท้า/ฝ่าเท้า

      const px = centerX + cx * rx;
      const rLocal = su >= 0 ? rF : rB;
      const uDist = su * rLocal;

      // ยกอุ้งเท้าด้านในขึ้นตามกายวิภาคและกดฝ่าเท้าด้านนอก/ส้นเท้า/จมูกเท้าให้แบนแนบพื้น
      const isMedial = smoothstep01((cx * medialSign + 0.12) / 0.88);
      const archLift = (su < 0 && v > 0.42 && v < 0.78)
        ? Math.exp(-Math.pow((v - 0.60) / 0.13, 2)) * isMedial * (-su) * 0.0118
        : 0.0;

      let py = cy + sa * uDist + archLift;
      let pz = cz + centerZOff + ca * uDist;

      // ปั้นแนวหลังเท้า (Dorsum) ให้โค้งมนต่อเนื่องจากหน้าแข้งแบบมุมโค้งรัศมีใหญ่ ไม่มีมุมหักที่ข้อพับเท้า
      if (su > 0 && v > 0.24) {
        const wF = smoothstep01(su * 1.15);
        py += dorsumDy(v) * wF;
        pz += dorsumDz(v) * wF;
      }

      // ตรึงฝ่าเท้าด้านล่างให้แนบระนาบพื้นเวที y = soleY พอดี (ยกเว้นอุ้งเท้าด้านใน)
      const floorLimit = soleY - offset + archLift;
      if (soleBlend > 0.01 && su < 0 && py < floorLimit) {
        py = THREE.MathUtils.lerp(py, floorLimit, soleBlend);
      }

      // เกลี่ยผนังด้านข้างหน้าเท้าลงสู่ฝ่าเท้าส่วนหน้าอย่างนุ่มนวล (คูณด้วย smoothstep(-su) เพื่อขจัดรอยแยกสามเหลี่ยมข้างนิ้วก้อยและนิ้วโป้ง!)
      if (su < 0 && v > 0.68) {
        const fwdSole = smoothstep01((v - 0.68) / 0.18) * smoothstep01((-su) / 0.38);
        py = THREE.MathUtils.lerp(py, soleY - offset, fwdSole * 0.92);
      }

      // แนวหน้าเท้าเฉียงโค้งรับโคนนิ้วทั้ง 5 มิดชิด (นิ้วโป้ง +11.8 ซม. นิ้วก้อย +10.2 ซม. ไร้ช่องโหว่ด้านข้าง)
      const obliqueZ = smoothstep01((v - 0.68) / 0.30) * (cx * medialSign) * 0.0082;
      pz += obliqueZ;

      pos.push(px, py, pz);
      reinf.push(rVal);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  // ลบรอยพับหน้าข้อเท้าแบบนุ่มนวลโดยเริ่มต่ำกว่าคอข้อเท้า (v >= 0.26) เพื่อคงรูปคอข้อเท้าตรงเป๊ะกับหน้าแข้ง
  smoothGridCreaseRegion(pos, uSegs, vSegs, 0.26, 0.52, 12, 0.36);
  for (let i = 1; i < pos.length; i += 3) {
    if (pos[i] < soleY - offset) pos[i] = soleY - offset;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);

  // ปรับ Normal แถวบนสุดของคอข้อเท้า (v <= 0.24, เฟดนุ่มนวลถึง 0.28) ให้ตั้งฉากแนวราบตรงกับทรงกระบอกหน้าแข้ง 100% ลบรอยเงาตัดบริเวณข้อต่อ
  const nArr = geo.attributes.normal.array;
  for (let iv = 0; iv <= Math.round(vSegs * 0.28); iv++) {
    const vf = iv / vSegs;
    const blend = vf <= 0.22 ? 1.0 : (1.0 - smoothstep01((vf - 0.22) / 0.06));
    for (let iu = 0; iu <= uSegs; iu++) {
      const o = (iv * stride + iu) * 3;
      const nx = nArr[o], ny = nArr[o + 1] * (1.0 - blend), nz = nArr[o + 2];
      const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
      nArr[o] = nx * inv; nArr[o + 1] = ny * inv; nArr[o + 2] = nz * inv;
    }
  }
  geo.attributes.normal.needsUpdate = true;
  return geo;
}

// ปั้นเท้าโค้งชิ้นเดียวต่อเนื่องสำหรับสวมรองเท้าส้นสูงร่างหน้ากาก (ต่อชนระนาบตัดข้อเท้า y=+0.012 แบบ 0.00 มม. + ส้นเท้าเต็มแนบพื้นรองเท้า)
export function createShoePumpFootGeometry(side, ankleY, offset = 0, ankleProfile = null) {
  const yFloor = -ankleY;
  const heelHeight = 0.082;
  const soleTopPad = 0.0050; // แตะแนบสนิทบนพื้นซับในรองเท้าพอดี ไม่ลอยและไม่ทะลุพื้น
  const uSegs = 52;
  const vSegs = 64;

  const ankRX = ankleProfile ? ankleProfile.rx : 0.0235;
  const ankRZ = ankleProfile ? ankleProfile.rz : 0.0250;
  const ankDX = ankleProfile && isFinite(ankleProfile.dx) ? side * ankleProfile.dx : 0.0;
  const ankDZ = ankleProfile && isFinite(ankleProfile.dz) ? ankleProfile.dz : 0.0;
  const topTuck = 0.0;

  function evalPumpInsoleY(z) {
    const archT = smoothstep01((z - (-0.016)) / (0.054 - (-0.016)));
    const toeSpring = z > 0.090 ? 0.0010 * Math.pow(clamp((z - 0.090) / 0.018, 0, 1), 2.0) : 0.0;
    return THREE.MathUtils.lerp(yFloor + heelHeight, yFloor, archT) + toeSpring + soleTopPad;
  }

  // กันหลังเท้าช่วงกลางปากคัทชูไม่ให้ล้นขอบข้าง (ไม่แตะช่วงข้อเท้าด้านบนเพื่อไร้รอยคอด)
  function clampInstepInsideCollar(x, y, z, su) {
    if (y > -0.026 || su <= 0.15 || z < 0.012 || z > 0.058) return x;
    const ct = clamp((z - 0.011) / (z < 0.011 ? 0.0415 : 0.051), -1, 1);
    const w = 0.0286 - 0.0030 * Math.pow(Math.max(0, ct), 2.0);
    const hw = Math.sqrt(Math.max(0, 1 - ct * ct)) * w;
    const c = -side * 0.0016 * smoothstep01((ct + 0.10) / 1.10);
    const lim = Math.max(0.006, hw - 0.0016);
    const dx = x - c;
    if (Math.abs(dx) <= lim) return x;
    const t = Math.min(1, su / 0.5);
    return c + Math.sign(dx) * (Math.abs(dx) * (1 - t) + lim * t);
  }

  // สร้างรูปทรงข้อเท้า-หลังเท้า-ส้นเท้า-อุ้งเท้า-ปลายเท้าจากเส้นขอบหน้า (yFront, zFront) และเส้นขอบหลัง/ฝ่าเท้า (yBack, zBack) โดยตรง!
  // รับประกันว่า zFront(v) เพิ่มขึ้นทางเดียวต่อเนื่องจากหน้าแข้งสู่หลังเท้า 100% -> ไร้รอยพับ V-groove หน้าข้อเท้าและไร้ขั้นขาล้น
  const yHeelInsole = evalPumpInsoleY(-0.024);
  const yArchInsole = evalPumpInsoleY(0.014);
  const yBallInsole = evalPumpInsoleY(0.052);
  const yToeInsole  = evalPumpInsoleY(0.072);

  const knotsV = [0.00, 0.12, 0.22, 0.34, 0.48, 0.64, 0.80, 0.92, 1.00];
  // เส้นขอบหน้า (หน้าแข้ง -> หน้าข้อเท้า -> หลังเท้าโค้งเรียว -> ปากคัทชู -> ปลายเท้าใต้หัวรองเท้า): zFront เพิ่มขึ้นทางเดียวเสมอ!
  const spYF = createMonotoneSpline(knotsV, [
    0.024, 0.012, 0.000, -0.016, -0.036, -0.062, yBallInsole + 0.0195, yToeInsole + 0.0110, yToeInsole + 0.0055
  ]);
  const spZF = createMonotoneSpline(knotsV, [
    ankRZ + topTuck, ankRZ, ankRZ + 0.0008, ankRZ + 0.0042, ankRZ + 0.0125, 0.0485, 0.0620, 0.0705, 0.0745
  ]);
  // เส้นขอบหลัง/ฝ่าเท้า (เอ็นร้อยหวาย -> ส้นเท้าเต็มลูก -> อุ้งเท้าแนบพื้นซับใน -> ฝ่าเท้า -> ปลายเท้า)
  const spYB = createMonotoneSpline(knotsV, [
    0.024, 0.012, -0.002, yHeelInsole + 0.014, yHeelInsole, yArchInsole, yBallInsole, yToeInsole, yToeInsole + 0.0012
  ]);
  const spZB = createMonotoneSpline(knotsV, [
    -(ankRZ + topTuck), -ankRZ, -(ankRZ + 0.0015), -0.0315, -0.0220, 0.0140, 0.0460, 0.0650, 0.0735
  ]);
  // ความกว้างครึ่งซ้าย-ขวา: ต่อชนหน้าแข้ง 0.00 มม. แล้วอิ่มเต็มรับรองเท้าส้นสูงไม่โปร่งโหว่ข้าง
  const spRX = createMonotoneSpline(knotsV, [
    ankRX + topTuck, ankRX, ankRX * 0.99, Math.max(ankRX * 0.98, 0.0248), 0.0254, 0.0260, 0.0252, 0.0205, 0.0128
  ]);

  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const isDome = v <= 0.22;
    const domeLat = isDome ? (1.0 - v / 0.22) * (Math.PI * 0.5) : 0.0;
    const domeCos = isDome ? Math.max(0.0008, Math.cos(domeLat)) * 0.992 : 1.0;
    const yF = isDome ? 0.0205 * Math.sin(domeLat) : spYF(v);
    const zF = isDome ? ankRZ * domeCos : spZF(v);
    const yB = isDome ? 0.0205 * Math.sin(domeLat) - (v / 0.22) * 0.002 : spYB(v);
    const zB = isDome ? -ankRZ * domeCos : spZB(v);

    const cy = 0.5 * (yF + yB);
    const cz = 0.5 * (zF + zB);
    const dyHalf = 0.5 * (yF - yB);
    const dzHalf = 0.5 * (zF - zB);
    const axisLen = Math.hypot(dyHalf, dzHalf) || 0.001;
    const nyAxis = dyHalf / axisLen;
    const nzAxis = dzHalf / axisLen;

    const endCapFront = v > 0.92 ? Math.sqrt(Math.max(0.05, 1.0 - Math.pow((v - 0.92) / 0.08, 2.0))) : 1.0;
    // หดขอบโดมข้อเท้าเหนือระนาบตัด (cy > -0.001) เข้า 0.5 มม. เช่นเดียวกับเท้าเปล่า
    const domeTuck = (v < 0.22 && cy > -0.001) ? -0.0005 * smoothstep01((cy + 0.001) / 0.0035) : 0.0;
    const rx = (spRX(v) * domeCos + offset + domeTuck) * (0.30 + 0.70 * endCapFront);
    const rProfile = (axisLen + offset + domeTuck) * (0.30 + 0.70 * endCapFront);

    const collarAlign = 1.0 - smoothstep01((v - 0.16) / 0.22);
    const medialShift = -side * 0.0015 * smoothstep01((v - 0.45) / 0.45);
    const insoleBlend = smoothstep01((v - 0.36) / 0.12);

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const su = Math.sin(th); // +1 = หน้าข้อเท้า/หลังเท้า, -1 = หลังข้อเท้า/ส้นเท้า/ฝ่าเท้า

      let px = ankDX * collarAlign + medialShift + cx * rx;
      let py = cy + su * nyAxis * rProfile;
      const pz = cz + ankDZ * collarAlign + su * nzAxis * rProfile;
      // ไม่บีบข้างหลังเท้าด้วย clamp แข็ง เพื่อให้ผิวข้างหลังเท้าโค้งเนียนสนิทไร้เส้นแนวตั้งทั้ง 2 ฝั่ง

      // ตรึงพื้นฝ่าเท้าในรองเท้าให้วางแนบสนิทบนพื้นซับในโค้ง (Insole) พอดี ไม่ลอยและไม่ทะลุพื้น
      if (insoleBlend > 0.01) {
        const minInsoleY = evalPumpInsoleY(pz);
        if (py < minInsoleY) {
          py = THREE.MathUtils.lerp(py, minInsoleY, insoleBlend);
        }
      }

      // กดหลังเท้าและปลายเท้าช่วงหน้าปากคัทชู-หัวรองเท้า (z > 0.046) ให้อยู่ใต้หลังคาคัทชูอย่างน้อย 3.5 มม. ไม่มีส่วนใดโผล่ทะลุรองเท้า
      if (pz > 0.046) {
        const vampT = smoothstep01((pz - 0.046) / 0.016);
        const toeT = clamp((pz - 0.062) / (0.104 - 0.062), 0.0, 1.0);
        const yRoofSole = evalPumpInsoleY(pz) - soleTopPad + 0.0048;
        const maxRoofY = yRoofSole + THREE.MathUtils.lerp(0.0195, 0.0050, Math.pow(toeT, 0.85)) - 0.0050 + offset * 0.5;
        if (py > maxRoofY) {
          py = THREE.MathUtils.lerp(py, maxRoofY, vampT);
        }
      }

      pos.push(px, py, pz);
      reinf.push(0.0);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);

  // ปรับ Normal แถวบนสุด (v <= 0.14) ให้ตั้งฉากแนวราบตรงกับทรงกระบอกหน้าแข้ง 100% ลบรอยเงาตัดบริเวณข้อต่อ
  const nArr = geo.attributes.normal.array;
  for (let iv = 0; iv <= Math.round(vSegs * 0.14); iv++) {
    const blend = 1.0 - smoothstep01((iv / vSegs - 0.08) / 0.06);
    for (let iu = 0; iu <= uSegs; iu++) {
      const o = (iv * stride + iu) * 3;
      const nx = nArr[o], ny = nArr[o + 1] * (1.0 - blend), nz = nArr[o + 2];
      const inv = 1.0 / (Math.hypot(nx, ny, nz) || 1.0);
      nArr[o] = nx * inv; nArr[o + 1] = ny * inv; nArr[o + 2] = nz * inv;
    }
  }
  geo.attributes.normal.needsUpdate = true;
  return geo;
}

// ปั้นนิ้วเท้าแต่ละนิ้วทรงออร์แกนิกมนุษย์จริง (โคนนิ้วฝังลึกผสานหน้าเท้า เรียงชิดธรรมชาติ ปลายนิ้วมนแนบพื้น)
export function createAnatomicalToeGeometry(len, rW, rH, offset = 0) {
  const uSegs = 24;
  const vSegs = 20;
  const pos = [];
  const reinf = [];
  const idx = [];

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    const z = -0.010 + v * (len + 0.010 + offset);
    const midPinch = 1.0 - 0.06 * Math.sin(v * Math.PI) + 0.06 * Math.exp(-Math.pow((v - 0.80) / 0.16, 2));
    const tipCap = v > 0.76 ? Math.sqrt(Math.max(0.0001, 1.0 - Math.pow((v - 0.76) / 0.24, 2.0))) : 1.0;
    // เรียวโคนนิ้วด้านในเก็บซ่อนในหน้าเท้า (ไม่บานออกข้างจนแทงทะลุขอบนิ้วก้อย)
    const baseFlare = v < 0.22 ? 0.72 + 0.28 * smoothstep01(v / 0.22) : 1.0;
    const rw = (rW + offset) * midPinch * tipCap * baseFlare;
    const rh = (rH + offset) * midPinch * tipCap * baseFlare;
    // โค้งลงเล็กน้อยช่วงกลางถึงปลายนิ้วให้เนื้ออุ้งนิ้วแตะแนบพื้นอย่างเป็นธรรมชาติ
    const archDrop = 0.0014 * Math.sin(v * Math.PI) * (1.0 - v * 0.6);
    const centerY = (rH + offset) * (0.88 - 0.10 * v) + archDrop;

    for (let iu = 0; iu <= uSegs; iu++) {
      const th = (iu / uSegs) * Math.PI * 2;
      const cx = Math.cos(th);
      const sy = Math.sin(th);
      const px = cx * rw;
      const nailFlat = (sy > 0 && v > 0.54 && v < 0.94) ? 0.86 : 1.0;
      const padFlat = sy < 0 ? 0.84 : 1.0;
      const py = Math.max(-offset + 0.0007, centerY + sy * rh * nailFlat * padFlat);
      pos.push(px, py, z);
      reinf.push(0.88);
    }
  }

  const stride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stride + iu, b = a + 1, c = a + stride, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aReinforce', new THREE.Float32BufferAttribute(reinf, 1));
  geo.setIndex(idx);
  weldPeriodicGridNormals(geo, uSegs, vSegs);
  return geo;
}

// ประกอบเท้า 3 มิติทั้งโหมดเท้าเปล่า (5 นิ้วเรียงชิดสมจริง + เล็บเท้าสั้นแนบนิ้ว) และโหมดส้นสูง (ส้นเท้าเต็มชิ้นเดียวต่อเนื่อง)
// เติม attribute aFootCutY = พิกัด y ในกรอบข้อเท้า (ข้อเท้า = 0) ให้ถุงน่องเท้าตัดเฉพาะโดมข้อเท้า ไม่ตัดนิ้วเท้า/ฝ่าเท้า
function tagFootCutY(geo, yShift = 0) {
  const p = geo.attributes.position;
  const a = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) a[i] = p.getY(i) + yShift;
  geo.setAttribute('aFootCutY', new THREE.BufferAttribute(a, 1));
  return geo;
}

export function buildAnatomicalFootAndToes(side, ankleY, footSkinMat, toeNailMat, footStockingMat, normAnkleProfile = null, maskAnkleProfile = null, shoeStockingMat = null) {
  const medialSign = -side; // ฝั่งนิ้วโป้ง
  const footArchPivot = new THREE.Group();
  footArchPivot.name = side < 0 ? 'footArchPivotL' : 'footArchPivotR';

  // 1. กลุ่มเท้าเปล่า (Flat 0° ชิ้นเดียวต่อเนื่องจากหน้าแข้งล่าง + นิ้วเท้า 5 นิ้วเรียงชิดสมส่วน + เล็บเท้าสั้นธรรมชาติ)
  const bareFootGroup = new THREE.Group();
  const footSkinGeo = createAnatomicalFootBodyGeometry(side, 0.0, normAnkleProfile);
  const footSkinMaskGeo = createAnatomicalFootBodyGeometry(side, 0.0, maskAnkleProfile || normAnkleProfile);
  footSkinGeo.morphAttributes.position = [footSkinMaskGeo.attributes.position.clone()];
  footSkinGeo.morphAttributes.normal = [footSkinMaskGeo.attributes.normal.clone()];
  const footSkinMesh = new THREE.Mesh(footSkinGeo, footSkinMat);
  footSkinMesh.morphTargetInfluences = [0];
  footSkinMesh.castShadow = true;
  footSkinMesh.receiveShadow = true;
  footSkinMesh.renderOrder = 1;
  bareFootGroup.add(footSkinMesh);

  // ชั้นถุงน่องไนลอนหุ้มตัวเท้าเปล่า (+0.45 มม. ตรงกับ HOSE_OFFSET ของเรียวขาเป๊ะ) + Morph รับข้อเท้าร่างหน้ากาก
  const footHoseGeo = tagFootCutY(createAnatomicalFootBodyGeometry(side, 0.00045, normAnkleProfile));
  const footHoseMaskGeo = createAnatomicalFootBodyGeometry(side, 0.00045, maskAnkleProfile || normAnkleProfile);
  footHoseGeo.morphAttributes.position = [footHoseMaskGeo.attributes.position.clone()];
  footHoseGeo.morphAttributes.normal = [footHoseMaskGeo.attributes.normal.clone()];
  const footHoseMesh = new THREE.Mesh(footHoseGeo, footStockingMat);
  footHoseMesh.morphTargetInfluences = [0];
  footHoseMesh.castShadow = false;
  footHoseMesh.receiveShadow = false;
  footHoseMesh.renderOrder = 2;
  bareFootGroup.add(footHoseMesh);

  const toesGroup = new THREE.Group();
  const toeStockingMeshes = [footHoseMesh];
  const toeNailMeshes = [];
  const toeNailGeo = getSharedToenailGeometry();
  const soleY = -FOOT_SOLE_DROP;

  // นิ้วเท้า 5 นิ้วเรียงชิดกันตามกายวิภาคจริง โคนนิ้วฝังลึกในแนวเฉียงของหน้าเท้า ไม่มีนิ้วใดลอยออกนอกขอบเท้า
  const toeSpecs = [
    { name: 'big',    mx:  0.0245, z: 0.110, len: 0.036, rW: 0.0098, rH: 0.0090, yaw:  0.01 },
    { name: 'second', mx:  0.0085, z: 0.111, len: 0.034, rW: 0.0068, rH: 0.0074, yaw:  0.00 },
    { name: 'third',  mx: -0.0042, z: 0.107, len: 0.029, rW: 0.0062, rH: 0.0068, yaw: -0.01 },
    { name: 'fourth', mx: -0.0146, z: 0.102, len: 0.024, rW: 0.0056, rH: 0.0059, yaw: -0.020 },
    { name: 'pinky',  mx: -0.0232, z: 0.095, len: 0.018, rW: 0.0050, rH: 0.0052, yaw: -0.032 }
  ];

  for (const sp of toeSpecs) {
    const toeHolder = new THREE.Group();
    toeHolder.position.set(medialSign * sp.mx, soleY, sp.z);
    toeHolder.rotation.y = medialSign * sp.yaw;

    const toeSkinMesh = new THREE.Mesh(createAnatomicalToeGeometry(sp.len, sp.rW, sp.rH, 0.0), footSkinMat);
    toeSkinMesh.castShadow = true;
    toeSkinMesh.receiveShadow = true;
    toeSkinMesh.renderOrder = 1;
    toeHolder.add(toeSkinMesh);

    const toeHoseMesh = new THREE.Mesh(tagFootCutY(createAnatomicalToeGeometry(sp.len, sp.rW, sp.rH, 0.00045), soleY), footStockingMat);
    toeHoseMesh.castShadow = false;
    toeHoseMesh.receiveShadow = false;
    toeHoseMesh.renderOrder = 2;
    toeHolder.add(toeHoseMesh);
    toeStockingMeshes.push(toeHoseMesh);

    const nailLen = sp.len * (sp.name === 'big' ? 0.30 : 0.26);
    const nailW = sp.rW * 0.68;
    const nailThick = sp.rH * 0.20;
    const nailMesh = new THREE.Mesh(toeNailGeo, toeNailMat);
    nailMesh.scale.set(nailW, nailThick, nailLen);
    nailMesh.position.set(0, sp.rH * 1.44, sp.len - nailLen - 0.0024);
    nailMesh.rotation.x = 0.05;
    nailMesh.castShadow = true;
    nailMesh.renderOrder = 1;
    toeHolder.add(nailMesh);
    toeNailMeshes.push(nailMesh);

    toesGroup.add(toeHolder);
  }
  bareFootGroup.add(toesGroup);
  footArchPivot.add(bareFootGroup);

  // 2. กลุ่มเท้าโค้งชิ้นเดียวต่อเนื่องสำหรับสวมรองเท้าส้นสูง (Full-Heel In-Shoe Foot — ส้นเท้าเต็มไม่หายไม่ลอยและแนบพื้นรองเท้า 100%)
  const shoeFootGroup = new THREE.Group();
  const shoeFootSkinMesh = new THREE.Mesh(createShoePumpFootGeometry(side, ankleY, 0.0, maskAnkleProfile), footSkinMat);
  shoeFootSkinMesh.castShadow = true;
  shoeFootSkinMesh.receiveShadow = true;
  shoeFootSkinMesh.renderOrder = 1;
  shoeFootGroup.add(shoeFootSkinMesh);

  const shoeFootHoseMesh = new THREE.Mesh(tagFootCutY(createShoePumpFootGeometry(side, ankleY, 0.00045, maskAnkleProfile)), shoeStockingMat || footStockingMat);
  shoeFootHoseMesh.castShadow = false;
  shoeFootHoseMesh.receiveShadow = false;
  shoeFootHoseMesh.renderOrder = 2;
  shoeFootGroup.add(shoeFootHoseMesh);
  toeStockingMeshes.push(shoeFootHoseMesh);

  // จัดแกนหมุน Z ของเท้าในรองเท้าให้ตรงกับรองเท้าส้นสูงเป๊ะ (รองเท้า ±0.012 เทียบกับเท้า ±REST_LEG_Z) เท้าจึงไม่เบี้ยวทะลุผนังรองเท้า
  shoeFootGroup.rotation.z = side * (REST_LEG_Z - 0.012);
  shoeFootGroup.visible = false;
  footArchPivot.add(shoeFootGroup);

  return { footArchPivot, bareFootGroup, shoeFootGroup, toesGroup, toeStockingMeshes, toeNailMeshes, footSkinMesh, footHoseMesh };
}

// สร้างรองเท้าผ้าใบลำลอง (Casual Sneakers) สัดส่วนสมจริงสะอาดตาสำหรับร่างปกติ (155 ซม.):
// พื้นยางขอบขาวแนบพื้นเวที y = 0, หัวรองเท้าโค้งมนปิดนิ้วเท้ามิดชิด, ขอบนวมหุ้มข้อเท้าพอดี, ลิ้นรองเท้า และเชือกผูกรองเท้าสีขาว
export function buildCasualSneaker(side, ankleY, upperMat, midsoleMat, outsoleMat, accentWhiteMat) {
  const sneakerGroup = new THREE.Group();
  const yFloor = -ankleY; // พิกัดพื้นเวที y = 0 ในปริภูมิกระดูก foot
  const soleH = SNEAKER_SOLE_H;

  function evalSolePerimeter(theta) {
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const zCenter = -0.004;
    const zRadius = ct >= 0
      ? 0.136 * (1.0 - 0.06 * st * st)
      : 0.040 * (1.0 + 0.06 * st * st);
    const z = zCenter + ct * zRadius;

    const foreSpread = smoothstep01((z - 0.005) / 0.072) * (1.0 - smoothstep01((z - 0.090) / 0.046));
    const waistPinch = Math.exp(-Math.pow((z + 0.005) / 0.028, 2)) * 0.0032;
    const xRadius = 0.0342 + 0.0076 * foreSpread - waistPinch;
    const medialShift = -side * 0.0030 * smoothstep01((z - 0.02) / 0.10);
    const x = st * xRadius + medialShift;
    return { x, z };
  }

  // 1. พื้นยางชั้นล่างกันลื่น (Outsole) แนบสนิทระนาบพื้นเวที y = 0 พอดี 100%
  const soleShape = new THREE.Shape();
  const soleSamples = 64;
  for (let i = 0; i < soleSamples; i++) {
    const th = (i / soleSamples) * Math.PI * 2;
    const { x, z } = evalSolePerimeter(th);
    if (i === 0) soleShape.moveTo(x, z);
    else soleShape.lineTo(x, z);
  }
  soleShape.closePath();

  const treadH = 0.0036;
  const treadGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: treadH,
    bevelEnabled: false,
    curveSegments: 32
  });
  treadGeo.rotateX(Math.PI / 2);
  const treadMesh = new THREE.Mesh(treadGeo, outsoleMat);
  treadMesh.position.y = yFloor + treadH;
  treadMesh.castShadow = true;
  treadMesh.receiveShadow = true;
  sneakerGroup.add(treadMesh);

  // 2. ขอบยางสีขาวรอบพื้นรองเท้า (Crisp White Midsole / Foxing)
  const midDepth = soleH - treadH;
  const midGeo = new THREE.ExtrudeGeometry(soleShape, {
    depth: midDepth,
    bevelEnabled: true,
    bevelThickness: 0.0015,
    bevelSize: 0.0015,
    bevelSegments: 2,
    curveSegments: 32
  });
  midGeo.rotateX(Math.PI / 2);
  const midMesh = new THREE.Mesh(midGeo, midsoleMat);
  midMesh.position.y = yFloor + soleH - 0.0006;
  midMesh.castShadow = true;
  midMesh.receiveShadow = true;
  sneakerGroup.add(midMesh);

  // 3. ตัวรองเท้าผ้าใบหุ้มข้อเท้าและหัวรองเท้าโค้งมนปิดมิดชิด (Seamless Polar Loft)
  const uSegs = 76;
  const vSegs = 28;
  const upPos = [];
  const upUvs = [];
  const upIdx = [];
  const collarPts = [];
  const ySoleTop = yFloor + soleH - 0.0012;

  function evalUpperPoint(th, v) {
    const ct = Math.cos(th);
    const st = Math.sin(th);
    // ปากรองเท้ากระชับรอบข้อเท้า/ส้นเท้า (ส้นถอยหลังสุด z ≈ -0.0315 แทน -0.036)
    const colX = st * 0.0292;
    const colZ = -0.003 + ct * (ct < 0 ? 0.0285 : 0.0332);
    const heelTab = Math.pow(Math.max(0, -ct), 2.0) * 0.0085;
    const sideDip = (st * st) * 0.0050;
    const colY = 0.0035 + heelTab - sideDip;

    const solePt = evalSolePerimeter(th);
    const frontWeight = smoothstep01((ct + 0.15) / 1.15);
    const rEase = THREE.MathUtils.lerp(Math.pow(v, 0.82), Math.pow(v, 0.90), frontWeight);
    const sidePuff = 0.0030 * Math.sin(v * Math.PI);
    const px = THREE.MathUtils.lerp(colX, solePt.x * 0.965, rEase) + st * sidePuff;
    const pz = THREE.MathUtils.lerp(colZ, solePt.z * 0.975, rEase) + ct * sidePuff * 0.8;

    const linearY = THREE.MathUtils.lerp(colY, ySoleTop, v);
    const instepDip = -0.009 * Math.sin(clamp(v / 0.68, 0, 1) * Math.PI) * frontWeight;
    const toeBoxDome = 0.020 * Math.pow(Math.sin(v * Math.PI), 0.62) * Math.pow(Math.max(0, ct), 1.35);
    const py = Math.max(ySoleTop, linearY + instepDip + toeBoxDome);
    return { px, py, pz, colX, colY, colZ };
  }

  for (let iv = 0; iv <= vSegs; iv++) {
    const v = iv / vSegs;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const th = u * Math.PI * 2;
      const pt = evalUpperPoint(th, v);
      if (iv === 0 && iu < uSegs) {
        collarPts.push(new THREE.Vector3(pt.colX, pt.colY, pt.colZ));
      }
      upPos.push(pt.px, pt.py, pt.pz);
      upUvs.push(u, v);
    }
  }

  const stStride = uSegs + 1;
  for (let iv = 0; iv < vSegs; iv++) {
    for (let iu = 0; iu < uSegs; iu++) {
      const a = iv * stStride + iu;
      const b = a + 1;
      const c = a + stStride;
      const d = c + 1;
      upIdx.push(a, c, b, b, c, d);
    }
  }

  const upperGeo = new THREE.BufferGeometry();
  upperGeo.setAttribute('position', new THREE.Float32BufferAttribute(upPos, 3));
  upperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(upUvs, 2));
  upperGeo.setIndex(upIdx);
  weldPeriodicGridNormals(upperGeo, uSegs, vSegs);
  const upperMesh = new THREE.Mesh(upperGeo, upperMat);
  upperMesh.castShadow = true;
  upperMesh.receiveShadow = true;
  sneakerGroup.add(upperMesh);

  // 4. หัวรองเท้ายางสีขาวโค้งมนสะอาดตา (Classic White Rounded Toe Cap)
  const capUSegs = 28, capVSegs = 10;
  const capPos = [], capIdx = [];
  for (let iv = 0; iv <= capVSegs; iv++) {
    const tv = iv / capVSegs;
    const v = THREE.MathUtils.lerp(0.68, 1.0, tv);
    const edgeFade = smoothstep01(tv / 0.18);
    const lift = 0.0009 * edgeFade;
    for (let iu = 0; iu <= capUSegs; iu++) {
      const tu = iu / capUSegs;
      const th = (tu - 0.5) * 1.42;
      const ct = Math.cos(th), st = Math.sin(th);
      const pt = evalUpperPoint(th, v);
      capPos.push(pt.px + st * lift, pt.py + lift * 0.8, pt.pz + ct * lift);
    }
  }
  const capSt = capUSegs + 1;
  for (let iv = 0; iv < capVSegs; iv++) {
    for (let iu = 0; iu < capUSegs; iu++) {
      const a = iv * capSt + iu, b = a + 1, c = a + capSt, d = c + 1;
      capIdx.push(a, c, b, b, c, d);
    }
  }
  const toeCapGeo = new THREE.BufferGeometry();
  toeCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
  toeCapGeo.setIndex(capIdx);
  toeCapGeo.computeVertexNormals();
  const toeCapMesh = new THREE.Mesh(toeCapGeo, accentWhiteMat);
  toeCapMesh.castShadow = true;
  toeCapMesh.receiveShadow = true;
  sneakerGroup.add(toeCapMesh);

  // 5. นวมขอบข้อเท้านุ่มเรียบร้อย (Padded Ankle Collar) รับกับข้อเท้าพอดี
  const collarCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const collarGeo = new THREE.TubeGeometry(collarCurve, 44, 0.0036, 10, true);
  const collarMesh = new THREE.Mesh(collarGeo, accentWhiteMat);
  collarMesh.castShadow = true;
  sneakerGroup.add(collarMesh);

  // 6. ลิ้นรองเท้าผ้าใบด้านหน้า (Padded Sneaker Tongue)
  const tongueUSegs = 14, tongueVSegs = 10;
  const tgPos = [], tgIdx = [];
  for (let iv = 0; iv <= tongueVSegs; iv++) {
    const v = iv / tongueVSegs;
    const y = THREE.MathUtils.lerp(yFloor + soleH + 0.022, 0.016, v);
    const zBase = THREE.MathUtils.lerp(0.052, 0.026, Math.pow(v, 0.85));
    const topRound = v > 0.72 ? Math.sqrt(Math.max(0.08, 1.0 - Math.pow((v - 0.72) / 0.28, 2))) : 1.0;
    const halfW = 0.0175 * (0.45 + 0.55 * topRound);
    for (let iu = 0; iu <= tongueUSegs; iu++) {
      const s = (iu / tongueUSegs) * 2.0 - 1.0;
      const x = s * halfW;
      const z = zBase + 0.0052 * (1.0 - s * s);
      tgPos.push(x, y, z);
    }
  }
  const tgSt = tongueUSegs + 1;
  for (let iv = 0; iv < tongueVSegs; iv++) {
    for (let iu = 0; iu < tongueUSegs; iu++) {
      const a = iv * tgSt + iu, b = a + 1, c = a + tgSt, d = c + 1;
      tgIdx.push(a, b, c, b, d, c);
      tgIdx.push(a, c, b, b, c, d);
    }
  }
  const tongueGeo = new THREE.BufferGeometry();
  tongueGeo.setAttribute('position', new THREE.Float32BufferAttribute(tgPos, 3));
  tongueGeo.setIndex(tgIdx);
  tongueGeo.computeVertexNormals();
  const tongueMesh = new THREE.Mesh(tongueGeo, upperMat);
  tongueMesh.castShadow = true;
  sneakerGroup.add(tongueMesh);

  // 7. เชือกผูกรองเท้าสีขาว 4 เส้นเกาะแนบตามแนวลาดหน้าเท้าจริง
  for (const lv of [0.16, 0.30, 0.44, 0.58]) {
    const topMid = evalUpperPoint(0.0, lv);
    const w = THREE.MathUtils.lerp(0.0168, 0.0142, (lv - 0.16) / 0.42);
    const lCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-w, topMid.py - 0.0015, topMid.pz - 0.0015),
      new THREE.Vector3(0.0, topMid.py + 0.0032, topMid.pz + 0.0020),
      new THREE.Vector3(w, topMid.py - 0.0015, topMid.pz - 0.0015)
    ]);
    const laceMesh = new THREE.Mesh(new THREE.TubeGeometry(lCurve, 12, 0.0020, 8, false), accentWhiteMat);
    laceMesh.castShadow = true;
    sneakerGroup.add(laceMesh);
  }

  return sneakerGroup;
}

// สร้างรองเท้าส้นสูงหัวโค้งมนสีทองเงาวาว (Smooth Rounded-Toe Gold High-Heel Pumps) สำหรับร่างหน้ากาก (165 ซม.):
// ทรงคัทชูหัวโค้งมนเรียบร้อยสมส่วน (Smooth Rounded-Toe) โอบปิดปลายเท้ามิดชิดไม่ทะลุรองเท้า พร้อมส้นเข็มเพรียวสูงแตะพื้น y = 0 เป๊ะ
export function buildGoldHighHeelPump(side, ankleY, goldUpperMat, goldSoleMat, goldLiningMat) {
  const pumpGroup = new THREE.Group();
  const yFloor = -ankleY; // พิกัดพื้นเวที y = 0 ในปริภูมิกระดูก foot (ankleY ≈ 0.1145 ม.)
  const heelHeight = 0.082; // ส้นเข็มเพรียวสูง 8.2 ซม.
  const soleThick = 0.0048;

  // ขอบรูปทรงรองเท้าส้นสูงหัวโค้งมนสวยหรู (Solid Closed Classic Pump — ปิดหัว ปิดข้าง ปิดส้นเท้าเป็นเนื้อเดียวกัน 100%)
  function evalPumpPerimeter(theta) {
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const zCenter = 0.012;
    const z = ct >= 0
      ? zCenter + 0.092 * ct * (1.0 + 0.16 * st * st)
      : zCenter + 0.050 * ct * (1.0 + 0.05 * st * st);

    const foreBall = smoothstep01((z - 0.008) / 0.046) * (1.0 - smoothstep01((z - 0.068) / 0.036));
    const archPinch = Math.exp(-Math.pow((z - 0.008) / 0.025, 2)) * 0.0032;
    // ทรงหัวโค้งมนเรียบแบนรับปลายเท้าอย่างละมุน (ไม่บีบปลายเป็นกรวยแหลม)
    const roundedToeTaper = ct > 0 ? (1.0 - 0.06 * Math.pow(ct, 2.4)) : 1.0;
    const heelTaper = ct < 0 ? (1.0 - 0.10 * Math.pow(-ct, 1.8)) : 1.0;
    const xRadius = (0.0302 + 0.0062 * foreBall - archPinch) * roundedToeTaper * heelTaper;
    const medialShift = -side * 0.0016 * smoothstep01((z - 0.016) / 0.064) * (1.0 - smoothstep01((z - 0.084) / 0.020));
    const x = st * xRadius + medialShift;
    return { x, z };
  }

  // เส้นโค้งอุ้งเท้ารูปตัว S จากฐานส้นเข็ม (yFloor + 8.2 ซม.) โค้งลงแนบพื้นเวที y = yFloor ตลอดช่วงจมูกเท้าถึงหัวรองเท้า
  function evalSoleBottomY(z) {
    const archT = smoothstep01((z - (-0.016)) / (0.054 - (-0.016)));
    const toeSpring = z > 0.094 ? 0.0010 * Math.pow(clamp((z - 0.094) / 0.018, 0, 1), 2.0) : 0.0;
    return THREE.MathUtils.lerp(yFloor + heelHeight, yFloor, archT) + toeSpring;
  }

  // 1. พื้นรองเท้าโค้งรับอุ้งเท้า 3 มิติ + แผ่นพื้นซับในสีทองแชมเปญด้านบน (Luxury Gold Insole & Outsole)
  const sUSegs = 88;
  const solePos = [], outsoleIdx = [], insoleIdx = [];
  const soleProfile = [
    { rScale: 0.0, yOff: 0.0 },
    { rScale: 0.55, yOff: 0.0 },
    { rScale: 0.96, yOff: 0.0 },
    { rScale: 1.00, yOff: soleThick * 0.32 },
    { rScale: 1.00, yOff: soleThick * 0.88 },
    { rScale: 0.94, yOff: soleThick },
    { rScale: 0.0, yOff: soleThick }
  ];
  const sRows = soleProfile.length - 1;
  for (let iv = 0; iv <= sRows; iv++) {
    const { rScale, yOff } = soleProfile[iv];
    for (let iu = 0; iu <= sUSegs; iu++) {
      const th = (iu / sUSegs) * Math.PI * 2;
      const p = evalPumpPerimeter(th);
      const zMid = 0.020;
      const px = p.x * rScale;
      const pz = THREE.MathUtils.lerp(zMid, p.z, rScale);
      const py = evalSoleBottomY(pz) + yOff;
      solePos.push(px, py, pz);
    }
  }
  const sStride = sUSegs + 1;
  for (let iv = 0; iv < sRows; iv++) {
    const targetIdx = iv >= 4 ? insoleIdx : outsoleIdx;
    for (let iu = 0; iu < sUSegs; iu++) {
      const a = iv * sStride + iu, b = a + 1, c = a + sStride, d = c + 1;
      targetIdx.push(a, b, c, b, d, c);
    }
  }
  const soleGeo = new THREE.BufferGeometry();
  soleGeo.setAttribute('position', new THREE.Float32BufferAttribute(solePos, 3));
  soleGeo.setIndex([...outsoleIdx, ...insoleIdx]);
  soleGeo.addGroup(0, outsoleIdx.length, 0);
  soleGeo.addGroup(outsoleIdx.length, insoleIdx.length, 1);
  weldPeriodicGridNormals(soleGeo, sUSegs, sRows);
  const soleMesh = new THREE.Mesh(soleGeo, [goldSoleMat, goldLiningMat]);
  soleMesh.castShadow = true;
  soleMesh.receiveShadow = true;
  pumpGroup.add(soleMesh);

  // 2. ส้นเข็มเพรียวเรียวเล็กสีทองเงา (Slender High Stiletto Pin Heel) แตะระนาบพื้นเวที y = yFloor เป๊ะ
  const hUSegs = 40, hVSegs = 24;
  const heelTopY = yFloor + heelHeight + 0.0045;
  const heelTipTopY = yFloor + 0.0036;
  const heelPos = [], heelIdx = [];
  for (let iv = 0; iv <= hVSegs; iv++) {
    const v = iv / hVSegs;
    const py = THREE.MathUtils.lerp(heelTopY, heelTipTopY, v);
    const flare = Math.pow(1.0 - v, 2.85);
    const rx = 0.0036 + 0.0156 * flare;
    const rzFront = 0.0038 + 0.0126 * flare;
    const rzBack = 0.0038 + 0.0118 * flare;
    const zCenter = THREE.MathUtils.lerp(-0.0235, -0.0300, Math.pow(v, 0.72));
    for (let iu = 0; iu <= hUSegs; iu++) {
      const th = (iu / hUSegs) * Math.PI * 2;
      const ct = Math.cos(th), st = Math.sin(th);
      const flatFront = ct > 0 ? (1.0 - 0.22 * ct * flare) : 1.0;
      const px = st * rx;
      const pz = zCenter + ct * (ct >= 0 ? rzFront : rzBack) * flatFront;
      heelPos.push(px, py, pz);
    }
  }
  const hStride = hUSegs + 1;
  for (let iv = 0; iv < hVSegs; iv++) {
    for (let iu = 0; iu < hUSegs; iu++) {
      const a = iv * hStride + iu, b = a + 1, c = a + hStride, d = c + 1;
      heelIdx.push(a, c, b, b, c, d);
    }
  }
  const heelGeo = new THREE.BufferGeometry();
  heelGeo.setAttribute('position', new THREE.Float32BufferAttribute(heelPos, 3));
  heelGeo.setIndex(heelIdx);
  weldPeriodicGridNormals(heelGeo, hUSegs, hVSegs);
  const heelMesh = new THREE.Mesh(heelGeo, goldUpperMat);
  heelMesh.castShadow = true;
  heelMesh.receiveShadow = true;
  pumpGroup.add(heelMesh);

  // แป้นปลายส้นเข็มกันลื่น (Stiletto Heel Tip) แตะระนาบพื้นเวที y = yFloor พอดีเป๊ะ
  const tipGeo = new THREE.CylinderGeometry(0.0037, 0.0039, 0.0036, 24);
  const tipMesh = new THREE.Mesh(tipGeo, goldSoleMat);
  tipMesh.position.set(0, yFloor + 0.0018, -0.0300);
  tipMesh.castShadow = true;
  tipMesh.receiveShadow = true;
  pumpGroup.add(tipMesh);

  // 3. ตัวรองเท้าคัทชูชิ้นเดียวปิดหัว-ข้าง-ส้นเท้าสมบูรณ์ (Solid Full-Wrap Closed-Toe & Closed-Back Pump Upper — ไม่มีรอยแหว่งหรือโหว่ข้าง 100%)
  const uSegs = 88;
  const vOuterSegs = 22;
  const liningRings = 2;
  const totalV = liningRings + vOuterSegs;
  const upPos = [];
  const upUvs = [];
  const upIdx = [];
  const collarPts = [];

  function evalCollarRim(th) {
    const ct = Math.cos(th);
    const st = Math.sin(th);
    const frontT = smoothstep01((ct + 0.10) / 1.10);
    const backT = smoothstep01((-ct - 0.05) / 0.95);

    // ส้นรองเท้ากระชับโอบส้นเท้า/เอ็นร้อยหวาย (ถอยหลังสุด z ≈ -0.0305) ไม่ปล่อยที่ว่างหลังส้น
    const colZ = 0.011 + (ct < 0 ? 0.0415 : 0.051) * ct;
    const widthProfile = 0.0288 - 0.0010 * backT - 0.0030 * Math.pow(Math.max(0, ct), 2.0);
    const medialShift = -side * 0.0016 * frontT;
    const colX = st * widthProfile + medialShift;

    // คำนวณความสูงขอบปากรองเท้าอ้างอิงเหนือระนาบพื้นซับในจริงเสมอ (ปิดส้น 4.6 ซม., ผนังข้างปิดทึบ 2.1 ซม., ปากคัทชูหน้า 2.5 ซม.)
    const yRimSole = evalSoleBottomY(colZ) + soleThick;
    // ทรงขอบคัทชูเรียวหรูรับข้อเท้าและอุ้งเท้าแบบภาพอ้างอิง (ส้นสูงกำลังดี 4.1 ซม., ขอบข้างเว้าโค้งละมุน 1.75 ซม., ปากหน้า 2.35 ซม.)
    const rimH = ct < 0
      ? THREE.MathUtils.lerp(0.0175, 0.0410, Math.pow(-ct, 1.18))
      : THREE.MathUtils.lerp(0.0175, 0.0235, Math.pow(ct, 1.28));
    const colY = yRimSole + rimH;
    return { colX, colY, colZ, yRimSole };
  }

  for (let ir = 0; ir <= totalV; ir++) {
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs;
      const th = u * Math.PI * 2;
      const ct = Math.cos(th);
      const st = Math.sin(th);
      const rim = evalCollarRim(th);

      if (ir === liningRings && iu < uSegs) {
        collarPts.push(new THREE.Vector3(rim.colX, rim.colY, rim.colZ));
      }

      if (ir < liningRings) {
        const lt = (liningRings - ir) / liningRings;
        const shrinkX = 1.0 - 0.02 * lt;
        const insetZ = ct > 0 ? -0.0026 * lt * ct : 0.0024 * lt * (-ct);
        const liningY = Math.max(rim.yRimSole + 0.004, rim.colY - 0.0036 * lt);
        upPos.push(rim.colX * shrinkX, liningY, rim.colZ + insetZ);
        upUvs.push(u, 0.0);
      } else {
        const v = (ir - liningRings) / vOuterSegs;
        const solePt = evalPumpPerimeter(th);
        const ySoleTop = evalSoleBottomY(solePt.z) + soleThick - 0.0008;
        const frontWeight = smoothstep01((ct + 0.10) / 1.10);

        const rEase = THREE.MathUtils.lerp(Math.pow(v, 0.78), Math.pow(v, 0.86), frontWeight);
        const sideSculpt = 0.0018 * Math.sin(v * Math.PI) * (1.0 - 0.15 * Math.pow(Math.max(0, ct), 2.0));
        const px = THREE.MathUtils.lerp(rim.colX, solePt.x * 0.99, rEase) + st * sideSculpt;
        const pz = THREE.MathUtils.lerp(rim.colZ, solePt.z * 0.99, rEase) + Math.max(0, ct) * 0.0012 * Math.sin(v * Math.PI);

        const linearY = THREE.MathUtils.lerp(rim.colY, ySoleTop, v);
        // หัวรองเท้าแบนโค้งมนรับปลายเท้า + ส้นรองเท้าโอบกลมกระชับเต็มชิ้นเดียว
        const toeBoxArch = 0.0036 * Math.pow(Math.sin(v * Math.PI), 0.78) * Math.pow(Math.max(0, ct), 1.15) * (1.0 - 0.30 * v);
        const heelCupCurve = 0.0028 * Math.sin(v * Math.PI) * Math.pow(Math.max(0, -ct), 1.35);
        const py = Math.max(ySoleTop, linearY + toeBoxArch + heelCupCurve);

        upPos.push(px, py, pz);
        upUvs.push(u, v);
      }
    }
  }

  const upStride = uSegs + 1;
  const liningIdx = [];
  for (let ir = 0; ir < totalV; ir++) {
    const targetArr = ir < liningRings ? liningIdx : upIdx;
    for (let iu = 0; iu < uSegs; iu++) {
      const a = ir * upStride + iu;
      const b = a + 1;
      const c = a + upStride;
      const d = c + 1;
      targetArr.push(a, c, b, b, c, d);
    }
  }

  const pumpUpperGeo = new THREE.BufferGeometry();
  pumpUpperGeo.setAttribute('position', new THREE.Float32BufferAttribute(upPos, 3));
  pumpUpperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(upUvs, 2));
  pumpUpperGeo.setIndex([...liningIdx, ...upIdx]);
  pumpUpperGeo.addGroup(0, liningIdx.length, 0);
  pumpUpperGeo.addGroup(liningIdx.length, upIdx.length, 1);
  weldPeriodicGridNormals(pumpUpperGeo, uSegs, totalV);

  const pumpUpperMesh = new THREE.Mesh(pumpUpperGeo, [goldLiningMat, goldUpperMat]);
  pumpUpperMesh.castShadow = true;
  pumpUpperMesh.receiveShadow = true;
  pumpGroup.add(pumpUpperMesh);

  // 4. ขอบกุ๊นปากคัทชูสีทองเรียวประณีต (Sleek Gold Topline Piping)
  const rimCurve = new THREE.CatmullRomCurve3(collarPts, true);
  const rimGeo = new THREE.TubeGeometry(rimCurve, 60, 0.0012, 8, true);
  const rimMesh = new THREE.Mesh(rimGeo, goldUpperMat);
  rimMesh.castShadow = true;
  pumpGroup.add(rimMesh);

  return pumpGroup;
}

// เส้นอายไลเนอร์ร่างหน้ากากที่ผูกติดบนขอบเปลือกตาบนด้านนอกเท่านั้น (Strictly on Outer Upper-Lid Margin)