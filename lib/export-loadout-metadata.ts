export function normalizeCardText(value: string, maxLength: number) {
  const normalized = value
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(normalized).slice(0, maxLength).join('');
}

export function normalizeTags(value: string) {
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const tag of value
    .split(/[\s,，、]+/)
    .map((item) => normalizeCardText(item, 20))
    .filter(Boolean)) {
    const key = tag.normalize('NFKC').toLocaleLowerCase('zh-CN');
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
    if (tags.length === 5) break;
  }
  return tags;
}
