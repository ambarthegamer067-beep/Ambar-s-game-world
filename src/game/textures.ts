import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createBMWRoundelTexture(maxAniso = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  // Outer chrome ring
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fillStyle = '#d1d5db';
  ctx.fill();
  // Black border ring
  ctx.beginPath();
  ctx.arc(64, 64, 55, 0, Math.PI * 2);
  ctx.fillStyle = '#111827';
  ctx.fill();
  // Inner quadrants
  ctx.beginPath();
  ctx.arc(64, 64, 38, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  // Blue Bavarian quadrants
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.arc(64, 64, 37, Math.PI, Math.PI * 1.5);
  ctx.closePath();
  ctx.fillStyle = '#0066b1';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.arc(64, 64, 37, 0, Math.PI * 0.5);
  ctx.closePath();
  ctx.fillStyle = '#0066b1';
  ctx.fill();
  // Subtle crisp letters
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('B', 35, 38);
  ctx.fillText('M', 64, 19);
  ctx.fillText('W', 93, 38);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsphaltTexture(maxAniso = 8): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#252930';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle darker worn tire track bands
  const gradL = ctx.createLinearGradient(90, 0, 210, 0);
  gradL.addColorStop(0, 'rgba(15,17,21,0)');
  gradL.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  gradL.addColorStop(1, 'rgba(15,17,21,0)');
  ctx.fillStyle = gradL;
  ctx.fillRect(90, 0, 120, 512);

  const gradR = ctx.createLinearGradient(300, 0, 420, 0);
  gradR.addColorStop(0, 'rgba(15,17,21,0)');
  gradR.addColorStop(0.5, 'rgba(12,14,18,0.28)');
  gradR.addColorStop(1, 'rgba(15,17,21,0)');
  ctx.fillStyle = gradR;
  ctx.fillRect(300, 0, 120, 512);

  // Fine mineral aggregate stone noise
  for (let i = 0; i < 24000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 28 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, Math.random() < 0.25 ? 2 : 1, Math.random() < 0.25 ? 2 : 1);
  }

  // Subtle hairline tar repair cracks
  ctx.strokeStyle = 'rgba(14,16,20,0.42)';
  ctx.lineWidth = 1.4;
  for (let k = 0; k < 5; k++) {
    let cx = Math.random() * 512;
    let cy = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (Math.random() - 0.5) * 32;
      cy += Math.random() * 28;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createAsphaltBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 12000; i++) {
    const v = 90 + Math.floor(Math.random() * 80);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  return tex;
}

export function createCurbStripeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 32);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#e5e7eb' : '#1f242c';
    ctx.fillRect(i * 32, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 1);
  return tex;
}

