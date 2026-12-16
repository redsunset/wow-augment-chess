import React from 'react';
import { Shield, Swords, Flame, Crown, Lock, Skull } from 'lucide-react';
import {
  BOSSES,
  FACTIONS,
  getAffixesForMythicLevel,
  MAX_MYTHIC_LEVEL,
  MYTHIC_AFFIX_MAP,
} from '../game/data';
import { MetaProgress } from '../game/storage';
import { FactionId } from '../game/types';

interface FactionSelectProps {
  meta: MetaProgress;
  selectedMythicLevel: number;
  onSelectMythicLevel: (level: number) => void;
  onSelectFaction: (faction: FactionId) => void;
}

export const FactionSelect: React.FC<FactionSelectProps> = ({
  meta,
  selectedMythicLevel,
  onSelectMythicLevel,
  onSelectFaction,
}) => {
  const maxSelectableMythic = meta.mythicUnlocked
    ? Math.min(MAX_MYTHIC_LEVEL, meta.highestMythicCleared + 1)
    : 0;
  const activeAffixes = getAffixesForMythicLevel(selectedMythicLevel);

  return (
    <div className="landing-screen">
      <div className="landing-hero">
        <div className="hero-badge">WORLD OF WARCRAFT ROGUELIKE CHESS</div>
        <h1 className="hero-title">아제로스 갬빗</h1>
        <p className="hero-subtitle">
          진영을 선택하고 워크래프트 증강(특성·전설 유물)과 직업 시너지를 조합하여 아제로스 레이드
          보스들을 격파하세요.
        </p>

        <div className="raid-roadmap">
          {BOSSES.map((boss) => {
            const hideDetails = Boolean(boss.isHidden) && !meta.mythicUnlocked;
            return (
              <div
                key={boss.id}
                className={`roadmap-chip ${hideDetails ? 'roadmap-chip-hidden' : ''}`}
                style={{ borderColor: `${boss.themeColor}66` }}
              >
                <span className="roadmap-stage" style={{ color: boss.themeColor }}>
                  {boss.isHidden ? `HIDDEN ${boss.stage}` : `STAGE ${boss.stage}`}
                </span>
                <span className="roadmap-boss">{hideDetails ? '???' : boss.name}</span>
                <span className="roadmap-zone">
                  {hideDetails ? '4단계 클리어 해금' : boss.raidZone}
                </span>
              </div>
            );
          })}
        </div>

        {/* Difficulty / Mythic+ Keystone Selector */}
        <div className="mythic-selector-panel" role="region" aria-label="난이도 선택">
          <div className="mythic-selector-head">
            <span className="mythic-selector-title">
              <Skull size={15} color={selectedMythicLevel > 0 ? '#ff6b6b' : '#f3d27a'} />
              <span>레이드 난이도</span>
            </span>
            {!meta.mythicUnlocked ? (
              <span className="mythic-lock-hint">
                <Lock size={12} /> 4단계(데스윙) 이상 클리어 시 신화+ 해금
              </span>
            ) : (
              <span className="mythic-unlocked-hint">
                최고 신화 기록: {meta.highestMythicCleared > 0 ? `신화 +${meta.highestMythicCleared}` : '해금됨'}
              </span>
            )}
          </div>

          <div className="mythic-tier-buttons">
            <button
              type="button"
              className={`mythic-tier-btn ${selectedMythicLevel === 0 ? 'mythic-tier-active' : ''}`}
              onClick={() => onSelectMythicLevel(0)}
            >
              일반 (Normal)
            </button>
            {[1, 2, 3].map((lvl) => {
              const unlocked = lvl <= maxSelectableMythic;
              return (
                <button
                  key={lvl}
                  type="button"
                  disabled={!unlocked}
                  className={`mythic-tier-btn mythic-tier-hard ${
                    selectedMythicLevel === lvl ? 'mythic-tier-active-hard' : ''
                  }`}
                  onClick={() => onSelectMythicLevel(lvl)}
                >
                  {!unlocked && <Lock size={12} />}
                  <span>신화 +{lvl}</span>
                </button>
              );
            })}
          </div>

          {selectedMythicLevel > 0 ? (
            <div className="mythic-affix-preview">
              <div className="mythic-affix-pills">
                {activeAffixes.map((affixId) => {
                  const affix = MYTHIC_AFFIX_MAP[affixId];
                  return (
                    <span
                      key={affix.id}
                      className="mythic-affix-pill"
                      style={{
                        color: affix.color,
                        borderColor: `${affix.color}88`,
                        background: `${affix.color}1a`,
                      }}
                      title={affix.description}
                    >
                      <strong>{affix.name}</strong> · {affix.shortEffect}
                    </span>
                  );
                })}
              </div>
              <div className="mythic-bonus-note">
                신화+ 보상: 드래프트 리롤 +1회(총 2회) & 영웅/전설 증강 출현율 상승
              </div>
            </div>
          ) : (
            <div className="mythic-normal-note">
              기본 5단계 레이드 (히든 보스 요그사론 포함). 올클리어 시 신화+ 쐐기돌 어픽스가
              해금됩니다.
            </div>
          )}
        </div>
      </div>

      <div className="faction-grid">
        {(['alliance', 'horde'] as FactionId[]).map((fid) => {
          const faction = FACTIONS[fid];
          const isAlliance = fid === 'alliance';
          return (
            <button
              key={fid}
              type="button"
              className={`faction-card faction-${fid}`}
              onClick={() => onSelectFaction(fid)}
            >
              <div className="faction-header">
                <div
                  className="faction-crest"
                  style={{
                    borderColor: faction.color,
                    background: `${faction.color}22`,
                  }}
                >
                  {isAlliance ? (
                    <Shield size={36} color={faction.accentColor} />
                  ) : (
                    <Swords size={36} color={faction.accentColor} />
                  )}
                </div>
                <div>
                  <div className="faction-eng" style={{ color: faction.accentColor }}>
                    {faction.englishName.toUpperCase()}
                  </div>
                  <h2 className="faction-name">{faction.name}</h2>
                  <div className="faction-sub">{faction.subtitle}</div>
                </div>
              </div>

              <div className="faction-trait-box">
                <div className="faction-trait-head">
                  {isAlliance ? <Crown size={16} /> : <Flame size={16} />}
                  <span>
                    진영 고유 능력 · <strong>{faction.traitName}</strong> (
                    {faction.traitType === 'passive' ? '지속' : '액티브'})
                  </span>
                </div>
                <p>{faction.traitDescription}</p>
              </div>

              <div className="faction-pieces-preview">
                <span>킹: {faction.pieceNames.king}</span>
                <span>퀸: {faction.pieceNames.queen}</span>
                <span>룩: {faction.pieceNames.rook}</span>
                <span>비숍: {faction.pieceNames.bishop}</span>
              </div>

              <div
                className="faction-cta"
                style={{
                  background: `linear-gradient(135deg, ${faction.color}, ${faction.color}cc)`,
                }}
              >
                {selectedMythicLevel > 0
                  ? `${faction.name} · 신화 +${selectedMythicLevel} 출정`
                  : `${faction.name}(으)로 원정 시작`}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
