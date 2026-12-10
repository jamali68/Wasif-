export type SkyThemeId =
  | 'midnight'
  | 'aurora'
  | 'royal_sunset'
  | 'arctic_frost'
  | 'galaxy_gold';

export interface SkyThemeConfig {
  id: SkyThemeId;
  name: string;
  skyStops: [string, string, string];
  horizonColor: string;
  auroraBandColor: string | null;
  starRgb: string;
  previewGradient: string;
  unlockStage: number;
  unlockScore: number;
}

export const SKY_THEMES: ReadonlyArray<SkyThemeConfig> = [
  {
    id: 'midnight',
    name: 'Midnight',
    skyStops: ['#091024', '#0F1B3A', '#17254C'],
    horizonColor: 'rgba(245, 158, 11, 0.13)',
    auroraBandColor: null,
    starRgb: '226, 232, 240',
    previewGradient: 'linear-gradient(135deg, #091024 0%, #17254C 100%)',
    unlockStage: 1,
    unlockScore: 0,
  },
  {
    id: 'aurora',
    name: 'Aurora',
    skyStops: ['#05131E', '#0A2738', '#10444C'],
    horizonColor: 'rgba(16, 185, 129, 0.18)',
    auroraBandColor: 'rgba(52, 211, 153, 0.08)',
    starRgb: '167, 243, 208',
    previewGradient: 'linear-gradient(135deg, #05131E 0%, #10B981 100%)',
    unlockStage: 1,
    unlockScore: 0,
  },
  {
    id: 'royal_sunset',
    name: 'Sunset',
    skyStops: ['#160B28', '#2C1440', '#4A1E3D'],
    horizonColor: 'rgba(251, 146, 60, 0.2)',
    auroraBandColor: 'rgba(244, 114, 182, 0.07)',
    starRgb: '254, 215, 170',
    previewGradient: 'linear-gradient(135deg, #160B28 0%, #F97316 100%)',
    unlockStage: 3,
    unlockScore: 150,
  },
  {
    id: 'arctic_frost',
    name: 'Arctic',
    skyStops: ['#051226', '#0C254A', '#163D6E'],
    horizonColor: 'rgba(56, 189, 248, 0.2)',
    auroraBandColor: 'rgba(125, 211, 252, 0.08)',
    starRgb: '186, 230, 253',
    previewGradient: 'linear-gradient(135deg, #051226 0%, #38BDF8 100%)',
    unlockStage: 6,
    unlockScore: 400,
  },
  {
    id: 'galaxy_gold',
    name: 'Galaxy',
    skyStops: ['#0B071C', '#1D1040', '#2E1354'],
    horizonColor: 'rgba(232, 121, 249, 0.18)',
    auroraBandColor: 'rgba(251, 191, 36, 0.07)',
    starRgb: '245, 208, 254',
    previewGradient: 'linear-gradient(135deg, #1D1040 0%, #E879F9 60%, #FBBF24 100%)',
    unlockStage: 10,
    unlockScore: 800,
  },
];

const THEME_STORAGE_KEY = 'wasif_game_sky_theme_v1';
const HIGHEST_STAGE_STORAGE_KEY = 'wasif_game_highest_stage_v1';

export function getSkyTheme(id: SkyThemeId | undefined): SkyThemeConfig {
  return SKY_THEMES.find((t) => t.id === id) ?? SKY_THEMES[0];
}

export function isSkyThemeUnlocked(
  theme: SkyThemeConfig,
  highestStage: number,
  bestScore: number
): boolean {
  return highestStage >= theme.unlockStage || bestScore >= theme.unlockScore;
}

export function loadSelectedSkyTheme(): SkyThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (raw && SKY_THEMES.some((t) => t.id === raw)) {
      return raw as SkyThemeId;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'midnight';
}

export function saveSelectedSkyTheme(themeId: SkyThemeId): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, themeId);
  } catch {
    // Ignore storage quota errors
  }
}

export function loadHighestStage(): number {
  try {
    const raw = window.localStorage.getItem(HIGHEST_STAGE_STORAGE_KEY);
    const parsed = raw ? parseInt(raw, 10) : 1;
    return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
  } catch {
    return 1;
  }
}

export function saveHighestStage(stage: number): number {
  const prev = loadHighestStage();
  const next = Math.max(prev, Math.floor(stage));
  try {
    window.localStorage.setItem(HIGHEST_STAGE_STORAGE_KEY, String(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}
