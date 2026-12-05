import * as THREE from 'three';

// ======================================================
// ระบบลงทะเบียนและจัดการ Anisotropic Filtering รวมศูนย์
// ======================================================
const _allProceduralTextures = [];

export function registerProceduralTexture(tex) {
  if (tex && !_allProceduralTextures.includes(tex)) {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    _allProceduralTextures.push(tex);
  }
  return tex;
}

export function updateAllTexturesAnisotropy(aniso) {
  const val = Math.max(1, Math.min(16, aniso || 1));
  for (const tex of _allProceduralTextures) {
    if (tex) {
      tex.anisotropy = val;
      tex.needsUpdate = true;
    }
  }
}

// ======================================================
// 1. ลายเสือดาวบอดี้สูท (Multi-lobed Rosettes + Micro-weave Texture, 1024x1024)
// ======================================================
export function createTileableLeopardTexture(baseHex) {
  const W = 1024;
  const H = 1024;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // พื้นผ้ายืดสีทองอำพันอุ่นไล่เฉดละเอียด
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  // ลายทอผ้ายืดระดับไมโคร (Micro-weave Elastic Mesh Pattern) เพิ่มมิติเนื้อผ้าเวลาซูมใกล้
  ctx.fillStyle = 'rgba(0, 0, 0, 0.032)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1.2);
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.024)';
  for (let x = 0; x < W; x += 4) {
    ctx.fillRect(x, 0, 1.2, H);
  }

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // วาดดอกลายเสือดาวแบบ Multi-lobed Rosettes + จุดแซมเล็กๆ ซ้ำขอบ 3x3 เพื่อให้ไร้รอยต่อรอบตัว 100%
  for (let i = 0; i < 820; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const isSmallSpot = rand() < 0.24;
    const r = isSmallSpot ? (4.2 + rand() * 4.6) : (7.8 + rand() * 9.8);
    const aspect = 0.76 + rand() * 0.30;
    const rot = rand() * Math.PI * 2;
    const lobeCount = 3 + ((rand() * 2) | 0);
    const gapAng = rand() * Math.PI * 2;

    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -45 || px > W + 45 || py < -45 || py > H + 45) continue;

        if (isSmallSpot) {
          ctx.fillStyle = '#1b0f08';
          ctx.beginPath();
          ctx.ellipse(px, py, r, r * aspect, rot, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // ใจกลางดอกสีน้ำตาลทองอำพันเข้ม
          ctx.fillStyle = '#8d511f';
          ctx.beginPath();
          ctx.ellipse(px, py, r * 0.72, r * aspect * 0.68, rot, 0, Math.PI * 2);
          ctx.fill();

          // กลีบขอบดำเข้มล้อมรอบเป็นรูปตัว C / ดอกเสือดาวแท้
          ctx.fillStyle = '#170c06';
          for (let lb = 0; lb < lobeCount; lb++) {
            const a = gapAng + 0.55 + (lb / lobeCount) * Math.PI * 1.65;
            const lx = px + Math.cos(a) * r * 0.62;
            const ly = py + Math.sin(a) * r * aspect * 0.62;
            ctx.beginPath();
            ctx.ellipse(lx, ly, r * 0.48, r * 0.30, a + Math.PI * 0.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerProceduralTexture(tex);
}

// ======================================================
// 2. ลายไม้หน้ากากโบราณ (Antique Wood Texture + Deep Bump Relief, 1024x1024)
// ======================================================
export function createAntiqueWoodTextures() {
  const W = 1024;
  const H = 1024;
  const colCanvas = document.createElement('canvas');
  colCanvas.width = W;
  colCanvas.height = H;
  const cCtx = colCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d');

  // พื้นสีน้ำตาลหม่นเก่าแบบไม้โบราณ
  const grad = cCtx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, '#5d4736');
  grad.addColorStop(0.5, '#6a523f');
  grad.addColorStop(1, '#4c392b');
  cCtx.fillStyle = grad;
  cCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // เส้นเสี้ยนไม้และร่องลึกแนวตั้งตามธรรมชาติ (400 เส้น)
  for (let i = 0; i < 400; i++) {
    const x = (i / 400) * W + (rand() - 0.5) * 6;
    const dark = rand() > 0.42;
    const width = 1.4 + rand() * 3.5;
    const sway1 = (rand() - 0.5) * 26;
    const sway2 = (rand() - 0.5) * 26;

    cCtx.strokeStyle = dark
      ? `rgba(36, 24, 16, ${0.28 + rand() * 0.34})`
      : `rgba(132, 106, 82, ${0.18 + rand() * 0.22})`;
    cCtx.lineWidth = width;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 12, H);
    cCtx.stroke();

    bCtx.strokeStyle = dark ? 'rgba(25, 25, 25, 0.58)' : 'rgba(215, 215, 215, 0.38)';
    bCtx.lineWidth = width;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 12, H);
    bCtx.stroke();
  }

  // รอยบากแกะสลักและคราบความเก่าตามขอบไม้
  for (let i = 0; i < 54; i++) {
    const gx = 60 + rand() * (W - 120);
    const gy = 40 + rand() * (H - 80);
    const len = 40 + rand() * 110;
    cCtx.strokeStyle = 'rgba(28, 18, 12, 0.56)';
    cCtx.lineWidth = 2.0 + rand() * 2.4;
    cCtx.beginPath();
    cCtx.moveTo(gx, gy);
    cCtx.lineTo(gx + (rand() - 0.5) * 14, gy + len);
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(10, 10, 10, 0.82)';
    bCtx.lineWidth = 3.0;
    bCtx.beginPath();
    bCtx.moveTo(gx, gy);
    bCtx.lineTo(gx + (rand() - 0.5) * 14, gy + len);
    bCtx.stroke();
  }

  const vignette = cCtx.createRadialGradient(W * 0.5, H * 0.5, W * 0.2, W * 0.5, H * 0.5, W * 0.55);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(24, 16, 10, 0.45)');
  cCtx.fillStyle = vignette;
  cCtx.fillRect(0, 0, W, H);

  const colorMap = new THREE.CanvasTexture(colCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  return {
    colorMap: registerProceduralTexture(colorMap),
    bumpMap: registerProceduralTexture(bumpMap)
  };
}

// ======================================================
// 3. ผิวไมโครเกรน (Skin Micro-Grain & Pores, 256x256)
// ======================================================
export function createSkinMicroGrainTexture() {
  const S = 256;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = S;
  bumpCanvas.height = S;
  const bCtx = bumpCanvas.getContext('2d');
  const bImg = bCtx.createImageData(S, S);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(S, S);

  let s = 9187;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const grid = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) grid[i] = rnd();

  for (let y = 0; y < S; y++) {
    const yp = (y + 1) % S, ym = (y + S - 1) % S;
    for (let x = 0; x < S; x++) {
      const xp = (x + 1) % S, xm = (x + S - 1) % S;
      const center = grid[y * S + x];
      const smooth = (
        center * 4 +
        grid[y * S + xp] + grid[y * S + xm] +
        grid[yp * S + x] + grid[ym * S + x]
      ) / 8;
      // ลายรูขุมขนและไมโครเกรนผิวละเอียดอ่อน
      const grain = 0.62 * smooth + 0.38 * center;
      const bVal = Math.round(112 + grain * 32);
      const rVal = Math.round(226 + (1 - grain) * 26);
      const idx = (y * S + x) * 4;
      bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
      rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(16, 16);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(16, 16);

  return {
    bumpMap: registerProceduralTexture(bumpMap),
    roughnessMap: registerProceduralTexture(roughnessMap)
  };
}

// ======================================================
// 4. รอยสิวและจุดด่างดำบนใบหน้าร่างปกติ (1024x1024)
// ======================================================
export function createFacialAcneBlemishTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 24681;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function toPxX(fx) {
    return ((fx + 0.088) / 0.176) * S;
  }
  function toPxY(fy) {
    return ((0.086 - fy) / 0.192) * S;
  }

  function paintSoftSpot(fx, fy, radiusM, innerCol, midCol, aspect = 1.0, rot = 0.0) {
    const px = toPxX(fx);
    const py = toPxY(fy);
    const rPx = Math.max(2.5, (radiusM / 0.176) * S);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(1.0, aspect);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rPx);
    g.addColorStop(0.0, innerCol);
    g.addColorStop(0.45, midCol);
    g.addColorStop(1.0, 'rgba(165, 95, 88, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const activeSpots = [
    [-0.044, -0.012, 0.0026, 0.36],
    [-0.035, -0.026, 0.0021, 0.30],
    [0.041, -0.008, 0.0025, 0.35],
    [0.049, -0.023, 0.0022, 0.31],
    [-0.021, 0.038, 0.0022, 0.28],
    [0.016, 0.043, 0.0020, 0.27],
    [-0.011, -0.074, 0.0023, 0.30],
    [0.014, -0.068, 0.0019, 0.26]
  ];
  for (const [fx, fy, rad, a] of activeSpots) {
    paintSoftSpot(
      fx, fy, rad * 1.45,
      `rgba(186, 72, 70, ${(a * 0.65).toFixed(3)})`,
      `rgba(204, 98, 92, ${(a * 0.32).toFixed(3)})`
    );
    paintSoftSpot(
      fx, fy, rad * 0.62,
      `rgba(166, 56, 56, ${a.toFixed(3)})`,
      `rgba(188, 78, 74, ${(a * 0.45).toFixed(3)})`
    );
  }

  const Zones = [
    { x0: -0.058, x1: -0.024, y0: -0.038, y1: 0.003, count: 8 },
    { x0: 0.024, x1: 0.058, y0: -0.038, y1: 0.003, count: 8 },
    { x0: -0.038, x1: 0.038, y0: 0.031, y1: 0.052, count: 5 },
    { x0: -0.028, x1: 0.028, y0: -0.086, y1: -0.066, count: 4 }
  ];
  for (const z of Zones) {
    for (let i = 0; i < z.count; i++) {
      const fx = z.x0 + rnd() * (z.x1 - z.x0);
      const fy = z.y0 + rnd() * (z.y1 - z.y0);
      const rad = 0.0013 + rnd() * 0.0014;
      const isBrownish = rnd() > 0.42;
      const alpha = 0.16 + rnd() * 0.13;
      const aspect = 0.78 + rnd() * 0.36;
      const rot = rnd() * Math.PI;
      if (isBrownish) {
        paintSoftSpot(
          fx, fy, rad,
          `rgba(116, 74, 64, ${alpha.toFixed(3)})`,
          `rgba(136, 90, 78, ${(alpha * 0.48).toFixed(3)})`,
          aspect, rot
        );
      } else {
        paintSoftSpot(
          fx, fy, rad,
          `rgba(176, 84, 80, ${alpha.toFixed(3)})`,
          `rgba(192, 104, 96, ${(alpha * 0.45).toFixed(3)})`,
          aspect, rot
        );
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return registerProceduralTexture(tex);
}

// ======================================================
// 5. รอยสิวและจุดด่างดำบนแผ่นหลัง (1024x1024)
// ======================================================
export function createBackAcneScarsTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 67891;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 76; i++) {
    const isUpperBack = i < 48;
    const bx = (rnd() * 2 - 1) * (isUpperBack ? 0.132 : 0.092);
    const by = isUpperBack
      ? (1.095 + rnd() * 0.150)
      : (0.935 + rnd() * 0.160);

    const px = ((bx + 0.175) / 0.350) * S;
    const py = ((1.28 - by) / 0.380) * S;
    const rPx = 4.2 + rnd() * 6.5;
    const alpha = 0.36 + rnd() * 0.34;
    const kind = rnd();
    const aspect = 0.72 + rnd() * 0.44;
    const rot = rnd() * Math.PI;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(1.0, aspect);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rPx);
    if (kind > 0.46) {
      g.addColorStop(0.0, `rgba(98, 52, 44, ${alpha.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(128, 72, 62, ${(alpha * 0.62).toFixed(3)})`);
    } else if (kind > 0.18) {
      g.addColorStop(0.0, `rgba(154, 56, 54, ${(alpha * 0.96).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(176, 84, 78, ${(alpha * 0.56).toFixed(3)})`);
    } else {
      g.addColorStop(0.0, `rgba(138, 38, 40, ${Math.min(0.84, alpha * 1.15).toFixed(3)})`);
      g.addColorStop(0.32, `rgba(172, 68, 66, ${(alpha * 0.72).toFixed(3)})`);
      g.addColorStop(0.70, `rgba(190, 102, 92, ${(alpha * 0.30).toFixed(3)})`);
    }
    g.addColorStop(1.0, 'rgba(135, 82, 72, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return registerProceduralTexture(tex);
}

// ======================================================
// 6. ขนหน้าแข้งผู้หญิง (1024x1024)
// ======================================================
export function createFeminineLegHairTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  let seed = 13579;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // ขนขาผู้หญิงเส้นเล็กละเอียดนุ่มแนบผิว (ลดความยาว ความหนาเส้น ~50% และความหนาแน่นไม่ให้หยาบ/ดกเหมือนผู้ชาย)
  const hairCount = 820;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 24 + rnd() * 28;
    const tilt = (rnd() - 0.5) * 0.36;
    const bend = (rnd() - 0.5) * 5.8;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.34 + rnd() * 0.24;
    const rootW = 1.18 + rnd() * 0.78;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -70 || sx > S + 70 || sy < -70 || sy > S + 70) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(30, 20, 17, ${(alpha * 0.72).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(24, 16, 13, ${Math.min(0.76, alpha * 0.98).toFixed(3)})`);
        g.addColorStop(0.76, `rgba(34, 24, 20, ${(alpha * 0.44).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(36, 26, 22, 0.0)');

        ctx.strokeStyle = g;
        ctx.lineWidth = rootW;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + dx * 0.5 + bend, sy + dy * 0.5, sx + dx, sy + dy);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return registerProceduralTexture(tex);
}

// ======================================================
// 7. ขนแขนผู้หญิง (1024x1024)
// ======================================================
export function createFeminineArmHairTexture() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  let seed = 97531;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // ขนแขนอ่อนผู้หญิงเส้นบางนุ่มเรียงแนบผิว (ลดความหนาเส้น ~50% ความยาวและความเข้มให้พอดีธรรมชาติ)
  const hairCount = 740;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 20 + rnd() * 22;
    const tilt = (rnd() - 0.5) * 0.34;
    const bend = (rnd() - 0.5) * 4.8;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.30 + rnd() * 0.22;
    const rootW = 1.05 + rnd() * 0.68;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -60 || sx > S + 60 || sy < -60 || sy > S + 60) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(34, 23, 19, ${(alpha * 0.68).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(28, 18, 15, ${Math.min(0.70, alpha * 0.96).toFixed(3)})`);
        g.addColorStop(0.78, `rgba(38, 27, 23, ${(alpha * 0.40).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(40, 29, 24, 0.0)');

        ctx.strokeStyle = g;
        ctx.lineWidth = rootW;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + dx * 0.5 + bend, sy + dy * 0.5, sx + dx, sy + dy);
        ctx.stroke();
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return registerProceduralTexture(tex);
}

// ======================================================
// 8. ขนรักแร้ผู้หญิง (1024x512)
// ======================================================
export function createFeminineUnderarmHairTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, W, H);

  let seed = 88421;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // เงาผิวอ่อนๆ กึ่งกลางแอ่งรักแร้ (ไม่ทึบเป็นปื้นดำ)
  const bgGrad = ctx.createRadialGradient(W * 0.50, H * 0.50, 6, W * 0.50, H * 0.50, H * 0.40);
  bgGrad.addColorStop(0.0, 'rgba(34, 24, 21, 0.18)');
  bgGrad.addColorStop(0.50, 'rgba(38, 28, 24, 0.09)');
  bgGrad.addColorStop(1.0, 'rgba(40, 30, 26, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.ellipse(W * 0.50, H * 0.50, W * 0.28, H * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // ขนอ่อนละเอียดแบบผู้หญิงกะทัดรัดเฉพาะกึ่งกลางแอ่งรักแร้ ไม่ดกหนาหยาบ
  ctx.lineCap = 'round';
  for (let i = 0; i < 440; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.72);
    const nx = Math.cos(ang) * rad;
    const ny = Math.sin(ang) * rad;
    const sx = W * (0.50 + nx * 0.24);
    const sy = H * (0.50 + ny * 0.32);
    const dens = Math.max(0, 1.0 - rad * rad);
    if (dens < 0.06) continue;

    const len = (13 + rnd() * 20) * (0.52 + 0.48 * dens);
    const dirAng = (ny < 0 ? Math.PI * 0.44 : Math.PI * 0.56) + nx * 0.42 + (rnd() - 0.5) * 0.85;
    const curl = (rnd() - 0.5) * 9.5;
    const ex = sx + Math.cos(dirAng) * len;
    const ey = sy + Math.sin(dirAng) * len;
    const mx = (sx + ex) * 0.5 + curl;
    const my = (sy + ey) * 0.5 + (rnd() - 0.5) * 6.0;

    const shade = 20 + ((rnd() * 22) | 0);
    const alpha = Math.min(0.68, (0.26 + rnd() * 0.36) * Math.pow(dens, 0.56));
    ctx.strokeStyle = `rgba(${shade + 6}, ${shade + 2}, ${shade}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.95 + rnd() * 1.05;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return registerProceduralTexture(tex);
}

// ======================================================
// 9. ขนลับร่างปกติ (Pubic Hair Base & Shell Textures, 1024x1024)
// ======================================================
export function createPubicHairTextures() {
  const S = 1024;
  const baseC = document.createElement('canvas');
  baseC.width = S; baseC.height = S;
  const bCtx = baseC.getContext('2d');
  bCtx.clearRect(0, 0, S, S);

  const shellC = document.createElement('canvas');
  shellC.width = S; shellC.height = S;
  const sCtx = shellC.getContext('2d');
  sCtx.clearRect(0, 0, S, S);

  let seed = 35791;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // หมายเหตุ: ใน Canvas py=0 (cy=0) คือด้านบนเนินหัวหน่าว (UV.y=1) และ py=S (cy=1) คือขอบล่างคลุมกลีบด้านนอกและร่องรัก (UV.y=0)
  // ทรงขนลับผู้หญิงธรรมชาติที่ไม่ได้เล็ม: ทรงสามเหลี่ยมคว่ำโค้งออร์แกนิก ขอบบนและด้านข้างฟุ้งละมุน (ไม่เป็นแท่งสี่เหลี่ยมแคบ) คลุมต่อเนื่องลงสองข้างร่องรัก
  function evalEscutcheonDensity(u, cy) {
    const du = (u - 0.50) / 0.46;
    // ขอบบนโค้งลงด้านข้างแบบสามเหลี่ยมคว่ำธรรมชาติ (Arch สูงกลางและลาดลงขอบบิกินี)
    const topArch = 0.15 + 0.14 * Math.min(1.0, du * du);
    const taperT = THREE.MathUtils.smoothstep(cy, 0.22, 0.92);
    const wLimit = THREE.MathUtils.lerp(1.02, 0.36, Math.pow(taperT, 0.92));
    const xNorm = du / Math.max(0.22, wLimit);
    const lateral = 1.0 - THREE.MathUtils.smoothstep(Math.abs(xNorm), 0.28, 1.05);
    if (lateral <= 0.001) return 0.0;
    const topClip = THREE.MathUtils.smoothstep(cy, topArch - 0.06, topArch + 0.14);
    const botFade = 1.0 - THREE.MathUtils.smoothstep(cy, 0.88, 0.995);
    const coreBoost = 0.62 + 0.38 * Math.exp(-Math.pow((cy - 0.52) / 0.32, 2));
    return Math.pow(lateral, 1.25) * topClip * botFade * coreBoost;
  }

  // พื้นเงาโคนขนโปร่งแสงอ่อนโยน (โทนน้ำตาลดำธรรมชาติ ไม่ทึบแข็งเป็นปื้นดำ)
  const coreImg = bCtx.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    const cy = py / S;
    for (let px = 0; px < S; px++) {
      const u = px / S;
      const dens = evalEscutcheonDensity(u, cy);
      if (dens <= 0.004) continue;
      const idx = (py * S + px) * 4;
      coreImg.data[idx] = 44;
      coreImg.data[idx + 1] = 32;
      coreImg.data[idx + 2] = 27;
      coreImg.data[idx + 3] = Math.round(Math.min(1.0, Math.pow(dens, 1.45) * 0.40) * 255);
    }
  }
  bCtx.putImageData(coreImg, 0, 0);

  bCtx.lineCap = 'round';
  sCtx.lineCap = 'round';
  for (let i = 0; i < 4200; i++) {
    const u = 0.04 + rnd() * 0.92;
    const cy = 0.08 + rnd() * 0.89;
    const dens = evalEscutcheonDensity(u, cy);
    // อนุญาตให้มีเส้นขนบางๆ ฟุ้งกระจายรอบขอบด้านบนและขอบขาหนีบอย่างเป็นธรรมชาติ
    const wispChance = dens + 0.045 * Math.exp(-Math.pow((u - 0.5) / 0.36, 2) - Math.pow((cy - 0.36) / 0.28, 2));
    if (wispChance < 0.025 || rnd() > wispChance * 1.18) continue;

    const sx = u * S;
    const sy = cy * S;
    const len = (18 + rnd() * 34) * (0.48 + 0.52 * dens);
    const inwardBias = (0.5 - u) * 0.92;
    const ang = inwardBias + (rnd() - 0.5) * 1.45;
    const curl1X = (rnd() - 0.5) * 22;
    const curl1Y = len * 0.36 + (rnd() - 0.5) * 10;
    const curl2X = -curl1X * 0.76 + (rnd() - 0.5) * 18;
    const curl2Y = len * 0.74 + (rnd() - 0.5) * 10;
    const endX = THREE.MathUtils.clamp(sx + Math.sin(ang) * len, S * 0.03, S * 0.97);
    const endY = THREE.MathUtils.clamp(sy + Math.cos(ang) * len * 0.90, S * 0.06, S * 0.985);

    const rCol = 30 + ((rnd() * 28) | 0);
    const gCol = Math.round(rCol * 0.72);
    const bCol = Math.round(rCol * 0.60);
    const alphaBase = (0.24 + rnd() * 0.44) * Math.min(1.0, Math.pow(Math.max(dens, 0.08), 0.75) * 1.22);
    bCtx.strokeStyle = `rgba(${rCol}, ${gCol}, ${bCol}, ${alphaBase.toFixed(3)})`;
    bCtx.lineWidth = 0.95 + rnd() * 1.15;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.bezierCurveTo(sx + curl1X, sy + curl1Y, sx + curl2X, sy + curl2Y, endX, endY);
    bCtx.stroke();

    if (dens > 0.06) {
      const shellReach = THREE.MathUtils.clamp((0.28 + rnd() * 0.46) * Math.pow(dens, 0.68), 0.12, 0.86);
      const sr = 34 + ((rnd() * 30) | 0);
      const sg = Math.round(sr * 0.74);
      const sb = Math.round(sr * 0.62);
      sCtx.strokeStyle = `rgba(${sr}, ${sg}, ${sb}, ${shellReach.toFixed(3)})`;
      sCtx.lineWidth = 1.05 + rnd() * 1.15;
      sCtx.beginPath();
      sCtx.moveTo(sx, sy);
      sCtx.bezierCurveTo(sx + curl1X * 1.08, sy + curl1Y, sx + curl2X * 1.08, sy + curl2Y, endX, endY);
      sCtx.stroke();
    }
  }

  const baseMap = new THREE.CanvasTexture(baseC);
  baseMap.colorSpace = THREE.SRGBColorSpace;
  baseMap.wrapS = baseMap.wrapT = THREE.ClampToEdgeWrapping;

  const shellMap = new THREE.CanvasTexture(shellC);
  shellMap.colorSpace = THREE.SRGBColorSpace;
  shellMap.wrapS = shellMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    baseMap: registerProceduralTexture(baseMap),
    shellMap: registerProceduralTexture(shellMap)
  };
}

// ======================================================
// 10. มิติกายวิภาคใบหน้า (Anatomical AO / Blush / Roughness, 1024x1024)
// ======================================================
export function createFaceAnatomyTextures() {
  const S = 1024;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(S, S);
  const data = img.data;

  function clamp(x, a, b) {
    return x < a ? a : (x > b ? b : x);
  }
  function smoothstep01(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  for (let py = 0; py < S; py++) {
    const fy = 0.115 - (py / (S - 1)) * 0.240;
    for (let px = 0; px < S; px++) {
      const fx = -0.105 + (px / (S - 1)) * 0.210;
      const ax = Math.abs(fx);

      // 1. Anatomical AO
      let aoDip = 0.0;
      const eyeSocket = Math.exp(-Math.pow((ax - 0.0345) / 0.0205, 2) - Math.pow((fy - 0.0150) / 0.0145, 2));
      const underBrow = Math.exp(-Math.pow((ax - 0.0340) / 0.0235, 2) - Math.pow((fy - 0.0285) / 0.0082, 2));
      const innerCanthus = Math.exp(-Math.pow((ax - 0.0155) / 0.0085, 2) - Math.pow((fy - 0.0145) / 0.0110, 2));
      aoDip += 0.28 * eyeSocket + 0.20 * underBrow + 0.22 * innerCanthus;

      const noseSide = Math.exp(-Math.pow((ax - 0.0098) / 0.0046, 2))
        * smoothstep01((0.022 - fy) / 0.010) * (1.0 - smoothstep01((-0.018 - fy) / 0.008));
      const alarCrease = Math.exp(-Math.pow((ax - 0.0132) / 0.0044, 2) - Math.pow((fy + 0.0195) / 0.0056, 2));
      const underNose = Math.exp(-Math.pow(ax / 0.0125, 2) - Math.pow((fy + 0.0242) / 0.0046, 2));
      aoDip += 0.16 * noseSide + 0.28 * alarCrease + 0.26 * underNose;

      const philtrumAO = Math.exp(-Math.pow(ax / 0.0036, 2) - Math.pow((fy + 0.0320) / 0.0068, 2));
      const underLipAO = Math.exp(-Math.pow(ax / 0.0195, 2) - Math.pow((fy + 0.0650) / 0.0078, 2));
      const mouthCornerAO = Math.exp(-Math.pow((ax - 0.0235) / 0.0055, 2) - Math.pow((fy + 0.0492) / 0.0048, 2));
      aoDip += 0.12 * philtrumAO + 0.11 * underLipAO + 0.18 * mouthCornerAO;

      const subMalarAO = Math.exp(-Math.pow((ax - 0.056) / 0.0185, 2) - Math.pow((fy + 0.028) / 0.0175, 2));
      const jawLineY = -0.104 + 0.044 * smoothstep01((ax - 0.014) / 0.068);
      const underJawAO = Math.exp(-Math.pow((fy - jawLineY) / 0.0115, 2))
        * (1.0 - smoothstep01((ax - 0.072) / 0.020));
      aoDip += 0.15 * subMalarAO + 0.24 * underJawAO;

      const aoVal = clamp(1.0 - aoDip * 0.85, 0.35, 1.0);

      // 2. Rosy Blush
      const cheekBlush = Math.exp(-Math.pow((ax - 0.0455) / 0.0215, 2) - Math.pow((fy + 0.0085) / 0.0155, 2));
      const noseTipBlush = Math.exp(-Math.pow(ax / 0.0095, 2) - Math.pow((fy + 0.0155) / 0.0075, 2));
      const chinBlush = Math.exp(-Math.pow(ax / 0.0160, 2) - Math.pow((fy + 0.090) / 0.0110, 2));
      const blushVal = clamp(cheekBlush * 0.85 + noseTipBlush * 0.42 + chinBlush * 0.18, 0.0, 1.0);

      // 3. Facial Roughness
      const cheekGlow = Math.exp(-Math.pow((ax - 0.047) / 0.018, 2) - Math.pow((fy + 0.003) / 0.013, 2));
      const tZoneGlow = Math.exp(-Math.pow(ax / 0.012, 2) - Math.pow((fy - 0.002) / 0.024, 2))
        + 0.65 * Math.exp(-Math.pow(ax / 0.028, 2) - Math.pow((fy - 0.056) / 0.018, 2));
      const roughVal = clamp(0.54 - 0.14 * cheekGlow - 0.12 * tZoneGlow + 0.16 * (1.0 - aoVal), 0.24, 0.84);

      const idx = (py * S + px) * 4;
      data[idx] = Math.round(aoVal * 255);
      data[idx + 1] = Math.round(blushVal * 255);
      data[idx + 2] = Math.round(roughVal * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  return registerProceduralTexture(tex);
}

// ======================================================
// 11. ม่านตาสะท้อนประกายอัญมณี (Detailed Iris Texture, 1024x512)
// ======================================================
let _cachedIrisTex = null;
export function getDetailedIrisTexture() {
  if (_cachedIrisTex) return _cachedIrisTex;
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0.00, '#09090b');
  bg.addColorStop(0.32, '#222226');
  bg.addColorStop(0.42, '#a8a8b0');
  bg.addColorStop(0.50, '#ffffff');
  bg.addColorStop(0.68, '#ececef');
  bg.addColorStop(0.83, '#b8b8be');
  bg.addColorStop(0.91, '#3d3d44');
  bg.addColorStop(1.00, '#0d0d12');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  let s = 31337;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (seedWrap(s) - 1) / 2147483646;
  };
  function seedWrap(val) { return val; }

  // ร่องลึก Crypts และเส้นใยม่านตา Stroma Fibers ซ้อน 720 เส้น ให้ดวงตาดูมีชีวิตชีวาประกายอัญมณี
  for (let i = 0; i < 720; i++) {
    const x = (i / 720) * W + (rnd() - 0.5) * 3.5;
    const bright = rnd() > 0.42;
    const yStart = H * (0.33 + rnd() * 0.10);
    const yEnd = H * (0.86 + rnd() * 0.08);
    const sway = (rnd() - 0.5) * 11.0;
    const lw = 1.0 + rnd() * 2.4;
    const col = bright
      ? `rgba(255, 255, 255, ${(0.28 + rnd() * 0.42).toFixed(3)})`
      : `rgba(16, 16, 20, ${(0.28 + rnd() * 0.38).toFixed(3)})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.quadraticCurveTo(x + ox + sway, (yStart + yEnd) * 0.52, x + ox + (rnd() - 0.5) * 5.0, yEnd);
      ctx.stroke();
    }
  }

  // วงแหวนหยัก Collarette รอบรูม่านตา
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (let ix = 0; ix <= W; ix += 4) {
    const u = (ix / W) * Math.PI * 2;
    const jag = Math.sin(u * 26.0) * 5.5 + Math.cos(u * 13.0) * 3.4;
    const py = H * 0.48 + jag;
    if (ix === 0) ctx.moveTo(ix, py);
    else ctx.lineTo(ix, py);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedIrisTex = registerProceduralTexture(tex);
  return _cachedIrisTex;
}

// ======================================================
// 12. ผมน้ำตาลดำธรรมชาติร่างปกติ (Realistic Multi-Strand Dark Hair Texture, 1024x1024)
// ======================================================
export function createSlickedDarkGrayStreakHairTexture() {
  const W = 1024, H = 1024;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  // พื้นสีผมน้ำตาลดำธรรมชาติ ไล่ความเข้มโคนผม-กลางเส้น-ปลายผมอย่างสมจริง
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0.00, '#130e0e');
  baseGrad.addColorStop(0.28, '#1d1616');
  baseGrad.addColorStop(0.62, '#221a1a');
  baseGrad.addColorStop(1.00, '#151011');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 7719;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // ชั้นที่ 1: เงาช่อผม (Macro Clump Depth) สร้างมิติร่องลึก-สันนูนตามกลุ่มเส้นผมจริง
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W;
    const bw = 5.0 + rnd() * 14.0;
    const sw1 = (rnd() - 0.5) * 20.0;
    const sw2 = (rnd() - 0.5) * 16.0;
    const isLight = rnd() > 0.48;
    const col = isLight
      ? `rgba(54, 42, 40, ${0.10 + rnd() * 0.11})`
      : `rgba(8, 6, 7, ${0.16 + rnd() * 0.16})`;
    const bCol = isLight ? 'rgba(182,182,182,0.22)' : 'rgba(68,68,68,0.26)';
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.bezierCurveTo(x + ox + sw1, H * 0.34, x + ox + sw2, H * 0.68, x + ox + sw1 * 0.25, H);
      ctx.stroke();

      bCtx.strokeStyle = bCol;
      bCtx.lineWidth = bw * 0.85;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.bezierCurveTo(x + ox + sw1, H * 0.34, x + ox + sw2, H * 0.68, x + ox + sw1 * 0.25, H);
      bCtx.stroke();
    }
  }

  // ชั้นที่ 2: เส้นผมละเอียด 4,200 เส้น ไล่ความหนาและน้ำหนักแสงเงาละเอียดระดับเส้นจริง
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W;
    const w = 0.45 + rnd() * 1.15;
    const sw1 = (rnd() - 0.5) * 14.0;
    const sw2 = (rnd() - 0.5) * 11.0;
    const rPick = rnd();
    const shade = rPick > 0.72
      ? `rgba(74, 58, 54, ${0.16 + rnd() * 0.18})`
      : (rPick > 0.32
        ? `rgba(38, 29, 28, ${0.18 + rnd() * 0.20})`
        : `rgba(9, 7, 8, ${0.24 + rnd() * 0.24})`);
    const bShade = rPick > 0.50 ? 'rgba(224,224,224,0.34)' : 'rgba(38,38,38,0.36)';
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = shade;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.bezierCurveTo(x + ox + sw1, H * 0.35, x + ox + sw2, H * 0.70, x + ox + (rnd() - 0.5) * 3.5, H);
      ctx.stroke();

      bCtx.strokeStyle = bShade;
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw1 * 0.65, H * 0.5, x + ox, H);
      bCtx.stroke();
    }
  }

  // ชั้นที่ 3: เส้นประกายไฮไลต์อ่อนบางและปอยแซมสีเทาอ่อนละเอียดมากตามธรรมชาติ
  for (let i = 0; i < 36; i++) {
    const x = rnd() * W;
    const yStart = rnd() * H * 0.26;
    const yEnd = H * (0.60 + rnd() * 0.34);
    const sw1 = (rnd() - 0.5) * 14.0;
    const sw2 = (rnd() - 0.5) * 10.0;
    const peakAlpha = 0.11 + rnd() * 0.12;
    const lw = 0.50 + rnd() * 0.55;

    for (const ox of [-W, 0, W]) {
      const g = ctx.createLinearGradient(0, yStart, 0, yEnd);
      g.addColorStop(0.0, 'rgba(148, 140, 144, 0.0)');
      g.addColorStop(0.28, `rgba(148, 140, 144, ${peakAlpha.toFixed(3)})`);
      g.addColorStop(0.74, `rgba(132, 124, 128, ${(peakAlpha * 0.80).toFixed(3)})`);
      g.addColorStop(1.0, 'rgba(132, 124, 128, 0.0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.bezierCurveTo(x + ox + sw1, yStart + (yEnd - yStart) * 0.35, x + ox + sw2, yStart + (yEnd - yStart) * 0.70, x + ox + sw2 * 0.25, yEnd);
      ctx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return {
    colorMap: registerProceduralTexture(colorMap),
    bumpMap: registerProceduralTexture(bumpMap)
  };
}

// ======================================================
// 13. ผมสีน้ำตาลเอสเปรสโซเข้มเงางามร่างหน้ากาก (Rich Silky Espresso Hair Texture, 1024x1024)
// ======================================================
export function createRichDarkBrownHairTexture() {
  const W = 1024, H = 1024;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  // โทนน้ำตาลเอสเปรสโซเข้มหรูหรามีมิติ (เข้มลึกละมุนไม่ส้มจ้าและไม่เป็นลายขีดแข็ง)
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.00, '#1e110b');
  grad.addColorStop(0.32, '#2d1a11');
  grad.addColorStop(0.65, '#351f14');
  grad.addColorStop(1.00, '#1b0f0a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 5521;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // ชั้นที่ 1: เงาช่อผมนุ่มลึกแบบซาลอน (Soft Layered Clump Depth)
  for (let i = 0; i < 160; i++) {
    const x = rnd() * W;
    const bw = 5.0 + rnd() * 14.0;
    const sw1 = (rnd() - 0.5) * 18.0;
    const sw2 = (rnd() - 0.5) * 14.0;
    const hi = rnd() > 0.46;
    const col = hi
      ? `rgba(88, 52, 34, ${0.11 + rnd() * 0.12})`
      : `rgba(14, 7, 4, ${0.18 + rnd() * 0.18})`;
    const bCol = hi ? 'rgba(186,186,186,0.24)' : 'rgba(64,64,64,0.26)';
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = bw;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.bezierCurveTo(x + ox + sw1, H * 0.34, x + ox + sw2, H * 0.68, x + ox + sw1 * 0.25, H);
      ctx.stroke();

      bCtx.strokeStyle = bCol;
      bCtx.lineWidth = bw * 0.85;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.bezierCurveTo(x + ox + sw1, H * 0.34, x + ox + sw2, H * 0.68, x + ox + sw1 * 0.25, H);
      bCtx.stroke();
    }
  }

  // ชั้นที่ 2: เส้นผมละเอียด 4,200 เส้นประกายเชสต์นัต-เอสเปรสโซสมจริง
  for (let i = 0; i < 4200; i++) {
    const x = rnd() * W;
    const w = 0.45 + rnd() * 1.15;
    const sw1 = (rnd() - 0.5) * 12.0;
    const sw2 = (rnd() - 0.5) * 9.5;
    const rPick = rnd();
    const col = rPick > 0.74
      ? `rgba(116, 70, 44, ${0.16 + rnd() * 0.18})`
      : (rPick > 0.34
        ? `rgba(64, 37, 23, ${0.18 + rnd() * 0.20})`
        : `rgba(16, 8, 5, ${0.24 + rnd() * 0.26})`);
    const bShade = rPick > 0.50 ? 'rgba(226,226,226,0.36)' : 'rgba(36,36,36,0.38)';
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.bezierCurveTo(x + ox + sw1, H * 0.35, x + ox + sw2, H * 0.70, x + ox + (rnd() - 0.5) * 3.0, H);
      ctx.stroke();

      bCtx.strokeStyle = bShade;
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw1 * 0.65, H * 0.5, x + ox, H);
      bCtx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.RepeatWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  return {
    colorMap: registerProceduralTexture(colorMap),
    bumpMap: registerProceduralTexture(bumpMap)
  };
}

// เท็กซ์เจอร์ลิ้น 3 มิติสมจริง 512x512 (โคนแดงเข้ม -> กลางชมพูสด -> ปลายชมพูชุ่มฉ่ำ + ร่องกลางลิ้น + ปุ่มลิ้น papillae)
export function createRealisticTongueTexture() {
  const W = 512, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  // ไล่สีตามความยาวลิ้นชมพูพีชอมกุหลาบชุ่มฉ่ำ (y=0 โคนลิ้น -> y=H ปลายลิ้น)
  const baseGrad = ctx.createLinearGradient(0, 0, 0, H);
  baseGrad.addColorStop(0.00, '#e68ca0');
  baseGrad.addColorStop(0.45, '#f5aebd');
  baseGrad.addColorStop(0.82, '#fbbac8');
  baseGrad.addColorStop(1.00, '#ffc4d2');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // เงาร่องกลางลิ้น (Median Sulcus) บนผิวด้านบน (u ≈ 0.25 ของรอบวง v=0..1 ที่ sin(a)=+1)
  // และรองรับทั้งแกนกลาง x = W * 0.5 สำหรับ UV แบบแผ่นลิ้น
  for (const cx of [W * 0.25, W * 0.5]) {
    const sulGrad = ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    sulGrad.addColorStop(0.00, 'rgba(130, 24, 44, 0.0)');
    sulGrad.addColorStop(0.50, 'rgba(130, 24, 44, 0.34)');
    sulGrad.addColorStop(1.00, 'rgba(130, 24, 44, 0.0)');
    ctx.fillStyle = sulGrad;
    ctx.fillRect(cx - 28, H * 0.08, 56, H * 0.78);
  }

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  // ปุ่มลิ้นละเอียดระดับไมโคร (Filiform & Fungiform Papillae)
  let seed = 88421;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 4200; i++) {
    const px = rand() * W;
    const py = rand() * H;
    const tipFade = 1.0 - 0.45 * (py / H);
    const r = (0.7 + rand() * 1.9) * tipFade;
    const isBright = rand() > 0.42;
    ctx.fillStyle = isBright
      ? `rgba(255, 198, 210, ${(0.04 + rand() * 0.08).toFixed(3)})`
      : `rgba(148, 36, 58, ${(0.04 + rand() * 0.09).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = Math.round(112 + rand() * 72);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(px, py, r * 1.05, 0, Math.PI * 2);
    bCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return {
    colorMap: registerProceduralTexture(colorMap),
    bumpMap: registerProceduralTexture(bumpMap)
  };
}

// Singletons / Shared procedural texture instances
export const skinMicroTex = createSkinMicroGrainTexture();
export const faceAnatomyTex = createFaceAnatomyTextures();
export const facialAcneTex = createFacialAcneBlemishTexture();
export const backAcneTex = createBackAcneScarsTexture();
export const feminineLegHairTex = createFeminineLegHairTexture();
export const feminineArmHairTex = createFeminineArmHairTexture();
export const feminineUnderarmHairTex = createFeminineUnderarmHairTexture();
export const pubicHairTex = createPubicHairTextures();
export const antiqueWoodTex = createAntiqueWoodTextures();
export const realisticTongueTex = createRealisticTongueTexture();
