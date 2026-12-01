import { matchesSearchTokens } from './search-normalization.ts';

export type WeaponPickerItem = {
  id: string;
  name: string;
  family: string;
  badge?: string;
  imageUrl?: string;
  meta?: string;
  tags?: readonly string[];
};

type PickerFocusTarget = { disabled?: boolean; focus: () => void };

export function restoreWeaponPickerFocus(
  trigger: PickerFocusTarget | null,
  fallback: PickerFocusTarget | null,
) {
  const target =
    trigger && !trigger.disabled
      ? trigger
      : fallback && !fallback.disabled
        ? fallback
        : null;
  target?.focus();
  return target !== null;
}

export function getWeaponPickerFamilies(items: readonly WeaponPickerItem[]) {
  return [...new Set(items.map(({ family }) => family))];
}

export function filterWeaponPickerItems(
  items: readonly WeaponPickerItem[],
  family: string,
  query: string,
) {
  return items.filter((item) => {
    if (family !== '全部' && item.family !== family) return false;
    return matchesSearchTokens(
      [item.name, item.family, item.meta ?? '', ...(item.tags ?? [])],
      query,
    );
  });
}
