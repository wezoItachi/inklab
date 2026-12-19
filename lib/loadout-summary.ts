import { abilities } from './abilities.ts';
import {
  buildLoadoutContextSections,
  type ContextMetric,
  summarizeLoadoutContextEvidence,
} from './loadout-context-analysis.ts';
import {
  calculateEffectiveAbilityTotals,
  hasAbilityDoubler,
  totalAp,
} from './loadouts.ts';
import type { EditableLoadoutSlot } from './loadouts.ts';
import type { Weapon } from './weapon-catalog.ts';
import {
  getWeaponDisplayRole,
  hasReviewedWeaponRole,
} from './weapon-display.ts';

const abilityById = new Map(abilities.map((ability) => [ability.id, ability]));
const gearParts = [
  { label: '帽', start: 0 },
  { label: '衣', start: 4 },
  { label: '鞋', start: 8 },
] as const;
const metricStateLabels = {
  verified: '已核对',
  'weapon-specific': '武器专属',
  equipped: '已装备',
  pending: '待核验',
  empty: '未投入',
} as const;
const metricEvidenceLabels = {
  verified: '证据已核对',
  'weapon-specific': '武器专属',
  'fixed-rule': '已核对＋固定规则',
  pending: '待核验',
  'not-applicable': '无需计算',
} as const;

function formatContextMetric(metric: ContextMetric) {
  const state = formatMetricState(metric);
  const includeInkResult =
    metric.abilityId === 'ism' ||
    metric.abilityId === 'iss' ||
    (metric.abilityId === 'iru' && metric.state === 'equipped');
  const detail =
    includeInkResult && metric.evidenceState !== 'pending'
      ? ' ' + metric.note.replace(/。$/, '')
      : '';
  return `${metric.label} ${metric.value}（${state}）${detail}`;
}

function formatMetricState(metric: ContextMetric) {
  return metric.state === 'equipped'
    ? `${metricStateLabels[metric.state]} · ${metricEvidenceLabels[metric.evidenceState]}`
    : metricStateLabels[metric.state];
}

export function buildLoadoutTextSummary({
  dataVersion,
  weapon,
  slots,
  focusAbilityId,
  shareUrl,
}: {
  dataVersion: string;
  weapon: Weapon;
  slots: readonly EditableLoadoutSlot[];
  focusAbilityId: string;
  shareUrl: string;
}) {
  const totals = calculateEffectiveAbilityTotals(slots);
  const abilityDoublerActive = hasAbilityDoubler(slots);
  const slotAp = totalAp(slots);
  const effectiveAp = totals.reduce((sum, { ap }) => sum + ap, 0);
  const focusedAbility = abilityById.get(focusAbilityId);
  const focusedAp = totals.find(({ id }) => id === focusAbilityId)?.ap ?? 0;
  const gearLines = gearParts.map(({ label, start }) => {
    const part = slots.slice(start, start + 4).map(([abilityId, ap]) => {
      const ability = abilityId ? abilityById.get(abilityId) : null;
      return ability ? `${ability.name} ${ap}AP` : `空槽 ${ap}AP`;
    });
    return `- ${label}：${part.join(' / ')}`;
  });
  const totalLine =
    totals.length > 0
      ? totals
          .map(({ id, ap }) => `${abilityById.get(id)?.short ?? id} ${ap}AP`)
          .join(' / ')
      : '无已装备能力';
  const contextSections = buildLoadoutContextSections(weapon, totals);
  const contextEvidence = summarizeLoadoutContextEvidence(contextSections);
  const contextLines = contextSections.map(
    (section) =>
      `- ${section.title}：${section.metrics
        .map(formatContextMetric)
        .join('；')}`,
  );

  return [
    'INKLAB 对战配装摘要',
    `数据版本：Ver. ${dataVersion}`,
    `武器：${weapon.name} · ${weapon.family} · ${getWeaponDisplayRole(weapon)}`,
    `套装：${weapon.sub.name} / ${weapon.special}`,
    `装备能力槽位：${slotAp} / 57 AP`,
    ...(effectiveAp !== slotAp
      ? [`生效能力合计：${effectiveAp}AP（额外 +${effectiveAp - slotAp}AP）`]
      : []),
    ...gearLines,
    `能力合计${abilityDoublerActive ? '（服装追加能力已按 2 倍计入）' : ''}：${totalLine}`,
    `当前分析：${focusedAbility?.name ?? focusAbilityId} · 配装内 ${focusedAp}AP（不含曲线试算）`,
    `当前六区证据：可用 ${contextEvidence.ready} 项 · 已核对 ${contextEvidence.verified} · 武器专属 ${contextEvidence.weaponSpecific} · 固定规则 ${contextEvidence.fixedRule} · 待核验 ${contextEvidence.pending} · 有投入 ${contextEvidence.equipped}`,
    '分析快照：',
    ...contextLines,
    `可恢复链接：${shareUrl}`,
    contextEvidence.pending > 0
      ? '边界：存在待核验参数，仅记录相关能力的实装投入，不推断缺失效果。'
      : `边界：系统建议${hasReviewedWeaponRole(weapon) ? '使用武器族、已复核个体定位与已核对套装' : '仅使用武器族与已核对套装，个体打法定位尚未复核'}生成可编辑起点，不代表社区主流、胜率或最优配装。`,
  ].join('\n');
}
