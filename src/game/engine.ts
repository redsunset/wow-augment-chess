import {
  AUGMENT_MAP,
  AUGMENTS,
  BOSSES,
  CLASS_SYNERGIES,
  CLASS_SYNERGY_MAP,
  FACTIONS,
  getAffixesForMythicLevel,
  MYTHIC_AFFIX_MAP,
} from './data';
import {
  AugmentId,
  Coord,
  EffectPing,
  FactionId,
  GameState,
  MoveOption,
  MythicAffixId,
  Piece,
  PieceType,
  Rarity,
  Side,
  SynergyClassId,
  SynergyProgress,
} from './types';

export const BOARD_SIZE = 8;

export function inBounds(row: number, col: number): boolean {
  return row >= 0 && row < BOARD_SIZE && col >= 0 && col < BOARD_SIZE;
}

export function hasAugment(state: GameState, id: AugmentId): boolean {
  return state.augments.includes(id);
}

export function getSynergyProgress(augments: AugmentId[]): SynergyProgress[] {
  const counts = new Map<SynergyClassId, number>();
  for (const id of augments) {
    const sc = AUGMENT_MAP[id]?.synergyClass;
    if (sc) {
      counts.set(sc, (counts.get(sc) ?? 0) + 1);
    }
  }

  return CLASS_SYNERGIES.map((synergy) => {
    const count = counts.get(synergy.id) ?? 0;
    return {
      synergy,
      count,
      active: count >= synergy.required,
    };
  })
    .filter((entry) => entry.count > 0)
    .sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count);
}

export function hasSynergy(state: GameState, synergyId: SynergyClassId): boolean {
  const required = CLASS_SYNERGY_MAP[synergyId].required;
  let count = 0;
  for (const id of state.augments) {
    if (AUGMENT_MAP[id]?.synergyClass === synergyId) {
      count += 1;
      if (count >= required) return true;
    }
  }
  return false;
}

export function getPieceAt(pieces: Piece[], row: number, col: number): Piece | undefined {
  return pieces.find((p) => p.row === row && p.col === col);
}

function addLog(
  state: GameState,
  text: string,
  tone: GameState['logs'][number]['tone'] = 'info'
): void {
  state.logs = [
    { id: state.nextLogId++, turn: state.turnNumber, text, tone },
    ...state.logs,
  ].slice(0, 30);
}

function addPing(state: GameState, row: number, col: number, label: string, color: string): void {
  const ping: EffectPing = {
    id: state.nextLogId++,
    row,
    col,
    label,
    color,
  };
  state.effectPings = [...state.effectPings, ping];
}

export function hasAffix(state: GameState, affix: MythicAffixId): boolean {
  return (state.affixes ?? []).includes(affix);
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    mythicLevel: state.mythicLevel ?? 0,
    affixes: [...(state.affixes ?? [])],
    pieces: state.pieces.map((p) => ({ ...p })),
    hazards: state.hazards.map((h) => ({ ...h })),
    augments: [...state.augments],
    logs: [...state.logs],
    effectPings: [],
  };
}

function findNearestEmptySquare(pieces: Piece[], targetRow: number, targetCol: number, preferredRows: number[]): Coord | null {
  let best: Coord | null = null;
  let bestDist = Infinity;

  for (const row of preferredRows) {
    for (let col = 0; col < BOARD_SIZE; col++) {
      if (!getPieceAt(pieces, row, col)) {
        const dist = Math.abs(row - targetRow) + Math.abs(col - targetCol);
        if (dist < bestDist) {
          bestDist = dist;
          best = { row, col };
        }
      }
    }
  }
  return best;
}

