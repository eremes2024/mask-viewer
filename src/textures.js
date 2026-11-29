import * as THREE from 'three';

// ======================================================
// 3. ตัวสร้าง Texture ไร้รอยต่อ (ลายเสือดาว Rosette คมชัดสมจริง + ลายไม้เก่ามีร่องลึก)
// ======================================================
export function createTileableLeopardTexture(baseHex) {
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // พื้นผ้ายืดสีทองอำพันอุ่นไล่เฉดละเอียด
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // วาดดอกลายเสือดาวแบบ Multi-lobed Rosettes + จุดแซมเล็กๆ ซ้ำขอบ 3x3 เพื่อให้ไร้รอยต่อรอบตัว 100%
  for (let i = 0; i < 420; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const isSmallSpot = rand() < 0.24;
    const r = isSmallSpot ? (2.4 + rand() * 2.6) : (4.2 + rand() * 5.2);
    const aspect = 0.76 + rand() * 0.30;
    const rot = rand() * Math.PI * 2;
    const lobeCount = 3 + ((rand() * 2) | 0);
    const gapAng = rand() * Math.PI * 2;

    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        const px = x + ox;
        const py = y + oy;
        if (px < -28 || px > W + 28 || py < -28 || py > H + 28) continue;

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
  return tex;
}

export function createAntiqueWoodTextures() {
  const W = 512;
  const H = 512;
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

  // เส้นเสี้ยนไม้และร่องลึกแนวตั้งตามธรรมชาติ
  for (let i = 0; i < 210; i++) {
    const x = (i / 210) * W + (rand() - 0.5) * 4;
    const dark = rand() > 0.42;
    const width = 1.2 + rand() * 2.8;
    const sway1 = (rand() - 0.5) * 18;
    const sway2 = (rand() - 0.5) * 18;

    cCtx.strokeStyle = dark
      ? `rgba(36, 24, 16, ${0.28 + rand() * 0.34})`
      : `rgba(132, 106, 82, ${0.18 + rand() * 0.22})`;
    cCtx.lineWidth = width;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 8, H);
    cCtx.stroke();

    bCtx.strokeStyle = dark ? 'rgba(25, 25, 25, 0.55)' : 'rgba(215, 215, 215, 0.35)';
    bCtx.lineWidth = width;
    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.bezierCurveTo(x + sway1, H * 0.33, x + sway2, H * 0.67, x + (rand() - 0.5) * 8, H);
    bCtx.stroke();
  }

  // รอยบากแกะสลักและคราบความเก่าตามขอบไม้
  for (let i = 0; i < 28; i++) {
    const gx = 40 + rand() * (W - 80);
    const gy = 30 + rand() * (H - 60);
    const len = 25 + rand() * 65;
    cCtx.strokeStyle = 'rgba(28, 18, 12, 0.52)';
    cCtx.lineWidth = 1.6 + rand() * 1.8;
    cCtx.beginPath();
    cCtx.moveTo(gx, gy);
    cCtx.lineTo(gx + (rand() - 0.5) * 10, gy + len);
    cCtx.stroke();

    bCtx.strokeStyle = 'rgba(10, 10, 10, 0.78)';
    bCtx.lineWidth = 2.4;
    bCtx.beginPath();
    bCtx.moveTo(gx, gy);
    bCtx.lineTo(gx + (rand() - 0.5) * 10, gy + len);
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
  return { colorMap, bumpMap };
}

export function createSkinMicroGrainTexture() {
  const S = 128;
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
  bumpMap.repeat.set(14, 14);

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 14);

  return { bumpMap, roughnessMap };
}

