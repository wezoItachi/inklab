import document from '../database/salmon-ink-cycle-evidence.v12.0.0.json' with { type: 'json' };

export type SalmonEvidenceApplicability =
  | 'verified'
  | 'inherited'
  | 'base-inherited'
  | 'pending';

export const salmonInkCycleEvidence = document;

export const salmonRecoveryModelGate = {
  ready: document.modelGate.sustainedOutput === 'ready',
  blockers: document.modelGate.reasons,
} as const;

function readSplatBombValue(key: 'inkConsumption' | 'inkRecoveryLock') {
  const field = document.evidence.salmonSplatBomb.fields.find(
    (candidate) => candidate.key === key,
  );
  if (!field) throw new Error(`缺少打工三角雷证据字段：${key}`);
  return field.value;
}

export const salmonSplatBombCycle = {
  inkConsumptionPercent: readSplatBombValue('inkConsumption'),
  inkRecoveryLockFrames: readSplatBombValue('inkRecoveryLock'),
} as const;
