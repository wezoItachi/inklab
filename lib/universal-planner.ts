import { abilities } from './abilities.ts';
import { getAbilityCurveDefinition } from './ability-curves.ts';
import {
  getSystemRecommendations,
  summarizeRecommendationAp,
} from './system-recommendations.ts';
import type { Weapon } from './weapon-catalog.ts';
import { hasReviewedWeaponRole } from './weapon-display.ts';

export type PlannerGoal = 'shared-slots' | 'main-conflict' | 'verified-first';
export type UniversalRecommendationBasis = '逐武器定位已复核' | '仅武器族回退';

export const UNIVERSAL_PLANNER_MODEL_VERSION = 'planner-2026-12-06.1';

export type UniversalPlannerViewState = {
  selectedIds: string[];
  goal: PlannerGoal;
  selectedPartId: UniversalGearCandidate['partId'] | null;
};

export type RestoredUniversalPlannerState = {
  state: UniversalPlannerViewState;
  dataVersion: string;
  modelVersion: string | null;
};

export const LOCAL_UNIVERSAL_PLANNER_KEY = 'inklab:universal-planner-state:v1';

const plannerGoals: readonly PlannerGoal[] = [
  'shared-slots',
  'main-conflict',
  'verified-first',
];
const plannerPartIds: readonly NonNullable<
  UniversalPlannerViewState['selectedPartId']
>[] = ['head', 'clothes', 'shoes'];

export function encodeUniversalPlannerState(
  state: UniversalPlannerViewState,
  dataVersion: string,
  modelVersion: string | null = UNIVERSAL_PLANNER_MODEL_VERSION,
) {
  return JSON.stringify({
    schema: 1,
    dataVersion,
    ...(modelVersion ? { modelVersion } : {}),
    ...state,
  });
}

export function encodeUniversalPlannerViewKey(
  state: UniversalPlannerViewState,
): string {
  return [
    state.selectedIds.join(','),
    state.goal,
    state.selectedPartId ?? 'auto',
  ].join('|');
}

export function getPersistedUniversalPlannerModelVersion({
  restoredSource,
  restoredModelVersion,
  restoredStateKey,
  currentStateKey,
  currentModelVersion,
}: {
  restoredSource: 'link' | 'browser' | null;
  restoredModelVersion: string | null;
  restoredStateKey: string | null;
  currentStateKey: string;
  currentModelVersion: string;
}): string | null {
  return restoredSource === 'browser' && restoredStateKey === currentStateKey
    ? restoredModelVersion
    : currentModelVersion;
}

export function restoreUniversalPlannerState(
  raw: string | null,
  validWeaponIds: ReadonlySet<string>,
  dataVersion: string,
): UniversalPlannerViewState | null {
  return (
    restoreUniversalPlannerStateSnapshot(raw, validWeaponIds, dataVersion)
      ?.state ?? null
  );
}

export function restoreUniversalPlannerStateSnapshot(
  raw: string | null,
  validWeaponIds: ReadonlySet<string>,
  dataVersion: string,
): RestoredUniversalPlannerState | null {
  if (!raw || raw.length > 4096) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (candidate['schema'] !== 1 || candidate['dataVersion'] !== dataVersion)
    return null;
  if (
    candidate['modelVersion'] !== undefined &&
    (typeof candidate['modelVersion'] !== 'string' ||
      !/^[a-z0-9][a-z0-9.-]{0,31}$/i.test(candidate['modelVersion']))
  )
    return null;
  if (
    !Array.isArray(candidate['selectedIds']) ||
    candidate['selectedIds'].length < 2 ||
    candidate['selectedIds'].length > 5 ||
    candidate['selectedIds'].some(
      (id): boolean => typeof id !== 'string' || !validWeaponIds.has(id),
    ) ||
    new Set(candidate['selectedIds']).size !== candidate['selectedIds'].length
  )
    return null;
  if (
    typeof candidate['goal'] !== 'string' ||
    !plannerGoals.includes(candidate['goal'] as PlannerGoal)
  )
    return null;
  if (
    candidate['selectedPartId'] !== null &&
    (typeof candidate['selectedPartId'] !== 'string' ||
      !plannerPartIds.includes(
        candidate['selectedPartId'] as (typeof plannerPartIds)[number],
      ))
  )
    return null;
  return {
    state: {
      selectedIds: [...candidate['selectedIds']] as string[],
      goal: candidate['goal'] as PlannerGoal,
      selectedPartId: candidate['selectedPartId'] as
        | (typeof plannerPartIds)[number]
        | null,
    },
    dataVersion,
    modelVersion:
      typeof candidate['modelVersion'] === 'string'
        ? candidate['modelVersion']
        : null,
  };
}

export const DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS = [
  'shooter-quickmiddle-cstm01',
  'shooter-normalt',
  'main-11',
] as const;

export const createDefaultUniversalPlannerViewState =
  (): UniversalPlannerViewState => ({
    selectedIds: [...DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS],
    goal: 'shared-slots',
    selectedPartId: null,
  });

export function isDefaultUniversalPlannerViewState(
  state: UniversalPlannerViewState,
) {
  return (
    state.goal === 'shared-slots' &&
    state.selectedPartId === null &&
    state.selectedIds.length === DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS.length &&
    state.selectedIds.every(
      (id, index) => id === DEFAULT_UNIVERSAL_PLANNER_WEAPON_IDS[index],
    )
  );
}

