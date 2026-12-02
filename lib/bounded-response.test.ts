import assert from 'node:assert/strict';
import test from 'node:test';
import { readBoundedResponseBytes } from '../scripts/bounded-response.mjs';

void test('bounded response reader joins chunks within the byte limit', async () => {
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.from([1, 2]));
        controller.enqueue(Uint8Array.from([3, 4, 5]));
        controller.close();
      },
    }),
  );
  assert.deepEqual(
    await readBoundedResponseBytes(response, 5, 'test payload'),
    Buffer.from([1, 2, 3, 4, 5]),
  );
});

void test('bounded response reader cancels a stream as soon as it grows too large', async () => {
  let canceled = false;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.from([1, 2, 3]));
        controller.enqueue(Uint8Array.from([4, 5, 6]));
      },
      cancel() {
        canceled = true;
      },
    }),
  );
  await assert.rejects(
    () => readBoundedResponseBytes(response, 5, 'test payload'),
    /test payload exceeds 5 bytes/,
  );
  assert.equal(canceled, true);
});

void test('bounded response reader preserves the size error when cancellation fails', async () => {
  let cancellationAttempted = false;
  const response = new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(Uint8Array.from([1, 2, 3]));
      },
      cancel() {
        cancellationAttempted = true;
        throw new Error('cancel failed');
      },
    }),
  );
  await assert.rejects(
    () => readBoundedResponseBytes(response, 2, 'test payload'),
    /test payload exceeds 2 bytes/,
  );
  assert.equal(cancellationAttempted, true);
});

void test('bounded response reader accepts an empty body', async () => {
  assert.deepEqual(
    await readBoundedResponseBytes(new Response(null), 5, 'test payload'),
    Buffer.alloc(0),
  );
});
