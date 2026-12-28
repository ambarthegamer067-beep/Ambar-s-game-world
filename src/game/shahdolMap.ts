import * as THREE from 'three';
import { SHAHDOL_PROPERTIES, ShahdolProperty, BMW_CATALOG } from './bmwCatalog';
import { buildBMWModel } from './bmwBuilder';
import {
  createAsphaltBumpTexture,
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createClockDialTexture,
  createCurbStripeTexture,
  createGroundTexture,
  createMarbleTexture,
  createSandstoneBumpTexture,
  createSandstoneTexture,
  createSignTexture,
  createWaterBumpTexture,
} from './textures';

import {
  ChattingPair,
  LivingTrafficCar,
  Pedestrian,
  PoliceUnit,
  TalkingVendor,
  buildChattingPairs,
  buildIndianTraffic,
  buildPedestrians,
  buildPolicePatrols,
  buildShahdolMarket,
  buildTalkingVendors,
} from './shahdolLife';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

export interface ShowroomVisual {
  property: ShahdolProperty;
  beaconMat: THREE.MeshBasicMaterial;
  signTrimMat: THREE.MeshStandardMaterial;
  turntable: THREE.Group | null;
}

export interface ShahdolWorld {
  colliders: ColliderBox[];
  traffic: LivingTrafficCar[];
  police: PoliceUnit[];
  pedestrians: Pedestrian[];
  vendors: TalkingVendor[];
  chatPairs: ChattingPair[];
  trainGroup: THREE.Group;
  jailSpawn: { x: number; z: number; heading: number };
  lampBulbsMat: THREE.MeshStandardMaterial;
  skyDome: THREE.Mesh;
  showroomVisuals: Map<string, ShowroomVisual>;
  waterMeshes: THREE.Mesh[];
  flagMesh: THREE.Mesh | null;
  updatePropertyOwnership: (ownedIds: string[]) => void;
  updateDayNight: (nightFactor: number) => void;
}

export const WORLD_PLAY_RADIUS = 500;

function addRoadStrip(
  group: THREE.Group,
  x: number,
  z: number,
  width: number,
  length: number,
  rotationY: number,
  yOffset: number,
  asphaltMat: THREE.MeshStandardMaterial,
  isHighway = false
) {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, asphaltMat);
  mesh.position.set(x, yOffset, z);
  mesh.rotation.y = rotationY;
  mesh.receiveShadow = true;
  group.add(mesh);

  // Painted black-and-white Indian road curb shoulders
  const curbTex = createCurbStripeTexture();
  const curbMat = new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.85 });
  const lineMat = new THREE.MeshBasicMaterial({
    color: isHighway ? 0xfacc15 : 0xe5e7eb,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const whiteMat = new THREE.MeshBasicMaterial({
    color: 0xf1f5f9,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const markingGroup = new THREE.Group();
  markingGroup.position.set(x, yOffset + 0.014, z);
  markingGroup.rotation.y = rotationY;

  // Dashed center line
  const dashLen = 4.5;
  const gapLen = 5.5;
  const step = dashLen + gapLen;
  const count = Math.floor(length / step);
  const dashGeo = new THREE.PlaneGeometry(isHighway ? 0.45 : 0.28, dashLen);
  dashGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < count; i++) {
    const lz = -length / 2 + i * step + step / 2;
    const d = new THREE.Mesh(dashGeo, lineMat);
    d.position.z = lz;
    markingGroup.add(d);
  }

  // Edge stripes
  const edgeGeo = new THREE.PlaneGeometry(0.24, length - 4);
  edgeGeo.rotateX(-Math.PI / 2);
  const edgeL = new THREE.Mesh(edgeGeo, whiteMat);
  edgeL.position.x = -width / 2 + 0.65;
  markingGroup.add(edgeL);
  const edgeR = edgeL.clone();
  edgeR.position.x = width / 2 - 0.65;
  markingGroup.add(edgeR);

  // Low curbs
  const curbGeo = new THREE.BoxGeometry(0.55, 0.14, length - 1);
  const cL = new THREE.Mesh(curbGeo, curbMat);
  cL.position.set(-width / 2 - 0.26, 0.03, 0);
  markingGroup.add(cL);
  const cR = cL.clone();
  cR.position.x = width / 2 + 0.26;
  markingGroup.add(cR);

  group.add(markingGroup);
}

function addHighwayGantry(group: THREE.Group, x: number, z: number, rotY: number, title: string, subtitle: string) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.78, roughness: 0.36 });
  for (const sx of [-11.5, 11.5]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8.2, 8), steelMat);
    pole.position.set(sx, 4.1, 0);
    pole.castShadow = true;
    g.add(pole);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(24, 0.55, 0.55), steelMat);
  truss.position.set(0, 7.6, 0);
  g.add(truss);

  const signTex = createSignTexture(title, subtitle, '#0b5c3e', '#f8fafc', '#f8fafc');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(11.6, 3.2, 0.28), [
    steelMat, steelMat, steelMat, steelMat, signMat, signMat,
  ]);
  board.position.set(0, 7.6, 0);
  board.castShadow = true;
  g.add(board);

  group.add(g);
}

function addStreetLamp(group: THREE.Group, x: number, z: number, rotY: number, bulbMat: THREE.MeshStandardMaterial) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.45 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.2, 8), poleMat);
  pole.position.y = 3.1;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.14), poleMat);
  arm.position.set(0.7, 6.1, 0);
  g.add(arm);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.28), bulbMat);
  bulb.position.set(1.3, 5.98, 0);
  g.add(bulb);
  group.add(g);
}

function buildJayStambhChowk(group: THREE.Group, colliders: ColliderBox[], lampBulbMat: THREE.MeshStandardMaterial) {
  const chowk = new THREE.Group();
  const marbleTex = createMarbleTexture('#efe6d5', '#c8bba6');
  const sandTex = createSandstoneTexture('#c99364', '#8e5e38');
  const sandBump = createSandstoneBumpTexture();

  const stoneMat = new THREE.MeshStandardMaterial({ map: sandTex, bumpMap: sandBump, bumpScale: 0.06, roughness: 0.72 });
  const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.35, metalness: 0.08 });
  const darkStoneMat = new THREE.MeshStandardMaterial({ color: 0x8d5b3e, bumpMap: sandBump, bumpScale: 0.05, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b91a, metalness: 0.92, roughness: 0.18, envMapIntensity: 1.5 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x38693a, roughness: 0.92 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.75, roughness: 0.42 });
  const marigoldMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.8 });

  // Outer asphalt roundabout ring
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.88 });
  const ring = new THREE.Mesh(new THREE.CircleGeometry(30, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  ring.receiveShadow = true;
  chowk.add(ring);

  // Inner landscaped circular curb + striped heritage border
  const curb = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.8, 0.62, 40), darkStoneMat);
  curb.position.y = 0.31;
  curb.receiveShadow = true;
  chowk.add(curb);

  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 11.4, 0.68, 40), grassMat);
  lawn.position.y = 0.34;
  lawn.receiveShadow = true;
  chowk.add(lawn);

  const trimRing = new THREE.Mesh(new THREE.TorusGeometry(11.8, 0.24, 10, 44), marbleMat);
  trimRing.rotation.x = Math.PI / 2;
  trimRing.position.y = 0.68;
  chowk.add(trimRing);

  // Ornamental stone perimeter railing + wrought-iron heritage lamps around island
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rx = Math.cos(a) * 10.6;
    const rz = Math.sin(a) * 10.6;
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 10, 8),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0x2e5e32 : 0x3b7338, roughness: 0.9 })
    );
    bush.scale.set(1.1, 0.72, 1.1);
    bush.position.set(rx, 0.92, rz);
    bush.castShadow = true;
    chowk.add(bush);

    if (i % 2 === 0) {
      const la = a + Math.PI / 8;
      const lx = Math.cos(la) * 9.8;
      const lz = Math.sin(la) * 9.8;
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 3.6, 8), ironMat);
      lp.position.set(lx, 2.3, lz);
      chowk.add(lp);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), lampBulbMat);
      globe.position.set(lx, 4.2, lz);
      chowk.add(globe);
    }
  }

  // Grand Octagonal Stepped Marble Plinth
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.3, 0.95, 8), darkStoneMat);
  step1.position.y = 1.0;
  step1.castShadow = true;
  step1.receiveShadow = true;
  chowk.add(step1);

  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 5.4, 1.25, 8), marbleMat);
  step2.position.y = 2.05;
  step2.castShadow = true;
  chowk.add(step2);

  const step3 = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.7, 1.15, 8), stoneMat);
  step3.position.y = 3.2;
  step3.castShadow = true;
  chowk.add(step3);

  // Fluted Heritage Jay Stambh Shaft (carved relief rings + octagonal waist)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.72, 12.2, 16), marbleMat);
  shaft.position.y = 9.4;
  shaft.castShadow = true;
  chowk.add(shaft);

  // Subtle vertical carved flute ribs around shaft
  for (let f = 0; f < 8; f++) {
    const fa = (f / 8) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 11.4, 0.18), stoneMat);
    rib.position.set(Math.cos(fa) * 1.38, 9.2, Math.sin(fa) * 1.38);
    rib.rotation.y = -fa;
    chowk.add(rib);
  }

  for (const ry of [5.8, 9.2, 12.6, 15.0]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(1.62 - (ry - 5) * 0.052, 0.18, 10, 24), darkStoneMat);
    r.rotation.x = Math.PI / 2;
    r.position.y = ry;
    chowk.add(r);
  }

  // Brass Ashoka-style wheel medallion on 2 opposite faces
  for (const side of [-1, 1]) {
    const emblem = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 8, 20), goldMat);
    emblem.position.set(0, 8.2, side * 1.56);
    chowk.add(emblem);
  }

  // Sculpted Lotus Capital + Golden Dome + Tall Spire
  const lotus = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 1.25, 1.15, 16), stoneMat);
  lotus.position.y = 15.8;
  lotus.castShadow = true;
  chowk.add(lotus);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.48, 20, 14), goldMat);
  dome.position.y = 17.1;
  chowk.add(dome);

  const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10), goldMat);
  kalash.position.y = 18.85;
  chowk.add(kalash);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.32, 3.2, 12), goldMat);
  spire.position.y = 20.4;
  chowk.add(spire);

  // Corner ceremonial carved bollards with marigold garlands
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.2, 4.2]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 1.65, 10), stoneMat);
      b.position.set(sx, 1.5, sz);
      chowk.add(b);
      const garland = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 6, 12), marigoldMat);
      garland.rotation.x = Math.PI / 2;
      garland.position.set(sx, 2.05, sz);
      chowk.add(garland);
    }
  }

  group.add(chowk);
  colliders.push({ minX: -12.6, maxX: 12.6, minZ: -12.6, maxZ: 12.6, label: 'Jay Stambh Chowk' });
}

