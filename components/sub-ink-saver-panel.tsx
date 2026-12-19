import { AbilityReadout } from './ability-readout';
import { getSubInkSaverMultiplier } from '@/lib/ability-curves';
import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import {
  SUB_TANK_DIGITS,
  formatSubInkBreakpoint,
  getSubInkSaverAnalysis,
} from '@/lib/sub-ink-saver';
import type { Weapon } from '@/lib/weapon-catalog';
import { AbilityIcon } from './ability-icon';

export function SubInkSaverPanel({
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
  const analysis = getSubInkSaverAnalysis(weapon, ap);
  if (!analysis) {
    return (
      <div className="effect-main generic">
        <AbilityIcon ability={ability} />
        <div>
          <small>
            {weapon.name} · {weapon.sub.name}
          </small>
          <strong>副武省墨参数仍待核验</strong>
          <p>当前副武器缺少基础耗墨或曲线档位，因此不套用其他副武器的数据。</p>
        </div>
        <span>等待字段</span>
      </div>
    );
  }

  const quickAp = [
    ...new Set(
      [3, 6, 10, analysis.firstExtraUseAp, analysis.nextExtraUseAp].filter(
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
            {weapon.sub.name} · {isPreview ? '试算' : '配装'} {analysis.ap} AP ·
            墨水槽容量 {analysis.tankCapacity}
          </caption>
          <thead>
            <tr>
              <th scope="col">满墨次数</th>
              <th scope="col">次数临界点</th>
              <th scope="col">
                {analysis.nextExtraUseAp === null ? '常规槽位' : '距下一档'}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{analysis.adjustedUsesPerTank} 次</td>
              <td>
                {analysis.nextExtraUseAp === null ? (
                  formatSubInkBreakpoint(analysis)
                ) : (
                  <button
                    type="button"
                    aria-label={'试算' + formatSubInkBreakpoint(analysis)}
                    onClick={() => {
                      const next = analysis.nextExtraUseAp;
                      if (next === equippedAp) clearPreview();
                      else if (next !== null) setAp(next);
                    }}
                  >
                    {formatSubInkBreakpoint(analysis)}
                  </button>
                )}
              </td>
              <td>
                {analysis.nextExtraUseAp !== null
                  ? '还差 ' + (analysis.nextExtraUseAp - analysis.ap) + ' AP'
                  : analysis.firstExtraUseAp === null
                    ? '次数不变'
                    : analysis.ap < analysis.firstExtraUseAp
                      ? '试算值不可配'
                      : analysis.firstExtraUseAp + ' AP 起'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <AbilityReadout
        ability={ability}
        label={weapon.sub.name + ' · 单次耗墨占整槽'}
        context={weapon.name}
        unit={'%'}
        digits={SUB_TANK_DIGITS}
        sample={(value) =>
          ((analysis.baseInkCost *
            getSubInkSaverMultiplier(value, analysis.level)) /
            analysis.tankCapacity) *
          100
        }
        lowerIsBetter
        stopLabel={(v) =>
          v === analysis.nextExtraUseAp
            ? '试算 ' + analysis.nextUsesPerTank + ' 次'
            : v === analysis.firstExtraUseAp
              ? '首次增加'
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
            使用 {analysis.adjustedUsesPerTank} 次后剩余{' '}
            <b>
              {Math.max(
                0,
                100 -
                  analysis.adjustedTankPercent * analysis.adjustedUsesPerTank,
              ).toFixed(SUB_TANK_DIGITS)}
              %
            </b>
          </span>
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>详细参数与计算依据</summary>
        <div className="ink-saver-metrics">
          <div>
            <small>单次副武耗墨</small>
            <b>
              {analysis.baseInkCost.toFixed(SUB_TANK_DIGITS)} →{' '}
              {analysis.adjustedInkCost.toFixed(SUB_TANK_DIGITS)}
            </b>
            <span>
              当前墨水槽占比{' '}
              {analysis.adjustedTankPercent.toFixed(SUB_TANK_DIGITS)}%
            </span>
          </div>
          <div>
            <small>满墨完整使用</small>
            <b>
              {analysis.baseUsesPerTank} → {analysis.adjustedUsesPerTank}
            </b>
            <span>
              {analysis.extraUsesPerTank > 0
                ? `增加 ${analysis.extraUsesPerTank} 次`
                : '尚未跨过整数临界点'}
            </span>
          </div>
          <div>
            <small>下一完整使用</small>
            <b>
              {analysis.nextExtraUseAp === null
                ? '已到当前上限'
                : `${analysis.nextExtraUseAp}AP`}
            </b>
            <span>
              {analysis.firstExtraUseAp === null
                ? '57AP 内无临界点'
                : `首个临界点 ${analysis.firstExtraUseAp}AP`}
            </span>
          </div>
        </div>
        {analysis.tankCapacity !== 100 && (
          <p className="effect-boundary">
            {weapon.name} 使用 {analysis.tankCapacity}% 容量墨水槽；因此基础耗墨
            {analysis.baseInkCost}% 相当于当前整槽的{' '}
            {analysis.baseTankPercent.toFixed(SUB_TANK_DIGITS)}%。
          </p>
        )}

        <p className="judgement">
          <TrendingUp size={14} />
          <b>当前结论：</b>
          {analysis.ap === 0
            ? `当前为 0AP，${weapon.sub.name}保持基础耗墨与满墨 ${analysis.baseUsesPerTank} 次完整使用。`
            : analysis.extraUsesPerTank > 0
              ? `${analysis.ap}AP 已让${weapon.sub.name}在满墨状态下增加 ${analysis.extraUsesPerTank} 次完整使用。`
              : `${analysis.ap}AP 已降低${weapon.sub.name}的单次耗墨，但尚未多出一个完整使用次数。`}
        </p>
        <p className="effect-source">
          <Check size={13} />
          按满墨连续使用、期间不回墨计算，次数按未舍入的耗墨值计算。临界点只取常规槽位能组合的
          AP。“无下一档”表示 57 AP 内次数不会再增加。基础耗墨与副省档位来自
          Leanny Ver. {dataVersion} 固定快照；五档倍率与插值方式经 Sendou.ink
          公开分析器实现交叉核对。第 0–4 档是内部耗墨曲线档位，不是玩家等级。
        </p>
      </details>
    </>
  );
}
