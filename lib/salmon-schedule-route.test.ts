import assert from 'node:assert/strict';
import test from 'node:test';
import {
  GET,
  SALMON_SCHEDULE_USER_AGENT,
  fetchSalmonSchedule,
  getSalmonScheduleResponse,
} from '../app/api/salmon-schedule/route.ts';
import { SALMON_SCHEDULE_SOURCE_URL } from './salmon-schedule.ts';

const validPayload = {
  data: {
    coopGroupingSchedule: {
      regularSchedules: {
        nodes: [
          {
            startTime: '2026-11-29T00:00:00Z',
            endTime: '2026-11-30T16:00:00Z',
            setting: {
              coopStage: { name: 'Sockeye Station' },
              weapons: [
                { __splatoon3ink_id: 1, name: "N-ZAP '85" },
                { __splatoon3ink_id: 2, name: 'Splat Roller' },
                { __splatoon3ink_id: 3, name: 'Splat Charger' },
                { __splatoon3ink_id: 4, name: 'Tri-Stringer' },
              ],
            },
          },
        ],
      },
    },
  },
};

void test('schedule proxy validates upstream data before publishing it', async () => {
  let requestedUrl = '';
  let hasTimeoutSignal = false;
  let redirectMode: RequestRedirect | undefined;
  let userAgent = '';
  let cachePolicy:
    | {
        cacheTtlByStatus: Readonly<Record<string, number>>;
      }
    | undefined;
  const envelope = await fetchSalmonSchedule(async (input, init) => {
    requestedUrl =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    hasTimeoutSignal = init?.signal !== undefined;
    redirectMode = init?.redirect;
    userAgent = new Headers(init?.headers).get('user-agent') ?? '';
    cachePolicy = init?.cf;
    return Response.json(validPayload);
  });
  assert.equal(requestedUrl, SALMON_SCHEDULE_SOURCE_URL);
  assert.equal(hasTimeoutSignal, true);
  assert.equal(redirectMode, 'error');
  assert.equal(userAgent, SALMON_SCHEDULE_USER_AGENT);
  assert.deepEqual(cachePolicy, {
    cacheTtlByStatus: { '200': 3600, '100-199': -1, '201-999': -1 },
  });
  assert.match(
    userAgent,
    /^INKLAB\/0\.1 \(\+https:\/\/github\.com\/wezoItachi\/inklab\)$/,
  );
  assert.equal(envelope.schemaVersion, 1);
  assert.equal(envelope.rotations.length, 1);
  assert.equal(envelope.rotations[0]?.weapons.length, 4);
});

void test('schedule proxy rejects invalid and oversized upstream payloads', async () => {
  let malformedStreamCanceled = false;
  let failedCancellationAttempted = false;
  await assert.rejects(
    fetchSalmonSchedule(async () => Response.json({ data: {} })),
    /invalid upstream schedule/,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response(JSON.stringify(validPayload), {
          status: 206,
          headers: { 'content-type': 'application/json' },
        }),
    ),
    /upstream 206/,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response('{}', {
          headers: { 'content-length': String(2 * 1024 * 1024 + 1) },
        }),
    ),
    /payload too large/,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response('{"data":{}}', {
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    ),
    /unexpected upstream content type/,
  );
  await assert.rejects(
    fetchSalmonSchedule(async () => new Response(JSON.stringify(validPayload))),
    /unexpected upstream content type/,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response(null, {
          headers: { 'content-type': 'application/json' },
        }),
    ),
    /JSON|Unexpected end/i,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response('x'.repeat(2 * 1024 * 1024 + 1), {
          headers: { 'content-type': 'application/json' },
        }),
    ),
    /payload too large/,
  );
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(Uint8Array.from([0xff, 0xfe, 0xfd]));
            },
            cancel() {
              malformedStreamCanceled = true;
            },
          }),
          { headers: { 'content-type': 'application/json' } },
        ),
    ),
    /encoded data was not valid|encoding/i,
  );
  assert.equal(malformedStreamCanceled, true);
  await assert.rejects(
    fetchSalmonSchedule(
      async () =>
        new Response(
          new ReadableStream<Uint8Array>({
            start(controller) {
              controller.enqueue(Uint8Array.from([0xff, 0xfe, 0xfd]));
            },
            cancel() {
              failedCancellationAttempted = true;
              throw new Error('cancel failed');
            },
          }),
          { headers: { 'content-type': 'application/json' } },
        ),
    ),
    /encoded data was not valid|encoding/i,
  );
  assert.equal(failedCancellationAttempted, true);
});

void test('schedule endpoint publishes a cacheable validated envelope', async () => {
  const response = await getSalmonScheduleResponse(async () =>
    Response.json(validPayload),
  );
  assert.equal(response.status, 200);
  assert.equal(
    response.headers.get('cache-control'),
    'public, max-age=60, s-maxage=3600',
  );
  assert.equal(
    response.headers.get('content-type'),
    'application/json; charset=utf-8',
  );
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  const payload = (await response.json()) as {
    schemaVersion: number;
    rotations: { weapons: unknown[] }[];
  };
  assert.equal(payload.schemaVersion, 1);
  assert.equal(payload.rotations[0]?.weapons.length, 4);
});

void test('schedule endpoint converts upstream failures into a private 503', async () => {
  const response = await getSalmonScheduleResponse(async () =>
    Response.json({ message: 'failed' }, { status: 502 }),
  );
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('retry-after'), '60');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.deepEqual(await response.json(), {
    error: 'salmon_schedule_unavailable',
  });
});

void test('public schedule GET delegates through the validated proxy', async () => {
  const originalFetch = globalThis.fetch;
  let requestCount = 0;
  globalThis.fetch = async () => {
    requestCount += 1;
    return Response.json(validPayload);
  };
  try {
    const response = await GET();
    assert.equal(response.status, 200);
    assert.equal(requestCount, 1);
    const payload = (await response.json()) as {
      schemaVersion: number;
      rotations: { stage: string }[];
    };
    assert.equal(payload.schemaVersion, 1);
    assert.equal(payload.rotations[0]?.stage, 'Sockeye Station');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

void test('schedule proxy cancels unread bodies on header rejection without exposing errors', async () => {
  const rejectedResponses: ResponseInit[] = [
    { status: 502 },
    { headers: { 'content-length': '2097153' } },
    { headers: { 'content-type': 'text/html' } },
  ];
  for (const init of rejectedResponses) {
    let canceled = false;
    const stream = new ReadableStream<Uint8Array>({
      cancel() {
        canceled = true;
        throw new Error('private upstream cancellation failure');
      },
    });
    const response = await getSalmonScheduleResponse(
      async () => new Response(stream, init),
    );
    assert.equal(canceled, true);
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), {
      error: 'salmon_schedule_unavailable',
    });
  }
});
