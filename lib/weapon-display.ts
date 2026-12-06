export function getWeaponDisplayRole(weapon: { role: string }) {
  return weapon.role === '打法定位待验证'
    ? '套装已载入 · 个体定位待验证'
    : weapon.role;
}
