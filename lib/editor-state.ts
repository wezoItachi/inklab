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

export type ImportedBuildState = {
  dataVersion: string | null;
  source: 'url' | 'local';
};

export function describeImportedBuild(
  imported: ImportedBuildState,
  currentDataVersion: string,
) {
  if (imported.dataVersion)
    return {
      short:
        imported.source === 'local'
          ? `由参数 ${imported.dataVersion} 的本机配装恢复 · 当前按 ${currentDataVersion} 重新计算`
          : `由参数 ${imported.dataVersion} 链接导入 · 当前按 ${currentDataVersion} 重新计算`,
      announcement:
        imported.source === 'local'
          ? `已恢复参数数据 ${imported.dataVersion} 的本机配装；当前页面按 ${currentDataVersion} 数据重新计算。`
          : `已从参数数据 ${imported.dataVersion} 的分享链接导入；当前页面按 ${currentDataVersion} 数据重新计算。`,
    };
  return {
    short:
      imported.source === 'local'
        ? `由未记录参数版本的本机旧配装恢复 · 当前按 ${currentDataVersion} 重新计算`
        : `由未记录参数版本的旧链接导入 · 当前按 ${currentDataVersion} 重新计算`,
    announcement:
      imported.source === 'local'
        ? `已恢复未记录参数版本的本机旧配装；当前页面按 ${currentDataVersion} 数据重新计算。`
        : `已从未记录参数版本的旧分享链接导入；当前页面按 ${currentDataVersion} 数据重新计算。`,
  };
}

export function getPersistedBuildDataVersion({
  restoredSource,
  restoredDataVersion,
  restoredStateKey,
  currentStateKey,
  currentDataVersion,
}: {
  restoredSource: ImportedBuildState['source'] | null;
  restoredDataVersion: string | null;
  restoredStateKey: string | null;
  currentStateKey: string;
  currentDataVersion: string;
}): string | null {
  return restoredSource === 'local' && restoredStateKey === currentStateKey
    ? restoredDataVersion
    : currentDataVersion;
}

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
