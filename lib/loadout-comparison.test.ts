import assert from 'node:assert/strict';
import test from 'node:test';
import { abilities, canPlaceAbilityInSlot } from './abilities.ts';
import { getMainInkSaverAnalysis } from './main-ink-saver.ts';
import { compareLoadouts } from './loadout-comparison.ts';
import {
  clonePresetSlots,
  clearLoadout,
  replaceLoadoutSlot,
  type EditableLoadoutSlot,
} from './loadouts.ts';
import { getSystemRecommendations } from './system-recommendations.ts';
import { weapons } from './weapon-catalog.ts';
import { analyzeSpecialPower } from './special-power.ts';

const zap = weapons[0];
const empty = clearLoadout(clonePresetSlots(0));
function gear(...pairs: [number, string][]): EditableLoadoutSlot[] {
  return pairs.reduce(
    (slots, [index, id]) => replaceLoadoutSlot(slots, index, id),
    empty,
  );
}

void test('slot changes are distinct from changes in effective AP', () => {
  const a = gear([1, 'ssu'], [2, 'iru']);
  const b = gear([1, 'iru'], [2, 'ssu']);
  const comparison = compareLoadouts(zap, a, b);
  assert.deepEqual(comparison.changes, [
    { index: 1, before: 'ssu', after: 'iru' },
    { index: 2, before: 'iru', after: 'ssu' },
  ]);
  assert.deepEqual(comparison.rows, []);
  assert.equal(comparison.before.used, 6);
  assert.deepEqual(compareLoadouts(zap, a, a).changes, []);
});

void test('changing one sub slot compares both the lost and gained abilities including 0 AP', () => {
  const result = compareLoadouts(zap, gear([1, 'ssu']), gear([1, 'iru']));
  assert.equal(result.changes.length, 1);
  assert.deepEqual(
    result.rows.map((row) => [row.ability.id, row.from, row.to]),
    [
      ['ssu', 3, 0],
      ['iru', 0, 3],
    ],
  );
  assert.equal(result.rows[0].metrics[0].after, '2.016');
  assert.equal(result.rows[1].metrics[0].before, '180 帧');
  assert.equal(result.rows[1].metrics[0].after, '174 帧');
  assert.equal(result.rows[1].metrics[0].delta, '-6 帧');
  assert.equal(result.rows[0].metrics[0].before, '2.053');
  assert.equal(result.rows[0].metrics[0].delta, '-0.037');
});

void test('ability doubler changes effective totals without inventing three changed slots', () => {
  const a = clonePresetSlots(0);
  const b = replaceLoadoutSlot(a, 4, 'doubler');
  const result = compareLoadouts(zap, a, b);
  assert.deepEqual(result.before, { used: 57, effective: 57 });
  assert.deepEqual(result.after, { used: 57, effective: 66 });
  assert.equal(result.changes.length, 1);
  const swim = result.rows.find((row) => row.ability.id === 'ssu')!;
  assert.equal(swim.from, 16);
  assert.equal(swim.to, 19);
  assert.ok(result.rows.find((row) => row.ability.id === 'doubler')?.rule);
});

void test('linked fixed rules are compared even at zero or unchanged curve AP', () => {
  const ninja = compareLoadouts(zap, empty, gear([4, 'ninja']));
  assert.equal(ninja.rows[0].metrics[0].after, '1.814');
  const stealth = compareLoadouts(zap, empty, gear([8, 'stealth']));
  assert.equal(stealth.rows[0].metrics[1].after, '278 帧');
  const respawn = compareLoadouts(zap, empty, gear([4, 'rp']));
  assert.deepEqual(respawn.rows.map((row) => row.ability.id).sort(), [
    'qr',
    'rp',
    'ss',
  ]);
  const qr = respawn.rows.find((row) => row.ability.id === 'qr')!;
  assert.equal(qr.metrics[0].before, '7.50 秒');
  assert.equal(qr.metrics[0].after, '8.63 秒');
});

void test('N-ZAP89 reports the real tank threshold, not a continuous use count', () => {
  const result = compareLoadouts(
    zap,
    gear([0, 'iss']),
    gear([0, 'iss'], [1, 'iss']),
  );
  assert.equal(result.rows[0].metrics[1].before, '1');
  assert.equal(result.rows[0].metrics[1].after, '2');
  assert.equal(result.rows[0].metrics[1].delta, '+1');
  assert.equal(result.rows[0].metrics[0].before, '50.001%');
  const status = result.rows[0].metrics[2];
  assert.equal(status.before, '下一档 12 AP · 2 次');
  assert.equal(status.after, '2 次已达标 · 无下一档');
  assert.equal(status.delta, '');
  const reverse = compareLoadouts(
    zap,
    gear([0, 'iss'], [1, 'iss']),
    gear([0, 'iss']),
  ).rows[0].metrics[2];
  assert.equal(reverse.before, status.after);
  assert.equal(reverse.after, status.before);
  assert.match(result.rows[0].metrics[0].delta, /^-\d+(?:\.\d+)? 个百分点$/);
});

