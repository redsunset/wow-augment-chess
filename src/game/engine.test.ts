import { describe, expect, it } from 'vitest';
import { chooseBossMove } from './ai';
import { AUGMENT_REGISTRY } from './augmentRegistry';
import { AUGMENTS } from './data';
import {
  activateBloodlust,
  activateTimeWarp,
  applyMove,
  createStageState,
  detonateHazardsAndRunBossEffects,
  getLegalMoves,
  getSynergyProgress,
  hasAffix,
  hasSynergy,
  rollAugmentChoices,
} from './engine';

describe('WoW Augment Chess Engine', () => {
  it('initializes Alliance passive Divine Shield on Queen and Rooks', () => {
    const state = createStageState('alliance', 0, []);
    const queen = state.pieces.find((p) => p.side === 'player' && p.type === 'queen');
    const rooks = state.pieces.filter((p) => p.side === 'player' && p.type === 'rook');
    expect(queen?.hasShield).toBe(true);
    expect(rooks.every((r) => r.hasShield)).toBe(true);
  });

  it('allows Charge augment pawns to advance 2 squares even after moving', () => {
    const state = createStageState('horde', 0, ['charge']);
    const pawn = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 0)!;
    pawn.hasMoved = true;
    const moves = getLegalMoves(state, pawn);
    expect(moves.some((m) => m.to.row === 4 && m.to.col === 0)).toBe(true);
  });

  it('deflects capture when target has Divine Shield', () => {
    const state = createStageState('horde', 1, []); // Illidan king has shield at (0,4)
    const attacker = state.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    attacker.row = 2;
    attacker.col = 4;
    // Clear path at (1,4)
    state.pieces = state.pieces.filter((p) => !(p.row === 1 && p.col === 4));

    const next = applyMove(state, attacker.id, { row: 0, col: 4 });
    const illidan = next.pieces.find((p) => p.side === 'boss' && p.type === 'king');
    const movedAttacker = next.pieces.find((p) => p.id === attacker.id);

    expect(illidan).toBeDefined();
    expect(illidan?.hasShield).toBe(false);
    expect(movedAttacker?.row).toBe(2); // stayed in place
    expect(next.status).toBe('playing');
  });

  it('freezes adjacent enemies when Bishop moves with Frost Nova', () => {
    const state = createStageState('horde', 0, ['frost_nova']);
    const bishop = state.pieces.find((p) => p.side === 'player' && p.type === 'bishop')!;
    bishop.row = 3;
    bishop.col = 3;
    const enemyPawn = state.pieces.find((p) => p.side === 'boss' && p.type === 'pawn')!;
    enemyPawn.row = 2;
    enemyPawn.col = 5;

    const next = applyMove(state, bishop.id, { row: 2, col: 4 });
    const frozenEnemy = next.pieces.find((p) => p.id === enemyPawn.id);
    expect(frozenEnemy?.frozenTurns).toBe(1);
  });

  it('grants Bloodlust extra move for Horde and Time Warp skips boss turn', () => {
    let state = createStageState('horde', 0, ['time_warp']);
    state = activateBloodlust(state);
    expect(state.playerMovesRemaining).toBe(2);

    state = activateTimeWarp(state);
    expect(state.skipNextBossTurn).toBe(true);

    const pawnA = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 0)!;
    const pawnB = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 1)!;

    state = applyMove(state, pawnA.id, { row: 5, col: 0 });
    expect(state.turn).toBe('player');
    expect(state.playerMovesRemaining).toBe(1);

    state = applyMove(state, pawnB.id, { row: 5, col: 1 });
    // Because of Time Warp, turn stays player and increments turnNumber
    expect(state.turn).toBe('player');
    expect(state.turnNumber).toBe(2);
    expect(state.skipNextBossTurn).toBe(false);
  });

  it('boss AI selects a valid move and completes boss turn cleanly', () => {
    let state = createStageState('alliance', 0, []);
    const pawn = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 4)!;
    state = applyMove(state, pawn.id, { row: 4, col: 4 });
    expect(state.turn).toBe('boss');

    const bossMove = chooseBossMove(state);
    expect(bossMove).not.toBeNull();
    const afterBoss = detonateHazardsAndRunBossEffects(state, bossMove);
    expect(afterBoss.turn).toBe('player');
    expect(afterBoss.turnNumber).toBe(2);
  });

  it('rolls 3 unique unowned augments', () => {
    const choices = rollAugmentChoices(['blink', 'charge'], 1);
    expect(choices.length).toBe(3);
    expect(new Set(choices).size).toBe(3);
    expect(choices).not.toContain('blink');
    expect(choices).not.toContain('charge');
  });

  it('tracks class synergy progress and activates 2-set bonuses', () => {
    const progress = getSynergyProgress(['blink', 'time_warp', 'charge']);
    const mage = progress.find((p) => p.synergy.id === 'mage');
    const warrior = progress.find((p) => p.synergy.id === 'warrior');
    expect(mage?.count).toBe(2);
    expect(mage?.active).toBe(true);
    expect(warrior?.count).toBe(1);
    expect(warrior?.active).toBe(false);

    const state = createStageState('horde', 0, ['blink', 'time_warp']);
    expect(hasSynergy(state, 'mage')).toBe(true);
    expect(hasSynergy(state, 'warrior')).toBe(false);
  });

  it('triggers Mage 2-set synergy to freeze nearest enemy when Queen captures', () => {
    const state = createStageState('horde', 0, ['blink', 'arcane_intellect']);
    const queen = state.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    queen.row = 3;
    queen.col = 3;
    const victim = state.pieces.find((p) => p.side === 'boss' && p.type === 'pawn' && p.col === 3)!;
    victim.row = 2;
    victim.col = 3;

    const next = applyMove(state, queen.id, { row: 2, col: 3 });
    const frozenBossPieces = next.pieces.filter((p) => p.side === 'boss' && p.frozenTurns > 0);
    expect(frozenBossPieces.length).toBe(1);
  });

  it('triggers Warrior 2-set synergy to grant Divine Shield when Pawn captures', () => {
    const state = createStageState('horde', 0, ['charge', 'cleave']);
    const pawn = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 2)!;
    pawn.row = 3;
    pawn.col = 2;
    pawn.hasShield = false;
    const enemy = state.pieces.find((p) => p.side === 'boss' && p.type === 'pawn')!;
    enemy.row = 2;
    enemy.col = 3;

    const next = applyMove(state, pawn.id, { row: 2, col: 3 });
    const movedPawn = next.pieces.find((p) => p.id === pawn.id);
    expect(movedPawn?.hasShield).toBe(true);
  });

  it('triggers Paladin 2-set synergy on Turn 2 to shield priority ally', () => {
    let state = createStageState('horde', 0, ['divine_shield', 'call_to_arms']);
    const playerKing = state.pieces.find((p) => p.side === 'player' && p.type === 'king')!;
    expect(playerKing.hasShield).toBe(false);

    const pawn = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 0)!;
    state = applyMove(state, pawn.id, { row: 5, col: 0 });
    const bossMove = chooseBossMove(state);
    state = detonateHazardsAndRunBossEffects(state, bossMove);

    expect(state.turnNumber).toBe(2);
    const updatedKing = state.pieces.find((p) => p.side === 'player' && p.type === 'king')!;
    expect(updatedKing.hasShield).toBe(true);
  });

  it('triggers Rogue 2-set synergy for Pawn bonus move and Relic 2-set for Turn 1 extra move', () => {
    const rogueState = createStageState('horde', 0, ['shadowstep', 'marked_for_death']);
    const pawn = rogueState.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 4)!;
    pawn.row = 3;
    pawn.col = 4;
    const enemy = rogueState.pieces.find((p) => p.side === 'boss' && p.type === 'pawn')!;
    enemy.row = 2;
    enemy.col = 4;

    const afterCapture = applyMove(rogueState, pawn.id, { row: 2, col: 4 });
    expect(afterCapture.turn).toBe('player');
    expect(afterCapture.playerMovesRemaining).toBe(1);
    expect(afterCapture.activePieceLockId).toBe(pawn.id);

    const relicState = createStageState('horde', 0, ['sulfuras', 'warglaives']);
    expect(relicState.playerMovesRemaining).toBe(2);
  });

  it('unlocks Stage 5 hidden boss Yogg-Saron after Deathwing and grants run_victory on Yogg-Saron defeat', () => {
    // Defeating Deathwing (stageIndex 3) yields stage_victory to unlock Stage 5
    const dwState = createStageState('horde', 3, []);
    const dwKing = dwState.pieces.find((p) => p.side === 'boss' && p.type === 'king')!;
    dwKing.hasShield = false;
    const dwQueen = dwState.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    dwQueen.row = 1;
    dwQueen.col = 4;
    dwState.pieces = dwState.pieces.filter((p) => !(p.row === 1 && p.col === 4 && p.id !== dwQueen.id));
    const afterDw = applyMove(dwState, dwQueen.id, { row: 0, col: 4 });
    expect(afterDw.status).toBe('stage_victory');

    // Defeating Yogg-Saron (stageIndex 4) yields run_victory (True Ending)
    const yoggState = createStageState('horde', 4, []);
    const yoggKing = yoggState.pieces.find((p) => p.side === 'boss' && p.type === 'king')!;
    expect(yoggState.bossId).toBe('yogg_saron');
    expect(yoggKing.hasShield).toBe(true);
    yoggKing.hasShield = false;
    const playerQueen = yoggState.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    playerQueen.row = 1;
    playerQueen.col = 4;
    yoggState.pieces = yoggState.pieces.filter(
      (p) => !(p.row === 1 && p.col === 4 && p.id !== playerQueen.id)
    );
    const afterYogg = applyMove(yoggState, playerQueen.id, { row: 0, col: 4 });
    expect(afterYogg.status).toBe('run_victory');
  });

  it('runs Yogg-Saron 2-square king dash and Turn 2 Whispers of Madness (hazards + freeze)', () => {
    const state = createStageState('horde', 4, []);
    const yoggKing = state.pieces.find((p) => p.side === 'boss' && p.type === 'king')!;
    // Clear (1,4) and (2,4) so Yogg-Saron king can dash 2 squares down
    state.pieces = state.pieces.filter((p) => !(p.col === 4 && (p.row === 1 || p.row === 2)));
    const kingMoves = getLegalMoves(state, yoggKing, true);
    expect(kingMoves.some((m) => m.to.row === 2 && m.to.col === 4)).toBe(true);

    // Advance to Turn 2 boss phase and trigger periodic ability
    state.turn = 'boss';
    state.turnNumber = 2;
    const afterAbility = detonateHazardsAndRunBossEffects(state, null);

    expect(afterAbility.hazards.filter((h) => h.kind === 'madness').length).toBe(2);
    const playerQueen = afterAbility.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    expect(playerQueen.frozenTurns).toBe(1);
    expect(getLegalMoves(afterAbility, playerQueen).length).toBe(0);
  });

  it('applies Mythic+ Tyrannical, Volcanic, and Fortified affixes cleanly', () => {
    // M+1 Tyrannical: Ragnaros boss king (normally unshielded) + 2 major pieces gain shield
    const m1 = createStageState('horde', 0, [], 1);
    expect(m1.mythicLevel).toBe(1);
    expect(hasAffix(m1, 'tyrannical')).toBe(true);
    expect(hasAffix(m1, 'volcanic')).toBe(false);
    const ragKing = m1.pieces.find((p) => p.side === 'boss' && p.type === 'king')!;
    expect(ragKing.hasShield).toBe(true);
    const shieldedMajors = m1.pieces.filter(
      (p) => p.side === 'boss' && p.type !== 'king' && p.type !== 'pawn' && p.hasShield
    );
    expect(shieldedMajors.length).toBe(2);

    // M+2 Volcanic on Illidan (Stage 1, no native hazards): Turn 2 spawns 1 magma hazard
    const m2 = createStageState('horde', 1, [], 2);
    m2.turn = 'boss';
    m2.turnNumber = 2;
    const afterM2 = detonateHazardsAndRunBossEffects(m2, null);
    expect(afterM2.hazards.filter((h) => h.kind === 'magma').length).toBe(1);

    // M+3 Fortified on Illidan (Stage 1, no native summon): Turn 3 summons 1 extra boss pawn
    const m3 = createStageState('horde', 1, [], 3);
    const initialBossPawns = m3.pieces.filter((p) => p.side === 'boss' && p.type === 'pawn').length;
    m3.turn = 'boss';
    m3.turnNumber = 3;
    const afterM3 = detonateHazardsAndRunBossEffects(m3, null);
    const afterBossPawns = afterM3.pieces.filter(
      (p) => p.side === 'boss' && p.type === 'pawn'
    ).length;
    expect(afterBossPawns).toBe(initialBossPawns + 1);
  });

  it('registers every augment in AUGMENT_REGISTRY and executes battle-start hooks', () => {
    for (const aug of AUGMENTS) {
      expect(AUGMENT_REGISTRY[aug.id]).toBeDefined();
      expect(AUGMENT_REGISTRY[aug.id].id).toBe(aug.id);
    }

    const state = createStageState('horde', 0, ['iron_will', 'divine_shield', 'titan_blessing']);
    const centerPawns = state.pieces.filter(
      (p) => p.side === 'player' && p.type === 'pawn' && p.col >= 2 && p.col <= 5
    );
    expect(centerPawns.every((p) => p.hasShield)).toBe(true);
    const playerKnights = state.pieces.filter((p) => p.side === 'player' && p.type === 'knight');
    // 2 base knights + 1 elite knight from Titan's Blessing
    expect(playerKnights.length).toBe(3);
    expect(playerKnights.every((k) => k.hasShield)).toBe(true);
  });

  it('executes getExtraMoves and getPromotionRow hooks (Blink, Arcane Intellect, Warglaives, Ascension)', () => {
    const state = createStageState('horde', 0, [
      'blink',
      'arcane_intellect',
      'warglaives',
      'ascension',
    ]);
    // Blink: queen at (7,3) can leap over pawn at (6,3) to (4,3)
    const queen = state.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    expect(getLegalMoves(state, queen).some((m) => m.to.row === 4 && m.to.col === 3)).toBe(true);

    // Arcane Intellect: bishop at (4,4) can move 1 square orthogonally to (3,4)
    const bishop = state.pieces.find((p) => p.side === 'player' && p.type === 'bishop')!;
    bishop.row = 4;
    bishop.col = 4;
    expect(getLegalMoves(state, bishop).some((m) => m.to.row === 3 && m.to.col === 4)).toBe(true);

    // Warglaives: king at (7,4) with (6,4) cleared can dash 2 squares to (5,4)
    state.pieces = state.pieces.filter((p) => !(p.row === 6 && p.col === 4));
    const king = state.pieces.find((p) => p.side === 'player' && p.type === 'king')!;
    expect(king.hasShield).toBe(true);
    expect(getLegalMoves(state, king).some((m) => m.to.row === 5 && m.to.col === 4)).toBe(true);

    // Ascension: pawn moving into row 2 promotes immediately to queen
    const pawn = state.pieces.find((p) => p.side === 'player' && p.type === 'pawn' && p.col === 0)!;
    pawn.row = 3;
    pawn.col = 0;
    const afterPromo = applyMove(state, pawn.id, { row: 2, col: 0 });
    const promoted = afterPromo.pieces.find((p) => p.id === pawn.id);
    expect(promoted?.type).toBe('queen');
  });

  it('executes onMove, onCapture, onPieceDestroyed, and onTurnStart hooks cleanly', () => {
    // Sulfuras onMove + Windfury onCapture + Soulstone onPieceDestroyed + Call to Arms onTurnStart
    const state = createStageState('horde', 0, ['sulfuras', 'soulstone', 'call_to_arms']);
    const rook = state.pieces.find((p) => p.side === 'player' && p.type === 'rook' && p.col === 0)!;
    rook.row = 3;
    rook.col = 0;
    const enemyPawn = state.pieces.find((p) => p.side === 'boss' && p.type === 'pawn')!;
    enemyPawn.row = 2;
    enemyPawn.col = 1;
    // Clear (2,0)
    state.pieces = state.pieces.filter((p) => !(p.row === 2 && p.col === 0));

    // Rook moves to (2,0) -> Sulfuras burns adjacent enemyPawn at (2,1)
    const afterSulfuras = applyMove(state, rook.id, { row: 2, col: 0 });
    expect(afterSulfuras.pieces.find((p) => p.id === enemyPawn.id)).toBeUndefined();

    // Soulstone revives player Queen when captured by boss
    const soulState = createStageState('horde', 0, ['soulstone']);
    const playerQueen = soulState.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    playerQueen.row = 2;
    playerQueen.col = 0;
    const bossRook = soulState.pieces.find((p) => p.side === 'boss' && p.type === 'rook' && p.col === 0)!;
    soulState.pieces = soulState.pieces.filter((p) => !(p.row === 1 && p.col === 0));
    soulState.turn = 'boss';
    const afterQueenCapture = applyMove(soulState, bossRook.id, { row: 2, col: 0 });
    expect(afterQueenCapture.soulstoneUsed).toBe(true);
    expect(
      afterQueenCapture.pieces.some((p) => p.side === 'player' && p.type === 'queen')
    ).toBe(true);

    // Call to Arms summons a player pawn at Turn 3 start
    const ctaState = createStageState('horde', 0, ['call_to_arms']);
    const pawnsBefore = ctaState.pieces.filter((p) => p.side === 'player' && p.type === 'pawn').length;
    ctaState.turn = 'boss';
    ctaState.turnNumber = 2; // startPlayerTurn increments to 3
    const afterTurn3 = detonateHazardsAndRunBossEffects(ctaState, null);
    const pawnsAfter = afterTurn3.pieces.filter((p) => p.side === 'player' && p.type === 'pawn').length;
    expect(afterTurn3.turnNumber).toBe(3);
    expect(pawnsAfter).toBe(pawnsBefore + 1);
  });

  it('supports adding new augments purely via plugin registry (Vanish, Heroic Leap, Lay on Hands)', () => {
    // Vanish: Knight capture grants Divine Shield
    const vanishState = createStageState('horde', 0, ['vanish']);
    const knight = vanishState.pieces.find((p) => p.side === 'player' && p.type === 'knight')!;
    knight.row = 4;
    knight.col = 3;
    const enemy = vanishState.pieces.find((p) => p.side === 'boss' && p.type === 'pawn')!;
    enemy.row = 2;
    enemy.col = 4;
    const afterVanish = applyMove(vanishState, knight.id, { row: 2, col: 4 });
    expect(afterVanish.pieces.find((p) => p.id === knight.id)?.hasShield).toBe(true);

    // Heroic Leap: Rook at (7,0) leaps over pawn at (6,0) to (5,0)
    const leapState = createStageState('horde', 0, ['heroic_leap']);
    const rook = leapState.pieces.find((p) => p.side === 'player' && p.type === 'rook' && p.col === 0)!;
    expect(getLegalMoves(leapState, rook).some((m) => m.to.row === 5 && m.to.col === 0)).toBe(true);

    // Lay on Hands: On Turn 4 start, shields both unshielded player King and Queen
    const lohState = createStageState('horde', 0, ['lay_on_hands']);
    lohState.turn = 'boss';
    lohState.turnNumber = 3; // startPlayerTurn increments to 4
    const afterTurn4 = detonateHazardsAndRunBossEffects(lohState, null);
    const king = afterTurn4.pieces.find((p) => p.side === 'player' && p.type === 'king')!;
    const queen = afterTurn4.pieces.find((p) => p.side === 'player' && p.type === 'queen')!;
    expect(afterTurn4.turnNumber).toBe(4);
    expect(king.hasShield).toBe(true);
    expect(queen.hasShield).toBe(true);
  });
});
