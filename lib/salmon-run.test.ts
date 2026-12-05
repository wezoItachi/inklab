import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_SALMON_COMPOSITION_IDS,
  getCompositionAnalysis,
  getCompositionPattern,
  getSalmonTaskCoverage,
  prioritizeSalmonProfileBacklog,
  GRIZZCO_FAMILY,
  grizzcoWeapons,
  hasSameSalmonComposition,
  matchSalmonWeapon,
  isRandomSalmonWeaponName,
  regularSalmonWeapons,
  salmonWeapons,
  selectActiveRotation,
} from './salmon-run.ts';
import { parseSalmonRotations } from './salmon-schedule.ts';
import { DATA_VERSION } from './data-release.ts';

void test('default Salmon Run composition remains valid after catalog updates', () => {
  const catalogIds = new Set(salmonWeapons.map(({ id }) => id));
  assert.equal(
    new Set(DEFAULT_SALMON_COMPOSITION_IDS).size,
    DEFAULT_SALMON_COMPOSITION_IDS.length,
  );
  for (const id of DEFAULT_SALMON_COMPOSITION_IDS)
    assert.equal(catalogIds.has(id), true, `missing Salmon Run default ${id}`);
});

void test('rotation composition matching preserves duplicate weapon counts', () => {
  assert.equal(
    hasSameSalmonComposition(['a', 'a', 'b', 'c'], ['c', 'a', 'b', 'a']),
    true,
  );
  assert.equal(
    hasSameSalmonComposition(['a', 'a', 'b', 'c'], ['a', 'b', 'b', 'c']),
    false,
  );
  assert.equal(hasSameSalmonComposition(['a'], ['a', 'a']), false);
});

void test('salmon weapon draft has unique ids and explicit tags', () => {
  assert.equal(regularSalmonWeapons.length, 63);
  assert.equal(grizzcoWeapons.length, 8);
  assert.equal(salmonWeapons.length, 71);
  assert.equal(
    new Set(salmonWeapons.map((item) => item.id)).size,
    salmonWeapons.length,
  );
  assert.equal(
    salmonWeapons.every((item) => item.tags.length >= 2),
    true,
  );
  assert.equal(
    salmonWeapons.every((item) => item.salmonDps === null),
    true,
  );
  assert.deepEqual(
    new Set(salmonWeapons.map((item) => item.profileSource)),
    new Set(['weapon-draft', 'family-default']),
  );
  assert.equal(
    salmonWeapons.filter((item) => item.profileSource === 'weapon-draft')
      .length,
    25,
  );
  assert.equal(
    salmonWeapons.filter((item) => item.profileSource === 'family-default')
      .length,
    46,
  );
  assert.equal(
    grizzcoWeapons.every((item) => item.profileSource === 'weapon-draft'),
    true,
  );
  assert.equal(
    regularSalmonWeapons.some(
      (item) => item.profileSource === 'family-default',
    ),
    true,
  );
  assert.deepEqual(
    salmonWeapons
      .filter((item) => item.family === '画笔')
      .map((item) => item.name),
    ['巴勃罗', '北斋', '文森'],
  );
  assert.equal(
    salmonWeapons.some((item) => item.name === '毛刷'),
    false,
  );
  assert.equal(
    grizzcoWeapons.every((item) => item.family === GRIZZCO_FAMILY),
    true,
  );
  assert.equal(
    grizzcoWeapons.every((item) =>
      item.parameterSource?.endsWith('_Coop.game__GameParameterTable.json'),
    ),
    true,
  );
  assert.equal(
    regularSalmonWeapons.every((item) => item.parameterSource !== null),
    true,
  );
  assert.equal(
    regularSalmonWeapons.every((item) =>
      item.parameterSource?.startsWith(`Ver. ${DATA_VERSION} / `),
    ),
    true,
  );
  assert.deepEqual(
    grizzcoWeapons.map((item) => item.name),
    [
      '熊先生印章爆破枪',
      '熊先生印章狙击枪',
      '熊先生印章机动枪',
      '熊先生印章滚筒',
      '熊先生印章刮水刀',
      '熊先生印章防空伞',
      '熊先生印章泼桶',
      '熊先生印章猎鱼弓',
    ],
  );
});

