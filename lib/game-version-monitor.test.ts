import assert from 'node:assert/strict';
import test from 'node:test';
import {
  auditLiveGameVersions,
  parseLatestLeannySnapshot,
  parseLatestNintendoVersion,
  toLeannyVersionCode,
} from './game-version-monitor.ts';

void test('Nintendo version monitor reads only the latest update heading', () => {
  const document = `
    <h2>Latest update: <strong>Ver. 12.0.1</strong> (Released November 26, 2026)</h2>
    <h2>Past updates</h2><p>Ver. 99.0.0</p>
  `;
  assert.equal(parseLatestNintendoVersion(document), '12.0.1');
  assert.throws(
    () => parseLatestNintendoVersion('<p>Ver. 12.0.1</p>'),
    /does not expose a latest version/,
  );
});

void test('Leanny version monitor validates and orders the upstream index', () => {
  assert.equal(parseLatestLeannySnapshot('["930", "1200", "1130"]'), '1200');
  assert.throws(
    () => parseLatestLeannySnapshot('{"latest":"1200"}'),
    /unexpected schema/,
  );
  assert.throws(() => parseLatestLeannySnapshot('not json'), /not valid JSON/);
});

void test('game versions map to the immutable Leanny directory code', () => {
  assert.equal(toLeannyVersionCode('12.0.0'), '1200');
  assert.equal(toLeannyVersionCode('12.0.1'), '1201');
  assert.throws(() => toLeannyVersionCode('1200'), /invalid game version/);
});

void test('live version audit keeps client and parameter updates separate', () => {
  const current = {
    compatibleClientVersion: '12.0.1',
    latestNintendoVersion: '12.0.1',
    dataVersion: '12.0.0',
    latestLeannySnapshot: '1200',
  };
  assert.deepEqual(auditLiveGameVersions(current), []);
  assert.deepEqual(
    auditLiveGameVersions({
      ...current,
      latestNintendoVersion: '12.0.2',
      latestLeannySnapshot: '1210',
    }),
    [
      'Nintendo 最新客户端为 12.0.2，站内仍标记 12.0.1',
      'Lean 最新参数快照为 1210，站内仍固定 1200',
    ],
  );
});
