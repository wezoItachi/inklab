import assert from 'node:assert/strict';
import test from 'node:test';
import { weapons } from './weapon-catalog.ts';
import {
  buildUniversalPlannerShareUrl,
  hasUniversalPlannerShareQuery,
  parseUniversalPlannerShareQuery,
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
    `https://inklab.example/?upv=1&upd=12.0.0&upw=${state.selectedIds.join('.')}&upg=verified-first&upp=shoes#lab`,
  );
  assert.deepEqual(
    parseUniversalPlannerShareQuery(new URL(url).search, weaponIds),
    {
      ...state,
      dataVersion: '12.0.0',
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

void test('planner share detection requires a complete parameter name', () => {
  assert.equal(hasUniversalPlannerShareQuery('?upw=one.two'), true);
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
