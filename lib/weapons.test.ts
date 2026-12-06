import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_VERSION,
  DATA_UPDATED_AT,
  DATASET_STATUS,
  getMainWeaponParameters,
  getWeapon,
  getWeaponDisplayRole,
  hasReviewedWeaponRole,
  summarizeMainWeaponParameters,
  weapons,
} from './weapons.ts';

void test('complete 12.0 weapon catalog covers all families', () => {
  assert.equal(DATA_VERSION, '12.0.0');
  assert.equal(COMPATIBLE_CLIENT_VERSION, '12.0.1');
  assert.equal(DATA_UPDATED_AT, '2026-11-22');
  assert.equal(DATASET_STATUS, 'full-weapon-catalog-partial-parameters');
  assert.equal(weapons.length, 174);
  assert.deepEqual(
    new Set(weapons.map((weapon) => weapon.family)),
    new Set([
      '射击枪',
      '爆破枪',
      '滚筒',
      '画笔',
      '蓄力枪',
      '泼桶',
      '加特林',
      '双枪',
      '伞',
      '弓',
      '刮水刀',
    ]),
  );
});

void test('unreviewed individual roles use an explicit public fallback label', () => {
  const pendingWeapons = weapons.filter(
    ({ role }) => role === '打法定位待验证',
  );
  const pending = pendingWeapons[0];
  const reviewed = weapons.find(({ role }) => role !== '打法定位待验证');
  assert.ok(pending);
  assert.ok(reviewed);
  assert.equal(getWeaponDisplayRole(pending), '套装已载入 · 个体定位待验证');
  assert.equal(getWeaponDisplayRole(reviewed), reviewed.role);
  assert.equal(weapons.filter(hasReviewedWeaponRole).length, 6);
  assert.equal(pendingWeapons.length, 168);
  assert.equal(
    pendingWeapons.every((weapon) =>
      getWeaponDisplayRole(weapon).includes('个体定位待验证'),
    ),
    true,
  );
});

void test('every weapon drives a complete analysis context', () => {
  for (const weapon of weapons) {
    assert.ok(weapon.id);
    assert.ok(weapon.name);
    assert.ok(weapon.sub.name);
    assert.ok(weapon.special);
    if (weapon.sub.baseInkCost !== null) assert.ok(weapon.sub.baseInkCost > 0);
    if (weapon.sub.subPowerEffect !== null)
      assert.ok(weapon.sub.subPowerEffect);
    assert.equal(weapon.verification, 'kit-verified');
    assert.ok(weapon.sourceId);
    assert.match(weapon.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
  }
});

void test('unknown ids safely fall back to the first supported weapon', () => {
  assert.equal(getWeapon('missing').id, weapons[0].id);
  assert.throws(
    () => getMainWeaponParameters('missing'),
    /Missing parameter record/,
  );
});

void test('every catalog weapon exposes honest parameter audit progress', () => {
  for (const weapon of weapons) {
    const parameters = getMainWeaponParameters(weapon.id);
    const summary = summarizeMainWeaponParameters(weapon.id);
    assert.equal(parameters.weaponId, weapon.id);
    assert.equal(summary.total, parameters.parameters.length);
    if (weapon.id === 'shooter-quickmiddle-cstm01') {
      assert.deepEqual(summary, {
        total: 12,
        verified: 11,
        pending: 1,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.id === 'shooter-normalt') {
      assert.deepEqual(summary, {
        total: 12,
        verified: 10,
        pending: 2,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.id === 'shooter-precision') {
      assert.deepEqual(summary, {
        total: 12,
        verified: 11,
        pending: 1,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.id === 'charger-normalt') {
      assert.deepEqual(summary, {
        total: 7,
        verified: 5,
        pending: 2,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.id === 'roller-normalt') {
      assert.deepEqual(summary, {
        total: 14,
        verified: 12,
        pending: 2,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.id === 'spinner-standardt') {
      assert.deepEqual(summary, {
        total: 24,
        verified: 14,
        pending: 3,
        'not-applicable': 7,
        demo: 0,
      });
    } else if (weapon.family === '射击枪') {
      const usesNormalParameterClass =
        weapon.upstreamRowId.startsWith('Shooter_Normal_');
      assert.deepEqual(summary, {
        total: 12,
        verified: usesNormalParameterClass ? 10 : 11,
        pending: usesNormalParameterClass ? 2 : 1,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.family === '爆破枪') {
      const isSBlast = weapon.upstreamRowId.startsWith('Blaster_Precision_');
      const isMiddle = weapon.upstreamRowId.startsWith('Blaster_Middle_');
      assert.deepEqual(summary, {
        total: isSBlast ? 17 : 13,
        verified: isSBlast ? 16 : isMiddle ? 11 : 12,
        pending: isMiddle ? 2 : 1,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.family === '滚筒') {
      assert.deepEqual(summary, {
        total: 14,
        verified: 12,
        pending: 2,
        'not-applicable': 0,
        demo: 0,
      });
    } else if (weapon.family === '蓄力枪') {
      const parameterClass = weapon.upstreamRowId.split('_')[1];
      const hasExplicitChargeFrames = new Set([
        'Quick',
        'Long',
        'LongScope',
        'Light',
        'Keeper',
        'Pencil',
      ]).has(parameterClass);
      const hasExplicitChargeHold = new Set([
        'Normal',
        'Quick',
        'Long',
        'Keeper',
      ]).has(parameterClass);
      const verified =
        3 + Number(hasExplicitChargeFrames) + Number(hasExplicitChargeHold) * 2;
      assert.deepEqual(summary, {
        total: 7,
        verified,
        pending: 7 - verified,
        'not-applicable': 0,
        demo: 0,
      });
    } else {
      assert.ok(summary.verified > 0, weapon.id);
      assert.equal(
        summary.total,
        summary.verified + summary.pending + summary['not-applicable'],
        weapon.id,
      );
      assert.equal(summary.demo, 0, weapon.id);
    }
  }
});
