import {
  Difficulty,
  FallingItem,
  GameWorld,
  HudSnapshot,
  InputState,
  ItemKind,
  StepEvents,
} from './types';

export const WORLD_WIDTH = 640;
export const WORLD_HEIGHT = 720;

interface DifficultyConfig {
  catcherWidth: number;
  baseSpeed: number;
  speedPerLevel: number;
  baseSpawnInterval: number;
  minSpawnInterval: number;
  hazardChance: number;
  catcherAccel: number;
}

const DIFFICULTY_PRESETS: Record<Difficulty, DifficultyConfig> = {
  RELAXED: {
    catcherWidth: 128,
    baseSpeed: 185,
    speedPerLevel: 20,
    baseSpawnInterval: 0.95,
    minSpawnInterval: 0.44,
    hazardChance: 0.16,
    catcherAccel: 620,
  },
  STANDARD: {
    catcherWidth: 112,
    baseSpeed: 230,
    speedPerLevel: 26,
    baseSpawnInterval: 0.78,
    minSpawnInterval: 0.34,
    hazardChance: 0.22,
    catcherAccel: 680,
  },
  SWIFT: {
    catcherWidth: 96,
    baseSpeed: 285,
    speedPerLevel: 32,
    baseSpawnInterval: 0.62,
    minSpawnInterval: 0.26,
    hazardChance: 0.28,
    catcherAccel: 760,
  },
};

function createAmbientStars(height: number = WORLD_HEIGHT) {
  const stars = [];
  for (let i = 0; i < 48; i++) {
    stars.push({
      x: Math.random() * WORLD_WIDTH,
      y: Math.random() * Math.max(200, height - 120),
      size: 0.9 + Math.random() * 1.6,
      alpha: 0.15 + Math.random() * 0.45,
      twinkleSpeed: 1.2 + Math.random() * 2.4,
    });
  }
  return stars;
}

export function getStageTarget(stage: number): number {
  if (stage <= 1) return 10;
  if (stage === 2) return 12;
  if (stage === 3) return 15;
  return 15 + (stage - 3) * 3;
}

export function resizeWorld(world: GameWorld, newHeight: number): void {
  const clamped = Math.max(480, Math.round(newHeight));
  if (world.height === clamped) return;
  const oldHeight = world.height;
  world.height = clamped;
  world.catcher.y = clamped - 56;
  if (oldHeight > 0) {
    const ratio = clamped / oldHeight;
    for (const star of world.ambientStars) {
      star.y = Math.min(clamped - 90, star.y * ratio);
    }
  }
}

export function createWorld(
  difficulty: Difficulty,
  bestScore: number,
  playerName: string = 'Wasif',
  height: number = WORLD_HEIGHT
): GameWorld {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const initialHeight = Math.max(480, Math.round(height));
  return {
    width: WORLD_WIDTH,
    height: initialHeight,
    playerName,
    difficulty,
    score: 0,
    bestScore,
    lives: 3,
    maxLives: 3,
    level: 1,
    stageCatches: 0,
    stageTarget: getStageTarget(1),
    combo: 0,
    multiplier: 1,
    elapsed: 0,
    spawnTimer: 0.35,
    shakeTimer: 0,
    shakeIntensity: 0,
    nextItemId: 1,
    catcher: {
      x: WORLD_WIDTH / 2,
      y: initialHeight - 56,
      width: preset.catcherWidth,
      height: 22,
      vx: 0,
      targetX: null,
      flashTimer: 0,
      flashColor: '#F59E0B',
    },
    items: [],
    particles: [],
    floatingTexts: [],
    stats: {
      starsCaught: 0,
      gemsCaught: 0,
      crownsCaught: 0,
      hazardsHit: 0,
      bestCombo: 0,
    },
    ambientStars: createAmbientStars(initialHeight),
  };
}

function getMultiplier(combo: number): number {
  if (combo >= 20) return 4;
  if (combo >= 12) return 3;
  if (combo >= 5) return 2;
  return 1;
}

