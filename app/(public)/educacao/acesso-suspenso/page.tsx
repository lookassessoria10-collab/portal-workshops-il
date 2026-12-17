import { educationSignOutAction } from "@/app/actions/education-auth";
import { AccountFrame } from "@/components/education/account-frame";
import { Button } from "@/components/ui/button";

export const metadata = { title: "Acesso suspenso · IL Educação", robots: { index: false, follow: false } };

export default function EducationSuspendedPage() {
  return (
    <AccountFrame title="Acesso educacional suspenso" intro="Seu acesso à IL Educação está suspenso no momento. Fale com a equipe da IL para mais informações.">
      <form action={educationSignOutAction}><Button type="submit" variant="secondary">Sair</Button></form>
    </AccountFrame>
  );
}