function buildVirateshwarMandir(group: THREE.Group, colliders: ColliderBox[], lampBulbMat: THREE.MeshStandardMaterial): THREE.Mesh {
  const temple = new THREE.Group();
  temple.position.set(270, 0, 330);

  const sandTex = createSandstoneTexture('#c98656', '#7d4a26');
  const darkSandTex = createSandstoneTexture('#9e633b', '#63371b');
  const sandBump = createSandstoneBumpTexture();
  sandTex.repeat.set(2, 2);
  darkSandTex.repeat.set(2, 2);

  const sandstone = new THREE.MeshStandardMaterial({ map: sandTex, bumpMap: sandBump, bumpScale: 0.08, roughness: 0.78 });
  const darkSand = new THREE.MeshStandardMaterial({ map: darkSandTex, bumpMap: sandBump, bumpScale: 0.08, roughness: 0.85 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b91a, metalness: 0.92, roughness: 0.2, envMapIntensity: 1.5 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.88, roughness: 0.28 });
  const courtyardMat = new THREE.MeshStandardMaterial({ map: createMarbleTexture('#dfd0b8', '#b89f80'), roughness: 0.82 });

  // Grand stone courtyard terrace
  const yard = new THREE.Mesh(new THREE.BoxGeometry(74, 0.34, 66), courtyardMat);
  yard.position.y = 0.17;
  yard.receiveShadow = true;
  temple.add(yard);

  // Elevated stepped Jagati plinth with wide entrance stairway on West side
  const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(44, 1.1, 30), darkSand);
  plinthBase.position.set(0, 0.72, 4);
  plinthBase.castShadow = true;
  plinthBase.receiveShadow = true;
  temple.add(plinthBase);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(40, 1.6, 26), sandstone);
  plinth.position.set(0, 1.95, 4);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  temple.add(plinth);

  // Wide grand entrance stairs
  for (let s = 0; s < 5; s++) {
    const stair = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.45, 9.5), darkSand);
    stair.position.set(-20.4 - s * 1.15, 2.2 - s * 0.42, 4);
    stair.receiveShadow = true;
    temple.add(stair);
  }

  // Glowing oil Diya lamp stands flanking the temple steps
  for (const dz of [-1.2, 9.2]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 2.8, 10), brassMat);
    stand.position.set(-23.2, 1.6, dz);
    temple.add(stand);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.25, 0.28, 10), brassMat);
    bowl.position.set(-23.2, 3.05, dz);
    temple.add(bowl);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), lampBulbMat);
    flame.position.set(-23.2, 3.35, dz);
    temple.add(flame);
  }

  // Authentic Parabolic Kalachuri Nagara Shikhara with Urushringa side spires on ALL 4 faces!
  const tiers = 14;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const curve = Math.pow(1 - t, 0.72);
    const w = 13.8 * (0.28 + curve * 0.72) + (i % 2 === 0 ? 0.55 : 0);
    const h = 1.95;
    const ty = 3.6 + i * 1.78;
    const tier = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, w),
      i % 2 === 0 ? sandstone : darkSand
    );
    tier.position.set(6.5, ty, 4);
    tier.castShadow = true;
    tier.receiveShadow = true;
    temple.add(tier);

    // Subtle cruciform projection buttresses (Ratha projections!)
    const proj = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, h * 0.96, w * 1.12), i % 2 === 0 ? darkSand : sandstone);
    proj.position.set(6.5, ty, 4);
    temple.add(proj);
    const projX = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, h * 0.96, w * 0.46), i % 2 === 0 ? darkSand : sandstone);
    projX.position.set(6.5, ty, 4);
    temple.add(projX);

    // Miniature clustered Urushringa spires on lower 7 tiers
    if (i < 7 && i % 2 === 0) {
      const subW = w * 0.28;
      for (const [ox, oz] of [
        [w * 0.48, 0],
        [-w * 0.48, 0],
        [0, w * 0.48],
        [0, -w * 0.48],
      ]) {
        const sub = new THREE.Mesh(new THREE.ConeGeometry(subW * 0.78, h * 2.1, 4), sandstone);
        sub.rotation.y = Math.PI / 4;
        sub.position.set(6.5 + ox, ty + 1.0, 4 + oz);
        sub.castShadow = true;
        temple.add(sub);
      }
    }
  }

  // Deep Sanctum doorway frame (Garbhagriha)
  const sanctum = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 5.4, 4.2),
    new THREE.MeshStandardMaterial({ color: 0x24130a, roughness: 0.95 })
  );
  sanctum.position.set(-0.5, 5.4, 4);
  temple.add(sanctum);

  // Fluted Amalaka Disc + Secondary small Amalaka + Golden Kalash Finial
  const amalaka = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.9, 10, 22), darkSand);
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.set(6.5, 28.4, 4);
  temple.add(amalaka);

  const amalaka2 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.46, 8, 18), sandstone);
  amalaka2.rotation.x = Math.PI / 2;
  amalaka2.position.set(6.5, 29.7, 4);
  temple.add(amalaka2);

  const kalashBase = new THREE.Mesh(new THREE.SphereGeometry(1.05, 16, 12), goldMat);
  kalashBase.position.set(6.5, 30.8, 4);
  temple.add(kalashBase);

  const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.92, 3.6, 14), goldMat);
  kalash.position.set(6.5, 33.2, 4);
  temple.add(kalash);

  // Sacred saffron flag (Dhwaja)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 8), goldMat);
  pole.position.set(6.5, 36.2, 4);
  temple.add(pole);
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 1.65, 6, 1),
    new THREE.MeshStandardMaterial({ color: 0xea580c, side: THREE.DoubleSide, roughness: 0.65 })
  );
  flag.position.set(8.4, 38.2, 4);
  temple.add(flag);

  // Stepped Corbelled Pillared Mandapa Pavilion + Hanging Brass Temple Bell
  for (let m = 0; m < 6; m++) {
    const mw = 14.5 - m * 1.9;
    const mt = new THREE.Mesh(new THREE.BoxGeometry(mw, 1.1, mw), m % 2 === 0 ? sandstone : darkSand);
    mt.position.set(-8, 9.2 + m * 1.02, 4);
    mt.castShadow = true;
    temple.add(mt);
  }
  const mCap = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 10), goldMat);
  mCap.position.set(-8, 16.0, 4);
  temple.add(mCap);

  // Carved Temple Bell inside mandapa
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 12), brassMat);
  bell.position.set(-10.5, 7.2, 4);
  temple.add(bell);

  for (const px of [-14, -8, -2.5]) {
    for (const pz of [-1.8, 9.8]) {
      const colBase = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.8, 1.45), darkSand);
      colBase.position.set(px, 3.1, pz);
      temple.add(colBase);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.64, 5.6, 12), sandstone);
      col.position.set(px, 6.2, pz);
      col.castShadow = true;
      temple.add(col);
      const colCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 1.5), darkSand);
      colCap.position.set(px, 8.9, pz);
      temple.add(colCap);
    }
  }

  // Carved Entrance Torana Archway facing West
  const archX = -32;
  for (const az of [-6.4, 6.4]) {
    const pBase = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.2, 2.9), darkSand);
    pBase.position.set(archX, 0.6, az);
    temple.add(pBase);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 8.2, 2.1), sandstone);
    pillar.position.set(archX, 5.2, az);
    pillar.castShadow = true;
    temple.add(pillar);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.2, 8), goldMat);
    finial.position.set(archX, 11.4, az);
    temple.add(finial);
  }
  const archSignTex = createSignTexture('VIRATESHWAR MANDIR', 'SOHAGPUR · SHAHDOL · MP', '#7c2d12', '#fef3c7', '#f59e0b');
  const archBeam = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 2.8, 16.4),
    new THREE.MeshStandardMaterial({ map: archSignTex, roughness: 0.5 })
  );
  archBeam.position.set(archX, 9.6, 0);
  temple.add(archBeam);

  // Heritage Perimeter Wall with Decorative Merlons
  const wallMat = new THREE.MeshStandardMaterial({ map: darkSandTex, roughness: 0.85 });
  const wN = new THREE.Mesh(new THREE.BoxGeometry(74, 2.3, 1.5), wallMat);
  wN.position.set(0, 1.15, -32.3);
  temple.add(wN);
  const wS = wN.clone();
  wS.position.z = 32.3;
  temple.add(wS);
  const wE = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 66), wallMat);
  wE.position.set(36.3, 1.15, 0);
  temple.add(wE);
  for (let mx = -32; mx <= 32; mx += 6) {
    const merlN = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.75, 1.6), sandstone);
    merlN.position.set(mx, 2.6, -32.3);
    temple.add(merlN);
    const merlS = merlN.clone();
    merlS.position.z = 32.3;
    temple.add(merlS);
  }

  group.add(temple);
  colliders.push({ minX: 249, maxX: 292, minZ: 320, maxZ: 348, label: 'Virateshwar Mandir' });
  return flag;
}

