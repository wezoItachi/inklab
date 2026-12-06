import assert from 'node:assert/strict';
import test from 'node:test';
import { abilities } from './abilities.ts';
import {
  calculateEffectiveAbilityTotals,
  clearLoadout,
  clearLoadoutSlot,
  clonePresetSlots,
} from './loadouts.ts';
import {
  buildLoadoutShareUrl,
  decodeLoadoutQuery,
  encodeLoadoutBuildKey,
  encodeLoadoutQuery,
  getLoadoutShareDataVersion,
  hasLoadoutShareQuery,
} from './loadout-share.ts';
import { weapons } from './weapons.ts';

const weaponIds = new Set(weapons.map(({ id }) => id));
const abilityIds = new Set(abilities.map(({ id }) => id));

void test('share query round-trips a complete loadout', () => {
  const state = { weaponId: weapons[2].id, slots: clonePresetSlots(1) };
  assert.deepEqual(
    decodeLoadoutQuery(encodeLoadoutQuery(state), weaponIds, abilityIds),
    state,
  );
});

void test('local persistence can retain an earlier or unknown data version', () => {
  const state = { weaponId: weapons[2].id, slots: clonePresetSlots(1) };
  const earlier = encodeLoadoutQuery(state, '11.3.0');
  const unknown = encodeLoadoutQuery(state, null);
  assert.equal(getLoadoutShareDataVersion(earlier), '11.3.0');
  assert.equal(getLoadoutShareDataVersion(unknown), undefined);
  assert.deepEqual(decodeLoadoutQuery(earlier, weaponIds, abilityIds), state);
  assert.deepEqual(decodeLoadoutQuery(unknown, weaponIds, abilityIds), state);
});

void test('every battle weapon survives a versioned share round trip', () => {
  const slots = clonePresetSlots(2);
  for (const weapon of weapons) {
    const state = {
      weaponId: weapon.id,
      slots,
      focusAbilityId: 'qsj',
    };
    const encoded = encodeLoadoutQuery(state);
    assert.ok(encoded.length < 2_048, weapon.id);
    assert.deepEqual(
      decodeLoadoutQuery(encoded, weaponIds, abilityIds),
      state,
      weapon.id,
    );
  }
});

void test('share query preserves an intentionally empty editable slot', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clearLoadoutSlot(clonePresetSlots(1), 5),
  };
  assert.deepEqual(
    decodeLoadoutQuery(encodeLoadoutQuery(state), weaponIds, abilityIds),
    state,
  );
});

void test('share query preserves a completely cleared 12-slot editor', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clearLoadout(clonePresetSlots(1)),
  };
  assert.deepEqual(
    decodeLoadoutQuery(encodeLoadoutQuery(state), weaponIds, abilityIds),
    state,
  );
});

void test('share query preserves the selected ability analysis', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clonePresetSlots(1),
    focusAbilityId: 'ism',
  };
  assert.deepEqual(
    decodeLoadoutQuery(encodeLoadoutQuery(state), weaponIds, abilityIds),
    state,
  );
});

void test('share query restores Ability Doubler and its effective AP inputs', () => {
  const slots = clearLoadout(clonePresetSlots(0));
  slots[4] = ['doubler', 10];
  slots[5] = ['ssu', 3];
  slots[6] = ['ssu', 3];
  slots[7] = ['qsj', 3];
  const state = {
    weaponId: weapons[2].id,
    slots,
    focusAbilityId: 'doubler',
  };
  const restored = decodeLoadoutQuery(
    encodeLoadoutQuery(state),
    weaponIds,
    abilityIds,
  );

  assert.deepEqual(restored, state);
  assert.equal(
    calculateEffectiveAbilityTotals(restored?.slots ?? []).find(
      ({ id }) => id === 'ssu',
    )?.ap,
    12,
  );
});

void test('build identity ignores the currently viewed analysis only', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clonePresetSlots(1),
  };
  const viewedState = { ...state, focusAbilityId: 'ism' };
  assert.equal(
    encodeLoadoutBuildKey(state),
    encodeLoadoutBuildKey(viewedState),
  );
  assert.notEqual(
    encodeLoadoutBuildKey(state),
    encodeLoadoutBuildKey({ ...state, weaponId: weapons[3].id }),
  );
  const changedSlots = clonePresetSlots(1);
  changedSlots[1] = ['qsj', 3];
  assert.notEqual(
    encodeLoadoutBuildKey(state),
    encodeLoadoutBuildKey({ ...state, slots: changedSlots }),
  );
});

