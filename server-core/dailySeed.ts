import { assertServerRuntime } from './config';
import { ServerDailyChallenge, ServerSeasonWindow } from './types';

const DAILY_MISSION_POOL: ReadonlyArray<{
  id: string;
  title: string;
  target: number;
  kind: 'score' | 'goodDrops' | 'combo' | 'powers' | 'stage';
}> = [
  { id: 'score_250', title: 'Score 250+ in one game', target: 250, kind: 'score' },
  { id: 'score_600', title: 'Score 600+ in one game', target: 600, kind: 'score' },
  { id: 'drops_25', title: 'Catch 25 Good Drops today', target: 25, kind: 'goodDrops' },
  { id: 'drops_60', title: 'Catch 60 Good Drops today', target: 60, kind: 'goodDrops' },
  { id: 'combo_12', title: 'Reach a 12x Combo', target: 12, kind: 'combo' },
  { id: 'combo_20', title: 'Reach a 20x Combo', target: 20, kind: 'combo' },
  { id: 'powers_3', title: 'Catch 3 Wasif Powers today', target: 3, kind: 'powers' },
  { id: 'stage_4', title: 'Reach Stage 4 in a run', target: 4, kind: 'stage' },
  { id: 'stage_7', title: 'Reach Stage 7 in a run', target: 7, kind: 'stage' },
];

const THEME_HINTS = [
  'Midnight',
  'Aurora',
  'Sunset',
  'Arctic',
  'Galaxy',
] as const;

export function getServerSeasonWindow(now: Date = new Date()): ServerSeasonWindow {
  assertServerRuntime();
  const utcDay = now.getUTCDay(); // 0=Sun..6=Sat
  const daysSinceMonday = (utcDay + 6) % 7;

  const weekStart = new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() - daysSinceMonday,
      0,
      0,
      0,
      0
    )
  );
  const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
  const secondsRemaining = Math.max(
    0,
    Math.floor((weekEnd.getTime() - now.getTime()) / 1000)
  );

  const weekId = weekStart.toISOString().slice(0, 10);

  return {
    weekId: `WEEK-${weekId}`,
    weekStartIso: weekStart.toISOString(),
    weekEndIso: weekEnd.toISOString(),
    secondsRemaining,
  };
}

export function getServerDailyChallenge(
  now: Date = new Date()
): ServerDailyChallenge {
  assertServerRuntime();
  const dayKey = now.toISOString().slice(0, 10);
  let seed = 0;
  for (let i = 0; i < dayKey.length; i++) {
    seed = (seed * 31 + dayKey.charCodeAt(i)) >>> 0;
  }

  const picks: typeof DAILY_MISSION_POOL[number][] = [];
  const used = new Set<number>();
  let cursor = seed;
  while (picks.length < 3 && used.size < DAILY_MISSION_POOL.length) {
    const idx = cursor % DAILY_MISSION_POOL.length;
    if (!used.has(idx)) {
      used.add(idx);
      picks.push(DAILY_MISSION_POOL[idx]);
    }
    cursor = (cursor * 1664525 + 1013904223) >>> 0;
  }

  return {
    dayKey,
    serverTimeIso: now.toISOString(),
    season: getServerSeasonWindow(now),
    bonusMultiplier: now.getUTCDay() === 0 || now.getUTCDay() === 6 ? 1.5 : 1,
    featuredThemeHint: THEME_HINTS[seed % THEME_HINTS.length],
    missions: picks,
  };
}
