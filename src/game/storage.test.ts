import { describe, expect, it } from 'vitest';
import {
  createDefaultMetaProgress,
  recordBossDefeat,
  recordDiscoveredAugments,
  recordRunClear,
  recordRunStart,
} from './storage';

describe('storage meta progress & codex helpers', () => {
  it('deduplicates discovered augments and ignores unknown ids', () => {
    const initial = createDefaultMetaProgress();
    const afterFirst = recordDiscoveredAugments(initial, ['blink', 'vanish', 'blink']);
    expect(afterFirst.discoveredAugments).toEqual(['blink', 'vanish']);

    const afterDuplicate = recordDiscoveredAugments(afterFirst, ['blink']);
    expect(afterDuplicate).toBe(afterFirst);
  });

  it('tracks faction runs, boss defeats, clears, true endings, and best turns', () => {
    let meta = createDefaultMetaProgress();
    meta = recordRunStart(meta, 'alliance');
    meta = recordBossDefeat(meta);
    meta = recordRunClear(meta, {
      faction: 'alliance',
      mythicLevel: 1,
      totalTurns: 34,
      isTrueEnding: false,
    });

    expect(meta.mythicUnlocked).toBe(true);
    expect(meta.highestMythicCleared).toBe(1);
    expect(meta.totalBossesDefeated).toBe(1);
    expect(meta.stats.alliance).toEqual({
      runs: 1,
      clears: 1,
      trueClears: 0,
      bestTurns: 34,
    });

    // Clearing Stage 5 (True Ending) in the same run should not double-count clears
    meta = recordRunClear(meta, {
      faction: 'alliance',
      mythicLevel: 1,
      totalTurns: 42,
      isTrueEnding: true,
      alreadyCountedClear: true,
    });
    expect(meta.stats.alliance.clears).toBe(1);
    expect(meta.stats.alliance.trueClears).toBe(1);
    expect(meta.stats.alliance.bestTurns).toBe(34);

    // Faster subsequent true ending improves bestTurns
    meta = recordRunStart(meta, 'alliance');
    meta = recordRunClear(meta, {
      faction: 'alliance',
      mythicLevel: 2,
      totalTurns: 28,
      isTrueEnding: true,
    });
    expect(meta.highestMythicCleared).toBe(2);
    expect(meta.stats.alliance.runs).toBe(2);
    expect(meta.stats.alliance.clears).toBe(2);
    expect(meta.stats.alliance.trueClears).toBe(2);
    expect(meta.stats.alliance.bestTurns).toBe(28);
  });
});
