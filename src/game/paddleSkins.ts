export type PaddleSkinId =
  | 'amber_steel'
  | 'neon_gold'
  | 'emerald_prism'
  | 'cyber_cyan'
  | 'royal_ruby';

export interface PaddleSkinConfig {
  id: PaddleSkinId;
  name: string;
  bodyStops: [string, string];
  borderColor: string;
  trimColor: string;
  bumperColor: string;
  previewGradient: string;
  unlockStage: number;
  unlockScore: number;
}

export const PADDLE_SKINS: ReadonlyArray<PaddleSkinConfig> = [
  {
    id: 'amber_steel',
    name: 'Classic',
    bodyStops: ['#334155', '#1E293B'],
    borderColor: '#F59E0B',
    trimColor: 'rgba(245, 158, 11, 0.38)',
    bumperColor: '#FBBF24',
    previewGradient: 'linear-gradient(90deg, #334155 0%, #F59E0B 100%)',
    unlockStage: 1,
    unlockScore: 0,
  },
  {
    id: 'emerald_prism',
    name: 'Emerald',
    bodyStops: ['#065F46', '#064E3B'],
    borderColor: '#34D399',
    trimColor: 'rgba(52, 211, 153, 0.45)',
    bumperColor: '#6EE7B7',
    previewGradient: 'linear-gradient(90deg, #065F46 0%, #34D399 100%)',
    unlockStage: 2,
    unlockScore: 80,
  },
  {
    id: 'cyber_cyan',
    name: 'Cyber',
    bodyStops: ['#0C4A6E', '#082F49'],
    borderColor: '#38BDF8',
    trimColor: 'rgba(56, 189, 248, 0.45)',
    bumperColor: '#7DD3FC',
    previewGradient: 'linear-gradient(90deg, #0C4A6E 0%, #38BDF8 100%)',
    unlockStage: 4,
    unlockScore: 220,
  },
  {
    id: 'neon_gold',
    name: 'Neon Gold',
    bodyStops: ['#78350F', '#451A03'],
    borderColor: '#FDE047',
    trimColor: 'rgba(253, 224, 71, 0.5)',
    bumperColor: '#FEF08A',
    previewGradient: 'linear-gradient(90deg, #B45309 0%, #FDE047 100%)',
    unlockStage: 7,
    unlockScore: 500,
  },
  {
    id: 'royal_ruby',
    name: 'Royal',
    bodyStops: ['#701A75', '#4A044E'],
    borderColor: '#F472B6',
    trimColor: 'rgba(244, 114, 182, 0.48)',
    bumperColor: '#FBCFE8',
    previewGradient: 'linear-gradient(90deg, #701A75 0%, #F472B6 100%)',
    unlockStage: 12,
    unlockScore: 1000,
  },
];

const SKIN_STORAGE_KEY = 'wasif_game_paddle_skin_v1';

export function getPaddleSkin(id: PaddleSkinId | undefined): PaddleSkinConfig {
  return PADDLE_SKINS.find((s) => s.id === id) ?? PADDLE_SKINS[0];
}

export function isPaddleSkinUnlocked(
  skin: PaddleSkinConfig,
  highestStage: number,
  bestScore: number
): boolean {
  return highestStage >= skin.unlockStage || bestScore >= skin.unlockScore;
}

export function loadSelectedPaddleSkin(): PaddleSkinId {
  try {
    const raw = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (raw && PADDLE_SKINS.some((s) => s.id === raw)) {
      return raw as PaddleSkinId;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'amber_steel';
}

export function saveSelectedPaddleSkin(skinId: PaddleSkinId): void {
  try {
    window.localStorage.setItem(SKIN_STORAGE_KEY, skinId);
  } catch {
    // Ignore storage quota errors
  }
}
