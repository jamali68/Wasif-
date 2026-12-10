import { RunStats } from './types';

export type MissionMetric =
  | 'stars'
  | 'gems'
  | 'crowns'
  | 'combo'
  | 'stage'
  | 'score'
  | 'powers';

export interface DailyMissionDef {
  id: string;
  title: string;
  metric: MissionMetric;
  target: number;
  mode: 'sum' | 'max';
}

export interface DailyProgressSnapshot {
  stars: number;
  gems: number;
  crowns: number;
  combo: number;
  stage: number;
  score: number;
  powers: number;
}

export interface DailyMissionView extends DailyMissionDef {
  current: number;
  completed: boolean;
}

export interface StreakBadgeInfo {
  label: string;
  tier: 'starter' | 'flame' | 'warrior' | 'master' | 'legend';
}

interface StoredDailyState {
  date: string;
  progress: DailyProgressSnapshot;
  completedIds: string[];
  streakCount: number;
  lastActiveDate: string | null;
}

const DAILY_STORAGE_KEY = 'wasif_game_daily_missions_v1';

const MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'm_stars_20',
    title: 'Catch 20 Golden Stars',
    metric: 'stars',
    target: 20,
    mode: 'sum',
  },
  {
    id: 'm_gems_8',
    title: 'Catch 8 Emerald Gems',
    metric: 'gems',
    target: 8,
    mode: 'sum',
  },
  {
    id: 'm_combo_10',
    title: 'Reach a 10x Combo',
    metric: 'combo',
    target: 10,
    mode: 'max',
  },
  {
    id: 'm_stage_3',
    title: 'Reach Stage 3',
    metric: 'stage',
    target: 3,
    mode: 'max',
  },
  {
    id: 'm_score_350',
    title: 'Score 350+ in One Run',
    metric: 'score',
    target: 350,
    mode: 'max',
  },
  {
    id: 'm_crown_1',
    title: 'Catch a Solar Crown',
    metric: 'crowns',
    target: 1,
    mode: 'sum',
  },
  {
    id: 'm_power_1',
    title: 'Activate Any Wasif Power',
    metric: 'powers',
    target: 1,
    mode: 'sum',
  },
];

function emptyProgress(): DailyProgressSnapshot {
  return {
    stars: 0,
    gems: 0,
    crowns: 0,
    combo: 0,
    stage: 0,
    score: 0,
    powers: 0,
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() - 1);
  return getLocalDateKey(dt);
}

export function getDailyMissionsForDate(dateKey: string): DailyMissionDef[] {
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const pool = [...MISSION_POOL];
  const picked: DailyMissionDef[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = (seed + i * 5) % pool.length;
    picked.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return picked;
}

export function getStreakBadge(streakCount: number): StreakBadgeInfo {
  if (streakCount >= 30) {
    return { label: '30-Day Legend', tier: 'legend' };
  }
  if (streakCount >= 14) {
    return { label: '14-Day Master', tier: 'master' };
  }
  if (streakCount >= 7) {
    return { label: '7-Day Warrior', tier: 'warrior' };
  }
  if (streakCount >= 3) {
    return { label: '3-Day Flame', tier: 'flame' };
  }
  return { label: 'Daily Starter', tier: 'starter' };
}

function readStoredState(today: string): StoredDailyState {
  const fallback: StoredDailyState = {
    date: today,
    progress: emptyProgress(),
    completedIds: [],
    streakCount: 0,
    lastActiveDate: null,
  };

  try {
    const raw = window.localStorage.getItem(DAILY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredDailyState>;
    const yesterday = getPreviousDateKey(today);
    const savedLast =
      typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : null;
    const savedStreak =
      typeof parsed.streakCount === 'number' && parsed.streakCount >= 0
        ? Math.floor(parsed.streakCount)
        : 0;
    const validStreak =
      savedLast === today || savedLast === yesterday ? savedStreak : 0;

    if (parsed.date === today && parsed.progress) {
      return {
        date: today,
        progress: {
          stars: Number(parsed.progress.stars) || 0,
          gems: Number(parsed.progress.gems) || 0,
          crowns: Number(parsed.progress.crowns) || 0,
          combo: Number(parsed.progress.combo) || 0,
          stage: Number(parsed.progress.stage) || 0,
          score: Number(parsed.progress.score) || 0,
          powers: Number(parsed.progress.powers) || 0,
        },
        completedIds: Array.isArray(parsed.completedIds)
          ? parsed.completedIds.filter((id): id is string => typeof id === 'string')
          : [],
        streakCount: validStreak,
        lastActiveDate: savedLast,
      };
    }

    return {
      date: today,
      progress: emptyProgress(),
      completedIds: [],
      streakCount: validStreak,
      lastActiveDate: savedLast,
    };
  } catch {
    return fallback;
  }
}

function saveStoredState(state: StoredDailyState): void {
  try {
    window.localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode issues
  }
}

export interface DailyStateSummary {
  date: string;
  missions: DailyMissionView[];
  streakCount: number;
  streakBadge: StreakBadgeInfo;
  completedCount: number;
}

function buildSummary(state: StoredDailyState): DailyStateSummary {
  const defs = getDailyMissionsForDate(state.date);
  const missions: DailyMissionView[] = defs.map((def) => {
    const rawVal = state.progress[def.metric];
    const current = Math.min(def.target, rawVal);
    const completed =
      state.completedIds.includes(def.id) || rawVal >= def.target;
    return {
      ...def,
      current,
      completed,
    };
  });
  const completedCount = missions.filter((m) => m.completed).length;
  return {
    date: state.date,
    missions,
    streakCount: state.streakCount,
    streakBadge: getStreakBadge(state.streakCount),
    completedCount,
  };
}

export function loadDailyState(): DailyStateSummary {
  const today = getLocalDateKey();
  const state = readStoredState(today);
  return buildSummary(state);
}

export function recordRunDailyProgress(
  runStats: RunStats,
  runScore: number,
  runStage: number
): { summary: DailyStateSummary; newlyCompleted: DailyMissionDef[] } {
  const today = getLocalDateKey();
  const yesterday = getPreviousDateKey(today);
  const state = readStoredState(today);

  const nextProgress: DailyProgressSnapshot = {
    stars: state.progress.stars + runStats.starsCaught,
    gems: state.progress.gems + runStats.gemsCaught,
    crowns: state.progress.crowns + runStats.crownsCaught,
    powers: state.progress.powers + runStats.powersCaught,
    combo: Math.max(state.progress.combo, runStats.bestCombo),
    stage: Math.max(state.progress.stage, runStage),
    score: Math.max(state.progress.score, runScore),
  };

  const defs = getDailyMissionsForDate(today);
  const completedSet = new Set(state.completedIds);
  const newlyCompleted: DailyMissionDef[] = [];

  for (const def of defs) {
    if (!completedSet.has(def.id) && nextProgress[def.metric] >= def.target) {
      completedSet.add(def.id);
      newlyCompleted.push(def);
    }
  }

  let nextStreak = state.streakCount;
  if (state.lastActiveDate !== today) {
    nextStreak = state.lastActiveDate === yesterday ? state.streakCount + 1 : 1;
  }

  const nextState: StoredDailyState = {
    date: today,
    progress: nextProgress,
    completedIds: Array.from(completedSet),
    streakCount: nextStreak,
    lastActiveDate: today,
  };

  saveStoredState(nextState);
  return {
    summary: buildSummary(nextState),
    newlyCompleted,
  };
}
