import summaryDocument from '../database/battle-parameter-verification-summary.v12.0.0.json' with { type: 'json' };
import { DATA_VERSION } from './data-release.ts';

export type VerificationRouteSummary = {
  total: number;
  breakdown: ReadonlyArray<{
    category: string;
    label: string;
    note: string;
    count: number;
    protocolHref: string;
    protocolLabel: string;
    boundaryHref?: string;
    boundaryLabel?: string;
  }>;
  shortLabel: string;
};

export type VerificationRoute = VerificationRouteSummary['breakdown'][number];

const categoryLabels: Record<string, string> = {
  'action-cycle-controlled-capture-required': '动作周期/逐帧',
  'capability-or-inheritance-semantics-required': '能力/继承',
  'explicit-source-or-controlled-capture-required': '显式来源/录像',
  'external-semantic-source-required': '外部语义',
  'range-model-or-controlled-measurement-required': '射程模型/测量',
  'runtime-default-or-capability-observation-required': '默认值/机制观察',
  'runtime-default-or-calibrated-measurement-required': '默认值/标定测量',
  'runtime-default-or-frame-capture-required': '默认值/逐帧',
};

const categoryNotes: Record<string, string> = {
  'action-cycle-controlled-capture-required':
    '需要按统一起止帧定义录制连续动作，不能把内部阶段直接当成完整周期。',
  'capability-or-inheritance-semantics-required':
    '需要确认省略字段究竟表示继承默认值，还是该武器不具备对应机制。',
  'explicit-source-or-controlled-capture-required':
    '需要找到明确字段来源，或用受控逐帧录像确认数值。',
  'external-semantic-source-required':
    '参数结构没有表达该语义，需要官方说明或另一项可审计来源。',
  'range-model-or-controlled-measurement-required':
    '需要先统一命中边界，再完成训练场标定或完整弹道模型。',
  'runtime-default-or-capability-observation-required':
    '需要用正反例实机观察确认省略开关的运行时行为。',
  'runtime-default-or-calibrated-measurement-required':
    '需要在固定条件下测量运行时默认数值并重复校准。',
  'runtime-default-or-frame-capture-required':
    '需要逐帧采集运行时默认动作值，不能从相邻武器直接继承。',
};

const repositoryDocumentUrl =
  'https://github.com/wezoItachi/inklab/blob/main/docs';
const evidenceIssueUrl =
  'https://github.com/wezoItachi/inklab/issues/new?template=evidence-report.yml';
const dataCorrectionIssueUrl =
  'https://github.com/wezoItachi/inklab/issues/new?template=data-report.yml';
const datasetVersionQuery = `&dataset_version=${encodeURIComponent(`Ver. ${DATA_VERSION}`)}`;

const categoryProtocols: Record<string, { path: string; label: string }> = {
  'action-cycle-controlled-capture-required': {
    path: 'verification/Action-cycle-capture-protocol-v12.0.0.md',
    label: '动作周期采集协议',
  },
  'capability-or-inheritance-semantics-required': {
    path: 'verification/Capability-observation-protocol-v12.0.0.md',
    label: '能力开关观察协议',
  },
  'explicit-source-or-controlled-capture-required': {
    path: 'verification/Action-cycle-capture-protocol-v12.0.0.md',
    label: '受控逐帧采集协议',
  },
  'external-semantic-source-required': {
    path: 'MANUAL_REVIEW_QUEUE.md',
    label: '人工证据提交要求',
  },
  'range-model-or-controlled-measurement-required': {
    path: 'verification/Range-measurement-protocol-v12.0.0.md',
    label: '射程测量协议',
  },
  'runtime-default-or-capability-observation-required': {
    path: 'verification/Capability-observation-protocol-v12.0.0.md',
    label: '能力开关观察协议',
  },
  'runtime-default-or-calibrated-measurement-required': {
    path: 'verification/Range-measurement-protocol-v12.0.0.md',
    label: '标定测量协议',
  },
  'runtime-default-or-frame-capture-required': {
    path: 'verification/Action-cycle-capture-protocol-v12.0.0.md',
    label: '逐帧采集协议',
  },
};

const omittedSemanticsCategories = new Set([
  'capability-or-inheritance-semantics-required',
  'runtime-default-or-capability-observation-required',
  'runtime-default-or-calibrated-measurement-required',
  'runtime-default-or-frame-capture-required',
]);

