import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getSalmonEventEvidenceSubmissionUrl,
  salmonEventAssessmentProtocolUrl,
  salmonEventEvidenceSubmissionUrl,
  salmonEventEvidenceConditions,
  salmonEventEvidenceTarget,
  salmonPressureEvidenceSubmissionUrl,
  salmonPressureEvidenceTarget,
  salmonPressureProtocolUrl,
} from './salmon-evidence.ts';
import {
  salmonRecoveryModelGate,
  salmonSplatBombCycle,
} from './salmon-ink-cycle.ts';
import {
  analyzeSalmonPressure,
  analyzeTargetActions,
  compareSalmonPressure,
  getSalmonWeaponPerformance,
  getWeaponActionWindow,
  parseSalmonTargetHealth,
  salmonPressurePresets,
  salmonTargets,
  salmonWeaponPerformance,
} from './salmon-pressure.ts';
import { getSalmonParametersByName } from './salmon-weapon-parameters.ts';
import {
  assessSalmonEvents,
  SALMON_ASSESSMENT_MODEL_VERSION,
} from './salmon-assessment.ts';
import { salmonWeapons } from './salmon-run.ts';

void test('first Salmon Run pressure samples retain traceable weapon values', () => {
  assert.equal(salmonWeaponPerformance.length, 14);
  assert.equal(
    salmonWeaponPerformance.every((item) => item.sourcePaths.length >= 1),
    true,
  );
  assert.equal(salmonTargets.length, 14);
  assert.equal(
    salmonTargets.every(
      (target) => target.health > 0 && target.note.length > 0,
    ),
    true,
  );
  assert.equal(
    salmonTargets.every(
      (target) => target.healthStatus === 'reviewed-community-reference',
    ),
    true,
  );
  assert.equal(
    salmonTargets.find((target) => target.id === 'stinger')?.healthExpression,
    '60 × 7',
  );
  assert.match(
    salmonTargets.find((target) => target.id === 'flyfish-basket')?.note ?? '',
    /10 倍/,
  );
});

void test('verified dualie profiles keep ordinary and post-dodge states separate', () => {
  const kelvin = getSalmonWeaponPerformance('salmon-maneuver-gallon-00');
  const glooga = getSalmonWeaponPerformance('salmon-maneuver-long-00');
  const grizzco = getSalmonWeaponPerformance('grizzco-dualies');
  assert.ok(kelvin && glooga && grizzco);
  assert.equal(getWeaponActionWindow(kelvin).actionDps.toFixed(1), '466.7');
  assert.equal(getWeaponActionWindow(kelvin, 'routine').actionDps, 300);
  assert.equal(getWeaponActionWindow(glooga).actionDps, 600);
  assert.equal(getWeaponActionWindow(glooga, 'routine').actionDps, 300);
  assert.equal(getWeaponActionWindow(grizzco).actionDps, 525);
  assert.equal(getWeaponActionWindow(grizzco, 'routine').actionDps, 420);
  for (const performance of [kelvin, glooga, grizzco]) {
    const record = getSalmonParametersByName(performance.name);
    assert.ok(record, performance.name);
    assert.equal(
      record.parameters.find((item) => item.key === 'postDodgeDamagePerShot')
        ?.value,
      performance.limit.damagePerAction,
      performance.name,
    );
    assert.equal(
      record.parameters.find(
        (item) => item.key === 'postDodgeFireIntervalFrames',
      )?.value,
      performance.limit.actionFrames,
      performance.name,
    );
    assert.equal(
      record.parameters.find((item) => item.key === 'damagePerShot')?.value,
      performance.routine.damagePerAction,
      performance.name,
    );
    assert.equal(
      record.parameters.find((item) => item.key === 'fireIntervalFrames')
        ?.value,
      performance.routine.actionFrames,
      performance.name,
    );
    assert.equal(
      record.parameters.find((item) => item.key === 'inkConsumptionPerShot')
        ?.value,
      performance.limit.inkConsumptionPerAction,
      performance.name,
    );
  }
});

