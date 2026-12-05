import { salmonWeaponPerformance } from './salmon-pressure.ts';
import {
  salmonWeaponParameterRecords,
  type SalmonWeaponParameterRecord,
} from './salmon-weapon-parameters.ts';

export type SalmonActionProfileBlockReason =
  | 'burst-cycle-incomplete'
  | 'firing-mode-cycle-incomplete'
  | 'post-dodge-damage-not-explicit'
  | 'unclassified';

export type SalmonActionProfileCandidate = {
  recordId: string;
  name: string;
  family: string;
  reason: SalmonActionProfileBlockReason;
  evidenceKeys: readonly string[];
};

export const salmonActionProfileBlockLabels: Record<
  SalmonActionProfileBlockReason,
  string
> = {
  'burst-cycle-incomplete': '三连发完整动作周期待核验',
  'firing-mode-cycle-incomplete': '点射／持续射击动作边界待核验',
  'post-dodge-damage-not-explicit': '翻滚后伤害未显式给出',
  unclassified: '动作语义待归类',
};

const primitiveKeys = [
  'damagePerShot',
  'fireIntervalFrames',
  'inkConsumptionPerShot',
] as const;

const burstWeapons = new Set(['L3卷管枪', 'H3卷管枪']);

function hasPrimitiveShotFields(record: SalmonWeaponParameterRecord) {
  const keys = new Set(record.parameters.map(({ key }) => key));
  return primitiveKeys.every((key) => keys.has(key));
}

function getBlockReason(
  record: SalmonWeaponParameterRecord,
): SalmonActionProfileBlockReason {
  if (burstWeapons.has(record.name)) return 'burst-cycle-incomplete';
  if (record.name === '开瓶喷泉枪') return 'firing-mode-cycle-incomplete';
  if (
    record.family === '双枪' &&
    record.parameters.some(
      ({ key }) => key === 'postDodgeFireIntervalFrames',
    ) &&
    !record.parameters.some(({ key }) => key === 'postDodgeDamagePerShot')
  )
    return 'post-dodge-damage-not-explicit';
  return 'unclassified';
}

/**
 * Records that appear complete at the single-shot level but still cannot form
 * both the limit and routine action windows without inventing action semantics.
 */
export const salmonActionProfileCandidates: readonly SalmonActionProfileCandidate[] =
  salmonWeaponParameterRecords
    .filter(hasPrimitiveShotFields)
    .filter(
      (record) =>
        !salmonWeaponPerformance.some(
          (performance) => performance.name === record.name,
        ),
    )
    .map((record) => ({
      recordId: record.id,
      name: record.name,
      family: record.family,
      reason: getBlockReason(record),
      evidenceKeys: record.parameters
        .map(({ key }) => key)
        .filter((key) =>
          [
            ...primitiveKeys,
            'postDodgeDamagePerShot',
            'postDodgeFireIntervalFrames',
          ].includes(key),
        ),
    }));

export function getSalmonActionProfileBlock(name: string) {
  const candidate = salmonActionProfileCandidates.find(
    (item) => item.name === name,
  );
  return candidate
    ? {
        ...candidate,
        label: salmonActionProfileBlockLabels[candidate.reason],
      }
    : null;
}
