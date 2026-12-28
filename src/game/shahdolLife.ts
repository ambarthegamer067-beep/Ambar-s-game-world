import * as THREE from 'three';
import { createSignTexture } from './textures';

export type TrafficKind = 'sedan' | 'suv' | 'auto' | 'bus' | 'truck';

export interface LivingTrafficCar {
  mesh: THREE.Group;
  kind: TrafficKind;
  axis: 'x' | 'z';
  lanePos: number;
  pos: number;
  min: number;
  max: number;
  dir: 1 | -1;
  speed: number;
  halfLen: number;
  halfWid: number;
  worldX: number;
  worldZ: number;
}

export interface PoliceUnit {
  mesh: THREE.Group;
  redMat: THREE.MeshBasicMaterial;
  blueMat: THREE.MeshBasicMaterial;
  x: number;
  z: number;
  heading: number;
  patrolAxis: 'x' | 'z';
  patrolLane: number;
  patrolDir: 1 | -1;
  patrolMin: number;
  patrolMax: number;
  speed: number;
  chasing: boolean;
}

export interface Pedestrian {
  mesh: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  worldX: number;
  worldZ: number;
}

export interface MarketCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export interface TalkingVendor {
  mesh: THREE.Group;
  rightArm: THREE.Mesh;
  bubble: THREE.Sprite;
  phrases: THREE.CanvasTexture[];
  worldX: number;
  worldZ: number;
  phase: number;
  currentPhrase: number;
}

export interface ChattingPair {
  mesh: THREE.Group;
  leftA: THREE.Mesh;
  rightA: THREE.Mesh;
  leftB: THREE.Mesh;
  rightB: THREE.Mesh;
  armA: THREE.Mesh;
  armB: THREE.Mesh;
  bubbleA: THREE.Sprite;
  bubbleB: THREE.Sprite;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  t: number;
  dir: 1 | -1;
  speed: number;
  phase: number;
  worldX: number;
  worldZ: number;
  lastLineIdx: number;
}

const bubbleTextureCache = new Map<string, THREE.CanvasTexture>();

export function createSpeechBubbleTexture(
  text: string,
  bgColor = '#fffdf5',
  textColor = '#0f172a',
  borderColor = '#f59e0b'
): THREE.CanvasTexture {
  const key = `${text}|${bgColor}|${textColor}|${borderColor}`;
  const cached = bubbleTextureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 148;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Rounded speech bubble
  const x = 14;
  const y = 12;
  const w = 484;
  const h = 104;
  const r = 34;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(286, y + h);
  ctx.lineTo(256, 142);
  ctx.lineTo(226, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();

  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, y + h / 2 + 2, 444);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  bubbleTextureCache.set(key, tex);
  return tex;
}

function buildAutoRickshaw(): THREE.Group {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshStandardMaterial({ color: 0x0f7640, roughness: 0.42, metalness: 0.25 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45, metalness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.12, metalness: 0.5 });

  // Lower green body tub
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.72, 2.55), greenMat);
  tub.position.set(0, 0.56, 0.08);
  tub.castShadow = true;
  g.add(tub);

  // Tapered nose cowl
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.55), greenMat);
  nose.position.set(0, 0.58, -1.22);
  g.add(nose);

  // Yellow canopy roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 2.2), yellowMat);
  roof.position.set(0, 1.56, 0.18);
  roof.castShadow = true;
  g.add(roof);

  // Yellow upper side pillars & windshield
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.64, 0.08), glassMat);
  ws.position.set(0, 1.2, -0.82);
  ws.rotation.x = 0.2;
  g.add(ws);

  for (const sx of [-0.62, 0.62]) {
    const pF = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), yellowMat);
    pF.position.set(sx, 1.2, -0.78);
    g.add(pF);
    const pR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.22), yellowMat);
    pR.position.set(sx, 1.2, 1.15);
    g.add(pR);
  }

  // Headlight
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 10), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.68, -1.5);
  g.add(hl);

  // 3 wheels (1 front, 2 rear)
  const wGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.18, 10);
  wGeo.rotateZ(Math.PI / 2);
  const wF = new THREE.Mesh(wGeo, darkMat);
  wF.position.set(0, 0.24, -1.2);
  g.add(wF);
  for (const wx of [-0.66, 0.66]) {
    const wR = new THREE.Mesh(wGeo, darkMat);
    wR.position.set(wx, 0.24, 0.92);
    g.add(wR);
  }
  return g;
}

