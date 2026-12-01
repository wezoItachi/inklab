import assert from 'node:assert/strict';
import test from 'node:test';
import queueDocument from '../database/battle-parameter-verification-queue.v12.0.0.json' with { type: 'json' };
import {
  getWeaponFieldVerificationRoute,
  getWeaponVerificationRouteSummary,
} from './battle-verification-queue.ts';
import { weapons } from './weapons.ts';

void test('weapon verification routes account for every queued field occurrence', () => {
  const total = weapons.reduce(
    (sum, weapon) => sum + getWeaponVerificationRouteSummary(weapon.id).total,
    0,
  );
  assert.equal(total, queueDocument.summary.pendingFieldOccurrences);
});

void test('runtime defaults expose distinct closure routes', () => {
  const shooter = getWeaponVerificationRouteSummary('shooter-normalt');
  assert.equal(
    shooter.breakdown.some(
      ({ category }) =>
        category === 'runtime-default-or-frame-capture-required',
    ),
    true,
  );

  const standardSpinner =
    getWeaponVerificationRouteSummary('spinner-standardt');
  assert.equal(
    standardSpinner.breakdown.some(
      ({ category }) =>
        category === 'runtime-default-or-capability-observation-required',
    ),
    true,
  );
});

void test('every public verification route has a readable explanation', () => {
  for (const weapon of weapons) {
    for (const route of getWeaponVerificationRouteSummary(weapon.id)
      .breakdown) {
      assert.ok(route.label.length > 0, route.category);
      assert.ok(route.note.length > 0, route.category);
      assert.match(
        route.protocolHref,
        /^https:\/\/github\.com\/wezoItachi\/inklab\/blob\/main\/docs\//,
      );
      assert.ok(route.protocolLabel.length > 0, route.category);
    }
  }
});

void test('verification routes open the matching public protocol', () => {
  const shooter = getWeaponVerificationRouteSummary('shooter-normalt');
  const frameRoute = shooter.breakdown.find(
    ({ category }) => category === 'runtime-default-or-frame-capture-required',
  );
  assert.match(frameRoute?.protocolHref ?? '', /Action-cycle-capture-protocol/);

  const standardSpinner =
    getWeaponVerificationRouteSummary('spinner-standardt');
  const capabilityRoute = standardSpinner.breakdown.find(
    ({ category }) =>
      category === 'runtime-default-or-capability-observation-required',
  );
  assert.match(
    capabilityRoute?.protocolHref ?? '',
    /Capability-observation-protocol/,
  );
  assert.match(
    capabilityRoute?.boundaryHref ?? '',
    /Omitted-field-semantics-audit-v12[.]0[.]0/,
  );

  const rangeRoute = shooter.breakdown.find(
    ({ category }) =>
      category === 'range-model-or-controlled-measurement-required',
  );
  assert.equal(rangeRoute?.boundaryHref, undefined);
});

void test('every queued field resolves its own public evidence route', () => {
  for (const category of queueDocument.categories) {
    for (const group of category.groups) {
      for (const weaponId of group.weaponIds) {
        const route = getWeaponFieldVerificationRoute(weaponId, group.key);
        assert.equal(route?.category, category.category);
        assert.equal(route?.count, 1);
        assert.match(route?.protocolHref ?? '', /^https:\/\/github\.com\//);
      }
    }
  }
  assert.equal(
    getWeaponFieldVerificationRoute('main-72', 'damagePerShot'),
    null,
  );
});