function spawnBurst(
  world: GameWorld,
  x: number,
  y: number,
  color: string,
  count: number
): void {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const speed = 70 + Math.random() * 170;
    const maxLife = 0.32 + Math.random() * 0.25;
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      radius: 2.2 + Math.random() * 2.6,
      color,
      alpha: 1,
      life: maxLife,
      maxLife,
    });
  }
}

function spawnFloatingText(
  world: GameWorld,
  x: number,
  y: number,
  text: string,
  color: string
): void {
  world.floatingTexts.push({
    x,
    y,
    vy: -58,
    text,
    color,
    alpha: 1,
    life: 0.68,
    maxLife: 0.68,
    fontSize: 16,
    isBigBanner: false,
  });
}

function spawnBigCallout(
  world: GameWorld,
  text: string,
  color: string,
  forceTop: boolean = false,
  fontSize: number = 38,
  duration: number = 1.35
): void {
  const showAtTop = forceTop || Math.random() < 0.4;
  const x = showAtTop
    ? world.width / 2
    : 170 + Math.random() * (world.width - 340);
  const y = showAtTop
    ? 96 + Math.random() * 26
    : 135 + Math.random() * Math.max(140, world.height * 0.35);

  world.floatingTexts.push({
    x,
    y,
    vy: -20,
    text,
    color,
    alpha: 1,
    life: duration,
    maxLife: duration,
    fontSize,
    isBigBanner: true,
  });
}

function spawnItem(world: GameWorld): void {
  const preset = DIFFICULTY_PRESETS[world.difficulty];
  const levelHazardBoost = Math.min(0.14, (world.level - 1) * 0.018);
  const hazardRoll = Math.random();

  let kind: ItemKind = 'star';
  if (hazardRoll < preset.hazardChance + levelHazardBoost) {
    kind = 'hazard';
  } else {
    const lootRoll = Math.random();
    if (lootRoll < 0.08 && world.level >= 2) {
      kind = 'crown';
    } else if (lootRoll < 0.32) {
      kind = 'gem';
    } else {
      kind = 'star';
    }
  }

  const radius =
    kind === 'crown' ? 19 : kind === 'gem' ? 17 : kind === 'hazard' ? 18 : 16;
  const margin = radius + 24;
  const x = margin + Math.random() * (world.width - margin * 2);

  const levelSpeed = preset.baseSpeed + (world.level - 1) * preset.speedPerLevel;
  const kindFactor =
    kind === 'gem'
      ? 1.16
      : kind === 'crown'
        ? 1.24
        : kind === 'hazard'
          ? 1.08
          : 1.0;
  const variance = 0.9 + Math.random() * 0.24;

  const item: FallingItem = {
    id: world.nextItemId++,
    kind,
    x,
    y: -radius - 8,
    radius,
    vy: levelSpeed * kindFactor * variance,
    rotation: Math.random() * Math.PI * 2,
    vr: (Math.random() - 0.5) * 2.4,
    swayPhase: Math.random() * Math.PI * 2,
    swayAmp: kind === 'crown' ? 28 : kind === 'gem' ? 14 : 0,
  };

  world.items.push(item);
}

const HAZARD_PREFIXES = ['Ooh', 'No', 'Nahi'] as const;
const GOOD_WORDS: ReadonlyArray<{ display: string; speech: string }> = [
  { display: 'Good', speech: 'Good' },
  { display: 'Yes', speech: 'Yes' },
  { display: 'Wow', speech: 'Wow' },
  { display: 'شاباش', speech: 'Shabash' },
  { display: 'بہت اچھے', speech: 'Bohot Achay' },
  { display: 'بہترین', speech: 'Behtareen' },
  { display: 'زبردست', speech: 'Zabardast' },
  { display: 'واہ', speech: 'Wah' },
  { display: 'کمال کر دیا', speech: 'Kamaal kar diya' },
  { display: 'ماشاءاللہ', speech: 'Mashallah' },
  { display: 'Amazing', speech: 'Amazing' },
  { display: 'Superstar', speech: 'Superstar' },
  { display: 'Champion', speech: 'Champion' },
  { display: 'Fantastic', speech: 'Fantastic' },
];
const STAGE_URDU_CHEERS = [
  'شاباش',
  'بہت اچھے',
  'بہترین',
  'زبردست',
  'ماشاءاللہ',
] as const;

