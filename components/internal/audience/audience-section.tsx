import { AlertTriangle, Info, Trophy } from "lucide-react";
import { AudienceFilters } from "@/components/internal/audience/audience-filters";
import { AudienceTrendChart } from "@/components/internal/audience/audience-trend-chart";
import { AudienceWorkshopTable, type WorkshopTableRow } from "@/components/internal/audience/audience-workshop-table";
import { audienceChannelLabels, type AudienceChannel } from "@/lib/audience/classify";
import { formatIsoDate } from "@/lib/audience/periods";
import { audienceFilterQuery, fetchAudienceReport, fetchWorkshopOptions, parseAudienceFilters, type WorkshopOption } from "@/lib/audience/report";
import {
  channelShares,
  detailConversion,
  formatComparison,
  formatEventDate,
  formatPercent,
  workshopDisplayName,
  workshopStatusLabels,
  type RawAudienceReport
} from "@/lib/audience/report-model";
import { closeCoverageIfCollectionDisabled } from "@/lib/audience/server";
import { buildAudienceView, type SummaryMetric } from "@/lib/audience/view";
import { cn } from "@/lib/utils";

type Params = Record<string, string | string[] | undefined>;

export async function AudienceSection({ searchParams }: { searchParams: Params }) {
  const filters = parseAudienceFilters(searchParams);
  if (!filters.collectionEnabled) await closeCoverageIfCollectionDisabled();

  // Falhas aqui ficam restritas a este bloco: o restante do painel continua operando.
  const [reportResult, optionsResult] = await Promise.allSettled([fetchAudienceReport(filters), fetchWorkshopOptions()]);
  const options: WorkshopOption[] = optionsResult.status === "fulfilled" ? optionsResult.value : [];
  const raw: RawAudienceReport | null = reportResult.status === "fulfilled" ? reportResult.value : null;
  if (reportResult.status === "rejected") console.error("[AudienceSection]", reportResult.reason);

  const query = audienceFilterQuery(filters);
  const workshopTitle = filters.workshopId
    ? options.find((item) => item.id === filters.workshopId)?.title ?? raw?.workshops.find((item) => item.workshopId === filters.workshopId)?.title ?? null
    : null;
  const optionList = options.map((item) => ({
    id: item.id,
    label: `${item.title} · ${formatEventDate(item.startsAt)}${["archived", "cancelled", "completed"].includes(item.status) ? ` (${workshopStatusLabels[item.status]})` : ""}`
  }));
  if (filters.workshopId && !optionList.some((item) => item.id === filters.workshopId)) {
    optionList.unshift({ id: filters.workshopId, label: workshopTitle ?? "Workshop selecionado" });
  }

  return (
    <section id="audiencia" aria-labelledby="audiencia-titulo" className="mt-10 scroll-mt-20">
      <div className="mb-4 flex flex-col gap-1">
        <h2 id="audiencia-titulo" className="text-2xl font-black">Audiência do portal</h2>
        <p className="text-sm text-neutral-600">
          Quantas pessoas conhecem os workshops pelo portal público. Fuso America/Bahia. Filtros valem para cartões, gráfico, tabelas e exportação.
        </p>
      </div>

      <AudienceFilters
        key={query}
        preset={filters.period.preset}
        start={filters.period.start}
        end={filters.period.requestedEnd}
        workshopId={filters.workshopId}
        grain={filters.grain}
        workshops={optionList}
        exportHref={`/painel/audiencia/exportar?${query}`}
      />

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-3">
        {filters.period.error && <Notice tone="warning">{filters.period.error}</Notice>}
        {filters.environment !== "production" && (
          <Notice tone="warning">
            Ambiente de {filters.environment === "preview" ? "preview" : "desenvolvimento"}: a audiência exibida aqui é de teste e fica separada da audiência de produção. Não use estes números em propostas.
          </Notice>
        )}
        {!filters.collectionEnabled && (
          <Notice tone="info">A coleta de audiência está desativada neste ambiente. Inscrições e confirmações continuam disponíveis.</Notice>
        )}
      </div>

      {raw ? <AudienceReportBody raw={raw} filtersQuery={query} params={searchParams} workshopTitle={workshopTitle} /> : <UnavailableReport />}
    </section>
  );
}

