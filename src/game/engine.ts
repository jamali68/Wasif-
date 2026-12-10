import { PaddleSkinId } from './paddleSkins';
import { SkyThemeId } from './themes';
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
export const WASIF_POWER_DURATION = 10;
export const WASIF_SUPER_POWER_DURATION = 9;
export const BONUS_RAIN_DURATION = 5;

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
      y: Math.random() * Math.max(200, height - 180),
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

function getStagePowerLimit(stage: number): number {
  if (stage <= 4) return 3;
  if (stage <= 10) return 2;
  if (stage <= 15) return Math.random() < 0.7 ? 2 : 1;
  // After Level 15: rare shield drops (max 1, occasionally 0 at higher levels)
  if (stage >= 20 && Math.random() < 0.25) return 0;
  return 1;
}

function getStageSuperPowerLimit(stage: number): number {
  if (stage <= 4) return 2;
  if (stage <= 9) return Math.random() < 0.75 ? 2 : 1;
  if (stage <= 15) return 1;
  // After Level 15: strictly at most 1 per level, and sometimes none at all
  const allowChance = Math.max(0.42, 0.65 - (stage - 16) * 0.02);
  return Math.random() < allowChance ? 1 : 0;
}

export function getCatcherY(height: number): number {
  const bottomGap = Math.round(Math.min(148, Math.max(92, height * 0.135)));
  return height - bottomGap;
}

export function resizeWorld(world: GameWorld, newHeight: number): void {
  const clamped = Math.max(480, Math.round(newHeight));
  if (world.height === clamped) return;
  const oldHeight = world.height;
  world.height = clamped;
  world.catcher.y = getCatcherY(clamped);
  if (oldHeight > 0) {
    const ratio = clamped / oldHeight;
    for (const star of world.ambientStars) {
      star.y = Math.min(clamped - 150, star.y * ratio);
    }
  }
}

