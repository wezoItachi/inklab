import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ABILITY_DOUBLER_SOURCE_URL } from './ability-sources.ts';
import manifest from '../database/manifest.json' with { type: 'json' };
import mainWeaponParameterDocument from '../database/main-weapon-parameters.v12.0.0.json' with { type: 'json' };
import mainWeaponDocument from '../database/main-weapons.v12.0.0.json' with { type: 'json' };
import importReport from '../database/import-report.v12.0.0.json' with { type: 'json' };
import parameterImportReport from '../database/parameter-import-report.v12.0.0.json' with { type: 'json' };
import blasterParameterImportReport from '../database/blaster-parameter-import-report.v12.0.0.json' with { type: 'json' };
import battleParameterGapReport from '../database/battle-parameter-gap-report.v12.0.0.json' with { type: 'json' };
import battleParameterSourceAudit from '../database/battle-parameter-source-audit.v12.0.0.json' with { type: 'json' };
import battleParameterApplicabilityReport from '../database/battle-parameter-applicability-report.v12.0.0.json' with { type: 'json' };
import battleParameterVerificationQueue from '../database/battle-parameter-verification-queue.v12.0.0.json' with { type: 'json' };
import battleParameterVerificationSummary from '../database/battle-parameter-verification-summary.v12.0.0.json' with { type: 'json' };
import rollerParameterImportReport from '../database/roller-parameter-import-report.v12.0.0.json' with { type: 'json' };
import chargerParameterImportReport from '../database/charger-parameter-import-report.v12.0.0.json' with { type: 'json' };
import remainingFamilyParameterImportReport from '../database/remaining-family-parameter-import-report.v12.0.0.json' with { type: 'json' };
import salmonParameterSourceReport from '../database/salmon-parameter-source-report.v12.0.0.json' with { type: 'json' };
import salmonInkCycleEvidence from '../database/salmon-ink-cycle-evidence.v12.0.0.json' with { type: 'json' };
import salmonTargetDocument from '../database/salmon-targets.v12.0.0.json' with { type: 'json' };
import salmonWeaponParameterDocument from '../database/salmon-weapon-parameters.v12.0.0.json' with { type: 'json' };
import specialWeaponDocument from '../database/special-weapons.v12.0.0.json' with { type: 'json' };
import sourcesDocument from '../database/sources.json' with { type: 'json' };
import subWeaponDocument from '../database/sub-weapons.v12.0.0.json' with { type: 'json' };
import weaponKitDocument from '../database/weapon-kits.v12.0.0.json' with { type: 'json' };
import {
  validateGameDatabase,
  type MainWeaponDatabase,
  type MainWeaponParameterDatabase,
  type SpecialWeaponDatabase,
  type SubWeaponDatabase,
  type WeaponKitDatabase,
} from '../database/schema.ts';
import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_UPDATED_AT,
  DATA_VERSION,
} from './data-release.ts';

void test('database manifest keeps game data and authorization boundaries explicit', () => {
  assert.equal(manifest.databaseId, 'inklab-core');
  assert.equal(manifest.gameVersion, mainWeaponDocument.gameVersion);
  assert.equal(DATA_VERSION, manifest.gameVersion);
  assert.equal(manifest.compatibleClientVersion, '12.0.1');
  assert.equal(COMPATIBLE_CLIENT_VERSION, manifest.compatibleClientVersion);
  assert.equal(DATA_UPDATED_AT, manifest.updatedAt);
  assert.equal(manifest.records.mainWeapons, 'main-weapons.v12.0.0.json');
  assert.equal(
    manifest.records.abilityImageAssets,
    'ability-image-assets.json',
  );
  assert.equal(
    manifest.records.mainWeaponParameters,
    'main-weapon-parameters.v12.0.0.json',
  );
  assert.equal(manifest.records.subWeapons, 'sub-weapons.v12.0.0.json');
  assert.equal(manifest.records.specialWeapons, 'special-weapons.v12.0.0.json');
  assert.equal(manifest.records.weaponKits, 'weapon-kits.v12.0.0.json');
  assert.equal(manifest.records.importReport, 'import-report.v12.0.0.json');
  assert.equal(
    manifest.records.parameterImportReport,
    'parameter-import-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.blasterParameterImportReport,
    'blaster-parameter-import-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.rollerParameterImportReport,
    'roller-parameter-import-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.chargerParameterImportReport,
    'charger-parameter-import-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.remainingFamilyParameterImportReport,
    'remaining-family-parameter-import-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.salmonParameterSourceReport,
    'salmon-parameter-source-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.salmonWeaponParameters,
    'salmon-weapon-parameters.v12.0.0.json',
  );
  assert.equal(
    manifest.records.salmonInkCycleEvidence,
    'salmon-ink-cycle-evidence.v12.0.0.json',
  );
  assert.equal(manifest.records.salmonTargets, 'salmon-targets.v12.0.0.json');
  assert.equal(
    manifest.records.battleParameterGapReport,
    'battle-parameter-gap-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.battleParameterSourceAudit,
    'battle-parameter-source-audit.v12.0.0.json',
  );
  assert.equal(
    manifest.records.battleParameterApplicabilityReport,
    'battle-parameter-applicability-report.v12.0.0.json',
  );
  assert.equal(
    manifest.records.battleParameterVerificationQueue,
    'battle-parameter-verification-queue.v12.0.0.json',
  );
  assert.equal(
    manifest.records.battleParameterVerificationSummary,
    'battle-parameter-verification-summary.v12.0.0.json',
  );
  assert.equal(manifest.scope, 'full-weapon-catalog-partial-parameters');
  assert.equal(
    manifest.authorization.leannySplat3,
    'permission-with-attribution',
  );
  assert.equal(
    manifest.authorization.sendouAbilityAssets,
    'permission-without-attribution',
  );
  assert.match(manifest.gameVersion, /^\d+\.\d+\.\d+$/);
  assert.match(manifest.compatibleClientVersion, /^\d+\.\d+\.\d+$/);
  const numericVersion = (version: string) => {
    const [major, minor, patch] = version
      .split('.')
      .map((part) => Number.parseInt(part, 10));
    return major * 1_000_000 + minor * 1_000 + patch;
  };
  assert.ok(
    numericVersion(manifest.compatibleClientVersion) >=
      numericVersion(manifest.gameVersion),
  );
});

