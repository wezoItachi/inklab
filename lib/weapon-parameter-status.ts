import {
  DATA_VERSION,
  getMainWeaponParameters,
  type Weapon,
} from './weapons.ts';
import type { MainWeaponParameterField } from '../database/schema.ts';
import { getWeaponVerificationRouteSummary } from './battle-verification-queue.ts';
import { analyzeSubPower } from './sub-power.ts';
import { getAbilityModelCoverageNote } from './ability-model-coverage.ts';

export const parameterSources = {
  nintendo1200: {
    label: `Nintendo Ver. ${DATA_VERSION} 更新公告`,
    url: 'https://support.nintendo.com/jp/switch/software_support/av5ja/1200.html',
    checkedAt: '2026-11-19',
  },
  leanny1200: {
    label: `Leanny/splat3 ${DATA_VERSION} 参数快照`,
    url: 'https://github.com/Leanny/splat3/tree/b669d55e0eef1f1a7f18cb7468c636ed7746c189/data/parameter/1200',
    checkedAt: '2026-11-19',
  },
  subInkCurveCrossCheck: {
    label: `Leanny ${DATA_VERSION} 参数与 Sendou.ink 分析器交叉核对`,
    url: 'https://github.com/sendou-ink/sendou.ink/tree/8bcc6e48c3aec3cae9b6292137c7fc6bf811e9fc/app/features/build-analyzer',
    checkedAt: '2026-11-20',
  },
  internalReview: {
    label: 'INKLAB 六武器参数人工核对记录',
    checkedAt: '2026-09-06',
  },
} as const;

export type ParameterSourceId = keyof typeof parameterSources;

export type VerificationStatus =
  | 'verified'
  | 'partial'
  | 'pending'
  | 'not-applicable'
  | 'demo';

export type ParameterField = {
  label: string;
  status: VerificationStatus;
  source?: ParameterSourceId;
  evidenceNote?: string;
  shortNote?: string;
  note: string;
};

export type WeaponParameterSnapshot = {
  weaponId: string;
  dataVersion: typeof DATA_VERSION;
  upstreamSnapshotVersion: typeof DATA_VERSION;
  fields: readonly ParameterField[];
};

export const verificationStatusLabels: Record<VerificationStatus, string> = {
  verified: '已核对',
  partial: '部分已核对',
  pending: '待验证',
  'not-applicable': '不适用',
  demo: '原型演示',
};

export function summarizeMainParameterFields(
  parameters: readonly MainWeaponParameterField[],
) {
  const verified = parameters.filter(
    ({ status }) => status === 'verified',
  ).length;
  const notApplicable = parameters.filter(
    ({ status }) => status === 'not-applicable',
  ).length;
  const pending = parameters.filter(
    ({ status }) => status === 'pending',
  ).length;
  const demo = parameters.filter(({ status }) => status === 'demo').length;
  const status: VerificationStatus =
    pending + demo === 0
      ? 'verified'
      : verified + notApplicable > 0
        ? 'partial'
        : pending > 0
          ? 'pending'
          : 'demo';
  return { verified, notApplicable, pending, demo, status };
}

export function getWeaponParameterSnapshot(
  weapon: Weapon,
): WeaponParameterSnapshot {
  const subPower = analyzeSubPower(weapon.sub.id, 0);
  const mainParameters = getMainWeaponParameters(weapon.id).parameters;
  const mainSummary = summarizeMainParameterFields(mainParameters);
  const verificationRoutes = getWeaponVerificationRouteSummary(weapon.id);
  return {
    weaponId: weapon.id,
    dataVersion: DATA_VERSION,
    upstreamSnapshotVersion: DATA_VERSION,
    fields: [
      {
        label: '武器套装',
        status: 'verified',
        source:
          weapon.sourceId === 'leanny-splat3' ? 'leanny1200' : 'internalReview',
        note: `${weapon.sub.name} · ${weapon.special}`,
      },
      {
        label: '副武耗墨',
        status: weapon.sub.baseInkCost === null ? 'pending' : 'verified',
        source:
          weapon.sub.baseInkCost === null ? undefined : 'subInkCurveCrossCheck',
        evidenceNote:
          weapon.sub.baseInkCost === null
            ? '尚未定位可公开复核的基础耗墨字段，因此不显示省墨试算'
            : undefined,
        note:
          weapon.sub.baseInkCost === null
            ? '副武器身份已导入，基础耗墨尚未逐字段核对'
            : `基础耗墨 ${weapon.sub.baseInkCost}% · 副省第 ${weapon.sub.inkSaverLevel} 档`,
      },
      {
        label: '副武增强对象',
        status: subPower ? 'verified' : 'pending',
        source: subPower ? 'leanny1200' : undefined,
        evidenceNote: subPower
          ? undefined
          : '尚未建立当前副武器的具名增强参数记录，不套用其他副武器的效果',
        note:
          subPower?.metrics.map(({ label }) => label).join('、') ??
          '副武增强参数记录缺失',
      },
      {
        label: '主武参数',
        status: mainSummary.status,
        source: mainSummary.status === 'verified' ? 'leanny1200' : undefined,
        evidenceNote:
          mainSummary.status === 'verified'
            ? undefined
            : '字段级来源见下方逐字段核验表；汇总状态不会把部分来源冒充全量来源',
        shortNote: verificationRoutes.shortLabel,
        note: `已建 ${mainParameters.length} 个字段 · ${mainSummary.verified} 个已核对 · ${mainSummary.notApplicable} 个不适用 · ${mainSummary.pending} 个待验证 · ${mainSummary.demo} 个原型演示`,
      },
      {
        label: 'AP 效果曲线',
        status: 'partial',
        evidenceNote:
          '由多条已核对曲线、武器专属模型与待核验项目共同组成；具体来源跟随各分析面板展示',
        note: getAbilityModelCoverageNote(),
      },
      {
        label: '系统建议',
        status: 'demo',
        evidenceNote: 'INKLAB 站内规则推导，不对应玩家样本或单一外部数据来源',
        note: '由武器族与已核对套装生成；不含外部或内测样本',
      },
    ],
  };
}

export function summarizeParameterStatuses(
  fields: readonly ParameterField[],
): Record<VerificationStatus, number> {
  return fields.reduce<Record<VerificationStatus, number>>(
    (summary, field) => {
      summary[field.status] += 1;
      return summary;
    },
    {
      verified: 0,
      partial: 0,
      pending: 0,
      'not-applicable': 0,
      demo: 0,
    },
  );
}
