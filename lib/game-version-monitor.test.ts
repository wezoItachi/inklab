import assert from 'node:assert/strict';
import test from 'node:test';
import sourcesDocument from '../database/sources.json' with { type: 'json' };
import {
  auditLiveGameVersions,
  isTransientVersionFetchStatus,
  LEANNY_VERSIONS_URL,
  NINTENDO_UPDATE_HISTORY_URL,
  parseLatestLeannySnapshot,
  parseLatestNintendoVersion,
  toLeannyVersionCode,
} from './game-version-monitor.ts';

void test('live version endpoints stay registered in the public source index', () => {
  const nintendoSource = sourcesDocument.sources.find(
    (source) => source.id === 'nintendo-splatoon-update-history',
  );
  const leannySource = sourcesDocument.sources.find(
    (source) => source.id === 'leanny-splat3',
  );
  assert.equal(nintendoSource?.url, NINTENDO_UPDATE_HISTORY_URL);
  assert.ok(leannySource);
  const leannyUrl = leannySource.url;
  const upstreamPaths =
    'upstreamPaths' in leannySource ? leannySource.upstreamPaths : undefined;
  assert.ok(typeof leannyUrl === 'string');
  assert.ok(Array.isArray(upstreamPaths));
  assert.ok(upstreamPaths.includes('versions.json'));
  assert.equal(
    LEANNY_VERSIONS_URL,
    `${leannyUrl.replace('github.com', 'raw.githubusercontent.com')}/main/versions.json`,
  );
});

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
  assert.equal(isTransientVersionFetchStatus(404), false);
  assert.equal(isTransientVersionFetchStatus(429), true);
  assert.equal(isTransientVersionFetchStatus(503), true);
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
