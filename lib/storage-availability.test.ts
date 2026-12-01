import assert from 'node:assert/strict';
import test from 'node:test';
import {
  recordStorageRead,
  recordStorageWrite,
  type StorageArea,
} from './storage-availability.ts';

void test('one successful write cannot hide a different storage failure', () => {
  const failures = new Set<StorageArea>();
  assert.equal(recordStorageRead(failures, true), 'available');
  assert.equal(recordStorageWrite(failures, 'planner', false), 'unavailable');
  assert.equal(recordStorageWrite(failures, 'loadout', true), 'unavailable');
  assert.deepEqual([...failures], ['planner']);
  assert.equal(recordStorageWrite(failures, 'planner', true), 'available');
});

void test('failed initial access recovers only after every area can write', () => {
  const failures = new Set<StorageArea>();
  assert.equal(recordStorageRead(failures, false), 'unavailable');
  assert.equal(failures.size, 3);
  assert.equal(recordStorageWrite(failures, 'loadout', true), 'unavailable');
  assert.equal(recordStorageWrite(failures, 'planner', true), 'unavailable');
  assert.equal(recordStorageWrite(failures, 'lab-mode', true), 'available');
});
