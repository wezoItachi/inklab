export const PLANNER_SHARE_FIELDS = [
  'upv',
  'upd',
  'upw',
  'upg',
  'upp',
] as const;
const PLANNER_SHARE_DETECTION_FIELDS = [
  ...PLANNER_SHARE_FIELDS,
  'upm',
] as const;

export function hasPlannerFields(params: URLSearchParams) {
  return PLANNER_SHARE_DETECTION_FIELDS.some((field) => params.has(field));
}

// Both editors auto-save. A mixed link must not import either half.
export function hasMixedLabFields(params: URLSearchParams) {
  return (params.has('w') || params.has('g')) && hasPlannerFields(params);
}
