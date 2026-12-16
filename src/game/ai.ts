import { applyMove, getLegalMoves } from './engine';
import { Coord, GameState, PieceType } from './types';

const PIECE_VALUES: Record<PieceType, number> = {
  pawn: 10,
  knight: 32,
  bishop: 34,
  rook: 52,
  queen: 95,
  king: 10000,
};

function evaluateBoard(state: GameState): number {
  if (state.status === 'defeat') return 100000;
  if (state.status === 'stage_victory' || state.status === 'run_victory') return -100000;

  let score = 0;
  const hazardKeys = new Set(state.hazards.map((h) => `${h.row},${h.col}`));

  for (const p of state.pieces) {
    const base = PIECE_VALUES[p.type];
    const shieldBonus = p.hasShield ? Math.min(25, base * 0.4) : 0;
    const centerBonus =
      (3.5 - Math.abs(p.col - 3.5)) * 0.8 + (3.5 - Math.abs(p.row - 3.5)) * 0.5;
    const advanceBonus =
      p.type === 'pawn'
        ? p.side === 'boss'
          ? p.row * 1.4
          : (7 - p.row) * 1.4
        : 0;
    const hazardPenalty = hazardKeys.has(`${p.row},${p.col}`) ? (p.hasShield ? 10 : base * 0.6) : 0;

    const total = base + shieldBonus + centerBonus + advanceBonus - hazardPenalty;
    score += p.side === 'boss' ? total : -total;
  }

  return score;
}

export function chooseBossMove(state: GameState): { pieceId: string; to: Coord } | null {
  if (state.status !== 'playing' || state.turn !== 'boss') return null;

  const bossPieces = state.pieces.filter((p) => p.side === 'boss' && p.frozenTurns <= 0);
  const candidates: Array<{ pieceId: string; to: Coord; score: number }> = [];

  for (const piece of bossPieces) {
    const moves = getLegalMoves(state, piece, true);
    for (const m of moves) {
      const afterBoss = applyMove(state, piece.id, m.to);
      if (afterBoss.status === 'defeat') {
        // Immediate lethal on player King!
        return { pieceId: piece.id, to: m.to };
      }

      // 2-ply: simulate best immediate player response (capture-heavy)
      let worstReplyScore = evaluateBoard(afterBoss);
      const simForPlayer: GameState = { ...afterBoss, turn: 'player', activePieceLockId: null };
      const playerPieces = simForPlayer.pieces.filter(
        (p) => p.side === 'player' && p.frozenTurns <= 0
      );

      let foundReply = false;
      for (const pp of playerPieces) {
        const pMoves = getLegalMoves(simForPlayer, pp, true);
        for (const pm of pMoves) {
          if (!pm.isCapture) continue;
          foundReply = true;
          const afterPlayer = applyMove(simForPlayer, pp.id, pm.to);
          const replyScore = evaluateBoard(afterPlayer);
          if (replyScore < worstReplyScore) {
            worstReplyScore = replyScore;
          }
        }
      }

      // Slight random jitter so games feel organic
      const jitter = (Math.random() - 0.5) * 1.6;
      const finalScore = (foundReply ? worstReplyScore : evaluateBoard(afterBoss)) + jitter;
      candidates.push({ pieceId: piece.id, to: m.to, score: finalScore });
    }
  }

  if (candidates.length === 0) return null;

  candidates.sort((a, b) => b.score - a.score);
  return { pieceId: candidates[0].pieceId, to: candidates[0].to };
}
