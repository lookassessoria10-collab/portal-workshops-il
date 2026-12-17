import { redirect } from "next/navigation";
import { AccountFrame } from "@/components/education/account-frame";
import { OnboardingForm } from "@/components/education/auth-forms";
import { requireEducationStudent } from "@/lib/education/auth";
import { getCurrentTerms, getEducationCategories } from "@/lib/education/queries";

export const metadata = { title: "Boas-vindas · IL Educação", robots: { index: false, follow: false } };

export default async function EducationOnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const context = await requireEducationStudent({ allowMissingProfile: true, next: "/educacao/boas-vindas" });
  if (context.profile && context.profile.status !== "active") redirect("/educacao/acesso-suspenso");
  if (context.profile && context.acceptedCurrentTerms && params.editar !== "1") redirect("/educacao/inicio");
  const [terms, categories] = await Promise.all([getCurrentTerms(), getEducationCategories()]);
  const profile = context.profile;
  const termsUpdated = Boolean(profile) && !context.acceptedCurrentTerms;
  return (
    <AccountFrame
      title={profile ? "Revise seu perfil" : "Complete seu perfil"}
      intro={termsUpdated ? "Os termos de uso foram atualizados. Revise e aceite para continuar." : "Leva menos de um minuto. Usamos esses dados apenas para personalizar seus estudos."}
    >
      <OnboardingForm
        terms={terms.data}
        categories={categories.data}
        defaults={
          profile
            ? {
                fullName: profile.fullName,
                profession: profile.profession,
                state: profile.state,
                city: profile.city,
                interestCategoryIds: profile.preferences?.interestCategoryIds ?? [],
                marketingOptIn: Boolean(profile.marketingOptInAt)
              }
            : undefined
        }
      />
    </AccountFrame>
  );
}
