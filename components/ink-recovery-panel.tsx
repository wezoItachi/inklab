import { AbilityReadout } from './ability-readout';
import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import { getInkRecoveryAnalysis } from '@/lib/ink-recovery';
import type { Weapon } from '@/lib/weapon-catalog';
import { DATA_VERSION } from '@/lib/data-release';

export function InkRecoveryPanel({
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
  const analysis = getInkRecoveryAnalysis(weapon, ap);
  const quickAp = [3, 6, 10, 20, 30, 57];

  return (
    <>
      <AbilityReadout
        ability={ability}
        label={'潜墨回满'}
        context={weapon.name}
        unit={'秒'}
        digits={2}
        sample={(value) =>
          getInkRecoveryAnalysis(weapon, value).squid.adjustedSeconds
        }
        lowerIsBetter
        stops={quickAp}
        ap={ap}
        setAp={setAp}
        equippedAp={equippedAp}
        clearPreview={clearPreview}
        isPreview={isPreview}
      >
        <div className="speed-secondary">
          <span>
            缩短 <b>{analysis.squid.savedFrames} 帧</b>
          </span>
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>详细参数与计算依据</summary>
        <div className="ink-saver-metrics">
          <div>
            <small>潜墨状态回满</small>
            <b>
              {analysis.squid.baseSeconds.toFixed(2)} →{' '}
              {analysis.squid.adjustedSeconds.toFixed(2)} 秒
            </b>
            <span>
              缩短 {analysis.squid.savedFrames} 帧 ·{' '}
              {analysis.squid.reductionPercent.toFixed(1)}%
            </span>
          </div>
          <div>
            <small>非潜墨状态回满</small>
            <b>
              {analysis.humanoid.baseSeconds.toFixed(2)} →{' '}
              {analysis.humanoid.adjustedSeconds.toFixed(2)} 秒
            </b>
            <span>
              缩短 {analysis.humanoid.savedFrames} 帧 ·{' '}
              {analysis.humanoid.reductionPercent.toFixed(1)}%
            </span>
          </div>
          <div>
            <small>当前完整回墨帧数</small>
            <b>
              {analysis.squid.adjustedFrames} /{' '}
              {analysis.humanoid.adjustedFrames}
            </b>
            <span>潜墨 / 非潜墨 · 60 帧制</span>
          </div>
        </div>
        {analysis.tankCapacity !== 100 && (
          <p className="effect-boundary">
            {weapon.name} 使用 {analysis.tankCapacity}%
            容量墨水槽；页面显示的是从空槽回满该武器整槽所需时间。
          </p>
        )}

        <p className="judgement">
          <TrendingUp size={14} />
          <b>当前结论：</b>
          {analysis.ap > 0
            ? `${analysis.ap}AP 令潜墨回满缩短 ${analysis.squid.savedFrames} 帧，非潜墨回满缩短 ${analysis.humanoid.savedFrames} 帧。`
            : '当前未投入回墨能力，显示对战模式的基础回满时间。'}
        </p>
        <p className="effect-source">
          <Check size={13} />
          两条回墨曲线来自 Leanny Ver. {DATA_VERSION} 固定快照，并经 Sendou.ink
          公开分析器实现交叉核对。射击或副武后的墨锁时间不包含在回满时间中；鲑鱼跑适用性继续保持待验证。
        </p>
      </details>
    </>
  );
}
