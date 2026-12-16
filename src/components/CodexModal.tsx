import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Crown,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  X,
} from 'lucide-react';
import { AUGMENTS, FACTIONS, RARITY_META } from '../game/data';
import { MetaProgress } from '../game/storage';
import { FactionId, Rarity } from '../game/types';
import { AugmentIcon } from './AugmentIcon';

interface CodexModalProps {
  meta: MetaProgress;
  initialTab?: 'stats' | 'codex';
  onClose: () => void;
}

const RARITY_ORDER: Rarity[] = ['uncommon', 'rare', 'epic', 'legendary'];

export const CodexModal: React.FC<CodexModalProps> = ({
  meta,
  initialTab = 'stats',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'stats' | 'codex'>(initialTab);
  const [rarityFilter, setRarityFilter] = useState<Rarity | 'all'>('all');
  const [discoveryFilter, setDiscoveryFilter] = useState<'all' | 'discovered' | 'undiscovered'>(
    'all'
  );

  const discoveredSet = useMemo(
    () => new Set(meta.discoveredAugments),
    [meta.discoveredAugments]
  );

  const totalAugments = AUGMENTS.length;
  const discoveredCount = discoveredSet.size;
  const discoveryPercent =
    totalAugments > 0 ? Math.round((discoveredCount / totalAugments) * 100) : 0;

  const totalRuns = meta.stats.alliance.runs + meta.stats.horde.runs;
  const totalClears = meta.stats.alliance.clears + meta.stats.horde.clears;
  const totalTrueClears = meta.stats.alliance.trueClears + meta.stats.horde.trueClears;
  const dailyClearsCount = Object.values(meta.dailyRecords ?? {}).filter((r) => r.cleared).length;

  const overallBestTurns = useMemo(() => {
    const candidates = [meta.stats.alliance.bestTurns, meta.stats.horde.bestTurns].filter(
      (v): v is number => v !== null
    );
    return candidates.length > 0 ? Math.min(...candidates) : null;
  }, [meta.stats]);

  const filteredAugments = useMemo(() => {
    return AUGMENTS.filter((aug) => {
      if (rarityFilter !== 'all' && aug.rarity !== rarityFilter) return false;
      const isFound = discoveredSet.has(aug.id);
      if (discoveryFilter === 'discovered' && !isFound) return false;
      if (discoveryFilter === 'undiscovered' && isFound) return false;
      return true;
    });
  }, [rarityFilter, discoveryFilter, discoveredSet]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="codex-modal"
        role="dialog"
        aria-modal="true"
        aria-label="증강 도감 및 전적 대시보드"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="codex-modal-header">
          <div className="codex-title-group">
            <BookOpen size={20} color="#f3d27a" />
            <div>
              <h2 className="codex-modal-title">원정 기록실 · 도감 & 전적</h2>
              <p className="codex-modal-sub">
                증강 수집률 {discoveredCount}/{totalAugments} ({discoveryPercent}%) · 누적 보스 처치{' '}
                {meta.totalBossesDefeated}회
              </p>
            </div>
          </div>

          <button
            type="button"
            className="ghost-btn codex-close-btn"
            onClick={onClose}
            aria-label="닫기"
          >
            <X size={16} />
          </button>
        </div>

        <div className="codex-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stats'}
            className={`codex-tab-btn ${activeTab === 'stats' ? 'codex-tab-active' : ''}`}
            onClick={() => setActiveTab('stats')}
          >
            <BarChart3 size={15} />
            <span>전적 대시보드</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'codex'}
            className={`codex-tab-btn ${activeTab === 'codex' ? 'codex-tab-active' : ''}`}
            onClick={() => setActiveTab('codex')}
          >
            <Sparkles size={15} />
            <span>
              증강 도감 ({discoveredCount}/{totalAugments})
            </span>
          </button>
        </div>

        {activeTab === 'stats' ? (
          <div className="codex-body">
            <div className="stats-summary-grid">
              <div className="stat-tile">
                <span className="stat-tile-label">총 원정 횟수</span>
                <strong className="stat-tile-value">{totalRuns}</strong>
                <span className="stat-tile-sub">처치한 보스 {meta.totalBossesDefeated}기</span>
              </div>
              <div className="stat-tile">
                <span className="stat-tile-label">레이드 클리어</span>
                <strong className="stat-tile-value" style={{ color: '#f3d27a' }}>
                  {totalClears}
                </strong>
                <span className="stat-tile-sub">진 엔딩(요그사론) {totalTrueClears}회</span>
              </div>
              <div className="stat-tile">
                <span className="stat-tile-label">최단 클리어 턴</span>
                <strong className="stat-tile-value" style={{ color: '#3ec5ff' }}>
                  {overallBestTurns !== null ? `${overallBestTurns}턴` : '-'}
                </strong>
                <span className="stat-tile-sub">전 스테이지 합산 기준</span>
              </div>
              <div className="stat-tile">
                <span className="stat-tile-label">최고 신화+ 기록</span>
                <strong className="stat-tile-value" style={{ color: '#ff8080' }}>
                  {meta.highestMythicCleared > 0
                    ? `신화 +${meta.highestMythicCleared}`
                    : meta.mythicUnlocked
                      ? '해금됨'
                      : '미해금'}
                </strong>
                <span className="stat-tile-sub">
                  일일 레이드 {dailyClearsCount}회 클리어 · 도감 {discoveryPercent}%
                </span>
              </div>
            </div>

            <div className="faction-stats-grid">
              {(['alliance', 'horde'] as FactionId[]).map((fid) => {
                const faction = FACTIONS[fid];
                const fStats = meta.stats[fid];
                const winRate =
                  fStats.runs > 0 ? Math.round((fStats.clears / fStats.runs) * 100) : 0;
                return (
                  <div
                    key={fid}
                    className="faction-stat-card"
                    style={{ borderColor: `${faction.color}66` }}
                  >
                    <div className="faction-stat-head">
                      <div
                        className="faction-stat-badge"
                        style={{
                          borderColor: faction.color,
                          background: `${faction.color}22`,
                          color: faction.accentColor,
                        }}
                      >
                        {fid === 'alliance' ? <Shield size={18} /> : <Swords size={18} />}
                      </div>
                      <div>
                        <div className="faction-stat-name">{faction.name}</div>
                        <div className="faction-stat-sub">
                          {faction.traitName} · 클리어율 {winRate}%
                        </div>
                      </div>
                    </div>

                    <div className="faction-stat-metrics">
                      <div>
                        <span>출정</span>
                        <strong>{fStats.runs}회</strong>
                      </div>
                      <div>
                        <span>클리어</span>
                        <strong>{fStats.clears}회</strong>
                      </div>
                      <div>
                        <span>진 엔딩</span>
                        <strong>
                          <Crown size={12} color="#f3d27a" /> {fStats.trueClears}회
                        </strong>
                      </div>
                      <div>
                        <span>최단 턴</span>
                        <strong>{fStats.bestTurns !== null ? `${fStats.bestTurns}턴` : '-'}</strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="codex-rarity-progress-card">
              <div className="codex-progress-head">
                <span>
                  <Trophy size={14} color="#f3d27a" /> 등급별 증강 수집 현황
                </span>
                <strong>
                  {discoveredCount} / {totalAugments} ({discoveryPercent}%)
                </strong>
              </div>
              <div className="codex-progress-bar">
                <div
                  className="codex-progress-fill"
                  style={{ width: `${discoveryPercent}%` }}
                />
              </div>
              <div className="codex-rarity-counts">
                {RARITY_ORDER.map((rarity) => {
                  const totalByRarity = AUGMENTS.filter((a) => a.rarity === rarity).length;
                  const foundByRarity = AUGMENTS.filter(
                    (a) => a.rarity === rarity && discoveredSet.has(a.id)
                  ).length;
                  const rMeta = RARITY_META[rarity];
                  return (
                    <span
                      key={rarity}
                      className="codex-rarity-chip"
                      style={{
                        color: rMeta.color,
                        borderColor: rMeta.border,
                        background: rMeta.bg,
                      }}
                    >
                      {rMeta.label} {foundByRarity}/{totalByRarity}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="codex-body">
            <div className="codex-filters">
              <div className="codex-filter-group">
                <button
                  type="button"
                  className={`codex-filter-pill ${rarityFilter === 'all' ? 'active' : ''}`}
                  onClick={() => setRarityFilter('all')}
                >
                  전체 등급
                </button>
                {RARITY_ORDER.map((rarity) => {
                  const rMeta = RARITY_META[rarity];
                  const active = rarityFilter === rarity;
                  return (
                    <button
                      key={rarity}
                      type="button"
                      className={`codex-filter-pill ${active ? 'active' : ''}`}
                      style={
                        active
                          ? {
                              color: rMeta.color,
                              borderColor: rMeta.border,
                              background: rMeta.bg,
                            }
                          : undefined
                      }
                      onClick={() => setRarityFilter(rarity)}
                    >
                      {rMeta.label}
                    </button>
                  );
                })}
              </div>

              <div className="codex-filter-group">
                {(
                  [
                    ['all', '모두'],
                    ['discovered', '발견'],
                    ['undiscovered', '미발견'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`codex-filter-pill ${discoveryFilter === key ? 'active' : ''}`}
                    onClick={() => setDiscoveryFilter(key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredAugments.length === 0 ? (
              <div className="codex-empty">
                <Skull size={24} color="#6f7d99" />
                <p>선택한 조건에 해당하는 증강이 없습니다.</p>
              </div>
            ) : (
              <div className="codex-grid">
                {filteredAugments.map((aug) => {
                  const isFound = discoveredSet.has(aug.id);
                  const rMeta = RARITY_META[aug.rarity];
                  return (
                    <div
                      key={aug.id}
                      className={`codex-card ${isFound ? '' : 'codex-card-locked'}`}
                      style={
                        isFound
                          ? { borderColor: rMeta.border, background: rMeta.bg }
                          : undefined
                      }
                    >
                      <div className="codex-card-top">
                        <div
                          className="codex-card-icon"
                          style={
                            isFound
                              ? { borderColor: rMeta.border, background: 'rgba(9, 12, 18, 0.55)' }
                              : undefined
                          }
                        >
                          {isFound ? (
                            <AugmentIcon iconKey={aug.iconKey} color={rMeta.color} size={18} />
                          ) : (
                            <Lock size={16} color="#6c7894" />
                          )}
                        </div>
                        <div className="codex-card-meta">
                          <div className="codex-card-pills">
                            <span
                              className="rarity-pill"
                              style={{
                                color: isFound ? rMeta.color : '#8b97b2',
                                borderColor: isFound ? rMeta.border : 'rgba(255,255,255,0.14)',
                              }}
                            >
                              {rMeta.label}
                            </span>
                            <span className="class-pill">{aug.wowClass}</span>
                          </div>
                          <h3
                            className="codex-card-name"
                            style={{ color: isFound ? rMeta.color : '#7e8aa6' }}
                          >
                            {isFound ? aug.name : '??? (미발견 증강)'}
                          </h3>
                        </div>
                      </div>
                      <p className="codex-card-desc">
                        {isFound
                          ? aug.description
                          : '원정 중 드래프트에서 이 증강을 선택하면 도감에 기록됩니다.'}
                      </p>
                      {isFound && <span className="codex-card-tag">{aug.shortTag}</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
