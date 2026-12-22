import { DataWarning, ExperienceList } from "@/components/education/experience-list";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Meus estudos · IL Educação" };

export default async function EducationMyStudiesPage() {
  const { dashboard, failed } = await loadStudentDashboard("/educacao/meus-estudos");
  const inProgress = dashboard.items.filter((item) => item.status === "inProgress");
  const completed = dashboard.items.filter((item) => item.status === "completed");
  return (
    <>
      <DataWarning show={failed} />
      <h1 className="text-3xl font-black">Meus estudos</h1>
      <p className="mt-2 text-neutral-600">Seu histórico de aprendizagem. Ninguém além de você vê esta página.</p>
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-black">Em andamento</h2>
        <ExperienceList items={inProgress} empty="Você ainda não começou nenhuma experiência." />
      </section>
      <section className="mt-10">
        <h2 className="mb-3 text-lg font-black">Concluídas</h2>
        <ExperienceList items={completed} empty="Suas experiências concluídas aparecerão aqui." />
      </section>
    </>
  );
}
