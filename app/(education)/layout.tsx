import { EducationShell } from "@/components/education/education-shell";
import { requireEducationStudent } from "@/lib/education/auth";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

// Área autenticada do aluno. Cada página também chama requireEducationStudent: o layout
// sozinho não basta como proteção (layouts não re-renderizam em toda navegação).
export default async function EducationAreaLayout({ children }: { children: React.ReactNode }) {
  const context = await requireEducationStudent();
  return <EducationShell name={context.profile.fullName}>{children}</EducationShell>;
}
