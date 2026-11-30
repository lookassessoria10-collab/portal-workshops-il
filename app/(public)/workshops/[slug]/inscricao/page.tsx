import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicShell } from "@/components/public/public-shell";
import { DynamicRegistrationForm } from "@/components/public/dynamic-registration-form";
import { getPublicWorkshopBySlug, getWorkshopFormFields } from "@/lib/supabase/queries";
import { getActiveWorkshopShiftLabels } from "@/lib/domain/workshop-shifts";
import { hasReachedRegistrationLimit, isRegistrationOpen, isRegistrationUpcoming } from "@/lib/domain/workshop";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";

export const metadata = {
  title: "Fazer inscrição",
  robots: { index: false, follow: false }
};

export default async function RegistrationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workshop = await getPublicWorkshopBySlug(slug);
  if (!workshop) notFound();
  const open = isRegistrationOpen({
    status: workshop.status as never,
    registrationOpensAt: workshop.registrationOpensAt,
    registrationClosesAt: workshop.registrationClosesAt
  });
  const upcoming = isRegistrationUpcoming({
    status: workshop.status as never,
    registrationOpensAt: workshop.registrationOpensAt
  });
  const registrationAvailable =
    open &&
    !hasReachedRegistrationLimit({
      receivedCount: workshop.receivedCount,
      registrationLimit: workshop.registrationLimit
    });
  const fields = registrationAvailable ? await getWorkshopFormFields(workshop.id) : [];
  const shiftOptions = registrationAvailable
    ? getActiveWorkshopShiftLabels(workshop.shiftSelectionEnabled, workshop.shiftOptions)
    : [];

  return (
    <PublicShell audience={{ pageType: "registration_form", workshopId: workshop.id }}>
      <main className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_360px]">
        <section className="surface rounded-lg p-6">
          <Link href={`/workshops/${workshop.slug}`} className="text-sm font-bold text-il-black underline decoration-il-gold decoration-2 underline-offset-4">
            Voltar aos detalhes
          </Link>
          <h1 className="mt-4 text-3xl font-black">Fazer inscrição</h1>
          <p className="mt-2 text-neutral-600">{workshop.title}</p>
          <div className="mt-6">
            {registrationAvailable ? (
              <DynamicRegistrationForm audienceEnabled={isAudienceCollectionEnabled()} workshopId={workshop.id} fields={fields as never} shiftOptions={shiftOptions} />
            ) : (
              <div className="rounded-md bg-il-cream p-5 font-semibold">
                {upcoming ? "Vagas em breve. As inscrições ainda não foram abertas." : "Vagas encerradas para este workshop."}
              </div>
            )}
          </div>
        </section>
        <aside className="surface self-start rounded-lg p-6">
          <h2 className="font-black">Importante</h2>
          <p className="mt-3 text-sm leading-6 text-neutral-600">
            Receberemos sua inscrição e geraremos um protocolo. A vaga será considerada confirmada
            somente após contato da equipe da IL pelo WhatsApp informado.
          </p>
        </aside>
      </main>
    </PublicShell>
  );
}
