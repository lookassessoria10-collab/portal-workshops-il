import { CatalogBrowser } from "@/components/education/catalog-browser";
import { DataWarning, PageTitle } from "@/components/education/experience-list";
import { getEducationCategories } from "@/lib/education/queries";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Experiências · IL Educação" };

export default async function EducationCatalogPage() {
  const [{ dashboard, failed }, categories] = await Promise.all([loadStudentDashboard("/educacao/experiencias"), getEducationCategories()]);
  const known = new Set(categories.data.map((category) => category.id));
  const groups = [
    ...categories.data.map((category) => ({ id: category.id, name: category.name, items: dashboard.byCategory.get(category.id) ?? [] })),
    // Também reúne itens cujo assunto foi desativado ou não pôde ser carregado.
    { id: "sem-categoria", name: "Outros assuntos", items: dashboard.items.filter((item) => !item.categoryId || !known.has(item.categoryId)) }
  ].filter((group) => group.items.length > 0);
  return (
    <>
      <DataWarning show={failed} />
      <PageTitle title="Explorar">Escolha pelo assunto ou pelo jeito de estudar. Conteúdos exclusivos aparecem com cadeado.</PageTitle>
      <CatalogBrowser groups={groups} />
    </>
  );
}
