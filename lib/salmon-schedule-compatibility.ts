import { localizeSalmonStageName } from './salmon-schedule.ts';
import {
  isRandomSalmonWeaponName,
  matchSalmonWeapon,
  type SalmonRotation,
} from './salmon-run.ts';

export function auditSalmonScheduleCompatibility(
  rotations: readonly SalmonRotation[],
) {
  const weaponNames = [
    ...new Set(
      rotations.flatMap(({ weapons }) => weapons.map(({ name }) => name)),
    ),
  ];
  const randomWeaponNames = weaponNames.filter(isRandomSalmonWeaponName);
  const unmatchedWeapons = weaponNames.filter(
    (name) => !isRandomSalmonWeaponName(name) && !matchSalmonWeapon(name),
  );
  const stageNames = [...new Set(rotations.map(({ stage }) => stage))];
  const unlocalizedStages = stageNames.filter(
    (stage) => localizeSalmonStageName(stage) === stage,
  );
  return {
    fixedWeaponCount: weaponNames.length - randomWeaponNames.length,
    randomWeaponCount: randomWeaponNames.length,
    stageCount: stageNames.length,
    unmatchedWeapons,
    unlocalizedStages,
  };
}
