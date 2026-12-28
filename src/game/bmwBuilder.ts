import * as THREE from 'three';
import { BMWModel, BMW_PAINTS } from './bmwCatalog';
import {
  createBMWRoundelTexture,
  createCarbonTexture,
  createContactShadowTexture,
  createNumberPlateTexture,
} from './textures';

export interface BuiltBMW {
  root: THREE.Group;
  bodyMaterials: THREE.MeshPhysicalMaterial[];
  wheels: THREE.Object3D[]; // [FL, FR, RL, RR] spinning meshes
  frontPivots: THREE.Group[]; // [FL, FR] steering pivots
  steeringWheel: THREE.Group;
  boostFlames: THREE.Mesh[];
  brakeLightsMat: THREE.MeshStandardMaterial;
  headlightsMat: THREE.MeshStandardMaterial;
  drlMat: THREE.MeshStandardMaterial;
  headlightBeamLeft: THREE.SpotLight | null;
  headlightBeamRight: THREE.SpotLight | null;
  exhaustPositions: THREE.Vector3[];
  wheelBaseHalf: number;
}

let sharedRoundelTex: THREE.CanvasTexture | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedPlateTex: THREE.CanvasTexture | null = null;
let sharedCarbonTex: THREE.CanvasTexture | null = null;

function ensureSharedTextures() {
  if (!sharedRoundelTex) sharedRoundelTex = createBMWRoundelTexture(4);
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  if (!sharedPlateTex) sharedPlateTex = createNumberPlateTexture('MP 18 M 0018');
  if (!sharedCarbonTex) sharedCarbonTex = createCarbonTexture();
}

export function createPaintMaterial(hexColor: string): THREE.MeshPhysicalMaterial {
  const preset = BMW_PAINTS.find((p) => p.hex.toLowerCase() === hexColor.toLowerCase());
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hexColor),
    metalness: preset ? preset.metalness : 0.78,
    roughness: preset ? Math.max(0.14, preset.roughness - 0.04) : 0.18,
    clearcoat: preset ? preset.clearcoat : 1.0,
    clearcoatRoughness: preset ? Math.max(0.035, 0.24 - preset.clearcoat * 0.2) : 0.045,
    reflectivity: 1.0,
    envMapIntensity: 1.65,
  });
}

export function applyPaintToBMW(built: BuiltBMW, hexColor: string): void {
  const preset = BMW_PAINTS.find((p) => p.hex.toLowerCase() === hexColor.toLowerCase());
  const color = new THREE.Color(hexColor);
  for (const mat of built.bodyMaterials) {
    mat.color.copy(color);
    mat.metalness = preset ? preset.metalness : 0.78;
    mat.roughness = preset ? Math.max(0.14, preset.roughness - 0.04) : 0.18;
    mat.clearcoat = preset ? preset.clearcoat : 1.0;
    mat.clearcoatRoughness = preset ? Math.max(0.035, 0.24 - preset.clearcoat * 0.2) : 0.045;
    mat.needsUpdate = true;
  }
}