function buildTrafficVehicle(kind: TrafficKind, colorHex: number): { mesh: THREE.Group; halfLen: number; halfWid: number } {
  if (kind === 'auto') return { mesh: buildAutoRickshaw(), halfLen: 1.5, halfWid: 0.75 };

  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.36, metalness: 0.42 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.65 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.9 });
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  if (kind === 'bus') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.75, 9.2), paint);
    body.position.y = 1.78;
    body.castShadow = true;
    g.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.72, 8.6), glassMat);
    band.position.set(0, 2.28, -0.05);
    g.add(band);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.22, 9.22), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    stripe.position.y = 1.4;
    g.add(stripe);
    for (const wx of [-1.22, 1.22]) {
      for (const wz of [-2.8, 2.8]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.34, 12), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.48, wz);
        g.add(w);
      }
    }
    return { mesh: g, halfLen: 4.8, halfWid: 1.35 };
  }

  if (kind === 'truck') {
    const cabMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.42, metalness: 0.3 });
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 2.4), cabMat);
    cab.position.set(0, 1.68, -2.5);
    cab.castShadow = true;
    g.add(cab);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 0.1), glassMat);
    ws.position.set(0, 2.15, -3.72);
    g.add(ws);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.75, 5.4), paint);
    cargo.position.set(0, 2.02, 1.45);
    cargo.castShadow = true;
    g.add(cargo);
    for (const wx of [-1.2, 1.2]) {
      for (const wz of [-2.4, 1.1, 2.8]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.34, 12), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.46, wz);
        g.add(w);
      }
    }
    return { mesh: g, halfLen: 4.3, halfWid: 1.32 };
  }

  const isSUV = kind === 'suv';
  const bodyL = isSUV ? 4.65 : 4.18;
  const bodyW = isSUV ? 2.02 : 1.86;
  const bodyH = isSUV ? 0.88 : 0.72;
  const body = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, bodyL), paint);
  body.position.y = 0.34 + bodyH / 2;
  body.castShadow = true;
  g.add(body);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(bodyW * 0.84, isSUV ? 0.72 : 0.58, isSUV ? 2.9 : 2.15),
    glassMat
  );
  cabin.position.set(0, 0.34 + bodyH + (isSUV ? 0.34 : 0.27), isSUV ? 0.35 : 0.22);
  g.add(cabin);

  // Headlights & Taillights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.08), hlMat);
    hl.position.set(side * (bodyW * 0.34), 0.72, -bodyL / 2 - 0.01);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tlMat);
    tl.position.set(side * (bodyW * 0.32), 0.78, bodyL / 2 + 0.01);
    g.add(tl);
  }

  const wheelR = isSUV ? 0.39 : 0.33;
  for (const wx of [-bodyW * 0.47, bodyW * 0.47]) {
    for (const wz of [-bodyL * 0.32, bodyL * 0.32]) {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 10), tireMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wheelR, wz);
      g.add(w);
    }
  }
  return { mesh: g, halfLen: bodyL / 2 + 0.2, halfWid: bodyW / 2 + 0.1 };
}

