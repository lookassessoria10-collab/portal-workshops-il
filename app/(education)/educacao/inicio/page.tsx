import { StudentHome } from "@/components/education/student-home";
import { activeGrants } from "@/lib/education/access";
import { loadStudentDashboard } from "@/lib/education/student-page";
import { firstName } from "@/lib/utils";

export const metadata = { title: "Início · IL Educação" };

export default async function EducationHomePage() {
  const { context, dashboard, grants, failed } = await loadStudentDashboard("/educacao/inicio");
  return <StudentHome name={firstName(context.profile.fullName)} dashboard={dashboard} grants={activeGrants(grants)} failed={failed} />;
}
