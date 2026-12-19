import assert from 'node:assert/strict';
import test from 'node:test';
import { abilities } from './abilities.ts';
import {
  buildLoadoutContextSections,
  filterLoadoutContextSections,
  summarizeLoadoutContextEvidence,
} from './loadout-context-analysis.ts';
import { getWeapon, weapons } from './weapon-catalog.ts';

void test('context analysis reads the current kit and verified equipped AP curves', () => {
  const sections = buildLoadoutContextSections(
    getWeapon('shooter-quickmiddle-cstm01'),
    [
      { id: 'iss', ap: 13 },
      { id: 'subp', ap: 3 },
      { id: 'qsj', ap: 3 },
      { id: 'inkres', ap: 3 },
      { id: 'ism', ap: 10 },
    ],
  );
  const main = sections.find(({ id }) => id === 'main');
  const sub = sections.find(({ id }) => id === 'sub');
  const special = sections.find(({ id }) => id === 'special');
  const mobility = sections.find(({ id }) => id === 'mobility');

  assert.equal(sections.length, 6);
  assert.equal(main?.summary, 'N-ZAP89 · 主省 10AP');
  assert.equal(main?.metrics[0]?.label, '主武省墨');
  assert.equal(main?.metrics[0]?.abilityId, 'ism');
  assert.match(main?.metrics[0]?.value ?? '', /10AP · 耗墨 −/);
  assert.match(main?.metrics[0]?.note ?? '', /满墨/);
  assert.equal(main?.metrics[1]?.label, '可复算动作');
  assert.equal(sub?.summary, '机器人炸弹 · 当前套装');
  assert.equal(sub?.metrics[0]?.value, '55%');
  assert.match(sub?.metrics[0]?.note ?? '', /完整使用 1 次/);
  assert.equal(sub?.metrics[1]?.value, '13 AP · 占整槽 48.674%');
  assert.equal(sub?.metrics[1]?.abilityId, 'iss');
  assert.match(
    sub?.metrics[1]?.note ?? '',
    /Lv1 曲线.*完整使用 2 次.*已达标.*无下一档/,
  );
  assert.equal(sub?.metrics[2]?.state, 'equipped');
  assert.equal(sub?.metrics[2]?.evidenceState, 'weapon-specific');
  assert.match(sub?.metrics[2]?.note ?? '', /投掷初速度/);
  assert.equal(special?.metrics[0]?.state, 'verified');
  assert.equal(special?.metrics[1]?.state, 'verified');
  assert.equal(special?.metrics[2]?.state, 'weapon-specific');
  assert.match(special?.metrics[2]?.note ?? '', /爆炸涂墨半径/);
  assert.equal(mobility?.metrics[0]?.label, '快跳');
  assert.equal(mobility?.metrics[0]?.abilityId, 'qsj');
  assert.match(mobility?.metrics[0]?.value ?? '', /3AP · \d+帧/);
});

void test('weapon-specific models remain distinct from universal verified curves', () => {
  const weapon = getWeapon('shooter-quickmiddle-cstm01');
  const sections = buildLoadoutContextSections(weapon, []);
  const sub = sections.find(({ id }) => id === 'sub');
  const special = sections.find(({ id }) => id === 'special');

  assert.equal(sub?.metrics[2]?.state, 'weapon-specific');
  assert.match(sub?.metrics[2]?.note ?? '', /投掷初速度/);
  assert.equal(special?.metrics[2]?.state, 'weapon-specific');
  assert.match(special?.metrics[2]?.note ?? '', /爆炸涂墨半径/);

  const verifiedSpecialWeapon = weapons.find((candidate) => {
    const specialMetric = buildLoadoutContextSections(candidate, []).find(
      ({ id }) => id === 'special',
    )?.metrics[2];
    return specialMetric?.state === 'weapon-specific';
  });
  assert.ok(verifiedSpecialWeapon);
});

void test('context evidence snapshot counts only visible and scoped metrics', () => {
  const sections = buildLoadoutContextSections(
    getWeapon('shooter-quickmiddle-cstm01'),
    [
      { id: 'ssu', ap: 6 },
      { id: 'ninja', ap: 10 },
      { id: 'subp', ap: 3 },
    ],
  );
  const summary = summarizeLoadoutContextEvidence(sections);

  assert.equal(summary.visible, 12);
  assert.equal(summary.scoped, 10);
  assert.equal(summary.ready, 10);
  assert.equal(summary.verified, 7);
  assert.equal(summary.weaponSpecific, 2);
  assert.equal(summary.fixedRule, 1);
  assert.equal(summary.pending, 0);
  assert.equal(summary.equipped, 2);
});

