import assert from 'node:assert/strict';
import test from 'node:test';
import { buildUniversalGearPlan } from './universal-planner.ts';
import { buildUniversalPlannerTextSummary } from './universal-planner-summary.ts';
import { weapons } from './weapons.ts';

void test('universal planner summary preserves the comparison and boundaries', () => {
  const plan = buildUniversalGearPlan(
    [weapons[0], weapons[1], weapons[2]],
    'shared-slots',
  );
  const summary = buildUniversalPlannerTextSummary({
    dataVersion: '12.0.0',
    modelVersion: 'planner-2026-12-06.1',
    plan,
    goalLabel: '共通槽最多',
    isManualSelection: false,
    shareUrl: 'https://inklab.example/?upv=1#lab',
  });

  assert.match(summary, /^INKLAB 多武器通用装备规划摘要/m);
  assert.match(summary, /数据版本：Ver\. 12\.0\.0/);
  assert.match(summary, /规划规则：planner-2026-12-06\.1/);
  assert.match(summary, /比较武器（3）：/);
  assert.match(summary, /排序目标：共通槽最多/);
  assert.match(summary, /当前结果：系统推荐.+ · 共通 \d+%/);
  assert.equal(summary.match(/^- (?:头部|服装|鞋子)：/gm)?.length, 3);
  assert.equal(summary.match(/^- .+：.+整套 57AP/gm)?.length, 3);
  assert.equal(
    summary.match(/依据：(逐武器定位已复核|仅武器族回退)/g)?.length,
    3,
  );
  assert.match(summary, /可恢复链接：https:\/\/inklab\.example\/\?upv=1#lab/);
  assert.match(summary, /不读取玩家库存、装备品牌或真实碎片数量/);
  assert.match(summary, /逐武器要求会标明使用已复核个体定位或仅按武器族回退/);
  assert.match(summary, /不代表社区主流、胜率或最优配装/);
  assert.doesNotMatch(summary, /undefined|null|NaN/);
});

void test('universal planner summary distinguishes manual part inspection', () => {
  const plan = buildUniversalGearPlan(
    [weapons[0], weapons[1]],
    'verified-first',
    'shoes',
  );
  const summary = buildUniversalPlannerTextSummary({
    dataVersion: '12.0.0',
    modelVersion: 'planner-2026-12-06.1',
    plan,
    goalLabel: '已核验优先',
    isManualSelection: true,
    shareUrl: 'https://inklab.example/?upv=1#lab',
  });

  assert.match(summary, /当前结果：手动检查鞋子/);
  assert.match(summary, /排序目标：已核验优先/);
});

void test('every five-weapon planner goal produces a bounded summary', () => {
  for (const goal of [
    'shared-slots',
    'main-conflict',
    'verified-first',
  ] as const) {
    const plan = buildUniversalGearPlan(weapons.slice(0, 5), goal);
    const summary = buildUniversalPlannerTextSummary({
      dataVersion: '12.0.0',
      modelVersion: 'planner-2026-12-06.1',
      plan,
      goalLabel: goal,
      isManualSelection: false,
      shareUrl: 'https://inklab.example/?upv=1#lab',
    });
    assert.ok(summary.length < 3_500, goal);
    assert.doesNotMatch(summary, /undefined|null|NaN/, goal);
  }
});
