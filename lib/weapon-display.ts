export const UNREVIEWED_WEAPON_ROLE = '打法定位待验证';

export function hasReviewedWeaponRole(weapon: { role: string }) {
  return weapon.role !== UNREVIEWED_WEAPON_ROLE;
}

export function getWeaponDisplayRole(weapon: { role: string }) {
  return hasReviewedWeaponRole(weapon)
    ? weapon.role
    : '套装已载入 · 个体定位待验证';
}
