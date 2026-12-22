import { DataWarning, ExperienceList } from "@/components/education/experience-list";
import { getEducationCategories } from "@/lib/education/queries";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Experiências · IL Educação" };

export default async function EducationCatalogPage() {
  const [{ dashboard, failed }, categories] = await Promise.all([loadStudentDashboard("/educacao/experiencias"), getEducationCategories()]);
  const groups = [
    ...categories.data.map((category) => ({ id: category.id, name: category.name, items: dashboard.byCategory.get(category.id) ?? [] })),
    { id: "sem-categoria", name: "Outros assuntos", items: dashboard.byCategory.get("sem-categoria") ?? [] }
  ].filter((group) => group.items.length > 0);
  return (
    <>
      <DataWarning show={failed} />
      <h1 className="text-3xl font-black">Experiências</h1>
      <p className="mt-2 text-neutral-600">Estudos organizados por assunto. Conteúdos exclusivos aparecem com cadeado.</p>
      <div className="mt-8 grid gap-10">
        {groups.length ? (
          groups.map((group) => (
            <section key={group.id} aria-labelledby={`assunto-${group.id}`}>
              <h2 id={`assunto-${group.id}`} className="mb-3 text-lg font-black">{group.name}</h2>
              <ExperienceList items={group.items} empty="" />
            </section>
          ))
        ) : (
          <ExperienceList items={[]} empty="As primeiras experiências estão em revisão técnica e serão publicadas em breve." />
        )}
      </div>
    </>
  );
}
