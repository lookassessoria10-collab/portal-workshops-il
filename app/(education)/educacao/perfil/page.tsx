import Link from "next/link";
import { DeletionRequestForm, PreferencesForm } from "@/components/education/auth-forms";
import { PageTitle } from "@/components/education/experience-list";
import { requireEducationStudent } from "@/lib/education/auth";
import { getEducationCategories } from "@/lib/education/queries";

export const metadata = { title: "Perfil · IL Educação" };

export default async function EducationProfilePage() {
  const context = await requireEducationStudent({ next: "/educacao/perfil" });
  const categories = await getEducationCategories();
  const profile = context.profile;
  const section = "grid gap-5 border-t border-edu-line py-10 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] lg:gap-12";
  return (
    <>
      <PageTitle title="Perfil" />
      <section className={section}>
        <h2 className="text-2xl font-bold">Seus dados</h2>
        <div>
          <dl className="grid gap-4 text-[1.0625rem]">
            {[
              ["Nome", profile.fullName],
              ["Profissão", profile.profession],
              ["Localidade", [profile.city, profile.state].filter(Boolean).join(" / ") || "Não informada"],
              ["E-mail", context.email ?? "Não informado"]
            ].map(([label, value]) => (
              <div key={label} className="grid gap-x-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
                <dt className="text-edu-stone">{label}</dt>
                <dd className="break-words font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/educacao/boas-vindas?editar=1" className="focus-ring edu-btn edu-btn-line mt-6">Editar dados</Link>
        </div>
      </section>
      <section className={section}>
        <div>
          <h2 className="text-2xl font-bold">O que você quer estudar</h2>
          <p className="mt-1 text-edu-stone">Usamos para sugerir experiências no início.</p>
        </div>
        <PreferencesForm categories={categories.data} selected={profile.preferences?.interestCategoryIds ?? []} />
      </section>
      <section className={section}>
        <h2 className="text-2xl font-bold">Privacidade</h2>
        <DeletionRequestForm alreadyRequested={Boolean(profile.deletionRequestedAt)} />
      </section>
    </>
  );
}