void test('every database manifest record resolves inside the database directory', () => {
  for (const [record, file] of Object.entries(manifest.records)) {
    assert.match(file, /^[a-z0-9][a-z0-9.-]*\.json$/, record);
    assert.equal(
      existsSync(new URL(`../database/${file}`, import.meta.url)),
      true,
      record,
    );
  }
});

void test('source index keeps unique HTTPS references and valid review metadata', () => {
  const ids = sourcesDocument.sources.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  for (const source of sourcesDocument.sources) {
    assert.match(source.id, /^[a-z0-9][a-z0-9.-]*$/);
    assert.ok(source.label.trim(), source.id);
    assert.match(source.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(
      new Date(`${source.checkedAt}T00:00:00Z`).toISOString().slice(0, 10),
      source.checkedAt,
      source.id,
    );
    for (const key of [
      'url',
      'projectUrl',
      'detailsUrl',
      'permissionRecord',
      'followUpPermissionRequest',
      'followUpPermissionRecord',
      'upstreamSource',
    ] as const) {
      const value = key in source ? source[key] : undefined;
      if (typeof value === 'string') assert.match(value, /^https:\/\//, key);
    }
    if ('sourceCommit' in source && typeof source.sourceCommit === 'string')
      assert.match(source.sourceCommit, /^[a-f0-9]{40}$/);
  }
});

void test('compatible client version has an official release-note record', () => {
  const source = sourcesDocument.sources.find(
    ({ id }) => id === `nintendo-${manifest.compatibleClientVersion}-notes`,
  );
  assert.ok(source);
  assert.equal(source.kind, 'official-release-notes');
  assert.equal(source.authorization, 'public-reference');
  assert.match(source.url ?? '', /^https:\/\/support\.nintendo\.com\//);
});

void test('Ability Doubler calculation stays tied to its official rule source', () => {
  const source = sourcesDocument.sources.find(
    ({ id }) => id === 'nintendo-ability-doubler',
  );
  assert.ok(source);
  assert.equal(source.kind, 'official-ability-description');
  assert.equal(source.authorization, 'public-reference');
  assert.match(source.scope ?? '', /三个追加能力槽的有效 AP 换算/);
  assert.ok(source.url);
  assert.equal(source.url, ABILITY_DOUBLER_SOURCE_URL);
  const protocol = readFileSync(
    new URL('../docs/verification/Ability-doubler-v12.0.0.md', import.meta.url),
    'utf8',
  );
  assert.equal(protocol.includes(source.url), true);
});

void test('battle parameter gap audit accounts for every normalized field', () => {
  assert.equal(battleParameterGapReport.gameVersion, '12.0.0');
  assert.equal(battleParameterGapReport.summary.weaponCount, 174);
  assert.equal(battleParameterGapReport.summary.totalFields, 2417);
  assert.equal(battleParameterGapReport.summary.verifiedFields, 1971);
  assert.equal(battleParameterGapReport.summary.pendingFields, 329);
  assert.equal(battleParameterGapReport.summary.notApplicableFields, 117);
  assert.equal(battleParameterGapReport.summary.demoFields, 0);
  assert.equal(battleParameterGapReport.byFamily.length, 11);
  assert.equal(
    battleParameterGapReport.summary.verifiedFields +
      battleParameterGapReport.summary.pendingFields +
      battleParameterGapReport.summary.notApplicableFields +
      battleParameterGapReport.summary.demoFields,
    battleParameterGapReport.summary.totalFields,
  );
  assert.equal(
    battleParameterGapReport.unresolvedInheritanceCandidates.length,
    battleParameterGapReport.summary.inheritanceCandidateGroups,
  );
  assert.ok(
    battleParameterGapReport.unresolvedInheritanceCandidates.some(
      ({ family, key, count }) =>
        family === '射击枪' && key === 'fireIntervalFrames' && count === 7,
    ),
  );
});

void test('battle applicability resolution only closes absent optional mechanics', () => {
  assert.equal(battleParameterApplicabilityReport.gameVersion, '12.0.0');
  assert.equal(battleParameterApplicabilityReport.summary.resolvedFields, 117);
  assert.equal(battleParameterApplicabilityReport.summary.affectedWeapons, 28);
  assert.equal(battleParameterApplicabilityReport.resolutions.length, 117);
  const resolvedGroupCounts = new Map<string, number>();
  for (const resolution of battleParameterApplicabilityReport.resolutions) {
    const group = `${resolution.family}:${resolution.key}`;
    resolvedGroupCounts.set(group, (resolvedGroupCounts.get(group) ?? 0) + 1);
  }
  assert.deepEqual(
    Object.fromEntries(
      [...resolvedGroupCounts.entries()].sort(([left], [right]) =>
        left.localeCompare(right),
      ),
    ),
    {
      '加特林:chargeHoldFrames': 13,
      '加特林:fullChargeOverrideFireIntervalFrames': 13,
      '加特林:fullChargeOverrideFiringDurationFrames': 13,
      '加特林:variableDamagePerShot': 13,
      '加特林:variableFireIntervalFrames': 13,
      '加特林:variableMovementSpeedWhileFiring': 13,
      '加特林:variableTransitionFrames': 13,
      '泼桶:blastDamage': 13,
      '泼桶:blastDamageRadius': 13,
    },
  );
});

void test('battle verification queue accounts for every remaining pending field', () => {
  assert.equal(battleParameterVerificationQueue.gameVersion, '12.0.0');
  assert.equal(
    battleParameterVerificationQueue.summary.pendingFieldOccurrences,
    329,
  );
  assert.equal(battleParameterVerificationQueue.summary.categories, 7);
  assert.equal(battleParameterVerificationQueue.summary.groupedTasks, 35);
  assert.equal(
    battleParameterVerificationQueue.categories.reduce(
      (total, category) => total + category.fieldOccurrences,
      0,
    ),
    battleParameterVerificationQueue.summary.pendingFieldOccurrences,
  );
  assert.equal(
    battleParameterVerificationQueue.categories.find(
      ({ category }) =>
        category === 'range-model-or-controlled-measurement-required',
    )?.fieldOccurrences,
    160,
  );
  const categoryCounts = Object.fromEntries(
    battleParameterVerificationQueue.categories.map(
      ({ category, fieldOccurrences }) => [category, fieldOccurrences],
    ),
  );
  assert.equal(categoryCounts['runtime-default-or-frame-capture-required'], 65);
  assert.equal(
    categoryCounts['runtime-default-or-capability-observation-required'],
    15,
  );
  assert.equal(
    categoryCounts['runtime-default-or-calibrated-measurement-required'],
    7,
  );
  assert.equal(categoryCounts['action-cycle-controlled-capture-required'], 39);
});

void test('compact battle verification summary matches the full queue', () => {
  assert.equal(battleParameterVerificationSummary.gameVersion, '12.0.0');
  assert.equal(
    battleParameterVerificationSummary.summary.pendingFieldOccurrences,
    battleParameterVerificationQueue.summary.pendingFieldOccurrences,
  );
  assert.equal(
    Object.values(battleParameterVerificationSummary.countsByWeapon).reduce(
      (total, indexedCounts) =>
        total + indexedCounts.reduce((sum, [, count]) => sum + count, 0),
      0,
    ),
    329,
  );
  assert.equal(
    battleParameterVerificationSummary.categoryKeys.length,
    battleParameterVerificationQueue.summary.categories,
  );
  assert.equal(
    Object.values(battleParameterVerificationSummary.fieldsByWeapon).reduce(
      (total, indexedFields) => total + indexedFields.length,
      0,
    ),
    battleParameterVerificationQueue.summary.pendingFieldOccurrences,
  );
});

void test('battle source audit covers every inheritance candidate occurrence', () => {
  assert.equal(battleParameterSourceAudit.gameVersion, '12.0.0');
  assert.equal(battleParameterSourceAudit.summary.candidateGroups, 30);
  assert.equal(battleParameterSourceAudit.summary.fieldOccurrences, 238);
  assert.equal(battleParameterSourceAudit.summary.sourceFiles, 28);
  assert.equal(
    Object.values(battleParameterSourceAudit.summary.dispositionCounts).reduce(
      (total, count) => total + count,
      0,
    ),
    battleParameterSourceAudit.summary.fieldOccurrences,
  );
  assert.equal(
    battleParameterSourceAudit.summary.dispositionCounts[
      'leaf-omitted-schema-default-unresolved'
    ],
    87,
  );
  assert.equal(
    battleParameterSourceAudit.summary.dispositionCounts[
      'optional-mechanism-object-absent'
    ],
    151,
  );
});

void test('Salmon Run targets retain reviewed health and identity provenance', () => {
  assert.equal(salmonTargetDocument.gameVersion, '12.0.0');
  assert.equal(
    salmonTargetDocument.datasetStatus,
    'reviewed-community-reference',
  );
  assert.equal(salmonTargetDocument.sourceRevision, 738411);
  assert.equal(salmonTargetDocument.records.length, 14);
  assert.equal(
    new Set(salmonTargetDocument.records.map(({ id }) => id)).size,
    salmonTargetDocument.records.length,
  );
  assert.equal(
    salmonTargetDocument.records.every(
      ({ health, healthStatus, upstreamType }) =>
        health > 0 &&
        healthStatus === 'reviewed-community-reference' &&
        upstreamType.length > 0,
    ),
    true,
  );
  assert.equal(
    salmonTargetDocument.records.find(({ id }) => id === 'drizzler')
      ?.upstreamType,
    'Sakerocket',
  );
  const sourceIds = new Set(sourcesDocument.sources.map(({ id }) => id));
  assert.ok(sourceIds.has(salmonTargetDocument.defaultSourceId));
  assert.ok(sourceIds.has(salmonTargetDocument.identitySourceId));
});

void test('12.0 import report matches the normalized catalog', () => {
  assert.equal(mainWeaponDocument.weapons.length, 174);
  assert.equal(subWeaponDocument.subWeapons.length, 14);
  assert.equal(specialWeaponDocument.specialWeapons.length, 19);
  assert.equal(weaponKitDocument.kits.length, 174);
  assert.deepEqual(importReport.outputCounts, {
    mainWeapons: 174,
    subWeapons: 14,
    specialWeapons: 19,
    weaponKits: 174,
    preservedVerifiedParameterRecords: 174,
    pendingParameterRecords: 0,
  });
  for (const input of importReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(importReport.sourceCommit.length, 40);
  assert.equal(parameterImportReport.sourceCommit.length, 40);
  assert.equal(parameterImportReport.inputs.length, 14);
  assert.deepEqual(parameterImportReport.outputCounts, {
    shooterWeapons: 40,
    shooterParameterClasses: 14,
    recordsWithVerifiedFields: 40,
    pendingOnlyRecords: 0,
  });
  for (const input of parameterImportReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(blasterParameterImportReport.inputs.length, 7);
  assert.deepEqual(blasterParameterImportReport.outputCounts, {
    blasterWeapons: 17,
    blasterParameterClasses: 7,
    recordsWithVerifiedFields: 174,
    pendingOnlyRecords: 0,
  });
  for (const input of blasterParameterImportReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(rollerParameterImportReport.inputs.length, 5);
  assert.deepEqual(rollerParameterImportReport.outputCounts, {
    rollerWeapons: 14,
    rollerParameterClasses: 5,
    recordsWithVerifiedFields: 174,
    pendingOnlyRecords: 0,
  });
  for (const input of rollerParameterImportReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(chargerParameterImportReport.inputs.length, 8);
  assert.deepEqual(chargerParameterImportReport.outputCounts, {
    chargerWeapons: 19,
    chargerParameterClasses: 8,
    recordsWithVerifiedFields: 174,
    pendingOnlyRecords: 0,
  });
  for (const input of chargerParameterImportReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(remainingFamilyParameterImportReport.sourceCommit.length, 40);
  assert.equal(remainingFamilyParameterImportReport.inputs.length, 31);
  assert.deepEqual(remainingFamilyParameterImportReport.outputCounts, {
    importedWeapons: 84,
    importedParameterClasses: 31,
    families: {
      画笔: { weapons: 9, parameterClasses: 3 },
      泼桶: { weapons: 15, parameterClasses: 6 },
      加特林: { weapons: 15, parameterClasses: 6 },
      双枪: { weapons: 16, parameterClasses: 6 },
      伞: { weapons: 11, parameterClasses: 4 },
      弓: { weapons: 9, parameterClasses: 3 },
      刮水刀: { weapons: 9, parameterClasses: 3 },
    },
    recordsWithVerifiedFields: 174,
    pendingOnlyRecords: 0,
  });
  for (const input of remainingFamilyParameterImportReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(salmonParameterSourceReport.sourceCommit.length, 40);
  assert.equal(salmonParameterSourceReport.outputCounts.regularWeapons, 63);
  assert.equal(salmonParameterSourceReport.outputCounts.grizzcoWeapons, 8);
  assert.equal(salmonParameterSourceReport.outputCounts.totalWeapons, 71);
  assert.equal(salmonWeaponParameterDocument.records.length, 71);
  assert.equal(
    salmonWeaponParameterDocument.records.filter(
      ({ kind }) => kind === 'regular',
    ).length,
    63,
  );
  assert.equal(
    salmonWeaponParameterDocument.records.filter(
      ({ kind }) => kind === 'grizzco',
    ).length,
    8,
  );
  assert.deepEqual(salmonParameterSourceReport.missingCoopOverrideFiles, [
    { weaponId: 'main-60', name: 'N-ZAP85' },
  ]);
  assert.ok(salmonParameterSourceReport.inputs.length > 100);
  for (const input of salmonParameterSourceReport.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.equal(salmonInkCycleEvidence.sourceCommit.length, 40);
  assert.equal(salmonInkCycleEvidence.modelGate.sustainedOutput, 'blocked');
  assert.equal(salmonInkCycleEvidence.inputs.length, 4);
  for (const input of salmonInkCycleEvidence.inputs)
    assert.match(input.sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual(
    salmonInkCycleEvidence.evidence.salmonSplatBomb.fields.map(
      ({ key, value }) => [key, value],
    ),
    [
      ['inkConsumption', 70],
      ['inkRecoveryLock', 60],
    ],
  );
  assert.equal(
    salmonInkCycleEvidence.evidence.commonRecoveryCurve.fields.every(
      ({ salmonApplicability }) => salmonApplicability === 'pending',
    ),
    true,
  );
  assert.equal(
    salmonInkCycleEvidence.evidence.squidRoll.recoveryFieldStatus,
    'not-located',
  );
  for (const record of salmonWeaponParameterDocument.records) {
    assert.ok(record.parameters.length > 0, record.id);
    assert.equal(
      new Set(record.parameters.map(({ key }) => key)).size,
      record.parameters.length,
      record.id,
    );
    for (const parameter of record.parameters) {
      assert.equal(
        parameter.status,
        'verified',
        `${record.id}.${parameter.key}`,
      );
      assert.notEqual(parameter.value, null, `${record.id}.${parameter.key}`);
      assert.match(
        parameter.upstreamPath,
        /^data\/parameter\/1200\/weapon\/.+#GameParameters\./,
        `${record.id}.${parameter.key}`,
      );
    }
  }
});

void test('normalized game tables have valid cross references and registered sources', () => {
  validateGameDatabase(
    mainWeaponDocument as MainWeaponDatabase,
    subWeaponDocument as SubWeaponDatabase,
    specialWeaponDocument as SpecialWeaponDatabase,
    weaponKitDocument as WeaponKitDatabase,
    mainWeaponParameterDocument as MainWeaponParameterDatabase,
  );
  const sourceIds = new Set(sourcesDocument.sources.map((source) => source.id));
  const records = [
    ...mainWeaponDocument.weapons,
    ...subWeaponDocument.subWeapons,
    ...specialWeaponDocument.specialWeapons,
    ...weaponKitDocument.kits,
  ];
  for (const record of records)
    assert.ok(sourceIds.has(record.sourceId), record.sourceId);
});

void test('database provenance rejects impossible calendar dates', () => {
  const invalidWeapons = structuredClone(
    mainWeaponDocument,
  ) as MainWeaponDatabase;
  invalidWeapons.weapons[0].checkedAt = '2026-02-30';
  assert.throws(
    () =>
      validateGameDatabase(
        invalidWeapons,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Missing provenance/,
  );

  const invalidParameters = structuredClone(
    mainWeaponParameterDocument,
  ) as MainWeaponParameterDatabase;
  const verified = invalidParameters.records
    .flatMap(({ parameters }) => parameters)
    .find(({ status }) => status === 'verified');
  assert.ok(verified);
  verified.checkedAt = '2026-13-01';
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
        invalidParameters,
      ),
    /Invalid parameter check date/,
  );

  const invalidApplicability = structuredClone(
    mainWeaponParameterDocument,
  ) as MainWeaponParameterDatabase;
  const notApplicable = invalidApplicability.records
    .flatMap(({ parameters }) => parameters)
    .find(({ status }) => status === 'not-applicable');
  assert.ok(notApplicable);
  notApplicable.checkedAt = '2026-04-31';
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
        invalidApplicability,
      ),
    /Not-applicable parameter is missing provenance/,
  );
});

void test('database validation rejects impossible numeric values', () => {
  const invalidSubWeapons = structuredClone(
    subWeaponDocument,
  ) as SubWeaponDatabase;
  invalidSubWeapons.subWeapons[0].baseInkCost = Number.NaN;
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        invalidSubWeapons,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Invalid sub ink cost/,
  );

  const invalidKits = structuredClone(weaponKitDocument) as WeaponKitDatabase;
  invalidKits.kits[0].recommendedPreset = 1.5;
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        invalidKits,
      ),
    /Invalid preset index/,
  );

  const invalidParameters = structuredClone(
    mainWeaponParameterDocument,
  ) as MainWeaponParameterDatabase;
  const numericParameter = invalidParameters.records
    .flatMap(({ parameters }) => parameters)
    .find(
      ({ status, value }) => status === 'verified' && typeof value === 'number',
    );
  assert.ok(numericParameter);
  numericParameter.value = -1;
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
        invalidParameters,
      ),
    /Invalid numeric parameter/,
  );
});

void test('database validation rejects unsafe upstream asset identifiers', () => {
  const invalidLocalIds = structuredClone(
    mainWeaponDocument,
  ) as MainWeaponDatabase;
  invalidLocalIds.weapons[0].id = '../unexpected';
  assert.throws(
    () =>
      validateGameDatabase(
        invalidLocalIds,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Invalid or duplicate weapon id/,
  );

  const invalidWeapons = structuredClone(
    mainWeaponDocument,
  ) as MainWeaponDatabase;
  invalidWeapons.weapons[0].upstreamRowId = '../unexpected';
  assert.throws(
    () =>
      validateGameDatabase(
        invalidWeapons,
        subWeaponDocument as SubWeaponDatabase,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Invalid upstream weapon id/,
  );

  const invalidSubWeapons = structuredClone(
    subWeaponDocument,
  ) as SubWeaponDatabase;
  invalidSubWeapons.subWeapons[0].upstreamId = 'Bomb/Unexpected';
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        invalidSubWeapons,
        specialWeaponDocument as SpecialWeaponDatabase,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Invalid upstream sub weapon id/,
  );

  const invalidSpecialWeapons = structuredClone(
    specialWeaponDocument,
  ) as SpecialWeaponDatabase;
  invalidSpecialWeapons.specialWeapons[0].upstreamId = 'Sp../Unexpected';
  assert.throws(
    () =>
      validateGameDatabase(
        mainWeaponDocument as MainWeaponDatabase,
        subWeaponDocument as SubWeaponDatabase,
        invalidSpecialWeapons,
        weaponKitDocument as WeaponKitDatabase,
      ),
    /Invalid upstream special weapon id/,
  );
});

void test('battle weapon names are unique normalized Simplified Chinese source strings', () => {
  const names = mainWeaponDocument.weapons.map(({ name }) => name);
  assert.equal(new Set(names).size, 174);
  for (const weapon of mainWeaponDocument.weapons) {
    assert.equal(weapon.name, weapon.name.normalize('NFC').trim(), weapon.id);
    assert.doesNotMatch(
      weapon.name,
      /^(?:武器|主武器|示例武器|模板武器|未命名|待定)(?:\s*[0-9]+)?$/i,
      weapon.id,
    );
    assert.ok(Number.isInteger(weapon.upstreamId), weapon.id);
    assert.ok(weapon.upstreamRowId, weapon.id);
  }
});

void test('main weapon parameters expose values only after field-level verification', () => {
  const parameterRecords = (
    mainWeaponParameterDocument as MainWeaponParameterDatabase
  ).records;
  const sourceIds = new Set(sourcesDocument.sources.map((source) => source.id));
  assert.equal(parameterRecords.length, mainWeaponDocument.weapons.length);
  assert.equal(
    parameterRecords.filter(({ parameters }) =>
      parameters.some(({ status }) => status === 'verified'),
    ).length,
    174,
  );
  assert.equal(
    parameterRecords.filter(({ parameters }) =>
      parameters.every(
        ({ status, value }) => status === 'pending' && value === null,
      ),
    ).length,
    0,
  );

  const weaponById = new Map(
    mainWeaponDocument.weapons.map((weapon) => [weapon.id, weapon]),
  );
  const shooterRecords = parameterRecords.filter(
    ({ weaponId }) => weaponById.get(weaponId)?.family === '射击枪',
  );
  assert.equal(shooterRecords.length, 40);
  for (const record of shooterRecords) {
    assert.deepEqual(
      record.parameters.map(({ key }) => key),
      [
        'damagePerShot',
        'fireIntervalFrames',
        'inkConsumptionPerShot',
        'effectiveRange',
        'damageFalloffStartFrames',
        'damageFalloffEndFrames',
        'projectileSpawnSpeed',
        'groundShotSpreadDegrees',
        'jumpShotSpreadDegrees',
        'movementSpeedWhileFiring',
        'dropletPaintHalfWidth',
        'nearestDropletPaintHalfWidth',
      ],
      record.weaponId,
    );
    assert.equal(
      record.parameters.find(({ key }) => key === 'effectiveRange')?.status,
      'pending',
      record.weaponId,
    );
    for (const key of [
      'damageFalloffStartFrames',
      'damageFalloffEndFrames',
      'projectileSpawnSpeed',
    ]) {
      assert.equal(
        record.parameters.find((parameter) => parameter.key === key)?.status,
        'verified',
        `${record.weaponId}.${key}`,
      );
    }
    const falloffStart = record.parameters.find(
      ({ key }) => key === 'damageFalloffStartFrames',
    )?.value;
    const falloffEnd = record.parameters.find(
      ({ key }) => key === 'damageFalloffEndFrames',
    )?.value;
    assert.equal(typeof falloffStart, 'number', record.weaponId);
    assert.equal(typeof falloffEnd, 'number', record.weaponId);
    assert.ok(
      (falloffEnd as number) >= (falloffStart as number),
      record.weaponId,
    );
  }

  const blasterRecords = parameterRecords.filter(
    ({ weaponId }) => weaponById.get(weaponId)?.family === '爆破枪',
  );
  assert.equal(blasterRecords.length, 17);
  for (const record of blasterRecords) {
    for (const key of [
      'directHitDamage',
      'nearBlastDamage',
      'farBlastDamage',
      'nearBlastDistance',
      'farBlastDistance',
      'fireIntervalFrames',
      'inkConsumptionPerShot',
    ]) {
      assert.equal(
        record.parameters.find((parameter) => parameter.key === key)?.status,
        'verified',
        `${record.weaponId}.${key}`,
      );
    }
  }
  const sBlast = parameterRecords.find(
    ({ weaponId }) => weaponId === 'main-260',
  );
  assert.ok(sBlast);
  assert.equal(
    sBlast.parameters.find(({ key }) => key === 'jumpFarBlastDistance')?.value,
    3.635,
  );

  const rollerRecords = parameterRecords.filter(
    ({ weaponId }) => weaponById.get(weaponId)?.family === '滚筒',
  );
  assert.equal(rollerRecords.length, 14);
  for (const record of rollerRecords) {
    assert.equal(record.parameters.length, 14, record.weaponId);
    assert.equal(
      record.parameters.find(
        ({ key }) => key === 'horizontalInkRecoveryLockFrames',
      )?.status,
      'verified',
      record.weaponId,
    );
    assert.equal(
      record.parameters.find(({ key }) => key === 'horizontalSwingFrames')
        ?.status,
      'pending',
      record.weaponId,
    );
    assert.equal(
      record.parameters.find(({ key }) => key === 'verticalSwingFrames')
        ?.status,
      'pending',
      record.weaponId,
    );
  }
  const chargerRecords = parameterRecords.filter(
    ({ weaponId }) => weaponById.get(weaponId)?.family === '蓄力枪',
  );
  assert.equal(chargerRecords.length, 19);
  for (const record of chargerRecords) {
    assert.equal(record.parameters.length, 7, record.weaponId);
    assert.equal(
      record.parameters.find(({ key }) => key === 'effectiveRange')?.status,
      'pending',
      record.weaponId,
    );
    for (const key of [
      'fullChargeDamage',
      'inkConsumptionPerCharge',
      'fullChargeTravelDistance',
    ]) {
      assert.equal(
        record.parameters.find((parameter) => parameter.key === key)?.status,
        'verified',
        `${record.weaponId}.${key}`,
      );
    }
  }
  const remainingFamilyFields = new Map([
    ['画笔', 13],
    ['泼桶', 14],
    ['加特林', 24],
    ['双枪', 12],
    ['伞', 16],
    ['弓', 18],
    ['刮水刀', 18],
  ]);
  for (const [family, fieldCount] of remainingFamilyFields) {
    const familyRecords = parameterRecords.filter(
      ({ weaponId }) => weaponById.get(weaponId)?.family === family,
    );
    assert.ok(familyRecords.length > 0, family);
    for (const record of familyRecords) {
      assert.equal(record.parameters.length, fieldCount, record.weaponId);
      assert.ok(
        record.parameters.some(({ status }) => status === 'verified'),
        record.weaponId,
      );
      assert.equal(
        record.parameters.find(({ key }) => key === 'effectiveRange')?.status,
        'pending',
        record.weaponId,
      );
    }
  }
  for (const record of parameterRecords) {
    assert.ok(record.parameters.length >= 5, record.weaponId);
    for (const parameter of record.parameters) {
      assert.ok(parameter.note, `${record.weaponId}.${parameter.key}`);
      if (parameter.status === 'pending') {
        assert.equal(
          parameter.value,
          null,
          `${record.weaponId}.${parameter.key}`,
        );
      }
      if (parameter.status === 'not-applicable') {
        assert.equal(
          parameter.value,
          null,
          `${record.weaponId}.${parameter.key}`,
        );
        assert.equal(parameter.sourceId, 'leanny-splat3');
        assert.ok(
          parameter.upstreamPath,
          `${record.weaponId}.${parameter.key}`,
        );
        assert.match(parameter.checkedAt ?? '', /^\d{4}-\d{2}-\d{2}$/);
      }
      if (parameter.status === 'verified') {
        assert.notEqual(
          parameter.value,
          null,
          `${record.weaponId}.${parameter.key}`,
        );
        assert.ok(parameter.sourceId, `${record.weaponId}.${parameter.key}`);
        assert.ok(
          sourceIds.has(parameter.sourceId),
          `${record.weaponId}.${parameter.key}`,
        );
        assert.ok(
          parameter.upstreamPath,
          `${record.weaponId}.${parameter.key}`,
        );
        assert.match(
          parameter.checkedAt ?? '',
          /^\d{4}-\d{2}-\d{2}$/,
          `${record.weaponId}.${parameter.key}`,
        );
      }
    }
  }

  const nzap89 = parameterRecords.find(
    ({ weaponId }) => weaponId === 'shooter-quickmiddle-cstm01',
  );
  assert.ok(nzap89);
  assert.equal(
    nzap89.parameters.filter(({ status }) => status === 'verified').length,
    11,
  );
  assert.equal(
    nzap89.parameters.filter(({ status }) => status === 'pending').length,
    1,
  );

  const heavySplatling = parameterRecords.find(
    ({ weaponId }) => weaponId === 'spinner-standardt',
  );
  assert.ok(heavySplatling);
  assert.equal(
    heavySplatling.parameters.filter(({ status }) => status === 'verified')
      .length,
    14,
  );
  assert.equal(
    heavySplatling.parameters.filter(({ status }) => status === 'pending')
      .length,
    3,
  );
  assert.equal(
    heavySplatling.parameters.filter(
      ({ status }) => status === 'not-applicable',
    ).length,
    7,
  );
});

void test('Stringer projectile counts retain the source that explicitly proves each value', () => {
  const records = (mainWeaponParameterDocument as MainWeaponParameterDatabase)
    .records;
  const getProjectileCount = (weaponId: string) =>
    records
      .find((record) => record.weaponId === weaponId)
      ?.parameters.find((parameter) => parameter.key === 'projectileCount');

  const triStringer = getProjectileCount('main-7010');
  assert.equal(triStringer?.value, 3);
  assert.equal(triStringer?.sourceId, 'nintendo-splatoon-base-weapons');

  const reefLux = getProjectileCount('main-7020');
  assert.equal(reefLux?.value, 3);
  assert.equal(reefLux?.sourceId, 'leanny-splat3');
  assert.match(reefLux?.upstreamPath ?? '', /ShotParam\.ArrowNum$/);

  const wellstring = getProjectileCount('main-7030');
  assert.equal(wellstring?.value, 5);
  assert.equal(wellstring?.sourceId, 'leanny-splat3');
  assert.match(wellstring?.upstreamPath ?? '', /ShotParam\.ArrowNum$/);
});

void test('Ver. 12.0.0 balance fields keep their fixed upstream values', () => {
  const records = (mainWeaponParameterDocument as MainWeaponParameterDatabase)
    .records;
  const value = (weaponId: string, key: string) =>
    records
      .find((record) => record.weaponId === weaponId)
      ?.parameters.find((parameter) => parameter.key === key)?.value;

  assert.equal(value('shooter-precision', 'damagePerShot'), 29);
  assert.equal(value('shooter-precision', 'inkConsumptionPerShot'), 0.84);
  assert.equal(value('main-0', 'damagePerShot'), 40);
  assert.equal(value('main-50', 'dropletPaintHalfWidth'), 1.37);
  assert.equal(value('main-220', 'playerMovementProjectileZRate'), 1);
  assert.equal(value('main-1020', 'horizontalInkRecoveryLockFrames'), 65);
  assert.equal(value('main-7020', 'minimumChargePaintHalfWidth'), 2.5);
  assert.equal(value('main-7020', 'middleChargePaintHalfWidth'), 2.5);
  assert.equal(value('main-7020', 'fullChargePaintHalfWidth'), 3);
});