void test('share URL explicitly lands in the laboratory', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clonePresetSlots(1),
    focusAbilityId: 'ism',
  };
  const url = buildLoadoutShareUrl('https://inklab.example', '/tool', state);
  assert.equal(url.startsWith('https://inklab.example/tool?'), true);
  assert.equal(url.endsWith('#lab'), true);
  assert.deepEqual(
    decodeLoadoutQuery(new URL(url).search, weaponIds, abilityIds),
    state,
  );
});

void test('an active shared address can preserve its current section hash', () => {
  const state = {
    weaponId: weapons[2].id,
    slots: clonePresetSlots(1),
  };
  const url = buildLoadoutShareUrl(
    'https://inklab.example',
    '/',
    state,
    '#wiki',
  );
  assert.equal(url.endsWith('#wiki'), true);
  assert.equal(hasLoadoutShareQuery(new URL(url).search), true);
  assert.equal(hasLoadoutShareQuery('?view=wiki'), false);
  assert.equal(hasLoadoutShareQuery('?w=shooter-precision'), false);
  assert.equal(hasLoadoutShareQuery('?g=ssu.10'), false);
});

void test('share query rejects unknown required ids and malformed AP totals', () => {
  const valid = encodeLoadoutQuery({
    weaponId: weapons[0].id,
    slots: clonePresetSlots(0),
  });
  assert.equal(
    decodeLoadoutQuery(
      valid.replace(weapons[0].id, 'unknown'),
      weaponIds,
      abilityIds,
    ),
    undefined,
  );
  assert.equal(
    decodeLoadoutQuery(valid.replace('.10', '.3'), weaponIds, abilityIds),
    undefined,
  );
  assert.equal(
    decodeLoadoutQuery(valid.replace('ssu', 'unknown'), weaponIds, abilityIds),
    undefined,
  );
  assert.equal(
    decodeLoadoutQuery(
      `w=${weapons[0].id}&g=${'x'.repeat(513)}`,
      weaponIds,
      abilityIds,
    ),
    undefined,
  );
});

void test('share query accepts only canonical decimal AP encoding', () => {
  const state = {
    weaponId: weapons[0].id,
    slots: clonePresetSlots(0),
  };
  const encoded = encodeLoadoutQuery(state);
  assert.equal(
    decodeLoadoutQuery(encoded.replace('.10', '.1e1'), weaponIds, abilityIds),
    undefined,
  );
  assert.equal(
    decodeLoadoutQuery(encoded.replace('.10', '.0xa'), weaponIds, abilityIds),
    undefined,
  );
  assert.deepEqual(decodeLoadoutQuery(encoded, weaponIds, abilityIds), state);
});

void test('share query rejects an oversized address before parsing fields', () => {
  const oversized = `?w=${weapons[0].id}&g=${'x'.repeat(2_048)}`;
  assert.equal(hasLoadoutShareQuery(oversized), true);
  assert.equal(getLoadoutShareDataVersion(`${oversized}&d=12.0.0`), undefined);
  assert.equal(decodeLoadoutQuery(oversized, weaponIds, abilityIds), undefined);
});

void test('share query detection only accepts complete parameter names', () => {
  assert.equal(hasLoadoutShareQuery('?preview=a&w=x&g=y'), true);
  assert.equal(hasLoadoutShareQuery('?preview=w=x%26g=y'), false);
  assert.equal(hasLoadoutShareQuery('?%77=x&%67=y'), true);
  assert.equal(hasLoadoutShareQuery('?%57=x&%47=y'), false);
  assert.equal(hasLoadoutShareQuery('?weapon=x&gear=y'), false);
  assert.equal(hasLoadoutShareQuery('?w&g'), true);
});