export function createStageState(
  faction: FactionId,
  stageIndex: number,
  augments: AugmentId[],
  mythicLevel = 0
): GameState {
  const boss = BOSSES[stageIndex];
  const affixes = getAffixesForMythicLevel(mythicLevel);
  const pieces: Piece[] = [];
  let uid = 1;

  const backRank: PieceType[] = [
    'rook',
    'knight',
    'bishop',
    'queen',
    'king',
    'bishop',
    'knight',
    'rook',
  ];

  // Player back rank (row 7) & pawns (row 6)
  backRank.forEach((type, col) => {
    pieces.push({
      id: `p_${uid++}`,
      type,
      side: 'player',
      row: 7,
      col,
      hasShield: false,
      frozenTurns: 0,
      hasMoved: false,
    });
  });

  for (let col = 0; col < BOARD_SIZE; col++) {
    pieces.push({
      id: `p_${uid++}`,
      type: 'pawn',
      side: 'player',
      row: 6,
      col,
      hasShield: false,
      frozenTurns: 0,
      hasMoved: false,
    });
  }

  // Boss pieces
  for (const bp of boss.pieces) {
    pieces.push({
      id: `b_${uid++}`,
      type: bp.type,
      side: 'boss',
      row: bp.row,
      col: bp.col,
      hasShield: Boolean(bp.hasShield),
      frozenTurns: 0,
      hasMoved: false,
      isBossKing: bp.type === 'king',
    });
  }

  const state: GameState = {
    stageIndex,
    bossId: boss.id,
    faction,
    mythicLevel,
    affixes,
    pieces,
    hazards: [],
    turn: 'player',
    turnNumber: 1,
    augments: [...augments],
    activePieceLockId: null,
    playerMovesRemaining: 1,
    bloodlustUsed: false,
    timeWarpUsed: false,
    skipNextBossTurn: false,
    soulstoneUsed: false,
    killsCount: 0,
    lastMove: null,
    status: 'playing',
    logs: [],
    nextLogId: 1,
    nextPieceUid: uid,
    effectPings: [],
  };

  // Apply Alliance faction passive
  if (faction === 'alliance') {
    for (const p of state.pieces) {
      if (p.side === 'player' && (p.type === 'queen' || p.type === 'rook')) {
        p.hasShield = true;
      }
    }
  }

  // Apply start-of-combat augments
  if (hasAugment(state, 'iron_will')) {
    for (const p of state.pieces) {
      if (p.side === 'player' && p.type === 'pawn' && p.col >= 2 && p.col <= 5) {
        p.hasShield = true;
      }
    }
  }

  if (hasAugment(state, 'divine_shield')) {
    for (const p of state.pieces) {
      if (p.side === 'player' && (p.type === 'rook' || p.type === 'bishop')) {
        p.hasShield = true;
      }
    }
  }

  if (hasAugment(state, 'power_word_shield') || hasAugment(state, 'warglaives')) {
    const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
    if (king) king.hasShield = true;
  }

  if (hasAugment(state, 'titan_blessing')) {
    for (const p of state.pieces) {
      if (p.side === 'player' && p.type !== 'pawn') {
        p.hasShield = true;
      }
    }
    const spawn = findNearestEmptySquare(state.pieces, 5, 4, [5, 4]);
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
  }

  // Apply Mythic+ Tyrannical affix: boss king + up to 2 unshielded major boss pieces gain shield
  if (hasAffix(state, 'tyrannical')) {
    const bossKing = state.pieces.find((p) => p.side === 'boss' && p.type === 'king');
    if (bossKing) bossKing.hasShield = true;

    const majorPriority: PieceType[] = ['queen', 'rook', 'bishop', 'knight'];
    let granted = 0;
    for (const type of majorPriority) {
      for (const p of state.pieces) {
        if (granted >= 2) break;
        if (p.side === 'boss' && p.type === type && !p.hasShield) {
          p.hasShield = true;
          granted += 1;
        }
      }
      if (granted >= 2) break;
    }
  }

  // Apply Relic 2-set synergy: extra move on Turn 1
  if (hasSynergy(state, 'relic')) {
    state.playerMovesRemaining += 1;
  }

  addLog(state, `[${boss.raidZone}] ${boss.name}: "${boss.quote}"`, 'boss');
  addLog(
    state,
    `${FACTIONS[faction].name} 원정대가 전투를 시작합니다! 적 보스(킹)를 처치하세요.`,
    'info'
  );

  if (mythicLevel > 0 && affixes.length > 0) {
    const affixNames = affixes.map((id) => MYTHIC_AFFIX_MAP[id].name).join(' · ');
    addLog(state, `[신화 +${mythicLevel}] 활성 어픽스: ${affixNames}`, 'danger');
  }

  for (const entry of getSynergyProgress(state.augments)) {
    if (entry.active) {
      addLog(
        state,
        `직업 시너지 발동! [${entry.synergy.className} ${entry.synergy.required}세트: ${entry.synergy.name}] ${entry.synergy.shortEffect}`,
        'augment'
      );
    }
  }

  return state;
}