function AudienceReportBody({
  raw,
  params,
  workshopTitle
}: {
  raw: RawAudienceReport;
  filtersQuery: string;
  params: Params;
  workshopTitle: string | null;
}) {
  const filters = parseAudienceFilters(params);
  const view = buildAudienceView(raw, filters, workshopTitle);
  const audienceMeasured = view.coverage.state !== "not_measured";
  const shares = channelShares(raw.channels);
  const tableRows: WorkshopTableRow[] = raw.workshops.map((row) => ({
    workshopId: row.workshopId,
    name: workshopDisplayName(row),
    eventDate: formatEventDate(row.startsAt),
    eventSort: row.startsAt ?? "",
    statusLabel: row.status ? workshopStatusLabels[row.status] ?? row.status : "Removido",
    detailVisitors: row.detailVisitors,
    detailViews: row.detailViews,
    registrations: row.registrations,
    confirmations: row.confirmations,
    href: `/painel?${audienceFilterQuery(filters, { workshop: row.workshopId })}#audiencia`
  }));

  return (
    <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="flex flex-col gap-3 rounded-lg border border-il-line bg-white p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">Período consultado</p>
          <p className="mt-1 text-lg font-black">
            {view.rangeLabel}
            <span className="ml-2 text-sm font-semibold text-neutral-600">{view.periodLabel}</span>
          </p>
          <p className="mt-1 text-sm text-neutral-600">{view.workshopLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {view.inProgress && <Pill>Em andamento: dados até hoje</Pill>}
          <Pill tone={view.coverage.state === "measured" ? "ok" : "muted"}>
            {view.coverage.state === "measured" ? "Audiência medida em todo o período" : view.coverage.state === "partial" ? "Medição parcial" : "Sem medição de audiência"}
          </Pill>
        </div>
      </div>

      {view.coverage.state !== "measured" && <Notice tone="info">{view.coverageNote}</Notice>}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {view.metrics.map((metric, index) => (
          <SummaryCard key={metric.key} metric={metric} wide={index === 0} />
        ))}
      </div>
      {view.legacyConfirmedNote && <Notice tone="info">{view.legacyConfirmedNote}</Notice>}

      <div className="flex items-start gap-3 rounded-lg border border-il-line bg-white p-4 sm:p-5">
        <Trophy className="mt-0.5 h-5 w-5 shrink-0 text-il-goldDark" aria-hidden />
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-neutral-500">Workshop mais visitado no período</p>
          {view.topWorkshop ? (
            <p className="mt-1 font-black">
              {workshopDisplayName(view.topWorkshop)}
              <span className="ml-2 text-sm font-semibold text-neutral-600">
                {view.topWorkshop.detailViews.toLocaleString("pt-BR")} visualizações do detalhe · {view.topWorkshop.detailVisitors.toLocaleString("pt-BR")} visitantes
              </span>
            </p>
          ) : (
            <p className="mt-1 text-sm text-neutral-600">{audienceMeasured ? "Nenhuma visita a páginas de workshop no período." : "Sem medição de audiência no período."}</p>
          )}
        </div>
      </div>

      <AudienceTrendChart series={raw.series} grain={raw.grain} />

      <section aria-labelledby="desempenho-workshop" className="rounded-lg border border-il-line bg-white p-4 sm:p-6">
        <h3 id="desempenho-workshop" className="text-lg font-black">Desempenho por workshop</h3>
        <p className="mb-4 mt-1 text-sm text-neutral-600">
          O período se refere à data da atividade (visita, inscrição ou confirmação), não à data do evento. Cada linha é independente: um visitante que abriu dois workshops aparece nos dois.
        </p>
        <AudienceWorkshopTable rows={tableRows} audienceMeasured={audienceMeasured} />
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <section aria-labelledby="origem-trafego" className="rounded-lg border border-il-line bg-white p-4 sm:p-6">
          <h3 id="origem-trafego" className="text-lg font-black">Origem do tráfego</h3>
          <p className="mt-1 text-sm text-neutral-600">
            Unidade: <strong>sessões</strong>{filters.workshopId ? " que abriram este workshop" : ""}. A origem é a da entrada na sessão. Links compartilhados sem indicação aparecem como origem não identificada.
          </p>
          {!audienceMeasured ? (
            <p className="mt-4 rounded-md bg-il-paper p-4 text-sm text-neutral-600">Sem medição de audiência no período.</p>
          ) : (
            <>
              <ul className="mt-4 grid gap-3">
                {shares.rows.map((item) => (
                  <li key={item.channel}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-semibold">{audienceChannelLabels[item.channel as AudienceChannel] ?? item.channel}</span>
                      <span className="tabular-nums text-neutral-700">
                        {item.sessions.toLocaleString("pt-BR")} sessões · {formatPercent(item.share)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-il-mist" aria-hidden>
                      <div className="h-2 rounded-full bg-[#9a6a26]" style={{ width: `${Math.max(item.share * 100, item.sessions ? 2 : 0)}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-neutral-500">Total: {shares.total.toLocaleString("pt-BR")} sessões.</p>
              {raw.campaigns.length > 0 && (
                <div className="relative mt-5 overflow-x-auto rounded-md border border-il-line">
                  <table className="w-full min-w-[480px] text-left text-sm">
                    <caption className="px-3 pt-3 text-left text-sm font-bold">Campanhas (sessões)</caption>
                    <thead className="text-xs uppercase tracking-wide text-neutral-600">
                      <tr>
                        <th scope="col" className="px-3 py-2">Campanha</th>
                        <th scope="col" className="px-3 py-2">Fonte / meio</th>
                        <th scope="col" className="px-3 py-2 text-right">Sessões</th>
                        <th scope="col" className="px-3 py-2 text-right">Participação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {raw.campaigns.map((campaign) => (
                        <tr key={`${campaign.source}-${campaign.medium}-${campaign.campaign}`} className="border-t border-il-line">
                          <th scope="row" className="px-3 py-2 font-semibold">{campaign.campaign ?? "(sem nome)"}</th>
                          <td className="px-3 py-2 text-neutral-700">{[campaign.source, campaign.medium].filter(Boolean).join(" / ") || "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{campaign.sessions.toLocaleString("pt-BR")}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{formatPercent(shares.total ? campaign.sessions / shares.total : 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </section>

        <section aria-labelledby="conversao-workshop" className="rounded-lg border border-il-line bg-white p-4 sm:p-6">
          <h3 id="conversao-workshop" className="text-lg font-black">Conversão por workshop</h3>
          <p className="mt-1 text-sm text-neutral-600">
            Taxa do detalhe = sessões que abriram o detalhe e concluíram a inscrição naquele workshop ÷ sessões que abriram o detalhe. Acesso direto ao formulário e
            conclusão em outra sessão ficam fora da taxa; inscrições da equipe e sem vínculo continuam no total operacional.
          </p>
          {raw.workshops.length === 0 ? (
            <p className="mt-4 rounded-md bg-il-paper p-4 text-sm text-neutral-600">Nenhuma atividade de workshop neste período.</p>
          ) : (
            <div className="relative mt-4 overflow-x-auto rounded-md border border-il-line">
              <table className="w-full min-w-[620px] text-left text-sm">
                <caption className="sr-only">Funil por workshop em sessões</caption>
                <thead className="bg-il-paper text-xs uppercase tracking-wide text-neutral-600">
                  <tr>
                    <th scope="col" className="px-3 py-2">Workshop</th>
                    <th scope="col" className="px-3 py-2 text-right">Abriram o detalhe</th>
                    <th scope="col" className="px-3 py-2 text-right">Começaram o formulário</th>
                    <th scope="col" className="px-3 py-2 text-right">Concluíram</th>
                    <th scope="col" className="px-3 py-2 text-right">Taxa do detalhe</th>
                    <th scope="col" className="px-3 py-2 text-right">Concluídas sem detalhe</th>
                    <th scope="col" className="px-3 py-2 text-right">Portal sem vínculo</th>
                  </tr>
                </thead>
                <tbody>
                  {raw.workshops.map((row) => {
                    const conversion = detailConversion(row, view.coverage);
                    const cell = (value: number) => (audienceMeasured ? value.toLocaleString("pt-BR") : <span className="text-neutral-500">Sem medição</span>);
                    return (
                      <tr key={row.workshopId} className="border-t border-il-line">
                        <th scope="row" className="max-w-[220px] px-3 py-2 font-semibold">{workshopDisplayName(row)}</th>
                        <td className="px-3 py-2 text-right tabular-nums">{cell(row.sessionsWithDetail)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{cell(row.sessionsDetailFormStarted)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{cell(row.sessionsDetailCompleted)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {conversion.kind === "rate" ? (
                            <strong>{formatPercent(conversion.rate)}</strong>
                          ) : (
                            <span className="text-xs text-neutral-500">{conversion.reason}</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{cell(row.completedWithoutDetail)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{cell(row.unattributedPortalRegistrations)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <details className="rounded-lg border border-il-line bg-white p-4 text-sm sm:p-6">
        <summary className="focus-ring cursor-pointer rounded font-black">Como os indicadores são contados</summary>
        <ul className="mt-3 grid list-disc gap-2 pl-5 text-neutral-700">
          <li><strong>Visualizações</strong>: páginas públicas exibidas (inclui navegação interna e recarga). Robôs, prévias de links, equipe, preview e desenvolvimento ficam fora. Somáveis entre dias. Não são impressões de anúncio.</li>
          <li><strong>Sessões</strong>: navegação contínua; termina após 30 minutos sem atividade. Uma sessão que atravessa a meia-noite conta no dia em que começou.</li>
          <li><strong>Visitantes únicos estimados</strong>: navegadores distintos (identificador aleatório guardado por até 13 meses), contados uma vez no intervalo inteiro. Uma pessoa com dois aparelhos conta duas vezes; quem limpa cookies ou usa GPC/Não rastrear pode não ser deduplicado.</li>
          <li><strong>Inscrições recebidas</strong>: inscrições ativas pela data de criação, do portal e cadastradas pela equipe.</li>
          <li><strong>Confirmações</strong>: data da primeira confirmação registrada no histórico. Abrir conversa no WhatsApp não é confirmação.</li>
          {view.coverage.coverageStartDay && <li>Medição de audiência disponível desde <strong>{formatIsoDate(view.coverage.coverageStartDay)}</strong>. Antes disso não há dados de tráfego verificáveis.</li>}
        </ul>
      </details>
    </div>
  );
}

function SummaryCard({ metric, wide = false }: { metric: SummaryMetric; wide?: boolean }) {
  const missing = metric.state === "not_measured" || metric.state === "unavailable";
  return (
    <div className={cn("flex min-h-[150px] flex-col rounded-lg border border-il-line bg-white p-4", wide && "col-span-2 md:col-span-1")}>
      <p className="text-sm font-bold text-il-black">{metric.label}</p>
      <p className={cn("mt-2 text-3xl font-black tracking-tight tabular-nums", missing && "text-xl text-neutral-500")}>
        {metric.state === "not_measured" ? "Sem medição" : metric.state === "unavailable" ? "Indisponível" : metric.value.toLocaleString("pt-BR")}
      </p>
      {metric.note && <p className="mt-1 text-xs leading-5 text-neutral-600">{metric.note}</p>}
      <p className="mt-auto pt-2 text-xs font-semibold text-neutral-700">{formatComparison(metric.comparison)}</p>
    </div>
  );
}

function Notice({ tone, children }: { tone: "info" | "warning"; children: React.ReactNode }) {
  const Icon = tone === "warning" ? AlertTriangle : Info;
  return (
    <div role="status" className={cn("flex gap-3 rounded-md border p-3 text-sm", tone === "warning" ? "border-il-gold bg-il-cream" : "border-il-line bg-white")}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

function Pill({ children, tone = "muted" }: { children: React.ReactNode; tone?: "ok" | "muted" }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ring-1", tone === "ok" ? "bg-il-cream ring-il-gold" : "bg-il-paper ring-il-line")}>
      {children}
    </span>
  );
}

function UnavailableReport() {
  return (
    <div role="status" className="mt-4 flex gap-3 rounded-lg border border-il-line bg-white p-5">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
      <div>
        <p className="font-black">Dados de audiência temporariamente indisponíveis</p>
        <p className="mt-1 text-sm text-neutral-600">
          Não foi possível consultar os indicadores agora. Isto não significa zero visitas. O restante do painel e as inscrições seguem funcionando normalmente.
        </p>
      </div>
    </div>
  );
}

export function AudienceSectionSkeleton() {
  return (
    <section aria-busy="true" aria-label="Carregando audiência do portal" className="mt-10">
      <h2 className="text-2xl font-black">Audiência do portal</h2>
      <div className="mt-4 h-[76px] rounded-lg bg-white/70" />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="h-[150px] rounded-lg border border-il-line bg-white" />
        ))}
      </div>
      <div className="mt-6 h-[380px] rounded-lg border border-il-line bg-white" />
    </section>
  );
}
