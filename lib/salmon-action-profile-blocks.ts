export type SalmonActionProfileBlockReason =
  | 'burst-cycle-incomplete'
  | 'firing-mode-cycle-incomplete'
  | 'post-dodge-damage-not-explicit'
  | 'unclassified';

export type SalmonActionProfileKnownBlock = {
  name: string;
  reason: Exclude<SalmonActionProfileBlockReason, 'unclassified'>;
  label: string;
};

export const salmonActionProfileKnownBlocks: readonly SalmonActionProfileKnownBlock[] =
  [
    {
      name: 'L3卷管枪',
      reason: 'burst-cycle-incomplete',
      label: '三连发完整动作周期待核验',
    },
    {
      name: 'H3卷管枪',
      reason: 'burst-cycle-incomplete',
      label: '三连发完整动作周期待核验',
    },
    {
      name: '开瓶喷泉枪',
      reason: 'firing-mode-cycle-incomplete',
      label: '点射／持续射击动作边界待核验',
    },
    ...['溅镀枪', '斯普拉机动枪', '双重清洁枪', '四重弹跳手枪 黑'].map(
      (name) => ({
        name,
        reason: 'post-dodge-damage-not-explicit' as const,
        label: '翻滚后伤害未显式给出',
      }),
    ),
  ];

export function getSalmonActionProfileBlock(name: string) {
  return (
    salmonActionProfileKnownBlocks.find((item) => item.name === name) ?? null
  );
}
