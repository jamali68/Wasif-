import { Difficulty } from './types';

export interface ScoreRecord {
  id: string;
  playerName: string;
  score: number;
  stage: number;
  goodDrops: number;
  bestCombo: number;
  difficulty: Difficulty;
  playedAt: string;
}

const RECORDS_STORAGE_KEY = 'sky_drop_records_v1';
const MAX_STORED_RECORDS = 100;

export function loadRecords(): ScoreRecord[] {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ScoreRecord =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.playerName === 'string' &&
        typeof item.score === 'number' &&
        typeof item.playedAt === 'string'
    );
  } catch {
    return [];
  }
}

export function saveRecords(records: ScoreRecord[]): void {
  try {
    window.localStorage.setItem(
      RECORDS_STORAGE_KEY,
      JSON.stringify(records.slice(0, MAX_STORED_RECORDS))
    );
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function addScoreRecord(
  existing: ScoreRecord[],
  entry: Omit<ScoreRecord, 'id' | 'playedAt'>
): { updated: ScoreRecord[]; created: ScoreRecord } {
  const created: ScoreRecord = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    playedAt: new Date().toISOString(),
  };
  const updated = [created, ...existing].slice(0, MAX_STORED_RECORDS);
  saveRecords(updated);
  return { updated, created };
}

export function clearAllRecords(): ScoreRecord[] {
  try {
    window.localStorage.removeItem(RECORDS_STORAGE_KEY);
  } catch {
    // Ignore errors
  }
  return [];
}

export function getTopThreeRecords(records: ScoreRecord[]): ScoreRecord[] {
  return [...records]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.stage !== a.stage) return b.stage - a.stage;
      return new Date(b.playedAt).getTime() - new Date(a.playedAt).getTime();
    })
    .slice(0, 3);
}

export function getTopThreeRankMap(
  records: ScoreRecord[]
): Record<string, 1 | 2 | 3> {
  const top3 = getTopThreeRecords(records);
  const map: Record<string, 1 | 2 | 3> = {};
  top3.forEach((rec, idx) => {
    map[rec.id] = (idx + 1) as 1 | 2 | 3;
  });
  return map;
}

export function getPlayerBestScores(
  records: ScoreRecord[]
): Record<string, number> {
  const bests: Record<string, number> = {};
  for (const rec of records) {
    if (bests[rec.playerName] === undefined || rec.score > bests[rec.playerName]) {
      bests[rec.playerName] = rec.score;
    }
  }
  return bests;
}

export function formatPlayedAt(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Just now';
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}
