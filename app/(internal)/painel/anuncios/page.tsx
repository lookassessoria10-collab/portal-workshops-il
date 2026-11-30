/* eslint-disable @next/next/no-img-element -- miniaturas das artes já no tamanho final. */
import Link from "next/link";
import { Archive, Info, LayoutPanelTop, Megaphone, PanelRight, Pause, Pencil, Play, Plus, RectangleHorizontal, Ticket } from "lucide-react";
import { setAdStatusAction } from "@/app/actions/ads";
import { InternalShell } from "@/components/internal/internal-shell";
import { requireProfile } from "@/lib/auth";
import { getAdPerformance, listAdminAds } from "@/lib/ads/admin";
import {
  adDisplayStatus,
  adDisplayStatusLabels,
  adKindLabels,
  adPlacementInfo,
  adPlacements,
  clickThroughRate,
  type AdDisplayStatus,
  type AdPlacement
} from "@/lib/ads/placements";
import { formatBahiaDateTime } from "@/lib/ads/time";
import { formatIsoRange, resolveAudiencePeriod } from "@/lib/audience/periods";
import { hasPermission, type Role } from "@/lib/domain/permissions";
import { cn } from "@/lib/utils";

export const metadata = { title: "Anúncios", robots: { index: false, follow: false } };

const placementIcons: Record<AdPlacement, React.ReactNode> = {
  home_hero: <LayoutPanelTop className="h-5 w-5" aria-hidden />,
  home_feed: <Ticket className="h-5 w-5" aria-hidden />,
  home_strip: <RectangleHorizontal className="h-5 w-5" aria-hidden />,
  workshop_sidebar: <PanelRight className="h-5 w-5" aria-hidden />,
  success_page: <Megaphone className="h-5 w-5" aria-hidden />
};

const statusTone: Record<AdDisplayStatus, string> = {
  running: "bg-il-gold text-il-black",
  scheduled: "bg-white/80 text-il-black ring-1 ring-il-gold/70",
  paused: "bg-white/70 text-neutral-700 ring-1 ring-white",
  ended: "bg-white/60 text-neutral-600 ring-1 ring-white",
  archived: "bg-neutral-200/80 text-neutral-600"
};

const periodOptions = [
  ["7d", "7 dias"],
  ["30d", "30 dias"],
  ["month", "Este mês"],
  ["prev-month", "Mês anterior"]
] as const;

