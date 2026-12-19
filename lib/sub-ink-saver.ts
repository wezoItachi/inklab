import {
  MAX_ABILITY_POINTS,
  clampAbilityPoints,
  getSubInkSaverMultiplier,
  representableAbilityPoints,
} from './ability-curves.ts';
import type { Weapon } from './weapon-catalog.ts';

export type SubInkSaverAnalysis = {
  ap: number;
  level: 0 | 1 | 2 | 3 | 4;
  tankCapacity: number;
  multiplier: number;
  reductionPercent: number;
  baseInkCost: number;
  adjustedInkCost: number;
  baseTankPercent: number;
  adjustedTankPercent: number;
  baseUsesPerTank: number;
  adjustedUsesPerTank: number;
  extraUsesPerTank: number;
  firstExtraUseAp: number | null;
  nextExtraUseAp: number | null;
  nextUsesPerTank: number | null;
};

// At 10 AP the Autobomb costs 50.0005%. Two decimals would suggest two uses.
export const SUB_TANK_DIGITS = 3;

const largeTankWeaponIds = new Set([10, 11]);

export function getWeaponInkTankCapacity(weapon: Weapon): number {
  return largeTankWeaponIds.has(weapon.upstreamId) ? 110 : 100;
}

function usesPerTank(capacity: number, inkCost: number): number {
  return Math.floor((capacity + Number.EPSILON) / inkCost);
}

function findUseBreakpoint(
  baseInkCost: number,
  level: 0 | 1 | 2 | 3 | 4,
  capacity: number,
  minimumAp: number,
  minimumUses: number,
) {
  return (
    representableAbilityPoints.find(
      (candidateAp) =>
        candidateAp > minimumAp &&
        usesPerTank(
          capacity,
          baseInkCost * getSubInkSaverMultiplier(candidateAp, level),
        ) > minimumUses,
    ) ?? null
  );
}

export function getSubInkSaverAnalysis(
  weapon: Weapon,
  ap: number,
): SubInkSaverAnalysis | null {
  const { baseInkCost, inkSaverLevel } = weapon.sub;
  if (baseInkCost === null || inkSaverLevel === null) return null;

  const boundedAp = clampAbilityPoints(ap);
  const tankCapacity = getWeaponInkTankCapacity(weapon);
  const multiplier = getSubInkSaverMultiplier(boundedAp, inkSaverLevel);
  const adjustedInkCost = baseInkCost * multiplier;
  const baseUsesPerTank = usesPerTank(tankCapacity, baseInkCost);
  const adjustedUsesPerTank = usesPerTank(tankCapacity, adjustedInkCost);

  const nextExtraUseAp = findUseBreakpoint(
    baseInkCost,
    inkSaverLevel,
    tankCapacity,
    boundedAp,
    adjustedUsesPerTank,
  );
  return {
    ap: boundedAp,
    level: inkSaverLevel,
    tankCapacity,
    multiplier,
    reductionPercent: (1 - multiplier) * 100,
    baseInkCost,
    adjustedInkCost,
    baseTankPercent: (baseInkCost / tankCapacity) * 100,
    adjustedTankPercent: (adjustedInkCost / tankCapacity) * 100,
    baseUsesPerTank,
    adjustedUsesPerTank,
    extraUsesPerTank: adjustedUsesPerTank - baseUsesPerTank,
    firstExtraUseAp: findUseBreakpoint(
      baseInkCost,
      inkSaverLevel,
      tankCapacity,
      -1,
      baseUsesPerTank,
    ),
    nextExtraUseAp,
    nextUsesPerTank:
      nextExtraUseAp === null
        ? null
        : usesPerTank(
            tankCapacity,
            baseInkCost *
              getSubInkSaverMultiplier(nextExtraUseAp, inkSaverLevel),
          ),
  };
}

export function formatSubInkBreakpoint(result: SubInkSaverAnalysis): string {
  if (result.nextExtraUseAp !== null) {
    return (
      '下一档 ' +
      result.nextExtraUseAp +
      ' AP · ' +
      result.nextUsesPerTank +
      ' 次'
    );
  }
  if (result.firstExtraUseAp === null)
    return MAX_ABILITY_POINTS + ' AP 内无下一档';
  if (result.ap < result.firstExtraUseAp)
    return '仅采样 · ' + result.firstExtraUseAp + ' AP 可配出';
  return result.adjustedUsesPerTank + ' 次已达标 · 无下一档';
}
