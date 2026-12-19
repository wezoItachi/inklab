import { abilities } from './abilities.ts';
import { getFixedAbilityRule } from './ability-context.ts';
import { analyzeActionIntensify } from './action-intensify.ts';
import { analyzeEnemyInkResistance } from './enemy-ink-resistance.ts';
import { getInkRecoveryAnalysis } from './ink-recovery.ts';
import {
  calculateEffectiveAbilityTotals,
  totalAp,
  type EditableLoadoutSlot,
} from './loadouts.ts';
import { getMainInkSaverAnalysis } from './main-ink-saver.ts';
import { analyzeMovementSpeed } from './movement-speed.ts';
import { analyzeQuickRespawn } from './quick-respawn.ts';
import { getQuickSuperJumpAnalysis } from './quick-super-jump.ts';
import { analyzeSpecialCharge, analyzeSpecialSaver } from './special-gauge.ts';
import { analyzeSpecialPower } from './special-power.ts';
import {
  SUB_TANK_DIGITS,
  formatSubInkBreakpoint,
  getSubInkSaverAnalysis,
} from './sub-ink-saver.ts';
import { analyzeSubPower } from './sub-power.ts';
import { analyzeSubResistance } from './sub-resistance.ts';
import type { Weapon } from './weapon-catalog.ts';

/** References only hold equipped slots. Trial AP, export metadata and URLs never enter the calculation. */
export type ComparisonReference = {
  slots: readonly EditableLoadoutSlot[];
  name: string;
  focus: string;
};

function aggregate(slots: readonly EditableLoadoutSlot[]) {
  const totals = calculateEffectiveAbilityTotals(slots);
  const points = new Map(totals.map(({ id, ap }) => [id, ap]));
  return {
    used: totalAp(slots),
    effective: totals.reduce((sum, item) => sum + item.ap, 0),
    ap: (id: string) => points.get(id) ?? 0,
  };
}

type Totals = ReturnType<typeof aggregate>;
type Value = {
  label: string;
  value: string | number;
  suffix?: string;
  kind?: 'status';
};
/** Subtract the displayed endpoints so rounding cannot show an unexplained difference. */
function metricChange(left: Value, right: Value) {
  const { label, suffix = '' } = left;
  if (left.kind === 'status') {
    return {
      label,
      before: String(left.value),
      after: String(right.value),
      delta: '',
    };
  }
  const difference = Number(
    (Number(right.value) - Number(left.value)).toFixed(3),
  );
  const unit = suffix.trim() === '%' ? ' 个百分点' : suffix;
  return {
    label,
    before: left.value + suffix,
    after: right.value + suffix,
    delta:
      difference === 0 ? '' : (difference > 0 ? '+' : '') + difference + unit,
  };
}
const linkedRules: Record<string, string> = {
  ssu: 'ninja',
  qsj: 'stealth',
  qr: 'rp',
  ss: 'rp',
};

