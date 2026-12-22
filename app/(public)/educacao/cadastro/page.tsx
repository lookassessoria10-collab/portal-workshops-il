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
        <Link href="/educacao#demonstracao" className="focus-ring edu-btn edu-btn-red">
          Experimentar a demonstração
        </Link>
      </AccountFrame>
    );
  }
  return (
    <AccountFrame
      title="Criar conta gratuita"
      intro={<>Já tem conta? <Link href="/educacao/entrar" className="font-semibold text-edu-ink underline underline-offset-4">Entrar</Link>.</>}
      aside={
        <ul className="grid gap-4">
          <li><strong className="text-edu-ink">Só o necessário.</strong> Pedimos e-mail e senha agora; nome e profissão depois da confirmação.</li>
          <li><strong className="text-edu-ink">Sem dados de pacientes.</strong> A plataforma é exclusivamente educacional.</li>
          <li><strong className="text-edu-ink">Recebeu um convite?</strong> Abra o link do convite: ele será aplicado depois do cadastro.</li>
        </ul>
      }
    >
      <SignUpForm />
    </AccountFrame>
  );
}
