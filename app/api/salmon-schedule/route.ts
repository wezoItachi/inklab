import {
  createSalmonScheduleEnvelope,
  parseSalmonRotations,
  SALMON_SCHEDULE_SOURCE_URL,
} from '../../../lib/salmon-schedule.ts';

const UPSTREAM_TIMEOUT_MS = 8_000;
const MAX_UPSTREAM_BYTES = 2 * 1024 * 1024;
export const SALMON_SCHEDULE_USER_AGENT =
  'INKLAB/0.1 (+https://github.com/wezoItachi/inklab)';

const cacheHeaders = {
  'Cache-Control': 'public, max-age=60, s-maxage=3600',
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

type ScheduleRequestInit = RequestInit & {
  cf?: {
    cacheTtlByStatus: Readonly<Record<string, number>>;
  };
};

type ScheduleFetcher = (
  input: string | URL | Request,
  init?: ScheduleRequestInit,
) => Promise<Response>;

async function readBoundedResponseText(response: Response) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_UPSTREAM_BYTES)
        throw new Error('upstream payload too large');
      body += decoder.decode(value, { stream: true });
    }
    return body + decoder.decode();
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Preserve the validation error if canceling a broken stream also fails.
    }
    throw error;
  }
}

function rejectUpstream(response: Response, message: string): never {
  // Do not wait for a rejected upstream to finish streaming or canceling.
  void response.body?.cancel().catch(() => {
    // Preserve the validation error even if cleanup fails.
  });
  throw new Error(message);
}

export async function fetchSalmonSchedule(fetcher: ScheduleFetcher = fetch) {
  const response = await fetcher(SALMON_SCHEDULE_SOURCE_URL, {
    headers: {
      Accept: 'application/json',
      'User-Agent': SALMON_SCHEDULE_USER_AGENT,
    },
    redirect: 'error',
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    cf: {
      cacheTtlByStatus: { '200': 3600, '100-199': -1, '201-999': -1 },
    },
  });
  if (response.status !== 200)
    rejectUpstream(response, `upstream ${response.status}`);
  const declaredSize = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredSize) && declaredSize > MAX_UPSTREAM_BYTES)
    rejectUpstream(response, 'upstream payload too large');
  const contentType = response.headers.get('content-type');
  if (
    !contentType ||
    !/^application\/(?:[\w.+-]+\+)?json(?:\s*;|$)/i.test(contentType)
  )
    rejectUpstream(response, 'unexpected upstream content type');
  const body = await readBoundedResponseText(response);
  const rotations = parseSalmonRotations(JSON.parse(body));
  if (!rotations.length) throw new Error('invalid upstream schedule');
  return createSalmonScheduleEnvelope(rotations);
}

export async function getSalmonScheduleResponse(
  fetcher: ScheduleFetcher = fetch,
) {
  try {
    return Response.json(await fetchSalmonSchedule(fetcher), {
      headers: cacheHeaders,
    });
  } catch {
    return Response.json(
      { error: 'salmon_schedule_unavailable' },
      {
        status: 503,
        headers: {
          'Cache-Control': 'no-store',
          'Content-Type': 'application/json; charset=utf-8',
          'Retry-After': '60',
          'X-Content-Type-Options': 'nosniff',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      },
    );
  }
}

export async function GET() {
  return getSalmonScheduleResponse();
}
