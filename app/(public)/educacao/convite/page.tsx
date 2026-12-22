import { cookies } from "next/headers";
import { AccountFrame } from "@/components/education/account-frame";
import { InvitationRedeemForm } from "@/components/education/auth-forms";
import { normalizeInvitationToken } from "@/lib/education/invitations";
import { isEducationSignupOpen } from "@/lib/education/signup";

// O token aparece na URL: não enviar como Referer para outros sites nem indexar.
export const metadata = { title: "Convite · IL Educação", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function EducationInvitationPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const token = normalizeInvitationToken(params.token);
  const hasPending = Boolean((await cookies()).get("il_edu_convite")?.value);
  return (
    <AccountFrame
      title="Convite IL Educação"
      intro={`Convites são individuais e liberam conteúdos selecionados por um período. ${isEducationSignupOpen() ? "Para usar, entre ou crie sua conta com o seu e-mail." : "Para usar, entre com a sua conta."}`}
      aside={<p>Recebeu este link de outra pessoa? Convites são pessoais. Fale com a equipe da IL para receber o seu.</p>}
    >
      {params.token && !token ? (
        <p role="alert" className="rounded-xl bg-edu-warnSoft p-4 font-semibold">Este link de convite está incompleto. Confira a mensagem recebida.</p>
      ) : (
        <InvitationRedeemForm signupOpen={isEducationSignupOpen()} token={token} hasPending={hasPending} />
      )}
    </AccountFrame>
  );
}
