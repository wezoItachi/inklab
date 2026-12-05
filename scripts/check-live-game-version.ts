import {
  COMPATIBLE_CLIENT_VERSION,
  DATA_VERSION,
} from '../lib/data-release.ts';
import {
  auditLiveGameVersions,
  parseLatestLeannySnapshot,
  parseLatestNintendoVersion,
} from '../lib/game-version-monitor.ts';

const NINTENDO_UPDATE_URL =
  'https://en-americas-support.nintendo.com/app/answers/detail/a_id/59461/';
const LEANNY_VERSIONS_URL =
  'https://raw.githubusercontent.com/Leanny/splat3/main/versions.json';
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024;

async function readBoundedText(response: Response, label: string) {
  const declaredLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_RESPONSE_BYTES)
    throw new Error(`${label} response is too large`);
  if (!response.body) return '';

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let result = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_RESPONSE_BYTES)
        throw new Error(`${label} response is too large`);
      result += decoder.decode(value, { stream: true });
    }
    return result + decoder.decode();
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
    try {
      const response = await fetch(url, {
        headers: { accept: 'text/html, application/json;q=0.9' },
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`${label} upstream ${response.status}`);
      return await readBoundedText(response, label);
    } catch (error) {
      lastError = error;
      if (attempt === 0)
        await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }
  throw lastError;
}

try {
  const [nintendoDocument, leannyDocument] = await Promise.all([
    fetchText(NINTENDO_UPDATE_URL, 'Nintendo update page'),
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
