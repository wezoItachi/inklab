import { salmonWeaponPerformance } from './salmon-pressure.ts';
import {
  salmonWeaponParameterRecords,
  type SalmonWeaponParameterRecord,
} from './salmon-weapon-parameters.ts';
import type { SalmonActionProfileBlockReason } from './salmon-action-profile-blocks.ts';

export type SalmonActionProfileCandidate = {
  recordId: string;
  name: string;
  family: string;
  reason: SalmonActionProfileBlockReason;
  evidenceKeys: readonly string[];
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
