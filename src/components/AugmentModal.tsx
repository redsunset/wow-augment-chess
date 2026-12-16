import React from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { AUGMENT_MAP, BOSSES, CLASS_SYNERGY_MAP, RARITY_META } from '../game/data';
import { AugmentId } from '../game/types';
import { AugmentIcon } from './AugmentIcon';

interface AugmentModalProps {
  stageIndex: number;
  choices: AugmentId[];
  ownedAugments: AugmentId[];
  rerollsLeft: number;
  onChoose: (id: AugmentId) => void;
  onReroll: () => void;
}

export const AugmentModal: React.FC<AugmentModalProps> = ({
  stageIndex,
  choices,
  ownedAugments,
  rerollsLeft,
  onChoose,
  onReroll,
}) => {
  const nextBoss = BOSSES[stageIndex];

  const ownedSynergyCount = (synergyId: string) =>
    ownedAugments.filter((ownedId) => AUGMENT_MAP[ownedId]?.synergyClass === synergyId).length;

  return (
    <div className="modal-backdrop">
      <div className="augment-modal">
        <div className="augment-modal-header">
          <div className="augment-eyebrow">
            <Sparkles size={16} />
            <span>
              {stageIndex === 0
                ? '원정 출정 전 첫 번째 증강 선택'
                : nextBoss.isHidden
                  ? '히든 보스 출현 · 최후의 증강 선택'
                  : `스테이지 ${stageIndex} 클리어 보상 · 증강 선택`}
            </span>
          </div>
          <h2 className="augment-modal-title">전장에 새길 힘을 선택하세요</h2>
          <p className="augment-modal-sub">
            다음 상대:{' '}
            <strong style={{ color: nextBoss.themeColor }}>
              [{nextBoss.raidZone}] {nextBoss.name}
            </strong>{' '}
            — {nextBoss.title}
          </p>
        </div>

        <div className="augment-cards-grid">
          {choices.map((id) => {
            const aug = AUGMENT_MAP[id];
            const rarity = RARITY_META[aug.rarity];
            return (
              <button
                key={id}
                type="button"
                className="augment-card"
                style={{
                  borderColor: rarity.border,
                  background: `linear-gradient(180deg, ${rarity.bg}, rgba(13, 17, 26, 0.96))`,
                  boxShadow: rarity.glow,
                }}
                onClick={() => onChoose(id)}
              >
                <div
                  className="augment-icon-circle"
                  style={{ borderColor: rarity.border, background: rarity.bg }}
                >
                  <AugmentIcon iconKey={aug.iconKey} color={rarity.color} size={28} />
                </div>

                <div className="augment-card-body">
                  <div className="augment-card-top">
                    <span
                      className="rarity-pill"
                      style={{
                        color: rarity.color,
                        borderColor: rarity.border,
                        background: rarity.bg,
                      }}
                    >
                      {rarity.label}
                    </span>
                    <span className="class-pill">{aug.wowClass}</span>
                  </div>

                  <h3 className="augment-card-name" style={{ color: rarity.color }}>
                    {aug.name}
                  </h3>
                  <div className="augment-card-eng">{aug.englishName}</div>
                  <div className="augment-card-tag">{aug.shortTag}</div>
                  <p className="augment-card-desc">{aug.description}</p>
                  {aug.synergyClass && (() => {
                    const synergy = CLASS_SYNERGY_MAP[aug.synergyClass];
                    const current = ownedSynergyCount(synergy.id);
                    const willComplete = current === synergy.required - 1;
                    const alreadyActive = current >= synergy.required;
                    return (
                      <div
                        className={`synergy-preview-box ${
                          willComplete
                            ? 'synergy-preview-complete'
                            : alreadyActive
                              ? 'synergy-preview-active'
                              : ''
                        }`}
                        style={{
                          borderColor: willComplete || alreadyActive ? synergy.color : undefined,
                        }}
                      >
                        <div className="synergy-preview-title" style={{ color: synergy.color }}>
                          {willComplete
                            ? `★ ${synergy.className} ${synergy.required}세트 완성 · ${synergy.name}`
                            : alreadyActive
                              ? `${synergy.className} ${synergy.required}세트 활성 (${current}/${synergy.required})`
                              : `${synergy.className} 시너지 (${current + 1}/${synergy.required}) · ${synergy.name}`}
                        </div>
                        <div className="synergy-preview-desc">{synergy.shortEffect}</div>
                      </div>
                    );
                  })()}
                </div>
              </button>
            );
          })}
        </div>

        <div className="augment-modal-footer">
          <button
            type="button"
            className="reroll-btn"
            disabled={rerollsLeft <= 0}
            onClick={onReroll}
          >
            <RefreshCw size={16} />
            <span>증강 새로고침 ({rerollsLeft}회 남음)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
