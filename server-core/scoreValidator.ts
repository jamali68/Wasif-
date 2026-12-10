import crypto from 'node:crypto';
import { getSigningSecret } from './config';
import {
  ScoreValidationInput,
  ScoreValidationResult,
  ServerDifficulty,
} from './types';

const VALID_DIFFICULTIES: ReadonlySet<string> = new Set([
  'RELAXED',
  'STANDARD',
  'SWIFT',
]);

const PLAYER_CODE_REGEX = /^WG-[A-Z0-9]{4,9}$/;
const MAX_SCORE = 10_000_000;
const MAX_LEVEL = 500;

function getStageTarget(stage: number): number {
  if (stage <= 1) return 10;
  if (stage === 2) return 12;
  if (stage === 3) return 15;
  return 15 + (stage - 3) * 3;
}

function getMinimumGoodDropsForStage(level: number): number {
  let total = 0;
  for (let s = 1; s < level; s++) {
    total += getStageTarget(s);
  }
  return total;
}

function isNonNegativeFiniteInt(value: unknown, max: number): value is number {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= max
  );
}

export function parseScoreValidationPayload(
  raw: unknown
): { ok: true; data: ScoreValidationInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }

  const obj = raw as Record<string, unknown>;

  if (!isNonNegativeFiniteInt(obj.score, MAX_SCORE)) {
    return { ok: false, error: 'Invalid score value.' };
  }
  if (
    typeof obj.level !== 'number' ||
    !Number.isInteger(obj.level) ||
    obj.level < 1 ||
    obj.level > MAX_LEVEL
  ) {
    return { ok: false, error: 'Invalid level value.' };
  }
  if (!isNonNegativeFiniteInt(obj.starsCaught, 100_000)) {
    return { ok: false, error: 'Invalid starsCaught value.' };
  }
  if (!isNonNegativeFiniteInt(obj.gemsCaught, 100_000)) {
    return { ok: false, error: 'Invalid gemsCaught value.' };
  }
  if (!isNonNegativeFiniteInt(obj.crownsCaught, 100_000)) {
    return { ok: false, error: 'Invalid crownsCaught value.' };
  }
  if (!isNonNegativeFiniteInt(obj.powersCaught, 50_000)) {
    return { ok: false, error: 'Invalid powersCaught value.' };
  }
  if (!isNonNegativeFiniteInt(obj.bestCombo, 200_000)) {
    return { ok: false, error: 'Invalid bestCombo value.' };
  }
  if (
    typeof obj.difficulty !== 'string' ||
    !VALID_DIFFICULTIES.has(obj.difficulty)
  ) {
    return { ok: false, error: 'Invalid difficulty value.' };
  }
  if (
    typeof obj.durationSec !== 'number' ||
    !Number.isFinite(obj.durationSec) ||
    obj.durationSec < 0 ||
    obj.durationSec > 86_400
  ) {
    return { ok: false, error: 'Invalid durationSec value.' };
  }

  let playerCode: string | undefined;
  if (obj.playerCode !== undefined && obj.playerCode !== null) {
    if (
      typeof obj.playerCode !== 'string' ||
      !PLAYER_CODE_REGEX.test(obj.playerCode)
    ) {
      return { ok: false, error: 'Invalid playerCode format.' };
    }
    playerCode = obj.playerCode;
  }

  return {
    ok: true,
    data: {
      score: obj.score,
      level: obj.level,
      starsCaught: obj.starsCaught,
      gemsCaught: obj.gemsCaught,
      crownsCaught: obj.crownsCaught,
      powersCaught: obj.powersCaught,
      bestCombo: obj.bestCombo,
      difficulty: obj.difficulty as ServerDifficulty,
      durationSec: obj.durationSec,
      playerCode,
    },
  };
}

export function validateGameRun(
  input: ScoreValidationInput
): ScoreValidationResult {
  const reasons: string[] = [];
  const goodDrops =
    input.starsCaught + input.gemsCaught + input.crownsCaught;

  const minDropsForLevel = getMinimumGoodDropsForStage(input.level);
  if (goodDrops < minDropsForLevel) {
    reasons.push(
      `Stage ${input.level} requires at least ${minDropsForLevel} good drops.`
    );
  }

  if (input.bestCombo > goodDrops) {
    reasons.push('Best combo cannot exceed total good drops.');
  }

  // Max multiplier in engine is 4x; stars=10, gems=25, crowns=50; powers=30 or 50
  const maxTheoreticalScore =
    (input.starsCaught * 10 +
      input.gemsCaught * 25 +
      input.crownsCaught * 50) *
      4 +
    input.powersCaught * 50;

  if (input.score > maxTheoreticalScore) {
    reasons.push('Score exceeds maximum theoretical drop total.');
  }

  // Minimum time check (at ~6 items/sec max even during 5s bonus star rain)
  const minExpectedSec = Math.max(0, (goodDrops - 12) / 6);
  if (goodDrops > 20 && input.durationSec < minExpectedSec) {
    reasons.push('Run duration is shorter than physically possible.');
  }

  const issuedAt = new Date().toISOString();
  const valid = reasons.length === 0;

  let signature: string | null = null;
  if (valid) {
    const secret = getSigningSecret();
    const canonical = [
      input.playerCode ?? 'GUEST',
      input.score,
      input.level,
      goodDrops,
      input.bestCombo,
      input.difficulty,
      issuedAt,
    ].join('|');
    signature = crypto
      .createHmac('sha256', secret)
      .update(canonical)
      .digest('hex');
  }

  return {
    valid,
    reasons,
    normalizedScore: Math.min(input.score, maxTheoreticalScore),
    normalizedLevel: input.level,
    goodDrops,
    maxTheoreticalScore,
    signature,
    issuedAt,
  };
}
