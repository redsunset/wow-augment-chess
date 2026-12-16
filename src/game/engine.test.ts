import { describe, expect, it } from 'vitest';
import { chooseBossMove } from './ai';
import {
  activateBloodlust,
  activateTimeWarp,
  applyMove,
  createStageState,
  detonateHazardsAndRunBossEffects,
  getLegalMoves,
  getSynergyProgress,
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
});
