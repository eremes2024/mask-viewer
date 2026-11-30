import * as THREE from 'three';
import {
  clamp,
  smoothstep01,
  HEAD_SCALE_NORM,
  HEAD_SCALE_MASK,
  TOTAL_HEIGHT_GROWTH
} from './config.js';
import {
  mirrorHalfQuadCage,
  subdivideCatmullClark,
  computeQuadOutwardNormals,
  validateAllQuadManifold
} from './subdiv.js';

export const HEAD_MORPH_INDEX = {
  maskForm: 0,
  blinkL: 1,
  blinkR: 2,
  smile: 3,
  smirk: 4,
  shy: 5,
  angry: 6,
  openMouth: 7
};

export const HEAD_MORPH_ORDER = [
  'maskForm',
  'blinkL',
  'blinkR',
  'smile',
  'smirk',
  'shy',
  'angry',
  'openMouth'
];

// พิกัดอ้างอิงกายวิภาคหลักในปริภูมิ headAnchor (สอดคล้องกับ faceAnatomyTex / facialAcneTex 100%)
export const HEAD_LANDMARKS = {
  eyeX: 0.0345,
  eyeY: 0.0148,
  eyeZ: 0.0962,          // จุดศูนย์กลางลูกตาฝังลึกในเบ้าตาจริง (ยอดกระจกตาอยู่ที่ z ≈ +0.1095)
  corneaApexZ: 0.1095,
  browY: 0.0415,
  browZ: 0.1195,
  noseBridgeY: 0.0145,
  noseBridgeZ: 0.1185,
  noseTipY: -0.0155,
  noseTipZNorm: 0.1310,
  noseTipZMask: 0.1338,
  mouthY: -0.0494,
  mouthZNorm: 0.1185,
  mouthZMask: 0.1215,
  chinY: -0.0945,
  earX: 0.0842,
  earY: -0.0040,
  earZ: -0.0115,
  neckBindSeamY: 1.3565  // ระดับรอยต่อฐานคอในปริภูมิ bind ของ bodySkinnedMesh (เหนือคอเสื้อ Catsuit 1.352 และอยู่ต่ำกว่าปลายคางไม่เกิดการพับกลับด้าน)
};

