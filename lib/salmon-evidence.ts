import { DATA_VERSION } from './data-release.ts';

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
export const salmonEventEvidenceTarget =
  '鲑鱼跑黑夜特殊事件 / 地图 / 潮位 / 点位';
export const salmonEventEvidenceConditions =
  '特殊事件：\n地图：\n潮位：\n危险度 / EVP 层级：\n站位、路线或分工：';

function buildEventEvidenceSubmissionUrl(target: string, conditions: string) {
  return (
    `${evidenceIssueUrl}&title=${encodeURIComponent(`[Evidence] ${target}`)}` +
    `&target=${encodeURIComponent(target)}` +
    `&dataset_version=${encodeURIComponent(`Ver. ${DATA_VERSION}`)}` +
    `&evidence_type=${encodeURIComponent('鲑鱼跑地图、潮位或特殊事件策略')}` +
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

export function getSalmonEventEvidenceSubmissionUrl(eventName: string) {
  const normalized = eventName
    .trim()
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .slice(0, 80);
  if (!normalized) return salmonEventEvidenceSubmissionUrl;
  return buildEventEvidenceSubmissionUrl(
    `鲑鱼跑黑夜特殊事件 / ${normalized} / 地图 / 潮位 / 点位`,
    `特殊事件：${normalized}\n地图：\n潮位：\n危险度 / EVP 层级：\n站位、路线或分工：`,
  );
}
