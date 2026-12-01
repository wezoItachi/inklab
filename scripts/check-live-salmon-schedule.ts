import { auditSalmonScheduleCompatibility } from '../lib/salmon-schedule-compatibility.ts';
import { fetchSalmonSchedule } from '../app/api/salmon-schedule/route.ts';

async function checkLiveSchedule() {
  const { rotations } = await fetchSalmonSchedule();
  const {
    fixedWeaponCount,
    randomWeaponCount,
    stageCount,
    unmatchedWeapons,
    unlocalizedStages,
  } = auditSalmonScheduleCompatibility(rotations);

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
    `实时鲑鱼跑日程兼容：${rotations.length} 期轮换、${fixedWeaponCount} 个固定武器名称、${randomWeaponCount} 个随机武器标记、${stageCount} 张地图全部可识别。`,
  );
}

try {
  await checkLiveSchedule();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`实时鲑鱼跑日程兼容检查失败：${message}`);
  process.exitCode = 1;
}