function buildMohanRamTalab(group: THREE.Group, colliders: ColliderBox[], lampBulbMat: THREE.MeshStandardMaterial): THREE.Mesh {
  const lake = new THREE.Group();
  lake.position.set(-165, 0, 185);

  const waterBump = createWaterBumpTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x165a8a,
    bumpMap: waterBump,
    bumpScale: 0.14,
    roughness: 0.12,
    metalness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.7,
  });

  const water = new THREE.Mesh(new THREE.BoxGeometry(132, 0.34, 96), waterMat);
  water.position.y = 0.02;
  water.receiveShadow = true;
  lake.add(water);

  const ghatTex = createSandstoneTexture('#ceb89b', '#9a8266');
  const ghatMat = new THREE.MeshStandardMaterial({ map: ghatTex, roughness: 0.84 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.4 });
  const marbleMat = new THREE.MeshStandardMaterial({ map: createMarbleTexture('#ede2cf', '#bfae93'), roughness: 0.4 });

  // Multi-tier stepped stone Ghats descending into water on all 4 sides
  for (let tier = 0; tier < 3; tier++) {
    const off = tier * 1.4;
    const h = 0.3 + tier * 0.24;
    const rN = new THREE.Mesh(new THREE.BoxGeometry(142 + off * 2, h, 2.2), ghatMat);
    rN.position.set(0, h / 2, -48.5 - off);
    lake.add(rN);
    const rS = rN.clone();
    rS.position.z = 48.5 + off;
    lake.add(rS);
    const rW = new THREE.Mesh(new THREE.BoxGeometry(2.2, h, 98 + off * 2), ghatMat);
    rW.position.set(-66.5 - off, h / 2, 0);
    lake.add(rW);
    const rE = rW.clone();
    rE.position.x = 66.5 + off;
    lake.add(rE);
  }

  // Ornate promenade bollard lamps around Mohan Ram Talab
  for (let lx = -58; lx <= 58; lx += 29) {
    for (const lz of [-51.8, 51.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 3.2, 8), ironMat);
      pole.position.set(lx, 2.1, lz);
      lake.add(pole);
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), lampBulbMat);
      lantern.position.set(lx, 3.85, lz);
      lake.add(lantern);
    }
  }

  // Grand central Chhatri Island Pavilion with lotus dome, carved pillars & glowing lantern!
  const isl = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 11.2, 1.5, 16), ghatMat);
  isl.position.set(0, 0.65, 0);
  isl.receiveShadow = true;
  lake.add(isl);
  const islRim = new THREE.Mesh(new THREE.TorusGeometry(9.2, 0.25, 8, 24), marbleMat);
  islRim.rotation.x = Math.PI / 2;
  islRim.position.y = 1.4;
  lake.add(islRim);

  const chhatriRoof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.4, 0.5, 12), marbleMat);
  chhatriRoof.position.y = 5.4;
  lake.add(chhatriRoof);
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(4.8, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    marbleMat
  );
  dome.position.set(0, 5.6, 0);
  dome.castShadow = true;
  lake.add(dome);
  const finial = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 2.1, 10),
    new THREE.MeshStandardMaterial({ color: 0xf5b91a, metalness: 0.9, roughness: 0.2 })
  );
  finial.position.y = 11.2;
  lake.add(finial);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 4.0, 10), marbleMat);
    p.position.set(Math.cos(a) * 4.8, 3.4, Math.sin(a) * 4.8);
    p.castShadow = true;
    lake.add(p);
  }
  const coreLight = new THREE.Mesh(new THREE.SphereGeometry(0.65, 12, 10), lampBulbMat);
  coreLight.position.set(0, 4.2, 0);
  lake.add(coreLight);

  group.add(lake);
  colliders.push({ minX: -232, maxX: -98, minZ: 136, maxZ: 234, label: 'Mohan Ram Talab' });
  return water;
}

