import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assessSalmonComposition,
  assessSalmonEvents,
  getSalmonEventPreflight,
  SALMON_ASSESSMENT_MODEL_VERSION,
} from './salmon-assessment.ts';
import { DEFAULT_SALMON_COMPOSITION_IDS, salmonWeapons } from './salmon-run.ts';
import { getSalmonTaskCoverage } from './salmon-run.ts';
import { buildSalmonExperimentSummary } from './salmon-share.ts';
import { SALMON_MODEL_VERSION } from './salmon-pressure.ts';

const weapons = DEFAULT_SALMON_COMPOSITION_IDS.map((id) => {
  const weapon = salmonWeapons.find((item) => item.id === id);
  assert.ok(weapon);
  return weapon;
});

void test('Salmon experiment summary preserves reproducible inputs and boundaries', () => {
  const events = assessSalmonEvents(weapons);
  const summary = buildSalmonExperimentSummary({
    dataVersion: '12.0.0',
    weapons,
    composition: assessSalmonComposition(weapons),
    events,
    preflight: getSalmonEventPreflight(events),
    taskCoverage: getSalmonTaskCoverage(weapons),
    pressureTarget: {
      name: '狂潮金鲑鱼',
      category: '狂潮',
      health: 500,
      referenceHealth: 500,
      healthExpression: '500',
      note: '仅限狂潮；雾与寻找金鲑鱼事件使用不同语境',
      readyWeapons: 2,
      blockedWeapons: [
        {
          slot: 1,
          name: '斯普拉滚筒',
          reason: '完整动作周期待核验',
        },
      ],
      actionResults: [
        {
          slot: 2,
          name: '斯普拉射击枪',
          limit: {
            label: '连续射击',
            damageEquivalent: 10,
            requiredActions: 10,
            totalDamage: 500,
            overkill: 0,
          },
          routine: {
            label: '连续射击',
            damageEquivalent: 10,
            requiredActions: 10,
            totalDamage: 500,
            overkill: 0,
          },
        },
      ],
    },
    rotationContext: {
      timingLabel: '当期轮换',
      stage: '新卷堡',
      startTime: '2026-12-05T00:00:00Z',
      endTime: '2026-12-06T16:00:00Z',
      compositionMatches: true,
      hasRandomWeapons: false,
    },
  });
  assert.match(summary, /^INKLAB 鲑鱼跑编成实验摘要/m);
  assert.match(summary, /数据版本：Ver\. 12\.0\.0/);
  assert.match(
    summary,
    new RegExp(
      `评价规则：${SALMON_ASSESSMENT_MODEL_VERSION.replaceAll('.', '\\.')}`,
    ),
  );
  assert.match(
    summary,
    new RegExp(`动作模型：${SALMON_MODEL_VERSION.replaceAll('.', '\\.')}`),
  );
  assert.match(summary, /四武器：斯普拉滚筒 \/ 斯普拉射击枪/);
  assert.match(
    summary,
    /参考当期轮换：新卷堡 · 2026-12-05T00:00:00Z — 2026-12-06T16:00:00Z · 采用该期四武器 · 日程来源 splatoon3\.ink/,
  );
  assert.match(
    summary,
    /系统初评：.+同标签模型相对判断 · 未计入地图、潮位、玩家熟练度与组队语境/,
  );
  assert.match(
    summary,
    /试算目标：狂潮金鲑鱼 500 HP · 分类 狂潮 · 动作模型 2\/4 把就绪/,
  );
  assert.match(summary, /目标边界：仅限狂潮；雾与寻找金鲑鱼事件使用不同语境/);
  assert.match(summary, /动作缺口：01 斯普拉滚筒（完整动作周期待核验）/);
  assert.match(summary, /目标动作明细：/);
  assert.match(
    summary,
    /- 02 斯普拉射击枪：极限「连续射击」10\.00 次动作等价 → 10 次 \/ 500 伤害 \/ 溢出 0；日常「连续射击」10\.00 次动作等价 → 10 次 \/ 500 伤害 \/ 溢出 0/,
  );
  assert.match(summary, /开工前确认：\n- /);
  assert.match(summary, /任务候选：\n- 远程威胁：/);
  assert.equal(
    summary.split('任务候选：')[1]?.split('开工前确认：')[0].match(/^- /gm)
      ?.length,
    5,
  );
  assert.match(
    summary,
    /开工前确认：\n- .+（(?:较低压力|中等压力|需要留意|高压倾向)）：/,
  );
  assert.equal(
    summary.split('开工前确认：')[1]?.split('试算目标：')[0].match(/^- /gm)
      ?.length,
    3,
  );
  assert.equal(
    summary.match(
      /^- .+：.+ · .+ · 武器层.+置信；有利：.+；风险：.+；场景：.+$/gm,
    )?.length,
    8,
  );
  assert.match(summary, /大胖鱼大量出现：.+ · 炮台分工主导 ·/);
  assert.match(
    summary,
    /事件简报：.+；.+高压 \d+ · 留意 \d+ · 中等 \d+ · 较低 \d+/,
  );
  assert.match(
    summary,
    /持续回墨、墨锁、地图、潮位、点位、逐武器操作门槛、玩家熟练度、自由匹配／固定队语境/,
  );
  assert.match(
    summary,
    /八张卡只覆盖八种黑夜特殊事件，不含 EX WAVE 或白天普通 WAVE/,
  );
  assert.match(summary, /不计算寻找金鲑鱼开阀顺序、狂潮站位或烤架鱼引导路线/);
  assert.doesNotMatch(summary, /场景代码|情景代码|胜率|最优/);
});

