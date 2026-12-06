import assert from 'node:assert/strict';
import test from 'node:test';
import {
  describeSalmonScheduleError,
  fetchSalmonScheduleWithSingleRetry,
  isTransientSalmonScheduleError,
} from './salmon-schedule-monitor.ts';

void test('schedule monitor retries one transient fetch failure', async () => {
  let attempts = 0;
  let waits = 0;
  const retried: unknown[] = [];
  const result = await fetchSalmonScheduleWithSingleRetry(
    async () => {
      attempts += 1;
      if (attempts === 1) throw new TypeError('fetch failed');
      return 'ok';
    },
    async () => {
      waits += 1;
    },
    (error) => retried.push(error),
  );
  assert.equal(result, 'ok');
  assert.equal(attempts, 2);
  assert.equal(waits, 1);
  assert.equal(retried.length, 1);
  assert.match(String(retried[0]), /fetch failed/);
});

void test('schedule monitor preserves a repeated transient failure', async () => {
  const first = new TypeError('fetch failed');
  const second = new Error('upstream 503');
  let attempts = 0;
  await assert.rejects(
    fetchSalmonScheduleWithSingleRetry(
      async () => {
        attempts += 1;
        throw attempts === 1 ? first : second;
      },
      async () => {},
    ),
    (error) => error === second,
  );
  assert.equal(attempts, 2);
});

void test('schedule monitor does not retry deterministic validation failures', async () => {
  let attempts = 0;
  let retryNotices = 0;
  const failure = new Error('unexpected upstream content type');
  await assert.rejects(
    fetchSalmonScheduleWithSingleRetry(
      async () => {
        attempts += 1;
        throw failure;
      },
      async () => assert.fail('validation errors must not wait for a retry'),
      () => {
        retryNotices += 1;
      },
    ),
    (error) => error === failure,
  );
  assert.equal(attempts, 1);
  assert.equal(retryNotices, 0);
});

void test('schedule monitor classifies only bounded transient failures', () => {
  for (const error of [
    new TypeError('fetch failed'),
    new DOMException('timed out', 'TimeoutError'),
    new DOMException('aborted', 'AbortError'),
    new Error('upstream 408'),
    new Error('upstream 429'),
    new Error('upstream 500'),
    new Error('upstream 599'),
  ])
    assert.equal(isTransientSalmonScheduleError(error), true);
  for (const error of [
    new Error('upstream 404'),
    new Error('invalid upstream schedule'),
    new Error('unexpected upstream content type'),
    'fetch failed',
  ])
    assert.equal(isTransientSalmonScheduleError(error), false);

  const cause = Object.assign(new Error('connect timed out'), {
    code: 'ETIMEDOUT',
  });
  const networkError = new TypeError('fetch failed', { cause });
  assert.equal(
    describeSalmonScheduleError(networkError),
    'fetch failed · connect timed out · ETIMEDOUT',
  );
  assert.equal(describeSalmonScheduleError('bad\nresponse'), 'bad response');
  assert.ok(describeSalmonScheduleError('x'.repeat(300)).length <= 240);
});
