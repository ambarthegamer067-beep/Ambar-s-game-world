import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BMW_CATALOG,
  BMWModel,
  MissionDef,
  SHAHDOL_MISSIONS,
  SHAHDOL_PROPERTIES,
  TUNE_STAGES,
  getDistrictName,
} from './bmwCatalog';
import { BuiltBMW, applyPaintToBMW, buildBMWModel } from './bmwBuilder';
import { ShahdolWorld, WORLD_PLAY_RADIUS, buildShahdolWorld } from './shahdolMap';
import { BMWSoundEngine } from './soundEngine';
import { createSkyDomeTexture } from './textures';

export type TimeOfDay = 'golden' | 'day' | 'dusk' | 'night';
export type CameraMode = 'chase' | 'far' | 'sport' | 'hood' | 'cockpit' | 'drone' | 'orbit';

export interface ActiveMissionState {
  mission: MissionDef;
  checkpointIndex: number;
  timeRemaining: number;
  driftProgress: number;
  peakSpeed: number;
  nextX: number;
  nextZ: number;
}

export interface HudSnapshot {
  speedKmh: number;
  gear: string;
  rpmRatio: number;
  boost: number;
  drifting: boolean;
  driftScore: number;
  x: number;
  z: number;
  heading: number;
  district: string;
  nearbyPropertyId: string | null;
  nearbyMissionId: string | null;
  activeMission: ActiveMissionState | null;
  cameraMode: CameraMode;
  timeOfDay: TimeOfDay;
  wantedLevel: number;
  escapeTimer: number;
  policeDistance: number | null;
  isOnFoot: boolean;
  canEnterCar: boolean;
  nearMarket: boolean;
  driftActive: boolean;
  arrestPhase: 'none' | 'busted' | 'jail';
  jailTimer: number;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snap: HudSnapshot) => void;
  onPickupCash: (amount: number, label: string) => void;
  onMissionComplete: (mission: MissionDef, reward: number) => void;
  onMissionFail: (mission: MissionDef) => void;
  onPoliceEscape: (reward: number) => void;
  onPoliceBust: (fine: number) => void;
  onTopSpeedRecord: (kmh: number) => void;
  onBestDriftRecord: (score: number) => void;
  onDistanceDelta: (km: number) => void;
  onInteract: () => void;
  onContextLost: () => void;
}

interface PickupNode {
  mesh: THREE.Group;
  x: number;
  z: number;
  amount: number;
  cooldown: number;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  vz: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

const LIGHTING_PRESETS: Record<
  TimeOfDay,
  {
    sky: number; fog: number; fogDensity: number; sunColor: number; sunInt: number;
    hemiSky: number; hemiGround: number; hemiInt: number; sunPos: [number, number, number]; nightFactor: number;
    zenith: string; mid: string; horizon: string; sunGlow: string; clouds: number; stars: number;
  }
> = {
  golden: {
    sky: 0xe6b88a, fog: 0xdcb48d, fogDensity: 0.00125,
    sunColor: 0xffe4b5, sunInt: 2.3, hemiSky: 0x9ec5e6, hemiGround: 0x6b533b, hemiInt: 0.92,
    sunPos: [140, 74, 110], nightFactor: 0.2,
    zenith: '#2c5385', mid: '#c48f6c', horizon: '#f0c495', sunGlow: 'rgba(255,235,180,0.9)', clouds: 0.34, stars: 0,
  },
  day: {
    sky: 0x87b8e3, fog: 0xa7cae6, fogDensity: 0.00105,
    sunColor: 0xfffaf0, sunInt: 2.45, hemiSky: 0xc2e0ff, hemiGround: 0x5c664e, hemiInt: 1.05,
    sunPos: [95, 160, 85], nightFactor: 0,
    zenith: '#1e5ba6', mid: '#63a4de', horizon: '#cde6fa', sunGlow: 'rgba(255,252,235,0.85)', clouds: 0.38, stars: 0,
  },
  dusk: {
    sky: 0x3b3355, fog: 0x4b3d5c, fogDensity: 0.00155,
    sunColor: 0xff8c5a, sunInt: 1.5, hemiSky: 0x6a5b94, hemiGround: 0x2f2536, hemiInt: 0.78,
    sunPos: [-160, 38, 120], nightFactor: 0.75,
    zenith: '#151936', mid: '#593c61', horizon: '#e87f5a', sunGlow: 'rgba(255,155,95,0.85)', clouds: 0.26, stars: 0.45,
  },
  night: {
    sky: 0x0b1220, fog: 0x0f172a, fogDensity: 0.0019,
    sunColor: 0x8ab4f8, sunInt: 0.85, hemiSky: 0x24344d, hemiGround: 0x090d16, hemiInt: 0.65,
    sunPos: [-80, 120, -60], nightFactor: 1.0,
    zenith: '#050814', mid: '#0c162b', horizon: '#1b2a47', sunGlow: 'rgba(180,210,255,0.45)', clouds: 0.08, stars: 0.85,
  },
};

export class ShahdolGameEngine {
  private container: HTMLElement;
  private callbacks: GameEngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private world: ShahdolWorld;
  private sound = new BMWSoundEngine();
  private isSoftwareGl: boolean;

  private activeModel: BMWModel;
  private activeTune = 0;
  private playerCar: BuiltBMW;
  private carX = 0;
  private carZ = 42;
  private carHeading = 0; // 0 = facing -Z (North toward Jay Stambh!)
  private vx = 0;
  private vz = 0;
  private steerAngle = 0;
  private wheelSpinAngle = 0;
  private boost = 100;
  private driftScore = 0;
  private driftBankTimer = 0;
  private isBraking = false;
  private isPlaying = false;
  private isPaused = false;
  private timeOfDay: TimeOfDay = 'golden';
  private cameraMode: CameraMode = 'chase';
  private orbitAngle = 0.65;
  private orbitPitch = 0.28;
  private camYawOffset = 0;
  private draggingCam = false;
  private dragLastX = 0;
  private dragLastY = 0;
  private camPos = new THREE.Vector3(14, 7, 56);
  private camTarget = new THREE.Vector3(0, 1.5, 42);
  private skyTexCache = new Map<TimeOfDay, THREE.CanvasTexture>();
  private skidMarks: THREE.Mesh[] = [];
  private skidIndex = 0;
  private skidTimer = 0;
  private isBoostingNow = false;
  private prevFwdVel = 0;

  private keys = new Set<string>();
  private touchControls = { throttle: 0, steer: 0, drift: false, boost: false };

  private pickups: PickupNode[] = [];
  private smokePool: SmokeParticle[] = [];
  private smokeTimer = 0;
  private missionBeacons = new Map<string, THREE.Group>();
  private checkpointMarker: THREE.Group;
  private activeMission: ActiveMissionState | null = null;
  private wantedLevel = 0;
  private escapeTimer = 0;
  private bustTimer = 0;
  private policeCooldown = 0;
  private sirenClock = 0;
  private nearestPoliceDist: number | null = null;

  // Drift button, arrest cutscene, train, traffic horn & market boost state
  private driftButtonHold = false;
  private driftToggle = false;
  private arrestPhase: 'none' | 'busted' | 'jail' = 'none';
  private arrestAnimTimer = 0;
  private jailTimer = 0;
  private trainZ = -90;
  private trainDir: 1 | -1 = 1;
  private trainStopTimer = 0;
  private trainStoppedThisPass = false;
  private trainHornCooldown = 0;
  private trafficHornCooldown = 0;
  private overdriveTimer = 0;

  // On-foot player character state
  private isOnFoot = false;
  private playerAvatar!: {
    root: THREE.Group;
    leftLeg: THREE.Mesh;
    rightLeg: THREE.Mesh;
    leftArm: THREE.Mesh;
    rightArm: THREE.Mesh;
  };
  private footX = 0;
  private footZ = 42;
  private footHeading = 0;
  private footWalkPhase = 0;
  private footSpeed = 0;

