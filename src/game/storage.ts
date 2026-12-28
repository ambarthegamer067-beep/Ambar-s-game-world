import { SaveData } from './types';

const STORAGE_KEY = 'copperfall_save_v1';

const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  stageBestScores: {},
  unlockedStageIndex: 0,
  muted: false,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? parsed.bestScore : 0,
      stageBestScores:
        parsed.stageBestScores && typeof parsed.stageBestScores === 'object' ? parsed.stageBestScores : {},
      unlockedStageIndex:
        typeof parsed.unlockedStageIndex === 'number' && Number.isFinite(parsed.unlockedStageIndex)
          ? Math.max(0, Math.floor(parsed.unlockedStageIndex))
          : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}
