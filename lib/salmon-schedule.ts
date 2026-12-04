import type { SalmonRotation } from './salmon-run.ts';

export const SALMON_SCHEDULE_SOURCE_URL =
  'https://splatoon3.ink/data/schedules.json';
export const SALMON_SCHEDULE_CACHE_KEY = 'inklab:salmon-schedule:v1';

const MAX_ROTATIONS = 32;
const MAX_TEXT_LENGTH = 120;
const MAX_DATE_LENGTH = 64;
const MAX_CACHE_TEXT_LENGTH = 128 * 1024;
const ISO_DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

function parseBoundedText(value: unknown, maxLength = MAX_TEXT_LENGTH) {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.length <= maxLength && !/[\p{Cc}\p{Cf}]/u.test(text)
    ? text
    : null;
}

function isValidDateText(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_DATE_LENGTH) return false;
  const parts = ISO_DATE_TIME_PATTERN.exec(value);
  if (!parts) return false;
  const [year, month, day, hour, minute, second] = parts
    .slice(1, 7)
    .map(Number);
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return (
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= daysInMonth &&
    hour <= 23 &&
    minute <= 59 &&
    second <= 59 &&
    Number.isFinite(Date.parse(value))
  );
}

const salmonStageNames: Readonly<Record<string, string>> = {
  'Barnacle & Dime': '塔拉波特购物公园',
  'Bonerattle Arena': '鲑鱼心脏斗技场',
  'Eeltail Alley': '鳗鲶区',
  'Gone Fission Hydroplant': '麦年海洋发电所',
  'Grand Splatlands Bowl': '蛮颓大巨蛋',
  'Inkblot Art Academy': '海女美术大学',
  "Jammin' Salmon Junction": '生筋子系统交流道遗址',
  "Marooner's Bay": '漂浮落难船',
  'Multiple Sites': '各地同时发生',
  'Salmonid Smokeyard': '时不知鲑烟熏工房',
  'Sockeye Station': '新卷堡',
  'Spawning Grounds': '鲑坝',
  "Um'ami Ruins": '鱼露遗迹',
  'Undertow Spillway': '竹蛏疏洪道',
  'Wahoo World': '醋饭海洋世界',
};

export type SalmonScheduleEnvelope = {
  schemaVersion: 1;
  source: 'splatoon3.ink';
  sourceUrl: typeof SALMON_SCHEDULE_SOURCE_URL;
  fetchedAt: string;
  rotations: SalmonRotation[];
};

export type SalmonScheduleStatus =
  | 'loading'
  | 'refreshing'
  | 'live'
  | 'cached'
  | 'error';

type ScheduleStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function localizeSalmonStageName(name: string) {
  return salmonStageNames[name] ?? name;
}

export function getSalmonScheduleRefreshDelay(
  endTime: string,
  now = Date.now(),
) {
  const end = Date.parse(endTime);
  if (!Number.isFinite(end)) return 5 * 60 * 1000;
  return Math.min(Math.max(end - now + 5_000, 1_000), 2_147_483_647);
}

export function isSalmonScheduleExpired(endTime: string, now = Date.now()) {
  const end = Date.parse(endTime);
  return !Number.isFinite(end) || end <= now;
}

export function isSalmonScheduleUpcoming(startTime: string, now = Date.now()) {
  const start = Date.parse(startTime);
  return Number.isFinite(start) && start > now;
}

export function getSalmonRotationOptions(
  rotations: readonly SalmonRotation[],
  now = Date.now(),
): readonly SalmonRotation[] {
  const seenStarts = new Set<string>();
  return rotations
    .filter(({ startTime, endTime }) => {
      const end = Date.parse(endTime);
      if (!Number.isFinite(end) || end <= now || seenStarts.has(startTime))
        return false;
      seenStarts.add(startTime);
      return true;
    })
    .sort(
      (left, right) => Date.parse(left.startTime) - Date.parse(right.startTime),
    );
}

export function getSalmonRotationTimingLabel(
  rotation: SalmonRotation,
  rotations: readonly SalmonRotation[],
  now = Date.now(),
) {
  if (!isSalmonScheduleUpcoming(rotation.startTime, now)) return '当期轮换';
  const firstUpcoming = getSalmonRotationOptions(rotations, now).find(
    ({ startTime }) => isSalmonScheduleUpcoming(startTime, now),
  );
  return rotation.startTime === firstUpcoming?.startTime
    ? '下期轮换'
    : '后续轮换';
}

export function getSalmonScheduleBoundaryTime(
  rotation: Pick<SalmonRotation, 'startTime' | 'endTime'>,
  now = Date.now(),
) {
  return isSalmonScheduleUpcoming(rotation.startTime, now)
    ? rotation.startTime
    : rotation.endTime;
}

export function shouldRefreshSalmonSchedule(
  status: SalmonScheduleStatus,
  boundaryTime: string | null,
  now = Date.now(),
) {
  if (status === 'loading' || status === 'refreshing') return false;
  return (
    status !== 'live' ||
    !boundaryTime ||
    isSalmonScheduleExpired(boundaryTime, now)
  );
}

