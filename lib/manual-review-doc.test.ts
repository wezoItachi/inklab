import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import gapReport from '../database/battle-parameter-gap-report.v12.0.0.json' with { type: 'json' };
import verificationQueue from '../database/battle-parameter-verification-queue.v12.0.0.json' with { type: 'json' };

void test('manual review queue stays aligned with generated verification counts', async () => {
  const document = await readFile(
    new URL('../docs/MANUAL_REVIEW_QUEUE.md', import.meta.url),
    'utf8',
  );
  assert.match(
    document,
    new RegExp(
      `${verificationQueue.summary.pendingFieldOccurrences} 次待验证字段出现`,
    ),
  );
  assert.match(
    document,
    new RegExp(`归并成 ${verificationQueue.summary.groupedTasks} 组任务`),
  );
  assert.match(
    document,
    new RegExp(`${gapReport.summary.notApplicableFields} 次“机制不适用”`),
  );
});

void test('database guide stays aligned with generated verification counts', async () => {
  const document = await readFile(
    new URL('../database/README.md', import.meta.url),
    'utf8',
  );
  assert.match(
    document,
    new RegExp(
      `剩余 ${verificationQueue.summary.pendingFieldOccurrences} 次待验证字段`,
    ),
  );
  assert.match(
    document,
    new RegExp(`归并为 ${verificationQueue.summary.categories} 类`),
  );
  assert.match(
    document,
    new RegExp(`${verificationQueue.summary.groupedTasks} 组可执行核验任务`),
  );
});