void test('all legal abilities have either a modeled effect or an explicit rule and reversed comparisons agree', () => {
  for (const ability of abilities) {
    const index = [0, 4, 8].find((i) => canPlaceAbilityInSlot(ability.id, i));
    assert.notEqual(index, undefined);
    const slots = gear([index!, ability.id]);
    const forward = compareLoadouts(zap, empty, slots);
    const reverse = compareLoadouts(zap, slots, empty);
    assert.ok(forward.rows.some((r) => r.ability.id === ability.id));
    forward.rows.forEach((row, i) => {
      const inverse = reverse.rows[i];
      assert.equal(row.ability.id, inverse.ability.id);
      assert.equal(row.from, inverse.to);
      assert.equal(row.to, inverse.from);
      assert.ok(row.rule || row.metrics.length, ability.id);
      assert.deepEqual(
        row.metrics.map((m) => [m.before, m.after]),
        inverse.metrics.map((m) => [m.after, m.before]),
      );
    });
  }
});

void test('all weapon recommendations compare on the current kit; pending data stays empty', () => {
  const inputs = gear([1, 'ism'], [2, 'spu'], [3, 'subp']);
  for (const weapon of weapons) {
    const result = compareLoadouts(weapon, empty, inputs);
    const main = result.rows.find((row) => row.ability.id === 'ism')!;
    const profiles = getMainInkSaverAnalysis(weapon.id, 3).profiles;
    assert.equal(main.metrics.length, 2 * profiles.length, weapon.name);
    profiles.forEach((profile, i) => {
      const cost = main.metrics[2 * i],
        count = main.metrics[2 * i + 1];
      assert.ok(cost.label.includes(profile.label));
      if (profiles.length > 1) assert.ok(count.label.includes(profile.label));
      assert.equal(cost.after, profile.adjustedInkCost.toFixed(3) + '%');
      assert.equal(count.before, String(profile.baseActionsPerTank));
      assert.equal(count.after, String(profile.adjustedActionsPerTank));
    });
    const special = result.rows.find((row) => row.ability.id === 'spu')!;
    const verified = analyzeSpecialPower(weapon.specialId, 3);
    if (!verified || verified.status === 'pending') {
      assert.deepEqual(special.metrics, []);
    } else {
      assert.equal(special.metrics.length, verified.metrics.length);
    }
    const templates = getSystemRecommendations(weapon);
    for (const template of templates) {
      const check = compareLoadouts(weapon, template.slots, inputs);
      assert.equal(check.before.used, 57);
      assert.equal(check.after.used, 9);
      assert.doesNotMatch(JSON.stringify(check), /NaN|Infinity|undefined/);
    }
  }
  const missing = compareLoadouts(
    {
      ...zap,
      specialId: 'unknown',
      sub: {
        ...zap.sub,
        id: 'unknown',
        baseInkCost: null,
        inkSaverLevel: null,
      },
    },
    empty,
    gear([1, 'spu'], [2, 'subp'], [3, 'iss']),
  );
  assert.equal(missing.rows.length, 3);
  for (const row of missing.rows) assert.deepEqual(row.metrics, []);
});

void test('110 capacity comparison uses actual tank share and the 23 AP breakpoint', () => {
  const junior = weapons.find((w) => w.upstreamId === 10)!;
  const row = compareLoadouts(
    junior,
    empty,
    gear([0, 'iss'], [4, 'iss'], [1, 'iss']),
  ).rows[0];
  assert.equal(row.metrics[0].before, '63.636%');
  assert.equal(row.metrics[2].before, '下一档 23 AP · 2 次');
  assert.equal(row.metrics[2].after, '2 次已达标 · 无下一档');
});

void test('N-ZAP89 manual comparison changes only the first head sub and reverses displayed deltas', () => {
  const weapon = weapons.find((w) => w.name === 'N-ZAP89')!;
  const original = getSystemRecommendations(weapon).find(
    (r) => r.id === 'main',
  )!.slots;
  const edited = replaceLoadoutSlot(original, 1, 'iru');
  const forward = compareLoadouts(weapon, original, edited);
  assert.deepEqual(forward.changes, [
    { index: 1, before: 'ssu', after: 'iru' },
  ]);
  const changes = (comparison: typeof forward) =>
    comparison.rows.map((row) => [
      row.ability.id,
      row.from,
      row.to,
      ...row.metrics.map((metric) => metric.delta),
    ]);
  assert.deepEqual(changes(forward), [
    ['ssu', 16, 13, '-0.029'],
    ['iru', 16, 19, '-5 帧', '-27 帧'],
  ]);
  assert.deepEqual(changes(compareLoadouts(weapon, edited, original)), [
    ['ssu', 13, 16, '+0.029'],
    ['iru', 19, 16, '+5 帧', '+27 帧'],
  ]);
});
