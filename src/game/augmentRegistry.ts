import { AugmentId, Coord, GameState, Piece, Side } from './types';

export interface AugmentHookHelpers {
  inBounds: (row: number, col: number) => boolean;
  getPieceAt: (pieces: Piece[], row: number, col: number) => Piece | undefined;
  findNearestEmptySquare: (
    pieces: Piece[],
    targetRow: number,
    targetCol: number,
    preferredRows: number[]
  ) => Coord | null;
  addLog: (state: GameState, text: string, tone?: GameState['logs'][number]['tone']) => void;
  addPing: (state: GameState, row: number, col: number, label: string, color: string) => void;
  strikeNonKingTarget: (state: GameState, target: Piece, reason: string, color: string) => void;
  grantBonusMove: (state: GameState, piece: Piece, logText: string, pingColor?: string) => void;
}

export interface MoveHookContext {
  from: Coord;
  to: Coord;
  capturedDefender: boolean;
}

export interface AugmentPlugin {
  id: AugmentId;
  /** Runs once when a stage battle is initialized. */
  onBattleStart?: (state: GameState, helpers: AugmentHookHelpers) => void;
  /** Adds extra legal destination squares for a player piece. */
  getExtraMoves?: (
    state: GameState,
    piece: Piece,
    pushMove: (row: number, col: number) => void,
    helpers: AugmentHookHelpers
  ) => void;
  /** Overrides player pawn promotion row (default 0). */
  getPromotionRow?: (state: GameState, piece: Piece) => number | undefined;
  /** Runs after a player piece completes a move (capture or non-capture). */
  onMove?: (
    state: GameState,
    piece: Piece,
    ctx: MoveHookContext,
    helpers: AugmentHookHelpers
  ) => void;
  /** Runs after a player piece captures an enemy piece. */
  onCapture?: (
    state: GameState,
    piece: Piece,
    ctx: MoveHookContext,
    helpers: AugmentHookHelpers
  ) => void;
  /** Runs when any non-king piece is destroyed. */
  onPieceDestroyed?: (
    state: GameState,
    victim: Piece,
    killerSide: Side,
    helpers: AugmentHookHelpers
  ) => void;
  /** Runs at the start of every player turn (Turn 2+). */
  onTurnStart?: (state: GameState, helpers: AugmentHookHelpers) => void;
}

const ORTHO_DIRS: Array<[number, number]> = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

const ALL_DIRS: Array<[number, number]> = [
  ...ORTHO_DIRS,
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];

