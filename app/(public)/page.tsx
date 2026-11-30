import Image from "next/image";
import { after } from "next/server";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { ArrowDown, CalendarDays, CheckCircle2, MessageCircle, Search, Sparkles, UserRound } from "lucide-react";
import { AdStrip, SponsoredFeedCard } from "@/components/public/ads/ad-units";
import { HeroCarousel } from "@/components/public/ads/hero-carousel";
import { PUBLIC_HEADER_OFFSET, PublicShell } from "@/components/public/public-shell";
import { WorkshopCard } from "@/components/public/workshop-card";
import { feedAdPosition } from "@/lib/ads/placements";
import { getPageAds } from "@/lib/ads/server";
import { isAudienceCollectionEnabled } from "@/lib/audience/config";
import { closeCoverageIfCollectionDisabled } from "@/lib/audience/server";
import { hasReachedRegistrationLimit, isRegistrationOpen } from "@/lib/domain/workshop";
import { getPublicWorkshops } from "@/lib/supabase/queries";
import type { PublicWorkshop } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  after(() => closeCoverageIfCollectionDisabled());
  // Anúncios e workshops em paralelo; sem anúncios (ou sem a migração 006) a página segue igual.
  const [workshopsResult, pageAds] = await Promise.all([
    getPublicWorkshops().catch(() => [] as PublicWorkshop[]),
    getPageAds(["home_hero", "home_feed", "home_strip"])
  ]);
  const workshops: PublicWorkshop[] = workshopsResult;
  const audienceEnabled = isAudienceCollectionEnabled();
  const heroAds = pageAds.home_hero ?? [];
  const feedAd = pageAds.home_feed?.[0] ?? null;
  const stripAd = pageAds.home_strip?.[0] ?? null;
  const feedPosition = feedAdPosition(workshops.length);

  // Resumo exibido nos widgets da abertura, calculado com os mesmos dados da lista.
  const now = new Date();
  const openCount = workshops.filter(
    (workshop) =>
      isRegistrationOpen({
        status: workshop.status as never,
        registrationOpensAt: workshop.registrationOpensAt,
        registrationClosesAt: workshop.registrationClosesAt
      }) && !hasReachedRegistrationLimit({ receivedCount: workshop.receivedCount, registrationLimit: workshop.registrationLimit })
  ).length;
  const nextWorkshop = workshops
    .filter((workshop) => new Date(workshop.startsAt) >= now && !["cancelled", "completed"].includes(workshop.status))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];

  return (
    <PublicShell audience={{ pageType: "home" }} overlayHeader>
      <main>
        <HeroCarousel
          className="relative overflow-hidden rounded-b-[2rem] bg-il-black text-white"
          style={{ marginTop: `-${PUBLIC_HEADER_OFFSET}` }}
          ads={heroAds}
          enabled={audienceEnabled}
          headerOffset={PUBLIC_HEADER_OFFSET}
          institutional={
          <div style={{ paddingTop: PUBLIC_HEADER_OFFSET }}>
          <Image src="/hero-workshops-il.png" alt="" fill priority className="object-cover object-center" sizes="100vw" />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#111_0%,rgba(17,17,17,0.9)_28%,rgba(17,17,17,0.5)_62%,rgba(17,17,17,0.25)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/50 to-transparent" />
          <div className="container-page relative grid items-center gap-10 py-14 lg:min-h-[540px] lg:grid-cols-[1.3fr_0.9fr] lg:py-20">
            <div className="max-w-3xl">
              <span className="lg-dark inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-il-gold">
                <Sparkles className="h-4 w-4" aria-hidden />
                Encontros, técnica e experiência
              </span>
              <h1 className="mt-6 text-5xl font-black leading-[1.02] sm:text-6xl lg:text-7xl">
                Workshops
                <span className="block text-il-gold">IL Distribuidora</span>
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-8 text-white/90 sm:text-xl">
                Encontre os próximos encontros, consulte todas as informações e faça sua inscrição.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="#workshops"
                  className="focus-ring inline-flex min-h-12 items-center gap-2 rounded-full bg-il-gold px-6 text-sm font-bold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_14px_30px_-14px_rgba(201,164,106,0.9)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none"
                >
                  Ver workshops
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </a>
                <a
                  href="#como-funciona"
                  className="lg-dark focus-ring inline-flex min-h-12 items-center rounded-full px-6 text-sm font-bold transition-colors duration-200 hover:bg-white/15 motion-reduce:transition-none"
                >
                  Como funciona
                </a>
              </div>
            </div>

            {/* Widgets de vidro escuro sobre a foto, no estilo da referência. */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-1">
              <div className="lg-dark lg-sheen rounded-lg p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="lg-icon h-11 w-11">
                    <CalendarDays className="h-5 w-5 text-il-gold" aria-hidden />
                  </span>
                  <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-white/80 sm:inline">Agora</span>
                </div>
                <p className="mt-4 text-3xl font-black tabular-nums sm:text-4xl">{openCount}</p>
                <p className="mt-1 text-sm text-white/75">
                  {openCount === 1 ? "workshop com inscrições abertas" : "workshops com inscrições abertas"}
                </p>
              </div>
              <div className="lg-dark lg-sheen rounded-lg p-4 sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="lg-icon h-11 w-11">
                    <Sparkles className="h-5 w-5 text-il-gold" aria-hidden />
                  </span>
                  <p className="text-[11px] font-bold uppercase leading-tight tracking-wide text-white/70">Próximo encontro</p>
                </div>
                {nextWorkshop ? (
                  <>
                    <p className="mt-4 line-clamp-2 text-sm font-black leading-snug sm:text-lg">{nextWorkshop.title}</p>
                    <p className="mt-1 text-sm text-white/75">
                      {format(new Date(nextWorkshop.startsAt), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
                    </p>
                  </>
                ) : (
                  <p className="mt-4 text-sm text-white/75">Novas datas serão publicadas em breve.</p>
                )}
              </div>
              <div className="lg-dark lg-sheen hidden rounded-lg p-5 lg:block">
                <p className="text-xs font-bold uppercase tracking-wide text-white/70">Como a vaga é confirmada</p>
                <ol className="mt-4 flex items-center gap-2 text-xs font-semibold text-white/85">
                  {["Inscrição", "Protocolo", "WhatsApp"].map((step, index) => (
                    <li key={step} className="flex items-center gap-2">
                      <span className="lg-icon h-8 w-8">
                        <CheckCircle2 className="h-4 w-4 text-il-gold" aria-hidden />
                      </span>
                      {step}
                      {index < 2 && <span aria-hidden className="h-px w-4 bg-white/30" />}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
          </div>
          }
        />

        <section id="workshops" className="container-page scroll-mt-28 py-14">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Agenda</p>
              <h2 className="mt-1 text-3xl font-black">Próximos workshops</h2>
            </div>
            {workshops.length > 0 && (
              <span className="lg-panel rounded-full px-4 py-2 text-sm font-semibold text-il-graphite">
                {workshops.length} {workshops.length === 1 ? "encontro" : "encontros"} · {openCount} com inscrições abertas
              </span>
            )}
          </div>
          {workshops.length ? (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {workshops.slice(0, feedPosition).map((workshop) => (
                <WorkshopCard key={workshop.id} workshop={workshop} />
              ))}
              {feedAd && <SponsoredFeedCard ad={feedAd} enabled={audienceEnabled} pageType="home" />}
              {workshops.slice(feedPosition).map((workshop) => (
                <WorkshopCard key={workshop.id} workshop={workshop} />
              ))}
            </div>
          ) : (
            <div className="lg-panel lg-sheen rounded-lg p-10 text-center">
              <span className="lg-icon mx-auto mb-4 h-14 w-14">
                <Search className="h-6 w-6 text-il-black" aria-hidden />
              </span>
              <h3 className="text-xl font-black">Nenhum workshop disponível no momento</h3>
              <p className="mt-2 text-neutral-600">Assim que a equipe publicar novos encontros, eles aparecerão aqui.</p>
            </div>
          )}
        </section>

        <section id="como-funciona" className="container-page scroll-mt-28 py-6">
          <div className="lg-panel lg-sheen rounded-[2rem] p-6 sm:p-10">
            <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-il-goldDark">Passo a passo</p>
            <h2 className="mt-1 text-center text-3xl font-black">Como funciona</h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {[
                ["1", "Escolha o workshop", "O envio do formulário registra seus dados e gera um protocolo.", <CalendarDays key="calendar" className="h-6 w-6" />],
                ["2", "Faça sua inscrição", "Preencha seus dados sem criar conta.", <UserRound key="user" className="h-6 w-6" />],
                ["3", "Aguarde a confirmação", "A equipe entra em contato pelo WhatsApp informado.", <MessageCircle key="message" className="h-6 w-6" />]
              ].map(([step, title, text, icon]) => (
                <div key={String(title)} className="lg-panel-strong rounded-lg p-6">
                  <div className="flex items-center justify-between">
                    <span className="lg-icon h-12 w-12 text-il-black" aria-hidden>
                      {icon}
                    </span>
                    <span className="grid h-9 w-9 place-items-center rounded-full bg-il-gold text-sm font-black text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)]">
                      {String(step)}
                    </span>
                  </div>
                  <h3 className="mt-6 text-lg font-black">{String(title)}</h3>
                  <p className="mt-2 text-sm leading-6 text-neutral-600">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {stripAd && (
          <div className="container-page pt-10">
            <AdStrip ad={stripAd} enabled={audienceEnabled} pageType="home" />
          </div>
        )}

        <section className="container-page py-10">
          <h2 className="text-2xl font-black">Perguntas frequentes</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Faq title="A inscrição confirma minha vaga?" text="Não. A equipe fará a confirmação pelo WhatsApp informado." />
            <Faq title="Preciso criar conta?" text="Não. A inscrição pública não exige cadastro ou senha." />
            <Faq title="Como recebo a confirmação?" text="Um colaborador da IL entrará em contato pelo WhatsApp." />
            <Faq title="Os workshops são gratuitos?" text="Sim, nesta primeira versão os workshops cadastrados são gratuitos." />
          </div>
        </section>
      </main>
    </PublicShell>
  );
}

function Faq({ title, text }: { title: string; text: string }) {
  return (
    <div className="lg-panel rounded-lg p-5">
      <div className="flex items-center gap-3 font-black">
        <span className="lg-icon h-9 w-9">
          <MessageCircle className="h-4 w-4 text-il-goldDark" aria-hidden />
        </span>
        {title}
      </div>
      <p className="mt-3 text-sm leading-6 text-neutral-600">{text}</p>
    </div>
  );
}
