import { DATA_VERSION } from './data-release.ts';
import {
  UNIVERSAL_PLANNER_MODEL_VERSION,
  type PlannerGoal,
  type UniversalPlannerViewState,
} from './universal-planner.ts';

const PLANNER_SHARE_VERSION = '1';
const MAX_PLANNER_SHARE_QUERY_LENGTH = 2_048;
const PLANNER_SHARE_FIELDS = ['upv', 'upd', 'upw', 'upg', 'upp'] as const;
const PLANNER_SHARE_DETECTION_FIELDS = [
  ...PLANNER_SHARE_FIELDS,
  'upm',
] as const;
const plannerGoals: readonly PlannerGoal[] = [
  'shared-slots',
  'main-conflict',
  'verified-first',
];
const plannerParts = ['head', 'clothes', 'shoes', 'auto'] as const;

export type SharedUniversalPlannerState = UniversalPlannerViewState & {
  dataVersion: string;
  modelVersion: string | null;
};

export type UniversalPlannerShareInput = {
  shared: SharedUniversalPlannerState | null;
  hasShare: boolean;
  invalid: boolean;
};

export function hasUniversalPlannerShareQuery(search: string): boolean {
  if (search.length > MAX_PLANNER_SHARE_QUERY_LENGTH)
    return /(?:^|[?&])up(?:v|d|m|w|g|p)(?:=|&|$)/.test(search);
  const params = new URLSearchParams(
    search.startsWith('?') ? search.slice(1) : search,
  );
  return PLANNER_SHARE_DETECTION_FIELDS.some((field) => params.has(field));
}

export function parseUniversalPlannerShareQuery(
  input: string | URLSearchParams,
  validWeaponIds: ReadonlySet<string>,
): SharedUniversalPlannerState | null {
  const raw = typeof input === 'string' ? input : input.toString();
  if (raw.length > MAX_PLANNER_SHARE_QUERY_LENGTH) return null;
  const params =
    typeof input === 'string'
      ? new URLSearchParams(input.startsWith('?') ? input.slice(1) : input)
      : input;
  if (!PLANNER_SHARE_FIELDS.every((field) => params.getAll(field).length === 1))
    return null;
  if (params.getAll('upm').length > 1) return null;
  if (params.get('upv') !== PLANNER_SHARE_VERSION) return null;
  const dataVersion = params.get('upd') ?? '';
  if (!/^\d+\.\d+\.\d+$/.test(dataVersion)) return null;
  const modelVersion = params.get('upm');
  if (
    modelVersion !== null &&
    !/^[a-z0-9][a-z0-9.-]{0,31}$/i.test(modelVersion)
  )
    return null;
  const selectedIds = params.get('upw')?.split('.') ?? [];
  if (
    selectedIds.length < 2 ||
    selectedIds.length > 5 ||
    new Set(selectedIds).size !== selectedIds.length ||
    selectedIds.some((id) => !validWeaponIds.has(id))
  )
    return null;
  const goal = params.get('upg');
  if (!goal || !plannerGoals.includes(goal as PlannerGoal)) return null;
  const part = params.get('upp');
  if (!part || !plannerParts.includes(part as (typeof plannerParts)[number]))
    return null;
  return {
    dataVersion,
    modelVersion,
    selectedIds,
    goal: goal as PlannerGoal,
    selectedPartId:
      part === 'auto'
        ? null
        : (part as NonNullable<UniversalPlannerViewState['selectedPartId']>),
  };
}

export function resolveUniversalPlannerShareInput({
  search,
  validWeaponIds,
  conflictsWithLoadout,
}: {
  search: string;
  validWeaponIds: ReadonlySet<string>;
  conflictsWithLoadout: boolean;
}): UniversalPlannerShareInput {
  const hasShare = hasUniversalPlannerShareQuery(search);
  if (!hasShare) return { shared: null, hasShare: false, invalid: false };
  const shared = parseUniversalPlannerShareQuery(search, validWeaponIds);
  if (!shared || conflictsWithLoadout)
    return { shared: null, hasShare: true, invalid: true };
  return { shared, hasShare: true, invalid: false };
}

export function buildUniversalPlannerShareUrl(
  currentUrl: string,
  state: UniversalPlannerViewState,
): string {
  const current = new URL(currentUrl);
  const url = new URL(current.pathname, current.origin);
  url.searchParams.set('upv', PLANNER_SHARE_VERSION);
  url.searchParams.set('upd', DATA_VERSION);
  url.searchParams.set('upm', UNIVERSAL_PLANNER_MODEL_VERSION);
  url.searchParams.set('upw', state.selectedIds.join('.'));
  url.searchParams.set('upg', state.goal);
  url.searchParams.set('upp', state.selectedPartId ?? 'auto');
  url.hash = 'lab';
  return url.toString();
}