export function buildIndianTraffic(group: THREE.Group): LivingTrafficCar[] {
  const cars: LivingTrafficCar[] = [];
  const configs: Array<{ kind: TrafficKind; color: number; axis: 'x' | 'z'; lane: number; min: number; max: number; dir: 1 | -1; speed: number; start: number }> = [
    // East-West Main Town Avenue (Budhar Road / Jay Stambh)
    { kind: 'auto', color: 0x0f7640, axis: 'x', lane: 5.5, min: -420, max: 420, dir: 1, speed: 12, start: -80 },
    { kind: 'sedan', color: 0xf8fafc, axis: 'x', lane: 5.5, min: -420, max: 420, dir: 1, speed: 17, start: -240 },
    { kind: 'suv', color: 0x1e293b, axis: 'x', lane: 5.5, min: -420, max: 420, dir: 1, speed: 19, start: 110 },
    { kind: 'auto', color: 0x0f7640, axis: 'x', lane: -5.5, min: -420, max: 420, dir: -1, speed: 13, start: 60 },
    { kind: 'sedan', color: 0x991b1b, axis: 'x', lane: -5.5, min: -420, max: 420, dir: -1, speed: 18, start: 230 },
    { kind: 'bus', color: 0x1d4ed8, axis: 'x', lane: -5.5, min: -420, max: 420, dir: -1, speed: 14, start: -180 },
    // North-South Main Town Avenue
    { kind: 'sedan', color: 0x64748b, axis: 'z', lane: -5.5, min: -420, max: 420, dir: 1, speed: 16, start: -150 },
    { kind: 'auto', color: 0x0f7640, axis: 'z', lane: -5.5, min: -420, max: 420, dir: 1, speed: 11, start: 95 },
    { kind: 'suv', color: 0xf1f5f9, axis: 'z', lane: -5.5, min: -420, max: 420, dir: 1, speed: 19, start: 260 },
    { kind: 'sedan', color: 0xd97706, axis: 'z', lane: 5.5, min: -420, max: 420, dir: -1, speed: 17, start: 170 },
    { kind: 'auto', color: 0x0f7640, axis: 'z', lane: 5.5, min: -420, max: 420, dir: -1, speed: 12, start: -40 },
    { kind: 'suv', color: 0x0f766e, axis: 'z', lane: 5.5, min: -420, max: 420, dir: -1, speed: 18, start: -270 },
    // Station Road & University Road
    { kind: 'auto', color: 0x0f7640, axis: 'x', lane: -69, min: -250, max: -20, dir: 1, speed: 11, start: -190 },
    { kind: 'sedan', color: 0x334155, axis: 'x', lane: -75, min: -250, max: -20, dir: -1, speed: 14, start: -80 },
    { kind: 'sedan', color: 0xe2e8f0, axis: 'x', lane: -197, min: 20, max: 270, dir: 1, speed: 15, start: 120 },
    { kind: 'suv', color: 0x1e3a8a, axis: 'x', lane: -203, min: 20, max: 270, dir: -1, speed: 16, start: 210 },
    // NH-43 Ring Bypass Highway (Buses, Trucks & Fast Cars!)
    { kind: 'truck', color: 0x15803d, axis: 'x', lane: -424, min: -420, max: 420, dir: 1, speed: 24, start: -150 },
    { kind: 'sedan', color: 0xf8fafc, axis: 'x', lane: -435, min: -420, max: 420, dir: 1, speed: 32, start: 110 },
    { kind: 'bus', color: 0xb91c1c, axis: 'x', lane: 436, min: -420, max: 420, dir: -1, speed: 25, start: 160 },
    { kind: 'truck', color: 0x1d4ed8, axis: 'z', lane: 424, min: -420, max: 420, dir: 1, speed: 23, start: -100 },
    { kind: 'suv', color: 0xeab308, axis: 'z', lane: 436, min: -420, max: 420, dir: -1, speed: 31, start: 210 },
    { kind: 'truck', color: 0x0f766e, axis: 'z', lane: -436, min: -420, max: 420, dir: -1, speed: 24, start: 40 },
    { kind: 'sedan', color: 0x64748b, axis: 'z', lane: -424, min: -420, max: 420, dir: 1, speed: 30, start: -240 },
  ];

  for (const cfg of configs) {
    const { mesh, halfLen, halfWid } = buildTrafficVehicle(cfg.kind, cfg.color);
    let worldX = 0;
    let worldZ = 0;
    if (cfg.axis === 'x') {
      worldX = cfg.start;
      worldZ = cfg.lane;
      mesh.rotation.y = cfg.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    } else {
      worldX = cfg.lane;
      worldZ = cfg.start;
      mesh.rotation.y = cfg.dir === 1 ? Math.PI : 0;
    }
    mesh.position.set(worldX, 0, worldZ);
    group.add(mesh);
    cars.push({
      mesh,
      kind: cfg.kind,
      axis: cfg.axis,
      lanePos: cfg.lane,
      pos: cfg.start,
      min: cfg.min,
      max: cfg.max,
      dir: cfg.dir,
      speed: cfg.speed,
      halfLen,
      halfWid,
      worldX,
      worldZ,
    });
  }
  return cars;
}

