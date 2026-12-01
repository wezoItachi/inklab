import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const GAME_VERSION = '12.0.0';
const GENERATED_AT = '2026-12-02';
const projectRoot = resolve(import.meta.dirname, '..');
const databaseDir = resolve(projectRoot, 'database');
const readDatabase = (name) =>
  JSON.parse(readFileSync(resolve(databaseDir, name), 'utf8'));

const weapons = readDatabase('main-weapons.v12.0.0.json').weapons;
const parameterDatabase = readDatabase('main-weapon-parameters.v12.0.0.json');
const sourceAudit = readDatabase('battle-parameter-source-audit.v12.0.0.json');
const weaponById = new Map(weapons.map((weapon) => [weapon.id, weapon]));
const sourceDispositionByField = new Map();
for (const group of sourceAudit.groups) {
  for (const occurrence of group.occurrences) {
    sourceDispositionByField.set(`${occurrence.weaponId}:${group.key}`, {
      disposition: occurrence.disposition,
      inspectedPath: group.inspectedPath,
    });
  }
}

const frameCaptureDefaultKeys = new Set([
  'burstFrame',
  'canopyChargeFrames',
  'canopyLaunchFrames',
  'canopyOpenFrames',
  'canopyShotInkRecoveryLockFrames',
  'dodgeMoveFrames',
  'fireIntervalFrames',
  'fullChargeFrames',
  'movementLimitFrames',
  'postDelayFrames',
  'rollingInkRecoveryLockFrames',
  'rollingPaintStartFrames',
  'shotInkRecoveryLockFrames',
  'swingRepeatFrames',
]);
const capabilityObservationDefaultKeys = new Set([
  'canLaunchCanopy',
  'canRecharge',
]);

function classifyRuntimeDefault(field) {
  if (frameCaptureDefaultKeys.has(field.key)) {
    return {
      category: 'runtime-default-or-frame-capture-required',
      nextEvidence:
        'Obtain the runtime/schema default or close the value with a reproducible 60 fps frame capture using a stated action boundary.',
    };
  }
  if (capabilityObservationDefaultKeys.has(field.key)) {
    return {
      category: 'runtime-default-or-capability-observation-required',
      nextEvidence:
        'Obtain the runtime/schema default or document a reproducible in-game capability observation; object omission alone is not false.',
    };
  }
  return {
    category: 'runtime-default-or-calibrated-measurement-required',
    nextEvidence:
      'Obtain the runtime/schema default or perform a calibrated measurement with units, repeated trials, and recorded uncertainty.',
  };
}

function classify(record, field) {
  const sourceDisposition = sourceDispositionByField.get(
    `${record.weaponId}:${field.key}`,
  );
  if (
    sourceDisposition?.disposition === 'external-semantic-evidence-required'
  ) {
    return {
      category: 'external-semantic-source-required',
      nextEvidence:
        'Locate an official description or another auditable source that states the missing game meaning directly.',
    };
  }
  if (
    sourceDisposition?.disposition === 'leaf-omitted-schema-default-unresolved'
  ) {
    return classifyRuntimeDefault(field);
  }
  if (sourceDisposition?.disposition === 'optional-mechanism-object-absent') {
    return {
      category: 'capability-or-inheritance-semantics-required',
      nextEvidence:
        'Verify whether object absence means false, ordinary-state inheritance, or another runtime default before assigning a value.',
    };
  }
  if (field.key === 'effectiveRange') {
    return {
      category: 'range-model-or-controlled-measurement-required',
      nextEvidence:
        'Apply the established family-specific definition, complete the projectile/trajectory model, and validate it against controlled in-game measurements.',
    };
  }
  if (
    /完整|周期|时序|起手|后摇/.test(field.label) ||
    /完整|周期|时序|起手|后摇/.test(field.note)
  ) {
    return {
      category: 'action-cycle-controlled-capture-required',
      nextEvidence:
        'Apply docs/verification/Action-cycle-capture-protocol-v11.3.0.md as the existing capture method, then validate the Ver. 12.0.0 release-to-release boundary with a frame-by-frame capture.',
    };
  }
  return {
    category: 'explicit-source-or-controlled-capture-required',
    nextEvidence:
      'Find an explicit source field or perform a controlled capture; do not copy a related weapon value.',
  };
}

