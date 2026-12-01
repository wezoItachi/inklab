import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getMotionDirectionForKey,
  MOTION_DIRECTION_KEYS,
} from './motion-input.ts';

void test('motion direction keys cover WASD and arrow equivalents', () => {
  assert.deepEqual(getMotionDirectionForKey('W'), { x: 0, y: -1 });
  assert.deepEqual(getMotionDirectionForKey('ArrowLeft'), { x: -1, y: 0 });
  assert.deepEqual(getMotionDirectionForKey('s'), { x: 0, y: 1 });
  assert.deepEqual(getMotionDirectionForKey('ArrowRight'), { x: 1, y: 0 });
  assert.equal(getMotionDirectionForKey('Enter'), null);
  assert.equal(MOTION_DIRECTION_KEYS.size, 8);
  for (const key of MOTION_DIRECTION_KEYS)
    assert.notEqual(getMotionDirectionForKey(key), null);
});