  private frameId = 0;
  private lastTime = performance.now();
  private hudAccum = 0;
  private distAccumM = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    initialModel: BMWModel,
    initialColor: string,
    initialTune: number,
    ownedPropertyIds: string[],
    callbacks: GameEngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.activeModel = initialModel;
    this.activeTune = initialTune;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.callbacks.onContextLost();
    });

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const preset = LIGHTING_PRESETS[this.timeOfDay];
    this.scene.background = new THREE.Color(preset.sky);
    this.scene.fog = new THREE.FogExp2(preset.fog, preset.fogDensity);

    this.camera = new THREE.PerspectiveCamera(
      58,
      (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight),
      0.25,
      1400
    );

    this.hemiLight = new THREE.HemisphereLight(preset.hemiSky, preset.hemiGround, preset.hemiInt);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(preset.sunColor, preset.sunInt);
    this.sunLight.position.set(...preset.sunPos);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 110;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 20;
    this.sunLight.shadow.camera.far = 420;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build Shahdol MP World
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = buildShahdolWorld(this.scene, ownedPropertyIds, maxAniso);
    this.world.updateDayNight(preset.nightFactor);

    // Build Player BMW
    this.playerCar = buildBMWModel(initialModel, initialColor, !this.isSoftwareGl);
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.scene.add(this.playerCar.root);
    this.sound.setEngineProfile(!!initialModel.isElectric);

    // Build On-Foot Player Character Avatar (hidden while driving)
    this.playerAvatar = this.buildPlayerAvatar();
    this.playerAvatar.root.visible = false;
    this.scene.add(this.playerAvatar.root);

    // Pickups, Mission Beacons, Checkpoint Ring
    this.buildCashPickups();
    this.buildMissionBeacons();
    this.checkpointMarker = this.buildCheckpointMarker();
    this.checkpointMarker.visible = false;
    this.scene.add(this.checkpointMarker);

    // Tire smoke pool (reusable meshes — zero GC in loop!)
    const smokeGeo = new THREE.SphereGeometry(0.45, 7, 6);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(smokeGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({ mesh, life: 0, maxLife: 0.7, vx: 0, vy: 0, vz: 0 });
    }

    // Persistent tire skidmarks ring buffer (zero GC!)
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.4);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0d10,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(skidGeo, skidMat);
      m.visible = false;
      this.scene.add(m);
      this.skidMarks.push(m);
    }

    this.applyLighting();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    this.lastTime = performance.now();
    this.tick();
  }

  private buildPlayerAvatar() {
    const g = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x102542, roughness: 0.62, metalness: 0.12 });
    const stripeB = new THREE.MeshBasicMaterial({ color: 0x0066b1 });
    const stripeR = new THREE.MeshBasicMaterial({ color: 0xe7222e });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.82 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.72 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.88 });
    const shadesMat = new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.12, metalness: 0.85 });

    // Soft ground contact shadow
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 16),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    g.add(shadow);

    // Head, Hair & Aviator Sunglasses (faces -Z like the car!)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), skinMat);
    head.position.y = 1.6;
    head.castShadow = true;
    g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
    hair.position.y = 1.63;
    g.add(hair);
    const shades = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), shadesMat);
    shades.position.set(0, 1.61, -0.15);
    g.add(shades);

    // Torso (BMW Motorsport Bomber Jacket)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.58, 0.25), jacketMat);
    torso.position.y = 1.13;
    torso.castShadow = true;
    g.add(torso);
    const sB = new THREE.Mesh(new THREE.BoxGeometry(0.455, 0.04, 0.26), stripeB);
    sB.position.set(0, 1.28, 0);
    g.add(sB);
    const sR = new THREE.Mesh(new THREE.BoxGeometry(0.455, 0.03, 0.26), stripeR);
    sR.position.set(0, 1.24, 0);
    g.add(sR);

    // Articulated Arms
    const armGeo = new THREE.BoxGeometry(0.125, 0.52, 0.14);
    armGeo.translate(0, -0.22, 0);
    const leftArm = new THREE.Mesh(armGeo, jacketMat);
    leftArm.position.set(-0.29, 1.38, 0);
    leftArm.castShadow = true;
    g.add(leftArm);
    const rightArm = new THREE.Mesh(armGeo, jacketMat);
    rightArm.position.set(0.29, 1.38, 0);
    rightArm.castShadow = true;
    g.add(rightArm);

    // Articulated Legs + White Sneakers
    const legGeo = new THREE.BoxGeometry(0.16, 0.78, 0.18);
    legGeo.translate(0, -0.36, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.125, 0.8, 0);
    leftLeg.castShadow = true;
    const shoeL = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.1, 0.27), shoeMat);
    shoeL.position.set(0, -0.74, -0.04);
    leftLeg.add(shoeL);
    g.add(leftLeg);

    const rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.125, 0.8, 0);
    rightLeg.castShadow = true;
    const shoeR = shoeL.clone();
    rightLeg.add(shoeR);
    g.add(rightLeg);

    return { root: g, leftLeg, rightLeg, leftArm, rightArm };
  }

  private buildCashPickups() {
    const coords: Array<[number, number, number]> = [
      [0, -45, 200000], [0, 120, 200000], [95, 0, 250000], [-100, 0, 250000],
      [210, 0, 300000], [180, -200, 300000], [-195, -72, 250000],
      [225, 260, 350000], [155, 145, 300000], [430, 0, 450000],
      [0, -430, 450000], [-430, 0, 450000], [0, 430, 450000], [-300, -430, 500000],
    ];
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.2,
    });
    const ringGeo = new THREE.TorusGeometry(1.15, 0.22, 8, 18);
    const coreGeo = new THREE.OctahedronGeometry(0.65, 0);

    for (const [x, z, amount] of coords) {
      const g = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, goldMat);
      g.add(ring);
      const core = new THREE.Mesh(coreGeo, new THREE.MeshBasicMaterial({ color: 0xfef08a }));
      g.add(core);
      g.position.set(x, 1.5, z);
      this.scene.add(g);
      this.pickups.push({ mesh: g, x, z, amount, cooldown: 0 });
    }
  }

  private buildMissionBeacons() {
    for (const m of SHAHDOL_MISSIONS) {
      const g = new THREE.Group();
      g.position.set(m.startX, 0, m.startZ);
      const color = m.type === 'sprint' ? 0x3b82f6 : m.type === 'speed_trap' ? 0xef4444 : 0xa855f7;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false });
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 16, 20, 1, true), mat);
      cyl.position.y = 8;
      g.add(cyl);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(4.0, 4.9, 28),
        new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.14;
      g.add(ring);
      this.scene.add(g);
      this.missionBeacons.set(m.id, g);
    }
  }

  private buildCheckpointMarker(): THREE.Group {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 42, 20, 1, true), mat);
    beam.position.y = 21;
    g.add(beam);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 7.0, 32),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.16;
    g.add(ring);
    return g;
  }

  public setPlaying(playing: boolean): void {
    this.isPlaying = playing;
    if (playing) {
      this.sound.unlock();
      if (this.cameraMode === 'orbit') this.cameraMode = 'chase';
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
  }

  public setMuted(muted: boolean): void {
    this.sound.setMuted(muted);
  }

  public horn(): void {
    this.sound.playHorn();
  }

  public playCashChime(): void {
    this.sound.playCashChime();
  }

  public setTouchControls(ctrl: { throttle: number; steer: number; drift: boolean; boost: boolean }): void {
    this.touchControls = ctrl;
  }

  public setDriftHold(active: boolean): void {
    this.driftButtonHold = active;
  }

  public toggleDrift(): boolean {
    this.driftToggle = !this.driftToggle;
    return this.driftToggle;
  }

  public grantMarketBoost(kind: 'nitro' | 'speed' | 'xp' | 'cash_perk' | 'bail_pass'): void {
    this.sound.playCashChime();
    if (kind === 'nitro') {
      this.boost = 100;
    } else if (kind === 'speed') {
      this.boost = 100;
      this.overdriveTimer = 14;
    }
  }

  public payBail(): void {
    if (this.arrestPhase === 'none') return;
    this.releaseFromJail();
  }

  private startArrestCutscene(): void {
    this.wantedLevel = 0;
    this.bustTimer = 0;
    this.escapeTimer = 0;
    this.policeCooldown = 6.0;
    this.arrestPhase = 'busted';
    this.arrestAnimTimer = 3.0;
    this.jailTimer = 18;
    this.vx = 0;
    this.vz = 0;
    this.footSpeed = 0;
    this.driftButtonHold = false;
    this.driftToggle = false;
    this.sound.playArrestSlam();
    this.callbacks.onPoliceBust(50000);
  }

  private movePlayerToJailGate(): void {
    const js = this.world.jailSpawn;
    this.carX = js.x;
    this.carZ = js.z;
    this.carHeading = js.heading;
    this.vx = 0;
    this.vz = 0;
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.playerCar.root.rotation.y = this.carHeading;

    this.isOnFoot = true;
    this.footX = js.x + 3.8;
    this.footZ = js.z + 1.0;
    this.footHeading = 0;
    this.footSpeed = 0;
    this.playerAvatar.root.visible = true;
    this.playerAvatar.root.position.set(this.footX, 0, this.footZ);
    this.playerAvatar.root.rotation.y = this.footHeading;
  }

  private releaseFromJail(): void {
    this.arrestPhase = 'none';
    this.arrestAnimTimer = 0;
    this.jailTimer = 0;
    this.policeCooldown = 6.0;
    this.sound.playCashChime();
  }

  private isNearMarket(x: number, z: number): boolean {
    return (x >= -114 && x <= 148 && Math.abs(z) <= 36) || (Math.abs(x) <= 28 && z >= 34 && z <= 96);
  }

  public setCameraMode(mode: CameraMode): CameraMode {
    this.cameraMode = mode;
    this.camYawOffset = 0;
    return this.cameraMode;
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'far', 'sport', 'hood', 'cockpit', 'drone', 'orbit'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.camYawOffset = 0;
    return this.cameraMode;
  }

  public cycleTimeOfDay(): TimeOfDay {
    const order: TimeOfDay[] = ['golden', 'day', 'dusk', 'night'];
    const idx = order.indexOf(this.timeOfDay);
    this.timeOfDay = order[(idx + 1) % order.length];
    this.applyLighting();
    return this.timeOfDay;
  }

  private applyLighting() {
    const p = LIGHTING_PRESETS[this.timeOfDay];
    this.scene.background = new THREE.Color(p.sky);
    this.scene.fog = new THREE.FogExp2(p.fog, p.fogDensity);
    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunInt;
    this.sunLight.position.set(...p.sunPos);
    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiInt;
    this.world.updateDayNight(p.nightFactor);

    // Swap Sky Dome procedural texture (clouds, sun glow, stars!)
    let skyTex = this.skyTexCache.get(this.timeOfDay);
    if (!skyTex) {
      skyTex = createSkyDomeTexture(p.zenith, p.mid, p.horizon, p.sunGlow, p.clouds, p.stars);
      this.skyTexCache.set(this.timeOfDay, skyTex);
    }
    const skyMat = this.world.skyDome.material as THREE.MeshBasicMaterial;
    skyMat.map = skyTex;
    skyMat.needsUpdate = true;

    const hlPower = p.nightFactor > 0.4 ? 18 : 0;
    if (this.playerCar.headlightBeamLeft) this.playerCar.headlightBeamLeft.intensity = hlPower;
    if (this.playerCar.headlightBeamRight) this.playerCar.headlightBeamRight.intensity = hlPower;
    this.playerCar.headlightsMat.emissiveIntensity = 1.2 + p.nightFactor * 2.5;
    this.playerCar.drlMat.emissiveIntensity = 1.6 + p.nightFactor * 2.2;
  }

  public swapActiveBMW(model: BMWModel, colorHex: string, tuneLevel: number): void {
    this.scene.remove(this.playerCar.root);
    this.activeModel = model;
    this.activeTune = tuneLevel;
    this.playerCar = buildBMWModel(model, colorHex, !this.isSoftwareGl);
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.playerCar.root.rotation.y = this.carHeading;
    this.scene.add(this.playerCar.root);
    this.sound.setEngineProfile(!!model.isElectric);
    this.applyLighting();
  }

  public updateCarPaint(colorHex: string): void {
    applyPaintToBMW(this.playerCar, colorHex);
  }

  public updateCarTune(tuneLevel: number): void {
    this.activeTune = tuneLevel;
  }

  public updateOwnedProperties(ownedIds: string[]): void {
    this.world.updatePropertyOwnership(ownedIds);
  }

  public toggleOnFoot(): boolean {
    if (!this.isPlaying || this.isPaused) return this.isOnFoot;
    if (!this.isOnFoot) {
      // Exit BMW onto driver's side
      const rightX = Math.cos(this.carHeading);
      const rightZ = -Math.sin(this.carHeading);
      this.footX = this.carX - rightX * (this.activeModel.dimensions.width * 0.5 + 1.25);
      this.footZ = this.carZ - rightZ * (this.activeModel.dimensions.width * 0.5 + 1.25);
      this.footHeading = this.carHeading;
      this.footWalkPhase = 0;
      this.footSpeed = 0;
      this.vx = 0;
      this.vz = 0;
      this.isOnFoot = true;
      this.camYawOffset = 0;
      this.playerAvatar.root.position.set(this.footX, 0, this.footZ);
      this.playerAvatar.root.rotation.y = this.footHeading;
      this.playerAvatar.root.visible = true;
      this.sound.update(0, 0, 0, 0, false);
    } else {
      // Only enter if standing near the parked BMW
      const dist = Math.hypot(this.footX - this.carX, this.footZ - this.carZ);
      if (dist <= 7.0) {
        this.isOnFoot = false;
        this.playerAvatar.root.visible = false;
        this.camYawOffset = 0;
        if (this.cameraMode === 'orbit') this.cameraMode = 'chase';
      }
    }
    return this.isOnFoot;
  }

  public teleportTo(x: number, z: number, heading = 0): void {
    this.isOnFoot = false;
    this.playerAvatar.root.visible = false;
    this.carX = x;
    this.carZ = z;
    this.carHeading = heading;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.playerCar.root.position.set(x, 0, z);
    this.playerCar.root.rotation.y = heading;
  }

  public resetToRoad(): void {
    this.teleportTo(0, 42, 0);
  }

  public startMission(mission: MissionDef): void {
    this.activeMission = {
      mission,
      checkpointIndex: 0,
      timeRemaining: mission.timeLimitSec || 45,
      driftProgress: 0,
      peakSpeed: 0,
      nextX: mission.checkpoints ? mission.checkpoints[0].x : mission.startX,
      nextZ: mission.checkpoints ? mission.checkpoints[0].z : mission.startZ,
    };
    if (mission.type === 'sprint' && mission.checkpoints) {
      this.teleportTo(mission.startX, mission.startZ, Math.atan2(mission.startX - mission.checkpoints[0].x, mission.startZ - mission.checkpoints[0].z));
      this.checkpointMarker.visible = true;
      this.checkpointMarker.position.set(mission.checkpoints[0].x, 0, mission.checkpoints[0].z);
    } else {
      this.checkpointMarker.visible = false;
    }
    this.sound.playCashChime();
  }

  public cancelMission(): void {
    this.activeMission = null;
    this.checkpointMarker.visible = false;
  }

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      if (this.isPlaying && !this.isPaused) e.preventDefault();
    }
    this.keys.add(e.code);
    if (!this.isPlaying || this.isPaused) return;
    if (e.code === 'KeyR') this.resetToRoad();
    if (e.code === 'KeyC') this.cycleCamera();
    if (e.code === 'KeyL') this.cycleTimeOfDay();
    if (e.code === 'KeyH') this.horn();
    if (e.code === 'KeyF') this.toggleOnFoot();
    if (e.code === 'KeyE') this.callbacks.onInteract();
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private handlePointerDown = (e: PointerEvent) => {
    this.draggingCam = true;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.draggingCam) return;
    const dx = e.clientX - this.dragLastX;
    const dy = e.clientY - this.dragLastY;
    this.dragLastX = e.clientX;
    this.dragLastY = e.clientY;
    if (this.cameraMode === 'orbit' || !this.isPlaying) {
      this.orbitAngle -= dx * 0.008;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * 0.005, 0.12, 0.85);
    } else {
      this.camYawOffset = THREE.MathUtils.clamp(this.camYawOffset - dx * 0.006, -1.35, 1.35);
    }
  };

  private handlePointerUp = () => {
    this.draggingCam = false;
  };

  private placeSkidMark(x: number, z: number, heading: number) {
    const m = this.skidMarks[this.skidIndex % this.skidMarks.length];
    this.skidIndex += 1;
    m.visible = true;
    m.position.set(x, 0.095, z);
    m.rotation.y = heading;
  }

  private spawnSmoke(x: number, y: number, z: number) {
    for (const p of this.smokePool) {
      if (p.life <= 0) {
        p.life = p.maxLife;
        p.mesh.visible = true;
        p.mesh.position.set(x, y, z);
        p.mesh.scale.setScalar(0.5);
        p.vx = (Math.random() - 0.5) * 1.4;
        p.vy = 1.2 + Math.random() * 1.2;
        p.vz = (Math.random() - 0.5) * 1.4;
        break;
      }
    }
  }

  private updateOnFoot(dt: number) {
    let moveFwd = 0;
    let steerInput = 0;
    let sprinting = false;

    if (this.isPlaying && !this.isPaused) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
      sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

      if (Math.abs(this.touchControls.throttle) > 0.01) moveFwd = this.touchControls.throttle;
      if (Math.abs(this.touchControls.steer) > 0.01) steerInput = this.touchControls.steer;
      if (this.touchControls.boost) sprinting = true;
    }

    this.footHeading += steerInput * 2.55 * dt;
    const targetSpeed = moveFwd * (sprinting ? 8.2 : 4.4);
    this.footSpeed = THREE.MathUtils.damp(this.footSpeed, targetSpeed, 10, dt);

    const fwdX = -Math.sin(this.footHeading);
    const fwdZ = -Math.cos(this.footHeading);
    this.footX += fwdX * this.footSpeed * dt;
    this.footZ += fwdZ * this.footSpeed * dt;

    // Collide against Shahdol buildings & monuments
    const pRadius = 0.45;
    for (const box of this.world.colliders) {
      const cx = Math.max(box.minX, Math.min(this.footX, box.maxX));
      const cz = Math.max(box.minZ, Math.min(this.footZ, box.maxZ));
      const dx = this.footX - cx;
      const dz = this.footZ - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < pRadius * pRadius) {
        const d = Math.sqrt(dSq) || 0.001;
        this.footX += (dx / d) * (pRadius - d);
        this.footZ += (dz / d) * (pRadius - d);
      }
    }

    // Collide softly against parked BMW body
    const carHalfR = Math.max(this.activeModel.dimensions.width, this.activeModel.dimensions.length) * 0.34;
    const dxCar = this.footX - this.carX;
    const dzCar = this.footZ - this.carZ;
    const carDist = Math.hypot(dxCar, dzCar);
    if (carDist < carHalfR + pRadius && carDist > 0.001) {
      const push = carHalfR + pRadius - carDist;
      this.footX += (dxCar / carDist) * push;
      this.footZ += (dzCar / carDist) * push;
    }

    // Hills boundary
    const r = Math.hypot(this.footX, this.footZ);
    if (r > WORLD_PLAY_RADIUS - 2) {
      const s = (WORLD_PLAY_RADIUS - 2) / r;
      this.footX *= s;
      this.footZ *= s;
    }

    // Animate walking limbs
    if (Math.abs(this.footSpeed) > 0.25) {
      this.footWalkPhase += dt * Math.abs(this.footSpeed) * 2.1;
      const swing = Math.sin(this.footWalkPhase) * (sprinting ? 0.72 : 0.48);
      this.playerAvatar.leftLeg.rotation.x = swing;
      this.playerAvatar.rightLeg.rotation.x = -swing;
      this.playerAvatar.leftArm.rotation.x = -swing * 0.75;
      this.playerAvatar.rightArm.rotation.x = swing * 0.75;
    } else {
      this.playerAvatar.leftLeg.rotation.x = THREE.MathUtils.damp(this.playerAvatar.leftLeg.rotation.x, 0, 10, dt);
      this.playerAvatar.rightLeg.rotation.x = THREE.MathUtils.damp(this.playerAvatar.rightLeg.rotation.x, 0, 10, dt);
      this.playerAvatar.leftArm.rotation.x = THREE.MathUtils.damp(this.playerAvatar.leftArm.rotation.x, 0, 10, dt);
      this.playerAvatar.rightArm.rotation.x = THREE.MathUtils.damp(this.playerAvatar.rightArm.rotation.x, 0, 10, dt);
    }

    this.playerAvatar.root.position.set(this.footX, 0, this.footZ);
    this.playerAvatar.root.rotation.y = this.footHeading;

    // Shadow tracking around walking player
    this.sunLight.target.position.set(this.footX, 0, this.footZ);
    const sp = LIGHTING_PRESETS[this.timeOfDay].sunPos;
    this.sunLight.position.set(this.footX + sp[0], sp[1], this.footZ + sp[2]);

    this.updatePickupsAndMissions(dt, Math.abs(this.footSpeed) * 3.6);

    // Update HUD snapshot
    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      let nearbyPropertyId: string | null = null;
      for (const prop of SHAHDOL_PROPERTIES) {
        if (Math.hypot(this.footX - prop.spawnX, this.footZ - prop.spawnZ) < 16) {
          nearbyPropertyId = prop.id;
          break;
        }
      }
      let nearbyMissionId: string | null = null;
      if (!this.activeMission) {
        for (const m of SHAHDOL_MISSIONS) {
          if (Math.hypot(this.footX - m.startX, this.footZ - m.startZ) < 16) {
            nearbyMissionId = m.id;
            break;
          }
        }
      }
      this.callbacks.onHudUpdate({
        speedKmh: Math.round(Math.abs(this.footSpeed) * 3.6),
        gear: 'FOOT',
        rpmRatio: 0,
        boost: this.boost,
        drifting: false,
        driftScore: 0,
        x: this.footX,
        z: this.footZ,
        heading: this.footHeading,
        district: getDistrictName(this.footX, this.footZ),
        nearbyPropertyId,
        nearbyMissionId,
        activeMission: this.activeMission ? { ...this.activeMission } : null,
        cameraMode: this.cameraMode,
        timeOfDay: this.timeOfDay,
        wantedLevel: this.wantedLevel,
        escapeTimer: this.escapeTimer,
        policeDistance: this.nearestPoliceDist === null ? null : Math.round(this.nearestPoliceDist),
        isOnFoot: true,
        canEnterCar: Math.hypot(this.footX - this.carX, this.footZ - this.carZ) <= 7.0,
        nearMarket: this.isNearMarket(this.footX, this.footZ),
        driftActive: false,
        arrestPhase: this.arrestPhase,
        jailTimer: Math.ceil(this.jailTimer),
      });
    }
  }

  private updatePhysics(dt: number) {
    if (this.isOnFoot) {
      this.updateOnFoot(dt);
      return;
    }
    const tune = TUNE_STAGES[this.activeTune] || TUNE_STAGES[0];
    const maxSpeedMs = ((this.activeModel.topSpeedKmh + tune.speedBonus) / 3.6) * 0.92;
    const accelPower = (26 + this.activeModel.accelForce * 22) * (1 + tune.accelBonus);
    const grip = 4.2 + this.activeModel.handling * 2.1 + tune.handlingBonus;

    let throttle = 0;
    let steerInput = 0;
    let handbrake = false;
    let wantBoost = false;

    if (this.isPlaying && !this.isPaused && this.arrestPhase === 'none') {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) throttle += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) throttle -= 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;
      handbrake = this.keys.has('Space') || this.driftButtonHold || this.driftToggle;
      wantBoost = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

      if (Math.abs(this.touchControls.throttle) > 0.01) throttle = this.touchControls.throttle;
      if (Math.abs(this.touchControls.steer) > 0.01) steerInput = this.touchControls.steer;
      if (this.touchControls.drift) handbrake = true;
      if (this.touchControls.boost) wantBoost = true;
    }

    // Forward vector (car faces -Z at heading 0)
    const fwdX = -Math.sin(this.carHeading);
    const fwdZ = -Math.cos(this.carHeading);
    const rightX = Math.cos(this.carHeading);
    const rightZ = -Math.sin(this.carHeading);

    const fwdVel = this.vx * fwdX + this.vz * fwdZ;
    let latVel = this.vx * rightX + this.vz * rightZ;

    // Overdrive boost timer from Shahdol Bazaar drinks/octane
    if (this.overdriveTimer > 0) this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    const overdriveBonus = this.overdriveTimer > 0 ? 1.24 : 1.0;

    // Boost logic
    const isBoosting = wantBoost && this.boost > 2 && throttle > 0;
    this.isBoostingNow = isBoosting;
    if (isBoosting) {
      this.boost = Math.max(0, this.boost - dt * (this.overdriveTimer > 0 ? 16 : 28));
    } else {
      this.boost = Math.min(100, this.boost + dt * (Math.abs(latVel) > 5 ? 18 : 7));
    }

    // Smooth steering angle
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, steerInput * 0.56, 10, dt);

    // Braking / Throttle
    this.isBraking = (throttle < 0 && fwdVel > 2) || handbrake;
    let nextFwd = fwdVel;
    if (throttle > 0) {
      nextFwd += throttle * accelPower * (isBoosting ? 1.55 : 1.0) * overdriveBonus * dt;
    } else if (throttle < 0) {
      if (fwdVel > 1.5) nextFwd += throttle * 46 * dt;
      else nextFwd += throttle * 20 * dt; // Reverse
    } else {
      // Natural rolling resistance
      nextFwd *= Math.exp(-0.78 * dt);
    }
    if (handbrake) {
      nextFwd *= Math.exp(-1.75 * dt);
    }

    const cap = maxSpeedMs * (isBoosting ? 1.18 : 1.0) * overdriveBonus;
    nextFwd = THREE.MathUtils.clamp(nextFwd, -20, cap);

    // Steering angular rate scales cleanly with speed
    const speedFactor = Math.min(1, Math.abs(fwdVel) / 10);
    const revSign = fwdVel >= -0.4 ? 1 : -1;
    const turnRate =
      (handbrake ? 2.45 * this.activeModel.driftFactor : 1.95 * (0.85 + this.activeModel.handling * 0.25)) *
      (1 - Math.min(0.42, Math.abs(fwdVel) / 92));
    this.carHeading += steerInput * turnRate * speedFactor * revSign * dt;

    // Lateral tire grip (drifting lets tail slide naturally!)
    const activeGrip = handbrake ? 1.35 : grip;
    latVel *= Math.exp(-activeGrip * dt);

    // Recombine velocity vectors
    const nFwdX = -Math.sin(this.carHeading);
    const nFwdZ = -Math.cos(this.carHeading);
    const nRightX = Math.cos(this.carHeading);
    const nRightZ = -Math.sin(this.carHeading);
    this.vx = nFwdX * nextFwd + nRightX * latVel;
    this.vz = nFwdZ * nextFwd + nRightZ * latVel;

    // Advance position
    const prevX = this.carX;
    const prevZ = this.carZ;
    this.carX += this.vx * dt;
    this.carZ += this.vz * dt;

    // Collision resolution against Shahdol buildings & landmarks
    const carRadius = Math.max(this.activeModel.dimensions.width, this.activeModel.dimensions.length) * 0.34;
    for (const box of this.world.colliders) {
      const closestX = Math.max(box.minX, Math.min(this.carX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.carZ, box.maxZ));
      const dx = this.carX - closestX;
      const dz = this.carZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < carRadius * carRadius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const push = carRadius - dist;
        const nx = dx / dist;
        const nz = dz / dist;
        this.carX += nx * push;
        this.carZ += nz * push;
        // Reflect slightly
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.25 * vn * nx;
          this.vz -= 1.25 * vn * nz;
          this.vx *= 0.72;
          this.vz *= 0.72;
        }
      }
    }

    // Traffic vehicle collision resolution (bounce + wanted level on hard hit)
    const preHitSpeedKmh = Math.hypot(this.vx, this.vz) * 3.6;
    for (const t of this.world.traffic) {
      const hx = t.axis === 'x' ? t.halfLen : t.halfWid;
      const hz = t.axis === 'x' ? t.halfWid : t.halfLen;
      const cx = Math.max(t.worldX - hx, Math.min(this.carX, t.worldX + hx));
      const cz = Math.max(t.worldZ - hz, Math.min(this.carZ, t.worldZ + hz));
      const dx = this.carX - cx;
      const dz = this.carZ - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < carRadius * carRadius) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = carRadius - d;
        const nx = dx / d;
        const nz = dz / d;
        this.carX += nx * push;
        this.carZ += nz * push;
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.35 * vn * nx;
          this.vz -= 1.35 * vn * nz;
          this.vx *= 0.7;
          this.vz *= 0.7;
        }
        if (this.isPlaying && preHitSpeedKmh > 22 && this.policeCooldown <= 0) {
          this.addWanted(1);
        }
      }
    }

    // Police SUV collision resolution (solid ram triggers wanted!)
    for (const p of this.world.police) {
      const minDist = carRadius + 1.55;
      const dx = this.carX - p.x;
      const dz = this.carZ - p.z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDist * minDist) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = minDist - d;
        const nx = dx / d;
        const nz = dz / d;
        this.carX += nx * push * 0.75;
        this.carZ += nz * push * 0.75;
        p.x -= nx * push * 0.25;
        p.z -= nz * push * 0.25;
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.3 * vn * nx;
          this.vz -= 1.3 * vn * nz;
          this.vx *= 0.72;
          this.vz *= 0.72;
        }
        if (this.isPlaying && preHitSpeedKmh > 14 && this.policeCooldown <= 0) {
          this.addWanted(1);
        }
      }
    }

    // Soft natural perimeter near hills
    const distFromCenter = Math.hypot(this.carX, this.carZ);
    if (distFromCenter > WORLD_PLAY_RADIUS) {
      const scale = WORLD_PLAY_RADIUS / distFromCenter;
      this.carX *= scale;
      this.carZ *= scale;
      this.vx *= 0.6;
      this.vz *= 0.6;
    }

    // Distance tracking
    const stepM = Math.hypot(this.carX - prevX, this.carZ - prevZ);
    this.distAccumM += stepM;
    if (this.distAccumM >= 250) {
      this.callbacks.onDistanceDelta(this.distAccumM / 1000);
      this.distAccumM = 0;
    }

    // Drift detection & scoring
    const speedKmh = Math.hypot(this.vx, this.vz) * 3.6;
    const drifting = speedKmh > 32 && Math.abs(latVel) > 3.6;
    if (drifting) {
      this.driftScore += Math.round(Math.abs(latVel) * speedKmh * dt * 0.65);
      this.driftBankTimer = 1.1;
      if (this.activeMission && this.activeMission.mission.type === 'drift') {
        this.activeMission.driftProgress += Math.round(Math.abs(latVel) * speedKmh * dt * 0.85);
      }
      this.smokeTimer -= dt;
      this.skidTimer -= dt;
      if (this.smokeTimer <= 0) {
        this.smokeTimer = 0.045;
        const wb = this.playerCar.wheelBaseHalf;
        const rx = Math.cos(this.carHeading) * 0.8;
        const rz = -Math.sin(this.carHeading) * 0.8;
        const backX = this.carX + Math.sin(this.carHeading) * wb;
        const backZ = this.carZ + Math.cos(this.carHeading) * wb;
        this.spawnSmoke(backX + rx, 0.25, backZ + rz);
        this.spawnSmoke(backX - rx, 0.25, backZ - rz);
      }
      if (this.skidTimer <= 0) {
        this.skidTimer = 0.04;
        const wb = this.playerCar.wheelBaseHalf;
        const rx = Math.cos(this.carHeading) * 0.78;
        const rz = -Math.sin(this.carHeading) * 0.78;
        const backX = this.carX + Math.sin(this.carHeading) * wb;
        const backZ = this.carZ + Math.cos(this.carHeading) * wb;
        this.placeSkidMark(backX + rx, backZ + rz, this.carHeading);
        this.placeSkidMark(backX - rx, backZ - rz, this.carHeading);
      }
    } else if (this.driftScore > 0) {
      this.driftBankTimer -= dt;
      if (this.driftBankTimer <= 0) {
        if (this.driftScore >= 120) {
          this.callbacks.onBestDriftRecord(this.driftScore);
          const bonus = Math.min(250000, this.driftScore * 45);
          if (bonus >= 15000) this.callbacks.onPickupCash(bonus, `Drift Bonus (${this.driftScore} pts)`);
        }
        this.driftScore = 0;
      }
    }

    if (speedKmh > 25 && this.isPlaying) {
      this.callbacks.onTopSpeedRecord(Math.round(speedKmh));
    }

    // Apply transform & wheel animation
    this.playerCar.root.position.set(this.carX, 0, this.carZ);
    this.playerCar.root.rotation.y = this.carHeading;
    // Realistic chassis pitch (squat on accel / nose dive on brake) + corner roll
    const accelG = (nextFwd - this.prevFwdVel) / Math.max(0.008, dt);
    this.prevFwdVel = nextFwd;
    const targetPitch = THREE.MathUtils.clamp(accelG * 0.0012, -0.042, 0.036);
    const targetRoll = THREE.MathUtils.clamp(-steerInput * Math.min(1, speedKmh / 120) * 0.052, -0.06, 0.06);
    this.playerCar.root.rotation.x = THREE.MathUtils.damp(this.playerCar.root.rotation.x, targetPitch, 8, dt);
    this.playerCar.root.rotation.z = THREE.MathUtils.damp(this.playerCar.root.rotation.z, targetRoll, 9, dt);

    const wheelR = this.activeModel.dimensions.wheelRadius;
    this.wheelSpinAngle -= (nextFwd / wheelR) * dt;
    for (const w of this.playerCar.wheels) {
      w.rotation.x = this.wheelSpinAngle;
    }
    for (const p of this.playerCar.frontPivots) {
      p.rotation.y = this.steerAngle;
    }
    // Rotate BMW interior steering wheel dynamically!
    this.playerCar.steeringWheel.rotation.z = this.steerAngle * 2.4;

    // Flicker Boost Exhaust Flames!
    for (const f of this.playerCar.boostFlames) {
      f.visible = this.isBoostingNow;
      if (this.isBoostingNow) {
        const s = 0.75 + Math.random() * 0.75;
        f.scale.set(1, 1, s);
      }
    }

    // Brake light flare
    const pNight = LIGHTING_PRESETS[this.timeOfDay].nightFactor;
    this.playerCar.brakeLightsMat.emissiveIntensity = this.isBraking ? 3.6 : 0.8 + pNight * 1.1;

    // Automatic 8-speed gearbox audio simulation
    const speedRatio = Math.min(1, speedKmh / Math.max(200, this.activeModel.topSpeedKmh + tune.speedBonus));
    let gearNum = 1;
    let gearLabel = 'N';
    let rpmRatio = 0.1;
    if (nextFwd < -0.5) {
      gearLabel = 'R';
      rpmRatio = Math.min(0.9, Math.abs(nextFwd) / 20);
    } else if (speedKmh > 1.5) {
      gearNum = Math.min(8, Math.max(1, Math.ceil(speedRatio * 8)));
      gearLabel = `D${gearNum}`;
      const gearSpan = 1 / 8;
      rpmRatio = Math.min(1, Math.max(0.22, ((speedRatio % gearSpan) / gearSpan) * 0.78 + 0.22));
    }
    this.sound.update(speedRatio, rpmRatio, throttle, drifting ? Math.min(1, Math.abs(latVel) / 14) : 0, this.isPlaying && !this.isPaused);

    // Update shadow camera to follow active player (on-foot or BMW) tightly for crisp shadows
    const focusX = this.isOnFoot ? this.footX : this.carX;
    const focusZ = this.isOnFoot ? this.footZ : this.carZ;
    this.sunLight.target.position.set(focusX, 0, focusZ);
    const sp = LIGHTING_PRESETS[this.timeOfDay].sunPos;
    this.sunLight.position.set(focusX + sp[0], sp[1], focusZ + sp[2]);

    // Speeding / drifting near MP Police triggers chase
    if (this.isPlaying && !this.isPaused && this.policeCooldown <= 0 && (speedKmh > 145 || drifting)) {
      for (const p of this.world.police) {
        if (Math.hypot(this.carX - p.x, this.carZ - p.z) < 38) {
          this.addWanted(1);
          break;
        }
      }
    }

    // Update cash pickups & missions
    this.updatePickupsAndMissions(dt, speedKmh);

    // Update HUD snapshot (~20Hz)
    this.hudAccum += dt;
    if (this.hudAccum >= 0.05) {
      this.hudAccum = 0;
      let nearbyPropertyId: string | null = null;
      for (const prop of SHAHDOL_PROPERTIES) {
        if (Math.hypot(focusX - prop.spawnX, focusZ - prop.spawnZ) < 16) {
          nearbyPropertyId = prop.id;
          break;
        }
      }
      let nearbyMissionId: string | null = null;
      if (!this.activeMission) {
        for (const m of SHAHDOL_MISSIONS) {
          if (Math.hypot(focusX - m.startX, focusZ - m.startZ) < 16) {
            nearbyMissionId = m.id;
            break;
          }
        }
      }
      this.callbacks.onHudUpdate({
        speedKmh: Math.round(speedKmh),
        gear: gearLabel,
        rpmRatio,
        boost: this.boost,
        drifting,
        driftScore: this.driftScore,
        x: focusX,
        z: focusZ,
        heading: this.isOnFoot ? this.footHeading : this.carHeading,
        district: getDistrictName(focusX, focusZ),
        nearbyPropertyId,
        nearbyMissionId,
        activeMission: this.activeMission ? { ...this.activeMission } : null,
        cameraMode: this.cameraMode,
        timeOfDay: this.timeOfDay,
        wantedLevel: this.wantedLevel,
        escapeTimer: this.escapeTimer,
        policeDistance: this.nearestPoliceDist === null ? null : Math.round(this.nearestPoliceDist),
        isOnFoot: this.isOnFoot,
        canEnterCar: this.isOnFoot && Math.hypot(this.footX - this.carX, this.footZ - this.carZ) <= 7.0,
        nearMarket: this.isNearMarket(focusX, focusZ),
        driftActive: this.driftButtonHold || this.driftToggle || this.touchControls.drift,
        arrestPhase: this.arrestPhase,
        jailTimer: Math.ceil(this.jailTimer),
      });
    }
  }

  private addWanted(delta: number) {
    this.wantedLevel = Math.min(3, this.wantedLevel + delta);
    this.escapeTimer = 10;
    this.bustTimer = 0;
    this.policeCooldown = 3.5;
  }

  private updatePickupsAndMissions(dt: number, speedKmh: number) {
    // Rotating pickups
    for (const p of this.pickups) {
      if (p.cooldown > 0) {
        p.cooldown -= dt;
        p.mesh.visible = p.cooldown <= 0;
        continue;
      }
      p.mesh.rotation.y += dt * 1.9;
      p.mesh.position.y = 1.5 + Math.sin(performance.now() * 0.004 + p.x) * 0.3;
      if (this.isPlaying && Math.hypot((this.isOnFoot ? this.footX : this.carX) - p.x, (this.isOnFoot ? this.footZ : this.carZ) - p.z) < 4.5) {
        p.cooldown = 45;
        p.mesh.visible = false;
        this.sound.playCashChime();
        this.callbacks.onPickupCash(p.amount, 'Shahdol Cash Pickup');
      }
    }

    // Active Mission Logic
    if (this.activeMission) {
      const m = this.activeMission.mission;
      if (m.type === 'sprint' && m.checkpoints) {
        this.activeMission.timeRemaining -= dt;
        if (this.activeMission.timeRemaining <= 0) {
          this.callbacks.onMissionFail(m);
          this.cancelMission();
          return;
        }
        const cp = m.checkpoints[this.activeMission.checkpointIndex];
        this.checkpointMarker.rotation.y += dt * 1.2;
        if (Math.hypot(this.carX - cp.x, this.carZ - cp.z) < 12) {
          this.activeMission.checkpointIndex += 1;
          this.sound.playCashChime();
          if (this.activeMission.checkpointIndex >= m.checkpoints.length) {
            this.callbacks.onMissionComplete(m, m.reward);
            this.cancelMission();
          } else {
            const next = m.checkpoints[this.activeMission.checkpointIndex];
            this.activeMission.nextX = next.x;
            this.activeMission.nextZ = next.z;
            this.checkpointMarker.position.set(next.x, 0, next.z);
          }
        }
      } else if (m.type === 'speed_trap') {
        this.activeMission.peakSpeed = Math.max(this.activeMission.peakSpeed, Math.round(speedKmh));
        if (speedKmh >= (m.targetSpeedKmh || 220)) {
          this.sound.playCashChime();
          this.callbacks.onMissionComplete(m, m.reward);
          this.cancelMission();
        }
      } else if (m.type === 'drift') {
        if (this.activeMission.driftProgress >= (m.targetDriftScore || 2500)) {
          this.sound.playCashChime();
          this.callbacks.onMissionComplete(m, m.reward);
          this.cancelMission();
        }
      }
    }
  }

  private updateTrafficAndWorld(dt: number) {
    this.sirenClock += dt;
    if (this.policeCooldown > 0) this.policeCooldown = Math.max(0, this.policeCooldown - dt);
    if (this.trafficHornCooldown > 0) this.trafficHornCooldown = Math.max(0, this.trafficHornCooldown - dt);
    if (this.trainHornCooldown > 0) this.trainHornCooldown = Math.max(0, this.trainHornCooldown - dt);

    // Handle Arrest Cutscene -> Central Jail release timers
    if (this.arrestPhase === 'busted') {
      this.arrestAnimTimer -= dt;
      if (this.arrestAnimTimer <= 0) {
        this.movePlayerToJailGate();
        this.arrestPhase = 'jail';
      }
    } else if (this.arrestPhase === 'jail') {
      this.jailTimer = Math.max(0, this.jailTimer - dt);
      if (this.jailTimer <= 0) {
        this.releaseFromJail();
      }
    }

    const focusX = this.isOnFoot ? this.footX : this.carX;
    const focusZ = this.isOnFoot ? this.footZ : this.carZ;

    // Moving Indian Express Train gliding along Shahdol Jn. tracks
    if (this.trainStopTimer > 0) {
      this.trainStopTimer -= dt;
    } else {
      const stationDist = Math.abs(this.trainZ);
      if (stationDist < 4 && !this.trainStoppedThisPass) {
        this.trainStopTimer = 3.2;
        this.trainStoppedThisPass = true;
      } else {
        const speed = stationDist < 38 ? 9.5 : 22;
        this.trainZ += this.trainDir * speed * dt;
        if (stationDist > 60) this.trainStoppedThisPass = false;
        if (this.trainZ > 290) {
          this.trainZ = 290;
          this.trainDir = -1;
          this.trainStoppedThisPass = false;
        } else if (this.trainZ < -290) {
          this.trainZ = -290;
          this.trainDir = 1;
          this.trainStoppedThisPass = false;
        }
      }
    }
    this.world.trainGroup.position.z = this.trainZ;
    // Deep Indian Railways horn when player is near Shahdol tracks/station
    if (this.isPlaying && !this.isPaused && this.trainHornCooldown <= 0) {
      const trainWorldX = -289;
      const trainWorldZ = -72 + this.trainZ;
      if (Math.hypot(focusX - trainWorldX, focusZ - trainWorldZ) < 92) {
        this.sound.playTrainHorn();
        this.trainHornCooldown = 9.5;
      }
    }

    // Indian AI Traffic cruising Shahdol (autos, sedans, SUVs, buses, trucks) + real Indian horns!
    for (const c of this.world.traffic) {
      const dxP = focusX - c.worldX;
      const dzP = focusZ - c.worldZ;
      const distP = Math.hypot(dxP, dzP);
      // Traffic slows slightly & honks when player cuts across or parks right near them!
      const slowed = distP < 12 ? 0.35 : 1.0;
      c.pos += c.dir * c.speed * slowed * dt;
      if (c.dir > 0 && c.pos > c.max) c.pos = c.min;
      if (c.dir < 0 && c.pos < c.min) c.pos = c.max;
      if (c.axis === 'x') {
        c.worldX = c.pos;
        c.worldZ = c.lanePos;
      } else {
        c.worldX = c.lanePos;
        c.worldZ = c.pos;
      }
      c.mesh.position.set(c.worldX, 0, c.worldZ);

      if (this.isPlaying && !this.isPaused && this.trafficHornCooldown <= 0 && distP < 15.5) {
        const hornKind = c.kind === 'auto' ? 'auto' : c.kind === 'bus' || c.kind === 'truck' ? 'heavy' : 'car';
        this.sound.playTrafficHorn(hornKind);
        this.trafficHornCooldown = 1.8 + Math.random() * 1.4;
      }
    }

    // Talking Thela Vendors waving & shouting Hinglish calls
    for (const v of this.world.vendors) {
      const d = Math.hypot(focusX - v.worldX, focusZ - v.worldZ);
      const visible = d < 52;
      v.bubble.visible = visible;
      if (visible) {
        v.rightArm.rotation.z = -2.3 + Math.sin(this.sirenClock * 5.2 + v.phase) * 0.45;
        const phraseIdx = Math.floor((this.sirenClock * 0.32 + v.phase) % v.phrases.length);
        if (phraseIdx !== v.currentPhrase) {
          v.currentPhrase = phraseIdx;
          (v.bubble.material as THREE.SpriteMaterial).map = v.phrases[phraseIdx];
        }
      }
    }

    // Chatting Walking Pairs strolling side-by-side & gesturing
    for (const pair of this.world.chatPairs) {
      const segLen = Math.max(1, Math.hypot(pair.x2 - pair.x1, pair.z2 - pair.z1));
      pair.t += (pair.dir * pair.speed * dt) / segLen;
      if (pair.t >= 1) {
        pair.t = 1;
        pair.dir = -1;
      } else if (pair.t <= 0) {
        pair.t = 0;
        pair.dir = 1;
      }
      pair.worldX = pair.x1 + (pair.x2 - pair.x1) * pair.t;
      pair.worldZ = pair.z1 + (pair.z2 - pair.z1) * pair.t;
      pair.mesh.position.set(pair.worldX, 0, pair.worldZ);
      pair.mesh.rotation.y = Math.atan2((pair.x2 - pair.x1) * pair.dir, (pair.z2 - pair.z1) * pair.dir);

      pair.phase += dt * pair.speed * 4.2;
      const swing = Math.sin(pair.phase) * 0.48;
      pair.leftA.rotation.x = swing;
      pair.rightA.rotation.x = -swing;
      pair.leftB.rotation.x = -swing;
      pair.rightB.rotation.x = swing;
      pair.armA.rotation.x = -0.8 + Math.sin(this.sirenClock * 4.8 + pair.phase) * 0.35;
      pair.armB.rotation.x = -0.6 + Math.cos(this.sirenClock * 4.4 + pair.phase) * 0.35;

      const dPair = Math.hypot(focusX - pair.worldX, focusZ - pair.worldZ);
      if (dPair < 45) {
        const turnA = Math.floor(this.sirenClock * 0.45 + pair.x1 * 0.1) % 2 === 0;
        pair.bubbleA.visible = turnA;
        pair.bubbleB.visible = !turnA;
      } else {
        pair.bubbleA.visible = false;
        pair.bubbleB.visible = false;
      }
    }

    // Animated Shahdol pedestrians walking sidewalks & dodging approaching BMW
    for (const ped of this.world.pedestrians) {
      const segLen = Math.max(1, Math.hypot(ped.x2 - ped.x1, ped.z2 - ped.z1));
      ped.t += (ped.dir * ped.speed * dt) / segLen;
      if (ped.t >= 1) {
        ped.t = 1;
        ped.dir = -1;
      } else if (ped.t <= 0) {
        ped.t = 0;
        ped.dir = 1;
      }
      let tx = ped.x1 + (ped.x2 - ped.x1) * ped.t;
      let tz = ped.z1 + (ped.z2 - ped.z1) * ped.t;

      // Gently step sideways when player's BMW gets close
      const dxCar = tx - this.carX;
      const dzCar = tz - this.carZ;
      const carDist = Math.hypot(dxCar, dzCar);
      if (carDist < 5.5 && carDist > 0.01) {
        const dodge = (5.5 - carDist) * 0.55;
        tx += (dxCar / carDist) * dodge;
        tz += (dzCar / carDist) * dodge;
      }

      ped.worldX = tx;
      ped.worldZ = tz;
      ped.mesh.position.set(tx, 0, tz);

      const moveX = (ped.x2 - ped.x1) * ped.dir;
      const moveZ = (ped.z2 - ped.z1) * ped.dir;
      ped.mesh.rotation.y = Math.atan2(moveX, moveZ);

      // Leg & arm walking swing
      ped.phase += dt * ped.speed * 4.4;
      const swing = Math.sin(ped.phase) * 0.55;
      ped.leftLeg.rotation.x = swing;
      ped.rightLeg.rotation.x = -swing;
      ped.leftArm.rotation.x = -swing * 0.7;
      ped.rightArm.rotation.x = swing * 0.7;
    }

    // MP Police Patrols & Active Chase AI (tracks on-foot player OR BMW!)
    const targetX = this.isOnFoot ? this.footX : this.carX;
    const targetZ = this.isOnFoot ? this.footZ : this.carZ;
    let minCopDist = Infinity;
    const isWanted = this.wantedLevel > 0 && this.isPlaying;
    const flashOn = Math.sin(this.sirenClock * (isWanted ? 18 : 5.5)) > 0;

    for (const p of this.world.police) {
      p.chasing = isWanted;
      if (isWanted) {
        p.redMat.color.setHex(flashOn ? 0xff1111 : 0x450a0a);
        p.blueMat.color.setHex(flashOn ? 0x0c2461 : 0x38bdf8);

        const toX = targetX - p.x;
        const toZ = targetZ - p.z;
        const dist = Math.hypot(toX, toZ);
        minCopDist = Math.min(minCopDist, dist);

        // Steer smoothly toward active player (car faces -Z at heading 0)
        const desiredHeading = Math.atan2(-toX, -toZ);
        let diff = desiredHeading - p.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.heading += THREE.MathUtils.clamp(diff, -2.6 * dt, 2.6 * dt);

        const chaseSpeed = dist > 9 ? 24 + this.wantedLevel * 4.2 : Math.max(8, dist * 1.1);
        p.x += -Math.sin(p.heading) * chaseSpeed * dt;
        p.z += -Math.cos(p.heading) * chaseSpeed * dt;

        // Keep chasing cops inside playable hills boundary
        const copR = Math.hypot(p.x, p.z);
        if (copR > WORLD_PLAY_RADIUS - 4) {
          const s = (WORLD_PLAY_RADIUS - 4) / copR;
          p.x *= s;
          p.z *= s;
        }
      } else {
        // Subtle standby beacon pulse while patrolling
        p.redMat.color.setHex(flashOn ? 0xcc2222 : 0x551111);
        p.blueMat.color.setHex(flashOn ? 0x112255 : 0x1d70e8);

        if (p.patrolAxis === 'x') {
          p.x += p.patrolDir * p.speed * dt;
          if (p.patrolDir > 0 && p.x > p.patrolMax) p.x = p.patrolMin;
          if (p.patrolDir < 0 && p.x < p.patrolMin) p.x = p.patrolMax;
          p.z = THREE.MathUtils.damp(p.z, p.patrolLane, 2, dt);
          p.heading = p.patrolDir === 1 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          p.z += p.patrolDir * p.speed * dt;
          if (p.patrolDir > 0 && p.z > p.patrolMax) p.z = p.patrolMin;
          if (p.patrolDir < 0 && p.z < p.patrolMin) p.z = p.patrolMax;
          p.x = THREE.MathUtils.damp(p.x, p.patrolLane, 2, dt);
          p.heading = p.patrolDir === 1 ? Math.PI : 0;
        }
        const dist = Math.hypot(targetX - p.x, targetZ - p.z);
        minCopDist = Math.min(minCopDist, dist);
      }

      p.mesh.position.set(p.x, 0, p.z);
      p.mesh.rotation.y = p.heading;
    }

    this.nearestPoliceDist = Number.isFinite(minCopDist) ? minCopDist : null;

    // Wanted Escape / Busted Timer logic
    if (isWanted && !this.isPaused) {
      const playerSpeedKmh = this.isOnFoot ? Math.abs(this.footSpeed) * 3.6 : Math.hypot(this.vx, this.vz) * 3.6;
      if (minCopDist > 115) {
        this.escapeTimer = Math.max(0, this.escapeTimer - dt);
        this.bustTimer = Math.max(0, this.bustTimer - dt);
        if (this.escapeTimer <= 0) {
          const reward = this.wantedLevel * 400000;
          this.wantedLevel = 0;
          this.bustTimer = 0;
          this.sound.playCashChime();
          this.callbacks.onPoliceEscape(reward);
        }
      } else {
        this.escapeTimer = Math.min(10, this.escapeTimer + dt * 1.4);
        if (minCopDist < 10 && playerSpeedKmh < 14 && this.arrestPhase === 'none') {
          this.bustTimer += dt;
          if (this.bustTimer >= 2.8) {
            this.startArrestCutscene();
          }
        } else {
          this.bustTimer = Math.max(0, this.bustTimer - dt * 1.2);
        }
      }
    } else if (!this.isPlaying) {
      this.wantedLevel = 0;
      this.bustTimer = 0;
      this.escapeTimer = 0;
    }

    this.sound.updateSiren(this.wantedLevel > 0 && this.isPlaying && !this.isPaused, this.sirenClock);

    // Rotate showroom display plinth BMWs
    this.world.showroomVisuals.forEach((sv) => {
      if (sv.turntable) sv.turntable.rotation.y += dt * 0.45;
    });

    // Subtle temple flag breeze & living water ripples on Mohan Ram Talab / Son River
    if (this.world.flagMesh) {
      this.world.flagMesh.rotation.y = Math.sin(performance.now() * 0.004) * 0.2;
    }
    for (const wm of this.world.waterMeshes) {
      const mat = wm.material as THREE.MeshPhysicalMaterial;
      if (mat.bumpMap) {
        mat.bumpMap.offset.x += dt * 0.035;
        mat.bumpMap.offset.y += dt * 0.018;
      }
    }

    // Update smoke pool
    for (const p of this.smokePool) {
      if (p.life > 0) {
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
        } else {
          const t = p.life / p.maxLife;
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(0.6 + (1 - t) * 1.9);
          (p.mesh.material as THREE.MeshBasicMaterial).opacity = t * 0.32;
        }
      }
    }
  }

  private updateCamera(dt: number) {
    const focusX = this.isOnFoot ? this.footX : this.carX;
    const focusZ = this.isOnFoot ? this.footZ : this.carZ;

    // Keep Sky Dome centered on active player so horizon never clips
    this.world.skyDome.position.set(focusX, 0, focusZ);

    // Dramatic Police Arrest Cutscene Camera (zooms & orbits tightly with flashing siren ambiance!)
    if (this.arrestPhase === 'busted') {
      const ang = this.sirenClock * 1.15;
      const dist = 6.2;
      _vec3A.set(focusX + Math.sin(ang) * dist, 2.9, focusZ + Math.cos(ang) * dist);
      _vec3B.set(focusX, 1.25, focusZ);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-5.5 * dt));
      this.camTarget.lerp(_vec3B, 1 - Math.exp(-8 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      return;
    }

    // Third-person smooth camera when walking on foot around Shahdol!
    if (this.isPlaying && this.isOnFoot) {
      const viewYaw = this.footHeading + this.camYawOffset;
      const lx = -Math.sin(viewYaw);
      const lz = -Math.cos(viewYaw);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 60, 6, dt);
      this.camera.updateProjectionMatrix();
      _vec3A.set(this.footX - lx * 5.2, 2.35, this.footZ - lz * 5.2);
      _vec3B.set(this.footX + lx * 3.5, 1.4, this.footZ + lz * 3.5);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-9 * dt));
      this.camTarget.lerp(_vec3B, 1 - Math.exp(-12 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      return;
    }

    const speedKmh = Math.hypot(this.vx, this.vz) * 3.6;
    const baseFov =
      this.cameraMode === 'orbit' ? 46
      : this.cameraMode === 'cockpit' ? 68
      : this.cameraMode === 'drone' ? 54
      : this.cameraMode === 'far' ? 60
      : this.cameraMode === 'sport' ? 62
      : 56;
    const targetFov = baseFov + (this.cameraMode === 'orbit' ? 0 : Math.min(16, speedKmh / 19)) + (this.isBoostingNow ? 5 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, dt);
    this.camera.updateProjectionMatrix();

    // Gently re-center manual look offset while driving forward
    if (!this.draggingCam && this.cameraMode !== 'orbit') {
      this.camYawOffset = THREE.MathUtils.damp(this.camYawOffset, 0, 2.2, dt);
    }

    // Subtle high-speed / boost micro vibration for tactile road feel
    const shake = this.isPlaying && this.cameraMode !== 'orbit'
      ? (Math.max(0, speedKmh - 140) * 0.00035 + (this.isBoostingNow ? 0.045 : 0))
      : 0;
    const shX = (Math.random() - 0.5) * shake;
    const shY = (Math.random() - 0.5) * shake;

    if (!this.isPlaying || this.cameraMode === 'orbit') {
      if (!this.draggingCam) this.orbitAngle += dt * 0.2;
      const dist = this.isPlaying ? 9.6 : 8.2;
      const desiredX = this.carX + Math.sin(this.orbitAngle) * Math.cos(this.orbitPitch) * dist;
      const desiredZ = this.carZ + Math.cos(this.orbitAngle) * Math.cos(this.orbitPitch) * dist;
      const desiredY = Math.max(1.2, Math.sin(this.orbitPitch) * dist + 0.6);
      _vec3A.set(desiredX, desiredY, desiredZ);
      this.camPos.lerp(_vec3A, 1 - Math.exp(-5.5 * dt));
      _vec3B.set(this.carX, 1.05, this.carZ);
      this.camTarget.lerp(_vec3B, 1 - Math.exp(-6.5 * dt));
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camTarget);
      return;
    }

    const viewYaw = this.carHeading + this.camYawOffset;
    const fwdX = -Math.sin(this.carHeading);
    const fwdZ = -Math.cos(this.carHeading);
    const lookX = -Math.sin(viewYaw);
    const lookZ = -Math.cos(viewYaw);

    if (this.cameraMode === 'cockpit') {
      const rightX = Math.cos(this.carHeading);
      const rightZ = -Math.sin(this.carHeading);
      const driverSide = -this.activeModel.dimensions.width * 0.19;
      const eyeY = this.activeModel.dimensions.height * 0.84;
      _vec3A.set(
        this.carX + rightX * driverSide - fwdX * 0.05 + shX * 0.4,
        eyeY + shY * 0.4,
        this.carZ + rightZ * driverSide - fwdZ * 0.05
      );
      _vec3B.set(this.carX + lookX * 32 + rightX * driverSide * 0.5, eyeY - 0.12, this.carZ + lookZ * 32 + rightZ * driverSide * 0.5);
      this.camera.position.copy(_vec3A);
      this.camera.lookAt(_vec3B);
      return;
    }

    if (this.cameraMode === 'hood') {
      _vec3A.set(
        this.carX + fwdX * 0.35 + shX * 0.5,
        this.activeModel.dimensions.height * 0.94 + shY * 0.5,
        this.carZ + fwdZ * 0.35
      );
      _vec3B.set(this.carX + lookX * 30, this.activeModel.dimensions.height * 0.68, this.carZ + lookZ * 30);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-22 * dt));
      this.camera.lookAt(_vec3B);
      return;
    }

    if (this.cameraMode === 'drone') {
      _vec3A.set(this.carX - lookX * 22, 24, this.carZ - lookZ * 22);
      _vec3B.set(this.carX + fwdX * 5, 0.8, this.carZ + fwdZ * 5);
      this.camera.position.lerp(_vec3A, 1 - Math.exp(-4.8 * dt));
      this.camTarget.lerp(_vec3B, 1 - Math.exp(-7 * dt));
      this.camera.lookAt(this.camTarget);
      return;
    }

    const backDist = this.cameraMode === 'sport' ? 6.6 : this.cameraMode === 'far' ? 14.2 : 9.6;
    const height = this.cameraMode === 'sport' ? 2.4 : this.cameraMode === 'far' ? 5.6 : 3.65;
    _vec3A.set(this.carX - lookX * backDist + shX, height + shY, this.carZ - lookZ * backDist);
    _vec3B.set(this.carX + lookX * 7, this.cameraMode === 'sport' ? 1.15 : 1.35, this.carZ + lookZ * 7);

    const k = this.cameraMode === 'sport' ? 12 : this.cameraMode === 'far' ? 6.5 : 8.5;
    this.camPos.lerp(_vec3A, 1 - Math.exp(-k * dt));
    this.camTarget.lerp(_vec3B, 1 - Math.exp(-13 * dt));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camTarget);
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (sync && state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    this.updatePhysics(dt);
    this.updateTrafficAndWorld(dt);
    this.updateCamera(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.skyTexCache.forEach((t) => t.dispose());
    this.sound.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export function getModelById(id: string): BMWModel {
  return BMW_CATALOG.find((m) => m.id === id) || BMW_CATALOG[0];
}
