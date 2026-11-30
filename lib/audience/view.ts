// Monta a leitura do relatório (cartões, notas e comparações) a partir dos dados agregados.
// Usado pela tela e pelo CSV para que ambos mostrem exatamente os mesmos números.
import { audienceEnvironmentLabels } from "@/lib/audience/config";
import { formatIsoDate, formatIsoRange } from "@/lib/audience/periods";
import type { AudienceFilters } from "@/lib/audience/report";
import {
  analyzeCoverage,
  compareValues,
  identifierRetentionStart,
  mostVisitedWorkshop,
  uniqueVisitorsState,
  type Comparison,
  type CoverageAnalysis,
  type MeasureState,
  type RawAudienceReport
} from "@/lib/audience/report-model";

export type SummaryMetric = {
  key: "uniqueVisitors" | "sessions" | "views" | "registrations" | "confirmations";
  label: string;
  value: number;
  state: MeasureState;
  note?: string;
  comparison: Comparison;
  source: "audience" | "operational";
};

export type AudienceView = {
  periodLabel: string;
  rangeLabel: string;
  inProgress: boolean;
  environmentLabel: string;
  workshopLabel: string;
  coverage: CoverageAnalysis;
  previousCoverage: CoverageAnalysis;
  coverageNote: string;
  metrics: SummaryMetric[];
  topWorkshop: ReturnType<typeof mostVisitedWorkshop>;
  legacyConfirmedNote: string | null;
};

export function buildAudienceView(raw: RawAudienceReport, filters: AudienceFilters, workshopTitle: string | null): AudienceView {
  const { period } = filters;
  const coverage = analyzeCoverage(raw.coverage, period.start, period.end);
  const previousCoverage = analyzeCoverage(raw.coverage, period.previousStart, period.previousEnd);
  const totals = raw.totals;
  const previous = raw.previousTotals;
  const byWorkshop = Boolean(filters.workshopId);

  const audienceComparable = coverage.state === "measured" && previousCoverage.state === "measured";
  const audienceReason =
    previousCoverage.state === "not_measured"
      ? "Sem base comparável: período anterior sem medição"
      : "Sem base comparável: cobertura parcial em um dos períodos";
  const uniquesState = uniqueVisitorsState(coverage, period.start, period.today);
  const previousUniquesState = uniqueVisitorsState(previousCoverage, period.previousStart, period.today);
  const operationalReason = "Sem período anterior";

  const audienceNote = (state: MeasureState) =>
    state === "partial" && coverage.firstMeasuredDay
      ? `Medido a partir de ${formatIsoDate(coverage.firstMeasuredDay)} (${coverage.measuredDays} de ${coverage.totalDays} dias)`
      : state === "not_measured"
        ? "Período sem medição de audiência"
        : undefined;

  const retentionStart = identifierRetentionStart(period.today);
  const uniquesNote =
    uniquesState === "partial" && period.start < retentionStart
      ? `Identificadores guardados por 13 meses: deduplicação disponível a partir de ${formatIsoDate(retentionStart)}`
      : audienceNote(uniquesState) ??
        (byWorkshop ? "Navegadores distintos que abriram o detalhe no período" : "Navegadores distintos no período, contados uma vez");

  const metrics: SummaryMetric[] = [
    {
      key: "uniqueVisitors",
      label: byWorkshop ? "Visitantes do detalhe (estimados)" : "Visitantes únicos estimados",
      value: totals.uniqueVisitors,
      state: uniquesState,
      note: uniquesNote,
      comparison: compareValues(
        totals.uniqueVisitors,
        previous?.uniqueVisitors,
        uniquesState === "measured" && previousUniquesState === "measured",
        audienceReason
      ),
      source: "audience"
    },
    {
      key: "sessions",
      label: byWorkshop ? "Sessões com este workshop" : "Sessões",
      value: totals.sessions,
      state: coverage.state,
      note: audienceNote(coverage.state) ?? "Navegação encerrada após 30 min sem atividade",
      comparison: compareValues(totals.sessions, previous?.sessions, audienceComparable, audienceReason),
      source: "audience"
    },
    {
      key: "views",
      label: byWorkshop ? "Visualizações do workshop" : "Visualizações de página",
      value: totals.views,
      state: coverage.state,
      note: audienceNote(coverage.state) ?? (byWorkshop ? `${totals.detailViews.toLocaleString("pt-BR")} no detalhe` : "Páginas públicas abertas"),
      comparison: compareValues(totals.views, previous?.views, audienceComparable, audienceReason),
      source: "audience"
    },
    {
      key: "registrations",
      label: "Inscrições recebidas",
      value: totals.registrations,
      state: "measured",
      note: `${totals.registrationsPortal.toLocaleString("pt-BR")} pelo portal · ${totals.registrationsPanel.toLocaleString("pt-BR")} cadastradas pela equipe`,
      comparison: compareValues(totals.registrations, previous?.registrations, Boolean(previous), operationalReason),
      source: "operational"
    },
    {
      key: "confirmations",
      label: "Confirmações no período",
      value: totals.confirmations,
      state: "measured",
      note: "Primeira confirmação registrada no histórico, pela data em que ocorreu",
      comparison: compareValues(totals.confirmations, previous?.confirmations, Boolean(previous), operationalReason),
      source: "operational"
    }
  ];

  const coverageNote =
    coverage.state === "not_measured"
      ? coverage.coverageStartDay
        ? `A medição de audiência começou em ${formatIsoDate(coverage.coverageStartDay)}. Este período não tem medição; inscrições e confirmações vêm do cadastro.`
        : "A medição de audiência ainda não registrou dados neste ambiente. Inscrições e confirmações vêm do cadastro."
      : coverage.state === "partial"
        ? `Audiência medida em ${coverage.measuredDays} de ${coverage.totalDays} dias (desde ${formatIsoDate(coverage.firstMeasuredDay!)}). Dias anteriores aparecem como sem medição, não como zero.`
        : "Audiência medida em todos os dias do período.";

  return {
    periodLabel: period.label,
    rangeLabel: formatIsoRange(period.start, period.end),
    inProgress: period.inProgress,
    environmentLabel: audienceEnvironmentLabels[filters.environment],
    workshopLabel: filters.workshopId ? workshopTitle ?? "Workshop selecionado" : "Todos os workshops",
    coverage,
    previousCoverage,
    coverageNote,
    metrics,
    topWorkshop: mostVisitedWorkshop(raw.workshops),
    legacyConfirmedNote:
      totals.currentlyConfirmedWithoutHistory > 0
        ? `Inscrições do período atualmente confirmadas, sem data de confirmação no histórico: ${totals.currentlyConfirmedWithoutHistory.toLocaleString("pt-BR")} (não incluídas nas confirmações do período).`
        : null
  };
}
