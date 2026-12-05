export type LiveVersionAudit = {
  compatibleClientVersion: string;
  latestNintendoVersion: string;
  dataVersion: string;
  latestLeannySnapshot: string;
};

export const NINTENDO_UPDATE_HISTORY_URL =
  'https://en-americas-support.nintendo.com/app/answers/detail/a_id/59461/';
export const LEANNY_VERSIONS_URL =
  'https://raw.githubusercontent.com/Leanny/splat3/main/versions.json';

const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const LEANNY_VERSION_PATTERN = /^\d{3,4}$/;

export function isTransientVersionFetchStatus(status: number) {
  return status === 408 || status === 425 || status === 429 || status >= 500;
}

export function toLeannyVersionCode(version: string) {
  if (!VERSION_PATTERN.test(version))
    throw new Error(`invalid game version: ${version}`);
  return version.replaceAll('.', '');
}

export function parseLatestNintendoVersion(document: string) {
  const match = document.match(
    /Latest update:[\s\S]{0,300}?Ver\.\s*(\d+\.\d+\.\d+)/i,
  );
  if (!match || !VERSION_PATTERN.test(match[1]))
    throw new Error('Nintendo update page does not expose a latest version');
  return match[1];
}

export function parseLatestLeannySnapshot(document: string) {
  let values: unknown;
  try {
    values = JSON.parse(document);
  } catch {
    throw new Error('Leanny versions index is not valid JSON');
  }
  if (
    !Array.isArray(values) ||
    values.length === 0 ||
    values.some(
      (value) =>
        typeof value !== 'string' || !LEANNY_VERSION_PATTERN.test(value),
    )
  )
    throw new Error('Leanny versions index has an unexpected schema');
  return values.reduce((latest, value) =>
    Number(value) > Number(latest) ? value : latest,
  );
}

export function auditLiveGameVersions({
  compatibleClientVersion,
  latestNintendoVersion,
  dataVersion,
  latestLeannySnapshot,
}: LiveVersionAudit) {
  const failures: string[] = [];
  if (latestNintendoVersion !== compatibleClientVersion)
    failures.push(
      `Nintendo 最新客户端为 ${latestNintendoVersion}，站内仍标记 ${compatibleClientVersion}`,
    );
  const expectedSnapshot = toLeannyVersionCode(dataVersion);
  if (latestLeannySnapshot !== expectedSnapshot)
    failures.push(
      `Lean 最新参数快照为 ${latestLeannySnapshot}，站内仍固定 ${expectedSnapshot}`,
    );
  return failures;
}
