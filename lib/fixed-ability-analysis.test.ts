import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyzeAbilityDoublerContext,
  analyzeNinjaSquidContext,
  analyzeRespawnPunisherContext,
  analyzeStealthJumpContext,
  fixedAbilityAnalysisIds,
  hasFixedAbilityAnalysis,
} from './fixed-ability-analysis.ts';

void test('only fixed abilities backed by existing numeric models receive linked cards', () => {
  assert.deepEqual(fixedAbilityAnalysisIds, [
    'ninja',
    'stealth',
    'rp',
    'doubler',
  ]);
  assert.equal(hasFixedAbilityAnalysis('ninja'), true);
  assert.equal(hasFixedAbilityAnalysis('object'), false);
});

void test('Ability Doubler reports only the three clothing sub slots', () => {
  const result = analyzeAbilityDoublerContext([
    ['ssu', 10],
    ['ssu', 3],
    ['ssu', 3],
    ['ssu', 3],
    ['doubler', 10],
    ['qsj', 3],
    [null, 3],
    ['inkres', 3],
    ['ssu', 10],
    ['ssu', 3],
    ['ssu', 3],
    ['ssu', 3],
  ]);
  assert.equal(result.filledSlots, 2);
  assert.equal(result.rawSubAp, 6);
  assert.equal(result.effectiveSubAp, 12);
  assert.equal(result.bonusAp, 6);
  assert.deepEqual(result.clothingSubs, [
    { slot: 1, abilityId: 'qsj', baseAp: 3, effectiveAp: 6 },
    { slot: 2, abilityId: null, baseAp: 0, effectiveAp: 0 },
    { slot: 3, abilityId: 'inkres', baseAp: 3, effectiveAp: 6 },
  ]);
});

void test('Ninja Squid keeps its fixed modifier separate from swim-speed AP', () => {
  const result = analyzeNinjaSquidContext('shooter-quickmiddle-cstm01', 10);
  assert.equal(result.ninjaSquidApplied, true);
  assert.equal(
    result.speed.toFixed(6),
    (result.speedBeforeFixedAbilities * 0.9).toFixed(6),
  );
});

void test('Stealth Jump exposes a distance-dependent maximum separately', () => {
  const result = analyzeStealthJumpContext(6);
  assert.equal(result.hasStealthJump, true);
  assert.equal(result.stealthJumpMaxExtraFrames, 60);
  assert.equal(result.displayedMaxTotalFrames, result.totalFrames + 60);
});

void test('Respawn Punisher reports self and opponent boundaries separately', () => {
  const result = analyzeRespawnPunisherContext(6, 6);
  assert.equal(result.ownRespawn.hasRespawnPunisher, true);
  assert.ok(result.ownRespawn.standardFrames > 0);
  assert.ok(
    result.ownSpecial.currentLossPercent >
      result.ownSpecial.standardLossPercent,
  );
  assert.ok(result.opponentRespawnAtZeroAp.seconds > 7.5);
  assert.ok(result.opponentSpecialAtZeroAp.lossPercent > 50);
});
