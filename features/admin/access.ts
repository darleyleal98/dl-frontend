export function isAdminRole(role: string | undefined): boolean {
  const value = role?.trim().toLowerCase();
  return value === "admin" || value === "superadmin";
}