function buildBMWWheel(
  radius: number,
  width: number,
  caliperHex: string,
  isMModel: boolean,
  isClassic: boolean
): { pivot: THREE.Group; spin: THREE.Group } {
  const pivot = new THREE.Group();
  const spin = new THREE.Group();
  pivot.add(spin);

  const tireMat = new THREE.MeshStandardMaterial({ color: 0x131519, roughness: 0.86, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isMModel ? 0xdde3eb : isClassic ? 0xe5e7eb : 0xc0c8d4,
    roughness: 0.14,
    metalness: 0.96,
    envMapIntensity: 1.4,
  });
  const innerRimMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.42, metalness: 0.78 });
  const discMat = new THREE.MeshStandardMaterial({ color: 0xadb5bd, roughness: 0.28, metalness: 0.92 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0x262b34, roughness: 0.48, metalness: 0.78 });
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(caliperHex),
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });

  // Sculpted outer tire with rounded sidewall shoulders
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width * 0.92, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  spin.add(tire);

  const shoulderGeo = new THREE.TorusGeometry(radius - 0.032, 0.034, 10, 28);
  shoulderGeo.rotateY(Math.PI / 2);
  const shOut = new THREE.Mesh(shoulderGeo, tireMat);
  shOut.position.x = width * 0.44;
  spin.add(shOut);
  const shIn = shOut.clone();
  shIn.position.x = -width * 0.44;
  spin.add(shIn);

  // Glossy alloy rim barrel & machined outer lip
  const rimR = radius * 0.7;
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, width + 0.008, 28, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, innerRimMat);
  spin.add(barrel);

  const rimLipGeo = new THREE.TorusGeometry(rimR, 0.022, 10, 28);
  rimLipGeo.rotateY(Math.PI / 2);
  const lipOut = new THREE.Mesh(rimLipGeo, rimMat);
  lipOut.position.x = width / 2 + 0.004;
  spin.add(lipOut);
  const lipIn = lipOut.clone();
  lipIn.position.x = -width / 2 - 0.004;
  spin.add(lipIn);

  // Ventilated brake rotor disc + center hat (stationary on pivot)
  const discGeo = new THREE.CylinderGeometry(rimR * 0.79, rimR * 0.79, 0.034, 24);
  discGeo.rotateZ(Math.PI / 2);
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.x = width * 0.06;
  pivot.add(disc);

  const hatGeo = new THREE.CylinderGeometry(rimR * 0.42, rimR * 0.42, 0.06, 16);
  hatGeo.rotateZ(Math.PI / 2);
  const hat = new THREE.Mesh(hatGeo, hatMat);
  hat.position.x = width * 0.06;
  pivot.add(hat);

  // Sculpted 6-piston M brake caliper
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.44, radius * 0.36, radius * 0.25), caliperMat);
  caliper.position.set(width * 0.14, radius * 0.16, rimR * 0.56);
  caliper.rotation.x = 0.28;
  pivot.add(caliper);

  // Sharp Y-spoke / M double-spoke alloy face (concaved outward slightly)
  const pairs = isClassic ? 8 : isMModel ? 5 : 7;
  const spokeLen = rimR * 0.9;
  const spokeGeo = new THREE.BoxGeometry(0.024, spokeLen, isMModel ? 0.026 : 0.038);
  for (let i = 0; i < pairs; i++) {
    const baseAngle = (i / pairs) * Math.PI * 2;
    const spread = isMModel ? 0.18 : 0;
    for (const s of isMModel ? [-1, 1] : [0]) {
      const a = baseAngle + s * spread;
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(
        width / 2 - 0.015,
        Math.cos(a) * (spokeLen * 0.5),
        Math.sin(a) * (spokeLen * 0.5)
      );
      spoke.rotation.x = -a;
      spoke.rotation.z = s * -0.08;
      spin.add(spoke);
    }
  }

  // Deep recessed hub & floating BMW Roundel center cap
  const hubGeo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.21, width + 0.022, 16);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.26, metalness: 0.72 }));
  spin.add(hub);

  if (sharedRoundelTex) {
    const capGeo = new THREE.CircleGeometry(radius * 0.135, 16);
    const capMat = new THREE.MeshBasicMaterial({ map: sharedRoundelTex });
    const capR = new THREE.Mesh(capGeo, capMat);
    capR.rotation.y = Math.PI / 2;
    capR.position.x = width / 2 + 0.013;
    spin.add(capR);
    const capL = new THREE.Mesh(capGeo, capMat);
    capL.rotation.y = -Math.PI / 2;
    capL.position.x = -width / 2 - 0.013;
    spin.add(capL);
  }

  return { pivot, spin };
}

