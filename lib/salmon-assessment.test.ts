import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessSalmonComposition,
  assessSalmonEvents,
} from './salmon-assessment.ts';
import { salmonWeapons } from './salmon-run.ts';

function weapon(id: string) {
  const result = salmonWeapons.find((item) => item.id === id);
  assert.ok(result, `missing test weapon ${id}`);
  return result;
}

void test('composition assessment replaces role letters with a player-facing verdict', () => {
  const result = assessSalmonComposition([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  assert.equal(result.grade, 'strong');
  assert.equal(result.label, '优势编成');
  assert.match(result.recommendation, /冲分/);
  assert.equal(result.profileBasis, '逐武器标签 4/4');
  assert.equal(result.confidence, 'medium');
});

void test('composition assessment lowers the verdict when key coverage is missing', () => {
  const shortRange = salmonWeapons
    .filter((item) => item.tags.includes('短手'))
    .slice(0, 4);
  assert.notEqual(assessSalmonComposition(shortRange).grade, 'strong');
});

void test('every composition verdict remains reachable from reviewed catalog tags', () => {
  const cases = [
    {
      expected: 'balanced',
      ids: [
        'salmon-maneuver-stepper-00',
        'salmon-shooter-short-00',
        'salmon-charger-long-00',
        'salmon-spinner-quick-00',
      ],
    },
    {
      expected: 'mixed',
      ids: [
        'salmon-stringer-short-00',
        'salmon-slosher-diffusion-00',
        'grizzco-stringer',
        'salmon-blaster-long-00',
      ],
    },
    {
      expected: 'demanding',
      ids: ['tri-stringer', 'grizzco-splatana', 'explosher', 'grizzco-charger'],
    },
  ] as const;
  for (const { expected, ids } of cases)
    assert.equal(assessSalmonComposition(ids.map(weapon)).grade, expected);
});

void test('event cards preserve all four visible pressure levels', () => {
  const splattershot = weapon('splattershot');
  const events = assessSalmonEvents([
    splattershot,
    splattershot,
    splattershot,
    splattershot,
  ]);
  assert.deepEqual(
    new Set(events.map(({ tone }) => tone)),
    new Set(['easy', 'steady', 'caution', 'hard']),
  );
  assert.equal(
    events.every(({ label }) =>
      ['较低压力', '中等压力', '需要留意', '高压倾向'].includes(label),
    ),
    true,
  );
});

void test('all eight special events receive an explicit provisional assessment', () => {
  const events = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  assert.equal(events.length, 8);
  assert.deepEqual(
    events.map((event) => event.id),
    [
      'rush',
      'griller',
      'goldie-seeking',
      'mothership',
      'cohock-charge',
      'fog',
      'mudmouth',
      'tornado',
    ],
  );
  assert.equal(
    events.every((event) => event.label.length > 0),
    true,
  );
  assert.equal(
    events.every((event) => event.summary.length > 0),
    true,
  );
  assert.equal(
    events.every(
      (event) =>
        event.factors.length >= 3 &&
        event.factors.some(({ status }) => status === 'context'),
    ),
    true,
  );
  assert.deepEqual(
    events.map((event) => event.name),
    [
      '狂潮',
      '烤架鱼进发',
      '寻找金鲑鱼',
      '走私鱼来袭',
      '大胖鱼大量出现',
      '雾',
      '泥鲑鱼喷发',
      '巨型龙卷风',
    ],
  );
  assert.equal(
    events.find((event) => event.id === 'mothership')?.alias,
    '走私关',
  );
  assert.equal(
    events.find((event) => event.id === 'tornado')?.alias,
    undefined,
  );
});

void test('event confidence follows weapon-specific profile coverage', () => {
  const fullyReviewed = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  assert.equal(fullyReviewed[0].profileBasis, '逐武器标签 4/4');
  assert.equal(fullyReviewed[0].confidence, 'medium');

  const inferred = salmonWeapons.find(
    ({ profileSource }) => profileSource === 'family-default',
  );
  assert.ok(inferred);
  const partlyReviewed = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    inferred,
  ]);
  assert.equal(partlyReviewed[0].profileBasis, '逐武器标签 3/4');
  assert.equal(partlyReviewed[0].confidence, 'low');
  assert.equal(
    partlyReviewed.find(({ id }) => id === 'fog')?.confidence,
    'low',
  );
  const composition = assessSalmonComposition([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    inferred,
  ]);
  assert.equal(composition.profileBasis, '逐武器标签 3/4');
  assert.equal(composition.confidence, 'low');
});

void test('every catalog tag distribution produces a complete bounded assessment', () => {
  const gradeLabels = new Set(['优势编成', '编成均衡', '存在短板', '高压编成']);
  const toneLabels = new Map([
    ['easy', '较低压力'],
    ['steady', '中等压力'],
    ['caution', '需要留意'],
    ['hard', '高压倾向'],
  ]);
  for (const primary of salmonWeapons) {
    for (const repeated of salmonWeapons) {
      const composition = [primary, repeated, repeated, repeated];
      const assessment = assessSalmonComposition(composition);
      assert.ok(gradeLabels.has(assessment.label));
      assert.ok(assessment.recommendation.length > 0);
      assert.ok(assessment.summary.length > 0);

      const events = assessSalmonEvents(composition);
      assert.equal(events.length, 8);
      assert.equal(new Set(events.map(({ id }) => id)).size, 8);
      for (const event of events) {
        assert.equal(event.label, toneLabels.get(event.tone));
        assert.ok(event.influence.length > 0);
        assert.ok(event.summary.length > 0);
        assert.ok(['medium', 'low'].includes(event.confidence));
        assert.match(event.profileBasis, /^逐武器标签 \d\/4$/);
        assert.ok(event.factors.length >= 3);
        assert.equal(
          event.factors.every(({ label, status }) => {
            return (
              label.length > 0 &&
              ['advantage', 'risk', 'context'].includes(status)
            );
          }),
          true,
        );
      }
    }
  }
});
