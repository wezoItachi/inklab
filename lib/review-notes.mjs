// The offline review sheet embeds this module. No network, storage or catalog side effects.
export const reviewFields = {
  battle: [
    '适用模式',
    '射程语境',
    '常见站位与职责',
    '打法分歧与限制',
    '依据与版本',
  ],
  salmon: [
    '职能',
    '射程与机动',
    '清杂与对单',
    '涂地',
    '事件特殊机制与限制',
    '依据与版本',
  ],
};
export function reviewStatus(record) {
  if (!record || !record.some((s) => s.trim())) return '未记录';
  return record.every((s) => s.trim()) ? '待复核' : '记录中';
}
export function filterQueue(entries, notes, { mode, family, status, query }) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  return entries.filter(
    (e) =>
      (!mode || e.mode === mode) &&
      (!family || e.family === family) &&
      (!status || reviewStatus(notes[e.id]) === status) &&
      terms.every((term) =>
        [e.name, e.id, e.hint, e.family, ...(notes[e.id] ?? [])]
          .join(' ')
          .toLowerCase()
          .includes(term),
      ),
  );
}
export function exportNotes({ data, client }, notes) {
  return { format: 'inklab-review-v1', data, client, notes };
}
// Validate the complete file before merging. A local draft always wins.
export function mergeNotes(dataset, current, file) {
  if (
    file?.format !== 'inklab-review-v1' ||
    file.data !== dataset.data ||
    file.client !== dataset.client
  )
    throw new Error('格式或版本不一致，请使用对应版本的记录。');
  if (
    !file.notes ||
    typeof file.notes !== 'object' ||
    Array.isArray(file.notes)
  )
    throw new Error('记录格式无效。');
  const ids = new Map(dataset.entries.map((e) => [e.id, e.mode]));
  const notes = { ...current };
  let added = 0,
    skipped = 0;
  for (const [id, values] of Object.entries(file.notes)) {
    const mode = ids.get(id);
    if (
      !mode ||
      !Array.isArray(values) ||
      values.length !== reviewFields[mode].length ||
      !values.every((s) => typeof s === 'string' && s.length <= 1000)
    )
      throw new Error('存在未知武器、缺失字段或超长记录。');
    if (reviewStatus(values) === '未记录') continue;
    if (Object.hasOwn(notes, id)) {
      skipped++;
      continue;
    }
    notes[id] = values.slice();
    added++;
  }
  return { notes, added, skipped };
}