function buildRailwayStation(group: THREE.Group, colliders: ColliderBox[], lampBulbMat: THREE.MeshStandardMaterial) {
  const st = new THREE.Group();
  st.position.set(-255, 0, -72);

  const wallTex = createBuildingFacadeTexture('#dca25d', '#241c15', '#fde68a', 10, 3);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.65 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, metalness: 0.62, roughness: 0.44 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.34 });

  // Main heritage station building
  const body = new THREE.Mesh(new THREE.BoxGeometry(18, 10.2, 60), wallMat);
  body.position.set(0, 5.1, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  st.add(body);

  // Cream parapet cornice & decorative heritage dome turret
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(19.4, 1.3, 61.4), trimMat);
  parapet.position.set(0, 10.6, 0);
  st.add(parapet);
  const turret = new THREE.Mesh(new THREE.SphereGeometry(3.4, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), trimMat);
  turret.position.set(0, 11.2, 0);
  st.add(turret);

  // Pillared Front Portico Canopy
  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.0, 22), trimMat);
  porticoRoof.position.set(13.5, 6.8, 0);
  porticoRoof.castShadow = true;
  st.add(porticoRoof);
  for (const pz of [-9, -3, 3, 9]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 6.8, 10), trimMat);
    col.position.set(17.2, 3.4, pz);
    col.castShadow = true;
    st.add(col);
  }

  // Bold yellow Indian Railways signboard
  const signTex = createSignTexture('SHAHDOL JN.', 'SECR · MADHYA PRADESH', '#eab308', '#0f172a', '#0f172a');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(0.6, 3.2, 15.5),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 })
  );
  sign.position.set(18.6, 8.8, 0);
  st.add(sign);

  // Platform deck & curved steel truss canopy
  const platform = new THREE.Mesh(
    new THREE.BoxGeometry(16, 1.15, 148),
    new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.88 })
  );
  platform.position.set(-18, 0.58, 0);
  platform.receiveShadow = true;
  st.add(platform);
  // Yellow safety edge strip
  const yellowLine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 146), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  yellowLine.position.set(-25.4, 1.18, 0);
  st.add(yellowLine);

  const canopy = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 82, 12, 1, true, 0, Math.PI),
    roofMat
  );
  canopy.rotation.z = Math.PI / 2;
  canopy.rotation.x = Math.PI / 2;
  canopy.scale.set(0.32, 1, 1);
  canopy.position.set(-18, 5.2, 0);
  canopy.castShadow = true;
  st.add(canopy);
  for (let pz = -36; pz <= 36; pz += 18) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.6, 8), steelMat);
    p.position.set(-18, 3.4, pz);
    st.add(p);
  }

  // Steel Foot Over Bridge (FOB) crossing over tracks!
  const fobDeck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.65, 3.6), steelMat);
  fobDeck.position.set(-28, 8.8, -22);
  fobDeck.castShadow = true;
  st.add(fobDeck);
  for (const fx of [-15, -42]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.2, 8.8, 3.6), steelMat);
    leg.position.set(fx, 4.4, -22);
    st.add(leg);
  }

  // Ballast, Wooden Sleepers & Steel Railway Tracks
  const ballast = new THREE.Mesh(
    new THREE.BoxGeometry(18, 0.25, 920),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.96 })
  );
  ballast.position.set(-34, 0.12, 0);
  st.add(ballast);
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.92 });
  for (let sz = -280; sz <= 280; sz += 4.2) {
    const sl = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, 0.36), sleeperMat);
    sl.position.set(-34, 0.26, sz);
    st.add(sl);
  }
  for (const rx of [-36.2, -31.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 920), steelMat);
    rail.position.set(rx, 0.38, 0);
    st.add(rail);
  }

  // Overhead Electric Catenary Masts & Power Wire along Track
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  for (let cz = -360; cz <= 360; cz += 45) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.6, 0.32), steelMat);
    mast.position.set(-39.5, 3.8, cz);
    st.add(mast);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.2, 0.2), steelMat);
    arm.position.set(-36.2, 6.9, cz);
    st.add(arm);
    const dropper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), steelMat);
    dropper.position.set(-34, 6.5, cz);
    st.add(dropper);
  }
  const contactWire = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 920), wireMat);
  contactWire.position.set(-34, 6.08, 0);
  st.add(contactWire);
  const catenaryWire = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 920), wireMat);
  catenaryWire.position.set(-34, 6.85, 0);
  st.add(catenaryWire);

  // Moving Hyper-Detailed Indian Express Train (WAP-7 Electric Loco + 7 Blue ICF Coaches!)
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-34, 0, 0);

  const coachBlue = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.34, metalness: 0.44 });
  const coachSky = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.36, metalness: 0.38 });
  const coachStripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
  const locoWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.35 });
  const locoRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.34, metalness: 0.4 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.6 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.85 });
  const roofGray = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.68, metalness: 0.45 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0xfde68a, emissiveIntensity: 0.45, roughness: 0.16, metalness: 0.7 });
  const tailRedMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const locoSignTex = createSignTexture('REWA EXPRESS', 'WAP-7 · SECR 30421', '#dc2626', '#fef9c3', '#facc15');
  const coachBoardTex = createSignTexture('SHAHDOL · SECR', '12854 · AC EXPRESS', '#1e3a8a', '#fef08a', '#facc15');

  const addBogieWheels = (parent: THREE.Group, zOffset: number, axles: number[]) => {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.38, axles.length > 2 ? 4.2 : 2.9), darkMetal);
    bogie.position.set(0, 0.68, zOffset);
    parent.add(bogie);
    for (const az of axles) {
      for (const wx of [-1.22, 1.22]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12), wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, 0.56, zOffset + az);
        parent.add(wheel);
      }
    }
  };

  for (let i = -3; i <= 3; i++) {
    const isLoco = i === -3;
    const isLast = i === 3;
    const zPos = i * 20.6;
    const car = new THREE.Group();
    car.position.set(0, 0, zPos);

    if (isLoco) {
      // Lower chassis skirt
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.65, 19.2), darkMetal);
      chassis.position.y = 1.1;
      car.add(chassis);
      // Main white & red WAP-7 body
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.42, 3.15, 18.6), locoWhite);
      body.position.y = 2.98;
      body.castShadow = true;
      car.add(body);
      // Iconic red waist band + side stripes
      const band = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.58, 18.66), locoRed);
      band.position.y = 2.05;
      car.add(band);
      // Slanted aerodynamic front cab nose
      const nose = new THREE.Mesh(new THREE.BoxGeometry(3.38, 1.5, 1.6), locoRed);
      nose.position.set(0, 2.08, -9.55);
      nose.rotation.x = 0.22;
      car.add(nose);
      const upperCab = new THREE.Mesh(new THREE.BoxGeometry(3.32, 1.4, 1.2), locoWhite);
      upperCab.position.set(0, 3.55, -9.25);
      upperCab.rotation.x = -0.18;
      car.add(upperCab);
      // Dual front cab windshields
      for (const sx of [-0.78, 0.78]) {
        const ws = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 0.14), winMat);
        ws.position.set(sx, 3.55, -9.9);
        ws.rotation.x = -0.18;
        car.add(ws);
      }
      // Twin bright LED headlights + upper flasher
      for (const hx of [-0.88, 0.88]) {
        const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 12), lampBulbMat);
        hl.rotation.x = Math.PI / 2;
        hl.position.set(hx, 2.05, -10.35);
        car.add(hl);
      }
      const topHl = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.34, 0.16), lampBulbMat);
      topHl.position.set(0, 4.18, -9.65);
      car.add(topHl);
      // Steel cowcatcher (cattle guard) + dual buffers
      const cowcatcher = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.65, 0.9), stripeMaterialFallback(darkMetal, 0xfacc15));
      cowcatcher.position.set(0, 0.72, -10.05);
      cowcatcher.rotation.x = 0.48;
      car.add(cowcatcher);
      for (const bx of [-0.95, 0.95]) {
        const buf = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.55, 10), darkMetal);
        buf.rotation.x = Math.PI / 2;
        buf.position.set(bx, 1.32, -10.15);
        car.add(buf);
      }
      // Side destination nameplate
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 0.9), new THREE.MeshBasicMaterial({ map: locoSignTex }));
      plate.rotation.y = Math.PI / 2;
      plate.position.set(1.75, 2.85, 0);
      car.add(plate);
      const plateL = plate.clone();
      plateL.rotation.y = -Math.PI / 2;
      plateL.position.x = -1.75;
      car.add(plateL);
      // Rounded roof + dual raised electric pantographs touching overhead wire (y ~ 6.08)
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.34, 0.36, 18.4), roofGray);
      roof.position.y = 4.68;
      car.add(roof);
      for (const pz of [-4.2, 4.2]) {
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.22, 1.8), darkMetal);
        base.position.set(0, 4.92, pz);
        car.add(base);
        const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), locoRed);
        arm1.position.set(0, 5.45, pz - 0.35);
        arm1.rotation.x = -0.52;
        car.add(arm1);
        const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), locoRed);
        arm2.position.set(0, 5.45, pz + 0.35);
        arm2.rotation.x = 0.52;
        car.add(arm2);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.32), steelMat);
        shoe.position.set(0, 6.04, pz);
        car.add(shoe);
      }
      addBogieWheels(car, -5.6, [-1.5, 0, 1.5]);
      addBogieWheels(car, 5.6, [-1.5, 0, 1.5]);
    } else {
      // ICF Blue / Sky-blue / Yellow Express Passenger Coach
      const underframe = new THREE.Mesh(new THREE.BoxGeometry(3.46, 0.5, 19.0), darkMetal);
      underframe.position.y = 1.05;
      car.add(underframe);
      const body = new THREE.Mesh(new THREE.BoxGeometry(3.42, 3.05, 18.8), coachBlue);
      body.position.y = 2.82;
      body.castShadow = true;
      car.add(body);
      const skyBand = new THREE.Mesh(new THREE.BoxGeometry(3.46, 1.05, 18.82), coachSky);
      skyBand.position.y = 3.12;
      car.add(skyBand);
      const yellowLow = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.2, 18.86), coachStripe);
      yellowLow.position.y = 1.62;
      car.add(yellowLow);
      const yellowTop = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.16, 18.86), coachStripe);
      yellowTop.position.y = 4.18;
      car.add(yellowTop);
      // Curved roof + AC ventilator units
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.74, 1.74, 18.82, 12, 1, false, 0, Math.PI), roofGray);
      roof.rotation.z = Math.PI / 2;
      roof.rotation.x = Math.PI / 2;
      roof.scale.set(0.32, 1, 1);
      roof.position.y = 4.32;
      car.add(roof);
      for (const vz of [-6, 0, 6]) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.28, 1.8), darkMetal);
        vent.position.set(0, 4.92, vz);
        car.add(vent);
      }
      // Doors on both ends + lit tinted passenger windows
      for (const dz of [-8.2, 8.2]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(3.48, 2.35, 1.15), darkMetal);
        door.position.set(0, 2.55, dz);
        car.add(door);
      }
      for (const wz of [-6.0, -3.6, -1.2, 1.2, 3.6, 6.0]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(3.52, 0.78, 1.48), winMat);
        w.position.set(0, 3.12, wz);
        car.add(w);
      }
      // Coach route board
      const cBoard = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.56), new THREE.MeshBasicMaterial({ map: coachBoardTex }));
      cBoard.rotation.y = Math.PI / 2;
      cBoard.position.set(1.75, 2.15, 0);
      car.add(cBoard);
      const cBoardL = cBoard.clone();
      cBoardL.rotation.y = -Math.PI / 2;
      cBoardL.position.x = -1.75;
      car.add(cBoardL);
      // Black rubber gangway vestibule connector to preceding coach
      const bellows = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.65, 1.9), darkMetal);
      bellows.position.set(0, 2.65, -10.3);
      car.add(bellows);
      // Red tail lamp X-mark on the last coach
      if (isLast) {
        const tailLamp = new THREE.Mesh(new THREE.CircleGeometry(0.28, 10), tailRedMat);
        tailLamp.position.set(0, 2.25, 9.48);
        car.add(tailLamp);
      }
      addBogieWheels(car, -6.2, [-1.1, 1.1]);
      addBogieWheels(car, 6.2, [-1.1, 1.1]);
    }

    trainGroup.add(car);
  }

  st.add(trainGroup);
  group.add(st);
  colliders.push({ minX: -268, maxX: -242, minZ: -102, maxZ: -42, label: 'Shahdol Station' });
  colliders.push({ minX: -282, maxX: -264, minZ: -140, maxZ: -4, label: 'Station Platform' });
  return trainGroup;
}

