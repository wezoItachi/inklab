import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INITIAL_STORAGE_AVAILABILITY,
  recordStorageRead,
  recordStorageWrite,
  summarizeStorageAvailability,
} from './storage-availability.ts';

void test('one successful write cannot hide a different storage failure', () => {
  let status = recordStorageRead(true);
  status = recordStorageWrite(status, 'planner', false);
  status = recordStorageWrite(status, 'loadout', true);
  assert.equal(status.loadout, 'available');
  assert.equal(status.planner, 'unavailable');
  assert.equal(summarizeStorageAvailability(status), 'unavailable');
  status = recordStorageWrite(status, 'planner', true);
  assert.equal(summarizeStorageAvailability(status), 'available');
});

void test('failed initial access recovers only after every area can write', () => {
  let status = recordStorageRead(false);
  assert.equal(summarizeStorageAvailability(status), 'unavailable');
  status = recordStorageWrite(status, 'loadout', true);
  status = recordStorageWrite(status, 'planner', true);
  assert.equal(summarizeStorageAvailability(status), 'unavailable');
  status = recordStorageWrite(status, 'lab-mode', true);
  assert.equal(summarizeStorageAvailability(status), 'available');
});

void test('initial storage status remains checking until all areas resolve', () => {
  const partlyReady = recordStorageWrite(
    INITIAL_STORAGE_AVAILABILITY,
    'loadout',
    true,
  );
  assert.equal(partlyReady.loadout, 'available');
  assert.equal(summarizeStorageAvailability(partlyReady), 'checking');
});
