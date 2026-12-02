import assert from 'node:assert/strict';
import test from 'node:test';
import { getMainWeaponActionCycleEvidence } from './main-weapon-action-cycle-evidence.ts';
import { getMainWeaponParameters, weapons } from './weapons.ts';

void test('pending action-cycle fields have one controlled-capture definition', () => {
  const definitions = weapons.flatMap((weapon) =>
    getMainWeaponActionCycleEvidence(
      getMainWeaponParameters(weapon.id),
      weapon.family,
    ).map((evidence) => ({ weapon, evidence })),
  );
  assert.equal(definitions.length, 39);
  assert.equal(
    definitions.filter(({ weapon }) => weapon.family === '滚筒').length,
    28,
  );
  assert.equal(
    definitions.filter(({ weapon }) => weapon.family === '伞').length,
    11,
  );
  assert.equal(
    definitions.every(
      ({ evidence }) =>
        evidence.definition.length > 0 &&
        evidence.inputProtocol.length > 0 &&
        evidence.excluded.length > 0,
    ),
    true,
  );
});

void test('roller phase fields stay primitives rather than complete cycles', () => {
  const [horizontal, vertical] = getMainWeaponActionCycleEvidence(
    getMainWeaponParameters('main-1000'),
    '滚筒',
  );
  assert.equal(horizontal?.sourcePrimitive?.value, 10);
  assert.equal(vertical?.sourcePrimitive?.value, 12);
  assert.match(horizontal?.definition ?? '', /释放帧/);
});

void test('every roller primitive follows only its verified internal phase', () => {
  const phaseKeys = [
    'horizontalSwingPhaseFrames',
    'verticalSwingPhaseFrames',
  ] as const;
  for (const weapon of weapons.filter(({ family }) => family === '滚筒')) {
    const record = getMainWeaponParameters(weapon.id);
    const evidence = getMainWeaponActionCycleEvidence(record, weapon.family);
    assert.equal(evidence.length, phaseKeys.length);
    phaseKeys.forEach((phaseKey, index) => {
      const field = record.parameters.find(({ key }) => key === phaseKey);
      const expected =
        field?.status === 'verified' && typeof field.value === 'number'
          ? field.value
          : null;
      assert.equal(
        evidence[index]?.sourcePrimitive?.value ?? null,
        expected,
        `${weapon.id}.${phaseKey}`,
      );
    });
  }
});

void test('verified complete cycles leave the pending capture queue', () => {
  const roller = getMainWeaponParameters('main-1000');
  const verifiedRoller = {
    ...roller,
    parameters: roller.parameters.map((field) =>
      field.key === 'horizontalSwingFrames'
        ? { ...field, status: 'verified' as const, value: 42 }
        : field,
    ),
  };
  assert.deepEqual(
    getMainWeaponActionCycleEvidence(verifiedRoller, '滚筒').map(
      ({ key }) => key,
    ),
    ['verticalSwingFrames'],
  );

  const shelter = getMainWeaponParameters('main-6000');
  const verifiedShelter = {
    ...shelter,
    parameters: shelter.parameters.map((field) =>
      field.key === 'completeFireCycleFrames'
        ? { ...field, status: 'verified' as const, value: 42 }
        : field,
    ),
  };
  assert.deepEqual(getMainWeaponActionCycleEvidence(verifiedShelter, '伞'), []);
});

void test('non-finite phase values never enter the laboratory evidence card', () => {
  const roller = getMainWeaponParameters('main-1000');
  const corrupted = {
    ...roller,
    parameters: roller.parameters.map((field) =>
      field.key === 'horizontalSwingPhaseFrames'
        ? {
            ...field,
            status: 'verified' as const,
            value: Number.POSITIVE_INFINITY,
          }
        : field,
    ),
  };
  const [horizontal] = getMainWeaponActionCycleEvidence(corrupted, '滚筒');
  assert.equal(horizontal?.sourcePrimitive, null);
});
