import { describe, expect, it } from 'vitest';
import { chooseBossMove } from './ai';
import {
  activateBloodlust,
  activateTimeWarp,
  applyMove,
  createStageState,
  detonateHazardsAndRunBossEffects,
  getLegalMoves,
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
});
