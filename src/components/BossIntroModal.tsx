import React from 'react';
import { Flame, Shield, Swords } from 'lucide-react';
import { BOSSES } from '../game/data';

interface BossIntroModalProps {
  stageIndex: number;
  isMidBattle?: boolean;
  isPreDraft?: boolean;
  onClose: () => void;
}

export const BossIntroModal: React.FC<BossIntroModalProps> = ({
  stageIndex,
  isMidBattle = false,
  isPreDraft = false,
  onClose,
}) => {
  const boss = BOSSES[stageIndex];
  const shieldedCount = boss.pieces.filter((p) => p.hasShield).length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="boss-intro-modal"
        style={{
          borderColor: `${boss.themeColor}88`,
          boxShadow: `0 0 40px ${boss.themeGlow}, 0 20px 50px rgba(0, 0, 0, 0.85)`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="boss-intro-stage" style={{ color: boss.themeColor }}>
          {boss.isHidden
            ? `HIDDEN BOSS · STAGE ${boss.stage} · ${boss.raidZone}`
            : `STAGE ${boss.stage} / ${BOSSES.length} · ${boss.raidZone}`}
        </div>

        <div
          className="boss-intro-emblem"
          style={{
            borderColor: boss.themeColor,
            background: boss.themeGlow,
          }}
        >
          <Flame size={34} color={boss.themeColor} />
        </div>

        <h2 className="boss-intro-name" style={{ color: boss.themeColor }}>
          {boss.name}
        </h2>
        <div className="boss-intro-title">{boss.title}</div>
        <p className="boss-intro-quote">“{boss.quote}”</p>

        <div className="boss-intro-ability">
          <div className="boss-intro-ability-head">
            <span>보스 고유 기믹 · {boss.abilityName}</span>
            {boss.abilityInterval > 0 ? (
              <span className="cooldown-pill">매 {boss.abilityInterval}턴 발동</span>
            ) : (
              <span className="cooldown-pill">상시 지속</span>
            )}
          </div>
          <p>{boss.abilityDescription}</p>
        </div>

        <div className="boss-intro-stats">
          <span>
            <Swords size={13} /> 적 기물 {boss.pieces.length}기
          </span>
          <span>
            <Shield size={13} /> 시작 보호막 {shieldedCount}기
          </span>
        </div>

        <button
          type="button"
          className="primary-btn boss-intro-cta"
          style={{
            background: boss.isHidden
              ? `linear-gradient(135deg, ${boss.themeColor}, #4a147a)`
              : `linear-gradient(135deg, ${boss.themeColor}, #7a2614)`,
            borderColor: `${boss.themeColor}aa`,
          }}
          onClick={onClose}
        >
          {isMidBattle
            ? '전투로 돌아가기'
            : isPreDraft
              ? boss.isHidden
                ? '최후의 증강 선택하기'
                : '증강 선택하기'
              : boss.isHidden
                ? '공허에 맞서기!'
                : '전투 시작!'}
        </button>
      </div>
    </div>
  );
};
