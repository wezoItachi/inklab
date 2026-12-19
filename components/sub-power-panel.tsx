import { AbilityReadout } from './ability-readout';
import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import { analyzeSubPower } from '@/lib/sub-power';
import { getSubVersionAdjustment } from '@/lib/version-adjustments';
import type { Weapon } from '@/lib/weapon-catalog';

import { OfficialVersionNote } from './official-version-note';

const quickAp = [3, 6, 10, 20, 30, 57];

function formatValue(value: number, unit: string) {
  const formatted = Number.isInteger(value) ? `${value}` : value.toFixed(2);
  return unit ? `${formatted} ${unit}` : formatted;
}

export function SubPowerPanel({
  weapon,
  ability,
  ap,
  setAp,
  isPreview,
  equippedAp,
  clearPreview,
}: {
  weapon: Weapon;
  ability?: Ability;
  ap: number;
  setAp: (ap: number) => void;
  isPreview: boolean;
  equippedAp: number;
  clearPreview: () => void;
}) {
  const result = analyzeSubPower(weapon.sub.id, ap);
  if (!result)
    return <p className="parameter-public-note">当前副武器参数待核验。</p>;
  const primary = result.metrics[0];
  const versionAdjustment = getSubVersionAdjustment(weapon.sub.id);

  return (
    <>
      <AbilityReadout
        ability={ability}
        label={primary.label}
        context={weapon.name + ' · ' + weapon.sub.name}
        unit={primary.unit}
        digits={Math.abs(primary.baseValue) < 1 ? 3 : 2}
        sample={(value) =>
          analyzeSubPower(weapon.sub.id, value)?.metrics[0]?.value
        }
        lowerIsBetter={primary.maximumValue < primary.baseValue}
        stops={quickAp}
        ap={ap}
        setAp={setAp}
        equippedAp={equippedAp}
        clearPreview={clearPreview}
        isPreview={isPreview}
      >
        <div className="speed-secondary">
          <span>仅展示首项曲线 · 共 {result.metrics.length} 项已核对</span>
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>详细参数与计算依据</summary>
        <div className="ink-saver-metrics">
          {result.metrics.map((metric) => (
            <div key={metric.key}>
              <small>{metric.label}</small>
              <b>{formatValue(metric.value, metric.unit)}</b>
              <span>
                基础 {formatValue(metric.baseValue, metric.unit)} · 满投入{' '}
                {formatValue(metric.maximumValue, metric.unit)}
              </span>
            </div>
          ))}
        </div>
        <p className="effect-boundary">
          投掷初速度用于说明能力实际改变的源参数，不直接换算为地面距离；地形、高低差与玩家移动会改变落点。信标显示的是赋予跳跃者的超级跳跃缩短等效
          AP。
        </p>
        {versionAdjustment ? (
          <OfficialVersionNote
            gameVersion={versionAdjustment.gameVersion}
            statusLabel="固定动作规则已记录"
            summary={versionAdjustment.summary}
            modelNote={versionAdjustment.modelNote}
          />
        ) : null}

        <p className="judgement">
          <TrendingUp size={14} />
          <b>当前结论：</b>
          {result.ap > 0
            ? `${result.ap}AP 会把${primary.label}从 ${formatValue(primary.baseValue, primary.unit)} 提升到 ${formatValue(primary.value, primary.unit)}。`
            : `当前未投入副武器性能，${primary.label}保持基础值。`}
        </p>
        <p className="effect-source">
          <Check size={13} />
          当前副武器的三点值来自 Leanny Ver. {result.gameVersion}
          固定快照，并按 Sendou.ink 公开分析器采用的字段与换算方式复算。
        </p>
      </details>
    </>
  );
}
