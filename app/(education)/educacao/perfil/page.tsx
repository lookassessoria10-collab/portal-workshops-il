import Link from "next/link";
import { DeletionRequestForm, PreferencesForm } from "@/components/education/auth-forms";
import { requireEducationStudent } from "@/lib/education/auth";
import { getEducationCategories } from "@/lib/education/queries";

export const metadata = { title: "Perfil · IL Educação" };

export default async function EducationProfilePage() {
  const context = await requireEducationStudent({ next: "/educacao/perfil" });
  const categories = await getEducationCategories();
  const profile = context.profile;
  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <section className="lg-panel-strong rounded-[2rem] p-6 sm:p-8">
        <h1 className="text-3xl font-black">Perfil</h1>
        <dl className="mt-6 grid gap-3 text-sm">
          {[
            ["Nome", profile.fullName],
            ["Profissão", profile.profession],
            ["Localidade", [profile.city, profile.state].filter(Boolean).join(" / ") || "—"],
            ["E-mail", context.email ?? "—"]
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[7rem_1fr] gap-3">
              <dt className="font-semibold text-neutral-600">{label}</dt>
              <dd className="font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
        <Link href="/educacao/boas-vindas?editar=1" className="focus-ring mt-6 inline-flex rounded text-sm font-semibold underline underline-offset-4">Editar dados</Link>
      </section>
      <section className="grid gap-8">
        <div className="lg-panel rounded-[2rem] p-6 sm:p-8">
          <h2 className="text-xl font-black">Preferências de estudo</h2>
          <p className="mt-1 text-sm text-neutral-600">Usadas para sugerir experiências no início.</p>
          <div className="mt-5">
            <PreferencesForm categories={categories.data} selected={profile.preferences?.interestCategoryIds ?? []} />
          </div>
        </div>
        <div className="lg-panel rounded-[2rem] p-6 sm:p-8">
          <h2 className="text-xl font-black">Privacidade</h2>
          <div className="mt-4">
            <DeletionRequestForm alreadyRequested={Boolean(profile.deletionRequestedAt)} />
          </div>
        </div>
      </section>
    </div>
  );
}