export function buildPolicePatrols(group: THREE.Group): PoliceUnit[] {
  const units: PoliceUnit[] = [];
  const signTex = createSignTexture('MP POLICE', 'SHAHDOL · 112', '#1e3a8a', '#f8fafc', '#ef4444');

  const patrols: Array<{ axis: 'x' | 'z'; lane: number; dir: 1 | -1; min: number; max: number; start: number }> = [
    { axis: 'x', lane: 5.5, dir: 1, min: -350, max: 350, start: 85 },
    { axis: 'z', lane: -5.5, dir: 1, min: -350, max: 350, start: -120 },
    { axis: 'x', lane: -425, dir: 1, min: -400, max: 400, start: -60 },
    { axis: 'z', lane: 424, dir: -1, min: -400, max: 400, start: 180 },
  ];

  for (const p of patrols) {
    const g = new THREE.Group();
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.35 });
    const blueStripeMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.35, metalness: 0.4 });
    const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.65 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.9 });

    // Bolero/Scorpio style MP Police SUV silhouette
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.9, 4.7), whiteMat);
    body.position.y = 0.82;
    body.castShadow = true;
    g.add(body);

    const stripeB = new THREE.Mesh(new THREE.BoxGeometry(2.07, 0.22, 4.72), blueStripeMat);
    stripeB.position.y = 0.72;
    g.add(stripeB);
    const stripeR = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.1, 4.73), redStripeMat);
    stripeR.position.y = 0.86;
    g.add(stripeR);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.78, 3.05), glassMat);
    cabin.position.set(0, 1.62, 0.22);
    g.add(cabin);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.14, 3.12), whiteMat);
    roof.position.set(0, 2.02, 0.22);
    g.add(roof);

    // MP POLICE side signage
    const sideSign = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.36),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sideSign.rotation.y = Math.PI / 2;
    sideSign.position.set(1.04, 1.02, 0);
    g.add(sideSign);
    const sideSignL = sideSign.clone();
    sideSignL.rotation.y = -Math.PI / 2;
    sideSignL.position.x = -1.04;
    g.add(sideSignL);

    // Flashing Red & Blue Siren Lightbar
    const redMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const blueMat = new THREE.MeshBasicMaterial({ color: 0x2288ff });
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 0.32), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    barBase.position.set(0, 2.13, -0.35);
    g.add(barBase);
    const redLamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.26), redMat);
    redLamp.position.set(-0.34, 2.22, -0.35);
    g.add(redLamp);
    const blueLamp = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.26), blueMat);
    blueLamp.position.set(0.34, 2.22, -0.35);
    g.add(blueLamp);

    // Wheels
    for (const wx of [-0.96, 0.96]) {
      for (const wz of [-1.45, 1.45]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.26, 12), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.4, wz);
        g.add(w);
      }
    }

    const x = p.axis === 'x' ? p.start : p.lane;
    const z = p.axis === 'z' ? p.start : p.lane;
    const heading = p.axis === 'x' ? (p.dir === 1 ? -Math.PI / 2 : Math.PI / 2) : (p.dir === 1 ? Math.PI : 0);
    g.position.set(x, 0, z);
    g.rotation.y = heading;
    group.add(g);

    units.push({
      mesh: g,
      redMat,
      blueMat,
      x,
      z,
      heading,
      patrolAxis: p.axis,
      patrolLane: p.lane,
      patrolDir: p.dir,
      patrolMin: p.min,
      patrolMax: p.max,
      speed: 20,
      chasing: false,
    });
  }
  return units;
}