// สมการระยะทางลำคอเดียวกันเป๊ะกับ dNeck ใน src/body-sdf.js (sdRoundCone: y=1.252..1.484, r=0.044..0.037)
function evalBodyNeckSDF(ax, yt, z) {
  const ax0 = 0.0, ay0 = 1.252, az0 = -0.006;
  const bx0 = 0.0, by0 = 1.484, bz0 = -0.004;
  const r1 = 0.044, r2 = 0.037;
  const bax = bx0 - ax0, bay = by0 - ay0, baz = bz0 - az0;
  const l2 = bax * bax + bay * bay + baz * baz;
  const rr = r1 - r2;
  const a2 = l2 - rr * rr;
  const il2 = 1.0 / l2;
  const pax = ax - ax0, pay = yt - ay0, paz = z - az0;
  const y = pax * bax + pay * bay + paz * baz;
  const zc = y - l2;
  const xox = pax * l2 - bax * y;
  const xoy = pay * l2 - bay * y;
  const xoz = paz * l2 - baz * y;
  const x2 = xox * xox + xoy * xoy + xoz * xoz;
  const y2 = y * y * l2;
  const z2 = zc * zc * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(zc) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

// หาค่าชดเชย shiftY จริงจาก bodyGeo (หากส่งเข้ามา) เพื่อล็อกรอยต่อคอให้ตรงระดับ 0.00 มม.
function measureBodyNeckCalibration(bodyGeo) {
  const cal = { shiftNormY: 0.0, shiftMaskY: 0.0, zCenter: -0.00486, radScaleNorm: 1.0, radScaleMask: 1.0 };
  if (!bodyGeo || !bodyGeo.attributes || !bodyGeo.attributes.position) return cal;

  const posN = bodyGeo.attributes.position.array;
  const posM = bodyGeo.morphAttributes?.position?.[0]?.array || posN;
  const targetY = HEAD_LANDMARKS.neckBindSeamY;

  let sumRN = 0.0, sumRM = 0.0, sumZN = 0.0, cnt = 0;
  for (let i = 0; i < posN.length; i += 3) {
    const y = posN[i + 1];
    if (Math.abs(y - targetY) < 0.009 && Math.hypot(posN[i], posN[i + 2] + 0.0049) < 0.060) {
      sumZN += posN[i + 2];
      cnt++;
    }
  }
  if (cnt >= 6) {
    cal.zCenter = sumZN / cnt;
  }

  let rAnalytic = solveNeckRadiusAtAngle(0.0, targetY, cal.zCenter);
  let nSamples = 0;
  for (let i = 0; i < posN.length; i += 3) {
    const y = posN[i + 1];
    if (Math.abs(y - targetY) < 0.0065 && Math.hypot(posN[i], posN[i + 2] - cal.zCenter) < 0.058) {
      sumRN += Math.hypot(posN[i], posN[i + 2] - cal.zCenter);
      sumRM += Math.hypot(posM[i], posM[i + 2] - cal.zCenter);
      nSamples++;
    }
  }
  if (nSamples >= 6 && rAnalytic > 1e-4) {
    cal.radScaleNorm = (sumRN / nSamples) / rAnalytic;
    cal.radScaleMask = (sumRM / nSamples) / rAnalytic;
  }
  return cal;
}

function solveNeckRadiusAtAngle(az, yt, zCenter = -0.00486) {
  const sinA = Math.sin(az);
  const cosA = Math.cos(az);
  let lo = 0.020, hi = 0.060;
  for (let it = 0; it < 18; it++) {
    const mid = 0.5 * (lo + hi);
    const px = Math.abs(sinA * mid);
    const pz = zCenter + cosA * mid;
    if (evalBodyNeckSDF(px, yt, pz) < 0.0) lo = mid;
    else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// แปลงจุดบนผิวลำคอในปริภูมิ bind (wx, yBind, wz) ไปเป็นพิกัดท้องถิ่นใน headAnchor สำหรับทั้ง 2 ร่าง
function neckWorldBindToHeadLocal(wx, yBind, wz, isMask, outVec) {
  // rig.joints.head.worldY: norm = 1.4285, mask = 1.6145 (= 1.4285 + TOTAL_HEIGHT_GROWTH)
  // headAnchor.localY = 0.018 + (1 - scale) * 0.120
  const scale = isMask ? HEAD_SCALE_MASK : HEAD_SCALE_NORM;
  const anchorLocalY = 0.018 + (1.0 - scale) * 0.120;
  const headBaseWorldY = 1.4285;
  const anchorBindRefY = headBaseWorldY + anchorLocalY; // yBind maps +TOTAL_HEIGHT_GROWTH with head in mask form
  outVec[0] = wx / scale;
  outVec[1] = (yBind - anchorBindRefY) / scale;
  outVec[2] = wz / scale;
}

// พื้นผิวลูกตาอ้างอิงในปริภูมิ headAnchor เพื่อป้องกันเปลือกตาทะลุลูกตา 100% ทุกจังหวะกระพริบตาและกลอกตา
export function evalEyeballSurfaceZ(x, y) {
  const dx = (Math.abs(x) - HEAD_LANDMARKS.eyeX) / 1.06;
  const dy = (y - HEAD_LANDMARKS.eyeY) / 0.88;
  const rSphere = 0.01855;
  const r2 = rSphere * rSphere - dx * dx - dy * dy;
  if (r2 <= 0.0) return HEAD_LANDMARKS.eyeZ;
  return HEAD_LANDMARKS.eyeZ + 0.72 * Math.sqrt(r2);
}

// คำนวณพิกัดจุดยอดบนกริดหลักครึ่งซีกขวา (iv = 0..13, iu = 0..12) สำหรับ Normal (m=0) และ Mask (m=1)
function evalMainGridPoint(iv, iu, m, neckCal, out) {
  const u = iu / 12.0;
  const az = u * Math.PI; // 0 = กลางหน้า (+Z), pi/2 = ข้างศีรษะ (+X), pi = กลางท้ายทอย (-Z)
  const sinA = Math.sin(az);
  const cosA = Math.cos(az);

  // แถว 12 และ 13: ทรงกระบอกฐานคอล็อกตรงกับ dNeck ของ bodySkinnedMesh แบบ Monotonic ไม่พับย้อน
  if (iv >= 12) {
    const yBind = iv === 13 ? HEAD_LANDMARKS.neckBindSeamY : (HEAD_LANDMARKS.neckBindSeamY + 0.0115);
    const rScale = m > 0.5 ? neckCal.radScaleMask : neckCal.radScaleNorm;
    const rNeck = solveNeckRadiusAtAngle(az, yBind, neckCal.zCenter) * rScale;
    const wx = (iu === 0 || iu === 12) ? 0.0 : sinA * rNeck;
    const wz = neckCal.zCenter + cosA * rNeck;
    neckWorldBindToHeadLocal(wx, yBind, wz, m > 0.5, out);
    if (iu === 0 || iu === 12) out[0] = 0.0;
    return;
  }

  // แถว 11: ช่วงใต้คางและร่องคอบน (Submental & Cervicomental Transition) ไล่ระดับ Y ลงอย่างต่อเนื่อง 100% ไม่พับทับแถว 10 หรือ 12
  if (iv === 11) {
    const yBindRef = HEAD_LANDMARKS.neckBindSeamY + 0.0245;
    const rScale = m > 0.5 ? neckCal.radScaleMask : neckCal.radScaleNorm;
    const rNeckTop = solveNeckRadiusAtAngle(az, yBindRef, neckCal.zCenter) * rScale;
    const neckPt = [0, 0, 0];
    neckWorldBindToHeadLocal(sinA * rNeckTop, yBindRef, neckCal.zCenter + cosA * rNeckTop, m > 0.5, neckPt);

    // ด้านหน้า (iu=0..5) โค้งรับแผ่นใต้คาง (Submental Shelf) ก่อนม้วนเข้าลำคอโดย Y อยู่ระหว่าง iv=10 และ iv=12 เสมอ
    const frontSub = Math.pow(Math.max(0.0, cosA), 1.35);
    const jawSub = Math.exp(-Math.pow((u - 0.26) / 0.20, 2));
    const chinSubZ = THREE.MathUtils.lerp(0.065, 0.067, m);
    const chinSubY = THREE.MathUtils.lerp(-0.0978, -0.0928, m);
    out[0] = (iu === 0 || iu === 12) ? 0.0 : (neckPt[0] + THREE.MathUtils.lerp(0.0072, 0.0048, m) * jawSub);
    out[1] = THREE.MathUtils.lerp(neckPt[1], chinSubY, 0.88 * frontSub);
    out[2] = THREE.MathUtils.lerp(neckPt[2], chinSubZ, 0.78 * frontSub);
    return;
  }

  // ระดับความสูงตามแนวกายวิภาคใบหน้า (ด้านหน้า yFront vs ด้านข้าง/ท้ายทอย yBack)
  const yFrontRows = [
    0.0905,  // iv=0: ขอบบนหน้าผากเชื่อมโดมกระหม่อม
    0.0640,  // iv=1: กลางหน้าผากโค้งมน
    0.0365,  // iv=2: สันคิ้ว (Supraorbital Ridge) & หว่างคิ้ว (Glabella)
    0.0150,  // iv=3: ดั้งจมูกบน (Nasion) / ระดับหัวตา-หางตา
   -0.0020,  // iv=4: กลางสันจมูก (Rhinion) / ขอบเบ้าตาล่าง / โหนกแก้มบน
   -0.0155,  // iv=5: ปลายจมูก (Pronasale) / ปีกจมูกบน / แก้มส้ม (Malar)
   -0.0238,  // iv=6: ใต้ปลายจมูก (Columella) / ร่องข้างปีกจมูก
   -0.0298,  // iv=7: ฐานจมูก (Subnasale) / ขอบบนร่องเหนือปาก
   -0.0494,  // iv=8: ระดับมุมปาก (Modiolus) / แก้มล่าง / มุมกราม
   -0.0662,  // iv=9: ร่องใต้ริมฝีปากล่าง (Mentolabial Sulcus)
   -0.0942   // iv=10: ปลายคาง (Pogonion/Menton) & สันแนวกรามคมชัด (Jawline)
  ];

  const yBackRows = [
    0.0955,  // iv=0: ขอบโดมกระหม่อมหลัง
    0.0735,  // iv=1: กะโหลกส่วนบนหลัง
    0.0485,  // iv=2: กะโหลกกลาง
    0.0220,  // iv=3: กะโหลกหลังระดับใบหูบน
   -0.0020,  // iv=4: ท้ายทอยป่องโค้งธรรมชาติ (Occipital Prominence)
   -0.0215,  // iv=5: ท้ายทอยส่วนกลาง-ล่าง
   -0.0365,  // iv=6: ฐานกะโหลกท้ายทอย
   -0.0485,  // iv=7: รอยเว้าใต้ท้ายทอย (Sub-occipital Hollow)
   -0.0575,  // iv=8: ต้นคอหลังบน
   -0.0645,  // iv=9: ต้นคอหลังกลาง
   -0.0720   // iv=10: ขอบบนลำคอหลัง (อยู่เหนือ iv=11 เสมอ)
  ];

  // แนวสันกรามด้านข้าง (iv=10, u≈0.48) ยกขึ้นรับมุมขากรรไกร (Gonial Angle) อย่างเป็นธรรมชาติ
  const backBlend = smoothstep01((u - 0.18) / 0.72);
  let y = THREE.MathUtils.lerp(yFrontRows[iv], yBackRows[iv], backBlend);
  if (iv === 10) {
    const gonialArch = Math.exp(-Math.pow((u - 0.48) / 0.18, 2));
    y += THREE.MathUtils.lerp(0.028, 0.032, m) * gonialArch;
    y += THREE.MathUtils.lerp(0.0, 0.0034, m) * Math.pow(Math.max(0.0, cosA), 1.8); // ชดเชยสเกลหัวร่างหน้ากากให้ปลายคางสูงกว่า iv=11 เสมอ
  } else if (iv === 9) {
    const jawSlope = Math.exp(-Math.pow((u - 0.48) / 0.20, 2));
    y += 0.014 * jawSlope;
  }

  // โครงกะโหลกผู้หญิงตามสัดส่วนจริง (World X ~0.150 ม., Y ~0.220 ม., Z ~0.191 ม.)
  const skullRxBase = THREE.MathUtils.lerp(0.0846, 0.0816, m);
  const skullRzFront = 0.1132;
  const skullRzBack = THREE.MathUtils.lerp(0.0850, 0.0775, m);

  // สัดส่วนความกว้างตามความสูง: ขมับเว้าอ่อนๆ โหนกแก้มเด่น กรามเรียวรับคาง (V-Line ในร่างหน้ากาก)
  const yNorm = clamp((0.045 - y) / 0.142, 0.0, 1.0); // 0 = หน้าผากบน -> 1 = ปลายคาง
  const jawTaper = 1.0 - THREE.MathUtils.lerp(0.36, 0.46, m) * Math.pow(yNorm, 1.55);
  const templeHollow = -0.0036 * Math.exp(-Math.pow((y - 0.032) / 0.024, 2)) * Math.exp(-Math.pow((u - 0.34) / 0.13, 2));
  const zygomaCheek = THREE.MathUtils.lerp(0.0046, 0.0072, m)
    * Math.exp(-Math.pow((y + 0.003) / 0.020, 2))
    * Math.exp(-Math.pow((u - 0.33) / 0.14, 2));
  const softAppleCheek = THREE.MathUtils.lerp(0.0042, 0.0012, m)
    * Math.exp(-Math.pow((y + 0.022) / 0.024, 2))
    * Math.exp(-Math.pow((u - 0.24) / 0.15, 2));
  const subMalarContour = -THREE.MathUtils.lerp(0.0012, 0.0045, m)
    * Math.exp(-Math.pow((y + 0.038) / 0.022, 2))
    * Math.exp(-Math.pow((u - 0.34) / 0.13, 2));
  const gonialFlare = THREE.MathUtils.lerp(0.0032, 0.0018, m)
    * Math.exp(-Math.pow((iv - 9.2) / 1.4, 2))
    * Math.exp(-Math.pow((u - 0.46) / 0.12, 2));

  // คอดเข้าสู่ท้ายทอยล่างและต้นคอหลัง (Occipital-Nuchal Taper)
  const nuchalTaper = u > 0.52
    ? smoothstep01((u - 0.52) / 0.48) * smoothstep01((-0.015 - y) / 0.060)
    : 0.0;

  let rx = skullRxBase * (cosA >= 0.0 ? jawTaper : THREE.MathUtils.lerp(1.0, 0.54, nuchalTaper))
    + templeHollow + zygomaCheek + softAppleCheek + subMalarContour + gonialFlare;

  // ความลึกหน้า-หลัง (Z Profile)
  let rz = cosA >= 0.0 ? skullRzFront : skullRzBack;
  if (cosA < 0.0) {
    // ป่องกะโหลกท้ายทอยบน แล้วเว้าเข้าร่องท้ายทอยเชื่อมลำคออย่างสมจริง
    const occiputBulge = 0.0048 * Math.exp(-Math.pow((y - 0.014) / 0.044, 2));
    rz = THREE.MathUtils.lerp(rz + occiputBulge, 0.0445, nuchalTaper * 0.92);
  } else {
    // ใบหน้าด้านหน้า: หน้าผากโค้งพอดี สันคิ้ว โหนกแก้ม ร่องแก้ม และคาง
    const foreheadDome = 0.0038 * Math.exp(-Math.pow((y - 0.062) / 0.028, 2));
    const browArch = THREE.MathUtils.lerp(0.0048, 0.0065, m)
      * Math.exp(-Math.pow((y - 0.036) / 0.011, 2))
      * Math.exp(-Math.pow(u / 0.34, 2));
    const orbitalRecess = -0.0068
      * Math.exp(-Math.pow((y - 0.014) / 0.015, 2))
      * Math.exp(-Math.pow((u - 0.24) / 0.13, 2));
    const malarProj = THREE.MathUtils.lerp(0.0055, 0.0085, m)
      * Math.exp(-Math.pow((y + 0.006) / 0.020, 2))
      * Math.exp(-Math.pow((u - 0.26) / 0.14, 2));
    const lowerFaceTaper = -THREE.MathUtils.lerp(0.0062, 0.0042, m) * Math.pow(yNorm, 1.45);
    const mentolabialDip = -0.0052
      * Math.exp(-Math.pow((y + 0.066) / 0.009, 2))
      * Math.exp(-Math.pow(u / 0.18, 2));
    const chinPad = THREE.MathUtils.lerp(0.0065, 0.0092, m)
      * Math.exp(-Math.pow((y + 0.091) / 0.014, 2))
      * Math.exp(-Math.pow(u / 0.16, 2));

    rz += foreheadDome + browArch + orbitalRecess + malarProj + lowerFaceTaper + mentolabialDip + chinPad;
  }

  let x = sinA * rx;
  let z = cosA * rz;

  // โครงสร้างจมูก 3 มิติ (iu = 0, 1, 2, iv = 2..7): สันจมูก ปลายจมูก ปีกจมูก และฐานจมูก
  if (iu <= 2 && iv >= 2 && iv <= 7) {
    if (iu === 0) {
      x = 0.0;
      const zNoseMidNorm = {
        2: 0.1195, // หว่างคิ้ว (Glabella)
        3: 0.1165, // ดั้งจมูก (Nasion dip)
        4: 0.1240, // สันจมูกกลาง (Rhinion)
        5: 0.1322, // ปลายจมูก (Pronasale)
        6: 0.1246, // ใต้ปลายจมูก (Columella)
        7: 0.1184  // ฐานจมูกเชื่อมร่องปากบน (Subnasale)
      }[iv];
      const zNoseMidMask = {
        2: 0.1208,
        3: 0.1188, // ดั้งจมูกคมชัดขึ้นในร่างหน้ากาก
        4: 0.1268,
        5: 0.1350, // ปลายจมูกพุ่งคมสง่า
        6: 0.1265,
        7: 0.1198
      }[iv];
      z = THREE.MathUtils.lerp(zNoseMidNorm, zNoseMidMask, m);
    } else if (iu === 1) {
      // สันข้างจมูก -> โค้งปลายจมูก -> ผนังกั้นรูจมูก (Columella Side)
      const xColNorm = { 2: 0.0095, 3: 0.0076, 4: 0.0072, 5: 0.0078, 6: 0.0044, 7: 0.0048 }[iv];
      const xColMask = { 2: 0.0090, 3: 0.0068, 4: 0.0064, 5: 0.0070, 6: 0.0040, 7: 0.0045 }[iv];
      const zColNorm = { 2: 0.1188, 3: 0.1135, 4: 0.1198, 5: 0.1278, 6: 0.1218, 7: 0.1174 }[iv];
      const zColMask = { 2: 0.1200, 3: 0.1156, 4: 0.1225, 5: 0.1306, 6: 0.1236, 7: 0.1188 }[iv];
      x = THREE.MathUtils.lerp(xColNorm, xColMask, m);
      z = THREE.MathUtils.lerp(zColNorm, zColMask, m);
    } else if (iu === 2) {
      // หัวตา (iv=3) -> ร่องข้างจมูก (iv=4) -> ปีกจมูกโค้งอิ่ม (Ala Nasi, iv=5..6) -> ร่องฐานปีกจมูก (iv=7)
      if (iv === 2) {
        x = 0.0185; y = 0.0345; z = THREE.MathUtils.lerp(0.1182, 0.1198, m);
      } else if (iv === 3) {
        // หัวตาด้านใน (Medial Canthus Anchor)
        x = 0.0178; y = 0.0136; z = 0.1078;
      } else if (iv === 4) {
        x = 0.0172; y = -0.0010; z = 0.1112;
      } else if (iv === 5) {
        // ปีกจมูกโค้งนูนมีมิติ
        x = THREE.MathUtils.lerp(0.0156, 0.0144, m);
        y = -0.0178;
        z = THREE.MathUtils.lerp(0.1194, 0.1208, m);
      } else if (iv === 6) {
        // ขอบล่างปีกจมูกโค้งรับรูจมูก
        x = THREE.MathUtils.lerp(0.0154, 0.0142, m);
        y = -0.0252;
        z = THREE.MathUtils.lerp(0.1150, 0.1162, m);
      } else if (iv === 7) {
        // ฐานปีกจมูกเชื่อมสันร่องปากบน (Philtrum/Alar Sill)
        x = THREE.MathUtils.lerp(0.0130, 0.0124, m);
        y = -0.0298;
        z = THREE.MathUtils.lerp(0.1156, 0.1170, m);
      }
    }
  }

  // จัดตำแหน่งขอบนอกเบ้าตาบนกริด (iv=2..4, iu=3..6) ให้ล้อมรอบเบ้าตาอย่างสมมาตร
  if (iv >= 2 && iv <= 4 && iu >= 3 && iu <= 6) {
    const xEyeCols = { 3: 0.0272, 4: 0.0352, 5: 0.0438, 6: 0.0528 }[iu];
    x = xEyeCols;
    if (iv === 2) {
      // สันคิ้วโค้งเหนือเบ้าตา (ร่างหน้ากากยกโหนกคิ้วนูนคมโดยไม่มีเส้นคิ้ว)
      const arch = Math.sin(((iu - 2) / 4.0) * Math.PI);
      const maskLift = m * 0.0020 * smoothstep01((iu - 3.0) / 3.0);
      y = 0.0335 + 0.0048 * arch + maskLift;
      z = THREE.MathUtils.lerp(0.1192, 0.1210, m) - 0.0068 * Math.pow((iu - 2.5) / 3.5, 2.0);
    } else if (iv === 3 && iu === 6) {
      // ขอบหางตาด้านนอก (Lateral Orbital Rim — เฉี่ยวขึ้นในร่างหน้ากาก)
      y = THREE.MathUtils.lerp(0.0152, 0.0172, m);
      z = 0.1052;
    } else if (iv === 4) {
      // ขอบเบ้าตาล่างเชื่อมโหนกแก้ม
      const dip = Math.sin(((iu - 2) / 4.0) * Math.PI);
      y = -0.0015 - 0.0028 * dip + (iu === 6 ? m * 0.0012 : 0.0);
      z = THREE.MathUtils.lerp(0.1105, 0.1122, m) - 0.0055 * Math.pow((iu - 2.5) / 3.5, 2.0);
    }
  }

  // จัดกรอบรอบปากบนกริด (iv=7..9, iu=0..3) รับร่องเหนือปาก (Philtrum), มุมปาก และร่องคาง
  if (iv === 7 && iu === 1) {
    // สันนูนร่องเหนือปาก (Philtrum Column)
    x = 0.0056;
    y = -0.0298;
    z = THREE.MathUtils.lerp(0.1196, 0.1214, m);
  } else if (iv === 7 && iu === 3) {
    x = THREE.MathUtils.lerp(0.0245, 0.0268, m);
    y = -0.0345;
    z = THREE.MathUtils.lerp(0.1132, 0.1148, m);
  } else if (iv === 8 && iu === 3) {
    // ข้างมุมปากด้านนอก (Modiolus / Cheek Dimple)
    x = THREE.MathUtils.lerp(0.0268, 0.0296, m);
    y = THREE.MathUtils.lerp(-0.0496, -0.0482, m);
    z = THREE.MathUtils.lerp(0.1095, 0.1110, m);
  } else if (iv === 9 && iu <= 3) {
    // ร่องเว้าใต้ริมฝีปากล่าง (Mentolabial Sulcus)
    const xm = [0.0, 0.0068, 0.0155, THREE.MathUtils.lerp(0.0248, 0.0272, m)][iu];
    x = xm;
    y = -0.0662 + 0.0024 * (iu / 3.0);
    z = THREE.MathUtils.lerp(0.1135, 0.1150, m) - 0.0042 * Math.pow(iu / 3.0, 1.8);
  }

  if (iu === 0 || iu === 12) x = 0.0;
  out[0] = x;
  out[1] = y;
  out[2] = z;
}

// สร้าง Half-Head All-Quad Control Cage (x >= 0) พร้อมชุดพิกัด 2 ร่าง และ Expression Morph Targets ทั้งหมดบน Topology เดียวกัน 100%
export function buildHalfHeadControlCage(neckCal) {
  const normVerts = [];
  const maskVerts = [];
  const halfUvs = [];
  const zoneAttr = []; // [maskZone, lipZone, neckZone]
  const halfQuads = [];
  const creaseEdges = [];

  // ตัวติดตามกลุ่มจุดยอดเชิงกายวิภาคสำหรับสร้าง Expression Morph Targets อย่างแม่นยำไม่ฉีกเบี้ยว
  const meta = [];

  function addVertex(pn, pm, mZone, lZone, nZone, tag = null) {
    const idx = (normVerts.length / 3) | 0;
    normVerts.push(pn[0], pn[1], pn[2]);
    maskVerts.push(pm[0], pm[1], pm[2]);
    // พิกัด UV สอดคล้องกับระนาบใบหน้า [-0.105..0.105, -0.125..0.115]
    const u = clamp(0.5 + pn[0] / 0.210, 0.0, 1.0);
    const v = clamp((pn[1] + 0.125) / 0.240, 0.0, 1.0);
    halfUvs.push(u, v);
    zoneAttr.push(mZone, lZone, nZone);
    meta.push(tag);
    return idx;
  }

  function addQuad(a, b, c, d) {
    halfQuads.push(a, b, c, d);
  }

  // 1. สร้างจุดยอดกริดหลัก (14 แถว iv=0..13 x 13 คอลัมน์ iu=0..12) ข้ามจุดภายในช่องตาและช่องปากที่ถูกแทนด้วย Concentric Loops
  const gridIdx = Array.from({ length: 14 }, () => new Int32Array(13).fill(-1));
  const pN = [0, 0, 0], pM = [0, 0, 0];

  for (let iv = 0; iv <= 13; iv++) {
    for (let iu = 0; iu <= 12; iu++) {
      const insideEye = (iv === 3 && iu >= 3 && iu <= 5);
      const insideMouth = (iv === 8 && iu >= 0 && iu <= 2);
      if (insideEye || insideMouth) continue;

      evalMainGridPoint(iv, iu, 0.0, neckCal, pN);
      evalMainGridPoint(iv, iu, 1.0, neckCal, pM);

      // กำหนด maskZone คลุมใบหน้า โหนกแก้ม สันกราม และปลายคาง 100% (iv <= 10 = 1.0),
      // ตัดจบคมกริบตามแนวใต้กราม/ใต้คาง (iv == 11 = 0.50) ก่อนเข้าลำคอผิวมนุษย์ (iv >= 12 = 0.0)
      let mZone = 1.0;
      let nZone = 0.0;
      if (iv === 11) {
        mZone = iu <= 7 ? 0.50 : 0.44;
        nZone = 0.25;
      } else if (iv === 12) {
        mZone = 0.0;
        nZone = 0.85;
      } else if (iv >= 13) {
        mZone = 0.0;
        nZone = 1.0;
      }

      gridIdx[iv][iu] = addVertex(pN, pM, mZone, 0.0, nZone, {
        kind: 'grid',
        iv,
        iu
      });
    }
  }

  // เชื่อมแผ่นสี่เหลี่ยมบนกริดหลัก (ยกเว้นหน้าต่างเบ้าตา 4x2, รูจมูก 1x1 และหน้าต่างปาก 3x2)
  for (let iv = 0; iv < 13; iv++) {
    for (let iu = 0; iu < 12; iu++) {
      const isEyeWin = (iv >= 2 && iv < 4 && iu >= 2 && iu < 6);
      const isNostrilWin = (iv === 6 && iu === 1);
      const isMouthWin = (iv >= 7 && iv < 9 && iu >= 0 && iu < 3);
      if (isEyeWin || isNostrilWin || isMouthWin) continue;
      addQuad(
        gridIdx[iv][iu],
        gridIdx[iv + 1][iu],
        gridIdx[iv + 1][iu + 1],
        gridIdx[iv][iu + 1]
      );
    }
  }

  // เส้นพับกึ่งคมตามแนวสันกราม (iv=10) และเส้นตัดขอบหน้ากากใต้กราม/ใต้คาง (iv=11) เพื่อไม่ให้สีเขียวล้นลงลำคอ
  for (let iu = 0; iu < 7; iu++) {
    creaseEdges.push([gridIdx[10][iu], gridIdx[10][iu + 1], 0.75]);
  }
  for (let iu = 0; iu < 12; iu++) {
    creaseEdges.push([gridIdx[11][iu], gridIdx[11][iu + 1], 1.35]);
  }

  // 2. ฝาปิดยอดกะโหลกศีรษะแบบ All-Quad Crown Cap (6 x 3 quads = 18 quads, ไร้จุดยอดสามเหลี่ยมบนกระหม่อม)
  // ขอบนอก 3 + 6 + 3 = 12 ขอบ เชื่อมต่อ 1-ต่อ-1 กับ iv=0, iu=0..12
  const crownIdx = Array.from({ length: 7 }, () => new Int32Array(4).fill(-1));
  for (let t = 0; t <= 3; t++) crownIdx[0][t] = gridIdx[0][t];
  for (let s = 0; s <= 6; s++) crownIdx[s][3] = gridIdx[0][3 + s];
  for (let t = 0; t <= 3; t++) crownIdx[6][t] = gridIdx[0][12 - t];

  for (let s = 1; s <= 5; s++) {
    const fs = s / 6.0;
    const pFrontN = [0, 0, 0], pBackN = [0, 0, 0], pSideN = [0, 0, 0];
    const pFrontM = [0, 0, 0], pBackM = [0, 0, 0], pSideM = [0, 0, 0];
    evalMainGridPoint(0, 0, 0.0, neckCal, pFrontN);
    evalMainGridPoint(0, 12, 0.0, neckCal, pBackN);
    evalMainGridPoint(0, 3 + s, 0.0, neckCal, pSideN);

    evalMainGridPoint(0, 0, 1.0, neckCal, pFrontM);
    evalMainGridPoint(0, 12, 1.0, neckCal, pBackM);
    evalMainGridPoint(0, 3 + s, 1.0, neckCal, pSideM);

    const domeArch = Math.sin(fs * Math.PI);
    const zMidN = THREE.MathUtils.lerp(pFrontN[2] * 0.88, pBackN[2] * 0.88, fs);
    const zMidM = THREE.MathUtils.lerp(pFrontM[2] * 0.88, pBackM[2] * 0.88, fs);
    const yApexN = 0.1285 + 0.0075 * domeArch;
    const yApexM = 0.1295 + 0.0075 * domeArch;

    for (let t = 0; t <= 2; t++) {
      const ft = t / 3.0;
      const latProfile = Math.sin(ft * Math.PI * 0.5);
      const topProfile = Math.cos(ft * Math.PI * 0.5);
      const cn = [
        t === 0 ? 0.0 : pSideN[0] * latProfile,
        THREE.MathUtils.lerp(pSideN[1], yApexN, Math.pow(topProfile, 0.82)),
        THREE.MathUtils.lerp(zMidN, pSideN[2], ft * ft)
      ];
      const cm = [
        t === 0 ? 0.0 : pSideM[0] * latProfile,
        THREE.MathUtils.lerp(pSideM[1], yApexM, Math.pow(topProfile, 0.82)),
        THREE.MathUtils.lerp(zMidM, pSideM[2], ft * ft)
      ];
      crownIdx[s][t] = addVertex(cn, cm, 1.0, 0.0, 0.0, { kind: 'crown', s, t });
    }
  }

  for (let s = 0; s < 6; s++) {
    for (let t = 0; t < 3; t++) {
      // CCW Outward (+Y): e_out x e_back = +Y
      addQuad(
        crownIdx[s][t],
        crownIdx[s][t + 1],
        crownIdx[s + 1][t + 1],
        crownIdx[s + 1][t]
      );
    }
  }

  // 3. วงรอบดวงตาแบบ Concentric Orbital Quad Loops (12 จุดรอบดวงตา x 4 วง = 48 quads)
  // ลำดับทวนเข็มนาฬิกา (CCW เมื่อมองจากด้านหน้า +Z):
  // k=0:(2,2) -> k=1:(3,2)[หัวตา] -> k=2:(4,2) -> k=3:(4,3) -> k=4:(4,4)[ล่างกลาง] -> k=5:(4,5) ->
  // k=6:(4,6) -> k=7:(3,6)[หางตา] -> k=8:(2,6) -> k=9:(2,5) -> k=10:(2,4)[บนกลาง] -> k=11:(2,3)
  const eyeOuterLoop = [
    gridIdx[2][2], gridIdx[3][2], gridIdx[4][2],
    gridIdx[4][3], gridIdx[4][4], gridIdx[4][5],
    gridIdx[4][6], gridIdx[3][6], gridIdx[2][6],
    gridIdx[2][5], gridIdx[2][4], gridIdx[2][3]
  ];

  // ทิศทางมุมทั้ง 12 จุดบนช่องตาทรงอัลมอนด์: k=1 คือหัวตาด้านใน (Medial Canthus), k=7 คือหางตาด้านนอก (Lateral Canthus)
  const eyeRimSpecs = [
    { xN: 0.0218, yN: 0.0168, xM: 0.0215, yM: 0.0168, part: 'upper', uT: 0.14 }, // k=0
    { xN: 0.0198, yN: 0.0136, xM: 0.0195, yM: 0.0134, part: 'medial', uT: 0.0 }, // k=1 หัวตา
    { xN: 0.0222, yN: 0.0112, xM: 0.0220, yM: 0.0112, part: 'lower', uT: 0.14 }, // k=2
    { xN: 0.0278, yN: 0.0094, xM: 0.0278, yM: 0.0095, part: 'lower', uT: 0.36 }, // k=3
    { xN: 0.0345, yN: 0.0089, xM: 0.0345, yM: 0.0091, part: 'lower', uT: 0.52 }, // k=4 ขอบตาล่างกลาง
    { xN: 0.0416, yN: 0.0102, xM: 0.0418, yM: 0.0112, part: 'lower', uT: 0.74 }, // k=5
    { xN: 0.0468, yN: 0.0124, xM: 0.0472, yM: 0.0140, part: 'lower', uT: 0.90 }, // k=6
    { xN: 0.0494, yN: 0.0150, xM: 0.0500, yM: 0.0170, part: 'lateral', uT: 1.0 }, // k=7 หางตา (เฉี่ยวขึ้น +2.0 มม. ในร่างหน้ากาก)
    { xN: 0.0466, yN: 0.0182, xM: 0.0470, yM: 0.0200, part: 'upper', uT: 0.88 }, // k=8
    { xN: 0.0412, yN: 0.0204, xM: 0.0414, yM: 0.0216, part: 'upper', uT: 0.72 }, // k=9
    { xN: 0.0345, yN: 0.0210, xM: 0.0345, yM: 0.0212, part: 'upper', uT: 0.50 }, // k=10 ขอบตาบนกลาง
    { xN: 0.0274, yN: 0.0198, xM: 0.0272, yM: 0.0198, part: 'upper', uT: 0.30 }  // k=11
  ];

  const eyeRings = [eyeOuterLoop];
  for (let r = 1; r <= 4; r++) {
    const ring = new Int32Array(12);
    for (let k = 0; k < 12; k++) {
      const oIdx = eyeOuterLoop[k];
      const oxN = normVerts[oIdx * 3], oyN = normVerts[oIdx * 3 + 1], ozN = normVerts[oIdx * 3 + 2];
      const oxM = maskVerts[oIdx * 3], oyM = maskVerts[oIdx * 3 + 1], ozM = maskVerts[oIdx * 3 + 2];
      const sp = eyeRimSpecs[k];

      const zBallN = evalEyeballSurfaceZ(sp.xN, sp.yN);
      const zBallM = evalEyeballSurfaceZ(sp.xM, sp.yM);

      let eN, eM;
      if (r === 1) {
        // วงที่ 1: ร่องพับเปลือกตาบนลึกจริง (Palpebral Crease) และถุงใต้ตาอ่อนๆ (Aegyo-sal / Infraorbital Sulcus)
        const isUpperSide = (k === 0 || k >= 8);
        const creaseRecess = isUpperSide ? -0.0032 : -0.0010;
        eN = [
          THREE.MathUtils.lerp(oxN, sp.xN, 0.54),
          THREE.MathUtils.lerp(oyN, sp.yN, 0.50),
          THREE.MathUtils.lerp(ozN, zBallN + 0.0028, 0.62) + creaseRecess
        ];
        eM = [
          THREE.MathUtils.lerp(oxM, sp.xM, 0.54),
          THREE.MathUtils.lerp(oyM, sp.yM, 0.50),
          THREE.MathUtils.lerp(ozM, zBallM + 0.0028, 0.62) + creaseRecess
        ];
      } else if (r === 2) {
        // วงที่ 2: ขอบเปลือกตาด้านนอก / แนวโคนขนตา (Outer Eyelid Margin — มีความหนาจริง ~2.0 มม.)
        eN = [sp.xN, sp.yN, zBallN + 0.0027];
        eM = [sp.xM, sp.yM, zBallM + 0.0027];
      } else if (r === 3) {
        // วงที่ 3: ขอบเปลือกตาด้านในชิดลูกตา (Inner Waterline Margin — อยู่หน้าผิวลูกตา +0.75 มม. ปลอดภัย 100%)
        const shrinkX = (sp.xN - HEAD_LANDMARKS.eyeX) * 0.94 + HEAD_LANDMARKS.eyeX;
        const shrinkXM = (sp.xM - HEAD_LANDMARKS.eyeX) * 0.94 + HEAD_LANDMARKS.eyeX;
        const shrinkY = (sp.yN - HEAD_LANDMARKS.eyeY) * 0.92 + HEAD_LANDMARKS.eyeY;
        const shrinkYM = (sp.yM - HEAD_LANDMARKS.eyeY) * 0.92 + HEAD_LANDMARKS.eyeY;
        eN = [shrinkX, shrinkY, evalEyeballSurfaceZ(shrinkX, shrinkY) + 0.0008];
        eM = [shrinkXM, shrinkYM, evalEyeballSurfaceZ(shrinkXM, shrinkYM) + 0.0008];
      } else {
        // วงที่ 4: ผนังเบ้าตาด้านในหดเข้าด้านหลังขอบตาขาว (Outward CCW Normal +Z 100% ปิดช่องว่างรอบลูกตาสนิท)
        const socketX = (sp.xN - HEAD_LANDMARKS.eyeX) * 0.84 + HEAD_LANDMARKS.eyeX;
        const socketXM = (sp.xM - HEAD_LANDMARKS.eyeX) * 0.84 + HEAD_LANDMARKS.eyeX;
        const socketY = (sp.yN - HEAD_LANDMARKS.eyeY) * 0.82 + HEAD_LANDMARKS.eyeY;
        const socketYM = (sp.yM - HEAD_LANDMARKS.eyeY) * 0.82 + HEAD_LANDMARKS.eyeY;
        eN = [socketX, socketY, zBallN - 0.0036];
        eM = [socketXM, socketYM, zBallM - 0.0036];
      }

      ring[k] = addVertex(eN, eM, 1.0, 0.0, 0.0, {
        kind: 'eye',
        ring: r,
        k,
        part: sp.part,
        uT: sp.uT
      });
    }
    eyeRings.push(ring);
  }

  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 12; k++) {
      const kNext = (k + 1) % 12;
      addQuad(eyeRings[r][k], eyeRings[r][kNext], eyeRings[r + 1][kNext], eyeRings[r + 1][k]);
    }
  }
  // เส้นพับขอบเปลือกตาด้านนอกและด้านในให้เกิดสันความหนาขอบตาคมชัดสมจริง
  for (let k = 0; k < 12; k++) {
    const kNext = (k + 1) % 12;
    creaseEdges.push([eyeRings[2][k], eyeRings[2][kNext], 1.15]);
    creaseEdges.push([eyeRings[3][k], eyeRings[3][kNext], 0.85]);
  }

  // 4. ร่องรูจมูก 3 มิติใต้ปลายจมูก (Recessed Nostril Quad Pocket: iv=6..7, iu=1..2 -> 9 Non-Degenerate Quads ชี้ออกด้านนอก 100%)
  const nostrilOuter = [
    gridIdx[6][1],
    gridIdx[7][1],
    gridIdx[7][2],
    gridIdx[6][2]
  ];
  const nostrilRim = new Int32Array(4);
  const nostrilDeep = new Int32Array(4);
  let cxN = 0, cyN = 0, czN = 0, cxM = 0, cyM = 0, czM = 0;
  for (let k = 0; k < 4; k++) {
    const vi = nostrilOuter[k];
    cxN += normVerts[vi * 3] * 0.25; cyN += normVerts[vi * 3 + 1] * 0.25; czN += normVerts[vi * 3 + 2] * 0.25;
    cxM += maskVerts[vi * 3] * 0.25; cyM += maskVerts[vi * 3 + 1] * 0.25; czM += maskVerts[vi * 3 + 2] * 0.25;
  }
  for (let k = 0; k < 4; k++) {
    const vi = nostrilOuter[k];
    const rN = [
      THREE.MathUtils.lerp(normVerts[vi * 3], cxN, 0.36),
      THREE.MathUtils.lerp(normVerts[vi * 3 + 1], cyN + 0.0010, 0.36),
      THREE.MathUtils.lerp(normVerts[vi * 3 + 2], czN - 0.0014, 0.36)
    ];
    const rM = [
      THREE.MathUtils.lerp(maskVerts[vi * 3], cxM, 0.36),
      THREE.MathUtils.lerp(maskVerts[vi * 3 + 1], cyM + 0.0010, 0.36),
      THREE.MathUtils.lerp(maskVerts[vi * 3 + 2], czM - 0.0014, 0.36)
    ];
    nostrilRim[k] = addVertex(rN, rM, 1.0, 0.0, 0.0, { kind: 'nostril', ring: 1, k });

    const dN = [
      THREE.MathUtils.lerp(normVerts[vi * 3], cxN, 0.70),
      THREE.MathUtils.lerp(normVerts[vi * 3 + 1], cyN + 0.0028, 0.70),
      THREE.MathUtils.lerp(normVerts[vi * 3 + 2], czN - 0.0042, 0.70)
    ];
    const dM = [
      THREE.MathUtils.lerp(maskVerts[vi * 3], cxM, 0.70),
      THREE.MathUtils.lerp(maskVerts[vi * 3 + 1], cyM + 0.0030, 0.70),
      THREE.MathUtils.lerp(maskVerts[vi * 3 + 2], czM - 0.0044, 0.70)
    ];
    nostrilDeep[k] = addVertex(dN, dM, 1.0, 0.0, 0.0, { kind: 'nostril', ring: 2, k });
  }
  for (let k = 0; k < 4; k++) {
    const kn = (k + 1) % 4;
    addQuad(nostrilOuter[k], nostrilOuter[kn], nostrilRim[kn], nostrilRim[k]);
    addQuad(nostrilRim[k], nostrilRim[kn], nostrilDeep[kn], nostrilDeep[k]);
    creaseEdges.push([nostrilRim[k], nostrilRim[kn], 1.10]);
  }
  addQuad(nostrilDeep[0], nostrilDeep[1], nostrilDeep[2], nostrilDeep[3]);

  // 5. วงรอบปากและริมฝีปาก 3 มิติ (Concentric Oral & Vermilion Lip Loops: 9 จุดครึ่งซีก x 4 วง = 32 Quads)
  // ลำดับ C-Loop ทวนเข็มนาฬิกาจากกึ่งกลางคางบน (9,0) -> อ้อมมุมปาก (8,3) -> กึ่งกลางร่องปากบน (7,0):
  // j=0:(9,0)[ล่างกลาง] -> j=1:(9,1) -> j=2:(9,2) -> j=3:(9,3) -> j=4:(8,3)[มุมปาก] ->
  // j=5:(7,3) -> j=6:(7,2) -> j=7:(7,1)[ยอดกระจับ] -> j=8:(7,0)[ร่องหยักกระจับกลาง]
  const mouthOuterLoop = [
    gridIdx[9][0], gridIdx[9][1], gridIdx[9][2], gridIdx[9][3],
    gridIdx[8][3],
    gridIdx[7][3], gridIdx[7][2], gridIdx[7][1], gridIdx[7][0]
  ];

  // พิกัดขอบริมฝีปาก (Vermilion Border, r=1) พร้อมหยักกระจับ Cupid's Bow คมชัด:
  // ร่างปกติ: ริมฝีปากธรรมชาติขนาดกลางอ่อนโยน | ร่างหน้ากาก: ริมฝีปากอวบอิ่มกระจับชัดเย้ายวน
  const lipSpecs = [
    // j=0..3: ริมฝีปากล่างจากกึ่งกลาง x=0 ไปหามุมปาก
    { xN: 0.0000, xM: 0.0000, yVermN: -0.0566, yVermM: -0.0596, zVermN: 0.1190, zVermM: 0.1216, yInN: -0.0504, yInM: -0.0508, poutN: 0.0032, poutM: 0.0058, part: 'lower', uFrac: 0.0 },
    { xN: 0.0062, xM: 0.0074, yVermN: -0.0564, yVermM: -0.0594, zVermN: 0.1186, zVermM: 0.1212, yInN: -0.0503, yInM: -0.0507, poutN: 0.0031, poutM: 0.0056, part: 'lower', uFrac: 0.32 },
    { xN: 0.0128, xM: 0.0154, yVermN: -0.0546, yVermM: -0.0568, zVermN: 0.1164, zVermM: 0.1188, yInN: -0.0500, yInM: -0.0501, poutN: 0.0023, poutM: 0.0042, part: 'lower', uFrac: 0.66 },
    { xN: 0.0176, xM: 0.0208, yVermN: -0.0518, yVermM: -0.0524, zVermN: 0.1132, zVermM: 0.1150, yInN: -0.0497, yInM: -0.0493, poutN: 0.0012, poutM: 0.0022, part: 'lower', uFrac: 0.90 },
    // j=4: มุมปาก (Oral Commissure)
    { xN: 0.0202, xM: 0.0242, yVermN: -0.0495, yVermM: -0.0482, zVermN: 0.1104, zVermM: 0.1116, yInN: -0.0495, yInM: -0.0482, poutN: 0.0002, poutM: 0.0004, part: 'corner', uFrac: 1.0 },
    // j=5..8: ริมฝีปากบนจากมุมปากเข้าสู่ยอดกระจับ (j=7) และร่องกลางกระจับ Cupid's Bow (j=8, x=0)
    { xN: 0.0174, xM: 0.0206, yVermN: -0.0468, yVermM: -0.0442, zVermN: 0.1136, zVermM: 0.1156, yInN: -0.0491, yInM: -0.0479, poutN: 0.0012, poutM: 0.0024, part: 'upper', uFrac: 0.88 },
    { xN: 0.0122, xM: 0.0146, yVermN: -0.0436, yVermM: -0.0402, zVermN: 0.1174, zVermM: 0.1198, yInN: -0.0487, yInM: -0.0478, poutN: 0.0023, poutM: 0.0044, part: 'upper', uFrac: 0.62 },
    { xN: 0.0056, xM: 0.0066, yVermN: -0.0416, yVermM: -0.0384, zVermN: 0.1202, zVermM: 0.1232, yInN: -0.0486, yInM: -0.0480, poutN: 0.0030, poutM: 0.0054, part: 'upper', uFrac: 0.28 },
    { xN: 0.0000, xM: 0.0000, yVermN: -0.0430, yVermM: -0.0406, zVermN: 0.1204, zVermM: 0.1234, yInN: -0.0489, yInM: -0.0485, poutN: 0.0033, poutM: 0.0058, part: 'upper', uFrac: 0.0 }
  ];

  const mouthRings = [mouthOuterLoop];
  for (let r = 1; r <= 4; r++) {
    const ring = new Int32Array(9);
    for (let j = 0; j < 9; j++) {
      const sp = lipSpecs[j];
      let mN, mM, lZone;
      if (r === 1) {
        // วงที่ 1: ขอบริมฝีปาก (Vermilion Border — เส้นแบ่งสีลิปสติกคมชัด lipZone = 0.50)
        mN = [sp.xN, sp.yVermN, sp.zVermN];
        mM = [sp.xM, sp.yVermM, sp.zVermM];
        lZone = 0.50;
      } else if (r === 2) {
        // วงที่ 2: สันเนื้อริมฝีปากอวบอิ่ม 3 มิติ (Plump Vermilion Cushion, lipZone = 1.0)
        mN = [
          sp.xN * 0.96,
          THREE.MathUtils.lerp(sp.yVermN, sp.yInN, 0.52),
          sp.zVermN + sp.poutN
        ];
        mM = [
          sp.xM * 0.96,
          THREE.MathUtils.lerp(sp.yVermM, sp.yInM, 0.52),
          sp.zVermM + sp.poutM
        ];
        lZone = 1.0;
      } else if (r === 3) {
        // วงที่ 3: ขอบริมฝีปากด้านใน (Inner Wet-Dry Margin — แง้มรับโพรงปากอย่างเป็นธรรมชาติ)
        mN = [sp.xN * 0.90, sp.yInN, sp.zVermN - 0.0016];
        mM = [sp.xM * 0.90, sp.yInM, sp.zVermM - 0.0014];
        lZone = 1.0;
      } else {
        // วงที่ 4: คอโพรงปากด้านในลึก -11.5 มม. หดเข้าศูนย์กลางช่องปากเล็กน้อยให้ Normal ชี้ออก +Z 100% และเชื่อมโพรงปาก/ฟัน/ลิ้นสนิท
        mN = [sp.xN * 0.80, THREE.MathUtils.lerp(sp.yInN, -0.0496, 0.30), sp.zVermN - 0.0115];
        mM = [sp.xM * 0.80, THREE.MathUtils.lerp(sp.yInM, -0.0492, 0.30), sp.zVermM - 0.0125];
        lZone = 1.0;
      }
      if (j === 0 || j === 8) {
        mN[0] = 0.0;
        mM[0] = 0.0;
      }
      ring[j] = addVertex(mN, mM, 1.0, lZone, 0.0, {
        kind: 'mouth',
        ring: r,
        j,
        part: sp.part,
        uFrac: sp.uFrac
      });
    }
    mouthRings.push(ring);
  }

  for (let r = 0; r < 4; r++) {
    for (let j = 0; j < 8; j++) {
      addQuad(mouthRings[r][j], mouthRings[r][j + 1], mouthRings[r + 1][j + 1], mouthRings[r + 1][j]);
    }
  }
  // เส้นพับขอบริมฝีปาก (Vermilion Border Crease) ให้กระจับปากและขอบลิปสติกคมสวยไม่เลอะออกนอกขอบปาก
  for (let j = 0; j < 8; j++) {
    creaseEdges.push([mouthRings[1][j], mouthRings[1][j + 1], 1.35]);
  }

  // 6. สร้างชุด Expression Control Cages บนโครงสร้างจุดยอดเดียวกันเป๊ะ
  const vCount = (normVerts.length / 3) | 0;
  const cloneBase = () => new Float32Array(normVerts);

  const blinkCage = cloneBase();
  const smileCage = cloneBase();
  const smirkRightCage = cloneBase();
  const smirkLeftCage = cloneBase();
  const shyCage = cloneBase();
  const angryCage = cloneBase();
  const openMouthCage = cloneBase();

  // ตารางจับคู่จุดบน-ล่างของวงรอบดวงตาเมื่อหลับตาสนิท (k=1 หัวตา, k=7 หางตา):
  // คู่ตรงข้ามแนวตั้ง: (0 <-> 2), (11 <-> 3), (10 <-> 4), (9 <-> 5), (8 <-> 6)
  const eyeOppIndex = { 0: 2, 2: 0, 11: 3, 3: 11, 10: 4, 4: 10, 9: 5, 5: 9, 8: 6, 6: 8 };

  for (let v = 0; v < vCount; v++) {
    const i3 = v * 3;
    const bx = normVerts[i3];
    const by = normVerts[i3 + 1];
    const bz = normVerts[i3 + 2];
    const tag = meta[v];
    if (!tag) continue;

    // 6A. กระพริบตาสนิท 100% (blinkL / blinkR): เปลือกตาบนกวาดลงมาประกบเปลือกตาล่างตามแนวโค้งลูกตาโดยไม่ทะลุกระจกตา
    if (tag.kind === 'eye' && tag.ring >= 1 && tag.ring <= 3 && eyeOppIndex[tag.k] !== undefined) {
      const oppV = eyeRings[tag.ring][eyeOppIndex[tag.k]];
      const oy = normVerts[oppV * 3 + 1];
      const isUpper = tag.part === 'upper';
      // แนวเส้นปิดตาโค้งรับขอบตาล่าง (เปลือกตาบนลงมา 80%, เปลือกตาล่างขยับรับขึ้น 20%)
      const meetY = isUpper ? THREE.MathUtils.lerp(by, oy, 0.80) : THREE.MathUtils.lerp(oy, by, 0.80);
      const foldWeight = tag.ring === 1 ? 0.52 : 1.0;
      const targetY = THREE.MathUtils.lerp(by, meetY, foldWeight);
      const zBallAtClose = evalEyeballSurfaceZ(bx, targetY);
      // ดันโค้งหน้ากระจกตาเผื่อการหดตัวของ Catmull-Clark เพื่อไม่ให้ลูกตาทะลุเปลือกตาทุกค่าตัวแปร 0..1
      const zClear = tag.ring === 2 ? 0.0046 : (tag.ring === 3 ? 0.0028 : 0.0032);
      blinkCage[i3 + 1] = targetY;
      blinkCage[i3 + 2] = Math.max(bz, zBallAtClose + zClear);
    }

    // 6B. ยิ้มสดใสอ่อนโยน (smile) & ยิ้มมุมปากยั่วเย้า (smirk ขวาเด่นกว่าซ้าย)
    if (tag.kind === 'mouth') {
      const uF = tag.uFrac;
      // Smile: ยกมุมปากขึ้น-กว้างออกเล็กน้อย เปิดริมฝีปากเห็นฟันขาวนวลเล็กน้อย
      const cornerW = Math.pow(uF, 1.35);
      smileCage[i3] = bx === 0 ? 0.0 : bx + 0.0034 * cornerW;
      smileCage[i3 + 1] = by + 0.0042 * cornerW + (tag.part === 'upper' && tag.ring >= 2 ? 0.0008 * (1 - uF) : 0.0)
        - (tag.part === 'lower' && tag.ring >= 2 ? 0.0010 * (1 - uF) : 0.0);
      smileCage[i3 + 2] = bz - 0.0020 * cornerW;

      // Smirk (Asymmetric): ฝั่งขวายกมุมปากเฉี่ยวชัดเจน ฝั่งซ้ายยกน้อยกว่าแบบสาวมั่นขี้เล่น
      smirkRightCage[i3] = bx + 0.0042 * cornerW;
      smirkRightCage[i3 + 1] = by + 0.0054 * cornerW + (tag.part === 'upper' ? 0.0008 * uF : 0.0);
      smirkRightCage[i3 + 2] = bz - 0.0024 * cornerW;

      smirkLeftCage[i3] = bx + 0.0010 * cornerW;
      smirkLeftCage[i3 + 1] = by + 0.0012 * cornerW;
      smirkLeftCage[i3 + 2] = bz - 0.0006 * cornerW;

      // Shy (เขิน/เม้มปาก): หดมุมปากแคบลงเล็กน้อยและเม้มริมฝีปากแนบชิดนุ่มนวล
      const centerW = 1.0 - 0.65 * uF;
      const closeY = -0.0495;
      shyCage[i3] = bx === 0 ? 0.0 : bx - 0.0024 * cornerW;
      shyCage[i3 + 1] = tag.ring >= 2
        ? THREE.MathUtils.lerp(by, closeY, 0.55 * centerW)
        : by - 0.0008 * cornerW;
      shyCage[i3 + 2] = bz - (tag.ring >= 2 ? 0.0012 * centerW : 0.0004);

      // Angry (โกรธ/ตึงริมฝีปาก)
      angryCage[i3 + 1] = by - 0.0014 * cornerW + (tag.part === 'upper' && tag.ring <= 2 ? 0.0008 * (1 - uF) : 0.0);

      // OpenMouth (อ้าปากพูด/ประหลาดใจ): ขากรรไกรล่างและริมฝีปากล่างเปิดลงเป็นวงรีธรรมชาติรับฟันล่างและลิ้น 3 มิติ
      const openEnv = 1.0 - 0.72 * Math.pow(uF, 1.8);
      if (tag.part === 'lower') {
        openMouthCage[i3] = bx === 0 ? 0.0 : bx - 0.0014 * cornerW;
        openMouthCage[i3 + 1] = by - 0.0086 * openEnv - 0.0015 * (1.0 - openEnv);
        openMouthCage[i3 + 2] = bz - 0.0018 * openEnv;
      } else if (tag.part === 'upper') {
        openMouthCage[i3] = bx === 0 ? 0.0 : bx - 0.0014 * cornerW;
        openMouthCage[i3 + 1] = by + 0.0018 * openEnv;
        openMouthCage[i3 + 2] = bz + 0.0005 * openEnv;
      } else {
        openMouthCage[i3] = bx - 0.0016;
        openMouthCage[i3 + 1] = by - 0.0022;
      }
    }

    // ขยับโหนกแก้ม คิ้ว และคางสัมพันธ์กับสีหน้าอย่างสมจริง
    if (tag.kind === 'grid') {
      const { iv, iu } = tag;
      // ยิ้ม -> แก้มส้มยกขึ้นเล็กน้อย (Duchenne Cheek Lift)
      if (iv >= 4 && iv <= 8 && iu >= 2 && iu <= 5) {
        const wCheek = Math.exp(-Math.pow((iv - 5.5) / 1.8, 2)) * Math.exp(-Math.pow((iu - 3.2) / 1.5, 2));
        smileCage[i3 + 1] += 0.0024 * wCheek;
        smileCage[i3 + 2] += 0.0016 * wCheek;
        smirkRightCage[i3 + 1] += 0.0028 * wCheek;
        smirkRightCage[i3 + 2] += 0.0018 * wCheek;
        shyCage[i3 + 2] += 0.0010 * wCheek;
      }
      // ขมวดคิ้ว (angry) vs เลิกหัวคิ้วอ้อนวอน/เขิน (shy)
      if (iv === 2 && iu <= 5) {
        const innerBrowW = Math.exp(-Math.pow(iu / 2.6, 2));
        angryCage[i3] = bx === 0 ? 0.0 : bx - 0.0018 * innerBrowW;
        angryCage[i3 + 1] = by - 0.0038 * innerBrowW;
        angryCage[i3 + 2] = bz + 0.0014 * innerBrowW;

        shyCage[i3 + 1] = by + 0.0022 * innerBrowW - 0.0012 * (1.0 - innerBrowW);
      }
      // ขากรรไกรล่างและปลายคางเลื่อนลงตามจังหวะอ้าปาก (iv=9, 10, 11 เฉพาะด้านหน้า iu <= 5; ลำคอ iv>=12 นิ่งสนิท 100%)
      if (iv >= 9 && iv <= 11 && iu <= 5) {
        const jawFrontW = Math.cos((iu / 6.0) * Math.PI * 0.5);
        const rowW = iv === 9 ? 0.90 : (iv === 10 ? 0.82 : 0.35);
        openMouthCage[i3 + 1] = by - 0.0078 * jawFrontW * rowW;
        openMouthCage[i3 + 2] = bz - 0.0022 * jawFrontW * rowW;
      }
    }

    // ขอบตาล่างโค้งยิ้มอ่อนโยนตอนยิ้ม และหรี่ตาเล็กน้อยตอนโกรธ/เย็นชา
    if (tag.kind === 'eye' && tag.ring <= 3 && tag.part === 'lower') {
      smileCage[i3 + 1] += 0.0012 * Math.sin(tag.uT * Math.PI);
      angryCage[i3 + 1] += 0.0014 * Math.sin(tag.uT * Math.PI);
    }
  }

  return {
    normVerts: new Float32Array(normVerts),
    maskVerts: new Float32Array(maskVerts),
    halfUvs: new Float32Array(halfUvs),
    zoneAttr: new Float32Array(zoneAttr),
    halfQuads: new Int32Array(halfQuads),
    creaseEdges,
    eyeUpperRimIndices: [eyeRings[2][1], eyeRings[2][0], eyeRings[2][11], eyeRings[2][10], eyeRings[2][9], eyeRings[2][8], eyeRings[2][7]],
    morphTargets: {
      maskForm: { array: new Float32Array(maskVerts), mode: 'symmetric' },
      blinkL: { array: blinkCage, mode: 'leftOnly' },
      blinkR: { array: blinkCage, mode: 'rightOnly' },
      smile: { array: smileCage, mode: 'symmetric' },
      smirk: { array: smirkRightCage, leftArray: smirkLeftCage, mode: 'asymmetric' },
      shy: { array: shyCage, mode: 'symmetric' },
      angry: { array: angryCage, mode: 'symmetric' },
      openMouth: { array: openMouthCage, mode: 'symmetric' }
    }
  };
}

let _cachedHeadSubdivData = null;

// สร้างข้อมูลตาข่ายหัวที่ผ่าน Catmull-Clark Subdivision 2 ระดับ (496 base quads -> 7,936 subdivided quads)
export function buildHeadSubdivisionData(bodyGeo = null) {
  if (_cachedHeadSubdivData && !bodyGeo) return _cachedHeadSubdivData;

  const neckCal = measureBodyNeckCalibration(bodyGeo);
  const halfCage = buildHalfHeadControlCage(neckCal);

  const fullCage = mirrorHalfQuadCage(
    halfCage.normVerts,
    halfCage.halfQuads,
    halfCage.halfUvs,
    {
      creaseEdges: halfCage.creaseEdges,
      attributes: {
        aZone: {
          array: halfCage.zoneAttr,
          itemSize: 3,
          sharpWithCrease: true
        }
      },
      morphTargets: halfCage.morphTargets
    }
  );

  const baseManifold = validateAllQuadManifold(fullCage.vertices, fullCage.quads);

  const subdiv = subdivideCatmullClark(
    fullCage.vertices,
    fullCage.quads,
    fullCage.uvs,
    2,
    fullCage.creaseEdges,
    {
      morphTargets: fullCage.morphTargets,
      attributes: fullCage.attributes,
      midlineFlags: fullCage.midlineFlags,
      computeMorphNormals: true
    }
  );

  // ล็อกพิกัดและ Normal ของวงรอบฐานคอล่างสุดหลัง Subdivision ให้แนบสนิท 0.00 มม. กับลำคอของ bodySkinnedMesh
  const baseV = subdiv.vertices;
  const maskV = subdiv.morphTargets.maskForm;
  const zoneArr = subdiv.attributes.aZone.array;
  const nrmBase = subdiv.normals;
  const ptTmp = [0, 0, 0];

  for (let i = 0; i < subdiv.vertexCount; i++) {
    const nZone = zoneArr[i * 3 + 2];
    if (nZone > 0.76) {
      if (nZone > 0.78) zoneArr[i * 3] = 0.0;
      const lockW = smoothstep01((nZone - 0.76) / 0.16);
      const i3 = i * 3;

      // มุมรอบแกนลำคอของจุดยอดปัจจุบัน
      const curWxN = baseV[i3] * HEAD_SCALE_NORM;
      const curWzN = baseV[i3 + 2] * HEAD_SCALE_NORM;
      const az = Math.atan2(curWxN, curWzN - neckCal.zCenter);
      const curBindYN = clamp(
        1.4285 + (0.018 + (1.0 - HEAD_SCALE_NORM) * 0.120) + baseV[i3 + 1] * HEAD_SCALE_NORM,
        HEAD_LANDMARKS.neckBindSeamY,
        HEAD_LANDMARKS.neckBindSeamY + 0.022
      );

      const rExactN = solveNeckRadiusAtAngle(az, curBindYN, neckCal.zCenter) * neckCal.radScaleNorm;
      const wxN = subdiv.midlineFlags[i] ? 0.0 : Math.sin(az) * rExactN;
      const wzN = neckCal.zCenter + Math.cos(az) * rExactN;
      neckWorldBindToHeadLocal(wxN, curBindYN, wzN, false, ptTmp);

      const dxN = (ptTmp[0] - baseV[i3]) * lockW;
      const dyN = (ptTmp[1] - baseV[i3 + 1]) * lockW;
      const dzN = (ptTmp[2] - baseV[i3 + 2]) * lockW;
      baseV[i3] += dxN;
      baseV[i3 + 1] += dyN;
      baseV[i3 + 2] += dzN;

      // ขยับ Morph Targets อารมณ์ตามฐานคอเพื่อไม่ให้คอยืดหรือแยกตอนทำสีหน้า (0.00 มม. ตลอดเวลา)
      for (const mKey of HEAD_MORPH_ORDER) {
        if (mKey === 'maskForm') continue;
        const mArr = subdiv.morphTargets[mKey];
        mArr[i3] += dxN;
        mArr[i3 + 1] += dyN;
        mArr[i3 + 2] += dzN;
      }

      // ล็อกฐานคอร่างหน้ากากเข้ากับลำคอร่างหน้ากากของ bodySkinnedMesh เช่นเดียวกัน
      const rExactM = solveNeckRadiusAtAngle(az, curBindYN, neckCal.zCenter) * neckCal.radScaleMask;
      const wxM = subdiv.midlineFlags[i] ? 0.0 : Math.sin(az) * rExactM;
      const wzM = neckCal.zCenter + Math.cos(az) * rExactM;
      neckWorldBindToHeadLocal(wxM, curBindYN, wzM, true, ptTmp);
      maskV[i3] = THREE.MathUtils.lerp(maskV[i3], ptTmp[0], lockW);
      maskV[i3 + 1] = THREE.MathUtils.lerp(maskV[i3 + 1], ptTmp[1], lockW);
      maskV[i3 + 2] = THREE.MathUtils.lerp(maskV[i3 + 2], ptTmp[2], lockW);

      // เกลี่ย Vertex Normal ที่ฐานคอให้ตรงกับ Analytical Normal ของทรงกระบอกคอ dNeck ไร้รอยเงาตัด
      const eps = 1e-4;
      const gx = evalBodyNeckSDF(Math.abs(wxN) + eps, curBindYN, wzN) - evalBodyNeckSDF(Math.max(0, Math.abs(wxN) - eps), curBindYN, wzN);
      const gy = evalBodyNeckSDF(Math.abs(wxN), curBindYN + eps, wzN) - evalBodyNeckSDF(Math.abs(wxN), curBindYN - eps, wzN);
      const gz = evalBodyNeckSDF(Math.abs(wxN), curBindYN, wzN + eps) - evalBodyNeckSDF(Math.abs(wxN), curBindYN, wzN - eps);
      const sx = subdiv.midlineFlags[i] ? 0.0 : (wxN < 0 ? -Math.abs(gx) : Math.abs(gx));
      const gLen = Math.hypot(sx, gy, gz) || 1.0;
      const tnx = sx / gLen, tny = gy / gLen, tnz = gz / gLen;

      const allNormArrays = [nrmBase, ...HEAD_MORPH_ORDER.map((k) => subdiv.morphNormals[k])];
      for (const nArr of allNormArrays) {
        if (!nArr) continue;
        const bx = THREE.MathUtils.lerp(nArr[i3], tnx, lockW);
        const by = THREE.MathUtils.lerp(nArr[i3 + 1], tny, lockW);
        const bz = THREE.MathUtils.lerp(nArr[i3 + 2], tnz, lockW);
        const l = Math.hypot(bx, by, bz) || 1.0;
        nArr[i3] = bx / l;
        nArr[i3 + 1] = by / l;
        nArr[i3 + 2] = bz / l;
      }
    }
  }

  // สร้างตารางค้นหาระยะผิวกะโหลกศีรษะแบบรวดเร็ว (Spherical Direction Map 96 x 64) เพื่อให้ทรงผมและเปลือกหน้ากากแนบกะโหลกใหม่ 100%
  const craniumLookupNorm = buildSphericalCraniumMap(baseV, subdiv.quads);
  const craniumLookupMask = buildSphericalCraniumMap(maskV, subdiv.quads);

  const result = {
    halfCage,
    fullCage,
    baseManifold,
    subdiv,
    neckCal,
    craniumLookupNorm,
    craniumLookupMask
  };
  _cachedHeadSubdivData = result;
  return result;
}

// สร้างแผนที่ระยะรัศมีเชิงทรงกลมจากจุดศูนย์กลางกะโหลก (0, 0.008, 0) สำหรับวางทรงผมและ Cranial Mask Shell แนบสนิทไร้ช่องโหว่
function buildSphericalCraniumMap(verts, quads) {
  const NAZ = 96;
  const NEL = 64;
  const gridR = new Float32Array(NAZ * NEL);
  const gridW = new Float32Array(NAZ * NEL);
  const cy = 0.006;

  const vCount = (verts.length / 3) | 0;
  for (let i = 0; i < vCount; i++) {
    const x = verts[i * 3];
    const y = verts[i * 3 + 1] - cy;
    const z = verts[i * 3 + 2];
    const r = Math.hypot(x, y, z);
    if (r < 0.030) continue;
    const az = Math.atan2(x, z); // [-pi, pi]
    const el = Math.asin(clamp(y / r, -1.0, 1.0)); // [-pi/2, pi/2]

    const u = ((az + Math.PI) / (Math.PI * 2)) * NAZ;
    const v = ((el + Math.PI * 0.5) / Math.PI) * (NEL - 1);
    const iu0 = Math.floor(u) % NAZ;
    const iv0 = clamp(Math.floor(v), 0, NEL - 1);

    for (let dv = -1; dv <= 1; dv++) {
      const iv = clamp(iv0 + dv, 0, NEL - 1);
      for (let du = -1; du <= 1; du++) {
        const iu = (iu0 + du + NAZ) % NAZ;
        const w = (du === 0 && dv === 0) ? 1.0 : 0.35;
        const idx = iv * NAZ + iu;
        // เก็บค่าผิวนอกสุดในแต่ละทิศทางเพื่อไม่ให้ผมจมทะลุโหนกแก้ม สันคิ้ว หรือหน้าผาก
        if (gridW[idx] === 0 || r > gridR[idx]) {
          gridR[idx] = r;
        }
        gridW[idx] += w;
      }
    }
  }

  // เติมช่องว่างและเกลี่ยให้เรียบต่อเนื่องระดับ C1/C2 ไม่เกิดรอยหยักบนหมวกผม
  const filled = new Float32Array(gridR);
  for (let pass = 0; pass < 6; pass++) {
    for (let iv = 0; iv < NEL; iv++) {
      for (let iu = 0; iu < NAZ; iu++) {
        const idx = iv * NAZ + iu;
        const prevU = iv * NAZ + ((iu - 1 + NAZ) % NAZ);
        const nextU = iv * NAZ + ((iu + 1) % NAZ);
        const prevV = Math.max(0, iv - 1) * NAZ + iu;
        const nextV = Math.min(NEL - 1, iv + 1) * NAZ + iu;
        if (filled[idx] < 0.020) {
          let sum = 0, cnt = 0;
          for (const nb of [prevU, nextU, prevV, nextV]) {
            if (filled[nb] > 0.020) { sum += filled[nb]; cnt++; }
          }
          if (cnt > 0) filled[idx] = sum / cnt;
          else filled[idx] = 0.112;
        } else if (pass >= 2) {
          // เกลี่ยนุ่มนวลโดยไม่ยุบต่ำกว่าผิวจริงเกิน 0.3 มม.
          const avg = 0.40 * filled[idx] + 0.15 * (filled[prevU] + filled[nextU] + filled[prevV] + filled[nextV]);
          filled[idx] = Math.max(gridR[idx] - 0.0003, avg);
        }
      }
    }
  }

  return { grid: filled, NAZ, NEL, cy };
}

// ประเมินพิกัดผิวกะโหลกและใบหน้า SubD ตามทิศทาง (nx, ny, nz) พร้อมระยะยกตัว (radius - 0.128)
export function evalSubdivCraniumSurface(nx, ny, nz, radius, outVec, isMask = false, includeNose = false) {
  const data = buildHeadSubdivisionData();
  const map = isMask ? data.craniumLookupMask : data.craniumLookupNorm;
  const len = Math.hypot(nx, ny, nz) || 1.0;
  const dx = nx / len, dy = ny / len, dz = nz / len;

  const az = Math.atan2(dx, dz);
  const el = Math.asin(clamp(dy, -1.0, 1.0));
  const fu = (((az + Math.PI) / (Math.PI * 2)) * map.NAZ + map.NAZ) % map.NAZ;
  const fv = clamp(((el + Math.PI * 0.5) / Math.PI) * (map.NEL - 1), 0.0, map.NEL - 1.001);

  const iu0 = Math.floor(fu) % map.NAZ;
  const iu1 = (iu0 + 1) % map.NAZ;
  const iv0 = Math.floor(fv);
  const iv1 = Math.min(map.NEL - 1, iv0 + 1);
  const tu = fu - Math.floor(fu);
  const tv = fv - iv0;

  const r00 = map.grid[iv0 * map.NAZ + iu0];
  const r10 = map.grid[iv0 * map.NAZ + iu1];
  const r01 = map.grid[iv1 * map.NAZ + iu0];
  const r11 = map.grid[iv1 * map.NAZ + iu1];
  let rSurf = THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(r00, r10, tu),
    THREE.MathUtils.lerp(r01, r11, tu),
    tv
  );

  // หากไม่ต้องการความโด่งของสันจมูก (เช่น ตอนวางหน้าม้าหรือปอยผม) ให้ลดยอดจมูกออกอย่างนุ่มนวล
  if (!includeNose && dz > 0.65 && Math.abs(dx) < 0.24 && dy < 0.16 && dy > -0.32) {
    const noseSuppress = Math.exp(-Math.pow(dx / 0.14, 2)) * Math.exp(-Math.pow((dy + 0.12) / 0.14, 2));
    rSurf -= 0.014 * noseSuppress;
  }

  const shellOffset = radius - 0.128;
  const rTotal = Math.max(0.025, rSurf + shellOffset);
  outVec.set(dx * rTotal, map.cy + dy * rTotal, dz * rTotal);
  return outVec;
}

