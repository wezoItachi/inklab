import { localizeSalmonStageName } from '../lib/salmon-schedule.ts';
import { matchSalmonWeapon } from '../lib/salmon-run.ts';
import { fetchSalmonSchedule } from '../app/api/salmon-schedule/route.ts';

const { rotations } = await fetchSalmonSchedule();

const weaponNames = [
  ...new Set(
    rotations.flatMap(({ weapons }) => weapons.map(({ name }) => name)),
  ),
];
const unmatchedWeapons = weaponNames.filter((name) => !matchSalmonWeapon(name));
const stageNames = [...new Set(rotations.map(({ stage }) => stage))];
const unlocalizedStages = stageNames.filter(
  (stage) => localizeSalmonStageName(stage) === stage,
);

const failures = [
  ...(unmatchedWeapons.length
    ? [`未识别武器：${unmatchedWeapons.join('、')}`]
    : []),
  ...(unlocalizedStages.length
    ? [`未登记地图简中名：${unlocalizedStages.join('、')}`]
    : []),
];
if (failures.length) throw new Error(failures.join('\n'));

console.log(
  `实时鲑鱼跑日程兼容：${rotations.length} 期轮换、${weaponNames.length} 个武器名称、${stageNames.length} 张地图全部可识别。`,
);