export function buildShahdolMarket(
  group: THREE.Group,
  colliders: MarketCollider[],
  stringBulbMat: THREE.MeshStandardMaterial
) {
  const bazaar = new THREE.Group();

  const shops: Array<{ x: number; z: number; w: number; h: number; d: number; name: string; sub: string; bg: string; awning: number; rotY: number }> = [
    // New Market South Side (facing Jay Stambh / Budhar Road North!)
    { x: 42, z: 24, w: 16, h: 7.5, d: 11, name: 'SHAHDOL SWEETS', sub: 'MITHAI · NAMKEEN', bg: '#7c2d12', awning: 0xea580c, rotY: Math.PI },
    { x: 60, z: 24, w: 16, h: 8.2, d: 11, name: 'MAIKAL GARMENTS', sub: 'FASHION · KURTA', bg: '#1e3a8a', awning: 0x2563eb, rotY: Math.PI },
    { x: 78, z: 24, w: 16, h: 7.2, d: 11, name: 'CHAI & SNACKS', sub: 'FRESH TEA · SAMOSA', bg: '#065f46', awning: 0x10b981, rotY: Math.PI },
    { x: 96, z: 24, w: 16, h: 8.5, d: 11, name: 'SOHAGPUR JEWELS', sub: 'GOLD · SILVER', bg: '#713f12', awning: 0xeab308, rotY: Math.PI },
    { x: 114, z: 24, w: 16, h: 7.8, d: 11, name: 'MOBILE ZONE', sub: '5G · REPAIR', bg: '#1e293b', awning: 0x0ea5e9, rotY: Math.PI },
    { x: 132, z: 24, w: 16, h: 7.4, d: 11, name: 'CITY PHARMACY', sub: 'OPEN 24×7', bg: '#991b1b', awning: 0xef4444, rotY: Math.PI },
    // Opposite West Market Row (near Station approach!)
    { x: -46, z: 24, w: 16, h: 7.5, d: 11, name: 'NEW BAZAAR', sub: 'SHAHDOL MARKET', bg: '#581c87', awning: 0xa855f7, rotY: Math.PI },
    { x: -64, z: 24, w: 16, h: 7.2, d: 11, name: 'KIRANA MART', sub: 'DAILY NEEDS', bg: '#14532d', awning: 0x22c55e, rotY: Math.PI },
    { x: -82, z: 24, w: 16, h: 8.0, d: 11, name: 'JUICE & LASSI', sub: 'COLD BAR', bg: '#9a3412', awning: 0xf59e0b, rotY: Math.PI },
    { x: -100, z: 24, w: 16, h: 7.6, d: 11, name: 'AUTO SPARES', sub: 'TYRES · PARTS', bg: '#0f172a', awning: 0x3b82f6, rotY: Math.PI },
    // Market North Side near Indira Chowk
    { x: 46, z: -24, w: 16, h: 7.8, d: 11, name: 'ROYAL BAKERY', sub: 'CAKES · COFFEE', bg: '#7f1d1d', awning: 0xf43f5e, rotY: 0 },
    { x: 136, z: -24, w: 18, h: 8.4, d: 11, name: 'ELECTRONICS HUB', sub: 'TV · LAPTOPS', bg: '#1e3a8a', awning: 0x0284c7, rotY: 0 },
  ];

  const creamMat = new THREE.MeshStandardMaterial({ color: 0xeae0cf, roughness: 0.78 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });

  for (const s of shops) {
    const sg = new THREE.Group();
    sg.position.set(s.x, 0, s.z);
    sg.rotation.y = s.rotY;

    const building = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, s.d), creamMat);
    building.position.y = s.h / 2;
    building.castShadow = true;
    building.receiveShadow = true;
    sg.add(building);

    // Shop shutter & glowing glass storefront
    const front = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 0.78, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x2a1f16, emissive: 0xfde68a, emissiveIntensity: 0.28, roughness: 0.4 })
    );
    front.position.set(0, 1.65, s.d / 2 + 0.05);
    sg.add(front);

    // Slanted colorful cloth awning
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 0.9, 0.16, 2.8),
      new THREE.MeshStandardMaterial({ color: s.awning, roughness: 0.78 })
    );
    awning.position.set(0, 3.55, s.d / 2 + 1.2);
    awning.rotation.x = 0.28;
    awning.castShadow = true;
    sg.add(awning);

    // Bold Shop Signboard
    const sTex = createSignTexture(s.name, s.sub, s.bg, '#fef9c3', '#f8fafc');
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(s.w * 0.86, 1.8, 0.35),
      new THREE.MeshStandardMaterial({ map: sTex, roughness: 0.45 })
    );
    board.position.set(0, 4.85, s.d / 2 + 0.22);
    sg.add(board);

    bazaar.add(sg);
    colliders.push({
      minX: s.x - s.w / 2 - 0.3,
      maxX: s.x + s.w / 2 + 0.3,
      minZ: s.z - s.d / 2 - 0.3,
      maxZ: s.z + s.d / 2 + 0.3,
      label: s.name,
    });
  }

  // Roadside Fruit & Vegetable Thela Carts along Market sidewalk!
  const fruitColors = [0xf97316, 0x22c55e, 0xef4444, 0xfacc15, 0xa855f7];
  const stallCoords: Array<[number, number, number]> = [
    [48, 13.8, 0], [64, 13.8, 0], [86, 13.8, 0], [108, 13.8, 0], [126, 13.8, 0],
    [-52, 13.8, 0], [-74, 13.8, 0], [-92, 13.8, 0],
    [13.5, 48, Math.PI / 2], [13.5, 68, Math.PI / 2], [13.5, 88, Math.PI / 2],
    [-13.5, 52, Math.PI / 2], [-13.5, 74, Math.PI / 2],
  ];

  stallCoords.forEach(([sx, sz, rot], idx) => {
    const st = new THREE.Group();
    st.position.set(sx, 0, sz);
    st.rotation.y = rot;
    const cart = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 1.5), woodMat);
    cart.position.y = 0.72;
    cart.castShadow = true;
    st.add(cart);
    // Colorful umbrella/canopy over stall
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.14, 1.9),
      new THREE.MeshStandardMaterial({ color: fruitColors[idx % fruitColors.length], roughness: 0.75 })
    );
    canopy.position.y = 2.65;
    st.add(canopy);
    for (const px of [-1.4, 1.4]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6), woodMat);
      pole.position.set(px, 1.75, 0);
      st.add(pole);
    }
    // Stacked colorful fruits/veggies mounds
    for (let k = -1; k <= 1; k++) {
      const crate = new THREE.Mesh(
        new THREE.BoxGeometry(0.85, 0.28, 1.05),
        new THREE.MeshStandardMaterial({ color: fruitColors[(idx + k + 5) % fruitColors.length], roughness: 0.68 })
      );
      crate.position.set(k * 0.96, 1.28, 0);
      st.add(crate);
    }
    bazaar.add(st);
  });

  // Festive overhead market archway & glowing string bulbs crossing Budhar Bazaar
  const archTex = createSignTexture('SHAHDOL MAIN BAZAAR', 'NEW MARKET · INDIRA CHOWK', '#7c2d12', '#fef08a', '#f59e0b');
  for (const ax of [52, 128]) {
    const beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 2.2, 22),
      new THREE.MeshStandardMaterial({ map: archTex, roughness: 0.45 })
    );
    beam.position.set(ax, 8.6, 0);
    bazaar.add(beam);
    for (const az of [-11, 11]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.1, 9.5, 1.1), new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.6 }));
      p.position.set(ax, 4.75, az);
      bazaar.add(p);
    }
  }

  // Warm bazaar hanging string lights across the street
  const bulbGeo = new THREE.SphereGeometry(0.2, 6, 6);
  for (const lx of [66, 80, 96, 112]) {
    for (let z = -9; z <= 9; z += 3) {
      const sag = Math.cos((z / 9) * (Math.PI / 2)) * 0.7;
      const bulb = new THREE.Mesh(bulbGeo, stringBulbMat);
      bulb.position.set(lx, 7.6 - sag, z);
      bazaar.add(bulb);
    }
  }

  group.add(bazaar);
}