// 1) สร้าง Procedural Texture รอยสิวและจุดแดง/รอยดำจางๆ บนใบหน้าเฉพาะร่างปกติ (จางหายเมื่อ morph -> 1)
export function createFacialAcneBlemishTexture() {
  const S = 512;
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
    // Canvas y=0 คือด้านบน (fy = +0.086), y=S คือด้านล่าง (fy = -0.106)
    return ((0.086 - fy) / 0.192) * S;
  }

  function paintSoftSpot(fx, fy, radiusM, innerCol, midCol, aspect = 1.0, rot = 0.0) {
    const px = toPxX(fx);
    const py = toPxY(fy);
    const rPx = Math.max(1.8, (radiusM / 0.176) * S);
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

  // รอยสิวอักเสบเล็กๆ โทนชมพูอมแดงธรรมชาติบริเวณแก้ม หน้าผาก และคาง (ปริมาณพอเหมาะ ไม่รก)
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

  // จุดแดงจางๆ และรอยดำสิวเก่าจางๆ กระจายตามแก้ม ขมับ กรอบกราม และหน้าผากอย่างเป็นธรรมชาติ
  const Zones = [
    { x0: -0.058, x1: -0.024, y0: -0.038, y1: 0.003, count: 6 },
    { x0: 0.024, x1: 0.058, y0: -0.038, y1: 0.003, count: 6 },
    { x0: -0.038, x1: 0.038, y0: 0.031, y1: 0.052, count: 4 },
    { x0: -0.028, x1: 0.028, y0: -0.086, y1: -0.066, count: 3 }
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
  return tex;
}

// 2) สร้าง Procedural Texture รอยสิวและจุดแดง/น้ำตาลบนแผ่นหลังช่วงบนและกลางหลังเฉพาะร่างปกติ (คมชัดมีมิติผิว)
export function createBackAcneScarsTexture() {
  const S = 512;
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

  // พิกัด UV แผ่นหลัง: u = x in [-0.175, +0.175], v = y in [0.90, 1.28]
  // วาดรอยสิว/รอยแดง-น้ำตาลธรรมชาติกระจายช่วงบ่าหลัง สะบัก และกลางหลังให้มองเห็นชัดเจนในมุมกล้องด้านหลัง
  for (let i = 0; i < 54; i++) {
    const isUpperBack = i < 34;
    const bx = (rnd() * 2 - 1) * (isUpperBack ? 0.132 : 0.092);
    const by = isUpperBack
      ? (1.095 + rnd() * 0.150)
      : (0.935 + rnd() * 0.160);

    const px = ((bx + 0.175) / 0.350) * S;
    const py = ((1.28 - by) / 0.380) * S;
    const rPx = 3.2 + rnd() * 4.6;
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
      // รอยสิวเก่าสีน้ำตาลอมแดงชัดเจน
      g.addColorStop(0.0, `rgba(98, 52, 44, ${alpha.toFixed(3)})`);
      g.addColorStop(0.45, `rgba(128, 72, 62, ${(alpha * 0.62).toFixed(3)})`);
    } else if (kind > 0.18) {
      // จุดแดงอักเสบจางๆ ตามธรรมชาติ
      g.addColorStop(0.0, `rgba(154, 56, 54, ${(alpha * 0.96).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(176, 84, 78, ${(alpha * 0.56).toFixed(3)})`);
    } else {
      // หัวสิวขนาดเล็กมีแกนเข้มชัดเพิ่มมิติผิว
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
  tex.anisotropy = 4;
  return tex;
}

// 3A) สร้าง Procedural Tileable Texture ขนหน้าแข้งเส้นละเอียดแต่หนาแน่นคมชัดแบบผู้หญิงขนดกเฉพาะร่างปกติ (ฝังบนชั้นผิวจริง)
export function createFeminineLegHairTexture() {
  const S = 512;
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

  // วาดเส้นขนเรียวคมเรียงตัวชี้ลงตามแนวธรรมชาติของหน้าแข้งและน่อง (ซ้ำขอบ 3x3 ไร้รอยต่อ) มองเห็นชัดเจนในระยะกล้องปกติ
  const hairCount = 620;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 22 + rnd() * 24;
    const tilt = (rnd() - 0.5) * 0.44;
    const bend = (rnd() - 0.5) * 4.8;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.42 + rnd() * 0.36;
    const rootW = 1.10 + rnd() * 0.78;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -52 || sx > S + 52 || sy < -52 || sy > S + 52) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(28, 19, 17, ${(alpha * 0.72).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(22, 14, 13, ${alpha.toFixed(3)})`);
        g.addColorStop(0.75, `rgba(34, 24, 21, ${(alpha * 0.48).toFixed(3)})`);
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
  tex.anisotropy = 4;
  return tex;
}

// 3B) สร้าง Procedural Tileable Texture ขนแขนละเอียดโทนเดียวกับขนหน้าแข้งสำหรับท่อนแขนด้านนอก/แขนล่างเฉพาะร่างปกติ
export function createFeminineArmHairTexture() {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  ctx.lineCap = 'round';

  let seed = 24683;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const hairCount = 460;
  for (let i = 0; i < hairCount; i++) {
    const x0 = rnd() * S;
    const y0 = rnd() * S;
    const len = 18 + rnd() * 20;
    const tilt = 0.22 + (rnd() - 0.5) * 0.46; // ลู่เฉียงตามแนวท่อนแขนด้านนอกลงสู่ข้อมือ
    const bend = (rnd() - 0.5) * 3.6;
    const dx = Math.sin(tilt) * len;
    const dy = Math.cos(tilt) * len;
    const alpha = 0.34 + rnd() * 0.30;
    const rootW = 0.90 + rnd() * 0.62;

    for (const ox of [-S, 0, S]) {
      for (const oy of [-S, 0, S]) {
        const sx = x0 + ox;
        const sy = y0 + oy;
        if (sx < -48 || sx > S + 48 || sy < -48 || sy > S + 48) continue;

        const g = ctx.createLinearGradient(sx, sy, sx + dx, sy + dy);
        g.addColorStop(0.0, `rgba(34, 24, 21, ${(alpha * 0.68).toFixed(3)})`);
        g.addColorStop(0.35, `rgba(28, 19, 17, ${alpha.toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(38, 28, 24, 0.0)');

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
  tex.anisotropy = 4;
  return tex;
}

// 4) สร้าง Procedural Texture ขนลับสีเข้มดกหนาเป็นธรรมชาติบริเวณหัวหน่าวสำหรับร่างปกติ (Feathered Alpha 0% รอบนอก ไร้กรอบสี่เหลี่ยม 100%)
export function createPubicHairTextures() {
  const S = 512;
  const baseC = document.createElement('canvas');
  baseC.width = S;
  baseC.height = S;
  const bCtx = baseC.getContext('2d');
  bCtx.clearRect(0, 0, S, S);
  bCtx.lineCap = 'round';

  const shellC = document.createElement('canvas');
  shellC.width = S;
  shellC.height = S;
  const sCtx = shellC.getContext('2d');
  sCtx.clearRect(0, 0, S, S);
  sCtx.lineCap = 'round';

  let seed = 97531;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // ขอบเขตสามเหลี่ยมหัวหน่าวแบบผู้หญิงธรรมชาติที่เบลนด์ขอบเป็น Alpha 0% สนิทห่างจากขอบ Canvas ทุกด้าน (>= 12%)
  function evalEscutcheonDensity(u, cy) {
    const dyTop = (cy - 0.24) / 0.58; // 0 = ขอบบนหัวหน่าว, 1 = ปลายล่างเข้าสู่ร่องรัก
    if (dyTop <= 0.0 || dyTop >= 1.0) return 0.0;
    const topSoft = smoothstep01(dyTop / 0.22);
    const botSoft = 1.0 - smoothstep01((dyTop - 0.78) / 0.22);
    const halfWidth = THREE.MathUtils.lerp(0.28, 0.068, Math.pow(clamp(dyTop, 0, 1), 0.78));
    const ax = Math.abs(u - 0.5);
    const sideSoft = 1.0 - smoothstep01((ax - halfWidth * 0.56) / Math.max(0.045, halfWidth * 0.44));
    return topSoft * botSoft * sideSoft;
  }

  function clamp(x, a, b) {
    return x < a ? a : (x > b ? b : x);
  }
  function smoothstep01(t) {
    const x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  // เงาพื้นรูขุมขนหนานุ่มด้านในพร้อมขอบเฟดอ่อนลงเป็น 0% รอบนอก
  const coreImg = bCtx.createImageData(S, S);
  for (let py = 0; py < S; py++) {
    const cy = py / S;
    for (let px = 0; px < S; px++) {
      const u = px / S;
      const dens = evalEscutcheonDensity(u, cy);
      if (dens <= 0.002) continue;
      const idx = (py * S + px) * 4;
      coreImg.data[idx] = 24;
      coreImg.data[idx + 1] = 18;
      coreImg.data[idx + 2] = 20;
      coreImg.data[idx + 3] = Math.round(clamp(Math.pow(dens, 1.35) * 0.80, 0, 1) * 255);
    }
  }
  bCtx.putImageData(coreImg, 0, 0);

  // วาดเส้นขนหยักศกโค้งฟูธรรมชาติเฉพาะภายในเขต Feathered Escutcheon (ห้ามล้ำใกล้ขอบภาพ)
  for (let i = 0; i < 1650; i++) {
    const u = 0.16 + rnd() * 0.68;
    const cy = 0.22 + rnd() * 0.62;
    const dens = evalEscutcheonDensity(u, cy);
    if (dens < 0.05 || rnd() > dens * 1.15) continue;

    const sx = u * S;
    const sy = cy * S;
    const len = (12 + rnd() * 20) * (0.55 + 0.45 * dens);
    const inwardBias = (0.5 - u) * 0.92;
    const ang = inwardBias + (rnd() - 0.5) * 1.25;
    const curl1X = (rnd() - 0.5) * 12;
    const curl1Y = len * 0.36 + (rnd() - 0.5) * 5;
    const curl2X = -curl1X * 0.72 + (rnd() - 0.5) * 9;
    const curl2Y = len * 0.70 + (rnd() - 0.5) * 5;
    const endX = clamp(sx + Math.sin(ang) * len, S * 0.12, S * 0.88);
    const endY = clamp(sy + Math.cos(ang) * len * 0.86, S * 0.16, S * 0.88);

    const shade = 14 + ((rnd() * 22) | 0);
    const alphaBase = (0.42 + rnd() * 0.46) * Math.min(1.0, dens * 1.35);
    bCtx.strokeStyle = `rgba(${shade + 4}, ${shade}, ${shade + 2}, ${alphaBase.toFixed(3)})`;
    bCtx.lineWidth = 1.0 + rnd() * 1.30;
    bCtx.beginPath();
    bCtx.moveTo(sx, sy);
    bCtx.bezierCurveTo(sx + curl1X, sy + curl1Y, sx + curl2X, sy + curl2Y, endX, endY);
    bCtx.stroke();

    if (dens > 0.14 && i % 2 === 0) {
      const shellReach = clamp((0.35 + rnd() * 0.65) * Math.pow(dens, 0.65), 0.12, 1.0);
      const sShade = 16 + ((rnd() * 26) | 0);
      sCtx.strokeStyle = `rgba(${sShade + 5}, ${sShade + 1}, ${sShade + 3}, ${shellReach.toFixed(3)})`;
      sCtx.lineWidth = 1.15 + rnd() * 1.40;
      sCtx.beginPath();
      sCtx.moveTo(sx, sy);
      sCtx.bezierCurveTo(sx + curl1X * 1.10, sy + curl1Y, sx + curl2X * 1.10, sy + curl2Y, endX, endY);
      sCtx.stroke();
    }
  }

  const baseMap = new THREE.CanvasTexture(baseC);
  baseMap.colorSpace = THREE.SRGBColorSpace;
  baseMap.wrapS = baseMap.wrapT = THREE.ClampToEdgeWrapping;

  const shellMap = new THREE.CanvasTexture(shellC);
  shellMap.colorSpace = THREE.SRGBColorSpace;
  shellMap.wrapS = shellMap.wrapT = THREE.ClampToEdgeWrapping;

  return { baseMap, shellMap };
}

// 5) สร้าง Procedural Canvas Texture มิติกายวิภาคใบหน้า (R = Anatomical AO, G = Soft Rosy Blush, B = Facial Roughness Variation)
// เติมเงาอ่อนตามเบ้าตา ใต้คิ้ว ข้างสัน/ปีกจมูก ร่องเหนือปาก ใต้ริมฝีปากล่าง ใต้โหนกแก้ม และใต้แนวกราม ทำงานร่วมกับ PBR + SSS และหน้ากากยางด้านสนิท
export function createFaceAnatomyTextures() {
  const S = 512;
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

  // พิกัด local ใบหน้า: fx ใน [-0.105, +0.105], fy ใน [-0.125, +0.115]
  // Canvas py=0 คือบนสุด (fy=+0.115) -> WebGL v=1.0, py=S-1 คือล่างสุด (fy=-0.125) -> WebGL v=0.0
  for (let py = 0; py < S; py++) {
    const fy = 0.115 - (py / (S - 1)) * 0.240;
    for (let px = 0; px < S; px++) {
      const fx = -0.105 + (px / (S - 1)) * 0.210;
      const ax = Math.abs(fx);

      // 1. Anatomical AO (0 = เงาเข้มสุด, 1 = สว่างสะอาด)
      let aoDip = 0.0;
      // เบ้าตาและร่องพับเปลือกตาบน-ใต้คิ้ว
      const eyeSocket = Math.exp(-Math.pow((ax - 0.0345) / 0.0205, 2) - Math.pow((fy - 0.0150) / 0.0145, 2));
      const underBrow = Math.exp(-Math.pow((ax - 0.0340) / 0.0235, 2) - Math.pow((fy - 0.0285) / 0.0082, 2));
      const innerCanthus = Math.exp(-Math.pow((ax - 0.0155) / 0.0085, 2) - Math.pow((fy - 0.0145) / 0.0110, 2));
      aoDip += 0.28 * eyeSocket + 0.20 * underBrow + 0.22 * innerCanthus;

      // ข้างสันจมูก ปีกจมูก รูจมูก และเงาใต้ปลายจมูก
      const noseSide = Math.exp(-Math.pow((ax - 0.0098) / 0.0046, 2))
        * smoothstep01((0.022 - fy) / 0.010) * (1.0 - smoothstep01((-0.018 - fy) / 0.008));
      const alarCrease = Math.exp(-Math.pow((ax - 0.0132) / 0.0044, 2) - Math.pow((fy + 0.0195) / 0.0056, 2));
      const underNose = Math.exp(-Math.pow(ax / 0.0125, 2) - Math.pow((fy + 0.0242) / 0.0046, 2));
      aoDip += 0.16 * noseSide + 0.28 * alarCrease + 0.26 * underNose;

      // ร่องเหนือริมฝีปาก (Philtrum) และรอยเว้าใต้ริมฝีปากล่าง (Soft Mentolabial Crease — ละมุนไม่บุ๋มลึก)
      const philtrumAO = Math.exp(-Math.pow(ax / 0.0036, 2) - Math.pow((fy + 0.0320) / 0.0068, 2));
      const underLipAO = Math.exp(-Math.pow(ax / 0.0195, 2) - Math.pow((fy + 0.0650) / 0.0078, 2));
      const mouthCornerAO = Math.exp(-Math.pow((ax - 0.0235) / 0.0055, 2) - Math.pow((fy + 0.0492) / 0.0048, 2));
      aoDip += 0.12 * philtrumAO + 0.11 * underLipAO + 0.18 * mouthCornerAO;

      // เงาอ่อนใต้โหนกแก้ม (Sub-malar Hollow) และแนวใต้สันกราม/ใต้คาง
      const subMalarAO = Math.exp(-Math.pow((ax - 0.056) / 0.0185, 2) - Math.pow((fy + 0.028) / 0.0175, 2));
      const jawLineY = -0.104 + 0.044 * smoothstep01((ax - 0.014) / 0.068);
      const underJawAO = Math.exp(-Math.pow((fy - jawLineY) / 0.0115, 2))
        * (1.0 - smoothstep01((ax - 0.072) / 0.020));
      aoDip += 0.15 * subMalarAO + 0.24 * underJawAO;

      const aoVal = clamp(1.0 - aoDip * 0.85, 0.35, 1.0);

      // 2. โทนอมชมพูระเรื่อธรรมชาติเฉพาะร่างปกติ (แก้มโหนกแก้ม + ปลายจมูก + ติ่งคางเบาๆ)
      const cheekBlush = Math.exp(-Math.pow((ax - 0.0455) / 0.0215, 2) - Math.pow((fy + 0.0085) / 0.0155, 2));
      const noseTipBlush = Math.exp(-Math.pow(ax / 0.0095, 2) - Math.pow((fy + 0.0155) / 0.0075, 2));
      const chinBlush = Math.exp(-Math.pow(ax / 0.0160, 2) - Math.pow((fy + 0.090) / 0.0110, 2));
      const blushVal = clamp(cheekBlush * 0.85 + noseTipBlush * 0.42 + chinBlush * 0.18, 0.0, 1.0);

      // 3. Facial Roughness Variation (ต่ำลงเล็กน้อยที่โหนกแก้ม สัน/ปลายจมูก หน้าผาก และด้านขึ้นในซอกเบ้าตา/ข้างกราม)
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
  return tex;
}

// 6) สร้าง Procedural Canvas Texture ขนรักแร้แบบผู้หญิง (เส้นละเอียดอ่อนนุ่มกระจายตามแอ่งรักแร้ เฟดขอบโปร่งใส 0% ไร้กรอบ — แสดงเฉพาะร่างปกติ)
export function createFeminineUnderarmHairTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);

  let seed = 88421;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function clamp(x, a, b) {
    return x < a ? a : (x > b ? b : x);
  }

  // เงารากขนอ่อนๆ ในแอ่งรักแร้ทรงรีละมุน (เฟดขอบโปร่งใสสมบูรณ์)
  const bgGrad = ctx.createRadialGradient(S * 0.50, S * 0.50, 6, S * 0.50, S * 0.50, S * 0.42);
  bgGrad.addColorStop(0.0, 'rgba(34, 24, 21, 0.24)');
  bgGrad.addColorStop(0.55, 'rgba(38, 27, 24, 0.12)');
  bgGrad.addColorStop(1.0, 'rgba(38, 27, 24, 0.0)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.ellipse(S * 0.50, S * 0.50, S * 0.34, S * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // เส้นขนรักแร้ผู้หญิงโค้งอ่อนช้อยเรียงตัวตามร่องรักแร้ (หนาแน่นกลางแอ่งแล้วค่อยๆ บางโปร่งรอบขอบ)
  ctx.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const ang = rnd() * Math.PI * 2;
    const rad = Math.pow(rnd(), 0.62);
    const nx = Math.cos(ang) * rad;
    const ny = Math.sin(ang) * rad;
    const sx = S * (0.50 + nx * 0.31);
    const sy = S * (0.50 + ny * 0.39);
    const dens = Math.max(0, 1.0 - rad * rad);
    if (dens < 0.06) continue;

    // โค้งลงเล็กน้อยและแยกตามแนวแอ่งรักแร้
    const len = (7 + rnd() * 13) * (0.55 + 0.45 * dens);
    const dirAng = (ny < 0 ? Math.PI * 0.42 : Math.PI * 0.58) + nx * 0.45 + (rnd() - 0.5) * 0.95;
    const curl = (rnd() - 0.5) * 7.5;
    const ex = sx + Math.cos(dirAng) * len;
    const ey = sy + Math.sin(dirAng) * len;
    const mx = (sx + ex) * 0.5 + curl;
    const my = (sy + ey) * 0.5 + (rnd() - 0.5) * 4.5;

    const shade = 20 + ((rnd() * 24) | 0);
    const alpha = clamp((0.26 + rnd() * 0.52) * Math.pow(dens, 0.55), 0.05, 0.80);
    ctx.strokeStyle = `rgba(${shade + 8}, ${shade + 2}, ${shade}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.75 + rnd() * 0.95;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

let _cachedIrisTex = null;
export function getDetailedIrisTexture() {
  if (_cachedIrisTex) return _cachedIrisTex;
  const W = 512, H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  // แถวบน (y=0 -> v=1) คือกลางรูม่านตาสีดำ, y~0.44H คือวงแสง Collarette สว่างมีมิติ, แถวล่าง (y=H -> v=0) คือขอบม่านตาเข้ม (Limbal Ring)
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
    return (s - 1) / 2147483646;
  };

  // ร่องลึก Crypts และเส้นใยม่านตา Stroma Fibers ซ้อนหลายชั้นให้ดวงตาดูมีชีวิตชีวาไม่แบนทื่อ
  for (let i = 0; i < 380; i++) {
    const x = (i / 380) * W + (rnd() - 0.5) * 2.0;
    const bright = rnd() > 0.42;
    const yStart = H * (0.33 + rnd() * 0.10);
    const yEnd = H * (0.86 + rnd() * 0.08);
    const sway = (rnd() - 0.5) * 6.5;
    const lw = 0.7 + rnd() * 1.65;
    const col = bright
      ? `rgba(255, 255, 255, ${(0.28 + rnd() * 0.42).toFixed(3)})`
      : `rgba(16, 16, 20, ${(0.28 + rnd() * 0.38).toFixed(3)})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.quadraticCurveTo(x + ox + sway, (yStart + yEnd) * 0.52, x + ox + (rnd() - 0.5) * 3.5, yEnd);
      ctx.stroke();
    }
  }

  // วงแหวนหยัก Collarette รอบรูม่านตาเพิ่มประกายความลึกเหมือนอัญมณี
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let ix = 0; ix <= W; ix += 4) {
    const u = (ix / W) * Math.PI * 2;
    const jag = Math.sin(u * 26.0) * 3.5 + Math.cos(u * 13.0) * 2.2;
    const py = H * 0.48 + jag;
    if (ix === 0) ctx.moveTo(ix, py);
    else ctx.lineTo(ix, py);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedIrisTex = tex;
  return tex;
}

// สร้าง Texture ผมสีเข้มรวบตึงพร้อมเส้นผมหงอกสีเทา-ขาวแซมเล็กน้อยอย่างเป็นธรรมชาติ (สำหรับร่างปกติ)
export function createSlickedDarkGrayStreakHairTexture() {
  const W = 512, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  ctx.fillStyle = '#1d181b';
  ctx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 7719;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  // เส้นผมสีเข้มหวีรวบตึงเป็นระเบียบ
  for (let i = 0; i < 480; i++) {
    const x = rnd() * W;
    const w = 0.9 + rnd() * 1.8;
    const sw = (rnd() - 0.5) * 6.0;
    const shade = rnd() > 0.48
      ? `rgba(46, 39, 43, ${0.30 + rnd() * 0.30})`
      : `rgba(14, 11, 13, ${0.35 + rnd() * 0.35})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = shade;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox + (rnd() - 0.5) * 3.0, H);
      ctx.stroke();

      bCtx.strokeStyle = rnd() > 0.5 ? 'rgba(205,205,205,0.36)' : 'rgba(50,50,50,0.36)';
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
      bCtx.stroke();
    }
  }

  // เส้นผมหงอกสีเทาเงินและขาวนวลแซมบางๆ อย่างเป็นธรรมชาติ (ไม่เป็นปื้น)
  for (let i = 0; i < 36; i++) {
    const x = rnd() * W;
    const yStart = rnd() * H * 0.22;
    const yEnd = H * (0.68 + rnd() * 0.32);
    const sw = (rnd() - 0.5) * 7.5;
    const isSilverWhite = rnd() > 0.42;
    const alpha = isSilverWhite ? (0.52 + rnd() * 0.30) : (0.40 + rnd() * 0.26);
    const stroke = isSilverWhite
      ? `rgba(218, 223, 230, ${alpha})`
      : `rgba(156, 162, 172, ${alpha})`;
    const lw = 1.0 + rnd() * 0.95;

    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(x + ox, yStart);
      ctx.quadraticCurveTo(x + ox + sw, (yStart + yEnd) * 0.5, x + ox + sw * 0.35, yEnd);
      ctx.stroke();
    }
  }

  const colorMap = new THREE.CanvasTexture(colC);
  colorMap.wrapS = THREE.RepeatWrapping;
  colorMap.wrapT = THREE.ClampToEdgeWrapping;
  colorMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpC);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  return { colorMap, bumpMap };
}

// สร้าง Texture เส้นผมสีน้ำตาลเข้มเงางามมีมิติเส้นผมเรียงตัวสวย (สำหรับร่างหน้ากาก)
export function createRichDarkBrownHairTexture() {
  const W = 512, H = 512;
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const ctx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0.0, '#3b2114');
  grad.addColorStop(0.48, '#4c2c1b');
  grad.addColorStop(1.0, '#311a0f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  let s = 5521;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < 520; i++) {
    const x = rnd() * W;
    const w = 1.0 + rnd() * 2.0;
    const sw = (rnd() - 0.5) * 5.0;
    const hi = rnd() > 0.52;
    const col = hi
      ? `rgba(108, 66, 42, ${0.24 + rnd() * 0.28})`
      : `rgba(34, 17, 9, ${0.30 + rnd() * 0.34})`;
    for (const ox of [-W, 0, W]) {
      ctx.strokeStyle = col;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + ox, 0);
      ctx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
      ctx.stroke();

      bCtx.strokeStyle = hi ? 'rgba(212,212,212,0.35)' : 'rgba(46,46,46,0.35)';
      bCtx.lineWidth = w;
      bCtx.beginPath();
      bCtx.moveTo(x + ox, 0);
      bCtx.quadraticCurveTo(x + ox + sw, H * 0.5, x + ox, H);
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
  return { colorMap, bumpMap };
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
