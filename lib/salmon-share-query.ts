import {
  SALMON_MODEL_VERSION,
  salmonTargets,
  parseSalmonTargetHealth,
} from './salmon-pressure.ts';
import { salmonWeapons } from './salmon-run.ts';
import { DATA_VERSION } from './data-release.ts';
import {
  SALMON_ASSESSMENT_MODEL_VERSION,
  SALMON_EVENT_IDS,
} from './salmon-assessment.ts';

const SALMON_SHARE_VERSION = '1';
const MAX_SALMON_SHARE_QUERY_LENGTH = 2_048;
const SALMON_SHARE_FIELDS = ['srv', 'srd', 'srw', 'srt', 'srh'] as const;
const SALMON_EVENT_ANCHORS = new Set(
  SALMON_EVENT_IDS.map((eventId) => `salmon-event-${eventId}`),
);

export type SalmonShareState = {
  dataVersion: string;
  assessmentModelVersion: string | null;
  pressureModelVersion: string | null;
  weaponIds: readonly [string, string, string, string];
  targetId: string;
  targetHealth: number;
};

export function hasSalmonShareQuery(search: string): boolean {
  return /(?:^|[?&])sr(?:v|d|m|p|w|t|h)(?:=|&|$)/.test(search);
}

function hasOneValue(params: URLSearchParams, name: string): boolean {
  return params.getAll(name).length === 1;
}

export function parseSalmonShareQuery(
  input: string | URLSearchParams,
): SalmonShareState | null {
  const raw = typeof input === 'string' ? input : input.toString();
  if (raw.length > MAX_SALMON_SHARE_QUERY_LENGTH) return null;
  const params =
    typeof input === 'string'
      ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
      : input;
  if (!SALMON_SHARE_FIELDS.every((name) => hasOneValue(params, name)))
    return null;
  if (params.getAll('srm').length > 1) return null;
  if (params.getAll('srp').length > 1) return null;
  if (params.get('srv') !== SALMON_SHARE_VERSION) return null;
  const dataVersion = params.get('srd') ?? '';
  if (!/^\d+\.\d+\.\d+$/.test(dataVersion)) return null;
  const assessmentModelVersion = params.get('srm');
  if (
    assessmentModelVersion !== null &&
    !/^[a-z0-9][a-z0-9.-]{0,31}$/i.test(assessmentModelVersion)
  )
    return null;
  const pressureModelVersion = params.get('srp');
  if (
    pressureModelVersion !== null &&
    !/^[a-z0-9][a-z0-9.-]{0,31}$/i.test(pressureModelVersion)
  )
    return null;
  const weaponIds = params.get('srw')?.split('.') ?? [];
  if (
    weaponIds.length !== 4 ||
    weaponIds.some((id) => !salmonWeapons.some((weapon) => weapon.id === id))
  )
    return null;
  const targetId = params.get('srt') ?? '';
  if (!salmonTargets.some((target) => target.id === targetId)) return null;
  const targetHealth = parseSalmonTargetHealth(params.get('srh') ?? '');
  if (targetHealth.value === null || targetHealth.message !== null) return null;
  return {
    dataVersion,
    assessmentModelVersion,
    pressureModelVersion,
    weaponIds: weaponIds as [string, string, string, string],
    targetId,
    targetHealth: targetHealth.value,
  };
}

export function buildSalmonShareUrl(
  currentUrl: string,
  state: SalmonShareState,
): string {
  const current = new URL(currentUrl);
  const url = new URL(current.pathname, current.origin);
  url.searchParams.set('srv', SALMON_SHARE_VERSION);
  url.searchParams.set('srd', state.dataVersion || DATA_VERSION);
  url.searchParams.set(
    'srm',
    state.assessmentModelVersion || SALMON_ASSESSMENT_MODEL_VERSION,
  );
  url.searchParams.set(
    'srp',
    state.pressureModelVersion || SALMON_MODEL_VERSION,
  );
  url.searchParams.set('srw', state.weaponIds.join('.'));
  url.searchParams.set('srt', state.targetId);
  url.searchParams.set('srh', String(state.targetHealth));
  const currentAnchor = current.hash.slice(1);
  url.hash = SALMON_EVENT_ANCHORS.has(currentAnchor) ? currentAnchor : 'salmon';
  return url.toString();
}
