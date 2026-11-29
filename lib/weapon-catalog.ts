import mainWeaponDatabaseJson from '../database/main-weapons.v12.0.0.json' with { type: 'json' };
import databaseManifest from '../database/manifest.json' with { type: 'json' };
import specialWeaponDatabaseJson from '../database/special-weapons.v12.0.0.json' with { type: 'json' };
import subWeaponDatabaseJson from '../database/sub-weapons.v12.0.0.json' with { type: 'json' };
import weaponKitDatabaseJson from '../database/weapon-kits.v12.0.0.json' with { type: 'json' };
import {
  validateGameDatabase,
  type MainWeaponDatabase,
  type SpecialWeaponDatabase,
  type SubWeaponDatabase,
  type WeaponFamily,
  type WeaponKitDatabase,
  type WeaponRecord,
} from '../database/schema.ts';

const mainWeaponDatabase = mainWeaponDatabaseJson as MainWeaponDatabase;
const subWeaponDatabase = subWeaponDatabaseJson as SubWeaponDatabase;
const specialWeaponDatabase =
  specialWeaponDatabaseJson as SpecialWeaponDatabase;
const weaponKitDatabase = weaponKitDatabaseJson as WeaponKitDatabase;

export const weaponCatalogDatabases = {
  main: mainWeaponDatabase,
  sub: subWeaponDatabase,
  special: specialWeaponDatabase,
  kits: weaponKitDatabase,
} as const;

validateGameDatabase(
  mainWeaponDatabase,
  subWeaponDatabase,
  specialWeaponDatabase,
  weaponKitDatabase,
);

const subWeaponsById = new Map(
  subWeaponDatabase.subWeapons.map((sub) => [sub.id, sub]),
);
const specialWeaponsById = new Map(
  specialWeaponDatabase.specialWeapons.map((special) => [special.id, special]),
);
const kitsByWeaponId = new Map(
  weaponKitDatabase.kits.map((kit) => [kit.weaponId, kit]),
);

export const DATA_VERSION = mainWeaponDatabase.gameVersion;
export const COMPATIBLE_CLIENT_VERSION =
  databaseManifest.compatibleClientVersion;
export const DATA_UPDATED_AT = databaseManifest.updatedAt;
export const DATASET_STATUS = mainWeaponDatabase.datasetStatus;
export const WEAPON_FAMILIES: readonly WeaponFamily[] = [
  '射击枪',
  '爆破枪',
  '滚筒',
  '画笔',
  '蓄力枪',
  '泼桶',
  '加特林',
  '双枪',
  '伞',
  '弓',
  '刮水刀',
];

export const weapons: readonly WeaponRecord[] = mainWeaponDatabase.weapons.map(
  (weapon) => {
    const kit = kitsByWeaponId.get(weapon.id)!;
    const sub = subWeaponsById.get(kit.subId)!;
    const special = specialWeaponsById.get(kit.specialId)!;
    return {
      ...weapon,
      sub: {
        id: sub.id,
        name: sub.name,
        baseInkCost: sub.baseInkCost,
        inkSaverLevel: sub.inkSaverLevel,
        inkCostSource: sub.inkCostSource,
        inkSaverLevelSource: sub.inkSaverLevelSource,
        subPowerEffect: sub.subPowerEffect,
        subPowerDoesNotChange: sub.subPowerDoesNotChange,
      },
      specialId: special.id,
      special: special.name,
      recommendedPreset: kit.recommendedPreset,
    };
  },
);

export type Weapon = WeaponRecord;
export type { WeaponFamily };

export function getWeapon(weaponId: string): Weapon {
  return weapons.find((weapon) => weapon.id === weaponId) ?? weapons[0];
}
