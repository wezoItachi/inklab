import {
  assessSalmonComposition,
  assessSalmonEvents,
  getSalmonEventPreflight,
  SALMON_ASSESSMENT_MODEL_VERSION,
} from '../lib/salmon-assessment.ts';
import { DATA_VERSION } from '../lib/data-release.ts';
import { getSalmonActionProfileBlock } from '../lib/salmon-action-profile-blocks.ts';
import {
  getSalmonWeaponPerformance,
  salmonTargets,
} from '../lib/salmon-pressure.ts';
import { buildSalmonExperimentSummary } from '../lib/salmon-share.ts';
import { auditSalmonScheduleCompatibility } from '../lib/salmon-schedule-compatibility.ts';
import { localizeSalmonStageName } from '../lib/salmon-schedule.ts';
import { fetchSalmonScheduleWithSingleRetry } from '../lib/salmon-schedule-monitor.ts';
import {
  getSalmonTaskCoverage,
  isRandomSalmonWeaponName,
  matchSalmonWeapon,
} from '../lib/salmon-run.ts';
import { fetchSalmonSchedule } from '../app/api/salmon-schedule/route.ts';

async function checkLiveSchedule() {
  const pressureTarget = salmonTargets.find(({ id }) => id === 'rush-goldie');
  if (!pressureTarget)
    throw new Error('联网班表检查缺少默认的狂潮金鲑鱼目标。');
  const { rotations } = await fetchSalmonScheduleWithSingleRetry(
    () => fetchSalmonSchedule(),
    undefined,
    (error) =>
      console.warn(
        `实时班表首次请求遇到临时故障，1 秒后重试：${
          error instanceof Error ? error.message : String(error)
        }`,
      ),
  );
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

  let assessedRotations = 0;
  for (const rotation of rotations) {
    if (rotation.weapons.some(({ name }) => isRandomSalmonWeaponName(name)))
      continue;
    const weapons = rotation.weapons.map(({ name }) => matchSalmonWeapon(name));
    if (weapons.some((weapon) => !weapon))
      throw new Error(`轮换 ${rotation.startTime} 无法建立完整四武器分析。`);
    const fixedWeapons = weapons.filter((weapon) => weapon !== undefined);
    if (fixedWeapons.length !== 4)
      throw new Error(`轮换 ${rotation.startTime} 不是四武器固定编成。`);
    const events = assessSalmonEvents(fixedWeapons);
    const preflight = getSalmonEventPreflight(events);
    const taskCoverage = getSalmonTaskCoverage(fixedWeapons);
    const blockedWeapons = fixedWeapons.flatMap((weapon, index) => {
      if (getSalmonWeaponPerformance(weapon.id)) return [];
      return [
        {
          slot: index + 1,
          name: weapon.name,
          reason:
            getSalmonActionProfileBlock(weapon.name)?.label ??
            '完整动作周期待核验',
        },
      ];
    });
    const summary = buildSalmonExperimentSummary({
      dataVersion: DATA_VERSION,
      weapons: fixedWeapons,
      composition: assessSalmonComposition(fixedWeapons),
      events,
      preflight,
      taskCoverage,
      pressureTarget: {
        name: pressureTarget.name,
        category: pressureTarget.category,
        health: pressureTarget.health,
        referenceHealth: pressureTarget.health,
        healthExpression: pressureTarget.healthExpression,
        note: pressureTarget.note,
        readyWeapons: fixedWeapons.length - blockedWeapons.length,
        blockedWeapons,
      },
      rotationContext: {
        timingLabel: '联网核对',
        stage: localizeSalmonStageName(rotation.stage),
        startTime: rotation.startTime,
        endTime: rotation.endTime,
        compositionMatches: true,
        hasRandomWeapons: false,
      },
    });
    const summaryLines = summary.split('\n');
    const missingEventLines = events.filter(
      ({ name, label }) =>
        !summaryLines.some(
          (item) =>
            item.startsWith(`- ${name}`) && item.includes(`：${label} ·`),
        ),
    );
    const missingTaskLines = taskCoverage.filter(
      ({ label }) =>
        !summaryLines.some((item) => item.startsWith(`- ${label}：`)),
    );
    if (
      events.length !== 8 ||
      preflight.length !== 3 ||
      taskCoverage.length !== 5 ||
      missingEventLines.length > 0 ||
      missingTaskLines.length > 0 ||
      !summary.includes('黑夜特殊事件：') ||
      !summary.includes(`评价规则：${SALMON_ASSESSMENT_MODEL_VERSION}`) ||
      !summary.includes(`目标边界：${pressureTarget.note}`) ||
      blockedWeapons.some(
        ({ slot, name, reason }) =>
          !summary.includes(`0${slot} ${name}（${reason}）`),
      )
    )
      throw new Error(
        `轮换 ${rotation.startTime} 的公开分析输出不完整。` +
          (missingEventLines.length
            ? ` 缺少事件：${missingEventLines.map(({ name }) => name).join('、')}。`
            : '') +
          (missingTaskLines.length
            ? ` 缺少任务：${missingTaskLines.map(({ label }) => label).join('、')}。`
            : ''),
      );
    assessedRotations += 1;
  }

  console.log(
    `实时鲑鱼跑日程兼容：${rotations.length} 期轮换、${fixedWeaponCount} 个固定武器名称、${randomWeaponCount} 个随机武器标记、${stageCount} 张地图全部可识别；${assessedRotations} 期固定编成已按评价规则 ${SALMON_ASSESSMENT_MODEL_VERSION} 生成完整总评、任务、开工确认、八关评价、动作缺口与复制摘要。`,
  );
}

try {
  await checkLiveSchedule();
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`实时鲑鱼跑日程兼容检查失败：${message}`);
  process.exitCode = 1;
}