void test('context evidence filters preserve sections while exposing only matching metrics', () => {
  const sections = buildLoadoutContextSections(
    getWeapon('shooter-quickmiddle-cstm01'),
    [
      { id: 'ssu', ap: 6 },
      { id: 'ninja', ap: 10 },
      { id: 'subp', ap: 3 },
    ],
  );

  assert.equal(filterLoadoutContextSections(sections, 'all'), sections);

  const equipped = filterLoadoutContextSections(sections, 'equipped');
  assert.deepEqual(
    equipped.map(({ id }) => id),
    ['sub', 'mobility'],
  );
  assert.equal(
    equipped
      .flatMap(({ metrics }) => metrics)
      .every(({ state }) => state === 'equipped'),
    true,
  );

  const fixedRule = filterLoadoutContextSections(sections, 'fixed-rule');
  assert.deepEqual(
    fixedRule.map(({ id }) => id),
    ['mobility'],
  );
  assert.deepEqual(
    fixedRule.flatMap(({ metrics }) => metrics).map(({ label }) => label),
    ['游速＋隐游'],
  );

  assert.deepEqual(filterLoadoutContextSections(sections, 'pending'), []);
});

void test('fixed main abilities merge with their verified current-loadout models', () => {
  const sections = buildLoadoutContextSections(
    getWeapon('shooter-quickmiddle-cstm01'),
    [
      { id: 'ssu', ap: 6 },
      { id: 'qsj', ap: 3 },
      { id: 'qr', ap: 3 },
      { id: 'ss', ap: 3 },
      { id: 'ninja', ap: 10 },
      { id: 'stealth', ap: 10 },
      { id: 'rp', ap: 10 },
    ],
  );
  const mobility = sections.find(({ id }) => id === 'mobility');
  const survival = sections.find(({ id }) => id === 'survival');
  const special = sections.find(({ id }) => id === 'special');

  assert.equal(mobility?.metrics[0]?.label, '游速＋隐游');
  assert.equal(mobility?.metrics[0]?.evidenceState, 'fixed-rule');
  assert.deepEqual(mobility?.metrics[0]?.relatedAbilityIds, ['ninja']);
  assert.match(mobility?.metrics[0]?.note ?? '', /0\.9 倍固定修正/);
  assert.equal(mobility?.metrics[1]?.label, '快跳＋隐跳');
  assert.equal(mobility?.metrics[1]?.evidenceState, 'fixed-rule');
  assert.deepEqual(mobility?.metrics[1]?.relatedAbilityIds, ['stealth']);
  assert.match(mobility?.metrics[1]?.note ?? '', /最多增加到/);
  assert.equal(survival?.metrics[0]?.label, '快活＋死惩');
  assert.equal(survival?.metrics[0]?.evidenceState, 'fixed-rule');
  assert.deepEqual(survival?.metrics[0]?.relatedAbilityIds, ['rp']);
  assert.match(survival?.metrics[0]?.note ?? '', /固定复活代价/);
  assert.match(special?.metrics[1]?.note ?? '', /自身提升复活惩罚代价/);
  assert.equal(
    sections.some(({ metrics }) =>
      metrics.some(({ note }) => /固定主能力.*曲线.*待/.test(note)),
    ),
    false,
  );
});

void test('run speed and rule-only abilities stay visible in their own sections', () => {
  const sections = buildLoadoutContextSections(
    getWeapon('shooter-quickmiddle-cstm01'),
    [
      { id: 'rsu', ap: 6 },
      { id: 'comeback', ap: 10 },
      { id: 'og', ap: 10 },
    ],
  );
  const mobility = sections.find(({ id }) => id === 'mobility');
  const survival = sections.find(({ id }) => id === 'survival');
  const other = sections.find(({ id }) => id === 'other');

  assert.equal(mobility?.metrics[0]?.label, '走速');
  assert.match(mobility?.metrics[0]?.value ?? '', /6AP · \d+\.\d{3}\/帧/);
  assert.match(mobility?.metrics[0]?.note ?? '', /普通人形态速度/);
  assert.equal(survival?.metrics[0]?.label, '回归');
  assert.equal(survival?.metrics[0]?.state, 'equipped');
  assert.match(survival?.metrics[0]?.note ?? '', /临时能力量/);
  assert.equal(other?.metrics[0]?.label, '开局');
  assert.equal(other?.metrics[0]?.value, '10AP');
  assert.match(other?.metrics[0]?.note ?? '', /开局/);
});

void test('unverified kit fields remain visibly pending', () => {
  const weapon = {
    ...getWeapon('shooter-quickmiddle-cstm01'),
    sub: {
      ...getWeapon('shooter-quickmiddle-cstm01').sub,
      baseInkCost: null,
      inkSaverLevel: null,
      inkCostSource: null,
      inkSaverLevelSource: null,
      subPowerEffect: null,
    },
  };
  const sub = buildLoadoutContextSections(weapon, []).find(
    ({ id }) => id === 'sub',
  );
  assert.equal(sub?.metrics[0]?.state, 'pending');
  assert.equal(sub?.metrics[1]?.state, 'pending');
  assert.equal(sub?.metrics[1]?.value, '耗墨参数待核验');
  assert.match(sub?.metrics[1]?.note ?? '', /无法计算满墨次数/);
  assert.equal(sub?.metrics[2]?.state, 'weapon-specific');
});

