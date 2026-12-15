import { requireEducationStudent } from "@/lib/education/auth";
import { buildDashboard } from "@/lib/education/dashboard";
import { getCatalog, getStudentData } from "@/lib/education/queries";

/** Carrega sessão (com verificação de acesso), catálogo visível e dados do próprio aluno. */
export async function loadStudentDashboard(next: string) {
  const context = await requireEducationStudent({ next });
  const [catalog, student] = await Promise.all([getCatalog(), getStudentData(context.userId)]);
  const dashboard = buildDashboard({
    catalog: catalog.data,
    progress: student.progress,
    favorites: student.favorites,
    grants: student.grants,
    interestCategoryIds: context.profile.preferences?.interestCategoryIds ?? [],
    studentStatus: context.profile.status
  });
  return { context, dashboard, grants: student.grants, failed: catalog.failed || student.failed };
}
