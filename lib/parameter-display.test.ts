import assert from 'node:assert/strict';
import test from 'node:test';
import mainWeaponParameterDocument from '../database/main-weapon-parameters.v12.0.0.json' with { type: 'json' };
import type { MainWeaponParameterField } from '../database/schema.ts';
import {
  formatParameterUnit,
  formatParameterValue,
} from './parameter-display.ts';

const field = (value: MainWeaponParameterField['value']) =>
  ({
    key: 'test',
    label: '测试',
    value,
    unit: 'boolean',
    status: 'verified',
    note: '测试',
  }) satisfies MainWeaponParameterField;

void test('parameter values localize booleans and preserve numbers', () => {
  assert.equal(formatParameterValue(field(true)), '是');
  assert.equal(formatParameterValue(field(false)), '否');
  assert.equal(formatParameterValue(field(2.2)), '2.2');
});

void test('parameter values keep pending and inapplicable states explicit', () => {
  assert.equal(
    formatParameterValue({ ...field(null), status: 'pending' }),
    '待录入',
  );
  assert.equal(
    formatParameterValue({ ...field(null), status: 'not-applicable' }),
    '不适用',
  );
});

void test('parameter units use concise Chinese laboratory labels', () => {
  assert.equal(formatParameterUnit('frames'), '帧');
  assert.equal(formatParameterUnit('damage'), '伤害');
  assert.equal(formatParameterUnit('internal/frame'), '内部值/帧');
  assert.equal(formatParameterUnit(null), '—');
  assert.equal(formatParameterUnit('future-unit'), 'future-unit');
});

void test('every current battle parameter unit has a public label', () => {
  const currentUnits = new Set(
    mainWeaponParameterDocument.records.flatMap((record) =>
      record.parameters.map(({ unit }) => unit),
    ),
  );
  for (const unit of currentUnits) {
    if (unit === null) continue;
    assert.notEqual(formatParameterUnit(unit), unit, unit);
  }
});
