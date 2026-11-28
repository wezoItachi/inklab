import assert from 'node:assert/strict';
import test from 'node:test';
import { getParameterCoverageStats } from './parameter-coverage.ts';

void test('parameter coverage excludes inapplicable fields from its denominator', () => {
  assert.deepEqual(
    getParameterCoverageStats({
      total: 24,
      verified: 14,
      pending: 3,
      'not-applicable': 7,
      demo: 0,
    }),
    {
      applicableTotal: 17,
      incomplete: 3,
      isComplete: false,
      verifiedPercent: 82,
    },
  );
});

void test('prototype fields cannot be described as complete coverage', () => {
  const result = getParameterCoverageStats({
    total: 3,
    verified: 2,
    pending: 0,
    'not-applicable': 0,
    demo: 1,
  });
  assert.equal(result.isComplete, false);
  assert.equal(result.incomplete, 1);
  assert.equal(result.verifiedPercent, 67);
});

void test('an entirely inapplicable model remains a closed empty scope', () => {
  assert.deepEqual(
    getParameterCoverageStats({
      total: 2,
      verified: 0,
      pending: 0,
      'not-applicable': 2,
      demo: 0,
    }),
    {
      applicableTotal: 0,
      incomplete: 0,
      isComplete: true,
      verifiedPercent: 100,
    },
  );
});
