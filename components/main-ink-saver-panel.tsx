import { AbilityReadout } from './ability-readout';
import { useState } from 'react';
import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import {
  getMainInkSaverAnalysis,
  sampleMainInkAction,
} from '@/lib/main-ink-saver';
import type { Weapon } from '@/lib/weapon-catalog';
import { AbilityIcon } from './ability-icon';

export function MainInkSaverPanel({
  weapon,
  ability,
  ap,
  setAp,
  isPreview,
  equippedAp,
  clearPreview,
  dataVersion,
}: {
  weapon: Weapon;
  ability?: Ability;
  ap: number;
  setAp: (ap: number) => void;
  isPreview: boolean;
  equippedAp: number;
  clearPreview: () => void;
  dataVersion: string;
}) {
  const analysis = getMainInkSaverAnalysis(weapon.id, ap);
  const [actionKey, setActionKey] = useState<string>();
  const [showCount, setShowCount] = useState(true);
  const primary =
    analysis.profiles.find((profile) => profile.key === actionKey) ??
    analysis.profiles[0];

  if (!primary) {
    return (
      <div className="effect-main generic">
        <AbilityIcon ability={ability} />
        <div>
          <small>
            {weapon.name} · 当前 {analysis.ap}AP
          </small>
          <strong>主武省墨动作仍待核验</strong>
          <p>
            这把武器目前没有可用于完整动作次数计算的已核对耗墨字段，因此不会套用其他武器的数据。
          </p>
        </div>
        <span>等待字段</span>
      </div>
    );
  }

  const quickAp = [
    ...new Set(
      [3, 6, 10, primary.firstExtraActionAp, primary.nextExtraActionAp].filter(
        (value): value is number => value !== null,
      ),
    ),
  ]
    .filter((value) => value <= 57)
    .sort((left, right) => left - right)
    .slice(0, 5);

  return (
    <>
      <div className="ink-action-list">
        <table>
          <caption>
            {analysis.profiles.length > 1 ? '各动作独立计算' : '满墨连续使用'} ·{' '}
            {isPreview ? '试算' : '配装'} {analysis.ap} AP
          </caption>
          <thead>
            <tr>
              <th scope="col">动作</th>
              <th scope="col">单次耗墨</th>
              <th scope="col">满墨次数</th>
              <th scope="col">多用一次所需 AP</th>
            </tr>
          </thead>
          <tbody>
            {analysis.profiles.map((profile) => {
              const next = profile.nextExtraActionAp;
              const label = profile.label;
              return (
                <tr key={profile.key}>
                  <th scope="row">
                    {analysis.profiles.length === 1 ? (
                      label
                    ) : (
                      <button
                        type="button"
                        aria-pressed={primary.key === profile.key}
                        onClick={() => setActionKey(profile.key)}
                      >
                        {label}
                      </button>
                    )}
                  </th>
                  <td>{profile.adjustedInkCost.toFixed(3)}%</td>
                  <td>{profile.adjustedActionsPerTank}</td>
                  <td>
                    {next === null ? (
                      '已达上限'
                    ) : (
                      <button
                        type="button"
                        aria-label={label + '试算 ' + next + ' AP'}
                        onClick={() => {
                          setActionKey(profile.key);
                          if (next === equippedAp) clearPreview();
                          else setAp(next);
                        }}
                      >
                        {next} AP
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="speed-stops">
          <button
            type="button"
            aria-pressed={showCount}
            onClick={() => setShowCount(true)}
          >
            满墨次数
          </button>
          <button
            type="button"
            aria-pressed={!showCount}
            onClick={() => setShowCount(false)}
          >
            单次耗墨
          </button>
        </div>
      </div>
      <AbilityReadout
        ability={ability}
        label={primary.label + (showCount ? ' · 满墨次数' : ' · 单次耗墨')}
        context={weapon.name}
        unit={showCount ? '次' : '%'}
        digits={showCount ? 0 : 3}
        sample={(value) => {
          const point = sampleMainInkAction(primary.baseInkCost, value);
          return showCount
            ? point.adjustedActionsPerTank
            : point.adjustedInkCost;
        }}
        lowerIsBetter={!showCount}
        discrete={showCount}
        stopLabel={(v) =>
          v === primary.firstExtraActionAp
            ? '首次增加'
            : v === primary.nextExtraActionAp
              ? '下个临界点'
              : ''
        }
        stops={quickAp}
        ap={ap}
        setAp={setAp}
        equippedAp={equippedAp}
        clearPreview={clearPreview}
        isPreview={isPreview}
      >
        <div className="speed-secondary">
          <span>
            相对 0 AP 省墨 <b>{analysis.reductionPercent.toFixed(1)}%</b>
          </span>
          <span>
            满墨 <b>+{primary.extraActionsPerTank} 次</b>
          </span>
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>详细参数与计算依据</summary>
        <div className="ink-saver-metrics">
          <div>
            <small>当前分析动作</small>
            <b>{primary.label}</b>
            <span>
              {primary.baseInkCost.toFixed(3)}% →{' '}
              {primary.adjustedInkCost.toFixed(3)}%
            </span>
          </div>
          <div>
            <small>满墨完整动作</small>
            <b>
              {primary.baseActionsPerTank} → {primary.adjustedActionsPerTank}
            </b>
            <span>
              {primary.extraActionsPerTank > 0
                ? `增加 ${primary.extraActionsPerTank} 次`
                : '尚未跨过整数临界点'}
            </span>
          </div>
          <div>
            <small>下一完整动作</small>
            <b>
              {primary.nextExtraActionAp === null
                ? '已到当前上限'
                : `${primary.nextExtraActionAp}AP`}
            </b>
            <span>
              {primary.firstExtraActionAp === null
                ? '无可用临界点'
                : `首个临界点 ${primary.firstExtraActionAp}AP`}
            </span>
          </div>
        </div>
        <p className="judgement">
          <TrendingUp size={14} />
          <b>当前结论：</b>
          {analysis.ap === 0
            ? `当前为 0AP，${primary.label}保持基础耗墨与满墨 ${primary.baseActionsPerTank} 次。`
            : primary.extraActionsPerTank > 0
              ? `${analysis.ap}AP 已让${primary.label}在满墨状态下增加 ${primary.extraActionsPerTank} 次。`
              : `${analysis.ap}AP 已降低单次耗墨，但还没有让${primary.label}多出一个完整次数。`}
        </p>
        <p className="effect-source">
          <Check size={13} />
          满墨次数按同一动作连续使用、期间不回墨计算。下一档按常规槽位可组合的
          AP 查找。基础耗墨来自 Leanny Ver. {dataVersion}{' '}
          固定快照。未计入最后冲刺、回归或其他临时能力。
        </p>
      </details>
    </>
  );
}
