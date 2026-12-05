import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const workflow = readFileSync('.github/workflows/salmon-schedule.yml', 'utf8');
const liveCheck = readFileSync('scripts/check-live-salmon-schedule.ts', 'utf8');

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

void test('live Salmon schedule monitor binds copied output to the rule model', () => {
  assert.match(liveCheck, /SALMON_ASSESSMENT_MODEL_VERSION/);
  assert.match(liveCheck, /fetchSalmonScheduleWithSingleRetry/);
  assert.match(liveCheck, /首次请求遇到临时故障/);
  assert.match(liveCheck, /评价规则：\$\{SALMON_ASSESSMENT_MODEL_VERSION\}/);
  assert.match(liveCheck, /getSalmonActionProfileBlock/);
  assert.match(liveCheck, /getSalmonWeaponPerformance/);
  assert.match(liveCheck, /missingEventLines/);
  assert.match(liveCheck, /missingTaskLines/);
  assert.match(liveCheck, /缺少事件/);
  assert.match(liveCheck, /缺少任务/);
  assert.match(liveCheck, /八关评价、动作缺口与复制摘要/);
});
