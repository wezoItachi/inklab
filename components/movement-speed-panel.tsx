import { Check, TrendingUp } from 'lucide-react';
import type { Ability } from '@/lib/abilities';
import {
  analyzeActionMovement,
  analyzeMovementSpeed,
  movementClassData,
  type MovementAbilityId,
} from '@/lib/movement-speed';
import type { Weapon } from '@/lib/weapon-catalog';
import { AbilityIcon } from './ability-icon';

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
  const quickAp = [3, 6, 10, 20, 30, 57];
  const speedLabel = isSwim ? '潜墨移动' : '普通人形态移动';

  return (
    <>
      <div className="effect-main main-ink-context">
        <AbilityIcon ability={ability} />
        <div>
          <small>
            {weapon.name} · {analysis.speedClassLabel} · 60 帧制
          </small>
          <strong>
            {speedLabel} {analysis.speed.toFixed(3)} 单位/帧
          </strong>
          <p>
            当前按武器重量级选择对应曲线；
            {isSwim
              ? '鱿鱼忍者修正与 AP 增益分开计算。'
              : '这里先计算未射击时的基础走速，不混入武器射击动作。'}
          </p>
        </div>
        <span>重量与曲线已核对</span>
      </div>
      <div className="ink-saver-metrics">
        <div>
          <small>武器重量级</small>
          <b>{analysis.speedClassLabel}</b>
          <span>
            {analysis.sourceMode === 'explicit'
              ? '上游参数显式标记'
              : '未覆盖时使用标准中量级'}
          </span>
        </div>
        <div>
          <small>基础 → 当前</small>
          <b>
            {analysis.baseSpeed.toFixed(3)} → {analysis.speed.toFixed(3)}
          </b>
          <span>单位/帧 · 当前 {analysis.ap}AP</span>
        </div>
        <div>
          <small>60 帧换算</small>
          <b>{analysis.speedPerSecond.toFixed(1)} 单位/秒</b>
          <span>
            相对重量级基础值 {analysis.gainPercent >= 0 ? '+' : ''}
            {analysis.gainPercent.toFixed(1)}%
          </span>
        </div>
      </div>
      {analysis.ninjaSquidApplied && (
        <p className="effect-boundary">
          当前配装含鱿鱼忍者：先计算游速 AP 曲线，再应用 0.9
          倍固定修正。未修正前为 {analysis.speedBeforeFixedAbilities.toFixed(3)}
          单位/帧；这里不会把鱿鱼忍者误算成可重复堆叠的 AP 能力。
        </p>
      )}
      {isSwim && analysis.rainmakerSpeed !== null && (
        <>
          <div className="ap-preview-label">
            <div>
              <span>真格鱼虎模式条件</span>
              <small>持有鱼虎时固定修正 · 不改变当前配装 AP</small>
            </div>
          </div>
          <div className="ink-saver-metrics">
            <div>
              <small>普通潜墨 → 持有鱼虎</small>
              <b>
                {analysis.speed.toFixed(3)} →{' '}
                {analysis.rainmakerSpeed.toFixed(3)}
              </b>
              <span>单位/帧 · 最终结果 ×0.8</span>
            </div>
            <div>
              <small>60 帧换算</small>
              <b>{analysis.rainmakerSpeedPerSecond?.toFixed(1)} 单位/秒</b>
              <span>已包含重量、游速 AP 与鱿鱼忍者</span>
            </div>
          </div>
          <p className="effect-boundary">
            这是对战模式中的持有状态，不是新的装备能力：先完成武器重量级与游速
            AP 计算，再应用鱿鱼忍者（如有），最后对结果乘 0.8。
          </p>
        </>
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
      <div className="ap-preview-label">
        <div>
          <span>{isPreview ? `正在试算 ${analysis.ap}AP` : 'AP 曲线试算'}</span>
          <small>
            配装值 {equippedAp}AP · 只更新右侧结果，不修改左侧 57AP 配装
          </small>
        </div>
        {isPreview ? (
          <button type="button" onClick={clearPreview}>
            恢复配装值
          </button>
        ) : null}
      </div>
      <div className="breakpoints">
        {quickAp.map((value) => (
          <button
            type="button"
            className={analysis.ap === value ? 'active' : ''}
            aria-pressed={analysis.ap === value}
            onClick={() => setAp(value)}
            key={value}
          >
            <b>{value}AP</b>
            <small>{value === 3 ? '最小有效值' : '查看曲线'}</small>
          </button>
        ))}
      </div>
      <p className="judgement">
        <TrendingUp size={14} />
        <b>当前结论：</b>
        {analysis.ap > 0
          ? `${analysis.ap}AP 下，${analysis.speedClassLabel}${speedLabel}为 ${analysis.speed.toFixed(3)} 单位/帧${analysis.ninjaSquidApplied ? '（已含鱿鱼忍者）' : ''}。`
          : `当前未投入${ability?.short ?? '移动能力'}，采用${analysis.speedClassLabel}基础速度。`}
      </p>
      <p className="effect-source">
        <Check size={13} />
        轻量／中量／重量三套能力值、当前武器的重量级来源字段（WeaponSpeedType）
        与已显示的动作基础速度来自 Leanny Ver. {movementClassData.gameVersion}
        固定快照；鱿鱼忍者和真格鱼虎持有修正经 Sendou.ink
        公开分析器实现交叉核对。数值按分析器口径显示为游戏单位/帧，不换算成现实距离。
      </p>
    </>
  );
}
