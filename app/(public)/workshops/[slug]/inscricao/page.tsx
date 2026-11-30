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
    <PublicShell
      audience={{ pageType: "registration_form", workshopId: workshop.id }}
      exitContext={{ workshopTitle: workshop.title, workshopDate: "", registerHref: null, onRegistrationForm: true }}
    >
      <main className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_360px]">
        <section className="lg-panel lg-sheen rounded-[1.75rem] p-5 sm:p-8">
          <Link href={`/workshops/${workshop.slug}`} className="focus-ring inline-flex min-h-9 items-center rounded-full bg-white/70 px-4 text-sm font-bold text-il-black ring-1 ring-white transition-colors duration-200 hover:bg-white">
            Voltar aos detalhes
          </Link>
          <h1 className="mt-4 text-3xl font-black">Fazer inscrição</h1>
          <p className="mt-2 text-neutral-600">{workshop.title}</p>
          <div className="mt-6">
            {registrationAvailable ? (
              <DynamicRegistrationForm audienceEnabled={isAudienceCollectionEnabled()} workshopId={workshop.id} workshopTitle={workshop.title} workshopSlug={workshop.slug} fields={fields as never} shiftOptions={shiftOptions} />
            ) : (
              <div className="rounded-2xl bg-white/70 p-5 font-semibold ring-1 ring-white">
                {upcoming ? "Vagas em breve. As inscrições ainda não foram abertas." : "Vagas encerradas para este workshop."}
              </div>
            )}
          </div>
        </section>
        <aside className="lg-panel lg-sheen self-start rounded-[1.75rem] p-6 lg:sticky lg:top-28">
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
