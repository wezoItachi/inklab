import assert from 'node:assert/strict';
import test from 'node:test';
import { analyzeActionIntensify } from './action-intensify.ts';
import { analyzeEnemyInkResistance } from './enemy-ink-resistance.ts';
import { getInkRecoveryAnalysis } from './ink-recovery.ts';
import { getMainInkSaverAnalysis } from './main-ink-saver.ts';
import {
  analyzeActionMovement,
  analyzeMovementSpeed,
} from './movement-speed.ts';
import { analyzeQuickRespawn } from './quick-respawn.ts';
import { getQuickSuperJumpAnalysis } from './quick-super-jump.ts';
import { analyzeSpecialCharge, analyzeSpecialSaver } from './special-gauge.ts';
import { analyzeSpecialPower } from './special-power.ts';
import { getSubInkSaverAnalysis } from './sub-ink-saver.ts';
import { analyzeSubPower } from './sub-power.ts';
import { analyzeSubResistance } from './sub-resistance.ts';
import { weapons } from './weapon-catalog.ts';

function assertFiniteNumbers(value: unknown, path: string) {
  if (typeof value === 'number') {
    assert.equal(Number.isFinite(value), true, `${path} must remain finite`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      assertFiniteNumbers(item, `${path}[${index}]`),
    );
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value))
    assertFiniteNumbers(child, `${path}.${key}`);
}

function assertNonNegativeNumbers(value: unknown, path: string) {
  if (typeof value === 'number') {
    // gainPercent is intentionally signed when a fixed penalty such as Ninja
    // Squid is included; the underlying speed and multiplier remain physical.
    if (path.endsWith('.gainPercent')) return;
    assert.ok(value >= 0, `${path} must not become negative`);
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      assertNonNegativeNumbers(item, `${path}[${index}]`),
    );
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value))
    assertNonNegativeNumbers(child, `${path}.${key}`);
}

const abilityPoints = Array.from({ length: 58 }, (_, ap) => ap);

function assertNonDecreasing(values: readonly number[], label: string) {
  for (let index = 1; index < values.length; index += 1)
    assert.ok(
      values[index] + 1e-9 >= values[index - 1],
      `${label} must not decrease at ${index}AP`,
    );
}

function assertNonIncreasing(values: readonly number[], label: string) {
  for (let index = 1; index < values.length; index += 1)
    assert.ok(
      values[index] <= values[index - 1] + 1e-9,
      `${label} must not increase at ${index}AP`,
    );
}

void test('every formal shared AP curve remains finite across 0–57AP', () => {
  for (const ap of abilityPoints) {
    const analyses = {
      enemyInk: analyzeEnemyInkResistance(ap),
      quickJump: getQuickSuperJumpAnalysis(ap, false),
      quickJumpWithStealth: getQuickSuperJumpAnalysis(ap, true),
      quickRespawn: analyzeQuickRespawn(ap),
      quickRespawnWithPunisher: analyzeQuickRespawn(ap, {
        hasRespawnPunisher: true,
      }),
      specialSaver: analyzeSpecialSaver(ap),
      specialSaverWithPunisher: analyzeSpecialSaver(ap, {
        hasRespawnPunisher: true,
      }),
      subResistance: analyzeSubResistance(ap),
    };
    assertFiniteNumbers(analyses, `shared.${ap}AP`);
    assertNonNegativeNumbers(analyses, `shared.${ap}AP`);
  }
});

void test('every battle kit remains finite across every AP point', () => {
  for (const weapon of weapons) {
    for (const ap of abilityPoints) {
      const subSaver = getSubInkSaverAnalysis(weapon, ap);
      const subPower = analyzeSubPower(weapon.sub.id, ap);
      const specialPower = analyzeSpecialPower(weapon.specialId, ap);
      assert.ok(subSaver, `${weapon.id} sub saver must remain registered`);
      assert.ok(subPower, `${weapon.id} sub power must remain registered`);
      assert.ok(
        specialPower,
        `${weapon.id} special power must remain registered`,
      );
      const analyses = {
        actionIntensify: analyzeActionIntensify(weapon.id, ap),
        actionMovement: analyzeActionMovement(weapon.id, ap),
        inkRecovery: getInkRecoveryAnalysis(weapon, ap),
        mainInkSaver: getMainInkSaverAnalysis(weapon.id, ap),
        runSpeed: analyzeMovementSpeed({
          weaponId: weapon.id,
          abilityId: 'rsu',
          ap,
        }),
        specialCharge: analyzeSpecialCharge(weapon.id, ap),
        specialPower,
        subInkSaver: subSaver,
        subPower,
        swimSpeed: analyzeMovementSpeed({
          weaponId: weapon.id,
          abilityId: 'ssu',
          ap,
        }),
        swimSpeedWithNinja: analyzeMovementSpeed({
          weaponId: weapon.id,
          abilityId: 'ssu',
          ap,
          hasNinjaSquid: true,
        }),
      };
      assertFiniteNumbers(analyses, `${weapon.id}.${ap}AP`);
      assertNonNegativeNumbers(analyses, `${weapon.id}.${ap}AP`);
    }
  }
});