void test('Salmon experiment summary marks family-default task candidates', () => {
  const fallback = salmonWeapons.find(
    ({ profileSource }) => profileSource === 'family-default',
  );
  assert.ok(fallback);
  const fallbackWeapons = [fallback, fallback, fallback, fallback];
  const events = assessSalmonEvents(fallbackWeapons);
  const summary = buildSalmonExperimentSummary({
    dataVersion: '12.0.0',
    weapons: fallbackWeapons,
    composition: assessSalmonComposition(fallbackWeapons),
    events,
    preflight: getSalmonEventPreflight(events),
    taskCoverage: getSalmonTaskCoverage(fallbackWeapons),
    pressureTarget: {
      name: '狂潮金鲑鱼',
      category: '狂潮',
      health: 500,
      referenceHealth: 500,
      healthExpression: '500',
      note: '仅限狂潮',
      readyWeapons: 0,
    },
    rotationContext: null,
  });
  assert.match(summary, /（武器族默认）/);
  assert.match(summary, /参考轮换：未绑定实时班表/);
});

void test('Salmon experiment summary distinguishes a hypothetical manual lineup', () => {
  const events = assessSalmonEvents(weapons);
  const summary = buildSalmonExperimentSummary({
    dataVersion: '12.0.0',
    weapons,
    composition: assessSalmonComposition(weapons),
    events,
    preflight: getSalmonEventPreflight(events),
    taskCoverage: getSalmonTaskCoverage(weapons),
    pressureTarget: {
      name: '铁板鱼本体',
      category: '大鲑鱼',
      health: 888,
      referenceHealth: 500,
      healthExpression: '500',
      note: '驾驶员本体；正面装甲另有 600 HP',
      readyWeapons: 2,
    },
    rotationContext: {
      timingLabel: '下期轮换',
      stage: '鲑坝',
      startTime: '2026-12-07T00:00:00Z',
      endTime: '2026-12-08T16:00:00Z',
      compositionMatches: false,
      hasRandomWeapons: false,
    },
  });
  assert.match(summary, /参考下期轮换：鲑坝/);
  assert.match(summary, /手动编成，武器与该期不同/);
  assert.match(
    summary,
    /试算目标：铁板鱼本体 888 HP（手动覆盖；参考生命值 500 HP） · 分类 大鲑鱼/,
  );
  assert.match(summary, /目标边界：驾驶员本体；正面装甲另有 600 HP/);
});