export function getLegalMoves(state: GameState, piece: Piece, ignoreTurnLock = false): MoveOption[] {
  if (piece.frozenTurns > 0) return [];
  if (
    !ignoreTurnLock &&
    state.turn === 'player' &&
    piece.side === 'player' &&
    state.activePieceLockId &&
    state.activePieceLockId !== piece.id
  ) {
    return [];
  }

  const moves: MoveOption[] = [];
  const seen = new Set<string>();

  const pushMove = (row: number, col: number) => {
    if (!inBounds(row, col)) return;
    const key = `${row},${col}`;
    if (seen.has(key)) return;
    const occ = getPieceAt(state.pieces, row, col);
    if (occ && occ.side === piece.side) return;
    seen.add(key);
    moves.push({
      to: { row, col },
      isCapture: Boolean(occ),
      targetPieceId: occ?.id,
    });
  };

  const addSliding = (dirs: Array<[number, number]>, maxDist = 8) => {
    for (const [dr, dc] of dirs) {
      for (let step = 1; step <= maxDist; step++) {
        const nr = piece.row + dr * step;
        const nc = piece.col + dc * step;
        if (!inBounds(nr, nc)) break;
        const occ = getPieceAt(state.pieces, nr, nc);
        if (!occ) {
          pushMove(nr, nc);
        } else {
          if (occ.side !== piece.side) {
            pushMove(nr, nc);
          }
          break;
        }
      }
    }
  };

  const ortho: Array<[number, number]> = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const diag: Array<[number, number]> = [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ];
  const allDirs = [...ortho, ...diag];

  switch (piece.type) {
    case 'pawn': {
      const dir = piece.side === 'player' ? -1 : 1;
      const r1 = piece.row + dir;
      if (inBounds(r1, piece.col)) {
        const front = getPieceAt(state.pieces, r1, piece.col);
        if (!front) {
          pushMove(r1, piece.col);
          const canDouble =
            !piece.hasMoved || (piece.side === 'player' && hasAugment(state, 'charge'));
          const r2 = piece.row + dir * 2;
          if (canDouble && inBounds(r2, piece.col) && !getPieceAt(state.pieces, r2, piece.col)) {
            pushMove(r2, piece.col);
          }
        } else if (
          front.side !== piece.side &&
          piece.side === 'player' &&
          hasAugment(state, 'marked_for_death')
        ) {
          pushMove(r1, piece.col);
        }
      }

      for (const dc of [-1, 1]) {
        const cr = piece.row + dir;
        const cc = piece.col + dc;
        if (!inBounds(cr, cc)) continue;
        const target = getPieceAt(state.pieces, cr, cc);
        if (target && target.side !== piece.side) {
          pushMove(cr, cc);
        }
      }
      break;
    }

    case 'knight': {
      const jumps: Array<[number, number]> = [
        [-2, -1],
        [-2, 1],
        [-1, -2],
        [-1, 2],
        [1, -2],
        [1, 2],
        [2, -1],
        [2, 1],
      ];
      for (const [dr, dc] of jumps) {
        pushMove(piece.row + dr, piece.col + dc);
      }
      break;
    }

    case 'bishop': {
      addSliding(diag);
      if (piece.side === 'player' && hasAugment(state, 'arcane_intellect')) {
        for (const [dr, dc] of ortho) {
          pushMove(piece.row + dr, piece.col + dc);
        }
      }
      break;
    }

    case 'rook': {
      addSliding(ortho);
      break;
    }

    case 'queen': {
      addSliding(allDirs);
      if (piece.side === 'player' && hasAugment(state, 'blink')) {
        for (const [dr, dc] of allDirs) {
          for (let step = 1; step <= 4; step++) {
            const nr = piece.row + dr * step;
            const nc = piece.col + dc * step;
            if (!inBounds(nr, nc)) break;
            pushMove(nr, nc);
          }
        }
      }
      break;
    }

    case 'king': {
      const canDashTwo =
        (piece.side === 'player' && hasAugment(state, 'warglaives')) ||
        (piece.side === 'boss' && (state.bossId === 'illidan' || state.bossId === 'yogg_saron'));
      addSliding(allDirs, canDashTwo ? 2 : 1);
      break;
    }
  }

  return moves;
}

export function getThreatenedKings(state: GameState): {
  playerKingInDanger: boolean;
  bossKingInDanger: boolean;
} {
  const playerKing = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
  const bossKing = state.pieces.find((p) => p.side === 'boss' && p.type === 'king');

  let playerKingInDanger = false;
  let bossKingInDanger = false;

  for (const p of state.pieces) {
    if (p.frozenTurns > 0) continue;
    const moves = getLegalMoves(state, p, true);
    for (const m of moves) {
      if (playerKing && p.side === 'boss' && m.to.row === playerKing.row && m.to.col === playerKing.col) {
        playerKingInDanger = true;
      }
      if (bossKing && p.side === 'player' && m.to.row === bossKing.row && m.to.col === bossKing.col) {
        bossKingInDanger = true;
      }
    }
  }

  return { playerKingInDanger, bossKingInDanger };
}

