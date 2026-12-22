import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/education/account-frame";
import { SignUpForm } from "@/components/education/auth-forms";
import { isEducationSignupOpen, signupClosedMessage } from "@/lib/education/signup";
import { getEducationContext } from "@/lib/education/auth";

export const metadata = { title: "Criar conta · IL Educação", robots: { index: false, follow: false } };

export default async function EducationSignUpPage() {
  const context = await getEducationContext().catch(() => null);
  if (context) redirect(context.profile ? "/educacao/inicio" : "/educacao/boas-vindas");
  if (!isEducationSignupOpen()) {
    return (
      <AccountFrame title="Cadastro em breve" intro={signupClosedMessage}>
        <Link href="/educacao#demonstracao" className="focus-ring inline-flex min-h-11 items-center rounded-full bg-il-black px-5 text-sm font-semibold text-white">
          Experimentar a demonstração
        </Link>
      </AccountFrame>
    );
  }
  return (
    <AccountFrame
      title="Criar conta gratuita"
      intro={<>Já tem conta? <Link href="/educacao/entrar" className="font-semibold text-il-black underline underline-offset-4">Entrar</Link>.</>}
      aside={
        <ul className="grid gap-3">
          <li><strong>Só o necessário.</strong> Pedimos e-mail e senha agora; nome e profissão depois da confirmação.</li>
          <li><strong>Sem dados de pacientes.</strong> A plataforma é exclusivamente educacional.</li>
          <li><strong>Recebeu um convite?</strong> Abra o link do convite: ele será aplicado depois do cadastro.</li>
        </ul>
      }
    >
      <SignUpForm />
    </AccountFrame>
  );
}