export type UniversalGearCandidate = {
  partId: 'head' | 'clothes' | 'shoes';
  partLabel: '头部' | '服装' | '鞋子';
  sharedSubAbilityIds: string[];
  mainAbilityIds: string[];
  mainAbilityNames: string[];
  commonMainAbilityId: string | null;
  commonSlotCount: number;
  verifiedCommonSlotCount: number;
  compatibilityPercent: number;
};

export type UniversalGearPlan = {
  selectedCount: number;
  goal: PlannerGoal;
  candidate: UniversalGearCandidate | null;
  candidates: UniversalGearCandidate[];
  weaponRequirements: Array<{
    weaponId: string;
    weaponName: string;
    recommendationBasis: UniversalRecommendationBasis;
    mainAbilityId: string;
    mainAbilityName: string;
    allocation: Array<{
      abilityId: string;
      abilityName: string;
      ap: number;
    }>;
  }>;
};

const partDefinitions = [
  { partId: 'head', partLabel: '头部', mainIndex: 0, subIndexes: [1, 2, 3] },
  {
    partId: 'clothes',
    partLabel: '服装',
    mainIndex: 4,
    subIndexes: [5, 6, 7],
  },
  {
    partId: 'shoes',
    partLabel: '鞋子',
    mainIndex: 8,
    subIndexes: [9, 10, 11],
  },
] as const;

const abilityName = (id: string) =>
  abilities.find((ability) => ability.id === id)?.short ?? id;

function sharedSubAbilities(
  slotGroups: readonly (readonly string[])[],
): string[] {
  if (slotGroups.length === 0) return [];
  const firstCounts = new Map<string, number>();
  for (const id of slotGroups[0]) {
    firstCounts.set(id, (firstCounts.get(id) ?? 0) + 1);
  }
  return [...firstCounts.entries()].flatMap(([id, firstCount]) => {
    const sharedCount = Math.min(
      firstCount,
      ...slotGroups
        .slice(1)
        .map((group) => group.filter((candidate) => candidate === id).length),
    );
    return Array.from({ length: sharedCount }, () => id);
  });
}

function scoreCandidate(candidate: UniversalGearCandidate, goal: PlannerGoal) {
  if (goal === 'main-conflict') {
    return (
      (4 - candidate.mainAbilityIds.length) * 100 +
      candidate.commonSlotCount * 10 +
      candidate.verifiedCommonSlotCount
    );
  }
  if (goal === 'verified-first') {
    return (
      candidate.verifiedCommonSlotCount * 100 +
      candidate.commonSlotCount * 10 -
      candidate.mainAbilityIds.length
    );
  }
  return candidate.commonSlotCount * 100 - candidate.mainAbilityIds.length * 10;
}

export function buildUniversalGearPlan(
  selectedWeapons: readonly Weapon[],
  goal: PlannerGoal,
  selectedPartId?: UniversalGearCandidate['partId'] | null,
): UniversalGearPlan {
  if (selectedWeapons.length < 2) {
    return {
      selectedCount: selectedWeapons.length,
      goal,
      candidate: null,
      candidates: [],
      weaponRequirements: [],
    };
  }

  const recommendations = selectedWeapons.map((weapon) => ({
    weapon,
    slots: getSystemRecommendations(weapon)[0].slots,
  }));
  const candidates = partDefinitions.map((part): UniversalGearCandidate => {
    const mainAbilityIds = [
      ...new Set(recommendations.map(({ slots }) => slots[part.mainIndex][0])),
    ];
    const sharedSubAbilityIds = sharedSubAbilities(
      recommendations.map(({ slots }) =>
        part.subIndexes.map((index) => slots[index][0]),
      ),
    );
    const commonMainAbilityId =
      mainAbilityIds.length === 1 ? mainAbilityIds[0] : null;
    const commonIds = [
      ...(commonMainAbilityId ? [commonMainAbilityId] : []),
      ...sharedSubAbilityIds,
    ];
    const commonSlotCount = commonIds.length;
    const verifiedCommonSlotCount = commonIds.filter(
      (id) => getAbilityCurveDefinition(id).status === 'verified',
    ).length;
    return {
      partId: part.partId,
      partLabel: part.partLabel,
      sharedSubAbilityIds,
      mainAbilityIds,
      mainAbilityNames: mainAbilityIds.map(abilityName),
      commonMainAbilityId,
      commonSlotCount,
      verifiedCommonSlotCount,
      compatibilityPercent: Math.round((commonSlotCount / 4) * 100),
    };
  });
  const recommendedCandidate = [...candidates].sort(
    (left, right) => scoreCandidate(right, goal) - scoreCandidate(left, goal),
  )[0];
  const candidate =
    candidates.find(({ partId }) => partId === selectedPartId) ??
    recommendedCandidate;
  const part = partDefinitions.find(
    ({ partId }) => partId === candidate.partId,
  );
  if (!part) throw new Error(`未登记的装备部位：${candidate.partId}`);
  const weaponRequirements = recommendations.map(
    ({ weapon, slots }): UniversalGearPlan['weaponRequirements'][number] => ({
      weaponId: weapon.id,
      weaponName: weapon.name,
      recommendationBasis: hasReviewedWeaponRole(weapon)
        ? '逐武器定位已复核'
        : '仅武器族回退',
      mainAbilityId: slots[part.mainIndex][0],
      mainAbilityName: abilityName(slots[part.mainIndex][0]),
      allocation: summarizeRecommendationAp(slots).map(({ abilityId, ap }) => ({
        abilityId,
        abilityName: abilityName(abilityId),
        ap,
      })),
    }),
  );

  return {
    selectedCount: selectedWeapons.length,
    goal,
    candidate,
    candidates,
    weaponRequirements,
  };
}
