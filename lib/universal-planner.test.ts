import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUniversalGearPlan,
  createDefaultUniversalPlannerViewState,
  DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS,
  encodeUniversalPlannerState,
  encodeUniversalPlannerViewKey,
  isDefaultUniversalPlannerViewState,
  restoreUniversalPlannerState,
  restoreUniversalPlannerStateSnapshot,
  getPersistedUniversalPlannerModelVersion,
  UNIVERSAL_PLANNER_MODEL_VERSION,
} from './universal-planner.ts';
import { getWeapon, weapons } from './weapon-catalog.ts';
import { hasReviewedWeaponRole } from './weapon-display.ts';

const shooterSet = DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS.map(getWeapon);

void test('planner defaults remain valid and unique after catalog updates', () => {
  const catalogIds = new Set(weapons.map(({ id }) => id));
  assert.equal(
    new Set(DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS).size,
    DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS.length,
  );
  for (const id of DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS)
    assert.equal(catalogIds.has(id), true, `missing planner default ${id}`);
});

void test('planner keeps a stale browser rules marker until the user edits its inputs', () => {
  const stateKey = encodeUniversalPlannerViewKey(
    createDefaultUniversalPlannerViewState(),
  );
  assert.equal(
    getPersistedUniversalPlannerModelVersion({
      restoredSource: 'browser',
      restoredModelVersion: 'planner-old',
      restoredStateKey: stateKey,
      currentStateKey: stateKey,
      currentModelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    }),
    'planner-old',
  );
  assert.equal(
    getPersistedUniversalPlannerModelVersion({
      restoredSource: 'browser',
      restoredModelVersion: null,
      restoredStateKey: stateKey,
      currentStateKey: stateKey,
      currentModelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    }),
    null,
  );
  assert.equal(
    getPersistedUniversalPlannerModelVersion({
      restoredSource: 'browser',
      restoredModelVersion: 'planner-old',
      restoredStateKey: stateKey,
      currentStateKey: `${stateKey}:edited`,
      currentModelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    }),
    UNIVERSAL_PLANNER_MODEL_VERSION,
  );
  assert.equal(
    getPersistedUniversalPlannerModelVersion({
      restoredSource: 'link',
      restoredModelVersion: 'planner-old',
      restoredStateKey: stateKey,
      currentStateKey: stateKey,
      currentModelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    }),
    UNIVERSAL_PLANNER_MODEL_VERSION,
  );
});

void test('planner view state starts from a fresh editable copy', () => {
  const first = createDefaultUniversalPlannerViewState();
  const second = createDefaultUniversalPlannerViewState();
  assert.deepEqual(first.selectedIds, DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS);
  assert.equal(first.goal, 'shared-slots');
  assert.equal(first.selectedPartId, null);
  assert.notEqual(first.selectedIds, second.selectedIds);
  assert.equal(isDefaultUniversalPlannerViewState(first), true);
  assert.equal(
    isDefaultUniversalPlannerViewState({
      ...first,
      selectedIds: [...first.selectedIds].reverse(),
    }),
    false,
  );
  assert.equal(
    isDefaultUniversalPlannerViewState({
      ...first,
      goal: 'verified-first',
    }),
    false,
  );
});

void test('planner view key changes with every shareable planning input', () => {
  const state = createDefaultUniversalPlannerViewState();
  const original = encodeUniversalPlannerViewKey(state);
  assert.notEqual(
    encodeUniversalPlannerViewKey({
      ...state,
      selectedIds: [...state.selectedIds].reverse(),
    }),
    original,
  );
  assert.notEqual(
    encodeUniversalPlannerViewKey({ ...state, goal: 'verified-first' }),
    original,
  );
  assert.notEqual(
    encodeUniversalPlannerViewKey({ ...state, selectedPartId: 'head' }),
    original,
  );
});

