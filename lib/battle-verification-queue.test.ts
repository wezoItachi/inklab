import assert from 'node:assert/strict';
import test from 'node:test';
import queueDocument from '../database/battle-parameter-verification-queue.v12.0.0.json' with { type: 'json' };
import {
  getDataCorrectionSubmissionHref,
  getFieldEvidenceSubmissionHref,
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
  assert.match(frameRoute?.protocolHref ?? '', /v12[.]0[.]0/);
  assert.doesNotMatch(frameRoute?.protocolHref ?? '', /v11[.]3[.]0/);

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
  assert.match(capabilityRoute?.protocolHref ?? '', /v12[.]0[.]0/);
  assert.match(
    capabilityRoute?.boundaryHref ?? '',
    /Omitted-field-semantics-audit-v12[.]0[.]0/,
  );

  const rangeRoute = shooter.breakdown.find(
    ({ category }) =>
      category === 'range-model-or-controlled-measurement-required',
  );
  assert.equal(rangeRoute?.boundaryHref, undefined);
  assert.match(rangeRoute?.protocolHref ?? '', /v12[.]0[.]0/);
});

void test('every queued field resolves its own public evidence route', () => {
  const evidenceTypes = new Set([
    '射程与命中边界',
    '完整动作周期',
    '省略能力开关',
    '其他参数语义',
  ]);
  for (const category of queueDocument.categories) {
    for (const group of category.groups) {
      for (const weaponId of group.weaponIds) {
        const route = getWeaponFieldVerificationRoute(weaponId, group.key);
        assert.equal(route?.category, category.category);
        assert.equal(route?.count, 1);
        assert.match(route?.protocolHref ?? '', /^https:\/\/github\.com\//);
        const submissionUrl = new URL(
          getFieldEvidenceSubmissionHref(
            weaponId,
            group.label,
            group.key,
            route?.category,
          ),
        );
        assert.equal(
          evidenceTypes.has(
            submissionUrl.searchParams.get('evidence_type') ?? '',
          ),
          true,
          category.category,
        );
      }
    }
  }
  assert.equal(
    getWeaponFieldVerificationRoute('main-72', 'damagePerShot'),
    null,
  );
});

void test('pending fields open the structured evidence form with context', () => {
  const url = new URL(
    getFieldEvidenceSubmissionHref(
      '桶装旋转枪',
      '射击中续蓄',
      'canRecharge',
      'runtime-default-or-capability-observation-required',
    ),
  );
  assert.equal(url.origin, 'https://github.com');
  assert.equal(url.pathname, '/wezoItachi/inklab/issues/new');
  assert.equal(url.searchParams.get('template'), 'evidence-report.yml');
  assert.equal(
    url.searchParams.get('title'),
    '[Evidence] 桶装旋转枪 / 射击中续蓄 (canRecharge)',
  );
  assert.equal(
    url.searchParams.get('target'),
    '桶装旋转枪 / 射击中续蓄 (canRecharge)',
  );
  assert.equal(url.searchParams.get('dataset_version'), 'Ver. 12.0.0');
  assert.equal(url.searchParams.get('evidence_type'), '省略能力开关');
});

void test('evidence form categories stay aligned with their verification route', () => {
  const expectations = new Map([
    ['range-model-or-controlled-measurement-required', '射程与命中边界'],
    ['action-cycle-controlled-capture-required', '完整动作周期'],
    ['runtime-default-or-capability-observation-required', '省略能力开关'],
    ['external-semantic-source-required', '其他参数语义'],
  ]);
  for (const [category, issueType] of expectations) {
    const url = new URL(
      getFieldEvidenceSubmissionHref(
        '样本武器',
        '样本字段',
        'sample',
        category,
      ),
    );
    assert.equal(url.searchParams.get('evidence_type'), issueType);
  }
});

void test('verified fields open the data correction form with context', () => {
  const url = new URL(
    getDataCorrectionSubmissionHref('N-ZAP89', '单发伤害', 'damagePerShot'),
  );
  assert.equal(url.origin, 'https://github.com');
  assert.equal(url.pathname, '/wezoItachi/inklab/issues/new');
  assert.equal(url.searchParams.get('template'), 'data-report.yml');
  assert.equal(
    url.searchParams.get('title'),
    '[Data] N-ZAP89 / 单发伤害 (damagePerShot)',
  );
  assert.equal(
    url.searchParams.get('target'),
    'N-ZAP89 / 单发伤害 (damagePerShot)',
  );
  assert.equal(url.searchParams.get('dataset_version'), 'Ver. 12.0.0');
});