void test('verified continuous-fire Salmon weapons match the compact 12.0 action snapshot', () => {
  const nzap = getSalmonWeaponPerformance('salmon-shooter-quickmiddle-00');
  assert.ok(nzap);
  assert.equal(nzap.limit.damagePerAction, 30);
  assert.equal(nzap.limit.actionFrames, 5);
  assert.equal(nzap.limit.inkConsumptionPerAction, 0.8);
  assert.equal(getWeaponActionWindow(nzap).actionDps, 360);
  for (const performance of salmonWeaponPerformance.filter(
    (item) => item.limit.label === '连续射击',
  )) {
    const record = getSalmonParametersByName(performance.name);
    assert.ok(record, performance.name);
    assert.equal(
      record.parameters.find((item) => item.key === 'damagePerShot')?.value,
      performance.limit.damagePerAction,
      performance.name,
    );
    assert.equal(
      record.parameters.find((item) => item.key === 'fireIntervalFrames')
        ?.value,
      performance.limit.actionFrames,
      performance.name,
    );
    assert.equal(
      record.parameters.find((item) => item.key === 'inkConsumptionPerShot')
        ?.value,
      performance.limit.inkConsumptionPerAction,
      performance.name,
    );
  }
});

void test('action window exposes source-backed output without inventing recovery time', () => {
  const window = getWeaponActionWindow(salmonWeaponPerformance[1]);
  assert.equal(window.actionDps, 348);
  assert.equal(window.actionsPerTank, 125);
  assert.equal(Math.round(window.damagePerTank), 3625);
  assert.equal('sustainedDps' in window, false);
});

void test('Tri-Stringer limit uses the verified one-ring action instead of full charge', () => {
  const performance = getSalmonWeaponPerformance('tri-stringer');
  assert.ok(performance);
  const limit = getWeaponActionWindow(performance, 'limit');
  const routine = getWeaponActionWindow(performance, 'routine');
  assert.equal(limit.pattern.label, '一段蓄力 · 三箭全中');
  assert.equal(limit.actionDps, 450);
  assert.equal(Math.round(routine.actionDps), 369);
  assert.equal(limit.actionDps > routine.actionDps, true);
});

void test('pressure comparison exposes limit and explicit routine profiles', () => {
  const result = compareSalmonPressure(
    ['tri-stringer', 'tri-stringer', 'tri-stringer', 'tri-stringer'],
    'staggered',
  );
  assert.equal(result.limit.ready, true);
  assert.equal(result.routine.ready, true);
  if (!result.limit.ready || !result.routine.ready) return;
  assert.equal(result.limit.profile, 'limit');
  assert.equal(result.routine.profile, 'routine');
  assert.equal(
    result.limit.combinedActionDps > result.routine.combinedActionDps,
    true,
  );
  assert.equal(result.limit.recoveryModelReady, false);
  assert.equal(result.limit.recoveryModelBlockers.length, 4);
});

void test('fire-together and staggered labels do not invent a recovery difference', () => {
  const weaponIds = salmonPressurePresets[2].weaponIds;
  const together = analyzeSalmonPressure(weaponIds, 'synchronized');
  const staggered = analyzeSalmonPressure(weaponIds, 'staggered');
  assert.equal(together.ready, true);
  assert.equal(staggered.ready, true);
  if (!together.ready || !staggered.ready) return;
  assert.equal(together.combinedActionDps, staggered.combinedActionDps);
  assert.equal(together.recoveryModelReady, false);
  assert.equal(staggered.recoveryModelReady, false);
  assert.deepEqual(
    together.recoveryModelBlockers,
    staggered.recoveryModelBlockers,
  );
});