void test('shared AP benefits keep their expected direction at every point', () => {
  const enemyInk = abilityPoints.map(analyzeEnemyInkResistance);
  assertNonDecreasing(
    enemyInk.map(({ runSpeed }) => runSpeed),
    'enemy ink run speed',
  );
  assertNonIncreasing(
    enemyInk.map(({ damageLimit }) => damageLimit),
    'enemy ink damage limit',
  );
  assertNonIncreasing(
    enemyInk.map(({ damagePerFrame }) => damagePerFrame),
    'enemy ink damage per frame',
  );
  assertNonDecreasing(
    enemyInk.map(({ graceFrames }) => graceFrames),
    'enemy ink grace frames',
  );
  assertNonIncreasing(
    abilityPoints.map((ap) => getQuickSuperJumpAnalysis(ap).totalFrames),
    'quick super jump frames',
  );
  assertNonIncreasing(
    abilityPoints.map((ap) => analyzeQuickRespawn(ap).standardFrames),
    'quick respawn frames',
  );
  assertNonIncreasing(
    abilityPoints.map((ap) => analyzeSpecialSaver(ap).standardLossPercent),
    'special loss percent',
  );
  for (const key of [
    'heavyDamageMultiplier',
    'lightDamageMultiplier',
    'lineMarkerDamageMultiplier',
    'sprinklerDamageMultiplier',
    'splashWallDamageMultiplier',
    'markingTimeMultiplier',
    'mineMarkingTimeMultiplier',
    'toxicMistSlowdownMultiplier',
  ] as const)
    assertNonIncreasing(
      abilityPoints.map((ap) => analyzeSubResistance(ap)[key]),
      `sub resistance ${key}`,
    );
});

void test('weapon-aware AP benefits keep their expected direction', () => {
  for (const weapon of weapons) {
    const rows = abilityPoints.map((ap) => ({
      action: analyzeActionIntensify(weapon.id, ap),
      actionMovement: analyzeActionMovement(weapon.id, ap),
      inkRecovery: getInkRecoveryAnalysis(weapon, ap),
      mainInk: getMainInkSaverAnalysis(weapon.id, ap),
      run: analyzeMovementSpeed({
        weaponId: weapon.id,
        abilityId: 'rsu',
        ap,
      }),
      specialCharge: analyzeSpecialCharge(weapon.id, ap),
      subInk: getSubInkSaverAnalysis(weapon, ap),
      swim: analyzeMovementSpeed({
        weaponId: weapon.id,
        abilityId: 'ssu',
        ap,
      }),
    }));
    assertNonIncreasing(
      rows.map(({ action }) => action.squidSurgeChargeFrames),
      `${weapon.id} squid surge frames`,
    );
    assertNonDecreasing(
      rows.map(({ actionMovement }) => actionMovement.multiplier),
      `${weapon.id} action movement multiplier`,
    );
    assertNonIncreasing(
      rows.map(({ inkRecovery }) => inkRecovery.humanoid.adjustedFrames),
      `${weapon.id} humanoid recovery frames`,
    );
    assertNonIncreasing(
      rows.map(({ inkRecovery }) => inkRecovery.squid.adjustedFrames),
      `${weapon.id} squid recovery frames`,
    );
    assertNonIncreasing(
      rows.map(({ mainInk }) => mainInk.inkUseMultiplier),
      `${weapon.id} main ink multiplier`,
    );
    assertNonDecreasing(
      rows.map(({ run }) => run.speed),
      `${weapon.id} run speed`,
    );
    assertNonIncreasing(
      rows.map(({ specialCharge }) => specialCharge.requiredPoints),
      `${weapon.id} special charge points`,
    );
    assertNonIncreasing(
      rows.map(({ subInk }) => subInk?.adjustedInkCost ?? Number.NaN),
      `${weapon.id} sub ink cost`,
    );
    assertNonDecreasing(
      rows.map(({ swim }) => swim.speed),
      `${weapon.id} swim speed`,
    );
  }
});
