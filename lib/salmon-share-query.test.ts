import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSalmonShareUrl,
  hasSalmonShareQuery,
  parseSalmonShareQuery,
} from './salmon-share-query.ts';
import {
  SALMON_ASSESSMENT_MODEL_VERSION,
  SALMON_EVENT_IDS,
} from './salmon-assessment.ts';
import { salmonWeapons } from './salmon-run.ts';
import { SALMON_MODEL_VERSION, salmonTargets } from './salmon-pressure.ts';

const state = {
  dataVersion: '12.0.0',
  assessmentModelVersion: SALMON_ASSESSMENT_MODEL_VERSION,
  pressureModelVersion: SALMON_MODEL_VERSION,
  weaponIds: [
    'splat-roller',
    'splattershot',
    'heavy-splatling',
    'splat-charger',
  ] as const,
  targetId: 'rush-goldie',
  targetHealth: 500,
};

void test('Salmon share query round-trips four weapons and target input', () => {
  const url = buildSalmonShareUrl(
    'https://inklab.example/?keep=1#page-lab',
    state,
  );
  const parsedUrl = new URL(url);
  assert.equal(parsedUrl.searchParams.get('keep'), null);
  assert.equal(parsedUrl.hash, '#salmon');
  assert.equal(
    parsedUrl.searchParams.get('srm'),
    SALMON_ASSESSMENT_MODEL_VERSION,
  );
  assert.equal(parsedUrl.searchParams.get('srp'), SALMON_MODEL_VERSION);
  assert.deepEqual(parseSalmonShareQuery(parsedUrl.searchParams), state);
});

void test('Salmon share query preserves repeated weapons for AAAA tests', () => {
  const repeated = {
    ...state,
    weaponIds: [
      'splat-roller',
      'splat-roller',
      'splat-roller',
      'splat-roller',
    ] as const,
  };
  const url = buildSalmonShareUrl('https://inklab.example/', repeated);
  assert.deepEqual(parseSalmonShareQuery(new URL(url).searchParams), repeated);
});

void test('every Salmon weapon and target remains shareable', () => {
  for (const weapon of salmonWeapons) {
    const repeated = {
      ...state,
      weaponIds: [weapon.id, weapon.id, weapon.id, weapon.id] as const,
    };
    const parsed = parseSalmonShareQuery(
      new URL(buildSalmonShareUrl('https://inklab.example/', repeated))
        .searchParams,
    );
    assert.deepEqual(parsed, repeated);
  }
  for (const target of salmonTargets) {
    const targetState = {
      ...state,
      targetId: target.id,
      targetHealth: target.health,
    };
    const parsed = parseSalmonShareQuery(
      new URL(buildSalmonShareUrl('https://inklab.example/', targetState))
        .searchParams,
    );
    assert.deepEqual(parsed, targetState);
  }
});

void test('Salmon share URL preserves only known special-event anchors', () => {
  const eventUrl = buildSalmonShareUrl(
    'https://inklab.example/#salmon-event-mudmouth',
    state,
  );
  assert.equal(new URL(eventUrl).hash, '#salmon-event-mudmouth');
  const unrelatedUrl = buildSalmonShareUrl(
    'https://inklab.example/#unexpected',
    state,
  );
  assert.equal(new URL(unrelatedUrl).hash, '#salmon');
});

void test('every assessed special event has a preserved share anchor', () => {
  for (const eventId of SALMON_EVENT_IDS) {
    const eventUrl = buildSalmonShareUrl(
      `https://inklab.example/#salmon-event-${eventId}`,
      state,
    );
    assert.equal(new URL(eventUrl).hash, `#salmon-event-${eventId}`);
  }
});