void test('profile backlog prioritizes selected fallback weapons without mutating it', () => {
  const backlog = salmonWeapons.filter(
    ({ profileSource }) => profileSource === 'family-default',
  );
  const originalIds = backlog.map(({ id }) => id);
  const selectedIds = new Set([backlog[2].id, backlog[0].id]);
  const prioritized = prioritizeSalmonProfileBacklog(backlog, selectedIds);
  assert.deepEqual(
    prioritized.slice(0, 2).map(({ id }) => id),
    [backlog[0].id, backlog[2].id],
  );
  assert.deepEqual(
    prioritized.slice(2).map(({ id }) => id),
    backlog
      .slice(1)
      .filter(({ id }) => id !== backlog[2].id)
      .map(({ id }) => id),
  );
  assert.deepEqual(
    backlog.map(({ id }) => id),
    originalIds,
  );
});

void test('live English Grizzco names match the local catalog', () => {
  for (const weapon of grizzcoWeapons) {
    assert.equal(matchSalmonWeapon(weapon.aliases[0])?.id, weapon.id);
  }
});

void test('all regular Salmon Run chassis match their reviewed English names', () => {
  assert.equal(regularSalmonWeapons.length, 63);
  assert.equal(
    regularSalmonWeapons.every(
      (weapon) =>
        weapon.aliases.length >= 1 &&
        weapon.aliases.some(
          (alias) => matchSalmonWeapon(alias)?.name === weapon.name,
        ),
    ),
    true,
  );
  assert.equal(
    new Set(regularSalmonWeapons.map((weapon) => weapon.aliases[0])).size,
    63,
  );
});

void test('representative upstream English names match local weapon chassis', () => {
  assert.equal(matchSalmonWeapon("N-ZAP '85")?.name, 'N-ZAP85');
  assert.equal(matchSalmonWeapon('Splat Dualies')?.name, '斯普拉机动枪');
  assert.equal(matchSalmonWeapon('Mini Splatling')?.name, '斯普拉旋转枪');
  assert.equal(matchSalmonWeapon('Bamboozler 14 Mk I')?.name, '14式竹筒枪·甲');
});

void test('random rotations stay distinct from a fixed weapon chassis', () => {
  assert.equal(isRandomSalmonWeaponName('Random'), true);
  assert.equal(isRandomSalmonWeaponName(' random '), true);
  assert.equal(isRandomSalmonWeaponName('Splat Roller'), false);
  assert.equal(matchSalmonWeapon('Random'), undefined);
});

void test('composition signature describes role repetition', () => {
  const byRole = (role: (typeof salmonWeapons)[number]['role']) =>
    salmonWeapons.filter((item) => item.role === role);
  assert.equal(
    getCompositionPattern([
      byRole('frontline')[0],
      byRole('frontline')[1],
      byRole('flex')[0],
      byRole('ranged')[0],
    ]),
    'AABC',
  );
  assert.equal(
    getCompositionPattern([
      byRole('frontline')[0],
      byRole('flex')[0],
      byRole('ranged')[0],
      byRole('control')[0],
    ]),
    'ABCD',
  );
});

void test('composition analysis reports missing coverage without claiming a result', () => {
  const short = salmonWeapons
    .filter((item) => item.tags.includes('短手'))
    .slice(0, 4);
  const result = getCompositionAnalysis(short);
  assert.equal(
    result.warnings.some((item) => item.includes('长手')),
    true,
  );
});

void test('default composition reports each covered role without warnings', () => {
  const selected = DEFAULT_SALMON_COMPOSITION_IDS.map((id) =>
    salmonWeapons.find((item) => item.id === id),
  );
  assert.equal(selected.every(Boolean), true);
  const result = getCompositionAnalysis(
    selected as (typeof salmonWeapons)[number][],
  );
  assert.deepEqual(result.warnings, []);
  assert.deepEqual(result.strengths, [
    '2 个长手标签候选可优先补远程目标。',
    '2 个清杂标签候选。',
    '2 个单体集火标签候选。',
    '射程、清杂、对单体与机动标签层未见明显空缺。',
  ]);
});

void test('task coverage keeps duplicate weapons tied to their slots', () => {
  const weapon = salmonWeapons.find((item) => item.tags.includes('清杂'));
  assert.ok(weapon);
  const coverage = getSalmonTaskCoverage([weapon, weapon, weapon, weapon]);
  const lesserControl = coverage.find(({ id }) => id === 'lesser-control');
  assert.ok(lesserControl);
  assert.equal(lesserControl.status, 'shared');
  assert.deepEqual(
    lesserControl.candidates.map(({ slot }) => slot),
    [1, 2, 3, 4],
  );
  assert.equal(
    lesserControl.candidates.every(
      ({ profileSource }) => profileSource === weapon.profileSource,
    ),
    true,
  );
});