void test('Salmon experiment summary distinguishes a random-weapon rotation', () => {
  const events = assessSalmonEvents(weapons);
  const summary = buildSalmonExperimentSummary({
    dataVersion: '12.0.0',
    weapons,
    composition: assessSalmonComposition(weapons),
    events,
    preflight: getSalmonEventPreflight(events),
    taskCoverage: getSalmonTaskCoverage(weapons),
    pressureTarget: {
      name: '塔鱼整座',
      category: '大鲑鱼',
      health: 420,
      referenceHealth: 420,
      healthExpression: '60 × 7',
      note: '本体无敌；7 个锅分别为 60 HP',
      readyWeapons: 2,
    },
    rotationContext: {
      timingLabel: '后续轮换',
      stage: '新卷堡',
      startTime: '2026-12-09T00:00:00Z',
      endTime: '2026-12-10T16:00:00Z',
      compositionMatches: false,
      hasRandomWeapons: true,
    },
  });
  assert.match(summary, /参考后续轮换：新卷堡/);
  assert.match(summary, /手动四武器，该期含随机武器/);
  assert.match(
    summary,
    /参考构成：60 × 7 = 420 HP；动作次数按当前武器手法计算，不代表可跨分体或无敌机制直接合并命中。/,
  );
  assert.match(summary, /目标边界：本体无敌；7 个锅分别为 60 HP/);
  assert.doesNotMatch(summary, /手动编成，武器与该期不同/);
});

void test('every Salmon weapon produces a complete bounded AAAA experiment summary', () => {
  for (const weapon of salmonWeapons) {
    const repeated = [weapon, weapon, weapon, weapon];
    const events = assessSalmonEvents(repeated);
    const summary = buildSalmonExperimentSummary({
      dataVersion: '12.0.0',
      weapons: repeated,
      composition: assessSalmonComposition(repeated),
      events,
      preflight: getSalmonEventPreflight(events),
      taskCoverage: getSalmonTaskCoverage(repeated),
      pressureTarget: {
        name: '狂潮金鲑鱼',
        category: '狂潮',
        health: 500,
        referenceHealth: 500,
        healthExpression: '500',
        note: '仅限狂潮',
        readyWeapons: 0,
      },
      rotationContext: null,
    });
    assert.ok(summary.length < 6_000, weapon.id);
    assert.match(
      summary,
      /八张卡只覆盖八种黑夜特殊事件，不含 EX WAVE 或白天普通 WAVE/,
      weapon.id,
    );
    assert.doesNotMatch(summary, /undefined|null|NaN/);
    let hasUnexpectedControl = false;
    for (let index = 0; index < summary.length; index += 1) {
      const point = summary.charCodeAt(index);
      if (point < 32 && point !== 9 && point !== 10) {
        hasUnexpectedControl = true;
        break;
      }
    }
    assert.equal(hasUnexpectedControl, false, weapon.id);
    assert.equal(
      summary.match(
        /^- .+：.+ · .+ · 武器层.+置信；有利：.+；风险：.+；场景：.+$/gm,
      )?.length,
      8,
      weapon.id,
    );
    assert.equal(
      summary.split('任务候选：')[1]?.split('开工前确认：')[0].match(/^- /gm)
        ?.length,
      5,
      weapon.id,
    );
    assert.equal(
      summary.split('开工前确认：')[1]?.split('试算目标：')[0].match(/^- /gm)
        ?.length,
      3,
      weapon.id,
    );
    assert.ok(
      summary.includes(
        `四武器：${Array(4)
          .fill(
            weapon.profileSource === 'family-default'
              ? `${weapon.name}（武器族默认）`
              : weapon.name,
          )
          .join(' / ')}`,
      ),
      weapon.id,
    );
    if (weapon.profileSource === 'family-default')
      assert.match(summary, /（武器族默认）/, weapon.id);
  }
});
