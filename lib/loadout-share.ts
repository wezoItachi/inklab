import type { EditableLoadoutSlot } from './loadouts.ts';
import { canPlaceAbilityInSlot } from './abilities.ts';
import { hasMixedLabFields } from './lab-share-fields.ts';
import { DATA_VERSION } from './data-release.ts';

export const LOCAL_LOADOUT_KEY = 'inklab:loadout:v1';
const MAX_ENCODED_SLOTS_LENGTH = 512;
const MAX_LOADOUT_QUERY_LENGTH = 2_048;

export type ShareableLoadout = {
  weaponId: string;
  slots: EditableLoadoutSlot[];
  focusAbilityId?: string;
};

const legacyWeaponIdAliases: Readonly<Record<string, string>> = {
  'shooter-short-cstm11': 'shooter-precision',
};

function hasDuplicateLoadoutFields(query: URLSearchParams) {
  return ['v', 'd', 'w', 'g', 'a'].some((key) => query.getAll(key).length > 1);
}

export function encodeLoadoutQuery(
  { weaponId, slots, focusAbilityId }: ShareableLoadout,
  dataVersion: string | null = DATA_VERSION,
) {
  const query = new URLSearchParams();
  query.set('v', '1');
  if (dataVersion) query.set('d', dataVersion);
  query.set('w', weaponId);
  query.set(
    'g',
    slots.map(([abilityId, ap]) => `${abilityId ?? '_'}.${ap}`).join(','),
  );
  if (focusAbilityId) query.set('a', focusAbilityId);
  return query.toString();
}

export function encodeLoadoutBuildKey({
  weaponId,
  slots,
}: Pick<ShareableLoadout, 'weaponId' | 'slots'>) {
  return encodeLoadoutQuery({ weaponId, slots });
}

export function buildLoadoutShareUrl(
  origin: string,
  pathname: string,
  loadout: ShareableLoadout,
  hash = '#lab',
) {
  const normalizedHash = hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '';
  return `${origin}${pathname}?${encodeLoadoutQuery(loadout)}${normalizedHash}`;
}

export function hasLoadoutShareQuery(search: string) {
  const hasField = (name: 'w' | 'g') =>
    new RegExp(
      `(?:^|[?&])(?:${name}|%${name.charCodeAt(0).toString(16)})(?:=|&|$)`,
    ).test(search);
  return hasField('w') && hasField('g');
}

export function getLoadoutShareDataVersion(search: string) {
  if (search.length > MAX_LOADOUT_QUERY_LENGTH) return undefined;
  const query = new URLSearchParams(search);
  if (query.getAll('d').length !== 1) return undefined;
  const version = query.get('d');
  return version && /^\d+\.\d+\.\d+$/.test(version) ? version : undefined;
}

export function decodeLoadoutQuery(
  search: string,
  weaponIds: ReadonlySet<string>,
  abilityIds: ReadonlySet<string>,
): ShareableLoadout | undefined {
  if (search.length > MAX_LOADOUT_QUERY_LENGTH) return undefined;
  const query = new URLSearchParams(search);
  if (hasMixedLabFields(query) || hasDuplicateLoadoutFields(query))
    return undefined;
  const version = query.get('v');
  if (version !== null && version !== '1') return undefined;
  const dataVersion = query.get('d');
  if (dataVersion !== null && !/^\d+\.\d+\.\d+$/.test(dataVersion))
    return undefined;
  const encodedWeaponId = query.get('w');
  const weaponId = encodedWeaponId
    ? (legacyWeaponIdAliases[encodedWeaponId] ?? encodedWeaponId)
    : null;
  const encodedSlots = query.get('g');
  const encodedFocusAbilityId = query.get('a');
  const focusAbilityId =
    encodedFocusAbilityId && abilityIds.has(encodedFocusAbilityId)
      ? encodedFocusAbilityId
      : null;
  if (
    !weaponId ||
    !weaponIds.has(weaponId) ||
    !encodedSlots ||
    encodedSlots.length > MAX_ENCODED_SLOTS_LENGTH
  )
    return undefined;

  const encodedSlotList = encodedSlots.split(',');
  if (encodedSlotList.length !== 12) return undefined;
  const slots = encodedSlotList.map(
    (encoded): EditableLoadoutSlot | undefined => {
      const separator = encoded.lastIndexOf('.');
      if (separator < 1) return undefined;
      const abilityId = encoded.slice(0, separator);
      const encodedAp = encoded.slice(separator + 1);
      if (
        (abilityId !== '_' && !abilityIds.has(abilityId)) ||
        (encodedAp !== '3' && encodedAp !== '10')
      )
        return undefined;
      const ap = encodedAp === '10' ? 10 : 3;
      return [abilityId === '_' ? null : abilityId, ap];
    },
  );

  if (slots.some((slot) => !slot)) return undefined;
  const validSlots = slots as EditableLoadoutSlot[];
  if (validSlots.some(([, ap], index) => ap !== (index % 4 === 0 ? 10 : 3)))
    return undefined;
  if (
    validSlots.some(
      ([abilityId], index) =>
        abilityId !== null && !canPlaceAbilityInSlot(abilityId, index),
    )
  )
    return undefined;
  return focusAbilityId
    ? { weaponId, slots: validSlots, focusAbilityId }
    : { weaponId, slots: validSlots };
}
