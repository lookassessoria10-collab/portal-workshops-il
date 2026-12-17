import { DataWarning, ExperienceList } from "@/components/education/experience-list";
import { loadStudentDashboard } from "@/lib/education/student-page";

export const metadata = { title: "Favoritos · IL Educação" };

export default async function EducationFavoritesPage() {
  const { dashboard, failed } = await loadStudentDashboard("/educacao/favoritos");
  return (
    <>
      <DataWarning show={failed} />
      <h1 className="text-3xl font-black">Favoritos</h1>
      <p className="mt-2 text-neutral-600">Experiências que você marcou para rever.</p>
      <div className="mt-8">
        <ExperienceList items={dashboard.favorites} empty="Marque experiências como favoritas para encontrá-las aqui." />
      </div>
    </>
  );
}