void test('pressure presets always contain four supported action profiles', () => {
  for (const preset of salmonPressurePresets) {
    assert.equal(preset.weaponIds.length, 4, preset.label);
    assert.equal(
      preset.weaponIds.every((id) => getSalmonWeaponPerformance(id) !== null),
      true,
      preset.label,
    );
  }
});

void test('source-backed ink-cycle evidence keeps sustained output gated', () => {
  assert.equal(salmonRecoveryModelGate.ready, false);
  assert.equal(salmonSplatBombCycle.inkConsumptionPercent, 70);
  assert.equal(salmonSplatBombCycle.inkRecoveryLockFrames, 60);
});

void test('Salmon pressure evidence links preserve the model boundary and structured context', () => {
  assert.match(salmonPressureProtocolUrl, /Salmon-pressure-v12\.0\.0\.md$/);
  const submission = new URL(salmonPressureEvidenceSubmissionUrl);
  assert.equal(submission.searchParams.get('template'), 'evidence-report.yml');
  assert.equal(
    submission.searchParams.get('target'),
    salmonPressureEvidenceTarget,
  );
  assert.equal(submission.searchParams.get('dataset_version'), 'Ver. 12.0.0');
  assert.equal(
    submission.searchParams.get('evidence_type'),
    '鲑鱼跑回墨、墨锁或持续输出',
  );
});

void test('Salmon event evidence links separate scene strategy from pressure evidence', () => {
  assert.match(
    salmonEventAssessmentProtocolUrl,
    /Salmon-special-event-assessment-v12\.0\.0\.md$/,
  );
  const submission = new URL(salmonEventEvidenceSubmissionUrl);
  assert.equal(submission.searchParams.get('template'), 'evidence-report.yml');
  assert.equal(
    submission.searchParams.get('target'),
    salmonEventEvidenceTarget,
  );
  assert.equal(submission.searchParams.get('dataset_version'), 'Ver. 12.0.0');
  assert.equal(
    submission.searchParams.get('assessment_model_version'),
    SALMON_ASSESSMENT_MODEL_VERSION,
  );
  assert.equal(
    submission.searchParams.get('evidence_type'),
    '鲑鱼跑地图、潮位、路线或特殊事件策略',
  );
  assert.equal(
    submission.searchParams.get('conditions'),
    salmonEventEvidenceConditions,
  );
  assert.match(salmonEventEvidenceConditions, /特殊事件：/);
  assert.match(
    salmonEventEvidenceConditions,
    new RegExp(
      `评价规则：${SALMON_ASSESSMENT_MODEL_VERSION.replaceAll('.', '\\.')}`,
    ),
  );
  assert.match(salmonEventEvidenceConditions, /危险度 \/ EVP 层级：/);
  assert.match(salmonEventEvidenceConditions, /参考轮换：/);
  assert.match(salmonEventEvidenceConditions, /编成：/);
  assert.doesNotMatch(salmonEventEvidenceConditions, /剧本分享代码/);
  assert.match(
    salmonEventEvidenceConditions,
    /组队语境（自由匹配 \/ 固定队 \/ 是否语音）：/,
  );
  assert.notEqual(
    salmonEventEvidenceSubmissionUrl,
    salmonPressureEvidenceSubmissionUrl,
  );

  const eventSubmission = new URL(
    getSalmonEventEvidenceSubmissionUrl('泥鲑鱼\u0000喷发', {
      stage: '鲑坝',
      weapons: ['工作刮水刀', '熊先生印章爆破枪', '三发猎鱼弓', '宽滚筒'],
      rotationWindow: {
        startTime: '2026-12-04T16:00:00Z',
        endTime: '2026-12-06T08:00:00Z',
      },
      compositionMatchesRotation: true,
    }),
  );
  assert.equal(
    eventSubmission.searchParams.get('target'),
    '鲑鱼跑 / 泥鲑鱼喷发 / 场景与路线',
  );
  assert.match(
    eventSubmission.searchParams.get('conditions') ?? '',
    new RegExp(
      `^评价规则：${SALMON_ASSESSMENT_MODEL_VERSION.replaceAll('.', '\\.')}\\n特殊事件：泥鲑鱼喷发\\n地图：鲑坝\\n参考轮换：2026-12-04T16:00:00Z — 2026-12-06T08:00:00Z\\n编成：采用该期四武器\\n潮位：`,
    ),
  );
  assert.match(
    eventSubmission.searchParams.get('conditions') ?? '',
    /当前四武器：工作刮水刀 \/ 熊先生印章爆破枪 \/ 三发猎鱼弓 \/ 宽滚筒/,
  );
  assert.match(
    eventSubmission.searchParams.get('conditions') ?? '',
    /组队语境（自由匹配 \/ 固定队 \/ 是否语音）：/,
  );
  assert.doesNotMatch(
    eventSubmission.searchParams.get('conditions') ?? '',
    /剧本分享代码/,
  );
  const sanitizedSubmission = new URL(
    getSalmonEventEvidenceSubmissionUrl('雾', {
      stage: '  麦年海洋发电所\u0000  ',
      weapons: ['  武器一\u0000  ', '', '武器二', '武器三', '不会进入第五把'],
    }),
  );
  assert.match(
    sanitizedSubmission.searchParams.get('conditions') ?? '',
    /地图：麦年海洋发电所\n参考轮换：未绑定实时班表\n编成：未绑定实时班表\n[\s\S]*当前四武器：武器一 \/ 武器二 \/ 武器三/,
  );
  assert.equal(
    getSalmonEventEvidenceSubmissionUrl('   '),
    salmonEventEvidenceSubmissionUrl,
  );
});

