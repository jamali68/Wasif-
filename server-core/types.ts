export type ServerDifficulty = 'RELAXED' | 'STANDARD' | 'SWIFT';

export interface ScoreValidationInput {
  score: number;
  level: number;
  starsCaught: number;
  gemsCaught: number;
  crownsCaught: number;
  powersCaught: number;
  bestCombo: number;
  difficulty: ServerDifficulty;
  durationSec: number;
  playerCode?: string;
}

export interface ScoreValidationResult {
  valid: boolean;
  reasons: string[];
  normalizedScore: number;
  normalizedLevel: number;
  goodDrops: number;
  maxTheoreticalScore: number;
  signature: string | null;
  issuedAt: string;
}

export interface ServerSeasonWindow {
  weekId: string;
  weekStartIso: string;
  weekEndIso: string;
  secondsRemaining: number;
}

export interface ServerDailyChallenge {
  dayKey: string;
  serverTimeIso: string;
  season: ServerSeasonWindow;
  bonusMultiplier: number;
  featuredThemeHint: string;
  missions: Array<{
    id: string;
    title: string;
    target: number;
    kind: 'score' | 'goodDrops' | 'combo' | 'powers' | 'stage';
  }>;
}
