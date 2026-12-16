export type Side = 'player' | 'boss';

export type FactionId = 'alliance' | 'horde';

export type PieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

export type Rarity = 'uncommon' | 'rare' | 'epic' | 'legendary';

export type SynergyClassId = 'mage' | 'warrior' | 'paladin' | 'rogue' | 'relic';

export type MythicAffixId = 'tyrannical' | 'volcanic' | 'fortified';

export type BossId = 'ragnaros' | 'illidan' | 'lich_king' | 'deathwing' | 'yogg_saron';

export type AugmentId =
  | 'blink'
  | 'charge'
  | 'shadowstep'
  | 'iron_will'
  | 'divine_shield'
  | 'power_word_shield'
  | 'frost_nova'
  | 'cleave'
  | 'soulstone'
  | 'call_to_arms'
  | 'echo_frostmourne'
  | 'arcane_intellect'
  | 'marked_for_death'
  | 'windfury'
  | 'ascension'
  | 'sulfuras'
  | 'warglaives'
  | 'time_warp'
  | 'titan_blessing'
  | 'vanish'
  | 'heroic_leap'
  | 'lay_on_hands';

export interface Coord {
  row: number;
  col: number;
}

export interface Piece {
  id: string;
  type: PieceType;
  side: Side;
  row: number;
  col: number;
  hasShield: boolean;
  frozenTurns: number;
  hasMoved: boolean;
  isBossKing?: boolean;
  bonusMoveUsed?: boolean;
}

export interface TileHazard {
  row: number;
  col: number;
  kind: 'magma' | 'cataclysm' | 'madness';
  turnsRemaining: number;
}

export interface CombatLogEntry {
  id: number;
  turn: number;
  text: string;
  tone: 'info' | 'player' | 'boss' | 'augment' | 'danger' | 'victory';
}

export interface EffectPing {
  id: number;
  row: number;
  col: number;
  label: string;
  color: string;
}

export interface MoveOption {
  to: Coord;
  isCapture: boolean;
  targetPieceId?: string;
}

export interface FactionInfo {
  id: FactionId;
  name: string;
  englishName: string;
  subtitle: string;
  color: string;
  accentColor: string;
  traitName: string;
  traitType: 'passive' | 'active';
  traitDescription: string;
  pieceNames: Record<PieceType, string>;
}

export interface BossPiecePlacement {
  type: PieceType;
  row: number;
  col: number;
  hasShield?: boolean;
}

export interface BossInfo {
  id: BossId;
  stage: number;
  isHidden?: boolean;
  name: string;
  title: string;
  raidZone: string;
  quote: string;
  themeColor: string;
  themeGlow: string;
  abilityName: string;
  abilityDescription: string;
  abilityInterval: number;
  pieces: BossPiecePlacement[];
}

export interface AugmentInfo {
  id: AugmentId;
  name: string;
  englishName: string;
  wowClass: string;
  synergyClass?: SynergyClassId;
  rarity: Rarity;
  description: string;
  shortTag: string;
  iconKey: string;
}

export interface ClassSynergyInfo {
  id: SynergyClassId;
  className: string;
  name: string;
  required: number;
  color: string;
  shortEffect: string;
  description: string;
}

export interface SynergyProgress {
  synergy: ClassSynergyInfo;
  count: number;
  active: boolean;
}

export interface MythicAffixInfo {
  id: MythicAffixId;
  name: string;
  englishName: string;
  color: string;
  shortEffect: string;
  description: string;
}

export interface GameState {
  stageIndex: number;
  bossId: BossId;
  faction: FactionId;
  mythicLevel: number;
  affixes: MythicAffixId[];
  dailyDateKey?: string;
  pieces: Piece[];
  hazards: TileHazard[];
  turn: Side;
  turnNumber: number;
  augments: AugmentId[];
  activePieceLockId: string | null;
  playerMovesRemaining: number;
  bloodlustUsed: boolean;
  timeWarpUsed: boolean;
  skipNextBossTurn: boolean;
  soulstoneUsed: boolean;
  killsCount: number;
  lastMove: { from: Coord; to: Coord; side: Side } | null;
  status: 'playing' | 'stage_victory' | 'run_victory' | 'defeat';
  logs: CombatLogEntry[];
  nextLogId: number;
  nextPieceUid: number;
  effectPings: EffectPing[];
}