void test('planner view state persists only for the active dataset', () => {
  const weaponIds = new Set(weapons.map(({ id }) => id));
  const state = {
    selectedIds: [...DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS].reverse(),
    goal: 'verified-first' as const,
    selectedPartId: 'shoes' as const,
  };
  const encoded = encodeUniversalPlannerState(state, '12.0.0');
  assert.deepEqual(
    restoreUniversalPlannerState(encoded, weaponIds, '12.0.0'),
    state,
  );
  assert.deepEqual(
    restoreUniversalPlannerStateSnapshot(encoded, weaponIds, '12.0.0'),
    {
      state,
      dataVersion: '12.0.0',
      modelVersion: UNIVERSAL_PLANNER_MODEL_VERSION,
    },
  );
  assert.equal(
    restoreUniversalPlannerState(encoded, weaponIds, '12.1.0'),
    null,
  );
});

void test('planner persistence preserves legacy selections with an explicit unknown rules version', () => {
  const weaponIds = new Set(weapons.map(({ id }) => id));
  const state = {
    selectedIds: [...DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS],
    goal: 'shared-slots' as const,
    selectedPartId: null,
  };
  const legacy = JSON.stringify({
    schema: 1,
    dataVersion: '12.0.0',
    ...state,
  });
  assert.deepEqual(
    restoreUniversalPlannerStateSnapshot(legacy, weaponIds, '12.0.0'),
    { state, dataVersion: '12.0.0', modelVersion: null },
  );
  assert.deepEqual(
    restoreUniversalPlannerStateSnapshot(
      encodeUniversalPlannerState(state, '12.0.0', null),
      weaponIds,
      '12.0.0',
    ),
    { state, dataVersion: '12.0.0', modelVersion: null },
  );
});

void test('planner persistence rejects malformed or stale selections', () => {
  const weaponIds = new Set(weapons.map(({ id }) => id));
  const base = {
    schema: 1,
    dataVersion: '12.0.0',
    selectedIds: [...DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS],
    goal: 'shared-slots',
    selectedPartId: null,
  };
  const restore = (value: unknown) =>
    restoreUniversalPlannerState(JSON.stringify(value), weaponIds, '12.0.0');
  assert.equal(restore({ ...base, selectedIds: ['shooter-normalt'] }), null);
  assert.equal(
    restore({ ...base, selectedIds: ['shooter-normalt', 'missing'] }),
    null,
  );
  assert.equal(
    restore({
      ...base,
      selectedIds: ['shooter-normalt', 'shooter-normalt'],
    }),
    null,
  );
  assert.equal(restore({ ...base, goal: 'fastest' }), null);
  assert.equal(restore({ ...base, selectedPartId: 'weapon' }), null);
  assert.equal(restore({ ...base, modelVersion: 'invalid model' }), null);
  assert.equal(
    restoreUniversalPlannerState('{broken', weaponIds, '12.0.0'),
    null,
  );
  assert.equal(
    restoreUniversalPlannerState('x'.repeat(4097), weaponIds, '12.0.0'),
    null,
  );
});

void test('planner derives a shared gear structure from real system suggestions', () => {
  const plan = buildUniversalGearPlan(shooterSet, 'shared-slots');
  assert.equal(plan.selectedCount, 3);
  assert.ok(plan.candidate);
  assert.equal(plan.candidate.commonSlotCount, 4);
  assert.equal(plan.candidate.compatibilityPercent, 100);
  assert.equal(plan.weaponRequirements.length, 3);
  for (const requirement of plan.weaponRequirements) {
    const weapon = shooterSet.find(({ id }) => id === requirement.weaponId);
    assert.ok(weapon);
    assert.equal(
      requirement.recommendationBasis,
      hasReviewedWeaponRole(weapon) ? '逐武器定位已复核' : '仅武器族回退',
    );
    assert.equal(
      requirement.allocation.reduce((total, item) => total + item.ap, 0),
      57,
    );
    assert.equal(
      new Set(requirement.allocation.map(({ abilityId }) => abilityId)).size,
      requirement.allocation.length,
    );
  }
});

void test('planner exposes main-ability variants instead of inventing one gear item', () => {
  const plan = buildUniversalGearPlan(
    [getWeapon('shooter-normalt'), getWeapon('roller-normalt')],
    'shared-slots',
  );
  assert.ok(plan.candidate);
  assert.ok(plan.candidate.mainAbilityIds.length >= 1);
  assert.equal(
    plan.candidate.commonMainAbilityId === null,
    plan.candidate.mainAbilityIds.length > 1,
  );
});

