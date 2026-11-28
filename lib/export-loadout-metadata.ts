export function normalizeCardText(value: string, maxLength: number) {
  const normalized = value
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(normalized).slice(0, maxLength).join('');
}

export function normalizeTags(value: string) {
  return [
    ...new Set(
      value
        .split(/[\s,，、]+/)
        .map((tag) => normalizeCardText(tag, 20))
        .filter(Boolean),
    ),
  ].slice(0, 5);
}