// ประเมินความลึกผิวใบหน้า Z ณ พิกัด (x, y) สำหรับจัดวางโพรงปาก ฟัน และอุปกรณ์บนใบหน้า
export function evalSubdivFaceZ(x, y, morph = 0.0) {
  const rGuess = 0.124;
  const xy2 = x * x + (y - 0.006) * (y - 0.006);
  const dz = Math.sqrt(Math.max(0.01, rGuess * rGuess - xy2));
  const vN = new THREE.Vector3();
  const vM = new THREE.Vector3();
  evalSubdivCraniumSurface(x, y - 0.006, dz, 0.128, vN, false, true);
  evalSubdivCraniumSurface(x, y - 0.006, dz, 0.128, vM, true, true);
  return THREE.MathUtils.lerp(vN.z, vM.z, morph);
}

// สร้าง BufferGeometry ส่วนหัวและใบหน้า Catmull-Clark Subdivision พร้อม Morph Targets แบบ Relative Delta ครบทั้ง 8 ช่อง
export function createSubdividedHeadGeometry(radius = 0.128, opts = {}) {
  const data = buildHeadSubdivisionData(opts.bodyGeo || null);
  const { subdiv } = data;
  const scaleFactor = radius / 0.128;

  const scaleCopy = (arr) => {
    if (Math.abs(scaleFactor - 1.0) < 1e-6) return new Float32Array(arr);
    const out = new Float32Array(arr.length);
    for (let i = 0; i < arr.length; i++) out[i] = arr[i] * scaleFactor;
    return out;
  };

  const makeDelta = (targetArr, baseArr, s = 1.0) => {
    const out = new Float32Array(baseArr.length);
    for (let i = 0; i < baseArr.length; i++) {
      out[i] = (targetArr[i] - baseArr[i]) * s;
    }
    return out;
  };

  const basePosScaled = scaleCopy(subdiv.vertices);
  const baseNormCopy = new Float32Array(subdiv.normals);

  const geo = new THREE.BufferGeometry();
  geo.morphTargetsRelative = true;
  geo.setAttribute('position', new THREE.BufferAttribute(basePosScaled, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(baseNormCopy, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(subdiv.uvs), 2));
  geo.setAttribute('aZone', new THREE.BufferAttribute(new Float32Array(subdiv.attributes.aZone.array), 3));
  geo.setIndex(new THREE.BufferAttribute(subdiv.indices, 1));

  geo.morphAttributes.position = HEAD_MORPH_ORDER.map(
    (mKey) => new THREE.BufferAttribute(makeDelta(subdiv.morphTargets[mKey], subdiv.vertices, scaleFactor), 3)
  );
  geo.morphAttributes.normal = HEAD_MORPH_ORDER.map(
    (mKey) => new THREE.BufferAttribute(makeDelta(subdiv.morphNormals[mKey] || subdiv.normals, subdiv.normals, 1.0), 3)
  );

  geo.userData.morphIndex = HEAD_MORPH_INDEX;
  geo.userData.quadCount = subdiv.quadCount;
  geo.userData.vertexCount = subdiv.vertexCount;
  geo.userData.signedVolume = subdiv.signedVolume;
  geo.userData.outwardRatio = subdiv.outwardRatio;
  return geo;
}

// === แถบขนตา 3 มิติ (3D Eyelash Strips) โค้งแนบขอบเปลือกตาบนและพับลงตามจังหวะกระพริบตาจริง 100% ===
export function create3DEyelashStripMesh(side, lashMat) {
  const data = buildHeadSubdivisionData();
  const { halfCage, fullCage, subdiv } = data;
  // จุดยอดต้นฉบับบน Control Cage (0..numV-1) คงดัชนีเดิมหลังผ่าน Catmull-Clark Subdivision ทั้ง 2 ระดับ!
  const rightRimIndices = halfCage.eyeUpperRimIndices; // 7 จุดเรียงจากหัวตา (k=1) -> กลางตา (k=10) -> หางตา (k=7)
  const rimIndices = rightRimIndices.map((vIdx) => (side > 0 ? vIdx : fullCage.mirrorIdx[vIdx]));

  const baseHead = subdiv.vertices;
  const maskHead = subdiv.morphTargets.maskForm;
  const blinkHead = side > 0 ? subdiv.morphTargets.blinkR : subdiv.morphTargets.blinkL;

  const extractCurve = (arr) => {
    const pts = rimIndices.map((idx) => new THREE.Vector3(arr[idx * 3], arr[idx * 3 + 1], arr[idx * 3 + 2]));
    return new THREE.CatmullRomCurve3(pts);
  };

  const curveNorm = extractCurve(baseHead);
  const curveMask = extractCurve(maskHead);
  const curveBlink = extractCurve(blinkHead);

  const uSegs = 36;
  const vSegs = 4;
  const vertCount = (uSegs + 1) * (vSegs + 1);
  const posNorm = new Float32Array(vertCount * 3);
  const posMask = new Float32Array(vertCount * 3);
  const posBlink = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const alphas = new Float32Array(vertCount);
  const indices = [];

  const sampleLashArray = (curve, outArr, isBlink, isMaskForm) => {
    const p = new THREE.Vector3();
    let ptr = 0;
    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 = หัวตา -> 1 = หางตา
      curve.getPointAt(u, p);

      // ความยาวขนตาไล่ระดับจากสั้นช่วงหัวตา -> ยาวงอนช่วงกลาง-ปลายตา (ร่างหน้ากากขนตาหนาเฉี่ยวยาวขึ้น)
      const archEnv = Math.sin(Math.pow(u, 0.78) * Math.PI);
      const outerWing = smoothstep01((u - 0.58) / 0.42);
      const lashLen = (isMaskForm ? 0.0046 : 0.0033) * (0.22 + 0.78 * archEnv) + (isMaskForm ? 0.0018 : 0.0006) * outerWing;

      // พุ่งออกจากโคนเปลือกตา: ลืมตา = งอนช้อนขึ้นด้านหน้า, หลับตา = พับชี้ลงแนบแก้มสมจริง
      const fanOutX = side * (u - 0.36) * (isMaskForm ? 0.0022 : 0.0014);
      const tipDY = isBlink
        ? -lashLen * 0.78
        : lashLen * (isMaskForm ? 0.42 : 0.30) + (isMaskForm ? 0.0012 : 0.0003) * outerWing;
      const tipDZ = isBlink
        ? lashLen * 0.62
        : lashLen * 0.92;

      for (let iv = 0; iv <= vSegs; iv++) {
        const v = iv / vSegs; // 0 = โคนขนตาฝังแนบขอบเปลือกตา -> 1 = ปลายขนตางอนเรียว
        const curl = v * v;
        const rootTuckZ = -0.00025 * (1.0 - smoothstep01(v / 0.30));
        // หยักซี่ขนตาละเอียดแบบ Feathered Clusters
        const cluster = 1.0 + 0.18 * Math.sin(u * Math.PI * 22.0) * v;

        outArr[ptr++] = p.x + fanOutX * v * cluster;
        outArr[ptr++] = p.y + (isBlink ? (-lashLen * 0.85 * v + 0.0007 * curl) : (-0.0005 * v + tipDY * curl)) * cluster;
        outArr[ptr++] = p.z + rootTuckZ + tipDZ * Math.pow(v, 0.88) * cluster;
      }
    }
  };

  sampleLashArray(curveNorm, posNorm, false, false);
  sampleLashArray(curveMask, posMask, false, true);
  sampleLashArray(curveBlink, posBlink, true, false);

  let p2 = 0, pa = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    const strandComb = 0.55 + 0.45 * Math.cos(u * Math.PI * 26.0);
    for (let iv = 0; iv <= vSegs; iv++) {
      const v = iv / vSegs;
      uvs[p2++] = u;
      uvs[p2++] = v;
      // ทึบที่โคนขนตา (Eyeliner root band) และเรียวจางเป็นเส้นขนตาที่ปลาย
      const rootBand = 1.0 - smoothstep01(v / 0.38);
      const tipFade = (1.0 - smoothstep01((v - 0.35) / 0.65)) * strandComb;
      alphas[pa++] = clamp(Math.max(rootBand, tipFade * 0.92), 0.0, 1.0);
    }
  }

  const st = vSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let iv = 0; iv < vSegs; iv++) {
      const a = iu * st + iv, b = a + 1, c = a + st, d = c + 1;
      if (side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.morphTargetsRelative = true;
  geo.setAttribute('position', new THREE.BufferAttribute(posNorm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aLashAlpha', new THREE.BufferAttribute(alphas, 1));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const maskNormGeo = new THREE.BufferGeometry();
  maskNormGeo.setAttribute('position', new THREE.BufferAttribute(posMask, 3));
  maskNormGeo.setIndex(indices);
  maskNormGeo.computeVertexNormals();

  const blinkNormGeo = new THREE.BufferGeometry();
  blinkNormGeo.setAttribute('position', new THREE.BufferAttribute(posBlink, 3));
  blinkNormGeo.setIndex(indices);
  blinkNormGeo.computeVertexNormals();

  const makeLashDelta = (targetArr, baseArr) => {
    const out = new Float32Array(baseArr.length);
    for (let i = 0; i < baseArr.length; i++) out[i] = targetArr[i] - baseArr[i];
    return out;
  };
  const baseNrmArr = geo.getAttribute('normal').array;
  const maskNrmArr = maskNormGeo.getAttribute('normal').array;
  const blinkNrmArr = blinkNormGeo.getAttribute('normal').array;

  // Morph [0] = maskForm delta, Morph [1] = blink delta (0..1)
  geo.morphAttributes.position = [
    new THREE.BufferAttribute(makeLashDelta(posMask, posNorm), 3),
    new THREE.BufferAttribute(makeLashDelta(posBlink, posNorm), 3)
  ];
  geo.morphAttributes.normal = [
    new THREE.BufferAttribute(makeLashDelta(maskNrmArr, baseNrmArr), 3),
    new THREE.BufferAttribute(makeLashDelta(blinkNrmArr, baseNrmArr), 3)
  ];

  const mesh = new THREE.Mesh(geo, lashMat);
  mesh.morphTargetInfluences = [0, 0];
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 4;
  return mesh;
}

export function createEyelashMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0e0a0b,
    roughness: 0.42,
    metalness: 0.05,
    transparent: true,
    depthWrite: true,
    alphaTest: 0.18,
    side: THREE.DoubleSide
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aLashAlpha;\nvarying float vLashAlpha;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLashAlpha = aLashAlpha;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLashAlpha;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vLashAlpha;');
  };
  mat.customProgramCacheKey = () => 'feathered-3d-eyelash-v1';
  return mat;
}

// === คิ้ว 3 มิติอ่อนโยนสำหรับร่างปกติ (morph = 0 เท่านั้น; ซ่อนสนิท 100% ในร่างหน้ากาก) ===
export function createMorphingEyebrowGroup(side, browMat) {
  const group = new THREE.Group();
  // วางศูนย์หมุนที่กึ่งกลางคิ้วแต่ละข้างเพื่อให้ applyExpression หมุนขมวดคิ้ว/เลิกคิ้วได้อย่างเป็นธรรมชาติในร่างปกติ
  const pivotX = side * 0.0345;
  const pivotY = 0.0375;
  const pivotZ = 0.1185;
  group.position.set(pivotX, pivotY, pivotZ);

  const uSegs = 28;
  const rSegs = 12;
  const vertCount = (uSegs + 1) * (rSegs + 1);
  const posNorm = new Float32Array(vertCount * 3);
  const indices = [];

  const pts = [];
  const steps = 9;
  const vSurf = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = หัวคิ้วด้านใน -> 1 = หางคิ้วด้านนอก
    const xWorld = side * THREE.MathUtils.lerp(0.0165, 0.0518, t);
    // ร่างปกติ: ทรงคิ้วตรงโค้งนุ่มอ่อนโยนสไตล์เอเชีย (Soft Gentle Straight-Arch Brow)
    const softArch = Math.sin(Math.pow(t, 0.85) * Math.PI);
    const yWorld = 0.0352 + 0.0026 * softArch - 0.0012 * Math.pow(Math.max(0, t - 0.65) / 0.35, 1.5);

    evalSubdivCraniumSurface(xWorld, yWorld - 0.006, 0.120, 0.1288, vSurf, false, false);
    pts.push(new THREE.Vector3(xWorld - pivotX, yWorld - pivotY, vSurf.z - pivotZ));
  }

  const curve = new THREE.CatmullRomCurve3(pts);
  const p = new THREE.Vector3();
  const tang = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const outN = new THREE.Vector3();
  const biN = new THREE.Vector3();

  let ptr = 0;
  for (let iu = 0; iu <= uSegs; iu++) {
    const u = iu / uSegs;
    curve.getPointAt(u, p);
    curve.getTangentAt(u, tang).normalize();
    outN.set(p.x + pivotX, 0.15, p.z + pivotZ).normalize();
    biN.crossVectors(tang, outN).normalize();
    if (biN.dot(upRef) < 0) biN.negate();

    // หัวคิ้วมน กลางคิ้วเต็ม หางคิ้วเรียวแหลมคมกริบ
    const headTap = smoothstep01(u / 0.16);
    const tailTap = 1.0 - smoothstep01((u - 0.56) / 0.44) * 0.88;
    const ry = 0.0024 * (0.35 + 0.65 * headTap) * tailTap;
    const rz = 0.0012 * (0.40 + 0.60 * headTap) * tailTap;

    for (let ir = 0; ir <= rSegs; ir++) {
      const a = (ir / rSegs) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      posNorm[ptr++] = p.x + biN.x * (sa * ry) + outN.x * (ca * rz);
      posNorm[ptr++] = p.y + biN.y * (sa * ry) + outN.y * (ca * rz);
      posNorm[ptr++] = p.z + biN.z * (sa * ry) + outN.z * (ca * rz);
    }
  }

  const st = rSegs + 1;
  for (let iu = 0; iu < uSegs; iu++) {
    for (let ir = 0; ir < rSegs; ir++) {
      const a = iu * st + ir, b = a + 1, c = a + st, d = c + 1;
      // บังคับ Outward CCW ทั้งซ้าย (side < 0) และขวา (side > 0) เพื่อไม่ให้คิ้วข้างขวาหันกลับด้าน
      if (side > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posNorm, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, browMat);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  group.userData.browMesh = mesh;
  group.userData.restY = pivotY;
  group.userData.restZ = pivotZ;
  return group;
}


