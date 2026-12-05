import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync('.github/workflows/game-version.yml', 'utf8');
const liveCheck = readFileSync('scripts/check-live-game-version.ts', 'utf8');

void test('game version monitor stays low-frequency, read-only and isolated', () => {
  assert.match(workflow, /^\s*workflow_dispatch:\s*$/m);
  assert.match(workflow, /^\s*schedule:\s*$/m);
  assert.equal((workflow.match(/^\s*- cron:/gm) ?? []).length, 1);
  assert.doesNotMatch(workflow, /^\s*push:\s*$/m);
  assert.doesNotMatch(workflow, /^\s*pull_request:\s*$/m);
  assert.match(workflow, /permissions:\s*\n\s+contents: read/);
  assert.match(
    workflow,
    /node --experimental-strip-types scripts\/check-live-game-version\.ts/,
  );
  assert.doesNotMatch(workflow, /pnpm install|npm install|yarn install/);
  assert.doesNotMatch(workflow, /contents: write|issues: write/);
});

void test('game version monitor pins actions and bounds external responses', () => {
  const actions = [...workflow.matchAll(/^\s*uses:\s*([^\s#]+)/gm)].map(
    (match) => match[1],
  );
  assert.ok(actions.length > 0);
  for (const action of actions)
    assert.match(action, /@[0-9a-f]{40}$/, `unpinned action: ${action}`);
  assert.match(liveCheck, /MAX_RESPONSE_BYTES/);
  assert.match(liveCheck, /AbortSignal\.timeout/);
  assert.match(liveCheck, /redirect: 'error'/);
  assert.match(liveCheck, /for \(let attempt = 0; attempt < 2;/);
  assert.match(liveCheck, /isTransientVersionFetchStatus/);
  assert.match(liveCheck, /INKLAB-version-monitor\/0\.1/);
  assert.match(liveCheck, /new TextDecoder\('utf-8', \{ fatal: true \}\)/);
  assert.match(liveCheck, /NonRetryableVersionResponseError/);
  assert.match(liveCheck, /version response is not valid UTF-8/);
  assert.match(liveCheck, /\$\{label\} request failed: \$\{detail\}/);
  assert.match(liveCheck, /COMPATIBLE_CLIENT_VERSION/);
  assert.match(liveCheck, /DATA_VERSION/);
});