export function stepWorld(
  world: GameWorld,
  input: InputState,
  dt: number
): StepEvents {
  const clampedDt = Math.min(dt, 0.05);
  world.elapsed += clampedDt;

  const events: StepEvents = {
    caughtKind: null,
    leveledUp: false,
    gameOver: false,
    comboCount: world.combo,
    voiceLine: null,
  };

  // Screen shake decay
  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - clampedDt);
  }
  if (world.catcher.flashTimer > 0) {
    world.catcher.flashTimer = Math.max(0, world.catcher.flashTimer - clampedDt);
  }

  // Catcher movement: pointer tracking takes precedence when active, keyboard otherwise
  const preset = DIFFICULTY_PRESETS[world.difficulty];
  const halfW = world.catcher.width / 2;
  const minX = halfW + 14;
  const maxX = world.width - halfW - 14;

  if (input.pointerX !== null) {
    const clampedTarget = Math.max(minX, Math.min(maxX, input.pointerX));
    const diff = clampedTarget - world.catcher.x;
    const followFactor = Math.min(1, clampedDt * 24);
    world.catcher.x += diff * followFactor;
    world.catcher.vx = diff * 12;
  } else {
    let dir = 0;
    if (input.left) dir -= 1;
    if (input.right) dir += 1;
    world.catcher.vx = dir * preset.catcherAccel;
    world.catcher.x = Math.max(
      minX,
      Math.min(maxX, world.catcher.x + world.catcher.vx * clampedDt)
    );
  }

  // Spawning
  world.spawnTimer -= clampedDt;
  if (world.spawnTimer <= 0) {
    spawnItem(world);
    const interval = Math.max(
      preset.minSpawnInterval,
      preset.baseSpawnInterval - (world.level - 1) * 0.045
    );
    world.spawnTimer = interval * (0.82 + Math.random() * 0.36);
  }

  // Update items and resolve collisions
  const catchTop = world.catcher.y - world.catcher.height / 2;
  const catchBottom = world.catcher.y + world.catcher.height / 2 + 8;
  const catchLeft = world.catcher.x - halfW - 6;
  const catchRight = world.catcher.x + halfW + 6;

  const remainingItems: FallingItem[] = [];
  for (const item of world.items) {
    item.y += item.vy * clampedDt;
    item.rotation += item.vr * clampedDt;
    if (item.swayAmp > 0) {
      item.x += Math.sin(world.elapsed * 3.2 + item.swayPhase) * item.swayAmp * clampedDt;
      item.x = Math.max(item.radius + 16, Math.min(world.width - item.radius - 16, item.x));
    }

    const hitCatcher =
      item.y + item.radius >= catchTop &&
      item.y - item.radius <= catchBottom &&
      item.x + item.radius * 0.65 >= catchLeft &&
      item.x - item.radius * 0.65 <= catchRight;

    if (hitCatcher) {
      events.caughtKind = item.kind;
      if (item.kind === 'hazard') {
        world.lives = Math.max(0, world.lives - 1);
        world.combo = 0;
        world.multiplier = 1;
        world.stats.hazardsHit += 1;
        const hazardPrefix =
          HAZARD_PREFIXES[(world.stats.hazardsHit - 1) % HAZARD_PREFIXES.length];
        const hazardPhrase = `${hazardPrefix} ${world.playerName}`;
        events.voiceLine = hazardPhrase;
        world.shakeTimer = 0.24;
        world.shakeIntensity = 7;
        world.catcher.flashTimer = 0.22;
        world.catcher.flashColor = '#EF4444';
        spawnBurst(world, item.x, catchTop, '#EF4444', 16);
        spawnFloatingText(world, item.x, catchTop - 10, '-1 Life', '#FCA5A5');
        spawnBigCallout(world, `${hazardPhrase}!`, '#FCA5A5', false, 38, 1.3);
        if (world.lives <= 0) {
          events.gameOver = true;
        }
      } else {
        world.combo += 1;
        world.stats.bestCombo = Math.max(world.stats.bestCombo, world.combo);
        world.multiplier = getMultiplier(world.combo);
        events.comboCount = world.combo;

        const basePoints =
          item.kind === 'crown' ? 50 : item.kind === 'gem' ? 25 : 10;
        const points = basePoints * world.multiplier;
        world.score += points;
        if (world.score > world.bestScore) {
          world.bestScore = world.score;
        }

        if (item.kind === 'star') world.stats.starsCaught += 1;
        if (item.kind === 'gem') world.stats.gemsCaught += 1;
        if (item.kind === 'crown') {
          world.stats.crownsCaught += 1;
          if (world.lives < world.maxLives) {
            world.lives += 1;
            spawnFloatingText(world, item.x, catchTop - 32, '+1 Life', '#6EE7B7');
          }
        }

        const totalGoodCatches =
          world.stats.starsCaught + world.stats.gemsCaught + world.stats.crownsCaught;
        if (totalGoodCatches > 0 && totalGoodCatches % 5 === 0) {
          const milestoneIdx = Math.floor(totalGoodCatches / 5) - 1;
          const goodWord = GOOD_WORDS[milestoneIdx % GOOD_WORDS.length];
          events.voiceLine = `${goodWord.speech} ${world.playerName}`;
          spawnBigCallout(
            world,
            `${goodWord.display} ${world.playerName}!`,
            '#6EE7B7',
            false,
            42,
            1.5
          );
        }

        const burstColor =
          item.kind === 'gem'
            ? '#10B981'
            : item.kind === 'crown'
              ? '#FBBF24'
              : '#F59E0B';
        world.catcher.flashTimer = 0.14;
        world.catcher.flashColor = burstColor;
        spawnBurst(world, item.x, catchTop, burstColor, item.kind === 'crown' ? 18 : 11);
        const label =
          world.multiplier > 1 ? `+${points} (${world.multiplier}x)` : `+${points}`;
        spawnFloatingText(world, item.x, catchTop - 10, label, burstColor);

        world.stageCatches += 1;
        if (world.stageCatches >= world.stageTarget) {
          const completedStage = world.level;
          world.level += 1;
          world.stageCatches = 0;
          world.stageTarget = getStageTarget(world.level);
          events.leveledUp = true;
          events.voiceLine = `Ohhoo! ${world.playerName}, level ${completedStage} complete!`;
          const stageUrdu =
            STAGE_URDU_CHEERS[(completedStage - 1) % STAGE_URDU_CHEERS.length];
          spawnBigCallout(
            world,
            `Ohhoo! ${world.playerName} Complete Level ${completedStage}!`,
            '#FDE68A',
            true,
            34,
            2.1
          );
          spawnBigCallout(
            world,
            `${stageUrdu} ${world.playerName}!`,
            '#FBBF24',
            false,
            40,
            2.1
          );
        }
      }
      continue;
    }

    if (item.y - item.radius > world.height + 16) {
      if (item.kind !== 'hazard' && world.combo > 0) {
        world.combo = 0;
        world.multiplier = 1;
      }
      continue;
    }

    remainingItems.push(item);
  }
  world.items = remainingItems;

  // Update particles
  world.particles = world.particles.filter((p) => {
    p.life -= clampedDt;
    if (p.life <= 0) return false;
    p.x += p.vx * clampedDt;
    p.y += p.vy * clampedDt;
    p.vy += 320 * clampedDt;
    p.alpha = Math.max(0, p.life / p.maxLife);
    return true;
  });

  // Update floating texts
  world.floatingTexts = world.floatingTexts.filter((ft) => {
    ft.life -= clampedDt;
    if (ft.life <= 0) return false;
    ft.y += ft.vy * clampedDt;
    ft.alpha = Math.max(0, ft.life / ft.maxLife);
    return true;
  });

  return events;
}

export function getHudSnapshot(world: GameWorld): HudSnapshot {
  return {
    playerName: world.playerName,
    score: world.score,
    bestScore: world.bestScore,
    lives: world.lives,
    maxLives: world.maxLives,
    level: world.level,
    stageCatches: world.stageCatches,
    stageTarget: world.stageTarget,
    combo: world.combo,
    multiplier: world.multiplier,
    stats: { ...world.stats },
  };
}