const omittedSemanticsAudit = {
  path: 'verification/Omitted-field-semantics-audit-v12.0.0.md',
  label: '缺省语义审计',
};

const evidenceIssueTypeByCategory: Readonly<Record<string, string>> = {
  'action-cycle-controlled-capture-required': '完整动作周期',
  'capability-or-inheritance-semantics-required': '省略能力开关',
  'explicit-source-or-controlled-capture-required': '完整动作周期',
  'external-semantic-source-required': '其他参数语义',
  'range-model-or-controlled-measurement-required': '射程与命中边界',
  'runtime-default-or-capability-observation-required': '省略能力开关',
  'runtime-default-or-calibrated-measurement-required': '其他参数语义',
  'runtime-default-or-frame-capture-required': '完整动作周期',
};

const routeCountsByWeapon = new Map(
  Object.entries(summaryDocument.countsByWeapon).map(
    ([weaponId, indexedCounts]) => [
      weaponId,
      new Map(
        indexedCounts.map(([categoryIndex, count]) => [
          summaryDocument.categoryKeys[categoryIndex],
          count,
        ]),
      ),
    ],
  ),
);

const routeCategoryByWeaponField = new Map(
  Object.entries(summaryDocument.fieldsByWeapon ?? {}).map(
    ([weaponId, indexedFields]) => [
      weaponId,
      new Map(
        indexedFields.map(([fieldKey, categoryIndex]) => [
          fieldKey,
          summaryDocument.categoryKeys[Number(categoryIndex)],
        ]),
      ),
    ],
  ),
);

function getVerificationRoute(category: string, count: number) {
  const protocol = categoryProtocols[category] ?? {
    path: 'MANUAL_REVIEW_QUEUE.md',
    label: '人工复核队列',
  };
  return {
    category,
    label: categoryLabels[category] ?? category,
    note: categoryNotes[category] ?? '需要补充可复核证据。',
    count,
    protocolHref: `${repositoryDocumentUrl}/${protocol.path}`,
    protocolLabel: protocol.label,
    ...(omittedSemanticsCategories.has(category)
      ? {
          boundaryHref: `${repositoryDocumentUrl}/${omittedSemanticsAudit.path}`,
          boundaryLabel: omittedSemanticsAudit.label,
        }
      : {}),
  };
}

export function getWeaponFieldVerificationRoute(
  weaponId: string,
  fieldKey: string,
): VerificationRoute | null {
  const category = routeCategoryByWeaponField.get(weaponId)?.get(fieldKey);
  return category ? getVerificationRoute(category, 1) : null;
}

export function getFieldEvidenceSubmissionHref(
  weaponName: string,
  fieldLabel: string,
  fieldKey: string,
  routeCategory?: string,
) {
  const target = `${weaponName} / ${fieldLabel} (${fieldKey})`;
  const issueType = routeCategory
    ? evidenceIssueTypeByCategory[routeCategory]
    : null;
  return `${evidenceIssueUrl}&title=${encodeURIComponent(`[Evidence] ${target}`)}&target=${encodeURIComponent(target)}${datasetVersionQuery}${issueType ? `&evidence_type=${encodeURIComponent(issueType)}` : ''}`;
}

export function getDataCorrectionSubmissionHref(
  weaponName: string,
  fieldLabel: string,
  fieldKey: string,
) {
  const target = `${weaponName} / ${fieldLabel} (${fieldKey})`;
  return `${dataCorrectionIssueUrl}&title=${encodeURIComponent(`[Data] ${target}`)}&target=${encodeURIComponent(target)}${datasetVersionQuery}`;
}

export function getWeaponVerificationRouteSummary(
  weaponId: string,
): VerificationRouteSummary {
  const counts = routeCountsByWeapon.get(weaponId) ?? new Map<string, number>();
  const breakdown = [...counts.entries()]
    .map(([category, count]) => getVerificationRoute(category, count))
    .sort(
      (left, right) =>
        right.count - left.count || left.label.localeCompare(right.label),
    );
  const total = breakdown.reduce((sum, item) => sum + item.count, 0);
  return {
    total,
    breakdown,
    shortLabel:
      breakdown.length === 0
        ? '无待验证路线'
        : breakdown
            .slice(0, 2)
            .map(({ label, count }) => `${label}×${count}`)
            .join(' · '),
  };
}