function stripeMaterialFallback(_base: THREE.Material, colorHex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.52, metalness: 0.35 });
}

function buildCentralJail(
  group: THREE.Group,
  colliders: ColliderBox[],
  lampBulbMat: THREE.MeshStandardMaterial
): { x: number; z: number; heading: number } {
  const jx = -165;
  const jz = 335;
  const w = 64;
  const d = 54;
  const jail = new THREE.Group();
  jail.position.set(jx, 0, jz);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xc2b29a, roughness: 0.88 });
  const darkStone = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.84 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.82, roughness: 0.38 });
  const cellWallMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.82 });
  const yardMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.94 });

  // Courtyard asphalt/concrete pad
  const yard = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 0.14, d - 2), yardMat);
  yard.position.y = 0.07;
  yard.receiveShadow = true;
  jail.add(yard);

  // North approach driveway toward main town avenue
  const drive = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 34),
    new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.86 })
  );
  drive.rotation.x = -Math.PI / 2;
  drive.position.set(0, 0.04, -d / 2 - 17);
  jail.add(drive);

  // High Perimeter Stone Walls (south, east, west, and split north wall for gate!)
  const wallH = 6.8;
  const wallT = 1.8;
  const addWall = (px: number, pz: number, lw: number, ld: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(lw, wallH, ld), wallMat);
    wall.position.set(px, wallH / 2, pz);
    wall.castShadow = true;
    wall.receiveShadow = true;
    jail.add(wall);
    // Coping cap + barbed wire rail posts
    const cap = new THREE.Mesh(new THREE.BoxGeometry(lw + 0.4, 0.45, ld + 0.4), darkStone);
    cap.position.set(px, wallH + 0.22, pz);
    jail.add(cap);
    const wire = new THREE.Mesh(new THREE.BoxGeometry(lw > ld ? lw : 0.18, 0.12, ld >= lw ? ld : 0.18), ironMat);
    wire.position.set(px, wallH + 1.15, pz);
    jail.add(wire);
    const wireTop = new THREE.Mesh(new THREE.BoxGeometry(lw > ld ? lw : 0.18, 0.12, ld >= lw ? ld : 0.18), ironMat);
    wireTop.position.set(px, wallH + 1.65, pz);
    jail.add(wireTop);
  };

  addWall(0, d / 2, w, wallT); // South wall
  addWall(-w / 2, 0, wallT, d); // West wall
  addWall(w / 2, 0, wallT, d); // East wall
  addWall(-w / 4 - 4, -d / 2, w / 2 - 8, wallT); // North-West wall
  addWall(w / 4 + 4, -d / 2, w / 2 - 8, wallT); // North-East wall

  // Grand Barred Iron Main Gate + Signboard (facing North toward town)
  const gateL = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.6, 3.2), darkStone);
  gateL.position.set(-8.6, 4.3, -d / 2);
  gateL.castShadow = true;
  jail.add(gateL);
  const gateR = gateL.clone();
  gateR.position.x = 8.6;
  jail.add(gateR);
  const gateArch = new THREE.Mesh(new THREE.BoxGeometry(20.6, 2.6, 3.6), darkStone);
  gateArch.position.set(0, 8.4, -d / 2);
  jail.add(gateArch);

  const jailSignTex = createSignTexture('SHAHDOL CENTRAL JAIL', 'DISTRICT PRISON · MP', '#7f1d1d', '#fef08a', '#facc15');
  const jailSign = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 2.4, 0.4),
    new THREE.MeshStandardMaterial({ map: jailSignTex, roughness: 0.4 })
  );
  jailSign.position.set(0, 8.5, -d / 2 - 1.9);
  jail.add(jailSign);

  // Heavy iron vertical gate bars
  for (let bx = -6.4; bx <= 6.4; bx += 0.9) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 7.0, 6), ironMat);
    bar.position.set(bx, 3.5, -d / 2);
    jail.add(bar);
  }
  for (const ry of [1.6, 3.6, 5.6]) {
    const cross = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.18, 0.18), ironMat);
    cross.position.set(0, ry, -d / 2);
    jail.add(cross);
  }

  // 4 Corner Guard Watchtowers with glowing searchlights
  for (const tx of [-w / 2, w / 2]) {
    for (const tz of [-d / 2, d / 2]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 11.5, 8), darkStone);
      tower.position.set(tx, 5.75, tz);
      tower.castShadow = true;
      jail.add(tower);
      const cabin = new THREE.Mesh(new THREE.CylinderGeometry(2.9, 2.9, 2.8, 8), wallMat);
      cabin.position.set(tx, 12.6, tz);
      jail.add(cabin);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.2, 8), ironMat);
      roof.position.set(tx, 15.1, tz);
      jail.add(roof);
      const searchlight = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), lampBulbMat);
      searchlight.position.set(tx * 0.92, 12.8, tz * 0.92);
      jail.add(searchlight);
    }
  }

  // Two Inner Prison Cell Blocks with barred windows
  for (const bx of [-16, 16]) {
    const block = new THREE.Mesh(new THREE.BoxGeometry(20, 8.2, 26), cellWallMat);
    block.position.set(bx, 4.1, 5);
    block.castShadow = true;
    block.receiveShadow = true;
    jail.add(block);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(21, 0.8, 27), darkStone);
    roof.position.set(bx, 8.5, 5);
    jail.add(roof);
    for (const wz of [-6, 0, 6]) {
      for (const side of [-1, 1]) {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(0.25, 1.5, 2.2), ironMat);
        winFrame.position.set(bx + side * 10.05, 4.8, 5 + wz);
        jail.add(winFrame);
      }
      const frontBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.6, 0.28), ironMat);
      frontBar.position.set(bx, 4.8, -8.1);
      jail.add(frontBar);
    }
  }

  // Central Guard Office & Water Tower Tank
  const waterPole = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 9.5, 8), darkStone);
  waterPole.position.set(0, 4.75, 15);
  jail.add(waterPole);
  const waterTank = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 3.2, 12), new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.5 }));
  waterTank.position.set(0, 11.0, 15);
  jail.add(waterTank);

  group.add(jail);
  colliders.push({ minX: jx - w / 2 - 1, maxX: jx + w / 2 + 1, minZ: jz - d / 2 - 1, maxZ: jz + d / 2 + 1, label: 'Shahdol Central Jail' });

  // Return safe release spawn point just outside the iron main gate facing north
  return { x: jx, z: jz - d / 2 - 12, heading: 0 };
}

