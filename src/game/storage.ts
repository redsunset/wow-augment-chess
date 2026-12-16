import { AUGMENT_MAP, BOSSES } from './data';
import { AugmentId, FactionId, GameState } from './types';

export const STORAGE_KEY = 'wow-augment-chess-save-v1';
export const META_STORAGE_KEY = 'wow-augment-chess-meta-v1';

export interface FactionStats {
  runs: number;
  clears: number;
  trueClears: number;
  bestTurns: number | null;
}

export interface DailyRecord {
  dateKey: string;
  attempts: number;
  cleared: boolean;
  trueEnding: boolean;
  bestTurns: number | null;
}

export interface MetaProgress {
  mythicUnlocked: boolean;
  highestMythicCleared: number;
  discoveredAugments: AugmentId[];
  stats: Record<FactionId, FactionStats>;
  totalBossesDefeated: number;
  dailyRecords: Record<string, DailyRecord>;
}

export interface SavedRun {
  version: 1;
  phase: 'augment_draft' | 'battle';
  faction: FactionId;
  stageIndex: number;
  mythicLevel?: number;
  dailyDateKey?: string | null;
  draftRerollCount?: number;
  runTurnsSoFar?: number;
  ownedAugments: AugmentId[];
  draftChoices: AugmentId[];
  rerollsLeft: number;
  gameState: GameState | null;
}

function createEmptyFactionStats(): FactionStats {
  return {
    runs: 0,
    clears: 0,
    trueClears: 0,
    bestTurns: null,
  };
}

export function createDefaultMetaProgress(): MetaProgress {
  return {
    mythicUnlocked: false,
    highestMythicCleared: 0,
    discoveredAugments: [],
    stats: {
      alliance: createEmptyFactionStats(),
      horde: createEmptyFactionStats(),
    },
    totalBossesDefeated: 0,
    dailyRecords: {},
  };
}

function sanitizeFactionStats(raw?: Partial<FactionStats>): FactionStats {
  const runs = typeof raw?.runs === 'number' && raw.runs >= 0 ? Math.floor(raw.runs) : 0;
  const clears = typeof raw?.clears === 'number' && raw.clears >= 0 ? Math.floor(raw.clears) : 0;
  const trueClears =
    typeof raw?.trueClears === 'number' && raw.trueClears >= 0 ? Math.floor(raw.trueClears) : 0;
  const bestTurns =
    typeof raw?.bestTurns === 'number' && raw.bestTurns > 0 ? Math.floor(raw.bestTurns) : null;
  return { runs, clears, trueClears, bestTurns };
}

export function loadMetaProgress(): MetaProgress {
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return createDefaultMetaProgress();
    const parsed = JSON.parse(raw) as Partial<MetaProgress>;
    const rawDiscovered = Array.isArray(parsed.discoveredAugments)
      ? parsed.discoveredAugments
      : [];
    const discoveredAugments = Array.from(
      new Set(
        rawDiscovered.filter(
          (id): id is AugmentId => typeof id === 'string' && Boolean(AUGMENT_MAP[id])
        )
      )
    );
    const dailyRecords: Record<string, DailyRecord> = {};
    if (parsed.dailyRecords && typeof parsed.dailyRecords === 'object') {
      for (const [dateKey, rec] of Object.entries(parsed.dailyRecords)) {
        if (!rec || typeof rec !== 'object') continue;
        dailyRecords[dateKey] = {
          dateKey,
          attempts: typeof rec.attempts === 'number' && rec.attempts >= 0 ? Math.floor(rec.attempts) : 0,
          cleared: Boolean(rec.cleared),
          trueEnding: Boolean(rec.trueEnding),
          bestTurns: typeof rec.bestTurns === 'number' && rec.bestTurns > 0 ? Math.floor(rec.bestTurns) : null,
        };
      }
    }
    return {
      mythicUnlocked: Boolean(parsed.mythicUnlocked),
      highestMythicCleared:
        typeof parsed.highestMythicCleared === 'number' && parsed.highestMythicCleared >= 0
          ? Math.floor(parsed.highestMythicCleared)
          : 0,
      discoveredAugments,
      stats: {
        alliance: sanitizeFactionStats(parsed.stats?.alliance),
        horde: sanitizeFactionStats(parsed.stats?.horde),
      },
      totalBossesDefeated:
        typeof parsed.totalBossesDefeated === 'number' && parsed.totalBossesDefeated >= 0
          ? Math.floor(parsed.totalBossesDefeated)
          : 0,
      dailyRecords,
    };
  } catch {
    return createDefaultMetaProgress();
  }
}

