import assert from 'node:assert/strict';
import test from 'node:test';
import { withTimeout } from './promise-timeout.ts';

void test('bounded operations preserve resolved and rejected results', async () => {
  assert.equal(await withTimeout(Promise.resolve('ready'), 50), 'ready');
  await assert.rejects(
    withTimeout(Promise.reject(new Error('failed')), 50),
    /failed/,
  );
});

void test('bounded operations reject when a promise never settles', async () => {
  await assert.rejects(
    withTimeout(new Promise(() => {}), 1, 'module load timeout'),
    /module load timeout/,
  );
});
