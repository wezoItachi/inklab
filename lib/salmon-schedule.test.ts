import assert from 'node:assert/strict';
import test from 'node:test';
import { auditSalmonScheduleCompatibility } from './salmon-schedule-compatibility.ts';
import {
  getSalmonScheduleBoundaryTime,
  createSalmonScheduleEnvelope,
  getSalmonRotationOptions,
  getSalmonRotationTimingLabel,
  getSalmonScheduleRefreshDelay,
  isSalmonScheduleExpired,
  isSalmonScheduleUpcoming,
  localizeSalmonStageName,
  parseSalmonScheduleEnvelope,
  readSalmonScheduleCache,
  SALMON_SCHEDULE_CACHE_KEY,
  shouldRefreshSalmonSchedule,
  writeSalmonScheduleCache,
  parseSalmonRotations,
} from './salmon-schedule.ts';

const rotations = [
  {
    stage: 'Sockeye Station',
    startTime: '2026-11-19T16:00:00Z',
    endTime: '2026-11-21T08:00:00Z',
    weapons: [
      { id: '1', name: "N-ZAP '85" },
      { id: '2', name: 'Splat Roller' },
      { id: '3', name: 'Splat Charger' },
      { id: '4', name: 'Tri-Stringer' },
    ],
  },
];

void test('rotation options keep current and future shifts in chronological order', () => {
  const options = getSalmonRotationOptions(
    [
      {
        ...rotations[0],
        stage: "Marooner's Bay",
        startTime: '2026-11-23T00:00:00Z',
        endTime: '2026-11-24T16:00:00Z',
      },
      {
        ...rotations[0],
        stage: 'Spawning Grounds',
        startTime: '2026-11-17T00:00:00Z',
        endTime: '2026-11-18T16:00:00Z',
      },
      rotations[0],
      { ...rotations[0], stage: 'Duplicate shift' },
      {
        ...rotations[0],
        stage: 'Gone Fission Hydroplant',
        startTime: '2026-11-21T08:00:00Z',
        endTime: '2026-11-23T00:00:00Z',
      },
    ],
    Date.parse('2026-11-20T00:00:00Z'),
  );
  assert.deepEqual(
    options.map(({ stage }) => stage),
    ['Sockeye Station', 'Gone Fission Hydroplant', "Marooner's Bay"],
  );
  assert.equal(
    getSalmonRotationTimingLabel(
      options[0],
      options,
      Date.parse('2026-11-20T00:00:00Z'),
    ),
    '当期轮换',
  );
  assert.equal(
    getSalmonRotationTimingLabel(
      options[1],
      options,
      Date.parse('2026-11-20T00:00:00Z'),
    ),
    '下期轮换',
  );
  assert.equal(
    getSalmonRotationTimingLabel(
      options[2],
      options,
      Date.parse('2026-11-20T00:00:00Z'),
    ),
    '后续轮换',
  );
});

void test('schedule envelope round-trips through browser storage', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
  const envelope = createSalmonScheduleEnvelope(
    rotations,
    '2026-11-20T00:00:00Z',
  );
  assert.equal(writeSalmonScheduleCache(storage, envelope), true);
  assert.equal(values.has(SALMON_SCHEDULE_CACHE_KEY), true);
  assert.deepEqual(readSalmonScheduleCache(storage), envelope);
});

void test('schedule envelope rejects malformed dates and partial weapons', () => {
  const envelope = createSalmonScheduleEnvelope(rotations);
  assert.equal(
    parseSalmonScheduleEnvelope({ ...envelope, fetchedAt: 'not-a-date' }),
    null,
  );
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      rotations: [{ ...rotations[0], weapons: [{ id: 'hash' }] }],
    }),
    null,
  );
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      rotations: [
        { ...rotations[0], weapons: rotations[0].weapons.slice(0, 3) },
      ],
    }),
    null,
  );
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      fetchedAt: '11/20/2026 00:00:00',
    }),
    null,
  );
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      rotations: [{ ...rotations[0], startTime: '0' }],
    }),
    null,
  );
  for (const startTime of ['2026-02-31T00:00:00Z', '2026-11-20T24:00:00Z'])
    assert.equal(
      parseSalmonScheduleEnvelope({
        ...envelope,
        rotations: [{ ...rotations[0], startTime }],
      }),
      null,
    );
});

