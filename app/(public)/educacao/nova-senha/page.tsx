import Link from "next/link";
import { AccountFrame } from "@/components/education/account-frame";
import { NewPasswordForm } from "@/components/education/auth-forms";
import { getEducationContext } from "@/lib/education/auth";

export const metadata = { title: "Nova senha · IL Educação", robots: { index: false, follow: false } };

export default async function EducationNewPasswordPage() {
  const context = await getEducationContext().catch(() => null);
  return (
    <AccountFrame title="Definir nova senha">
      {context ? (
        <NewPasswordForm />
      ) : (
        <p className="text-sm leading-6">
          O link de recuperação expirou ou não foi aberto neste navegador.{" "}
          <Link href="/educacao/entrar" className="font-semibold underline underline-offset-4">Solicite um novo link</Link>.
        </p>
      )}
    </AccountFrame>
  );
}
