import Link from "next/link";
import { DataWarning, EmptyState, ExperienceGrid, PageTitle } from "@/components/education/experience-list";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Meus estudos · IL Educação" };

export default async function EducationMyStudiesPage() {
  const { dashboard, failed } = await loadStudentDashboard("/educacao/meus-estudos");
  const inProgress = dashboard.items.filter((item) => item.status === "inProgress");
  const completed = dashboard.items.filter((item) => item.status === "completed");
  return (
    <>
      <DataWarning show={failed} />
      <PageTitle title="Meus estudos">Seu histórico de aprendizagem. Só você vê esta página.</PageTitle>
      <section>
        <h2 className="mb-5 text-2xl font-extrabold sm:text-3xl">Em andamento</h2>
        <ExperienceGrid
          items={inProgress}
          empty={
            <EmptyState kind="timeline" title="Nenhum estudo em andamento">
              <Link href="/educacao/experiencias" className="focus-ring rounded font-semibold text-edu-ink underline underline-offset-4">Escolher uma experiência</Link>
            </EmptyState>
          }
        />
      </section>
      {completed.length > 0 && (
        <section className="mt-14">
          <h2 className="mb-5 text-2xl font-extrabold sm:text-3xl">Concluídas</h2>
          <ExperienceGrid items={completed} empty={null} />
        </section>
      )}
    </>
  );
}
