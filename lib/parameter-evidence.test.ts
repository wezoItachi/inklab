import assert from 'node:assert/strict';
import test from 'node:test';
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
