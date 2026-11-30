// Modelo do relatório de audiência: tipos e regras puras (sem banco), usadas pela tela e pelo CSV.
import { VISITOR_IDENTIFIER_RETENTION_DAYS } from "@/lib/audience/config";
import { addDays, dateInTimeZone, diffDays, formatIsoDate, type Grain } from "@/lib/audience/periods";

export type AudienceTotals = {
  start: string;
  end: string;
  views: number;
  detailViews: number;
  sessions: number;
  uniqueVisitors: number;
  registrations: number;
  registrationsPortal: number;
  registrationsPanel: number;
  confirmations: number;
  currentlyConfirmedWithoutHistory: number;
};

export type CoveragePeriod = { startedAt: string; endedAt: string | null; lastEventAt: string | null; methodology?: string };

export type SeriesPoint = {
  bucket: string;
  start: string;
  end: string;
  days: number;
  measuredDays: number;
  views: number;
  sessions: number;
  uniqueVisitors: number;
  registrations: number;
  confirmations: number;
};

export type WorkshopRow = {
  workshopId: string;
  title: string | null;
  slug: string | null;
  startsAt: string | null;
  status: string | null;
  detailViews: number;
  formViews: number;
  detailVisitors: number;
  registrations: number;
  registrationsPortal: number;
  registrationsPanel: number;
  confirmations: number;
  sessionsWithDetail: number;
  sessionsDetailFormStarted: number;
  sessionsDetailCompleted: number;
  completedWithoutDetail: number;
  unattributedPortalRegistrations: number;
};

export type ChannelRow = { channel: string; sessions: number };
export type CampaignRow = { source: string | null; medium: string | null; campaign: string | null; sessions: number };

export type RawAudienceReport = {
  environment: string;
  grain: Grain;
  generatedAt: string;
  coverage: CoveragePeriod[];
  totals: AudienceTotals;
  previousTotals: AudienceTotals | null;
  series: SeriesPoint[];
  workshops: WorkshopRow[];
  channels: ChannelRow[];
  campaigns: CampaignRow[];
};

// Três estados que nunca se confundem: zero medido, sem medição e indisponível.
export type MeasureState = "measured" | "partial" | "not_measured" | "unavailable";

export type CoverageAnalysis = {
  state: MeasureState;
  totalDays: number;
  measuredDays: number;
  firstMeasuredDay: string | null;
  coverageStartDay: string | null;
  lastEventAt: string | null;
  collectionOpen: boolean;
};

function periodDays(period: CoveragePeriod) {
  return {
    start: dateInTimeZone(new Date(period.startedAt)),
    end: period.endedAt ? dateInTimeZone(new Date(period.endedAt)) : null
  };
}

export function isDayMeasured(day: string, coverage: CoveragePeriod[]) {
  return coverage.some((period) => {
    const { start, end } = periodDays(period);
    return day >= start && (end === null || day <= end);
  });
}

export function analyzeCoverage(coverage: CoveragePeriod[], start: string, end: string): CoverageAnalysis {
  const totalDays = diffDays(start, end) + 1;
  let measuredDays = 0;
  let firstMeasuredDay: string | null = null;
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (isDayMeasured(day, coverage)) {
      measuredDays += 1;
      firstMeasuredDay ??= day;
    }
  }
  const starts = coverage.map((period) => periodDays(period).start).sort();
  const lastEvents = coverage.map((period) => period.lastEventAt).filter(Boolean).sort() as string[];
  return {
    state: measuredDays === 0 ? "not_measured" : measuredDays < totalDays ? "partial" : "measured",
    totalDays,
    measuredDays,
    firstMeasuredDay,
    coverageStartDay: starts[0] ?? null,
    lastEventAt: lastEvents.at(-1) ?? null,
    collectionOpen: coverage.some((period) => period.endedAt === null)
  };
}

// Visitantes únicos dependem do identificador guardado por 13 meses.
export function identifierRetentionStart(today: string) {
  return addDays(today, -VISITOR_IDENTIFIER_RETENTION_DAYS);
}