void test('all eight assessed events produce bounded prefilled evidence links', () => {
  const selected = salmonWeapons
    .toSorted(
      (left, right) =>
        encodeURIComponent(right.name).length -
        encodeURIComponent(left.name).length,
    )
    .slice(0, 4);
  assert.equal(selected.length, 4);
  const selectedNames = selected.map(({ name }) => name);
  const events = assessSalmonEvents(selected);
  assert.equal(events.length, 8);
  for (const event of events) {
    const submission = new URL(
      getSalmonEventEvidenceSubmissionUrl(event.name, {
        stage: '生筋子系统交流道遗址',
        weapons: selectedNames,
        rotationWindow: {
          startTime: '2026-12-04T16:00:00Z',
          endTime: '2026-12-06T08:00:00Z',
        },
        compositionMatchesRotation: false,
      }),
    );
    assert.equal(
      submission.searchParams.get('template'),
      'evidence-report.yml',
    );
    assert.equal(
      submission.searchParams.get('target'),
      `鲑鱼跑 / ${event.name} / 场景与路线`,
    );
    assert.equal(
      submission.searchParams.get('assessment_model_version'),
      SALMON_ASSESSMENT_MODEL_VERSION,
    );
    assert.ok(
      submission.toString().length < 2048,
      `${event.name} evidence URL exceeds the conservative browser limit`,
    );
    const conditions = submission.searchParams.get('conditions') ?? '';
    assert.match(
      conditions,
      new RegExp(
        `^评价规则：${SALMON_ASSESSMENT_MODEL_VERSION.replaceAll('.', '\\.')}\\n特殊事件：${event.name}\\n地图：生筋子系统交流道遗址`,
      ),
    );
    assert.match(conditions, /危险度 \/ EVP 层级：/);
    assert.match(
      conditions,
      /参考轮换：2026-12-04T16:00:00Z — 2026-12-06T08:00:00Z/,
    );
    assert.match(conditions, /编成：手动四武器，与该期不同/);
    assert.match(conditions, /组队语境（自由匹配 \/ 固定队 \/ 是否语音）：/);
    assert.match(conditions, /站位、路线或分工：$/);
    for (const weaponName of selectedNames)
      assert.match(conditions, new RegExp(weaponName));
  }
});