export function buildPedestrians(group: THREE.Group): Pedestrian[] {
  const people: Pedestrian[] = [];
  const shirtPalette = [0xef4444, 0x2563eb, 0x16a34a, 0xeab308, 0xa855f7, 0xf97316, 0xec4899, 0x0ea5e9, 0xf8fafc, 0x14b8a6];
  const pantPalette = [0x1e293b, 0x334155, 0x3f3f46, 0x1e3a8a, 0x451a03];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 });

  const routes: Array<[number, number, number, number]> = [
    // New Market South Sidewalk (bustling crowd!)
    [35, 16.2, 138, 16.2], [136, 16.5, 42, 16.5], [52, 15.8, 118, 15.8],
    [88, 16.4, 38, 16.4], [128, 16.0, 72, 16.0], [45, 16.1, 95, 16.1],
    [60, 16.7, 132, 16.7], [110, 15.9, 55, 15.9],
    // West Market Sidewalk
    [-42, 16.2, -106, 16.2], [-102, 16.5, -45, 16.5], [-55, 15.9, -92, 15.9], [-88, 16.4, -48, 16.4],
    // North Sidewalk near BMW Showroom HQ
    [38, -14.8, 135, -14.8], [130, -15.4, 42, -15.4], [62, -14.5, 112, -14.5],
    // Jay Stambh Chowk Perimeter Walking
    [16, -24, 16, 24], [-16, 24, -16, -24], [-22, 16, 22, 16], [22, -16, -22, -16],
    // South Main Bazaar Sidewalk
    [15.8, 38, 15.8, 110], [16.2, 108, 16.2, 42], [-15.8, 42, -15.8, 105], [-16.2, 102, -16.2, 45],
    // Virateshwar Mandir Courtyard Pilgrims!
    [242, 316, 286, 316], [286, 344, 242, 344], [244, 312, 244, 346], [282, 348, 282, 314],
    [252, 312, 276, 312],
    // Mohan Ram Talab Lakeside Promenade Walkers!
    [-234, 132, -96, 132], [-96, 238, -234, 238], [-94, 140, -94, 228], [-236, 228, -236, 140],
    // Shahdol Railway Station Forecourt Commuters!
    [-238, -104, -238, -42], [-234, -44, -234, -100], [-222, -60, -160, -60], [-165, -84, -225, -84],
    // University Campus Students!
    [240, -162, 310, -162], [308, -172, 242, -172], [255, -182, 295, -182],
    // Collectorate Road
    [-136, -206, -82, -206], [-84, -208, -134, -208],
    // Banganga Mela Ground Spectators
    [138, 102, 178, 102], [175, 192, 132, 192],
  ];

  routes.forEach(([x1, z1, x2, z2], idx) => {
    const g = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtPalette[idx % shirtPalette.length], roughness: 0.78 });
    const pantMat = new THREE.MeshStandardMaterial({ color: pantPalette[idx % pantPalette.length], roughness: 0.85 });

    // Head + hair cap
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
    head.position.y = 1.58;
    head.castShadow = true;
    g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
    hair.position.y = 1.61;
    g.add(hair);

    // Torso (kurta/shirt)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), shirtMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    g.add(torso);

    // Arms (pivot at shoulder)
    const armGeo = new THREE.BoxGeometry(0.12, 0.52, 0.14);
    armGeo.translate(0, -0.22, 0);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.28, 1.36, 0);
    g.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.28, 1.36, 0);
    g.add(rightArm);

    // Legs (pivot at hip)
    const legGeo = new THREE.BoxGeometry(0.16, 0.78, 0.18);
    legGeo.translate(0, -0.36, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantMat);
    leftLeg.position.set(-0.12, 0.78, 0);
    g.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, pantMat);
    rightLeg.position.set(0.12, 0.78, 0);
    g.add(rightLeg);

    const t = (idx * 0.29) % 1;
    const wx = x1 + (x2 - x1) * t;
    const wz = z1 + (z2 - z1) * t;
    g.position.set(wx, 0, wz);
    group.add(g);

    people.push({
      mesh: g,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      x1,
      z1,
      x2,
      z2,
      t,
      dir: idx % 2 === 0 ? 1 : -1,
      speed: 1.5 + (idx % 5) * 0.35,
      phase: idx * 1.1,
      worldX: wx,
      worldZ: wz,
    });
  });

  return people;
}