void test('task candidates preserve family-default evidence labels', () => {
  const fallback = salmonWeapons.find(
    ({ profileSource }) => profileSource === 'family-default',
  );
  assert.ok(fallback);
  const coverage = getSalmonTaskCoverage([
    fallback,
    fallback,
    fallback,
    fallback,
  ]);
  assert.equal(
    coverage
      .flatMap(({ candidates }) => candidates)
      .every(({ profileSource }) => profileSource === 'family-default'),
    true,
  );
});

void test('task coverage exposes uncovered work instead of inventing a candidate', () => {
  const withoutLongRange = salmonWeapons
    .filter((item) => !item.tags.includes('长手'))
    .slice(0, 4);
  const coverage = getSalmonTaskCoverage(withoutLongRange);
  const rangedThreat = coverage.find(({ id }) => id === 'ranged-threat');
  assert.ok(rangedThreat);
  assert.equal(rangedThreat.status, 'gap');
  assert.deepEqual(rangedThreat.candidates, []);
});

void test('every catalog composition keeps task candidates bounded to its slots', () => {
  const taskIds = new Set([
    'ranged-threat',
    'lesser-control',
    'single-target',
    'route-paint',
    'rescue-rotation',
  ]);
  for (const primary of salmonWeapons) {
    for (const repeated of salmonWeapons) {
      const composition = [primary, repeated, repeated, repeated];
      const coverage = getSalmonTaskCoverage(composition);
      assert.equal(coverage.length, taskIds.size);
      assert.deepEqual(new Set(coverage.map(({ id }) => id)), taskIds);
      for (const task of coverage) {
        assert.equal(
          new Set(task.candidates.map(({ slot }) => slot)).size,
          task.candidates.length,
        );
        assert.ok(
          task.candidates.every(
            ({ slot, weaponId, profileSource }) =>
              slot >= 1 &&
              slot <= 4 &&
              composition[slot - 1]?.id === weaponId &&
              composition[slot - 1]?.profileSource === profileSource,
          ),
        );
        assert.equal(
          task.status,
          task.candidates.length === 0
            ? 'gap'
            : task.candidates.length === 1
              ? 'single'
              : 'shared',
        );
      }
    }
  }
});

void test('schedule parser accepts wrapped splatoon3.ink data and selects current rotation', () => {
  const rotations = parseSalmonRotations({
    data: {
      coopGroupingSchedule: {
        regularSchedules: {
          nodes: [
            {
              startTime: '2026-10-07T00:00:00Z',
              endTime: '2026-10-08T00:00:00Z',
              setting: {
                coopStage: { name: 'Old' },
                weapons: [
                  { name: 'A' },
                  { name: 'B' },
                  { name: 'C' },
                  { name: 'D' },
                ],
              },
            },
            {
              startTime: '2026-10-08T00:00:00Z',
              endTime: '2026-10-09T00:00:00Z',
              setting: {
                coopStage: { name: 'Current' },
                weapons: [
                  { name: 'Splattershot', __splatoon3ink_id: '10' },
                  { name: 'B', __splatoon3ink_id: '11' },
                  { name: 'C', __splatoon3ink_id: '12' },
                  { name: 'D', __splatoon3ink_id: '13' },
                ],
              },
            },
          ],
        },
      },
    },
  });
  assert.equal(rotations.length, 2);
  assert.equal(rotations[1].weapons[0].id, '10');
  assert.equal(
    selectActiveRotation(rotations, new Date('2026-10-08T08:00:00Z'))?.stage,
    'Current',
  );
});

void test('active rotation selection does not depend on upstream array order', () => {
  const rotation = (stage: string, startTime: string, endTime: string) => ({
    stage,
    startTime,
    endTime,
    weapons: [],
  });
  const rotations = [
    rotation('Later', '2026-10-10T00:00:00Z', '2026-10-11T00:00:00Z'),
    rotation('Next', '2026-10-09T00:00:00Z', '2026-10-10T00:00:00Z'),
    rotation('Current', '2026-10-08T00:00:00Z', '2026-10-09T00:00:00Z'),
  ];
  assert.equal(
    selectActiveRotation(rotations, new Date('2026-10-08T12:00:00Z'))?.stage,
    'Current',
  );
  assert.equal(
    selectActiveRotation(rotations, new Date('2026-10-07T12:00:00Z'))?.stage,
    'Current',
  );
  assert.equal(
    selectActiveRotation(rotations, new Date('2026-10-12T00:00:00Z')),
    null,
  );
});
