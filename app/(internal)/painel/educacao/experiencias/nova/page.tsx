import { EducationStaffShell } from "@/components/education/staff/staff-shell";
import { NewExperienceForm } from "@/components/education/staff/staff-forms";
import { getEducationCategories } from "@/lib/education/queries";
import { loadStaffPage } from "@/lib/education/staff-page";

export const metadata = { title: "Nova experiência · IL Educação", robots: { index: false, follow: false } };

export default async function NewExperiencePage() {
  const { context, isInternal } = await loadStaffPage("editExperiences");
  const categories = await getEducationCategories();
  return (
    <EducationStaffShell roles={context.staffRoles} email={context.email} isInternal={isInternal}>
      <h1 className="text-3xl font-black">Nova experiência</h1>
      <p className="mt-1 text-neutral-600">Escolha um modelo editável. Os textos “[Substituir: …]” indicam onde entra o conteúdo revisado.</p>
      <div className="surface mt-6 max-w-4xl rounded-[1.5rem] p-6"><NewExperienceForm categories={categories.data} /></div>
    </EducationStaffShell>
  );
}
