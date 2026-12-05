import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync('.github/workflows/salmon-schedule.yml', 'utf8');

void test('live Salmon schedule monitor stays low-frequency and isolated', () => {
  assert.match(workflow, /^\s*workflow_dispatch:\s*$/m);
  assert.match(workflow, /^\s*schedule:\s*$/m);
  assert.equal((workflow.match(/^\s*- cron:/gm) ?? []).length, 1);
  assert.doesNotMatch(workflow, /^\s*push:\s*$/m);
  assert.doesNotMatch(workflow, /^\s*pull_request:\s*$/m);
  assert.match(workflow, /permissions:\s*\n\s+contents: read/);
  assert.match(
    workflow,
    /node --experimental-strip-types scripts\/check-live-salmon-schedule\.ts/,
  );
  assert.doesNotMatch(workflow, /pnpm install|npm install|yarn install/);
});

void test('live Salmon schedule monitor pins every external action', () => {
  const actions = [...workflow.matchAll(/^\s*uses:\s*([^\s#]+)/gm)].map(
    (match) => match[1],
  );
  assert.ok(actions.length > 0);
  for (const action of actions)
    assert.match(action, /@[0-9a-f]{40}$/, `unpinned action: ${action}`);
});
