import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/education/account-frame";
import { RecoveryForm, SignInForm } from "@/components/education/auth-forms";
import { getEducationContext } from "@/lib/education/auth";
import { isEducationSignupOpen, signupClosedMessage } from "@/lib/education/signup";
import { safeEducationRedirect } from "@/lib/education/schemas";

export const metadata = { title: "Entrar · IL Educação", robots: { index: false, follow: false } };

export default async function EducationSignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const next = safeEducationRedirect(params.next);
  const context = await getEducationContext().catch(() => null);
  if (context?.profile || (context && next.startsWith("/painel/educacao"))) redirect(next);
  if (context && !context.profile) redirect("/educacao/boas-vindas");
  const linkError = params.erro === "link" ? "O link expirou ou já foi usado. Entre com e-mail e senha ou peça um novo link." : undefined;
  return (
    <AccountFrame
      title="Entrar na IL Educação"
      intro={isEducationSignupOpen() ? <>Ainda não tem conta? <Link href="/educacao/cadastro" className="font-semibold text-il-black underline underline-offset-4">Cadastre-se gratuitamente</Link>.</> : signupClosedMessage}
      aside={
        <details className="lg-panel rounded-[1.5rem] p-5">
          <summary className="focus-ring cursor-pointer rounded font-bold">Esqueci minha senha</summary>
          <div className="mt-4"><RecoveryForm /></div>
        </details>
      }
    >
      <SignInForm next={next} initialError={linkError} />
    </AccountFrame>
  );
}
