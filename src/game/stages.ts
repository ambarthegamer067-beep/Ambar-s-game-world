import { Bumper, MovingBar, Peg, PegKind, PowerUpType, StageDefinition } from './types';

export const BOARD_WIDTH = 960;
export const BOARD_HEIGHT = 720;
export const PLAY_LEFT = 32;
export const PLAY_RIGHT = BOARD_WIDTH - 32;
export const LAUNCHER_X = BOARD_WIDTH / 2;
export const LAUNCHER_Y = 58;
export const BALL_RADIUS = 10;
export const PEG_RADIUS = 11.5;

let nextId = 1;

function createPeg(
  x: number,
  y: number,
  kind: PegKind = 'ivory',
  extras?: Partial<Pick<Peg, 'radius' | 'powerUp' | 'orbitCenter' | 'orbitRadius' | 'orbitAngle' | 'orbitSpeed'>>
): Peg {
  return {
    id: nextId++,
    kind,
    x,
    y,
    baseX: x,
    baseY: y,
    radius: extras?.radius ?? (kind === 'diamond' ? 12.5 : PEG_RADIUS),
    lit: false,
    removed: false,
    hitFlash: 0,
    hitScale: 1,
    powerUp: extras?.powerUp,
    orbitCenter: extras?.orbitCenter,
    orbitRadius: extras?.orbitRadius,
    orbitAngle: extras?.orbitAngle,
    orbitSpeed: extras?.orbitSpeed,
  };
}

function createBumper(x: number, y: number, radius = 23, kick = 470): Bumper {
  return {
    id: nextId++,
    x,
    y,
    radius,
    kick,
    hitFlash: 0,
  };
}

function createBar(
  centerX: number,
  centerY: number,
  halfWidth: number,
  halfHeight: number,
  rangeX: number,
  speed: number,
  phase = 0
): MovingBar {
  return {
    id: nextId++,
    centerX,
    centerY,
    x: centerX,
    y: centerY,
    halfWidth,
    halfHeight,
    rangeX,
    speed,
    phase,
    hitFlash: 0,
  };
}

// Keep every peg safely inside the brass rails
function inBounds(x: number, y: number): boolean {
  return x >= PLAY_LEFT + 34 && x <= PLAY_RIGHT - 34 && y >= 148 && y <= BOARD_HEIGHT - 110;
}