export function createWorld(
  difficulty: Difficulty,
  bestScore: number,
  playerName: string = 'Wasif',
  height: number = WORLD_HEIGHT,
  skyTheme: SkyThemeId = 'midnight',
  paddleSkin: PaddleSkinId = 'amber_steel'
): GameWorld {
  const preset = DIFFICULTY_PRESETS[difficulty];
  const initialHeight = Math.max(480, Math.round(height));
  return {
    width: WORLD_WIDTH,
    height: initialHeight,
    playerName,
    difficulty,
    skyTheme,
    paddleSkin,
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
    wasifPowerTimer: 0,
    wasifSuperPowerTimer: 0,
    bonusRainTimer: 0,
    stagePowerSpawns: 0,
    stagePowerMax: getStagePowerLimit(1),
    stageSuperPowerSpawns: 0,
    stageSuperPowerMax: getStageSuperPowerLimit(1),
    nextItemId: 1,
    catcher: {
      x: WORLD_WIDTH / 2,
      y: getCatcherY(initialHeight),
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
      powersCaught: 0,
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
  const superActive = world.wasifSuperPowerTimer > 0;
  const bonusRainActive = world.bonusRainTimer > 0;
  const levelHazardBoost = Math.min(0.14, (world.level - 1) * 0.018);

  const hasPowerFalling = world.items.some(
    (it) => it.kind === 'wasif_power' || it.kind === 'wasif_super_power'
  );

  let kind: ItemKind = 'star';

  if (superActive || bonusRainActive) {
    // Wasif Super Power & 5s Bonus Star Rain: strictly Good drops only (no hazards)
    const lootRoll = Math.random();
    if (lootRoll < (bonusRainActive ? 0.14 : 0.16)) {
      kind = 'crown';
    } else if (lootRoll < (bonusRainActive ? 0.44 : 0.48)) {
      kind = 'gem';
    } else {
      kind = 'star';
    }
  } else {
    const canSpawnSuperPower =
      !hasPowerFalling &&
      world.stageSuperPowerSpawns < world.stageSuperPowerMax;
    const canSpawnPower =
      !hasPowerFalling &&
      world.wasifPowerTimer <= 0 &&
      world.stagePowerSpawns < world.stagePowerMax;

    const superPowerChance =
      world.level > 15
        ? 0.018
        : 0.024 * Math.max(0.45, 1 - (world.level - 1) * 0.038);
    const wasifPowerChance =
      0.058 * Math.max(0.32, 1 - (world.level - 1) * 0.042);

    const powerRoll = Math.random();
    if (canSpawnSuperPower && powerRoll < superPowerChance) {
      kind = 'wasif_super_power';
      world.stageSuperPowerSpawns += 1;
    } else if (
      canSpawnPower &&
      powerRoll < superPowerChance + wasifPowerChance
    ) {
      kind = 'wasif_power';
      world.stagePowerSpawns += 1;
    } else {
      const hazardRoll = Math.random();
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
    }
  }

  const radius =
    kind === 'wasif_super_power'
      ? 21
      : kind === 'wasif_power'
        ? 20
        : kind === 'crown'
          ? 19
          : kind === 'gem'
            ? 17
            : kind === 'hazard'
              ? 18
              : 16;
  const margin = radius + 24;
  const x = margin + Math.random() * (world.width - margin * 2);

  const levelSpeed = preset.baseSpeed + (world.level - 1) * preset.speedPerLevel;
  const kindFactor =
    kind === 'wasif_super_power'
      ? 0.92
      : kind === 'wasif_power'
        ? 0.95
        : kind === 'gem'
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
    vr:
      kind === 'wasif_power' || kind === 'wasif_super_power'
        ? 0
        : (Math.random() - 0.5) * 2.4,
    swayPhase: Math.random() * Math.PI * 2,
    swayAmp:
      kind === 'crown'
        ? 28
        : kind === 'gem'
          ? 14
          : kind === 'wasif_power' || kind === 'wasif_super_power'
            ? 20
            : 0,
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
    powerVoiceLine: null,
    blockedHazard: false,
    activatedPower: null,
    startedBonusRain: false,
  };

  // Screen shake & active power timers decay
  if (world.shakeTimer > 0) {
    world.shakeTimer = Math.max(0, world.shakeTimer - clampedDt);
  }
  if (world.catcher.flashTimer > 0) {
    world.catcher.flashTimer = Math.max(0, world.catcher.flashTimer - clampedDt);
  }
  if (world.wasifPowerTimer > 0) {
    world.wasifPowerTimer = Math.max(0, world.wasifPowerTimer - clampedDt);
  }
  if (world.wasifSuperPowerTimer > 0) {
    world.wasifSuperPowerTimer = Math.max(
      0,
      world.wasifSuperPowerTimer - clampedDt
    );
  }
  if (world.bonusRainTimer > 0) {
    world.bonusRainTimer = Math.max(0, world.bonusRainTimer - clampedDt);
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
    const baseInterval = Math.max(
      preset.minSpawnInterval,
      preset.baseSpawnInterval - (world.level - 1) * 0.045
    );
    const interval =
      world.bonusRainTimer > 0
        ? baseInterval * 0.44
        : world.wasifSuperPowerTimer > 0
          ? baseInterval * 0.68
          : baseInterval;
    world.spawnTimer = interval * (0.82 + Math.random() * 0.36);
  }

  // Update items and resolve collisions
  const catchTop = world.catcher.y - world.catcher.height / 2;
  const catchBottom = world.catcher.y + world.catcher.height / 2 + 8;
  const catchLeft = world.catcher.x - halfW - 6;
  const catchRight = world.catcher.x + halfW + 6;

  const superMagnetActive = world.wasifSuperPowerTimer > 0;
  const shieldActive = world.wasifPowerTimer > 0 || superMagnetActive;

  const remainingItems: FallingItem[] = [];
  for (const item of world.items) {
    item.y += item.vy * clampedDt;
    item.rotation += item.vr * clampedDt;
    if (item.swayAmp > 0) {
      item.x += Math.sin(world.elapsed * 3.2 + item.swayPhase) * item.swayAmp * clampedDt;
      item.x = Math.max(item.radius + 16, Math.min(world.width - item.radius - 16, item.x));
    }

    // Wasif Super Power: Magmatic / Magnetic attraction on all Good drops
    if (
      superMagnetActive &&
      (item.kind === 'star' || item.kind === 'gem' || item.kind === 'crown')
    ) {
      const dx = world.catcher.x - item.x;
      const dy = world.catcher.y - item.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const pull = Math.min(1, 380 / dist);
      item.x += dx * (2.6 + 3.2 * pull) * clampedDt;
      if (dy > 0) {
        item.y += Math.min(260, dy * 1.45 * pull) * clampedDt;
      }
      item.x = Math.max(
        item.radius + 12,
        Math.min(world.width - item.radius - 12, item.x)
      );
    }

    const hitCatcher =
      item.y + item.radius >= catchTop &&
      item.y - item.radius <= catchBottom &&
      item.x + item.radius * 0.65 >= catchLeft &&
      item.x - item.radius * 0.65 <= catchRight;

    if (hitCatcher) {
      events.caughtKind = item.kind;
      if (item.kind === 'wasif_power') {
        world.wasifPowerTimer = WASIF_POWER_DURATION;
        world.stats.powersCaught += 1;
        world.score += 30;
        if (world.score > world.bestScore) {
          world.bestScore = world.score;
        }
        events.activatedPower = 'wasif_power';
        events.powerVoiceLine = 'Wasif Power!';
        world.catcher.flashTimer = 0.22;
        world.catcher.flashColor = '#38BDF8';
        spawnBurst(world, item.x, catchTop, '#38BDF8', 22);
        spawnFloatingText(world, item.x, catchTop - 12, '+30 Shield', '#7DD3FC');
        spawnBigCallout(world, 'Wasif Power!', '#38BDF8', true, 38, 1.6);
      } else if (item.kind === 'wasif_super_power') {
        world.wasifSuperPowerTimer = WASIF_SUPER_POWER_DURATION;
        world.stats.powersCaught += 1;
        world.score += 50;
        if (world.score > world.bestScore) {
          world.bestScore = world.score;
        }
        // Convert any existing hazards in the sky into golden Stars!
        for (const other of world.items) {
          if (other.kind === 'hazard') {
            other.kind = 'star';
            other.radius = 16;
            spawnBurst(world, other.x, other.y, '#FBBF24', 8);
          }
        }
        events.activatedPower = 'wasif_super_power';
        events.powerVoiceLine = 'Wasif Super Power!';
        world.catcher.flashTimer = 0.25;
        world.catcher.flashColor = '#C084FC';
        spawnBurst(world, item.x, catchTop, '#C084FC', 26);
        spawnFloatingText(world, item.x, catchTop - 12, '+50 Magnet', '#FDE68A');
        spawnBigCallout(
          world,
          'Wasif Super Power!',
          '#E879F9',
          true,
          36,
          1.75
        );
      } else if (item.kind === 'hazard') {
        if (shieldActive) {
          // Wasif Power blocks red dangerous mines completely
          events.blockedHazard = true;
          world.catcher.flashTimer = 0.16;
          world.catcher.flashColor = '#38BDF8';
          spawnBurst(world, item.x, catchTop, '#38BDF8', 16);
          spawnFloatingText(world, item.x, catchTop - 10, 'Blocked!', '#7DD3FC');
        } else {
          world.lives = Math.max(0, world.lives - 1);
          world.combo = 0;
          world.multiplier = 1;
          world.stats.hazardsHit += 1;
          const hazardPrefix =
            HAZARD_PREFIXES[
              (world.stats.hazardsHit - 1) % HAZARD_PREFIXES.length
            ];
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
          world.stagePowerSpawns = 0;
          world.stagePowerMax = getStagePowerLimit(world.level);
          world.stageSuperPowerSpawns = 0;
          world.stageSuperPowerMax = getStageSuperPowerLimit(world.level);
          events.leveledUp = true;
          events.voiceLine = `Congratulations ${world.playerName}! Level ${completedStage} complete!`;
          const stageUrdu =
            STAGE_URDU_CHEERS[(completedStage - 1) % STAGE_URDU_CHEERS.length];
          spawnBigCallout(
            world,
            `Congratulations ${world.playerName}! Level ${completedStage} Complete!`,
            '#FDE68A',
            true,
            32,
            2.2
          );
          spawnBigCallout(
            world,
            `${stageUrdu} ${world.playerName}!`,
            '#FBBF24',
            false,
            40,
            2.1
          );
          if (world.level % 5 === 0) {
            world.bonusRainTimer = BONUS_RAIN_DURATION;
            events.startedBonusRain = true;
            events.powerVoiceLine = 'Bonus Star Rain!';
            // Convert falling hazards into stars so the 5s rain is pure reward
            for (const other of world.items) {
              if (other.kind === 'hazard') {
                other.kind = 'star';
                other.radius = 16;
                spawnBurst(world, other.x, other.y, '#FBBF24', 6);
              }
            }
            spawnBigCallout(
              world,
              '5s BONUS STAR RAIN!',
              '#FBBF24',
              true,
              34,
              1.95
            );
          }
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
    wasifPowerTimer: world.wasifPowerTimer,
    wasifSuperPowerTimer: world.wasifSuperPowerTimer,
    bonusRainTimer: world.bonusRainTimer,
    stats: { ...world.stats },
  };
}
