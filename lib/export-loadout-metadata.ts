export function normalizeCardText(value: string, maxLength: number) {
  return value
    .replace(/\p{Cc}+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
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
