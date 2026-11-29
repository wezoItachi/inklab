import { clonePresetSlots, type EditableLoadoutSlot } from './loadouts.ts';
import {
  decodeLoadoutQuery,
  getLoadoutShareDataVersion,
  type ShareableLoadout,
} from './loadout-share.ts';
import { getAbility } from './abilities.ts';

export type EditorState = ShareableLoadout & {
  activePreset: number;
  focus: string;
  selectedSlot: number;
};

export type RestoredEditorState = {
  source: 'url' | 'local' | 'default';
  state: EditorState;
};

export function getRestoredEditorDataVersion({
  source,
  urlSearch,
  savedSearch,
}: Pick<RestoredEditorState, 'source'> & {
  urlSearch: string;
  savedSearch?: string | null;
}) {
  if (source === 'url') return getLoadoutShareDataVersion(urlSearch);
  if (source === 'local' && savedSearch)
    return getLoadoutShareDataVersion(savedSearch);
  return undefined;
}

export function getFocusedAbilitySlotIndex(
  slots: readonly EditableLoadoutSlot[],
  focusAbilityId: string,
) {
  const equippedFocusIndex = slots.findIndex(
    ([abilityId]) => abilityId === focusAbilityId,
  );
  if (equippedFocusIndex >= 0) return equippedFocusIndex;
  const focusGroup = getAbility(focusAbilityId)?.group;
  return focusGroup === '服装限定' ? 4 : focusGroup === '鞋子限定' ? 8 : 0;
}

function customEditorState(loadout: ShareableLoadout): EditorState {
  const focus =
    loadout.focusAbilityId ??
    loadout.slots.find(([abilityId]) => abilityId !== null)?.[0] ??
    'iss';
  return {
    ...loadout,
    slots: loadout.slots.map(
      ([abilityId, ap]) => [abilityId, ap] as EditableLoadoutSlot,
    ),
    activePreset: -1,
    focus,
    selectedSlot: getFocusedAbilitySlotIndex(loadout.slots, focus),
  };
}

export function createDefaultEditorState(defaultWeaponId: string): EditorState {
  const slots = clonePresetSlots(0);
  return {
    weaponId: defaultWeaponId,
    slots,
    activePreset: 0,
    focus: slots[0][0],
    selectedSlot: 0,
  };
}

export function resolveInitialEditorState({
  urlSearch,
  savedSearch,
  defaultWeaponId,
  weaponIds,
  abilityIds,
}: {
  urlSearch: string;
  savedSearch?: string | null;
  defaultWeaponId: string;
  weaponIds: ReadonlySet<string>;
  abilityIds: ReadonlySet<string>;
}): RestoredEditorState {
  const fromUrl = decodeLoadoutQuery(urlSearch, weaponIds, abilityIds);
  if (fromUrl) return { source: 'url', state: customEditorState(fromUrl) };

  const fromLocal = savedSearch
    ? decodeLoadoutQuery(savedSearch, weaponIds, abilityIds)
    : undefined;
  if (fromLocal)
    return { source: 'local', state: customEditorState(fromLocal) };

  return {
    source: 'default',
    state: createDefaultEditorState(defaultWeaponId),
  };
}