export function createSkyDomeTexture(
  zenith: string,
  mid: string,
  horizon: string,
  sunGlow: string,
  cloudsOpacity = 0.25,
  starsOpacity = 0
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.42, mid);
  grad.addColorStop(0.54, horizon);
  grad.addColorStop(1.0, horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle stars for dusk/night
  if (starsOpacity > 0) {
    ctx.fillStyle = `rgba(255,255,255,${starsOpacity})`;
    for (let i = 0; i < 420; i++) {
      const sx = Math.random() * 1024;
      const sy = Math.random() * 225;
      const sr = Math.random() < 0.12 ? 1.8 : 0.9;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Soft sunlit horizon scatter glow
  const sg = ctx.createRadialGradient(720, 232, 12, 720, 232, 220);
  sg.addColorStop(0, sunGlow);
  sg.addColorStop(0.35, sunGlow.replace(/[\d.]+\)$/, '0.28)'));
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft drifting wispy clouds
  if (cloudsOpacity > 0) {
    for (let i = 0; i < 34; i++) {
      const cx = Math.random() * 1024;
      const cy = 95 + Math.random() * 145;
      const rw = 55 + Math.random() * 110;
      const rh = 8 + Math.random() * 18;
      const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw);
      cg.addColorStop(0, `rgba(255,248,236,${cloudsOpacity})`);
      cg.addColorStop(1, 'rgba(255,248,236,0)');
      ctx.save();
      ctx.scale(1, rh / rw);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy * (rw / rh), rw, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGroundTexture(maxAniso = 8): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#4e6241';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random();
    if (r < 0.4) ctx.fillStyle = '#586e48';
    else if (r < 0.72) ctx.fillStyle = '#455739';
    else ctx.fillStyle = '#6c6a4a'; // subtle dry Madhya Pradesh grass patch
    ctx.fillRect(x, y, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 28);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSignTexture(
  title: string,
  subtitle = '',
  bg = '#0f4c3a',
  fg = '#f8fafc',
  border = '#e2e8f0'
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 140);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle ? 'bold 46px sans-serif' : 'bold 54px sans-serif';
  ctx.fillText(title, 256, subtitle ? 64 : 80);
  if (subtitle) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 26px sans-serif';
    ctx.fillText(subtitle, 256, 114);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBuildingFacadeTexture(
  baseHex: string,
  windowHex = '#1e293b',
  litHex = '#fde68a',
  cols = 6,
  rows = 5
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  // Subtle stucco streaks
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < 256; y += 16) {
    ctx.fillRect(0, y, 256, 2);
  }
  const padX = 14;
  const padY = 18;
  const cellW = (256 - padX * 2) / cols;
  const cellH = (256 - padY * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = padX + col * cellW + 5;
      const wy = padY + r * cellH + 6;
      const ww = cellW - 10;
      const wh = cellH - 12;
      const isLit = Math.random() < 0.24;
      ctx.fillStyle = isLit ? litHex : windowHex;
      ctx.fillRect(wx, wy, ww, wh);
      // Window frame
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(wx, wy, ww, wh);
      // Balcony ledge
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(wx - 2, wy + wh, ww + 4, 3);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createNumberPlateTexture(plate = 'MP 18 BMW 01'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 26, 64);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('IND', 13, 38);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plate, 140, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSandstoneTexture(baseHex = '#c88c5d', seamHex = '#8d5732'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  // Hand-dressed ashlar stone block bands with tonal variation
  const rows = 12;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * 32;
    const cols = 6;
    const colW = 512 / cols;
    for (let col = -1; col <= cols; col++) {
      const bx = col * colW + offset;
      const by = r * rowH;
      const shade = (Math.random() - 0.5) * 28;
      ctx.fillStyle = shade > 0 ? `rgba(255,240,215,${shade / 160})` : `rgba(45,22,8,${-shade / 140})`;
      ctx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
      // Subtle carved relief horizontal border inside alternate temple bands
      if (r % 3 === 0) {
        ctx.fillStyle = 'rgba(60,30,10,0.16)';
        ctx.fillRect(bx + 6, by + rowH * 0.45, colW - 12, 4);
      }
      ctx.strokeStyle = seamHex;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, colW, rowH);
      ctx.globalAlpha = 1;
    }
  }

  // Fine mineral grain & subtle weathering specks
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,235,205,0.09)' : 'rgba(35,18,6,0.11)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createSandstoneBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, 256, 256);
  const rows = 12;
  const rowH = 256 / rows;
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 3;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const off = (r % 2) * 16;
    for (let x = off; x < 256; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + rowH);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 5000; i++) {
    const v = 100 + Math.floor(Math.random() * 70);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createMarbleTexture(baseHex = '#ede4d3', veinHex = '#c7bba6'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = veinHex;
  ctx.globalAlpha = 0.28;
  for (let i = 0; i < 16; i++) {
    ctx.lineWidth = 0.8 + Math.random() * 2.2;
    ctx.beginPath();
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += (Math.random() - 0.35) * 48;
      y += (Math.random() - 0.35) * 42;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = 1.5;
  for (let g = 0; g <= 256; g += 64) {
    ctx.beginPath();
    ctx.moveTo(g, 0);
    ctx.lineTo(g, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, g);
    ctx.lineTo(256, g);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createCarbonTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.fillStyle = '#12151b';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const alt = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = alt ? '#232833' : '#181c24';
      ctx.fillRect(x, y, 4, 4);
      ctx.fillStyle = alt ? '#181c24' : '#2a303c';
      ctx.fillRect(x + 4, y + 4, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

export function createWaterBumpTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * 256;
    const cy = Math.random() * 256;
    const rw = 18 + Math.random() * 44;
    const rh = 4 + Math.random() * 8;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(220,220,220,0.28)' : 'rgba(55,55,55,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createClockDialTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#fef9eb';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 6;
  ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = i % 3 === 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
    ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
    ctx.stroke();
  }
  // Hands at ~10:10
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(42, 46);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 64);
  ctx.lineTo(94, 44);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

