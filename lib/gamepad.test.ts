import assert from 'node:assert/strict';
import test from 'node:test';
import { getFirstAvailableGamepad } from './gamepad.ts';

void test('gamepad discovery returns the first connected controller', () => {
  const first = { id: 'first' } as Gamepad;
  const second = { id: 'second' } as Gamepad;
  assert.equal(
    getFirstAvailableGamepad({ getGamepads: () => [null, first, second] }),
    first,
  );
});

void test('gamepad discovery contains unavailable and denied APIs', () => {
  assert.equal(getFirstAvailableGamepad({}), null);
  assert.equal(
    getFirstAvailableGamepad({
      getGamepads: () => {
        throw new Error('permission denied');
      },
    }),
    null,
  );
});