function buildUniversity(group: THREE.Group, colliders: ColliderBox[]) {
  const uni = new THREE.Group();
  uni.position.set(275, 0, -200);

  const creamTex = createBuildingFacadeTexture('#f1e6d2', '#1e293b', '#fef3c7', 12, 3);
  const wingTex = createBuildingFacadeTexture('#c99a63', '#1e293b', '#fde68a', 6, 3);
  const creamMat = new THREE.MeshStandardMaterial({ map: creamTex, roughness: 0.72 });
  const solidCream = new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: 0.7 });
  const ochreMat = new THREE.MeshStandardMaterial({ map: wingTex, roughness: 0.76 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x1a3a66, metalness: 0.55, roughness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5b91a, metalness: 0.9, roughness: 0.2 });

  // Lawn campus quad with central pathway
  const quad = new THREE.Mesh(
    new THREE.BoxGeometry(108, 0.14, 92),
    new THREE.MeshStandardMaterial({ color: 0x457242, roughness: 0.92 })
  );
  quad.position.y = 0.07;
  quad.receiveShadow = true;
  uni.add(quad);
  const path = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.18, 60),
    new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.88 })
  );
  path.position.set(0, 0.09, 12);
  uni.add(path);

  // Main academic wing + pillared entrance portico
  const main = new THREE.Mesh(new THREE.BoxGeometry(64, 14.5, 24), creamMat);
  main.position.set(0, 7.25, -14);
  main.castShadow = true;
  main.receiveShadow = true;
  uni.add(main);
  const portico = new THREE.Mesh(new THREE.BoxGeometry(18, 1.4, 8), solidCream);
  portico.position.set(0, 8.2, 0.5);
  uni.add(portico);
  for (const px of [-6.5, -2.2, 2.2, 6.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 8, 10), solidCream);
    col.position.set(px, 4, 3.8);
    col.castShadow = true;
    uni.add(col);
  }

  for (const sx of [-26, 26]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(14, 11.5, 36), ochreMat);
    wing.position.set(sx, 5.75, 4);
    wing.castShadow = true;
    uni.add(wing);
  }

  // Grand Clock Tower with 4-sided Clock Dials + Navy Dome + Golden Spire!
  const tower = new THREE.Mesh(new THREE.BoxGeometry(12.6, 24, 12.6), solidCream);
  tower.position.set(0, 12, -14);
  tower.castShadow = true;
  uni.add(tower);

  const dialTex = createClockDialTexture();
  const dialMat = new THREE.MeshBasicMaterial({ map: dialTex });
  for (const rot of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), dialMat);
    dial.rotation.y = rot;
    dial.position.set(Math.sin(rot) * 6.38, 19.6, -14 + Math.cos(rot) * 6.38);
    uni.add(dial);
  }

  const dome = new THREE.Mesh(new THREE.SphereGeometry(6.2, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.set(0, 24, -14);
  uni.add(dome);
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.65, 4.2, 10), goldMat);
  spire.position.set(0, 31.8, -14);
  uni.add(spire);

  // Campus Grand Gate
  const signTex = createSignTexture('PT. S.N. SHUKLA UNIVERSITY', 'SHAHDOL · MADHYA PRADESH', '#1e3a5f', '#f8fafc', '#f59e0b');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(22, 3.2, 0.8),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42 })
  );
  sign.position.set(0, 6.6, 36);
  uni.add(sign);
  for (const px of [-10.5, 10.5]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 8.2, 1.8), solidCream);
    p.position.set(px, 4.1, 36);
    p.castShadow = true;
    uni.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, 1.5, 4), domeMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.set(px, 8.9, 36);
    uni.add(cap);
  }

  group.add(uni);
  colliders.push({ minX: 243, maxX: 307, minZ: -228, maxZ: -186, label: 'University Main' });
}

function buildCollectorate(group: THREE.Group, colliders: ColliderBox[]) {
  const gov = new THREE.Group();
  gov.position.set(-110, 0, -225);

  const facadeTex = createBuildingFacadeTexture('#e8dfd1', '#1e293b', '#fef3c7', 10, 3);
  const mainMat = new THREE.MeshStandardMaterial({ map: facadeTex, roughness: 0.72 });
  const solidCream = new THREE.MeshStandardMaterial({ color: 0xe8dfd1, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(60, 12.6, 22), mainMat);
  body.position.y = 6.3;
  body.castShadow = true;
  gov.add(body);

  const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(62, 1.5, 24), trimMat);
  roofTrim.position.y = 13.2;
  gov.add(roofTrim);

  // Classical Veranda Pillars & Entrance Steps
  for (let px = -22; px <= 22; px += 8.8) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.54, 11.2, 10), solidCream);
    col.position.set(px, 5.6, 12.2);
    col.castShadow = true;
    gov.add(col);
  }
  const portico = new THREE.Mesh(new THREE.BoxGeometry(50, 0.9, 4.2), trimMat);
  portico.position.set(0, 11.4, 12.2);
  gov.add(portico);
  const stairs = new THREE.Mesh(new THREE.BoxGeometry(20, 0.9, 3.6), solidCream);
  stairs.position.set(0, 0.45, 13.6);
  gov.add(stairs);

  // Monumental Flagpole with Indian Tricolor
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 20, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.88, roughness: 0.18 }));
  pole.position.set(0, 10, 21);
  gov.add(pole);

  const fSaffron = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xff9933 }));
  fSaffron.position.set(2.4, 18.8, 21);
  gov.add(fSaffron);
  const fWhite = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  fWhite.position.set(2.4, 17.75, 21);
  gov.add(fWhite);
  const fGreen = new THREE.Mesh(new THREE.BoxGeometry(4.8, 1.05, 0.12), new THREE.MeshBasicMaterial({ color: 0x138808 }));
  fGreen.position.set(2.4, 16.7, 21);
  gov.add(fGreen);

  const signTex = createSignTexture('COLLECTORATE SHAHDOL', 'DISTRICT HQ · MP GOVT', '#7f1d1d', '#f8fafc', '#facc15');
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 2.2, 0.4),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  sign.position.set(0, 14.5, 11.4);
  gov.add(sign);

  group.add(gov);
  colliders.push({ minX: -140, maxX: -80, minZ: -237, maxZ: -213, label: 'Collectorate' });
}

function buildBangangaGround(group: THREE.Group, lampBulbMat: THREE.MeshStandardMaterial) {
  const bg = new THREE.Group();
  bg.position.set(155, 0, 145);

  const tarmac = new THREE.Mesh(
    new THREE.CircleGeometry(58, 48),
    new THREE.MeshStandardMaterial({ color: 0x353940, roughness: 0.86 })
  );
  tarmac.rotation.x = -Math.PI / 2;
  tarmac.position.y = 0.05;
  tarmac.receiveShadow = true;
  bg.add(tarmac);

  // Drift donut ring markings + red/white motorsport curbs
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(24, 25.5, 56),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.07;
  bg.add(ring);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(8, 9.2, 36),
    new THREE.MeshBasicMaterial({ color: 0xe7222e, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.07;
  bg.add(innerRing);

  // 4 Stadium Floodlight Towers glowing warmly at Dusk/Night!
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.78, roughness: 0.38 });
  for (const ang of [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75]) {
    const fx = Math.cos(ang) * 58;
    const fz = Math.sin(ang) * 58;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.52, 22, 8), steelMat);
    mast.position.set(fx, 11, fz);
    bg.add(mast);
    const bank = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.2, 0.6), lampBulbMat);
    bank.position.set(fx, 22, fz);
    bank.lookAt(155, 0, 145);
    bg.add(bank);
  }

  // Festive gateway sign
  const signTex = createSignTexture('BANGANGA DRIFT ARENA', 'MELA GROUND · SHAHDOL', '#9a3412', '#fef3c7', '#facc15');
  const gate = new THREE.Mesh(
    new THREE.BoxGeometry(19, 2.8, 1.0),
    new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 })
  );
  gate.position.set(0, 8.2, -55);
  bg.add(gate);
  for (const px of [-9.2, 9.2]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 9.5, 1.4), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }));
    p.position.set(px, 4.75, -55);
    bg.add(p);
  }

  group.add(bg);
}

function buildSonRiver(group: THREE.Group, colliders: ColliderBox[]): THREE.Mesh {
  const river = new THREE.Group();
  const waterBump = createWaterBumpTexture();
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f5c85,
    bumpMap: waterBump,
    bumpScale: 0.14,
    roughness: 0.14,
    metalness: 0.22,
    clearcoat: 1.0,
    envMapIntensity: 1.6,
  });

  const stream = new THREE.Mesh(new THREE.BoxGeometry(72, 0.28, 480), waterMat);
  stream.position.set(-410, 0.01, -340);
  stream.rotation.y = Math.PI / 4;
  river.add(stream);

  // Realistic stone bridge railings & piers over NH-43 highway crossing
  const bridgeMat = new THREE.MeshStandardMaterial({ map: createSandstoneTexture('#a8a29e', '#6b7280'), roughness: 0.8 });
  for (const sz of [-441, -419]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(92, 2.0, 1.2), bridgeMat);
    rail.position.set(-345, 1.0, sz);
    river.add(rail);
    for (let px = -384; px <= -306; px += 19.5) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 1.8), bridgeMat);
      post.position.set(px, 1.5, sz);
      river.add(post);
    }
  }

  group.add(river);
  colliders.push({ minX: -520, maxX: -455, minZ: -380, maxZ: -260, label: 'Son River' });
  return stream;
}

