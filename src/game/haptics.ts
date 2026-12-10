const HAPTICS_STORAGE_KEY = 'wasif_game_haptics_v1';

export function loadHapticsEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(HAPTICS_STORAGE_KEY);
    if (raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveHapticsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(HAPTICS_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors
  }
}

export function triggerHaptic(
  enabled: boolean,
  pattern: number | number[]
): void {
  if (
    !enabled ||
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function'
  ) {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore browsers blocking vibrate before user gesture
  }
}