void test('random-weapon rotation evidence does not imply a fixed lineup mismatch', () => {
  const submission = new URL(
    getSalmonEventEvidenceSubmissionUrl('雾', {
      stage: '新卷堡',
      weapons: ['斯普拉射击枪', '斯普拉滚筒', '三发猎鱼弓', '工作刮水刀'],
      rotationWindow: {
        startTime: '2026-12-09T00:00:00Z',
        endTime: '2026-12-10T16:00:00Z',
      },
      compositionMatchesRotation: false,
      rotationHasRandomWeapons: true,
    }),
  );
  const conditions = submission.searchParams.get('conditions') ?? '';
  assert.match(conditions, /编成：手动四武器，该期含随机武器/);
  assert.doesNotMatch(conditions, /编成：手动四武器，与该期不同/);
});

void test('target solver reports fractional equivalents and real action count', () => {
  const result = analyzeTargetActions(
    {
      label: 'sample',
      damagePerAction: 210,
      actionFrames: 30,
      inkConsumptionPerAction: 5,
      note: 'test',
    },
    300,
  );
  assert.equal(result.damageEquivalent.toFixed(2), '1.43');
  assert.equal(result.requiredActions, 2);
  assert.equal(result.totalDamage, 420);
  assert.equal(result.overkill, 120);
  assert.equal(result.totalFrames, 60);
  assert.equal(result.totalInkConsumption, 10);
});

void test('every supported attack profile crosses each target boundary exactly once', () => {
  for (const performance of salmonWeaponPerformance) {
    for (const profile of ['limit', 'routine'] as const) {
      const pattern = performance[profile];
      const healthValues = [
        1,
        Math.max(1, pattern.damagePerAction - 1),
        pattern.damagePerAction,
        pattern.damagePerAction + 1,
        100_000,
      ];
      for (const health of healthValues) {
        const result = analyzeTargetActions(pattern, health);
        assert.ok(Number.isFinite(result.damageEquivalent));
        assert.ok(Number.isInteger(result.requiredActions));
        assert.ok(result.requiredActions >= 1);
        assert.ok(result.totalDamage >= health);
        assert.ok(
          (result.requiredActions - 1) * pattern.damagePerAction < health,
        );
        assert.ok(result.overkill >= 0);
        assert.ok(result.overkill < pattern.damagePerAction);
        assert.equal(
          result.totalFrames,
          result.requiredActions * pattern.actionFrames,
        );
        assert.equal(
          result.totalInkConsumption,
          result.requiredActions * pattern.inkConsumptionPerAction,
        );
      }
    }
  }
});

void test('out-of-range target health cannot leak invalid results', () => {
  const pattern = salmonWeaponPerformance[0].limit;
  for (const health of [
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_VALUE,
  ]) {
    const result = analyzeTargetActions(pattern, health);
    assert.ok(Object.values(result).every(Number.isFinite));
  }
  assert.equal(analyzeTargetActions(pattern, Number.NaN).requiredActions, 1);
});

void test('custom target health rejects incomplete or out-of-range input without changing the model', () => {
  assert.deepEqual(parseSalmonTargetHealth('300'), {
    value: 300,
    message: null,
  });
  assert.equal(parseSalmonTargetHealth('').value, null);
  assert.match(parseSalmonTargetHealth('1.5').message ?? '', /整数/);
  assert.match(parseSalmonTargetHealth('1e3').message ?? '', /整数/);
  assert.match(parseSalmonTargetHealth('0x100').message ?? '', /整数/);
  assert.match(parseSalmonTargetHealth('100001').message ?? '', /1–100000/);
});

void test('unsupported weapons keep the pressure result explicitly incomplete', () => {
  const result = analyzeSalmonPressure(['not-imported'], 'staggered');
  assert.equal(result.ready, false);
  if (result.ready) return;
  assert.deepEqual(result.missingWeaponIds, ['not-imported']);
});