export const STAGES: StageDefinition[] = [
  {
    id: 1,
    name: 'Conservatory',
    subtitle: 'Sunlit arches & gentle cascades',
    startingBalls: 10,
    bucketSpeed: 165,
    build: () => {
      nextId = 1;
      const pegs: Peg[] = [];
      const bumpers: Bumper[] = [
        createBumper(BOARD_WIDTH / 2, 392, 24, 480),
      ];
      const bars: MovingBar[] = [];

      // Three sweeping concentric canopy arches
      const cx = BOARD_WIDTH / 2;
      const archDefs = [
        { cy: 495, r: 300, count: 15, span: Math.PI * 0.72, ambers: [2, 5, 9, 12], emeralds: [7], diamonds: [] as number[] },
        { cy: 495, r: 228, count: 11, span: Math.PI * 0.68, ambers: [1, 4, 6, 9], emeralds: [] as number[], diamonds: [5] },
        { cy: 495, r: 156, count: 7, span: Math.PI * 0.62, ambers: [0, 3, 6], emeralds: [2], diamonds: [] as number[] },
      ];

      const powerCycle: PowerUpType[] = ['twin_shot', 'wide_bucket'];
      let powerIdx = 0;

      for (const arch of archDefs) {
        const startA = -Math.PI / 2 - arch.span / 2;
        const step = arch.span / (arch.count - 1);
        for (let i = 0; i < arch.count; i++) {
          const a = startA + step * i;
          const x = cx + Math.cos(a) * arch.r;
          const y = arch.cy + Math.sin(a) * arch.r;
          if (!inBounds(x, y)) continue;
          let kind: PegKind = 'ivory';
          let powerUp: PowerUpType | undefined;
          if (arch.ambers.includes(i)) kind = 'amber';
          else if (arch.emeralds.includes(i)) {
            kind = 'emerald';
            powerUp = powerCycle[powerIdx++ % powerCycle.length];
          } else if (arch.diamonds.includes(i)) kind = 'diamond';
          pegs.push(createPeg(x, y, kind, { powerUp }));
        }
      }

      // Flanking trellis wings
      const wingRows = [
        { y: 245, xs: [110, 165, 795, 850], amber: [1, 2] },
        { y: 315, xs: [95, 148, 812, 865], amber: [] as number[] },
        { y: 475, xs: [118, 175, 232, 728, 785, 842], amber: [1, 4] },
        { y: 545, xs: [152, 212, 272, 336, 624, 688, 748, 808], amber: [2, 5] },
      ];

      for (const row of wingRows) {
        row.xs.forEach((x, idx) => {
          const kind: PegKind = row.amber.includes(idx) ? 'amber' : 'ivory';
          pegs.push(createPeg(x, row.y, kind));
        });
      }

      // Center lower diamond reward
      pegs.push(createPeg(cx, 535, 'diamond'));
      pegs.push(createPeg(cx - 56, 562, 'ivory'));
      pegs.push(createPeg(cx + 56, 562, 'ivory'));

      return { pegs, bumpers, bars };
    },
  },
  {
    id: 2,
    name: 'Sundial',
    subtitle: 'Brass rings & twin ricochets',
    startingBalls: 10,
    bucketSpeed: 185,
    build: () => {
      nextId = 1;
      const pegs: Peg[] = [];
      const cx = BOARD_WIDTH / 2;
      const cy = 378;
      const bumpers: Bumper[] = [
        createBumper(cx, cy, 26, 500),
        createBumper(cx - 196, 360, 20, 460),
        createBumper(cx + 196, 360, 20, 460),
      ];
      const bars: MovingBar[] = [];

      // Inner clockwork ring
      const innerCount = 10;
      for (let i = 0; i < innerCount; i++) {
        const a = (Math.PI * 2 * i) / innerCount - Math.PI / 2;
        const x = cx + Math.cos(a) * 96;
        const y = cy + Math.sin(a) * 96;
        const isAmber = i % 2 === 0;
        pegs.push(createPeg(x, y, isAmber ? 'amber' : 'ivory'));
      }

      // Outer dial ring
      const outerCount = 18;
      for (let i = 0; i < outerCount; i++) {
        const a = (Math.PI * 2 * i) / outerCount - Math.PI / 2;
        const x = cx + Math.cos(a) * 168;
        const y = cy + Math.sin(a) * 168;
        if (!inBounds(x, y)) continue;
        // Leave narrow gap near side bumpers
        if (Math.hypot(x - (cx - 196), y - 360) < 52) continue;
        if (Math.hypot(x - (cx + 196), y - 360) < 52) continue;
        if (i === 0 || i === 9) {
          pegs.push(createPeg(x, y, 'diamond'));
        } else if (i % 3 === 0) {
          pegs.push(createPeg(x, y, 'amber'));
        } else {
          pegs.push(createPeg(x, y, 'ivory'));
        }
      }

      // Side hour markers
      const sideArcLeft = [
        [108, 224], [156, 200], [92, 290], [100, 428], [134, 488], [186, 534], [250, 560],
      ];
      sideArcLeft.forEach(([lx, ly], idx) => {
        const kindL: PegKind = idx === 1 ? 'emerald' : idx === 4 ? 'amber' : 'ivory';
        const kindR: PegKind = idx === 1 ? 'emerald' : idx === 4 ? 'amber' : 'ivory';
        pegs.push(createPeg(lx, ly, kindL, { powerUp: kindL === 'emerald' ? 'super_aim' : undefined }));
        pegs.push(createPeg(BOARD_WIDTH - lx, ly, kindR, { powerUp: kindR === 'emerald' ? 'twin_shot' : undefined }));
      });

      // Lower pendulum chord
      [345, 412, 548, 615].forEach((x, idx) => {
        pegs.push(createPeg(x, 588, idx === 1 || idx === 2 ? 'amber' : 'ivory'));
      });
      // Two crown amber pegs
      pegs.push(createPeg(cx - 280, 260, 'amber'));
      pegs.push(createPeg(cx + 280, 260, 'amber'));

      return { pegs, bumpers, bars };
    },
  },
  {
    id: 3,
    name: 'Terrace',
    subtitle: 'Stepped shelves & diamond pockets',
    startingBalls: 10,
    bucketSpeed: 195,
    build: () => {
      nextId = 1;
      const pegs: Peg[] = [];
      const cx = BOARD_WIDTH / 2;
      const bumpers: Bumper[] = [
        createBumper(cx - 255, 295, 21, 470),
        createBumper(cx + 255, 295, 21, 470),
      ];
      const bars: MovingBar[] = [];

      // Cascading diagonal terraces descending toward the center
      const terraceCount = 6;
      for (let t = 0; t < terraceCount; t++) {
        const y = 200 + t * 56;
        const leftX = 96 + t * 44;
        const rightX = BOARD_WIDTH - leftX;
        const dots = 4 - Math.floor(t / 3);
        for (let i = 0; i < dots; i++) {
          const xL = leftX + i * 50;
          const xR = rightX - i * 50;
          if (Math.abs(xL - cx) < 38) continue;
          if (Math.hypot(xL - (cx - 255), y - 295) < 48) continue;
          if (Math.hypot(xR - (cx + 255), y - 295) < 48) continue;
          const isAmber = (t + i) % 3 === 0;
          pegs.push(createPeg(xL, y, isAmber ? 'amber' : 'ivory'));
          pegs.push(createPeg(xR, y, isAmber ? 'amber' : 'ivory'));
        }
      }

      // Center diamond vault
      const vault: Array<[number, number, PegKind, PowerUpType?]> = [
        [cx, 232, 'emerald', 'twin_shot'],
        [cx - 48, 282, 'amber'],
        [cx + 48, 282, 'amber'],
        [cx, 330, 'diamond'],
        [cx - 56, 384, 'ivory'],
        [cx + 56, 384, 'ivory'],
        [cx, 434, 'amber'],
        [cx - 94, 488, 'ivory'],
        [cx + 94, 488, 'ivory'],
        [cx, 536, 'emerald', 'wide_bucket'],
      ];
      vault.forEach(([x, y, kind, powerUp]) => pegs.push(createPeg(x, y, kind, { powerUp })));

      // Side pocket rewards
      pegs.push(createPeg(112, 495, 'diamond'));
      pegs.push(createPeg(BOARD_WIDTH - 112, 495, 'diamond'));
      pegs.push(createPeg(178, 545, 'amber'));
      pegs.push(createPeg(BOARD_WIDTH - 178, 545, 'amber'));
      pegs.push(createPeg(258, 578, 'ivory'));
      pegs.push(createPeg(BOARD_WIDTH - 258, 578, 'ivory'));

      return { pegs, bumpers, bars };
    },
  },
  {
    id: 4,
    name: 'Pendulum',
    subtitle: 'Moving brass bars guard the vault',
    startingBalls: 11,
    bucketSpeed: 210,
    build: () => {
      nextId = 1;
      const pegs: Peg[] = [];
      const cx = BOARD_WIDTH / 2;
      const bumpers: Bumper[] = [
        createBumper(cx, 355, 22, 490),
      ];
      const bars: MovingBar[] = [
        createBar(cx, 265, 58, 9, 185, 1.18, 0),
        createBar(cx, 505, 64, 9, 210, 0.96, Math.PI),
      ];

      // Upper canopy above first moving bar
      const topXs = [150, 220, 290, 360, 430, 530, 600, 670, 740, 810];
      topXs.forEach((x, idx) => {
        const y = 186 + (idx % 2 === 0 ? 0 : 18);
        const kind: PegKind = idx === 2 || idx === 7 ? 'amber' : 'ivory';
        pegs.push(createPeg(x, y, kind));
      });

      // Middle chamber flanking central bumper
      const rings = [
        { x: 146, y: 332, k: 'amber' as PegKind },
        { x: 204, y: 355, k: 'ivory' as PegKind },
        { x: 266, y: 332, k: 'ivory' as PegKind },
        { x: 326, y: 355, k: 'amber' as PegKind },
        { x: 382, y: 326, k: 'ivory' as PegKind },
        { x: 382, y: 392, k: 'ivory' as PegKind },
        { x: 146, y: 416, k: 'ivory' as PegKind },
        { x: 212, y: 432, k: 'amber' as PegKind },
        { x: 284, y: 422, k: 'diamond' as PegKind },
      ];
      rings.forEach(({ x, y, k }) => {
        pegs.push(createPeg(x, y, k));
        pegs.push(createPeg(BOARD_WIDTH - x, y, k));
      });

      // Green power-up duo below center bumper
      pegs.push(createPeg(cx - 72, 430, 'emerald', { powerUp: 'twin_shot' }));
      pegs.push(createPeg(cx + 72, 430, 'emerald', { powerUp: 'super_aim' }));
      pegs.push(createPeg(cx, 442, 'amber'));

      // Lower treasure tier below second moving bar
      const bottomXs = [152, 232, 316, 398, 480, 562, 644, 728, 808];
      bottomXs.forEach((x, idx) => {
        const y = 572 + (idx % 2 === 1 ? 12 : -4);
        const kind: PegKind = idx === 1 || idx === 4 || idx === 7 ? 'amber' : 'ivory';
        pegs.push(createPeg(x, y, kind));
      });

      return { pegs, bumpers, bars };
    },
  },
  {
    id: 5,
    name: 'Atrium',
    subtitle: 'Rotating orbital crown & grand finale',
    startingBalls: 12,
    bucketSpeed: 225,
    build: () => {
      nextId = 1;
      const pegs: Peg[] = [];
      const cx = BOARD_WIDTH / 2;
      const cy = 358;
      const bumpers: Bumper[] = [
        createBumper(cx - 76, cy, 20, 495),
        createBumper(cx + 76, cy, 20, 495),
      ];
      const bars: MovingBar[] = [
        createBar(cx, 540, 62, 9, 230, 1.32, Math.PI / 2),
      ];

      // Rotating ring of amber & ivory pegs orbiting the center heart
      const orbitCount = 12;
      for (let i = 0; i < orbitCount; i++) {
        const angle = (Math.PI * 2 * i) / orbitCount;
        const r = 138;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const isAmber = i % 2 === 0;
        pegs.push(
          createPeg(x, y, isAmber ? 'amber' : 'ivory', {
            orbitCenter: { x: cx, y: cy },
            orbitRadius: r,
            orbitAngle: angle,
            orbitSpeed: 0.42,
          })
        );
      }

      // Counter-rotating outer emerald & diamond jewels
      const outerCount = 6;
      for (let i = 0; i < outerCount; i++) {
        const angle = (Math.PI * 2 * i) / outerCount;
        const r = 212;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const isEmerald = i === 1 || i === 4;
        pegs.push(
          createPeg(x, y, isEmerald ? 'emerald' : 'diamond', {
            powerUp: i === 1 ? 'twin_shot' : i === 4 ? 'wide_bucket' : undefined,
            orbitCenter: { x: cx, y: cy },
            orbitRadius: r,
            orbitAngle: angle,
            orbitSpeed: -0.26,
          })
        );
      }

      // Center jewel
      pegs.push(createPeg(cx, cy, 'diamond', { radius: 13 }));

      // Architectural framing wings
      const leftWing: Array<[number, number, PegKind]> = [
        [108, 196, 'amber'],
        [168, 184, 'ivory'],
        [98, 268, 'ivory'],
        [146, 286, 'amber'],
        [94, 360, 'ivory'],
        [104, 446, 'amber'],
        [156, 466, 'ivory'],
        [192, 594, 'ivory'],
        [278, 598, 'amber'],
      ];
      leftWing.forEach(([x, y, k]) => {
        pegs.push(createPeg(x, y, k));
        pegs.push(createPeg(BOARD_WIDTH - x, y, k));
      });
      pegs.push(createPeg(cx, 596, 'amber'));

      return { pegs, bumpers, bars };
    },
  },
];
