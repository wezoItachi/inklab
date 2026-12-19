import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSubInkSaverMultiplier,
  representableAbilityPoints,
} from './ability-curves.ts';
import {
  SUB_TANK_DIGITS,
  formatSubInkBreakpoint,
  getSubInkSaverAnalysis,
  getWeaponInkTankCapacity,
} from './sub-ink-saver.ts';
import { getWeapon, weapons } from './weapon-catalog.ts';

void test('all five sub saver levels preserve their source endpoints', () => {
  const expectedMax = [0.8, 0.7, 0.65, 0.6, 0.711111] as const;
  for (const [level, max] of expectedMax.entries()) {
    assert.equal(getSubInkSaverMultiplier(0, level as 0 | 1 | 2 | 3 | 4), 1);
    assert.equal(getSubInkSaverMultiplier(57, level as 0 | 1 | 2 | 3 | 4), max);
  }
});

void test('every catalog sub weapon has a verified base cost and saver level', () => {
  const subs = new Map(weapons.map(({ sub }) => [sub.id, sub]));
  assert.equal(subs.size, 14);
  for (const sub of subs.values()) {
    assert.ok(sub.baseInkCost !== null && sub.baseInkCost > 0);
    assert.ok(sub.inkSaverLevel !== null);
  }
  assert.equal(subs.get('burst-bomb')?.baseInkCost, 45);
  assert.equal(subs.get('burst-bomb')?.inkSaverLevel, 4);
});

void test('sub saver analysis uses the current sub weapon level and real action thresholds', () => {
  const weapon = getWeapon('shooter-quickmiddle-cstm01');
  const result = getSubInkSaverAnalysis(weapon, 57)!;
  assert.equal(result.level, 1);
  assert.equal(result.baseInkCost, 55);
  assert.equal(result.adjustedInkCost, 38.5);
  assert.equal(result.baseUsesPerTank, 1);
  assert.equal(result.adjustedUsesPerTank, 2);
  assert.ok(
    result.firstExtraUseAp !== null &&
      representableAbilityPoints.includes(result.firstExtraUseAp),
  );
});

void test('Splat Junior kits use their source-backed 110 percent ink tank', () => {
  const junior = getWeapon('main-10');
  assert.equal(getWeaponInkTankCapacity(junior), 110);
  const result = getSubInkSaverAnalysis(junior, 0)!;
  assert.equal(result.baseTankPercent, (70 / 110) * 100);
  assert.equal(result.baseUsesPerTank, 1);
});

void test('every kit targets the first reachable AP that increases whole uses', () => {
  for (const weapon of weapons) {
    const capacity = getWeaponInkTankCapacity(weapon);
    const uses = (ap: number) =>
      Math.floor(
        capacity /
          (weapon.sub.baseInkCost! *
            getSubInkSaverMultiplier(ap, weapon.sub.inkSaverLevel!)),
      );
    for (let ap = 0; ap <= 57; ap++) {
      const current = getSubInkSaverAnalysis(weapon, ap)!;
      const next = representableAbilityPoints.find(
        (v) => v > ap && uses(v) > uses(ap),
      );
      assert.equal(current.nextExtraUseAp, next ?? null, weapon.name);
      assert.equal(
        current.nextUsesPerTank,
        next === undefined ? null : uses(next),
      );
      assert.equal(
        Math.floor(
          100 / Number(current.adjustedTankPercent.toFixed(SUB_TANK_DIGITS)),
        ),
        uses(ap),
        weapon.name + ' ' + ap,
      );
      if (representableAbilityPoints.includes(ap))
        assert.equal(
          formatSubInkBreakpoint(current).includes('无下一档'),
          next === undefined,
        );
    }
  }
});

void test('missing parameters, no reachable breakpoint and reaching the limit are distinct', () => {
  const weapon = weapons[0];
  assert.equal(
    formatSubInkBreakpoint(getSubInkSaverAnalysis(weapon, 11)!),
    '仅采样 · 12 AP 可配出',
  );
  const withCost = (baseInkCost: number | null) => ({
    ...weapon,
    sub: { ...weapon.sub, baseInkCost },
  });
  assert.equal(getSubInkSaverAnalysis(withCost(null), 10), null);
  const flat = getSubInkSaverAnalysis(withCost(90), 57)!;
  assert.equal(flat.firstExtraUseAp, null);
  assert.equal(formatSubInkBreakpoint(flat), '57 AP 内无下一档');
  const junior = getWeapon('main-10');
  assert.equal(getSubInkSaverAnalysis(junior, 0)!.nextExtraUseAp, 23);
  assert.equal(getSubInkSaverAnalysis(junior, 23)!.nextExtraUseAp, null);
  assert.equal(
    formatSubInkBreakpoint(getSubInkSaverAnalysis(junior, 57)!),
    '2 次已达标 · 无下一档',
  );
});
