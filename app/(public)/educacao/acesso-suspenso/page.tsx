import { educationSignOutAction } from "@/app/actions/education-auth";
import { AccountFrame } from "@/components/education/account-frame";

export const metadata = { title: "Acesso suspenso · IL Educação", robots: { index: false, follow: false } };

export default function EducationSuspendedPage() {
  return (
    <AccountFrame title="Acesso educacional suspenso" intro="Seu acesso à IL Educação está suspenso no momento. Fale com a equipe da IL para mais informações.">
      <form action={educationSignOutAction}><button type="submit" className="focus-ring edu-btn edu-btn-line">Sair</button></form>
    </AccountFrame>
  );
}
