export const STORAGE_AREAS = ['loadout', 'planner', 'lab-mode'] as const;

export type StorageArea = (typeof STORAGE_AREAS)[number];
export type StorageAreaAvailability = 'checking' | 'available' | 'unavailable';
export type StorageAvailability = Record<StorageArea, StorageAreaAvailability>;

export const INITIAL_STORAGE_AVAILABILITY: StorageAvailability = {
  loadout: 'checking',
  planner: 'checking',
  'lab-mode': 'checking',
};

export function recordStorageRead(succeeded: boolean): StorageAvailability {
  const status = succeeded ? 'available' : 'unavailable';
  return { loadout: status, planner: status, 'lab-mode': status };
}

export function recordStorageWrite(
  current: StorageAvailability,
  area: StorageArea,
  succeeded: boolean,
): StorageAvailability {
  return {
    ...current,
    [area]: succeeded ? 'available' : 'unavailable',
  };
}

export function summarizeStorageAvailability(
  current: StorageAvailability,
): StorageAreaAvailability {
  const values = Object.values(current);
  if (values.includes('unavailable')) return 'unavailable';
  return values.includes('checking') ? 'checking' : 'available';
}
