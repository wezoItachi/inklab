import { AbilityReadout } from './ability-readout';
import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import { analyzeQuickRespawn } from '@/lib/quick-respawn';
import type { Weapon } from '@/lib/weapon-catalog';
import { DATA_VERSION } from '@/lib/data-release';

export function QuickRespawnPanel({
  weapon,
  ability,
  ap,
  setAp,
  isPreview,
  equippedAp,
  clearPreview,
  hasRespawnPunisher,
}: {
  weapon: Weapon;
  ability?: Ability;
  ap: number;
  setAp: (ap: number) => void;
  isPreview: boolean;
  equippedAp: number;
  clearPreview: () => void;
  hasRespawnPunisher: boolean;
}) {
  const analysis = analyzeQuickRespawn(ap, { hasRespawnPunisher });
  const quickAp = [3, 6, 10, 20, 30, 57];

  return (
    <>
      <AbilityReadout
        ability={ability}
        label={'未击倒对手后阵亡 · 复活时间'}
        context={weapon.name + (hasRespawnPunisher ? ' · 复活惩罚' : '')}
        unit={'秒'}
        digits={2}
        sample={(value) =>
          analyzeQuickRespawn(value, { hasRespawnPunisher }).standardSeconds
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
          <span>仅在上次复活后未击倒对手时生效</span>
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>详细参数与计算依据</summary>
        <div className="ink-saver-metrics">
          <div>
            <small>
              {hasRespawnPunisher ? '当前配装含复活惩罚' : '标准触发'}
            </small>
            <b>{analysis.standardFrames.toFixed(1)} 帧</b>
            <span>{analysis.standardSeconds.toFixed(2)} 秒</span>
          </div>
          <div>
            <small>相对 0AP</small>
            <b>缩短 {analysis.savedFrames.toFixed(1)} 帧</b>
            <span>{analysis.savedSeconds.toFixed(2)} 秒</span>
          </div>
          <div>
            <small>若被复活惩罚击倒</small>
            <b>{analysis.againstRespawnPunisherFrames.toFixed(1)} 帧</b>
            <span>
              快活按 {analysis.reducedApAgainstRespawnPunisher}AP 计算 ·{' '}
              {analysis.againstRespawnPunisherSeconds.toFixed(2)} 秒
            </span>
          </div>
        </div>
        <p className="effect-boundary">
          对手的复活惩罚会把快活 AP 压到原值的
          15%（向上取整）并另加固定时间；能量站效果可改变这条边界，但当前页面没有对局中的饮料状态，因此不假设已获得增益。
        </p>

        <p className="judgement">
          <TrendingUp size={14} />
          <b>当前结论：</b>
          {analysis.ap > 0
            ? `满足触发条件时，${analysis.ap}AP 令标准复活缩短 ${analysis.savedSeconds.toFixed(2)} 秒。`
            : '当前未投入快活，满足触发条件时仍使用 7.50 秒基础复活时间。'}
        </p>
        <p className="effect-source">
          <Check size={13} />
          两段复活时间三点值及复活惩罚边界来自 Leanny Ver. {DATA_VERSION}{' '}
          固定快照，并经 Sendou.ink 公开分析器实现交叉核对。
        </p>
      </details>
    </>
  );
}