function handlePieceDestroyed(state: GameState, victim: Piece, killerSide: Side): void {
  state.pieces = state.pieces.filter((p) => p.id !== victim.id);

  if (victim.type === 'king') {
    if (victim.side === 'boss') {
      state.status = state.stageIndex >= BOSSES.length - 1 ? 'run_victory' : 'stage_victory';
      addLog(
        state,
        `${BOSSES[state.stageIndex].name}을(를) 처치했습니다! 레이드 공략 성공!`,
        'victory'
      );
      addPing(state, victim.row, victim.col, '보스 처치!', '#ffd700');
    } else {
      state.status = 'defeat';
      addLog(state, '아군 킹이 쓰러졌습니다... 원정 실패!', 'danger');
      addPing(state, victim.row, victim.col, '패배', '#ff4444');
    }
    return;
  }

  // Soulstone: revive Player Queen once per battle
  if (
    victim.side === 'player' &&
    victim.type === 'queen' &&
    hasAugment(state, 'soulstone') &&
    !state.soulstoneUsed
  ) {
    const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
    const spawn = findNearestEmptySquare(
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
      addLog(state, '영혼석 발동! 아군 퀸이 즉시 부활했습니다!', 'augment');
      addPing(state, spawn.row, spawn.col, '영혼석 부활!', '#c26dff');
    }
  }

  // Echo of Frostmourne: every 2 enemy kills summons a friendly pawn
  if (killerSide === 'player' && victim.side === 'boss') {
    state.killsCount += 1;
    if (hasAugment(state, 'echo_frostmourne') && state.killsCount % 2 === 0) {
      const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king');
      const spawn = findNearestEmptySquare(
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
        addLog(state, '서리한의 메아리: 쓰러진 적의 영혼으로 아군 폰을 소환했습니다!', 'augment');
        addPing(state, spawn.row, spawn.col, '언데드 소환', '#3ec5ff');
      }
    }
  }
}

function strikeNonKingTarget(state: GameState, target: Piece, reason: string, color: string): void {
  if (target.hasShield) {
    target.hasShield = false;
    addLog(state, `${reason}: 적 기물의 보호막을 파괴했습니다!`, 'augment');
    addPing(state, target.row, target.col, '보호막 파괴', '#ffd700');
  } else {
    addLog(state, `${reason}: 적 기물을 처치했습니다!`, 'augment');
    addPing(state, target.row, target.col, reason, color);
    handlePieceDestroyed(state, target, 'player');
  }
}

