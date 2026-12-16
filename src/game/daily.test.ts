import { describe, expect, it } from 'vitest';
import {
  buildDailyShareSummary,
  createSeededRng,
  getDailyChallenge,
  getDailyDraftSeed,
} from './daily';
import { createStageState, detonateHazardsAndRunBossEffects, rollAugmentChoices } from './engine';
import { createDefaultMetaProgress, recordDailyAttempt, recordDailyClear } from './storage';

describe('Daily Raid (Daily Seed) determinism & storage', () => {
  it('generates identical daily config and draft choices for the same date seed', () => {
    const configA = getDailyChallenge('2026-12-17');
    const configB = getDailyChallenge('2026-12-17');
    expect(configA).toEqual(configB);

    const rngA = createSeededRng(getDailyDraftSeed('2026-12-17', 0, 0));
    const rngB = createSeededRng(getDailyDraftSeed('2026-12-17', 0, 0));
    const draftA = rollAugmentChoices([configA.starterAugment], 0, configA.affixes.length, rngA);
    const draftB = rollAugmentChoices([configB.starterAugment], 0, configB.affixes.length, rngB);
    expect(draftA).toEqual(draftB);
    expect(draftA).toHaveLength(3);
  });

  it('produces deterministic boss hazard placements when dailyDateKey is set', () => {
    const stateA = createStageState('alliance', 0, ['blink'], 0, {
      dailyDateKey: '2026-12-17',
      customAffixes: ['volcanic'],
    });
    const stateB = createStageState('alliance', 0, ['blink'], 0, {
      dailyDateKey: '2026-12-17',
      customAffixes: ['volcanic'],
    });
    stateA.turn = 'boss';
    stateA.turnNumber = 3;
    stateB.turn = 'boss';
    stateB.turnNumber = 3;

    const afterA = detonateHazardsAndRunBossEffects(stateA, null);
    const afterB = detonateHazardsAndRunBossEffects(stateB, null);
    expect(afterA.hazards).toEqual(afterB.hazards);
    expect(afterA.hazards.length).toBeGreaterThanOrEqual(2);
  });

  it('records daily attempts, clears, best turns, and builds shareable summary', () => {
    let meta = createDefaultMetaProgress();
    meta = recordDailyAttempt(meta, '2026-12-17');
    meta = recordDailyClear(meta, {
      dateKey: '2026-12-17',
      totalTurns: 31,
      isTrueEnding: true,
    });
    expect(meta.dailyRecords['2026-12-17']).toEqual({
      dateKey: '2026-12-17',
      attempts: 1,
      cleared: true,
      trueEnding: true,
      bestTurns: 31,
    });

    const summary = buildDailyShareSummary({
      dateKey: '2026-12-17',
      factionName: '얼라이언스',
      clearedStage: 5,
      totalStages: 5,
      totalTurns: 31,
      isTrueEnding: true,
      affixNames: ['폭군', '화산'],
    });
    expect(summary).toContain('2026-12-17');
    expect(summary).toContain('31턴');
    expect(summary).toContain('폭군 · 화산');
  });
});