export function buildTalkingVendors(group: THREE.Group): TalkingVendor[] {
  const vendors: TalkingVendor[] = [];
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbf7b3b, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.92 });
  const shirtColors = [0xf59e0b, 0x10b981, 0xef4444, 0x3b82f6, 0xeab308, 0xf97316];
  const dhotiMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.85 });

  const vendorSpots: Array<{ x: number; z: number; rotY: number; lines: string[]; accent: string }> = [
    { x: 48, z: 15.1, rotY: Math.PI, lines: ['Bhaiya sabji le lo!', 'Taaza tamatar ₹40!', 'Aloo pyaaz sasta!'], accent: '#16a34a' },
    { x: 64, z: 15.1, rotY: Math.PI, lines: ['Meetha aam le lo!', 'Fresh fruit ₹80!', 'Bhaiya seb taaze!'], accent: '#ea580c' },
    { x: 86, z: 15.1, rotY: Math.PI, lines: ['Garama-garam chai!', 'Samosa ₹15!', 'Adrak chai le lo!'], accent: '#b45309' },
    { x: 108, z: 15.1, rotY: Math.PI, lines: ['Bhaiya sabji le lo!', 'Palak bhindi fresh!', 'Hari mirch dhaniya!'], accent: '#15803d' },
    { x: 126, z: 15.1, rotY: Math.PI, lines: ['Mithai le lo bhaiya!', 'Taazi jalebi!', 'Kulhad lassi ₹40!'], accent: '#c026d3' },
    { x: -52, z: 15.1, rotY: Math.PI, lines: ['Bhaiya sabji le lo!', 'Gobhi matar taaza!', 'Saste daam mein!'], accent: '#16a34a' },
    { x: -74, z: 15.1, rotY: Math.PI, lines: ['Kela santra le lo!', 'Ekdam fresh fruit!', 'Bolo bhaiya kitna?'], accent: '#ca8a04' },
    { x: -92, z: 15.1, rotY: Math.PI, lines: ['Thandi lassi le lo!', 'Ganne ka ras ₹20!', 'Idhar aao bhaiya!'], accent: '#0284c7' },
    { x: 14.9, z: 48, rotY: -Math.PI / 2, lines: ['Bhaiya sabji le lo!', 'Baingan bhindi le lo!', 'Bilkul taaza maal!'], accent: '#16a34a' },
    { x: 14.9, z: 68, rotY: -Math.PI / 2, lines: ['Chai piyo bhaiya!', 'Poha jalebi garam!', 'Aa jao idhar!'], accent: '#d97706' },
    { x: -14.9, z: 52, rotY: Math.PI / 2, lines: ['Bhaiya sabji le lo!', 'Tamatar ₹35 kilo!', 'Fresh nimbu mirchi!'], accent: '#15803d' },
  ];

  vendorSpots.forEach((v, idx) => {
    const g = new THREE.Group();
    g.position.set(v.x, 0, v.z);
    g.rotation.y = v.rotY;

    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[idx % shirtColors.length], roughness: 0.8 });

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), skinMat);
    head.position.y = 1.62;
    g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    hair.position.y = 1.65;
    g.add(hair);

    // Gamcha (towel on shoulder) for authentic Indian thela vendor look
    const gamcha = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.5, 0.28),
      new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xdc2626 : 0x16a34a, roughness: 0.9 })
    );
    gamcha.position.set(-0.2, 1.24, 0);
    g.add(gamcha);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.26), shirtMat);
    torso.position.y = 1.15;
    torso.castShadow = true;
    g.add(torso);

    const armGeo = new THREE.BoxGeometry(0.13, 0.52, 0.14);
    armGeo.translate(0, -0.22, 0);
    const leftArm = new THREE.Mesh(armGeo, shirtMat);
    leftArm.position.set(-0.3, 1.38, 0);
    g.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, shirtMat);
    rightArm.position.set(0.3, 1.38, 0);
    rightArm.rotation.z = -2.4;
    g.add(rightArm);

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.78, 0.22), dhotiMat);
    legs.position.y = 0.44;
    g.add(legs);

    const phrases = v.lines.map((line) => createSpeechBubbleTexture(line, '#fffbeb', '#1e293b', v.accent));
    const bubbleMat = new THREE.SpriteMaterial({ map: phrases[0], transparent: true, depthTest: false });
    const bubble = new THREE.Sprite(bubbleMat);
    bubble.position.set(0, 3.65, 0);
    bubble.scale.set(4.6, 1.32, 1);
    bubble.visible = true;
    g.add(bubble);

    group.add(g);
    vendors.push({
      mesh: g,
      rightArm,
      bubble,
      phrases,
      worldX: v.x,
      worldZ: v.z,
      phase: idx * 1.45,
      currentPhrase: 0,
    });
  });

  return vendors;
}