export function applyMove(state: GameState, pieceId: string, to: Coord): GameState {
  if (state.status !== 'playing') return state;
  const next = cloneState(state);
  const piece = next.pieces.find((p) => p.id === pieceId);
  if (!piece || piece.side !== next.turn) return state;

  const legal = getLegalMoves(next, piece);
  const chosen = legal.find((m) => m.to.row === to.row && m.to.col === to.col);
  if (!chosen) return state;

  const from: Coord = { row: piece.row, col: piece.col };
  const defender = getPieceAt(next.pieces, to.row, to.col);

  let actuallyMoved = true;
  let capturedDefender = false;

  if (defender) {
    if (defender.hasShield) {
      // Divine Shield absorbs the capture; attacker stays in place
      defender.hasShield = false;
      actuallyMoved = false;
      const sideLabel = defender.side === 'player' ? '아군' : '보스';
      addLog(next, `천상의 보호막! ${sideLabel} 기물이 공격을 1회 막아냈습니다!`, 'augment');
      addPing(next, defender.row, defender.col, '보호막 방어!', '#f3d27a');
    } else {
      capturedDefender = true;
      piece.row = to.row;
      piece.col = to.col;
      piece.hasMoved = true;
      handlePieceDestroyed(next, defender, piece.side);
    }
  } else {
    piece.row = to.row;
    piece.col = to.col;
    piece.hasMoved = true;
  }

  next.lastMove = { from, to: actuallyMoved ? to : from, side: piece.side };

  if (next.status !== 'playing') {
    return next;
  }

  // Pawn promotion
  if (actuallyMoved && piece.type === 'pawn') {
    const promoRow =
      piece.side === 'player' ? (hasAugment(next, 'ascension') ? 2 : 0) : BOARD_SIZE - 1;
    const shouldPromote =
      piece.side === 'player' ? piece.row <= promoRow : piece.row >= promoRow;
    if (shouldPromote) {
      piece.type = 'queen';
      addLog(
        next,
        piece.side === 'player'
          ? '승급! 아군 폰이 퀸으로 각성했습니다!'
          : '경고! 보스 폰이 퀸으로 승급했습니다!',
        piece.side === 'player' ? 'augment' : 'danger'
      );
      addPing(next, piece.row, piece.col, '퀸 승급!', '#ffd700');
    }
  }

  // Player post-move augment triggers
  if (piece.side === 'player' && actuallyMoved) {
    // Frost Nova: Bishop freezes adjacent 8-way non-king enemies
    if (piece.type === 'bishop' && hasAugment(next, 'frost_nova')) {
      let frozenCount = 0;
      for (const enemy of next.pieces) {
        if (
          enemy.side === 'boss' &&
          enemy.type !== 'king' &&
          Math.abs(enemy.row - piece.row) <= 1 &&
          Math.abs(enemy.col - piece.col) <= 1
        ) {
          enemy.frozenTurns = Math.max(enemy.frozenTurns, 1);
          frozenCount += 1;
          addPing(next, enemy.row, enemy.col, '빙결!', '#3ec5ff');
        }
      }
      if (frozenCount > 0) {
        addLog(next, `얼음 회오리! 인접한 적 ${frozenCount}기를 1턴간 빙결시켰습니다.`, 'augment');
      }
    }

    // Cleave: Rook capture hits 1 adjacent orthogonal non-king enemy
    if (piece.type === 'rook' && capturedDefender && hasAugment(next, 'cleave')) {
      const adj = next.pieces.find(
        (e) =>
          e.side === 'boss' &&
          e.type !== 'king' &&
          Math.abs(e.row - piece.row) + Math.abs(e.col - piece.col) === 1
      );
      if (adj) {
        strikeNonKingTarget(next, adj, '회전베기', '#ff9624');
      }
    }

    // Sulfuras: Rook arrival burns all adjacent orthogonal non-king enemies
    if (piece.type === 'rook' && hasAugment(next, 'sulfuras')) {
      const targets = next.pieces.filter(
        (e) =>
          e.side === 'boss' &&
          e.type !== 'king' &&
          Math.abs(e.row - piece.row) + Math.abs(e.col - piece.col) === 1
      );
      for (const t of targets) {
        // Re-check existence in case state changed
        const live = next.pieces.find((p) => p.id === t.id);
        if (live) {
          strikeNonKingTarget(next, live, '설퍼라스의 불길', '#ff5722');
        }
      }
    }

    // Mage 2-set synergy: Queen/Bishop capture freezes nearest unfrozen non-king enemy
    if (
      (piece.type === 'queen' || piece.type === 'bishop') &&
      capturedDefender &&
      hasSynergy(next, 'mage')
    ) {
      let nearest: Piece | null = null;
      let bestDist = Infinity;
      for (const enemy of next.pieces) {
        if (enemy.side === 'boss' && enemy.type !== 'king' && enemy.frozenTurns === 0) {
          const dist = Math.abs(enemy.row - piece.row) + Math.abs(enemy.col - piece.col);
          if (dist < bestDist) {
            bestDist = dist;
            nearest = enemy;
          }
        }
      }
      if (nearest) {
        nearest.frozenTurns = 1;
        addLog(
          next,
          '마법사 시너지 [비전 공명]! 가장 가까운 적 기물을 1턴간 빙결시켰습니다.',
          'augment'
        );
        addPing(next, nearest.row, nearest.col, '비전 빙결!', '#3ec5ff');
      }
    }

    // Warrior 2-set synergy: Pawn/Rook capture grants Divine Shield
    if (
      (piece.type === 'pawn' || piece.type === 'rook') &&
      capturedDefender &&
      hasSynergy(next, 'warrior') &&
      !piece.hasShield
    ) {
      piece.hasShield = true;
      addLog(
        next,
        '전사 시너지 [전투의 외침]! 처치한 아군 기물이 천상의 보호막을 획득했습니다.',
        'augment'
      );
      addPing(next, piece.row, piece.col, '전투의 외침!', '#e08a4b');
    }

    // Bonus move augments & Rogue 2-set synergy
    const grantsShadowstep =
      piece.type === 'knight' &&
      capturedDefender &&
      hasAugment(next, 'shadowstep') &&
      !piece.bonusMoveUsed;
    const grantsWindfury =
      piece.type === 'queen' &&
      capturedDefender &&
      hasAugment(next, 'windfury') &&
      !piece.bonusMoveUsed;
    const grantsRogueSynergy =
      piece.type === 'pawn' &&
      capturedDefender &&
      hasSynergy(next, 'rogue') &&
      !piece.bonusMoveUsed;

    if (grantsShadowstep || grantsWindfury || grantsRogueSynergy) {
      piece.bonusMoveUsed = true;
      next.playerMovesRemaining += 1;
      // Only lock to this piece if no free Bloodlust/Relic move remains
      if (next.playerMovesRemaining === 2) {
        next.activePieceLockId = piece.id;
      }
      const bonusMsg = grantsShadowstep
        ? '그림자 밟기 발동! 나이트가 1회 추가 이동할 수 있습니다!'
        : grantsWindfury
          ? '바람의 격노 발동! 퀸이 1회 추가 이동할 수 있습니다!'
          : '도적 시너지 [그림자 연격]! 폰이 1회 추가 이동할 수 있습니다!';
      addLog(next, bonusMsg, 'augment');
      addPing(next, piece.row, piece.col, '추가 행동!', grantsRogueSynergy ? '#f4e04d' : '#36d96a');
    }
  }

  if (next.status !== 'playing') {
    return next;
  }

  // Turn progression
  if (piece.side === 'player') {
    next.playerMovesRemaining -= 1;
    if (next.playerMovesRemaining > 0) {
      return next;
    }

    next.activePieceLockId = null;

    if (next.skipNextBossTurn) {
      next.skipNextBossTurn = false;
      startPlayerTurn(next);
      addLog(next, '시간 왜곡 효과로 보스의 턴을 건너뛰었습니다!', 'augment');
      return next;
    }

    next.turn = 'boss';
  }

  return next;
}

