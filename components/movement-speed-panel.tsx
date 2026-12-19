import { Check } from 'lucide-react';
import { AbilityReadout } from './ability-readout';
import type { Ability } from '@/lib/abilities';
import {
  analyzeActionMovement,
  analyzeMovementSpeed,
  movementClassData,
  type MovementAbilityId,
} from '@/lib/movement-speed';
import type { Weapon } from '@/lib/weapon-catalog';

export function MovementSpeedPanel({
  weapon,
  ability,
  abilityId,
  ap,
  setAp,
  isPreview,
  equippedAp,
  clearPreview,
  hasNinjaSquid,
}: {
  weapon: Weapon;
  ability?: Ability;
  abilityId: MovementAbilityId;
  ap: number;
  setAp: (ap: number) => void;
  isPreview: boolean;
  equippedAp: number;
  clearPreview: () => void;
  hasNinjaSquid: boolean;
}) {
  const analysis = analyzeMovementSpeed({
    weaponId: weapon.id,
    abilityId,
    ap,
    hasNinjaSquid,
  });
  const isSwim = abilityId === 'ssu';
  const actionMovement = analyzeActionMovement(weapon.id, ap);
  const speedLabel = isSwim ? '潜墨移动' : '未射击走速';
  return (
    <>
      <AbilityReadout
        ability={ability}
        label={speedLabel}
        context={
          weapon.name +
          ' · ' +
          analysis.speedClassLabel +
          (analysis.ninjaSquidApplied ? ' · 鱿鱼忍者 ×0.9' : '')
        }
        unit="单位/帧"
        digits={3}
        ap={ap}
        equippedAp={equippedAp}
        isPreview={isPreview}
        setAp={setAp}
        clearPreview={clearPreview}
        sample={(value) =>
          analyzeMovementSpeed({
            weaponId: weapon.id,
            abilityId,
            ap: value,
            hasNinjaSquid,
          }).speed
        }
      >
        <div className="speed-secondary">
          <span>
            每秒移动 <b>{analysis.speedPerSecond.toFixed(1)}</b>
          </span>
          {analysis.rainmakerSpeed !== null && (
            <span>
              持有鱼虎 <b>{analysis.rainmakerSpeed.toFixed(3)}</b> 单位/帧
            </span>
          )}
        </div>
      </AbilityReadout>
      <details className="speed-explain">
        <summary>
          {isSwim ? '游速修正与数据来源' : '动作走速与数据来源'}
        </summary>
        <p>
          {analysis.speedClassLabel}基础值 {analysis.baseSpeed.toFixed(3)}{' '}
          单位/帧 ·{' '}
          {analysis.sourceMode === 'explicit'
            ? '上游参数显式标记'
            : '未覆盖时使用标准中量级'}{' '}
          · 60 帧制。
          {isSwim ? '曲线保持当前鱿鱼忍者状态。' : '曲线仅表示未射击时的走速。'}
        </p>
        {analysis.ninjaSquidApplied && (
          <p className="effect-boundary">
            当前配装含鱿鱼忍者：先计算游速 AP 曲线，再应用 0.9
            倍固定修正。未修正前为{' '}
            {analysis.speedBeforeFixedAbilities.toFixed(3)}
            单位/帧；这里不会把鱿鱼忍者误算成可重复堆叠的 AP 能力。
          </p>
        )}
        {isSwim && (
          <p>
            持有鱼虎时，潜墨速度再乘 0.8，换算后为{' '}
            {analysis.rainmakerSpeedPerSecond?.toFixed(1)} 单位/秒。
          </p>
        )}
        {!isSwim && (
          <>
            <div className="ap-preview-label">
              <div>
                <span>当前武器动作走速</span>
                <small>
                  仅显示上游已提供基础速度的状态 · 与普通人形态走速分开
                </small>
              </div>
            </div>
            {actionMovement.states.length > 0 ? (
              <div className="ink-saver-metrics">
                {actionMovement.states.map((state) => (
                  <div key={state.id}>
                    <small>{state.label}</small>
                    <b>
                      {state.baseDisplaySpeed.toFixed(3)} →{' '}
                      {state.speed.toFixed(3)}
                    </b>
                    <span>
                      单位/帧 ·{' '}
                      {actionMovement.multiplierSourceMode === 'weapon-override'
                        ? '武器专用倍率'
                        : '通用人速倍率'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="effect-boundary">
                当前武器尚无可公开复算的射击／蓄力动作基础速度；普通人形态走速仍可计算，动作状态不会用同一数值代填。
              </p>
            )}
          </>
        )}
        <p className="effect-source">
          <Check size={13} />
          轻量／中量／重量三套能力值、当前武器的重量级来源字段（WeaponSpeedType）
          与已显示的动作基础速度来自 Leanny Ver. {movementClassData.gameVersion}
          固定快照；鱿鱼忍者和真格鱼虎持有修正经 Sendou.ink
          公开分析器实现交叉核对。数值按分析器口径显示为游戏单位/帧，不换算成现实距离。
        </p>
      </details>
    </>
  );
}
