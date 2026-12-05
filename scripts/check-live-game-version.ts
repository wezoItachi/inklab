import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_VERSION,
} from '../lib/data-release.ts';
import {
  auditLiveGameVersions,
  isTransientVersionFetchStatus,
  LEANNY_VERSIONS_URL,
  NINTENDO_UPDATE_HISTORY_URL,
  parseLatestLeannySnapshot,
  parseLatestNintendoVersion,
} from '../lib/game-version-monitor.ts';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
const VERSION_MONITOR_USER_AGENT =
  'INKLAB-version-monitor/0.1 (+https://github.com/wezoItachi/inklab)';

class NonRetryableVersionResponseError extends Error {}

function labelVersionFetchError(label: string, error: unknown) {
  const detail = error instanceof Error ? error.message : String(error);
  return new Error(`${label} request failed: ${detail}`, { cause: error });
}

function decodeVersionResponse(
  decoder: TextDecoder,
  value?: Uint8Array,
  stream = false,
) {
  try {
    return value ? decoder.decode(value, { stream }) : decoder.decode();
  } catch {
    throw new NonRetryableVersionResponseError(
      'version response is not valid UTF-8',
    );
  }
}

async function readBoundedText(response: Response, label: string) {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES)
    throw new NonRetryableVersionResponseError(
      `${label} response is too large`,
    );
  if (!response.body) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let result = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES)
        throw new NonRetryableVersionResponseError(
          `${label} response is too large`,
        );
      result += decodeVersionResponse(decoder, value, true);
    }
    return result + decodeVersionResponse(decoder);
  } catch (error) {
    try {
      await reader.cancel();
    } catch {
      // Preserve the original network, decoding or size error.
    }
    throw error;
  }
}

async function fetchText(url: string, label: string) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    let response: Response | undefined;
    try {
      response = await fetch(url, {
        headers: {
          accept: 'text/html, application/json;q=0.9, text/plain;q=0.8',
          'user-agent': VERSION_MONITOR_USER_AGENT,
        },
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      lastError = labelVersionFetchError(label, error);
    }
    if (response) {
      if (!response.ok) {
        const error = new Error(`${label} upstream ${response.status}`);
        if (!isTransientVersionFetchStatus(response.status)) throw error;
        lastError = error;
      } else {
        try {
          return await readBoundedText(response, label);
        } catch (error) {
          if (error instanceof NonRetryableVersionResponseError) throw error;
          lastError = labelVersionFetchError(label, error);
        }
      }
    }
    if (attempt === 0)
      await new Promise((resolve) => setTimeout(resolve, 1_000));
  }
  throw lastError;
}

try {
  const [nintendoDocument, leannyDocument] = await Promise.all([
    fetchText(NINTENDO_UPDATE_HISTORY_URL, 'Nintendo update page'),
    fetchText(LEANNY_VERSIONS_URL, 'Leanny versions index'),
  ]);
  const latestNintendoVersion = parseLatestNintendoVersion(nintendoDocument);
  const latestLeannySnapshot = parseLatestLeannySnapshot(leannyDocument);
  const failures = auditLiveGameVersions({
    compatibleClientVersion: COMPATIBLE_CLIENT_VERSION,
    latestNintendoVersion,
    dataVersion: DATA_VERSION,
    latestLeannySnapshot,
  });
  if (failures.length) throw new Error(failures.join('\n'));
  console.log(
    `实时版本兼容：Nintendo Ver. ${latestNintendoVersion}；Lean 参数快照 ${latestLeannySnapshot}；客户端热修复与参数数据集继续分开标记。`,
  );
} catch (error) {
  console.error(
    `实时游戏版本检查失败：${error instanceof Error ? error.message : String(error)}`,
  );
  process.exitCode = 1;
}