void test('share query marks the current schema and rejects unknown versions', () => {
  const current = encodeLoadoutQuery({
    weaponId: weapons[0].id,
    slots: clonePresetSlots(0),
  });
  assert.equal(new URLSearchParams(current).get('v'), '1');
  assert.equal(new URLSearchParams(current).get('d'), '12.0.0');
  assert.equal(getLoadoutShareDataVersion(current), '12.0.0');
  assert.equal(
    decodeLoadoutQuery(current.replace('v=1', 'v=2'), weaponIds, abilityIds),
    undefined,
  );
  assert.equal(hasLoadoutShareQuery(current.replace('v=1', 'v=2')), true);
  assert.ok(
    decodeLoadoutQuery(current.replace('v=1&', ''), weaponIds, abilityIds),
  );
  assert.ok(
    decodeLoadoutQuery(
      current.replace('v=1&d=12.0.0&', ''),
      weaponIds,
      abilityIds,
    ),
  );
  assert.ok(
    decodeLoadoutQuery(
      current.replace('d=12.0.0', 'd=11.3.0'),
      weaponIds,
      abilityIds,
    ),
  );
  assert.equal(
    decodeLoadoutQuery(
      current.replace('d=12.0.0', 'd=invalid'),
      weaponIds,
      abilityIds,
    ),
    undefined,
  );
  assert.equal(getLoadoutShareDataVersion('?d=invalid'), undefined);
  assert.equal(getLoadoutShareDataVersion('?w=x&g=y'), undefined);
  assert.equal(getLoadoutShareDataVersion('?d=12.0.0&d=11.3.0'), undefined);
});

void test('share query rejects ambiguous duplicate loadout fields', () => {
  const current = encodeLoadoutQuery({
    weaponId: weapons[0].id,
    slots: clonePresetSlots(0),
  });

  for (const duplicate of [
    `${current}&v=1`,
    `${current}&d=12.0.0`,
    `${current}&w=${weapons[1].id}`,
    `${current}&g=${encodeURIComponent('_.10')}`,
    `${current}&a=ism&a=iss`,
  ]) {
    assert.equal(
      decodeLoadoutQuery(duplicate, weaponIds, abilityIds),
      undefined,
    );
    assert.equal(hasLoadoutShareQuery(duplicate), true);
  }
});

void test('share query rejects exclusive abilities outside their main gear slot', () => {
  const slots = clonePresetSlots(0);
  slots[1] = ['og', 3];
  assert.equal(
    decodeLoadoutQuery(
      encodeLoadoutQuery({ weaponId: weapons[0].id, slots }),
      weaponIds,
      abilityIds,
    ),
    undefined,
  );

  const wrongPartSlots = clonePresetSlots(0);
  wrongPartSlots[4] = ['stealth', 10];
  assert.equal(
    decodeLoadoutQuery(
      encodeLoadoutQuery({
        weaponId: weapons[0].id,
        slots: wrongPartSlots,
      }),
      weaponIds,
      abilityIds,
    ),
    undefined,
  );
});

void test('share query ignores a stale optional analysis id', () => {
  const state = {
    weaponId: weapons[0].id,
    slots: clonePresetSlots(0),
  };
  const valid = encodeLoadoutQuery(state);
  assert.deepEqual(
    decodeLoadoutQuery(`${valid}&a=removed-ability`, weaponIds, abilityIds),
    state,
  );
});

void test('legacy Splash-o-matic ids migrate without breaking saved builds', () => {
  const current = { weaponId: 'shooter-precision', slots: clonePresetSlots(0) };
  const legacyQuery = encodeLoadoutQuery(current).replace(
    'shooter-precision',
    'shooter-short-cstm11',
  );
  assert.deepEqual(
    decodeLoadoutQuery(legacyQuery, weaponIds, abilityIds),
    current,
  );
});

void test('public share decoder contains arbitrary malformed query text', () => {
  let seed = 0x1a2b3c4d;
  const next = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  const alphabet =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789%&=,+._- 　游鱿🦑\0';

  for (let sample = 0; sample < 1_024; sample += 1) {
    const length = next() % 513;
    let query = '';
    for (let index = 0; index < length; index += 1)
      query += alphabet[next() % alphabet.length];

    let decoded: ReturnType<typeof decodeLoadoutQuery>;
    assert.doesNotThrow(() => {
      decoded = decodeLoadoutQuery(query, weaponIds, abilityIds);
    });
    if (!decoded) continue;
    assert.equal(weaponIds.has(decoded.weaponId), true);
    assert.equal(decoded.slots.length, 12);
    decoded.slots.forEach(([abilityId, ap], index) => {
      assert.equal(ap, index % 4 === 0 ? 10 : 3);
      assert.equal(abilityId === null || abilityIds.has(abilityId), true);
    });
  }
});