export default async function AdsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const profile = await requireProfile("readReports");
  const params = await searchParams;
  const canManage = hasPermission(profile.role as Role, "manageAds");
  const period = resolveAudiencePeriod({ preset: params.periodo ?? "30d" });
  const showArchived = params.arquivados === "1";
  const [{ ads, unavailable }, performance] = await Promise.all([listAdminAds(), getAdPerformance(period.start, period.end)]);
  const now = new Date();
  const visibleAds = ads.filter((ad) => showArchived || ad.status !== "archived");
  const runningByPlacement = new Map<AdPlacement, number>();
  for (const ad of ads) {
    if (adDisplayStatus(ad, now) === "running") runningByPlacement.set(ad.placement, (runningByPlacement.get(ad.placement) ?? 0) + 1);
  }
  const totals = visibleAds.reduce(
    (sum, ad) => {
      const stats = performance.stats.get(ad.id);
      return { impressions: sum.impressions + (stats?.impressions ?? 0), clicks: sum.clicks + (stats?.clicks ?? 0) };
    },
    { impressions: 0, clicks: 0 }
  );
  const totalCtr = clickThroughRate(totals.impressions, totals.clicks);

  return (
    <InternalShell profile={profile}>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black">Anúncios</h1>
          <p className="mt-2 max-w-2xl text-neutral-600">
            Espaços patrocinados e destaques da IL no portal. Cada espaço tem um formato fixo e um limite por página, para o portal continuar limpo. O formulário de inscrição nunca recebe anúncios.
          </p>
        </div>
        {canManage && !unavailable && (
          <Link href="/painel/anuncios/novo" className="focus-ring inline-flex min-h-11 items-center gap-2 rounded-full bg-il-gold px-5 text-sm font-semibold text-il-black shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] transition-colors duration-200 hover:bg-[#d4b27c] motion-reduce:transition-none">
            <Plus className="h-4 w-4" aria-hidden />
            Novo anúncio
          </Link>
        )}
      </div>

      {params.aviso && <Notice>{params.aviso}</Notice>}
      {params.erro && <Notice tone="warning">{params.erro}</Notice>}
      {unavailable && (
        <Notice tone="warning">
          A estrutura de anúncios ainda não está instalada neste banco. Aplique a migração <code>supabase/migrations/006_ad_spaces.sql</code> no Supabase para começar. Enquanto isso, o portal funciona normalmente sem anúncios.
        </Notice>
      )}

      <section aria-labelledby="mapa-espacos" className="mb-8">
        <h2 id="mapa-espacos" className="mb-3 text-lg font-black">Espaços disponíveis</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {adPlacements.map((placement) => {
            const info = adPlacementInfo[placement];
            const running = runningByPlacement.get(placement) ?? 0;
            return (
              <div key={placement} className="lg-panel lg-sheen flex flex-col rounded-[1.5rem] p-4">
                <div className="flex items-center justify-between">
                  <span className="lg-icon h-10 w-10 text-il-black">{placementIcons[placement]}</span>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-bold", running ? "bg-il-gold text-il-black" : "bg-white/70 text-neutral-600 ring-1 ring-white")}>
                    {running} no ar
                  </span>
                </div>
                <p className="mt-3 font-black leading-snug">{info.label}</p>
                <p className="mt-1 text-xs leading-5 text-neutral-600">{info.where}</p>
                <p className="mt-auto pt-3 text-xs font-semibold text-il-graphite">
                  {info.format.label} · até {info.maxPerPage} por página
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="lista-anuncios" className="surface rounded-[1.75rem] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="lista-anuncios" className="text-lg font-black">Anúncios e resultados</h2>
            <p className="text-sm text-neutral-600">
              Resultados de {formatIsoRange(period.start, period.end)} (America/Bahia). Exibição = anúncio pelo menos metade visível por 1 segundo; sem robôs nem equipe.
            </p>
          </div>
          <nav aria-label="Período dos resultados" className="flex flex-wrap gap-1 rounded-full bg-il-paper/90 p-1 ring-1 ring-il-line/60">
            {periodOptions.map(([value, label]) => (
              <Link
                key={value}
                href={`/painel/anuncios?periodo=${value}${showArchived ? "&arquivados=1" : ""}`}
                aria-current={period.preset === value ? "page" : undefined}
                scroll={false}
                className={cn("focus-ring inline-flex min-h-9 items-center rounded-full px-3 text-xs font-bold", period.preset === value ? "bg-il-black text-white" : "hover:bg-white")}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-3">
          <Stat label="Exibições" value={performance.unavailable ? "—" : totals.impressions.toLocaleString("pt-BR")} />
          <Stat label="Cliques" value={performance.unavailable ? "—" : totals.clicks.toLocaleString("pt-BR")} />
          <Stat label="Taxa de clique" value={performance.unavailable || totalCtr === null ? "—" : `${(totalCtr * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`} />
        </div>

        {visibleAds.length === 0 ? (
          <div className="mt-5 rounded-2xl bg-il-paper/80 p-6 text-center text-sm text-neutral-600">
            {unavailable ? "Sem estrutura de anúncios neste banco." : "Nenhum anúncio cadastrado ainda. Comece pelo banner da abertura ou por um card na agenda."}
          </div>
        ) : (
          <div className="relative mt-5 overflow-x-auto rounded-2xl border border-il-line/70">
            <table className="w-full min-w-[920px] text-left text-sm">
              <caption className="sr-only">Anúncios cadastrados com situação e resultados do período</caption>
              <thead className="bg-il-paper text-xs uppercase tracking-wide text-neutral-600">
                <tr>
                  <th scope="col" className="px-3 py-2">Anúncio</th>
                  <th scope="col" className="px-3 py-2">Espaço</th>
                  <th scope="col" className="px-3 py-2">Período</th>
                  <th scope="col" className="px-3 py-2">Situação</th>
                  <th scope="col" className="px-3 py-2 text-right">Exibições</th>
                  <th scope="col" className="px-3 py-2 text-right">Cliques</th>
                  <th scope="col" className="px-3 py-2 text-right">Taxa</th>
                  <th scope="col" className="px-3 py-2"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleAds.map((ad) => {
                  const status = adDisplayStatus(ad, now);
                  const stats = performance.stats.get(ad.id) ?? { impressions: 0, clicks: 0 };
                  const ctr = clickThroughRate(stats.impressions, stats.clicks);
                  return (
                    <tr key={ad.id} className="border-t border-il-line/70 align-middle">
                      <th scope="row" className="px-3 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-il-black">
                            {ad.imageUrl && <img src={ad.imageUrl} alt="" className="h-full w-full object-cover" loading="lazy" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{ad.name}</span>
                            <span className="block truncate text-xs font-normal text-neutral-500">
                              {ad.kind === "house" ? adKindLabels.house : `${adKindLabels.sponsored} · ${ad.advertiser}`}
                            </span>
                          </span>
                        </div>
                      </th>
                      <td className="px-3 py-3 text-neutral-700">{adPlacementInfo[ad.placement].label}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-neutral-600">
                        {formatBahiaDateTime(ad.startsAt)}
                        <br />
                        {ad.endsAt ? `até ${formatBahiaDateTime(ad.endsAt)}` : "sem término"}
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("inline-flex rounded-full px-2.5 py-1 text-xs font-bold", statusTone[status])}>{adDisplayStatusLabels[status]}</span>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">{performance.unavailable ? "—" : stats.impressions.toLocaleString("pt-BR")}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{performance.unavailable ? "—" : stats.clicks.toLocaleString("pt-BR")}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{ctr === null ? "—" : `${(ctr * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`}</td>
                      <td className="px-3 py-3">
                        {canManage && ad.status !== "archived" && (
                          <div className="flex justify-end gap-1">
                            <Link href={`/painel/anuncios/${ad.id}`} className="focus-ring grid h-9 w-9 place-items-center rounded-full hover:bg-white" aria-label={`Editar ${ad.name}`}>
                              <Pencil className="h-4 w-4" aria-hidden />
                            </Link>
                            <form action={setAdStatusAction}>
                              <input type="hidden" name="id" value={ad.id} />
                              <input type="hidden" name="status" value={ad.status === "paused" ? "active" : "paused"} />
                              <button className="focus-ring grid h-9 w-9 place-items-center rounded-full hover:bg-white" aria-label={ad.status === "paused" ? `Reativar ${ad.name}` : `Pausar ${ad.name}`}>
                                {ad.status === "paused" ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                              </button>
                            </form>
                            <form action={setAdStatusAction}>
                              <input type="hidden" name="id" value={ad.id} />
                              <input type="hidden" name="status" value="archived" />
                              <button className="focus-ring grid h-9 w-9 place-items-center rounded-full hover:bg-white" aria-label={`Arquivar ${ad.name}`}>
                                <Archive className="h-4 w-4" aria-hidden />
                              </button>
                            </form>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
          <span className="inline-flex items-center gap-2">
            <Info className="h-3.5 w-3.5" aria-hidden />
            Arquivar tira o anúncio do ar e mantém os resultados no histórico.
          </span>
          <Link href={`/painel/anuncios?periodo=${period.preset}${showArchived ? "" : "&arquivados=1"}`} className="focus-ring rounded-full px-3 py-1.5 font-semibold underline decoration-il-gold decoration-2 underline-offset-4">
            {showArchived ? "Ocultar arquivados" : "Mostrar arquivados"}
          </Link>
        </div>
      </section>
    </InternalShell>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="lg-panel rounded-[1.25rem] p-4">
      <p className="text-xs font-bold text-il-graphite">{label}</p>
      <p className="mt-1 text-2xl font-black tabular-nums">{value}</p>
    </div>
  );
}

function Notice({ children, tone = "info" }: { children: React.ReactNode; tone?: "info" | "warning" }) {
  return (
    <div role="status" className={cn("mb-5 flex gap-3 rounded-2xl border p-3 text-sm backdrop-blur-md", tone === "warning" ? "border-il-gold/70 bg-white/80" : "border-white bg-white/65")}>
      <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}
