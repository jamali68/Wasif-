export const DEFAULT_PLAYERS: readonly string[] = [
  'Wasif',
  'Noor',
  'Mariam',
  'Zainab',
  'Ayesha',
  'Fatima',
  'Abdul Ghani',
  'Sha Zain',
  'Horain',
  'Imtiaz Ali',
];

export const LOCKED_PLAYERS: readonly string[] = ['Wasif', 'Imtiaz Ali'];

const PLAYERS_STORAGE_KEY = 'wasif_game_players_v1';
const PLAYER_INDEX_STORAGE_KEY = 'wasif_game_active_player_index_v1';

export function normalizePlayerName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 24);
}

export function isLockedPlayer(name: string): boolean {
  const lower = normalizePlayerName(name).toLowerCase();
  return LOCKED_PLAYERS.some((locked) => locked.toLowerCase() === lower);
}

export function ensureLockedPlayers(list: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of list) {
    const clean = normalizePlayerName(raw);
    if (!clean) continue;
    const lower = clean.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);

    const lockedMatch = LOCKED_PLAYERS.find(
      (locked) => locked.toLowerCase() === lower
    );
    result.push(lockedMatch ?? clean);
  }

  if (!seen.has('wasif')) {
    result.unshift('Wasif');
  }
  if (!seen.has('imtiaz ali')) {
    result.push('Imtiaz Ali');
  }

  return result;
}

export function loadPlayers(): string[] {
  try {
    const raw = window.localStorage.getItem(PLAYERS_STORAGE_KEY);
    if (!raw) return [...DEFAULT_PLAYERS];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [...DEFAULT_PLAYERS];
    const cleaned = parsed.filter(
      (item): item is string => typeof item === 'string'
    );
    return ensureLockedPlayers(cleaned);
  } catch {
    return [...DEFAULT_PLAYERS];
  }
}

export function savePlayers(players: string[]): void {
  try {
    const safeList = ensureLockedPlayers(players);
    window.localStorage.setItem(PLAYERS_STORAGE_KEY, JSON.stringify(safeList));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function loadActivePlayerIndex(playerCount: number): number {
  if (playerCount <= 0) return 0;
  try {
    const raw = window.localStorage.getItem(PLAYER_INDEX_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    if (Number.isFinite(parsed) && parsed >= 0 && parsed < playerCount) {
      return parsed;
    }
    return 0;
  } catch {
    return 0;
  }
}

export function saveActivePlayerIndex(index: number): void {
  try {
    window.localStorage.setItem(PLAYER_INDEX_STORAGE_KEY, String(index));
  } catch {
    // Ignore storage errors
  }
}
