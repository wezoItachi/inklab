import assert from 'node:assert/strict';
import test from 'node:test';
import { weapons } from './weapon-catalog.ts';
import {
  buildUniversalPlannerShareUrl,
  hasUniversalPlannerShareQuery,
  parseUniversalPlannerShareQuery,
  resolveUniversalPlannerShareInput,
} from './universal-planner-share.ts';

const weaponIds = new Set(weapons.map(({ id }) => id));
const state = {
  selectedIds: weapons.slice(0, 5).map(({ id }) => id),
  goal: 'verified-first' as const,
  selectedPartId: 'shoes' as const,
};

void test('universal planner share round-trips five weapons and a manual part', () => {
  const url = buildUniversalPlannerShareUrl(
    'https://inklab.example/#wiki',
    state,
  );
  assert.equal(
    url,
    `https://inklab.example/?upv=1&upd=12.0.0&upm=planner-2026-12-06.1&upw=${state.selectedIds.join('.')}&upg=verified-first&upp=shoes#lab`,
  );
  assert.deepEqual(
    parseUniversalPlannerShareQuery(new URL(url).search, weaponIds),
    {
      ...state,
      dataVersion: '12.0.0',
      modelVersion: 'planner-2026-12-06.1',
    },
  );
});

void test('universal planner share preserves automatic part selection', () => {
  const automatic = { ...state, selectedPartId: null };
  const url = buildUniversalPlannerShareUrl(
    'https://inklab.example/path?ignored=1#salmon',
    automatic,
  );
  assert.equal(new URL(url).pathname, '/path');
  assert.equal(new URL(url).hash, '#lab');
  assert.equal(new URL(url).searchParams.get('upp'), 'auto');
  assert.equal(
    parseUniversalPlannerShareQuery(new URL(url).search, weaponIds)
      ?.selectedPartId,
    null,
  );
});

void test('planner share preserves an older data version for a stale-link warning', () => {
  const url = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  url.searchParams.set('upd', '11.3.0');
  assert.equal(
    parseUniversalPlannerShareQuery(url.search, weaponIds)?.dataVersion,
    '11.3.0',
  );
});

void test('planner share preserves missing and stale rule versions for warnings', () => {
  const url = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  url.searchParams.delete('upm');
  assert.equal(
    parseUniversalPlannerShareQuery(url.search, weaponIds)?.modelVersion,
    null,
  );
  url.searchParams.set('upm', 'planner-2026-01-01.1');
  assert.equal(
    parseUniversalPlannerShareQuery(url.search, weaponIds)?.modelVersion,
    'planner-2026-01-01.1',
  );
  url.searchParams.append('upm', 'planner-duplicate');
  assert.equal(parseUniversalPlannerShareQuery(url.search, weaponIds), null);
});

void test('every battle weapon survives a planner share round trip', () => {
  for (const weapon of weapons) {
    const companion = weapons.find(({ id }) => id !== weapon.id);
    assert.ok(companion);
    const selectedIds = [weapon.id, companion.id];
    const url = buildUniversalPlannerShareUrl('https://inklab.example/', {
      selectedIds,
      goal: 'shared-slots',
      selectedPartId: null,
    });
    assert.deepEqual(
      parseUniversalPlannerShareQuery(new URL(url).search, weaponIds)
        ?.selectedIds,
      selectedIds,
      weapon.id,
    );
  }
});

void test('every planner goal, part and supported weapon count round-trips', () => {
  for (const count of [2, 3, 4, 5]) {
    for (const goal of [
      'shared-slots',
      'main-conflict',
      'verified-first',
    ] as const) {
      for (const selectedPartId of [
        null,
        'head',
        'clothes',
        'shoes',
      ] as const) {
        const candidate = {
          selectedIds: weapons.slice(0, count).map(({ id }) => id),
          goal,
          selectedPartId,
        };
        const url = buildUniversalPlannerShareUrl(
          'https://inklab.example/',
          candidate,
        );
        const restored = parseUniversalPlannerShareQuery(
          new URL(url).search,
          weaponIds,
        );
        assert.deepEqual(restored, {
          ...candidate,
          dataVersion: '12.0.0',
          modelVersion: 'planner-2026-12-06.1',
        });
      }
    }
  }
});