function startPlayerTurn(state: GameState): void {
  state.turn = 'player';
  state.turnNumber += 1;
  state.playerMovesRemaining = 1;
  state.activePieceLockId = null;
  for (const p of state.pieces) {
    if (p.side === 'player') {
      p.bonusMoveUsed = false;
      if (p.frozenTurns > 0) p.frozenTurns -= 1;
    }
  }

  // Paladin 2-set synergy: every 2 turns grant Divine Shield to a priority unshielded ally
  if (hasSynergy(state, 'paladin') && state.turnNumber % 2 === 0) {
    const priority: PieceType[] = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];
    let target: Piece | undefined;
    for (const pieceType of priority) {
      target = state.pieces.find(
        (p) => p.side === 'player' && p.type === pieceType && !p.hasShield
      );
      if (target) break;
    }
    if (target) {
      target.hasShield = true;
      addLog(
        state,
        '성기사 시너지 [성스러운 빛]! 아군 기물 1기에게 천상의 보호막을 부여했습니다.',
        'augment'
      );
      addPing(state, target.row, target.col, '성스러운 빛!', '#f3d27a');
    }
  }

  // Call to Arms: every 3 turns summon a friendly pawn
  if (hasAugment(state, 'call_to_arms') && state.turnNumber % 3 === 0) {
    const spawn = findNearestEmptySquare(state.pieces, 6, 3, [6, 7, 5]);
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
      addLog(state, '신병 소집: 아군 진영에 지원 보병(폰) 1기가 합류했습니다!', 'augment');
      addPing(state, spawn.row, spawn.col, '지원군 합류', '#f3d27a');
    }
  }
}

export function activateBloodlust(state: GameState): GameState {
  if (
    state.status !== 'playing' ||
    state.turn !== 'player' ||
    state.faction !== 'horde' ||
    state.bloodlustUsed
  ) {
    return state;
  }
  const next = cloneState(state);
  next.bloodlustUsed = true;
  next.playerMovesRemaining += 1;
  next.activePieceLockId = null;
  addLog(next, '피의 욕망 발동! 이번 턴에 아군 기물을 한 번 더 이동할 수 있습니다!', 'augment');
  return next;
}

export function activateTimeWarp(state: GameState): GameState {
  if (
    state.status !== 'playing' ||
    state.turn !== 'player' ||
    !hasAugment(state, 'time_warp') ||
    state.timeWarpUsed
  ) {
    return state;
  }
  const next = cloneState(state);
  next.timeWarpUsed = true;
  next.skipNextBossTurn = true;
  addLog(next, '시간 왜곡 시전! 다음 보스 턴을 완전히 건너뜁니다!', 'augment');
  return next;
}

