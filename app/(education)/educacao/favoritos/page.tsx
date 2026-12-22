import Link from "next/link";
import { DataWarning, EmptyState, ExperienceGrid, PageTitle } from "@/components/education/experience-list";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Favoritos · IL Educação" };

export default async function EducationFavoritesPage() {
  const { dashboard, failed } = await loadStudentDashboard("/educacao/favoritos");
  return (
    <>
      <DataWarning show={failed} />
      <PageTitle title="Favoritos">Experiências que você guardou para rever.</PageTitle>
      <ExperienceGrid
        items={dashboard.favorites}
        empty={
          <EmptyState kind="interactiveLesson" title="Nada guardado ainda">
            Toque no coração de uma experiência para encontrá-la aqui.{" "}
            <Link href="/educacao/experiencias" className="focus-ring rounded font-semibold text-edu-ink underline underline-offset-4">Explorar</Link>
          </EmptyState>
        }
      />
    </>
  );
}
