import type {
  SalmonCompositionAssessment,
  SalmonEventAssessment,
  SalmonEventPreflightItem,
} from './salmon-assessment.ts';
import { getSalmonEventBriefing } from './salmon-assessment.ts';
import { SALMON_ASSESSMENT_MODEL_VERSION } from './salmon-assessment.ts';
import type { SalmonWeapon } from './salmon-run.ts';
import type { SalmonTaskCoverage } from './salmon-run.ts';
import { SALMON_MODEL_VERSION } from './salmon-pressure.ts';

type SalmonExperimentSummaryInput = {
  dataVersion: string;
  weapons: readonly SalmonWeapon[];
  composition: SalmonCompositionAssessment;
  events: readonly SalmonEventAssessment[];
  preflight: readonly SalmonEventPreflightItem[];
  taskCoverage: readonly SalmonTaskCoverage[];
  pressureTarget: {
    name: string;
    category: string;
    health: number;
    referenceHealth: number;
    healthExpression: string;
    note: string;
    readyWeapons: number;
    blockedWeapons?: readonly {
      slot: number;
      name: string;
      reason: string;
    }[];
    actionResults?: readonly {
      slot: number;
      name: string;
      limit: SalmonTargetActionSummary;
      routine: SalmonTargetActionSummary;
    }[];
  };
  rotationContext: {
    timingLabel: string;
    stage: string;
    startTime: string;
    endTime: string;
    compositionMatches: boolean;
    hasRandomWeapons: boolean;
  } | null;
};

type SalmonTargetActionSummary = {
  label: string;
  damageEquivalent: number;
  requiredActions: number;
  totalDamage: number;
  overkill: number;
};

const formatTargetAction = (
  profile: '极限' | '日常',
  result: SalmonTargetActionSummary,
) =>
  `${profile}「${result.label}」${result.damageEquivalent.toFixed(2)} 次动作等价 → ${result.requiredActions} 次 / ${result.totalDamage} 伤害 / 溢出 ${result.overkill}`;

export function buildSalmonExperimentSummary({
  dataVersion,
  weapons,
  composition,
  events,
  preflight,
  taskCoverage,
  pressureTarget,
  rotationContext,
}: SalmonExperimentSummaryInput): string {
  const eventBriefing = getSalmonEventBriefing(events);
  const eventLines = events.map(
    ({ name, alias, label, influence, confidence, factors }) => {
      const advantages = factors
        .filter(({ status }) => status === 'advantage')
        .map(({ label: factorLabel }) => factorLabel);
      const risks = factors
        .filter(({ status }) => status === 'risk')
        .map(({ label: factorLabel }) => factorLabel);
      const boundaries = factors
        .filter(({ status }) => status === 'context')
        .map(({ label: factorLabel }) => factorLabel);
      return `- ${name}${alias ? `（${alias}）` : ''}：${label} · ${influence} · 武器层${confidence === 'medium' ? '中置信' : '低置信'}；有利：${advantages.join('、') || '武器层暂无明显优势'}；风险：${risks.join('、') || '武器层暂无明显短板'}；场景：${boundaries.join('、') || '场景层仍待接入'}`;
    },
  );
  const preflightLines = preflight.map(
    ({ eventName, label, attention, boundary }) =>
      `- ${eventName}（${label}）：${attention}；${boundary}`,
  );
  const taskLines = taskCoverage.map(({ label, candidates }) =>
    candidates.length > 0
      ? `- ${label}：${candidates
          .map(
            ({ slot, weaponName, profileSource }) =>
              `0${slot} ${weaponName}${
                profileSource === 'family-default' ? '（武器族默认）' : ''
              }`,
          )
          .join(' / ')}`
      : `- ${label}：当前标签无明确候选`,
  );
  return [
    'INKLAB 鲑鱼跑编成实验摘要',
    `数据版本：Ver. ${dataVersion}`,
    `评价规则：${SALMON_ASSESSMENT_MODEL_VERSION}`,
    `动作模型：${SALMON_MODEL_VERSION}`,
    `四武器：${weapons
      .map(({ name, profileSource }) =>
        profileSource === 'family-default' ? `${name}（武器族默认）` : name,
      )
      .join(' / ')}`,
    rotationContext
      ? `参考${rotationContext.timingLabel}：${rotationContext.stage} · ${rotationContext.startTime} — ${rotationContext.endTime} · ${rotationContext.compositionMatches ? '采用该期四武器' : rotationContext.hasRandomWeapons ? '手动四武器，该期含随机武器' : '手动编成，武器与该期不同'} · 日程来源 splatoon3.ink`
      : '参考轮换：未绑定实时班表',
    `系统初评：${composition.label} · ${composition.profileBasis} · 武器层${composition.confidence === 'medium' ? '中置信' : '低置信'} · 同标签模型相对判断 · ${composition.boundary}`,
    `建议：${composition.recommendation}`,
    '',
    '任务候选：',
    ...taskLines,
    '',
    '开工前确认：',
    ...preflightLines,
    `试算目标：${pressureTarget.name} ${pressureTarget.health} HP${pressureTarget.health === pressureTarget.referenceHealth ? '' : `（手动覆盖；参考生命值 ${pressureTarget.referenceHealth} HP）`} · 分类 ${pressureTarget.category} · 动作模型 ${pressureTarget.readyWeapons}/${weapons.length} 把就绪`,
    ...(pressureTarget.healthExpression !==
    String(pressureTarget.referenceHealth)
      ? [
          `参考构成：${pressureTarget.healthExpression} = ${pressureTarget.referenceHealth} HP；动作次数按当前武器手法计算，不代表可跨分体或无敌机制直接合并命中。`,
        ]
      : []),
    `目标边界：${pressureTarget.note}`,
    ...(pressureTarget.actionResults?.length
      ? [
          '目标动作明细：',
          ...pressureTarget.actionResults.map(
            ({ slot, name, limit, routine }) =>
              `- 0${slot} ${name}：${formatTargetAction('极限', limit)}；${formatTargetAction('日常', routine)}`,
          ),
        ]
      : []),
    ...(pressureTarget.blockedWeapons?.length
      ? [
          `动作缺口：${pressureTarget.blockedWeapons
            .map(({ slot, name, reason }) => `0${slot} ${name}（${reason}）`)
            .join(' / ')}`,
        ]
      : []),
    '',
    '黑夜特殊事件：',
    `事件简报：${eventBriefing.headline}；${eventBriefing.detail}`,
    ...eventLines,
    '',
    '边界：八张卡只覆盖八种黑夜特殊事件，不含 EX WAVE 或白天普通 WAVE。当前只比较 INKLAB 武器标签与已核对动作窗口；持续回墨、墨锁、地图、潮位、点位、逐武器操作门槛、玩家熟练度、自由匹配／固定队语境与未核验机制未计入，不代表通关保证或社区共识，也不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线。',
  ].join('\n');
}
