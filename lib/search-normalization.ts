export function normalizeSearchText(value: string) {
  return value
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('zh-CN')
    .replace(/\s+/g, ' ');
}

export function matchesSearchTokens(values: readonly string[], query: string) {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const searchableText = values.map(normalizeSearchText).join('\n');
  return tokens.every((token) => searchableText.includes(token));
}
