import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildUniversalGearPlan,
  createDefaultUniversalPlannerViewState,
  DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS,
  isDefaultUniversalPlannerViewState,
} from './universal-planner.ts';
import { getWeapon, weapons } from './weapon-catalog.ts';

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

void test('planner derives a shared gear structure from real system suggestions', () => {
  const plan = buildUniversalGearPlan(shooterSet, 'shared-slots');
  assert.equal(plan.selectedCount, 3);
  assert.ok(plan.candidate);
  assert.equal(plan.candidate.commonSlotCount, 4);
  assert.equal(plan.candidate.compatibilityPercent, 100);
  assert.equal(plan.weaponRequirements.length, 3);
  for (const requirement of plan.weaponRequirements) {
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
