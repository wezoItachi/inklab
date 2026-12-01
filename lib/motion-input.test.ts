import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getMotionDirectionForKey,
  getMotionStatusTone,
  getMotionVectorForKeys,
  MOTION_DIRECTION_KEYS,
  setMotionKeyPressed,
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

void test('held motion keys preserve diagonal and remaining directions', () => {
  const keys = new Set(['w', 'd']);
  assert.deepEqual(getMotionVectorForKeys(keys), { x: 1, y: -1 });
  keys.delete('d');
  assert.deepEqual(getMotionVectorForKeys(keys), { x: 0, y: -1 });
  keys.add('ArrowDown');
  assert.deepEqual(getMotionVectorForKeys(keys), { x: 0, y: 0 });
  assert.deepEqual(getMotionVectorForKeys(new Set()), { x: 0, y: 0 });
});

void test('motion key sets ignore releases they did not capture', () => {
  const keys = new Set<string>();
  assert.equal(setMotionKeyPressed(keys, 'W', true), true);
  assert.equal(setMotionKeyPressed(keys, 'w', true), false);
  assert.equal(setMotionKeyPressed(keys, 'ArrowLeft', false), false);
  assert.deepEqual(getMotionVectorForKeys(keys), { x: 0, y: -1 });
  assert.equal(setMotionKeyPressed(keys, 'w', false), true);
  assert.equal(setMotionKeyPressed(keys, 'Enter', true), false);
});

void test('motion result tone follows the full player-facing status text', () => {
  assert.equal(
    getMotionStatusTone('滚行时机命中！继续尝试稳定复现'),
    'success',
  );
  assert.equal(
    getMotionStatusTone('本站练习判定未命中：先快速反向，再于 350ms 内跳跃'),
    'error',
  );
  assert.equal(getMotionStatusTone('先保持一个方向，再快速反向'), 'neutral');
});