const items = [];
for (const record of parameterDatabase.records) {
  const weapon = weaponById.get(record.weaponId);
  if (!weapon) throw new Error(`Missing weapon identity: ${record.weaponId}`);
  for (const field of record.parameters) {
    if (field.status !== 'pending') continue;
    items.push({
      weaponId: record.weaponId,
      weaponName: weapon.name,
      family: weapon.family,
      key: field.key,
      label: field.label,
      note: field.note,
      ...classify(record, field),
    });
  }
}

const categories = [...new Set(items.map(({ category }) => category))]
  .sort((left, right) => left.localeCompare(right))
  .map((category) => {
    const categoryItems = items.filter((item) => item.category === category);
    const groupedFields = new Map();
    for (const item of categoryItems) {
      const key = `${item.family}:${item.key}`;
      const group = groupedFields.get(key) ?? {
        family: item.family,
        key: item.key,
        label: item.label,
        count: 0,
        weaponIds: [],
        nextEvidence: item.nextEvidence,
      };
      group.count += 1;
      group.weaponIds.push(item.weaponId);
      groupedFields.set(key, group);
    }
    return {
      category,
      fieldOccurrences: categoryItems.length,
      groups: [...groupedFields.values()].sort(
        (left, right) =>
          right.count - left.count || left.key.localeCompare(right.key),
      ),
    };
  });

const report = {
  gameVersion: GAME_VERSION,
  generatedAt: GENERATED_AT,
  sourceFile: 'database/main-weapon-parameters.v12.0.0.json',
  sourceAudit: 'database/battle-parameter-source-audit.v12.0.0.json',
  rangePolicy: 'lib/main-weapon-range-evidence.ts',
  policy:
    'Every remaining pending occurrence receives one evidence requirement. This queue records what would close the field; it does not promote assumptions to verified values.',
  summary: {
    pendingFieldOccurrences: items.length,
    categories: categories.length,
    groupedTasks: categories.reduce(
      (total, category) => total + category.groups.length,
      0,
    ),
  },
  categories,
};

const summaryByWeapon = new Map();
for (const item of items) {
  const summary = summaryByWeapon.get(item.weaponId) ?? {
    weaponId: item.weaponId,
    pendingFieldOccurrences: 0,
    categories: new Map(),
  };
  summary.pendingFieldOccurrences += 1;
  summary.categories.set(
    item.category,
    (summary.categories.get(item.category) ?? 0) + 1,
  );
  summaryByWeapon.set(item.weaponId, summary);
}

const summaryCategoryKeys = categories.map(({ category }) => category);
const compactSummary = {
  gameVersion: GAME_VERSION,
  generatedAt: GENERATED_AT,
  sourceQueue: 'database/battle-parameter-verification-queue.v12.0.0.json',
  policy:
    'Client-facing per-weapon counts and field-to-route indexes only. Detailed evidence instructions remain in the full verification queue.',
  summary: {
    weaponsWithPendingFields: summaryByWeapon.size,
    pendingFieldOccurrences: items.length,
  },
  categoryKeys: summaryCategoryKeys,
  countsByWeapon: Object.fromEntries(
    [...summaryByWeapon.values()]
      .sort((left, right) => left.weaponId.localeCompare(right.weaponId))
      .map((entry) => [
        entry.weaponId,
        [...entry.categories.entries()]
          .map(([category, count]) => [
            summaryCategoryKeys.indexOf(category),
            count,
          ])
          .sort(([left], [right]) => left - right),
      ]),
  ),
  fieldsByWeapon: Object.fromEntries(
    [...summaryByWeapon.keys()]
      .sort((left, right) => left.localeCompare(right))
      .map((weaponId) => [
        weaponId,
        items
          .filter((item) => item.weaponId === weaponId)
          .map((item) => [item.key, summaryCategoryKeys.indexOf(item.category)])
          .sort(([left], [right]) => left.localeCompare(right)),
      ]),
  ),
};

writeFileSync(
  resolve(databaseDir, 'battle-parameter-verification-queue.v12.0.0.json'),
  `${JSON.stringify(report, null, 2)}\n`,
);
writeFileSync(
  resolve(databaseDir, 'battle-parameter-verification-summary.v12.0.0.json'),
  `${JSON.stringify(compactSummary, null, 2)}\n`,
);
console.log(
  `Queued ${report.summary.pendingFieldOccurrences} pending fields as ${report.summary.groupedTasks} grouped tasks in ${report.summary.categories} evidence categories.`,
);
