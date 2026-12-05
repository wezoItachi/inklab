import { DATA_VERSION } from './data-release.ts';
import { SALMON_ASSESSMENT_MODEL_VERSION } from './salmon-assessment.ts';

const repositoryDocumentUrl =
  'https://github.com/wezoItachi/inklab/blob/main/docs/verification/Salmon-pressure-v12.0.0.md';
const eventAssessmentDocumentUrl =
  'https://github.com/wezoItachi/inklab/blob/main/docs/verification/Salmon-special-event-assessment-v12.0.0.md';
const evidenceIssueUrl =
  'https://github.com/wezoItachi/inklab/issues/new?template=evidence-report.yml';

export const salmonPressureProtocolUrl = repositoryDocumentUrl;
export const salmonEventAssessmentProtocolUrl = eventAssessmentDocumentUrl;

export const salmonPressureEvidenceTarget =
  '鲑鱼跑通用回墨 / 三角雷墨锁 / 鱿鱼滚行回墨';
export const salmonEventEvidenceTarget = '鲑鱼跑黑夜特殊事件 / 场景与路线';
export const salmonEventEvidenceConditions = `评价规则：${SALMON_ASSESSMENT_MODEL_VERSION}\n特殊事件：\n地图：\n参考轮换：\n编成：\n潮位：\n危险度 / EVP 层级：\n组队语境（自由匹配 / 固定队 / 是否语音）：\n站位、路线或分工：`;

export type SalmonEventEvidenceContext = {
  stage?: string | null;
  weapons?: readonly string[];
  rotationWindow?: {
    startTime?: string | null;
    endTime?: string | null;
  } | null;
  compositionMatchesRotation?: boolean | null;
  rotationHasRandomWeapons?: boolean | null;
};

function buildEventEvidenceSubmissionUrl(target: string, conditions: string) {
  return (
    `${evidenceIssueUrl}&title=${encodeURIComponent(`[Evidence] ${target}`)}` +
    `&target=${encodeURIComponent(target)}` +
    `&dataset_version=${encodeURIComponent(`Ver. ${DATA_VERSION}`)}` +
    `&assessment_model_version=${encodeURIComponent(SALMON_ASSESSMENT_MODEL_VERSION)}` +
    `&evidence_type=${encodeURIComponent('鲑鱼跑地图、潮位、路线或特殊事件策略')}` +
    `&conditions=${encodeURIComponent(conditions)}`
  );
}

export const salmonPressureEvidenceSubmissionUrl =
  `${evidenceIssueUrl}&title=${encodeURIComponent(`[Evidence] ${salmonPressureEvidenceTarget}`)}` +
  `&target=${encodeURIComponent(salmonPressureEvidenceTarget)}` +
  `&dataset_version=${encodeURIComponent(`Ver. ${DATA_VERSION}`)}` +
  `&evidence_type=${encodeURIComponent('鲑鱼跑回墨、墨锁或持续输出')}`;

export const salmonEventEvidenceSubmissionUrl = buildEventEvidenceSubmissionUrl(
  salmonEventEvidenceTarget,
  salmonEventEvidenceConditions,
);

function normalizeEvidenceText(value: string | null | undefined, limit = 80) {
  return (value ?? '')
    .trim()
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .slice(0, limit);
}

export function getSalmonEventEvidenceSubmissionUrl(
  eventName: string,
  context: SalmonEventEvidenceContext = {},
) {
  const normalized = normalizeEvidenceText(eventName);
  if (!normalized) return salmonEventEvidenceSubmissionUrl;
  const stage = normalizeEvidenceText(context.stage);
  const rotationStart = normalizeEvidenceText(
    context.rotationWindow?.startTime,
    40,
  );
  const rotationEnd = normalizeEvidenceText(
    context.rotationWindow?.endTime,
    40,
  );
  const rotationWindow =
    rotationStart && rotationEnd
      ? `${rotationStart} — ${rotationEnd}`
      : '未绑定实时班表';
  const compositionContext =
    rotationStart && rotationEnd
      ? context.compositionMatchesRotation
        ? '采用该期四武器'
        : context.rotationHasRandomWeapons
          ? '手动四武器，该期含随机武器'
          : '手动四武器，与该期不同'
      : '未绑定实时班表';
  const weapons = (context.weapons ?? [])
    .map((weapon) => normalizeEvidenceText(weapon, 40))
    .filter(Boolean)
    .slice(0, 4);
  return buildEventEvidenceSubmissionUrl(
    `鲑鱼跑 / ${normalized} / 场景与路线`,
    `评价规则：${SALMON_ASSESSMENT_MODEL_VERSION}\n特殊事件：${normalized}\n地图：${stage}\n参考轮换：${rotationWindow}\n编成：${compositionContext}\n潮位：\n危险度 / EVP 层级：\n组队语境（自由匹配 / 固定队 / 是否语音）：\n当前四武器：${weapons.join(' / ')}\n站位、路线或分工：`,
  );
}
