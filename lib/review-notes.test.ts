import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  exportNotes,
  filterQueue,
  mergeNotes,
  reviewStatus,
  reviewFields,
} from './review-notes.mjs';

const data = {
  data: 'v1',
  client: 'v2',
  entries: [
    { id: 'm', mode: 'battle', name: '甲', family: '双枪', hint: 'A' },
    { id: 's', mode: 'salmon', name: '甲', family: '双枪', hint: '默认' },
    { id: 't', mode: 'salmon', name: '乙', family: '滚筒', hint: '默认' },
  ],
};
const draft = ['模式', '', '', '', ''];
const filled = reviewFields.salmon.map((field) => field + '记录');
const notes = { m: draft, s: filled };

void test('review queue filters by mode, family, progress, kit and note text without conflating names', () => {
  const match = (values: Record<string, string>) =>
    filterQueue(data.entries, notes, {
      query: '',
      mode: '',
      family: '',
      status: '',
      ...values,
    });
  assert.equal(reviewStatus(undefined), '未记录');
  assert.equal(reviewStatus([' ', '']), '未记录');
  assert.equal(reviewStatus(draft), '记录中');
  assert.equal(reviewStatus(filled), '待复核');
  assert.deepEqual(match({ mode: 'battle', query: '甲 a 模式' }), [
    data.entries[0],
  ]);
  assert.deepEqual(
    match({ family: '双枪', status: '待复核', query: ' 默认  职能 ' }),
    [data.entries[1]],
  );
  assert.deepEqual(match({ mode: 'salmon', status: '未记录' }), [
    data.entries[2],
  ]);
  assert.deepEqual(match({ query: '不存在' }), []);
});
void test('offline review backup merges new drafts without overwriting local work', () => {
  const input = exportNotes(data, { ...notes, t: [' ', '', '', '', '', ''] });
  const local = { m: ['本地', '', '', '', ''] };
  const result = mergeNotes(data, local, JSON.parse(JSON.stringify(input)));
  assert.deepEqual(result, {
    added: 1,
    skipped: 1,
    notes: { ...local, s: filled },
  });
  assert.notEqual(result.notes.s, filled);
  assert.deepEqual(Object.keys(local), ['m']);
  assert.deepEqual(mergeNotes(data, {}, exportNotes(data, {})).notes, {});
});
void test('reject incompatible or malformed review imports atomically', () => {
  const good = exportNotes(data, notes);
  for (const item of [
    null,
    { ...good, format: 'v0' },
    { ...good, data: 'v0' },
    { ...good, client: 'v1' },
    ...[
      null,
      1,
      [],
      { other: filled },
      JSON.parse('{"__proto__":[]}'),
      { m: null },
      { m: [] },
      { m: [true, '', '', '', ''] },
      { m: ['x'.repeat(1001), '', '', '', ''] },
      { m: draft, s: draft },
    ].map((notes) => ({ ...good, notes })),
  ]) {
    const local = {};
    assert.throws(() => mergeNotes(data, local, item));
    assert.deepEqual(local, {});
  }
});
