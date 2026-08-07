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
  | "readReports";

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
    "readReports"
  ],
  editor: [
    "manageWorkshops",
    "publishWorkshops",
    "manageRegistrations",
    "openWhatsapp",
    "exportRegistrations",
    "readReports"
  ],
  support: ["manageRegistrations", "openWhatsapp", "exportRegistrations", "readReports"],
  readOnly: ["readReports"]
};

export function hasPermission(role: Role | null | undefined, permission: Permission) {
  if (!role) return false;
  return rolePermissions[role]?.includes(permission) ?? false;
}
