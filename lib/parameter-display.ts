import type { MainWeaponParameterField } from '../database/schema.ts';

const parameterUnitLabels: Readonly<Record<string, string>> = {
  arrows: '发',
  boolean: '—',
  count: '数量',
  damage: '伤害',
  degrees: '°',
  frames: '帧',
  groups: '组',
  hp: 'HP',
  internal: '内部值',
  'internal/frame': '内部值/帧',
  percent: '%',
  'percent/frame': '%/帧',
  percent_per_frame: '%/帧',
  ratio: '倍率',
};

export function formatParameterValue(field: MainWeaponParameterField) {
  if (field.status === 'not-applicable') return '不适用';
  if (field.value === null) return '待录入';
  if (typeof field.value === 'boolean') return field.value ? '是' : '否';
  return String(field.value);
}

export function formatParameterUnit(unit: string | null) {
  if (unit === null) return '—';
  return parameterUnitLabels[unit] ?? unit;
}