export function saveMetaProgress(meta: MetaProgress): void {
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

export function recordDiscoveredAugments(
  meta: MetaProgress,
  augmentIds: AugmentId[]
): MetaProgress {
  if (augmentIds.length === 0) return meta;
  const existing = new Set(meta.discoveredAugments);
  let changed = false;
  for (const id of augmentIds) {
    if (AUGMENT_MAP[id] && !existing.has(id)) {
      existing.add(id);
      changed = true;
    }
  }
  if (!changed) return meta;
  return {
    ...meta,
    discoveredAugments: Array.from(existing),
  };
}

export function recordRunStart(meta: MetaProgress, faction: FactionId): MetaProgress {
  const prevStats = meta.stats[faction];
  return {
    ...meta,
    stats: {
      ...meta.stats,
      [faction]: {
        ...prevStats,
        runs: prevStats.runs + 1,
      },
    },
  };
}

export function recordBossDefeat(meta: MetaProgress): MetaProgress {
  return {
    ...meta,
    totalBossesDefeated: meta.totalBossesDefeated + 1,
  };
}

export function recordRunClear(
  meta: MetaProgress,
  params: {
    faction: FactionId;
    mythicLevel: number;
    totalTurns: number;
    isTrueEnding: boolean;
    alreadyCountedClear?: boolean;
  }
): MetaProgress {
  const { faction, mythicLevel, totalTurns, isTrueEnding, alreadyCountedClear } = params;
  const prevFaction = meta.stats[faction];
  const nextBestTurns =
    totalTurns > 0
      ? prevFaction.bestTurns === null
        ? totalTurns
        : Math.min(prevFaction.bestTurns, totalTurns)
      : prevFaction.bestTurns;

  return {
    ...meta,
    mythicUnlocked: true,
    highestMythicCleared:
      mythicLevel > 0
        ? Math.max(meta.highestMythicCleared, mythicLevel)
        : meta.highestMythicCleared,
    stats: {
      ...meta.stats,
      [faction]: {
        ...prevFaction,
        clears: alreadyCountedClear ? prevFaction.clears : prevFaction.clears + 1,
        trueClears: isTrueEnding ? prevFaction.trueClears + 1 : prevFaction.trueClears,
        bestTurns: isTrueEnding ? nextBestTurns : prevFaction.bestTurns ?? nextBestTurns,
      },
    },
  };
}

export function recordDailyAttempt(meta: MetaProgress, dateKey: string): MetaProgress {
  const prev = meta.dailyRecords[dateKey] ?? {
    dateKey,
    attempts: 0,
    cleared: false,
    trueEnding: false,
    bestTurns: null,
  };
  return {
    ...meta,
    dailyRecords: {
      ...meta.dailyRecords,
      [dateKey]: {
        ...prev,
        attempts: prev.attempts + 1,
      },
    },
  };
}

export function recordDailyClear(
  meta: MetaProgress,
  params: { dateKey: string; totalTurns: number; isTrueEnding: boolean }
): MetaProgress {
  const { dateKey, totalTurns, isTrueEnding } = params;
  const prev = meta.dailyRecords[dateKey] ?? {
    dateKey,
    attempts: 1,
    cleared: false,
    trueEnding: false,
    bestTurns: null,
  };
  const nextBestTurns =
    totalTurns > 0
      ? prev.bestTurns === null
        ? totalTurns
        : Math.min(prev.bestTurns, totalTurns)
      : prev.bestTurns;
  return {
    ...meta,
    dailyRecords: {
      ...meta.dailyRecords,
      [dateKey]: {
        ...prev,
        cleared: true,
        trueEnding: prev.trueEnding || isTrueEnding,
        bestTurns: isTrueEnding ? nextBestTurns : prev.bestTurns ?? nextBestTurns,
      },
    },
  };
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
      mythicLevel:
        typeof parsed.mythicLevel === 'number' && parsed.mythicLevel >= 0
          ? parsed.mythicLevel
          : 0,
      dailyDateKey: typeof parsed.dailyDateKey === 'string' ? parsed.dailyDateKey : null,
      draftRerollCount:
        typeof parsed.draftRerollCount === 'number' && parsed.draftRerollCount >= 0
          ? parsed.draftRerollCount
          : 0,
      runTurnsSoFar:
        typeof parsed.runTurnsSoFar === 'number' && parsed.runTurnsSoFar >= 0
          ? parsed.runTurnsSoFar
          : 0,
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