export function buildBMWModel(
  model: BMWModel,
  paintHex?: string,
  includeSpotlights = false
): BuiltBMW {
  ensureSharedTextures();
  const root = new THREE.Group();
  const dim = model.dimensions;
  const colorHex = paintHex || model.defaultColor;

  const paintMat = createPaintMaterial(colorHex);
  const trimBlackMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e1117,
    roughness: 0.24,
    metalness: 0.6,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  });
  const matteBlackMat = new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.78, metalness: 0.15 });
  const carbonMat = new THREE.MeshPhysicalMaterial({
    map: sharedCarbonTex || undefined,
    color: 0xffffff,
    roughness: 0.22,
    metalness: 0.55,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf3, roughness: 0.09, metalness: 0.98, envMapIntensity: 1.6 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x08131f,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    envMapIntensity: 2.1,
  });
  const headlightsMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xeef6ff,
    emissiveIntensity: 1.7,
    roughness: 0.08,
  });
  const drlMat = new THREE.MeshStandardMaterial({
    color: model.isElectric ? 0xbae6fd : 0xffffff,
    emissive: model.isElectric ? 0x38bdf8 : 0xf8fafc,
    emissiveIntensity: 2.3,
    roughness: 0.12,
  });
  const brakeLightsMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xe11d2f,
    emissiveIntensity: 1.0,
    roughness: 0.16,
  });

  // Soft Ground Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(dim.width * 1.48, dim.length * 1.24),
    new THREE.MeshBasicMaterial({ map: sharedShadowTex, transparent: true, depthWrite: false, opacity: 0.68 })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  // Dimensions shorthand
  const halfL = dim.length / 2;
  const halfW = dim.width / 2;
  const halfWB = dim.wheelbase / 2;
  const isSUV = model.bodyStyle === 'suv' || model.bodyStyle === 'suv_coupe';
  const isClassic = model.bodyStyle === 'classic_box';
  const isSuper = model.bodyStyle === 'super_hybrid';
  const isRoadster = model.bodyStyle === 'roadster';
  const isTouring = model.bodyStyle === 'touring';

  const beltY = dim.groundClearance + (isSUV ? 0.64 : isSuper ? 0.41 : 0.49);
  const bodyH = beltY - dim.groundClearance;
  const zFront = -halfL;
  const zRear = halfL;
  const yBot = dim.groundClearance;
  const yNose = yBot + bodyH * (isClassic ? 0.84 : isSuper ? 0.54 : 0.74);
  const yRearDeck = yBot + bodyH * (isSUV ? 1.04 : 1.01);

  // --- 1. Sculpted Smooth Side Profile Extruded Chassis (Rounded Corners & Curved Hood!) ---
  const lowerShape = new THREE.Shape();
  lowerShape.moveTo(zRear, yBot + 0.12);
  lowerShape.quadraticCurveTo(zRear, yBot + 0.01, zRear - 0.18, yBot);
  lowerShape.lineTo(zFront + 0.24, yBot);
  lowerShape.quadraticCurveTo(zFront + 0.02, yBot + 0.02, zFront, yBot + 0.15);
  lowerShape.quadraticCurveTo(zFront - 0.02, yNose * 0.82, zFront + 0.05, yNose);
  // Athletic flowing BMW hood line
  lowerShape.bezierCurveTo(
    zFront + dim.length * 0.12,
    beltY - 0.03,
    zFront + dim.length * 0.24,
    beltY + 0.02,
    zFront + dim.length * 0.36,
    beltY + 0.01
  );
  // Subtle rising shoulder crease toward rear haunch
  lowerShape.lineTo(zRear - dim.length * 0.24, yRearDeck + 0.01);
  lowerShape.quadraticCurveTo(zRear - 0.08, yRearDeck + 0.03, zRear + 0.03, yRearDeck - 0.08);
  lowerShape.quadraticCurveTo(zRear + 0.06, yBot + bodyH * 0.5, zRear, yBot + 0.12);

  const chassisW = dim.width - 0.22;
  const lowerGeo = new THREE.ExtrudeGeometry(lowerShape, {
    depth: chassisW,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.055,
    bevelSegments: 5,
    curveSegments: 16,
  });
  lowerGeo.translate(0, 0, -chassisW / 2);
  lowerGeo.rotateY(-Math.PI / 2);
  const lowerMesh = new THREE.Mesh(lowerGeo, paintMat);
  lowerMesh.castShadow = true;
  lowerMesh.receiveShadow = true;
  root.add(lowerMesh);

  // Subtle sculpted upper shoulder character line along both doors
  const shoulderGeo = new THREE.BoxGeometry(0.035, 0.035, dim.wheelbase + 0.35);
  for (const side of [-1, 1]) {
    const sh = new THREE.Mesh(shoulderGeo, paintMat);
    sh.position.set(side * (halfW - 0.025), beltY - 0.09, 0.04);
    sh.rotation.x = -0.012;
    root.add(sh);

    // Side body crease / lower aero vent (BMW Air Breather!)
    const breather = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, bodyH * 0.38, 0.18),
      model.isMModel ? carbonMat : trimBlackMat
    );
    breather.position.set(side * (halfW - 0.01), dim.groundClearance + bodyH * 0.34, -halfWB + dim.wheelRadius + 0.18);
    breather.rotation.x = 0.24;
    root.add(breather);

    // Subtle Door Seam Lines (Front & Rear Doors)
    for (const seamZ of [-halfWB + dim.wheelRadius + 0.1, 0.28, halfWB - dim.wheelRadius - 0.08]) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.012, bodyH * 0.78, 0.012), trimBlackMat);
      seam.position.set(side * (halfW - 0.01), dim.groundClearance + bodyH * 0.52, seamZ);
      root.add(seam);
    }

    // Flush BMW Door Handles (Front + Rear on Sedans/SUVs)
    const handleZs = isRoadster || model.bodyStyle === 'coupe' ? [0.22] : [-0.14, 0.68];
    for (const hz of handleZs) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.035, 0.032, 0.16),
        isClassic ? chromeMat : paintMat
      );
      handle.position.set(side * (halfW + 0.005), beltY - 0.11, hz);
      root.add(handle);
    }
  }

  // Sculpted Hood Power Dome & Crease Vents
  const domeGeo = new THREE.BoxGeometry(dim.width * 0.44, 0.048, dim.length * 0.25);
  const dome = new THREE.Mesh(domeGeo, paintMat);
  dome.position.set(0, beltY - 0.015, zFront + dim.length * 0.2);
  dome.rotation.x = 0.07;
  root.add(dome);
  if (model.isMModel) {
    for (const side of [-1, 1]) {
      const crease = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, dim.length * 0.16), matteBlackMat);
      crease.position.set(side * dim.width * 0.15, beltY - 0.005, zFront + dim.length * 0.19);
      crease.rotation.x = 0.07;
      crease.rotation.y = side * -0.1;
      root.add(crease);
    }
  }

  // Dark side rocker skirts & lower aero blades
  const skirt = new THREE.Mesh(
    new THREE.BoxGeometry(dim.width + 0.04, 0.095, dim.wheelbase - dim.wheelRadius * 1.65),
    model.isMModel ? carbonMat : trimBlackMat
  );
  skirt.position.set(0, dim.groundClearance + 0.048, 0);
  skirt.castShadow = true;
  root.add(skirt);

  // Aggressive Front Splitter & Sculpted Corner Air Intakes
  const frontSplitter = new THREE.Mesh(
    new THREE.BoxGeometry(dim.width * 0.96, 0.068, 0.34),
    model.isMModel ? carbonMat : trimBlackMat
  );
  frontSplitter.position.set(0, dim.groundClearance + 0.036, zFront + 0.12);
  root.add(frontSplitter);

  // Lower center cooling grille
  const lowerGrille = new THREE.Mesh(new THREE.BoxGeometry(dim.width * 0.42, bodyH * 0.28, 0.12), matteBlackMat);
  lowerGrille.position.set(0, dim.groundClearance + bodyH * 0.24, zFront + 0.02);
  root.add(lowerGrille);

  for (const side of [-1, 1]) {
    const intake = new THREE.Mesh(
      new THREE.BoxGeometry(dim.width * 0.21, bodyH * 0.36, 0.14),
      trimBlackMat
    );
    intake.position.set(side * dim.width * 0.34, dim.groundClearance + bodyH * 0.3, zFront + 0.05);
    intake.rotation.y = side * -0.22;
    root.add(intake);

    // Subtle M aero fin inside side intake
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(dim.width * 0.18, 0.025, 0.16),
      model.isMModel ? carbonMat : paintMat
    );
    fin.position.set(side * dim.width * 0.34, dim.groundClearance + bodyH * 0.28, zFront + 0.03);
    fin.rotation.y = side * -0.22;
    root.add(fin);
  }

  // Individual Sculpted Wheel Arch Flares (Half-Torus lips right over each wheel — crisp stance!)
  const archLipGeo = new THREE.TorusGeometry(dim.wheelRadius + 0.072, 0.052, 10, 22, Math.PI);
  archLipGeo.rotateY(Math.PI / 2);
  const archWellGeo = new THREE.CylinderGeometry(dim.wheelRadius + 0.06, dim.wheelRadius + 0.06, dim.wheelWidth + 0.06, 20, 1, false, 0, Math.PI);
  archWellGeo.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    for (const wz of [-halfWB, halfWB]) {
      const flare = new THREE.Mesh(archLipGeo, paintMat);
      flare.position.set(side * (halfW - 0.042), dim.wheelRadius + 0.015, wz);
      flare.castShadow = true;
      root.add(flare);

      const liner = new THREE.Mesh(archWellGeo, matteBlackMat);
      liner.position.set(side * (halfW - 0.14), dim.wheelRadius + 0.01, wz);
      root.add(liner);
    }
  }

  // --- 2. Upper Cabin / Greenhouse + Sculpted A/B/C Pillars ---
  const cabinH = dim.height - beltY;
  const cabinL = dim.length * dim.cabinLengthRatio;
  const cabinCenterZ = dim.cabinOffsetZ;
  const cFrontZ = cabinCenterZ - cabinL / 2;
  const cRearZ = cabinCenterZ + cabinL / 2;
  const windshieldRake = isClassic ? 0.34 : isSUV ? 0.38 : isSuper ? 0.72 : 0.56;
  const rearRake = isTouring
    ? 0.24
    : isSUV && model.bodyStyle === 'suv'
    ? 0.22
    : model.bodyStyle === 'suv_coupe'
    ? 0.78
    : isSuper
    ? 0.8
    : 0.62;

  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(cRearZ + 0.24, beltY - 0.02);
  cabinShape.lineTo(cFrontZ - 0.28, beltY - 0.02);
  cabinShape.lineTo(cFrontZ + windshieldRake * 0.64, beltY + cabinH);
  cabinShape.quadraticCurveTo(cabinCenterZ, beltY + cabinH + 0.08, cRearZ - rearRake * 0.72, beltY + cabinH);
  cabinShape.lineTo(cRearZ + 0.24, beltY - 0.02);

  const cabinW = dim.width * 0.78 * (isRoadster ? 0.94 : 1);
  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: cabinW,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.032,
    bevelSegments: 4,
    curveSegments: 12,
  });
  cabinGeo.translate(0, 0, -cabinW / 2);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, isRoadster ? trimBlackMat : glassMat);
  cabinMesh.castShadow = true;
  cabinMesh.renderOrder = 2;
  root.add(cabinMesh);

  // Realistic Glossy Pillars (A, B, C Pillars + Window Belt Trim!)
  const roofFrontZ = cFrontZ + windshieldRake * 0.64;
  const roofRearZ = cRearZ - rearRake * 0.72;
  const pillarMat = isClassic ? chromeMat : trimBlackMat;
  for (const side of [-1, 1]) {
    const px = side * (cabinW * 0.5 + 0.026);
    // A-pillar along windshield rake
    const aLen = Math.hypot(roofFrontZ - (cFrontZ - 0.24), cabinH);
    const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.055, aLen, 0.075), paintMat);
    aPillar.position.set(px, beltY + cabinH * 0.5, (cFrontZ - 0.24 + roofFrontZ) / 2);
    aPillar.rotation.x = Math.atan2(roofFrontZ - (cFrontZ - 0.24), cabinH);
    root.add(aPillar);

    // B-pillar divider (gloss black shadowline)
    if (!isRoadster) {
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.04, cabinH * 0.94, 0.1), pillarMat);
      bPillar.position.set(px + side * 0.004, beltY + cabinH * 0.48, cabinCenterZ - 0.06);
      root.add(bPillar);
    }

    // C-pillar (body-colored Hofmeister kink haunch!)
    const cLen = Math.hypot(cRearZ + 0.22 - roofRearZ, cabinH);
    const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, cLen, 0.2), paintMat);
    cPillar.position.set(px - side * 0.005, beltY + cabinH * 0.5, (roofRearZ + cRearZ + 0.22) / 2);
    cPillar.rotation.x = -Math.atan2(cRearZ + 0.22 - roofRearZ, cabinH);
    root.add(cPillar);

    // Crisp horizontal window sill trim (chrome or shadowline black)
    const sill = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.028, cabinL + 0.44),
      model.isMModel ? trimBlackMat : chromeMat
    );
    sill.position.set(px + side * 0.014, beltY + 0.01, cabinCenterZ - 0.02);
    root.add(sill);
  }

  // --- Interior Cockpit (Visible through glass & in Cockpit Camera!) ---
  const interior = new THREE.Group();
  const dashMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.62, metalness: 0.15 });
  const seatMat = new THREE.MeshStandardMaterial({ color: model.isMModel ? 0x1f242c : 0x3b2c22, roughness: 0.78 });
  const dashZ = cFrontZ + 0.34;
  const dashY = beltY + 0.02;

  const dash = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.92, 0.24, 0.48), dashMat);
  dash.position.set(0, dashY, dashZ);
  interior.add(dash);

  const screen = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW * 0.58, 0.11, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  screen.position.set(0.02, dashY + 0.14, dashZ + 0.05);
  screen.rotation.x = -0.15;
  interior.add(screen);

  // Rotating BMW M Steering Wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-cabinW * 0.26, dashY + 0.13, dashZ + 0.26);
  steeringWheel.rotation.x = -0.32;
  steeringWheel.add(
    new THREE.Mesh(
      new THREE.TorusGeometry(0.14, 0.022, 8, 22),
      new THREE.MeshStandardMaterial({ color: 0x11151b, roughness: 0.46, metalness: 0.2 })
    )
  );
  const topMark = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.048, 0.048),
    new THREE.MeshBasicMaterial({ color: model.isMModel ? 0xe7222e : 0x1c69d4 })
  );
  topMark.position.y = 0.14;
  steeringWheel.add(topMark);
  const boss = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.04, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.36, metalness: 0.55 })
  );
  boss.rotation.x = Math.PI / 2;
  steeringWheel.add(boss);
  steeringWheel.add(
    new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.026, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.25 })
    )
  );
  interior.add(steeringWheel);

  for (const sx of [-cabinW * 0.26, cabinW * 0.26]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.46), seatMat);
    cushion.position.set(sx, beltY - 0.18, cabinCenterZ + 0.06);
    interior.add(cushion);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.46, 0.12), seatMat);
    back.position.set(sx, beltY + 0.05, cabinCenterZ + 0.28);
    back.rotation.x = 0.18;
    interior.add(back);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.1), seatMat);
    headrest.position.set(sx, beltY + 0.33, cabinCenterZ + 0.33);
    interior.add(headrest);
  }
  root.add(interior);

  // Curved Roof Panel (Carbon roof on M models, Panoramic tinted sunroof on luxury/SUV!)
  const roofLen = Math.max(0.65, roofRearZ - roofFrontZ + 0.14);
  const roofCenterZ = (roofRearZ + roofFrontZ) / 2;
  const roofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(cabinW + 0.08, 0.068, roofLen),
    isRoadster ? trimBlackMat : model.isMModel ? carbonMat : paintMat
  );
  roofPanel.position.set(0, beltY + cabinH + 0.032, roofCenterZ);
  roofPanel.castShadow = true;
  root.add(roofPanel);

  if (!model.isMModel && !isRoadster && !isClassic) {
    const sunroof = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.72, 0.02, roofLen * 0.62), trimBlackMat);
    sunroof.position.set(0, beltY + cabinH + 0.068, roofCenterZ - 0.05);
    root.add(sunroof);
  }

  // Shark-fin antenna
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.13, 5), model.isMModel ? carbonMat : paintMat);
  fin.position.set(0, beltY + cabinH + 0.1, roofCenterZ + roofLen * 0.36);
  fin.rotation.x = -0.25;
  root.add(fin);

  // Sculpted Dual-Stalk Wing Mirrors with LED indicator strip
  const mirrorMat = model.isMModel ? carbonMat : paintMat;
  for (const side of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.038, 0.06), trimBlackMat);
    stalk.position.set(side * (halfW - 0.04), beltY + 0.065, cFrontZ - 0.05);
    root.add(stalk);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.095, 0.15), mirrorMat);
    housing.position.set(side * (halfW + 0.05), beltY + 0.105, cFrontZ - 0.06);
    housing.rotation.y = side * -0.18;
    housing.castShadow = true;
    root.add(housing);
    const ind = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.015, 0.015),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 })
    );
    ind.position.set(side * (halfW + 0.07), beltY + 0.105, cFrontZ - 0.135);
    ind.rotation.y = side * -0.18;
    root.add(ind);
  }

  // BMW i8 glowing blue side accent
  if (model.id === 'bmw_i8') {
    const i8StripeMat = new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0284c7,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    for (const side of [-1, 1]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.06, dim.wheelbase - 0.4), i8StripeMat);
      s.position.set(side * (halfW + 0.012), dim.groundClearance + 0.14, 0);
      root.add(s);
    }
  }

  // --- 3. Iconic BMW Twin Kidney Grille with Slats & Glowing Border Option ---
  const gCenterY =
    dim.groundClearance +
    bodyH * (model.grilleStyle === 'vertical_gt' || model.grilleStyle === 'illuminated_xl' ? 0.56 : 0.62);
  let gW = 0.3;
  let gH = 0.21;
  let gGap = 0.04;
  if (model.grilleStyle === 'classic_narrow') {
    gW = 0.14;
    gH = 0.25;
    gGap = 0.035;
  } else if (model.grilleStyle === 'vertical_gt') {
    gW = 0.26;
    gH = 0.42;
    gGap = 0.03;
  } else if (model.grilleStyle === 'illuminated_xl') {
    gW = 0.36;
    gH = 0.36;
    gGap = 0.03;
  } else if (model.grilleStyle === 'sealed_ev') {
    gW = 0.31;
    gH = 0.29;
    gGap = 0.03;
  }

  const grilleFrameMat = model.hasLightbarGrille
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: model.isElectric ? 0x38bdf8 : 0xfef3c7,
        emissiveIntensity: 1.65,
        roughness: 0.1,
      })
    : model.isMModel
    ? trimBlackMat
    : chromeMat;
  const grilleInnerMat =
    model.grilleStyle === 'sealed_ev'
      ? new THREE.MeshPhysicalMaterial({ color: 0x161b26, roughness: 0.12, metalness: 0.72, clearcoat: 1 })
      : new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.6, metalness: 0.5 });

  for (const side of [-1, 1]) {
    const gx = side * (gW / 2 + gGap / 2);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(gW + 0.05, gH + 0.05, 0.065), grilleFrameMat);
    frame.position.set(gx, gCenterY, zFront - 0.01);
    root.add(frame);

    const inner = new THREE.Mesh(new THREE.BoxGeometry(gW, gH, 0.075), grilleInnerMat);
    inner.position.set(gx, gCenterY, zFront - 0.014);
    root.add(inner);

    // Real vertical slats inside kidney grilles
    if (model.grilleStyle !== 'sealed_ev') {
      const slats = model.grilleStyle === 'vertical_gt' ? 5 : 6;
      for (let s = 0; s < slats; s++) {
        const sx = gx - gW * 0.38 + (s / (slats - 1)) * (gW * 0.76);
        const slatColor =
          model.isMModel && side === -1 && s < 3 ? [0x0066b1, 0x1c69d4, 0xe7222e][s] : null;
        const slatMat = slatColor
          ? new THREE.MeshBasicMaterial({ color: slatColor })
          : model.isMModel
          ? trimBlackMat
          : chromeMat;
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.014, gH * 0.9, 0.086), slatMat);
        slat.position.set(sx, gCenterY, zFront - 0.018);
        root.add(slat);
      }
    }
  }

  // --- 4. Laser Headlights & Twin BMW Angel-Eye Halo Rings ---
  const hlY = dim.groundClearance + bodyH * 0.73;
  const hlW = dim.width * 0.23;
  for (const side of [-1, 1]) {
    const hx = side * (dim.width * 0.35);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(hlW, isClassic ? 0.14 : 0.105, 0.14), trimBlackMat);
    housing.position.set(hx, hlY, zFront + 0.04);
    housing.rotation.y = side * -0.22;
    root.add(housing);

    // Twin Angel-Eye Halo Rings / Projectors
    for (const off of [-hlW * 0.22, hlW * 0.22]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.009, 6, 16), drlMat);
      ring.position.set(hx + off, hlY, zFront - 0.028);
      ring.rotation.y = side * -0.22;
      root.add(ring);

      const proj = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), headlightsMat);
      proj.position.set(hx + off, hlY, zFront - 0.022);
      proj.rotation.y = Math.PI + side * -0.22;
      root.add(proj);
    }

    // Crisp Signature Laser Eyebrow DRL
    const drl = new THREE.Mesh(new THREE.BoxGeometry(hlW * 0.92, 0.018, 0.042), drlMat);
    drl.position.set(hx, hlY + 0.036, zFront - 0.022);
    drl.rotation.y = side * -0.22;
    root.add(drl);
  }

  // Optional dynamic headlights for player's active BMW
  let headlightBeamLeft: THREE.SpotLight | null = null;
  let headlightBeamRight: THREE.SpotLight | null = null;
  if (includeSpotlights) {
    headlightBeamLeft = new THREE.SpotLight(0xf5f9ff, 0, 62, Math.PI / 5, 0.52, 1.25);
    headlightBeamLeft.position.set(-dim.width * 0.32, hlY, zFront);
    headlightBeamLeft.target.position.set(-dim.width * 0.2, 0.0, zFront - 30);
    root.add(headlightBeamLeft);
    root.add(headlightBeamLeft.target);

    headlightBeamRight = new THREE.SpotLight(0xf5f9ff, 0, 62, Math.PI / 5, 0.52, 1.25);
    headlightBeamRight.position.set(dim.width * 0.32, hlY, zFront);
    headlightBeamRight.target.position.set(dim.width * 0.2, 0.0, zFront - 30);
    root.add(headlightBeamRight);
    root.add(headlightBeamRight.target);
  }

  // --- 5. Multi-Part 3D L-Blade Taillights, Finned Diffuser, Hollow Chrome Exhausts ---
  const tlY = dim.groundClearance + bodyH * (isSUV ? 0.8 : 0.78);
  const tlW = dim.width * 0.3;
  for (const side of [-1, 1]) {
    // Dark tinted taillight housing
    const tHouse = new THREE.Mesh(new THREE.BoxGeometry(tlW + 0.02, isClassic ? 0.14 : 0.1, 0.07), trimBlackMat);
    tHouse.position.set(side * (dim.width * 0.31), tlY, zRear + 0.028);
    tHouse.rotation.y = side * 0.1;
    root.add(tHouse);

    // Signature horizontal crimson LED blade
    const tl = new THREE.Mesh(new THREE.BoxGeometry(tlW * 0.94, 0.036, 0.04), brakeLightsMat);
    tl.position.set(side * (dim.width * 0.31), tlY - 0.015, zRear + 0.056);
    tl.rotation.y = side * 0.1;
    root.add(tl);

    // Outer vertical L-hook accent
    const tlHook = new THREE.Mesh(new THREE.BoxGeometry(0.055, isClassic ? 0.11 : 0.072, 0.042), brakeLightsMat);
    tlHook.position.set(side * (dim.width * 0.43), tlY + 0.012, zRear + 0.046);
    tlHook.rotation.y = side * 0.1;
    root.add(tlHook);

    // Thin clear reverse light strip
    const rev = new THREE.Mesh(
      new THREE.BoxGeometry(tlW * 0.44, 0.018, 0.042),
      new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
    );
    rev.position.set(side * (dim.width * 0.24), tlY + 0.022, zRear + 0.054);
    rev.rotation.y = side * 0.1;
    root.add(rev);

    // Low red bumper reflector
    const ref = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.025, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xdc2626 })
    );
    ref.position.set(side * (dim.width * 0.38), dim.groundClearance + 0.2, zRear + 0.04);
    root.add(ref);
  }

  // Sculpted Rear Aero Diffuser with Vertical Fins
  const diffuser = new THREE.Mesh(
    new THREE.BoxGeometry(dim.width * 0.8, 0.16, 0.16),
    model.isMModel ? carbonMat : trimBlackMat
  );
  diffuser.position.set(0, dim.groundClearance + 0.09, zRear + 0.01);
  root.add(diffuser);
  for (const fx of [-0.26, -0.09, 0.09, 0.26]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.14, 0.14), model.isMModel ? carbonMat : matteBlackMat);
    fin.position.set(fx, dim.groundClearance + 0.08, zRear + 0.06);
    root.add(fin);
  }

  // Hollow Dual/Quad Chrome Exhaust Tips with Dark Inner Bores + Boost Flames
  const exhaustPositions: THREE.Vector3[] = [];
  const boostFlames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: model.isElectric ? 0x38bdf8 : 0xf97316,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameGeo = new THREE.ConeGeometry(0.068, 0.7, 8);
  flameGeo.rotateX(Math.PI / 2);

  if (!model.isElectric) {
    const outerTipGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.18, 16, 1, true);
    outerTipGeo.rotateX(Math.PI / 2);
    const innerHoleGeo = new THREE.CircleGeometry(0.044, 14);
    const boreMat = new THREE.MeshBasicMaterial({ color: 0x050608 });

    const tipOffsets = model.hasQuadExhaust
      ? [-dim.width * 0.31, -dim.width * 0.23, dim.width * 0.23, dim.width * 0.31]
      : [-dim.width * 0.29, dim.width * 0.29];
    for (const tx of tipOffsets) {
      const tip = new THREE.Mesh(outerTipGeo, chromeMat);
      tip.position.set(tx, dim.groundClearance + 0.095, zRear + 0.085);
      root.add(tip);
      const hole = new THREE.Mesh(innerHoleGeo, boreMat);
      hole.position.set(tx, dim.groundClearance + 0.095, zRear + 0.172);
      root.add(hole);
      exhaustPositions.push(new THREE.Vector3(tx, dim.groundClearance + 0.095, zRear + 0.16));

      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(tx, dim.groundClearance + 0.095, zRear + 0.48);
      flame.visible = false;
      root.add(flame);
      boostFlames.push(flame);
    }
  } else {
    for (const tx of [-0.4, 0.4]) {
      exhaustPositions.push(new THREE.Vector3(tx, dim.groundClearance + 0.1, zRear + 0.1));
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.set(tx, dim.groundClearance + 0.1, zRear + 0.4);
      flame.visible = false;
      root.add(flame);
      boostFlames.push(flame);
    }
  }

  // Rear Spoiler / Carbon GT Wing
  if (model.hasWing) {
    const wingY = beltY + (model.id === 'e46_m3_gtr' ? 0.34 : 0.22);
    const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(dim.width * 0.9, 0.042, 0.3), carbonMat);
    wingBlade.position.set(0, wingY, zRear - 0.11);
    wingBlade.rotation.x = 0.09;
    wingBlade.castShadow = true;
    root.add(wingBlade);
    for (const side of [-1, 1]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.045, wingY - beltY + 0.05, 0.14), carbonMat);
      strut.position.set(side * dim.width * 0.28, beltY + (wingY - beltY) / 2, zRear - 0.12);
      root.add(strut);
      const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.14, 0.32), carbonMat);
      endPlate.position.set(side * dim.width * 0.45, wingY, zRear - 0.11);
      root.add(endPlate);
    }
  } else if (model.isMModel && !isSUV) {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(dim.width * 0.84, 0.042, 0.13), carbonMat);
    lip.position.set(0, beltY + 0.032, zRear - 0.06);
    root.add(lip);
  }

  // BMW Roundels (Hood & Trunk)
  if (sharedRoundelTex) {
    const rMat = new THREE.MeshBasicMaterial({ map: sharedRoundelTex });
    const rGeo = new THREE.CircleGeometry(0.054, 18);
    const hoodBadge = new THREE.Mesh(rGeo, rMat);
    hoodBadge.rotation.x = -Math.PI / 2 + 0.16;
    hoodBadge.position.set(0, beltY - 0.062, zFront + 0.22);
    root.add(hoodBadge);

    const rearBadge = new THREE.Mesh(rGeo, rMat);
    rearBadge.position.set(0, tlY + 0.065, zRear + 0.072);
    root.add(rearBadge);
  }

  // Indian MP-18 (Shahdol!) License plates
  if (sharedPlateTex) {
    const pMat = new THREE.MeshBasicMaterial({ map: sharedPlateTex });
    const pGeo = new THREE.PlaneGeometry(0.54, 0.13);
    const rearPlate = new THREE.Mesh(pGeo, pMat);
    rearPlate.position.set(0, tlY - 0.16, zRear + 0.074);
    root.add(rearPlate);

    const frontPlate = new THREE.Mesh(pGeo, pMat);
    frontPlate.rotation.y = Math.PI;
    frontPlate.position.set(0, dim.groundClearance + 0.165, zFront - 0.055);
    root.add(frontPlate);
  }

  // --- 6. Four Detailed Rotating Alloy Wheels ---
  const wheelX = halfW - 0.085;
  const wheelCoords: Array<[number, number, boolean]> = [
    [-wheelX, -halfWB, true],
    [wheelX, -halfWB, true],
    [-wheelX, halfWB, false],
    [wheelX, halfWB, false],
  ];
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Group[] = [];

  for (const [wx, wz, isFront] of wheelCoords) {
    const { pivot, spin } = buildBMWWheel(
      dim.wheelRadius,
      dim.wheelWidth,
      model.caliperColor,
      !!model.isMModel,
      isClassic
    );
    pivot.position.set(wx, dim.wheelRadius, wz);
    if (wx < 0) spin.scale.x = -1;
    root.add(pivot);
    wheels.push(spin);
    if (isFront) frontPivots.push(pivot);
  }

  return {
    root,
    bodyMaterials: [paintMat],
    wheels,
    frontPivots,
    steeringWheel,
    boostFlames,
    brakeLightsMat,
    headlightsMat,
    drlMat,
    headlightBeamLeft,
    headlightBeamRight,
    exhaustPositions,
    wheelBaseHalf: halfWB,
  };
}
