export function normalizeTags(value: string) {
  return [
    ...new Set(
      value
        .split(/[\s,，、]+/)
        .map((tag) => tag.trim())
        .filter(Boolean),
    ),
  ].slice(0, 5);
}