export function detonateHazardsAndRunBossEffects(
  state: GameState,
  bossMove: { pieceId: string; to: Coord } | null
): GameState {
  if (state.status !== 'playing' || state.turn !== 'boss') return state;
  let next = cloneState(state);

  // 1. Detonate telegraphed hazards
  if (next.hazards.length > 0) {
    const remainingHazards = [];
    for (const h of next.hazards) {
      if (h.turnsRemaining <= 1) {
        const victim = getPieceAt(next.pieces, h.row, h.col);
        const hazardPingLabel =
          h.kind === 'magma' ? '용암 분출!' : h.kind === 'cataclysm' ? '대격변 폭발!' : '공허 폭발!';
        const hazardPingColor = h.kind === 'madness' ? '#b85dff' : '#ff4500';
        const hazardLogName =
          h.kind === 'magma' ? '용암 분출' : h.kind === 'cataclysm' ? '대격변' : '공허 균열';
        addPing(next, h.row, h.col, hazardPingLabel, hazardPingColor);
        if (victim) {
          if (victim.hasShield) {
            victim.hasShield = false;
            addLog(next, `${hazardLogName} 폭발을 천상의 보호막으로 막아냈습니다!`, 'augment');
          } else {
            addLog(next, `${hazardLogName}에 휘말려 기물이 파괴되었습니다!`, 'danger');
            handlePieceDestroyed(next, victim, 'boss');
          }
        }
      } else {
        remainingHazards.push({ ...h, turnsRemaining: h.turnsRemaining - 1 });
      }
    }
    next.hazards = remainingHazards;
  }

  if (next.status !== 'playing') return next;

  // 2. Execute Boss AI move
  if (bossMove) {
    const moved = applyMove(next, bossMove.pieceId, bossMove.to);
    // Preserve pings from hazard detonation too
    moved.effectPings = [...next.effectPings, ...moved.effectPings];
    next = moved;
  } else {
    addLog(next, '보스 군단이 이동할 수 없어 턴을 넘깁니다.', 'info');
  }

  if (next.status !== 'playing') return next;

  // 3. Thaw boss pieces that were frozen during this boss turn
  for (const p of next.pieces) {
    if (p.side === 'boss' && p.frozenTurns > 0) {
      p.frozenTurns -= 1;
    }
  }

  // 4. Periodic Boss Abilities
  const boss = BOSSES[next.stageIndex];
  if (boss.abilityInterval > 0 && next.turnNumber % boss.abilityInterval === 0) {
    if (boss.id === 'ragnaros' || boss.id === 'deathwing' || boss.id === 'yogg_saron') {
      const count = boss.id === 'deathwing' ? 3 : 2;
      const kind =
        boss.id === 'ragnaros' ? 'magma' : boss.id === 'deathwing' ? 'cataclysm' : 'madness';
      const bossKing = next.pieces.find((p) => p.side === 'boss' && p.type === 'king');

      // Prefer squares occupied by player pieces (exciting dodge mechanic!) + nearby squares
      const playerTiles = next.pieces
        .filter((p) => p.side === 'player')
        .map((p) => ({ row: p.row, col: p.col }));

      const chosenKeys = new Set<string>();
      const targets: Coord[] = [];

      // Shuffle player tiles
      const shuffled = [...playerTiles].sort(() => Math.random() - 0.5);
      for (const t of shuffled) {
        if (targets.length >= count) break;
        const key = `${t.row},${t.col}`;
        if (!chosenKeys.has(key)) {
          chosenKeys.add(key);
          targets.push(t);
        }
      }

      // Fill remaining with random mid-board squares
      let guard = 0;
      while (targets.length < count && guard < 40) {
        guard++;
        const r = 2 + Math.floor(Math.random() * 5);
        const c = Math.floor(Math.random() * BOARD_SIZE);
        const key = `${r},${c}`;
        if (bossKing && bossKing.row === r && bossKing.col === c) continue;
        if (!chosenKeys.has(key)) {
          chosenKeys.add(key);
          targets.push({ row: r, col: c });
        }
      }

      for (const t of targets) {
        next.hazards.push({ row: t.row, col: t.col, kind, turnsRemaining: 1 });
      }

      addLog(
        next,
        `${boss.name}이(가) ${boss.abilityName}을(를) 예고합니다! (${targets.length}칸 위험 지대)`,
        'boss'
      );

      // Yogg-Saron also whispers Madness to freeze 1 priority non-king player piece for 1 turn
      if (boss.id === 'yogg_saron') {
        const priority: PieceType[] = ['queen', 'rook', 'bishop', 'knight', 'pawn'];
        let victim: Piece | undefined;
        for (const pieceType of priority) {
          victim = next.pieces.find(
            (p) => p.side === 'player' && p.type === pieceType && p.frozenTurns === 0
          );
          if (victim) break;
        }
        if (victim) {
          // Set to 2 so startPlayerTurn decrements it to 1 for the upcoming player turn
          victim.frozenTurns = 2;
          addLog(
            next,
            '요그사론: 광기의 속삭임! 아군 기물 1기가 1턴간 광기에 사로잡혀 움직일 수 없습니다.',
            'danger'
          );
          addPing(next, victim.row, victim.col, '광기!', '#b85dff');
        }
      }
    } else if (boss.id === 'lich_king') {
      const bossKing = next.pieces.find((p) => p.side === 'boss' && p.type === 'king');
      const spawn = findNearestEmptySquare(
        next.pieces,
        bossKing ? bossKing.row + 1 : 1,
        bossKing ? bossKing.col : 4,
        [1, 2, 0]
      );
      if (spawn) {
        next.pieces.push({
          id: `b_${next.nextPieceUid++}`,
          type: 'pawn',
          side: 'boss',
          row: spawn.row,
          col: spawn.col,
          hasShield: false,
          frozenTurns: 0,
          hasMoved: false,
        });
        addLog(next, '리치 왕: 망자의 군대! 스컬지 구울(폰) 1기가 소환되었습니다.', 'boss');
        addPing(next, spawn.row, spawn.col, '구울 소환', '#3ec5ff');
      }
    }
  }

  // 4b. Mythic+ Affix Periodic Effects
  if (hasAffix(next, 'volcanic') && next.turnNumber % 2 === 0) {
    const occupiedHazardKeys = new Set(next.hazards.map((h) => `${h.row},${h.col}`));
    const candidates = next.pieces
      .filter((p) => p.side === 'player' && !occupiedHazardKeys.has(`${p.row},${p.col}`))
      .sort(() => Math.random() - 0.5);
    const chosen = candidates[0];
    if (chosen) {
      next.hazards.push({ row: chosen.row, col: chosen.col, kind: 'magma', turnsRemaining: 1 });
      addLog(next, '[화산 어픽스] 아군 발밑에 용암 분출이 예고되었습니다!', 'danger');
    }
  }

  if (hasAffix(next, 'fortified') && next.turnNumber % 3 === 0) {
    const bossKing = next.pieces.find((p) => p.side === 'boss' && p.type === 'king');
    const spawn = findNearestEmptySquare(
      next.pieces,
      bossKing ? bossKing.row + 1 : 1,
      bossKing ? bossKing.col : 4,
      [1, 2, 0]
    );
    if (spawn) {
      next.pieces.push({
        id: `b_${next.nextPieceUid++}`,
        type: 'pawn',
        side: 'boss',
        row: spawn.row,
        col: spawn.col,
        hasShield: false,
        frozenTurns: 0,
        hasMoved: false,
      });
      addLog(next, '[경화 어픽스] 보스 진영에 강화 병사(폰) 1기가 증원되었습니다!', 'danger');
      addPing(next, spawn.row, spawn.col, '경화 증원', '#f3d27a');
    }
  }

  // 5. Return to Player turn
  startPlayerTurn(next);
  return next;
}

