import assert from 'node:assert/strict';
import test from 'node:test';
import type { MainWeaponParameterField } from '../database/schema.ts';
import { filterParameterAuditFields } from './parameter-audit-filter.ts';

const fields: readonly MainWeaponParameterField[] = [
  {
    key: 'damagePerShot',
    label: '单发伤害',
    value: 30,
    unit: 'damage',
    status: 'verified',
    note: '来自固定参数快照。',
  },
  {
    key: 'effectiveRange',
    label: '有效射程',
    value: null,
    unit: 'distance',
    status: 'pending',
    note: '需要训练场标定。',
  },
];

void test('parameter audit search covers labels, keys, notes, values, and units', () => {
  assert.equal(filterParameterAuditFields(fields, 'all', '伤害 30').length, 1);
  assert.equal(
    filterParameterAuditFields(fields, 'all', 'EFFECTIVERANGE 标定').length,
    1,
  );
  assert.equal(filterParameterAuditFields(fields, 'all', 'distance').length, 1);
});

void test('parameter audit status and search filters combine', () => {
  assert.deepEqual(
    filterParameterAuditFields(fields, 'pending', '射程').map(({ key }) => key),
    ['effectiveRange'],
  );
  assert.equal(
    filterParameterAuditFields(fields, 'verified', '射程').length,
    0,
  );
  assert.equal(filterParameterAuditFields(fields, 'all', '　伤害　').length, 1);
});