function buildShowroomPavilion(
  group: THREE.Group,
  colliders: ColliderBox[],
  prop: ShahdolProperty,
  isOwned: boolean,
  maxAniso: number
): ShowroomVisual {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1d30,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.58,
    clearcoat: 1.0,
  });
  const signTrimMat = new THREE.MeshStandardMaterial({
    color: isOwned ? 0x1c69d4 : 0x64748b,
    emissive: isOwned ? 0x1c69d4 : 0x334155,
    emissiveIntensity: isOwned ? 1.4 : 0.3,
    roughness: 0.25,
  });

  // Forecourt apron
  const apron = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.14, 30),
    new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.72 })
  );
  apron.position.y = 0.07;
  apron.receiveShadow = true;
  g.add(apron);

  // Sleek dark pavilion building
  const building = new THREE.Mesh(new THREE.BoxGeometry(28, 7.6, 16), concreteMat);
  building.position.set(0, 3.8, -5);
  building.castShadow = true;
  building.receiveShadow = true;
  g.add(building);

  // Glass front showcase wall
  const glassWall = new THREE.Mesh(new THREE.BoxGeometry(24, 5.8, 0.35), glassMat);
  glassWall.position.set(0, 3.0, 3.05);
  g.add(glassWall);

  // Cantilevered fascia canopy with BMW M accent stripe
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(32, 1.15, 22), concreteMat);
  fascia.position.set(0, 8.1, -2);
  fascia.castShadow = true;
  g.add(fascia);

  const glowBar = new THREE.Mesh(new THREE.BoxGeometry(32.2, 0.32, 0.4), signTrimMat);
  glowBar.position.set(0, 8.1, 9.05);
  g.add(glowBar);

  // Brand Sign
  const tex = createSignTexture(
    prop.starterOwned ? 'BMW SHAHDOL HQ' : prop.name.toUpperCase().slice(0, 18),
    prop.district.toUpperCase(),
    '#0b1320',
    '#f8fafc',
    isOwned ? '#1c69d4' : '#f59e0b'
  );
  tex.anisotropy = maxAniso;
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 2.4, 0.5),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 })
  );
  sign.position.set(0, 9.8, 8.5);
  g.add(sign);

  // Rotating display plinth on the forecourt with a real showcase BMW!
  let turntable: THREE.Group | null = null;
  if (prop.starterOwned || prop.id === 'budhar_hub' || prop.id === 'nh43_m_center') {
    turntable = new THREE.Group();
    turntable.position.set(0, 0.25, 9.2);
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.9, 0.34, 24),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.65 })
    );
    turntable.add(plinth);
    const sampleCarModel =
      prop.id === 'hq_showroom'
        ? BMW_CATALOG.find((m) => m.id === 'm4_comp')!
        : prop.id === 'budhar_hub'
        ? BMW_CATALOG.find((m) => m.id === 'x7_40i')!
        : BMW_CATALOG.find((m) => m.id === 'm8_comp')!;
    const displayCar = buildBMWModel(sampleCarModel, sampleCarModel.defaultColor, false);
    displayCar.root.position.y = 0.18;
    turntable.add(displayCar.root);
    g.add(turntable);
  }

  // Tall glowing sky beacon ring in front (shows Buy / Owned status from afar)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: isOwned ? 0x3b82f6 : 0xf59e0b,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 22, 16, 1, true), beaconMat);
  beacon.position.set(prop.spawnX - prop.x, 11, prop.spawnZ - prop.z);
  g.add(beacon);

  group.add(g);
  colliders.push({
    minX: prop.x - 14.5,
    maxX: prop.x + 14.5,
    minZ: prop.z - 13.5,
    maxZ: prop.z + 3.2,
    label: prop.name,
  });

  return { property: prop, beaconMat, signTrimMat, turntable };
}

function buildCityBlocks(group: THREE.Group, colliders: ColliderBox[]) {
  const palettes = ['#e5d5c0', '#d4a373', '#cbd5e1', '#d8c3a5', '#c59b76', '#e2e8f0'];
  const mats = palettes.map(
    (p) => new THREE.MeshStandardMaterial({ map: createBuildingFacadeTexture(p), roughness: 0.78 })
  );
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });

  // Deterministic Shahdol town blocks safely clear of roads, lake, temple, and showrooms
  const blocks: Array<[number, number, number, number, number]> = [
    // Indira Chowk / Town Center blocks
    [52, 55, 22, 14, 18], [96, 52, 26, 11, 20], [135, 52, 20, 16, 22],
    [-64, -128, 28, 12, 22], [-152, -135, 24, 10, 20],
    [60, -135, 24, 14, 22], [116, -135, 28, 18, 20],
    [168, -110, 22, 12, 24], [190, -52, 26, 15, 20],
    // Budhar Road commercial strip
    [235, -45, 28, 12, 22], [305, -42, 30, 14, 20],
    [310, 52, 24, 16, 20], [345, 115, 22, 11, 24],
    [290, 150, 24, 12, 22], [320, 210, 26, 14, 22],
    // South Shahdol residential blocks
    [-55, 138, 22, 10, 20], [-55, 212, 26, 12, 22],
    [-55, 285, 28, 11, 24], [62, 235, 22, 13, 20],
    [72, 305, 24, 11, 24], [135, 315, 22, 12, 20],
    // West Shahdol / Near Railway
    [-168, -28, 20, 10, 18], [-115, 55, 22, 12, 18],
    [-255, 58, 26, 11, 20], [-335, 58, 22, 10, 20],
    [-335, 180, 26, 12, 24], [-310, 260, 24, 11, 22],
    // Civil Lines quarters
    [65, -268, 26, 11, 20], [125, -295, 24, 13, 22],
    [-62, -315, 28, 10, 20], [-182, -310, 26, 12, 22],
  ];

  blocks.forEach(([bx, bz, bw, bh, bd], idx) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mats[idx % mats.length]);
    mesh.position.set(bx, bh / 2, bz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.8, 0.7, bd + 0.8), roofMat);
    roof.position.set(bx, bh + 0.35, bz);
    group.add(roof);

    colliders.push({
      minX: bx - bw / 2 - 0.5,
      maxX: bx + bw / 2 + 0.5,
      minZ: bz - bd / 2 - 0.5,
      maxZ: bz + bd / 2 + 0.5,
    });
  });
}

function buildForestAndHills(group: THREE.Group) {
  // Maikal / Vindhya rolling horizon hills (natural outdoor perimeter!)
  const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b5234, roughness: 0.96, metalness: 0.02 });
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const dist = 680 + (i % 3) * 95;
    const r = 135 + (i % 4) * 38;
    const h = 52 + (i % 5) * 24;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), hillMat);
    hill.position.set(Math.cos(angle) * dist, h * 0.34 - 8, Math.sin(angle) * dist);
    hill.rotation.y = angle * 1.7;
    hill.scale.set(1.2, 1, 0.9);
    group.add(hill);
  }

  // Sal & Teak Forest trees using InstancedMesh for blazing performance!
  const treeCoords: Array<[number, number, number]> = [];
  const isClear = (tx: number, tz: number) => {
    if (Math.abs(tx) < 22 || Math.abs(tz) < 22) return false; // main roads
    if (Math.abs(tz + 72) < 18 && tx < 10) return false; // station road
    if (Math.abs(tz + 200) < 18 && tx > -10) return false; // university road
    if (Math.abs(Math.abs(tx) - 430) < 28 && Math.abs(tz) < 460) return false; // NH-43 X
    if (Math.abs(Math.abs(tz) - 430) < 28 && Math.abs(tx) < 460) return false; // NH-43 Z
    if (tx > -245 && tx < -85 && tz > 125 && tz < 245) return false; // lake
    if (tx > 220 && tx < 325 && tz > 280 && tz < 385) return false; // temple
    if (tx > 90 && tx < 220 && tz > 80 && tz < 210) return false; // banganga
    if (tx > 205 && tx < 345 && tz > -260 && tz < -140) return false; // university
    if (tx > -165 && tx < -55 && tz > -260 && tz < -190) return false; // collectorate
    if (tx > -210 && tx < -120 && tz > 280 && tz < 375) return false; // central jail
    if (tx < -305 && tx > -390 && tz > -145 && tz < 10) return false; // railway
    if (tx < -290 && tz < -210) return false; // river
    for (const p of SHAHDOL_PROPERTIES) {
      if (Math.hypot(tx - p.x, tz - p.z) < 34) return false;
    }
    return true;
  };

  // Seeded scatter across Shahdol & outer green belt
  let seed = 1804;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 420; i++) {
    const ring = i < 160 ? 55 + rand() * 320 : 465 + rand() * 220;
    const ang = rand() * Math.PI * 2;
    const tx = Math.cos(ang) * ring;
    const tz = Math.sin(ang) * ring;
    if (!isClear(tx, tz)) continue;
    treeCoords.push([tx, tz, 0.8 + rand() * 0.55]);
  }

  if (treeCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 4.4, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    trunkInst.castShadow = true;

    const crownGeo = new THREE.DodecahedronGeometry(3.1, 1);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 });
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);
    crownInst.castShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const shades = [0x2d5a27, 0x3a6b35, 0x467536, 0x2f6038, 0x4d7c3f];

    treeCoords.forEach(([tx, tz, sc], i) => {
      dummy.position.set(tx, 2.2 * sc, tz);
      dummy.scale.set(sc, sc, sc);
      dummy.rotation.set(0, rand() * Math.PI, 0);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, 5.4 * sc, tz);
      dummy.scale.set(sc * (0.9 + rand() * 0.28), sc * (0.85 + rand() * 0.25), sc * (0.9 + rand() * 0.28));
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      color.setHex(shades[i % shades.length]);
      crownInst.setColorAt(i, color);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();

    group.add(trunkInst);
    group.add(crownInst);
  }
}

