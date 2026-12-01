import { DATA_VERSION } from './data-release.ts';

const repositoryDocumentUrl =
  'https://github.com/wezoItachi/inklab/blob/main/docs/verification/Salmon-pressure-v12.0.0.md';
const evidenceIssueUrl =
  'https://github.com/wezoItachi/inklab/issues/new?template=evidence-report.yml';

export const salmonPressureProtocolUrl = repositoryDocumentUrl;

export const salmonPressureEvidenceTarget =
  '鲑鱼跑通用回墨 / 三角雷墨锁 / 鱿鱼滚行回墨';

export const salmonPressureEvidenceSubmissionUrl =
  `${evidenceIssueUrl}&title=${encodeURIComponent(`[Evidence] ${salmonPressureEvidenceTarget}`)}` +
  `&target=${encodeURIComponent(salmonPressureEvidenceTarget)}` +
  `&dataset_version=${encodeURIComponent(`Ver. ${DATA_VERSION}`)}` +
  `&evidence_type=${encodeURIComponent('鲑鱼跑回墨、墨锁或持续输出')}`;
