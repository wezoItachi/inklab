import type { SalmonWeapon, SalmonWeaponTag } from './salmon-run.ts';

export type SalmonCompositionGrade =
  | 'strong'
  | 'balanced'
  | 'mixed'
  | 'demanding';

export type SalmonEventTone = 'easy' | 'steady' | 'caution' | 'hard';
export type SalmonEventConfidence = 'medium' | 'low';
export type SalmonEventFactorStatus = 'advantage' | 'risk' | 'context';

export const SALMON_EVENT_IDS = [
  'rush',
  'griller',
  'goldie-seeking',
  'mothership',
  'cohock-charge',
  'fog',
  'mudmouth',
  'tornado',
] as const;

export type SalmonEventId = (typeof SALMON_EVENT_IDS)[number];

export type SalmonEventFactor = {
  label: string;
  status: SalmonEventFactorStatus;
};

export type SalmonEventWeaponTask = {
  weaponId: string;
  weaponName: string;
  tasks: readonly string[];
  profileSource: SalmonWeapon['profileSource'];
};

export type SalmonCompositionAssessment = {
  grade: SalmonCompositionGrade;
  label: string;
  recommendation: string;
  summary: string;
  confidence: SalmonEventConfidence;
  profileBasis: string;
  boundary: string;
};

export type SalmonEventAssessment = {
  id: SalmonEventId;
  name: string;
  alias?: string;
  label: string;
  tone: SalmonEventTone;
  confidence: SalmonEventConfidence;
  profileBasis: string;
  influence: string;
  summary: string;
  factors: readonly SalmonEventFactor[];
  weaponTasks: readonly SalmonEventWeaponTask[];
};

export type SalmonEventToneCounts = Record<SalmonEventTone, number>;

export type SalmonEventBriefing = {
  tone: SalmonEventTone;
  headline: string;
  detail: string;
};

export type SalmonEventPreflightItem = {
  eventId: SalmonEventId;
  eventName: string;
  label: string;
  tone: SalmonEventTone;
  attention: string;
  boundary: string;
};

export const SALMON_ASSESSMENT_MODEL_VERSION = 'draft-2026-12-05.2';

export function countSalmonEventTones(
  events: readonly SalmonEventAssessment[],
): SalmonEventToneCounts {
  const counts: SalmonEventToneCounts = {
    easy: 0,
    steady: 0,
    caution: 0,
    hard: 0,
  };
  for (const event of events) counts[event.tone] += 1;
  return counts;
}

export function getSalmonEventBriefing(
  events: readonly SalmonEventAssessment[],
): SalmonEventBriefing {
  const counts = countSalmonEventTones(events);
  const priority = events
    .map((event, index) => ({ event, index }))
    .filter(({ event }) => event.tone === 'hard' || event.tone === 'caution')
    .sort(
      (left, right) =>
        eventTonePriority[right.event.tone] -
          eventTonePriority[left.event.tone] || left.index - right.index,
    )
    .map(({ event }) => event);
  const hard = priority.filter(({ tone }) => tone === 'hard');
  const tone: SalmonEventTone =
    hard.length > 0
      ? 'hard'
      : priority.length > 0
        ? 'caution'
        : counts.steady > 0
          ? 'steady'
          : 'easy';
  const headline =
    priority.length > 0
      ? `优先预习 ${priority.length} 关`
      : counts.steady > 0
        ? '标签层暂无高压事件'
        : '标签层压力较低';
  const priorityDetail =
    priority.length > 0
      ? `优先查看：${priority.map(({ name }) => name).join('、')}。`
      : '仍需按地图、潮位、个人熟练度与组队语境复核。';
  return {
    tone,
    headline,
    detail: `${priorityDetail} 高压 ${counts.hard} · 留意 ${counts.caution} · 中等 ${counts.steady} · 较低 ${counts.easy}`,
  };
}

const eventTonePriority: Record<SalmonEventTone, number> = {
  hard: 3,
  caution: 2,
  steady: 1,
  easy: 0,
};

export function getSalmonEventPreflight(
  events: readonly SalmonEventAssessment[],
  limit = 3,
): readonly SalmonEventPreflightItem[] {
  if (!Number.isSafeInteger(limit) || limit <= 0) return [];
  return events
    .map((event, index) => {
      const risks = event.factors
        .filter(({ status }) => status === 'risk')
        .map(({ label }) => label);
      const boundary =
        event.factors.find(({ status }) => status === 'context')?.label ??
        '场景层仍待接入';
      return {
        index,
        riskCount: risks.length,
        item: {
          eventId: event.id,
          eventName: event.name,
          label: event.label,
          tone: event.tone,
          attention: risks.length > 0 ? risks.join('、') : '武器层暂无明显短板',
          boundary,
        },
      };
    })
    .sort(
      (left, right) =>
        eventTonePriority[right.item.tone] -
          eventTonePriority[left.item.tone] ||
        right.riskCount - left.riskCount ||
        left.index - right.index,
    )
    .slice(0, Math.min(limit, events.length))
    .map(({ item }) => item);
}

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

function hasTag(weapon: SalmonWeapon, tag: SalmonWeaponTag): boolean {
  return weapon.tags.includes(tag);
}

