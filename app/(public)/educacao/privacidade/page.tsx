import { AccountFrame, LegalText } from "@/components/education/account-frame";
import { getCurrentTerms } from "@/lib/education/queries";

export const metadata = { title: "Aviso de privacidade · IL Educação" };
export const dynamic = "force-dynamic";

export default async function EducationPrivacyPage() {
  const terms = await getCurrentTerms();
  const current = terms.data.find((item) => item.kind === "privacy");
  return (
    <AccountFrame title="Aviso de privacidade" intro={current ? `Versão ${current.version}` : undefined}>
      {current ? (
        <LegalText content={current.content} pending={current.legalApprovalStatus !== "approved"} />
      ) : (
        <p className="text-sm leading-6">Documento indisponível no momento. Tente novamente mais tarde.</p>
      )}
    </AccountFrame>
  );
}
