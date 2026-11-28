import assert from 'node:assert/strict';
import test from 'node:test';
import mainWeaponParameterDocument from '../database/main-weapon-parameters.v12.0.0.json' with { type: 'json' };
import type { MainWeaponParameterField } from '../database/schema.ts';
import { getParameterEvidenceReference } from './parameter-evidence.ts';

const verifiedField: MainWeaponParameterField = {
  key: 'damagePerShot',
  label: '单发基础伤害',
  value: 30,
  unit: 'damage',
  status: 'verified',
  note: '测试字段',
  sourceId: 'leanny-splat3',
  upstreamPath:
    'data/parameter/1200/weapon/WeaponShooterQuickMiddle.game__GameParameterTable.json#GameParameters.DamageParam.ValueMax',
  checkedAt: '2026-11-19',
};

void test('parameter evidence links to the exact pinned upstream file', () => {
  const evidence = getParameterEvidenceReference(verifiedField);
  assert.ok(evidence);
  assert.equal(evidence.checkedAt, '2026-11-19');
  assert.match(
    evidence.href ?? '',
    /^https:\/\/github\.com\/Leanny\/splat3\/blob\/[a-f0-9]{40}\/data\/parameter\/1200\/weapon\/WeaponShooterQuickMiddle\.game__GameParameterTable\.json$/,
  );
  assert.match(evidence.upstreamPath ?? '', /#GameParameters\.DamageParam/);
});

void test('fields without a source remain explicitly unlinked', () => {
  assert.equal(
    getParameterEvidenceReference({
      ...verifiedField,
      status: 'pending',
      value: null,
      sourceId: undefined,
      upstreamPath: undefined,
      checkedAt: undefined,
    }),
    null,
  );
});

void test('every sourced battle field resolves to a reviewable reference', () => {
  for (const record of mainWeaponParameterDocument.records) {
    for (const field of record.parameters as MainWeaponParameterField[]) {
      if (!field.sourceId) continue;
      const evidence = getParameterEvidenceReference(field);
      assert.ok(evidence, `${record.weaponId}:${field.key}`);
      assert.ok(evidence.checkedAt, `${record.weaponId}:${field.key}`);
      if (evidence.href)
        assert.match(
          evidence.href,
          /^https:\/\//,
          `${record.weaponId}:${field.key}`,
        );
      if (field.upstreamPath?.startsWith('data/')) {
        assert.match(
          evidence.href ?? '',
          /^https:\/\/github\.com\/Leanny\/splat3\/blob\/[a-f0-9]{40}\/data\//,
          `${record.weaponId}:${field.key}`,
        );
      }
    }
  }
});