void test('all battle weapons produce finite linked summaries for fixed-ability variants', () => {
  const ninjaStealthTotals = [
    { id: 'ssu', ap: 6 },
    { id: 'qsj', ap: 3 },
    { id: 'ia', ap: 3 },
    { id: 'inkres', ap: 3 },
    { id: 'subr', ap: 3 },
    { id: 'ism', ap: 6 },
    { id: 'ninja', ap: 10 },
    { id: 'stealth', ap: 10 },
  ];
  const respawnPunisherTotals = [
    { id: 'qr', ap: 6 },
    { id: 'ss', ap: 6 },
    { id: 'rp', ap: 10 },
  ];

  for (const weapon of weapons) {
    for (const totals of [ninjaStealthTotals, respawnPunisherTotals]) {
      const sections = buildLoadoutContextSections(weapon, totals);
      assert.equal(sections.length, 6, weapon.name);
      const text = sections
        .flatMap(({ metrics }) =>
          metrics.flatMap(({ value, note }) => [value, note]),
        )
        .join(' ');
      assert.doesNotMatch(text, /NaN|Infinity/, weapon.name);
    }
  }
});

void test('every linked context metric routes to a known ability', () => {
  const abilityIds = new Set(abilities.map(({ id }) => id));
  for (const weapon of weapons) {
    const sections = buildLoadoutContextSections(weapon, [
      { id: 'ssu', ap: 6 },
      { id: 'qsj', ap: 3 },
      { id: 'ism', ap: 6 },
      { id: 'ninja', ap: 10 },
      { id: 'stealth', ap: 10 },
      { id: 'qr', ap: 3 },
      { id: 'rp', ap: 10 },
    ]);
    for (const metric of sections.flatMap(({ metrics }) => metrics)) {
      assert.ok(metric.evidenceState, `${weapon.name}: ${metric.label}`);
      for (const abilityId of [
        metric.abilityId,
        ...(metric.relatedAbilityIds ?? []),
      ]) {
        if (!abilityId) continue;
        assert.equal(
          abilityIds.has(abilityId),
          true,
          `${weapon.name}: ${metric.label} -> ${abilityId}`,
        );
      }
    }
  }
});

void test('every battle weapon accepts every ability at its maximum legal AP without invalid output', () => {
  const expectedSectionIds = [
    'main',
    'sub',
    'special',
    'mobility',
    'survival',
    'other',
  ];

  for (const weapon of weapons) {
    for (const ability of abilities) {
      const ap = ability.group.endsWith('限定') ? 10 : 57;
      const sections = buildLoadoutContextSections(weapon, [
        { id: ability.id, ap },
      ]);
      assert.deepEqual(
        sections.map(({ id }) => id),
        expectedSectionIds,
        `${weapon.name} / ${ability.name}`,
      );
      for (const section of sections) {
        assert.equal(
          new Set(section.metrics.map(({ label }) => label)).size,
          section.metrics.length,
          `${weapon.name} / ${ability.name} / ${section.title} has duplicate metric labels`,
        );
      }

      const text = sections
        .flatMap(({ title, summary, metrics }) => [
          title,
          summary,
          ...metrics.flatMap(({ label, value, note }) => [label, value, note]),
        ])
        .join(' ');
      assert.doesNotMatch(
        text,
        /NaN|Infinity|undefined|null/,
        `${weapon.name} / ${ability.name}`,
      );
      assert.equal(
        text.trim().length > 0,
        true,
        `${weapon.name} / ${ability.name}`,
      );
      assert.equal(
        sections.some(({ metrics }) =>
          metrics.some(
            ({ abilityId, relatedAbilityIds }) =>
              abilityId === ability.id ||
              relatedAbilityIds?.includes(ability.id) === true,
          ),
        ),
        true,
        `${weapon.name} / ${ability.name} is not linked from the context analysis`,
      );
    }
  }
});

void test('main ink context distinguishes each verified charge stage without adding their counts', () => {
  const bow = weapons.find((w) => w.name === '三发猎鱼弓')!;
  const sections = buildLoadoutContextSections(bow, [{ id: 'ism', ap: 16 }]);
  const note = sections
    .find((s) => s.id === 'main')!
    .metrics.find((m) => m.abilityId === 'ism')!.note;
  assert.match(note, /最低蓄力[^。]+满墨 25 次/);
  assert.match(note, /一段蓄力[^。]+满墨 21 次/);
  assert.match(note, /满蓄力[^。]+满墨 14 次/);
  assert.match(note, /独立计算/);
});
