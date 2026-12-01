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