void test('planner requires at least two weapons for a comparison', () => {
  const plan = buildUniversalGearPlan(
    [getWeapon('shooter-normalt')],
    'shared-slots',
  );
  assert.equal(plan.candidate, null);
  assert.deepEqual(plan.candidates, []);
});

void test('planner can inspect a non-recommended gear part without changing its data', () => {
  const automatic = buildUniversalGearPlan(shooterSet, 'shared-slots');
  const selectedPartId = automatic.candidates.find(
    ({ partId }) => partId !== automatic.candidate?.partId,
  )!.partId;
  const inspected = buildUniversalGearPlan(
    shooterSet,
    'shared-slots',
    selectedPartId,
  );
  assert.equal(inspected.candidate?.partId, selectedPartId);
  assert.deepEqual(inspected.candidates, automatic.candidates);
  assert.equal(inspected.weaponRequirements.length, shooterSet.length);
});

void test('planner goals keep their distinct scoring routes', () => {
  const weaponsWithMainConflict = [
    'main-1022',
    'main-2001',
    'main-31',
    'main-1042',
  ].map(getWeapon);
  assert.equal(
    buildUniversalGearPlan(weaponsWithMainConflict, 'shared-slots').candidate
      ?.partId,
    'shoes',
  );
  assert.equal(
    buildUniversalGearPlan(weaponsWithMainConflict, 'main-conflict').candidate
      ?.partId,
    'head',
  );
  assert.equal(
    buildUniversalGearPlan(weaponsWithMainConflict, 'verified-first').candidate
      ?.partId,
    'shoes',
  );
});

void test('every battle weapon pair produces valid plans for every goal', () => {
  const goals = ['shared-slots', 'main-conflict', 'verified-first'] as const;
  for (let left = 0; left < weapons.length; left += 1) {
    for (let right = left + 1; right < weapons.length; right += 1) {
      const pair = [weapons[left], weapons[right]];
      const pairLabel = `${pair[0].id}+${pair[1].id}`;
      for (const goal of goals) {
        const plan = buildUniversalGearPlan(pair, goal);
        assert.equal(plan.selectedCount, 2, pairLabel);
        assert.equal(plan.goal, goal, pairLabel);
        assert.equal(plan.candidates.length, 3, pairLabel);
        assert.ok(plan.candidate, pairLabel);
        assert.equal(plan.weaponRequirements.length, 2, pairLabel);
        for (const candidate of plan.candidates) {
          assert.ok(
            Number.isInteger(candidate.commonSlotCount) &&
              candidate.commonSlotCount >= 0 &&
              candidate.commonSlotCount <= 4,
            `${pairLabel}.${goal}.${candidate.partId}`,
          );
          assert.ok(
            candidate.verifiedCommonSlotCount >= 0 &&
              candidate.verifiedCommonSlotCount <= candidate.commonSlotCount,
            `${pairLabel}.${goal}.${candidate.partId}.verified`,
          );
          assert.equal(
            candidate.compatibilityPercent,
            candidate.commonSlotCount * 25,
            `${pairLabel}.${goal}.${candidate.partId}.compatibility`,
          );
          assert.ok(
            candidate.mainAbilityIds.length >= 1 &&
              candidate.mainAbilityIds.length <= 2,
            `${pairLabel}.${goal}.${candidate.partId}.mains`,
          );
          assert.ok(
            candidate.sharedSubAbilityIds.length <= 3,
            `${pairLabel}.${goal}.${candidate.partId}.subs`,
          );
        }
        for (const requirement of plan.weaponRequirements) {
          const weapon = pair.find(({ id }) => id === requirement.weaponId);
          assert.ok(weapon, requirement.weaponId);
          assert.equal(
            requirement.recommendationBasis,
            hasReviewedWeaponRole(weapon) ? '逐武器定位已复核' : '仅武器族回退',
            `${pairLabel}.${goal}.${requirement.weaponId}.basis`,
          );
          assert.equal(
            requirement.allocation.reduce(
              (total, allocation) => total + allocation.ap,
              0,
            ),
            57,
            `${pairLabel}.${goal}.${requirement.weaponId}`,
          );
        }
      }
    }
  }
});
