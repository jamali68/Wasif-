import { PaddleSkinId } from './paddleSkins';
import { SkyThemeId } from './themes';

export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Difficulty = 'RELAXED' | 'STANDARD' | 'SWIFT';

export type ItemKind =
  | 'star'
  | 'gem'
  | 'crown'
  | 'hazard'
  | 'wasif_power'
  | 'wasif_super_power';

export interface FallingItem {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  radius: number;
  vy: number;
  rotation: number;
  vr: number;
  swayPhase: number;
  swayAmp: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  fontSize?: number;
  isBigBanner?: boolean;
}

export interface Catcher {
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  targetX: number | null;
  flashTimer: number;
  flashColor: string;
}

export interface RunStats {
  starsCaught: number;
  gemsCaught: number;
  crownsCaught: number;
  hazardsHit: number;
  bestCombo: number;
  powersCaught: number;
}

export interface GameWorld {
  width: number;
  height: number;
  playerName: string;
  difficulty: Difficulty;
  skyTheme: SkyThemeId;
  paddleSkin: PaddleSkinId;
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  level: number;
  stageCatches: number;
  stageTarget: number;
  combo: number;
  multiplier: number;
  elapsed: number;
  spawnTimer: number;
  shakeTimer: number;
  shakeIntensity: number;
  wasifPowerTimer: number;
  wasifSuperPowerTimer: number;
  bonusRainTimer: number;
  stagePowerSpawns: number;
  stagePowerMax: number;
  stageSuperPowerSpawns: number;
  stageSuperPowerMax: number;
  nextItemId: number;
  catcher: Catcher;
  items: FallingItem[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  stats: RunStats;
  ambientStars: Array<{
    x: number;
    y: number;
    size: number;
    alpha: number;
    twinkleSpeed: number;
  }>;
}

export interface HudSnapshot {
  playerName: string;
  score: number;
  bestScore: number;
  lives: number;
  maxLives: number;
  level: number;
  stageCatches: number;
  stageTarget: number;
  combo: number;
  multiplier: number;
  wasifPowerTimer: number;
  wasifSuperPowerTimer: number;
  bonusRainTimer: number;
  stats: RunStats;
}

export interface InputState {
  left: boolean;
  right: boolean;
  pointerX: number | null;
}

export interface StepEvents {
  caughtKind: ItemKind | null;
  leveledUp: boolean;
  gameOver: boolean;
  comboCount: number;
  voiceLine: string | null;
  powerVoiceLine: string | null;
  blockedHazard: boolean;
  activatedPower: 'wasif_power' | 'wasif_super_power' | null;
  startedBonusRain: boolean;
}
