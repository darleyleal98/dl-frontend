export function isAdminRole(role: string | undefined): boolean {
  const value = role?.trim().toLowerCase();
  return value === "admin" || value === "superadmin";
}

/** Só `superadmin` estorna. A API confere de novo. */
export function isSuperadminRole(role: string | undefined): boolean {
  return role?.trim().toLowerCase() === "superadmin";
}
