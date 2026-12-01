export const MOTION_DIRECTION_KEYS = new Set([
  'w',
  'a',
  's',
  'd',
  'arrowup',
  'arrowleft',
  'arrowdown',
  'arrowright',
]);

export function getMotionDirectionForKey(key: string) {
  switch (key.toLowerCase()) {
    case 'w':
    case 'arrowup':
      return { x: 0, y: -1 };
    case 'a':
    case 'arrowleft':
      return { x: -1, y: 0 };
    case 's':
    case 'arrowdown':
      return { x: 0, y: 1 };
    case 'd':
    case 'arrowright':
      return { x: 1, y: 0 };
    default:
      return null;
  }
}

export function getMotionVectorForKeys(keys: ReadonlySet<string>) {
  const normalized = new Set([...keys].map((key) => key.toLowerCase()));
  return {
    x:
      (normalized.has('d') || normalized.has('arrowright') ? 1 : 0) -
      (normalized.has('a') || normalized.has('arrowleft') ? 1 : 0),
    y:
      (normalized.has('s') || normalized.has('arrowdown') ? 1 : 0) -
      (normalized.has('w') || normalized.has('arrowup') ? 1 : 0),
  };
}

export function setMotionKeyPressed(
  keys: Set<string>,
  key: string,
  pressed: boolean,
) {
  const normalized = key.toLowerCase();
  if (!MOTION_DIRECTION_KEYS.has(normalized)) return false;
  if (pressed) {
    const size = keys.size;
    keys.add(normalized);
    return keys.size !== size;
  }
  return keys.delete(normalized);
}

export function getMotionStatusTone(status: string) {
  if (status.startsWith('滚行时机命中')) return 'success' as const;
  if (status.includes('未命中')) return 'error' as const;
  return 'neutral' as const;
}