void test('Salmon share query rejects partial, duplicate, and unknown fields', () => {
  const valid = new URL(buildSalmonShareUrl('https://inklab.example/', state))
    .searchParams;
  for (const field of ['srv', 'srd', 'srw', 'srt', 'srh']) {
    const missing = new URLSearchParams(valid);
    missing.delete(field);
    assert.equal(parseSalmonShareQuery(missing), null);
  }
  const duplicate = new URLSearchParams(valid);
  duplicate.append('srh', '500');
  assert.equal(parseSalmonShareQuery(duplicate), null);
  const unknownWeapon = new URLSearchParams(valid);
  unknownWeapon.set(
    'srw',
    'unknown.splattershot.heavy-splatling.splat-charger',
  );
  assert.equal(parseSalmonShareQuery(unknownWeapon), null);
  const invalidHealth = new URLSearchParams(valid);
  invalidHealth.set('srh', '0');
  assert.equal(parseSalmonShareQuery(invalidHealth), null);
  const invalidDataVersion = new URLSearchParams(valid);
  invalidDataVersion.set('srd', 'latest');
  assert.equal(parseSalmonShareQuery(invalidDataVersion), null);
  const duplicateModelVersion = new URLSearchParams(valid);
  duplicateModelVersion.append('srm', SALMON_ASSESSMENT_MODEL_VERSION);
  assert.equal(parseSalmonShareQuery(duplicateModelVersion), null);
  const invalidModelVersion = new URLSearchParams(valid);
  invalidModelVersion.set('srm', '规则版本');
  assert.equal(parseSalmonShareQuery(invalidModelVersion), null);
  const duplicatePressureModelVersion = new URLSearchParams(valid);
  duplicatePressureModelVersion.append('srp', SALMON_MODEL_VERSION);
  assert.equal(parseSalmonShareQuery(duplicatePressureModelVersion), null);
  const invalidPressureModelVersion = new URLSearchParams(valid);
  invalidPressureModelVersion.set('srp', '动作版本');
  assert.equal(parseSalmonShareQuery(invalidPressureModelVersion), null);
  assert.equal(
    parseSalmonShareQuery(`?${'padding=x&'.repeat(300)}${valid.toString()}`),
    null,
  );
});

void test('Salmon share query accepts older links without a rule-model version', () => {
  const url = new URL(buildSalmonShareUrl('https://inklab.example/', state));
  url.searchParams.delete('srm');
  assert.deepEqual(parseSalmonShareQuery(url.searchParams), {
    ...state,
    assessmentModelVersion: null,
  });
});

void test('Salmon share query accepts older links without an action-model version', () => {
  const url = new URL(buildSalmonShareUrl('https://inklab.example/', state));
  url.searchParams.delete('srp');
  assert.deepEqual(parseSalmonShareQuery(url.searchParams), {
    ...state,
    pressureModelVersion: null,
  });
});

void test('Salmon share query preserves a prior action model for the stale-link warning', () => {
  const url = new URL(buildSalmonShareUrl('https://inklab.example/', state));
  url.searchParams.set('srp', 'draft-2026-11-01');
  const parsed = parseSalmonShareQuery(url.searchParams);
  assert.equal(parsed?.pressureModelVersion, 'draft-2026-11-01');
  assert.notEqual(parsed?.pressureModelVersion, SALMON_MODEL_VERSION);
});

void test('Salmon share query preserves a prior rule model for the stale-link warning', () => {
  const url = new URL(buildSalmonShareUrl('https://inklab.example/', state));
  url.searchParams.set('srm', 'draft-2026-12-05.1');
  const parsed = parseSalmonShareQuery(url.searchParams);
  assert.equal(parsed?.assessmentModelVersion, 'draft-2026-12-05.1');
  assert.notEqual(
    parsed?.assessmentModelVersion,
    SALMON_ASSESSMENT_MODEL_VERSION,
  );
});

void test('Salmon share query detection ignores unrelated parameter names', () => {
  assert.equal(hasSalmonShareQuery('?srv=1'), true);
  assert.equal(hasSalmonShareQuery('?keep=1&srw=x'), true);
  assert.equal(hasSalmonShareQuery('?presrv=1&view=salmon'), false);
  assert.equal(hasSalmonShareQuery('?view=salmon'), false);
});

void test('Salmon share decoder contains arbitrary malformed query text', () => {
  let seed = 0x5a1f00d;
  const next = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed >>> 0;
  };
  const alphabet =
    'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789%&=,+._- 　鲑鱼🦑\0';

  for (let sample = 0; sample < 1_024; sample += 1) {
    const length = next() % 513;
    let query = '';
    for (let index = 0; index < length; index += 1)
      query += alphabet[next() % alphabet.length];

    assert.doesNotThrow(() => parseSalmonShareQuery(query));
    const decoded = parseSalmonShareQuery(query);
    if (!decoded) continue;
    assert.equal(decoded.weaponIds.length, 4);
    assert.equal(decoded.targetHealth >= 1, true);
    assert.equal(decoded.targetHealth <= 100_000, true);
  }
});