void test('schedule payloads reject oversized untrusted text and rotation lists', () => {
  const envelope = createSalmonScheduleEnvelope(rotations);
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      rotations: [{ ...rotations[0], stage: 'S'.repeat(121) }],
    }),
    null,
  );
  assert.equal(
    parseSalmonScheduleEnvelope({
      ...envelope,
      rotations: Array.from({ length: 33 }, () => rotations[0]),
    }),
    null,
  );

  const upstream = {
    data: {
      coopGroupingSchedule: {
        regularSchedules: {
          nodes: Array.from({ length: 33 }, () => ({
            startTime: rotations[0].startTime,
            endTime: rotations[0].endTime,
            setting: {
              coopStage: { name: rotations[0].stage },
              weapons: rotations[0].weapons,
            },
          })),
        },
      },
    },
  };
  assert.deepEqual(parseSalmonRotations(upstream), []);
});

void test('schedule parsers remain safe across deterministic untrusted shapes', () => {
  let state = 0x5a17c9e3;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  const primitives: unknown[] = [
    null,
    false,
    true,
    -1,
    0,
    Number.MAX_SAFE_INTEGER,
    '',
    '2026-11-20T00:00:00Z',
    '\u0000',
    '鱿鱼'.repeat(80),
  ];
  const buildValue = (depth = 0): unknown => {
    if (depth >= 4 || random() < 0.42)
      return primitives[Math.floor(random() * primitives.length)];
    if (random() < 0.45)
      return Array.from({ length: Math.floor(random() * 7) }, () =>
        buildValue(depth + 1),
      );
    const keys = [
      'data',
      'coopGroupingSchedule',
      'regularSchedules',
      'nodes',
      'setting',
      'rotations',
      'weapons',
      'stage',
      'name',
      'id',
      'startTime',
      'endTime',
      'fetchedAt',
    ];
    return Object.fromEntries(
      Array.from({ length: Math.floor(random() * 6) }, () => [
        keys[Math.floor(random() * keys.length)],
        buildValue(depth + 1),
      ]),
    );
  };

  for (let index = 0; index < 1_024; index += 1) {
    const payload =
      index % 64 === 0 ? createSalmonScheduleEnvelope(rotations) : buildValue();
    assert.doesNotThrow(() => parseSalmonRotations(payload));
    const parsedRotations = parseSalmonRotations(payload);
    for (const rotation of parsedRotations) {
      assert.equal(rotation.weapons.length, 4);
      assert.ok(Date.parse(rotation.startTime) < Date.parse(rotation.endTime));
    }

    assert.doesNotThrow(() => parseSalmonScheduleEnvelope(payload));
    const envelope = parseSalmonScheduleEnvelope(payload);
    if (!envelope) continue;
    assert.ok(envelope.rotations.length > 0);
    assert.ok(envelope.rotations.length <= 32);
    assert.ok(Number.isFinite(Date.parse(envelope.fetchedAt)));
    assert.ok(
      envelope.rotations.every((rotation) => rotation.weapons.length === 4),
    );
  }
});

void test('schedule envelope keeps only the reviewed public schema', () => {
  const parsed = parseSalmonScheduleEnvelope({
    ...createSalmonScheduleEnvelope(rotations, '2026-11-20T00:00:00Z'),
    unexpected: 'discard me',
  });
  assert.ok(parsed);
  assert.deepEqual(Object.keys(parsed).sort(), [
    'fetchedAt',
    'rotations',
    'schemaVersion',
    'source',
    'sourceUrl',
  ]);
});

void test('upstream schedule parser rejects blank weapon names and normalizes text', () => {
  const payload = {
    data: {
      coopGroupingSchedule: {
        regularSchedules: {
          nodes: [
            {
              startTime: rotations[0].startTime,
              endTime: rotations[0].endTime,
              setting: {
                coopStage: { name: '  Sockeye Station  ' },
                weapons: rotations[0].weapons.map((weapon) => ({
                  id: `  ${weapon.id}  `,
                  name: `  ${weapon.name}  `,
                })),
              },
            },
          ],
        },
      },
    },
  };
  assert.deepEqual(parseSalmonRotations(payload), rotations);

  payload.data.coopGroupingSchedule.regularSchedules.nodes[0].setting.weapons[2].name =
    '   ';
  assert.deepEqual(parseSalmonRotations(payload), []);

  payload.data.coopGroupingSchedule.regularSchedules.nodes[0].setting.weapons =
    [...rotations[0].weapons, { id: 'ignored', name: '   ' }];
  assert.deepEqual(parseSalmonRotations(payload), []);

  payload.data.coopGroupingSchedule.regularSchedules.nodes[0].setting.weapons =
    rotations[0].weapons;
  payload.data.coopGroupingSchedule.regularSchedules.nodes[0].setting.coopStage.name =
    'Sockeye\u202e Station';
  assert.deepEqual(parseSalmonRotations(payload), []);

  payload.data.coopGroupingSchedule.regularSchedules.nodes[0].setting.coopStage.name =
    'Sockeye\nStation';
  assert.deepEqual(parseSalmonRotations(payload), []);
});