export const AUGMENT_REGISTRY: Record<AugmentId, AugmentPlugin> = {
  blink: {
    id: 'blink',
    getExtraMoves: (_state, piece, pushMove, helpers) => {
      if (piece.type !== 'queen') return;
      for (const [dr, dc] of ALL_DIRS) {
        for (let step = 1; step <= 4; step++) {
          const nr = piece.row + dr * step;
          const nc = piece.col + dc * step;
          if (!helpers.inBounds(nr, nc)) break;
          pushMove(nr, nc);
        }
      }
    },
  },

  charge: {
    id: 'charge',
    getExtraMoves: (state, piece, pushMove, helpers) => {
      if (piece.type !== 'pawn' || !piece.hasMoved) return;
      const r1 = piece.row - 1;
      const r2 = piece.row - 2;
      if (
        helpers.inBounds(r1, piece.col) &&
        helpers.inBounds(r2, piece.col) &&
        !helpers.getPieceAt(state.pieces, r1, piece.col) &&
        !helpers.getPieceAt(state.pieces, r2, piece.col)
      ) {
        pushMove(r2, piece.col);
      }
    },
  },

  shadowstep: {
    id: 'shadowstep',
    onCapture: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'knight' || piece.bonusMoveUsed) return;
      helpers.grantBonusMove(
        state,
        piece,
        '그림자 밟기 발동! 나이트가 1회 추가 이동할 수 있습니다!'
      );
    },
  },

  iron_will: {
    id: 'iron_will',
    onBattleStart: (state) => {
      for (const p of state.pieces) {
        if (p.side === 'player' && p.type === 'pawn' && p.col >= 2 && p.col <= 5) {
          p.hasShield = true;
        }
      }
    },
  },

  divine_shield: {
    id: 'divine_shield',
    onBattleStart: (state) => {
      for (const p of state.pieces) {
        if (p.side === 'player' && (p.type === 'rook' || p.type === 'bishop')) {
          p.hasShield = true;
        }
      }
    },
  },

  power_word_shield: {
    id: 'power_word_shield',
    onBattleStart: (state) => {
      const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
      if (king) king.hasShield = true;
    },
  },

  frost_nova: {
    id: 'frost_nova',
    onMove: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'bishop') return;
      let frozenCount = 0;
      for (const enemy of state.pieces) {
        if (
          enemy.side === 'boss' &&
          enemy.type !== 'king' &&
          Math.abs(enemy.row - piece.row) <= 1 &&
          Math.abs(enemy.col - piece.col) <= 1
        ) {
          enemy.frozenTurns = Math.max(enemy.frozenTurns, 1);
          frozenCount += 1;
          helpers.addPing(state, enemy.row, enemy.col, '빙결!', '#3ec5ff');
        }
      }
      if (frozenCount > 0) {
        helpers.addLog(
          state,
          `얼음 회오리! 인접한 적 ${frozenCount}기를 1턴간 빙결시켰습니다.`,
          'augment'
        );
      }
    },
  },

  cleave: {
    id: 'cleave',
    onCapture: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'rook') return;
      const adj = state.pieces.find(
        (e) =>
          e.side === 'boss' &&
          e.type !== 'king' &&
          Math.abs(e.row - piece.row) + Math.abs(e.col - piece.col) === 1
      );
      if (adj) {
        helpers.strikeNonKingTarget(state, adj, '회전베기', '#ff9624');
      }
    },
  },

  soulstone: {
    id: 'soulstone',
    onPieceDestroyed: (state, victim, _killerSide, helpers) => {
      if (victim.side !== 'player' || victim.type !== 'queen' || state.soulstoneUsed) return;
      const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
      const spawn = helpers.findNearestEmptySquare(
        state.pieces,
        king ? king.row : 7,
        king ? king.col : 4,
        [7, 6, 5]
      );
      if (spawn) {
        state.soulstoneUsed = true;
        state.pieces.push({
          id: `p_${state.nextPieceUid++}`,
          type: 'queen',
          side: 'player',
          row: spawn.row,
          col: spawn.col,
          hasShield: false,
          frozenTurns: 0,
          hasMoved: true,
        });
        helpers.addLog(state, '영혼석 발동! 아군 퀸이 즉시 부활했습니다!', 'augment');
        helpers.addPing(state, spawn.row, spawn.col, '영혼석 부활!', '#c26dff');
      }
    },
  },

  call_to_arms: {
    id: 'call_to_arms',
    onTurnStart: (state, helpers) => {
      if (state.turnNumber % 3 !== 0) return;
      const spawn = helpers.findNearestEmptySquare(state.pieces, 6, 3, [6, 7, 5]);
      if (spawn) {
        state.pieces.push({
          id: `p_${state.nextPieceUid++}`,
          type: 'pawn',
          side: 'player',
          row: spawn.row,
          col: spawn.col,
          hasShield: false,
          frozenTurns: 0,
          hasMoved: false,
        });
        helpers.addLog(
          state,
          '신병 소집: 아군 진영에 지원 보병(폰) 1기가 합류했습니다!',
          'augment'
        );
        helpers.addPing(state, spawn.row, spawn.col, '지원군 합류', '#f3d27a');
      }
    },
  },

  echo_frostmourne: {
    id: 'echo_frostmourne',
    onPieceDestroyed: (state, victim, killerSide, helpers) => {
      if (killerSide !== 'player' || victim.side !== 'boss') return;
      if (state.killsCount % 2 !== 0) return;
      const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
      const spawn = helpers.findNearestEmptySquare(
        state.pieces,
        king ? king.row : 6,
        king ? king.col : 4,
        [6, 7, 5, 4]
      );
      if (spawn) {
        state.pieces.push({
          id: `p_${state.nextPieceUid++}`,
          type: 'pawn',
          side: 'player',
          row: spawn.row,
          col: spawn.col,
          hasShield: false,
          frozenTurns: 0,
          hasMoved: false,
        });
        helpers.addLog(
          state,
          '서리한의 메아리: 쓰러진 적의 영혼으로 아군 폰을 소환했습니다!',
          'augment'
        );
        helpers.addPing(state, spawn.row, spawn.col, '언데드 소환', '#3ec5ff');
      }
    },
  },

  arcane_intellect: {
    id: 'arcane_intellect',
    getExtraMoves: (_state, piece, pushMove) => {
      if (piece.type !== 'bishop') return;
      for (const [dr, dc] of ORTHO_DIRS) {
        pushMove(piece.row + dr, piece.col + dc);
      }
    },
  },

  marked_for_death: {
    id: 'marked_for_death',
    getExtraMoves: (state, piece, pushMove, helpers) => {
      if (piece.type !== 'pawn') return;
      const r1 = piece.row - 1;
      if (!helpers.inBounds(r1, piece.col)) return;
      const front = helpers.getPieceAt(state.pieces, r1, piece.col);
      if (front && front.side !== piece.side) {
        pushMove(r1, piece.col);
      }
    },
  },

  windfury: {
    id: 'windfury',
    onCapture: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'queen' || piece.bonusMoveUsed) return;
      helpers.grantBonusMove(
        state,
        piece,
        '바람의 격노 발동! 퀸이 1회 추가 이동할 수 있습니다!'
      );
    },
  },

  ascension: {
    id: 'ascension',
    getPromotionRow: (_state, piece) => (piece.type === 'pawn' ? 2 : undefined),
  },

  sulfuras: {
    id: 'sulfuras',
    onMove: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'rook') return;
      const targets = state.pieces.filter(
        (e) =>
          e.side === 'boss' &&
          e.type !== 'king' &&
          Math.abs(e.row - piece.row) + Math.abs(e.col - piece.col) === 1
      );
      for (const t of targets) {
        const live = state.pieces.find((p) => p.id === t.id);
        if (live) {
          helpers.strikeNonKingTarget(state, live, '설퍼라스의 불길', '#ff5722');
        }
      }
    },
  },

  warglaives: {
    id: 'warglaives',
    onBattleStart: (state) => {
      const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
      if (king) king.hasShield = true;
    },
    getExtraMoves: (state, piece, pushMove, helpers) => {
      if (piece.type !== 'king') return;
      for (const [dr, dc] of ALL_DIRS) {
        const r1 = piece.row + dr;
        const c1 = piece.col + dc;
        if (!helpers.inBounds(r1, c1)) continue;
        if (helpers.getPieceAt(state.pieces, r1, c1)) continue;
        const r2 = piece.row + dr * 2;
        const c2 = piece.col + dc * 2;
        if (helpers.inBounds(r2, c2)) {
          pushMove(r2, c2);
        }
      }
    },
  },

  time_warp: {
    id: 'time_warp',
    // Active skill handled via activateTimeWarp()
  },

  titan_blessing: {
    id: 'titan_blessing',
    onBattleStart: (state, helpers) => {
      for (const p of state.pieces) {
        if (p.side === 'player' && p.type !== 'pawn') {
          p.hasShield = true;
        }
      }
      const spawn = helpers.findNearestEmptySquare(state.pieces, 5, 4, [5, 4]);
      if (spawn) {
        state.pieces.push({
          id: `p_${state.nextPieceUid++}`,
          type: 'knight',
          side: 'player',
          row: spawn.row,
          col: spawn.col,
          hasShield: true,
          frozenTurns: 0,
          hasMoved: false,
        });
      }
    },
  },

  vanish: {
    id: 'vanish',
    onCapture: (state, piece, _ctx, helpers) => {
      if (piece.type !== 'knight' || piece.hasShield) return;
      piece.hasShield = true;
      helpers.addLog(
        state,
        '소멸 발동! 적을 처치한 아군 나이트가 천상의 보호막을 획득했습니다.',
        'augment'
      );
      helpers.addPing(state, piece.row, piece.col, '소멸 보호막!', '#f4e04d');
    },
  },

  heroic_leap: {
    id: 'heroic_leap',
    getExtraMoves: (_state, piece, pushMove, helpers) => {
      if (piece.type !== 'rook') return;
      for (const [dr, dc] of ORTHO_DIRS) {
        const nr = piece.row + dr * 2;
        const nc = piece.col + dc * 2;
        if (helpers.inBounds(nr, nc)) {
          pushMove(nr, nc);
        }
      }
    },
  },

  lay_on_hands: {
    id: 'lay_on_hands',
    onTurnStart: (state, helpers) => {
      if (state.turnNumber % 4 !== 0) return;
      let blessed = 0;
      for (const p of state.pieces) {
        if (p.side === 'player' && (p.type === 'king' || p.type === 'queen') && !p.hasShield) {
          p.hasShield = true;
          blessed += 1;
          helpers.addPing(state, p.row, p.col, '신의 축복!', '#f3d27a');
        }
      }
      if (blessed > 0) {
        helpers.addLog(
          state,
          `신의 축복 발동! 아군 핵심 기물 ${blessed}기에게 천상의 보호막을 부여했습니다.`,
          'augment'
        );
      }
    },
  },
};

export function getOwnedAugmentPlugins(state: GameState): AugmentPlugin[] {
  const plugins: AugmentPlugin[] = [];
  for (const id of state.augments) {
    const plugin = AUGMENT_REGISTRY[id];
    if (plugin) plugins.push(plugin);
  }
  return plugins;
}
