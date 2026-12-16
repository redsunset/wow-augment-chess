import { AUGMENTS, MYTHIC_AFFIXES } from './data';
import { AugmentId, FactionId, MythicAffixId } from './types';

export interface DailyChallengeConfig {
  dateKey: string;
  seedLabel: string;
  faction: FactionId;
  affixes: MythicAffixId[];
  starterAugment: AugmentId;
  rerollsPerStage: number;
}

export function getTodayDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function hashSeed(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic PRNG (Mulberry32) returning numbers in [0, 1).
 */
export function createSeededRng(seedStr: string): () => number {
  let state = hashSeed(seedStr) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDailyDraftSeed(
  dateKey: string,
  stageIndex: number,
  rerollCount: number
): string {
  return `azeroth-gambit:daily:${dateKey}:draft:s${stageIndex}:r${rerollCount}`;
}

export function getDailyBattleSeed(
  dateKey: string,
  stageIndex: number,
  turnNumber: number
): string {
  return `azeroth-gambit:daily:${dateKey}:battle:s${stageIndex}:t${turnNumber}`;
}

export function getDailyChallenge(dateKey: string = getTodayDateKey()): DailyChallengeConfig {
  const rng = createSeededRng(`azeroth-gambit:daily-config:${dateKey}`);

  const faction: FactionId = rng() < 0.5 ? 'alliance' : 'horde';

  // Pick 1 or 2 affixes deterministically
  const affixPool = MYTHIC_AFFIXES.map((a) => a.id);
  const shuffledAffixes = [...affixPool];
  for (let i = shuffledAffixes.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffledAffixes[i], shuffledAffixes[j]] = [shuffledAffixes[j], shuffledAffixes[i]];
  }
  const affixCount = rng() < 0.55 ? 1 : 2;
  const affixes = shuffledAffixes.slice(0, affixCount);

  // Pick a starter uncommon/rare augment to give each day a distinct flavor
  const starterPool = AUGMENTS.filter((a) => a.rarity === 'uncommon' || a.rarity === 'rare');
  const starterAugment = starterPool[Math.floor(rng() * starterPool.length)].id;

  return {
    dateKey,
    seedLabel: `#${dateKey.replace(/-/g, '')}`,
    faction,
    affixes,
    starterAugment,
    rerollsPerStage: 1,
  };
}

export function buildDailyShareSummary(params: {
  dateKey: string;
  factionName: string;
  clearedStage: number;
  totalStages: number;
  totalTurns: number;
  isTrueEnding: boolean;
  affixNames: string[];
}): string {
  const badge = params.isTrueEnding
    ? '👑 진 엔딩 클리어'
    : params.clearedStage >= 4
      ? '🏆 레이드 클리어'
      : `⚔️ STAGE ${params.clearedStage}/${params.totalStages} 도달`;
  const affixText = params.affixNames.length > 0 ? params.affixNames.join(' · ') : '없음';
  return [
    `[아제로스 갬빗 일일 레이드 ${params.dateKey}]`,
    `${badge} | ${params.factionName} | 총 ${params.totalTurns}턴`,
    `어픽스: ${affixText}`,
  ].join('\n');
}
