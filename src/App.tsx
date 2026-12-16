import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Crown,
  Flame,
  RotateCcw,
  ScrollText,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AugmentIcon } from './components/AugmentIcon';
import { AugmentModal } from './components/AugmentModal';
import { BossIntroModal } from './components/BossIntroModal';
import { ChessBoard } from './components/ChessBoard';
import { FactionSelect } from './components/FactionSelect';
import { chooseBossMove } from './game/ai';
import { AUGMENT_MAP, BOSSES, FACTIONS, MYTHIC_AFFIX_MAP, RARITY_META } from './game/data';
import {
  activateBloodlust,
  activateTimeWarp,
  applyMove,
  createStageState,
  detonateHazardsAndRunBossEffects,
  getLegalMoves,
  getPieceAt,
  getSynergyProgress,
  getThreatenedKings,
  hasAugment,
  rollAugmentChoices,
} from './game/engine';
import {
  clearSavedRun,
  loadMetaProgress,
  loadRun,
  MetaProgress,
  saveMetaProgress,
  saveRun,
} from './game/storage';
import { getMuted, playSound, playSoundsForTransition, setMuted } from './game/sound';
import { AugmentId, Coord, FactionId, GameState, Piece } from './game/types';

type ScreenPhase = 'faction_select' | 'augment_draft' | 'battle';