void test('planner share decoder contains arbitrary malformed query text', () => {
  for (const input of [
    '',
    '?',
    '?%E0%A4%A',
    '?upv=%',
    '?upv=1&upd=12.0.0&upw=..&upg=shared-slots&upp=auto',
    `?${'upw=x&'.repeat(300)}`,
    '?upv=1&upd=12.0.0&upw=%00&upg=shared-slots&upp=auto',
  ]) {
    assert.doesNotThrow(() =>
      parseUniversalPlannerShareQuery(input, weaponIds),
    );
  }
});

void test('planner share input resolves URL, conflict and fallback states', () => {
  const validSearch = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  ).search;
  const valid = resolveUniversalPlannerShareInput({
    search: validSearch,
    validWeaponIds: weaponIds,
    conflictsWithLoadout: false,
  });
  assert.deepEqual(valid.shared?.selectedIds, state.selectedIds);
  assert.equal(valid.invalid, false);

  const conflict = resolveUniversalPlannerShareInput({
    search: validSearch,
    validWeaponIds: weaponIds,
    conflictsWithLoadout: true,
  });
  assert.equal(conflict.shared, null);
  assert.equal(conflict.invalid, true);

  assert.deepEqual(
    resolveUniversalPlannerShareInput({
      search: '',
      validWeaponIds: weaponIds,
      conflictsWithLoadout: false,
    }),
    { shared: null, hasShare: false, invalid: false },
  );
  assert.deepEqual(
    resolveUniversalPlannerShareInput({
      search: '?upv=2',
      validWeaponIds: weaponIds,
      conflictsWithLoadout: false,
    }),
    { shared: null, hasShare: true, invalid: true },
  );
});

void test('planner share detection requires a complete parameter name', () => {
  assert.equal(hasUniversalPlannerShareQuery('?upw=one.two'), true);
  assert.equal(hasUniversalPlannerShareQuery('?upm=planner-old'), true);
  assert.equal(hasUniversalPlannerShareQuery('?%75pw=one.two'), true);
  assert.equal(hasUniversalPlannerShareQuery('?backupw=one.two'), false);
  assert.equal(hasUniversalPlannerShareQuery('?upwards=one.two'), false);
});

void test('planner share rejects duplicate, unknown and unsafe selections', () => {
  const valid = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  valid.searchParams.append('upg', 'shared-slots');
  assert.equal(parseUniversalPlannerShareQuery(valid.search, weaponIds), null);

  const unknown = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  unknown.searchParams.set('upw', `${state.selectedIds[0]}.unknown`);
  assert.equal(
    parseUniversalPlannerShareQuery(unknown.search, weaponIds),
    null,
  );

  const repeated = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  repeated.searchParams.set(
    'upw',
    `${state.selectedIds[0]}.${state.selectedIds[0]}`,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(repeated.search, weaponIds),
    null,
  );
});

void test('planner share rejects malformed versions, goals, parts and oversized input', () => {
  const mutate = (field: string, value: string) => {
    const url = new URL(
      buildUniversalPlannerShareUrl('https://inklab.example/', state),
    );
    url.searchParams.set(field, value);
    return url.search;
  };
  assert.equal(
    parseUniversalPlannerShareQuery(mutate('upv', '2'), weaponIds),
    null,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(mutate('upd', 'latest'), weaponIds),
    null,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(mutate('upm', 'invalid model'), weaponIds),
    null,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(mutate('upg', 'fastest'), weaponIds),
    null,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(mutate('upp', 'body'), weaponIds),
    null,
  );
  assert.equal(
    parseUniversalPlannerShareQuery(`?upv=1&${'x'.repeat(2049)}`, weaponIds),
    null,
  );
});

void test('planner rejects even partial loadout fields and accepts unrelated parameters', () => {
  const url = new URL(
    buildUniversalPlannerShareUrl('https://inklab.example/', state),
  );
  for (const extra of ['w=x', 'g=', '%77=x&%67=y']) {
    const search = url.search + '&' + extra;
    assert.equal(parseUniversalPlannerShareQuery(search, weaponIds), null);
    assert.equal(
      parseUniversalPlannerShareQuery(new URLSearchParams(search), weaponIds),
      null,
    );
    assert.equal(
      resolveUniversalPlannerShareInput({
        search,
        validWeaponIds: weaponIds,
        conflictsWithLoadout: false,
      }).invalid,
      true,
    );
  }
  assert.ok(
    parseUniversalPlannerShareQuery(url.search + '&view=wiki', weaponIds),
  );
});
