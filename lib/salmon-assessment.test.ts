import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  assessSalmonComposition,
  assessSalmonEvents,
  countSalmonEventTones,
  getSalmonEventBriefing,
  getSalmonEventPreflight,
  SALMON_ASSESSMENT_MODEL_VERSION,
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
  assert.match(result.recommendation, /优先熟悉/);
  assert.doesNotMatch(result.recommendation, /冲分|胜率|保证/);
  assert.equal(result.profileBasis, '逐武器标签 4/4');
  assert.equal(result.confidence, 'medium');
  assert.equal(result.boundary, '未计入地图、潮位、玩家熟练度与组队语境');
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

void test('special-event headings stay aligned with the fixed official name audit', () => {
  const audit = readFileSync(
    'docs/verification/Salmon-event-names-v12.0.0.md',
    'utf8',
  );
  const auditedNames = [
    ...audit.matchAll(/\| `CoopEvent_[^`]+`\s+\|\s+([^|]+?)\s+\|/g),
  ].map((match) => match[1].trim());
  const events = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  assert.deepEqual(
    events.map(({ name }) => name),
    auditedNames,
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
  for (const event of partlyReviewed) {
    assert.equal(event.weaponTasks.length, 4);
    assert.equal(
      new Set(event.weaponTasks.map(({ weaponId }) => weaponId)).size,
      4,
    );
    assert.equal(event.weaponTasks.at(-1)?.profileSource, 'family-default');
    assert.ok(
      event.weaponTasks.every(
        ({ tasks }) =>
          tasks.length > 0 && tasks.every((task) => task.length > 0),
      ),
    );
  }
  const composition = assessSalmonComposition([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    inferred,
  ]);
  assert.equal(composition.profileBasis, '逐武器标签 3/4');
  assert.equal(composition.confidence, 'low');
});

void test('weapon task hints preserve flexible multi-role candidates', () => {
  const splattershot = weapon('splattershot');
  const events = assessSalmonEvents([
    splattershot,
    splattershot,
    splattershot,
    splattershot,
  ]);
  const rushTasks = events.find(({ id }) => id === 'rush')?.weaponTasks[0]
    .tasks;
  assert.deepEqual(rushTasks, ['近线清杂', '补路与回位']);
  const goldieTasks = events.find(({ id }) => id === 'goldie-seeking')
    ?.weaponTasks[0].tasks;
  assert.deepEqual(goldieTasks, ['快速探路', '开路与转点', '喷泉周边清杂']);
});

void test('event overview counts every special event exactly once', () => {
  const events = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  const counts = countSalmonEventTones(events);
  assert.deepEqual(counts, { easy: 5, steady: 3, caution: 0, hard: 0 });
  assert.equal(
    Object.values(counts).reduce((sum, count) => sum + count, 0),
    8,
  );
});

void test('event briefing turns the eight ratings into a bounded quick read', () => {
  const events = assessSalmonEvents([
    weapon('tri-stringer'),
    weapon('grizzco-splatana'),
    weapon('explosher'),
    weapon('grizzco-charger'),
  ]);
  const briefing = getSalmonEventBriefing(events);
  const priority = events.filter(
    ({ tone }) => tone === 'hard' || tone === 'caution',
  );
  assert.equal(briefing.headline, `优先预习 ${priority.length} 关`);
  assert.equal(
    briefing.tone,
    priority.some(({ tone }) => tone === 'hard') ? 'hard' : 'caution',
  );
  for (const event of priority)
    assert.match(briefing.detail, new RegExp(event.name));
  const listedNames = briefing.detail
    .split('。')[0]
    ?.replace('优先查看：', '')
    .split('、');
  assert.deepEqual(
    listedNames,
    priority
      .toSorted(
        (left, right) =>
          ({ hard: 1, caution: 0 }[right.tone as 'hard' | 'caution'] ?? 0) -
          ({ hard: 1, caution: 0 }[left.tone as 'hard' | 'caution'] ?? 0),
      )
      .map(({ name }) => name),
  );
  assert.match(briefing.detail, /高压 \d+ · 留意 \d+ · 中等 \d+ · 较低 \d+/);

  const lowerPressure = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  const lowerBriefing = getSalmonEventBriefing(lowerPressure);
  assert.equal(lowerBriefing.headline, '标签层暂无高压事件');
  assert.equal(lowerBriefing.tone, 'steady');
  assert.match(lowerBriefing.detail, /地图、潮位、个人熟练度与组队语境/);
});

void test('preflight keeps the three highest-pressure event checks explainable', () => {
  const events = assessSalmonEvents([
    weapon('splat-roller'),
    weapon('splattershot'),
    weapon('heavy-splatling'),
    weapon('splat-charger'),
  ]);
  const preflight = getSalmonEventPreflight(events);
  assert.equal(preflight.length, 3);
  const priority = { hard: 3, caution: 2, steady: 1, easy: 0 } as const;
  assert.ok(
    preflight.every(
      (item, index) =>
        item.attention.length > 0 &&
        item.boundary.length > 0 &&
        (index === 0 ||
          priority[preflight[index - 1].tone] >= priority[item.tone]),
    ),
  );
  assert.deepEqual(getSalmonEventPreflight(events, 0), []);
  assert.deepEqual(getSalmonEventPreflight(events, Number.NaN), []);
});

void test('event-specific tone ceilings preserve scene-model honesty', () => {
  const seen = new Map<string, Set<string>>();
  for (const primary of salmonWeapons) {
    for (const secondary of salmonWeapons) {
      for (const event of assessSalmonEvents([
        primary,
        primary,
        secondary,
        secondary,
      ])) {
        if (!seen.has(event.id)) seen.set(event.id, new Set());
        seen.get(event.id)?.add(event.tone);
      }
    }
  }
  const all = new Set(['easy', 'steady', 'caution', 'hard']);
  for (const id of ['rush', 'griller', 'mothership', 'fog'])
    assert.deepEqual(seen.get(id), all, id);
  const noEasy = new Set(['steady', 'caution', 'hard']);
  for (const id of ['goldie-seeking', 'cohock-charge', 'mudmouth'])
    assert.deepEqual(seen.get(id), noEasy, id);
  assert.deepEqual(seen.get('tornado'), new Set(['easy', 'steady', 'caution']));

  const protocol = readFileSync(
    'docs/verification/Salmon-special-event-assessment-v12.0.0.md',
    'utf8',
  );
  assert.match(
    protocol,
    new RegExp(
      `评价规则版本：\`${SALMON_ASSESSMENT_MODEL_VERSION.replaceAll('.', '\\.')}\``,
    ),
  );
  assert.match(protocol, /不得为了让四种颜色平均出现而调阈值/);
  for (const task of [
    '远程威胁',
    '杂鱼减压',
    '单体集火',
    '路线维护',
    '转点救援',
  ])
    assert.match(protocol, new RegExp(task));
  assert.match(protocol, /重复武器也按槽位分别显示/);
  assert.match(protocol, /当前标签无明确候选/);
  assert.match(protocol, /不是固定岗位或实战指令/);
  assert.match(protocol, /EX WAVE 与白天普通 WAVE 不在本协议范围内/);
  assert.match(protocol, /所有鲑鱼跑波次均已评价/);
  assert.match(protocol, /当前标签层回答“编成是否具备某项能力”/);
  assert.match(protocol, /连点频率、蓄力节奏、瞄准要求、走位容错/);
  assert.match(protocol, /当前改动只补充公开边界，不改变四档阈值/);
  assert.match(protocol, /路线层边界/);
  assert.match(protocol, /不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线/);
  assert.match(protocol, /不能移植旧作地图逻辑/);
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
      assert.doesNotMatch(assessment.recommendation, /冲分|胜率|保证/);
      assert.ok(assessment.summary.length > 0);
      assert.equal(
        assessment.boundary,
        '未计入地图、潮位、玩家熟练度与组队语境',
      );

      const events = assessSalmonEvents(composition);
      assert.equal(events.length, 8);
      assert.equal(new Set(events.map(({ id }) => id)).size, 8);
      const preflight = getSalmonEventPreflight(events);
      assert.equal(preflight.length, 3);
      assert.equal(new Set(preflight.map(({ eventId }) => eventId)).size, 3);
      assert.ok(
        preflight.every(
          ({ eventId, label, attention, boundary }) =>
            events.some(({ id }) => id === eventId) &&
            new Set(toneLabels.values()).has(label) &&
            attention.length > 0 &&
            boundary.length > 0,
        ),
      );
      for (const event of events) {
        assert.equal(event.label, toneLabels.get(event.tone));
        assert.ok(event.influence.length > 0);
        assert.ok(event.summary.length > 0);
        assert.ok(['medium', 'low'].includes(event.confidence));
        assert.match(event.profileBasis, /^逐武器标签 \d\/4$/);
        assert.ok(event.factors.length >= 3);
        assert.equal(event.weaponTasks.length, 4);
        assert.ok(
          event.weaponTasks.every(
            ({ weaponName, tasks, profileSource }) =>
              weaponName.length > 0 &&
              tasks.length > 0 &&
              tasks.length <= 3 &&
              new Set(tasks).size === tasks.length &&
              tasks.every((task) => task.length > 0) &&
              ['weapon-draft', 'family-default'].includes(profileSource),
          ),
        );
        assert.ok(
          event.factors.some(({ status }) => status === 'context'),
          `${event.name} must keep at least one explicit scene boundary`,
        );
        assert.ok(
          event.factors.filter(({ status }) => status !== 'context').length >=
            2,
          `${event.name} must keep at least two weapon-layer signals`,
        );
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
