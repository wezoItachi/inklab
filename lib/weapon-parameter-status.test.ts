import assert from 'node:assert/strict';
import test from 'node:test';
import sourceIndex from '../database/sources.json' with { type: 'json' };
import { weapons } from './weapons.ts';
import {
  getWeaponParameterSnapshot,
  parameterSources,
  summarizeMainParameterFields,
  summarizeParameterStatuses,
} from './weapon-parameter-status.ts';

void test('creates an honest versioned snapshot for every catalog weapon', () => {
  for (const weapon of weapons) {
    const snapshot = getWeaponParameterSnapshot(weapon);
    assert.equal(snapshot.weaponId, weapon.id);
    assert.equal(snapshot.dataVersion, '12.0.0');
    assert.equal(snapshot.upstreamSnapshotVersion, '12.0.0');
    const summary = summarizeParameterStatuses(snapshot.fields);
    assert.equal(
      summary.verified + summary.partial + summary.pending + summary.demo,
      6,
    );
    assert.equal(
      snapshot.fields.find(({ label }) => label === '武器套装')?.status,
      'verified',
    );
    assert.equal(
      snapshot.fields.find(({ label }) => label === 'AP 效果曲线')?.status,
      'partial',
    );
    const mainParameterField = snapshot.fields.find(
      ({ label }) => label === '主武参数',
    );
    assert.equal(mainParameterField?.status, 'partial');
    assert.match(mainParameterField?.note ?? '', /已核对/);
    assert.match(mainParameterField?.note ?? '', /不适用/);
    assert.match(mainParameterField?.note ?? '', /待验证/);
    assert.match(mainParameterField?.note ?? '', /原型演示/);
    assert.ok(mainParameterField?.shortNote);
    assert.equal(
      snapshot.fields.find(({ label }) => label === '系统建议')?.status,
      'demo',
    );
    const subInkNote = snapshot.fields.find(
      ({ label }) => label === '副武耗墨',
    )?.note;
    assert.doesNotMatch(subInkNote ?? '', /Lv/);
    if (weapon.sub.baseInkCost !== null)
      assert.match(subInkNote ?? '', /第 \d 档/);
  }
});

void test('main parameter summaries keep prototypes distinct from pending evidence', () => {
  const base = {
    key: 'test',
    label: '测试',
    value: null,
    unit: null,
    note: '测试',
  } as const;
  assert.equal(
    summarizeMainParameterFields([
      { ...base, status: 'verified', value: 1 },
      { ...base, key: 'demo', status: 'demo' },
    ]).status,
    'partial',
  );
  assert.equal(
    summarizeMainParameterFields([{ ...base, status: 'demo' }]).status,
    'demo',
  );
  assert.equal(
    summarizeMainParameterFields([{ ...base, status: 'pending' }]).status,
    'pending',
  );
  assert.deepEqual(
    summarizeMainParameterFields([
      { ...base, status: 'verified', value: 1 },
      { ...base, key: 'not-applicable', status: 'not-applicable' },
    ]),
    {
      verified: 1,
      notApplicable: 1,
      pending: 0,
      demo: 0,
      status: 'verified',
    },
  );
});

void test('requires sources for verified fields and notes for every field', () => {
  for (const weapon of weapons) {
    for (const field of getWeaponParameterSnapshot(weapon).fields) {
      assert.ok(field.note.length > 0);
      if (field.status === 'verified') {
        assert.ok(field.source);
        assert.ok(parameterSources[field.source]);
      }
      if (!field.source) assert.ok(field.evidenceNote?.trim());
    }
  }
});

void test('parameter evidence sources stay reviewable and version-pinned', () => {
  for (const source of Object.values(parameterSources)) {
    assert.ok(source.label.trim());
    assert.match(source.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(
      new Date(`${source.checkedAt}T00:00:00Z`).toISOString().slice(0, 10),
      source.checkedAt,
    );
    if ('url' in source) {
      assert.match(source.url, /^https:\/\//);
      if (source.url.includes('github.com/')) {
        assert.match(source.url, /\/tree\/[0-9a-f]{40}\//);
      }
    }
  }
});

void test('parameter evidence links match the registered release sources', () => {
  const nintendoSource = sourceIndex.sources.find(
    ({ id }) => id === 'nintendo-12.0.0-notes',
  );
  const leannySource = sourceIndex.sources.find(
    ({ id }) => id === 'leanny-splat3',
  );
  assert.ok(nintendoSource?.url);
  assert.equal(parameterSources.nintendo1200.url, nintendoSource.url);
  assert.ok(leannySource?.sourceCommit);
  const parameterPath = leannySource.upstreamPaths?.find((path) =>
    path.startsWith('data/parameter/'),
  );
  assert.ok(parameterPath);
  const parameterRoot = parameterPath.slice(
    0,
    parameterPath.indexOf('/weapon/'),
  );
  assert.equal(
    parameterSources.leanny1200.url,
    `https://github.com/Leanny/splat3/tree/${leannySource.sourceCommit}/${parameterRoot}`,
  );
  assert.match(
    parameterSources.leanny1200.label,
    new RegExp(leannySource.latestObservedVersion ?? 'version-missing'),
  );
});
