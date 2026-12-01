export const STORAGE_AREAS = ['loadout', 'planner', 'lab-mode'] as const;

export type StorageArea = (typeof STORAGE_AREAS)[number];
export type StorageAvailability = 'available' | 'unavailable';

export function recordStorageRead(
  failures: Set<StorageArea>,
  succeeded: boolean,
): StorageAvailability {
  failures.clear();
  if (!succeeded) for (const area of STORAGE_AREAS) failures.add(area);
  return failures.size ? 'unavailable' : 'available';
}

export function recordStorageWrite(
  failures: Set<StorageArea>,
  area: StorageArea,
  succeeded: boolean,
): StorageAvailability {
  if (succeeded) failures.delete(area);
  else failures.add(area);
  return failures.size ? 'unavailable' : 'available';
}
