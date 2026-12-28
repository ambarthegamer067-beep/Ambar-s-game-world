export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'STAGE_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type PegKind = 'ivory' | 'amber' | 'emerald' | 'diamond';

export type PowerUpType = 'twin_shot' | 'wide_bucket' | 'super_aim';

export interface Peg {
  id: number;
  kind: PegKind;
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  radius: number;
  lit: boolean;
  removed: boolean;
  hitFlash: number;
  hitScale: number;
  orbitCenter?: { x: number; y: number };
  orbitRadius?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
  powerUp?: PowerUpType;
  popTimer?: number;
}

export interface Bumper {
  id: number;
  x: number;
  y: number;
  radius: number;
  kick: number;
  hitFlash: number;
}

export interface MovingBar {
  id: number;
  centerX: number;
  centerY: number;
  x: number;
  y: number;
  halfWidth: number;
  halfHeight: number;
  rangeX: number;
  speed: number;
  phase: number;
  hitFlash: number;
}

export interface TrailPoint {
  x: number;
  y: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  active: boolean;
  trail: TrailPoint[];
  squashX: number;
  squashY: number;
  squashAngle: number;
  stuckTimer: number;
  lastHitIds: number[];
  isBonusBall: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface StageDefinition {
  id: number;
  name: string;
  subtitle: string;
  startingBalls: number;
  bucketSpeed: number;
  build: () => {
    pegs: Peg[];
    bumpers: Bumper[];
    bars: MovingBar[];
  };
}

export interface HudSnapshot {
  gameState: GameState;
  stageIndex: number;
  stageCount: number;
  stageName: string;
  stageSubtitle: string;
  score: number;
  bestScore: number;
  stageScore: number;
  ballsLeft: number;
  ballBonusPoints: number;
  amberRemaining: number;
  amberTotal: number;
  shotCombo: number;
  activePowerUp: PowerUpType | null;
  activePowerUpShots: number;
  canShoot: boolean;
  freeBallEarned: boolean;
  isNewBest: boolean;
  muted: boolean;
  tablesCleared: number;
  stageBestScores: Record<number, number>;
  unlockedStageIndex: number;
}

export interface SaveData {
  bestScore: number;
  stageBestScores: Record<number, number>;
  unlockedStageIndex: number;
  muted: boolean;
}