function getEventWeaponTasksForWeapon(
  eventId: SalmonEventId,
  weapon: SalmonWeapon,
): readonly string[] {
  const tasks: string[] = [];
  switch (eventId) {
    case 'rush':
      if (hasTag(weapon, '清杂')) tasks.push('近线清杂');
      if (weapon.role === 'frontline') tasks.push('近身承压');
      if (hasTag(weapon, '涂地')) tasks.push('补路与回位');
      return tasks.length > 0 ? tasks : ['输出补位，站位待校准'];
    case 'griller':
      if (hasTag(weapon, '对单体')) tasks.push('烤架鱼弱点输出');
      if (hasTag(weapon, '长手')) tasks.push('远程弱点补位');
      if (hasTag(weapon, '清杂')) tasks.push('小鲑鱼处理');
      return tasks.length > 0 ? tasks : ['引导与补位待地图校准'];
    case 'goldie-seeking':
      if (hasTag(weapon, '高机动')) tasks.push('快速探路');
      if (hasTag(weapon, '涂地')) tasks.push('开路与转点');
      if (hasTag(weapon, '清杂')) tasks.push('喷泉周边清杂');
      return tasks.length > 0 ? tasks : ['运蛋补位，路线待接入'];
    case 'mothership':
      if (hasTag(weapon, '长手')) tasks.push('远处箱子处理');
      if (hasTag(weapon, '涂地')) tasks.push('回收路线维护');
      if (hasTag(weapon, '清杂')) tasks.push('篮筐周边清理');
      return tasks.length > 0 ? tasks : ['运蛋补位，航线待接入'];
    case 'cohock-charge':
      if (hasTag(weapon, '高机动')) tasks.push('炮台外运蛋');
      if (hasTag(weapon, '涂地')) tasks.push('炮台外开路');
      return tasks.length > 0 ? tasks : ['炮台分工待地图校准'];
    case 'fog':
      if (hasTag(weapon, '长手')) tasks.push('远处威胁补位');
      if (hasTag(weapon, '清杂')) tasks.push('近身清杂');
      if (hasTag(weapon, '对单体')) tasks.push('大鲑鱼处理');
      return tasks.length > 0 ? tasks : ['临时补位，沟通层待接入'];
    case 'mudmouth':
      if (weapon.role === 'control' || hasTag(weapon, '清杂'))
        tasks.push('喷口周边清杂');
      if (hasTag(weapon, '高机动')) tasks.push('跨喷口转点');
      if (hasTag(weapon, '涂地')) tasks.push('补路与回墨');
      return tasks.length > 0 ? tasks : ['墨量管理待实机校准'];
    case 'tornado':
      if (hasTag(weapon, '高机动')) tasks.push('前后段接力');
      if (hasTag(weapon, '涂地')) tasks.push('运送路线补路');
      return tasks.length > 0 ? tasks : ['搬运补位，箱体路线待接入'];
    default:
      return ['职责待事件规则接入'];
  }
}

function getEventWeaponTasks(
  eventId: SalmonEventId,
  items: readonly SalmonWeapon[],
): readonly SalmonEventWeaponTask[] {
  return items.map((weapon) => ({
    weaponId: weapon.id,
    weaponName: weapon.name,
    tasks: getEventWeaponTasksForWeapon(eventId, weapon),
    profileSource: weapon.profileSource,
  }));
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
): Pick<
  SalmonCompositionAssessment,
  'confidence' | 'profileBasis' | 'boundary'
> {
  return {
    ...getEventEvidence(items, 'medium'),
    boundary: '未计入地图、潮位、玩家熟练度与组队语境',
  };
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
      recommendation: '标签层较完整，可优先熟悉本期分工',
      summary: '清杂、单体处理、射程与涂地的标签覆盖较完整。',
    };
  if (score >= 4)
    return {
      ...getCompositionEvidence(items),
      grade: 'balanced',
      label: '编成均衡',
      recommendation: '标签层较均衡，适合正常挑战',
      summary: '主要职能没有明显断层，但仍需要按武器分工。',
    };
  if (score >= 2)
    return {
      ...getCompositionEvidence(items),
      grade: 'mixed',
      label: '存在短板',
      recommendation: '建议先熟悉分工，再决定投入场次',
      summary: '部分关键任务会集中到少数武器，容错取决于配合。',
    };
  return {
    ...getCompositionEvidence(items),
    grade: 'demanding',
    label: '高压编成',
    recommendation: '更依赖熟练度与配合，建议谨慎尝试',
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
      weaponTasks: getEventWeaponTasks('rush', items),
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
      weaponTasks: getEventWeaponTasks('griller', items),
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
      weaponTasks: getEventWeaponTasks('goldie-seeking', items),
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
      weaponTasks: getEventWeaponTasks('mothership', items),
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
      weaponTasks: getEventWeaponTasks('cohock-charge', items),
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
      weaponTasks: getEventWeaponTasks('fog', items),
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
      weaponTasks: getEventWeaponTasks('mudmouth', items),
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
      weaponTasks: getEventWeaponTasks('tornado', items),
    },
  ];
}