export function buildShahdolWorld(scene: THREE.Scene, ownedPropertyIds: string[], maxAniso = 4): ShahdolWorld {
  const world = new THREE.Group();
  const colliders: ColliderBox[] = [];

  // 1. Atmospheric Sky Dome (updated dynamically by time-of-day in engine)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1080, 32, 20),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // 2. Vast rolling Madhya Pradesh ground plane
  const groundTex = createGroundTexture(maxAniso);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2400, 2400),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.94, metalness: 0.02 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  world.add(ground);

  // 3. Road Network with realistic worn asphalt + bump grain
  const asphaltTex = createAsphaltTexture(maxAniso);
  const asphaltBump = createAsphaltBumpTexture();
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    bumpMap: asphaltBump,
    bumpScale: 0.04,
    roughness: 0.84,
    metalness: 0.06,
  });

  // Main N-S & E-W Shahdol town avenues
  addRoadStrip(world, 0, 0, 18, 900, 0, 0.04, asphaltMat, false);
  addRoadStrip(world, 0, 0, 18, 900, Math.PI / 2, 0.05, asphaltMat, false);
  // Station Road
  addRoadStrip(world, -132, -72, 14, 270, Math.PI / 2, 0.045, asphaltMat, false);
  // University Road
  addRoadStrip(world, 150, -200, 14, 300, Math.PI / 2, 0.045, asphaltMat, false);
  // Sohagpur / Virateshwar connector
  addRoadStrip(world, 225, 190, 14, 320, 0, 0.045, asphaltMat, false);
  addRoadStrip(world, 120, 325, 14, 240, Math.PI / 2, 0.048, asphaltMat, false);

  // NH-43 Fast Ring Bypass Highway (22m wide 4-lane!)
  addRoadStrip(world, 0, -430, 22, 882, Math.PI / 2, 0.06, asphaltMat, true);
  addRoadStrip(world, 0, 430, 22, 882, Math.PI / 2, 0.06, asphaltMat, true);
  addRoadStrip(world, 430, 0, 22, 882, 0, 0.065, asphaltMat, true);
  addRoadStrip(world, -430, 0, 22, 882, 0, 0.065, asphaltMat, true);

  // Zebra crossings on the 4 Jay Stambh Chowk approaches
  const zebraMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -2 });
  const zBarGeo = new THREE.PlaneGeometry(1.1, 3.4);
  zBarGeo.rotateX(-Math.PI / 2);
  for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const zg = new THREE.Group();
    zg.position.set(Math.sin(ang) * 35, 0.09, Math.cos(ang) * 35);
    zg.rotation.y = ang;
    for (let s = -6; s <= 6; s += 2.2) {
      const bar = new THREE.Mesh(zBarGeo, zebraMat);
      bar.position.x = s;
      zg.add(bar);
    }
    world.add(zg);
  }

  // Authentic NH-43 Gantry Signboards
  addHighwayGantry(world, 430, -85, 0, 'NH-43 · ANUPPUR', 'SHAHDOL BYPASS · 45 KM');
  addHighwayGantry(world, -430, 85, 0, 'NH-43 · UMARIA', 'BANDHAVGARH · 68 KM');
  addHighwayGantry(world, -85, -430, Math.PI / 2, 'REWA ROAD · NH-39', 'SON RIVER BRIDGE');
  addHighwayGantry(world, 85, 430, Math.PI / 2, 'SOHAGPUR · BURHAR', 'VIRATESHWAR MANDIR');

  // Shared emissive bulb material (powers streetlights, heritage globes, temple diyas, lake lantern, floodlights & bazaar bulbs!)
  const lampBulbsMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.4,
    roughness: 0.2,
  });

  // 4. Shahdol Landmarks
  buildJayStambhChowk(world, colliders, lampBulbsMat);
  const flagMesh = buildVirateshwarMandir(world, colliders, lampBulbsMat);
  const lakeWater = buildMohanRamTalab(world, colliders, lampBulbsMat);
  const trainGroup = buildRailwayStation(world, colliders, lampBulbsMat);
  const jailSpawn = buildCentralJail(world, colliders, lampBulbsMat);
  buildUniversity(world, colliders);
  buildCollectorate(world, colliders);
  buildBangangaGround(world, lampBulbsMat);
  const riverWater = buildSonRiver(world, colliders);

  // Budhar Road Highway Fuel Station (authentic Indian petrol pump canopy!)
  {
    const fuel = new THREE.Group();
    fuel.position.set(168, 0, -28);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 16), new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.78 }));
    pad.position.y = 0.08;
    fuel.add(pad);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(22, 1.1, 13), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.4 }));
    canopy.position.y = 5.4;
    canopy.castShadow = true;
    fuel.add(canopy);
    const orangeBand = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.38, 13.2), new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.5 }));
    orangeBand.position.y = 5.1;
    fuel.add(orangeBand);
    for (const px of [-8, 0, 8]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 10), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 }));
      col.position.set(px, 2.6, 0);
      fuel.add(col);
      if (px !== 8) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.7), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }));
        pump.position.set(px + 3.2, 1.0, 0);
        fuel.add(pump);
      }
    }
    const fuelSignTex = createSignTexture('SHAHDOL FUEL', 'HIGH OCTANE 95 · EV', '#1e3a8a', '#f8fafc', '#f97316');
    const fSign = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.9, 0.3), new THREE.MeshStandardMaterial({ map: fuelSignTex, roughness: 0.35 }));
    fSign.position.set(0, 6.4, 6.5);
    fuel.add(fSign);
    world.add(fuel);
    colliders.push({ minX: 164, maxX: 172, minZ: -30, maxZ: -26, label: 'Fuel Pump' });
  }

  // 5. Buyable BMW Empire Showrooms
  const showroomVisuals = new Map<string, ShowroomVisual>();
  for (const prop of SHAHDOL_PROPERTIES) {
    const visual = buildShowroomPavilion(world, colliders, prop, ownedPropertyIds.includes(prop.id), maxAniso);
    showroomVisuals.set(prop.id, visual);
  }

  // 6. Town Blocks, Lamps, Trees & Hills
  buildCityBlocks(world, colliders);
  buildForestAndHills(world);

  for (let i = -360; i <= 360; i += 90) {
    if (Math.abs(i) < 40) continue;
    addStreetLamp(world, 11, i, Math.PI, lampBulbsMat);
    addStreetLamp(world, -11, i, 0, lampBulbsMat);
    addStreetLamp(world, i, 11, Math.PI / 2, lampBulbsMat);
    addStreetLamp(world, i, -11, -Math.PI / 2, lampBulbsMat);
  }
  // Highway NH-43 lighting poles
  for (let i = -360; i <= 360; i += 120) {
    addStreetLamp(world, 443, i, Math.PI, lampBulbsMat);
    addStreetLamp(world, -443, i, 0, lampBulbsMat);
    addStreetLamp(world, i, 443, Math.PI / 2, lampBulbsMat);
    addStreetLamp(world, i, -443, -Math.PI / 2, lampBulbsMat);
  }

  // 7. Streetlights, Shahdol Main Bazaar, Indian Traffic, MP Police, Pedestrians, Vendors & Chatting Pairs
  buildShahdolMarket(world, colliders, lampBulbsMat);
  const traffic = buildIndianTraffic(world);
  const police = buildPolicePatrols(world);
  const pedestrians = buildPedestrians(world);
  const vendors = buildTalkingVendors(world);
  const chatPairs = buildChattingPairs(world);

  scene.add(world);

  return {
    colliders,
    traffic,
    police,
    pedestrians,
    vendors,
    chatPairs,
    trainGroup,
    jailSpawn,
    lampBulbsMat,
    skyDome,
    showroomVisuals,
    waterMeshes: [lakeWater, riverWater],
    flagMesh,
    updatePropertyOwnership: (ownedIds: string[]) => {
      showroomVisuals.forEach((v, id) => {
        const owned = ownedIds.includes(id);
        v.beaconMat.color.setHex(owned ? 0x3b82f6 : 0xf59e0b);
        v.signTrimMat.color.setHex(owned ? 0x1c69d4 : 0x64748b);
        v.signTrimMat.emissive.setHex(owned ? 0x1c69d4 : 0x334155);
        v.signTrimMat.emissiveIntensity = owned ? 1.5 : 0.3;
      });
    },
    updateDayNight: (nightFactor: number) => {
      lampBulbsMat.emissiveIntensity = 0.25 + nightFactor * 2.8;
    },
  };
}
