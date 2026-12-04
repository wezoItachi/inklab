import type { SalmonWeapon, SalmonWeaponTag } from './salmon-run.ts';

export type SalmonCompositionGrade =
  | 'strong'
  | 'balanced'
  | 'mixed'
  | 'demanding';

export type SalmonEventTone = 'easy' | 'steady' | 'caution' | 'hard';
export type SalmonEventConfidence = 'medium' | 'low';
export type SalmonEventFactorStatus = 'advantage' | 'risk' | 'context';

export type SalmonEventFactor = {
  label: string;
  status: SalmonEventFactorStatus;
};

export type SalmonCompositionAssessment = {
  grade: SalmonCompositionGrade;
  label: string;
  recommendation: string;
  summary: string;
  confidence: SalmonEventConfidence;
  profileBasis: string;
};

export type SalmonEventAssessment = {
  id: string;
  name: string;
  alias?: string;
  label: string;
  tone: SalmonEventTone;
  confidence: SalmonEventConfidence;
  profileBasis: string;
  influence: string;
  summary: string;
  factors: readonly SalmonEventFactor[];
};

type Profile = {
  countTag: (tag: SalmonWeaponTag) => number;
  frontline: number;
  ranged: number;
  control: number;
};

function getProfile(items: readonly SalmonWeapon[]): Profile {
  return {
    countTag: (tag) => items.filter((item) => item.tags.includes(tag)).length,
    frontline: items.filter((item) => item.role === 'frontline').length,
    ranged: items.filter((item) => item.role === 'ranged').length,
    control: items.filter((item) => item.role === 'control').length,
  };
}

function getTone(score: number): Pick<SalmonEventAssessment, 'label' | 'tone'> {
  if (score >= 4) return { label: '较低压力', tone: 'easy' };
  if (score >= 2) return { label: '中等压力', tone: 'steady' };
  if (score >= 0) return { label: '需要留意', tone: 'caution' };
  return { label: '高压倾向', tone: 'hard' };
}

function factor(
  condition: boolean,
  advantage: string,
  risk: string,
): SalmonEventFactor {
  return {
    label: condition ? advantage : risk,
    status: condition ? 'advantage' : 'risk',
  };
}

function context(label: string): SalmonEventFactor {
  return { label, status: 'context' };
}

function getEventEvidence(
  items: readonly SalmonWeapon[],
  baseConfidence: SalmonEventConfidence,
): Pick<SalmonEventAssessment, 'confidence' | 'profileBasis'> {
  const reviewed = items.filter(
    ({ profileSource }) => profileSource === 'weapon-draft',
  ).length;
  return {
    confidence:
      baseConfidence === 'medium' && reviewed === items.length
        ? 'medium'
        : 'low',
    profileBasis: `逐武器标签 ${reviewed}/${items.length}`,
  };
}

function getCompositionEvidence(
  items: readonly SalmonWeapon[],
): Pick<SalmonCompositionAssessment, 'confidence' | 'profileBasis'> {
  return getEventEvidence(items, 'medium');
}

export function assessSalmonComposition(
  items: readonly SalmonWeapon[],
): SalmonCompositionAssessment {
  const profile = getProfile(items);
  const longRange = profile.countTag('长手');
  const crowd = profile.countTag('清杂');
  const single = profile.countTag('对单体');
  const paint = profile.countTag('涂地');
  const mobile = profile.countTag('高机动');
  const slow = profile.countTag('低机动');
  const score =
    (longRange > 0 ? 1 : -2) +
    (crowd >= 2 ? 2 : crowd === 1 ? 0 : -2) +
    (single > 0 ? 1 : -1) +
    (paint > 0 ? 1 : -1) +
    (mobile >= 2 ? 1 : 0) -
    (slow >= 2 ? 1 : 0);

  if (score >= 5)
    return {
      ...getCompositionEvidence(items),
      grade: 'strong',
      label: '优势编成',
      recommendation: '熟悉本期武器后，适合尝试冲分',
      summary: '清杂、单体处理、射程与涂地的标签覆盖较完整。',
    };
  if (score >= 4)
    return {
      ...getCompositionEvidence(items),
      grade: 'balanced',
      label: '编成均衡',
      recommendation: '适合正常挑战，也可作为冲分候选',
      summary: '主要职能没有明显断层，但仍需要按武器分工。',
    };
  if (score >= 2)
    return {
      ...getCompositionEvidence(items),
      grade: 'mixed',
      label: '存在短板',
      recommendation: '建议先熟悉分工，再决定是否冲分',
      summary: '部分关键任务会集中到少数武器，容错取决于配合。',
    };
  return {
    ...getCompositionEvidence(items),
    grade: 'demanding',
    label: '高压编成',
    recommendation: '更依赖熟练度与配合，谨慎冲分',
    summary: '标签层存在多项覆盖缺口，失误后的补位空间偏小。',
  };
}

