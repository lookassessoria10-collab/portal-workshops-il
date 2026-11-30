import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Clock, MapPin, Share2, UserRound } from "lucide-react";
import { format, intervalToDuration } from "date-fns";
import { ptBR } from "date-fns/locale";
import { PublicShell } from "@/components/public/public-shell";
import { StatusBadge } from "@/components/public/status-badge";
import { LinkButton, buttonClassName } from "@/components/ui/button";
import { AdSquare } from "@/components/public/ads/ad-units";
import { getPageAds } from "@/lib/ads/server";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";
import { getPublicWorkshopBySlug } from "@/lib/supabase/queries";
import {
  hasReachedRegistrationLimit,
  isRegistrationOpen,
  isRegistrationUpcoming,
  publicSituation
} from "@/lib/domain/workshop";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const workshop = await getPublicWorkshopBySlug(slug);
  if (!workshop) return {};
  return {
    title: workshop.title,
    description: workshop.shortDescription,
    robots: { index: true, follow: true }
  };
}

export default async function WorkshopDetailsPage({ params }: { params: Promise<{ slug: string }> }) {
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
  const situation = publicSituation({
    status: workshop.status as never,
    isOpen: open,
    isUpcoming: upcoming,
    confirmedCount: workshop.confirmedCount,
    receivedCount: workshop.receivedCount,
    capacity: workshop.capacity,
    registrationLimit: workshop.registrationLimit,
    lastSpotsThreshold: workshop.lastSpotsThreshold,
    waitlistEnabled: workshop.waitlistEnabled
  });
  const duration = intervalToDuration({ start: new Date(workshop.startsAt), end: new Date(workshop.endsAt) });
  // Destaque da página: anúncio direcionado a este workshop tem prioridade sobre os gerais.
  const sidebarAd = (await getPageAds(["workshop_sidebar"], { workshopId: workshop.id })).workshop_sidebar?.[0] ?? null;
  const share = `https://wa.me/?text=${encodeURIComponent(`Conheça o workshop ${workshop.title}: ${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/workshops/${workshop.slug}`)}`;

  return (
    <PublicShell audience={{ pageType: "workshop_detail", workshopId: workshop.id }} reserveBottomBar={registrationAvailable}
      exitContext={{
        workshopTitle: workshop.title,
        workshopDate: format(new Date(workshop.startsAt), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR }),
        registerHref: registrationAvailable ? `/workshops/${workshop.slug}/inscricao` : null
      }}
    >
      <main className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
          <article className="grid gap-8">
            <div className="lg-panel lg-sheen mx-auto w-full max-w-[560px] rounded-[2rem] p-2">
              <div className="overflow-hidden rounded-[1.6rem] bg-il-black">
              {workshop.coverUrl ? (
                <Image
                  src={workshop.coverUrl}
                  alt={workshop.coverAlt ?? ""}
                  width={1080}
                  height={1350}
                  priority
                  className="h-auto w-full object-contain"
                  sizes="(max-width: 768px) 100vw, 540px"
                />
              ) : (
                <div className="grid aspect-[4/5] place-items-center text-7xl font-black text-white">IL</div>
              )}
              </div>
            </div>
            <header className="px-1">
              <StatusBadge label={situation} className="justify-self-start" />
              <h1 className="mt-4 text-3xl font-black leading-tight sm:text-5xl">{workshop.title}</h1>
              <p className="mt-4 max-w-3xl text-lg leading-8 text-neutral-700">{workshop.shortDescription}</p>
            </header>

            <InfoSection title="Sobre o workshop" text={workshop.fullDescription ?? workshop.shortDescription} />
            <InfoSection title="Programação" text={workshop.scheduleContent ?? "A programação será informada pela equipe da IL."} />
            <InfoSection title="Público indicado" text={workshop.targetAudience ?? "Profissionais e interessados no tema do workshop."} />
            <InfoSection title="Pré-requisitos" text={workshop.prerequisites ?? "Não há pré-requisitos cadastrados."} />
            <InfoSection title="Orientações" text={workshop.participantInstructions ?? "As orientações serão confirmadas pelo WhatsApp."} />

            {workshop.instructors?.length ? (
              <section className="lg-panel-strong rounded-lg p-6 sm:p-7">
                <h2 className="text-2xl font-black">Responsável</h2>
                <div className="mt-5 grid gap-5 md:grid-cols-2">
                  {workshop.instructors.map((item) => item.instructor && (
                    <div key={item.instructor.id} className="flex gap-4">
                      <div className="lg-icon h-14 w-14">
                        <UserRound className="h-6 w-6 text-il-black" />
                      </div>
                      <div>
                        <h3 className="font-black">{item.instructor.fullName}</h3>
                        <p className="text-sm text-neutral-600">{[item.instructor.jobTitle, item.instructor.specialty].filter(Boolean).join(" - ")}</p>
                        {item.instructor.bio && <p className="mt-2 text-sm leading-6 text-neutral-600">{item.instructor.bio}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </article>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="lg-panel lg-sheen grid gap-5 rounded-[1.75rem] p-6">
              <StatusBadge label={situation} className="justify-self-start" />
              <InfoIcon icon={<CalendarDays />} label="Data" value={format(new Date(workshop.startsAt), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} />
              <InfoIcon icon={<Clock />} label="Horário" value={`${format(new Date(workshop.startsAt), "HH:mm")} às ${format(new Date(workshop.endsAt), "HH:mm")} (${duration.hours ?? 0}h${duration.minutes ? ` ${duration.minutes}min` : ""})`} />
              <InfoIcon
                icon={<MapPin />}
                label="Local"
                value={[
                  workshop.locationName ?? workshop.venue?.name,
                  workshop.unitName ?? workshop.unit?.name
                ]
                  .filter(Boolean)
                  .join(" - ")}
              />
              {workshop.venue?.mapsUrl && (
                <a className="font-bold text-il-black underline decoration-il-gold decoration-2 underline-offset-4" href={workshop.venue.mapsUrl} target="_blank" rel="noreferrer">
                  Abrir mapa
                </a>
              )}
              {workshop.publicCapacityEnabled && <p className="text-sm text-neutral-600">Capacidade: {workshop.capacity} participantes confirmados.</p>}
              {registrationAvailable ? (
                <LinkButton href={`/workshops/${workshop.slug}/inscricao`} variant="gold" className="min-h-12 text-base">
                  Fazer inscrição
                </LinkButton>
              ) : (
                <p className="rounded-2xl bg-white/70 p-4 text-sm font-semibold ring-1 ring-white">
                  {upcoming ? "Vagas em breve. As inscrições ainda não foram abertas." : "Vagas encerradas para este workshop."}
                </p>
              )}
              <a href={share} target="_blank" rel="noreferrer" className={buttonClassName("glass")}>
                <Share2 className="h-4 w-4" />
                Compartilhar pelo WhatsApp
              </a>
              <p className="text-xs leading-5 text-neutral-600">
                O envio do formulário não representa confirmação automática da vaga.
              </p>
            </div>
            {sidebarAd && (
              <div className="mt-5">
                <AdSquare ad={sidebarAd} enabled={isAudienceCollectionEnabled()} pageType="workshop_detail" />
              </div>
            )}
          </aside>
        </div>
        {registrationAvailable && (
          // Barra fixa no celular (vidro claro com fundo de apoio). O main reserva espaço
          // embaixo para não encobrir conteúdo nem o rodapé.
          <div className="lg-panel lg-sheen fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-xl items-center gap-3 rounded-full py-2 pl-5 pr-2 lg:hidden no-print">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold uppercase tracking-wide text-il-goldDark">{situation}</p>
              <p className="truncate text-sm font-semibold">{format(new Date(workshop.startsAt), "dd/MM 'às' HH:mm", { locale: ptBR })}</p>
            </div>
            <LinkButton href={`/workshops/${workshop.slug}/inscricao`} variant="gold" className="shrink-0 px-6">
              Fazer inscrição
            </LinkButton>
          </div>
        )}
      </main>
    </PublicShell>
  );
}

function InfoSection({ title, text }: { title: string; text: string }) {
  return (
    <section className="lg-panel-strong rounded-lg p-6 sm:p-7">
      <h2 className="text-2xl font-black">{title}</h2>
      <p className="mt-3 whitespace-pre-line leading-7 text-neutral-700">{text}</p>
    </section>
  );
}

function InfoIcon({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="lg-icon h-11 w-11 text-il-black [&>svg]:h-5 [&>svg]:w-5" aria-hidden>{icon}</span>
      <div>
        <dt className="text-xs font-bold uppercase text-neutral-500">{label}</dt>
        <dd className="font-semibold">{value}</dd>
      </div>
    </div>
  );
}
