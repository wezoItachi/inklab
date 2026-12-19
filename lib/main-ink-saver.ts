import type { MainWeaponParameterField } from '../database/schema.ts';
import {
  clampAbilityPoints,
  getAbilityIntensity,
  getMainInkSaverMultiplier,
  representableAbilityPoints,
} from './ability-curves.ts';
import { getMainWeaponParameters } from './weapons.ts';

export {
  getAbilityIntensity,
  getMainInkSaverMultiplier,
  representableAbilityPoints,
};

const actionFields = [
  ['inkConsumptionPerShot', '射击'],
  ['inkConsumptionPerCharge', '满蓄力'],
  ['horizontalInkConsumptionPerSwing', '横挥'],
  ['verticalInkConsumptionPerSwing', '竖挥'],
  ['inkConsumptionPerSwing', '挥击'],
  ['minimumChargeInkConsumption', '最低蓄力'],
  ['middleChargeInkConsumption', '一段蓄力'],
  ['fullChargeInkConsumption', '满蓄力'],
  ['horizontalInkConsumption', '横斩'],
] as const;

export type MainInkSaverProfile = {
  key: string;
  label: string;
  baseInkCost: number;
  adjustedInkCost: number;
  baseActionsPerTank: number;
  adjustedActionsPerTank: number;
  extraActionsPerTank: number;
  firstExtraActionAp: number | null;
  nextExtraActionAp: number | null;
};

export type MainInkSaverAnalysis = {
  ap: number;
  inkUseMultiplier: number;
  reductionPercent: number;
  profiles: MainInkSaverProfile[];
};

function actionsPerTank(inkCost: number): number {
  return Math.floor((100 + Number.EPSILON) / inkCost);
}

function getVerifiedInkCost(
  fields: readonly MainWeaponParameterField[],
  key: string,
): number | null {
  const field = fields.find((candidate) => candidate.key === key);
  return field?.status === 'verified' &&
    typeof field.value === 'number' &&
    field.value > 0
    ? field.value
    : null;
}

function findActionBreakpoint(
  baseInkCost: number,
  minimumAp: number,
  minimumActions: number,
): number | null {
  return (
    representableAbilityPoints.find(
      (candidateAp) =>
        candidateAp > minimumAp &&
        actionsPerTank(baseInkCost * getMainInkSaverMultiplier(candidateAp)) >
          minimumActions,
    ) ?? null
  );
}

/** Chart samples use the same unrounded ink cost as the breakpoint calculation. */
export function sampleMainInkAction(baseInkCost: number, ap: number) {
  const adjustedInkCost =
    baseInkCost * getMainInkSaverMultiplier(clampAbilityPoints(ap));
  return {
    adjustedInkCost,
    adjustedActionsPerTank: actionsPerTank(adjustedInkCost),
  };
}

export function calculateMainInkSaverProfile(
  key: string,
  label: string,
  baseInkCost: number,
  ap: number,
): MainInkSaverProfile {
  const boundedAp = clampAbilityPoints(ap);
  const baseActionsPerTank = actionsPerTank(baseInkCost);
  const { adjustedInkCost, adjustedActionsPerTank } = sampleMainInkAction(
    baseInkCost,
    boundedAp,
  );
  return {
    key,
    label,
    baseInkCost,
    adjustedInkCost,
    baseActionsPerTank,
    adjustedActionsPerTank,
    extraActionsPerTank: adjustedActionsPerTank - baseActionsPerTank,
    firstExtraActionAp: findActionBreakpoint(
      baseInkCost,
      -1,
      baseActionsPerTank,
    ),
    nextExtraActionAp: findActionBreakpoint(
      baseInkCost,
      boundedAp,
      adjustedActionsPerTank,
    ),
  };
}

export function getMainInkSaverAnalysis(
  weaponId: string,
  ap: number,
): MainInkSaverAnalysis {
  const boundedAp = clampAbilityPoints(ap);
  const fields = getMainWeaponParameters(weaponId).parameters;
  const profiles = actionFields.flatMap(([key, label]) => {
    const baseInkCost = getVerifiedInkCost(fields, key);
    return baseInkCost === null
      ? []
      : [calculateMainInkSaverProfile(key, label, baseInkCost, boundedAp)];
  });
  const inkUseMultiplier = getMainInkSaverMultiplier(boundedAp);
  return {
    ap: boundedAp,
    inkUseMultiplier,
    reductionPercent: (1 - inkUseMultiplier) * 100,
    profiles,
  };
}
