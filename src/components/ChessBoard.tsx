import React from 'react';
import { Flame, Snowflake, Shield } from 'lucide-react';
import { BOSSES, FACTIONS } from '../game/data';
import { BOARD_SIZE, getPieceAt } from '../game/engine';
import { Coord, GameState, MoveOption, Piece } from '../game/types';
import { ChessPieceSvg } from './ChessPieceSvg';

interface ChessBoardProps {
  state: GameState;
  selectedPieceId: string | null;
  legalMoves: MoveOption[];
  playerKingInDanger: boolean;
  bossKingInDanger: boolean;
  hoveredPiece: Piece | null;
  onSquareClick: (coord: Coord) => void;
  onHoverPiece: (piece: Piece | null) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

const BOSS_PIECE_LABELS: Record<Piece['type'], string> = {
  king: '레이드 보스',
  queen: '보스 부관 (퀸)',
  rook: '정예 수호자 (룩)',
  bishop: '어둠 술사 (비숍)',
  knight: '돌격 기수 (나이트)',
  pawn: '하수인 (폰)',
};

export const ChessBoard: React.FC<ChessBoardProps> = ({
  state,
  selectedPieceId,
  legalMoves,
  playerKingInDanger,
  bossKingInDanger,
  hoveredPiece,
  onSquareClick,
  onHoverPiece,
}) => {
  const boss = BOSSES[state.stageIndex];
  const faction = FACTIONS[state.faction];

  const moveMap = new Map<string, MoveOption>();
  for (const m of legalMoves) {
    moveMap.set(`${m.to.row},${m.to.col}`, m);
  }

  const hazardMap = new Map<string, GameState['hazards'][number]>();
  for (const h of state.hazards) {
    hazardMap.set(`${h.row},${h.col}`, h);
  }

  const rows = Array.from({ length: BOARD_SIZE }, (_, r) => r);
  const cols = Array.from({ length: BOARD_SIZE }, (_, c) => c);

  const bossLastMove = state.lastMove?.side === 'boss' ? state.lastMove : null;
  const bossTrail = (() => {
    if (!bossLastMove) return null;
    const x1 = bossLastMove.from.col * 100 + 50;
    const y1 = bossLastMove.from.row * 100 + 50;
    const x2 = bossLastMove.to.col * 100 + 50;
    const y2 = bossLastMove.to.row * 100 + 50;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return null;
    const ux = dx / dist;
    const uy = dy / dist;
    const startPad = Math.min(16, dist * 0.2);
    const endPad = Math.min(26, dist * 0.3);
    return {
      x1: x1 + ux * startPad,
      y1: y1 + uy * startPad,
      x2: x2 - ux * endPad,
      y2: y2 - uy * endPad,
      originX: x1,
      originY: y1,
    };
  })();

  return (
    <div className="board-container">
      <div
        className="chess-board"
        style={
          {
            boxShadow: `0 0 42px ${boss.themeGlow}, 0 18px 40px rgba(0, 0, 0, 0.75)`,
            borderColor: `${boss.themeColor}66`,
            '--boss-trail-color': boss.themeColor,
            '--boss-trail-glow': boss.themeGlow,
          } as React.CSSProperties
        }
      >
        {rows.map((row) =>
          cols.map((col) => {
            const isLight = (row + col) % 2 === 0;
            const piece = getPieceAt(state.pieces, row, col);
            const moveOpt = moveMap.get(`${row},${col}`);
            const hazard = hazardMap.get(`${row},${col}`);
            const isSelected = Boolean(piece && piece.id === selectedPieceId);
            const isPlayerLastMove =
              state.lastMove?.side === 'player' &&
              ((state.lastMove.from.row === row && state.lastMove.from.col === col) ||
                (state.lastMove.to.row === row && state.lastMove.to.col === col));
            const isBossMoveFrom = Boolean(
              bossLastMove &&
                bossLastMove.from.row === row &&
                bossLastMove.from.col === col
            );
            const isBossMoveTo = Boolean(
              bossLastMove &&
                bossLastMove.to.row === row &&
                bossLastMove.to.col === col
            );
            const isLockedPiece = Boolean(
              state.activePieceLockId && piece && piece.id === state.activePieceLockId
            );
            const isKingDanger =
              (playerKingInDanger && piece?.side === 'player' && piece.type === 'king') ||
              (bossKingInDanger && piece?.side === 'boss' && piece.type === 'king');

            const squarePings = state.effectPings.filter((p) => p.row === row && p.col === col);

            return (
              <button
                key={`${row}-${col}`}
                type="button"
                className={[
                  'board-square',
                  isLight ? 'sq-light' : 'sq-dark',
                  isSelected ? 'sq-selected' : '',
                  isPlayerLastMove ? 'sq-last-move' : '',
                  isBossMoveFrom ? 'sq-boss-move-from' : '',
                  isBossMoveTo ? 'sq-boss-move-to' : '',
                  moveOpt?.isCapture ? 'sq-capture' : '',
                  hazard ? (hazard.kind === 'madness' ? 'sq-hazard sq-hazard-void' : 'sq-hazard') : '',
                  isKingDanger ? 'sq-king-danger' : '',
                  isLockedPiece ? 'sq-bonus-lock' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onSquareClick({ row, col })}
                onMouseEnter={() => onHoverPiece(piece ?? null)}
                onMouseLeave={() => onHoverPiece(null)}
                aria-label={`${FILES[col]}${8 - row}`}
              >
                {col === 0 && <span className="coord-rank">{8 - row}</span>}
                {row === 7 && <span className="coord-file">{FILES[col]}</span>}

                {hazard && (
                  <div
                    className="hazard-overlay"
                    title={
                      hazard.kind === 'madness'
                        ? '공허 균열: 다음 보스 턴 시작 시 폭발!'
                        : '다음 보스 턴 시작 시 폭발!'
                    }
                  >
                    <Flame
                      size={18}
                      className={`hazard-icon ${hazard.kind === 'madness' ? 'hazard-icon-void' : ''}`}
                    />
                  </div>
                )}

                {moveOpt && !moveOpt.isCapture && <span className="move-dot" />}
                {moveOpt && moveOpt.isCapture && <span className="capture-ring" />}

                {piece && (
                  <ChessPieceSvg
                    type={piece.type}
                    side={piece.side}
                    faction={state.faction}
                    bossColor={boss.themeColor}
                    isBossKing={piece.isBossKing}
                    hasShield={piece.hasShield}
                    isFrozen={piece.frozenTurns > 0}
                  />
                )}

                {squarePings.map((ping) => (
                  <span
                    key={ping.id}
                    className="effect-ping"
                    style={{ color: ping.color, borderColor: ping.color }}
                  >
                    {ping.label}
                  </span>
                ))}
              </button>
            );
          })
        )}
        {bossTrail && (
          <svg
            key={`${state.turnNumber}-${bossLastMove?.from.row}-${bossLastMove?.from.col}-${bossLastMove?.to.row}-${bossLastMove?.to.col}`}
            className="boss-move-trail-svg"
            viewBox="0 0 800 800"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="boss-trail-arrow"
                viewBox="0 0 12 12"
                refX="9"
                refY="6"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto"
              >
                <path d="M1 1.5 L11 6 L1 10.5 L3.2 6 Z" fill={boss.themeColor} />
              </marker>
            </defs>
            <circle
              cx={bossTrail.originX}
              cy={bossTrail.originY}
              r="14"
              fill="none"
              stroke={boss.themeColor}
              strokeWidth="4"
              strokeDasharray="6 4"
              opacity="0.75"
            />
            <line
              x1={bossTrail.x1}
              y1={bossTrail.y1}
              x2={bossTrail.x2}
              y2={bossTrail.y2}
              stroke={boss.themeColor}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray="16 10"
              markerEnd="url(#boss-trail-arrow)"
              className="boss-move-trail-line"
            />
          </svg>
        )}
      </div>

      {/* Piece Inspector Bar */}
      <div className="inspector-bar">
        {hoveredPiece ? (
          <div className="inspector-content">
            <span
              className="inspector-side"
              style={{
                color: hoveredPiece.side === 'player' ? faction.accentColor : boss.themeColor,
              }}
            >
              {hoveredPiece.side === 'player'
                ? faction.pieceNames[hoveredPiece.type]
                : hoveredPiece.isBossKing
                ? `${boss.name} (${boss.title})`
                : BOSS_PIECE_LABELS[hoveredPiece.type]}
            </span>
            <div className="inspector-badges">
              {hoveredPiece.hasShield && (
                <span className="status-badge badge-shield">
                  <Shield size={12} /> 천상의 보호막
                </span>
              )}
              {hoveredPiece.frozenTurns > 0 && (
                <span className="status-badge badge-frozen">
                  <Snowflake size={12} /> 빙결 ({hoveredPiece.frozenTurns}턴)
                </span>
              )}
              {!hoveredPiece.hasShield && hoveredPiece.frozenTurns <= 0 && (
                <span className="status-badge badge-normal">상태 정상</span>
              )}
            </div>
          </div>
        ) : (
          <span className="inspector-placeholder">
            기물을 탭하거나 마우스를 올리면 직업과 보호막·빙결 상태를 확인할 수 있습니다.
          </span>
        )}
      </div>
    </div>
  );
};
