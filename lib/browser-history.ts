export type HistoryWriter = Pick<History, 'replaceState'>;

export function tryReplaceHistoryUrl(history: HistoryWriter, url: string) {
  try {
    history.replaceState(null, '', url);
    return true;
  } catch {
    return false;
  }
}