export const App: React.FC = () => {
  const initialSave = useMemo(() => loadRun(), []);

  const [phase, setPhase] = useState<ScreenPhase>(initialSave?.phase ?? 'faction_select');
  const [faction, setFaction] = useState<FactionId>(initialSave?.faction ?? 'alliance');
  const [stageIndex, setStageIndex] = useState<number>(initialSave?.stageIndex ?? 0);
  const [mythicLevel, setMythicLevel] = useState<number>(initialSave?.mythicLevel ?? 0);
  const [meta, setMeta] = useState<MetaProgress>(() => loadMetaProgress());
  const [ownedAugments, setOwnedAugments] = useState<AugmentId[]>(
    initialSave?.ownedAugments ?? []
  );
  const [draftChoices, setDraftChoices] = useState<AugmentId[]>(initialSave?.draftChoices ?? []);
  const [rerollsLeft, setRerollsLeft] = useState<number>(initialSave?.rerollsLeft ?? 1);
  const [gameState, setGameState] = useState<GameState | null>(initialSave?.gameState ?? null);
  const [selectedPieceId, setSelectedPieceId] = useState<string | null>(null);
  const [hoveredPiece, setHoveredPiece] = useState<Piece | null>(null);
  const [showBossIntro, setShowBossIntro] = useState<boolean>(false);
  const [bossIntroOpenedMidBattle, setBossIntroOpenedMidBattle] = useState<boolean>(false);
  const [muted, setMutedState] = useState<boolean>(() => getMuted());

  // Unlock Mythic+ when clearing Stage 4 (Deathwing) or Stage 5 (Yogg-Saron)
  useEffect(() => {
    if (!gameState) return;
    const clearedRaid =
      gameState.status === 'run_victory' ||
      (gameState.status === 'stage_victory' && stageIndex >= 3);
    if (!clearedRaid) return;

    setMeta((prev) => {
      const nextHighest =
        mythicLevel > 0 ? Math.max(prev.highestMythicCleared, mythicLevel) : prev.highestMythicCleared;
      if (prev.mythicUnlocked && prev.highestMythicCleared === nextHighest) {
        return prev;
      }
      const updated: MetaProgress = {
        mythicUnlocked: true,
        highestMythicCleared: nextHighest,
      };
      saveMetaProgress(updated);
      return updated;
    });
  }, [gameState?.status, stageIndex, mythicLevel]);

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    setMutedState(nextMuted);
    if (!nextMuted) {
      playSound('move');
    }
  };

  // Auto-save active run to localStorage (cleared on landing / run completion)
  useEffect(() => {
    if (phase === 'faction_select') {
      clearSavedRun();
      return;
    }
    if (
      phase === 'battle' &&
      gameState &&
      (gameState.status === 'run_victory' || gameState.status === 'defeat')
    ) {
      clearSavedRun();
      return;
    }
    saveRun({
      version: 1,
      phase,
      faction,
      stageIndex,
      mythicLevel,
      ownedAugments,
      draftChoices,
      rerollsLeft,
      gameState,
    });
  }, [phase, faction, stageIndex, mythicLevel, ownedAugments, draftChoices, rerollsLeft, gameState]);

  // Start a new run with chosen faction -> Boss Info first, then Augment Draft
  const handleSelectFaction = (chosen: FactionId) => {
    setFaction(chosen);
    setStageIndex(0);
    setOwnedAugments([]);
    setDraftChoices(rollAugmentChoices([], 0, mythicLevel));
    setRerollsLeft(mythicLevel > 0 ? 2 : 1);
    setGameState(null);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(true);
    setPhase('augment_draft');
  };

  const handleRerollAugments = () => {
    if (rerollsLeft <= 0) return;
    setDraftChoices(rollAugmentChoices(ownedAugments, stageIndex, mythicLevel));
    setRerollsLeft((r) => r - 1);
  };

  const handleChooseAugment = (augId: AugmentId) => {
    playSound('skill');
    const nextAugments = [...ownedAugments, augId];
    setOwnedAugments(nextAugments);
    const initial = createStageState(faction, stageIndex, nextAugments, mythicLevel);
    setGameState(initial);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(false);
    setPhase('battle');
  };

  const handleNextStage = () => {
    const nextStage = stageIndex + 1;
    setStageIndex(nextStage);
    setDraftChoices(rollAugmentChoices(ownedAugments, nextStage, mythicLevel));
    setRerollsLeft(mythicLevel > 0 ? 2 : 1);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(true);
    setPhase('augment_draft');
  };

  const handleRestartSameFaction = () => {
    handleSelectFaction(faction);
  };

  const handleBackToLanding = () => {
    clearSavedRun();
    setShowBossIntro(false);
    setBossIntroOpenedMidBattle(false);
    setHoveredPiece(null);
    setSelectedPieceId(null);
    setGameState(null);
    setPhase('faction_select');
  };

  // Auto-select locked piece during bonus move (Shadowstep / Windfury)
  useEffect(() => {
    if (gameState?.turn === 'player' && gameState.activePieceLockId) {
      setSelectedPieceId(gameState.activePieceLockId);
    }
  }, [gameState?.activePieceLockId, gameState?.turn]);

  // Trigger Boss AI automatically on boss turn
  useEffect(() => {
    if (phase !== 'battle' || !gameState) return;
    if (gameState.status !== 'playing' || gameState.turn !== 'boss') return;

    const timer = window.setTimeout(() => {
      setGameState((prev) => {
        if (!prev || prev.status !== 'playing' || prev.turn !== 'boss') return prev;
        const bossMove = chooseBossMove(prev);
        const next = detonateHazardsAndRunBossEffects(prev, bossMove);
        playSoundsForTransition(prev, next);
        return next;
      });
    }, 1050);

    return () => window.clearTimeout(timer);
  }, [phase, gameState]);

  const selectedPiece = useMemo(() => {
    if (!gameState || !selectedPieceId) return null;
    return gameState.pieces.find((p) => p.id === selectedPieceId) ?? null;
  }, [gameState, selectedPieceId]);

  const legalMoves = useMemo(() => {
    if (!gameState || !selectedPiece || gameState.turn !== 'player' || gameState.status !== 'playing') {
      return [];
    }
    return getLegalMoves(gameState, selectedPiece);
  }, [gameState, selectedPiece]);

  const { playerKingInDanger, bossKingInDanger } = useMemo(() => {
    if (!gameState) return { playerKingInDanger: false, bossKingInDanger: false };
    return getThreatenedKings(gameState);
  }, [gameState]);

  const handleSquareClick = (coord: Coord) => {
    if (!gameState || gameState.status !== 'playing' || gameState.turn !== 'player') return;

    // 1. If clicking a legal move destination for the currently selected piece
    if (selectedPiece) {
      const targetMove = legalMoves.find(
        (m) => m.to.row === coord.row && m.to.col === coord.col
      );
      if (targetMove) {
        const next = applyMove(gameState, selectedPiece.id, coord);
        playSoundsForTransition(gameState, next);
        setGameState(next);
        setSelectedPieceId(next.activePieceLockId ?? null);
        return;
      }
    }

    // 2. Otherwise select a friendly piece (or inspect enemy piece on touch)
    const clicked = getPieceAt(gameState.pieces, coord.row, coord.col);
    if (clicked) {
      setHoveredPiece(clicked);
    }
    if (clicked && clicked.side === 'player') {
      if (gameState.activePieceLockId && gameState.activePieceLockId !== clicked.id) {
        return;
      }
      if (clicked.frozenTurns > 0) return;
      setSelectedPieceId(clicked.id === selectedPieceId ? null : clicked.id);
    } else {
      setSelectedPieceId(null);
    }
  };

  const synergyProgress = useMemo(() => getSynergyProgress(ownedAugments), [ownedAugments]);

  if (phase === 'faction_select') {
    return (
      <FactionSelect
        meta={meta}
        selectedMythicLevel={mythicLevel}
        onSelectMythicLevel={setMythicLevel}
        onSelectFaction={handleSelectFaction}
      />
    );
  }

  const currentBoss = BOSSES[stageIndex];
  const currentFaction = FACTIONS[faction];
  const hasTimeWarp = Boolean(gameState && hasAugment(gameState, 'time_warp'));
  const hasActiveSkills = Boolean(gameState && (faction === 'horde' || hasTimeWarp));
  const canUseActiveSkill = Boolean(
    gameState && gameState.turn === 'player' && gameState.status === 'playing'
  );

  const handleActivateBloodlust = () => {
    playSound('skill');
    setGameState((prev) => (prev ? activateBloodlust(prev) : prev));
  };

  const handleActivateTimeWarp = () => {
    playSound('skill');
    setGameState((prev) => (prev ? activateTimeWarp(prev) : prev));
  };

  return (
    <div
      className="app-shell"
      style={{
        background: `radial-gradient(circle at 50% 0%, ${currentBoss.themeGlow}, #090c12 58%)`,
      }}
    >
      {/* Top Bar */}
      <header className="top-bar">
        <div className="top-brand">
          <Crown size={20} color="#f3d27a" />
          <span className="brand-title">아제로스 갬빗</span>
          <span className="brand-divider">|</span>
          <span className="brand-stage" style={{ color: currentBoss.themeColor }}>
            STAGE {currentBoss.stage} / {BOSSES.length} · {currentBoss.raidZone}
          </span>
          {mythicLevel > 0 && <span className="mythic-top-pill">신화 +{mythicLevel}</span>}
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="ghost-btn"
            onClick={handleToggleMute}
            aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
            title={muted ? '효과음 켜기' : '효과음 끄기'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          {phase === 'battle' && gameState && (
            <button
              type="button"
              className="ghost-btn boss-info-btn"
              style={{ borderColor: `${currentBoss.themeColor}66`, color: currentBoss.themeColor }}
              onClick={() => {
                setBossIntroOpenedMidBattle(true);
                setShowBossIntro(true);
              }}
            >
              <Flame size={14} />
              <span>보스 정보</span>
            </button>
          )}
          <button type="button" className="ghost-btn" onClick={handleRestartSameFaction}>
            <RotateCcw size={15} />
            <span>새 런</span>
          </button>
          <button type="button" className="ghost-btn" onClick={handleBackToLanding}>
            초기화
          </button>
        </div>
      </header>

      {/* Main 3-Column Battle Layout */}
      {gameState && (
        <main className="battle-layout">
          {/* Left Panel: Raid Progress & Boss Info */}
          <aside className="side-panel">
            <section className="panel-card boss-card" style={{ borderColor: `${currentBoss.themeColor}66` }}>
              <div className="boss-card-head">
                <div
                  className="boss-emblem"
                  style={{
                    borderColor: currentBoss.themeColor,
                    background: currentBoss.themeGlow,
                  }}
                >
                  <Flame size={26} color={currentBoss.themeColor} />
                </div>
                <div>
                  <div className="boss-zone">{currentBoss.raidZone}</div>
                  <h2 className="boss-name" style={{ color: currentBoss.themeColor }}>
                    {currentBoss.name}
                  </h2>
                  <div className="boss-title">{currentBoss.title}</div>
                </div>
              </div>

              <div className="boss-ability-box">
                <div className="boss-ability-title">
                  <span>보스 고유 패턴 · {currentBoss.abilityName}</span>
                  {currentBoss.abilityInterval > 0 && (
                    <span className="cooldown-pill">
                      {currentBoss.abilityInterval -
                        ((gameState.turnNumber - 1) % currentBoss.abilityInterval)}
                      턴 후 발동
                    </span>
                  )}
                </div>
                <p>{currentBoss.abilityDescription}</p>
              </div>

              {gameState.mythicLevel > 0 && gameState.affixes.length > 0 && (
                <div className="mythic-battle-box">
                  <div className="mythic-battle-head">신화 +{gameState.mythicLevel} 어픽스</div>
                  <div className="mythic-battle-list">
                    {gameState.affixes.map((affixId) => {
                      const affix = MYTHIC_AFFIX_MAP[affixId];
                      return (
                        <div key={affix.id} className="mythic-battle-item">
                          <strong style={{ color: affix.color }}>{affix.name}</strong>
                          <span>{affix.shortEffect}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            <section className="panel-card">
              <h3 className="panel-heading">레이드 원정 진행도</h3>
              <div className="stage-list">
                {BOSSES.map((b, idx) => {
                  const cleared =
                    idx < stageIndex || (idx === stageIndex && gameState.status === 'run_victory');
                  const active = idx === stageIndex && gameState.status !== 'run_victory';
                  const isHiddenLocked =
                    Boolean(b.isHidden) &&
                    !cleared &&
                    !active &&
                    !(idx === stageIndex + 1 && gameState.status === 'stage_victory');
                  return (
                    <div
                      key={b.id}
                      className={`stage-row ${active ? 'stage-active' : ''} ${
                        cleared ? 'stage-cleared' : ''
                      } ${isHiddenLocked ? 'stage-hidden-locked' : ''}`}
                    >
                      <span
                        className="stage-dot"
                        style={{
                          background: cleared
                            ? '#1eff00'
                            : active
                              ? b.themeColor
                              : isHiddenLocked
                                ? '#6b3fa0'
                                : '#3a4256',
                        }}
                      />
                      <span className="stage-label">
                        {isHiddenLocked ? `${b.stage}. ??? (히든 보스)` : `${b.stage}. ${b.name}`}
                      </span>
                      <span className="stage-status">
                        {cleared
                          ? '처치'
                          : active
                            ? '전투 중'
                            : isHiddenLocked
                              ? '4단계 클리어 해금'
                              : b.raidZone}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="panel-card rules-card">
              <h3 className="panel-heading">전투 규칙</h3>
              <ul className="rules-list">
                <li>
                  <strong>승리 조건:</strong> 적 보스(킹)를 직접 처치하면 스테이지 승리!
                </li>
                <li>
                  <strong>천상의 보호막:</strong> 금색 테두리 기물은 피격을 1회 방어하고 공격을
                  튕겨냅니다.
                </li>
                <li>
                  <strong>위험 지대:</strong> 붉게 빛나는 용암/대격변 칸은 다음 보스 턴 시작 시
                  폭발합니다.
                </li>
              </ul>
            </section>
          </aside>

          {/* Center: Turn Banner + Interactive Chessboard */}
          <section className="board-column">
            <div className="turn-banner">
              <div className="turn-pill">TURN {gameState.turnNumber}</div>
              <div className="turn-status">
                {gameState.turn === 'player' ? (
                  <>
                    <span className="turn-dot dot-player" />
                    <span>
                      아군 턴{' '}
                      {gameState.playerMovesRemaining > 1 && (
                        <strong className="bonus-text">
                          (남은 이동: {gameState.playerMovesRemaining}회)
                        </strong>
                      )}
                      {gameState.activePieceLockId && (
                        <strong className="bonus-text"> · 추가 행동 기물 이동!</strong>
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="turn-dot dot-boss" />
                    <span>{currentBoss.name}이(가) 수를 고르는 중...</span>
                  </>
                )}
              </div>

              {playerKingInDanger && gameState.status === 'playing' && (
                <div className="danger-pill">
                  <AlertTriangle size={14} /> 아군 킹 위협!
                </div>
              )}
              {gameState.skipNextBossTurn && (
                <div className="timewarp-pill">
                  <Clock size={14} /> 시간 왜곡 예약됨
                </div>
              )}
            </div>

            <ChessBoard
              state={gameState}
              selectedPieceId={selectedPieceId}
              legalMoves={legalMoves}
              playerKingInDanger={playerKingInDanger}
              bossKingInDanger={bossKingInDanger}
              hoveredPiece={hoveredPiece}
              onSquareClick={handleSquareClick}
              onHoverPiece={setHoveredPiece}
            />

            {hasActiveSkills && (
              <div className="mobile-skill-bar" role="region" aria-label="액티브 스킬 빠른 실행">
                {faction === 'horde' && (
                  <button
                    type="button"
                    className="skill-btn skill-bloodlust mobile-skill-btn"
                    disabled={gameState.bloodlustUsed || !canUseActiveSkill}
                    onClick={handleActivateBloodlust}
                  >
                    <Flame size={17} />
                    <span className="mobile-skill-label">
                      <strong>피의 욕망</strong>
                      <small>{gameState.bloodlustUsed ? '사용됨' : '이번 턴 +1 이동'}</small>
                    </span>
                  </button>
                )}

                {hasTimeWarp && (
                  <button
                    type="button"
                    className="skill-btn skill-timewarp mobile-skill-btn"
                    disabled={gameState.timeWarpUsed || !canUseActiveSkill}
                    onClick={handleActivateTimeWarp}
                  >
                    <Clock size={17} />
                    <span className="mobile-skill-label">
                      <strong>시간 왜곡</strong>
                      <small>{gameState.timeWarpUsed ? '사용됨' : '보스 턴 스킵'}</small>
                    </span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Right Panel: Faction Active Skills, Augments & Combat Log */}
          <aside className="side-panel">
            <section className="panel-card">
              <div className="faction-mini-head">
                <div
                  className="faction-mini-badge"
                  style={{ borderColor: currentFaction.color, color: currentFaction.accentColor }}
                >
                  {faction === 'alliance' ? <Shield size={18} /> : <Swords size={18} />}
                </div>
                <div>
                  <div className="faction-mini-name">{currentFaction.name}</div>
                  <div className="faction-mini-trait">
                    {currentFaction.traitName} ({currentFaction.traitType === 'passive' ? '지속' : '액티브'})
                  </div>
                </div>
              </div>

              <div className="active-skills-row">
                {faction === 'horde' && (
                  <button
                    type="button"
                    className="skill-btn skill-bloodlust desktop-active-skill"
                    disabled={gameState.bloodlustUsed || !canUseActiveSkill}
                    onClick={handleActivateBloodlust}
                  >
                    <Flame size={16} />
                    <span>
                      피의 욕망 {gameState.bloodlustUsed ? '(사용됨)' : '(이번 턴 +1 이동)'}
                    </span>
                  </button>
                )}

                {hasTimeWarp && (
                  <button
                    type="button"
                    className="skill-btn skill-timewarp desktop-active-skill"
                    disabled={gameState.timeWarpUsed || !canUseActiveSkill}
                    onClick={handleActivateTimeWarp}
                  >
                    <Clock size={16} />
                    <span>
                      시간 왜곡 {gameState.timeWarpUsed ? '(사용됨)' : '(보스 턴 스킵)'}
                    </span>
                  </button>
                )}

                {faction === 'alliance' && !hasTimeWarp && (
                  <div className="passive-note">
                    빛의 축복 적용 중: 아군 퀸·룩이 천상의 보호막을 지니고 전투를 시작합니다.
                  </div>
                )}
              </div>
            </section>

            <section className="panel-card">
              <h3 className="panel-heading">
                <Sparkles size={15} /> 보유 증강 ({ownedAugments.length})
              </h3>
              {synergyProgress.length > 0 && (
                <div className="synergy-list" aria-label="직업 시너지">
                  {synergyProgress.map(({ synergy, count, active }) => (
                    <div
                      key={synergy.id}
                      className={`synergy-item ${active ? 'synergy-item-active' : 'synergy-item-pending'}`}
                      style={
                        active
                          ? {
                              borderColor: `${synergy.color}99`,
                              background: `${synergy.color}18`,
                            }
                          : undefined
                      }
                    >
                      <div className="synergy-item-top">
                        <span
                          className="synergy-item-title"
                          style={{ color: active ? synergy.color : undefined }}
                        >
                          {synergy.className} · {synergy.name}
                        </span>
                        <span
                          className="synergy-count-pill"
                          style={
                            active
                              ? {
                                  color: synergy.color,
                                  borderColor: `${synergy.color}88`,
                                  background: `${synergy.color}22`,
                                }
                              : undefined
                          }
                        >
                          {count}/{synergy.required} {active ? '활성' : ''}
                        </span>
                      </div>
                      <p className="synergy-item-desc">{synergy.shortEffect}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="owned-augments-list">
                {ownedAugments.map((id) => {
                  const aug = AUGMENT_MAP[id];
                  const rarity = RARITY_META[aug.rarity];
                  return (
                    <div
                      key={id}
                      className="owned-aug-item"
                      style={{ borderColor: rarity.border, background: rarity.bg }}
                    >
                      <div className="owned-aug-top">
                        <AugmentIcon iconKey={aug.iconKey} color={rarity.color} size={16} />
                        <span className="owned-aug-name" style={{ color: rarity.color }}>
                          {aug.name}
                        </span>
                        <span className="owned-aug-tag">{aug.shortTag}</span>
                      </div>
                      <p className="owned-aug-desc">{aug.description}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="panel-card log-card">
              <h3 className="panel-heading">
                <ScrollText size={15} /> 전투 기록
              </h3>
              <div className="combat-log-list">
                {gameState.logs.map((entry) => (
                  <div key={entry.id} className={`log-entry log-${entry.tone}`}>
                    <span className="log-turn">T{entry.turn}</span>
                    <span>{entry.text}</span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </main>
      )}

      {/* Pre-draft Boss Intro Modal (shown BEFORE Augment Draft) */}
      {phase === 'augment_draft' && showBossIntro && (
        <BossIntroModal
          stageIndex={stageIndex}
          isPreDraft
          onClose={() => setShowBossIntro(false)}
        />
      )}

      {/* Augment Draft Modal (shown AFTER Boss Intro) */}
      {phase === 'augment_draft' && !showBossIntro && (
        <AugmentModal
          stageIndex={stageIndex}
          choices={draftChoices}
          ownedAugments={ownedAugments}
          rerollsLeft={rerollsLeft}
          onChoose={handleChooseAugment}
          onReroll={handleRerollAugments}
        />
      )}

      {/* Mid-battle Boss Info Modal */}
      {phase === 'battle' && showBossIntro && gameState && gameState.status === 'playing' && (
        <BossIntroModal
          stageIndex={stageIndex}
          isMidBattle={bossIntroOpenedMidBattle}
          onClose={() => setShowBossIntro(false)}
        />
      )}

      {/* Stage Victory / Run Victory / Defeat Overlay */}
      {phase === 'battle' && gameState && gameState.status !== 'playing' && (
        <div className="modal-backdrop">
          <div
            className={`result-modal ${
              gameState.status === 'run_victory'
                ? 'true-ending-modal'
                : gameState.status === 'stage_victory' && BOSSES[stageIndex + 1]?.isHidden
                  ? 'hidden-unlock-modal'
                  : ''
            }`}
          >
            {gameState.status === 'stage_victory' &&
              (() => {
                const nextBoss = BOSSES[stageIndex + 1];
                const unlocksHidden = Boolean(nextBoss?.isHidden);
                return unlocksHidden ? (
                  <>
                    <div className="result-icon hidden-boss-icon">
                      <Sparkles size={42} color="#b85dff" />
                    </div>
                    <span className="hidden-boss-badge">HIDDEN STAGE UNLOCKED</span>
                    <h2 className="result-title" style={{ color: '#d6a4ff' }}>
                      어둠 속의 속삭임!
                    </h2>
                    <p className="result-desc">
                      <strong>{currentBoss.name}</strong>을(를) 쓰러뜨렸지만, 울두아르 깊은 곳에서
                      고대 신 <strong style={{ color: '#b85dff' }}>{nextBoss.name}</strong>이(가)
                      깨어났습니다! 최후의 증강을 선택해 히든 보스에 도전하시겠습니까?
                    </p>
                    <div className="result-actions">
                      <button
                        type="button"
                        className="primary-btn hidden-boss-cta"
                        onClick={handleNextStage}
                      >
                        히든 보스 [{nextBoss.name}] 도전
                      </button>
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={handleRestartSameFaction}
                      >
                        새 원정 시작
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="result-icon victory-icon">
                      <Trophy size={42} color="#f3d27a" />
                    </div>
                    <h2 className="result-title">보스 격파!</h2>
                    <p className="result-desc">
                      <strong>{currentBoss.name}</strong>을(를) 물리치고 {currentBoss.raidZone}
                      을(를) 정복했습니다! 새로운 증강을 선택해 다음 레이드로 진격하세요.
                    </p>
                    <button type="button" className="primary-btn" onClick={handleNextStage}>
                      다음 보스 확인 및 증강 선택
                    </button>
                  </>
                );
              })()}

            {gameState.status === 'run_victory' && (
              <>
                <div className="result-icon true-ending-icon">
                  <Crown size={46} color="#f3d27a" />
                </div>
                <span className="hidden-boss-badge">TRUE ENDING · 고대 신 격파</span>
                <h2 className="result-title" style={{ color: '#f3d27a' }}>
                  아제로스의 진정한 구원자!
                </h2>
                <p className="result-desc">
                  {currentFaction.name} 원정대가 라그나로스부터 히든 보스{' '}
                  <strong style={{ color: '#b85dff' }}>{currentBoss.name}</strong>까지 모든
                  레이드를 완벽히 정복했습니다! ({gameState.turnNumber}턴 만에 고대 신 처치)
                </p>
                {synergyProgress.some((s) => s.active) && (
                  <div className="result-aug-summary">
                    {synergyProgress
                      .filter((s) => s.active)
                      .map(({ synergy }) => (
                        <span
                          key={synergy.id}
                          className="summary-chip"
                          style={{
                            color: synergy.color,
                            borderColor: `${synergy.color}99`,
                            background: `${synergy.color}1a`,
                          }}
                        >
                          ★ {synergy.className} 2세트: {synergy.name}
                        </span>
                      ))}
                  </div>
                )}
                <div className="result-aug-summary">
                  {ownedAugments.map((id) => {
                    const aug = AUGMENT_MAP[id];
                    return (
                      <span
                        key={id}
                        className="summary-chip"
                        style={{
                          color: RARITY_META[aug.rarity].color,
                          borderColor: RARITY_META[aug.rarity].border,
                        }}
                      >
                        {aug.name}
                      </span>
                    );
                  })}
                </div>
                <div className="result-actions">
                  <button type="button" className="primary-btn" onClick={handleRestartSameFaction}>
                    같은 진영으로 새 원정
                  </button>
                  <button type="button" className="ghost-btn" onClick={handleBackToLanding}>
                    초기화
                  </button>
                </div>
              </>
            )}

            {gameState.status === 'defeat' && (
              <>
                <div className="result-icon defeat-icon">
                  <AlertTriangle size={42} color="#ff5252" />
                </div>
                <h2 className="result-title" style={{ color: '#ff6b6b' }}>
                  원정 실패
                </h2>
                <p className="result-desc">
                  [{currentBoss.raidZone}] {currentBoss.name}에게 아군 킹이 쓰러졌습니다. 새로운
                  증강 조합으로 다시 도전하세요!
                </p>
                <div className="result-actions">
                  <button type="button" className="primary-btn" onClick={handleRestartSameFaction}>
                    다시 도전하기
                  </button>
                  <button type="button" className="ghost-btn" onClick={handleBackToLanding}>
                    초기화
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
