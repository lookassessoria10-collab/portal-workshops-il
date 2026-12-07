// Papéis e permissões da IL Educação. Separados de lib/domain/permissions.ts (painel atual):
// nenhum papel daqui concede permissão do portal e vice-versa.
// Espelha as funções SQL education_is_admin / education_can_edit / education_is_staff.

export const educationStaffRoles = ["educationAdmin", "educationEditor", "technicalReviewer"] as const;
export type EducationStaffRole = (typeof educationStaffRoles)[number];

export type EducationPermission =
  | "viewEducationPanel"
  | "editExperiences"
  | "submitForReview"
  | "reviewExperiences"
  | "publishExperiences"
  | "archiveExperiences"
  | "manageMedia"
  | "manageCategories"
  | "manageInvitations"
  | "manageAccess"
  | "manageStudents"
  | "manageStaffRoles"
  | "viewEducationMetrics"
  | "viewEducationAudit";

const staffPermissions: Record<EducationStaffRole, readonly EducationPermission[]> = {
  educationAdmin: [
    "viewEducationPanel",
    "editExperiences",
    "submitForReview",
    "reviewExperiences",
    "publishExperiences",
    "archiveExperiences",
    "manageMedia",
    "manageCategories",
    "manageInvitations",
    "manageAccess",
    "manageStudents",
    "manageStaffRoles",
    "viewEducationMetrics",
    "viewEducationAudit"
  ],
  educationEditor: ["viewEducationPanel", "editExperiences", "submitForReview", "manageMedia", "manageCategories"],
  technicalReviewer: ["viewEducationPanel", "reviewExperiences"]
};

export const educationRoleLabels: Record<EducationStaffRole, string> = {
  educationAdmin: "Administrador educacional",
  educationEditor: "Editor educacional",
  technicalReviewer: "Revisor técnico"
};

export function isEducationStaffRole(value: unknown): value is EducationStaffRole {
  return typeof value === "string" && (educationStaffRoles as readonly string[]).includes(value);
}

export function hasEducationPermission(roles: readonly string[] | null | undefined, permission: EducationPermission) {
  if (!roles?.length) return false;
  return roles.some((role) => isEducationStaffRole(role) && staffPermissions[role].includes(permission));
}
