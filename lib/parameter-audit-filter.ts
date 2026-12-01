import type {
  MainWeaponParameterField,
  ParameterVerificationStatus,
} from '@/database/schema';

export type ParameterAuditStatusFilter = 'all' | ParameterVerificationStatus;

const normalizeParameterSearchText = (value: string) =>
  value
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/\s+/g, ' ');

export function filterParameterAuditFields(
  fields: readonly MainWeaponParameterField[],
  status: ParameterAuditStatusFilter,
  query: string,
) {
  const tokens = normalizeParameterSearchText(query).split(' ').filter(Boolean);
  return fields.filter((field) => {
    if (status !== 'all' && field.status !== status) return false;
    if (tokens.length === 0) return true;
    const searchableText = [
      field.label,
      field.key,
      field.note,
      field.unit ?? '',
      field.value === null ? '' : String(field.value),
    ]
      .map(normalizeParameterSearchText)
      .join('\n');
    return tokens.every((token) => searchableText.includes(token));
  });
}
