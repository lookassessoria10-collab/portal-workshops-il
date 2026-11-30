export type Role = "admin" | "editor" | "support" | "readOnly";

export type Permission =
  | "manageUsers"
  | "manageSettings"
  | "manageWorkshops"
  | "publishWorkshops"
  | "manageRegistrations"
  | "openWhatsapp"
  | "exportRegistrations"
  | "viewAuditLogs"
  | "anonymizeRegistrations"
  | "readReports"
  | "manageAds";

const rolePermissions: Record<Role, Permission[]> = {
  admin: [
    "manageUsers",
    "manageSettings",
    "manageWorkshops",
    "publishWorkshops",
    "manageRegistrations",
    "openWhatsapp",
    "exportRegistrations",
    "viewAuditLogs",
    "anonymizeRegistrations",
    "readReports",
    "manageAds"
  ],
  editor: [
    "manageWorkshops",
    "publishWorkshops",
    "manageRegistrations",
    "openWhatsapp",
    "exportRegistrations",
    "readReports",
    "manageAds"
  ],
  support: ["manageRegistrations", "openWhatsapp", "exportRegistrations", "readReports"],
  readOnly: ["readReports"]
};

export function hasPermission(role: Role | null | undefined, permission: Permission) {
  if (!role) return false;
  return rolePermissions[role]?.includes(permission) ?? false;
}