export function uniqueVisitorsState(coverage: CoverageAnalysis, start: string, today: string): MeasureState {
  if (coverage.state === "not_measured" || coverage.state === "unavailable") return coverage.state;
  if (start < identifierRetentionStart(today)) return "partial";
  return coverage.state;
}

export type Comparison =
  | { kind: "percent"; previous: number; diff: number; percent: number }
  | { kind: "absolute"; previous: number; diff: number }
  | { kind: "none"; reason: string };

export function compareValues(current: number, previous: number | null | undefined, comparable: boolean, reason: string): Comparison {
  if (!comparable || previous === null || previous === undefined) return { kind: "none", reason };
  const diff = current - previous;
  if (previous === 0) return { kind: "absolute", previous, diff };
  return { kind: "percent", previous, diff, percent: (diff / previous) * 100 };
}

export function formatComparison(comparison: Comparison) {
  if (comparison.kind === "none") return comparison.reason;
  const previous = comparison.previous.toLocaleString("pt-BR");
  if (comparison.diff === 0) return `Estável (anterior: ${previous})`;
  const word = comparison.diff > 0 ? "Alta" : "Queda";
  const absDiff = Math.abs(comparison.diff).toLocaleString("pt-BR");
  // Base zero: diferença absoluta, nunca porcentagem.
  if (comparison.kind === "absolute") return `${word} de ${absDiff} (anterior: 0)`;
  const pct = Math.abs(comparison.percent).toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${word} de ${pct}% (${absDiff} a ${comparison.diff > 0 ? "mais" : "menos"}; anterior: ${previous})`;
}

export type ConversionResult =
  | { kind: "rate"; rate: number; numerator: number; denominator: number }
  | { kind: "unavailable"; reason: string };

// Taxa do detalhe = sessões que visitaram o detalhe e concluíram a inscrição naquele workshop
// ÷ sessões que visitaram o detalhe, na mesma regra de período (dia do primeiro contato).
export function detailConversion(row: WorkshopRow, coverage: CoverageAnalysis): ConversionResult {
  if (coverage.state === "not_measured") return { kind: "unavailable", reason: "Período sem medição" };
  if (coverage.state === "unavailable") return { kind: "unavailable", reason: "Dados indisponíveis" };
  if (row.sessionsWithDetail === 0) return { kind: "unavailable", reason: "Nenhuma sessão abriu o detalhe" };
  return {
    kind: "rate",
    rate: row.sessionsDetailCompleted / row.sessionsWithDetail,
    numerator: row.sessionsDetailCompleted,
    denominator: row.sessionsWithDetail
  };
}

export function formatPercent(value: number) {
  return `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

export function mostVisitedWorkshop(rows: WorkshopRow[]) {
  return (
    [...rows]
      .filter((row) => row.detailViews > 0)
      .sort((a, b) => b.detailViews - a.detailViews || b.detailVisitors - a.detailVisitors)[0] ?? null
  );
}

export function channelShares(channels: ChannelRow[]) {
  const total = channels.reduce((sum, item) => sum + item.sessions, 0);
  const rows = channels.map((item) => ({ ...item, share: total ? item.sessions / total : 0 }));
  // A parcela sem origem identificada fica sempre visível, mesmo quando é zero.
  if (!rows.some((row) => row.channel === "unidentified")) rows.push({ channel: "unidentified", sessions: 0, share: 0 });
  return { total, rows };
}

export function seriesBucketState(point: SeriesPoint): MeasureState {
  if (point.measuredDays === 0) return "not_measured";
  if (point.measuredDays < point.days) return "partial";
  return "measured";
}

export const workshopStatusLabels: Record<string, string> = {
  draft: "Rascunho",
  scheduled: "Agendado",
  published: "Publicado",
  registrationClosed: "Inscrições encerradas",
  soldOut: "Esgotado",
  inProgress: "Em andamento",
  completed: "Concluído",
  cancelled: "Cancelado",
  archived: "Arquivado"
};

export function workshopDisplayName(row: Pick<WorkshopRow, "title" | "workshopId">) {
  return row.title ?? "Workshop removido";
}

export function formatEventDate(startsAt: string | null) {
  return startsAt ? formatIsoDate(dateInTimeZone(new Date(startsAt))) : "—";
}
