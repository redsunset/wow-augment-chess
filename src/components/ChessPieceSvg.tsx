import React from 'react';
import { FactionId, PieceType, Side } from '../game/types';

interface ChessPieceSvgProps {
  type: PieceType;
  side: Side;
  faction: FactionId;
  bossColor: string;
  isBossKing?: boolean;
  hasShield?: boolean;
  isFrozen?: boolean;
}

export const ChessPieceSvg: React.FC<ChessPieceSvgProps> = ({
  type,
  side,
  faction,
  bossColor,
  isBossKing,
  hasShield,
  isFrozen,
}) => {
  const isPlayer = side === 'player';

  const fillPrimary = isPlayer
    ? faction === 'alliance'
      ? '#e8ecf5'
      : '#f4d9c6'
    : '#1d1c24';

  const fillAccent = isPlayer
    ? faction === 'alliance'
      ? '#2d7ff9'
      : '#c92a2a'
    : bossColor;

  const strokeColor = isPlayer
    ? faction === 'alliance'
      ? '#162847'
      : '#3b0e0e'
    : bossColor;

  const glowFilter = isBossKing
    ? `drop-shadow(0 0 8px ${bossColor})`
    : isPlayer
    ? 'drop-shadow(0 3px 4px rgba(0, 0, 0, 0.7))'
    : `drop-shadow(0 3px 5px rgba(0, 0, 0, 0.85))`;

  return (
    <div className="piece-wrapper" style={{ filter: glowFilter }}>
      {hasShield && <div className="piece-shield-aura" title="천상의 보호막 (1회 피격 방어)" />}
      {isFrozen && <div className="piece-frozen-aura" title="빙결 (이동 불가)" />}

      <svg viewBox="0 0 64 64" className="piece-svg" aria-hidden="true">
        {type === 'king' && (
          <g>
            {/* Crown / Boss Horns */}
            {isBossKing ? (
              <>
                <path
                  d="M14 26 C10 14, 18 8, 24 18 L32 8 L40 18 C46 8, 54 14, 50 26 Z"
                  fill={fillAccent}
                  stroke={strokeColor}
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle cx="32" cy="18" r="3.5" fill="#fff6d6" />
              </>
            ) : (
              <>
                <path
                  d="M32 7 V17 M27 12 H37"
                  stroke={fillAccent}
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <path
                  d="M18 27 L22 17 L32 22 L42 17 L46 27 Z"
                  fill={fillAccent}
                  stroke={strokeColor}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </>
            )}
            <path
              d="M20 27 H44 L41 45 H23 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect
              x="16"
              y="45"
              width="32"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="13"
              y="50"
              width="38"
              height="6"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {type === 'queen' && (
          <g>
            <circle cx="14" cy="18" r="3" fill={fillAccent} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="24" cy="13" r="3" fill={fillAccent} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="32" cy="11" r="3.4" fill={fillAccent} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="40" cy="13" r="3" fill={fillAccent} stroke={strokeColor} strokeWidth="1.8" />
            <circle cx="50" cy="18" r="3" fill={fillAccent} stroke={strokeColor} strokeWidth="1.8" />
            <path
              d="M15 21 L23 31 L25 16 L32 29 L39 16 L41 31 L49 21 L44 45 H20 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />
            <rect
              x="17"
              y="45"
              width="30"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="13"
              y="50"
              width="38"
              height="6"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {type === 'rook' && (
          <g>
            <path
              d="M16 14 H23 V20 H28 V14 H36 V20 H41 V14 H48 V25 L43 29 H21 L16 25 Z"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2.3"
              strokeLinejoin="round"
            />
            <path
              d="M22 29 H42 L44 45 H20 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect
              x="15"
              y="45"
              width="34"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="13"
              y="50"
              width="38"
              height="6"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {type === 'bishop' && (
          <g>
            <circle cx="32" cy="11" r="3.5" fill={fillAccent} stroke={strokeColor} strokeWidth="2" />
            <path
              d="M32 15 C22 21, 20 33, 24 44 H40 C44 33, 42 21, 32 15 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M32 22 V32 M27 27 H37"
              stroke={fillAccent}
              strokeWidth="3"
              strokeLinecap="round"
            />
            <rect
              x="18"
              y="44"
              width="28"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="14"
              y="49"
              width="36"
              height="7"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {type === 'knight' && (
          <g>
            <path
              d="M21 46 C21 35, 24 28, 22 23 L17 26 L15 21 C18 15, 25 11, 33 11 L37 15 L44 17 C47 21, 46 27, 42 30 L35 28 C37 34, 42 38, 44 46 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="34" cy="19" r="2.2" fill={fillAccent} />
            <path
              d="M24 14 C20 17, 19 21, 22 25"
              stroke={fillAccent}
              strokeWidth="2.6"
              fill="none"
              strokeLinecap="round"
            />
            <rect
              x="16"
              y="45"
              width="32"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="13"
              y="50"
              width="38"
              height="6"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}

        {type === 'pawn' && (
          <g>
            <circle cx="32" cy="20" r="8" fill={fillPrimary} stroke={strokeColor} strokeWidth="2.5" />
            <circle cx="32" cy="20" r="3" fill={fillAccent} />
            <path
              d="M24 30 H40 L43 46 H21 Z"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect
              x="18"
              y="45"
              width="28"
              height="5"
              rx="2"
              fill={fillAccent}
              stroke={strokeColor}
              strokeWidth="2"
            />
            <rect
              x="15"
              y="50"
              width="34"
              height="6"
              rx="2.5"
              fill={fillPrimary}
              stroke={strokeColor}
              strokeWidth="2.5"
            />
          </g>
        )}
      </svg>
    </div>
  );
};