export function rollAugmentChoices(
  owned: AugmentId[],
  stageIndex: number,
  mythicLevel = 0
): AugmentId[] {
  const pool = AUGMENTS.filter((a) => !owned.includes(a.id));
  if (pool.length <= 3) return pool.map((a) => a.id);

  const baseWeights: Record<Rarity, number> =
    stageIndex === 0
      ? { uncommon: 40, rare: 40, epic: 16, legendary: 4 }
      : stageIndex === 1
      ? { uncommon: 20, rare: 40, epic: 28, legendary: 12 }
      : stageIndex === 2
      ? { uncommon: 10, rare: 25, epic: 40, legendary: 25 }
      : stageIndex === 3
      ? { uncommon: 5, rare: 20, epic: 40, legendary: 35 }
      : { uncommon: 0, rare: 15, epic: 40, legendary: 45 };

  const weights: Record<Rarity, number> =
    mythicLevel > 0
      ? {
          uncommon: Math.max(0, baseWeights.uncommon - 10),
          rare: baseWeights.rare,
          epic: baseWeights.epic + 5,
          legendary: baseWeights.legendary + 5,
        }
      : baseWeights;

  const picked: AugmentId[] = [];
  const candidates = [...pool];

  while (picked.length < 3 && candidates.length > 0) {
    const totalWeight = candidates.reduce((sum, item) => sum + weights[item.rarity], 0);
    let r = Math.random() * totalWeight;
    let chosenIdx = 0;
    for (let i = 0; i < candidates.length; i++) {
      r -= weights[candidates[i].rarity];
      if (r <= 0) {
        chosenIdx = i;
        break;
      }
    }
    picked.push(candidates[chosenIdx].id);
    candidates.splice(chosenIdx, 1);
  }

  return picked;
}