export function parseSalmonRotations(payload: unknown): SalmonRotation[] {
  const root = payload as { data?: unknown };
  const body = (
    root &&
    typeof root === 'object' &&
    root.data &&
    typeof root.data === 'object'
      ? root.data
      : payload
  ) as { coopGroupingSchedule?: { regularSchedules?: { nodes?: unknown[] } } };
  const nodes = body?.coopGroupingSchedule?.regularSchedules?.nodes;
  if (!Array.isArray(nodes) || nodes.length > MAX_ROTATIONS) return [];
  return nodes.flatMap((node) => {
    if (!node || typeof node !== 'object') return [];
    const value = node as {
      startTime?: unknown;
      endTime?: unknown;
      setting?: { coopStage?: { name?: unknown }; weapons?: unknown[] };
    };
    const setting = value.setting;
    if (
      !isValidDateText(value.startTime) ||
      !isValidDateText(value.endTime) ||
      Date.parse(value.startTime) >= Date.parse(value.endTime) ||
      !setting ||
      !Array.isArray(setting.weapons) ||
      setting.weapons.length !== 4
    )
      return [];
    const stage = parseBoundedText(setting.coopStage?.name);
    if (!stage) return [];
    const parsedWeapons = setting.weapons.flatMap((weapon) => {
      if (!weapon || typeof weapon !== 'object') return [];
      const candidate = weapon as {
        __splatoon3ink_id?: unknown;
        id?: unknown;
        name?: unknown;
      };
      const name = parseBoundedText(candidate.name);
      if (!name) return [];
      const rawId = candidate.__splatoon3ink_id ?? candidate.id;
      const id = parseBoundedText(
        (typeof rawId === 'string' || typeof rawId === 'number') &&
          String(rawId).trim()
          ? String(rawId)
          : name,
      );
      if (!id) return [];
      return [{ id, name }];
    });
    if (parsedWeapons.length !== setting.weapons.length) return [];
    return [
      {
        stage,
        startTime: value.startTime,
        endTime: value.endTime,
        weapons: parsedWeapons,
      },
    ];
  });
}

function parseRotation(value: unknown): SalmonRotation | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as {
    stage?: unknown;
    startTime?: unknown;
    endTime?: unknown;
    weapons?: unknown;
  };
  if (
    !isValidDateText(candidate.startTime) ||
    !isValidDateText(candidate.endTime) ||
    Date.parse(candidate.startTime) >= Date.parse(candidate.endTime) ||
    !Array.isArray(candidate.weapons)
  )
    return null;
  const stage = parseBoundedText(candidate.stage);
  if (!stage) return null;
  const weapons = candidate.weapons.flatMap((weapon) => {
    if (!weapon || typeof weapon !== 'object') return [];
    const item = weapon as { id?: unknown; name?: unknown };
    const id = parseBoundedText(item.id);
    const name = parseBoundedText(item.name);
    return id && name ? [{ id, name }] : [];
  });
  if (weapons.length !== 4 || weapons.length !== candidate.weapons.length)
    return null;
  return {
    stage,
    startTime: candidate.startTime,
    endTime: candidate.endTime,
    weapons,
  };
}

export function createSalmonScheduleEnvelope(
  rotations: SalmonRotation[],
  fetchedAt = new Date().toISOString(),
): SalmonScheduleEnvelope {
  return {
    schemaVersion: 1,
    source: 'splatoon3.ink',
    sourceUrl: SALMON_SCHEDULE_SOURCE_URL,
    fetchedAt,
    rotations,
  };
}

export function parseSalmonScheduleEnvelope(
  payload: unknown,
): SalmonScheduleEnvelope | null {
  if (!payload || typeof payload !== 'object') return null;
  const candidate = payload as Partial<SalmonScheduleEnvelope>;
  if (
    candidate.schemaVersion !== 1 ||
    candidate.source !== 'splatoon3.ink' ||
    candidate.sourceUrl !== SALMON_SCHEDULE_SOURCE_URL ||
    !isValidDateText(candidate.fetchedAt) ||
    !Array.isArray(candidate.rotations) ||
    candidate.rotations.length > MAX_ROTATIONS
  )
    return null;
  const rotations = candidate.rotations.flatMap((item) => {
    const parsed = parseRotation(item);
    return parsed ? [parsed] : [];
  });
  if (!rotations.length || rotations.length !== candidate.rotations.length)
    return null;
  return {
    schemaVersion: 1,
    source: 'splatoon3.ink',
    sourceUrl: SALMON_SCHEDULE_SOURCE_URL,
    fetchedAt: candidate.fetchedAt,
    rotations,
  };
}

export function readSalmonScheduleCache(
  storage: ScheduleStorage,
): SalmonScheduleEnvelope | null {
  try {
    const value = storage.getItem(SALMON_SCHEDULE_CACHE_KEY);
    return value && value.length <= MAX_CACHE_TEXT_LENGTH
      ? parseSalmonScheduleEnvelope(JSON.parse(value))
      : null;
  } catch {
    return null;
  }
}

export function writeSalmonScheduleCache(
  storage: ScheduleStorage,
  envelope: SalmonScheduleEnvelope,
) {
  try {
    storage.setItem(SALMON_SCHEDULE_CACHE_KEY, JSON.stringify(envelope));
    return true;
  } catch {
    return false;
  }
}