export function assessSalmonEvents(
  items: readonly SalmonWeapon[],
): readonly SalmonEventAssessment[] {
  const profile = getProfile(items);
  const tag = profile.countTag;
  const rushScore =
    (tag('清杂') >= 2 ? 2 : tag('清杂') === 1 ? 0 : -2) +
    (profile.frontline > 0 ? 1 : -1) +
    (tag('涂地') > 0 ? 1 : -1) -
    (tag('低机动') >= 2 ? 1 : 0);
  const grillerScore =
    (tag('对单体') >= 2 ? 2 : tag('对单体') === 1 ? 1 : -2) +
    (tag('长手') > 0 ? 1 : -1) +
    (tag('高机动') > 0 ? 1 : 0);
  const goldieScore =
    (tag('清杂') > 0 ? 1 : -1) +
    (tag('高机动') > 0 ? 1 : 0) +
    (tag('涂地') > 0 ? 1 : -1);
  const mothershipScore =
    (tag('长手') > 0 ? 2 : -1) +
    (tag('涂地') > 0 ? 1 : -1) +
    (tag('清杂') > 0 ? 1 : -1);
  const cohockScore =
    (tag('高机动') > 0 ? 1 : 0) +
    (tag('涂地') > 0 ? 1 : -1) +
    (tag('清杂') > 0 ? 1 : 0);
  const fogScore =
    (tag('长手') > 0 ? 1 : -1) +
    (tag('清杂') > 0 ? 1 : -1) +
    (tag('对单体') > 0 ? 1 : -1) +
    (tag('高机动') > 0 ? 1 : 0);
  const mudmouthScore =
    (tag('高机动') > 0 ? 1 : 0) +
    (tag('涂地') > 0 ? 1 : -1) +
    (profile.control > 0 ? 1 : 0);
  const tornadoScore =
    2 +
    (tag('高机动') >= 2 ? 2 : tag('高机动') === 1 ? 1 : 0) +
    (tag('涂地') > 0 ? 1 : -1);

  return [
    {
      id: 'rush',
      name: '狂潮',
      alias: '光蝇',
      ...getTone(rushScore),
      ...getEventEvidence(items, 'medium'),
      influence: '武器影响高',
      summary:
        '看清杂、站位维持与近身持续处理；最终结论仍由独立 DPS 实验给出。',
      factors: [
        factor(tag('清杂') >= 2, '清杂覆盖充足', '清杂压力集中'),
        factor(profile.frontline > 0, '有近身承压位', '缺少近身承压位'),
        factor(tag('涂地') > 0, '有涂地与回位余量', '回位余量偏少'),
        context('地图站位与滚筒碾压阈值未计入'),
      ],
    },
    {
      id: 'griller',
      name: '烤架鱼进发',
      ...getTone(grillerScore),
      ...getEventEvidence(items, 'medium'),
      influence: '武器影响高',
      summary: '看单体爆发、射程与小鲑鱼清理分工；未计入地图绕行路线。',
      factors: [
        factor(tag('对单体') >= 2, '单体处理位充足', '单体爆发集中'),
        factor(tag('长手') > 0, '有远程弱点处理位', '缺少远程弱点处理位'),
        factor(tag('清杂') > 0, '有人可照看小鲑鱼', '小鲑鱼处理容易断档'),
        context('引导路线与篮筐点位未计入'),
      ],
    },
    {
      id: 'goldie-seeking',
      name: '寻找金鲑鱼',
      ...getTone(goldieScore),
      ...getEventEvidence(items, 'low'),
      influence: '地图影响高',
      summary: '当前只看开路、转点与清杂；井盖路线和地图规律尚未进入模型。',
      factors: [
        factor(tag('高机动') > 0, '有快速探路位', '探路转点偏慢'),
        factor(tag('涂地') > 0, '开路能力可用', '开路能力偏弱'),
        factor(tag('清杂') > 0, '喷泉周边清杂可分工', '杂鱼清理容易占用探路位'),
        context('井盖规律与潮位未计入'),
      ],
    },
    {
      id: 'mothership',
      name: '走私鱼来袭',
      alias: '走私关',
      ...getTone(mothershipScore),
      ...getEventEvidence(items, 'medium'),
      influence: '武器影响中',
      summary: '长手与涂地覆盖越完整，回收箱处理和远处箱子清理越从容。',
      factors: [
        factor(tag('长手') > 0, '有远程打箱位', '远处箱子处理受限'),
        factor(tag('涂地') > 0, '篮筐周边回位顺畅', '回位与运蛋路线偏紧'),
        factor(tag('清杂') > 0, '近篮筐清理可分工', '近篮筐清理容易积压'),
        context('走私鱼航线与潮位未计入'),
      ],
    },
    {
      id: 'cohock-charge',
      name: '大胖鱼大量出现',
      ...getTone(cohockScore),
      ...getEventEvidence(items, 'low'),
      influence: '炮台分工主导',
      summary:
        '编成主要影响炮台外运蛋、开路和救援；炮台输出不按主武器强度计算。',
      factors: [
        factor(tag('高机动') > 0, '有机动运蛋位', '炮台外运蛋偏慢'),
        factor(tag('涂地') > 0, '炮台外开路可用', '炮台外开路偏弱'),
        factor(tag('清杂') > 0, '离炮位自保可分工', '离炮位自保压力集中'),
        context('炮台位置与射界主导实际难度'),
      ],
    },
    {
      id: 'fog',
      name: '雾',
      ...getTone(fogScore),
      ...getEventEvidence(items, 'low'),
      influence: '配合影响高',
      summary: '均衡覆盖有利于临时补位；视野、报点和金鲑鱼引导尚不能量化。',
      factors: [
        factor(tag('长手') > 0, '有远程补位能力', '远处威胁处理偏慢'),
        factor(tag('清杂') > 0, '近身清杂可用', '被包围风险偏高'),
        factor(tag('对单体') > 0, '大鲑鱼处理可分工', '大鲑鱼处理容易集中'),
        context('视野、报点与金鲑鱼引导未计入'),
      ],
    },
    {
      id: 'mudmouth',
      name: '泥鲑鱼喷发',
      ...getTone(mudmouthScore),
      ...getEventEvidence(items, 'low'),
      influence: '副武与墨量主导',
      summary:
        '当前只评估转点与杂鱼处理；三角雷耗墨和回墨节奏接入后再提高置信度。',
      factors: [
        factor(tag('高机动') > 0, '有快速转点位', '跨喷口转点偏慢'),
        factor(tag('涂地') > 0, '补路能力可用', '补路与回墨空间偏紧'),
        factor(profile.control > 0, '有范围清杂位', '喷口周边清杂容易积压'),
        context('三角雷耗墨、墨锁与特殊武器例外未计入'),
      ],
    },
    {
      id: 'tornado',
      name: '巨型龙卷风',
      ...getTone(tornadoScore),
      ...getEventEvidence(items, 'low'),
      influence: '编成影响较低',
      summary: '通常更偏搬运与接力，机动和涂地只影响运送余量；未计入地图路线。',
      factors: [
        factor(tag('高机动') >= 2, '机动位覆盖充足', '搬运接力余量偏少'),
        factor(tag('涂地') > 0, '运送路线可持续补路', '运送路线补路偏弱'),
        context('箱体落点与接力路线主导实际难度'),
      ],
    },
  ];
}