void test('schedule cache failure remains non-fatal', () => {
  const storage = {
    getItem: () => '{broken',
    setItem: () => {
      throw new Error('blocked');
    },
  };
  const envelope = createSalmonScheduleEnvelope(rotations);
  assert.equal(readSalmonScheduleCache(storage), null);
  assert.equal(writeSalmonScheduleCache(storage, envelope), false);
  assert.equal(
    readSalmonScheduleCache({
      getItem: () => 'x'.repeat(128 * 1024 + 1),
      setItem() {},
    }),
    null,
  );
});

void test('schedule stages use the reviewed Simplified Chinese language table', () => {
  assert.equal(localizeSalmonStageName('Sockeye Station'), '新卷堡');
  assert.equal(
    localizeSalmonStageName("Jammin' Salmon Junction"),
    '生筋子系统交流道遗址',
  );
  assert.equal(localizeSalmonStageName('Future Stage'), 'Future Stage');
});

void test('schedule compatibility treats random slots as supported markers', () => {
  const result = auditSalmonScheduleCompatibility([
    {
      ...rotations[0],
      weapons: [
        { id: 'random', name: 'Random' },
        ...rotations[0].weapons.slice(1),
      ],
    },
  ]);
  assert.deepEqual(result, {
    fixedWeaponCount: 3,
    randomWeaponCount: 1,
    stageCount: 1,
    unmatchedWeapons: [],
    unlocalizedStages: [],
  });
});

void test('schedule compatibility reports only real catalog and locale gaps', () => {
  const result = auditSalmonScheduleCompatibility([
    {
      ...rotations[0],
      stage: 'Future Stage',
      weapons: [
        { id: 'unknown', name: 'Future Weapon' },
        ...rotations[0].weapons.slice(1),
      ],
    },
  ]);
  assert.deepEqual(result.unmatchedWeapons, ['Future Weapon']);
  assert.deepEqual(result.unlocalizedStages, ['Future Stage']);
});

void test('schedule refresh waits for the next rotation boundary', () => {
  const now = Date.parse('2026-11-20T00:00:00Z');
  assert.equal(
    getSalmonScheduleRefreshDelay('2026-11-20T00:10:00Z', now),
    605_000,
  );
  assert.equal(
    getSalmonScheduleRefreshDelay('2026-11-19T00:00:00Z', now),
    1_000,
  );
  assert.equal(getSalmonScheduleRefreshDelay('invalid', now), 300_000);
  assert.equal(isSalmonScheduleExpired('2026-11-20T00:00:00Z', now), true);
  assert.equal(isSalmonScheduleExpired('2026-11-20T00:00:01Z', now), false);
  assert.equal(isSalmonScheduleExpired('invalid', now), true);
  assert.equal(isSalmonScheduleUpcoming('2026-11-20T00:00:01Z', now), true);
  assert.equal(isSalmonScheduleUpcoming('2026-11-20T00:00:00Z', now), false);
  assert.equal(isSalmonScheduleUpcoming('invalid', now), false);
  assert.equal(
    getSalmonScheduleBoundaryTime(
      {
        startTime: '2026-11-20T00:10:00Z',
        endTime: '2026-11-20T02:10:00Z',
      },
      now,
    ),
    '2026-11-20T00:10:00Z',
  );
  assert.equal(
    getSalmonScheduleBoundaryTime(
      {
        startTime: '2026-11-19T22:10:00Z',
        endTime: '2026-11-20T00:10:00Z',
      },
      now,
    ),
    '2026-11-20T00:10:00Z',
  );
  assert.equal(
    shouldRefreshSalmonSchedule('live', '2026-11-20T00:00:01Z', now),
    false,
  );
  assert.equal(
    shouldRefreshSalmonSchedule('live', '2026-11-20T00:00:00Z', now),
    true,
  );
  assert.equal(
    shouldRefreshSalmonSchedule('cached', '2026-11-20T00:00:01Z', now),
    true,
  );
  assert.equal(shouldRefreshSalmonSchedule('error', null, now), true);
  assert.equal(shouldRefreshSalmonSchedule('loading', null, now), false);
  assert.equal(shouldRefreshSalmonSchedule('refreshing', null, now), false);
});
