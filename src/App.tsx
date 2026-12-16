import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Check,
  Clock,
  Copy,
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
import { CodexModal } from './components/CodexModal';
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
  buildDailyShareSummary,
  createSeededRng,
  getDailyChallenge,
  getDailyDraftSeed,
  getTodayDateKey,
} from './game/daily';
import {
  clearSavedRun,
  loadMetaProgress,
  loadRun,
  MetaProgress,
  recordBossDefeat,
  recordDailyAttempt,
  recordDailyClear,
  recordDiscoveredAugments,
  recordRunClear,
  recordRunStart,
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
  const [dailyDateKey, setDailyDateKey] = useState<string | null>(
    initialSave?.dailyDateKey ?? null
  );
  const [draftRerollCount, setDraftRerollCount] = useState<number>(
    initialSave?.draftRerollCount ?? 0
  );
  const [runTurnsSoFar, setRunTurnsSoFar] = useState<number>(initialSave?.runTurnsSoFar ?? 0);
  const [copiedDailySummary, setCopiedDailySummary] = useState<boolean>(false);
  const todayDailyChallenge = useMemo(() => getDailyChallenge(getTodayDateKey()), []);
  const activeDailyChallenge = useMemo(
    () => (dailyDateKey ? getDailyChallenge(dailyDateKey) : null),
    [dailyDateKey]
  );
  const [meta, setMeta] = useState<MetaProgress>(() => {
    const loaded = loadMetaProgress();
    if (initialSave?.ownedAugments?.length) {
      const synced = recordDiscoveredAugments(loaded, initialSave.ownedAugments);
      if (synced !== loaded) {
        saveMetaProgress(synced);
      }
      return synced;
    }
    return loaded;
  });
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
  const [showCodexModal, setShowCodexModal] = useState<boolean>(false);
  const [codexInitialTab, setCodexInitialTab] = useState<'stats' | 'codex'>('stats');
  const [muted, setMutedState] = useState<boolean>(() => getMuted());

  const runSessionRef = useRef<number>(1);
  const recordedStageOutcomeRef = useRef<string | null>(null);
  const runClearCountedRef = useRef<boolean>(false);

  const updateMeta = (updater: (prev: MetaProgress) => MetaProgress) => {
    setMeta((prev) => {
      const next = updater(prev);
      if (next !== prev) {
        saveMetaProgress(next);
      }
      return next;
    });
  };

  const handleOpenCodex = (tab: 'stats' | 'codex' = 'stats') => {
    setCodexInitialTab(tab);
    setShowCodexModal(true);
  };

  // Record boss defeats, Mythic+ unlocks, and run clear stats once per stage victory
  useEffect(() => {
    if (!gameState) return;
    if (gameState.status !== 'stage_victory' && gameState.status !== 'run_victory') return;

    const outcomeKey = `${runSessionRef.current}:${stageIndex}:${gameState.status}`;
    if (recordedStageOutcomeRef.current === outcomeKey) return;
    recordedStageOutcomeRef.current = outcomeKey;

    const totalRunTurns = runTurnsSoFar + gameState.turnNumber;
    const isTrueEnding = gameState.status === 'run_victory';
    const clearedRaid = isTrueEnding || (gameState.status === 'stage_victory' && stageIndex >= 3);

    updateMeta((prev) => {
      let next = recordBossDefeat(prev);
      if (clearedRaid) {
        next = recordRunClear(next, {
          faction,
          mythicLevel,
          totalTurns: totalRunTurns,
          isTrueEnding,
          alreadyCountedClear: runClearCountedRef.current,
        });
        if (dailyDateKey) {
          next = recordDailyClear(next, {
            dateKey: dailyDateKey,
            totalTurns: totalRunTurns,
            isTrueEnding,
          });
        }
        runClearCountedRef.current = true;
      }
      return next;
    });
  }, [
    gameState?.status,
    gameState?.turnNumber,
    stageIndex,
    mythicLevel,
    faction,
    runTurnsSoFar,
    dailyDateKey,
  ]);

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
      dailyDateKey,
      draftRerollCount,
      runTurnsSoFar,
      ownedAugments,
      draftChoices,
      rerollsLeft,
      gameState,
    });
  }, [
    phase,
    faction,
    stageIndex,
    mythicLevel,
    dailyDateKey,
    draftRerollCount,
    runTurnsSoFar,
    ownedAugments,
    draftChoices,
    rerollsLeft,
    gameState,
  ]);

  // Start a new standard run with chosen faction -> Boss Info first, then Augment Draft
  const handleSelectFaction = (chosen: FactionId) => {
    runSessionRef.current += 1;
    recordedStageOutcomeRef.current = null;
    runClearCountedRef.current = false;
    setCopiedDailySummary(false);
    updateMeta((prev) => recordRunStart(prev, chosen));
    setDailyDateKey(null);
    setDraftRerollCount(0);
    setFaction(chosen);
    setStageIndex(0);
    setRunTurnsSoFar(0);
    setOwnedAugments([]);
    setDraftChoices(rollAugmentChoices([], 0, mythicLevel));
    setRerollsLeft(mythicLevel > 0 ? 2 : 1);
    setGameState(null);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(true);
    setPhase('augment_draft');
  };

  // Start today's Daily Raid (Daily Seed)
  const handleStartDailyRaid = () => {
    const config = todayDailyChallenge;
    runSessionRef.current += 1;
    recordedStageOutcomeRef.current = null;
    runClearCountedRef.current = false;
    setCopiedDailySummary(false);
    updateMeta((prev) => {
      let next = recordRunStart(prev, config.faction);
      next = recordDailyAttempt(next, config.dateKey);
      next = recordDiscoveredAugments(next, [config.starterAugment]);
      return next;
    });
    const starterOwned: AugmentId[] = [config.starterAugment];
    const seededRng = createSeededRng(getDailyDraftSeed(config.dateKey, 0, 0));
    setDailyDateKey(config.dateKey);
    setDraftRerollCount(0);
    setMythicLevel(0);
    setFaction(config.faction);
    setStageIndex(0);
    setRunTurnsSoFar(0);
    setOwnedAugments(starterOwned);
    setDraftChoices(rollAugmentChoices(starterOwned, 0, config.affixes.length, seededRng));
    setRerollsLeft(config.rerollsPerStage);
    setGameState(null);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(true);
    setPhase('augment_draft');
  };

  const handleRerollAugments = () => {
    if (rerollsLeft <= 0) return;
    const nextRerollCount = draftRerollCount + 1;
    setDraftRerollCount(nextRerollCount);
    if (dailyDateKey && activeDailyChallenge) {
      const seededRng = createSeededRng(
        getDailyDraftSeed(dailyDateKey, stageIndex, nextRerollCount)
      );
      setDraftChoices(
        rollAugmentChoices(ownedAugments, stageIndex, activeDailyChallenge.affixes.length, seededRng)
      );
    } else {
      setDraftChoices(rollAugmentChoices(ownedAugments, stageIndex, mythicLevel));
    }
    setRerollsLeft((r) => r - 1);
  };

  const handleChooseAugment = (augId: AugmentId) => {
    playSound('skill');
    updateMeta((prev) => recordDiscoveredAugments(prev, [augId]));
    const nextAugments = [...ownedAugments, augId];
    setOwnedAugments(nextAugments);
    const initial =
      dailyDateKey && activeDailyChallenge
        ? createStageState(faction, stageIndex, nextAugments, 0, {
            dailyDateKey,
            customAffixes: activeDailyChallenge.affixes,
          })
        : createStageState(faction, stageIndex, nextAugments, mythicLevel);
    setGameState(initial);
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(false);
    setPhase('battle');
  };

  const handleNextStage = () => {
    const completedStageTurns = gameState?.turnNumber ?? 0;
    const nextStage = stageIndex + 1;
    setRunTurnsSoFar((prev) => prev + completedStageTurns);
    setStageIndex(nextStage);
    setDraftRerollCount(0);
    if (dailyDateKey && activeDailyChallenge) {
      const seededRng = createSeededRng(getDailyDraftSeed(dailyDateKey, nextStage, 0));
      setDraftChoices(
        rollAugmentChoices(ownedAugments, nextStage, activeDailyChallenge.affixes.length, seededRng)
      );
      setRerollsLeft(activeDailyChallenge.rerollsPerStage);
    } else {
      setDraftChoices(rollAugmentChoices(ownedAugments, nextStage, mythicLevel));
      setRerollsLeft(mythicLevel > 0 ? 2 : 1);
    }
    setSelectedPieceId(null);
    setBossIntroOpenedMidBattle(false);
    setShowBossIntro(true);
    setPhase('augment_draft');
  };

  const handleRestartSameFaction = () => {
    if (dailyDateKey) {
      handleStartDailyRaid();
      return;
    }
    handleSelectFaction(faction);
  };

  const handleCopyDailySummary = () => {
    if (!dailyDateKey || !gameState) return;
    const totalTurns = runTurnsSoFar + gameState.turnNumber;
    const clearedStage =
      gameState.status === 'run_victory' || gameState.status === 'stage_victory'
        ? stageIndex + 1
        : stageIndex;
    const summary = buildDailyShareSummary({
      dateKey: dailyDateKey,
      factionName: FACTIONS[faction].name,
      clearedStage,
      totalStages: BOSSES.length,
      totalTurns,
      isTrueEnding: gameState.status === 'run_victory',
      affixNames: gameState.affixes.map((id) => MYTHIC_AFFIX_MAP[id].name),
    });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedDailySummary(true);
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
      <>
        <FactionSelect
          meta={meta}
          selectedMythicLevel={mythicLevel}
          dailyChallenge={todayDailyChallenge}
          onSelectMythicLevel={setMythicLevel}
          onSelectFaction={handleSelectFaction}
          onStartDailyRaid={handleStartDailyRaid}
          onOpenCodex={handleOpenCodex}
        />
        {showCodexModal && (
          <CodexModal
            meta={meta}
            initialTab={codexInitialTab}
            onClose={() => setShowCodexModal(false)}
          />
        )}
      </>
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
          {dailyDateKey && (
            <span className="daily-top-pill">
              <CalendarDays size={12} /> 일일 {dailyDateKey}
            </span>
          )}
          {mythicLevel > 0 && <span className="mythic-top-pill">신화 +{mythicLevel}</span>}
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="ghost-btn"
            onClick={() => handleOpenCodex('codex')}
            aria-label="도감 및 전적 열기"
            title="증강 도감 · 전적"
          >
            <BookOpen size={14} />
            <span>도감</span>
          </button>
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

              {gameState.affixes.length > 0 && (
                <div className="mythic-battle-box">
                  <div className="mythic-battle-head">
                    {dailyDateKey
                      ? `일일 레이드 어픽스 (${dailyDateKey})`
                      : `신화 +${gameState.mythicLevel} 어픽스`}
                  </div>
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
                  {dailyDateKey && (
                    <button
                      type="button"
                      className="ghost-btn daily-share-btn"
                      onClick={handleCopyDailySummary}
                    >
                      {copiedDailySummary ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedDailySummary ? '일일 기록 복사됨' : '일일 기록 복사'}</span>
                    </button>
                  )}
                  <button type="button" className="primary-btn" onClick={handleRestartSameFaction}>
                    {dailyDateKey ? '오늘 일일 시드 재도전' : '같은 진영으로 새 원정'}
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
                  {dailyDateKey && (
                    <button
                      type="button"
                      className="ghost-btn daily-share-btn"
                      onClick={handleCopyDailySummary}
                    >
                      {copiedDailySummary ? <Check size={14} /> : <Copy size={14} />}
                      <span>{copiedDailySummary ? '일일 기록 복사됨' : '일일 기록 복사'}</span>
                    </button>
                  )}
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
      {/* Codex & Stats Dashboard Modal */}
      {showCodexModal && (
        <CodexModal
          meta={meta}
          initialTab={codexInitialTab}
          onClose={() => setShowCodexModal(false)}
        />
      )}
    </div>
  );
};

export default App;
