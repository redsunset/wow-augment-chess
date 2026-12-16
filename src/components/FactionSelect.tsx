import React from 'react';
import { Shield, Swords, Flame, Crown } from 'lucide-react';
import { BOSSES, FACTIONS } from '../game/data';
import { FactionId } from '../game/types';

interface FactionSelectProps {
  onSelectFaction: (faction: FactionId) => void;
}

export const FactionSelect: React.FC<FactionSelectProps> = ({ onSelectFaction }) => {
  return (
    <div className="landing-screen">
      <div className="landing-hero">
        <div className="hero-badge">WORLD OF WARCRAFT ROGUELIKE CHESS</div>
        <h1 className="hero-title">아제로스 갬빗</h1>
        <p className="hero-subtitle">
          진영을 선택하고 워크래프트 증강(특성·전설 유물)을 조합하여 4인의 아제로스 레이드 보스를
          격파하세요.
        </p>

        <div className="raid-roadmap">
          {BOSSES.map((boss) => (
            <div
              key={boss.id}
              className="roadmap-chip"
              style={{ borderColor: `${boss.themeColor}66` }}
            >
              <span className="roadmap-stage" style={{ color: boss.themeColor }}>
                STAGE {boss.stage}
              </span>
              <span className="roadmap-boss">{boss.name}</span>
              <span className="roadmap-zone">{boss.raidZone}</span>
            </div>
          ))}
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
                {faction.name}(으)로 원정 시작
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
