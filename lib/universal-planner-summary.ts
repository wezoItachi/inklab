import { abilities } from './abilities.ts';
import type { UniversalGearPlan } from './universal-planner.ts';

const abilityShortById = new Map(
  abilities.map((ability) => [ability.id, ability.short]),
);

const abilityShort = (id: string) => abilityShortById.get(id) ?? id;

export function buildUniversalPlannerTextSummary({
  dataVersion,
  modelVersion,
  plan,
  goalLabel,
  isManualSelection,
  shareUrl,
}: {
  dataVersion: string;
  modelVersion: string;
  plan: UniversalGearPlan;
  goalLabel: string;
  isManualSelection: boolean;
  shareUrl: string;
}) {
  const selectedWeapons = plan.weaponRequirements.map(
    ({ weaponName }) => weaponName,
  );
  const candidateLines = plan.candidates.map((candidate) => {
    const main = candidate.commonMainAbilityId
      ? abilityShort(candidate.commonMainAbilityId)
      : `${candidate.mainAbilityNames.join(' / ')}（按武器区分）`;
    const subs =
      candidate.sharedSubAbilityIds.map(abilityShort).join(' / ') ||
      '无共通小技能';
    return `- ${candidate.partLabel}：${candidate.commonSlotCount}/4 共通槽 · 主 ${main} · 小 ${subs} · 已核验曲线槽 ${candidate.verifiedCommonSlotCount}`;
  });
  const requirementLines = plan.weaponRequirements.map(
    (requirement) =>
      `- ${requirement.weaponName}（依据：${requirement.recommendationBasis}）：${plan.candidate?.partLabel ?? '当前部位'}主能力 ${requirement.mainAbilityName}；整套 57AP ${requirement.allocation
        .map(({ abilityName, ap }) => `${abilityName} ${ap}AP`)
        .join(' / ')}`,
  );

  return [
    'INKLAB 多武器通用装备规划摘要',
    `数据版本：Ver. ${dataVersion}`,
    `规划规则：${modelVersion}`,
    `比较武器（${plan.selectedCount}）：${selectedWeapons.join(' / ') || '不足两把'}`,
    `排序目标：${goalLabel}`,
    plan.candidate
      ? `当前结果：${isManualSelection ? '手动检查' : '系统推荐'}${plan.candidate.partLabel} · 共通 ${plan.candidate.compatibilityPercent}%`
      : '当前结果：至少需要两把武器',
    '三个部位：',
    ...(candidateLines.length > 0 ? candidateLines : ['- 尚无可比较部位']),
    '逐武器要求：',
    ...(requirementLines.length > 0
      ? requirementLines
      : ['- 选择至少两把武器后生成']),
    `可恢复链接：${shareUrl}`,
    '边界：比较依据是每把武器当前的“主武基础型”系统建议；逐武器要求会标明使用已复核个体定位或仅按武器族回退。不读取玩家库存、装备品牌或真实碎片数量，也不代表社区主流、胜率或最优配装。',
  ].join('\n');
}
