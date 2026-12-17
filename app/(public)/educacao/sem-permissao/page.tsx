import Link from "next/link";
import { AccountFrame } from "@/components/education/account-frame";

export const metadata = { title: "Sem permissão · IL Educação", robots: { index: false, follow: false } };

export default function EducationNoPermissionPage() {
  return (
    <AccountFrame title="Sem permissão" intro="Sua conta não tem o papel necessário para esta área da equipe educacional.">
      <Link href="/educacao/inicio" className="focus-ring font-semibold underline underline-offset-4">Voltar à IL Educação</Link>
    </AccountFrame>
  );
}