export const CHAT_PAIR_LINES = [
  'Kaisa hai bhai?',
  'BMW dekh kya lag rahi!',
  'Chai peene chale?',
  'Bazaar chal sabji lene',
  'Mast gaadi hai yaar!',
  'Sahi bola bhai!',
  'Aaj toh bheed hai',
  'Showroom naya khula hai!',
];

export function buildChattingPairs(group: THREE.Group): ChattingPair[] {
  const pairs: ChattingPair[] = [];
  const shirtA = [0x0ea5e9, 0xef4444, 0xa855f7, 0x10b981, 0xf97316, 0x3b82f6];
  const shirtB = [0xfacc15, 0xf8fafc, 0xec4899, 0x14b8a6, 0x6366f1, 0x22c55e];
  const pantMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.78 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.92 });

  const routes: Array<[number, number, number, number]> = [
    [38, 17.6, 128, 17.6],
    [122, 18.2, 46, 18.2],
    [-46, 17.8, -102, 17.8],
    [48, -16.6, 124, -16.6],
    [17.6, 42, 17.6, 104],
    [-17.6, 48, -17.6, 98],
    [-228, 134, -104, 134],
    [-232, -52, -232, -96],
    [248, -166, 304, -166],
    [244, 314, 284, 314],
  ];

  const makePerson = (shirtHex: number, offsetX: number, yaw: number) => {
    const p = new THREE.Group();
    p.position.set(offsetX, 0, 0);
    p.rotation.y = yaw;
    const sMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.78 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 9, 7), skinMat);
    head.position.y = 1.58;
    p.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.19, 9, 5, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat);
    hair.position.y = 1.61;
    p.add(hair);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.24), sMat);
    torso.position.y = 1.12;
    torso.castShadow = true;
    p.add(torso);
    const armGeo = new THREE.BoxGeometry(0.12, 0.5, 0.13);
    armGeo.translate(0, -0.21, 0);
    const talkArm = new THREE.Mesh(armGeo, sMat);
    talkArm.position.set(offsetX < 0 ? 0.28 : -0.28, 1.36, 0);
    p.add(talkArm);
    const otherArm = new THREE.Mesh(armGeo, sMat);
    otherArm.position.set(offsetX < 0 ? -0.28 : 0.28, 1.36, 0);
    p.add(otherArm);
    const legGeo = new THREE.BoxGeometry(0.16, 0.76, 0.17);
    legGeo.translate(0, -0.35, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantMat);
    leftLeg.position.set(-0.11, 0.76, 0);
    p.add(leftLeg);
    const rightLeg = new THREE.Mesh(legGeo, pantMat);
    rightLeg.position.set(0.11, 0.76, 0);
    p.add(rightLeg);
    return { p, leftLeg, rightLeg, talkArm };
  };

  routes.forEach(([x1, z1, x2, z2], idx) => {
    const g = new THREE.Group();
    const a = makePerson(shirtA[idx % shirtA.length], -0.46, 0.25);
    const b = makePerson(shirtB[idx % shirtB.length], 0.46, -0.25);
    g.add(a.p);
    g.add(b.p);

    const texA = createSpeechBubbleTexture(CHAT_PAIR_LINES[idx % CHAT_PAIR_LINES.length], '#f0f9ff', '#0f172a', '#0284c7');
    const bubbleA = new THREE.Sprite(new THREE.SpriteMaterial({ map: texA, transparent: true, depthTest: false }));
    bubbleA.position.set(-0.55, 2.45, 0);
    bubbleA.scale.set(3.2, 0.92, 1);
    g.add(bubbleA);

    const texB = createSpeechBubbleTexture(CHAT_PAIR_LINES[(idx + 1) % CHAT_PAIR_LINES.length], '#fefce8', '#0f172a', '#eab308');
    const bubbleB = new THREE.Sprite(new THREE.SpriteMaterial({ map: texB, transparent: true, depthTest: false }));
    bubbleB.position.set(0.55, 2.45, 0);
    bubbleB.scale.set(3.2, 0.92, 1);
    bubbleB.visible = false;
    g.add(bubbleB);

    const t = (idx * 0.31) % 1;
    const wx = x1 + (x2 - x1) * t;
    const wz = z1 + (z2 - z1) * t;
    g.position.set(wx, 0, wz);
    group.add(g);

    pairs.push({
      mesh: g,
      leftA: a.leftLeg,
      rightA: a.rightLeg,
      leftB: b.leftLeg,
      rightB: b.rightLeg,
      armA: a.talkArm,
      armB: b.talkArm,
      bubbleA,
      bubbleB,
      x1,
      z1,
      x2,
      z2,
      t,
      dir: idx % 2 === 0 ? 1 : -1,
      speed: 1.45 + (idx % 3) * 0.25,
      phase: idx * 1.3,
      worldX: wx,
      worldZ: wz,
      lastLineIdx: -1,
    });
  });

  return pairs;
}
