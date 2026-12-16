import { BOSSES } from './data';
import { AugmentId, FactionId, GameState } from './types';

export const STORAGE_KEY = 'wow-augment-chess-save-v1';
export const META_STORAGE_KEY = 'wow-augment-chess-meta-v1';

export interface MetaProgress {
  mythicUnlocked: boolean;
  highestMythicCleared: number;
}

export interface SavedRun {
  version: 1;
  phase: 'augment_draft' | 'battle';
  faction: FactionId;
  stageIndex: number;
  mythicLevel?: number;
  ownedAugments: AugmentId[];
  draftChoices: AugmentId[];
  rerollsLeft: number;
  gameState: GameState | null;
}

export function loadMetaProgress(): MetaProgress {
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return { mythicUnlocked: false, highestMythicCleared: 0 };
    const parsed = JSON.parse(raw) as Partial<MetaProgress>;
    return {
      mythicUnlocked: Boolean(parsed.mythicUnlocked),
      highestMythicCleared:
        typeof parsed.highestMythicCleared === 'number' && parsed.highestMythicCleared >= 0
          ? parsed.highestMythicCleared
          : 0,
    };
  } catch {
    return { mythicUnlocked: false, highestMythicCleared: 0 };
  }
}

export function saveMetaProgress(meta: MetaProgress): void {
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function saveRun(data: SavedRun): void {
  try {
    const sanitized: SavedRun = {
      ...data,
      gameState: data.gameState
        ? { ...data.gameState, effectPings: [] }
        : null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearSavedRun(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function loadRun(): SavedRun | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedRun>;

    if (parsed.version !== 1) {
      clearSavedRun();
      return null;
    }
    if (parsed.faction !== 'alliance' && parsed.faction !== 'horde') {
      clearSavedRun();
      return null;
    }
    if (
      typeof parsed.stageIndex !== 'number' ||
      parsed.stageIndex < 0 ||
      parsed.stageIndex >= BOSSES.length
    ) {
      clearSavedRun();
      return null;
    }
    if (parsed.phase !== 'augment_draft' && parsed.phase !== 'battle') {
      clearSavedRun();
      return null;
    }
    if (parsed.phase === 'battle' && !parsed.gameState) {
      clearSavedRun();
      return null;
    }

    return {
      version: 1,
      phase: parsed.phase,
      faction: parsed.faction,
      stageIndex: parsed.stageIndex,
      mythicLevel: typeof parsed.mythicLevel === 'number' && parsed.mythicLevel >= 0 ? parsed.mythicLevel : 0,
      ownedAugments: Array.isArray(parsed.ownedAugments) ? parsed.ownedAugments : [],
      draftChoices: Array.isArray(parsed.draftChoices) ? parsed.draftChoices : [],
      rerollsLeft: typeof parsed.rerollsLeft === 'number' ? parsed.rerollsLeft : 0,
      gameState: parsed.gameState ?? null,
    };
  } catch {
    clearSavedRun();
    return null;
  }
}