function measure(weapon: Weapon, id: string, totals: Totals): Value[] {
  const ap = totals.ap(id);
  const hasRespawnPunisher = totals.ap('rp') > 0;
  switch (id) {
    case 'ssu':
    case 'rsu': {
      const result = analyzeMovementSpeed({
        weaponId: weapon.id,
        abilityId: id,
        ap,
        hasNinjaSquid: totals.ap('ninja') > 0,
      });
      return [
        {
          label: id === 'ssu' ? '潜墨速度 · 单位/帧' : '未射击走速 · 单位/帧',
          value: result.speed.toFixed(3),
        },
      ];
    }
    case 'ism': {
      const result = getMainInkSaverAnalysis(weapon.id, ap);
      return result.profiles.flatMap((profile) => [
        {
          label: profile.label + ' · 耗墨',
          value: profile.adjustedInkCost.toFixed(3),
          suffix: '%',
        },
        {
          label:
            result.profiles.length === 1
              ? '满墨动作次数'
              : profile.label + ' · 满墨次数',
          value: String(profile.adjustedActionsPerTank),
        },
      ]);
    }
    case 'iss': {
      const result = getSubInkSaverAnalysis(weapon, ap);
      if (!result) return [];
      return [
        {
          label: weapon.sub.name + ' · 整槽占比',
          value: result.adjustedTankPercent.toFixed(SUB_TANK_DIGITS),
          suffix: '%',
        },
        { label: '满墨使用次数', value: String(result.adjustedUsesPerTank) },
        {
          label: '次数临界点',
          kind: 'status',
          value: formatSubInkBreakpoint(result),
        },
      ];
    }
    case 'iru': {
      const result = getInkRecoveryAnalysis(weapon, ap);
      return [
        {
          label: '潜墨回满',
          value: result.squid.adjustedFrames,
          suffix: ' 帧',
        },
        {
          label: '非潜墨回满',
          value: result.humanoid.adjustedFrames,
          suffix: ' 帧',
        },
      ];
    }
    case 'qsj': {
      const result = getQuickSuperJumpAnalysis(ap, totals.ap('stealth') > 0);
      return [
        { label: '起跳准备', value: result.chargeFrames, suffix: ' 帧' },
        {
          label: '跳跃全程上限',
          value: result.displayedMaxTotalFrames,
          suffix: ' 帧',
        },
      ];
    }
    case 'ia':
      return [
        {
          label: '鱿鱼登顶蓄力',
          value: analyzeActionIntensify(weapon.id, ap)
            .displayedSquidSurgeChargeFrames,
          suffix: ' 帧',
        },
      ];
    case 'inkres': {
      const result = analyzeEnemyInkResistance(ap);
      return [
        { label: '敌墨走速 · 单位/帧', value: result.runSpeed.toFixed(3) },
        { label: '受伤前缓冲', value: result.graceFrames, suffix: ' 帧' },
      ];
    }
    case 'subr': {
      const result = analyzeSubResistance(ap);
      return [
        {
          label: '重型副武非致命伤害倍率',
          value: (result.heavyDamageMultiplier * 100).toFixed(1),
          suffix: '%',
        },
        {
          label: '轻型副武伤害倍率',
          value: (result.lightDamageMultiplier * 100).toFixed(1),
          suffix: '%',
        },
      ];
    }
    case 'qr':
      return [
        {
          label: '未击倒对手后阵亡 · 复活',
          value: analyzeQuickRespawn(ap, {
            hasRespawnPunisher,
          }).standardSeconds.toFixed(2),
          suffix: ' 秒',
        },
      ];
    case 'scu':
      return [
        {
          label: '特殊武器必要点数',
          value: analyzeSpecialCharge(weapon.id, ap).requiredPoints,
          suffix: ' p',
        },
      ];
    case 'ss':
      return [
        {
          label: '阵亡时特殊武器槽损失',
          value: analyzeSpecialSaver(ap, {
            hasRespawnPunisher,
          }).currentLossPercent.toFixed(1),
          suffix: '%',
        },
      ];
    case 'spu':
    case 'subp': {
      const result =
        id === 'spu'
          ? analyzeSpecialPower(weapon.specialId, ap)
          : analyzeSubPower(weapon.sub.id, ap);
      if (!result || ('status' in result && result.status === 'pending'))
        return [];
      return result.metrics.map((metric) => ({
        label: metric.label,
        value: Number(metric.value.toFixed(3)),
        suffix: metric.unit ? ' ' + metric.unit : '',
      }));
    }
    default:
      return [];
  }
}

/** The same kit and data snapshot are always evaluated on both sides, including zero-AP endpoints. */
export function compareLoadouts(
  weapon: Weapon,
  before: readonly EditableLoadoutSlot[],
  after: readonly EditableLoadoutSlot[],
) {
  const a = aggregate(before);
  const b = aggregate(after);
  const changes = before.flatMap(([id], index) =>
    id === after[index][0]
      ? []
      : [
          {
            index,
            before: id,
            after: after[index][0],
          },
        ],
  );
  const rows = abilities.flatMap((ability) => {
    const { id } = ability;
    const from = a.ap(id),
      to = b.ap(id);
    const linked = linkedRules[id];
    if (from === to && (!linked || a.ap(linked) === b.ap(linked))) return [];
    const rule = getFixedAbilityRule(id);
    const left = measure(weapon, id, a);
    const right = measure(weapon, id, b);
    const metrics = left.map((value, i) => metricChange(value, right[i]));
    return [{ ability, from, to, metrics, rule }];
  });
  return {
    before: { used: a.used, effective: a.effective },
    after: { used: b.used, effective: b.effective },
    changes,
    rows,
  };
}
